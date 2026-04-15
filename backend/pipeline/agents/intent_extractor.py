"""
Intent Extractor Agent
Understands what the user wants and sets the evaluation rubric.
"""

import json
from pipeline.models import IntentModel
from pipeline.utils.api_clients import generate


SYSTEM_PROMPT = """You are an Intent Extractor for an AI answer-quality system.

Given a user prompt, you must analyze it and return a JSON object with exactly these fields:
- task_type (string): The category of task, e.g. "explanation", "creative_writing", "code_generation", "analysis", "summarization", "comparison", "problem_solving"
- rubric_criteria (list of strings, max 5): Specific quality criteria to evaluate the answer against. Examples: "factual accuracy", "completeness", "clarity", "code correctness", "practical applicability"
- locked_constraints (list of strings): Any hard constraints from the user prompt that must NEVER be dropped or summarized. Examples: specific formats requested, word limits, language requirements.
- difficulty (string, one of "easy", "medium", "hard"): How complex this prompt is to answer well.

Return ONLY valid JSON, no markdown fences, no explanation."""


async def run(user_prompt: str) -> IntentModel:
    """
    Extract intent from the user's raw prompt.
    Returns an IntentModel with task_type, rubric, constraints, and difficulty.
    """
    prompt = f"{SYSTEM_PROMPT}\n\nUser prompt:\n{user_prompt}"
    raw_text = await generate("intent_extractor", prompt)

    # Strip markdown code fences if present
    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = json.loads(raw_text)
    return IntentModel(**data)
