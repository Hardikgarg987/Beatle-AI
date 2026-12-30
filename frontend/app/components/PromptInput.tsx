"use client";

import { useState, useRef, useEffect } from "react";

  const placeholders = [
    "Build a secure login flow",
    "Explain quantum computing simply",
    "Write a Python script for web scraping",
    "Design a database schema for an e-commerce app",
  ];

interface PromptInputProps {
  onSubmit: (prompt: string) => void;
  isLoading: boolean;
  trial?: boolean;
}

export default function PromptInput({ onSubmit, isLoading, trial }: PromptInputProps) {
  const [prompt, setPrompt] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [placeholder, setPlaceholder] = useState("");
  const [phIndex, setPhIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [charIndex, setCharIndex] = useState(0);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [prompt]);

  useEffect(() => {
    const currentWord = placeholders[phIndex];
    const typingSpeed = isDeleting ? 30 : 60;
    
    const timeout = setTimeout(() => {
      if (!isDeleting && charIndex === currentWord.length) {
        setIsDeleting(true);
      } else if (isDeleting && charIndex === 0) {
        setIsDeleting(false);
        setPhIndex((prev) => (prev + 1) % placeholders.length);
      } else {
        setPlaceholder(currentWord.substring(0, charIndex + (isDeleting ? -1 : 1)));
        setCharIndex(charIndex + (isDeleting ? -1 : 1));
      }
    }, !isDeleting && charIndex === currentWord.length ? 2500 : typingSpeed);

    return () => clearTimeout(timeout);
  }, [charIndex, isDeleting, phIndex]);

  const handleSubmit = () => {
    if (prompt.trim() && !isLoading) {
      onSubmit(prompt.trim());
      if (!trial) setPrompt("");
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
      className="flex items-center gap-2 px-2 py-1.5"
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border-default)",
        borderRadius: "20px",
        boxShadow: "var(--shadow-sm), var(--shadow-glow)",
        transition: "all 0.3s ease",
      }}
    >
      <textarea
        ref={textareaRef}
        id="prompt-input"
        aria-label="Your question"
        maxLength={trial ? 300 : 2000}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder + (placeholder ? "|" : "")}
        disabled={isLoading}
        rows={1}
        className="flex-1 resize-none px-4 py-2 text-sm focus:outline-none"
        style={{
          background: "transparent",
          color: "var(--text-primary)",
          minHeight: "36px",
          maxHeight: "120px",
          lineHeight: "1.5",
        }}
      />

      <button
        id="submit-btn"
        aria-label="Start debate"
        onClick={handleSubmit}
        disabled={!prompt.trim() || isLoading}
        className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full cursor-pointer mb-0.5 mr-0.5"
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
          <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        )}
      </button>
    </div>
  );
}
