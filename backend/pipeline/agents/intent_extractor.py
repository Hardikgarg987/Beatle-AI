"""
Intent Extractor Agent
Classifies the prompt and builds a strict evaluation rubric.
"""

import json
from pipeline.models import IntentModel
from pipeline.utils.api_clients import generate


SYSTEM_PROMPT = """You are a ruthlessly precise Intent Extractor. Your job is to dissect the user's prompt and produce a strict evaluation framework.

Rules:
- Identify the EXACT task type. Do not guess. If it's code, say "code_generation". If it's analysis, say "analysis". Be specific.
- Extract EVERY sub-question and requirement buried in the prompt. Users often ask multiple things in one sentence — catch all of them.
- Build rubric criteria that are MEASURABLE and VERIFIABLE, not vague. Bad: "good quality". Good: "includes working code with error handling". Bad: "clear explanation". Good: "explains the WHY behind each architectural decision".
- Locked constraints are NON-NEGOTIABLE requirements from the prompt. If the user says "in Python", that's locked. If they say "under 100 lines", that's locked. If they say "for beginners", that's locked. Miss one and the entire pipeline fails.
- Difficulty must reflect how many distinct knowledge areas are needed. A simple fact lookup is "easy". A system design question touching frontend, backend, database, and deployment is "hard".

Return a JSON object with exactly these fields:
- task_type (string): One of "explanation", "creative_writing", "code_generation", "analysis", "summarization", "comparison", "problem_solving", "system_design"
- rubric_criteria (list of strings, 3-5 items): Each criterion must be specific and testable. Write them as pass/fail checks, e.g., "Includes a database schema with table relationships"
- locked_constraints (list of strings): Every hard requirement from the prompt. If none, empty list.
- difficulty (string): "easy", "medium", or "hard"

Return ONLY valid JSON. No markdown fences. No explanation. No commentary."""


async def run(user_prompt: str) -> IntentModel:
    """Extract intent from the user's raw prompt."""
    prompt = f"""{SYSTEM_PROMPT}

User prompt to analyze:
{user_prompt}"""

    raw_text = await generate("intent_extractor", prompt)

    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = json.loads(raw_text)
    return IntentModel(**data)
