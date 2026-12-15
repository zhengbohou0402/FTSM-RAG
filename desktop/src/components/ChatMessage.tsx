import { useRef, useState } from "react";
import { Tag, Tooltip, Typography } from "antd";
import {
  CheckCircleOutlined,
  CheckOutlined,
  CopyOutlined,
  DatabaseOutlined,
  DownOutlined,
  FileTextOutlined,
  LoadingOutlined,
  SafetyOutlined,
  SearchOutlined,
  SoundOutlined,
  UpOutlined,
} from "@ant-design/icons";
import ReactMarkdown from "react-markdown";
import ResponseTimeline from "./ResponseTimeline";
import GeminiSparkle from "./GeminiSparkle";
import type { Message } from "../api/client";

const { Text, Paragraph } = Typography;

interface Props {
  message: Message;
  isStreaming?: boolean;
}

function stepIcon(text: string) {
  const lower = text.toLowerCase();
  if (lower.includes("cache")) return <DatabaseOutlined />;
  if (lower.includes("retrieved") || lower.includes("passed")) return <CheckCircleOutlined />;
  if (lower.includes("gate") || lower.includes("insufficient")) return <SafetyOutlined />;
  return <SearchOutlined />;
}

export default function ChatMessage({ message, isStreaming = false }: Props) {
  const isUser = message.role === "user";
  const steps = message.thinking || [];
  const thoughts = message.thoughts || "";
  const hasThinkingData = steps.length > 0 || thoughts.length > 0;
  const hasContent = Boolean(message.content && message.content.length > 0);
  const isActivelyThinking = isStreaming && !hasContent;
  const isCacheHit = steps.some((s) => s.toLowerCase().includes("cache hit"));

  // null = auto Gemini web behavior (open while thinking, auto-collapse once answer streams)
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ttsState, setTtsState] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isOpen = manualOpen !== null ? manualOpen : isActivelyThinking;

  const headerLabel = isActivelyThinking
    ? "Thinking..."
    : isOpen
      ? "Hide thinking"
      : message.thinkingSeconds
        ? `Show thinking · ${message.thinkingSeconds.toFixed(1)}s`
        : "Show thinking";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || "");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleListen = async () => {
    if (ttsState === "playing" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setTtsState("idle");
      return;
    }
    if (ttsState === "loading" || !message.content) return;
    setTtsState("loading");
    try {
      const res = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message.content }),
      });
      if (!res.ok) throw new Error("TTS unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        audioRef.current = null;
        setTtsState("idle");
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        audioRef.current = null;
        setTtsState("idle");
      };
      setTtsState("playing");
      await audio.play();
    } catch {
      setTtsState("idle");
    }
  };

  return (
    <div className={`message-row ${isUser ? "message-user" : "message-assistant"}`}>
      {!isUser && (
        <div className="assistant-avatar" aria-hidden="true">
          <GeminiSparkle size={22} spinning={isActivelyThinking} />
        </div>
      )}

      <div className="message-bubble">
        {!isUser && (hasThinkingData || isActivelyThinking) && (
          <div className={`thinking-accordion ${isActivelyThinking ? "is-live" : ""}`}>
            <button
              type="button"
              className="thinking-toggle"
              aria-expanded={isOpen}
              onClick={() => setManualOpen(!isOpen)}
            >
              <span className="thinking-toggle-label">{headerLabel}</span>
              <span className="thinking-chevron">
                {isOpen ? <UpOutlined /> : <DownOutlined />}
              </span>
            </button>

            {isOpen && (
              <div className="thinking-panel">
                {steps.length > 0 && (
                  <div className="thinking-steps">
                    {steps.map((step, i) => (
                      <div className="thinking-step-item" key={i}>
                        <span className="thinking-step-icon">{stepIcon(step)}</span>
                        <span>{step.replace(/\.+$/, "")}</span>
                      </div>
                    ))}
                  </div>
                )}

                {thoughts ? (
                  <div className="thinking-prose">
                    <ReactMarkdown>{thoughts}</ReactMarkdown>
                  </div>
                ) : isActivelyThinking && steps.length === 0 ? (
                  <div className="thinking-prose thinking-placeholder">
                    Analyzing your question and preparing retrieval...
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {isUser ? (
          <Text>{message.content}</Text>
        ) : hasContent ? (
          <div className="markdown-body">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        ) : null}

        {!isUser && !isStreaming && message.metrics && <ResponseTimeline trace={message.metrics} />}
        {!isUser && hasContent && !isStreaming && (
          <div className="answer-action-bar">
            <Tooltip title={copied ? "Copied" : "Copy response"}>
              <button
                type="button"
                className="answer-action-btn"
                onClick={handleCopy}
                aria-label="Copy response"
              >
                {copied ? <CheckOutlined /> : <CopyOutlined />}
              </button>
            </Tooltip>

            <Tooltip title={ttsState === "playing" ? "Stop audio" : "Listen"}>
              <button
                type="button"
                className={`answer-action-btn ${ttsState === "playing" ? "active" : ""}`}
                onClick={handleListen}
                aria-label="Listen to response"
              >
                {ttsState === "loading" ? <LoadingOutlined spin /> : <SoundOutlined />}
              </button>
            </Tooltip>

            {isCacheHit && (
              <span className="answer-meta-badge cache-badge">
                <DatabaseOutlined /> Semantic Cache · Instant
              </span>
            )}

            {message.sources && message.sources.length > 0 && (
              <button
                type="button"
                className={`answer-sources-pill ${sourcesOpen ? "open" : ""}`}
                onClick={() => setSourcesOpen(!sourcesOpen)}
              >
                <FileTextOutlined />
                <span>Sources ({message.sources.length})</span>
                {sourcesOpen ? <UpOutlined className="pill-caret" /> : <DownOutlined className="pill-caret" />}
              </button>
            )}
          </div>
        )}

        {!isUser && sourcesOpen && message.sources && message.sources.length > 0 && (
          <div className="sources-drawer">
            {message.sources.map((s, i) => (
              <div className="source-card-gemini" key={i}>
                <div className="source-card-tags">
                  <Tag color="blue" bordered={false}>{s.file}</Tag>
                  {s.source_type && (
                    <Tag
                      color={s.source_type.toLowerCase().includes("official") ? "green" : "gold"}
                      bordered={false}
                    >
                      {s.source_type}
                    </Tag>
                  )}
                  <Tag bordered={false}>Chunk {s.chunk_index}</Tag>
                </div>
                <Paragraph ellipsis={{ rows: 2 }} className="source-excerpt-react">
                  {s.excerpt}
                </Paragraph>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
