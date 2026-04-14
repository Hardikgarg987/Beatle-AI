"""
Judge Agent
Scores the answer against the rubric and decides pass/fail.
Model: Llama 3.1 70B via Groq (ultra-fast scoring, different model family reduces bias)
"""

import json
from pipeline.models import PipelineState, JudgeModel
from pipeline.utils.api_clients import get_judge_client
from config import PASS_THRESHOLD


SYSTEM_PROMPT = """You are a Judge in an AI answer-quality system.

Your job is to SCORE the current answer against the evaluation rubric.

You will receive:
- The original user prompt
- The current answer to evaluate
- The rubric criteria to score against
- Locked constraints that must be preserved
- The previous round's score (for calculating improvement)

Return a JSON object with exactly these fields:
- score (float, 0.0 to 1.0): Overall quality score. 0.0 = terrible, 1.0 = perfect.
- passed (boolean): True if the answer meets the quality bar (score >= {pass_threshold}).
- remaining_issues (list of strings): Any issues that still need fixing. Empty if passed.
- round_improvement (float): The delta between this score and the previous score. If this is round 1, use the score itself.

Be calibrated:
- 0.0-0.3: Fundamentally wrong or missing the point
- 0.3-0.5: Partially correct but major gaps
- 0.5-0.7: Decent but needs improvement
- 0.7-0.85: Good, minor issues
- 0.85-1.0: Excellent, production-ready

Return ONLY valid JSON, no markdown fences, no explanation."""


async def run(state: PipelineState) -> JudgeModel:
    """
    Score the current answer against the rubric.
    Returns a JudgeModel with score, pass/fail, remaining issues, and improvement delta.
    """
    client, model_name = get_judge_client()

    prompt = f"""{SYSTEM_PROMPT.replace("{pass_threshold}", str(PASS_THRESHOLD))}

User prompt: {state.user_prompt}

Current answer to evaluate:
{state.current_answer}

Rubric criteria: {', '.join(state.rubric_criteria)}
Locked constraints: {', '.join(state.locked_constraints) if state.locked_constraints else 'None'}
Previous score: {state.previous_score}
Current round: {state.round}"""

    response = client.chat.completions.create(
        model=model_name,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
    )

    raw_text = response.choices[0].message.content.strip()

    # Strip markdown code fences if present
    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = json.loads(raw_text)
    return JudgeModel(**data)
