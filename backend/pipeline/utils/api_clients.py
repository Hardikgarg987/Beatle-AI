"""Bounded streaming clients. Only explicitly enabled providers may receive data."""
import asyncio
import json
import os
from collections import deque
from contextvars import ContextVar
from time import monotonic

import httpx
from dotenv import load_dotenv

from db import trial
from config import AGENTS, DEFAULT_MODELS_PER_PROVIDER, OLLAMA_BASE_URL

load_dotenv()
KEYS = {"gemini": "GEMINI_KEY_1", "groq": "GROQ_KEY_1", "ollama": "OLLAMA_KEY_1"}
calls = ContextVar("provider_calls", default=None)
used = ContextVar("provider_usage", default=None)
check_providers = ContextVar("check_providers", default=None)
recent = deque()
cooldown = {}


class BudgetExceeded(Exception):
    pass


budget = ContextVar("trial_budget", default=None)


class TrialBudget:
    """Single sequential run. Reserve before sending, reconcile only reported usage."""
    def __init__(self):
        self.entries = []
        self.output = 0

    async def schedule(self, prompt, agent):
        self.output = {"intent_extractor": 512, "critic": 512, "judge": 512}.get(agent, 640)
        # Conservative UTF-8 estimate with room for the chat template.
        estimate = len(prompt.encode()) + 128 + self.output
        if (len(self.entries) >= 6 or estimate > 7400 or
                sum(n for _, n in self.entries) + estimate > 20000):
            raise BudgetExceeded("Trial quota reached")
        while True:
            now = monotonic()
            window = [(t, n) for t, n in self.entries if now - t < 61]
            if sum(n for _, n in window) + estimate <= 7400:
                self.entries.append((now, estimate))
                return
            await asyncio.sleep(61 - (now - window[0][0]))

    def reconcile(self, count):
        if type(count) is int and count > 0:
            self.entries[-1] = (monotonic(), count)
        else:
            self.entries[-1] = (monotonic(), self.entries[-1][1])


def available():
    allowed = check_providers.get() or os.getenv("BEATLE_PROVIDERS", "").split(",")
    if trial.active.get():
        allowed = [p for p in allowed if p.strip() == "groq"]
    return tuple(dict.fromkeys(p for item in allowed if (p := item.strip()) in KEYS
                               and os.getenv(KEYS[p], "").strip()))


def reserve(provider):
    now = monotonic()
    while recent and recent[0][0] <= now - 86400:
        recent.popleft()
    per_run = calls.get()
    if per_run is not None and len(per_run) >= 12:
        raise BudgetExceeded("Run quota reached")
    if len(recent) >= 60:
        raise BudgetExceeded("Service quota reached")
    if cooldown.get(provider, 0) > now or sum(
        p == provider and t > now - 60 for t, p in recent
    ) >= (8 if provider == "groq" else 5):
        raise BudgetExceeded("Provider quota reached")
    recent.append((now, provider))
    if per_run is not None:
        per_run.append(provider)


async def _stream(provider, prompt):
    model = DEFAULT_MODELS_PER_PROVIDER[provider]
    key = os.environ[KEYS[provider]]
    headers = {"Authorization": "Bearer " + key}
    if provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse"
        headers = {"x-goog-api-key": key}
        body = {"contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"maxOutputTokens": 1536, "temperature": 0.2}}
    elif provider == "groq":
        url = "https://api.groq.com/openai/v1/chat/completions"
        body = {"model": model, "messages": [{"role": "user", "content": prompt}],
                "max_completion_tokens": budget.get().output if trial.active.get() else 1536, "reasoning_effort": "low",
                "include_reasoning": False, "stream": True}
    else:
        url = OLLAMA_BASE_URL + "/generate"
        body = {"model": model, "prompt": prompt, "stream": True,
                "options": {"num_predict": 1536}}
    complete = False
    reported = None
    async with httpx.AsyncClient(timeout=httpx.Timeout(35, connect=8)) as client:
        async with client.stream("POST", url, headers=headers, json=body) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line:
                    continue
                if provider != "ollama":
                    if not line.startswith("data:"):
                        continue
                    line = line[5:].strip()
                    if line == "[DONE]":
                        complete = True
                        break
                data = json.loads(line)
                if "error" in data:
                    raise ValueError("Provider stream failure")
                if provider == "gemini":
                    for item in data.get("candidates", []):
                        if item.get("finishReason") == "STOP":
                            complete = True
                        for part in item.get("content", {}).get("parts", []):
                            if part.get("text") and not part.get("thought"):
                                yield part["text"]
                elif provider == "groq":
                    if trial.active.get():
                        usage = data.get("usage") or (data.get("x_groq") or {}).get("usage")
                        if usage:
                            reported = usage.get("total_tokens")
                    for item in data.get("choices", []):
                        if item.get("finish_reason") == "length":
                            raise ValueError("Incomplete response")
                        if text := item.get("delta", {}).get("content"):
                            yield text
                else:
                    if text := data.get("response"):
                        yield text
                    if data.get("done") and data.get("done_reason") != "length":
                        complete = True
    if not complete:
        raise ValueError("Incomplete stream")
    if trial.active.get():
        budget.get().reconcile(reported)


async def generate_stream(agent_name, prompt, provider_override=None):
    preferred = provider_override or AGENTS[agent_name].provider
    enabled = available()
    candidates = sorted(enabled, key=lambda p: p != preferred)
    if not candidates or len(prompt) > 24000:
        raise ValueError("Provider unavailable or input too long")
    limited = False
    for provider in candidates[:2]:
        sent = 0
        try:
            if trial.active.get():
                await budget.get().schedule(prompt, agent_name)
            reserve(provider)
            async with asyncio.timeout(50):
                async for text in _stream(provider, prompt):
                    sent += len(text)
                    if sent > 12000:
                        raise ValueError("Response too large")
                    if used.get() is not None:
                        used.get()[agent_name] = provider
                    yield text
            if sent:
                return
        except BudgetExceeded:
            limited = True
        except (httpx.HTTPError, TimeoutError, ValueError) as err:
            if sent:
                raise RuntimeError("Interrupted stream") from None
            if isinstance(err, httpx.HTTPStatusError):
                status = err.response.status_code
                if status == 429:
                    limited = True
                    retry = err.response.headers.get("retry-after", "")
                    cooldown[provider] = monotonic() + max(60, int(retry) if retry.isdecimal() else 60)
                elif status in (401, 403, 404):
                    cooldown[provider] = monotonic() + 300
    if limited:
        raise BudgetExceeded("Provider quota reached")
    raise RuntimeError("No enabled provider completed the request")


async def generate(agent_name, prompt, provider_override=None):
    return "".join([part async for part in generate_stream(agent_name, prompt, provider_override)])
