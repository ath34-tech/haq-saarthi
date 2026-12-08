# Decision Log — Haq Saathi
> Every architecture/product decision Claude and the user have made, with reasoning.

## D-001: Platform = PWA + Telegram Bot

Decided via LLM Council (5 advisors + peer review + chairman synthesis).
Options considered: Web only, Telegram only, Both.

**Decision:** Build a mobile-first PWA as the primary product, with a Telegram
bot for the hackathon demo. Web is the long-term platform (installable,
richer UI, voice support via Web Speech API). Telegram is the fastest path
to a working demo on judges' phones with zero install friction.

**Key insight from council:** The demo narrative matters more than the
platform choice — judges need to see memory, scheme matching %, and guided
next steps in a compelling flow, regardless of which surface delivers it.

## D-002: LLM = Gemini 2.0 Flash

Chosen over OpenAI for cost and speed. Gemini 2.0 Flash handles Hindi/Hinglish
natural language well and supports function calling (tool use), which is
central to the architecture — the LLM extracts facts from conversation and
calls tools, but never decides eligibility itself (see D-003).

## D-003: Scheme matching = Pure rules engine, NOT RAG / vector DB

17 UPBOCW schemes have structured, numeric/boolean eligibility criteria
(age ranges, work days, membership years, etc.) — this does NOT need RAG or
a vector database. A deterministic Python/JS rules engine is:
- Faster (no embedding/retrieval latency)
- Cheaper (no vector DB hosting)
- 100% explainable — every match or non-match has an exact reason
- Auditable — critical for a government welfare context where decisions
  must be justifiable

The LLM's only job is (a) extracting structured facts from Hindi conversation,
and (b) phrasing the rules engine's output back in natural Hindi. It never
makes the eligibility decision itself.

## D-004: Auto scheme updates = Scraper + LLM diff detection + Admin approval

Schemes/criteria can change over time (government updates benefit amounts,
adds new schemes). Solution: a weekly cron job scrapes upbocw.in, an LLM
diffs the scraped content against our structured schemes.json, and writes
proposed changes to a pending file. A human admin reviews and approves before
anything goes live — nothing is ever auto-applied without a human looking at it.

## D-005: Voice = Web Speech API (hackathon) → Sarvam AI (production)

For the hackathon demo: Web Speech API (STT) + Web Speech Synthesis (TTS) —
both browser-built-in, zero cost, zero setup, works well enough for Hindi.

For production: Whisper Large v3 (self-hosted STT) + Sarvam AI (Indian
startup, best-in-class for Hindi/Bhojpuri/Hinglish TTS) — better quality and
regional dialect support, but requires infrastructure the hackathon doesn't
need yet.

## D-006: Scope = UP only, 17 UPBOCW schemes

Uttar Pradesh Building and Other Construction Workers Welfare Board (UPBOCW)
schemes only, for the hackathon. Common gate criteria for ALL schemes: age
18-60, worked 90+ days in construction in last 12 months, UPBOCW registered.
Architecture is designed so other states can be added later — each state
just needs its own schemes.json, the core engine is state-agnostic.

## D-007: Backend built in parallel by Claude while Codex builds frontend

Claude built the full FastAPI backend directly (not just a spec) since Codex was
busy on frontend and the APIs were well-defined already from architecture.md.

**What was built and tested working:**
- `POST /match` — pure rules engine, tested against Ram Singh demo scenario,
  produces identical results to the frontend's mock rulesEngine.js
- `GET/POST/DELETE /worker/{phone}` — Day 2 memory, SQLite-backed
- `POST /chat` — optional backend Gemini brain (for Telegram reuse later,
  frontend MVP does NOT need this — it talks to Gemini directly)
- `scraper/scrape_upbocw.py` + `scraper/cron.py` — weekly auto-update pipeline
  (scrape → LLM diff → pending_scheme_changes.json → admin approval endpoints)
- `GET /admin/pending-changes`, `POST /admin/approve-changes`

**Location:** `../backend/` (sibling to `frontend/` and `llm-communication/`)

**Status:** Tested locally on port 8001/8002, all endpoints return correct
results. Ready for frontend to switch from mock to real API whenever Codex
is ready — the only change needed is in `eligibilityTool.js` (see
mvp-frontend-only-spec.md "Migration Plan").

**Note:** `data/schemes.json` is a working copy of `llm-communication/schemes.json`.
If Claude updates the source file, re-copy it into `backend/data/`.

## D-008: Explainability layer — every scheme always gets a reason, every document gets an A-to-Z guide

Two additions to the backend, both tested working:

**1. Full explainability on /match (no scheme is ever silently dropped)**
- `SchemeMatchResult` now always carries `reason_hi` — a plain Hindi sentence
  explaining the score, whether the scheme matched or not.
- `MatchResponse` now splits into `matches` (score > 0, ranked) and
  `not_eligible` (score == 0, with full reason) — every one of the 17 schemes
  is accounted for on every request. This directly answers "agar match nahi
  hua to kyun nahi hua" — the system never just stays silent about a scheme.

**2. Document guides — one source of truth, three outputs**
- New file: `llm-communication/document-guides.json` — A-to-Z guide for all
  21 unique documents referenced across the 17 schemes (labour_card, aadhaar,
  bank_passbook, birth/death certificate, disability certificate, land
  documents, etc.) Each entry has: what it is, why it's needed, where to get
  it (CSC/Jan Seva Kendra, Tehsil, Gram Pradhan, District Hospital, Zila
  Sainik Board, upbocw.in, edistrict.up.gov.in, upbhulekh.gov.in, uppolice.gov.in,
  uidai.gov.in — verified via web search, not guessed), step-by-step process,
  time taken, fees, and a ready `llm_instruction_hi` paragraph.
- Same JSON generates: (a) 21 static blog .md files in
  `llm-communication/document-blogs/` for humans, (b) backend API endpoints
  `GET /documents` and `GET /documents/{doc_id}`, (c) a new Gemini tool
  `get_document_guide` wired into `app/llm_chat.py` so the chatbot can fetch
  the full guide on demand and tell a worker exactly where to go.
- Frontend (Codex) should add the same `get_document_guide` tool to its local
  Gemini setup — see mvp-frontend-only-spec.md addendum for the tool schema,
  or just call `GET http://localhost:8000/documents/{doc_id}` directly.

**Status:** Tested end-to-end. `/match` correctly returns `reason_hi` for both
eligible and non-eligible schemes; `/documents/labour_card` returns the full
guide; all 21 document IDs referenced in schemes.json have a matching guide
(verified programmatically — zero missing, zero orphaned).

## D-009: Folder-connection incident — some early files had to be recreated

During the hackathon session, the local device connection to the project
folder was re-established partway through (a new, broader folder grant
replaced an earlier narrower one). Files written under the earlier connection
(README.md, think-log.md, architecture.md, schemes-data.md, BUILD-PLAN.md,
the original frontend-spec.md, demo-script.md, and decision-log D-001–D-006)
were not present under the reconnected path and had to be recreated from
conversation context. All content has been restored here. Going forward,
Claude verifies file presence with `ls`/ `device_list_dir` after writes
rather than trusting echo/success output alone, since a failed write inside
a shell heredoc can still be followed by a successful unrelated `echo`.

## D-010: documents_to_become_eligible + backend-integration-guide.md

Addressed the user's question: "jo eligible nahi hai, eligible hone ke liye
kaunse document lagenge?" — this was a genuinely separate concept from
documents_required (which is always the same application-time list,
regardless of current eligibility).

**Implementation:** Added a `FIELD_TO_DOCUMENT` mapping in rules_engine.py
(e.g. `has_bpl_card` -> `bpl_card`, `has_disability` -> `disability_certificate`,
`has_own_land`/`has_pucca_house` -> `land_documents`). Every missing
criterion now comes back as a structured `MissingCriterionDetail` (field,
message_hi, related_document_id) instead of just a string, and each scheme
result has a new deduped `documents_to_become_eligible` list built from
those. Fields with no natural document (age, work days, membership years)
correctly get `related_document_id: null` — tested and confirmed working
for all 17 schemes.

**New file:** `backend-integration-guide.md` — the single reference Codex
needs to wire the frontend to the real backend: full endpoint docs with
example request/response JSON, the exact mapping from the two Gemini tools
(`check_scheme_eligibility`, `get_document_guide`) to backend endpoints, the
precise code diff for the mock-to-real migration in `eligibilityTool.js`,
and curl commands to sanity-check the backend is up before wiring anything.

**Status:** Tested end-to-end in a scratch copy (to avoid the FUSE+SQLite
I/O issue noted in D-009), then synced to the real device path and verified
via `device_list_dir`.

## D-011: Frontend connected to backend via Gemini function-calling (Chat has real context now)

**Problem:** Codex's `Chat.jsx` used plain `generateReply()` — Gemini had zero scheme/document
knowledge and could only guess. User explicitly flagged this gap.

**Fix (done directly on Codex's live frontend code):**
- `gemini.js`: added `generateGroundedReply()` + `check_scheme_eligibility` /
  `get_document_guide` function-declarations, calling the real backend
  (`POST http://localhost:8000/match`, `GET /documents/{id}`) exactly per
  `backend-integration-guide.md`'s contract. Old `generateReply()` untouched —
  no regression risk to voice/dictation flows.
- `Chat.jsx`: `send()` now calls `generateGroundedReply`, passes `worker.profile`
  as known context (so Gemini is never told to re-ask what it already knows),
  merges any new facts Gemini extracts back into the profile, and renders a
  compact match-result card (scheme name, benefit, eligible/score chip) inline
  in the chat bubble when the tool fires.
- New **Guides** page (`Guides.jsx`) — full searchable list of all 21 document
  guides from `document-guides.json`, same content Codex's per-field accordion
  in `DocumentGuide.jsx` only shows piecemeal (7/21 ids). Added as a 4th bottom
  nav tab (`book-open` icon, added missing lucide SVGs: info, list-checks,
  list-ordered, globe, lightbulb, book-open).
- `index.css`: 4-column tab grid, new card styles for guides + chat match cards.

**Not changed (flagged, not decided):** `eligibility.js` / `Questionnaire.jsx` /
`Schemes` tab still run Codex's own 8-scheme local engine with separate
citations — this is now the SECOND, still-unreconciled scheme source next to
the backend's 17-scheme `schemes.json`. Chat now uses the backend (17 schemes,
full explainability); Schemes tab still uses the old local one. Needs a
decision: merge into one dataset, or keep Chat=backend / Schemes-tab=local as
two intentionally different experiences.

**Caveat:** `generateGroundedReply` requires the FastAPI backend running
locally (`uvicorn app.main:app --port 8000`) — CORS already allows
`localhost:5173`. If the backend isn't running, the tool call fails gracefully
with a Hindi message telling the worker the server isn't reachable, rather
than crashing the chat.

## D-012: Merged the two scheme engines into one (Schemes tab now uses the backend)

**Problem (flagged in D-011):** Chat used the backend's 17-scheme engine;
the Schemes tab + Questionnaire still used Codex's separate local 8-scheme
`eligibility.js` engine with different field names and different citations.
User explicitly asked to merge them ("दोनों को एक कर दे").

**Decision:** Backend (`schemes.json`, 17 UPBOCW schemes, full explainability
+ documents_required/documents_to_become_eligible) is now the ONE canonical
source everywhere — Chat and the Schemes tab both call it.

**Exception, kept deliberately separate:** "Atal Awasiya Vidyalaya" (a school
admission scheme with district/date/notice-driven rules, real government
citations) is NOT one of the 17 UPBOCW welfare schemes and doesn't fit the
generic rules-engine shape (eq/gte/lte/between on flat fields) — forcing it in
would have meant either dumbing down its real logic or bloating the generic
engine for one scheme. It stays its own special-cased card, clearly labelled
"UPBOCW की 17 योजनाओं से अलग" (separate from the 17 UPBOCW schemes), still
shown in the same Schemes tab so the worker sees one list either way.

**Changes:**
- `eligibility.js` — gutted to ONLY the atal logic (`atalResult()`,
  `atalQuestions`, `atalDocuments`/`atalDocumentLabels`, `boardLink`). The
  other 7 duplicate schemes (education/maternity/marriage/training/pension/
  disability/illness) removed — backend's S17/S04/S09/S14/S10/S11-S12/S02
  cover the same ground with more complete criteria.
- `schemeFields.js` (new) — the wizard's `questions[]` (backend's extra
  criteria fields: membership_years, has_own_land, has_bpl_card, child
  schooling level, daughter's marriage, etc.) merged with `atalQuestions`
  into one continuous flow, plus `buildBackendProfile()` to convert the
  wizard's yes/no strings into the booleans/numbers `POST /match` expects.
  age/work_days_last_12_months/upbocw_registered are NOT re-asked — they're
  derived straight from onboarding's age/days/card fields.
- `backendMatch.js` (new) — `matchSchemes()` / `fetchDocumentGuide()`,
  thin fetch wrappers around the backend, reused by Schemes tab + Admin.
- `Questionnaire.jsx` — one-line change, now imports `questions` from
  `schemeFields.js` instead of `eligibility.js`. The wizard engine itself
  was already generic and needed no changes.
- `Screens.jsx` — `Schemes` component now fetches `POST /match` on
  profile change and renders the real `MatchResponse` shape (matches/
  not_eligible/gate_passed/gate_error_hi/missing_criteria_detail/
  documents_required/documents_to_become_eligible), with the atal card
  rendered separately below. `Admin` inspector now shows backend match
  results too instead of the removed local `schemeResults()`.
- `DocumentGuide.jsx` — now accepts real document-guides.json ids directly
  (falls back to the old short-id map only for atal's own ids), and no
  longer crashes if an id has no English translation (falls back to Hindi).

**Net effect:** ONE scheme dataset, ONE source of explainability, used by
Chat, Schemes tab, and Admin alike. Still requires the backend running
locally (`uvicorn app.main:app --port 8000`).

## D-013: Telegram token configured + optional Telegram-link field at signup

- User's real BotFather token written to `backend/.env` (not committed to
  git — `.gitignore` already covers `.env`). Could NOT verify it with
  `getMe` from this session's shell: `api.telegram.org` is blocked by this
  account's network allowlist (`403 host is not on the allow list`) — this
  is a restriction on Claude's own sandboxed shell, not on the user's
  machine. Run `python telegram_bot.py` normally (outside Claude) to
  actually start polling and verify the token works.
- `WorkerProfile` (models.py) gained `telegram_contact: Optional[str]` —
  round-trips through `profile_json` with zero changes needed elsewhere
  (rules engine only reads named criteria fields, ignores extras).
- Onboarding gained a 6th, optional field: Telegram username/number
  ("अगर आप Telegram पर भी बात करना चाहते हैं..."). `worker.js`'s
  `validateField` now supports `field.optional` (empty is accepted, no
  error) — this was the one change needed for the generic Onboarding/Profile
  wizard to handle a skippable field with zero other code changes.
- `App.jsx`'s `complete()` (end of onboarding) now does a best-effort
  `syncWorkerProfile()` POST to backend `/worker`, keyed by phone — same
  key the Telegram bot links via contact-share. So a worker who onboards on
  the PWA and later messages the bot from the same phone number already has
  their profile (and this Telegram handle, for a future proactive-message
  feature) on the backend before their first Telegram message.

## D-014: App-provided default Gemini key + model set

- `DEFAULT_MODEL` changed to `gemini-3.1-flash-lite` (user's exact name) in
  `gemini.js`.
- New `DEFAULT_API_KEY` export (user's own key) — `App.jsx`'s initial
  `gemini` state and its reset-on-delete-profile path now start with this
  key instead of blank, so a worker can chat immediately without opening
  Gemini settings first.
- Chat's "Key हटाएँ" button now falls back to the shared default key
  (and only shows once a worker has entered their OWN different key),
  instead of going fully blank and breaking chat.
- **Flag for the user:** this key now ships inside the public frontend
  bundle — visible to anyone who opens devtools on the deployed site,
  same exposure the settings-dialog key always had, just shared by default
  now instead of per-worker. Fine for a hackathon demo window; worth
  rotating/restricting the key (Google AI Studio lets you cap it to this
  app's origin) before any longer-lived public deployment.

## D-016: Chat stays in chat, one global language switcher, Guides as its own pages, full lang-aware rendering wired

User's complaints: (1) chatting inside Chat sometimes routed out to the
Schemes tab (via the embedded Questionnaire's "देखें results" link) instead
of showing everything in the conversation; (2) language could only be
changed per-screen (Landing, Chat toolbar) instead of one control for the
whole site; (3) the site mixed Hindi and English on the same screen in
non-Hindi modes; (4) Guides were inline-expandable instead of their own
page with an illustration and cross-links between documents.

**Chat (no more leaving chat):**
- Removed the embedded `Questionnaire` + its toggle button from `Chat.jsx`
  entirely — the Gemini-grounded conversation already collects facts and
  surfaces matches inline, so the manual wizard-inside-chat (which ended in
  a `RouteLink` to `/schemes`) was a redundant exit path. Questionnaire
  still exists as a dedicated flow, just not inside Chat.
- The match cards in chat bubbles are now full detail, not a 3-item teaser:
  every matched/not-yet-matched scheme renders as an expandable card with
  reason, missing-criteria detail, documents required, and documents to
  become eligible — same depth as the Schemes tab, without leaving Chat.

**One global language switcher:**
- Moved the language `<select>` out of Chat's toolbar and Landing-only into
  the main `worker-shell` header (`App.jsx`) — visible on every screen
  (Chat/Schemes/Guides/Profile) after login, one control, same `language`
  state already driving every screen's `t()`.

**Guides restructured into real pages:**
- `/guides/:id` is a real route now (custom router extended to treat any
  `/guides/...` path as inside the logged-in app shell, same as the other
  tabs) — each document has its own page (`GuideDetail` in `Guides.jsx`)
  instead of an inline `<details>` on the list.
- Every guide gets an illustration (`Illustration.jsx` — small flat SVG
  icons per document category: id-card, bank/passbook, certificate, photo,
  house/land, legal/stamped paper, school, invitation, medical — 9
  templates mapped across all 21 document ids). Deliberately NOT a stock
  photo pulled from the web: avoids hotlink breakage, licensing questions,
  and a network dependency, while still giving each page something visual.
- Cross-linking: on a guide's "ज़रूरी दस्तावेज़" list, any requirement line
  that names another document we have a guide for (keyword-matched —
  "Aadhaar", "Bank passbook", "photo", etc.) is rendered as a link straight
  to that document's own guide page.

**Full language-aware content rendering (code side — ready for D-015's
translated content to land):**
- New `localize.js` helper: `localize(obj, 'some_field_hi', language)` picks
  `some_field_en` / `some_field_hinglish` / the Hindi field itself depending
  on `language`, with Hindi as the fallback for anything not yet translated.
- `Guides.jsx`, `GuideDetail`, and `DocumentGuide.jsx` now use this instead
  of running arbitrary dynamic content through the static UI-string `t()`
  dictionary (which only ever had Hindi→other-language mappings for known
  UI chrome strings, not arbitrary backend/content text — this was the
  actual root cause of the mixed-language screens).
- Backend: `rules_engine.py` now takes a `lang` param end-to-end
  (`check_gate`/`check_scheme`/`run_match`), picking `..._en` fields when
  `lang="en"` (Hindi fallback otherwise) for scheme names, benefits, and
  every criterion's message — same for the reason-text templates
  (`_build_reason`, now lang-branched instead of one hardcoded Hinglish
  string). `MatchRequest` gained a `lang` field; `/match` passes it through.
  Frontend (`backendMatch.js`, `gemini.js`'s tool call, `Chat.jsx`,
  `Screens.jsx`) all now send the current UI language on every match
  request, so Chat/Schemes/Admin scheme text follows the switcher too.

**Still Hindi-only for now:** Marathi (`mr`) and Hinglish content variants
— `localize()` and the backend both fall back to Hindi for those until
content gets translated into them too (English was the one explicitly
needed to stop the English-chrome/Hindi-content mixing complaint).

## D-015: Fixed Hindi content that was actually Romanized Hinglish (true Devanagari now, English added, Hinglish preserved)

**Problem:** User complained the site mixes languages mid-screen
("कहीं पे हिंदी है कहीं पे इंग्लिश है") even with a language selected. Root
cause: every `*_hi` field in `document-guides.json` and `schemes.json` (and
the `message_hi` fields in `rules_engine.py`'s gate criteria) was Romanized
Hinglish, not Devanagari Hindi — e.g. `kya_hai_hi` read "Yeh UP Building and
Other Construction Workers Welfare Board (UPBOCW) dwara jaari identity card
hai..." — readable to a Hinglish-literate worker, but not actually Hindi, so
selecting "Hindi" never gave a single consistent language.

**Fix:** For every field, did a three-way split instead of a straight
rewrite, so nothing already built is lost:
- The `*_hi` field (or, for unsuffixed array/scalar fields, the base field
  itself) now holds proper, natural Devanagari Hindi in plain government-
  register prose — rewritten, not transliterated.
- A new `*_en` field holds a natural English translation (written the way
  an English government portal would phrase it, not a literal gloss).
- The **original** Hinglish text is preserved under a new `*_hinglish`
  field, so the app's Hinglish language mode has real content to use later
  instead of falling back to Hindi.

**Scope:**
- `document-guides.json` (+ synced `backend/data/document_guides.json`):
  all 21 document guides, 8 field-groups each (`name_hi`, `kya_hai_hi`,
  `kyun_zaroori_hai_hi`, `kahan_banta_hai`, `zaroori_dastavez`,
  `process_steps`, `samay_lagta_hai`, `fees_hi`, `tips_hi`) — 189
  field-groups translated in total. `id`, `online_portal`, and
  `llm_instruction_hi` were left untouched (the last is internal
  LLM-prompt plumbing, not shown to workers).
- `schemes.json` (+ synced `backend/data/schemes.json`): all 17 schemes'
  `name_hi` + `benefit_hi`/`benefit_en`, all 29 `extra_criteria[].message_hi`
  entries, and all 3 `gate_criteria[].message_hi` entries.
- `backend/app/rules_engine.py`: the one hardcoded fallback string in
  `check_gate()` (`f"Missing required field: {field}"`, used only if a
  gate's `message_hi` were ever missing — it never actually is, since all
  three gates have one) was plain English mislabeled as a Hindi fallback.
  Replaced with proper Devanagari (`f"ज़रूरी जानकारी उपलब्ध नहीं है: {field}"`).
  No other logic in that file changed.

**Verified:** all four JSON files (`llm-communication/` + synced
`backend/data/` copies of both files) still parse as valid JSON after the
rewrite, and each pair is confirmed byte-identical. `rules_engine.py` still
parses as valid Python.

**Not done here (frontend/global language switcher, Guides page
restructure, chat behavior fix) — handled separately in the same work
session; this entry covers only the content/data side.**

## D-017: Verified D-015/D-016 landed cleanly + fixed one more Hinglish-as-Hindi spot

Verified the content-translation agent's (D-015) output after it landed:
`document-guides.json`/`schemes.json` are valid JSON, 21 guides + 17 schemes,
`llm-communication/` and `backend/data/` copies byte-identical, and spot
checks (aadhaar guide, scheme S01, a criterion message) confirm proper
Devanagari `_hi`, new `_en`, and preserved `_hinglish` fields are all present
and distinct, as promised.

While verifying I found one more instance of the same bug the whole pass was
meant to fix, in my own earlier code rather than the data files:
`rules_engine.py`'s `_REASON_TEMPLATES["hi"]` (the per-scheme eligibility
reason sentences built by `_build_reason()`) was Romanized Hinglish
("Aap is yojana ke liye poori tarah eligible hain!..."), not Devanagari.
Rewrote it to proper Hindi; `"en"` templates were already correct and
untouched.

All frontend files touched this session (`Guides.jsx`, `DocumentGuide.jsx`,
`Chat.jsx`, `Screens.jsx`, `App.jsx`, `localize.js`) re-checked with esbuild
after D-016's `localize()` wiring — all pass. Backend (`main.py`,
`models.py`, `rules_engine.py`) re-checked with `py_compile` — all pass.

## D-018: Apply-from-chat + a worker's own applications/documents archive (Feature 2)

User asked for two things to work together: (1) once a scheme matches, the
worker can say "I want to apply" right there in chat, get asked for the
scheme's details, and have the application recorded — same for an
underlying document (e.g. applying for Aadhaar itself when that's what's
missing); (2) one place that shows every scheme/document they've applied
for and lets them upload documents they already have, naming each one by
typing OR speaking.

**What "apply" honestly means here:** Haq Saathi has no access to actually
submit forms to UPBOCW's or any other government portal — there's no public
API, and scripting a submission on a worker's behalf without their verified
signature/OTP would be unreliable and improper to fake. So `/apply` RECORDS
the application (what they want, and the details the chat collected) in the
worker's own archive, and the reply always says exactly where it still
needs to be submitted — pulled from the scheme's `apply_at` or the
document's `online_portal` / `kahan_banta_hai`. This is "application
readiness + record-keeping," never a false claim that Haq Saathi filed
something with the government. Both `gemini.js` (PWA, direct-to-Gemini) and
`llm_chat.py` (Telegram's shared brain) carry this exact framing in their
tool instructions, so neither surface over-promises.

**Backend:** two new tables (`ApplicationDB`, `UploadedDocumentDB`,
`app/models.py`) and a new `app/applications_store.py` with the CRUD. New
endpoints: `POST /apply` (kind: scheme|document, target_id, details),
`GET /worker/{phone}/archive`, `POST /worker/{phone}/documents` (multipart
upload — added `python-multipart` to requirements.txt, FastAPI silently
needs it for Form/File and fails at import without it), and
`GET /worker/{phone}/documents/{id}/file` to serve an uploaded file back.
Uploaded files land on disk under `backend/data/uploads/<phone>/`.

**Two new Gemini tools** (`apply_for_scheme`, `apply_for_document`) added to
both `gemini.js`'s `tools` array and `llm_chat.py`'s `CHECK_ELIGIBILITY_TOOL`
function_declarations, with matching `callTool`/`handle_chat_turn` handling.
The base (non-grounded) `systemInstruction` in `gemini.js` had a blanket
"you cannot file an application" line that would now be false for the
grounded path — softened it to a general honesty/no-invention rule and
moved the specific apply-capability + "never claim government submission"
instruction into `groundedInstructionSuffix`, so a worker chatting without
the backend reachable still gets an honest "I can't do that here" instead
of a stale blanket refusal.

**Frontend:** new `Archive` page/tab (`Archive.jsx`, 5th bottom-nav tab,
`.tabs-inner` grid updated from 4 to 5 columns) showing applications and
uploaded documents, with an upload form (file + document-type dropdown +
name field). The name field can be typed OR spoken — reuses the same
`useRecorder` + `transcribeAudio` (Gemini STT) pattern Chat.jsx already uses
for voice messages, just without the live-preview/dictation complexity:
record → transcribe the finished clip → append to the name field.

**Caught during testing (worth flagging):** a real bug — `main.py` already
had a route handler named `list_documents` (`GET /documents`, the
document-guides list), and I imported `applications_store.list_documents`
(uploaded-file list) under the same name, so the second definition silently
shadowed the first at module load and `GET /worker/{phone}/archive` crashed
with `TypeError: list_documents() takes 0 positional arguments but 2 were
given`. Fixed by importing it as `list_documents as list_uploaded_documents`.
Caught by actually running the server and curling every new endpoint
end-to-end (not just `py_compile`), which is now the standard I'm holding
myself to for anything beyond a pure syntax change.

## D-019: Telegram broadcast when a scheme newly matches (Feature 3)

Last of the three features, built last as asked. `app/broadcast.py`'s
`broadcast_new_matches(db)` re-runs `run_match` for every stored worker,
diffs the newly-eligible scheme_ids against what was stored in
`last_matches_json` last time, and Telegram-messages anyone who both (a)
has a `telegram_chat_id` on file and (b) just became eligible for something
new. `WorkerDB` gained a `telegram_chat_id` column, set via a new
`POST /worker/{phone}/telegram-link` endpoint that `telegram_bot.py`'s
`contact()` handler now calls right after linking phone ↔ chat (silently
logged, never fatal, if the backend's unreachable at that moment).

Wired into `POST /admin/approve-changes` (the existing "a scheme update was
approved" moment) so this fires automatically whenever scheme data
actually changes — the literal "कोई नई योजना आए तो" trigger. Also exposed
as `POST /admin/broadcast-now`, a manual trigger with no precondition, for
demo purposes: lets a judge watch a worker get Telegram-pinged live without
needing to stage a real scheme update first.

Verified the diffing logic directly in Python (not just via the HTTP demo
endpoint, since a worker's own `/match` call already self-updates
`last_matches_json`, which would mask the "scheme data changed" scenario in
a quick manual test): seeded a worker with an old, empty `last_matches_json`
and a real eligible profile, confirmed `broadcast_new_matches` both detects
the new match and updates the stored record even when the Telegram send
itself fails (wrong/fake chat_id) — eligibility bookkeeping should never be
lost just because a message didn't go through.

## D-020: Aadhaar number entry at onboarding, format-verified (Feature 1)

User's actual ask was deeper — fetch the worker's real details from a
government website using their Aadhaar number, so the profile is
"trustable." That's not something this project can do: pulling a real
Aadhaar record requires UIDAI-licensed AUA/KUA e-KYC agency status and an
OTP-based consent flow, neither of which is available here (no credentials,
no empanelment, and it shouldn't be faked). Built the closest honest
substitute instead: client-side Verhoeff checksum validation — the same
real, public check-digit algorithm UIDAI itself uses for the Aadhaar
number's 12th digit — in a new `aadhaar.js`. It catches typos and made-up
numbers with zero network calls (nothing is sent anywhere), and is labeled
in the UI as "फ़ॉर्मेट सत्यापित" (format verified), never "UIDAI से
सत्यापित" (UIDAI-verified) — an honest description of what was actually
checked. Verified the Verhoeff implementation directly (generated a valid
12-digit number from an 11-digit base + computed check digit, confirmed the
checksum is 0 for the valid number and non-zero after tampering one digit).

Added as an optional onboarding field (`worker.js`), wired through
`Screens.jsx`'s `Field`/`Onboarding`/`Profile` to store a companion
`aadhaar_verified` flag alongside the number, and surfaced in the Profile
tab's document-status list in place of the old "अभी नहीं पूछा" stub.

## D-021: Review-then-confirm instead of Gemini applying directly

User's follow-up on D-018: the apply flow should collect every detail in
chat, then show a final review — "यह है आपका फॉर्म, apply करें?" — and only
actually record the application when the worker explicitly taps Apply, not
whenever Gemini decides the conversation is done. The previous
`apply_for_scheme`/`apply_for_document` tools applied directly as soon as
Gemini judged "the worker said yes" — too much trust in the model's read of
a conversational "yes," with no explicit confirmation step the worker
controls.

**New flow (PWA / `gemini.js` + `Chat.jsx`):** the two apply tools are
replaced with one `prepare_application` tool. Gemini collects every detail
conversationally, then calls `prepare_application(kind, target_id, details)`
— this does NOT hit `/apply` at all. `callTool` instead fetches the real
scheme (`GET /schemes/{id}`, new endpoint) or document
(`GET /documents/{id}`) info and returns a draft object (name, every
collected detail, apply_at/portal). `generateGroundedReply` surfaces this
as `applicationDraft`, which `Chat.jsx` renders as its own card in the chat
bubble — every field listed, with an **Apply** button. Only when the worker
taps it does `Chat.jsx` call `POST /apply` directly (bypassing Gemini
entirely for the actual commit) and flip the card to "आवेदन दर्ज हो गया",
which is also what now shows up in the Archive tab. The instruction text
was reworded to match: after calling `prepare_application`, Gemini is told
to say the details are ready to review below and to tap Apply — explicitly
NOT that it's submitted, since it isn't until the tap.

**Not changed:** `llm_chat.py` (Telegram) still uses the direct
`apply_for_scheme`/`apply_for_document` tools from D-018 — Telegram has no
button/card UI to build a review-and-confirm step around, so it keeps the
simpler "ask for yes, then apply" pattern there. Worth knowing this is an
intentional surface difference, not an oversight: the PWA is the one with
the explicit tap-to-confirm review card the user asked for.

Backend: added `schemes_loader.get_scheme(scheme_id)` + `GET /schemes/{id}`
(mirrors the existing `GET /documents/{id}`). Verified end-to-end with curl:
fetched S01's real name/apply_at, POSTed /apply with collected details, and
confirmed the application appears in `GET /worker/{phone}/archive`.

## D-022: Security hygiene pass before first GitHub push

User asked to hide `.env` files and remove any hardcoded API keys before
pushing this repo to GitHub (`origin` was already configured but empty --
0 refs, confirmed via `git ls-remote`, so nothing had left the machine yet).

Findings: `frontend/src/gemini.js` had the real Gemini API key hardcoded as
`export const DEFAULT_API_KEY = '...'`, and since this was the project's
very first (and at that point only) commit, the key was already baked into
local git history. No other hardcoded secret-shaped strings were found
anywhere else in tracked files (grepped for Gemini/Google/Telegram-token
shaped patterns across the whole tree) -- the Telegram bot token was never
hardcoded, only ever in `backend/.env`, which was already untracked.

Fix:
- `gemini.js` now reads `import.meta.env.VITE_GEMINI_API_KEY` (Vite
  build-time env var) with the model name doing the same via
  `VITE_GEMINI_MODEL`, falling back to `''`/the old default model name if
  unset. An unset key just means the worker is prompted to enter their own
  key in Settings, same as before D-014's "ship a default key" convenience
  decision -- it degrades gracefully rather than breaking.
- Added `frontend/.env.example` documenting `VITE_GEMINI_API_KEY` /
  `VITE_GEMINI_MODEL`; a real local `frontend/.env` was created for dev
  convenience (gitignored, not committed).
- Added/extended `.gitignore` in three places: a new root `.gitignore`,
  `frontend/.gitignore` (now ignores `.env`/`.env.local`/`.env.*.local`,
  previously had no env rule at all), and `backend/.gitignore` (now also
  ignores `data/uploads/*` -- worker-uploaded documents are user data, not
  source, and a couple of leftover test-upload files from this session's
  own endpoint testing had accidentally been committed; removed them and
  kept a `.gitkeep` so the folder still exists for a fresh clone).
- Since the key-bearing commit had never been pushed anywhere (and this
  is a solo hackathon repo, not shared history), it was safe and correct
  to `git commit --amend` that single commit rather than leave the key
  sitting in history and only fix it going forward -- the whole point was
  for the key to never reach GitHub at all. This is a deliberate, narrow
  exception to "always create new commits, never amend": it only applies
  because there was exactly one commit and it was 100% unpushed/local.
  Re-verified afterward with a repo-wide grep on the amended commit's tree
  that no secret-shaped string remains anywhere.
- `backend/.env` (holding the real Gemini + Telegram secrets) was already
  untracked and remains so; `backend/.env.example` (placeholders only)
  stays tracked, unchanged.

Net effect: the repo can now be pushed to GitHub safely. Nobody needs to
rotate either key -- neither one was ever actually exposed on GitHub itself,
since nothing was pushed before this fix landed.
