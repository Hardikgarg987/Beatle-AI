"""
Centralized configuration for the LLM Debate Engine.
Change agent models, providers, thresholds, and server settings here.

Each agent can use a different provider:
  - "gemini"  → Google Gemini API (cloud, needs API key)
  - "groq"    → Groq API (cloud, needs API key)
  - "ollama"  → Ollama Cloud API (needs API key from ollama.com/settings/keys)

Set your keys in backend/.env:
  GEMINI_KEY_1=...
  GROQ_KEY_1=...
  OLLAMA_KEY_1=...
"""

from dataclasses import dataclass
from typing import Dict


# ── Agent Model Assignments ──────────────────────────────────────────
# Change the provider and model to swap which LLM an agent uses.
# The env_var controls which API key is loaded for that agent.
#
# Example configs per provider:
#   provider="gemini",  model="gemini-2.5-flash",         env_var="GEMINI_KEY_1"
#   provider="groq",    model="llama-3.3-70b-versatile",  env_var="GROQ_KEY_1"
#   provider="ollama",  model="deepseek-r1:70b",          env_var="OLLAMA_KEY_1"

@dataclass
class AgentConfig:
    model: str
    provider: str          # "gemini", "groq", or "ollama"
    env_var: str           # environment variable holding the API key

DEFAULT_MODELS_PER_PROVIDER = {
    "gemini": "gemini-3.5-flash-lite",
    "groq": "openai/gpt-oss-20b",
    "ollama": "gpt-oss:20b",
}
AGENTS = {
    name: AgentConfig(DEFAULT_MODELS_PER_PROVIDER[provider], provider, provider.upper() + "_KEY_1")
    for name, provider in {
        "intent_extractor": "gemini", "proposer": "groq", "critic": "gemini",
        "refiner": "groq", "judge": "gemini",
    }.items()
}

# ── Ollama Cloud Settings ────────────────────────────────────────────
# Ollama Cloud API base URL (NOT the local server).
# Get your API key at: https://ollama.com/settings/keys
OLLAMA_BASE_URL = "https://ollama.com/api"


# ── Pipeline Settings ────────────────────────────────────────────────
MAX_ROUNDS = 2                 # Hard cap on critique-revision rounds
PASS_THRESHOLD = 0.75          # Judge score >= this → passed
MIN_SCORE_DELTA = 0.05         # Stop if improvement is below this after round 1
MAX_HISTORY_TURNS = 10         # Max prior conversation turns injected into agent prompts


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
