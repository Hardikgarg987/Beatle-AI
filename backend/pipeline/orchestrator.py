"""
Orchestrator — Main pipeline loop controller.
Runs up to MAX_ROUNDS of critique-revision, stopping early on pass or diminishing returns.
"""

import asyncio
import json
from pipeline.models import PipelineState, RoundRecord, ConversationTurn
from pipeline.agents import intent_extractor, proposer, critic, refiner, judge
from config import MAX_ROUNDS, MIN_SCORE_DELTA, MAX_HISTORY_TURNS
from db.supabase_client import supabase
from db import trial


class RateLimitError(Exception):
    """Raised when an LLM API call fails due to rate limiting / quota exhaustion."""
    pass


def _is_rate_limit(exc: Exception) -> bool:
    """Check if an exception is a rate-limit / quota error."""
    msg = str(exc).lower()
    return any(kw in msg for kw in ["429", "resource_exhausted", "quota", "rate limit", "rate_limit"])


async def run_pipeline(user_prompt: str, stream_callback, agent_providers: dict[str, str] = None, conversation_history: list[dict] = None, session_id: str | None = None) -> PipelineState:
    """
    Execute the full debate pipeline.

    Args:
        user_prompt: The raw user prompt.
        stream_callback: async callable(event_type, data) for SSE updates.
        agent_providers: Optional provider overrides per agent.
        conversation_history: Optional list of prior conversation turns.

    Returns:
        Final PipelineState with the refined answer.
    """
    # Parse and cap history
    history_turns = []
    if conversation_history:
        for turn in conversation_history[-MAX_HISTORY_TURNS * 2:]:
            history_turns.append(ConversationTurn(role=turn["role"], content=turn["content"]))
    async def chunk_callback(agent: str, chunk: str):
        await stream_callback("chunk", {"agent": agent, "text": chunk})

    # ── Stage 1: Extract intent ──────────────────────────────────────
    await stream_callback("stage", "Extracting intent...")
    try:
        intent = await intent_extractor.run(
            user_prompt,
            provider_override=agent_providers.get("intent_extractor", agent_providers.get("intent")) if agent_providers else None,
            chunk_callback=chunk_callback,
            conversation_history=history_turns
        )
    except Exception as e:
        if _is_rate_limit(e):
            raise RateLimitError("Rate limit hit during intent extraction. Please wait and try again.")
        raise

    state = PipelineState(
        user_prompt=user_prompt,
        task_type=intent.task_type,
        rubric_criteria=intent.rubric_criteria,
        locked_constraints=intent.locked_constraints,
        difficulty=intent.difficulty,
        current_answer="",
        issues=[],
        round=0,
        score=0.0,
        previous_score=0.0,
        passed=False,
        agent_providers=agent_providers or {},
        conversation_history=history_turns,
    )

    # ── Stage 2: Drafting ────────────────────────────────────────────
    await stream_callback("stage", "Drafting...")
    try:
        state.current_answer = await proposer.run(state, chunk_callback=chunk_callback)
    except Exception as e:
        if _is_rate_limit(e):
            raise RateLimitError("Rate limit hit during drafting. Please wait and try again.")
        raise

    # ── Debate loop (max MAX_ROUNDS rounds) ──────────────────────────
    for round_num in range(1, 2 if trial.active.get() else MAX_ROUNDS + 1):
        state.round = round_num

        try:
            # Stage 3: Critique
            await stream_callback("stage", f"Round {round_num}: Critiquing...")
            critique_result = await critic.run(state, chunk_callback=chunk_callback)
            state.issues = critique_result.issues

            # Stage 4: Refine
            await stream_callback("stage", f"Round {round_num}: Refining...")
            state.current_answer = await refiner.run(state, chunk_callback=chunk_callback)

            # Stage 5: Judge
            await stream_callback("stage", f"Round {round_num}: Judging...")
            verdict = await judge.run(state, chunk_callback=chunk_callback)
            state.previous_score = state.score
            state.score = verdict.score
            state.passed = verdict.passed

        except Exception as e:
            if _is_rate_limit(e):
                raise RateLimitError(
                    f"Rate limit hit during round {round_num}. Please wait a moment and try again."
                )
            raise

        # Record this round for audit trail
        state.rounds_history.append(
            RoundRecord(
                round_num=round_num,
                draft=state.current_answer,
                critique=critique_result,
                score=verdict.score,
            )
        )

        # Save round to Supabase
        if supabase is not None and session_id:
            await _save_round(state, round_num, critique_result, session_id)

        # Send round summary via SSE
        await stream_callback("round", {
            "round": round_num,
            "score": verdict.score,
            "passed": verdict.passed,
            "issues": critique_result.issues,
            "severity": critique_result.severity,
            "improvement": verdict.round_improvement,
        })

        # ── Stop conditions ──────────────────────────────────────────
        if state.passed:
            await stream_callback("stage", f"Round {round_num}: Passed ✓")
            break

        delta = state.score - state.previous_score
        if delta < MIN_SCORE_DELTA and round_num > 1:
            await stream_callback("stage", f"Round {round_num}: Diminishing returns, stopping.")
            break

    # ── Done ─────────────────────────────────────────────────────────
    await stream_callback("done", state.model_dump())
    return state


async def _save_round(state: PipelineState, round_num: int, critique_result, session_id: str):
    """Persist round data to Supabase (best-effort)."""
    try:
        await asyncio.to_thread(lambda: supabase.table("rounds").insert({
            "session_id": session_id,
            "round_num": round_num,
            "draft": state.current_answer,
            "critique": json.dumps({
                "issues": critique_result.issues,
                "severity": critique_result.severity,
                "suggested_focus": critique_result.suggested_focus,
            }),
            "score": state.score,
        }).execute())
    except Exception:
        pass  # DB is optional for local dev
