"use client";

import { useState } from "react";

interface AuditRound {
  round_num: number;
  draft: string;
  critique: {
    issues: string[];
    severity: string;
    suggested_focus: string;
  } | null;
  score: number;
}

interface AuditTrailProps {
  rounds: AuditRound[];
}

export default function AuditTrail({ rounds }: AuditTrailProps) {
  const [expanded, setExpanded] = useState<number | null>(null);

  if (!rounds.length) return null;

  return (
    <div id="audit-trail" className="space-y-2 mt-4">
      <h3
        className="text-xs font-semibold uppercase tracking-wider mb-2"
        style={{ color: "var(--text-muted)" }}
      >
        Audit Trail
      </h3>

      {rounds.map((round) => {
        const isOpen = expanded === round.round_num;

        return (
          <div
            key={round.round_num}
            className="rounded-xl overflow-hidden transition-all duration-200"
            style={{
              background: "var(--surface-2)",
              border: `1px solid ${isOpen ? "var(--accent)" : "var(--border)"}`,
            }}
          >
            {/* Accordion header */}
            <button
              className="w-full flex items-center justify-between px-4 py-3 text-sm text-left transition-colors"
              style={{ color: "var(--foreground)" }}
              onClick={() =>
                setExpanded(isOpen ? null : round.round_num)
              }
            >
              <div className="flex items-center gap-3">
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded"
                  style={{
                    background: "var(--accent-glow)",
                    color: "var(--accent-light)",
                  }}
                >
                  R{round.round_num}
                </span>
                <span className="font-medium">Round {round.round_num}</span>
                <span
                  className="text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  Score: {Math.round(round.score * 100)}%
                </span>
              </div>
              <svg
                width="16" height="16" viewBox="0 0 24 24"
                fill="none" stroke="var(--text-secondary)"
                strokeWidth="2" strokeLinecap="round"
                className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {/* Accordion content */}
            {isOpen && (
              <div
                className="px-4 pb-4 space-y-3 animate-fade-in-up"
                style={{ borderTop: "1px solid var(--border)" }}
              >
                {/* Draft */}
                <div className="pt-3">
                  <h4
                    className="text-xs font-semibold uppercase mb-1.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Draft
                  </h4>
                  <div
                    className="text-sm leading-relaxed whitespace-pre-wrap max-h-40 overflow-auto rounded-lg p-3"
                    style={{
                      background: "var(--surface)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {round.draft}
                  </div>
                </div>

                {/* Critique */}
                {round.critique && (
                  <div>
                    <h4
                      className="text-xs font-semibold uppercase mb-1.5"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Critique
                    </h4>
                    <div className="space-y-1.5">
                      {round.critique.issues.map((issue, j) => (
                        <div
                          key={j}
                          className="flex items-start gap-2 text-sm"
                        >
                          <span style={{ color: "var(--red)" }}>•</span>
                          <span style={{ color: "var(--text-secondary)" }}>
                            {issue}
                          </span>
                        </div>
                      ))}
                      <div
                        className="text-xs mt-2 px-2.5 py-1.5 rounded-lg"
                        style={{
                          background: "rgba(255,107,107,0.08)",
                          color: "var(--red)",
                        }}
                      >
                        Severity: {round.critique.severity} · Focus: {round.critique.suggested_focus}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
