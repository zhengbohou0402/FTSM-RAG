from typing import Any, Callable, Iterator

import time
from utils.request_metrics import active, ms

from services import conversation_client

# Fast smooth streaming cadence for cache hits (preserves instant 7.5x speedup).
_CACHE_CHUNK_CHARS = 24
_CACHE_CHUNK_DELAY_S = 0.002


_EXTRA_REFUSAL_MARKERS = (
    "does not contain enough confirmed information",
    "not contain enough confirmed information",
    "please verify through the official",
    "verify through the official",
    "apologize",
    "i cannot answer", "资料不足", "資料不足", "tidak mencukupi", "无法确认", "無法確認",
)


def _is_cacheable_answer(answer: str) -> bool:
    if not answer or len(answer.strip()) < 15:
        return False
    lower = answer.lower()
    try:
        from agent.react_agent import _REFUSAL_MARKERS
        if any(marker in lower for marker in _REFUSAL_MARKERS):
            return False
    except Exception:
        pass
    if any(marker in lower for marker in _EXTRA_REFUSAL_MARKERS):
        return False
    if "[error]" in lower:
        return False
    return True


def _stream_cached(text: str) -> Iterator[str]:
    for i in range(0, len(text), _CACHE_CHUNK_CHARS):
        yield text[i : i + _CACHE_CHUNK_CHARS]
        time.sleep(_CACHE_CHUNK_DELAY_S)


def stream_chat_answer(
    *,
    message: str,
    conversation_id: str,
    conversation_store: Any,
    semantic_cache: Any,
    get_agent: Callable[[], Any],
    cache_namespace: Callable[[], str],
    max_history_turns: int,
    student_id: str | None = None,
) -> Iterator[str]:
    def save_history(answer: str) -> None:
        title = message if len(message) <= 40 else f"{message[:40]}..."
        conversation_store.append_turn(
            conversation_id,
            user_content=message,
            assistant_content=answer,
            title=title or "New chat",
        )
        if student_id:
            conversation_client.append_turn(
                conversation_id,
                student_id,
                message,
                answer,
                title=title or "New chat",
            )

    # When the request comes through the gateway we have a verified student id:
    # ftsm-conversation is the source of truth for history (the local store may
    # not know conversations created there). Fall back to the local store ONLY
    # when ftsm-conversation is unavailable (returned None) or no student_id.
    metrics = active.get()
    started = time.perf_counter()
    remote_history = (
        conversation_client.recent_messages(conversation_id, student_id, max_history_turns)
        if student_id
        else None
    )
    if remote_history is not None:
        recent_history = remote_history
    else:
        recent_history = conversation_store.recent_messages(conversation_id, max_history_turns)

    if metrics is not None:
        metrics.update(historyMs=ms(started), historyStore="java" if remote_history is not None else "local",
                       cache="bypass" if recent_history else "miss")
    started = time.perf_counter()
    namespace = cache_namespace()
    if not recent_history:
        hit, cached_answer = semantic_cache.get(message, namespace=namespace)
        if metrics is not None:
            metrics["cacheMs"] = ms(started)
        if hit and cached_answer and "__THINK" not in cached_answer and "__THOUGHT" not in cached_answer:
            if metrics is not None:
                metrics["cache"] = "hit"
            yield "__THINK__Semantic Cache Hit (cos ≥ 0.92) — instant grounded response__ENDTHINK__"
            save_history(cached_answer)
            yield from _stream_cached(cached_answer)
            return

    agent_start=time.perf_counter()
    result_chunks: list[str] = []
    had_error = False
    try:
        for chunk in get_agent().execute_stream(message, history=recent_history):
            if not chunk:
                continue
            if chunk.startswith("__THINK__") or chunk.startswith("__THOUGHT__"):
                yield chunk
                continue
            result_chunks.append(chunk)
            yield chunk
    except Exception as exc:
        had_error = True
        if metrics is not None:
            metrics["error"] = True
        err_msg = f"\n\n[Error] {exc}"
        result_chunks.append(err_msg)
        yield err_msg

    if metrics is not None:
        metrics["agentMs"] = ms(agent_start)
    final_answer = "".join(result_chunks).strip()
    if final_answer:
        if not had_error and not recent_history and _is_cacheable_answer(final_answer):
            semantic_cache.set(message, final_answer, namespace=namespace)
        save_history(final_answer)
