"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import FeedbackButtons from "./FeedbackButtons";

interface DirectPanelProps {
  answer: string;
  sessionId: string;
  isLoading: boolean;
  isProcessing?: boolean;
  onToggleExpand: () => void;
  isExpanded: boolean;
}

export default function DirectPanel({
  answer,
  sessionId,
  isLoading,
  isProcessing,
  onToggleExpand,
  isExpanded,
}: DirectPanelProps) {
  return (
    <div id="direct-panel" className="card flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center gap-3 px-5 py-4"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "var(--yellow)", boxShadow: "0 0 6px var(--yellow)" }}
        />
        <h2
          className="text-xs font-semibold tracking-widest uppercase"
          style={{ color: "var(--text-secondary)" }}
        >
          Direct Answer
        </h2>
        <span
          className="ml-auto text-[10px] font-medium px-2.5 py-1 rounded-full"
          style={{
            background: "var(--yellow-subtle)",
            color: "var(--yellow)",
            border: "1px solid rgba(234, 179, 8, 0.15)",
          }}
        >
          Single Model
        </span>
        <button
          onClick={onToggleExpand}
          className="ml-2 hover:bg-white/10 p-1.5 rounded transition-colors"
          title={isExpanded ? "Collapse" : "Expand"}
          style={{ color: "var(--text-muted)" }}
        >
          {isExpanded ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
            </svg>
          )}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-5 py-5">
        {answer ? (
          <div className="markdown-body animate-fade-in">
            <ReactMarkdown skipHtml disallowedElements={["img"]} remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown>
          </div>
        ) : (isLoading || isProcessing) ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="h-3 rounded-lg shimmer"
                style={{
                  width: `${90 - i * 12}%`,
                  animationDelay: `${i * 0.1}s`,
                }}
              />
            ))}
          </div>
        ) : (
          <div
            className="flex flex-col items-center justify-center h-full gap-3 text-center"
            style={{ color: "var(--text-muted)" }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.4">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <span className="text-xs">Waiting for prompt</span>
          </div>
        )}
      </div>

      {/* Footer */}
      {answer && (
        <div className="px-5 py-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <FeedbackButtons sessionId={sessionId} panel="direct" />
        </div>
      )}
    </div>
  );
}
