"use client";

import { useMemo } from "react";
import { StageInfo } from "./RefinedPanel";

interface PipelineVisualizerProps {
  stages: StageInfo[];
  isProcessing: boolean;
  isDone: boolean;
  agentProviders: Record<string, string>;
  onProviderCycle?: (agentId: string) => void;
  onNodeClick?: (agentId: string) => void;
  selectedAgent?: string | null;
}

const AGENTS = [
  { id: "intent",   label: "Intent",   provider: "gemini", fullName: "Intent Extractor" },
  { id: "proposer",  label: "Proposer",  provider: "groq", fullName: "Proposer" },
  { id: "critic",    label: "Critic",    provider: "gemini",   fullName: "Critic" },
  { id: "refiner",   label: "Refiner",   provider: "groq", fullName: "Refiner" },
  { id: "judge",     label: "Judge",     provider: "gemini",   fullName: "Judge" },
];

/* ── Map SSE stage text → agent id ──────────────────────────────── */
function getActiveAgent(stages: StageInfo[]): string | null {
  const last = [...stages].reverse().find((s) => s.status === "active");
  if (!last) return null;
  const t = last.name.toLowerCase();
  if (t.includes("intent") || t.includes("extract"))  return "intent";
  if (t.includes("draft"))                              return "proposer";
  if (t.includes("critiqu"))                            return "critic";
  if (t.includes("refin"))                              return "refiner";
  if (t.includes("judg"))                               return "judge";
  return null;
}

function getCompletedAgents(stages: StageInfo[]): Set<string> {
  const done = new Set<string>();
  for (const s of stages) {
    const t = s.name.toLowerCase();
    if (s.status === "done") {
      if (t.includes("intent") || t.includes("extract")) done.add("intent");
      if (t.includes("draft"))   done.add("proposer");
      if (t.includes("critiqu")) done.add("critic");
      if (t.includes("refin"))   done.add("refiner");
      if (t.includes("judg"))    done.add("judge");
      if (t.includes("passed") || t.includes("diminish") || t.includes("stopping")) {
        done.add("judge");
      }
    }
  }
  return done;
}

/* ── Provider icons as inline SVGs ──────────────────────────────── */
function GeminiIcon({ glow }: { glow: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
        fill={glow ? "#4285F4" : "currentColor"}
        opacity={glow ? 1 : 0.5}
      />
    </svg>
  );
}

function GroqIcon({ glow }: { glow: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d="M13 2L4.5 14H11L10 22L19.5 10H13L13 2Z"
        fill={glow ? "#F55036" : "currentColor"}
        opacity={glow ? 1 : 0.5}
      />
    </svg>
  );
}

function OllamaIcon({ glow }: { glow: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="10" r="6" stroke={glow ? "#ffffff" : "currentColor"} strokeWidth="1.5" fill="none" opacity={glow ? 0.9 : 0.4} />
      <circle cx="10" cy="9" r="1" fill={glow ? "#ffffff" : "currentColor"} opacity={glow ? 0.9 : 0.4} />
      <circle cx="14" cy="9" r="1" fill={glow ? "#ffffff" : "currentColor"} opacity={glow ? 0.9 : 0.4} />
      <path d="M9.5 12.5C10 13.5 14 13.5 14.5 12.5" stroke={glow ? "#ffffff" : "currentColor"} strokeWidth="1" strokeLinecap="round" fill="none" opacity={glow ? 0.9 : 0.4} />
      <path d="M8 16C8 18 10 20 12 20C14 20 16 18 16 16" stroke={glow ? "#ffffff" : "currentColor"} strokeWidth="1.5" fill="none" opacity={glow ? 0.7 : 0.3} />
    </svg>
  );
}

function ProviderIcon({ provider, glow }: { provider: string; glow: boolean }) {
  switch (provider) {
    case "gemini": return <GeminiIcon glow={glow} />;
    case "groq":   return <GroqIcon glow={glow} />;
    case "ollama":  return <OllamaIcon glow={glow} />;
    default:       return null;
  }
}

/* ── Main component ─────────────────────────────────────────────── */
export default function PipelineVisualizer({
  stages,
  isProcessing,
  isDone,
  agentProviders,
  onProviderCycle,
  onNodeClick,
  selectedAgent,
}: PipelineVisualizerProps) {
  const activeAgent = useMemo(() => (isProcessing ? getActiveAgent(stages) : null), [stages, isProcessing]);
  const completed = useMemo(() => getCompletedAgents(stages), [stages]);

  // Allow changing providers anytime we are not actively processing a query
  const canEdit = !isProcessing;

  return (
    <div className="w-full animate-fade-in-up" style={{ padding: "0 1.5rem" }}>
      <div
        className="mx-auto"
        style={{
          maxWidth: "720px",
          padding: "10px 24px",
        }}
      >
        {/* Pipeline nodes + wires */}
        <div className="flex items-center justify-between w-full" style={{ gap: "0" }}>
          {AGENTS.map((agent, i) => {
            const isActive = activeAgent === agent.id;
            const isCompleted = completed.has(agent.id) || isDone;
            const isPending = !isActive && !isCompleted;
            
            const currentProvider = agentProviders[agent.id] || "ollama";

            // Color per provider
            const providerColor =
              currentProvider === "gemini" ? "#4285F4"
                : currentProvider === "groq" ? "#F55036"
                : "#ffffff";
            
            const providerRgb =
              currentProvider === "gemini" ? "66,133,244"
                : currentProvider === "groq" ? "245,80,54"
                : "139,92,246";
            const isSelected = selectedAgent === agent.id;

            return (
              <div key={agent.id} className="flex items-center" style={{ flex: i < AGENTS.length - 1 ? 1 : "none" }}>
                {/* Agent node */}
                <div className="flex flex-col items-center" style={{ position: "relative", zIndex: 2 }}>
                  {/* Icon container */}
                  <button
                    onClick={() => onNodeClick && onNodeClick(agent.id)}
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: onNodeClick ? "pointer" : "default",
                      background: isActive || isSelected
                        ? `rgba(${providerRgb}, 0.12)`
                        : isCompleted
                        ? "var(--green-subtle)"
                        : "var(--bg-elevated)",
                      border: `1.5px solid ${
                        isActive || isSelected
                          ? providerColor
                          : isCompleted
                          ? "var(--green)"
                          : "var(--border-default)"
                      }`,
                      boxShadow: isActive || isSelected
                        ? `0 0 20px rgba(${providerRgb}, 0.35), 0 0 40px rgba(${providerRgb}, 0.15)`
                        : isCompleted
                        ? "0 0 12px rgba(34, 197, 94, 0.15)"
                        : "none",
                      transition: "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
                      animation: isActive ? "node-pulse 2s ease-in-out infinite" : "none",
                    }}
                  >
                    {isCompleted && !isActive ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <ProviderIcon provider={currentProvider} glow={isActive} />
                    )}
                  </button>

                  {/* Label */}
                  <span
                    className="mt-1.5 text-center"
                    style={{
                      fontSize: "9px",
                      fontWeight: isActive ? 600 : 500,
                      letterSpacing: "0.04em",
                      color: isActive
                        ? providerColor
                        : isCompleted
                        ? "var(--green)"
                        : "var(--text-muted)",
                      textTransform: "uppercase",
                      transition: "all 0.3s ease",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {agent.label}
                  </span>

                  {/* Provider tag */}
                  <button
                    onClick={() => {
                        if (canEdit && onProviderCycle) {
                            onProviderCycle(agent.id);
                        }
                    }}
                    title={canEdit ? "Click to change provider" : ""}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "3px",
                      fontSize: "8px",
                      fontWeight: 600,
                      color: canEdit ? "var(--text-primary)" : "var(--text-muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      marginTop: "4px",
                      background: canEdit ? "var(--bg-elevated)" : "transparent",
                      border: canEdit ? "1px solid var(--border-default)" : "1px solid transparent",
                      padding: canEdit ? "3px 8px" : "0",
                      borderRadius: "12px",
                      cursor: canEdit ? "pointer" : "default",
                      transition: "all 0.2s ease",
                      boxShadow: canEdit ? "var(--shadow-sm)" : "none",
                    }}
                    onMouseEnter={(e) => {
                      if (canEdit) {
                        e.currentTarget.style.background = "var(--bg-card-hover)";
                        e.currentTarget.style.borderColor = "var(--border-strong)";
                        e.currentTarget.style.transform = "translateY(-1px)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (canEdit) {
                        e.currentTarget.style.background = "var(--bg-elevated)";
                        e.currentTarget.style.borderColor = "var(--border-default)";
                        e.currentTarget.style.transform = "translateY(0)";
                      }
                    }}
                  >
                    {currentProvider}
                    {canEdit && <span style={{ opacity: 0.6, fontSize: "8px", marginLeft: "2px" }}>▾</span>}
                  </button>
                </div>

                {/* Wire connecting to next node */}
                {i < AGENTS.length - 1 && (
                  <div
                    className="flex-1 relative"
                    style={{
                      height: "2px",
                      marginLeft: "-2px",
                      marginRight: "-2px",
                      marginBottom: "22px", /* offset for labels below */
                      alignSelf: "flex-start",
                      marginTop: "21px",
                    }}
                  >
                    {/* Base wire */}
                    <div
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        height: "2px",
                        background: isCompleted || completed.has(AGENTS[i + 1]?.id)
                          ? "var(--green)"
                          : "var(--border-default)",
                        borderRadius: "1px",
                        transition: "background 0.5s ease",
                        opacity: isCompleted || completed.has(AGENTS[i + 1]?.id) ? 0.4 : 0.3,
                      }}
                    />

                    {/* Animated traveling dot */}
                    {isActive && (
                      <div
                        style={{
                          position: "absolute",
                          top: "-2px",
                          width: "6px",
                          height: "6px",
                          borderRadius: "50%",
                          background: providerColor,
                          boxShadow: `0 0 8px ${providerColor}, 0 0 16px ${providerColor}`,
                          animation: "wire-travel 1.5s ease-in-out infinite",
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
