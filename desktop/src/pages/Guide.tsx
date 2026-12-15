import { useEffect, useState } from "react";
import { Button, Modal, Tag, Typography } from "antd";
import {
  CheckCircleOutlined,
  CompassOutlined,
  MessageOutlined,
  ReloadOutlined,
  ZoomInOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import GeminiPageShell from "../components/GeminiPageShell";

const { Text } = Typography;

type Lang = "en" | "zh" | "ms";

interface Props {
  isDark: boolean;
  onToggleTheme: () => void;
}

interface TopicItem {
  slug: string;
  title: Record<Lang, string>;
  blurb: Record<Lang, string>;
  questions: Record<Lang, string[]>;
  enQuestions: string[];
  thumb: string;
}

const TOPICS: TopicItem[] = [
  {
    slug: "visa-emgs",
    thumb: "/static/assets/guides/guide-visa.png",
    title: { en: "Visa & EMGS", zh: "签证与 EMGS", ms: "Visa & EMGS" },
    blurb: {
      en: "Student pass, EMGS approval, renewal timelines and what to prepare before you fly.",
      zh: "学生准证、EMGS 批文、续签时间线，以及出发前要准备什么。",
      ms: "Pas pelajar, kelulusan EMGS, garis masa pembaharuan dan persediaan sebelum terbang.",
    },
    enQuestions: [
      "How do I renew my student pass before it expires?",
      "What documents does EMGS require for new international students?",
    ],
    questions: {
      en: [
        "How do I renew my student pass before it expires?",
        "What documents does EMGS require for new international students?",
      ],
      zh: ["学生准证快到期了怎么续签？", "新生办理 EMGS 需要哪些材料？"],
      ms: [
        "Bagaimana saya memperbaharui pas pelajar sebelum tamat tempoh?",
        "Apakah dokumen yang diperlukan EMGS untuk pelajar antarabangsa baharu?",
      ],
    },
  },
  {
    slug: "transport-buses",
    thumb: "/static/assets/guides/guide-transport.png",
    title: { en: "Transport & Buses", zh: "交通与巴士", ms: "Pengangkutan & Bas" },
    blurb: {
      en: "UKM campus shuttle zones, KTM Komuter connections and getting to KL on a student budget.",
      zh: "UKM 校园巴士区间、KTM 通勤火车接驳，以及学生预算下怎么去吉隆坡。",
      ms: "Zon bas kampus UKM, sambungan KTM Komuter dan ke KL dalam bajet pelajar.",
    },
    enQuestions: [
      "How do I get from UKM station to the FTSM faculty?",
      "Which campus bus zone goes to the student dormitories?",
    ],
    questions: {
      en: [
        "How do I get from UKM station to the FTSM faculty?",
        "Which campus bus zone goes to the student dormitories?",
      ],
      zh: ["从 UKM 车站怎么去 FTSM 学院？", "哪一路校园巴士到学生宿舍区？"],
      ms: [
        "Bagaimana pergi dari stesen UKM ke fakulti FTSM?",
        "Zon bas kampus mana yang menuju ke kolej kediaman pelajar?",
      ],
    },
  },
  {
    slug: "food-halal",
    thumb: "/static/assets/guides/guide-food.png",
    title: { en: "Food & Halal", zh: "美食与清真", ms: "Makanan & Halal" },
    blurb: {
      en: "Cafeterias, mamak stalls and halal options around campus — plus what they typically cost.",
      zh: "校园周边食堂、嘛嘛档和清真选择——以及大致花费。",
      ms: "Kantin, gerai mamak dan pilihan halal sekitar kampus — serta kos biasanya.",
    },
    enQuestions: [
      "Where can I find affordable halal food near UKM?",
      "What is the average cost of a meal at the UKM cafeteria?",
    ],
    questions: {
      en: [
        "Where can I find affordable halal food near UKM?",
        "What is the average cost of a meal at the UKM cafeteria?",
      ],
      zh: ["UKM 附近哪里有便宜的清真美食？", "UKM 食堂一顿饭平均多少钱？"],
      ms: [
        "Di mana ada makanan halal yang murah berhampiran UKM?",
        "Berapa kos purata sepinggan makanan di kantin UKM?",
      ],
    },
  },
  {
    slug: "housing",
    thumb: "/static/assets/guides/guide-housing.png",
    title: { en: "Housing", zh: "住宿指南", ms: "Penginapan" },
    blurb: {
      en: "On-campus residential colleges vs. private hostels: application steps, fees and essentials.",
      zh: "校内学院 vs 校外公寓：申请步骤、费用和入住要带的东西。",
      ms: "Kolej dalam kampus vs hostel swasta: langkah permohonan, yuran dan keperluan.",
    },
    enQuestions: [
      "How do I apply for UKM on-campus student accommodation?",
      "What should I prepare before moving into the student college?",
    ],
    questions: {
      en: [
        "How do I apply for UKM on-campus student accommodation?",
        "What should I prepare before moving into the student college?",
      ],
      zh: ["怎么申请 UKM 校内学生住宿？", "入住学生学院前要准备什么？"],
      ms: [
        "Bagaimana memohon penginapan pelajar dalam kampus UKM?",
        "Apakah persediaan sebelum masuk ke kolej pelajar?",
      ],
    },
  },
  {
    slug: "health-insurance",
    thumb: "/static/assets/guides/guide-health.png",
    title: { en: "Health & Insurance", zh: "医疗与保险", ms: "Kesihatan & Insurans" },
    blurb: {
      en: "UKM Health Centre, medical checkup fees, insurance coverage and 24-hour clinics.",
      zh: "校医院体检费用、医疗保险覆盖范围，以及夜间就医指引。",
      ms: "Pusat Kesihatan UKM, liputan insurans kesihatan dan klinik 24 jam.",
    },
    enQuestions: [
      "Does UKM provide health insurance for international students?",
      "Where is the campus health clinic and what are its operating hours?",
    ],
    questions: {
      en: [
        "Does UKM provide health insurance for international students?",
        "Where is the campus health clinic and what are its operating hours?",
      ],
      zh: ["UKM 给国际学生提供医疗保险吗？", "校医院在哪里，营业时间几点？"],
      ms: [
        "Adakah UKM menyediakan insurans kesihatan untuk pelajar antarabangsa?",
        "Di mana klinik kesihatan kampus dan apakah waktu operasinya?",
      ],
    },
  },
  {
    slug: "classes-academics",
    thumb: "/static/assets/guides/guide-academics.png",
    title: { en: "Classes & Academics", zh: "课业与教务", ms: "Kelas & Akademik" },
    blurb: {
      en: "Course registration, exam schedules, timetables and academic calendar highlights.",
      zh: "选课注册、考试安排、课程表和校历要点。",
      ms: "Pendaftaran kursus, jadual peperiksaan, jadual waktu dan kalendar akademik.",
    },
    enQuestions: [
      "When does course registration open for the new semester?",
      "Where can I check the final exam schedule for FTSM?",
    ],
    questions: {
      en: [
        "When does course registration open for the new semester?",
        "Where can I check the final exam schedule for FTSM?",
      ],
      zh: ["新课注册什么时候开放？", "FTSM 的期末考试安排在哪里查？"],
      ms: [
        "Bilakah pendaftaran kursus semester baharu dibuka?",
        "Di mana saya boleh semak jadual peperiksaan akhir FTSM?",
      ],
    },
  },
];

const PROGRAMMES = [
  {
    name: {
      en: "Bachelor in Computer Science (Honours)",
      zh: "计算机科学学士（荣誉）",
      ms: "Ijazah Sarjana Muda Sains Komputer (Kepujian)",
    },
    level: { en: "Undergraduate", zh: "本科", ms: "Prasiswazah" },
    image: "/static/assets/guides/banner-campus.png",
    blurb: {
      en: "Flagship computing degree of FTSM. Full-time applications go through MOHE Malaysia online portals.",
      zh: "学院旗舰计算类学位。全日制申请经马来西亚高等教育部线上流程进行。",
      ms: "Ijazah komputer utama fakulti. Permohonan sepenuh masa melalui portal KPT Malaysia.",
    },
    prompt: "Summarize the undergraduate Bachelor in Computer Science programme at UKM FTSM.",
  },
  {
    name: {
      en: "Bachelor in Information Technology (Honours)",
      zh: "信息技术学士（荣誉）",
      ms: "Ijazah Sarjana Muda Teknologi Maklumat (Kepujian)",
    },
    level: { en: "Undergraduate", zh: "本科", ms: "Prasiswazah" },
    image: "/static/assets/guides/banner-kl.png",
    blurb: {
      en: "Broad information technology degree covering enterprise systems and technology management.",
      zh: "覆盖企业系统与技术管理实践的宽口径信息技术学位。",
      ms: "Ijazah teknologi maklumat yang luas merangkumi pengurusan sistem dan teknologi.",
    },
    prompt: "Tell me about the Bachelor in Information Technology programme at FTSM.",
  },
  {
    name: {
      en: "Bachelor in Software Engineering (Honours)",
      zh: "软件工程学士（荣誉）",
      ms: "Ijazah Sarjana Muda Kejuruteraan Perisian (Kepujian)",
    },
    level: { en: "Undergraduate", zh: "本科", ms: "Prasiswazah" },
    image: "/static/assets/guides/banner-success.png",
    blurb: {
      en: "Accredited tracks include Multimedia System Development and Information System Development.",
      zh: "含多媒体系统开发与信息系统开发等经认证培养方向。",
      ms: "Varian terakredit termasuk Pembangunan Sistem Multimedia dan Sistem Maklumat.",
    },
    prompt: "Tell me about the Bachelor in Software Engineering tracks at UKM FTSM.",
  },
  {
    name: {
      en: "11 Master's Programmes",
      zh: "11 个硕士专业项目",
      ms: "11 Program Sarjana",
    },
    level: { en: "Postgraduate", zh: "研究生", ms: "Pascasiswazah" },
    image: "/static/assets/guides/story-classes-academics.jpg",
    blurb: {
      en: "Artificial Intelligence, Data Science, Cyber Security, Health Informatics, Software Engineering, and more (coursework, mixed, or research).",
      zh: "涵盖人工智能、数据科学、网络安全、健康信息学、软件工程等（课程制、混合制与研究制）。",
      ms: "Kecerdasan Buatan, Sains Data, Keselamatan Siber, Informatik Kesihatan dan lain-lain.",
    },
    prompt: "List the 11 master's programmes offered by FTSM and their study modes.",
  },
];

const CHECKLIST_ITEMS: Record<Lang, string[]> = {
  en: [
    "Passport valid for at least 12 months",
    "EMGS approval letter and offer letter printed",
    "Student pass / VAL documents in hand luggage",
    "Health insurance coverage confirmed",
    "Passport-size photos (white background)",
    "Type G plug adapter (UK-style, 240 V)",
    "Medicine with English prescription labels",
    "Some Ringgit (RM) cash for the first days",
    "UKM accommodation check-in details saved offline",
    "Emergency numbers saved (Malaysia: 999)",
  ],
  zh: [
    "护照有效期至少 12 个月",
    "EMGS 批文与录取通知书打印件",
    "学生准证 / VAL 文件随身行李携带",
    "医疗保险已确认生效",
    "白底证件照若干张",
    "英标 Type G 转换插头（240V）",
    "随身药品附英文处方说明",
    "首几天使用的马币（RM）现金",
    "UKM 住宿入住信息已离线保存",
    "紧急电话已保存（马来西亚报警/急救：999）",
  ],
  ms: [
    "Pasport sah sekurang-kurangnya 12 bulan",
    "Surat kelulusan EMGS dan surat tawaran dicetak",
    "Dokumen pas pelajar / VAL dalam bagasi tangan",
    "Liputan insurans kesihatan disahkan",
    "Gambar bersaiz pasport (latar belakang putih)",
    "Penyesuai palam Jenis G (gaya UK, 240 V)",
    "Ubat dengan label preskripsi berbahasa Inggeris",
    "Wang tunai Ringgit (RM) untuk hari-hari awal",
    "Maklumat daftar masuk penginapan UKM disimpan luar talian",
    "Nombor kecemasan disimpan (Malaysia: 999)",
  ],
};

const CHECKLIST_KEY = "ftsm_checklist_v1";
const LANG_KEY = "ftsm_lang";

export default function Guide({ isDark, onToggleTheme }: Props) {
  const navigate = useNavigate();
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === "zh" || saved === "ms") return saved;
    } catch {}
    return "en";
  });

  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(CHECKLIST_KEY) || "{}");
    } catch {
      return {};
    }
  });

  const [topicAnswers, setTopicAnswers] = useState<Record<string, { answers: Record<string, string> }>>({});
  const [activeQa, setActiveQa] = useState<{ topicTitle: string; question: string; answer: string } | null>(null);
  const [zoomBus, setZoomBus] = useState<{ zone: number; src: string } | null>(null);

  useEffect(() => {
    fetch("/static/topic_answers.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.topics) setTopicAnswers(data.topics);
      })
      .catch(() => {});
  }, []);

  const switchLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {}
  };

  const toggleChecklist = (enKey: string) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [enKey]: !prev[enKey] };
      try {
        localStorage.setItem(CHECKLIST_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetChecklist = () => {
    setCheckedMap({});
    try {
      localStorage.setItem(CHECKLIST_KEY, "{}");
    } catch {}
  };

  const askInChat = (promptText: string) => {
    navigate(`/?q=${encodeURIComponent(promptText)}`);
  };

  const openTopicQuestion = (topic: TopicItem, qIdx: number) => {
    const enQ = topic.enQuestions[qIdx];
    const displayQ = topic.questions[lang][qIdx] || enQ;
    const ans = topicAnswers[topic.slug]?.answers?.[enQ];
    if (ans) {
      setActiveQa({ topicTitle: topic.title[lang], question: displayQ, answer: ans });
    } else {
      askInChat(displayQ);
    }
  };

  const checkedCount = CHECKLIST_ITEMS.en.filter((k) => checkedMap[k]).length;

  const uiText = {
    pageTitle: lang === "zh" ? "马来西亚与 UKM 留学指南" : lang === "ms" ? "Panduan Pelajar Malaysia & UKM" : "Malaysia & UKM Student Guide",
    pageSub:
      lang === "zh"
        ? "专为中国及国际新生整理的马来西亚生活、签证、校内交通与 FTSM 学习百科。"
        : lang === "ms"
          ? "Panduan kehidupan di Malaysia, visa EMGS, bas kampus UKM dan pengajian FTSM."
          : "Essential Malaysia living, EMGS visa, campus transport, and FTSM academic guide for international students.",
    heroKicker: lang === "zh" ? "马来西亚 · 雪兰莪州 · 英国国民大学风格校园指南" : lang === "ms" ? "Malaysia · UKM Bangi · FTSM" : "Malaysia · UKM Bangi · FTSM",
    heroHeading:
      lang === "zh"
        ? "欢迎来到马来西亚国立大学（UKM FTSM）"
        : lang === "ms"
          ? "Selamat Datang ke UKM FTSM Malaysia"
          : "Welcome to UKM FTSM, Malaysia",
    heroDesc:
      lang === "zh"
        ? "集合行前签证、吉隆坡机场/KTM 接驳、校园清真餐饮、宿舍申请与 ZON 1–8 校车地图，点击任一话题即可查看详尽攻略或直接向 AI 提问。"
        : lang === "ms"
          ? "Rujukan lengkap visa EMGS, bas kampus ZON 1–8, makanan halal, penginapan dan senarai semak sebelum terbang."
          : "Explore curated guides on EMGS visas, ZON 1–8 campus shuttles, halal dining, housing, and pre-departure preparation — or ask FTSM-RAG live.",
    topicsHead: lang === "zh" ? "留学生活快速专题" : lang === "ms" ? "Topik Pantas Pelajar" : "Malaysia & Campus Life Topics",
    progHead: lang === "zh" ? "FTSM 学院学位项目" : lang === "ms" ? "Program di FTSM" : "Programmes at FTSM",
    chkHead: lang === "zh" ? "行前准备清单" : lang === "ms" ? "Senarai Semak Sebelum Terbang" : "Before-You-Fly Checklist",
    busHead: lang === "zh" ? "UKM 校园巴士线路图 (ZON 1 – ZON 8)" : lang === "ms" ? "Peta Laluan Bas Kampus UKM (ZON 1 – ZON 8)" : "UKM Campus Bus Route Maps (ZON 1 – ZON 8)",
    busSub: lang === "zh" ? "点击任意路线图放大查看站点与换乘枢纽。" : lang === "ms" ? "Klik mana-mana peta untuk besarkan." : "Click any zone map to enlarge stops and transfer hubs.",
    resetBtn: lang === "zh" ? "重置清单" : lang === "ms" ? "Set semula" : "Reset",
    askBtn: lang === "zh" ? "去聊天里继续问" : lang === "ms" ? "Tanya dalam sembang" : "Ask follow-up in Chat",
  };

  return (
    <GeminiPageShell
      title={uiText.pageTitle}
      subtitle={uiText.pageSub}
      isDark={isDark}
      onToggleTheme={onToggleTheme}
      headerActions={
        <div className="guide-lang-switch" role="group" aria-label="Language">
          {(["en", "zh", "ms"] as Lang[]).map((code) => (
            <button
              key={code}
              type="button"
              className={`guide-lang-btn ${lang === code ? "active" : ""}`}
              onClick={() => switchLang(code)}
            >
              {code === "en" ? "English" : code === "zh" ? "中文" : "BM"}
            </button>
          ))}
        </div>
      }
    >
      {/* Hero Banner */}
      <section className="gemini-surface-card guide-hero-card">
        <div className="guide-hero-body">
          <Tag color="blue" style={{ borderRadius: 999, marginBottom: 10 }}>
            {uiText.heroKicker}
          </Tag>
          <h2 className="guide-hero-title">{uiText.heroHeading}</h2>
          <p className="guide-hero-desc">{uiText.heroDesc}</p>
          <div className="guide-hero-actions">
            <Button
              type="primary"
              shape="round"
              icon={<MessageOutlined />}
              onClick={() => askInChat("Give me an overview of life and onboarding for Chinese students at UKM FTSM in Malaysia.")}
            >
              {lang === "zh" ? "向 Gemini 助手提问" : lang === "ms" ? "Tanya Pembantu AI" : "Ask FTSM-RAG"}
            </Button>
            <Button
              shape="round"
              icon={<CompassOutlined />}
              onClick={() => document.getElementById("guide-bus-maps")?.scrollIntoView({ behavior: "smooth" })}
            >
              {lang === "zh" ? "查看校车路线图" : lang === "ms" ? "Peta Bas Kampus" : "Campus Bus Maps"}
            </Button>
          </div>
        </div>
        <div className="guide-hero-media">
          <img src="/static/assets/guides/hero-kuala-lumpur.png" alt="Kuala Lumpur and UKM Malaysia" />
        </div>
      </section>

      {/* 6 Life & Study Topics */}
      <section className="admin-section">
        <Text className="section-kicker">{uiText.topicsHead}</Text>
        <div className="guide-topics-grid">
          {TOPICS.map((topic) => (
            <article className="gemini-surface-card guide-topic-card" key={topic.slug}>
              <div className="guide-topic-thumb">
                <img src={topic.thumb} alt={topic.title[lang]} loading="lazy" />
              </div>
              <div className="guide-topic-content">
                <h3>{topic.title[lang]}</h3>
                <p>{topic.blurb[lang]}</p>
                <div className="guide-topic-questions">
                  {topic.questions[lang].map((q, qi) => (
                    <button
                      key={qi}
                      type="button"
                      className="guide-q-chip"
                      onClick={() => openTopicQuestion(topic, qi)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* FTSM Programmes */}
      <section className="admin-section">
        <Text className="section-kicker">{uiText.progHead}</Text>
        <div className="guide-prog-grid">
          {PROGRAMMES.map((prog) => (
            <article className="gemini-surface-card guide-prog-card" key={prog.name.en}>
              <img className="guide-prog-img" src={prog.image} alt={prog.name[lang]} loading="lazy" />
              <div className="guide-prog-body">
                <Tag color="geekblue" style={{ borderRadius: 999, marginBottom: 8 }}>
                  {prog.level[lang]}
                </Tag>
                <h4>{prog.name[lang]}</h4>
                <p>{prog.blurb[lang]}</p>
                <Button size="small" shape="round" onClick={() => askInChat(prog.prompt)}>
                  {lang === "zh" ? "查看详情" : lang === "ms" ? "Tanya lanjut" : "Ask details"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Before-You-Fly Checklist */}
      <section className="admin-section">
        <div className="panel-title-row" style={{ marginBottom: 10 }}>
          <Text className="section-kicker" style={{ marginBottom: 0 }}>
            {uiText.chkHead} ({checkedCount}/{CHECKLIST_ITEMS.en.length})
          </Text>
          <Button size="small" shape="round" icon={<ReloadOutlined />} onClick={resetChecklist}>
            {uiText.resetBtn}
          </Button>
        </div>
        <div className="gemini-surface-card gemini-card-pad guide-checklist-grid">
          {CHECKLIST_ITEMS[lang].map((label, idx) => {
            const enKey = CHECKLIST_ITEMS.en[idx];
            const isChecked = !!checkedMap[enKey];
            return (
              <label key={enKey} className={`guide-check-item ${isChecked ? "checked" : ""}`}>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleChecklist(enKey)}
                />
                <CheckCircleOutlined className="guide-check-icon" />
                <span>{label}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* UKM Campus Bus Route Maps */}
      <section className="admin-section" id="guide-bus-maps">
        <Text className="section-kicker">{uiText.busHead}</Text>
        <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "var(--gm-text-2)" }}>{uiText.busSub}</p>
        <div className="guide-bus-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((zone) => {
            const src = `/static/assets/bus_routes/ZON${zone}.png`;
            return (
              <button
                key={zone}
                type="button"
                className="gemini-surface-card guide-bus-card"
                onClick={() => setZoomBus({ zone, src })}
              >
                <img src={src} alt={`UKM Bus Route Zone ${zone}`} loading="lazy" />
                <div className="guide-bus-cap">
                  <span>Zone {zone}</span>
                  <ZoomInOutlined />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Topic Answer Modal */}
      <Modal
        open={!!activeQa}
        onCancel={() => setActiveQa(null)}
        title={activeQa?.topicTitle}
        width={720}
        footer={[
          <Button key="close" shape="round" onClick={() => setActiveQa(null)}>
            Close
          </Button>,
          <Button
            key="ask"
            type="primary"
            shape="round"
            icon={<MessageOutlined />}
            onClick={() => {
              const q = activeQa?.question;
              setActiveQa(null);
              if (q) askInChat(q);
            }}
          >
            {uiText.askBtn}
          </Button>,
        ]}
      >
        {activeQa && (
          <div className="guide-modal-body">
            <h3 style={{ marginTop: 0, marginBottom: 12 }}>{activeQa.question}</h3>
            <div className="markdown-body">
              <ReactMarkdown>{activeQa.answer}</ReactMarkdown>
            </div>
          </div>
        )}
      </Modal>

      {/* Bus Route Zoom Modal */}
      <Modal
        open={!!zoomBus}
        onCancel={() => setZoomBus(null)}
        title={zoomBus ? `UKM Campus Bus — Zone ${zoomBus.zone}` : ""}
        width={900}
        footer={null}
      >
        {zoomBus && (
          <img
            src={zoomBus.src}
            alt={`UKM Bus Route Zone ${zoomBus.zone}`}
            style={{ width: "100%", borderRadius: 12, display: "block" }}
          />
        )}
      </Modal>
    </GeminiPageShell>
  );
}
