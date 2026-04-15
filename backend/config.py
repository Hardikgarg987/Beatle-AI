"""
Centralized configuration for the LLM Debate Engine.
Change agent models, providers, thresholds, and server settings here.

Each agent can use a different provider:
  - "gemini"  → Google Gemini API (cloud, needs API key)
  - "groq"    → Groq API (cloud, needs API key)
  - "ollama"  → Ollama local server (free, no API key needed)
"""

from dataclasses import dataclass
from typing import Dict


# ── Agent Model Assignments ──────────────────────────────────────────
# Change the provider and model to swap which LLM an agent uses.
# The env_var controls which API key is loaded (ignored for ollama).
#
# Example configs:
#   provider="gemini",  model="gemini-2.5-flash",         env_var="GEMINI_KEY_1"
#   provider="groq",    model="llama-3.3-70b-versatile",  env_var="GROQ_KEY_1"
#   provider="ollama",  model="llama3.1",                 env_var=""

@dataclass
class AgentConfig:
    model: str
    provider: str          # "gemini", "groq", or "ollama"
    env_var: str           # environment variable holding the API key (leave "" for ollama)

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


# ── Ollama Settings ──────────────────────────────────────────────────
# Only used when an agent's provider is set to "ollama".
# Change the base URL if your Ollama server is running on a different host/port.
OLLAMA_BASE_URL = "http://localhost:11434"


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
