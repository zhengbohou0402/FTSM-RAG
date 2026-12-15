"""
消融结果的按类别（category）细分分析。

总体指标会被类别构成稀释（如英文题占多数时，多语言扩展的收益被掩盖、
噪声被放大）。本脚本把每个变体的 per-case 结果按 category 拆开，
输出 变体 × 类别 矩阵，并给出与基线变体的差值表。

用法：
    python scripts/analyze_ablation.py --root results/ablation \
        --baseline rrf --variants bm25_only,dense_only,weighted,rrf,preproc_off,preproc_normalize
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]

CATEGORIES = ("positive", "multilingual", "robustness", "safety", "negative")


def load_variant(root: Path, name: str) -> dict[str, Any] | None:
    path = root / name / "rag_eval.json"
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def per_category_metrics(results: list[dict[str, Any]], top_k: int) -> dict[str, dict[str, float]]:
    out: dict[str, dict[str, float]] = {}
    for cat in CATEGORIES:
        rows = [r for r in results if r.get("category") == cat and r.get("source_hit") is not None]
        if not rows:
            continue
        out[cat] = {
            "n": len(rows),
            "mrr": sum(r["mrr"] for r in rows) / len(rows),
            f"recall_at_{top_k}": sum(r[f"recall_at_{top_k}"] for r in rows) / len(rows),
            "hit_rate": sum(1 for r in rows if r["source_hit"]) / len(rows),
        }
    return out


def fmt(m: dict[str, float] | None, top_k: int) -> str:
    if m is None:
        return "-"
    return f"{m['mrr']:.3f} / {m[f'recall_at_{top_k}']:.3f} / {m['hit_rate']:.1%}"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=ROOT / "results" / "ablation")
    parser.add_argument("--baseline", default="rrf")
    parser.add_argument("--variants", type=str, required=True)
    parser.add_argument("--top-k", type=int, default=6)
    args = parser.parse_args()

    names = [n.strip() for n in args.variants.split(",") if n.strip()]
    loaded: dict[str, dict[str, Any]] = {}
    for name in names:
        data = load_variant(args.root, name)
        if data is None:
            print(f"skip {name}: no rag_eval.json")
            continue
        loaded[name] = {
            "cases": {r["id"]: r for r in data["results"]},
            "metrics": per_category_metrics(data["results"], args.top_k),
        }

    base = loaded.get(args.baseline)
    if base is None:
        raise SystemExit(f"baseline {args.baseline} not loaded")

    lines = [
        f"# Ablation per-category analysis (baseline={args.baseline}, top-k={args.top_k})",
        "",
        "MRR / R@K / HitRate per category:",
        "",
        f"| Variant | " + " | ".join(f"{c} (n)" for c in CATEGORIES) + " |",
        "| --- | " + " | ".join("---:" for _ in CATEGORIES) + " |",
    ]
    for name, data in loaded.items():
        cells = []
        for cat in CATEGORIES:
            m = data["metrics"].get(cat)
            cells.append(fmt(m, args.top_k) + (f" ({int(m['n'])})" if m else ""))
        lines.append(f"| {name} | " + " | ".join(cells) + " |")

    lines += [
        "",
        f"Delta vs baseline ({args.baseline}): Δ HitRate (percentage points)",
        "",
        f"| Variant | " + " | ".join(CATEGORIES) + " |",
        "| --- | " + " | ".join("---:" for _ in CATEGORIES) + " |",
    ]
    for name, data in loaded.items():
        if name == args.baseline:
            continue
        cells = []
        for cat in CATEGORIES:
            m, b = data["metrics"].get(cat), base["metrics"].get(cat)
            if m is None or b is None:
                cells.append("-")
            else:
                delta = (m["hit_rate"] - b["hit_rate"]) * 100
                sign = "+" if delta >= 0 else ""
                cells.append(f"{sign}{delta:.1f}pp")
        lines.append(f"| {name} | " + " | ".join(cells) + " |")

    out_path = args.root / "analysis.md"
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    print(f"\nwrote {out_path}")


if __name__ == "__main__":
    main()
