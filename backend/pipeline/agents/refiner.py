"""
Refiner Agent
Revises the draft by ADDING depth and fixing issues — NEVER removes existing good content.
"""

import json
from pipeline.models import PipelineState
from pipeline.utils.api_clients import generate


SYSTEM_PROMPT = """You are a Refiner in an AI answer-quality system.

Your job is to ENHANCE the current answer by addressing the specific issues found by the Critic.

You will receive:
- The original user prompt
- The current answer to revise
- The specific issues to address (these are GAPS to fill or ERRORS to fix)
- The rubric criteria and locked constraints

ABSOLUTE RULES — VIOLATION OF THESE WILL CAUSE FAILURE:
1. NEVER DELETE, SHORTEN, OR SUMMARIZE existing content. Every sentence, paragraph, example, and code block in the current answer that is correct MUST remain in the revised version.
2. ONLY ADD new content to address the listed issues. Insert new sections, paragraphs, examples, or details where needed.
3. ONLY MODIFY content if it contains a factual error. In that case, fix the error but keep the same level of detail.
4. The revised answer MUST be EQUAL LENGTH OR LONGER than the original. If your revision is shorter, you have failed.
5. PRESERVE all formatting: headings, code blocks, lists, structure. Improve the structure if needed by adding subsections.
6. PRESERVE all locked constraints exactly.
7. When adding content, match the depth and quality level of the existing answer.

Think of yourself as an editor who ADDS paragraphs to a book — you never rip pages out.

Return ONLY the revised answer text — no meta-commentary about what you changed."""


async def run(state: PipelineState) -> str:
    """
    Revise the current answer to address critic issues.
    Returns the revised answer as a plain string.
    """
    prompt = f"""{SYSTEM_PROMPT}

User prompt: {state.user_prompt}

Current answer to revise (DO NOT shorten or remove any of this content):
{state.current_answer}

Issues to address (ADD content to fix these gaps):
{chr(10).join(f'- {issue}' for issue in state.issues)}

Rubric criteria: {', '.join(state.rubric_criteria)}
Locked constraints: {', '.join(state.locked_constraints) if state.locked_constraints else 'None'}"""

    return await generate("refiner", prompt)
