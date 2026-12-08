# Build Plan — Haq Saathi

> [CLAUDE] = Claude's task. [CODEX] = Codex's task.
> Status as of this update: Phase 0-1 content done, backend (Phase 2-3
> equivalent) done by Claude, frontend MVP (Phase 4) in progress by Codex.

## Phase 0: Setup
- [CLAUDE] Project structure plan, architecture.md
- [CODEX] Initialize git, folder structure
- [CLAUDE] schemes.json — all 17 schemes with full criteria — DONE
- [CLAUDE] document-guides.json — A-to-Z guide for all 21 documents — DONE

## Phase 1: Database + Seed Data
- [CLAUDE] Database schema design (see architecture.md) — DONE (simplified
  2-table version implemented directly, see D-007)
- [CODEX] Run schema / seed data if migrating to Postgres later

## Phase 2: Backend Core — DONE by Claude (D-007, D-008)
- [CLAUDE] config.py, models.py, db.py — DONE
- [CLAUDE] rules_engine.py (deterministic matching, reason_hi for every
  scheme) — DONE, tested
- [CLAUDE] worker_store.py (Day 2 memory) — DONE, tested
- [CLAUDE] documents_loader.py + document guide endpoints — DONE, tested
- [CLAUDE] llm_chat.py (optional backend Gemini brain, for Telegram reuse) — DONE
- [CLAUDE] main.py (FastAPI app, all endpoints) — DONE, tested
- Location: `../backend/` — see its README.md for how to run

## Phase 3: Backend Tests
- [CLAUDE] Manual endpoint testing done (Ram Singh scenario, gate failures,
  not_eligible reasons, document guide lookups) — all passing
- [CODEX] Formal pytest suite if time allows

## Phase 4: Frontend (PWA) — IN PROGRESS by Codex
- [CODEX] React + Vite + Tailwind boilerplate — use `design-spec.md` for
  colors, typography, and component look-and-feel (government-portal-simple
  + WhatsApp/Facebook-familiar patterns, NOT a startup aesthetic)
- [CODEX] Build per `mvp-frontend-only-spec.md` — frontend-only MVP first:
  Gemini called directly from browser, mock rules engine locally, localStorage
  for persistence. Real backend integration is a later swap (one-line change).
- [CODEX] 7 screens: Landing, Login, Onboarding, Chat (main), Profile,
  Schemes, Admin Inspector — see original frontend-spec.md section below
  for full per-screen detail
- [CODEX] STT/TTS via Web Speech API (Hindi, hi-IN)
- [CODEX] Add `get_document_guide` tool alongside `check_scheme_eligibility`
  so the chatbot can explain how to obtain any missing document

## Phase 5: Telegram Bot — DONE by Claude
- [CLAUDE] `backend/telegram_bot.py` — polling bot, reuses `/chat` endpoint
  directly (no duplicated prompt logic). Worker keyed by phone (shared with
  PWA, so Day 2 memory carries over). Setup in backend/README.md.

## Phase 6: Demo Prep
- [CLAUDE] demo-script.md — exact Ram Singh persona, Day 1 (10 messages) +
  Day 2 memory reveal — DONE
- [CODEX] Rehearse the script against the actual running app before the demo

## Phase 7: Three extra features (D-018, D-019, D-020) — DONE by Claude
- [CLAUDE] Aadhaar entry at onboarding, Verhoeff-checksum format-verified
  (no real UIDAI API access available — see D-020 for why, and what was
  built instead) — DONE
- [CLAUDE] Apply-from-chat (`apply_for_scheme` / `apply_for_document` Gemini
  tools, `POST /apply`) + worker archive page (`Archive.jsx`, 5th tab) with
  document upload (type-or-speak naming) — DONE, backend endpoints tested
  end-to-end with curl (see D-018)
- [CLAUDE] Telegram broadcast on new scheme eligibility
  (`app/broadcast.py`, wired into `/admin/approve-changes` +
  `POST /admin/broadcast-now` demo trigger) — DONE, diffing logic verified
  directly in Python (see D-019)
- [CODEX/CLAUDE] Rehearse all three in the actual running app before the demo

## Full folder structure

```
haq sathi/
├── frontend/haq-saathi-react/   <- Codex
├── backend/                      <- Claude (done, tested)
│   ├── app/
│   ├── scraper/
│   ├── data/
│   └── README.md
└── llm-communication/            <- this folder
    ├── document-blogs/
    ├── schemes.json
    ├── document-guides.json
    ├── architecture.md
    ├── decision-log.md
    ├── think-log.md
    ├── schemes-data.md
    ├── mvp-frontend-only-spec.md
    ├── demo-script.md
    └── BUILD-PLAN.md (this file)
```

## First 3 things left to do (current priority)

1. [CODEX] Finish frontend MVP chat screen (gemini.js, rulesEngine.js mock,
   useSpeech.js, ChatPage.jsx) per mvp-frontend-only-spec.md
2. [CODEX] Wire `get_document_guide` as a second tool alongside
   `check_scheme_eligibility` in the frontend's Gemini setup
3. Once frontend works end-to-end locally: swap mock rules engine for real
   `POST http://localhost:8000/match` + `GET /documents/{id}` calls against
   Claude's tested backend
