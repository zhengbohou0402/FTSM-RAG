import { useEffect, useId, useState, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import "./orbitInfo.css";

const facts: Record<string, [string, string]> = {
  "card-ukm-ftsm": ["UKM · FTSM", "Explore computing programmes and research at UKM’s Faculty of Information Science and Technology."],
  "card-ukm-konvo": ["UKM Konvokesyen", "UKM’s convocation brings graduates and their families together to celebrate their degrees."],
  hibiscus: ["Bunga Raya", "The red hibiscus is Malaysia’s national flower."],
  klcc: ["Petronas Twin Towers", "A two-storey skybridge connects these twin landmarks in Kuala Lumpur."],
  "ukm-cap": ["UKM graduation", "A mortarboard and scroll mark the end of a student’s journey at UKM."],
  nasilemak: ["Nasi lemak", "Coconut rice meets spicy sambal, cucumber and egg in this Malaysian favourite."],
  wau: ["Wau bulan", "This traditional Malaysian kite takes its name from its crescent moon shape."],
  tehtarik: ["Teh tarik", "Pouring milk tea between two cups creates its distinctive frothy top."],
  durian: ["Musang King durian", "A spiky shell hides the rich, golden flesh of this Malaysian durian variety."],
  "ukm-bus": ["UKM campus bus", "Explore the shuttle routes connecting residential colleges and faculty buildings in Bangi."],
  tiger: ["Harimau Malaya", "The Malayan tiger is a familiar symbol of Malaysian sporting spirit."],
  batucaves: ["Batu Caves", "Colourful steps lead to a temple inside the limestone caves near Kuala Lumpur."],
  "ai-books": ["FTSM coursework", "Explore course schedules, registration and study resources at FTSM."],
  putra: ["Masjid Putra", "A rose-pink dome and a slender minaret overlook Putrajaya Lake."],
  satay: ["Satay Kajang", "Grilled skewers served with peanut sauce, cucumber and rice cakes are a Kajang favourite."],
  kompang: ["Kompang & songket", "A Malay hand drum and gold-threaded textile evoke the music and dress of campus celebrations."],
};

export function useOrbitInfo() {
  const id = useId();
  const [active, setActive] = useState<{el:HTMLElement; key:string} | null>(null);
  const close = () => setActive(null);
  useEffect(() => {
    if (!active) return;
    const escape = (e:KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [active]);

  function bind(path:string) {
    const key = path.split("/").pop()!.split(".")[0];
    const show = (e:SyntheticEvent<HTMLElement>) => setActive({el:e.currentTarget, key});
    return {
      "aria-label": facts[key][0],
      "aria-describedby": active?.key===key ? id : undefined,
      onPointerEnter: show,
      onPointerLeave: close,
      onFocus: show,
      onBlur: close,
    };
  }
  if (!active || !active.el.isConnected) return {bind,close,tooltip:null};
  const box = active.el.getBoundingClientRect();
  const above = box.top > 145;
  const width = Math.min(252,window.innerWidth-24);
  const left = Math.max(12,Math.min(window.innerWidth-width-12,box.left+(box.width-width)/2));
  const [name,description] = facts[active.key];
  const tooltip = createPortal(
    <div id={id} role="tooltip" className="orbit-info"
      style={{left,width,top:above?box.top-10:box.bottom+10,transform:above?"translateY(-100%)":undefined}}>
      <strong>{name}</strong>{description}
    </div>,document.body);
  return {bind,close,tooltip};
}
