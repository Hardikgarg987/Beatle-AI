"use client";

import { useState } from "react";

interface FeedbackButtonsProps {
  sessionId: string;
  panel: "direct" | "refined";
}

export default function FeedbackButtons({
  sessionId,
  panel,
}: FeedbackButtonsProps) {
  const [selected, setSelected] = useState<"up" | "down" | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [sending, setSending] = useState(false);

  const submitFeedback = async (rating: "up" | "down") => {
    if (selected || sending) return;
    setSending(true);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          panel,
          rating,
        }),
      });
      if (res.ok) {
        setSelected(rating);
      } else {
        setUnavailable(true);
      }
    } catch {
      setUnavailable(true);
    } finally {
      setSending(false);
    }
  };

  if (unavailable) return <span role="status">Feedback unavailable. Your vote was not saved.</span>;

  return (
    <div id={`feedback-${panel}`} className="flex items-center gap-2">
      <button
        onClick={() => submitFeedback("up")}
        disabled={!!selected || sending}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 disabled:cursor-default"
        style={{
          background:
            selected === "up" ? "var(--green-glow)" : "transparent",
          border: `1px solid ${selected === "up" ? "var(--green)" : "var(--border-default)"}`,
          color: selected === "up" ? "var(--green)" : "var(--text-secondary)",
          opacity: selected === "down" ? 0.3 : 1,
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
        </svg>
        {selected === "up" ? "Thanks!" : "Better"}
      </button>
      <button
        onClick={() => submitFeedback("down")}
        disabled={!!selected || sending}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 disabled:cursor-default"
        style={{
          background:
            selected === "down" ? "var(--red-subtle)" : "transparent",
          border: `1px solid ${selected === "down" ? "var(--red)" : "var(--border-default)"}`,
          color: selected === "down" ? "var(--red)" : "var(--text-secondary)",
          opacity: selected === "up" ? 0.3 : 1,
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17" />
        </svg>
        {selected === "down" ? "Noted" : "Worse"}
      </button>
    </div>
  );
}
