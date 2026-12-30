"""
Judge Agent
Harsh, calibrated scoring with explicit pass/fail criteria.
"""

import json
from pipeline.models import PipelineState, JudgeModel
from pipeline.utils.api_clients import generate_stream
from pipeline.utils.json_parser import extract_json
from config import PASS_THRESHOLD


SYSTEM_PROMPT = """You are a strict quality judge. You do not give the benefit of the doubt — you verify.

YOUR SCORING PROCESS (follow this exactly):
1. Read the user's original question. List every distinct thing they asked for.
2. Check the answer against each item. If ANY part of the question is unanswered, the maximum possible score is 0.7.
3. For each claim in the answer, check: is reasoning or evidence provided? Unsupported claims reduce the score.
4. Check for internal contradictions. If the answer says X in one place and NOT-X in another, that's a critical flaw.
5. Check all locked constraints. One violation = automatic score below 0.5.
6. Check code examples (if any): Are they complete? Would they actually run? Are there obvious bugs?

SCORING CALIBRATION — BE HARSH:
- 0.9-1.0: EXCEPTIONAL. Every part of the question answered in depth. All claims supported. Code is complete and correct. Constraints respected. No gaps. Reserve this for truly outstanding answers.
- 0.75-0.89: GOOD. Answers the full question with solid depth. Minor gaps may exist but nothing critical is missing. This is a high bar.
- 0.6-0.74: MEDIOCRE. Covers the basics but lacks depth, has unsupported claims, or misses a sub-question. Most "decent" answers land here. Do NOT inflate this to 0.8.
- 0.4-0.59: POOR. Major gaps, significant inaccuracies, or ignores parts of the question.
- 0.0-0.39: FAILING. Fundamentally wrong, off-topic, or dangerously incomplete.

COMMON INFLATION ERRORS — DO NOT MAKE THESE:
- An answer that "covers the topic" but doesn't answer the specific question is NOT 0.8. It's 0.5-0.6.
- An answer with correct info but no depth is NOT 0.75. It's 0.6.
- An answer that answers 2 out of 3 sub-questions is NOT 0.8. It's 0.65 maximum.
- "Pretty good" = 0.65, not 0.8. "Solid" = 0.75, not 0.9. "Excellent" = 0.85, not 0.95.

Return a JSON object:
- score (float, 0.0 to 1.0): Your calibrated score following the rubric above.
- passed (boolean): True ONLY if score >= {pass_threshold}.
- remaining_issues (list of strings): Specific gaps or errors that still exist. Be concrete. Empty list only if score >= 0.9.
- round_improvement (float): (current score - previous score). If round 1, use the score itself.

Return ONLY valid JSON. No markdown. No explanation."""


async def run(state: PipelineState, chunk_callback = None) -> JudgeModel:
    """Score the current answer harshly and fairly."""
    history_block = ""
    if state.conversation_history:
        lines = []
        for turn in state.conversation_history:
            role_label = "User" if turn.role == "user" else "Assistant"
            lines.append(f"{role_label}: {turn.content[:500]}")
        history_block = f"\n\nCONVERSATION HISTORY (verify the answer correctly references prior context):\n" + "\n".join(lines) + "\n"

    from db import trial
    instructions = trial.instructions("judge", SYSTEM_PROMPT)
    prompt = f"""{instructions.replace("{pass_threshold}", str(PASS_THRESHOLD))}{history_block}

USER'S ORIGINAL QUESTION:
{state.user_prompt}

RUBRIC CRITERIA (check each one individually):
{chr(10).join(f'- {c}' for c in state.rubric_criteria)}

LOCKED CONSTRAINTS (any violation = score below 0.5):
{chr(10).join(f'- {c}' for c in state.locked_constraints) if state.locked_constraints else '- None'}

ANSWER TO JUDGE:
{state.current_answer}

Previous score: {state.previous_score}
Current round: {state.round}"""

    raw_text = ""
    async for chunk in generate_stream("judge", prompt, provider_override=state.agent_providers.get("judge")):
        raw_text += chunk
        if chunk_callback:
            await chunk_callback("judge", chunk)

    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = extract_json(raw_text)
    return JudgeModel(**data)
