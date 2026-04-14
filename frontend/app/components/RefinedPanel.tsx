"use client";

import StageIndicator from "./StageIndicator";
import QualityCard from "./QualityCard";
import AuditTrail from "./AuditTrail";
import FeedbackButtons from "./FeedbackButtons";

export interface RoundData {
  round_num: number;
  draft: string;
  critique: {
    issues: string[];
    severity: string;
    suggested_focus: string;
  } | null;
  score: number;
}

export interface StageInfo {
  name: string;
  status: "pending" | "active" | "done";
  round?: number;
}

export interface PipelineResult {
  current_answer: string;
  round: number;
  score: number;
  passed: boolean;
  rounds_history: RoundData[];
}

interface RefinedPanelProps {
  stages: StageInfo[];
  result: PipelineResult | null;
  sessionId: string;
  isProcessing: boolean;
  totalIssuesResolved: number;
}

export default function RefinedPanel({
  stages,
  result,
  sessionId,
  isProcessing,
  totalIssuesResolved,
}: RefinedPanelProps) {
  const isIdle = !isProcessing && !result;

  return (
    <div
      id="refined-panel"
      className="flex flex-col h-full rounded-2xl overflow-hidden"
      style={{
        background: "var(--surface)",
        border: `1px solid ${result?.passed ? "var(--green)" : "var(--border)"}`,
        boxShadow: result?.passed ? "0 0 25px var(--green-glow)" : "none",
        transition: "border-color 0.5s, box-shadow 0.5s",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-5 py-3.5"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <div
          className={`w-2 h-2 rounded-full ${isProcessing ? "pulse-glow" : ""}`}
          style={{
            background: isProcessing
              ? "var(--accent)"
              : result
              ? "var(--green)"
              : "var(--border)",
            boxShadow: isProcessing ? "0 0 8px var(--accent-glow)" : "none",
          }}
        />
        <h2
          className="text-sm font-semibold tracking-wide uppercase"
          style={{ color: "var(--text-secondary)" }}
        >
          Refined Answer
        </h2>
        <span
          className="ml-auto text-xs px-2.5 py-1 rounded-full"
          style={{
            background: isProcessing
              ? "var(--accent-glow)"
              : result
              ? "var(--green-glow)"
              : "rgba(92,97,128,0.15)",
            color: isProcessing
              ? "var(--accent-light)"
              : result
              ? "var(--green)"
              : "var(--text-muted)",
          }}
        >
          {isProcessing
            ? "Debating..."
            : result
            ? `${result.round} round${result.round !== 1 ? "s" : ""}`
            : "Multi-Agent Loop"}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto px-5 py-4">
        {isIdle && (
          <div
            className="flex items-center justify-center h-full text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            The debate loop will run here once you submit a prompt
          </div>
        )}

        {isProcessing && !result && (
          <div className="animate-fade-in-up">
            <StageIndicator stages={stages} />
          </div>
        )}

        {result && (
          <div className="space-y-4 animate-fade-in-up">
            {/* Quality card */}
            <QualityCard
              roundsUsed={result.round}
              score={result.score}
              issuesResolved={totalIssuesResolved}
              passed={result.passed}
            />

            {/* Final answer */}
            <div
              className="prose prose-invert max-w-none text-sm leading-relaxed whitespace-pre-wrap"
              style={{ color: "var(--foreground)" }}
            >
              {result.current_answer}
            </div>

            {/* Audit trail */}
            <AuditTrail rounds={result.rounds_history} />
          </div>
        )}
      </div>

      {/* Footer */}
      {result && (
        <div
          className="px-5 py-3"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <FeedbackButtons sessionId={sessionId} panel="refined" />
        </div>
      )}
    </div>
  );
}
