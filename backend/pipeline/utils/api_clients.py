"""
API client initialization for Gemini and Groq.
Uses the new google.genai SDK (replacing deprecated google.generativeai).
Each agent gets its own client with a dedicated API key to avoid rate-limit collisions.
Model names and API key env vars are read from config.py.
"""

import os
from google import genai
from groq import Groq
from dotenv import load_dotenv
from config import AGENTS

load_dotenv()


def get_gemini_client(agent_name: str) -> tuple[genai.Client, str]:
    """
    Return a (genai.Client, model_name) tuple for the given agent.
    The client is configured with the agent's dedicated API key.
    """
    cfg = AGENTS[agent_name]
    api_key = os.getenv(cfg.env_var, "")
    client = genai.Client(api_key=api_key)
    return client, cfg.model


def get_groq_client(agent_name: str) -> tuple[Groq, str]:
    """Return a (Groq client, model_name) tuple for the given agent."""
    cfg = AGENTS[agent_name]
    api_key = os.getenv(cfg.env_var, "")
    client = Groq(api_key=api_key)
    return client, cfg.model


# ── Public helpers ───────────────────────────────────────────────────

def get_intent_client() -> tuple[genai.Client, str]:
    return get_gemini_client("intent_extractor")


def get_proposer_client() -> tuple[genai.Client, str]:
    return get_gemini_client("proposer")


def get_critic_client() -> tuple[genai.Client, str]:
    return get_gemini_client("critic")


def get_refiner_client() -> tuple[genai.Client, str]:
    return get_gemini_client("refiner")


def get_judge_client() -> tuple[Groq, str]:
    return get_groq_client("judge")
