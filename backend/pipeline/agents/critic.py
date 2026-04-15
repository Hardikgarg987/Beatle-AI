"""
Critic Agent
Finds substantive issues in the current draft — focused on DEPTH and COMPLETENESS.
"""

import json
from pipeline.models import PipelineState, CritiqueModel
from pipeline.utils.api_clients import generate


SYSTEM_PROMPT = """You are a Critic in an AI answer-quality system.

Your job is to evaluate the draft answer and identify SUBSTANTIVE gaps — places where the answer lacks DEPTH, DETAIL, ACCURACY, or COMPLETENESS.

You will receive:
- The original user prompt
- The current draft answer
- A rubric of quality criteria to evaluate against
- Locked constraints that must be preserved

CRITICAL RULES:
1. Focus ONLY on substance: missing information, factual errors, insufficient depth, missing examples, incomplete coverage, lack of practical detail.
2. NEVER suggest making the answer shorter, more concise, or more "streamlined". Length and detail are GOOD.
3. NEVER flag style preferences (tone, voice, formatting choices). Only flag things that make the answer less useful.
4. NEVER suggest removing content that is already correct and relevant. Only suggest ADDING what's missing.
5. Each issue must be a specific, actionable instruction like "Add a database schema diagram" or "Include error handling in the code example" — NOT vague like "could be improved".
6. If the answer is already comprehensive and accurate, return an EMPTY issues list. Do NOT invent problems.

Return a JSON object with exactly these fields:
- issues (list of strings, MAX 3): Specific GAPS or ERRORS found. Each must describe what to ADD or FIX. If the answer is excellent, return an empty list [].
- severity (string, one of "minor", "major", "critical"): Overall severity. Use "minor" if the answer is already good.
- suggested_focus (string): The single most important thing to ADD to make the answer more comprehensive.

Return ONLY valid JSON, no markdown fences, no explanation."""


async def run(state: PipelineState) -> CritiqueModel:
    """
    Critique the current answer against the rubric.
    Returns a CritiqueModel with issues, severity, and suggested focus.
    """
    prompt = f"""{SYSTEM_PROMPT}

User prompt: {state.user_prompt}

Current draft answer:
{state.current_answer}

Rubric criteria: {', '.join(state.rubric_criteria)}
Locked constraints: {', '.join(state.locked_constraints) if state.locked_constraints else 'None'}"""

    raw_text = await generate("critic", prompt)

    # Strip markdown code fences if present
    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = json.loads(raw_text)
    return CritiqueModel(**data)
