interface Props {
  size?: number;
  spinning?: boolean;
  className?: string;
}

export default function GeminiSparkle({ size = 24, spinning = false, className = "" }: Props) {
  const gradId = `gemini-sparkle-grad-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      className={`gemini-sparkle ${spinning ? "spinning" : ""} ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1a73e8" />
          <stop offset="48%" stopColor="#8ab4f8" />
          <stop offset="78%" stopColor="#9b72cb" />
          <stop offset="100%" stopColor="#d96570" />
        </linearGradient>
      </defs>
      <path
        d="M14 2C14.7 8.4 19.6 13.3 26 14C19.6 14.7 14.7 19.6 14 26C13.3 19.6 8.4 14.7 2 14C8.4 13.3 13.3 8.4 14 2Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}
