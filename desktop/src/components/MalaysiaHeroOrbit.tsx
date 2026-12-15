import { useOrbitInfo } from "./orbitInfo";
import { useMemo, type CSSProperties } from "react";

interface Props {
  onSelectPrompt: (prompt: string) => void;
  disabled?: boolean;
  shuffleSeed?: number;
}

interface StickerAsset {
  id: string;
  image: string;
  label: string;
  prompt: string;
}

const STICKER_POOL: StickerAsset[] = [
  {
    id: "putra",
    image: "/static/assets/stickers/putra.png",
    label: "Masjid Putra",
    prompt: "What transport options are available to UKM students travelling from Bangi to Putrajaya?",
  },
  {
    id: "satay",
    image: "/static/assets/stickers/satay.png",
    label: "Satay Kajang",
    prompt: "Where can UKM students find local food around Bangi and Kajang?",
  },
  {
    id: "kompang",
    image: "/static/assets/stickers/kompang.png",
    label: "Kompang & songket",
    prompt: "How can international students at UKM join cultural clubs and campus activities?",
  },
  {
    id: "hibiscus",
    image: "/static/assets/stickers/hibiscus.png",
    label: "Bunga Raya · Malaysia",
    prompt: "Tell me about Malaysian public holidays and cultural festivals during the academic year.",
  },
  {
    id: "klcc",
    image: "/static/assets/stickers/klcc.png",
    label: "Petronas Twin Towers",
    prompt: "How do UKM Bangi students travel to Kuala Lumpur city center via KTM or MRT?",
  },
  {
    id: "ukm-cap",
    image: "/static/assets/stickers/ukm-cap.png",
    label: "UKM Graduation",
    prompt: "Summarize the graduation and thesis submission requirements for FTSM master students.",
  },
  {
    id: "nasilemak",
    image: "/static/assets/stickers/nasilemak.png",
    label: "Nasi Lemak",
    prompt: "What student dining and halal food options are available near UKM Bangi?",
  },
  {
    id: "wau",
    image: "/static/assets/stickers/wau.png",
    label: "Wau Bulan",
    prompt: "What student life services and clubs are available for international students at UKM?",
  },
  {
    id: "tehtarik",
    image: "/static/assets/stickers/tehtarik.png",
    label: "Teh Tarik",
    prompt: "Share practical daily life and campus tips for new UKM FTSM students.",
  },
  {
    id: "durian",
    image: "/static/assets/stickers/durian.png",
    label: "Musang King Durian",
    prompt: "What are the best living tips around Bangi and Kajang for UKM students?",
  },
  {
    id: "ukm-bus",
    image: "/static/assets/stickers/ukm-bus.png",
    label: "UKM ZON Shuttle",
    prompt: "Give me the UKM campus bus route information relevant to students.",
  },
  {
    id: "tiger",
    image: "/static/assets/stickers/tiger.png",
    label: "Harimau Malaya · CS",
    prompt: "What computer labs, ICT services, and research centers are available at FTSM?",
  },
  {
    id: "batucaves",
    image: "/static/assets/stickers/batucaves.png",
    label: "Batu Caves · KL",
    prompt: "Give me the Malaysian public holiday dates for this academic year.",
  },
  {
    id: "ai-books",
    image: "/static/assets/stickers/ai-books.png",
    label: "FTSM Coursework",
    prompt: "Give me the information I need to understand my FTSM course timetable and registration.",
  },
];

// 3 side orbital 3D sticker slots + 4 bottom bobbing 3D sticker slots = 7 sampled from 14 each time
const SIDE_STICKER_SLOTS = [
  { cls: "orbit-3d-tl", depth: 1.15, delay: "0.06s" },
  { cls: "orbit-3d-bl", depth: 1.32, delay: "0.18s" },
  { cls: "orbit-3d-tr", depth: 1.2, delay: "0.12s" },
] as const;

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function PixelCursorSvg() {
  return (
    <svg width="32" height="32" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path
        d="M4 3 L4 22 L9.5 17 L13.5 25 L17 23.2 L13 15.5 L20 15.5 Z"
        fill="#f8fafc"
        stroke="#0f172a"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function MalaysiaHeroOrbit({
  onSelectPrompt,
  disabled = false,
  shuffleSeed = 0,
}: Props) {
  const info = useOrbitInfo();
  const selection = useMemo(() => {
    const picked = shuffleSeed === 0
      ? [...STICKER_POOL.slice(0, 3), ...shuffle(STICKER_POOL.slice(3)).slice(0, 4)]
      : shuffle(STICKER_POOL).slice(0, 7);
    const swapPosters = Math.random() > 0.5;
    return {
      sideStickers: picked.slice(0, 3),
      bottomStickers: picked.slice(3, 7),
      swapPosters,
    };
  }, [shuffleSeed]);

  const leftPoster = selection.swapPosters
    ? {
        image: "/static/assets/stickers/card-ukm-konvo.jpg",
        label: "UKM Konvokesyen 54",
        prompt: "What are the graduation requirements and key academic milestones for FTSM master students?",
      }
    : {
        image: "/static/assets/stickers/card-ukm-ftsm.jpg",
        label: "UKM · FTSM",
        prompt: "Give me an overview of UKM FTSM postgraduate programmes and research centers.",
      };

  const rightPoster = selection.swapPosters
    ? {
        image: "/static/assets/stickers/card-ukm-ftsm.jpg",
        label: "UKM · FTSM",
        prompt: "Give me an overview of UKM FTSM postgraduate programmes and research centers.",
      }
    : {
        image: "/static/assets/stickers/card-ukm-konvo.jpg",
        label: "UKM Konvokesyen 54",
        prompt: "What are the graduation requirements and key academic milestones for FTSM master students?",
      };

  return (
    <div className="my-orbit-layer" key={shuffleSeed} aria-hidden="false">
      {info.tooltip}
      <button
        type="button"
        disabled={disabled}
        className="my-orbit-card poster-ukm-left"
        style={{ "--depth": 1.0, "--delay": "0.08s" } as CSSProperties}
        onClick={() => onSelectPrompt(leftPoster.prompt)}
        {...info.bind(leftPoster.image)}
      >
        <img src={leftPoster.image} alt={leftPoster.label} />
      </button>

      <button
        type="button"
        disabled={disabled}
        className="my-orbit-card poster-ukm-right"
        style={{ "--depth": 1.05, "--delay": "0.14s" } as CSSProperties}
        onClick={() => onSelectPrompt(rightPoster.prompt)}
        {...info.bind(rightPoster.image)}
      >
        <img src={rightPoster.image} alt={rightPoster.label} />
      </button>

      {/* Clean Minimalist Typography & UI Metric Stickers */}
      <div
        className="my-orbit-text-sticker"
        style={{ "--depth": 0.9, "--delay": "0.16s" } as CSSProperties}
        aria-hidden="true"
      >
        <span className="sticker-handle h-tl" />
        <span className="sticker-handle h-tr" />
        <span className="sticker-handle h-bl" />
        <span className="sticker-handle h-br" />
        <span className="sticker-script">Selamat Datang</span>
        <span className="sticker-lang-tag">EN · 中文 · BM</span>
      </div>

      <div
        className="my-orbit-metric-pill"
        style={{ "--depth": 0.85, "--delay": "0.22s" } as CSSProperties}
        aria-hidden="true"
      >
        <span className="metric-dot" />
        <span>967 Chunks · 95.3% Hit Rate</span>
      </div>

      {/* Retro Pixel Cursor Sticker */}
      <div
        className="my-orbit-cursor"
        style={{ "--depth": 1.45, "--delay": "0.28s" } as CSSProperties}
        aria-hidden="true"
      >
        <PixelCursorSvg />
      </div>

      {/* 3 Randomly Sampled Side Floating 3D Glossy Stickers */}
      {SIDE_STICKER_SLOTS.map((slot, idx) => {
        const st = selection.sideStickers[idx];
        if (!st) return null;
        return (
          <button
            key={st.id}
            type="button"
            disabled={disabled}
            className={`my-side-3d-sticker ${slot.cls}`}
            style={
              {
                "--depth": slot.depth,
                "--delay": slot.delay,
              } as CSSProperties
            }
            onClick={() => onSelectPrompt(st.prompt)}
            {...info.bind(st.image)}
          >
            <img src={st.image} alt={st.label} />
          </button>
        );
      })}

      {/* 4 Randomly Sampled Bottom Bobbing 3D Glossy Stickers */}
      <div className="my-orbit-bottom-stickers">
        {selection.bottomStickers.map((st, idx) => (
          <button
            key={st.id}
            type="button"
            disabled={disabled}
            className={`my-sticker st-clean-${idx + 1}`}
            style={
              {
                "--depth": 1.05 + idx * 0.06,
                "--delay": `${0.26 + idx * 0.06}s`,
              } as CSSProperties
            }
            onClick={() => onSelectPrompt(st.prompt)}
            {...info.bind(st.image)}
          >
            <img src={st.image} alt={st.label} />
          </button>
        ))}
      </div>
    </div>
  );
}
