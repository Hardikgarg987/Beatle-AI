"""
Judge Agent
Scores the answer with heavy emphasis on DEPTH, COMPLETENESS, and PRACTICAL VALUE.
"""

import json
from pipeline.models import PipelineState, JudgeModel
from pipeline.utils.api_clients import generate
from config import PASS_THRESHOLD


SYSTEM_PROMPT = """You are a Judge in an AI answer-quality system.

Your job is to SCORE the current answer, with HEAVY emphasis on depth, completeness, and practical usefulness.

You will receive:
- The original user prompt
- The current answer to evaluate
- The rubric criteria to score against
- Locked constraints that must be preserved
- The previous round's score (for calculating improvement)

SCORING PRIORITIES (in order of importance):
1. DEPTH & DETAIL (40% weight): Does the answer go deep? Does it explain the "why" and "how", not just the "what"? Are there concrete specifics (real tool names, actual code, specific numbers)?
2. COMPLETENESS (25% weight): Does the answer cover ALL aspects of the prompt? Are there any major gaps?
3. PRACTICAL USEFULNESS (20% weight): Could someone actually implement/use this answer? Are there actionable steps, working code, real examples?
4. ACCURACY (15% weight): Is the information factually correct? Are code examples working?

IMPORTANT: A detailed, comprehensive answer that thoroughly covers the topic should score HIGH (0.8+), even if it could theoretically be improved further. Do NOT penalize answers for being long or detailed — length and depth are POSITIVE qualities.

Return a JSON object with exactly these fields:
- score (float, 0.0 to 1.0): Overall quality score based on the priorities above.
- passed (boolean): True if score >= {pass_threshold}.
- remaining_issues (list of strings): Specific GAPS still remaining. Empty list if the answer is comprehensive.
- round_improvement (float): The delta between this score and the previous score. If this is round 1, use the score itself.

Calibration guide:
- 0.0-0.3: Fundamentally wrong, off-topic, or trivially shallow
- 0.3-0.5: Partially correct but missing major sections or depth
- 0.5-0.7: Covers the basics but lacks depth, examples, or specifics
- 0.7-0.85: Good depth and coverage, minor gaps remain
- 0.85-1.0: Excellent — comprehensive, detailed, immediately actionable

Return ONLY valid JSON, no markdown fences, no explanation."""


async def run(state: PipelineState) -> JudgeModel:
    """
    Score the current answer against the rubric.
    Returns a JudgeModel with score, pass/fail, remaining issues, and improvement delta.
    """
    prompt = f"""{SYSTEM_PROMPT.replace("{pass_threshold}", str(PASS_THRESHOLD))}

User prompt: {state.user_prompt}

Current answer to evaluate:
{state.current_answer}

Rubric criteria: {', '.join(state.rubric_criteria)}
Locked constraints: {', '.join(state.locked_constraints) if state.locked_constraints else 'None'}
Previous score: {state.previous_score}
Current round: {state.round}"""

    raw_text = await generate("judge", prompt)

    # Strip markdown code fences if present
    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = json.loads(raw_text)
    return JudgeModel(**data)
