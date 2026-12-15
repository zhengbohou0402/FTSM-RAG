import { useEffect, useState, useCallback } from "react";
import { Upload, Button, List, Typography, Space, message, Progress, Popconfirm, Empty, Tag, Tooltip } from "antd";
import {
  CloudUploadOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { api } from "../api/client";
import type { Document, TrainingStatus, KnowledgeStats, CacheStats, SchedulerStatus } from "../api/client";
import GeminiPageShell from "../components/GeminiPageShell";
import StatsCard from "../components/StatsCard";
import StatusBadge from "../components/StatusBadge";

const { Dragger } = Upload;
const { Text } = Typography;

interface Props {
  isDark: boolean;
  onToggleTheme: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 KB";
  if (bytes < 1048576) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function formatDate(ts: number): string {
  return new Date(ts * 1000).toLocaleString();
}

function formatIndexed(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleString() : "-";
}

function documentIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return <FilePdfOutlined />;
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext || "")) return <FileImageOutlined />;
  return <FileTextOutlined />;
}

function indexTag(doc: Document) {
  if (doc.covered_by) return <Tag color="blue">Covered</Tag>;
  if (doc.stale) return <Tag color="orange">Stale</Tag>;
  if (doc.indexed) return <Tag color="green">Indexed</Tag>;
  return <Tag>Not indexed</Tag>;
}

function sourceLabel(doc: Document): string {
  return doc.source_trust_label || doc.source_type || "Untrained";
}

export default function Manage({ isDark, onToggleTheme }: Props) {
  const [docs, setDocs] = useState<Document[]>([]);
  const [training, setTraining] = useState<TrainingStatus | null>(null);
  const [kb, setKb] = useState<KnowledgeStats | null>(null);
  const [cache, setCache] = useState<CacheStats | null>(null);
  const [scheduler, setScheduler] = useState<SchedulerStatus | null>(null);
  const [uploading, setUploading] = useState(false);

  const indexedCount = docs.filter((doc) => doc.indexed && !doc.stale).length;
  const staleCount = docs.filter((doc) => doc.stale).length;
  const unindexedCount = docs.filter((doc) => (!doc.indexed || doc.stale) && !doc.covered_by).length;

  const refreshAll = useCallback(async () => {
    try {
      const [d, t, k, c, s] = await Promise.all([
        api.documents.list(),
        api.training.status(),
        api.knowledge.stats(),
        api.cache.stats(),
        api.scheduler.status(),
      ]);
      setDocs(d.documents);
      setTraining(t);
      setKb(k);
      setCache(c);
      setScheduler(s);
    } catch {
      // keep the last visible state
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void refreshAll();
    }, 0);
    const interval = window.setInterval(() => {
      void refreshAll();
    }, 10000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [refreshAll]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const fileList = {
        0: file,
        length: 1,
        item: (idx: number) => (idx === 0 ? file : null),
        [Symbol.iterator]: function* () {
          yield file;
        },
      } as unknown as FileList;
      const result = await api.documents.upload(fileList);
      if (result?.errors && result.errors.length > 0) {
        message.error(
          result.errors.map((err) => `${err.name ?? "file"}: ${err.error ?? "failed"}`).join(", ")
        );
      }
      if (result?.saved && result.saved.length > 0) {
        message.success(`Uploaded: ${result.saved.join(", ")}`);
      }
      void refreshAll();
    } catch (err) {
      message.error(`Upload failed: ${err}`);
    } finally {
      setUploading(false);
    }
    return false;
  };

  const handleDelete = async (filename: string) => {
    try {
      await api.documents.delete(filename);
      message.success(`Deleted: ${filename}`);
      void refreshAll();
    } catch (err) {
      message.error(`Delete failed: ${err}`);
    }
  };

  const handleReindex = async () => {
    try {
      const result = await api.training.start();
      message.info(result.message);
      void refreshAll();
    } catch (err) {
      message.error(`Re-index failed: ${err}`);
    }
  };

  const handleKnowledgeUpdate = async (reindex = true) => {
    try {
      const result = await api.knowledge.update(reindex);
      message.info(result.message);
      void refreshAll();
    } catch (err) {
      message.error(`Knowledge update failed: ${err}`);
    }
  };

  const trainStatus: "running" | "idle" | "error" | "success" =
    training?.running || training?.pending
      ? "running"
      : training?.last_error
        ? "error"
        : training?.last_result === "success"
          ? "success"
          : "idle";

  const crawlerStatus: "running" | "idle" | "error" | "success" = scheduler?.running
    ? "running"
    : scheduler?.last_error
      ? "error"
      : scheduler?.last_success
        ? "success"
        : "idle";

  const crawlerLabel =
    scheduler?.running && scheduler.phase === "indexing"
      ? "Indexing crawled content"
      : scheduler?.running
        ? "Crawling FTSM website"
        : scheduler?.last_error
          ? "Update failed"
          : scheduler?.last_success
            ? "Updated"
            : "Idle";

  return (
    <GeminiPageShell
      title="Knowledge Base"
      subtitle="Inspect indexed documents, upload new UKM FTSM materials, and manage vector indexing."
      isDark={isDark}
      onToggleTheme={onToggleTheme}
      headerActions={
        <Button shape="round" icon={<ReloadOutlined />} onClick={refreshAll}>
          Refresh
        </Button>
      }
    >
      <section className="gemini-surface-card manage-status-panel">
        <div className="manage-status-stack">
          <div className="manage-status-main">
            <Text className="section-kicker">Website Update</Text>
            <div className="manage-status-row">
              <StatusBadge status={crawlerStatus} label={crawlerLabel} />
              <Text type="secondary">
                {scheduler?.running && scheduler.pages_crawled > 0
                  ? `${scheduler.pages_crawled} pages crawled`
                  : `Last crawl: ${formatIndexed(scheduler?.last_success ?? scheduler?.last_run)}`}
              </Text>
              {scheduler?.last_error && <Text type="danger">{scheduler.last_error}</Text>}
            </div>
          </div>
          <div className="manage-status-main">
            <Text className="section-kicker">Indexing Worker</Text>
            <div className="manage-status-row">
              <StatusBadge
                status={trainStatus}
                label={
                  training?.running
                    ? "Indexing in progress"
                    : training?.pending
                      ? "Queued"
                      : training?.last_error
                        ? "Indexing failed"
                        : training?.last_result === "success"
                          ? "Ready"
                          : "Idle"
                }
              />
              {training?.last_error && <Text type="danger">{training.last_error}</Text>}
            </div>
          </div>
        </div>
        <Space wrap className="manage-status-actions">
          <Button
            type="primary"
            shape="round"
            icon={<ReloadOutlined />}
            onClick={() => handleKnowledgeUpdate(true)}
            loading={scheduler?.running}
            disabled={training?.running}
          >
            Crawl + Index FTSM
          </Button>
          <Button
            shape="round"
            icon={<ReloadOutlined />}
            onClick={() => handleKnowledgeUpdate(false)}
            loading={scheduler?.running}
            disabled={training?.running}
          >
            Crawl Only
          </Button>
          <Button
            shape="round"
            icon={<DatabaseOutlined />}
            onClick={handleReindex}
            loading={training?.running}
          >
            Re-index all
          </Button>
        </Space>
      </section>

      <section className="admin-section manage-section">
        <Text className="section-kicker">Overview</Text>
        <div className="stats-grid manage-stats-grid">
          <StatsCard label="Documents" value={kb?.document_count ?? "-"} sub="source files" accent="blue" />
          <StatsCard label="Vector Chunks" value={kb?.total_chunks ?? "-"} sub="searchable segments" accent="purple" />
          <StatsCard label="Indexed Files" value={indexedCount} sub={`${unindexedCount} need indexing`} accent="green" />
          <StatsCard label="Stale Files" value={staleCount} sub="changed after indexing" accent="amber" />
          <StatsCard label="Last Indexed" value={formatIndexed(kb?.last_indexed)} />
        </div>
      </section>

      <div className="manage-grid">
        <section className="gemini-surface-card gemini-card-pad">
          <div className="panel-title-row">
            <Text strong style={{ fontSize: 16 }}>Upload Files</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>TXT, PDF, images</Text>
          </div>
          <Dragger
            className="manage-upload"
            multiple
            showUploadList={false}
            beforeUpload={handleUpload}
            disabled={uploading}
            accept=".txt,.pdf,.png,.jpg,.jpeg,.webp,.gif"
          >
            <p className="ant-upload-drag-icon"><CloudUploadOutlined /></p>
            <p className="manage-upload-title">Drop files here or click to upload</p>
            <p className="manage-upload-hint">Files are saved to the knowledge directory for vector indexing.</p>
          </Dragger>

          {cache && (
            <div className="manage-cache-card">
              <div>
                <Text strong>Semantic Cache</Text>
                <p>{cache.size} entries, {cache.valid} currently valid</p>
              </div>
              <Progress
                type="circle"
                size={60}
                percent={Math.round((cache.hit_rate || 0) * 100)}
              />
            </div>
          )}
        </section>

        <section className="gemini-surface-card gemini-card-pad">
          <div className="panel-title-row">
            <Text strong style={{ fontSize: 16 }}>Source Documents</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>{docs.length} files</Text>
          </div>
          <List
            className="manage-doc-list"
            dataSource={docs}
            renderItem={(doc) => (
              <List.Item className="manage-doc-item">
                <List.Item.Meta
                  avatar={<span className="manage-doc-icon">{documentIcon(doc.name)}</span>}
                  title={
                    <div className="manage-doc-title-row">
                      <Tooltip title={doc.name}>
                        <span className="manage-doc-title">{doc.name}</span>
                      </Tooltip>
                      {indexTag(doc)}
                    </div>
                  }
                  description={
                    <div className="manage-doc-meta">
                      <span>{formatBytes(doc.size)}</span>
                      <span>Modified {formatDate(doc.modified)}</span>
                      <span>{doc.chunks || 0} chunks</span>
                      <span>{sourceLabel(doc)}</span>
                      {doc.indexed_at && <span>Indexed {formatIndexed(doc.indexed_at)}</span>}
                    </div>
                  }
                />
                {doc.source === "upload" && (
                  <Popconfirm
                    title="Delete document?"
                    description={doc.name}
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => handleDelete(doc.name)}
                  >
                    <Button type="text" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                )}
              </List.Item>
            )}
            locale={{ emptyText: <Empty description="No documents uploaded yet" /> }}
          />
        </section>
      </div>
    </GeminiPageShell>
  );
}
