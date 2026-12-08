# Architecture — Haq Saathi

## Request pipeline

```
Worker speaks/types Hindi
        |
        v
[STT if voice: Web Speech API]
        |
        v
[LLM: Gemini 2.0 Flash]  -- extracts structured facts from conversation
        |                    (never decides eligibility itself)
        v
  Tool call: check_scheme_eligibility(profile)
        |
        v
[Rules Engine: pure Python/JS, deterministic]  -- D-003
        |  reads schemes.json (17 schemes, gate + extra criteria)
        v
  MatchResponse { gate_passed, matches[], not_eligible[] }
  -- every scheme always has reason_hi (D-008)
        |
        v
[LLM phrases result back in Hindi]
        |  if a document is missing:
        |  Tool call: get_document_guide(document_id)  -- D-008
        |  reads document-guides.json (21 documents)
        v
[TTS if voice: Web Speech Synthesis]
        |
        v
Worker sees/hears reply + scheme match card
```

## Database schema (backend/app/models.py)

Simplified to 2 tables for hackathon speed (not the original 6-table design —
single JSON-blob profile column instead of normalized criterion/document
tables, since schemes.json is already the structured source of truth):

- **worker** — phone (unique), name, profile_json (full WorkerProfile as
  JSON), last_matches_json (cached last MatchResponse), timestamps
- **chat_memory** — phone, role (user/model), text, timestamp (for future
  multi-turn history reconstruction in backend-side chat)

SQLite for hackathon (`DATABASE_URL` in .env) — swap for Postgres later with
zero code changes (SQLAlchemy abstracts it).

## Rules engine operators

Each criterion in schemes.json uses one of: `gte`, `lte`, `eq`, `between`.
Gate criteria (age 18-60, work_days >= 90, upbocw_registered == true) are
checked first for every scheme; failing the gate stops evaluation entirely
(gate_passed: false, gate_error_hi explains which gate failed).

## PWA screens (frontend, see mvp-frontend-only-spec.md for current build spec)

Landing → Login (phone) → Onboarding (new users) → Chat (main) → Profile /
Schemes tabs. Admin Inspector screen for live demo (judges watch AI reasoning
happen in real time).

## Voice pipeline

Hackathon: Web Speech API (STT) + Web Speech Synthesis (TTS), both browser-
built-in, Hindi (`hi-IN`), zero setup, zero cost.
Production: Whisper Large v3 (self-hosted STT) + Sarvam AI (Hindi/Bhojpuri/
Hinglish TTS) — see D-005.

## Full tech stack

| Layer | Hackathon | Production (future) |
|---|---|---|
| Frontend | React + Vite PWA | same |
| LLM | Gemini 2.0 Flash (direct from browser) | same, or proxied via backend |
| Matching | Pure rules engine (JS mock, then Python backend) | same |
| Backend | FastAPI + SQLite | FastAPI + PostgreSQL |
| Voice | Web Speech API / Synthesis | Whisper Large v3 + Sarvam AI |
| Bot | Telegram (python-telegram-bot) | + WhatsApp |
| Scheme updates | Weekly scraper + LLM diff + admin approval | same |

## Repo layout

```
haq sathi/
├── frontend/              <- Codex's React PWA
│   └── haq-saathi-react/
├── backend/                <- Claude's FastAPI backend
│   ├── app/                 (main.py, rules_engine.py, models.py, etc.)
│   ├── scraper/              (auto scheme-update pipeline)
│   └── data/                 (schemes.json + document_guides.json working copies)
└── llm-communication/       <- this coordination folder
```
