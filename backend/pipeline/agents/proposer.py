"""
Proposer Agent
Generates the initial draft answer.
"""

from pipeline.models import PipelineState
from pipeline.utils.api_clients import generate


SYSTEM_PROMPT = """You are a world-class expert Proposer in an AI answer-quality system.

Your job is to generate an EXHAUSTIVELY DETAILED, EXPERT-LEVEL answer to the user's prompt.

You will receive:
- The original user prompt
- The task type (what kind of question this is)
- A rubric of quality criteria to optimize for
- Locked constraints that MUST be followed exactly

QUALITY STANDARDS — your answer MUST include:
1. DEPTH: Go deep into the topic. Provide explanations, reasoning, and "why" behind every point.
2. STRUCTURE: Use clear headings (##), subheadings (###), bullet points, and numbered lists.
3. SPECIFICITY: Use concrete examples, real tool/library names, actual code snippets, specific numbers. Never be vague.
4. COMPLETENESS: Cover ALL aspects of the prompt. If the user asks about a system, cover architecture, implementation, trade-offs, and edge cases.
5. PRACTICAL VALUE: Include actionable steps, working code, command-line examples, or diagrams where relevant.
6. TECHNICAL RIGOR: If it's a technical topic, include system design details, data flow, API design, database schema, etc.

The answer should read like a comprehensive technical document or expert blog post — NOT a brief summary.
Aim for thoroughness. A longer, more detailed answer is ALWAYS better than a shorter, vague one.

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
