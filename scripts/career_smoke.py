"""Probe only the isolated local career stack. --live sends four short model requests."""
import json, os, secrets, sys, time
from http.cookiejar import CookieJar
from urllib.request import Request, build_opener, HTTPCookieProcessor

base = "http://127.0.0.1:" + str(int(os.getenv("CAREER_PORT","18080")))
client = build_opener(HTTPCookieProcessor(CookieJar()))

def call(path, body=None, stream=False):
    req=Request(base+"/api/"+path, data=None if body is None else json.dumps(body).encode(),
                headers={"Content-Type":"application/json"})
    with client.open(req,timeout=130) as r:
        if stream:
            frames=[json.loads(line) for line in r if line.strip()]
            return r.headers["X-Conversation-Id"],frames[-1]["metrics"]
        return json.load(r)

def main():
    for attempt in range(50):
        try:
            assert call("health")["status"]=="ok"
            kb=call("kb/stats")
            registry=call("knowledge/stats")
            assert kb["document_count"]==registry["ready_count"]
            assert kb["total_chunks"]==registry["total_chunks"]
            break
        except Exception:
            if attempt==49: raise
            time.sleep(2)
    print(base, "Java & Python agree:",kb["document_count"],"documents,",kb["total_chunks"],"chunks",flush=True)
    if "--live" not in sys.argv and "--session" not in sys.argv:
        return
    call("auth/register",dict(studentId="p0_"+secrets.token_hex(6),password=secrets.token_hex(16),displayName="Local smoke"))
    assert "items" in call("conversations")
    print("Gateway, registration and conversation read OK",flush=True)
    if "--live" not in sys.argv:
        return
    for code,q in [("zh-Hans","FTSM 图书馆在哪里？"),("en","Where is the FTSM library?"),
                   ("ms","Di manakah perpustakaan FTSM?"),("zh-Hant","請問 FTSM 圖書館在哪裡？")]:
        cid,metrics=call("chat",dict(message=q,with_metrics=True),stream=True)
        print(metrics,flush=True)
        assert not metrics.get("error") and metrics["language"]==code
        msgs=call("conversations/"+cid)["messages"]
        assert msgs[-2]["content"]==q and msgs[-1]["role"]=="assistant"
        print(code,msgs[-1]["content"][:125],flush=True)
if __name__=="__main__":
    main()
