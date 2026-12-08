"""
Weekly scraper — pulls the scheme list page(s) from upbocw.in, asks Gemini to
diff the scraped text against our current schemes.json, and writes any
proposed changes to data/pending_scheme_changes.json for a human admin to
review via GET/POST /admin/*-changes. Nothing is ever auto-applied.

This implements decision D-004 from decision-log.md:
  "Auto scheme updates = Scraper + LLM + Admin approval"

Run manually for now:
    python -m scraper.scrape_upbocw

Wire into a real schedule with scraper/cron.py (APScheduler) once this is
tested — see that file's run_weekly().
"""
import json
import httpx
from bs4 import BeautifulSoup
import google.generativeai as genai

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.config import settings  # noqa: E402

UPBOCW_SCHEMES_URL = "https://upbocw.in/schemes"  # TODO: confirm exact listing URL(s) during hackathon
PENDING_CHANGES_PATH = "./data/pending_scheme_changes.json"

genai.configure(api_key=settings.GEMINI_API_KEY)

DIFF_PROMPT = """
You are comparing a government welfare scheme webpage (scraped text below) against
our current structured scheme database (JSON below), for UP construction workers
(UPBOCW schemes).

Your job: identify if the webpage mentions any NEW scheme not in our JSON, any
REMOVED scheme (in our JSON but not mentioned at all on the page, treat cautiously
-- pages are often incomplete, so only flag removal if you are confident), or any
CHANGED benefit amount / eligibility criteria for an existing scheme.

Respond ONLY with a JSON object in this exact shape, no prose, no markdown fences:
{
  "has_changes": true or false,
  "summary_hi": "1-2 line Hindi summary of what changed, for the admin to read quickly",
  "new_schemes": [ ... same shape as items in our schemes array, best-effort fill ... ],
  "changed_schemes": [ { "id": "S0X", "what_changed_hi": "...", "suggested_update": {...partial fields...} } ],
  "possibly_removed_scheme_ids": ["S0X", ...]
}

CURRENT SCHEMES JSON:
{current_schemes}

SCRAPED PAGE TEXT:
{scraped_text}
"""


def scrape_page(url: str) -> str:
    resp = httpx.get(url, timeout=30, follow_redirects=True)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")
    for tag in soup(["script", "style", "nav", "footer"]):
        tag.decompose()
    return soup.get_text(separator="\n", strip=True)


def detect_changes(scraped_text: str, current_schemes: dict) -> dict:
    model = genai.GenerativeModel("gemini-2.0-flash")
    prompt = DIFF_PROMPT.format(
        current_schemes=json.dumps(current_schemes, ensure_ascii=False),
        scraped_text=scraped_text[:15000],  # keep prompt size sane
    )
    result = model.generate_content(prompt)
    text = result.text.strip()
    # Strip markdown fences if the model adds them despite instructions
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return json.loads(text)


def run_once():
    with open(settings.SCHEMES_JSON_PATH, "r", encoding="utf-8") as f:
        current_schemes = json.load(f)

    try:
        scraped_text = scrape_page(UPBOCW_SCHEMES_URL)
    except Exception as e:
        print(f"[scraper] Failed to fetch {UPBOCW_SCHEMES_URL}: {e}")
        return

    diff = detect_changes(scraped_text, current_schemes)

    if not diff.get("has_changes"):
        print("[scraper] No changes detected. Nothing to do.")
        return

    # Build a proposed full schemes.json (admin reviews before this is applied)
    proposed = json.loads(json.dumps(current_schemes))  # deep copy
    proposed["schemes"].extend(diff.get("new_schemes", []))

    pending = {
        "detected_at": __import__("datetime").datetime.utcnow().isoformat(),
        "summary_hi": diff.get("summary_hi", ""),
        "new_schemes": diff.get("new_schemes", []),
        "changed_schemes": diff.get("changed_schemes", []),
        "possibly_removed_scheme_ids": diff.get("possibly_removed_scheme_ids", []),
        "proposed_schemes": proposed,
    }

    with open(PENDING_CHANGES_PATH, "w", encoding="utf-8") as f:
        json.dump(pending, f, ensure_ascii=False, indent=2)

    print(f"[scraper] Changes detected and written to {PENDING_CHANGES_PATH}")
    print(f"[scraper] Summary: {diff.get('summary_hi')}")
    print("[scraper] Awaiting admin approval via POST /admin/approve-changes")


if __name__ == "__main__":
    run_once()
