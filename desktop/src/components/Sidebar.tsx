import { useState } from "react";
import { Tooltip } from "antd";
import {
  AppstoreOutlined,
  ExperimentOutlined,
  CompassOutlined,
  DashboardOutlined,
  DeleteOutlined,
  FormOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SearchOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Link } from "react-router-dom";
import GeminiSparkle from "./GeminiSparkle";
import type { Conversation } from "../api/client";

interface Props {
  conversations: Conversation[];
  activeId: string | null;
  loading: boolean;
  collapsed?: boolean;
  onToggleCollapse: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}

export default function Sidebar({
  conversations,
  activeId,
  loading,
  collapsed = false,
  onToggleCollapse,
  onSelect,
  onNew,
  onDelete,
}: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = searchQuery.trim()
    ? conversations.filter((c) =>
        (c.title || "New chat").toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : conversations;

  const navItems = [
    { to: "/guide", label: "Campus Guide", icon: <CompassOutlined /> },
    { to: "/manage", label: "Knowledge Base", icon: <AppstoreOutlined /> },
    { to: "/demo", label: "Viva Demo", icon: <ExperimentOutlined /> },
    { to: "/dashboard", label: "Analytics", icon: <DashboardOutlined /> },
  ];

  return (
    <div className={`gm26-sidebar ${collapsed ? "is-collapsed" : ""}`}>
      {/* Top Brand + Search & Collapse Icons (exact 2026 Gemini sidebar top row) */}
      <div className="gm26-sidebar-top">
        {!collapsed && (
          <button type="button" className="gm26-brand-btn" onClick={onNew}>
            <GeminiSparkle size={20} />
            <span>FTSM-RAG</span>
          </button>
        )}

        <div className="gm26-sidebar-top-actions">
          {!collapsed && (
            <Tooltip title="Search chats">
              <button
                type="button"
                className={`gm26-ghost-icon ${searchOpen ? "active" : ""}`}
                onClick={() => {
                  setSearchOpen((v) => !v);
                  if (searchOpen) setSearchQuery("");
                }}
                aria-label="Search chats"
              >
                <SearchOutlined />
              </button>
            </Tooltip>
          )}
          <Tooltip title={collapsed ? "Expand sidebar" : "Collapse sidebar"} placement="right">
            <button
              type="button"
              className="gm26-ghost-icon"
              onClick={onToggleCollapse}
              aria-label="Toggle sidebar"
            >
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Optional inline search input */}
      {!collapsed && searchOpen && (
        <div className="gm26-sidebar-search">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter chats..."
            autoFocus
          />
        </div>
      )}

      {/* Primary New Chat Pill */}
      <div className="gm26-sidebar-primary">
        <Tooltip title={collapsed ? "New chat" : ""} placement="right">
          <button
            type="button"
            className={`gm26-new-chat-pill ${activeId === null ? "is-active" : ""} ${collapsed ? "icon-only" : ""}`}
            onClick={onNew}
            aria-label="New chat"
          >
            <FormOutlined className="gm26-nav-ico" />
            {!collapsed && <span>New chat</span>}
          </button>
        </Tooltip>
      </div>

      {/* Compact Workspace Nav Links */}
      <div className="gm26-sidebar-nav">
        {navItems.map((item) => (
          <Tooltip key={item.to} title={collapsed ? item.label : ""} placement="right">
            <Link to={item.to} className={`gm26-nav-item ${collapsed ? "icon-only" : ""}`}>
              <span className="gm26-nav-ico">{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
            </Link>
          </Tooltip>
        ))}
      </div>

      {/* Clean Text-Only Recent Chat List */}
      {!collapsed && (
        <div className="gm26-sidebar-chats">
          <div className="gm26-section-header">
            <span>All</span>
          </div>
          <div className="gm26-chat-list">
            {loading && filtered.length === 0 ? (
              <div className="gm26-chat-empty">Loading...</div>
            ) : filtered.length === 0 ? (
              <div className="gm26-chat-empty">No recent chats</div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className={`gm26-chat-row ${item.id === activeId ? "active" : ""}`}
                  onClick={() => onSelect(item.id)}
                  title={item.title || "New chat"}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(item.id);
                    }
                  }}
                >
                  <span className="gm26-chat-title">{item.title || "New chat"}</span>
                  <button
                    type="button"
                    className="gm26-chat-delete"
                    aria-label="Delete conversation"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(item.id);
                    }}
                  >
                    <DeleteOutlined />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Bottom Profile + Settings Gear (exact 2026 Gemini bottom anchor) */}
      <div className={`gm26-sidebar-footer ${collapsed ? "is-collapsed" : ""}`}>
        {!collapsed && (
          <div className="gm26-user-row">
            <div className="gm26-user-circle">ZH</div>
            <div className="gm26-user-meta">
              <span className="gm26-user-name">Zhengbo Hou</span>
              <span className="gm26-user-tier">UKM FTSM</span>
            </div>
          </div>
        )}
        <Tooltip title="Settings" placement="right">
          <Link to="/settings" className="gm26-ghost-icon" aria-label="Settings">
            <SettingOutlined />
          </Link>
        </Tooltip>
      </div>
    </div>
  );
}
