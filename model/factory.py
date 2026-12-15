"""
Google Vertex AI model factory for FTSM-RAG (chat & embeddings).

- Chat generation: Gemini 4 Hydrogen (`gemini-4-hydrogen` default) via `ChatVertexAI`.
- Dense embeddings: `gemini-embedding-001` (3072-dim L2-normalised) via `VertexAIEmbeddings`.
- Lazy singleton initialisation so importing modules without credentials never crashes.
"""

import os
import threading
from abc import ABC, abstractmethod
from typing import Optional

from langchain_core.embeddings import Embeddings
from langchain_core.language_models.chat_models import BaseChatModel

from utils.config_handler import rag_conf

DEFAULT_VERTEX_CHAT_MODEL = "gemini-4-hydrogen"
DEFAULT_VERTEX_EMBEDDING_MODEL = "gemini-embedding-001"


def resolve_backend() -> str:
    """Active LLM backend identifier (unified on Google Vertex AI)."""
    return "vertex"


def resolve_chat_model_name() -> str:
    return (
        os.getenv("VERTEX_MODEL_NAME", "").strip()
        or os.getenv("CHAT_MODEL_NAME", "").strip()
        or rag_conf.get("chat_model_name", DEFAULT_VERTEX_CHAT_MODEL)
        or DEFAULT_VERTEX_CHAT_MODEL
    )


def resolve_embedding_model_name() -> str:
    """Active embedding model name (part of vector index fingerprint)."""
    return (
        os.getenv("VERTEX_EMBEDDING_MODEL", "").strip()
        or rag_conf.get("embedding_model_name", DEFAULT_VERTEX_EMBEDDING_MODEL)
        or DEFAULT_VERTEX_EMBEDDING_MODEL
    )


def _ensure_vertex_adc_path() -> None:
    """Resolve container path `/ftsm/.gcp/...` automatically when running on host."""
    adc = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if adc and not os.path.exists(adc) and adc.startswith("/ftsm/"):
        from utils.path_tool import get_abs_path

        local_candidate = get_abs_path(adc[len("/ftsm/") :])
        if os.path.exists(local_candidate):
            os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = local_candidate


class BaseModelFactory(ABC):
    @abstractmethod
    def generator(self) -> Optional[Embeddings | BaseChatModel]:
        pass


class ChatModelFactory(BaseModelFactory):
    def __init__(
        self,
        streaming: bool = False,
        include_thoughts: bool = False,
        model_name: str | None = None,
    ):
        self.streaming = streaming
        self.include_thoughts = include_thoughts
        self.model_name = (model_name or "").strip() or None

    def generator(self) -> BaseChatModel:
        _ensure_vertex_adc_path()
        from langchain_google_vertexai import ChatVertexAI

        kwargs: dict = {
            "model": self.model_name or resolve_chat_model_name(),
            "project": os.getenv("VERTEX_PROJECT_ID", "").strip(),
            "location": os.getenv("VERTEX_LOCATION", "global").strip() or "global",
            "streaming": self.streaming,
        }
        if self.include_thoughts:
            kwargs["include_thoughts"] = True
        return ChatVertexAI(**kwargs)


class EmbeddingsFactory(BaseModelFactory):
    def generator(self) -> Embeddings:
        _ensure_vertex_adc_path()
        from langchain_google_vertexai import VertexAIEmbeddings

        return VertexAIEmbeddings(
            model=resolve_embedding_model_name(),
            project=os.getenv("VERTEX_PROJECT_ID", "").strip(),
            location=os.getenv("VERTEX_LOCATION", "global").strip() or "global",
        )


def create_chat_model(
    *,
    streaming: bool = False,
    include_thoughts: bool = False,
    model_name: str | None = None,
) -> BaseChatModel:
    return ChatModelFactory(
        streaming=streaming,
        include_thoughts=include_thoughts,
        model_name=model_name,
    ).generator()


# ── Thread-safe lazy singletons ──────────────────────────────────────────────
_chat_model: Optional[BaseChatModel] = None
_embed_model: Optional[Embeddings] = None
_model_lock = threading.Lock()


def get_chat_model() -> BaseChatModel:
    global _chat_model
    if _chat_model is None:
        with _model_lock:
            if _chat_model is None:
                _chat_model = create_chat_model()
    return _chat_model


def get_embed_model() -> Embeddings:
    global _embed_model
    if _embed_model is None:
        with _model_lock:
            if _embed_model is None:
                _embed_model = EmbeddingsFactory().generator()
    return _embed_model


def reset_models() -> None:
    """Rebuild model clients after runtime configuration updates."""
    global _chat_model, _embed_model
    with _model_lock:
        _chat_model = None
        _embed_model = None
