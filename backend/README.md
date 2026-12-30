---
title: Beatle Backend API
emoji: 🐞
colorFrom: purple
colorTo: indigo
sdk: docker
app_port: 7860
---

This is the backend API for the Beatle LLM Debate Engine.

## Private service

The cloud allowlist starts empty. For confirmed free accounts only, set
BEATLE_PROVIDERS=gemini,groq and configure GEMINI_KEY_1 and GROQ_KEY_1.
Ollama here uses the hosted API. Enable ollama only after checking model
eligibility. Local development accepts loopback requests. A hosted server
requires BEATLE_PROXY_TOKEN (at least 32 random characters), sent by the
trusted proxy in X-Beatle-Token. Never expose this token to browser code.

Use one worker. Admission limits and provider counters are in memory and
reset on restart. A rolling 24-hour window caps provider attempts at 60
per process. A run allows 12 attempts, including fallback, and two debate
rounds. For local development, hourly limits are 3 starts per visitor and 12 total. At most 2
streams can be active. Provider quotas can be lower. Disable billing in
each provider account. The app cannot verify plan status or enforce a
currency budget. Shared durable metering is required before scaling.

Keep persistence disabled for anonymous use. Apply db/private_access.sql
only in the intended database after checking any other clients of these
tables. It revokes direct access for anon and authenticated roles. Only
the private server uses the service role.

Run python -m unittest test_limits test_privacy test_trial from backend. The manual
private workspace check uses a short-lived BEATLE_CHECK_UNTIL flag,
one synthetic prompt and configured Gemini/Groq keys. It runs once per
startup within the window, with database persistence off. The workflow
clears the flag after checking. The health page reports only the outcome,
provider names and round count.

## Hosted trial

Hosted starts require an invite and the quota function in db/trial.sql.
Keep persistence disabled. Use Groq alone, one revision and five starts in
a rolling day. A redeemed invite cannot be reused. Remove all invite digests
before running the legacy synthetic operator check.
