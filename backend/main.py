"""
LLM Debate Engine — FastAPI Application
"""

import os
import uuid
import json
import asyncio
import logging
import secrets

from collections import deque
from dataclasses import dataclass, field
from time import monotonic, time
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Request, Depends
from fastapi.responses import JSONResponse
from pydantic import ConfigDict, Field, field_validator
from pipeline.utils import api_clients


from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from config import CORS_ORIGINS, SERVER_HOST, SERVER_PORT
from pipeline.orchestrator import run_pipeline
from db.supabase_client import supabase
from db import trial


# ── FastAPI App ──────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app):
    # A private operator may opt in to one short, fixed smoke run on startup.
    deadline = os.getenv("BEATLE_CHECK_UNTIL", "")
    task = None
    if (os.getenv("SPACE_ID", "").lower() == "hardikgarg987/beatle-api"
            and deadline.isdecimal() and 0 < int(deadline) - time() <= 600
            and supabase is None and not os.getenv("BEATLE_INVITE_HASHES")):
        task = asyncio.create_task(private_check(deadline))
    try:
        yield
    finally:
        if task:
            task.cancel()
        for key in list(active_streams):
            discard(key)


app = FastAPI(
    lifespan=lifespan,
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

logger = logging.getLogger("beatle")
RUN_SECONDS = 180
CONNECT_SECONDS = 20
MAX_BODY = 32768
starts = deque()
owners = {}


class BodyLimit:
    """Bound the body before JSON decoding, including chunked requests."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        body = bytearray()
        while True:
            msg = await receive()
            if msg["type"] == "http.disconnect":
                return
            body.extend(msg["body"])
            if len(body) > MAX_BODY:
                return await JSONResponse({"detail": "Request too large"}, 413)(scope, receive, send)
            if not msg.get("more_body"):
                break

        async def replay():
            return {"type": "http.request", "body": bytes(body), "more_body": False}
        await self.app(scope, replay, send)


app.add_middleware(BodyLimit)


def visitor(request: Request):
    token = os.getenv("BEATLE_PROXY_TOKEN", "")
    if len(token) < 32:
        if request.client and request.client.host in ("127.0.0.1", "::1") and not os.getenv("SPACE_ID"):
            return "local"
        raise HTTPException(503, "Private proxy is not configured")
    if not secrets.compare_digest(request.headers.get("x-beatle-token", "").encode(), token.encode()):
        raise HTTPException(403, "Access denied")
    return request.headers.get("x-beatle-visitor", "private")[:80]


@app.get("/health")
async def health():
    return {"status": "ready", "version": "7.2B", "check": check_result}


@dataclass
class Session:
    owner: str
    queue: asyncio.Queue = field(default_factory=lambda: asyncio.Queue(maxsize=128))
    attached: bool = False
    task: asyncio.Task | None = None
    expiry: asyncio.TimerHandle | None = None


active_streams: dict[str, Session] = {}


def discard(key):
    item = active_streams.pop(key, None)
    if item:
        if item.expiry:
            item.expiry.cancel()
        if item.task and not item.task.done():
            item.task.cancel()


class Turn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1000)


class RunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    prompt: str = Field(min_length=1, max_length=2000)
    agent_providers: dict[Literal["intent", "intent_extractor", "proposer", "critic", "refiner", "judge"],
                          Literal["gemini", "groq", "ollama"]] = Field(default_factory=dict)
    conversation_history: list[Turn] = Field(default_factory=list, max_length=20)

    @field_validator("conversation_history")
    @classmethod
    def bound_history(cls, turns):
        if sum(len(t.content) for t in turns) > 8000:
            raise ValueError("History too long")
        return turns


class RunResponse(BaseModel):
    session_id: str


class FeedbackRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: uuid.UUID
    panel: Literal["direct", "refined"]
    rating: Literal["up", "down"]


@app.post("/api/run", response_model=RunResponse)
async def api_run(req: RunRequest, owner: str = Depends(visitor),
                  invitation: str = Header(default="", alias="X-Beatle-Invite")):
    limited = trial.enabled() and not api_clients.check_providers.get()
    if limited:
        if supabase is not None or "groq" not in api_clients.available():
            raise HTTPException(503, "Trial unavailable")
        if len(req.prompt) > 300 or req.conversation_history:
            raise HTTPException(422, "One short prompt only")
        if active_streams:
            raise HTTPException(429, "Trial busy", headers={"Retry-After": "30"})
    if not api_clients.available():
        raise HTTPException(503, "No enabled provider is configured")
    now = monotonic()
    while starts and now - starts[0][0] >= 3600:
        starts.popleft()
    for key, (_, end) in list(owners.items()):
        if end <= now:
            owners.pop(key)
    if len(active_streams) >= 2 or len(starts) >= 12 or sum(w == owner for _, w in starts) >= 3:
        raise HTTPException(429, "Run limit reached. Try again later.")
    if limited:
        await trial.admit(invitation, owner)
    starts.append((now, owner))
    session_id = str(uuid.uuid4())
    item = active_streams[session_id] = Session(owner)
    owners[session_id] = (owner, now + 3600)
    item.expiry = asyncio.get_running_loop().call_later(CONNECT_SECONDS, discard, session_id)

    async def emit(event_type, data):
        if event_type == "done":
            data = {**data, "providers_used": api_clients.used.get()}
        payload = json.dumps(data) if isinstance(data, dict) else str(data)
        await item.queue.put({"event": event_type, "data": payload})

    async def produce():
        trial.active.set(limited)
        if limited:
            api_clients.budget.set(api_clients.TrialBudget())
        api_clients.calls.set([])
        api_clients.used.set({})
        try:
            async with asyncio.timeout(RUN_SECONDS):
                await _run_pipeline_task(session_id, req.prompt, {} if limited else req.agent_providers, emit,
                                         [t.model_dump() for t in req.conversation_history])
        except TimeoutError:
            while not item.queue.empty():
                item.queue.get_nowait()
            await emit("pipeline_error", {"message": "Debate timed out."})
        finally:
            if session_id in active_streams:
                await item.queue.put(None)
                if item.attached:
                    item.expiry = asyncio.get_running_loop().call_later(30, discard, session_id)

    item.task = asyncio.create_task(produce())
    return RunResponse(session_id=session_id)


async def _run_pipeline_task(session_id: str, prompt: str, agent_providers: dict[str, str], stream_callback, conversation_history: list[dict] = None):
    """Background task: runs the full debate pipeline and streams events."""
    from pipeline.orchestrator import RateLimitError, run_pipeline
    from pipeline.utils.api_clients import generate_stream

    try:
        # 1. Generate Direct Answer first and stream it
        direct_answer = ""
        # Build history-augmented prompt for the direct answer
        direct_prompt = "Answer briefly in under 100 words.\n" + prompt if trial.active.get() else prompt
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

        if supabase is not None:
            try:
                await asyncio.to_thread(lambda: supabase.table("sessions").insert({
                    "id": session_id,
                    "user_prompt": prompt,
                    "direct_answer": direct_answer,
                }).execute())
            except Exception:
                logger.warning("Session insert failed")

        # 2. Run the debate pipeline
        final_state = await run_pipeline(
            prompt, stream_callback, agent_providers=agent_providers,
            conversation_history=conversation_history, session_id=session_id,
        )

        # Persist final results to Supabase
        if supabase is not None:
            try:
                await asyncio.to_thread(lambda: supabase.table("sessions").update({
                    "final_answer": final_state.current_answer,
                    "task_type": final_state.task_type,
                    "difficulty": final_state.difficulty,
                    "rounds_used": final_state.round,
                    "final_score": final_state.score,
                    "passed": final_state.passed,
                }).eq("id", session_id).execute())
            except Exception:
                logger.warning("Session update failed")

    except (RateLimitError, api_clients.BudgetExceeded):
        await stream_callback("rate_limit", {
            "message": "Provider limit reached. Please try again later.",
            "type": "rate_limit",
        })
    except Exception as e:
        error_msg = str(e)
        logger.warning("Pipeline request failed")
        if "ratelimiterror" in type(e).__name__.lower() or any(kw in error_msg.lower() for kw in ["429", "quota", "resource_exhausted"]):
            await stream_callback("rate_limit", {
                "message": "Provider limit reached. Please try again later.",
                "type": "rate_limit",
            })
        else:
            await stream_callback("pipeline_error", {
                "message": "The pipeline could not finish. Please try again.",
            })


@app.get("/api/stream/{session_id}")
async def api_stream(session_id: str, owner: str = Depends(visitor)):
    item = active_streams.get(session_id)
    if not item or item.owner != owner:
        raise HTTPException(404, "Stream unavailable")
    if item.attached:
        raise HTTPException(409, "Stream already subscribed")
    item.attached = True
    item.expiry.cancel()
    item.expiry = asyncio.get_running_loop().call_later(RUN_SECONDS + 30, discard, session_id)

    async def event_generator():
        try:
            while (event := await item.queue.get()) is not None:
                yield event
        finally:
            discard(session_id)

    return EventSourceResponse(event_generator(), send_timeout=20)


@app.delete("/api/stream/{session_id}")
async def cancel(session_id: str, owner: str = Depends(visitor)):
    item = active_streams.get(session_id)
    if not item or item.owner != owner:
        raise HTTPException(404, "Stream unavailable")
    discard(session_id)
    while not item.queue.empty():
        item.queue.get_nowait()
    item.queue.put_nowait(None)
    return {"status": "cancelled"}


@app.get("/api/history", include_in_schema=False)
async def api_history(authorization: str = Header(default="")):
    """Operator-only history. Never forward this token to the browser."""
    token = os.getenv("BEATLE_HISTORY_TOKEN", "")
    if supabase is None or len(token) < 32:
        raise HTTPException(status_code=404, detail="History disabled")
    if not secrets.compare_digest(authorization.encode(), ("Bearer " + token).encode()):
        raise HTTPException(status_code=403, detail="Access denied")
    try:
        result = await asyncio.to_thread(lambda:
            supabase.table("sessions")
            .select("*")
            .order("created_at", desc=True)
            .limit(50)
            .execute()
        )
        return result.data
    except Exception as e:
        raise HTTPException(status_code=503, detail="History unavailable") from None


@app.post("/api/feedback")
async def api_feedback(req: FeedbackRequest, owner: str = Depends(visitor)):
    """
    Submit thumbs up/down on left vs right panel.
    """
    if supabase is None:
        raise HTTPException(status_code=503, detail="Feedback storage disabled")
    entry = owners.get(str(req.session_id))
    if not entry or entry[0] != owner or entry[1] <= monotonic():
        raise HTTPException(404, "Session unavailable")
    try:
        await asyncio.to_thread(lambda: supabase.table("feedback").insert({
            "session_id": str(req.session_id),
            "panel": req.panel,
            "rating": req.rating,
        }).execute())
    except Exception:
        raise HTTPException(status_code=503, detail="Feedback unavailable") from None
    return {"status": "ok"}


check_result = {}


async def private_check(deadline):
    """Real agents and stream, synthetic data only. Never return text or credentials."""
    check_result.update(id=deadline, status="running")
    token = api_clients.check_providers.set(("gemini", "groq"))
    try:
        if not api_clients.available():
            check_result.update(status="no_keys")
            return
        result = await api_run(RunRequest(
            prompt="Give one sentence explaining how a rainbow forms, under 25 words."
        ), "operator-check")
        stream = await api_stream(result.session_id, "operator-check")
        direct = False
        async for event in stream.body_iterator:
            name = event["event"]
            if name == "direct_done":
                direct = bool(json.loads(event["data"]).get("text"))
            elif name == "done":
                state = json.loads(event["data"])
                complete = direct and bool(state["current_answer"]) and state["round"] >= 1
                check_result.update(status="passed" if complete else "incomplete",
                                    providers=sorted(set(state["providers_used"].values())),
                                    rounds=state["round"])
            elif name in ("rate_limit", "pipeline_error"):
                check_result.update(status=name)
    except Exception:
        check_result.update(status="failed")
    finally:
        api_clients.check_providers.reset(token)


# ── Entry point ──────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=SERVER_HOST, port=SERVER_PORT, reload=True)
