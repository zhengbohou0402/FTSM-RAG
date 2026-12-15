import re
from time import perf_counter
from utils.request_metrics import active, ms

from langchain.agents import create_agent

from agent.tools.agent_tools import rag_summarize
from agent.tools.middleware import log_before_model, monitor_tool
from model.factory import create_chat_model
from utils.prompt_loader import load_system_prompts
from utils.answer_language import instruction

_SOURCES_HEADING_RE = re.compile(
    r"(?m)^\s*(?:#{1,6}\s*)?\*{0,2}\s*sources:?\s*\*{0,2}\s*$",
    re.IGNORECASE,
)
_REFUSAL_MARKERS = (
    "does not contain enough confirmed information",
    "does not confirm the answer",
    "does not contain the answer",
    "not mentioned in the available",
    "没有足够确认的信息",
    "未包含",
    "没有提及",
    "无法确认",
    "tiada maklumat",
)


def _extract_sources_trailer(tool_output: str) -> str:
    """从 rag_summarize 工具返回中提取尾部的 Source reliability + Sources 块。"""
    if not tool_output or "\nSources:\n" not in tool_output:
        return ""
    idx = tool_output.find("\nSource reliability:")
    if idx != -1:
        return tool_output[idx + 1 :].strip()
    src_idx = tool_output.find("\nSources:\n")
    return tool_output[src_idx + 1 :].strip() if src_idx != -1 else ""


def _count_source_items(trailer: str) -> int:
    if not trailer:
        return 0
    return sum(1 for line in trailer.splitlines() if line.strip().startswith("- ["))


def _split_content_blocks(raw_content) -> tuple[str, str]:
    """分离 Vertex AI Gemini 流式内容块中的原生思考 (thinking) 与正文 (text)。"""
    if not raw_content:
        return "", ""
    if isinstance(raw_content, str):
        return "", raw_content
    if isinstance(raw_content, list):
        thoughts: list[str] = []
        texts: list[str] = []
        for part in raw_content:
            if isinstance(part, dict):
                ptype = part.get("type")
                if ptype == "thinking" or part.get("thought") is True:
                    t = part.get("thinking") or part.get("text") or ""
                    if t:
                        thoughts.append(str(t))
                elif "text" in part and part.get("text"):
                    texts.append(str(part["text"]))
            elif isinstance(part, str):
                texts.append(part)
        return "".join(thoughts), "".join(texts)
    return "", str(raw_content)


class ReactAgent:
    def __init__(self, model_name: str | None = None, language: str = "en"):
        self.agent = create_agent(
            model=create_chat_model(
                streaming=True,
                include_thoughts=True,
                model_name=model_name,
            ),
            system_prompt=load_system_prompts()+"\n"+instruction(language),
            tools=[rag_summarize],
            middleware=[monitor_tool, log_before_model],
        )

    def execute_stream(self, query: str, history: list[dict] | None = None):
        """
        Args:
            query:   当前用户消息
            history: 历史消息列表，格式 [{"role": "user"/"assistant", "content": "..."}]
                     最多传最近 N 轮，由调用方控制长度
        """
        messages = list(history) if history else []
        messages.append({"role": "user", "content": query})
        input_dict = {"messages": messages}

        tool_search_emitted = False
        sources_trailer = ""
        emitted_parts: list[str] = []

        response_start = perf_counter()
        for message_chunk, metadata in self.agent.stream(
            input_dict,
            stream_mode="messages",
            context={"report": False},
        ):
            node = metadata.get("langgraph_node")
            if node == "tools":
                response_start = perf_counter()
                tool_text = str(getattr(message_chunk, "content", "") or "")
                extracted = _extract_sources_trailer(tool_text)
                if extracted:
                    sources_trailer = extracted
                    n_sources = _count_source_items(extracted)
                    yield f"__THINK__Retrieved {n_sources} reference chunks__ENDTHINK__"
                elif any(marker in tool_text.lower() for marker in _REFUSAL_MARKERS):
                    yield "__THINK__Grounding Gate: insufficient confirmed FTSM evidence__ENDTHINK__"
                continue

            if node == "model":
                raw_content = getattr(message_chunk, "content", "") or ""
                thought_text, answer_text = _split_content_blocks(raw_content)
                tool_calls = getattr(message_chunk, "tool_calls", None)
                tool_call_chunks = getattr(message_chunk, "tool_call_chunks", None)

                if thought_text:
                    yield f"__THOUGHT__{thought_text}__ENDTHOUGHT__"

                if tool_calls and not tool_search_emitted:
                    tool_search_emitted = True
                    yield "__THINK__Searching UKM FTSM knowledge base (Hybrid Chroma + BM25 → RRF → Semantic Ranker)__ENDTHINK__"

                if tool_call_chunks:
                    continue

                if answer_text and not tool_calls:
                    emitted_parts.append(answer_text)
                    yield answer_text

        metrics = active.get()
        if metrics is not None:
            metrics["finalResponseMs"] = ms(response_start)
        full_answer = "".join(emitted_parts).strip()
        if (
            sources_trailer
            and full_answer
            and not _SOURCES_HEADING_RE.search(full_answer)
            and not any(marker in full_answer.lower() for marker in _REFUSAL_MARKERS)
        ):
            yield f"\n\n{sources_trailer}"


if __name__ == "__main__":
    agent = ReactAgent()
    for chunk in agent.execute_stream("What facilities are available at UKM FTSM?"):
        print(chunk, end="", flush=True)
