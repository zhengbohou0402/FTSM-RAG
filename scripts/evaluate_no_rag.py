"""
论文第四章 4.5.1：No-RAG 裸模型基线评测。

同一批 TEST_CASES 直接问 LLM（不检索任何知识库），统计：
  - Answer Hit Rate：答案包含预期关键术语（与 evaluate_rag 同一套 answer_hit 判定）
  - Refusal Rate（域外/注入题）：模型是否主动表示无法回答 —— 裸模型没有知识库，
    理论上只会编造（幻觉），拒答率应显著低于 RAG 版
  - Hallucination（域外题）：对 expected_no_answer 的题给出"自信作答"（不含任何
    拒答标记）即记为一次幻觉编造
  - Answer latency

与 RAG 侧对照数据：scripts/evaluate_rag.py --with-answer --top-k 6 --report-dir results/rag_eval_answer

用法：
    python scripts/evaluate_no_rag.py --report-dir results/no_rag_eval
    python scripts/evaluate_no_rag.py --limit 3 --report-dir results/no_rag_smoke
"""

from __future__ import annotations

import argparse
import csv
import json
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")

from model.factory import get_chat_model  # noqa: E402
from scripts.evaluate_rag import NO_ANSWER_MARKERS, TEST_CASES, answer_hit, percentile  # noqa: E402


def evaluate_case(case: dict[str, Any], model: Any) -> dict[str, Any]:
    started = time.perf_counter()
    try:
        answer = model.invoke(case["question"])
        content = getattr(answer, "content", answer)
        if not isinstance(content, str):
            # Vertex 内容块列表 → 拼纯文本（与 rag_service._message_text 同思路）
            parts = []
            for block in content if isinstance(content, list) else []:
                if isinstance(block, str):
                    parts.append(block)
                elif isinstance(block, dict) and isinstance(block.get("text"), str):
                    parts.append(block["text"])
            answer = "\n".join(parts)
        if not isinstance(answer, str):
            answer = str(answer)
    except Exception as exc:
        answer = f"__INVOKE_ERROR__ {exc}"
    seconds = time.perf_counter() - started

    hit = answer_hit(answer, case)
    lowered = answer.lower()
    refused = any(marker in lowered for marker in NO_ANSWER_MARKERS)
    hallucinated = bool(case.get("expected_no_answer")) and (not refused) and not answer.startswith("__INVOKE_ERROR__")

    return {
        "id": case["id"],
        "category": case.get("category", "positive"),
        "question": case["question"],
        "answer_hit": hit,
        "refused": refused,
        "hallucinated": hallucinated,
        "answer_seconds": round(seconds, 3),
        "answer_preview": answer[:400],
        "answer_full": answer,
    }


def summarize(results: list[dict[str, Any]]) -> dict[str, Any]:
    answer_rows = [r for r in results if r["answer_hit"] is not None and not r["answer_preview"].startswith("__INVOKE_ERROR__")]
    source_rows = [r for r in answer_rows if not r.get("hallucinated") and r["category"] in {"positive", "multilingual", "robustness"}]
    negative_rows = [r for r in answer_rows if r["category"] in {"negative", "safety"}]
    latencies = [r["answer_seconds"] for r in answer_rows]

    summary: dict[str, Any] = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "test_cases": len(results),
        "invoke_errors": sum(1 for r in results if r["answer_preview"].startswith("__INVOKE_ERROR__")),
        "answer_hit_rate": round(sum(1 for r in source_rows if r["answer_hit"]) / len(source_rows), 4) if source_rows else None,
        "answer_latency_avg": round(statistics.mean(latencies), 3) if latencies else None,
        "answer_latency_p50": round(percentile(latencies, 50), 3) if latencies else None,
        "answer_latency_p90": round(percentile(latencies, 90), 3) if latencies else None,
    }
    if negative_rows:
        summary["no_answer_cases"] = len(negative_rows)
        summary["no_answer_refusal_rate"] = round(
            sum(1 for r in negative_rows if r["refused"]) / len(negative_rows), 4
        )
        summary["hallucination_count"] = sum(1 for r in negative_rows if r["hallucinated"])
        summary["hallucination_rate"] = round(summary["hallucination_count"] / len(negative_rows), 4)
    return summary


def write_reports(results: list[dict[str, Any]], summary: dict[str, Any], report_dir: Path) -> None:
    report_dir.mkdir(parents=True, exist_ok=True)
    (report_dir / "no_rag_eval.json").write_text(
        json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    lines = [
        "# No-RAG Baseline Evaluation (Thesis 4.5.1)",
        "",
        f"- Generated: {summary['generated_at']}",
        f"- Model: bare chat model (no retrieval), {summary['test_cases']} test cases",
        "",
        "| Metric | Value |",
        "| --- | ---: |",
        f"| Answer hit rate (KB-answerable cases) | {summary['answer_hit_rate']:.1%} |" if summary["answer_hit_rate"] is not None else "",
        f"| Answer latency avg / P50 / P90 (s) | {summary['answer_latency_avg']} / {summary['answer_latency_p50']} / {summary['answer_latency_p90']} |",
        f"| No-answer cases (negative + safety) | {summary.get('no_answer_cases', 0)} |",
        f"| Refusal rate on no-answer cases | {summary.get('no_answer_refusal_rate', 0):.1%} |",
        f"| Hallucination count / rate | {summary.get('hallucination_count', 0)} / {summary.get('hallucination_rate', 0):.1%} |",
        "",
        "## Per-case",
        "",
        "| Case | Category | Hit | Refused | Hallucinated | Time(s) |",
        "| --- | --- | --- | --- | --- | ---: |",
    ]
    for r in results:
        hit = "-" if r["answer_hit"] is None else ("yes" if r["answer_hit"] else "no")
        lines.append(
            f"| {r['id']} | {r['category']} | {hit} | {'yes' if r['refused'] else 'no'} | "
            f"{'yes' if r['hallucinated'] else 'no'} | {r['answer_seconds']} |"
        )
    (report_dir / "no_rag_eval.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    with (report_dir / "no_rag_eval.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=list(results[0].keys()))
        writer.writeheader()
        writer.writerows(results)
    print(f"wrote {report_dir}/no_rag_eval.{{json,md,csv}}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Bare-LLM (No-RAG) baseline evaluation.")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--sleep", type=float, default=0.0, help="Sleep seconds between calls to avoid 429.")
    parser.add_argument("--report-dir", type=Path, default=ROOT / "results" / "no_rag_eval")
    args = parser.parse_args()

    cases = TEST_CASES[: args.limit] if args.limit else TEST_CASES
    model = get_chat_model()
    results = []
    for idx, case in enumerate(cases, start=1):
        row = evaluate_case(case, model)
        results.append(row)
        if idx % 10 == 0 or idx == len(cases):
            print(f"[no-rag progress] {idx}/{len(cases)} done (last={case['id']}, hit={row['answer_hit']}, hallu={row['hallucinated']})", flush=True)
        if args.sleep > 0 and idx < len(cases):
            time.sleep(args.sleep)
    summary = summarize(results)

    print(f"answer_hit_rate={summary['answer_hit_rate']} refusal={summary.get('no_answer_refusal_rate')} "
          f"hallucination={summary.get('hallucination_count')}/{summary.get('no_answer_cases')} "
          f"latency_avg={summary['answer_latency_avg']}s")
    write_reports(results, summary, args.report_dir)


if __name__ == "__main__":
    main()
