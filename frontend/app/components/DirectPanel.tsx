"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import FeedbackButtons from "./FeedbackButtons";

interface DirectPanelProps {
  answer: string;
  sessionId: string;
  isLoading: boolean;
}

export default function DirectPanel({
  answer,
  sessionId,
  isLoading,
}: DirectPanelProps) {
  return (
    <div
      id="direct-panel"
      className="flex flex-col h-full rounded-2xl overflow-hidden"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-5 py-3.5"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "var(--yellow)" }}
        />
        <h2 className="text-sm font-semibold tracking-wide uppercase" style={{ color: "var(--text-secondary)" }}>
          Direct Answer
        </h2>
        <span
          className="ml-auto text-xs px-2.5 py-1 rounded-full"
          style={{
            background: "rgba(254, 202, 87, 0.12)",
            color: "var(--yellow)",
          }}
        >
          Single Model
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-5 py-4">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-4 rounded pulse-glow"
                style={{
                  background: "var(--surface-2)",
                  width: `${85 - i * 15}%`,
                  animationDelay: `${i * 0.15}s`,
                }}
              />
            ))}
          </div>
        ) : answer ? (
          <div className="markdown-body">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown>
          </div>
        ) : (
          <div
            className="flex items-center justify-center h-full text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Submit a prompt to see the direct answer
          </div>
        )}
      </div>

      {/* Footer */}
      {answer && (
        <div
          className="px-5 py-3"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <FeedbackButtons sessionId={sessionId} panel="direct" />
        </div>
      )}
    </div>
  );
}
