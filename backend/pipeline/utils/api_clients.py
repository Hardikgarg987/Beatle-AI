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
from groq import AsyncGroq
from dotenv import load_dotenv
from config import AGENTS, OLLAMA_BASE_URL, DEFAULT_MODELS_PER_PROVIDER

load_dotenv()


async def generate(agent_name: str, prompt: str, provider_override: str = None) -> str:
    """
    Send a prompt to whichever LLM is configured for this agent.
    If provider_override is given, it looks up the model from DEFAULT_MODELS_PER_PROVIDER.
    """
    cfg = AGENTS[agent_name]
    
    # Process override or use config default
    if provider_override:
        provider = provider_override.lower()
        model = DEFAULT_MODELS_PER_PROVIDER.get(provider)
        if not model:
            raise ValueError(f"No default model mapped for provider: {provider}")
        # Map env var based on overriden provider
        if provider == "gemini":
            env_var = "GEMINI_KEY_1"
        elif provider == "groq":
            env_var = "GROQ_KEY_1"
        elif provider == "ollama":
            env_var = "OLLAMA_KEY_1"
        else:
            env_var = cfg.env_var
    else:
        provider = cfg.provider.lower()
        model = cfg.model
        env_var = cfg.env_var

    if provider == "gemini":
        return await _call_gemini(model, env_var, prompt)
    elif provider == "groq":
        return await _call_groq(model, env_var, prompt)
    elif provider == "ollama":
        return await _call_ollama(model, env_var, prompt)
    else:
        raise ValueError(
            f"Unknown provider '{provider}' for agent '{agent_name}'. "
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
    """Call Groq cloud API using AsyncGroq."""
    api_key = os.getenv(env_var, "")
    client = AsyncGroq(api_key=api_key)
    response = await client.chat.completions.create(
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
        "options": {
            "num_predict": 8192
        }
    }

    timeout = httpx.Timeout(connect=10.0, read=90.0, write=10.0, pool=5.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        response = await client.post(url, json=payload, headers=headers)
        response.raise_for_status()
        data = response.json()
        return data.get("response", "").strip()


# ── Provider Stream Implementations ─────────────────────────────────

async def generate_stream(agent_name: str, prompt: str, provider_override: str = None):
    """
    Send a prompt and yield chunks of the generated response.
    """
    cfg = AGENTS[agent_name]
    if provider_override:
        provider = provider_override.lower()
        model = DEFAULT_MODELS_PER_PROVIDER.get(provider)
        if not model:
            raise ValueError(f"No default model mapped for provider: {provider}")
        
        # If the overridden provider is the same as the default, use the predefined env var to maintain load balancing
        if provider == cfg.provider.lower():
            env_var = cfg.env_var
        else:
            # Otherwise distribute keys to avoid instant rate limiting
            if provider == "gemini":
                key_map = {
                    "intent_extractor": "GEMINI_KEY_1",
                    "proposer": "GEMINI_KEY_2",
                    "critic": "GEMINI_KEY_3",
                    "refiner": "GEMINI_KEY_4",
                    "judge": "GEMINI_KEY_1"
                }
                env_var = key_map.get(agent_name, "GEMINI_KEY_1")
            elif provider == "groq":
                env_var = "GROQ_KEY_1"
            elif provider == "ollama":
                env_var = "OLLAMA_KEY_1"
            else:
                env_var = cfg.env_var
    else:
        provider = cfg.provider.lower()
        model = cfg.model
        env_var = cfg.env_var

    print(f"[DEBUG] generate_stream: agent='{agent_name}', override='{provider_override}' -> provider='{provider}', model='{model}', key='{env_var}'")

    import asyncio
    
    max_retries = 3
    base_delay = 2.0
    
    for attempt in range(max_retries):
        try:
            if provider == "gemini":
                async for chunk in _stream_gemini(model, env_var, prompt): yield chunk
            elif provider == "groq":
                async for chunk in _stream_groq(model, env_var, prompt): yield chunk
            elif provider == "ollama":
                async for chunk in _stream_ollama(model, env_var, prompt): yield chunk
            else:
                raise ValueError(f"Unknown provider '{provider}'")
            return  # Success, exit the retry loop
            
        except Exception as e:
            if attempt == max_retries - 1:
                raise
                
            err_str = str(e).lower()
            # Do not retry auth errors or validation errors (4XX)
            if any(code in err_str for code in ["400", "401", "403", "404"]) and "429" not in err_str:
                raise
                
            delay = base_delay * (2 ** attempt)
            print(f"[DEBUG] API error from {provider} (attempt {attempt + 1}/{max_retries}): {e}. Retrying in {delay}s...")
            await asyncio.sleep(delay)


async def _stream_gemini(model: str, env_var: str, prompt: str):
    api_key = os.getenv(env_var, "")
    client = genai.Client(api_key=api_key)
    response = await client.aio.models.generate_content_stream(model=model, contents=prompt)
    async for chunk in response:
        if chunk.text: yield chunk.text


async def _stream_groq(model: str, env_var: str, prompt: str):
    api_key = os.getenv(env_var, "")
    client = AsyncGroq(api_key=api_key)
    stream = await client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
        stream=True,
    )
    async for chunk in stream:
        if chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content


import json
async def _stream_ollama(model: str, env_var: str, prompt: str):
    api_key = os.getenv(env_var, "")
    url = f"{OLLAMA_BASE_URL}/generate"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }
    payload = {
        "model": model,
        "prompt": prompt,
        "stream": True,
        "options": {
            "num_predict": 8192
        }
    }
    timeout = httpx.Timeout(connect=10.0, read=90.0, write=10.0, pool=5.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        async with client.stream("POST", url, json=payload, headers=headers) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if line:
                    data = json.loads(line)
                    if "response" in data:
                        yield data["response"]
