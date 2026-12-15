import { useEffect, useState, useMemo } from "react";
import { Input, Button, Select, Typography, Space, message, Tag } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import GeminiPageShell from "../components/GeminiPageShell";
import { useSettings } from "../hooks/useSettings";

const { Text } = Typography;

const BUILTIN_VERTEX_MODELS = [
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-4-carbon",
  "gemini-4-argon",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
];

interface Props {
  isDark: boolean;
  onToggleTheme: () => void;
}

export default function Settings({ isDark, onToggleTheme }: Props) {
  const { settings: saved, models, saving, load, loadModels, save } = useSettings();
  const navigate = useNavigate();

  const [adminKey, setAdminKey] = useState(() =>
    typeof localStorage !== "undefined" ? localStorage.getItem("ftsm_admin_key") || "" : ""
  );
  const [selectedModel, setSelectedModel] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [useCustomModel, setUseCustomModel] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [keyStatus, setKeyStatus] = useState<{ valid?: boolean | null; error?: string }>({});
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    void load();
    void loadModels();
  }, [load, loadModels]);

  useEffect(() => {
    if (!saved || initialized) return;

    const timer = window.setTimeout(() => {
      setSelectedModel(saved.chat_model_name || "gemini-3.8-flash");
      setInitialized(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [saved, initialized]);

  const modelOptions = useMemo(() => {
    const apiModels = models?.models || [];
    const merged = [...new Set([...apiModels, ...BUILTIN_VERTEX_MODELS])];
    return [
      ...merged.map((m) => ({ value: m, label: m })),
      { value: "__custom__", label: "Custom model..." },
    ];
  }, [models]);

  const filteredOptions = useMemo(() => {
    if (!searchText) return modelOptions;
    const filtered = modelOptions.filter((opt) =>
      opt.label.toLowerCase().includes(searchText.toLowerCase())
    );
    const exactMatch = modelOptions.some(
      (opt) => opt.value.toLowerCase() === searchText.toLowerCase()
    );
    if (!exactMatch && searchText.trim()) {
      filtered.push({ value: searchText.trim(), label: `Use "${searchText.trim()}"` });
    }
    return filtered;
  }, [searchText, modelOptions]);

  const handleVerify = async () => {
    const data = await loadModels();
    if (data) {
      setKeyStatus({ valid: data.key_valid, error: data.key_error });
      if (data.key_valid) {
        message.success(`Vertex AI credentials verified. ${data.models.length} models synced.`);
      }
    }
  };

  const handleModelChange = (val: string) => {
    if (val === "__custom__") {
      setUseCustomModel(true);
      setSelectedModel("__custom__");
      setSearchText("");
    } else {
      setUseCustomModel(false);
      setSelectedModel(val);
      setSearchText("");
    }
  };

  const handleSave = async () => {
    const modelToSave = useCustomModel ? customModel.trim() : selectedModel;
    if (!modelToSave) {
      message.error("Please select or enter a model.");
      return;
    }

    if (typeof localStorage !== "undefined") {
      const trimmed = adminKey.trim();
      if (trimmed) localStorage.setItem("ftsm_admin_key", trimmed);
      else localStorage.removeItem("ftsm_admin_key");
    }

    const success = await save({
      chat_model_name: modelToSave,
    });

    if (success) {
      message.success("Settings saved. Redirecting...");
      setTimeout(() => navigate("/"), 900);
    } else {
      message.error("Failed to save settings (verify Admin API Key).");
    }
  };

  return (
    <GeminiPageShell
      title="Model & Settings"
      subtitle="Manage the active Google Vertex AI Gemini model, ADC credential verification, and admin key."
      isDark={isDark}
      onToggleTheme={onToggleTheme}
    >
      <div className="settings-layout">
        <section className="gemini-surface-card gemini-card-pad settings-card">
          <Space orientation="vertical" size="large" className="settings-stack">
            <section>
              <div className="panel-title-row">
                <Text strong>Chat Generation Model</Text>
                <Tag color="blue">Google Vertex AI</Tag>
              </div>
              <Text type="secondary" className="field-help">
                Select the active Vertex AI Gemini model or verify service-account ADC credentials.
              </Text>
              <Space.Compact className="settings-model-row">
                {useCustomModel ? (
                  <Input
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder="Enter model name, e.g. gemini-3.8-flash"
                    onBlur={() => {
                      if (!customModel.trim()) {
                        setUseCustomModel(false);
                        setSelectedModel("gemini-3.8-flash");
                      }
                    }}
                  />
                ) : (
                  <Select
                    showSearch
                    value={selectedModel || undefined}
                    onChange={handleModelChange}
                    onSearch={setSearchText}
                    onBlur={() => setSearchText("")}
                    placeholder="Select or type a Gemini model"
                    options={filteredOptions}
                    filterOption={false}
                    notFoundContent={searchText ? `Press Enter to use "${searchText}"` : "No models found"}
                  />
                )}
                <Button icon={<ReloadOutlined />} onClick={handleVerify}>
                  Verify
                </Button>
              </Space.Compact>
              {useCustomModel && (
                <Button
                  type="link"
                  size="small"
                  onClick={() => {
                    setUseCustomModel(false);
                    setCustomModel("");
                  }}
                  className="settings-link-button"
                >
                  Back to preset models
                </Button>
              )}
              {keyStatus.valid === true && (
                <Text type="success" className="field-help">Vertex AI ADC credentials verified.</Text>
              )}
              {keyStatus.valid === false && (
                <Text type="danger" className="field-help">{keyStatus.error || "Credential verification failed."}</Text>
              )}
            </section>

            <section>
              <div className="panel-title-row">
                <Text strong>Admin API Key</Text>
                <Tag color="orange">For settings &amp; knowledge update</Tag>
              </div>
              <Text type="secondary" className="field-help">
                Required to save settings or trigger a knowledge update (X-Admin-Api-Key). Stored locally in this browser profile only.
              </Text>
              <Input.Password
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                placeholder="ADMIN_API_KEY from the backend .env"
              />
            </section>

            <Button type="primary" shape="round" size="large" onClick={handleSave} loading={saving} block>
              Save and apply
            </Button>
          </Space>
        </section>

        <aside className="gemini-surface-card gemini-card-pad settings-side-panel">
          <Text strong style={{ fontSize: 16 }}>Current Setup</Text>
          <div className="info-grid settings-info-grid">
            <div><Text type="secondary">Active Backend</Text><strong>Google Vertex AI</strong></div>
            <div><Text type="secondary">Chat Model</Text><strong>{useCustomModel ? customModel || "-" : selectedModel || "gemini-3.8-flash"}</strong></div>
            <div><Text type="secondary">Embedding Model</Text><strong>{saved?.embedding_model_name || "gemini-embedding-001"}</strong></div>
            <div><Text type="secondary">Neural Re-ranker</Text><strong>{saved?.rerank_model_name || "semantic-ranker-512@004"}</strong></div>
            <div><Text type="secondary">Location / Project</Text><strong>{`${saved?.vertex_location || "global"} (${saved?.vertex_project_id || "Vertex"})`}</strong></div>
          </div>
        </aside>
      </div>
    </GeminiPageShell>
  );
}
