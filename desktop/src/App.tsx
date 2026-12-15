import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ConfigProvider, App as AntApp, theme } from "antd";
import { useState, useEffect } from "react";
import Demo from "./pages/Demo";
import Chat from "./pages/Chat";
import Guide from "./pages/Guide";
import Settings from "./pages/Settings";
import Manage from "./pages/Manage";
import Dashboard from "./pages/Dashboard";

const THEME_KEY = "ftsm_theme";

const googleFont = "var(--ftsm-font)";

const sharedTokens = {
  fontFamily: googleFont,
  fontSize: 14,
  borderRadius: 12,
  borderRadiusLG: 16,
  borderRadiusSM: 8,
  controlHeight: 38,
  wireframe: false,
};

const lightTokens = {
  ...sharedTokens,
  colorPrimary: "#0b57d0",
  colorInfo: "#0b57d0",
  colorLink: "#0b57d0",
  colorSuccess: "#146c2e",
  colorWarning: "#b06000",
  colorError: "#b3261e",
  colorText: "#1f1f1f",
  colorTextSecondary: "#444746",
  colorTextTertiary: "#747775",
  colorBorder: "#dde3ea",
  colorBorderSecondary: "#e8edf3",
  colorBgContainer: "#ffffff",
  colorBgElevated: "#ffffff",
  colorBgLayout: "#ffffff",
  colorFillSecondary: "rgba(68, 71, 70, 0.08)",
  boxShadowSecondary: "0 4px 16px rgba(0, 0, 0, 0.10), 0 1px 4px rgba(0, 0, 0, 0.06)",
};

const darkTokens = {
  ...sharedTokens,
  colorPrimary: "#a8c7fa",
  colorInfo: "#a8c7fa",
  colorLink: "#a8c7fa",
  colorSuccess: "#6dd58c",
  colorWarning: "#ffb74d",
  colorError: "#f2b8b5",
  colorText: "#e3e3e3",
  colorTextSecondary: "#c4c7c5",
  colorTextTertiary: "#8e918f",
  colorBorder: "#333537",
  colorBorderSecondary: "#282a2c",
  colorBgContainer: "#1e1f20",
  colorBgElevated: "#282a2c",
  colorBgLayout: "#131314",
  colorFillSecondary: "rgba(227, 227, 227, 0.10)",
  boxShadowSecondary: "0 8px 24px rgba(0, 0, 0, 0.48), 0 2px 6px rgba(0, 0, 0, 0.32)",
};

function AppRoutes({ isDark, onToggleTheme }: { isDark: boolean; onToggleTheme: () => void }) {
  return (
    <Routes>
      <Route path="/" element={<Chat isDark={isDark} onToggleTheme={onToggleTheme} />} />
      <Route path="/guide" element={<Guide isDark={isDark} onToggleTheme={onToggleTheme} />} />
      <Route path="/settings" element={<Settings isDark={isDark} onToggleTheme={onToggleTheme} />} />
      <Route path="/manage" element={<Manage isDark={isDark} onToggleTheme={onToggleTheme} />} />
      <Route path="/dashboard" element={<Dashboard isDark={isDark} onToggleTheme={onToggleTheme} />} />
      <Route path="/demo" element={<Demo isDark={isDark} onToggleTheme={onToggleTheme} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark";
  });

  useEffect(() => {
    localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  }, [isDark]);

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: isDark ? darkTokens : lightTokens,
      }}
    >
      <AntApp>
        <BrowserRouter>
          <AppRoutes isDark={isDark} onToggleTheme={() => setIsDark(!isDark)} />
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
