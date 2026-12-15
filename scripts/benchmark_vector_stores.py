"""
论文第四章 4.3.1 / 4.3.2 向量库基准实验。

对比对象（同一批 967 个 chunk、同一批向量，零 embedding API 调用）：
  存储后端（Table 4.3.1）：
    - Chroma HNSW (persistent, 默认 L2 空间) —— 生产现役
    - Chroma HNSW cosine / ip 空间（新建临时 collection）
    - FAISS IndexFlatL2（暴力精确检索，CPU）
    - InMemoryVectorStore（余弦暴力检索）
  距离度量（Table 4.3.2）：Chroma 的 l2 / cosine / ip 三档
    理论预期：gemini-embedding-001 输出已 L2 归一化 → 三种度量排序数学等价。

Ground truth：numpy 暴力余弦 top-12（归一化向量点积）。
Recall@12 = 各后端 top-12 与暴力 top-12 的重合率。

关键实现：PrecomputedEmbeddings 包装器 —— add_documents 时按文本哈希返回
已存向量（不发 embedding RPC），查询向量用真实 embedding 模型算一次并跨库复用，
保证"同批数据 + 同批查询向量"的公平对比。

用法：
    python scripts/benchmark_vector_stores.py                # 全量（15 条查询）
    python scripts/benchmark_vector_stores.py --limit 3      # 冒烟
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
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

import numpy as np  # noqa: E402
from langchain_core.documents import Document  # noqa: E402
from langchain_core.embeddings import Embeddings  # noqa: E402
from langchain_core.vectorstores import InMemoryVectorStore  # noqa: E402

from model.factory import get_embed_model  # noqa: E402
from scripts.evaluate_rag import TEST_CASES  # noqa: E402
from utils.config_handler import chroma_conf  # noqa: E402

TOP_K = 12
BENCH_DIR = ROOT / "results" / "vector_bench"


class PrecomputedEmbeddings(Embeddings):
    """文档向量走预计算映射（零 RPC），查询向量走真实模型（带备忘）。"""

    def __init__(self, doc_vectors: dict[str, list[float]], real: Embeddings):
        self._doc_vectors = doc_vectors
        self._real = real
        self._query_cache: dict[str, list[float]] = {}
        self.query_rpc_count = 0

    @staticmethod
    def _key(text: str) -> str:
        return hashlib.sha256(text.encode("utf-8")).hexdigest()

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._doc_vectors[self._key(t)] for t in texts]

    def embed_query(self, text: str) -> list[float]:
        key = self._key(text)
        if key not in self._query_cache:
            self._query_cache[key] = self._real.embed_query(text)
            self.query_rpc_count += 1
        return self._query_cache[key]


def export_corpus() -> tuple[list[Document], np.ndarray]:
    """从生产 Chroma 导出 967 条 chunk（文本 + 元数据 + 已存向量）。"""
    import chromadb

    client = chromadb.PersistentClient(path=str(ROOT / chroma_conf["persist_directory"]))
    collection = client.get_collection(chroma_conf["collection_name"])
    raw = collection.get(include=["documents", "metadatas", "embeddings"])
    docs = [
        Document(page_content=text, metadata=meta or {})
        for text, meta in zip(raw["documents"], raw["metadatas"])
    ]
    matrix = np.asarray(raw["embeddings"], dtype=np.float32)
    print(f"exported corpus: {len(docs)} chunks, dim={matrix.shape[1]}")
    return docs, matrix


def brute_force_topk(matrix: np.ndarray, query_vec: list[float], k: int) -> set[int]:
    """精确余弦 top-K（向量已归一化，点积即余弦）。"""
    sims = matrix @ np.asarray(query_vec, dtype=np.float32)
    return set(np.argsort(-sims)[:k].tolist())


def timed_build(builder, label: str) -> tuple[Any, float]:
    started = time.perf_counter()
    store = builder()
    elapsed = time.perf_counter() - started
    print(f"  built {label}: {elapsed:.3f}s")
    return store, elapsed


def dir_size(path: Path) -> int:
    return sum(f.stat().st_size for f in path.rglob("*") if f.is_file()) if path.exists() else 0


def build_stores(docs: list[Document], matrix: np.ndarray, pre: PrecomputedEmbeddings, workdir: Path) -> list[dict[str, Any]]:
    stores: list[dict[str, Any]] = []

    # ── Chroma 三种距离空间（临时持久化目录）────────────────────────────────
    from langchain_chroma import Chroma

    for space in ("l2", "cosine", "ip"):
        persist_dir = workdir / f"chroma_{space}"
        shutil.rmtree(persist_dir, ignore_errors=True)
        persist_dir.mkdir(parents=True)

        def build_chroma(space=space, persist_dir=persist_dir):
            store = Chroma(
                collection_name=f"bench_{space}",
                embedding_function=pre,
                persist_directory=str(persist_dir),
                collection_metadata={"hnsw:space": space},
            )
            store.add_documents(docs, ids=[str(i) for i in range(len(docs))])
            return store

        store, build_time = timed_build(build_chroma, f"chroma/{space}")
        stores.append({
            "name": f"chroma_{space}",
            "backend": "Chroma HNSW",
            "metric": space,
            "store": store,
            "build_time": build_time,
            "persistent": True,
            "metadata_filter": True,
            "disk_bytes": dir_size(persist_dir),
        })

    # ── FAISS IndexFlatL2（暴力精确，CPU）────────────────────────────────────
    from langchain_community.vectorstores import FAISS

    store, build_time = timed_build(lambda: FAISS.from_documents(docs, pre), "faiss_flatl2")
    stores.append({
        "name": "faiss_flatl2",
        "backend": "FAISS IndexFlatL2",
        "metric": "l2",
        "store": store,
        "build_time": build_time,
        "persistent": True,  # save_local 可持久化，但无元数据过滤与增量管理
        "metadata_filter": False,
        "disk_bytes": 0,
    })

    # ── InMemoryVectorStore（余弦暴力）───────────────────────────────────────
    store, build_time = timed_build(lambda: InMemoryVectorStore.from_documents(docs, pre), "inmemory")
    stores.append({
        "name": "inmemory",
        "backend": "InMemoryVectorStore",
        "metric": "cosine",
        "store": store,
        "build_time": build_time,
        "persistent": False,
        "metadata_filter": True,  # 支持过滤但重启即失
        "disk_bytes": 0,
    })
    return stores


def main() -> None:
    parser = argparse.ArgumentParser(description="Vector store backend & metric benchmark.")
    parser.add_argument("--limit", type=int, default=0, help="Only use the first N test queries.")
    parser.add_argument("--repeats", type=int, default=3, help="Latency measurement loops.")
    args = parser.parse_args()

    BENCH_DIR.mkdir(parents=True, exist_ok=True)
    workdir = BENCH_DIR / "stores"
    workdir.mkdir(parents=True, exist_ok=True)

    docs, matrix = export_corpus()
    real_embedder = get_embed_model()
    pre = PrecomputedEmbeddings({PrecomputedEmbeddings._key(d.page_content): v.tolist() for d, v in zip(docs, matrix)}, real_embedder)

    # 查询向量：真实 embedding，全部就绪后再计时（embedding RPC 不计入各库延迟）
    queries = TEST_CASES[: args.limit] if args.limit else TEST_CASES
    query_vecs = [real_embedder.embed_query(q["question"]) for q in queries]
    print(f"queries: {len(query_vecs)} (embedding RPC done once, reused across stores)")

    # 暴力精确 ground truth
    ground_truth = [brute_force_topk(matrix, qv, TOP_K) for qv in query_vecs]

    # 文本哈希 → 语料索引集合（语料含 37 条重复拷贝，须按集合对账，否则 Recall 失真）
    text_to_idxs: dict[str, set[int]] = {}
    for i, d in enumerate(docs):
        text_to_idxs.setdefault(PrecomputedEmbeddings._key(d.page_content), set()).add(i)

    stores = build_stores(docs, matrix, pre, workdir)

    results: list[dict[str, Any]] = []
    for entry in stores:
        store = entry["store"]
        recalls: list[float] = []
        loop_medians: list[float] = []
        for _ in range(args.repeats):
            per_query: list[float] = []
            for qv, truth in zip(query_vecs, ground_truth):
                t0 = time.perf_counter()
                hits = store.similarity_search_by_vector(qv, k=TOP_K)
                per_query.append((time.perf_counter() - t0) * 1000)
                # 命中判定：返回文本哈希展开为语料索引集合后与暴力 top-K 求交
                returned = {PrecomputedEmbeddings._key(h.page_content) for h in hits}
                got = set().union(*(text_to_idxs[k] for k in returned if k in text_to_idxs))
                recalls.append(len(got & truth) / TOP_K)
            loop_medians.append(statistics.median(per_query))

        results.append({
            "name": entry["name"],
            "backend": entry["backend"],
            "metric": entry["metric"],
            "build_time": round(entry["build_time"], 3),
            "query_latency_ms": round(statistics.median(loop_medians), 3),
            "latency_all_loops": [round(x, 3) for x in loop_medians],
            "recall_at_12": round(statistics.mean(recalls), 4),
            "persistent": entry["persistent"],
            "metadata_filter": entry["metadata_filter"],
            "disk_bytes": entry["disk_bytes"],
        })
        print(
            f"[{entry['name']}] build={entry['build_time']:.3f}s "
            f"latency={results[-1]['query_latency_ms']}ms recall@12={results[-1]['recall_at_12']:.4f}"
        )

    # ── 输出 Markdown + JSON ────────────────────────────────────────────────
    out_md = BENCH_DIR / "vector_bench.md"
    out_json = BENCH_DIR / "vector_bench.json"
    lines = [
        "# Vector Store Benchmark (Thesis 4.3.1 / 4.3.2)",
        "",
        f"- Generated: {datetime.now().isoformat(timespec='seconds')}",
        f"- Corpus: {len(docs)} chunks (exported from production chroma_db_ftsm)",
        f"- Queries: {len(query_vecs)} thesis test questions; ground truth = exact cosine top-{TOP_K} (numpy)",
        "",
        "## Table 4.3.1 Storage backends",
        "",
        "| Backend | Metric | Build (s) | Query (ms) | Recall@12 | Persistent | Metadata filter |",
        "| --- | --- | ---: | ---: | ---: | --- | --- |",
    ]
    for r in results:
        lines.append(
            f"| {r['backend']} | {r['metric']} | {r['build_time']} | {r['query_latency_ms']} | "
            f"{r['recall_at_12']:.4f} | {'yes' if r['persistent'] else 'no'} | "
            f"{'yes' if r['metadata_filter'] else 'no'} |"
        )
    chroma_rows = [r for r in results if r["backend"] == "Chroma HNSW"]
    lines += [
        "",
        "## Table 4.3.2 Distance metrics in Chroma",
        "",
        "Expected: gemini-embedding-001 returns L2-normalized vectors, so l2 / cosine / ip rankings are mathematically equivalent.",
        "",
        "| Space | Build (s) | Query (ms) | Recall@12 |",
        "| --- | ---: | ---: | ---: |",
    ]
    for r in chroma_rows:
        lines.append(f"| {r['metric']} | {r['build_time']} | {r['query_latency_ms']} | {r['recall_at_12']:.4f} |")

    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    out_json.write_text(json.dumps({"results": results}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nwrote {out_md} and {out_json}")


if __name__ == "__main__":
    main()
