# Haq Saathi Backend

FastAPI backend for the rules-engine matching, worker memory (Day 2 recall),
and the scheme auto-update pipeline. Built by Claude while Codex builds the
frontend in parallel — see `../llm-communication/` for coordination docs.

## Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# edit .env — paste your GEMINI_API_KEY
```

## Run the API

```bash
uvicorn app.main:app --reload --port 8000
```

Visit `http://localhost:8000/docs` for interactive Swagger UI — test `/match`
there directly with a sample worker profile before frontend even connects.

## Key endpoint for frontend integration

```
POST /match
{
  "phone": "9999999999",        // optional — if given, saves/merges profile
  "profile": {
    "age": 45,
    "work_days_last_12_months": 180,
    "upbocw_registered": true,
    "membership_years": 3,
    "has_daughter_marriage": true,
    "daughter_age_at_marriage": 20
  }
}
```

Returns ranked scheme matches with scores, missing criteria, and documents
needed — exact same shape the frontend's mock `rulesEngine.js` already
produces (see `llm-communication/mvp-frontend-only-spec.md`). When frontend
is ready to switch off the local mock, it's a one-line change in
`eligibilityTool.js`:

```javascript
const res = await fetch("http://localhost:8000/match", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ phone, profile: args })
})
return res.json()
```

## Other endpoints

- `GET /worker/{phone}` — full profile + last match results (Day 2 memory)
- `POST /worker` — upsert a profile directly (no matching run)
- `DELETE /worker/{phone}` — wipe a worker's data (privacy / zero-PII design)
- `POST /chat` — optional backend Gemini chat brain, same contract as the
  frontend's local Gemini call. Not needed for the PWA MVP (which talks to
  Gemini directly from the browser) — wire this in once the Telegram bot
  needs the same conversational logic without duplicating the prompt.

## Scheme auto-update (admin approval loop)

```bash
python -m scraper.scrape_upbocw       # run once manually, check output
python -m scraper.cron                # or: run as a weekly background job
```

Flow: scrape upbocw.in → Gemini diffs scraped text against `data/schemes.json`
→ writes `data/pending_scheme_changes.json` → admin reviews via
`GET /admin/pending-changes` → approves via `POST /admin/approve-changes`
→ `data/schemes.json` is overwritten and reloaded in-memory. Nothing is ever
auto-applied without a human looking at it first (decision D-004).

## Data note

`data/schemes.json` is the backend's working copy. The source of truth Claude
maintains is `../llm-communication/schemes.json` — if Claude updates that
file (new scheme discovered, criteria correction), re-copy it here:

```bash
cp ../llm-communication/schemes.json ./data/schemes.json
```

## DB

SQLite file `haq_saathi.db` is created automatically on first run (single
`worker` table holding profile as JSON + a `chat_memory` table for future use).
Swap `DATABASE_URL` in `.env` for a Postgres URL later — no code changes
needed elsewhere, SQLAlchemy handles both.

## Note on running this locally

If this project folder syncs via a network drive / cloud-sync tool, SQLite
can occasionally throw "disk I/O error" due to file-locking quirks on such
filesystems. If you hit this:
- Run the server from a plain local path (not inside a synced/mapped drive), OR
- Point `DATABASE_URL` in `.env` at a path outside the synced folder, e.g.
  `sqlite:///C:/temp/haq_saathi.db`

This does not affect the actual logic — only where the `.db` file physically
lives. All endpoints were tested and verified working before this note was added.

## Telegram bot (Phase 5)

Reuses `POST /chat` directly — no separate prompt logic. A worker is keyed by
phone number, same as the PWA, so Day 2 memory carries over between the two.

```bash
pip install -r requirements.txt --break-system-packages
export TELEGRAM_BOT_TOKEN=xxxx   # from @BotFather
uvicorn app.main:app --port 8000 &   # backend must be running
python telegram_bot.py
```

Flow: `/start` → worker shares phone via the contact button → every message
after that is forwarded to `POST /chat {phone, message}` and the reply sent
back as-is.
