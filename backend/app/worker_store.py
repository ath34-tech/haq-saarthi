"""
Worker profile persistence. This is what makes "Day 2 memory" work — a worker
comes back on a different day/device, gives their phone number, and the full
profile + last match results are restored instead of starting over.
"""
import json
from sqlalchemy.orm import Session
from .models import WorkerDB, WorkerProfile, MatchResponse


def get_worker(db: Session, phone: str) -> WorkerDB | None:
    return db.query(WorkerDB).filter(WorkerDB.phone == phone).first()


def upsert_worker(db: Session, phone: str, profile: WorkerProfile) -> WorkerDB:
    """Merge new profile fields into whatever is already stored (never overwrite with None)."""
    worker = get_worker(db, phone)
    new_fields = profile.model_dump(exclude_none=True)

    if worker is None:
        worker = WorkerDB(
            phone=phone,
            name=new_fields.get("name"),
            profile_json=json.dumps(new_fields),
        )
        db.add(worker)
    else:
        existing = json.loads(worker.profile_json or "{}")
        existing.update(new_fields)
        worker.profile_json = json.dumps(existing)
        if new_fields.get("name"):
            worker.name = new_fields["name"]

    db.commit()
    db.refresh(worker)
    return worker


def save_last_matches(db: Session, phone: str, match_result: MatchResponse):
    worker = get_worker(db, phone)
    if worker is None:
        return
    worker.last_matches_json = match_result.model_dump_json()
    db.commit()


def worker_to_profile(worker: WorkerDB) -> WorkerProfile:
    data = json.loads(worker.profile_json or "{}")
    return WorkerProfile(**data)


def delete_worker(db: Session, phone: str) -> bool:
    worker = get_worker(db, phone)
    if worker is None:
        return False
    db.delete(worker)
    db.commit()
    return True


def set_telegram_chat_id(db: Session, phone: str, chat_id: str) -> WorkerDB:
    """Links a Telegram chat to a phone number (Feature 3). Creates a bare
    worker row if one doesn't exist yet — e.g. someone starts in the Telegram
    bot before ever opening the PWA."""
    worker = get_worker(db, phone)
    if worker is None:
        worker = WorkerDB(phone=phone, profile_json="{}")
        db.add(worker)
    worker.telegram_chat_id = str(chat_id)
    db.commit()
    db.refresh(worker)
    return worker
