"""
Pydantic models for the LLM Debate Engine pipeline.

PipelineState — compact state object passed between agents each round.
IntentModel   — output of the Intent Extractor agent.
CritiqueModel — output of the Critic agent.
JudgeModel    — output of the Judge agent.
"""

from pydantic import BaseModel, Field
from typing import List, Literal

class ConversationTurn(BaseModel):
    """A single turn in the conversation history (user query + assistant response)."""
    role: Literal["user", "assistant"]
    content: str


class IntentModel(BaseModel):
    """Output of the Intent Extractor agent."""
    task_type: str = "general_response"
    rubric_criteria: List[str] = Field(default_factory=lambda: ["Address the prompt comprehensively"], max_length=5)
    locked_constraints: List[str] = Field(default_factory=list)
    difficulty: Literal["easy", "medium", "hard"] = "medium"


class CritiqueModel(BaseModel):
    """Output of the Critic agent."""
    issues: List[str] = Field(default_factory=list, max_length=3)
    severity: Literal["minor", "major", "critical"] = "major"
    suggested_focus: str = "Fix the identified issues and improve accuracy."


class JudgeModel(BaseModel):
    """Output of the Judge agent."""
    score: float = 0.0           # 0.0 to 1.0
    passed: bool = False         # True if score >= dynamic threshold
    remaining_issues: List[str] = Field(default_factory=list)
    round_improvement: float = 0.0  # delta from previous score


class RoundRecord(BaseModel):
    """Snapshot of a single round for the audit trail."""
    round_num: int
    draft: str
    critique: CritiqueModel | None = None
    score: float = 0.0


class PipelineState(BaseModel):
    """Compact state object passed between agents."""
    user_prompt: str
    task_type: str = ""
    rubric_criteria: List[str] = Field(default_factory=list)       # max 5 items
    locked_constraints: List[str] = Field(default_factory=list)    # never summarized
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    current_answer: str = ""
    issues: List[str] = Field(default_factory=list)                # max 3 from critic
    round: int = 0                                                 # 1-3
    score: float = 0.0                                             # 0.0 to 1.0
    previous_score: float = 0.0
    passed: bool = False
    rounds_history: List[RoundRecord] = Field(default_factory=list)
    agent_providers: dict[str, str] = Field(default_factory=dict)
    conversation_history: List[ConversationTurn] = Field(default_factory=list)
