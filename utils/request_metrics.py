"""One mutable collector per request. Only stage timings and counts cross the wire."""
from contextvars import ContextVar
from time import perf_counter

active: ContextVar[dict | None] = ContextVar("ftsm_metrics",default=None)

def ms(start):
    return round((perf_counter()-start)*1000,2)

def record_search(trace, count, start):
    item={k:trace[k] for k in ("preprocessMs","recallMs","embeddingMs","vectorSearchMs","bm25Ms","fusionMs","rerankMs","rerankProvider",
          "rerankApplied","rerankDegraded","rerankCandidates","denseCount","bm25Count") if k in trace}
    item.update(totalMs=ms(start),chunks=count)
    trace["retrieval"]=item
    collector=active.get()
    if collector is not None:
        collector["searches"].append(item)
