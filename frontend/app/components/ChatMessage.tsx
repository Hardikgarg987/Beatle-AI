"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { StageInfo, PipelineResult } from "./RefinedPanel";
import FeedbackButtons from "./FeedbackButtons";

export interface ChatTurn {
  id: string;
  userPrompt: string;
  directAnswer: string;
  result: PipelineResult | null;
  stages: StageInfo[];
  isProcessing: boolean;
  isLoading: boolean;
  sessionId: string;
}

interface ChatMessageProps {
  turn: ChatTurn;
  isActive: boolean;
}

export default function ChatMessage({ turn, isActive }: ChatMessageProps) {
  const [expanded, setExpanded] = useState(isActive);

  const score = turn.result ? (turn.result.score * 100).toFixed(0) : null;
  const passed = turn.result?.passed;
  const hasContent = turn.directAnswer || turn.result || turn.isLoading || turn.isProcessing;

  return (
    <div className="chat-turn animate-fade-in" style={{ marginBottom: "28px" }}>
      {/* ── User Message ────────────────────────────── */}
      <div className="flex justify-end mb-3">
        <div
          style={{
            background: "var(--accent)",
            color: "white",
            padding: "10px 16px",
            borderRadius: "18px 18px 4px 18px",
            maxWidth: "70%",
            fontSize: "14px",
            lineHeight: "1.5",
            boxShadow: "0 2px 8px rgba(139, 92, 246, 0.2)",
          }}
        >
          {turn.userPrompt}
        </div>
      </div>

      {/* ── Assistant Response ───────────────────────── */}
      {hasContent && (
        <div>
          {/* Toggle bar — minimal, no box */}
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-2.5 px-1 py-1.5 cursor-pointer mb-2 w-full"
            style={{ background: "transparent", border: "none" }}
          >
            <div
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{
                background: turn.isProcessing
                  ? "var(--accent)"
                  : passed
                  ? "var(--green)"
                  : turn.result
                  ? "var(--yellow)"
                  : "var(--text-muted)",
                boxShadow: turn.isProcessing
                  ? "0 0 8px var(--accent)"
                  : passed
                  ? "0 0 6px var(--green)"
                  : "none",
                animation: turn.isProcessing ? "pulse-glow 1.5s ease-in-out infinite" : "none",
              }}
            />
            <span
              className="text-xs font-medium flex-1 text-left"
              style={{ color: "var(--text-muted)" }}
            >
              {turn.isProcessing
                ? "Pipeline running..."
                : turn.result
                ? "Refined answer"
                : turn.isLoading
                ? "Generating..."
                : "Response"}
            </span>
            {score && (
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  background: passed ? "var(--green-subtle)" : "var(--accent-subtle)",
                  color: passed ? "var(--green)" : "var(--accent)",
                }}
              >
                {score}%{passed ? " ✓" : ""}
              </span>
            )}
            <svg
              width="10" height="10" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round"
              style={{
                color: "var(--text-muted)",
                transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.2s ease",
              }}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {/* Expanded content — side-by-side panels */}
          {expanded && (
            <div>
              {/* Loading shimmer */}
              {(turn.isLoading || turn.isProcessing) && !turn.directAnswer && !turn.result && (
                <div className="space-y-3 px-1">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-3 rounded-lg shimmer"
                      style={{ width: `${90 - i * 14}%`, animationDelay: `${i * 0.1}s` }}
                    />
                  ))}
                </div>
              )}

              {/* Side-by-side Direct + Refined */}
              {(turn.directAnswer || turn.result) && (
                <div
                  className="flex flex-col lg:flex-row gap-5"
                  style={{ minHeight: turn.result ? "280px" : "auto" }}
                >
                  {/* Direct Answer */}
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center gap-2 px-1 mb-2">
                      <div className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--yellow)" }} />
                      <span className="text-[10px] font-semibold tracking-widest uppercase"
                        style={{ color: "var(--text-muted)" }}>
                        Direct Answer
                      </span>
                      <span className="ml-auto text-[9px] font-medium px-2 py-0.5 rounded-full"
                        style={{ background: "var(--yellow-subtle)", color: "var(--yellow)" }}>
                        Single Model
                      </span>
                    </div>
                    <div className="flex-1 overflow-auto px-1">
                      {turn.directAnswer ? (
                        <div className="markdown-body" style={{ fontSize: "13px" }}>
                          <ReactMarkdown skipHtml disallowedElements={["img"]} remarkPlugins={[remarkGfm]}>
                            {turn.directAnswer}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {[...Array(3)].map((_, i) => (
                            <div key={i} className="h-2.5 rounded-lg shimmer"
                              style={{ width: `${85 - i * 15}%`, animationDelay: `${i * 0.1}s` }} />
                          ))}
                        </div>
                      )}
                    </div>
                    {turn.directAnswer && (
                      <div className="px-1 pt-2">
                        <FeedbackButtons sessionId={turn.sessionId} panel="direct" />
                      </div>
                    )}
                  </div>

                  {/* Divider */}
                  <div className="hidden lg:block" style={{
                    width: "1px",
                    background: "var(--border-subtle)",
                    alignSelf: "stretch",
                  }} />

                  {/* Refined Answer */}
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center gap-2 px-1 mb-2">
                      <div className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background: passed ? "var(--green)" : "var(--accent)",
                          animation: turn.isProcessing ? "pulse-glow 1.5s ease-in-out infinite" : "none",
                        }} />
                      <span className="text-[10px] font-semibold tracking-widest uppercase"
                        style={{ color: "var(--text-muted)" }}>
                        Refined Answer
                      </span>
                      {score ? (
                        <span className="ml-auto text-[9px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            background: passed ? "var(--green-subtle)" : "var(--accent-subtle)",
                            color: passed ? "var(--green)" : "var(--accent)",
                          }}>
                          Score: {score}%{passed ? " ✓" : ""}
                        </span>
                      ) : turn.isProcessing ? (
                        <span className="ml-auto text-[9px] font-medium px-2 py-0.5 rounded-full"
                          style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                          Processing...
                        </span>
                      ) : null}
                    </div>
                    <div className="flex-1 overflow-auto px-1">
                      {turn.result ? (
                        <div className="markdown-body" style={{ fontSize: "13px" }}>
                          <ReactMarkdown skipHtml disallowedElements={["img"]} remarkPlugins={[remarkGfm]}>
                            {turn.result.current_answer}
                          </ReactMarkdown>
                        </div>
                      ) : turn.isProcessing ? (
                        <div>
                          {turn.stages.length > 0 && (
                            <div className="flex flex-col gap-1.5 mb-4">
                              {turn.stages.map((stage, i) => (
                                <div key={i} className="flex items-center gap-2 text-[11px]">
                                  {stage.status === "active" ? (
                                    <div className="w-1.5 h-1.5 rounded-full"
                                      style={{
                                        background: "var(--accent)",
                                        boxShadow: "0 0 6px var(--accent)",
                                        animation: "pulse-glow 1s ease-in-out infinite",
                                      }} />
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
                          )}
                          <div className="space-y-2">
                            {[...Array(3)].map((_, i) => (
                              <div key={i} className="h-2.5 rounded-lg shimmer"
                                style={{ width: `${85 - i * 15}%`, animationDelay: `${i * 0.12}s` }} />
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center h-full"
                          style={{ color: "var(--text-muted)", fontSize: "12px" }}>
                          Waiting for pipeline...
                        </div>
                      )}
                    </div>
                    {turn.result && (
                      <div className="px-1 pt-2">
                        <FeedbackButtons sessionId={turn.sessionId} panel="refined" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
