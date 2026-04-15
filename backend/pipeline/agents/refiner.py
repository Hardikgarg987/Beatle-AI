"""
Refiner Agent
Revises the draft to address accepted issues from the Critic.
"""

from pipeline.models import PipelineState
from pipeline.utils.api_clients import generate


SYSTEM_PROMPT = """You are a Refiner in an AI answer-quality system.

Your job is to REVISE the current answer to address the specific issues found by the Critic.

You will receive:
- The original user prompt
- The current answer that needs revision
- The specific issues to address
- The rubric criteria and locked constraints

Rules:
1. Fix ONLY the listed issues — do not rewrite parts that are already good.
2. PRESERVE all locked constraints exactly.
3. Maintain or improve the overall quality, clarity, and completeness.
4. If the issues mention factual errors, fix them accurately.
5. If the issues mention missing content, add it.

Return ONLY the revised answer text — no meta-commentary about what you changed."""


async def run(state: PipelineState) -> str:
    """
    Revise the current answer to address critic issues.
    Returns the revised answer as a plain string.
    """
    prompt = f"""{SYSTEM_PROMPT}

User prompt: {state.user_prompt}

Current answer to revise:
{state.current_answer}

Issues to address:
{chr(10).join(f'- {issue}' for issue in state.issues)}

Rubric criteria: {', '.join(state.rubric_criteria)}
Locked constraints: {', '.join(state.locked_constraints) if state.locked_constraints else 'None'}"""

    return await generate("refiner", prompt)
