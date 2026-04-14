"use client";

interface QualityCardProps {
  roundsUsed: number;
  score: number;
  issuesResolved: number;
  passed: boolean;
}

export default function QualityCard({
  roundsUsed,
  score,
  issuesResolved,
  passed,
}: QualityCardProps) {
  const scorePercent = Math.round(score * 100);
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (score * circumference);

  return (
    <div
      id="quality-card"
      className="rounded-xl p-4 animate-fade-in-up"
      style={{
        background: "var(--surface-2)",
        border: `1px solid ${passed ? "var(--green)" : "var(--yellow)"}`,
        boxShadow: passed
          ? "0 0 20px var(--green-glow)"
          : "0 0 20px rgba(254,202,87,0.15)",
      }}
    >
      <div className="flex items-center gap-4">
        {/* Score ring */}
        <div className="relative flex-shrink-0">
          <svg width="80" height="80" viewBox="0 0 100 100">
            <circle
              cx="50" cy="50" r="40"
              stroke="var(--border)"
              strokeWidth="6"
              fill="none"
            />
            <circle
              cx="50" cy="50" r="40"
              stroke={passed ? "var(--green)" : "var(--yellow)"}
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="animate-score-fill"
              style={{
                transform: "rotate(-90deg)",
                transformOrigin: "center",
              }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-lg font-bold" style={{ color: passed ? "var(--green)" : "var(--yellow)" }}>
              {scorePercent}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-bold uppercase px-2.5 py-1 rounded-full"
              style={{
                background: passed ? "var(--green-glow)" : "rgba(254,202,87,0.15)",
                color: passed ? "var(--green)" : "var(--yellow)",
              }}
            >
              {passed ? "✓ Passed" : "⚠ Below Threshold"}
            </span>
          </div>
          <div className="flex gap-4 text-xs" style={{ color: "var(--text-secondary)" }}>
            <span>
              <strong className="text-foreground">{roundsUsed}</strong> round{roundsUsed !== 1 ? "s" : ""}
            </span>
            <span>
              <strong className="text-foreground">{issuesResolved}</strong> issue{issuesResolved !== 1 ? "s" : ""} resolved
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
