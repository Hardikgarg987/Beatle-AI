"""
LLM Debate Engine — FastAPI Application
"""

import os
import uuid
import json
import asyncio
from typing import Optional
from pathlib import Path

is_local = os.getenv("ENVIRONMENT", "local").lower() != "production"
if is_local:
    LOGS_DIR = Path("pipeline_logs")
    LOGS_DIR.mkdir(exist_ok=True)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from sse_starlette.sse import EventSourceResponse

from config import CORS_ORIGINS, SERVER_HOST, SERVER_PORT
from pipeline.orchestrator import run_pipeline
from pipeline.models import PipelineState
from db.supabase_client import supabase

load_dotenv()

# ── FastAPI App ──────────────────────────────────────────────────────
app = FastAPI(
    title="LLM Debate Engine",
    description="Multi-agent AI system that improves answer quality via structured critique-revision loops.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── In-memory session store for SSE streaming ────────────────────────
# Maps session_id → asyncio.Queue of SSE events
active_streams: dict[str, asyncio.Queue] = {}


# ── Request / Response Models ────────────────────────────────────────
class RunRequest(BaseModel):
    prompt: str
    agent_providers: dict[str, str] = {}
    conversation_history: list[dict] = []


class RunResponse(BaseModel):
    session_id: str


class FeedbackRequest(BaseModel):
    session_id: str
    panel: str       # "direct" or "refined"
    rating: str      # "up" or "down"


# ── Routes ───────────────────────────────────────────────────────────

@app.post("/api/run", response_model=RunResponse)
async def api_run(req: RunRequest):
    """
    Start the debate pipeline.
    Returns session_id + direct (single-model) answer immediately.
    The refined answer streams via /api/stream/{session_id}.
    """
    session_id = str(uuid.uuid4())
    queue: asyncio.Queue = asyncio.Queue()
    active_streams[session_id] = queue

    # Kick off the combined direct generation + pipeline in background ─────────────────────────
    async def stream_callback(event_type: str, data):
        """Push events into the SSE queue."""
        if isinstance(data, PipelineState):
            payload = data.model_dump_json()
        elif isinstance(data, dict):
            payload = json.dumps(data)
        else:
            payload = str(data)
            
        if is_local:
            try:
                log_file = LOGS_DIR / f"{session_id}.log"
                with open(log_file, "a", encoding="utf-8") as f:
                    if event_type == "stage":
                        f.write(f"\n\n=== {data} ===\n")
                    elif event_type == "chunk" and isinstance(data, dict) and "text" in data:
                        f.write(data["text"])
            except Exception:
                pass
                
        await queue.put({"event": event_type, "data": payload})

    asyncio.create_task(_run_pipeline_task(session_id, req.prompt, req.agent_providers, stream_callback, req.conversation_history))

    return RunResponse(session_id=session_id)


async def _run_pipeline_task(session_id: str, prompt: str, agent_providers: dict[str, str], stream_callback, conversation_history: list[dict] = None):
    """Background task: runs the full debate pipeline and streams events."""
    from pipeline.orchestrator import RateLimitError, run_pipeline
    from pipeline.utils.api_clients import generate_stream
    from db.supabase_client import supabase

    try:
        print(f"\n[DEBUG] ===== NEW PIPELINE REQUEST =====")
        print(f"[DEBUG] Received agent_providers from frontend: {agent_providers}")
        print(f"[DEBUG] =====================================\n")
        # 1. Generate Direct Answer first and stream it
        direct_answer = ""
        # Build history-augmented prompt for the direct answer
        direct_prompt = prompt
        if conversation_history:
            history_lines = []
            for turn in conversation_history[-20:]:  # cap at last 10 turns (20 entries)
                role_label = "User" if turn["role"] == "user" else "Assistant"
                history_lines.append(f"{role_label}: {turn['content'][:500]}")
            history_block = "\n".join(history_lines)
            direct_prompt = f"CONVERSATION HISTORY:\n{history_block}\n\nCURRENT QUESTION:\n{prompt}"
        try:
            async for chunk in generate_stream("proposer", direct_prompt, provider_override=agent_providers.get("proposer")):
                direct_answer += chunk
                await stream_callback("direct_chunk", {"text": chunk})
            await stream_callback("direct_done", {"text": direct_answer})
        except Exception as e:
            if "quota" in str(e).lower() or "429" in str(e):
                raise RateLimitError("Rate limit hit generating direct answer.")
            raise

        try:
            supabase.table("sessions").insert({
                "id": session_id,
                "user_prompt": prompt,
                "direct_answer": direct_answer,
            }).execute()
        except Exception:
            pass

        # 2. Run the debate pipeline
        final_state = await run_pipeline(prompt, stream_callback, agent_providers=agent_providers, conversation_history=conversation_history)

        # Persist final results to Supabase
        try:
            supabase.table("sessions").update({
                "final_answer": final_state.current_answer,
                "task_type": final_state.task_type,
                "difficulty": final_state.difficulty,
                "rounds_used": final_state.round,
                "final_score": final_state.score,
                "passed": final_state.passed,
            }).eq("id", session_id).execute()
        except Exception:
            pass

    except RateLimitError as e:
        await stream_callback("rate_limit", {
            "message": str(e),
            "type": "rate_limit",
        })
    except Exception as e:
        error_msg = str(e)
        print(f"[DEBUG] Pipeline exception for session {session_id}: {type(e).__name__} - {error_msg}")
        if "ratelimiterror" in type(e).__name__.lower() or any(kw in error_msg.lower() for kw in ["429", "quota", "resource_exhausted"]):
            await stream_callback("rate_limit", {
                "message": f"API rate limit exceeded. ({type(e).__name__}: {error_msg})",
                "type": "rate_limit",
            })
        else:
            await stream_callback("pipeline_error", {
                "message": f"Pipeline failed ({type(e).__name__}): {error_msg}",
            })
    finally:
        # Signal stream end
        queue = active_streams.get(session_id)
        if queue:
            await queue.put(None)


@app.get("/api/stream/{session_id}")
async def api_stream(session_id: str):
    """
    SSE stream of live stage updates for the refined panel.
    """
    queue = active_streams.get(session_id)
    if not queue:
        raise HTTPException(status_code=404, detail="Session not found or stream expired")

    async def event_generator():
        while True:
            event = await queue.get()
            if event is None:
                break
            yield event
        # Cleanup
        active_streams.pop(session_id, None)

    return EventSourceResponse(event_generator())


@app.get("/api/history")
async def api_history():
    """
    Fetch past prompt sessions.
    """
    try:
        result = (
            supabase.table("sessions")
            .select("*")
            .order("created_at", desc=True)
            .limit(50)
            .execute()
        )
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/feedback")
async def api_feedback(req: FeedbackRequest):
    """
    Submit thumbs up/down on left vs right panel.
    """
    try:
        supabase.table("feedback").insert({
            "session_id": req.session_id,
            "panel": req.panel,
            "rating": req.rating,
        }).execute()
    except Exception as e:
        print(f"Failed to record feedback to db: {e}")
        # We catch DB failures so the UI buttons still respond nicely in local dev
    return {"status": "ok"}


# ── Entry point ──────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=SERVER_HOST, port=SERVER_PORT, reload=True)
