import json
from pathlib import Path
from unittest.mock import Mock
import pytest
from utils.answer_language import response_language, no_answer
from utils.request_metrics import active, record_search
from scripts.career_eval import replay, aggregate
from time import perf_counter

@pytest.mark.parametrize("query,expected",[
    ("Where is the FTSM library?","en"), ("Bagaimana saya boleh ke FTSM?","ms"),
    ("請問校車在哪裡？","zh-Hant"), ("图书馆在哪里？","zh-Hans"),
    ("请用英文回答校车路线","en"),("Reply in traditional Chinese about UKM","zh-Hant"),
    ("请用马来语回答","ms"), ("What is the timetable for Bahasa Melayu?","en"),
])
def test_languages(query,expected):
    assert response_language(query)==expected

def test_no_answer_translations():
    assert len({no_answer(code,"unknown") for code in ["en","zh-Hant","zh-Hans","ms"]})==4

def test_interleaved_trace():
    from web_app import timed_stream
    def fake(n):
        yield "__THINK__Searching__ENDTHINK__"
        record_search({"denseCount":n}, n, perf_counter())
        yield "Answer"
    a=timed_stream(fake(4),"ms","test")
    b=timed_stream(fake(6),"en","test")
    next(a);next(b);next(b);next(a)
    for stream,count in [(a,4),(b,6)]:
        item=json.loads(next(stream))["metrics"]
        assert [r["chunks"] for r in item["searches"]]==[count]
        assert item["firstTextMs"]<=item["totalMs"]
        assert active.get() is None

def test_no_agent_on_hit():
    from web_app import timed_stream
    from services.chat_service import stream_chat_answer
    cache,store,agent=Mock(),Mock(),Mock()
    cache.get.return_value=(True,"Student bus guide")
    store.recent_messages.return_value=[]
    frames=list(timed_stream(stream_chat_answer(message="q",conversation_id="x",conversation_store=store,
        semantic_cache=cache,get_agent=agent,cache_namespace=lambda:"v|ms",max_history_turns=2),"ms","model"))
    result=json.loads(frames[-1])["metrics"]
    assert result["cache"]=="hit" and result["searches"]==[]
    agent.assert_not_called()
    assert store.append_turn.call_args.kwargs["assistant_content"]=="Student bus guide"

@pytest.mark.skipif(not Path("results/v3_105/rag_eval_answer/rag_eval.json").exists(),reason="needs local snapshot")
def test_offline_replay():
    rows,hashes=replay()
    r=aggregate(rows,"replay")
    assert len(hashes)==2 and r["answerable"]==85 and r["hits"]==77 and r["full"]==83
    assert r["paired"]["wins"]==23 and r["paired"]["losses"]==5
