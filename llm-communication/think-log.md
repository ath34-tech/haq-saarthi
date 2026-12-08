# Think Log — Claude's reasoning journal

## Problem understanding

Construction workers in UP are entitled to 17 UPBOCW welfare schemes but
rarely know which ones apply to them, what documents they need, or where to
go. Most are semi-literate, speak Hindi/Hinglish/regional dialects, and find
government paperwork intimidating. Haq Saathi is an AI chatbot that:
1. Has a natural Hindi conversation to learn the worker's situation
2. Matches them against scheme eligibility criteria deterministically
3. Tells them exactly what to do next — documents, offices, process

## Key design tension resolved: LLM vs Rules Engine

Early instinct was "17 schemes, maybe we need RAG/vector search." Rejected
this (D-003) — the schemes have structured, numeric/boolean criteria (age,
work days, membership years). A conditional rules engine is faster, cheaper,
and — critically for a government context — fully explainable. The LLM's job
is narrower than it first seems: extract structured facts from unstructured
Hindi conversation, and phrase structured results back in Hindi. It never
decides eligibility.

## Why explainability matters more than it first seems

A worker who doesn't get a scheme needs to know *why*, in plain language, or
the product feels like a black box (same complaint as the government forms
it's replacing). Added `reason_hi` to every scheme result (D-008) — matched
or not — so the system never silently drops a scheme without explanation.

## Why documents need their own guide system

Knowing you're "eligible" isn't enough if you don't know how to get the
Labour Card or birth certificate the scheme needs. Built document-guides.json
(D-008) as a single source of truth that serves three purposes at once:
static blogs for humans, structured instructions for the LLM tool-call, and
a backend API. Verified actual UP government portal names (upbocw.in,
edistrict.up.gov.in, upbhulekh.gov.in, uppolice.gov.in, uidai.gov.in) via web
search rather than guessing — wrong portal names would be worse than no
guide at all.

## Open questions

- Exact UPBOCW scheme list page URL for the auto-update scraper — used a
  placeholder (upbocw.in/schemes), needs confirming against the live site
  before the scraper is trusted in production.
- BPL card — the traditional BPL survey process is largely superseded by
  Antyodaya/Priority Household ration cards in practice; document guide notes
  this but a Labour Office visit should confirm which the scheme actually accepts.
- Day 2 memory currently keyed purely on phone number (no OTP/auth) — fine
  for hackathon demo, would need real auth for production.

## GPT — Frontend design handoff — 2026-12-08

- Implemented the blue and neutral palette, Noto typography, form sizing, chat bubbles, and labeled bottom tabs from `design-spec.md`. Used `BUILD-PLAN.md` and `frontend-spec.md` for screen order and component references.
- The scheme cards show checked criteria, missing information, or a reason a condition does not match. The document checklist opens the matching local entries from `document-guides.json`.
- The design uses Taste Skill for layout and visual checks, Impeccable for readable product hierarchy, and Emil for short press and hover feedback with reduced-motion support.
- This design pass keeps the browser-based voice flow and the existing local scheme assessment. It does not integrate the backend endpoints.
GPT — 2026-12-08 — Revised the sparse landing page with a shorter hero, navy and teal accents, and expandable Hindi/English guidance on eligibility, documents and voice.
GPT — Replaced the sample chat on the landing page with a locally served Pexels construction photo (https://www.pexels.com/photo/1216589/). Navy background and amber CTA respond to the request for a darker photographic design.
GPT — Extended navy and gold to login, onboarding, chat, profile and schemes. Replaced the landing stock photo with documented Indian construction imagery. Credits and licenses are in public/photos.html. Chat imagery scrolls with the greeting.

## GPT — 2026-12-08 — Additive voice-first guest flow

- Home now offers /easy as the primary conversation entry and an explicit mobile login link. Existing authenticated routes, onboarding, archive, application review, settings, guides and backend code remain available. App.jsx and Screens.jsx integrate the additions.
- Easy.jsx keeps guest turns and confirmed tool profile in memory. No phone is supplied to the existing grounded matcher. Leaving or switching languages resets the guest session. No automatic account merge. Application work stays in the signed-in flow.
- Spoken greeting, mic, live transcription, pause detection, spoken read-back with yes/no or replacement, repeat, skip, correction and picture buttons with audio. Guest eligibility explanations rely on the existing model and matching service. Icons are emoji. Hinglish uses Hindi prompts with the selected speech locale.
- ReadPage adds opt-in audio to common headers. It reads a limited excerpt (1400 characters), masks long numeric strings and uses the existing speech provider. Guest audio and conversation use configured cloud services. Review privacy and consent before deployment.
- Verified five tests, build, changed-file lint and Chrome 360px navigation through guest picture selection and original login. External services blocked during browser smoke test. Real mic, spoken responses, accuracy, low-literacy field testing and guest-to-account transfer remain unverified or future work. Existing full lint reports Chat.jsx unused onLanguage and Illustration.jsx refresh warning.
GPT — Added a general scheme overview to Easy mode. Workers can hear examples before choosing a topic or asking for a personal benefits check. No personal details required for the overview.
GPT — User priority correction: mobile login and authenticated Chat are primary. Home and help links lead to login. Guest /easy remains secondary. Added a localized, listenable general schemes starter to authenticated Chat using its existing send flow. Prioritize signed-in screens for future work.
