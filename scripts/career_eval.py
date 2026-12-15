"""Versioned career evaluation. Default is read-only replay, never a model invocation."""
import argparse
import csv
import hashlib
import json
import os
import statistics
import uuid
from pathlib import Path
from datetime import datetime, timezone

from scripts.demo_snapshot import paired
from scripts.evaluate_rag import (TEST_CASES, DEFAULT_TOP_K, evaluate_case, answer_hit,
                                  percentile, write_report_dir, evaluation_snapshot)
from utils.answer_language import response_language

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = Path("/ftsm/reports") if os.getenv("FTSM_CAREER")=="1" else ROOT/".runtime/career/reports"

def replay():
    archive = ROOT/"results/v3_105"
    rag = archive/"rag_eval_answer/rag_eval.json"
    baseline = archive/"no_rag_eval/no_rag_eval.json"
    rows = json.loads(rag.read_text(encoding="utf8"))["results"]
    other = json.loads(baseline.read_text(encoding="utf8"))["results"]
    bare = {r["id"]:r for r in other}
    if len(bare)!=105 or len(other)!=105 or len(rows)!=105 or len({r['id'] for r in rows})!=105:
        raise ValueError("Expected two unique v3 sets of 105 cases")
    for r in rows:
        if bare[r["id"]]["question"] != r["question"]:
            raise ValueError("Unpaired case " + r["id"])
        r["full_response_hit"]=r["answer_hit"]
        if not r["expected_no_answer"]:
            body=r["answer_full"].split("\nSources:")[0].split("\nSource reliability:")[0]
            r["answer_hit"]=bool(answer_hit(body,r))
        r["baseline_hit"]=bare[r["id"]]["answer_hit"]
    return rows,{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in (rag,baseline)}

def aggregate(rows,mode):
    valid=[r for r in rows if not r["expected_no_answer"]]
    probes=[r for r in rows if r["expected_no_answer"]]
    latency=[r["answer_seconds"] for r in rows]
    summary=dict(mode=mode, count=len(rows), answerable=len(valid), probes=len(probes),
                 hits=sum(bool(r["answer_hit"]) for r in valid),
                 full=sum(bool(r["full_response_hit"]) for r in valid),
                 source=sum(bool(r["source_hit"]) for r in valid),
                 refusals=sum(bool(r["answer_hit"]) for r in probes),
                 mrr=round(statistics.mean(r["mrr"] for r in valid),4) if valid else None,
                 mean=round(statistics.mean(latency),3), p90=round(percentile(latency,90),3),
                 failed=[r["id"] for r in rows if not r["answer_hit"]])
    if mode=="replay":
        a={r["id"]:r["answer_hit"] for r in valid}
        b={r["id"]:r["baseline_hit"] for r in valid}
        summary.update(bare=sum(b.values()),paired=paired(a,b))
    return summary

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("mode",choices=["replay","smoke","live"],nargs="?",default="replay")
    parser.add_argument("--limit",type=int)
    parser.add_argument("--min-hit",type=float,help="Optional minimum answer-only hit ratio")
    args=parser.parse_args()
    if args.min_hit is not None and not 0<=args.min_hit<=1:
        parser.error("--min-hit must be in [0,1]")
    if args.limit is not None and (args.mode!="live" or not 1<=args.limit<=len(TEST_CASES)):
        parser.error("--limit requires live and a valid sample size")
    if args.mode!="replay" and os.getenv("FTSM_CAREER")!="1":
        parser.error("Run live evaluations with scripts/career.sh eval in the isolated stack")
    os.environ["FTSM_EVALUATION"]="1"
    run=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")+"-"+uuid.uuid4().hex[:8]
    folder=OUTPUT/run
    folder.mkdir(parents=True,exist_ok=False)
    if args.mode=="replay":
        rows,source=replay()
    else:
        from rag.rag_service import RagSummarizeService
        rag=RagSummarizeService()
        cases=TEST_CASES[:args.limit]
        if args.mode=="smoke":
            cases=[r for r in cases if r["id"] in {"campus_bus","campus_bus_ms","library_zh","bus_zh_traditional"}]
        rows=[]
        for case in cases:
            row=evaluate_case(rag,case,top_k=DEFAULT_TOP_K,with_answer=True)
            row["target_language"]=response_language(case["question"])
            rows.append(row)
            with (folder/"progress.jsonl").open("a",encoding="utf8") as f:
                print(json.dumps(row,ensure_ascii=False),file=f)
        write_report_dir(rows,DEFAULT_TOP_K,folder)
        source=evaluation_snapshot(rows)
    report=aggregate(rows,args.mode)
    passed=args.min_hit is None or report["hits"]>=report["answerable"]*args.min_hit
    report.update(run=run,passed=passed,minimum=args.min_hit)
    (folder/"inputs.json").write_text(json.dumps(source,indent=2),encoding="utf8")
    with (folder/"cases.csv").open("w",encoding="utf8",newline="") as f:
        writer=csv.DictWriter(f,fieldnames=["id","category","source_hit","answer_hit","full_response_hit","answer_seconds"],extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    temp=folder/"summary.tmp"
    temp.write_text(json.dumps(report,indent=2),encoding="utf8")
    temp.replace(folder/"summary.json")
    print(json.dumps(report,indent=2))
    if not passed:
        raise SystemExit(1)

if __name__=="__main__":
    main()
