# Backend Integration Guide — for Codex
> Everything needed to connect the frontend to Claude's backend. Read this
> before wiring `eligibilityTool.js` / `gemini.js` to the real API (the
> "Migration Plan" step in mvp-frontend-only-spec.md). Backend location:
> `../backend/` — fully built and tested by Claude.

---

## 1. Running the backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# edit .env — paste your GEMINI_API_KEY (only needed if you use /chat; not
# needed for /match or /documents)
uvicorn app.main:app --reload --port 8000
```

Swagger UI for interactive testing: `http://localhost:8000/docs`

**Known issue:** if this project folder is on a synced/network drive,
SQLite can throw "disk I/O error". If that happens, point `DATABASE_URL` in
`.env` at a plain local path (see backend/README.md) — doesn't affect logic,
only where the `.db` file lives.

CORS is already open for `http://localhost:5173` and `http://localhost:3000`
(see `CORS_ORIGINS` in `.env.example` — add your dev port there if different).

---

## 2. Endpoint reference

### `POST /match` — the main endpoint (matches your Gemini tool `check_scheme_eligibility`)

**Request:**
```json
{
  "phone": "9999999999",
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
`phone` is optional — include it and the backend also saves/merges this
profile into the worker record (Day 2 memory). `profile` can be partial;
whatever's missing just shows up as a missing criterion.

**Response:**
```json
{
  "gate_passed": true,
  "gate_error_hi": null,
  "matches": [
    {
      "scheme_id": "S09",
      "name_hi": "Kanya Vivah Sahayata Yojana",
      "name_en": "Daughter Marriage Assistance",
      "benefit_hi": "Beti ki shaadi par 55,000 rupaye ki sahayata",
      "benefit_amount": 55000,
      "score": 100,
      "eligible": true,
      "reason_hi": "Aap is yojana ke liye poori tarah eligible hain! Abhi apply kar sakte hain.",
      "met_criteria": ["Beti ki shaadi hone wali ho", "..."],
      "missing_criteria": [],
      "missing_criteria_detail": [],
      "documents_required": ["labour_card", "daughter_birth_certificate", "marriage_invitation", "bank_passbook"],
      "documents_to_become_eligible": [],
      "apply_at": "District Labour Office"
    }
  ],
  "not_eligible": [
    {
      "scheme_id": "S15",
      "name_hi": "Nirman Kamgar Awas Sahayata (PM Awas)",
      "score": 33,
      "eligible": false,
      "reason_hi": "Abhi is yojana ke liye eligible nahi hain. Karan: BPL card hona chahiye ; Pakka ghar nahi hona chahiye",
      "missing_criteria": ["BPL card hona chahiye", "Pakka ghar nahi hona chahiye"],
      "missing_criteria_detail": [
        {"field": "has_bpl_card", "message_hi": "BPL card hona chahiye", "related_document_id": "bpl_card"},
        {"field": "has_pucca_house", "message_hi": "Pakka ghar nahi hona chahiye", "related_document_id": "land_documents"}
      ],
      "documents_required": ["labour_card", "bpl_card", "land_documents", "aadhaar", "bank_passbook"],
      "documents_to_become_eligible": ["bpl_card", "land_documents"],
      "apply_at": "District Labour Office + Gram Panchayat"
    }
  ]
}
```

If the worker fails the universal gate (age/work-days/registration), you get:
```json
{ "gate_passed": false, "gate_error_hi": "Umar 18-60 saal ke beech honi chahiye", "matches": [], "not_eligible": [] }
```

**⚠️ Important — two different "documents" lists, don't confuse them:**

| Field | Means | Present when |
|---|---|---|
| `documents_required` | Documents needed to **apply** for this scheme (static list, same regardless of current eligibility) | Always, on every scheme |
| `documents_to_become_eligible` | Documents that would help **prove a currently-missing fact** (e.g. missing `has_bpl_card` → includes `"bpl_card"`) | Only on schemes with score < 100; empty when `eligible: true` |

Use `documents_required` when showing "what to bring" for a matched scheme.
Use `documents_to_become_eligible` when showing "what you still need to get"
for a not-yet-eligible scheme — then look each one up via `/documents/{id}`
for the full how-to-get-it guide.

Not every missing criterion maps to a document — `related_document_id` is
`null` for things like age, work days, or membership years (there's no
document to fetch, the worker just needs time or isn't old enough yet).

---

### `GET /documents` — list all 21 document types

```json
{
  "total": 21,
  "documents": [
    {"id": "labour_card", "name_hi": "Labour Card / UPBOCW Panjikaran Card", "name_en": "UPBOCW Labour Registration Card"},
    { "...": "..." }
  ]
}
```

### `GET /documents/{doc_id}` — full A-to-Z guide (matches your Gemini tool `get_document_guide`)

```json
{
  "id": "labour_card",
  "name_hi": "Labour Card / UPBOCW Panjikaran Card",
  "name_en": "UPBOCW Labour Registration Card",
  "kya_hai_hi": "...",
  "kyun_zaroori_hai_hi": "...",
  "kahan_banta_hai": ["Online: upbocw.in...", "Nazdeeki CSC...", "..."],
  "zaroori_dastavez": ["Aadhaar card", "Bank passbook", "..."],
  "process_steps": ["Nazdeeki CSC/Jan Seva Kendra jaayein...", "..."],
  "samay_lagta_hai": "15 se 30 din",
  "fees_hi": "Registration: Rs 20-50 | ...",
  "online_portal": "upbocw.in",
  "tips_hi": ["...", "..."],
  "llm_instruction_hi": "Agar worker ke paas Labour Card nahi hai, ..."
}
```
`404` with `{"detail": "No guide found for document: xyz"}` for an unknown id.

Valid `doc_id` values: `labour_card`, `aadhaar`, `bank_passbook`,
`death_certificate`, `birth_certificate`, `disability_certificate`,
`school_enrollment_certificate`, `land_documents`, `fir_copy`, `bpl_card`,
`photo`, `nominee_id`, `daughter_birth_certificate`, `marriage_invitation`,
`college_admission_letter`, `fee_receipt`, `marksheet`, `admission_letter`,
`ex_serviceman_certificate`, `medical_prescription`, `age_proof`.

---

### `GET /worker/{phone}` — Day 2 memory

```json
{
  "phone": "9999999999",
  "name": null,
  "profile": { "age": 45, "work_days_last_12_months": 180, "...": "..." },
  "last_matches": { "...": "same shape as /match response, cached from last call" },
  "created_at": "2026-12-08T08:55:30",
  "updated_at": "2026-12-08T08:55:30"
}
```
`404` if phone not found. Call this on login to restore a returning worker's
state instead of starting the conversation over.

### `POST /worker` — upsert a profile directly (no matching run)
```json
{ "phone": "9999999999", "profile": { "age": 45 } }
```

### `DELETE /worker/{phone}` — wipe a worker's data (privacy button on Profile screen)
Returns `{"deleted": true}` or `404`.

### `POST /chat` — optional, only if you want the backend's Gemini brain instead of calling Gemini directly from the browser (e.g. for the Telegram bot)
```json
{ "phone": "9999999999", "message": "Mera naam Ram Singh hai, umar 45 saal" }
```
→
```json
{ "reply": "...", "matches": [...] , "profile": {...} }
```
The PWA does NOT need this — it calls Gemini directly per mvp-frontend-only-spec.md. This exists so the Telegram bot can reuse the exact same prompt/tool logic without duplicating it in two places.

### `GET /admin/pending-changes` / `POST /admin/approve-changes`
Scheme auto-update review loop (see decision-log.md D-004). Not needed for
the hackathon demo unless you're showing the admin approval flow.

---

## 3. Your two Gemini tools map directly to these endpoints

| Frontend tool (gemini.js / eligibilityTool.js) | Backend endpoint |
|---|---|
| `check_scheme_eligibility(args)` | `POST /match` with `{ "phone": currentPhone, "profile": args }` |
| `get_document_guide(document_id)` | `GET /documents/{document_id}` |

---

## 4. Exact migration steps (mock → real backend)

In `eligibilityTool.js`, replace the mock call:
```javascript
// BEFORE (mock)
export async function handleToolCall(toolName, args) {
  if (toolName === "check_scheme_eligibility") {
    return runRulesEngine(args)
  }
}
```
```javascript
// AFTER (real backend)
const BASE_URL = "http://localhost:8000"

export async function handleToolCall(toolName, args) {
  if (toolName === "check_scheme_eligibility") {
    const phone = loadWorker()?.phone  // or wherever you keep the current phone
    const res = await fetch(`${BASE_URL}/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, profile: args }),
    })
    return res.json()
  }

  if (toolName === "get_document_guide") {
    const res = await fetch(`${BASE_URL}/documents/${args.document_id}`)
    if (!res.ok) return { error: `No guide found for ${args.document_id}` }
    return res.json()
  }
}
```

Add `get_document_guide` to your Gemini tool declarations (same schema as
in `backend/app/llm_chat.py`'s `CHECK_ELIGIBILITY_TOOL` — copy the second
function declaration from there, or from mvp-frontend-only-spec.md).

Also swap `loadWorker()`/`saveWorker()` (localStorage) to pull from
`GET /worker/{phone}` on login, so Day 2 memory survives across devices/
browsers instead of being stuck in one browser's localStorage.

---

## 5. Quick test commands (verify the backend is up before wiring frontend)

```bash
curl http://localhost:8000/health
# {"status":"ok"}

curl -X POST http://localhost:8000/match -H "Content-Type: application/json" \
  -d '{"profile":{"age":45,"work_days_last_12_months":180,"upbocw_registered":true,"membership_years":3,"has_daughter_marriage":true,"daughter_age_at_marriage":20}}'

curl http://localhost:8000/documents/labour_card
```

If all three return sensible JSON, the backend is ready — wire the frontend
with confidence.

---

## 6. WorkerProfile field reference (what the LLM tool should extract)

See `backend/app/models.py` `WorkerProfile` for the authoritative list — all
fields are optional, extract whatever the conversation reveals:

`age`, `work_days_last_12_months`, `upbocw_registered`, `membership_years`,
`has_newborn`, `children_count`, `child_in_school_primary/middle/secondary`,
`child_in_iti_diploma`, `child_merit_percentage`, `child_in_higher_education`,
`child_age`, `has_daughter_marriage`, `daughter_age_at_marriage`,
`has_own_land`, `has_pucca_house`, `has_bpl_card`, `has_disability`,
`disability_percentage`, `is_ex_serviceman`, `death_cause`,
`death_or_disability_during_work`, `has_nominee`.

This is the exact same field list already in your Gemini tool's
`functionDeclarations.parameters.properties` from mvp-frontend-only-spec.md
— no changes needed there, the backend was built to match it exactly.
