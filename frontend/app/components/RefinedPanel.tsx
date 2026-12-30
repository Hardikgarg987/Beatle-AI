"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import FeedbackButtons from "./FeedbackButtons";

export interface StageInfo {
  name: string;
  status: "active" | "done";
}

export interface PipelineResult {
  current_answer: string;
  round: number;
  score: number;
  passed: boolean;
  rounds_history: Array<{
    round_num: number;
    draft: string;
    critique: { issues: string[]; severity: string; suggested_focus: string };
    score: number;
  }>;
}

interface RefinedPanelProps {
  stages: StageInfo[];
  result: PipelineResult | null;
  sessionId: string;
  isProcessing: boolean;
  totalIssuesResolved: number;
  onToggleExpand: () => void;
  isExpanded: boolean;
}

export default function RefinedPanel({
  stages,
  result,
  sessionId,
  isProcessing,
  onToggleExpand,
  isExpanded,
}: RefinedPanelProps) {
  return (
    <div id="refined-panel" className="card flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center gap-3 px-5 py-4"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{
            background: result?.passed ? "var(--green)" : "var(--accent)",
            boxShadow: result?.passed
              ? "0 0 6px var(--green)"
              : isProcessing
              ? "0 0 8px var(--accent)"
              : "0 0 6px var(--accent)",
            animation: isProcessing ? "pulse-glow 1.5s ease-in-out infinite" : "none",
          }}
        />
        <h2
          className="text-xs font-semibold tracking-widest uppercase"
          style={{ color: "var(--text-secondary)" }}
        >
          Refined Answer
        </h2>

        {/* Score badge */}
        {result && (
          <span
            className="ml-auto text-[10px] font-semibold px-2.5 py-1 rounded-full"
            style={{
              background: result.passed ? "var(--green-subtle)" : "var(--accent-subtle)",
              color: result.passed ? "var(--green)" : "var(--accent)",
              border: `1px solid ${
                result.passed ? "rgba(34,197,94,0.15)" : "rgba(139,92,246,0.15)"
              }`,
            }}
          >
            Score: {(result.score * 100).toFixed(0)}%
            {result.passed ? " ✓" : ""}
          </span>
        )}

        {!result && isProcessing && (
          <span
            className="ml-auto text-[10px] font-medium px-2.5 py-1 rounded-full"
            style={{
              background: "var(--accent-subtle)",
              color: "var(--accent)",
              border: "1px solid rgba(139,92,246,0.15)",
            }}
          >
            Processing...
          </span>
        )}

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
        {isProcessing && !result ? (
          <div className="animate-fade-in">
            {/* Minimal live status */}
            <div className="flex flex-col gap-2 mb-6">
              {stages.map((stage, i) => (
                <div key={i} className="flex items-center gap-2.5 text-xs">
                  {stage.status === "active" ? (
                    <div
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        background: "var(--accent)",
                        boxShadow: "0 0 6px var(--accent)",
                        animation: "pulse-glow 1s ease-in-out infinite",
                      }}
                    />
                  ) : (
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  )}
                  <span style={{ color: stage.status === "active" ? "var(--text-primary)" : "var(--text-muted)" }}>
                    {stage.name}
                  </span>
                </div>
              ))}
            </div>

            {/* Shimmer loader */}
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="h-3 rounded-lg shimmer"
                  style={{ width: `${88 - i * 14}%`, animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </div>
          </div>
        ) : result ? (
          <div className="animate-fade-in">
            <div className="markdown-body">
              <ReactMarkdown skipHtml disallowedElements={["img"]} remarkPlugins={[remarkGfm]}>
                {result.current_answer}
              </ReactMarkdown>
            </div>
          </div>
        ) : (
          <div
            className="flex flex-col items-center justify-center h-full gap-3 text-center"
            style={{ color: "var(--text-muted)" }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.4">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
            <span className="text-xs">Multi-agent refined answer</span>
          </div>
        )}
      </div>

      {/* Footer */}
      {result && (
        <div className="px-5 py-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <FeedbackButtons sessionId={sessionId} panel="refined" />
        </div>
      )}
    </div>
  );
}
