"use client";

import { useState, useRef, useEffect } from "react";

interface PromptInputProps {
  onSubmit: (prompt: string) => void;
  isLoading: boolean;
}

export default function PromptInput({ onSubmit, isLoading }: PromptInputProps) {
  const [prompt, setPrompt] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [prompt]);

  const handleSubmit = () => {
    if (prompt.trim() && !isLoading) {
      onSubmit(prompt.trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      className="relative"
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border-default)",
        borderRadius: "16px",
        boxShadow: "var(--shadow-lg), var(--shadow-glow)",
        transition: "all 0.3s ease",
      }}
    >
      <textarea
        ref={textareaRef}
        id="prompt-input"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask anything — your prompt runs through 5 AI agents..."
        disabled={isLoading}
        rows={1}
        className="w-full resize-none px-5 pt-4 pb-14 text-sm focus:outline-none"
        style={{
          background: "transparent",
          color: "var(--text-primary)",
          minHeight: "56px",
          lineHeight: "1.6",
        }}
      />

      {/* Bottom bar */}
      <div
        className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-4 py-2.5"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <span className="text-xs" style={{ color: "var(--text-muted)" }}>
          Shift+Enter for new line
        </span>

        <button
          id="submit-btn"
          onClick={handleSubmit}
          disabled={!prompt.trim() || isLoading}
          className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
          style={{
            background: prompt.trim() && !isLoading
              ? "var(--accent)"
              : "var(--bg-elevated)",
            color: prompt.trim() && !isLoading
              ? "white"
              : "var(--text-muted)",
            border: "none",
            transition: "all 0.2s ease",
            boxShadow: prompt.trim() && !isLoading
              ? "0 2px 8px rgba(139, 92, 246, 0.3)"
              : "none",
            opacity: !prompt.trim() || isLoading ? 0.5 : 1,
          }}
        >
          {isLoading ? (
            <>
              <svg className="animate-spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
              </svg>
              Running...
            </>
          ) : (
            <>
              Run
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
