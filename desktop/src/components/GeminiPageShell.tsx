import { useState, type ReactNode } from "react";
import { Button, Layout, Tooltip } from "antd";
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  BulbFilled,
  BulbOutlined,
  ExperimentOutlined,
  CompassOutlined,
  DashboardOutlined,
  MenuOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Link, useLocation } from "react-router-dom";
import GeminiSparkle from "./GeminiSparkle";

const { Sider, Content, Header } = Layout;

interface Props {
  title: string;
  subtitle: string;
  isDark: boolean;
  onToggleTheme: () => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { path: "/guide", label: "Malaysia Guide", icon: <CompassOutlined /> },
  { path: "/manage", label: "Knowledge Base", icon: <AppstoreOutlined /> },
  { path: "/demo", label: "Viva Demo", icon: <ExperimentOutlined /> },
  { path: "/dashboard", label: "System Stats", icon: <DashboardOutlined /> },
  { path: "/settings", label: "Model & Settings", icon: <SettingOutlined /> },
];

export default function GeminiPageShell({
  title,
  subtitle,
  isDark,
  onToggleTheme,
  headerActions,
  children,
}: Props) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <Layout className="gemini-shell" style={{ minHeight: "100vh" }}>
      <Sider
        width={272}
        collapsed={collapsed}
        collapsedWidth={0}
        breakpoint="lg"
        onBreakpoint={(broken) => setCollapsed(broken)}
        trigger={null}
        className="chat-sidebar"
      >
        <div className="sidebar-wrapper">
          <div className="sidebar-top-bar">
            <Tooltip title="Collapse menu">
              <Button
                type="text"
                shape="circle"
                className="gemini-icon-btn"
                icon={<MenuOutlined />}
                onClick={() => setCollapsed(true)}
              />
            </Tooltip>
          </div>
          <div className="sidebar">
            <div className="sidebar-head">
              <Link to="/" className="gemini-new-chat-btn gemini-back-chat-btn">
                <ArrowLeftOutlined style={{ fontSize: 14 }} />
                <span>Back to Chat</span>
              </Link>
            </div>
            <div className="sidebar-section-label">Workspace</div>
            <div className="sidebar-list">
              {NAV_ITEMS.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`sidebar-item gemini-nav-link ${isActive ? "active" : ""}`}
                  >
                    <span className="sidebar-item-icon">{item.icon}</span>
                    <span className="sidebar-item-title">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="sidebar-foot gemini-subpage-foot">
            <div className="gemini-foot-brand">
              <GeminiSparkle size={16} />
              <span>UKM FTSM Assistant</span>
            </div>
          </div>
        </div>
      </Sider>

      <Layout className="chat-main">
        <Header className="chat-header">
          <div className="chat-header-left">
            {collapsed && (
              <Tooltip title="Expand menu">
                <Button
                  type="text"
                  shape="circle"
                  className="gemini-icon-btn"
                  icon={<MenuOutlined />}
                  onClick={() => setCollapsed(false)}
                />
              </Tooltip>
            )}
            <div className="gemini-brand-group">
              <Link to="/" className="chat-header-title gemini-brand-link">
                FTSM-RAG
              </Link>
              <span className="gemini-model-pill gemini-breadcrumb-pill">
                <GeminiSparkle size={13} />
                <span>{title}</span>
              </span>
            </div>
          </div>
          <div className="chat-header-right">
            <span className="gemini-campus-badge">UKM FTSM</span>
            <Tooltip title={isDark ? "Switch to light theme" : "Switch to dark theme"}>
              <Button
                type="text"
                shape="circle"
                className="gemini-icon-btn"
                icon={isDark ? <BulbFilled /> : <BulbOutlined />}
                onClick={onToggleTheme}
              />
            </Tooltip>
          </div>
        </Header>

        <Content className="gemini-subpage-content">
          <div className="gemini-subpage-container">
            <div className="gemini-subpage-hero">
              <div>
                <h1 className="gemini-subpage-title">{title}</h1>
                <p className="gemini-subpage-subtitle">{subtitle}</p>
              </div>
              {headerActions && <div className="gemini-subpage-actions">{headerActions}</div>}
            </div>
            {children}
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}
