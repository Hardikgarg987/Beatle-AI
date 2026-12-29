<div align="center">

# 🪲 Beatle

### Multi-Agent LLM Debate Engine

**Your prompt runs through 5 AI agents — drafted, challenged, revised, and scored.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Gemini](https://img.shields.io/badge/Gemini-3_Flash-4285F4?style=flat-square&logo=google)](https://ai.google.dev/)
[![Groq](https://img.shields.io/badge/Groq-Llama_3.3_70B-F55036?style=flat-square)](https://groq.com/)
[![Ollama Cloud](https://img.shields.io/badge/Ollama_Cloud-GPT--OSS-000000?style=flat-square)](https://ollama.com/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

---

<img src="docs/hero-dark.png" alt="Beatle — Landing Page" width="100%" />

</div>

## The Problem

Single LLM calls produce answers that are **good enough** — but rarely **great**. They suffer from:
- **Unsupported claims** — assertions with no reasoning
- **Missing coverage** — parts of the question left unanswered
- **Surface-level depth** — "what" without "why" or "how"
- **Self-confirmation bias** — the same model can't objectively evaluate its own output

## The Solution

Beatle runs your prompt through a **structured debate pipeline** with 5 specialized agents across **3 different LLM providers**, eliminating bias and forcing depth through adversarial critique.

<div align="center">
<img src="docs/results-dark.png" alt="Beatle — Side-by-side comparison" width="100%" />
</div>

## How It Works

```
User Prompt
   │
   ▼
┌──────────────────┐
│  Intent Extractor │ → Builds a hyper-specific, testable rubric
│  (Gemini Flash)   │   "Includes working code with error handling" — not "good quality"
└────────┬─────────┘
         ▼
┌──────────────────┐
│     Proposer      │ → Expert-level first draft
│  (Ollama Cloud)   │   Exhaustive depth, real specifics, structured with headings
└────────┬─────────┘
         ▼
   ┌─────────────────── DEBATE LOOP (max 3 rounds) ──────────────────┐
   │                                                                  │
   │  ┌──────────────────┐                                           │
   │  │      Critic       │ → Brutally finds the 3 worst flaws       │
   │  │  (Groq / Llama)   │   Names exact errors, quotes sections    │
   │  └────────┬─────────┘                                           │
   │           ▼                                                      │
   │  ┌──────────────────┐                                           │
   │  │      Refiner      │ → Surgical fixes, zero collateral damage │
   │  │  (Ollama Cloud)   │   Only ADDS content — never removes      │
   │  └────────┬─────────┘                                           │
   │           ▼                                                      │
   │  ┌──────────────────┐                                           │
   │  │      Judge        │ → Harsh, calibrated scoring              │
   │  │  (Groq / Llama)   │   "Pretty good" = 0.65, not 0.8         │
   │  └────────┬─────────┘                                           │
   │           │                                                      │
   │     Stop if: passed ✓  OR  round ≥ 3  OR  Δscore < 0.05       │
   └──────────────────────────────────────────────────────────────────┘
         │
         ▼
   Side-by-side: Direct Answer vs Refined Answer
```

## Why 3 Different Providers?

Using a **single model** for all agents causes **groupthink** — the critic won't aggressively challenge what the proposer wrote because they share the same biases. Beatle uses three model families to break this:

| Agent | Provider | Model | Role |
|-------|----------|-------|------|
| Intent Extractor | **Gemini** | `gemini-3-flash-preview` | Fast, precise classification + rubric building |
| Proposer | **Ollama Cloud** | `gpt-oss:20b-cloud` | Strong open-source generation for detailed drafts |
| Critic | **Groq** | `llama-3.3-70b-versatile` | Ultra-fast analysis from a different model family |
| Refiner | **Ollama Cloud** | `gpt-oss:20b-cloud` | Consistent revisions with the same generation model |
| Judge | **Groq** | `llama-3.3-70b-versatile` | Unbiased scoring from a third model family |

**Every agent's provider and model is configurable** in a single file (`backend/config.py`).

## Features

- 🔄 **Multi-round debate loop** — Up to 3 rounds of critique → revision → scoring
- 📊 **Side-by-side comparison** — Direct answer vs debate-refined answer
- 🎯 **Hyper-specific rubrics** — Testable criteria, not vague adjectives
- ⚡ **Real-time streaming** — Watch the pipeline work via Server-Sent Events
- 🌓 **Dark/Light theme** — Toggle with localStorage persistence
- 📋 **Pipeline logs** — Collapsible panel with stage timeline and round-by-round details
- 🔌 **Swappable providers** — Change any agent's model in one line of config
- 👍 **Feedback system** — Thumbs up/down tracked per session
- 🗄️ **Session persistence** — Optional server-side storage, disabled by default

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16 · TypeScript · Tailwind CSS v4 |
| **Backend** | FastAPI · Pydantic · Python 3.11+ |
| **LLMs** | Gemini · Groq · Ollama Cloud (configurable per agent) |
| **Database** | PostgreSQL via Supabase |
| **Streaming** | Server-Sent Events (SSE) |
| **Deployment** | Vercel (frontend) · Hugging Face Spaces (backend) |
| **CI/CD** | GitHub Actions → auto-sync to Hugging Face |

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- API keys for [Gemini](https://ai.google.dev/), [Groq](https://console.groq.com/), and [Ollama Cloud](https://ollama.com/settings/keys)
- Optional [Supabase](https://supabase.com/) project for private deployments

### 1. Clone & Setup Backend

```bash
git clone https://github.com/Hardikgarg987/Beatle.git
cd Beatle/backend

# Create virtual environment
python -m venv venv
.\venv\Scripts\activate       # Windows
# source venv/bin/activate    # Mac/Linux

pip install -r requirements.txt
```

### 2. Configure Environment

Create `backend/.env` with your keys:

```env
# Gemini (Intent Extractor)
GEMINI_KEY_1=your_gemini_api_key

# Groq (Critic + Judge)
GROQ_KEY_1=your_groq_api_key

# Ollama Cloud (Proposer + Refiner)
OLLAMA_KEY_1=your_ollama_cloud_api_key

# Supabase
SUPABASE_URL=https://your-project.supabase.co
BEATLE_PERSIST=false
SUPABASE_KEY=
```

### 3. Setup Database

Skip this step for the default demo. It streams both answers and the audit trail
without saving them to disk or Supabase. Prompts still go to selected model
providers. Avoid confidential inputs.

For a trusted private deployment, review and apply `backend/db/schema.sql` to a fresh
database. Use a server-only Supabase key with the required database permissions
and set `BEATLE_PERSIST=true` to store prompts, answers, rounds and feedback.
Existing databases need their own review of access grants, row-level policies
and retention. No schema changes are applied automatically.
Operator history also requires a separate random `BEATLE_HISTORY_TOKEN` of
at least 32 characters, passed as a bearer token. Keep both keys off the client.

### 4. Start Backend

```bash
cd backend
uvicorn main:app --reload --port 8000
```

### 5. Start Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you're live!

## Configuration

All agent models, providers, and pipeline settings live in **`backend/config.py`**:

```python
# Swap any agent's provider and model in one line:
"proposer": AgentConfig(
    model="gpt-oss:20b-cloud",   # ← change model
    provider="ollama",            # ← change provider
    env_var="OLLAMA_KEY_1",       # ← change API key
),
```

### Pipeline Tuning

| Setting | Default | Description |
|---------|---------|-------------|
| `MAX_ROUNDS` | 3 | Maximum critique-revision rounds |
| `PASS_THRESHOLD` | 0.75 | Judge score needed to stop early |
| `MIN_SCORE_DELTA` | 0.05 | Stop if improvement drops below this |

## API Reference

| Method | Route | Description |
|--------|-------|-------------|
| `POST` | `/api/run` | Start pipeline, returns `session_id` |
| `GET` | `/api/stream/{session_id}` | SSE stream: `stage`, `round`, `done`, `rate_limit` events |
| `GET` | `/api/history` | Private operator access only, off by default |
| `POST` | `/api/feedback` | Submit thumbs up/down per panel |

## Project Structure

```
beatle/
├── frontend/                          # Next.js 16 App
│   ├── app/
│   │   ├── page.tsx                   # Main UI with side-by-side panels
│   │   ├── globals.css                # Design system (dark/light themes)
│   │   ├── components/
│   │   │   ├── PromptInput.tsx        # Prompt textarea with auto-resize
│   │   │   ├── DirectPanel.tsx        # Single-model answer card
│   │   │   ├── RefinedPanel.tsx       # Debate-refined answer card
│   │   │   ├── LogsPanel.tsx          # Collapsible pipeline logs
│   │   │   ├── ThemeToggle.tsx        # Dark/light mode toggle
│   │   │   └── FeedbackButtons.tsx    # Thumbs up/down
│   │   └── api/                       # Next.js proxy routes
│   └── package.json
│
├── backend/                            # FastAPI + Python
│   ├── main.py                        # API routes + SSE streaming
│   ├── config.py                      # ← All tuneable settings
│   ├── pipeline/
│   │   ├── orchestrator.py            # Debate loop controller
│   │   ├── models.py                  # Pydantic models
│   │   ├── agents/
│   │   │   ├── intent_extractor.py    # Rubric builder
│   │   │   ├── proposer.py           # Expert draft generator
│   │   │   ├── critic.py             # Brutal flaw finder
│   │   │   ├── refiner.py            # Surgical fixer
│   │   │   └── judge.py              # Harsh scorer
│   │   └── utils/
│   │       ├── api_clients.py         # Unified multi-provider router
│   │       └── streaming.py           # SSE utilities
│   ├── db/
│   │   ├── supabase_client.py
│   │   └── schema.sql
│   ├── Dockerfile                     # HF Spaces deployment
│   └── requirements.txt
│
├── .github/workflows/
│   └── deploy-hf.yml                  # Auto-sync backend to HF Spaces
│
└── docs/
    ├── hero-dark.png
    └── results-dark.png
```

## Deployment

| Component | Platform | Config |
|-----------|----------|--------|
| **Frontend** | [Vercel](https://vercel.com) | Root directory: `frontend` · Set `NEXT_PUBLIC_BACKEND_URL` |
| **Backend** | [Hugging Face Spaces](https://huggingface.co/spaces) | Docker SDK · Set API key secrets |
| **CI/CD** | GitHub Actions | Auto-pushes `backend/` to HF on every commit |

## License

MIT — use it, fork it, ship it.

---

<div align="center">

**Built with adversarial AI** 🪲

[Report Bug](https://github.com/Hardikgarg987/Beatle/issues) · [Request Feature](https://github.com/Hardikgarg987/Beatle/issues)

</div>

### Private maintenance

Production builds pause live submissions and all three proxies by default.
Development mode keeps the local app usable. To resume an approved release,
set NEXT_PUBLIC_BEATLE_LIVE=true at build time and rebuild after verifying
that the backend is ready. This flag is public and must never contain a key.
The private Space receives updates only by manual workflow dispatch from main.
