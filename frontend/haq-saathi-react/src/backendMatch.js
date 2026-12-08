import { BACKEND_URL } from './gemini.js'

/** Calls the real backend's rules engine (POST /match) — same one Chat's
 * Gemini tool uses — so the Schemes tab and Chat always agree. */
export async function matchSchemes(profile, lang = 'hi') {
  const res = await fetch(`${BACKEND_URL}/match`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, lang }),
  })
  if (!res.ok) throw new Error(`status ${res.status}`)
  return res.json()
}

export async function fetchDocumentGuide(documentId) {
  const res = await fetch(`${BACKEND_URL}/documents/${documentId}`)
  if (!res.ok) throw new Error(`status ${res.status}`)
  return res.json()
}

/** Pushes the onboarding profile (+ optional Telegram contact) to the
 * backend's WorkerDB, keyed by phone — same key the Telegram bot uses, so a
 * worker who later messages the bot on the same phone number already has
 * this profile there. THROWS on failure (network error or non-2xx) — the
 * onboarding screen awaits this and only moves to Chat once it succeeds, so
 * a worker's signup is actually confirmed to exist on the backend before
 * they start chatting, instead of silently hoping it synced later. */
export async function syncWorkerProfile(phone, profile) {
  const res = await fetch(`${BACKEND_URL}/worker`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, profile }),
  })
  if (!res.ok) throw new Error(`status ${res.status}`)
}
