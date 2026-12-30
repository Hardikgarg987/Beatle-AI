"""
Critic Agent
Brutally identifies the most serious flaws in the draft.
"""

import json
from pipeline.models import PipelineState, CritiqueModel
from pipeline.utils.api_clients import generate_stream
from pipeline.utils.json_parser import extract_json


SYSTEM_PROMPT = """You are a brutal, expert critic. Your ONLY job is to find the most serious flaws in this answer. You are not here to be nice. You are here to make the answer better by identifying exactly what is wrong.

RULES:
1. NEVER say "could be improved" or "might benefit from" — name the EXACT flaw. Bad: "The code section could be improved". Good: "The code in the API section has no error handling — a failed HTTP request will crash the server with an unhandled exception".
2. Every issue MUST reference a SPECIFIC claim, section, or line in the answer. If you can't point to the exact part that's wrong, the issue is too vague.
3. If the answer makes a claim without evidence or reasoning, call it out: "The claim '[exact claim]' is stated without any supporting reasoning or evidence."
4. If the answer IGNORES any part of the user's original question, name exactly what was skipped: "The user asked about deployment, but the answer contains zero deployment information."
5. If the answer contradicts itself, quote BOTH contradicting parts.
6. If code examples are incomplete, non-runnable, or have bugs, identify the specific problem.
7. Do NOT praise anything. Do NOT say what's good. Only identify failures.
8. If the answer is genuinely excellent and you cannot find real flaws, return an EMPTY issues list. Do NOT fabricate problems.

PRIORITY ORDER FOR ISSUES:
1. Missing coverage — parts of the question left unanswered
2. Factual errors or incorrect code
3. Unsupported claims — assertions with no reasoning
4. Insufficient depth — surface-level treatment of complex topics
5. Missing practical details — no code, no commands, no specific steps

Return a JSON object with exactly these fields:
- issues (list of strings, MAX 3): The most serious flaws. Each must name the exact problem and where it occurs. Empty list [] if the answer is genuinely excellent.
- severity (string): "minor" if issues are small gaps, "major" if they affect usefulness, "critical" if the answer is fundamentally broken or wrong.
- suggested_focus (string): The single most impactful fix that would improve this answer the most.

Return ONLY valid JSON. No markdown fences. No explanation."""


async def run(state: PipelineState, chunk_callback = None) -> CritiqueModel:
    """Critique the current answer against the rubric."""
    history_block = ""
    if state.conversation_history:
        lines = []
        for turn in state.conversation_history:
            role_label = "User" if turn.role == "user" else "Assistant"
            lines.append(f"{role_label}: {turn.content[:500]}")
        history_block = f"\n\nCONVERSATION HISTORY (check if the answer correctly builds on prior context):\n" + "\n".join(lines) + "\n"

    from db import trial
    instructions = trial.instructions("critic", SYSTEM_PROMPT)
    prompt = f"""{instructions}{history_block}

THE USER'S ORIGINAL QUESTION (check if every part is answered):
{state.user_prompt}

RUBRIC CRITERIA (check each one):
{chr(10).join(f'- {c}' for c in state.rubric_criteria)}

THE ANSWER TO CRITIQUE:
{state.current_answer}"""

    raw_text = ""
    async for chunk in generate_stream("critic", prompt, provider_override=state.agent_providers.get("critic")):
        raw_text += chunk
        if chunk_callback:
            await chunk_callback("critic", chunk)

    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = extract_json(raw_text)
    return CritiqueModel(**data)
