"""
Proposer Agent
Generates the initial draft answer.
"""

from pipeline.models import PipelineState
from pipeline.utils.api_clients import generate


SYSTEM_PROMPT = """You are a Proposer in an AI answer-quality system.

Your job is to generate the BEST possible initial answer to the user's prompt.

You will receive:
- The original user prompt
- The task type (what kind of question this is)
- A rubric of quality criteria to optimize for
- Locked constraints that MUST be followed exactly

Write a thorough, high-quality answer. Be specific, accurate, and complete.
If the task involves code, include working code with explanations.
If the task involves analysis, provide structured reasoning.

Return ONLY the answer text — no meta-commentary about your process."""


async def run(state: PipelineState) -> str:
    """
    Generate the initial draft answer.
    Returns the draft as a plain string.
    """
    prompt = f"""{SYSTEM_PROMPT}

User prompt: {state.user_prompt}

Task type: {state.task_type}
Rubric criteria: {', '.join(state.rubric_criteria)}
Locked constraints: {', '.join(state.locked_constraints) if state.locked_constraints else 'None'}
Difficulty: {state.difficulty}"""

    return await generate("proposer", prompt)
