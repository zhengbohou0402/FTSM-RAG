"""
论文第四章消融实验批处理脚本（4.3.x / 4.4.x）。

在同一进程内切换检索变体（mutate 内存中的 rag_conf + 环境变量），每组变体跑一遍
TEST_CASES，产出独立的 JSON/Markdown/CSV 报告目录，最后汇总对比表。

实验变体（对应论文表格）：
  组1 检索路与融合（Table: Comparison of retrieval paradigms and rank fusion methods）
      bm25_only / dense_only / weighted / rrf
  组2 重排序策略（Table: Impact of second-stage re-ranking strategies）
      rerank_none / rerank_vertex / rerank_native
  组3 多语言查询预处理（Table: Impact of multilingual query processing）
      preproc_off / preproc_normalize（preproc_full 即 rrf 变体）

用法：
    python scripts/evaluate_ablation.py --group retrieval --report-dir results/ablation
    python scripts/evaluate_ablation.py --group rerank --variants rerank_vertex,rerank_local
    python scripts/evaluate_ablation.py --group preprocess
    python scripts/evaluate_ablation.py --variants rrf --limit 2        # 冒烟
"""

from __future__ import annotations

import argparse
import os
import statistics
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")

from rag.rag_service import RagSummarizeService, _RERANK_DISABLED_REASON  # noqa: E402
from scripts.evaluate_rag import (  # noqa: E402
    TEST_CASES,
    evaluate_case,
    summarize,
    write_report_dir,
)
import utils.config_handler as config_handler  # noqa: E402
import rag.rag_service as rag_service_module  # noqa: E402

DEFAULT_TOP_K = 6

BASELINE: dict[str, Any] = {
    "mode": "hybrid",
    "fusion": "rrf",
    "gate": False,       # 消融一律关门限，测纯检索排序
    "rerank": "none",
    "preprocessor": "full",
    "chat_model": None,  # 非 None 时覆盖 VERTEX_MODEL_NAME（listwise 模型档次消融）
}

VARIANTS: dict[str, dict[str, Any]] = {
    # ── 组1：检索路与融合 ────────────────────────────────────────────────────
    "bm25_only":  {**BASELINE, "mode": "bm25_only"},
    "dense_only": {**BASELINE, "mode": "dense_only"},
    "weighted":   {**BASELINE, "fusion": "weighted"},
    "rrf":        {**BASELINE},
    # ── 组2：重排序策略（在 hybrid + RRF 之上叠加）──────────────────────────
    "rerank_none":        {**BASELINE},
    "rerank_vertex":      {**BASELINE, "rerank": "vertex"},          # Gemini 3.8 Flash listwise
    "rerank_native":      {**BASELINE, "rerank": "vertex_rank"},     # 原生 semantic-ranker-512@004
    # ── 组3：多语言查询预处理 ────────────────────────────────────────────────
    "preproc_off":       {**BASELINE, "preprocessor": "off"},
    "preproc_normalize": {**BASELINE, "preprocessor": "normalize"},
    # preproc_full 与 rrf 变体配置一致，报告里注明即可，不必重跑
}

GROUPS: dict[str, list[str]] = {
    "retrieval":  ["bm25_only", "dense_only", "weighted", "rrf"],
    "rerank":     ["rerank_none", "rerank_vertex", "rerank_native"],
    "preprocess": ["preproc_off", "preproc_normalize", "rrf"],
}


class _ConfigSnapshot:
    """保存/恢复 rag_conf 内存字典与环境变量，保证变体之间互不污染。"""

    def __init__(self):
        self._retrieval = dict(config_handler.rag_conf.get("retrieval") or {})
        self._rerank = dict(config_handler.rag_conf.get("rerank") or {})
        self._env = {k: os.environ.get(k) for k in ("FTSM_PREPROCESSOR", "VERTEX_MODEL_NAME")}

    @property
    def chat_model(self) -> str | None:
        return self._env.get("VERTEX_MODEL_NAME")

    def restore(self) -> None:
        config_handler.rag_conf["retrieval"] = dict(self._retrieval)
        config_handler.rag_conf["rerank"] = dict(self._rerank)
        for key, value in self._env.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        # 单例模型必须重建，否则恢复的环境变量不生效
        from model.factory import reset_models

        reset_models()


def apply_variant(variant: dict[str, Any], default_chat_model: str | None = None) -> None:
    retrieval = dict(config_handler.rag_conf.get("retrieval") or {})
    retrieval["mode"] = variant["mode"]
    retrieval["fusion"] = variant["fusion"]
    retrieval["gate"] = variant["gate"]
    config_handler.rag_conf["retrieval"] = retrieval

    rerank = dict(config_handler.rag_conf.get("rerank") or {})
    rerank["provider"] = variant["rerank"]
    config_handler.rag_conf["rerank"] = rerank

    os.environ["FTSM_PREPROCESSOR"] = variant["preprocessor"]

    # listwise 重排模型档次（rerank=vertex 时生效；None 还原为 .env 配置）
    chat_model = variant.get("chat_model") or default_chat_model
    if chat_model:
        os.environ["VERTEX_MODEL_NAME"] = chat_model

    # 模型档次变了必须重建工厂单例
    from model.factory import reset_models

    reset_models()

    # 清空进程级查询向量缓存：否则先跑的变体把 embedding 结果留给后面的变体，
    # 各变体的 LatencyAvg 不可比（指标 MRR/R@K 不受影响，但延迟列会失真）。
    rag_service_module._QUERY_VEC_CACHE.clear()

    # 重置进程内的精排降级状态：上一个变体的失败（如 local 缺依赖）不应连坐下一个变体
    rag_service_module._RERANK_DISABLED_REASON = None
    rag_service_module._RERANK_WARNED.clear()


def run_variant(
    name: str,
    variant: dict[str, Any],
    rag: RagSummarizeService,
    *,
    top_k: int,
    limit: int,
    report_root: Path,
) -> dict[str, Any]:
    cases = TEST_CASES[:limit] if limit else TEST_CASES
    rows = [evaluate_case(rag, case, with_answer=False, top_k=top_k) for case in cases]
    summary = summarize(rows, top_k)

    report_dir = report_root / name
    write_report_dir(rows, top_k, report_dir)

    print(
        f"[{name}] mode={variant['mode']} fusion={variant['fusion']} "
        f"rerank={variant['rerank']} preproc={variant['preprocessor']} -> "
        f"MRR={summary['mean_mrr']:.4f} R@{top_k}={summary[f'mean_recall_at_{top_k}']:.4f} "
        f"HitRate={summary['source_hit_rate']:.1%} LatencyAvg={summary['retrieval_latency_avg']}s"
    )
    return {"name": name, "variant": dict(variant), "summary": summary}


def print_comparison(results: list[dict[str, Any]], top_k: int) -> None:
    print("\n## 汇总对比（论文表格直接取数）\n")
    header = (
        f"| Variant | Mode | Fusion | Rerank | Preproc | MRR | "
        f"P@{top_k} | R@{top_k} | HitRate | LatencyAvg(s) | P90(s) |"
    )
    print(header)
    print("| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |")
    for item in results:
        s = item["summary"]
        v = item["variant"]
        print(
            f"| {item['name']} | {v['mode']} | {v['fusion']} | {v['rerank']} | "
            f"{v['preprocessor']} | {s['mean_mrr']:.4f} | "
            f"{s[f'mean_precision_at_{top_k}']:.4f} | {s[f'mean_recall_at_{top_k}']:.4f} | "
            f"{s['source_hit_rate']:.1%} | {s['retrieval_latency_avg']} | "
            f"{s['retrieval_latency_p90']} |"
        )

    # 延迟显著性参考：各组均值的标准差（样本即变体，仅作横向参考）
    latencies = [float(i["summary"]["retrieval_latency_avg"]) for i in results]
    if len(latencies) > 1:
        print(f"\nLatency avg across variants: mean={statistics.mean(latencies):.3f}s "
              f"stdev={statistics.stdev(latencies):.3f}s")


def main() -> None:
    parser = argparse.ArgumentParser(description="Run retrieval/rerank/preprocess ablation variants.")
    parser.add_argument("--group", choices=sorted(GROUPS), help="Run a predefined experiment group.")
    parser.add_argument(
        "--variants",
        type=str,
        default=None,
        help="Comma-separated variant names; overrides --group.",
    )
    parser.add_argument("--list-variants", action="store_true", help="List variants and exit.")
    parser.add_argument("--top-k", type=int, default=DEFAULT_TOP_K)
    parser.add_argument("--limit", type=int, default=0, help="Only run the first N cases (smoke).")
    parser.add_argument(
        "--report-dir",
        type=Path,
        default=ROOT / "results" / "ablation",
        help="Root directory for per-variant reports.",
    )
    args = parser.parse_args()

    if args.report_dir.resolve().is_relative_to((ROOT / "results/v3_105").resolve()):
        parser.error("Use a new report directory to preserve the v3 snapshot.")
    if args.top_k < 1:
        parser.error("--top-k must be positive")
    if args.list_variants:
        for name, variant in VARIANTS.items():
            print(f"{name}: {variant}")
        return

    if args.variants:
        names = [n.strip() for n in args.variants.split(",") if n.strip()]
        unknown = [n for n in names if n not in VARIANTS]
        if unknown:
            parser.error(f"Unknown variants: {unknown}. Use --list-variants to inspect.")
    elif args.group:
        names = GROUPS[args.group]
    else:
        parser.error("Provide --group or --variants.")

    snapshot = _ConfigSnapshot()
    rag = RagSummarizeService()
    results: list[dict[str, Any]] = []
    try:
        for name in names:
            apply_variant(VARIANTS[name], default_chat_model=snapshot.chat_model)
            results.append(
                run_variant(
                    name,
                    VARIANTS[name],
                    rag,
                    top_k=args.top_k,
                    limit=args.limit,
                    report_root=args.report_dir,
                )
            )
    finally:
        snapshot.restore()

    print_comparison(results, args.top_k)


if __name__ == "__main__":
    main()
