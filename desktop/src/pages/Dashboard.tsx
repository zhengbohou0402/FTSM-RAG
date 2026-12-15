import { useEffect, useState, useCallback } from "react";
import { Button, Typography, Progress } from "antd";
import {
  DatabaseOutlined,
  FileSearchOutlined,
  MessageOutlined,
  ReloadOutlined,
  RobotOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { api } from "../api/client";
import type { KnowledgeStats, CacheStats, TrainingStatus, SchedulerStatus } from "../api/client";
import GeminiPageShell from "../components/GeminiPageShell";
import EvaluationRuns from "../components/EvaluationRuns";
import StatsCard from "../components/StatsCard";
import StatusBadge from "../components/StatusBadge";

const { Text } = Typography;

interface Props {
  isDark: boolean;
  onToggleTheme: () => void;
}

function fmtPast(iso: string | null): string {
  if (!iso) return "-";
  const diff = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return Math.floor(diff / 60) + "m ago";
  if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
  return Math.floor(diff / 86400) + "d ago";
}

function fmtFuture(iso: string | null): string {
  if (!iso) return "-";
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  if (diff <= 0) return "due now";
  if (diff < 3600) return "in " + Math.ceil(diff / 60) + "m";
  if (diff < 86400) return "in " + Math.ceil(diff / 3600) + "h";
  return "in " + Math.ceil(diff / 86400) + "d";
}

function sourceTypeLabel(sourceType: string): string {
  const labels: Record<string, string> = {
    official: "Official",
    community_guide: "Student Guide",
    scraped_website: "Scraped Website",
    generated_summary: "Generated Summary",
  };
  return labels[sourceType] || sourceType || "Unknown";
}

export default function Dashboard({ isDark, onToggleTheme }: Props) {
  const [kb, setKb] = useState<KnowledgeStats | null>(null);
  const [cache, setCache] = useState<CacheStats | null>(null);
  const [training, setTraining] = useState<TrainingStatus | null>(null);
  const [scheduler, setScheduler] = useState<SchedulerStatus | null>(null);
  const [convCount, setConvCount] = useState<number>(0);
  const [modelName, setModelName] = useState<string>("Model unavailable");
  const [updatedAt, setUpdatedAt] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [kbData, cacheData, trainData, schedData, convs, settingsData, index] = await Promise.all([
        api.knowledge.stats(),
        api.cache.stats(),
        api.training.status(),
        api.scheduler.status(),
        api.conversations.list().catch(() => ({ items: [] })),
        api.health().catch(() => null),
        api.knowledge.indexStats().catch(() => null),
      ]);
      setKb({
        ...kbData,
        manifest_records: index?.document_count ?? kbData.ready_count ?? kbData.manifest_records,
        total_chunks: index?.total_chunks ?? kbData.total_chunks,
        index_version: index?.index_version ?? kbData.index_version,
        source_type_counts: index?.source_type_counts ?? kbData.source_type_counts,
      });
      setCache(cacheData);
      setTraining(trainData);
      setScheduler(schedData);
      setConvCount(convs?.items?.length || 0);
      const model=localStorage.getItem("ftsm_active_model") || settingsData?.chat_model_name;
      if (model) {
        setModelName(
          model
            .split("-")
            .map((p) => (/^\d/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
            .join(" ")
        );
      }
    } catch {
      // keep previous values visible
    }
    setUpdatedAt(new Date().toLocaleTimeString());
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void loadAll();
    }, 0);
    const interval = window.setInterval(() => {
      void loadAll();
    }, 30000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [loadAll]);

  const trainStatus: "running" | "idle" | "error" | "success" =
    training?.running || training?.pending
      ? "running"
      : training?.last_error
        ? "error"
        : training?.last_result === "success"
          ? "success"
          : "idle";

  const pipeline = [
    { icon: <MessageOutlined />, label: "Query", sub: "ZH / EN / MS" },
    { icon: <SearchOutlined />, label: "Parallel recall", sub: "Dense + BM25" },
    { icon: <FileSearchOutlined />, label: "Evidence check", sub: "Dense / lexical" },
    { icon: <DatabaseOutlined />, label: "RRF Fusion", sub: "k = 60" },
    { icon: <DatabaseOutlined />, label: "Re-rank", sub: "Top 6" },
    { icon: <RobotOutlined />, label: "LLM Answer", sub: modelName },
  ];

  return (
    <GeminiPageShell
      title="System Stats"
      subtitle="Monitor the hybrid RAG pipeline, vector index state, semantic cache efficiency, and workers."
      isDark={isDark}
      onToggleTheme={onToggleTheme}
      headerActions={
        <Button shape="round" icon={<ReloadOutlined />} onClick={loadAll}>
          Refresh
        </Button>
      }
    >
      <EvaluationRuns />
      <section className="admin-section">
        <Text className="section-kicker">Retrieval Pipeline</Text>
        <div className="gemini-surface-card pipeline">
          {pipeline.map((step, idx) => (
            <div className="pipeline-item" key={step.label}>
              <div className="pipeline-step">
                <div className="pipeline-step-icon">{step.icon}</div>
                <div className="pipeline-step-label">{step.label}</div>
                <div className="pipeline-step-sub">{step.sub}</div>
              </div>
              {idx < pipeline.length - 1 && <div className="pipeline-arrow">→</div>}
            </div>
          ))}
        </div>
      </section>

      <section className="admin-section">
        <Text className="section-kicker">Knowledge Base</Text>
        <div className="stats-grid">
          <StatsCard label="Indexed documents" value={kb?.manifest_records ?? "-"} sub={`${kb?.document_count ?? "–"} registered files`} accent="blue" />
          <StatsCard label="Vector Chunks" value={kb?.total_chunks ?? "-"} sub="indexed in Chroma" accent="purple" />
          <StatsCard label="Index Version" value={kb?.index_version ?? "-"} sub="manifest version" accent="green" />
          <StatsCard
            label="Last Indexed"
            value={fmtPast(kb?.last_indexed ?? null)}
            sub={kb?.last_indexed ? new Date(kb.last_indexed).toLocaleString() : undefined}
          />
        </div>
      </section>

      <section className="admin-section">
        <Text className="section-kicker">Source Trust &amp; Index Health</Text>
        <div className="dash-two-column">
          <div className="gemini-surface-card gemini-card-pad">
            <div className="panel-title-row">
              <Text strong>Source Type Distribution</Text>
              <Text type="secondary">{kb?.manifest_records ?? "-"} records</Text>
            </div>
            <div className="source-type-grid">
              {Object.entries(kb?.source_type_counts || {}).map(([type, count]) => (
                <div className="source-type-row" key={type}>
                  <span>{sourceTypeLabel(type)}</span>
                  <strong>{count}</strong>
                </div>
              ))}
              {Object.keys(kb?.source_type_counts || {}).length === 0 && (
                <Text type="secondary">No source types recorded yet.</Text>
              )}
            </div>
          </div>

          <div className="gemini-surface-card gemini-card-pad">
            <div className="panel-title-row">
              <Text strong>Index Version State</Text>
              <StatusBadge status={kb?.index_last_error ? "error" : "success"} />
            </div>
            <div className="info-grid">
              <div>
                <Text type="secondary">Updated At</Text>
                <strong>{kb?.index_updated_at ? new Date(kb.index_updated_at).toLocaleString() : "-"}</strong>
              </div>
              <div>
                <Text type="secondary">Last Error</Text>
                <strong>{kb?.index_last_error || "-"}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="admin-section">
        <Text className="section-kicker">Cache &amp; Workers</Text>
        <div className="dash-two-column">
          <div className="gemini-surface-card gemini-card-pad">
            <div className="panel-title-row">
              <Text strong>Semantic Cache</Text>
              <Text type="secondary">{cache?.size ?? "-"} entries</Text>
            </div>
            <Progress percent={Math.round((cache?.hit_rate || 0) * 100)} strokeColor="#0b57d0" />
            <div className="stats-grid compact-stats-grid" style={{ marginTop: 12 }}>
              <StatsCard label="Hits" value={cache?.hit_count ?? "-"} accent="green" />
              <StatsCard label="Misses" value={cache?.miss_count ?? "-"} accent="amber" />
              <StatsCard label="Threshold" value={cache?.threshold ?? "-"} />
            </div>
          </div>

          <div className="gemini-surface-card gemini-card-pad worker-panel">
            <div className="panel-title-row">
              <Text strong>Indexing Worker</Text>
              <StatusBadge status={trainStatus} />
            </div>
            <div className="info-grid">
              <div><Text type="secondary">Last Result</Text><strong>{training?.last_result || "-"}</strong></div>
              <div><Text type="secondary">Last Error</Text><strong>{training?.last_error || "-"}</strong></div>
            </div>
          </div>
        </div>
      </section>

      <section className="admin-section">
        <Text className="section-kicker">Conversations &amp; Crawler</Text>
        <div className="stats-grid">
          <StatsCard label="Conversations" value={convCount} sub="current account" accent="blue" />
          <StatsCard
            label="Crawler Scheduler"
            value={scheduler?.enabled ? "Enabled" : "Disabled"}
            sub={scheduler?.enabled ? `every ${scheduler.interval_hours}h` : "disabled"}
          />
          <StatsCard
            label="Last Crawl"
            value={fmtPast(scheduler?.last_run ?? null)}
            sub={scheduler?.next_run ? `next: ${fmtFuture(scheduler.next_run)}` : "-"}
          />
        </div>
      </section>

      <div className="admin-updated">
        <Text type="secondary">Last updated: {updatedAt || "-"}</Text>
      </div>
    </GeminiPageShell>
  );
}
