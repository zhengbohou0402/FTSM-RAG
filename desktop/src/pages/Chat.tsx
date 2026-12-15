import { useEffect, useRef, useState } from "react";
import { Layout, Tooltip } from "antd";
import {
  BankOutlined,
  BulbFilled,
  BulbOutlined,
  CalendarOutlined,
  CompassOutlined,
  FormOutlined,
  IdcardOutlined,
  MenuUnfoldOutlined,
  ReloadOutlined,
  ScheduleOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { Link, useSearchParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import ChatMessage from "../components/ChatMessage";
import Composer from "../components/Composer";
import MalaysiaHeroOrbit from "../components/MalaysiaHeroOrbit";
import { api } from "../api/client";
import { useChat } from "../hooks/useChat";
import { useConversations } from "../hooks/useConversations";

const { Sider, Content } = Layout;

interface Props {
  isDark: boolean;
  onToggleTheme: () => void;
}

const QUICK_TOPICS = [
  {
    label: "Academic Calendar",
    prompt: "Give me the key academic calendar dates for this academic year.",
    icon: <CalendarOutlined />,
    tint: "blue",
  },
  {
    label: "Visa & EMGS",
    prompt: "Explain the student visa renewal steps and required documents.",
    icon: <IdcardOutlined />,
    tint: "purple",
  },
  {
    label: "Course Timetable",
    prompt: "Give me the information I need to understand my course timetable.",
    icon: <ScheduleOutlined />,
    tint: "teal",
  },
  {
    label: "Campus Bus",
    prompt: "Give me the UKM campus bus route information relevant to students.",
    icon: <CompassOutlined />,
    tint: "amber",
  },
  {
    label: "FTSM Facilities",
    prompt: "What are the main facilities and labs available at UKM FTSM?",
    icon: <BankOutlined />,
    tint: "green",
  },
  {
    label: "Staff & Advisors",
    prompt: "Give me information about FTSM academic staff and their expertise.",
    icon: <TeamOutlined />,
    tint: "rose",
  },
];

function formatShortModelLabel(raw: string): string {
  if (!raw) return "3.8 Flash";
  const cleaned = raw.replace(/^gemini-/i, "");
  return cleaned
    .split("-")
    .map((part) => (/^\d/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(" ");
}

export default function Chat({ isDark, onToggleTheme }: Props) {
  const {
    messages,
    streaming,
    conversationId,
    send,
    loadConversation,
    clearMessages,
    setConversationId,
  } = useChat();
  const { conversations, loading: convLoading, refresh, create, remove } = useConversations();
  const chatRef = useRef<HTMLDivElement>(null);
  const homeCanvasRef = useRef<HTMLDivElement>(null);
  const autoPromptSentRef = useRef<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [isMobile, setIsMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeModel, setActiveModel] = useState<string>(() => {
    try {
      return localStorage.getItem("ftsm_active_model") || "gemini-4-hydrogen";
    } catch {
      return "gemini-4-hydrogen";
    }
  });
  const [welcomeTab, setWelcomeTab] = useState<"chat" | "topics">("chat");
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const handleSend = (prompt: string) => {
    void send(prompt, activeModel);
  };

  const handleSelectModel = (modelId: string) => {
    setActiveModel(modelId);
    try {
      localStorage.setItem("ftsm_active_model", modelId);
      if (localStorage.getItem("ftsm_admin_key")) {
        void api.settings.save({ chat_model_name: modelId }).catch(() => {});
      }
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q && autoPromptSentRef.current !== q) {
      autoPromptSentRef.current = q;
      setSearchParams({}, { replace: true });
      void send(q, activeModel);
    }
  }, [searchParams, setSearchParams, send, activeModel]);

  useEffect(() => {
    api.settings
      .get()
      .then((s) => {
        const stored = typeof localStorage !== "undefined" ? localStorage.getItem("ftsm_active_model") : null;
        if (!stored && s.chat_model_name) setActiveModel(s.chat_model_name);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (chatRef.current && messages.length > 0) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const handleNewChat = async () => {
    const conv = await create();
    clearMessages();
    setConversationId(conv.id);
    setWelcomeTab("chat");
    setShuffleSeed((n) => n + 1);
  };

  const handleSelectConv = (id: string) => {
    loadConversation(id);
  };

  const handleDeleteConv = (id: string) => {
    if (id === conversationId) clearMessages();
    remove(id);
  };

  const isEmpty = messages.length === 0;
  const shortModelLabel = formatShortModelLabel(activeModel);

  return (
    <Layout className="gemini-shell gm26-shell" style={{ height: "100vh" }}>
      <Sider
        width={260}
        collapsed={sidebarCollapsed}
        collapsedWidth={isMobile ? 0 : 64}
        breakpoint="md"
        onBreakpoint={(broken) => {
          setIsMobile(broken);
          setSidebarCollapsed(broken);
        }}
        trigger={null}
        className={`gm26-sider ${sidebarCollapsed ? "is-mini-rail" : ""}`}
      >
        <Sidebar
          conversations={conversations}
          activeId={conversationId}
          loading={convLoading}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onSelect={handleSelectConv}
          onNew={handleNewChat}
          onDelete={handleDeleteConv}
        />
      </Sider>

      <Layout className={`gm26-main ${isEmpty ? "is-ambient-home" : ""}`}>
        {/* Minimalist Floating Top Bar (exact 2026 Gemini top-right pill + icon) */}
        <header className="gm26-topbar">
          <div className="gm26-topbar-left">
            {isMobile && sidebarCollapsed && (
              <button
                type="button"
                className="gm26-ghost-icon"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Open sidebar"
              >
                <MenuUnfoldOutlined />
              </button>
            )}
          </div>

          <div className="gm26-topbar-right">
            <Link to="/guide" className="gm26-topbar-pill">
              <CompassOutlined />
              <span>UKM FTSM</span>
            </Link>
            <Tooltip title={isDark ? "Switch to light mode" : "Switch to dark mode"}>
              <button
                type="button"
                className="gm26-ghost-icon"
                onClick={onToggleTheme}
                aria-label="Toggle theme"
              >
                {isDark ? <BulbFilled /> : <BulbOutlined />}
              </button>
            </Tooltip>
            {!isEmpty && (
              <Tooltip title="New chat">
                <button
                  type="button"
                  className="gm26-ghost-icon"
                  onClick={handleNewChat}
                  aria-label="New chat"
                >
                  <FormOutlined />
                </button>
              </Tooltip>
            )}
          </div>
        </header>

        {isEmpty ? (
          <Content className="gm26-home-canvas">
            <div
              className="gm26-home-stage"
              ref={homeCanvasRef}
              onMouseMove={(e) => {
                const el = homeCanvasRef.current;
                if (!el) return;
                const rect = el.getBoundingClientRect();
                const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
                const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
                el.style.setProperty("--mx", nx.toFixed(3));
                el.style.setProperty("--my", ny.toFixed(3));
              }}
              onMouseLeave={() => {
                const el = homeCanvasRef.current;
                if (!el) return;
                el.style.setProperty("--mx", "0");
                el.style.setProperty("--my", "0");
              }}
            >
              <MalaysiaHeroOrbit
                onSelectPrompt={handleSend}
                disabled={streaming}
                shuffleSeed={shuffleSeed}
              />

              <div className="gm26-home-center">
                <h1 className="gm26-home-title">FTSM-RAG is here</h1>
                <p className="gm26-home-subtitle">
                  New interface, hybrid retrieval, trilingual grounding. Explore UKM &amp; Malaysia life effortlessly.
                </p>

                <div className="gm26-hero-actions">
                  <Link to="/guide" className="gm26-explore-pill">
                    Explore
                  </Link>
                  <button
                    type="button"
                    className="gm26-shuffle-pill"
                    onClick={() => setShuffleSeed((n) => n + 1)}
                    title="Shuffle Malaysia & UKM 3D stickers"
                  >
                    <ReloadOutlined />
                    <span>Shuffle</span>
                  </button>
                </div>

                <Composer
                  onSend={handleSend}
                  disabled={streaming}
                  activeModelId={activeModel}
                  activeModelLabel={shortModelLabel}
                  onSelectModel={handleSelectModel}
                  popoverPlacement="bottom"
                  showDisclaimer={false}
                />

                {/* Exact 2-pill mode switcher right below the capsule (Chat | Quick Topics) */}
                <div className="gm26-mode-switcher" role="tablist" aria-label="Mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={welcomeTab === "chat"}
                    className={`gm26-mode-pill ${welcomeTab === "chat" ? "active" : ""}`}
                    onClick={() => setWelcomeTab("chat")}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={welcomeTab === "topics"}
                    className={`gm26-mode-pill ${welcomeTab === "topics" ? "active" : ""}`}
                    onClick={() => setWelcomeTab("topics")}
                  >
                    Quick Topics
                  </button>
                </div>

                {welcomeTab === "topics" && (
                  <div className="gemini-welcome-pills gm26-topics-drawer">
                    {QUICK_TOPICS.map((pill) => (
                      <button
                        key={pill.label}
                        type="button"
                        className="gemini-welcome-pill"
                        disabled={streaming}
                        onClick={() => handleSend(pill.prompt)}
                      >
                        <span className={`pill-icon tint-${pill.tint}`}>{pill.icon}</span>
                        <span>{pill.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Content>
        ) : (
          <>
            <Content className="chat-content" ref={chatRef as React.RefObject<HTMLDivElement>}>
              <div className="chat-thread">
                {messages.map((msg, i) => (
                  <ChatMessage
                    key={i}
                    message={msg}
                    isStreaming={streaming && i === messages.length - 1 && msg.role === "assistant"}
                  />
                ))}
              </div>
            </Content>
            <div className="chat-footer gm26-chat-footer">
              <Composer
                onSend={handleSend}
                disabled={streaming}
                activeModelId={activeModel}
                activeModelLabel={shortModelLabel}
                onSelectModel={handleSelectModel}
                popoverPlacement="top"
                showDisclaimer={true}
              />
            </div>
          </>
        )}
      </Layout>
    </Layout>
  );
}
