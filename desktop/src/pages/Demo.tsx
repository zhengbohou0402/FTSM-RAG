import { useEffect, useState } from "react";
import data from "./v3-demo.json";
import GeminiSparkle from "../components/GeminiSparkle";
import DemoOrbit from "./DemoOrbit";
import "./demo.css";

const paths = {
  menu: "M4 6h16M4 12h16M4 18h16",
  back: "M20 12H4m7-7-7 7 7 7",
  language: "M2 5h12M8 2v3M4 9l8 8m0-12c-1 6-5 11-10 13m11 3 4.5-12L22 21m-7.5-4h6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  cache: "M13 2 4 14h7l-1 8 10-13h-8Z",
  chart: "M4 4v16h16M8 15v-4m5 4V5m5 10V8",
  moon: "M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  file: "M6 3h8l5 5v13H5V3h1Zm8 0v6h5M9 13h6m-6 4h5",
  down: "m6 9 6 6 6-6",
  check: "m4 12 5 5L20 6",
  copy: "M8 8h12v13H8zM4 16V3h11",
};
function Icon({name}:{name:keyof typeof paths}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
const icons = ["language","search","cache","chart"] as const;


const pages = ["Answers", "Retrieval", "Cache", "Evaluation"];
const languages = ["English", "简体中文", "繁體中文", "Bahasa Melayu"];
const topics = [
  { name: "Campus bus", source: "ukm_campus_bus_routes_guide.txt", replies: [
    ["Where can I find the UKM bus routes?", "Open the UKM Bus Routes guide and select a zone to see its stops. The guide covers eight campus loops."],
    ["在哪里查看 UKM 校车路线？", "打开 UKM 校车路线指南，选择分区即可查看沿途站点。指南收录了八条校园环线。"],
    ["在哪裡查看 UKM 校車路線？", "開啟 UKM 校車路線指南，選擇分區即可查看沿途站點。指南收錄了八條校園環線。"],
    ["Di manakah saya boleh menyemak laluan bas UKM?", "Buka panduan laluan bas UKM dan pilih zon untuk melihat senarai hentian. Panduan ini merangkumi lapan laluan bas kampus."],
  ] },
  { name: "Course timetable", source: "student_portal_cybersecurity_timetable_2025_2026.txt", replies: [
    ["Where was TTTX6114 taught in 2025/26?", "The 2025/26 timetable lists Computer Security (TTTX6114) in the Cyber Security Lab. The second-semester block ran from 30 March to 3 April 2026."],
    ["2025/26 学年 TTTX6114 在哪里上课？", "根据 2025/26 学年课表，计算机安全（TTTX6114）在 Cyber Security Lab 授课。第二学期授课日期为 2026 年 3 月 30 日至 4 月 3 日。"],
    ["2025/26 學年 TTTX6114 在哪裡上課？", "根據 2025/26 學年課表，電腦安全（TTTX6114）在 Cyber Security Lab 授課。第二學期授課日期為 2026 年 3 月 30 日至 4 月 3 日。"],
    ["Di manakah kelas TTTX6114 diadakan pada sesi 2025/26?", "Mengikut jadual 2025/26, kelas Keselamatan Komputer (TTTX6114) diadakan di Cyber Security Lab. Kelas semester kedua berlangsung dari 30 Mac hingga 3 April 2026."],
  ] },
  { name: "Library", source: "ftsm_official_website.txt", replies: [
    ["Where is the FTSM library?", "The faculty facilities listing places the FTSM library on Level 2 of Block H."],
    ["FTSM 图书馆在哪里？", "根据学院设施目录，FTSM 图书馆位于 H 座二楼（Level 2）。"],
    ["FTSM 圖書館在哪裡？", "根據學院設施目錄，FTSM 圖書館位於 H 座二樓（Level 2）。"],
    ["Di manakah perpustakaan FTSM?", "Menurut senarai kemudahan fakulti, perpustakaan FTSM terletak di Aras 2, Blok H."],
  ] },
];

function Choices({items, current, pick}: {items:string[],current:number,pick:(n:number)=>void}) {
  return <div className="vd-choices">{items.map((v,i)=>
    <button key={v} aria-pressed={current===i} onClick={()=>pick(i)}>{v}</button>)}</div>;
}
function Bars({labels,values,max,format}: {labels:string[],values:number[],max:number,format:(x:number)=>string}) {
  return <div className="vd-bars">{labels.map((label,i)=>
    <div key={label}><span>{label}</span><div><i style={{width:values[i]/max*100+"%"}}/></div><b>{format(values[i])}</b></div>)}</div>;
}
const percent = (x:number) => (x*100).toFixed(1)+"%";

export default function Demo({isDark,onToggleTheme,offline=false}:{isDark:boolean,onToggleTheme:()=>void,offline?:boolean}) {
  const [compact,setCompact]=useState(false);
  const [copied,setCopied]=useState("");
  useEffect(()=>{
    if(!copied) return;
    const id=window.setTimeout(()=>setCopied(""),1800);
    return ()=>window.clearTimeout(id);
  },[copied]);
  const fromHash=()=>Math.max(0,pages.findIndex(p=>p.toLowerCase()===location.hash.slice(1)));
  const [page,setPage]=useState(fromHash);
  useEffect(()=>{
    const sync=()=>setPage(fromHash());
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[]);
  const [lang,setLang]=useState(0);
  const [topic,setTopic]=useState(0);
  const [metric,setMetric]=useState(0);
  const [threshold,setThreshold]=useState(data.sweep.findIndex(x=>x.threshold===0.92));
  const [score,setScore]=useState(0);
  const row=data.sweep[threshold], test=score?data.fullTest:data.bodyTest;
  const [question,answer]=topics[topic].replies[lang];
  const result=score?data.full:data.body;
  const copyAnswer=async()=>{
    try { await navigator.clipboard.writeText(answer); setCopied("Copied"); }
    catch { setCopied("Select the text to copy"); }
  };
  return <div className={"vd"+(compact?" vd-compact":"")} data-theme={isDark?"dark":"light"}>
    <aside>
      <div className="vd-brand">
        <button className="vd-icon vd-menu" aria-label="Toggle menu" aria-expanded={!compact} onClick={()=>setCompact(!compact)}><Icon name="menu"/></button>
        <span>FTSM-RAG</span>
      </div>
      {!offline && <a className="vd-back" href="/" aria-label="Back to Chat"><Icon name="back"/><span>Back to Chat</span></a>}
      <nav aria-label="Viva Demo">
        {pages.map((p,i)=><a key={p} href={"#"+p.toLowerCase()} aria-label={p} title={p} aria-current={i===page?"page":undefined}>
          <Icon name={icons[i]}/><span>{p}</span></a>)}
      </nav>
      <div className="vd-foot"><GeminiSparkle size={23}/><span>UKM FTSM Assistant</span></div>
    </aside>
    <div className="vd-main">
      <div className="vd-top">
        <div><span>FTSM-RAG · </span>Viva Demo</div>
        <small>{page===0?"Scripted example":"v3  ·  22 Nov 2026"}</small>
        <button className="vd-icon" onClick={onToggleTheme} aria-label={isDark?"Switch to light theme":"Switch to dark theme"}><Icon name={isDark?"sun":"moon"}/></button>
      </div>
      <article key={page} className={page===0?"vd-stage":undefined}>
        {page===0 && <DemoOrbit/>}
        <div className="vd-intro">
          <div className="vd-title"><GeminiSparkle size={42}/><h1>{["One question, three languages","Finding the right source","How much time does reuse save?","What counts as a hit?"][page]}</h1></div>
          <p>{["Choose a campus topic and switch the language of the conversation.","Compare retrieval methods on the same set of student questions.","Compare recorded response times and try a different matching threshold.","Compare keyword matches with and without appended sources."][page]}</p>
        </div>
        {page===0 && <>
          <div className="vd-topics"><Choices items={topics.map(t=>t.name)} current={topic} pick={setTopic}/></div>
          <div className="vd-chat" aria-live="polite" lang={["en","zh-Hans","zh-Hant","ms"][lang]}>
            <div className="vd-question"><div className="vd-q">{question}</div></div>
            <div className="vd-reply" key={question}>
              <GeminiSparkle size={32}/>
              <div>
                <div className="vd-a">{answer}</div>
                <div className="vd-tools">
                  <details><summary><Icon name="file"/>Source<Icon name="down"/></summary><div>{topics[topic].source}</div></details>
                  <button className="vd-icon" title="Copy answer" aria-label="Copy answer" onClick={copyAnswer}><Icon name={copied==="Copied"?"check":"copy"}/></button>
                  <small>{copied}</small>
                </div>
              </div>
            </div>
          </div>
          <div className="vd-langs"><Choices items={languages} current={lang} pick={setLang}/></div>
          <p className="vd-note">Prepared translations for this demo. No model call is made.</p>
        </>}
      {page===1 && <>
        <div className="vd-flow"><b>Dense 12 + BM25 12</b> → <b>RRF · k = 60</b> → <b>Rank 12</b> → <b>Top 6</b></div>
        <Choices items={["Source hit","MRR","Multilingual MRR","Mean latency"]} current={metric} pick={setMetric}/>
        <Bars labels={data.ranking.map(x=>x.name)} values={data.ranking.map(x=>[x.hits/85,x.mrr,x.multi,x.latency][metric])}
          max={metric===3?1.25:1} format={v=>metric===0?percent(v):metric===3?v.toFixed(3)+" s":v.toFixed(4)}/>
        <p>{["81 of 85 answerable queries retrieved an expected source with re-ranking, up from 78 with RRF alone. Exact paired McNemar p = 0.25.","Mean reciprocal rank rewards an expected source appearing earlier in the top six. A miss scores zero.","Across 30 multilingual queries, MRR rose from 0.6056 to 0.7944 after re-ranking.","Timing includes all 105 queries. Re-ranking added 0.415 s on average over RRF."][metric]}</p>
        <footer>Gate off · 32 indexed documents · 967 chunks · 3,072 dimensions</footer>
      </>}
      {page===2 && <>
        <Bars labels={["Cold","Exact repeat","Paraphrase"]} values={data.seconds} max={9} format={v=>v.toFixed(3)+" s"}/>
        <p>At 0.92, exact repeats were 7.3× faster and paraphrases 7.5× faster across 10 topics in an isolated cache.</p>
        <h3>Explore the threshold sweep</h3>
        <Choices items={data.sweep.map(x=>x.threshold.toFixed(2))} current={threshold} pick={setThreshold}/>
        <div className="vd-stats" aria-live="polite">
          <div><b>{row.tp}/20</b>Paraphrase hits</div><div><b>{row.fp}/20</b>Wrong topic</div><div><b>{row.ood_hits}/20</b>Out-of-domain accepts</div>
        </div>
        <footer>Separate sweep · 20 pairs + 20 out-of-domain queries · Default 0.92</footer>
      </>}
      {page===3 && <>
        <Choices items={["Answer only","Full response"]} current={score} pick={setScore}/>
        <Bars labels={["Bare Gemini","FTSM-RAG"]} values={[data.bare/85,result/85]} max={1} format={percent}/>
        <div className="vd-stats"><div><b>{result}/85</b>RAG hits</div><div><b>+{((result-data.bare)/85*100).toFixed(1)} pp</b>Absolute gain</div><div><b>{test.wins} / {test.losses}</b>Paired wins / losses</div></div>
        <p>{score?"Original v3 scoring included appended source excerpts. Six hits depend on those excerpts.":"Re-scoring the saved answers without source excerpts leaves 77 hits. Bare Gemini had 59. Both scores measure keyword matches, not factual correctness."}</p>
        <footer>Exact paired McNemar p = {test.p.toExponential(2)} · Automated refusal matches {data.refusals}/20, including a missed explicit refusal.</footer>
      </>}
    </article>
    </div>
  </div>;
}
