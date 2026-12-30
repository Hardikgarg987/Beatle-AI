"""Hosted access requires an operator-issued invite and a durable reservation."""
import asyncio
import hashlib
import os
import re
from contextvars import ContextVar

import httpx
from fastapi import HTTPException

active = ContextVar("trial", default=False)


def enabled():
    return bool(os.getenv("SPACE_ID")) or os.getenv("BEATLE_TRIAL") == "true"


async def admit(code, owner):
    unavailable = HTTPException(503, "Trial unavailable")
    if not isinstance(code, str) or not re.fullmatch(r"[\w-]{32,96}", code, re.ASCII):
        raise HTTPException(403, "Invitation required")
    ticket = hashlib.sha256(code.encode()).hexdigest()
    approved = os.getenv("BEATLE_INVITE_HASHES", "").split(",")
    if ticket not in {x.strip() for x in approved}:
        raise HTTPException(403, "Invitation required")
    url = os.getenv("BEATLE_QUOTA_URL", "")
    key = os.getenv("BEATLE_QUOTA_KEY", "")
    if not re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", url) or not key:
        raise unavailable
    headers = {"apikey": key}
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = "Bearer " + key
    try:
        async with asyncio.timeout(5), httpx.AsyncClient(trust_env=False) as client:
            result = await client.post(url + "/rest/v1/rpc/beatle_admit",
                headers=headers, json={"ticket": ticket,
                    "visitor_id": hashlib.sha256(owner.encode()).hexdigest()})
            result.raise_for_status()
            delay = result.json()
    except (httpx.HTTPError, TimeoutError, ValueError):
        raise unavailable from None
    if type(delay) is not int or not -1 <= delay <= 86400:
        raise unavailable
    if delay == -1:
        raise HTTPException(403, "Invitation unavailable")
    if delay:
        raise HTTPException(429, "Trial busy", headers={"Retry-After": str(delay)})

def instructions(role, normal):
    if not active.get():
        return normal
    return {
        "intent_extractor": 'Return only JSON with rubric_criteria (two short strings) and locked_constraints (list of explicit requirements).',
        "proposer": "Draft a precise answer under 100 words. Follow the rubric.",
        "critic": "Return only JSON with issues (up to two short specific corrections).",
        "refiner": "Revise the draft to address valid issues. Return only the answer under 100 words.",
        "judge": 'Evaluate the answer. Return only JSON with score (0 to 1), passed (boolean, threshold {pass_threshold}) and remaining_issues (short string list).',
    }[role]
