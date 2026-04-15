"""
Unified LLM client — routes each agent call to the correct provider.

Supported providers:
  - gemini  → Google Gemini via google.genai SDK
  - groq    → Groq cloud via groq SDK
  - ollama  → Local Ollama server via httpx (no API key needed)

Usage in agents:
    from pipeline.utils.api_clients import generate
    text = await generate("proposer", "Write a poem about cats")
"""

import os
import httpx
from google import genai
from groq import Groq
from dotenv import load_dotenv
from config import AGENTS, OLLAMA_BASE_URL

load_dotenv()


async def generate(agent_name: str, prompt: str) -> str:
    """
    Send a prompt to whichever LLM is configured for this agent.
    Returns the generated text as a string.

    The provider, model, and API key are all read from config.AGENTS[agent_name].
    """
    cfg = AGENTS[agent_name]
    provider = cfg.provider.lower()

    if provider == "gemini":
        return await _call_gemini(cfg.model, cfg.env_var, prompt)
    elif provider == "groq":
        return await _call_groq(cfg.model, cfg.env_var, prompt)
    elif provider == "ollama":
        return await _call_ollama(cfg.model, cfg.env_var, prompt)
    else:
        raise ValueError(
            f"Unknown provider '{cfg.provider}' for agent '{agent_name}'. "
            f"Supported providers: gemini, groq, ollama"
        )


# ── Provider implementations ────────────────────────────────────────

async def _call_gemini(model: str, env_var: str, prompt: str) -> str:
    """Call Google Gemini via the google.genai async SDK."""
    api_key = os.getenv(env_var, "")
    client = genai.Client(api_key=api_key)
    response = await client.aio.models.generate_content(
        model=model,
        contents=prompt,
    )
    return response.text.strip()


async def _call_groq(model: str, env_var: str, prompt: str) -> str:
    """Call Groq cloud API (sync SDK, wrapped for async compatibility)."""
    api_key = os.getenv(env_var, "")
    client = Groq(api_key=api_key)
    response = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
    )
    return response.choices[0].message.content.strip()


async def _call_ollama(model: str, env_var: str, prompt: str) -> str:
    """Call Ollama Cloud API with Bearer token authentication."""
    api_key = os.getenv(env_var, "")
    url = f"{OLLAMA_BASE_URL}/generate"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }
    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(url, json=payload, headers=headers)
        response.raise_for_status()
        data = response.json()
        return data.get("response", "").strip()
