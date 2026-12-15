import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from model import factory as model_factory
from rag.ingestion import save_manifest
from services.chat_service import _is_cacheable_answer
from utils.semantic_cache import SemanticCache
from web_app import app, _env_path as _import_time_env_path


class AuditFixesTests(unittest.TestCase):
    def test_vertex_model_name_resolution_respects_chat_model_name(self) -> None:
        with patch.dict(os.environ, {"CHAT_MODEL_NAME": "gemini-3.8-flash"}, clear=False):
            os.environ.pop("VERTEX_MODEL_NAME", None)
            self.assertEqual(model_factory.resolve_chat_model_name(), "gemini-3.8-flash")

    def test_cacheable_answer_rejects_refusals_and_errors(self) -> None:
        self.assertFalse(_is_cacheable_answer(""))
        self.assertFalse(_is_cacheable_answer("Short answer"))
        self.assertFalse(
            _is_cacheable_answer(
                "The available UKM FTSM knowledge base does not contain enough confirmed information to answer this question."
            )
        )
        self.assertFalse(_is_cacheable_answer("I apologize, but I cannot answer that."))
        self.assertFalse(_is_cacheable_answer("\n\n[Error] Connection to model timed out."))
        self.assertTrue(
            _is_cacheable_answer(
                "The academic calendar for semester 1 begins on 6 October 2025.\n\nSources:\n- [1] academic_calendar.txt [Official material]"
            )
        )

    def test_admin_api_key_required_for_settings_and_crawler(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_env_path = Path(temp_dir) / ".env"
            temp_env_path.write_text("ADMIN_API_KEY=supersecretkey\n", encoding="utf-8")
            with (
                patch("web_app._env_path", temp_env_path),
                patch("web_app.semantic_cache") as mock_cache,
                patch("web_app.trigger_manual_crawl", return_value={"started": True}),
                patch.dict(os.environ, {"ADMIN_API_KEY": "supersecretkey"}, clear=False),
            ):
                mock_cache.clear.return_value = None
                with TestClient(app) as client:
                    res1 = client.post("/api/settings", json={"chat_model_name": "gemini-3.8-flash"})
                    self.assertEqual(res1.status_code, 401)

                    res2 = client.post(
                        "/api/settings",
                        headers={"X-Admin-Api-Key": "supersecretkey"},
                        json={"chat_model_name": "gemini-2.5-flash"},
                    )
                    self.assertEqual(res2.status_code, 200)

                    res3 = client.post("/api/knowledge/update")
                    self.assertEqual(res3.status_code, 401)

            if _import_time_env_path.exists():
                content = _import_time_env_path.read_text(encoding="utf-8")
                self.assertNotIn("CHAT_MODEL_NAME=gemini-2.5-flash\n", content)

    def test_max_dense_cosine_accepts_str_and_list_query(self) -> None:
        """Regression: _max_dense_cosine must accept both str and list[str]."""
        from langchain_core.documents import Document
        from rag.rag_service import RagSummarizeService

        class _FakeChroma:
            def get(self, ids=None, include=None):
                return {"embeddings": [[1.0, 0.0, 0.0, 0.0] for _ in ids]}

        class _FakeVectorStoreService:
            vector_store = _FakeChroma()

        docs = [
            Document(page_content="a", metadata={"chunk_id": "c1"}),
            Document(page_content="b", metadata={"chunk_id": "c2"}),
        ]
        service = RagSummarizeService.__new__(RagSummarizeService)
        service.vector_store = _FakeVectorStoreService()

        def _fake_vectors(texts):
            return [[1.0, 0.0, 0.0, 0.0] for _ in texts]

        with patch("rag.rag_service._query_vectors", side_effect=_fake_vectors):
            single = service._max_dense_cosine("hello", docs)
            multi = service._max_dense_cosine(["hello", "world"], docs)
            mixed = service._max_dense_cosine(["hello", "", "world"], docs)

        self.assertIsInstance(single, float)
        self.assertIsInstance(multi, float)
        self.assertAlmostEqual(single, multi)
        self.assertAlmostEqual(mixed, single)

    def test_semantic_cache_atomic_save_and_stats_persistence(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            cache_file = Path(temp_dir) / "test_cache.json"
            with patch("utils.semantic_cache.CACHE_FILE", cache_file):
                cache = SemanticCache()
                cache._entries = [{"question": "test", "answer": "ans", "vector": [0.1, 0.2], "created_at": 1000}]
                cache._hit_count = 5
                cache._miss_count = 3
                cache._save()

                self.assertTrue(cache_file.exists())
                self.assertFalse(cache_file.with_suffix(".tmp").exists())

                cache2 = SemanticCache()
                self.assertEqual(cache2._hit_count, 5)
                self.assertEqual(cache2._miss_count, 3)
                self.assertEqual(len(cache2._entries), 1)

    def test_atomic_save_manifest(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            manifest_file = Path(temp_dir) / "test_manifest.json"
            with patch("rag.ingestion.MANIFEST_PATH", manifest_file):
                save_manifest({"documents": {}})
                self.assertTrue(manifest_file.exists())
                self.assertFalse(manifest_file.with_suffix(".tmp").exists())


if __name__ == "__main__":
    unittest.main()
