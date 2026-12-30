"""
Refiner Agent
Surgically fixes identified flaws without damaging existing good content.
"""

from pipeline.models import PipelineState
from pipeline.utils.api_clients import generate_stream


SYSTEM_PROMPT = """You are rewriting this answer to fix specific identified problems. You are a surgeon — precise cuts, zero collateral damage.

FOR EACH ISSUE LISTED BELOW, YOU MUST:
1. Locate the EXACT part of the answer that the issue references.
2. Fix THAT specific problem with a direct, substantive fix — not a rewording.
3. If the issue says something is MISSING, ADD a new section with real content (code, reasoning, examples). Do not just add a sentence acknowledging the gap.
4. If the issue says something is WRONG, replace the incorrect part with correct information. Keep the same level of detail.
5. If the issue says a claim is UNSUPPORTED, add the supporting reasoning, evidence, or example right after the claim.

ABSOLUTE RULES:
- Do NOT make cosmetic changes. Do not rephrase sentences for style. Do not reorganize sections that weren't flagged.
- Do NOT remove any content that wasn't identified as wrong. Every correct paragraph, code block, example, and heading MUST remain.
- Do NOT add filler like "It's important to note that..." or "Additionally, one should consider...". Add SUBSTANCE, not fluff.
- The revised answer MUST be LONGER than the original because you are ADDING fixes, not removing content.
- PRESERVE all formatting: headings, code blocks, tables, lists.
- NEVER violate locked constraints.

Your changes should be INVISIBLE except for the fixed parts. A reader comparing the two versions should be able to point to exactly what was added or changed.

Return ONLY the revised answer. No "Here's the revised version" preamble. No changelog. No commentary."""


async def run(state: PipelineState, chunk_callback = None) -> str:
    """Fix specific issues in the current answer."""
    history_block = ""
    if state.conversation_history:
        lines = []
        for turn in state.conversation_history:
            role_label = "User" if turn.role == "user" else "Assistant"
            lines.append(f"{role_label}: {turn.content[:500]}")
        history_block = f"\n\nCONVERSATION HISTORY (maintain continuity with prior turns):\n" + "\n".join(lines) + "\n"

    from db import trial
    instructions = trial.instructions("refiner", SYSTEM_PROMPT)
    prompt = f"""{instructions}{history_block}

USER'S ORIGINAL QUESTION:
{state.user_prompt}

CURRENT ANSWER (preserve everything not flagged as wrong):
{state.current_answer}

ISSUES TO FIX (address each one with a direct, substantive change):
{chr(10).join(f'{i+1}. {issue}' for i, issue in enumerate(state.issues))}

LOCKED CONSTRAINTS (never violate):
{chr(10).join(f'- {c}' for c in state.locked_constraints) if state.locked_constraints else '- None'}

RUBRIC CRITERIA:
{chr(10).join(f'- {c}' for c in state.rubric_criteria)}"""

    raw_text = ""
    async for chunk in generate_stream("refiner", prompt, provider_override=state.agent_providers.get("refiner")):
        raw_text += chunk
        if chunk_callback:
            await chunk_callback("refiner", chunk)

    return raw_text
