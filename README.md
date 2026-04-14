# Beatle — LLM Debate Engine

A multi-agent AI system that improves answer quality by running a structured **critique-revision loop**. Five specialized agents iterate up to 3 rounds until a quality threshold is met.

> **Direct answer** (single model, instant) vs **Refined answer** (debated, scored, verified)

## Architecture

```
User Prompt
   │
   ▼
[1] Intent Extractor  →  task_type, rubric, constraints, difficulty
   │
   ▼
[2] Proposer          →  first draft
   │
   ▼
[3] Critic            →  max 3 issues
   │
   ▼
[4] Refiner           →  revised answer
   │
   ▼
[5] Judge             →  score, pass/fail
   │
   ▼
Stop if: passed  OR  round ≥ 3  OR  score_delta < 0.05
```

## Tech Stack

| Layer      | Technology              |
|------------|-------------------------|
| Frontend   | Next.js 14, Tailwind CSS |
| Backend    | FastAPI, Pydantic AI    |
| LLMs       | Gemini 1.5 Pro/Flash + Llama 3.1 70B (Groq) |
| Database   | PostgreSQL via Supabase |
| Streaming  | Server-Sent Events      |

## Quick Start

### 1. Backend

```bash
cd backend

# Create and activate a virtual environment (recommended)
python -m venv venv
.\venv\Scripts\activate   # On Windows
# source venv/bin/activate # On Mac/Linux

pip install -r requirements.txt

# Copy .env and fill in your API keys
# GEMINI_KEY_1 through GEMINI_KEY_4
# GROQ_KEY_1
# SUPABASE_URL, SUPABASE_KEY

uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 3. Database

Run `backend/db/schema.sql` in your Supabase SQL editor. Copy the project URL and anon key to `backend/.env`.

## Configuration

All tuneable settings live in **`backend/config.py`**:

- **Agent model assignments** — change which LLM each agent uses
- **API key env var names** — per-agent key mapping
- **Pipeline settings** — `MAX_ROUNDS`, `PASS_THRESHOLD`, `MIN_SCORE_DELTA`
- **Server settings** — host, port, CORS origins

## API Routes

| Method | Route                      | Description                      |
|--------|----------------------------|----------------------------------|
| POST   | `/api/run`                 | Start pipeline, returns direct answer |
| GET    | `/api/stream/{session_id}` | SSE stream of live stage updates |
| GET    | `/api/history`             | Fetch past sessions              |
| POST   | `/api/feedback`            | Submit thumbs up/down            |

## Project Structure

```
beatle/
├── frontend/                    # Next.js app
│   ├── app/
│   │   ├── page.tsx             # Main UI: prompt + side-by-side panels
│   │   ├── components/
│   │   │   ├── PromptInput.tsx
│   │   │   ├── DirectPanel.tsx
│   │   │   ├── RefinedPanel.tsx
│   │   │   ├── StageIndicator.tsx
│   │   │   ├── QualityCard.tsx
│   │   │   ├── AuditTrail.tsx
│   │   │   └── FeedbackButtons.tsx
│   │   └── api/
│   │       ├── run/route.ts
│   │       ├── stream/route.ts
│   │       └── feedback/route.ts
│   └── package.json
│
├── backend/                     # FastAPI + Pydantic AI
│   ├── main.py
│   ├── config.py                # ← All tuneable settings
│   ├── pipeline/
│   │   ├── orchestrator.py
│   │   ├── models.py
│   │   ├── agents/
│   │   │   ├── intent_extractor.py
│   │   │   ├── proposer.py
│   │   │   ├── critic.py
│   │   │   ├── refiner.py
│   │   │   └── judge.py
│   │   └── utils/
│   │       ├── api_clients.py
│   │       └── streaming.py
│   ├── db/
│   │   ├── supabase_client.py
│   │   └── schema.sql
│   ├── .env
│   └── requirements.txt
│
└── README.md
```
