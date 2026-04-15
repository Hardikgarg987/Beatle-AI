"use client";

import { useState } from "react";
import { StageInfo, PipelineResult } from "./RefinedPanel";

interface LogsPanelProps {
  stages: StageInfo[];
  result: PipelineResult | null;
  isProcessing: boolean;
  totalIssuesResolved: number;
}

export default function LogsPanel({
  stages,
  result,
  isProcessing,
  totalIssuesResolved,
}: LogsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Don't show if nothing has happened yet
  if (stages.length === 0 && !result) return null;

  return (
    <div className="card animate-fade-in-up" style={{ overflow: "hidden" }}>
      {/* Toggle header */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-5 py-3.5 cursor-pointer"
        style={{
          background: "transparent",
          border: "none",
          borderBottom: isOpen ? "1px solid var(--border-subtle)" : "none",
          transition: "all 0.2s ease",
        }}
      >
        <div className="flex items-center gap-3">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
          </svg>
          <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Pipeline Logs
          </span>

          {/* Stats badges */}
          {result && (
            <div className="flex items-center gap-2 ml-2">
              <span
                className="text-[10px] px-2 py-0.5 rounded-full"
                style={{
                  background: "var(--accent-subtle)",
                  color: "var(--accent)",
                }}
              >
                {result.round} {result.round === 1 ? "round" : "rounds"}
              </span>
              <span
                className="text-[10px] px-2 py-0.5 rounded-full"
                style={{
                  background: "var(--green-subtle)",
                  color: "var(--green)",
                }}
              >
                {totalIssuesResolved} issues resolved
              </span>
            </div>
          )}

          {isProcessing && !result && (
            <div
              className="w-1.5 h-1.5 rounded-full ml-2"
              style={{
                background: "var(--accent)",
                animation: "pulse-glow 1s ease-in-out infinite",
              }}
            />
          )}
        </div>

        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth="2"
          strokeLinecap="round"
          style={{
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
          }}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {/* Collapsible content */}
      {isOpen && (
        <div className="px-5 py-4 animate-fade-in" style={{ maxHeight: "400px", overflowY: "auto" }}>
          {/* Stage timeline */}
          {stages.length > 0 && (
            <div className="mb-5">
              <h3 className="text-[10px] font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--text-muted)" }}>
                Stages
              </h3>
              <div className="flex flex-col gap-1.5">
                {stages.map((stage, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    {stage.status === "active" ? (
                      <div
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{
                          background: "var(--accent)",
                          boxShadow: "0 0 6px var(--accent)",
                          animation: "pulse-glow 1s ease-in-out infinite",
                        }}
                      />
                    ) : (
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3" className="flex-shrink-0">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    )}
                    <span
                      className="text-xs"
                      style={{
                        color: stage.status === "active" ? "var(--text-primary)" : "var(--text-muted)",
                      }}
                    >
                      {stage.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Round details */}
          {result && result.rounds_history.length > 0 && (
            <div>
              <h3 className="text-[10px] font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--text-muted)" }}>
                Round Details
              </h3>
              <div className="flex flex-col gap-3">
                {result.rounds_history.map((round) => (
                  <RoundLog key={round.round_num} round={round} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RoundLog({ round }: { round: PipelineResult["rounds_history"][0] }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card-inner overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-2.5 cursor-pointer"
        style={{ background: "transparent", border: "none" }}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>
            Round {round.round_num}
          </span>
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-medium"
            style={{
              background: round.score >= 0.75 ? "var(--green-subtle)" : "var(--yellow-subtle)",
              color: round.score >= 0.75 ? "var(--green)" : "var(--yellow)",
            }}
          >
            {(round.score * 100).toFixed(0)}%
          </span>
          {round.critique.issues.length > 0 && (
            <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
              {round.critique.issues.length} {round.critique.issues.length === 1 ? "issue" : "issues"}
            </span>
          )}
        </div>
        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2"
          style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s ease" }}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {expanded && (
        <div className="px-4 pb-3 animate-fade-in">
          {round.critique.issues.length > 0 && (
            <div className="mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Issues Found
              </span>
              <ul className="mt-1.5 space-y-1">
                {round.critique.issues.map((issue, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span style={{ color: "var(--red)" }}>•</span>
                    {issue}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {round.critique.suggested_focus && (
            <div className="mt-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Focus
              </span>
              <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                {round.critique.suggested_focus}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
