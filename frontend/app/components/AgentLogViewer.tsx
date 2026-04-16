"use client";

import { useEffect, useRef } from "react";

interface AgentLogViewerProps {
  activeAgentId: string | null;
  streamText: string;
}

export default function AgentLogViewer({ activeAgentId, streamText }: AgentLogViewerProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom as text streams
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [streamText]);

  if (!activeAgentId) return null;

  return (
    <div className="w-full animate-fade-in-up" style={{ padding: "0 1.5rem", marginTop: "-10px", marginBottom: "1rem" }}>
      <div
        className="mx-auto flex flex-col"
        style={{
          maxWidth: "720px",
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "12px",
          height: "300px",  // Taller so users can actually read the raw JSON
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div 
          className="flex items-center px-4 py-2" 
          style={{ background: "rgba(0,0,0,0.2)", borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: "var(--red)" }}></div>
            <div className="w-2 h-2 rounded-full" style={{ background: "var(--yellow)" }}></div>
            <div className="w-2 h-2 rounded-full" style={{ background: "var(--green)" }}></div>
          </div>
          <span className="ml-3 text-[10px] font-mono uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            {activeAgentId} raw log
          </span>
          <div className="ml-auto flex items-center">
             <div
               className="w-1.5 h-1.5 rounded-full"
               style={{
                 background: "var(--accent)",
                 animation: "pulse-glow 1s ease-in-out infinite",
               }}
             />
          </div>
        </div>
        
        {/* Body */}
        <div 
          ref={scrollRef}
          className="p-4 flex-1 overflow-y-auto"
          style={{ 
            fontFamily: "monospace", 
            fontSize: "11px", 
            lineHeight: "1.6", 
            color: "var(--text-secondary)",
            whiteSpace: "pre-wrap"
          }}
        >
          {streamText || <span style={{ opacity: 0.5 }}>No logs available for {activeAgentId}...</span>}
        </div>
      </div>
    </div>
  );
}
