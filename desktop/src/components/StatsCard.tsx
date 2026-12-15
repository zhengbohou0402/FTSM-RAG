import { Typography } from "antd";

const { Text } = Typography;

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "blue" | "green" | "amber" | "purple" | "red";
}

const accentDots: Record<string, string> = {
  blue: "#0b57d0",
  green: "#146c2e",
  amber: "#b06000",
  purple: "#7c3aed",
  red: "#b3261e",
};

export default function StatsCard({ label, value, sub, accent }: Props) {
  return (
    <div className="stats-card gemini-stats-card">
      <div className="gemini-stats-head">
        <span className="stats-card-label">{label}</span>
        {accent && (
          <span
            className="gemini-stats-dot"
            style={{ background: accentDots[accent] }}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="stats-card-value">{value}</div>
      {sub && <Text type="secondary" className="gemini-stats-sub">{sub}</Text>}
    </div>
  );
}
