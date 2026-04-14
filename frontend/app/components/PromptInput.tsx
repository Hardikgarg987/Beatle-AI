"use client";

import { useState } from "react";

interface PromptInputProps {
  onSubmit: (prompt: string) => void;
  isLoading: boolean;
}

export default function PromptInput({ onSubmit, isLoading }: PromptInputProps) {
  const [prompt, setPrompt] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;
    onSubmit(prompt.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <form onSubmit={handleSubmit} id="prompt-form" className="w-full">
      <div
        className="relative rounded-2xl overflow-hidden transition-all duration-300"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          boxShadow: isLoading ? "none" : "0 0 0 0 var(--accent-glow)",
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = "var(--accent)";
          e.currentTarget.style.boxShadow = "0 0 20px var(--accent-glow)";
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = "var(--border)";
          e.currentTarget.style.boxShadow = "none";
        }}
      >
        <textarea
          id="prompt-textarea"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything — get a verified, refined answer..."
          disabled={isLoading}
          rows={3}
          className="w-full resize-none bg-transparent px-5 pt-5 pb-14 text-base outline-none placeholder-[var(--text-muted)] disabled:opacity-50"
          style={{ color: "var(--foreground)" }}
        />
        <div className="absolute bottom-3 right-3 flex items-center gap-3">
          <span
            className="text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            {prompt.length > 0 && `${prompt.length} chars`}
          </span>
          <button
            id="submit-btn"
            type="submit"
            disabled={!prompt.trim() || isLoading}
            className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: !prompt.trim() || isLoading
                ? "var(--border)"
                : "linear-gradient(135deg, var(--accent), #8b5cf6)",
              boxShadow: !prompt.trim() || isLoading
                ? "none"
                : "0 4px 15px var(--accent-glow)",
            }}
            onMouseEnter={(e) => {
              if (prompt.trim() && !isLoading) {
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = "0 6px 20px var(--accent-glow)";
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 4px 15px var(--accent-glow)";
            }}
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12" cy="12" r="10"
                    stroke="currentColor" strokeWidth="4" fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Processing
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                Run
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
