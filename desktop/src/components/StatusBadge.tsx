interface Props {
  status: "running" | "idle" | "error" | "success";
  label?: string;
}

const statusConfig = {
  running: { dot: "#e37400", cls: "gemini-status-running", label: "Running" },
  idle: { dot: "#747775", cls: "gemini-status-idle", label: "Idle" },
  error: { dot: "#b3261e", cls: "gemini-status-error", label: "Error" },
  success: { dot: "#146c2e", cls: "gemini-status-success", label: "Ready" },
};

export default function StatusBadge({ status, label }: Props) {
  const config = statusConfig[status];
  return (
    <span className={`status-badge ${config.cls}`}>
      <span
        className="status-dot"
        style={{
          background: config.dot,
          animation: status === "running" ? "pulse 0.9s infinite" : undefined,
        }}
      />
      {label || config.label}
    </span>
  );
}
