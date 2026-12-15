import { useEffect, useRef, useState } from "react";
import { Input, Tooltip } from "antd";
import {
  ArrowUpOutlined,
  AudioOutlined,
  CheckOutlined,
  DownOutlined,
  PlusOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Link } from "react-router-dom";

const { TextArea } = Input;

export interface ModelMenuOption {
  id: string;
  label: string;
  desc: string;
  badge?: string;
}

export const GEMINI_MODEL_OPTIONS: ModelMenuOption[] = [
  {
    id: "gemini-4-hydrogen",
    label: "4 Hydrogen",
    desc: "Next-gen high-speed reasoning & RAG · UKM Thesis Baseline",
    badge: "Default",
  },
  {
    id: "gemini-3.8-flash",
    label: "3.8 Flash",
    desc: "Fast everyday answers",
  },
  {
    id: "gemini-4-neon",
    label: "4 Neon",
    desc: "Balanced multi-step reasoning & synthesis",
    badge: "New",
  },
  {
    id: "gemini-4-carbon",
    label: "4 Carbon",
    desc: "Deep frontier reasoning & complex research",
  },
  {
    id: "gemini-2.5-flash",
    label: "2.5 Flash",
    desc: "Lightweight low-latency fallback",
  },
];

interface Props {
  onSend: (text: string) => void;
  disabled: boolean;
  activeModelId?: string;
  activeModelLabel?: string;
  onSelectModel?: (modelId: string) => void;
  popoverPlacement?: "top" | "bottom";
  showDisclaimer?: boolean;
}

export default function Composer({
  onSend,
  disabled,
  activeModelId = "gemini-4-hydrogen",
  activeModelLabel = "4 Hydrogen",
  onSelectModel,
  popoverPlacement = "top",
  showDisclaimer = false,
}: Props) {
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const isComposingRef = useRef(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
  };

  const hasText = text.trim().length > 0;
  const canSend = !disabled && hasText;
  const isMultiline = text.includes("\n") || text.length > 72;

  return (
    <div className="gm26-composer-wrap">
      <div className={`gm26-capsule-composer ${isMultiline ? "is-multiline" : ""}`}>
        <Tooltip title="Upload knowledge files">
          <Link to="/manage" className="gm26-capsule-plus" aria-label="Upload knowledge files">
            <PlusOutlined />
          </Link>
        </Tooltip>

        <TextArea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !isComposingRef.current) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Ask FTSM-RAG"
          autoSize={{ minRows: 1, maxRows: 5 }}
          maxLength={1500}
          disabled={disabled}
          className="gm26-capsule-input"
        />

        <div className="gm26-capsule-right">
          {/* Gemini-style inline Model Selector Submenu */}
          <div className="gm26-model-menu-wrap" ref={menuWrapRef}>
            <button
              type="button"
              className={`gm26-model-dropdown ${menuOpen ? "is-open" : ""}`}
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Choose model"
            >
              <span>{activeModelLabel}</span>
              <DownOutlined className={`gm26-model-caret ${menuOpen ? "rotated" : ""}`} />
            </button>

            {menuOpen && (
              <div
                className={`gm26-model-popover placement-${popoverPlacement}`}
                role="menu"
                aria-label="Select Gemini model"
              >
                <div className="gm26-model-popover-header">Choose your model</div>
                <div className="gm26-model-popover-list">
                  {GEMINI_MODEL_OPTIONS.map((opt) => {
                    const isSelected = opt.id === activeModelId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        className={`gm26-model-option ${isSelected ? "selected" : ""}`}
                        onClick={() => {
                          onSelectModel?.(opt.id);
                          setMenuOpen(false);
                        }}
                      >
                        <div className="gm26-model-option-main">
                          <div className="gm26-model-option-title-row">
                            <span className="gm26-model-option-name">{opt.label}</span>
                            {opt.badge && (
                              <span
                                className={`gm26-model-option-badge ${opt.badge === "New" ? "is-new" : ""}`}
                              >
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <span className="gm26-model-option-desc">{opt.desc}</span>
                        </div>
                        <span className="gm26-model-option-check">
                          {isSelected ? <CheckOutlined /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="gm26-model-popover-footer">
                  <Link
                    to="/settings"
                    className="gm26-model-settings-link"
                    onClick={() => setMenuOpen(false)}
                  >
                    <SettingOutlined />
                    <span>More settings &amp; credentials</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {hasText ? (
            <button
              type="button"
              className="gm26-capsule-send"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleSend}
              disabled={!canSend}
              aria-label="Send message"
            >
              <ArrowUpOutlined />
            </button>
          ) : (
            <Tooltip title="Type a question and press Enter">
              <button
                type="button"
                className="gm26-capsule-mic"
                onClick={() => {}}
                aria-label="Voice input"
              >
                <AudioOutlined />
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      {showDisclaimer && (
        <p className="disclaimer">
          FTSM-RAG can make mistakes, so double-check critical UKM dates and policies via official channels.
        </p>
      )}
    </div>
  );
}
