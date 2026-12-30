"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import ThemeToggle from "./components/ThemeToggle";
import { liveEnabled, trialMode } from "./availability";
import PromptInput from "./components/PromptInput";
import { StageInfo, PipelineResult } from "./components/RefinedPanel";
import PipelineVisualizer from "./components/PipelineVisualizer";
import AgentLogViewer from "./components/AgentLogViewer";
import ChatMessage, { ChatTurn } from "./components/ChatMessage";

const providers = trialMode ? ["groq"] : (process.env.NEXT_PUBLIC_BEATLE_PROVIDERS || "gemini,groq")
  .split(",").map(s => s.trim()).filter(p => ["gemini", "groq", "ollama"].includes(p));
const prefer = (p: string) => providers.includes(p) ? p : providers[0] || "gemini";

export default function Live({ onDemo }: { onDemo: () => void }) {
  const [invite, setInvite] = useState("");
  const [redeemed, setRedeemed] = useState(false);
  // ── Chat history state ──────────────────────────────────────────
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [conversationHistory, setConversationHistory] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([]);

  // ── Current turn state ──────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [agentLogs, setAgentLogs] = useState<Record<string, string>>({});
  const [selectedAgentNode, setSelectedAgentNode] = useState<string | null>(null);
  const [currentStages, setCurrentStages] = useState<StageInfo[]>([]);
  const [isPipelineHovered, setIsPipelineHovered] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);
  const activeTurnIdRef = useRef<string | null>(null);

  // ── Pipeline providers ──────────────────────────────────────────
  const [agentProviders, setAgentProviders] = useState<Record<string, string>>({
    intent: prefer("gemini"),
    proposer: prefer("groq"),
    critic: prefer("gemini"),
    refiner: prefer("groq"),
    judge: prefer("gemini"),
  });

  const handleProviderCycle = useCallback((agentId: string) => {
    setAgentProviders((prev) => {
      const current = prev[agentId] || "ollama";
      const next = providers[(providers.indexOf(current) + 1) % providers.length] || current;
      return { ...prev, [agentId]: next };
    });
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatTurns, isProcessing]);

  // ── New Chat ────────────────────────────────────────────────────
  const handleNewChat = useCallback(() => {
    stopRef.current?.();
    setChatTurns([]);
    setConversationHistory([]);
    setIsLoading(false);
    setIsProcessing(false);
    setErrorMessage("");
    setAgentLogs({});
    setSelectedAgentNode(null);
    setCurrentStages([]);
    activeTurnIdRef.current = null;
  }, []);

  // ── Submit handler ──────────────────────────────────────────────
  const handleSubmit = useCallback(
    async (prompt: string) => {
      if (trialMode && !/^[A-Za-z0-9_-]{32,96}$/.test(invite.trim())) {
        setErrorMessage("Enter your single-use invite code to start.");
        return;
      }
      const turnId = crypto.randomUUID();
      activeTurnIdRef.current = turnId;

      // Create the new turn
      const newTurn: ChatTurn = {
        id: turnId,
        userPrompt: prompt,
        directAnswer: "",
        result: null,
        stages: [],
        isProcessing: true,
        isLoading: true,
        sessionId: "",
      };

      setChatTurns((prev) => [...prev, newTurn]);
      setIsLoading(true);
      setIsProcessing(true);
      setErrorMessage("");
      setAgentLogs({});
      setSelectedAgentNode(null);
      setCurrentStages([]);

      // Helper to update the active turn in chatTurns
      const updateTurn = (updater: (turn: ChatTurn) => ChatTurn) => {
        setChatTurns((prev) =>
          prev.map((t) => (t.id === turnId ? updater(t) : t))
        );
      };

      try {
        const runRes = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json",
            ...(trialMode ? { "X-Beatle-Invite": invite.trim() } : {}) },
          body: JSON.stringify({
            prompt,
            agent_providers: agentProviders,
            conversation_history: trialMode ? [] : conversationHistory.slice(-20).map(t => ({ ...t, content: t.content.slice(0, 400) })),
          }),
        });

        if (activeTurnIdRef.current !== turnId) {
          if (runRes.ok) {
            const stale = await runRes.json();
            void fetch("/api/stream?sessionId=" + stale.session_id, { method: "DELETE" }).catch(() => {});
          }
          return;
        }
        if (!runRes.ok) {
          const errData = await runRes.json().catch(() => ({}));
          setErrorMessage(typeof errData.detail === "string" ? errData.detail : "Could not start the debate.");
          setChatTurns(prev => prev.filter(turn => turn.id !== turnId));
          setIsLoading(false);
          setIsProcessing(false);
          return;
        }

        const runData = await runRes.json();
        if (trialMode) {
          setRedeemed(true);
          setInvite("");
        }
        updateTurn((t) => ({ ...t, isLoading: false, sessionId: runData.session_id }));
        setIsLoading(false);

        const evtSource = new EventSource(
          `/api/stream?sessionId=${runData.session_id}`
        );


        evtSource.addEventListener("stage", (e) => {
          setCurrentStages((prev) => {
            const updated = prev.map((s) =>
              s.status === "active" ? { ...s, status: "done" as const } : s
            );
            return [...updated, { name: e.data, status: "active" as const }];
          });
          updateTurn((t) => {
            const updated = t.stages.map((s) =>
              s.status === "active" ? { ...s, status: "done" as const } : s
            );
            return {
              ...t,
              stages: [
                ...updated,
                { name: e.data, status: "active" as const },
              ],
            };
          });
        });

        evtSource.addEventListener("chunk", (e) => {
          try {
            const data = JSON.parse(e.data);
            let rawAgent = data.agent;
            if (rawAgent === "intent_extractor") rawAgent = "intent";

            setAgentLogs((prev) => ({
              ...prev,
              [rawAgent]: (prev[rawAgent] || "") + data.text,
            }));
          } catch {
            /* ignore */
          }
        });

        evtSource.addEventListener("direct_chunk", (e) => {
          try {
            const data = JSON.parse(e.data);
            setAgentLogs((prev) => ({
              ...prev,
              proposer: (prev.proposer || "") + data.text,
            }));
          } catch {
            /* ignore */
          }
        });

        evtSource.addEventListener("direct_done", (e) => {
          try {
            const data = JSON.parse(e.data);
            updateTurn((t) => ({ ...t, directAnswer: data.text }));
          } catch {
            /* ignore */
          }
        });

        evtSource.addEventListener("done", (e) => {
          try {
            const state = JSON.parse(e.data);
            const pipelineResult: PipelineResult = {
              current_answer: state.current_answer,
              round: state.round,
              score: state.score,
              passed: state.passed,
              rounds_history: state.rounds_history || [],
            };
            updateTurn((t) => ({
              ...t,
              result: pipelineResult,
              isProcessing: false,
              stages: t.stages.map((s) =>
                s.status === "active"
                  ? { ...s, status: "done" as const }
                  : s
              ),
            }));

            // Add to conversation history (only user query + final refined answer)
            setConversationHistory((prev) => [
              ...prev,
              { role: "user" as const, content: prompt },
              {
                role: "assistant" as const,
                content: state.current_answer,
              },
            ]);
          } catch {
            /* ignore */
          }
          setCurrentStages((prev) =>
            prev.map((s) =>
              s.status === "active"
                ? { ...s, status: "done" as const }
                : s
            )
          );
          setIsProcessing(false);
          finish();
        });

        evtSource.addEventListener("rate_limit", (e) => {
          try {
            const data = JSON.parse(e.data);
            setErrorMessage(data.message || "API rate limit exceeded.");
          } catch {
            setErrorMessage("API rate limit exceeded.");
          }
          updateTurn((t) => ({ ...t, isProcessing: false }));
          setIsProcessing(false);
          finish();
        });

        evtSource.addEventListener("pipeline_error", (e) => {
          try {
            const data = JSON.parse(e.data);
            setErrorMessage(
              data.message || "An error occurred in the pipeline."
            );
          } catch {
            /* parse fail */
          }
          updateTurn((t) => ({ ...t, isProcessing: false }));
          setIsProcessing(false);
          finish();
        });

        function finish() {
          clearTimeout(timeoutId);
          evtSource.close();
          if (stopRef.current === stop) stopRef.current = null;
        }
        function stop() {
          finish();
          void fetch("/api/stream?sessionId=" + runData.session_id, { method: "DELETE" }).catch(() => {});
          updateTurn(t => ({ ...t, isProcessing: false }));
          setIsProcessing(false);
        }
        stopRef.current = stop;
        const timeoutId = setTimeout(() => {
          stop();
          setErrorMessage("The debate timed out. Please try a shorter prompt.");
        }, 195000);
        evtSource.onerror = () => {
          stop();
          setErrorMessage("Connection to the server was lost.");
        };
      } catch {
        setErrorMessage("Could not connect to the server.");
        updateTurn((t) => ({ ...t, isLoading: false, isProcessing: false }));
        setIsLoading(false);
        setIsProcessing(false);
      }
    },
    [agentProviders, conversationHistory, invite]
  );

  const hasTurns = chatTurns.length > 0;

  return (
    <main className="flex flex-col h-screen overflow-hidden">
      {/* ── Sticky Top: Header + Pipeline Strip ─────────────────────── */}
      <div className="flex-shrink-0" style={{ zIndex: 50 }}>
        {/* Header */}
        <header
          className="flex items-center justify-between px-6 py-3"
          style={{
            background: "var(--bg-primary)",
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
              style={{
                background: "linear-gradient(135deg, var(--accent), #6d28d9)",
                color: "white",
                boxShadow: "0 2px 8px rgba(139, 92, 246, 0.25)",
              }}
            >
              B
            </div>
            <span
              className="text-sm font-semibold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Beatle
            </span>
            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-md"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-muted)",
              }}
            >
              {trialMode ? "Trial" : "Live"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {!trialMode && <button
              onClick={handleNewChat}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{
                background: "transparent",
                color: "var(--text-secondary)",
                border: "none",
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "var(--text-primary)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "var(--text-secondary)";
              }}
              title="Start a new chat"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New Chat
            </button>}

            {!trialMode && conversationHistory.length > 0 && (
              <span
                className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                style={{
                  background: "var(--accent-subtle)",
                  color: "var(--accent)",
                  border: "1px solid rgba(139,92,246,0.15)",
                }}
              >
                {conversationHistory.length / 2} turn
                {conversationHistory.length / 2 !== 1 ? "s" : ""} in context
              </span>
            )}

            <button type="button" onClick={onDemo} className="text-sm cursor-pointer">Back to demo</button><ThemeToggle />
          </div>
        </header>

        {/* Pipeline Strip — hidden by default, hover to reveal */}
        <div
          className="pipeline-strip"
          style={{
            background: "var(--bg-primary)",
            position: "relative",
            overflow: "hidden",
            maxHeight: isPipelineHovered ? (selectedAgentNode && agentLogs[selectedAgentNode] ? "400px" : "160px") : "4px",
            transition: "max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
          onMouseEnter={() => setIsPipelineHovered(true)}
          onMouseLeave={() => setIsPipelineHovered(false)}
        >
          {/* Accent hint line (always visible at 4px height) */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: "20%",
              right: "20%",
              height: "4px",
              borderRadius: "0 0 4px 4px",
              background: isProcessing
                ? "var(--accent)"
                : "rgba(139, 92, 246, 0.25)",
              animation: isProcessing ? "shimmer-line 1.5s ease-in-out infinite" : "none",
              transition: "background 0.3s ease",
            }}
          />

          {/* Pipeline content (revealed on hover) */}
          <div className="px-6 py-3" style={{ marginTop: "4px" }}>
            <PipelineVisualizer
              stages={currentStages}
              isProcessing={isProcessing}
              isDone={chatTurns.length > 0 && !isProcessing && chatTurns[chatTurns.length - 1]?.result !== null}
              agentProviders={agentProviders}
              onProviderCycle={handleProviderCycle}
              onNodeClick={(agentId) =>
                setSelectedAgentNode((prev) =>
                  prev === agentId ? null : agentId
                )
              }
              selectedAgent={selectedAgentNode}
            />
          </div>

          {/* Agent Log Viewer — only when a node is clicked */}
          {selectedAgentNode && agentLogs[selectedAgentNode] && (
            <div
              style={{
                borderTop: "1px solid var(--border-subtle)",
                maxHeight: "160px",
                overflow: "auto",
              }}
            >
              <AgentLogViewer
                activeAgentId={selectedAgentNode}
                streamText={agentLogs[selectedAgentNode] || ""}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── Chat Thread (scrollable middle) ──────────────────────────── */}
      <div
        className="flex-1 overflow-auto px-6"
        style={{ scrollBehavior: "smooth" }}
      >
        {/* Empty state */}
        {!hasTurns && (
          <div
            className="flex flex-col items-center justify-center h-full animate-fade-in"
            style={{ minHeight: "10rem" }}
          >
            <h2
              className="text-2xl text-center font-bold mb-2 tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              {trialMode ? "Try a live debate" : "What would you like to explore?"}
            </h2>
            <p className="max-w-md text-center text-sm" style={{ color: "var(--text-secondary)" }}>
              {trialMode
                ? "One question, one revision. Groq processes your question. Leave out private details. Your invite is used when the debate starts, even if you stop it."
                : "Enabled AI providers may receive your prompt and recent messages. Leave out private details."}
            </p>
          </div>
        )}

        {/* Chat messages */}
        {hasTurns && (
          <div className="w-full py-4 px-2">
            {chatTurns.map((turn, i) => (
              <ChatMessage
                key={turn.id}
                turn={turn}
                isActive={i === chatTurns.length - 1}
              />
            ))}
            <div ref={chatEndRef} />
          </div>
        )}
      </div>

      {/* ── Error Banner ────────────────────────────────────────────── */}
      {errorMessage && (
        <div className="px-6 max-w-3xl mx-auto w-full animate-fade-in-up flex-shrink-0">
          <div
            className="flex items-start gap-3 px-4 py-3 rounded-xl text-xs mb-2"
            style={{
              background: "var(--red-subtle)",
              border: "1px solid rgba(239,68,68,0.15)",
              color: "var(--red)",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-shrink-0 mt-0.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <span className="flex-1" role="alert">{errorMessage}{" "}
              <button type="button" onClick={onDemo} className="underline font-semibold cursor-pointer">
                Explore demo examples
              </button>
            </span>
            <button
              onClick={() => setErrorMessage("")}
              className="text-[10px] opacity-50 hover:opacity-100 transition-opacity cursor-pointer px-1.5 py-0.5 rounded"
              style={{ background: "rgba(239,68,68,0.1)" }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ── Prompt Input (floating above bottom) ────────────────── */}
      <div
        className="flex-shrink-0"
        style={{
          padding: "0 10% 16px 10%",
        }}
      >
        {liveEnabled && isProcessing && !isLoading && (
          <button type="button" onClick={() => stopRef.current?.()} className="mb-2 rounded-lg border px-3 py-1 text-sm">
            Stop debate
          </button>
        )}
        {trialMode && !redeemed && (
          <label className="block text-xs mb-3">
            Single-use invite code
            <input className="block w-full border rounded-xl px-3 py-2 my-2 text-base"
              type="password" autoComplete="off" spellCheck={false} maxLength={96}
              disabled={isProcessing} value={invite} onChange={e => setInvite(e.target.value)} />
            Ask one question in up to 300 characters.
          </label>
        )}
        {redeemed ? (
          <p className="text-sm text-center" role="status">
            {isProcessing ? "Debate in progress. This may take up to three minutes." : "Your invite has been used."}
          </p>
        ) : liveEnabled ? (
          <PromptInput
            trial={trialMode}
            onSubmit={handleSubmit}
            isLoading={isLoading || isProcessing}
          />
        ) : (
          <p role="status" className="rounded-xl border p-4 text-center text-sm">
            Live debates are paused for maintenance. Prompt submission is disabled.
          </p>
        )}
      </div>
    </main>
  );
}
