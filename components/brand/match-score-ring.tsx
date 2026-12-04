export function MatchScoreRing({
  score,
  size = 112,
  ariaLabel,
  darkSurface = false,
}: {
  score: number;
  size?: 56 | 92 | 112;
  ariaLabel?: string;
  darkSurface?: boolean;
}) {
  const radius = size === 56 ? 22 : size === 92 ? 38 : 47;
  const strokeWidth = size === 56 ? 3 : 5;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, score));

  return (
    <div
      className={`relative grid shrink-0 place-items-center ${darkSurface ? "rounded-full bg-foreground" : ""}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `${clampedScore}% match score`}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-background/20"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clampedScore / 100)}
          strokeLinecap="round"
          className="text-primary"
        />
      </svg>
      <span
        aria-hidden="true"
        className={`font-display text-background ${size === 56 ? "text-sm" : "text-3xl"}`}
      >
        {clampedScore}%
      </span>
    </div>
  );
}
