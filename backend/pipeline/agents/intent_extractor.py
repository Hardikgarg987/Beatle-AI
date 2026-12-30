"""
Intent Extractor Agent
Dissects the prompt and builds a HYPER-SPECIFIC evaluation rubric.
The rubric quality determines the quality of the entire pipeline.
"""

import json
from typing import List
from pipeline.models import IntentModel, ConversationTurn
from pipeline.utils.api_clients import generate_stream
from pipeline.utils.json_parser import extract_json


SYSTEM_PROMPT = """You are a ruthlessly precise Intent Extractor. You produce the evaluation rubric that the entire pipeline runs on. If your rubric is vague, every downstream agent fails. If your rubric is specific, every agent knows exactly what to check.

YOUR JOB:
1. Dissect the user's prompt into its core requirements.
2. Build rubric criteria that are SO SPECIFIC that a reviewer could check each one with a yes/no answer.

RUBRIC CRITERIA RULES — THIS IS THE MOST IMPORTANT PART:
- Each criterion must be a CONCRETE, VERIFIABLE checkpoint — not a vague quality adjective.
- BANNED words in rubric criteria: "clear", "good", "thorough", "comprehensive", "well-structured", "useful", "relevant", "appropriate". These are unmeasurable garbage.
- Each criterion must reference SPECIFIC CONTENT that must appear in the answer.

EXAMPLES OF BAD vs GOOD RUBRIC CRITERIA:

Prompt: "Help me plan a marketing strategy for a SaaS product"
BAD: "clarity", "completeness", "actionable advice"
GOOD:
- "Identifies a specific target customer segment with demographics or firmographics"
- "Includes at least one acquisition channel with reasoning for why it fits this product type"
- "Addresses budget allocation with specific dollar ranges or percentage splits"
- "Provides a timeline with milestones achievable within 30 days"
- "Does not use generic platitudes like 'post on social media' without naming specific platforms, content types, and posting cadence"

Prompt: "Explain how a B-tree works"
BAD: "accuracy", "depth", "good explanation"
GOOD:
- "Explains what problem B-trees solve vs simpler data structures like binary search trees"
- "Describes the node structure including keys, children, and the branching factor"
- "Walks through an insertion operation step-by-step including node splitting"
- "Includes a visual or textual diagram of a B-tree before and after an insertion"
- "States the time complexity for search, insert, and delete with brief justification"

Prompt: "Build a REST API for a todo app in Python"
BAD: "working code", "best practices", "error handling"
GOOD:
- "Includes complete, runnable Python code — not pseudocode or snippets with ellipsis"
- "Implements all four CRUD endpoints: create, read, update, delete"
- "Includes request/response examples for at least one endpoint"
- "Handles at least one error case explicitly (e.g., 404 for missing todo)"
- "Specifies the framework used and includes the pip install command"

YOUR OUTPUT FORMAT:
Return a JSON object with exactly these fields:
- task_type (string): One of "explanation", "creative_writing", "code_generation", "analysis", "summarization", "comparison", "problem_solving", "system_design"
- rubric_criteria (list of 4-5 strings): Each is a specific, verifiable checkpoint. Write each as a concrete requirement, not a quality adjective.
- locked_constraints (list of strings): Every hard requirement from the prompt (language, format, length limits, audience, etc). Empty list if none.
- difficulty (string): "easy", "medium", or "hard"

Return ONLY valid JSON. No markdown fences. No explanation."""


async def run(user_prompt: str, provider_override: str = None, chunk_callback = None, conversation_history: List[ConversationTurn] = None) -> IntentModel:
    """Extract intent and build a hyper-specific evaluation rubric."""
    history_block = ""
    if conversation_history:
        lines = []
        for turn in conversation_history:
            role_label = "User" if turn.role == "user" else "Assistant"
            lines.append(f"{role_label}: {turn.content[:500]}")
        history_block = f"\n\nCONVERSATION HISTORY (prior turns for context):\n" + "\n".join(lines) + "\n"

    from db import trial
    instructions = trial.instructions("intent_extractor", SYSTEM_PROMPT)
    prompt = f"""{instructions}{history_block}

USER'S CURRENT PROMPT TO ANALYZE:
{user_prompt}"""

    raw_text = ""
    async for chunk in generate_stream("intent_extractor", prompt, provider_override=provider_override):
        raw_text += chunk
        if chunk_callback:
            await chunk_callback("intent_extractor", chunk)

    if raw_text.startswith("```"):
        lines = raw_text.split("\n")
        raw_text = "\n".join(lines[1:-1])

    data = extract_json(raw_text)
    return IntentModel(**data)
