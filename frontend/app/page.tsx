"use client";

import { useState, useCallback } from "react";
import PromptInput from "./components/PromptInput";
import DirectPanel from "./components/DirectPanel";
import RefinedPanel, {
  StageInfo,
  PipelineResult,
} from "./components/RefinedPanel";

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [directAnswer, setDirectAnswer] = useState("");
  const [stages, setStages] = useState<StageInfo[]>([]);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [totalIssuesResolved, setTotalIssuesResolved] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = useCallback(async (prompt: string) => {
    // Reset state
    setIsLoading(true);
    setIsProcessing(true);
    setDirectAnswer("");
    setResult(null);
    setStages([]);
    setTotalIssuesResolved(0);
    setErrorMessage("");

    try {
      // 1. Start pipeline via /api/run
      const runRes = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      if (!runRes.ok) {
        const errData = await runRes.json().catch(() => ({}));
        const detail = errData.detail || errData.error || "Failed to start pipeline";

        // Check if this is a rate limit / quota error
        if (
          runRes.status === 503 ||
          runRes.status === 429 ||
          detail.toLowerCase().includes("quota") ||
          detail.toLowerCase().includes("rate limit")
        ) {
          setErrorMessage(
            "⚡ API rate limit exceeded. Your API quota has been exhausted. Please wait a few minutes and try again, or check your API key billing plan."
          );
        } else {
          setErrorMessage(`❌ ${detail}`);
        }
        setIsLoading(false);
        setIsProcessing(false);
        return;
      }

      const runData = await runRes.json();
      setSessionId(runData.session_id);
      setDirectAnswer(runData.direct_answer);
      setIsLoading(false); // Direct answer is ready

      // 2. Connect to SSE stream for refined answer
      const evtSource = new EventSource(
        `/api/stream?sessionId=${runData.session_id}`
      );

      let issueCount = 0;

      evtSource.addEventListener("stage", (e) => {
        const stageText = e.data;

        setStages((prev) => {
          // Mark previous active as done, add new active
          const updated = prev.map((s) =>
            s.status === "active" ? { ...s, status: "done" as const } : s
          );
          return [
            ...updated,
            { name: stageText, status: "active" as const },
          ];
        });
      });

      evtSource.addEventListener("round", (e) => {
        try {
          const roundData = JSON.parse(e.data);
          issueCount += roundData.issues?.length ?? 0;
          setTotalIssuesResolved(issueCount);
        } catch {
          // ignore parse errors
        }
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
        } catch {
          // ignore parse errors
        }

        setStages((prev) =>
          prev.map((s) =>
            s.status === "active" ? { ...s, status: "done" as const } : s
          )
        );
        setIsProcessing(false);
        evtSource.close();
      });

      // Handle rate_limit events from the SSE stream (mid-pipeline)
      evtSource.addEventListener("rate_limit", (e) => {
        try {
          const data = JSON.parse(e.data);
          setErrorMessage(
            `⚡ ${data.message || "API rate limit exceeded. Please wait a moment and try again."}`
          );
        } catch {
          setErrorMessage("⚡ API rate limit exceeded. Please wait a moment and try again.");
        }
        setIsProcessing(false);
        evtSource.close();
      });

      evtSource.addEventListener("error", (e) => {
        try {
          const data = JSON.parse((e as MessageEvent).data || "{}");
          setErrorMessage(`❌ ${data.message || "An error occurred during the debate pipeline."}`);
        } catch {
          // SSE connection error (no data), just stop processing
        }
        setIsProcessing(false);
        evtSource.close();
      });

      evtSource.onerror = () => {
        setIsProcessing(false);
        evtSource.close();
      };
    } catch (err) {
      console.error("Pipeline error:", err);
      setErrorMessage("❌ Could not connect to the server. Please make sure the backend is running.");
      setIsLoading(false);
      setIsProcessing(false);
    }
  }, []);

  return (
    <main className="flex-1 flex flex-col">
      {/* Header */}
      <header
        className="flex items-center justify-between px-6 py-4"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold"
            style={{
              background: "linear-gradient(135deg, var(--accent), #8b5cf6)",
              color: "white",
            }}
          >
            B
          </div>
          <h1 className="text-lg font-bold tracking-tight">
            Beatle
          </h1>
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{
              background: "var(--surface-2)",
              color: "var(--text-muted)",
            }}
          >
            Debate Engine
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
          <div
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: "var(--green)" }}
          />
          5 Agents Ready
        </div>
      </header>

      {/* Prompt area */}
      <section className="px-6 py-6 max-w-4xl mx-auto w-full">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold mb-2">
            Ask anything. Get a{" "}
            <span
              style={{
                background: "linear-gradient(135deg, var(--accent-light), var(--green))",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              verified
            </span>{" "}
            answer.
          </h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Your prompt runs through 5 AI agents — drafted, challenged, revised, and scored.
          </p>
        </div>
        <PromptInput onSubmit={handleSubmit} isLoading={isLoading} />
      </section>

      {/* Error banner */}
      {errorMessage && (
        <section className="px-6 max-w-4xl mx-auto w-full animate-fade-in-up">
          <div
            className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
            style={{
              background: errorMessage.startsWith("⚡")
                ? "rgba(251,191,36,0.1)"
                : "rgba(239,68,68,0.1)",
              border: `1px solid ${
                errorMessage.startsWith("⚡")
                  ? "rgba(251,191,36,0.3)"
                  : "rgba(239,68,68,0.3)"
              }`,
              color: errorMessage.startsWith("⚡") ? "#fbbf24" : "#f87171",
            }}
          >
            <span className="flex-1">{errorMessage}</span>
            <button
              onClick={() => setErrorMessage("")}
              className="text-xs opacity-60 hover:opacity-100 transition-opacity cursor-pointer px-2 py-0.5 rounded"
              style={{ background: "rgba(255,255,255,0.05)" }}
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {/* Side-by-side panels */}
      {(directAnswer || isLoading || isProcessing) && (
        <section className="flex-1 px-6 pb-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full" style={{ minHeight: "500px" }}>
            <DirectPanel
              answer={directAnswer}
              sessionId={sessionId}
              isLoading={isLoading}
            />
            <RefinedPanel
              stages={stages}
              result={result}
              sessionId={sessionId}
              isProcessing={isProcessing}
              totalIssuesResolved={totalIssuesResolved}
            />
          </div>
        </section>
      )}

      {/* Footer */}
      <footer
        className="px-6 py-3 text-center text-xs"
        style={{
          color: "var(--text-muted)",
          borderTop: "1px solid var(--border)",
        }}
      >
        Beatle v1.0 — Multi-agent debate engine powered by Gemini &amp; Llama
      </footer>
    </main>
  );
}
