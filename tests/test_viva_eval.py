from unittest.mock import Mock
from scripts.evaluate_rag import evaluate_case, summarize, DEFAULT_TOP_K, write_report_dir
from scripts.demo_snapshot import snapshot
from rag.rag_service import RagSummarizeService, NO_ANSWER_MESSAGE
from langchain_core.documents import Document

def test_single_pass_body_scoring(tmp_path):
    rag = Mock(spec=RagSummarizeService)
    rag.retriever_docs.return_value=[Document(page_content="A",metadata={"filename":"guide.txt"})]
    rag.generate_from_docs.return_value="See the guide."
    rag.format_response.return_value="See the guide.\nSources: library laboratory"
    case=dict(id="example",question="Where?",expected_sources=["guide"],expected_terms=["library","laboratory"])
    row=evaluate_case(rag,case,with_answer=True,top_k=DEFAULT_TOP_K)
    rag.retriever_docs.assert_called_once()
    assert row["answer_hit"] is False and row["full_response_hit"] is True
    assert row["source_hit"] and DEFAULT_TOP_K==6
    summary=summarize([row],6)
    assert summary["answerable_answer_hit_rate"]==0 and summary["answerable_full_response_hit_rate"]==1
    assert summary["experiment"]["bm25_min_matches"]==2
    write_report_dir([row],6,tmp_path)
    assert "Answer-only" in (tmp_path/"rag_eval.md").read_text()

def test_retrieval_only():
    rag=Mock(spec=RagSummarizeService)
    rag.retriever_docs.return_value=[]
    row=evaluate_case(rag,dict(id="empty",question="Where?"),with_answer=False,top_k=6)
    assert row["answer_hit"] is None
    rag.generate_from_docs.assert_not_called()

def test_legacy_response():
    rag=object.__new__(RagSummarizeService)
    rag.retriever_docs=Mock(return_value=[])
    assert rag.rag_summarize("Where?")==NO_ANSWER_MESSAGE
    rag.retriever_docs.assert_called_once()

def test_v3_reference():
    data=snapshot()
    assert (data["body"],data["full"],data["bare"],data["refusals"])==(77,83,59,19)
    assert [r["hits"] for r in data["ranking"]]==[72,75,77,78,81]
