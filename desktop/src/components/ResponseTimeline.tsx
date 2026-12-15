import type { ResponseMetrics } from "../api/client";
import "./response-timeline.css";

const duration = (n?:number) => n == null ? "—" : n >= 1000 ? (n/1000).toFixed(2)+" s" : n.toFixed(n<1?2:0)+" ms";

export default function ResponseTimeline({trace:t}:{trace:ResponseMetrics}) {
  const row=(label:string, value?:number) => value == null ? null :
    <div className="rt-row"><span>{label}</span><div><i style={{width:Math.min(100,100*value/Math.max(1,t.totalMs))+"%"}}/></div><b>{duration(value)}</b></div>;
  return <details className="rt-panel">
    <summary>Response details · {duration(t.clientMs ?? t.totalMs)} · {t.error?"Error":`Cache ${t.cache}`} · {t.language}</summary>
    <p>{t.model} · History via {t.historyStore} · First text {duration(t.firstTextMs)}</p>
    {row("Browser round trip",t.clientMs)}
    {row("Server stream",t.totalMs)}
    {row("Load history",t.historyMs)}
    {row("Cache lookup",t.cacheMs)}
    {row("Agent including retrieval",t.agentMs)}
    {row("Final model turn",t.finalResponseMs)}
    {t.searches.map((r,i)=><section key={i}>
      <strong>Retrieval {i+1} · {r.chunks} chunks · {duration(r.totalMs)}</strong>
      <p>Dense {r.denseCount} · BM25 {r.bm25Count} · {r.rerankDegraded ? "Ranker fallback" :
        r.rerankApplied ? `${r.rerankProvider} · ${r.rerankCandidates} candidates` : "Ranker not applied"}</p>
      {row("Preprocessing",r.preprocessMs)}
      {row("Parallel recall",r.recallMs)}
      {row("Query vectors",r.embeddingMs)}
      {row("Chroma search",r.vectorSearchMs)}
      {row("BM25 search",r.bm25Ms)}
      {row("Fusion",r.fusionMs)}
      {row("Re-ranking",r.rerankMs)}
    </section>)}
    <small>Timings overlap. Bars show time relative to the server stream.</small>
  </details>;
}
