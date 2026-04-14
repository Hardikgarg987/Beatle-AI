"""
Critic Agent
Finds up to 3 specific issues in the current draft.
Model: Gemini Flash (fast analysis, structured issue spotting)
"""

import json
from pipeline.models import PipelineState, CritiqueModel
from pipeline.utils.api_clients import get_critic_client


SYSTEM_PROMPT = """You are a Critic in an AI answer-quality system.

Your job is to find SPECIFIC, ACTIONABLE issues in the current draft answer.

You will receive:
- The original user prompt
- The current draft answer
- A rubric of quality criteria to evaluate against
- Locked constraints that must be preserved

Return a JSON object with exactly these fields:
- issues (list of strings, MAX 3): Specific problems found. Each issue should be concrete and fixable. If the answer is excellent, return an empty list.
- severity (string, one of "minor", "major", "critical"): Overall severity of the issues found.
- suggested_focus (string): The single most important thing to fix in the next revision.

Be rigorous but fair. Focus on substantive issues, not style preferences.
Return ONLY valid JSON, no markdown fences, no explanation."""


async def run(state: PipelineState) -> CritiqueModel:
    """
    Critique the current answer against the rubric.
    Returns a CritiqueModel with issues, severity, and suggested focus.
    """
    client, model = get_critic_client()

    prompt = f"""{SYSTEM_PROMPT}

User prompt: {state.user_prompt}

Current draft answer:
{state.current_answer}

Rubric criteria: {', '.join(state.rubric_criteria)}
Locked constraints: {', '.join(state.locked_constraints) if state.locked_constraints else 'None'}"""

    response = await client.aio.models.generate_content(
        model=model,
        contents=prompt,
    )
    raw_text = response.text.strip()

    # Strip markdown code fences if present
    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = json.loads(raw_text)
    return CritiqueModel(**data)
