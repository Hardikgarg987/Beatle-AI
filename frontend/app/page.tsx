"use client";

import { useState, useCallback } from "react";
import ThemeToggle from "./components/ThemeToggle";
import PromptInput from "./components/PromptInput";
import DirectPanel from "./components/DirectPanel";
import RefinedPanel, {
  StageInfo,
  PipelineResult,
} from "./components/RefinedPanel";
import LogsPanel from "./components/LogsPanel";
import PipelineVisualizer from "./components/PipelineVisualizer";
import AgentLogViewer from "./components/AgentLogViewer";

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [directAnswer, setDirectAnswer] = useState("");
  const [stages, setStages] = useState<StageInfo[]>([]);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [totalIssuesResolved, setTotalIssuesResolved] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  
  const [agentLogs, setAgentLogs] = useState<Record<string, string>>({});
  const [selectedAgentNode, setSelectedAgentNode] = useState<string | null>(null);

  const [expandedPanel, setExpandedPanel] = useState<"direct" | "refined" | null>(null);
  const [splitRatio, setSplitRatio] = useState<number>(50);

  const startDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const handleMouseMove = (moveEvent: MouseEvent) => {
      const newSplit = (moveEvent.clientX / window.innerWidth) * 100;
      setSplitRatio(Math.max(20, Math.min(80, newSplit)));
    };
    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
    };
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    document.body.style.cursor = "col-resize";
  }, []);

  const [agentProviders, setAgentProviders] = useState<Record<string, string>>({
    intent: "gemini",
    proposer: "ollama",
    critic: "gemini",
    refiner: "ollama",
    judge: "gemini",
  });

  const handleProviderCycle = useCallback((agentId: string) => {
    setAgentProviders((prev) => {
      const current = prev[agentId] || "ollama";
      const next = current === "gemini" ? "groq" : current === "groq" ? "ollama" : "gemini";
      return { ...prev, [agentId]: next };
    });
  }, []);

  const handleSubmit = useCallback(async (prompt: string) => {
    setIsLoading(true);
    setIsProcessing(true);
    setDirectAnswer("");
    setResult(null);
    setStages([]);
    setTotalIssuesResolved(0);
    setErrorMessage("");
    setAgentLogs({});
    setSelectedAgentNode(null);

    try {
      const runRes = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, agent_providers: agentProviders }),
      });

      if (!runRes.ok) {
        const errData = await runRes.json().catch(() => ({}));
        const detail = errData.detail || errData.error || "Failed to start pipeline";
        if (
          runRes.status === 503 || runRes.status === 429 ||
          detail.toLowerCase().includes("quota") ||
          detail.toLowerCase().includes("rate limit")
        ) {
          setErrorMessage("API rate limit exceeded. Please wait a few minutes and try again.");
        } else {
          setErrorMessage(detail);
        }
        setIsLoading(false);
        setIsProcessing(false);
        return;
      }

      const runData = await runRes.json();
      setSessionId(runData.session_id);
      setIsLoading(false);

      const evtSource = new EventSource(`/api/stream?sessionId=${runData.session_id}`);
      let issueCount = 0;

      evtSource.addEventListener("stage", (e) => {
        setStages((prev) => {
          const updated = prev.map((s) =>
            s.status === "active" ? { ...s, status: "done" as const } : s
          );
          return [...updated, { name: e.data, status: "active" as const }];
        });
      });

      evtSource.addEventListener("chunk", (e) => {
        try {
          const data = JSON.parse(e.data);
          let rawAgent = data.agent;
          if (rawAgent === "intent_extractor") rawAgent = "intent";
          
          setAgentLogs((prev) => ({
            ...prev,
            [rawAgent]: (prev[rawAgent] || "") + data.text
          }));
          
          setSelectedAgentNode((prevSelected) => {
            // Auto-track the latest agent generating
            return rawAgent;
          });
        } catch { /* ignore */ }
      });

      evtSource.addEventListener("direct_chunk", (e) => {
        try {
          const data = JSON.parse(e.data);
          // Accumulate raw logs
          setAgentLogs((prev) => ({
            ...prev,
            proposer: (prev.proposer || "") + data.text
          }));
        } catch { /* ignore */ }
      });

      evtSource.addEventListener("direct_done", (e) => {
        try {
          const data = JSON.parse(e.data);
          setDirectAnswer(data.text);
        } catch { /* ignore */ }
      });

      evtSource.addEventListener("round", (e) => {
        try {
          const roundData = JSON.parse(e.data);
          issueCount += roundData.issues?.length ?? 0;
          setTotalIssuesResolved(issueCount);
        } catch { /* ignore */ }
      });

      evtSource.addEventListener("done", (e) => {
        try {
          const state = JSON.parse(e.data);
          setResult({
            current_answer: state.current_answer,
            round: state.round,
            score: state.score,
            passed: state.passed,
            rounds_history: state.rounds_history || [],
          });
        } catch { /* ignore */ }
        setStages((prev) => prev.map((s) =>
          s.status === "active" ? { ...s, status: "done" as const } : s
        ));
        setIsProcessing(false);
        evtSource.close();
      });

      evtSource.addEventListener("rate_limit", (e) => {
        try {
          const data = JSON.parse(e.data);
          setErrorMessage(data.message || "API rate limit exceeded.");
        } catch {
          setErrorMessage("API rate limit exceeded.");
        }
        setIsProcessing(false);
        evtSource.close();
      });

      evtSource.addEventListener("pipeline_error", (e) => {
        try {
          const data = JSON.parse(e.data);
          setErrorMessage(data.message || "An error occurred in the pipeline.");
        } catch { /* parse fail */ }
        setIsProcessing(false);
        evtSource.close();
      });

      // Safety timeout: if pipeline takes >10 min, auto-cancel
      const timeoutId = setTimeout(() => {
        evtSource.close();
        setIsProcessing(false);
        setErrorMessage("Pipeline timed out after 10 minutes. The model may be overloaded — try again.");
      }, 10 * 60 * 1000);

      // Handle native SSE connection errors cleanly
      evtSource.onerror = () => {
        if (evtSource.readyState !== EventSource.CLOSED) {
          setErrorMessage("Connection to the server was lost.");
        }
        clearTimeout(timeoutId);
        setIsProcessing(false);
        evtSource.close();
      };

      // Clear timeout on successful done
      const origDoneListener = evtSource.addEventListener.bind(evtSource);
      evtSource.addEventListener("done", () => clearTimeout(timeoutId));
    } catch {
      setErrorMessage("Could not connect to the server.");
      setIsLoading(false);
      setIsProcessing(false);
    }
  }, [agentProviders]);

  const hasResults = directAnswer || isLoading || isProcessing;

  return (
    <main className="flex-1 flex flex-col">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <header
        className="flex items-center justify-between px-6 py-3"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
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
          <span className="text-sm font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Beatle
          </span>
          <span
            className="text-[10px] font-medium px-2 py-0.5 rounded-md"
            style={{
              background: "var(--bg-elevated)",
              color: "var(--text-muted)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            v1.0
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "var(--text-muted)" }}>
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "var(--green)", boxShadow: "0 0 4px var(--green)" }}
            />
            5 Agents
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* ── Hero / Prompt ───────────────────────────────────────────── */}
      <section
        className="px-6 py-8 max-w-3xl mx-auto w-full"
        style={{
          paddingTop: hasResults ? "2rem" : "6rem",
          transition: "padding 0.5s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {!hasResults && (
          <div className="text-center mb-8 animate-fade-in">
            <h2
              className="text-2xl font-bold mb-2 tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Ask anything.
            </h2>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Your prompt runs through 5 AI agents — drafted, challenged, revised, and scored.
            </p>
          </div>
        )}
        <PromptInput onSubmit={handleSubmit} isLoading={isLoading} />
      </section>

      {/* ── Error Banner ────────────────────────────────────────────── */}
      {errorMessage && (
        <section className="px-6 max-w-3xl mx-auto w-full animate-fade-in-up">
          <div
            className="flex items-start gap-3 px-4 py-3 rounded-xl text-xs"
            style={{
              background: "var(--red-subtle)",
              border: "1px solid rgba(239,68,68,0.15)",
              color: "var(--red)",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-shrink-0 mt-0.5">
              <circle cx="12" cy="12" r="10"/>
              <line x1="15" y1="9" x2="9" y2="15"/>
              <line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            <span className="flex-1">{errorMessage}</span>
            <button
              onClick={() => setErrorMessage("")}
              className="text-[10px] opacity-50 hover:opacity-100 transition-opacity cursor-pointer px-1.5 py-0.5 rounded"
              style={{ background: "rgba(239,68,68,0.1)" }}
            >
              ✕
            </button>
          </div>
        </section>
      )}

      {/* ── Pipeline Visualizer ──────────────────────────────────────── */}
      <div className="py-3">
        <PipelineVisualizer
          stages={stages}
          isProcessing={isProcessing}
          isDone={!!result}
          agentProviders={agentProviders}
          onProviderCycle={handleProviderCycle}
          onNodeClick={(agentId) => setSelectedAgentNode(prev => prev === agentId ? null : agentId)}
          selectedAgent={selectedAgentNode}
        />
        {(isProcessing || selectedAgentNode) && (
          <AgentLogViewer 
            activeAgentId={selectedAgentNode}
            streamText={selectedAgentNode ? agentLogs[selectedAgentNode] : ""}
          />
        )}
      </div>

      {/* ── Response Panels ─────────────────────────────────────────── */}
      {hasResults && (
        <section className="flex-1 px-6 pb-6 animate-fade-in-up">
          <div 
            className={`flex flex-col lg:flex-row gap-4`} 
            style={{ minHeight: "480px" }}
          >
            {/* Direct Panel */}
            {expandedPanel !== "refined" && (
              <div style={{ flex: expandedPanel === "direct" ? "1" : `0 0 calc(${splitRatio}% - 0.5rem)` }}>
                <DirectPanel
                  answer={directAnswer}
                  sessionId={sessionId}
                  isLoading={isLoading}
                  isProcessing={isProcessing}
                  isExpanded={expandedPanel === "direct"}
                  onToggleExpand={() => setExpandedPanel(p => p === "direct" ? null : "direct")}
                />
              </div>
            )}

            {/* Resize Handle */}
            {!expandedPanel && (
              <div 
                onMouseDown={startDrag}
                className="hidden lg:block cursor-col-resize rounded-full transition-colors"
                style={{ 
                  width: "4px", 
                  background: "rgba(139, 92, 246, 0.2)",
                  margin: "0 -2px", 
                  zIndex: 10 
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = "var(--accent)"}
                onMouseLeave={(e) => e.currentTarget.style.background = "rgba(139, 92, 246, 0.2)"}
                title="Drag to resize"
              />
            )}

            {/* Refined Panel */}
            {expandedPanel !== "direct" && (
              <div style={{ flex: expandedPanel === "refined" ? "1" : `0 0 calc(${100 - splitRatio}% - 0.5rem)` }}>
                <RefinedPanel
                  stages={stages}
                  result={result}
                  sessionId={sessionId}
                  isProcessing={isProcessing}
                  totalIssuesResolved={totalIssuesResolved}
                  isExpanded={expandedPanel === "refined"}
                  onToggleExpand={() => setExpandedPanel(p => p === "refined" ? null : "refined")}
                />
              </div>
            )}
          </div>

          {/* Logs Panel */}
          <div className="mt-4">
            <LogsPanel
              stages={stages}
              result={result}
              isProcessing={isProcessing}
              totalIssuesResolved={totalIssuesResolved}
            />
          </div>
        </section>
      )}

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer
        className="px-6 py-3 text-center text-[10px]"
        style={{
          color: "var(--text-muted)",
          borderTop: "1px solid var(--border-subtle)",
        }}
      >
        Beatle — Multi-agent debate engine powered by Gemini, Groq & Ollama
      </footer>
    </main>
  );
}
