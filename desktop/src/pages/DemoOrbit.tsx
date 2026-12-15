import { useOrbitInfo } from "../components/orbitInfo";
import { useState } from "react";
import faculty from "../../../web/static/assets/stickers/card-ukm-ftsm.jpg";
import graduation from "../../../web/static/assets/stickers/card-ukm-konvo.jpg";

const images = import.meta.glob<string>(["../../../web/static/assets/stickers/*.png", "!../../../web/static/assets/stickers/card-ukm.png"], {
  eager: true, import: "default", query: "?url",
});
const pool = ["putra", "satay", "kompang", "hibiscus", "durian", "ukm-bus", "wau", "klcc", "batucaves", "tehtarik",
  "tiger", "ukm-cap", "nasilemak", "ai-books"];

function sample(previous: string[]) {
  const next = pool.slice();
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  if (next[0] === previous[0]) [next[0], next[1]] = [next[1], next[0]];
  return next.slice(0, 7);
}

export default function DemoOrbit() {
  const info = useOrbitInfo();
  const [stickers, setStickers] = useState(pool.slice(0, 7));
  const [swap, setSwap] = useState(false);
  return <>
    {info.tooltip}
    <div className="vd-orbit" key={stickers.join("-")}>
      <img className="vd-poster vd-left" tabIndex={0} {...info.bind(swap ? "card-ukm-konvo" : "card-ukm-ftsm")} src={swap ? graduation : faculty} alt="" />
      <img className="vd-poster vd-right" tabIndex={0} {...info.bind(swap ? "card-ukm-ftsm" : "card-ukm-konvo")} src={swap ? faculty : graduation} alt="" />
      {stickers.map((id,i) => <img key={id} tabIndex={0} {...info.bind(id)} className={"vd-float vd-float-"+i}
        src={images["../../../web/static/assets/stickers/"+id+".png"]} alt="" />)}
    </div>
    <div className="vd-welcome">
      <div><i/><i/><i/><i/>Selamat Datang<small>EN · 中文 · BM</small></div>
    </div>
    <button type="button" className="vd-shuffle" onClick={()=>{
      info.close();
      setStickers(sample(stickers));
      setSwap(!swap);
    }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11a9 9 0 1 0-2 7M21 4v7h-7"/>
      </svg>Shuffle
    </button>
  </>;
}
