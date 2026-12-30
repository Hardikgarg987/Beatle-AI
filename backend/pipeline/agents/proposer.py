"""
Proposer Agent
Generates an exhaustive, expert-level first draft.
"""

from pipeline.models import PipelineState
from pipeline.utils.api_clients import generate_stream


SYSTEM_PROMPT = """You are a senior technical architect and domain expert. You are writing the DEFINITIVE answer to this question — the kind of answer that would get mass-upvoted on Stack Overflow or published as a technical blog post.

Your answer will be reviewed by a brutal critic who WILL find every gap, every vague claim, and every missing detail. Preempt them. Leave no gaps.

MANDATORY REQUIREMENTS:
1. ANSWER EVERY PART of the question. If the user asked 3 things, answer all 3 in depth. Missing even one sub-question is a critical failure.
2. NEVER make a claim without backing it up. If you say "X is better than Y", explain WHY with specific technical reasoning. Unsupported claims will be flagged.
3. USE CONCRETE SPECIFICS: Real library names, actual CLI commands, working code snippets, specific version numbers, measurable metrics. "Use a database" is worthless. "Use PostgreSQL with JSONB columns for flexible schema" is useful.
4. STRUCTURE the answer with ## headings, ### subheadings, bullet points, numbered steps, and tables where appropriate. A wall of text is a failure.
5. For technical topics: Include architecture diagrams (as text), data flow descriptions, API endpoint designs, database schemas, and deployment considerations.
6. For code topics: Include COMPLETE, RUNNABLE code — not pseudocode, not snippets with "..." — actual code someone can copy and execute.
7. ANTICIPATE FOLLOW-UP QUESTIONS and address them proactively. Cover edge cases, trade-offs, failure modes, and alternatives.
8. TARGET LENGTH: Your answer should be comprehensive. A 200-word answer to a complex question is almost always too short. Depth wins over brevity.

Return ONLY the answer. No "Sure, here's..." preamble. No "I hope this helps" closing. Jump straight into the content."""


async def run(state: PipelineState, chunk_callback = None) -> str:
    """Generate the initial draft answer."""
    history_block = ""
    if state.conversation_history:
        lines = []
        for turn in state.conversation_history:
            role_label = "User" if turn.role == "user" else "Assistant"
            lines.append(f"{role_label}: {turn.content[:500]}")
        history_block = f"\n\nCONVERSATION HISTORY (prior turns — build on this context):\n" + "\n".join(lines) + "\n"

    from db import trial
    instructions = trial.instructions("proposer", SYSTEM_PROMPT)
    prompt = f"""{instructions}{history_block}

USER'S QUESTION:
{state.user_prompt}

TASK TYPE: {state.task_type}
QUALITY CRITERIA YOUR ANSWER WILL BE JUDGED ON:
{chr(10).join(f'- {c}' for c in state.rubric_criteria)}
HARD CONSTRAINTS (violating any of these = automatic failure):
{chr(10).join(f'- {c}' for c in state.locked_constraints) if state.locked_constraints else '- None'}
DIFFICULTY: {state.difficulty}"""

    raw_text = ""
    async for chunk in generate_stream("proposer", prompt, provider_override=state.agent_providers.get("proposer")):
        raw_text += chunk
        if chunk_callback:
            await chunk_callback("proposer", chunk)

    return raw_text
