-- ============================================================
-- LLM Debate Engine — Database Schema
-- Run this in your Supabase SQL editor
-- ============================================================

-- Sessions table
CREATE TABLE sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_prompt     TEXT NOT NULL,
    direct_answer   TEXT,
    final_answer    TEXT,
    task_type       TEXT,
    difficulty      TEXT,
    rounds_used     INT,
    final_score     FLOAT,
    passed          BOOLEAN,
    created_at      TIMESTAMP DEFAULT NOW()
);
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- Rounds table (one row per round per session)
CREATE TABLE rounds (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id  UUID REFERENCES sessions(id),
    round_num   INT,
    draft       TEXT,
    critique    JSONB,    -- {issues[], severity, suggested_focus}
    score       FLOAT,
    created_at  TIMESTAMP DEFAULT NOW()
);
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;

-- Feedback table
CREATE TABLE feedback (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id  UUID REFERENCES sessions(id),
    panel       TEXT,     -- 'direct' or 'refined'
    rating      TEXT,     -- 'up' or 'down'
    created_at  TIMESTAMP DEFAULT NOW()
);
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
