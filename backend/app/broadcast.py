"""
Feature 3 (decision-log D-019): whenever scheme data changes, re-check every
stored worker's eligibility and Telegram-message anyone who became newly
eligible for a scheme they weren't eligible for before.

Triggered automatically from POST /admin/approve-changes (the scraper's
"a scheme got updated" moment). A manual POST /admin/broadcast-now is also
exposed for demo purposes — re-runs the same check against the CURRENT
scheme data without needing a real scheme update first, so the live-demo
story ("judge, watch this worker get pinged on Telegram right now") doesn't
depend on timing a scraper run.

Silently no-ops the Telegram send step (but still updates last_matches_json
for everyone) when TELEGRAM_BOT_TOKEN isn't set, or a given worker has no
telegram_chat_id on file yet — so this never fails just because Telegram
isn't configured.
"""
import asyncio
import json
import logging
import os

from sqlalchemy.orm import Session

from .models import WorkerDB
from .worker_store import worker_to_profile
from .rules_engine import run_match

log = logging.getLogger("haq-saathi-broadcast")

TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")


def _previously_eligible_ids(worker: WorkerDB) -> set[str]:
    if not worker.last_matches_json:
        return set()
    try:
        data = json.loads(worker.last_matches_json)
    except (ValueError, TypeError):
        return set()
    return {m["scheme_id"] for m in data.get("matches", []) if m.get("eligible")}


def _notification_text(worker: WorkerDB, new_matches: list) -> str:
    names = "، ".join(m.name_hi for m in new_matches)
    greeting = f"नमस्ते {worker.name}!" if worker.name else "नमस्ते!"
    return (
        f"{greeting} आपके लिए एक नई योजना के लिए योग्यता बनी है: {names}। "
        f"हक़ साथी में पूरी जानकारी, ज़रूरी दस्तावेज़ और आवेदन कैसे करें — सब देख सकते हैं।"
    )


async def _send_all(messages: list[tuple[str, str]]) -> int:
    from telegram import Bot

    bot = Bot(token=TELEGRAM_BOT_TOKEN)
    sent = 0
    for chat_id, text in messages:
        try:
            await bot.send_message(chat_id=chat_id, text=text)
            sent += 1
        except Exception:
            log.exception("Telegram send failed for chat_id %s", chat_id)
    return sent


def broadcast_new_matches(db: Session) -> dict:
    if not TELEGRAM_BOT_TOKEN:
        log.info("TELEGRAM_BOT_TOKEN not set — re-checking eligibility for everyone, but no Telegram send.")

    checked = 0
    to_send: list[tuple[str, str]] = []
    workers = db.query(WorkerDB).all()

    for worker in workers:
        checked += 1
        profile = worker_to_profile(worker)
        if not profile.model_dump(exclude_none=True):
            continue  # bare row (e.g. Telegram-linked but never answered onboarding yet)

        before_ids = _previously_eligible_ids(worker)
        result = run_match(profile, "hi")
        new_matches = [m for m in result.matches if m.eligible and m.scheme_id not in before_ids]

        worker.last_matches_json = result.model_dump_json()
        db.commit()

        if new_matches and worker.telegram_chat_id:
            to_send.append((worker.telegram_chat_id, _notification_text(worker, new_matches)))

    sent = 0
    if to_send and TELEGRAM_BOT_TOKEN:
        sent = asyncio.run(_send_all(to_send))

    return {"checked": checked, "eligible_to_notify": len(to_send), "notified": sent}
