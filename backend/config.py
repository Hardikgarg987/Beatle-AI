"""
Centralized configuration for the LLM Debate Engine.
Change agent models, thresholds, and server settings here.
"""

from dataclasses import dataclass, field
from typing import Dict


# ── Agent Model Assignments ──────────────────────────────────────────
# Change the model name to swap which LLM an agent uses.
# The env_var controls which API key is loaded for that agent.

@dataclass
class AgentConfig:
    model: str
    provider: str          # "gemini" or "groq"
    env_var: str           # environment variable holding the API key

AGENTS: Dict[str, AgentConfig] = {
    "intent_extractor": AgentConfig(
        model="gemini-2.5-flash",
        provider="gemini",
        env_var="GEMINI_KEY_1",
    ),
    "proposer": AgentConfig(
        model="gemini-2.5-flash",
        provider="gemini",
        env_var="GEMINI_KEY_2",
    ),
    "critic": AgentConfig(
        model="gemini-2.5-flash",
        provider="gemini",
        env_var="GEMINI_KEY_3",
    ),
    "refiner": AgentConfig(
        model="gemini-2.5-flash",
        provider="gemini",
        env_var="GEMINI_KEY_4",
    ),
    "judge": AgentConfig(
        model="llama-3.3-70b-versatile",
        provider="groq",
        env_var="GROQ_KEY_1",
    ),
}


# ── Pipeline Settings ────────────────────────────────────────────────
MAX_ROUNDS = 3                 # Hard cap on critique-revision rounds
PASS_THRESHOLD = 0.75          # Judge score >= this → passed
MIN_SCORE_DELTA = 0.05         # Stop if improvement is below this after round 1


# ── Server Settings ──────────────────────────────────────────────────
SERVER_HOST = "0.0.0.0"
SERVER_PORT = 8000
CORS_ORIGINS = [
    "http://localhost:3000",   # Next.js dev server
    "http://127.0.0.1:3000",
]


# ── Supabase Settings ────────────────────────────────────────────────
# Loaded from environment variables at runtime; these are just the
# env-var names so you know what to set in .env.
SUPABASE_URL_VAR = "SUPABASE_URL"
SUPABASE_KEY_VAR = "SUPABASE_KEY"
