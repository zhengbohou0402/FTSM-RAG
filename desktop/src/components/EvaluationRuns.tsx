import { useEffect, useState } from "react";
import { Button, Select, Typography } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { api } from "../api/client";
import StatsCard from "./StatsCard";

export default function EvaluationRuns() {
  const [runs,setRuns]=useState<Awaited<ReturnType<typeof api.evaluation>>["runs"]>([]);
  const [selected,setSelected]=useState("");
  const [error,setError]=useState(false);
  async function reload(){
    try {
      const data=await api.evaluation();
      setRuns(data.runs);
      setError(false);
    } catch { setError(true); }
  }
  useEffect(()=>{ const id=setTimeout(()=>void reload(),0);return ()=>clearTimeout(id); },[]);
  const r=runs.find(item=>item.run===selected)??runs[0];
  return <section className="admin-section">
    <Typography.Text className="section-kicker">Evaluation runs</Typography.Text>
    <div className="gemini-surface-card gemini-card-pad">
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:16}}>
        {r && <Select aria-label="Evaluation run" style={{width:360,maxWidth:"100%"}} value={r.run} onChange={setSelected}
          options={runs.map(x=>({value:x.run,label:`${x.mode==="replay"?"v3 replay":x.mode==="smoke"?"Live smoke":"Live benchmark"} · ${x.count} cases · ${x.run}`}))}/>}
        <Button icon={<ReloadOutlined/>} onClick={reload}>Reload runs</Button>
      </div>
      {error ? "Evaluation results unavailable." : !r ? "No completed runs. Run scripts/career.sh eval replay to score saved answers." : <>
        <div className="stats-grid">
          <StatsCard label="Answer only" value={`${r.hits}/${r.answerable}`} sub="Keyword matches" accent="blue"/>
          <StatsCard label="With sources" value={`${r.full}/${r.answerable}`} sub="Comparison only"/>
          <StatsCard label="Source hits" value={`${r.source}/${r.answerable}`} sub={`MRR ${r.mrr??"—"}`} accent="green"/>
          <StatsCard label="Mean latency" value={`${r.mean.toFixed(3)} s`} sub={`P90 ${r.p90.toFixed(3)} s · n = ${r.count}`}/>
        </div>
        <p>{r.mode==="replay"?"Saved v3 outputs and original timings. No new inference.":"Single-pass offline RAG. English keywords may miss correct translations."}</p>
        {r.probes>0 && <p>Automated refusal markers · {r.refusals}/{r.probes}</p>}
        {r.paired && <p>Bare model {r.bare}/{r.answerable} · Paired wins/losses {r.paired.wins}/{r.paired.losses} · Exact McNemar p = {r.paired.p.toPrecision(3)}</p>}
        {r.minimum!=null && <p>{r.passed?"Passed":"Below"} · Required hit rate {Math.round(r.minimum*100)}%</p>}
        {!!r.failed.length && <details><summary style={{cursor:"pointer"}}>Review {r.failed.length} unmatched cases</summary><p style={{overflowWrap:"anywhere"}}>{r.failed.join(" · ")}</p></details>}
      </>}
    </div>
  </section>;
}
