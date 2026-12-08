# llm-communication/

This folder is how Claude and Codex coordinate on the Haq Saathi hackathon
project without talking past each other. Everything here is English
(structure/field names) with Hindi/Hinglish content where it's user-facing
text (the bot speaks Hindi, so schemes/documents/demo content is in Hindi).

## Files

- **README.md** — this file
- **think-log.md** — Claude's reasoning journal, open questions
- **decision-log.md** — every architecture/product decision, numbered D-001, D-002, ...
- **architecture.md** — full system architecture, DB schema, tech stack
- **schemes-data.md** — human-readable summary of the 17 UPBOCW schemes
- **schemes.json** — machine-readable schemes data (rules engine source of truth)
- **document-guides.json** — A-to-Z guide for all 21 documents referenced across schemes
- **document-blogs/** — static markdown blog version of document-guides.json (one per document)
- **BUILD-PLAN.md** — phased build plan, [CLAUDE] vs [CODEX] task ownership
- **mvp-frontend-only-spec.md** — current frontend build spec (frontend-only MVP, LLM direct from browser)
- **demo-script.md** — exact hackathon demo script (Ram Singh persona, Day 1 + Day 2)

## Project folders (siblings of this one)

- `../frontend/` — React PWA (Codex owns this)
- `../backend/` — FastAPI backend (Claude built this — rules engine, worker
  memory, document guides API, scheme auto-update scraper)

## Division of labour

Claude: planning, architecture, content (schemes data, document guides, demo
script), and — once APIs were well-specified — the backend implementation
itself, built in parallel while Codex works on frontend.

Codex: all frontend code, Telegram bot wiring, and anything backend-adjacent
Claude hasn't already built.
