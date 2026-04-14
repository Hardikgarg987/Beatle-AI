"use client";

interface StageIndicatorProps {
  stages: {
    name: string;
    status: "pending" | "active" | "done";
    round?: number;
  }[];
}

export default function StageIndicator({ stages }: StageIndicatorProps) {
  return (
    <div id="stage-indicator" className="space-y-2">
      {stages.map((stage, i) => (
        <div
          key={i}
          className="flex items-center gap-3 text-sm transition-all duration-300"
          style={{
            opacity: stage.status === "pending" ? 0.35 : 1,
          }}
        >
          {/* Status icon */}
          <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
            {stage.status === "done" ? (
              <svg
                width="16" height="16" viewBox="0 0 24 24"
                fill="none" stroke="var(--green)" strokeWidth="3"
                strokeLinecap="round" strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : stage.status === "active" ? (
              <div
                className="w-3 h-3 rounded-full pulse-glow"
                style={{
                  background: "var(--accent)",
                  boxShadow: "0 0 8px var(--accent-glow)",
                }}
              />
            ) : (
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: "var(--border)" }}
              />
            )}
          </div>

          {/* Label */}
          <span
            style={{
              color:
                stage.status === "active"
                  ? "var(--accent-light)"
                  : stage.status === "done"
                  ? "var(--green)"
                  : "var(--text-muted)",
              fontWeight: stage.status === "active" ? 600 : 400,
            }}
          >
            {stage.name}
          </span>
        </div>
      ))}
    </div>
  );
}
