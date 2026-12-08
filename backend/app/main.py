"""
Haq Saathi Backend — FastAPI entrypoint.

Run with:
    uvicorn app.main:app --reload --port 8000

Endpoints:
    GET  /health                 -> liveness check
    POST /match                  -> run rules engine on a worker profile (the
                                     endpoint the frontend LLM tool calls)
    GET  /worker/{phone}         -> fetch stored profile + last matches (Day 2 memory)
    POST /worker                 -> create/update a worker profile directly
    DELETE /worker/{phone}       -> delete all data for a phone number (privacy)
    POST /chat                   -> optional backend-side chat endpoint (Gemini +
                                     function-calling, same contract as the
                                     frontend's local Gemini integration) — use
                                     this once the Telegram bot needs a shared
                                     chat brain instead of duplicating prompt
                                     logic in Python.
    GET  /admin/pending-changes  -> scraper's proposed scheme updates, awaiting approval
    POST /admin/approve-changes  -> approve + apply a pending scheme update
"""
import os

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from .config import settings
from .db import init_db, get_db
from .models import (
    MatchRequest,
    MatchResponse,
    WorkerUpsertRequest,
    WorkerProfile,
    ChatMessageIn,
    ChatMessageOut,
    ApplyRequest,
    WorkerArchiveResponse,
)
from .rules_engine import run_match
from .worker_store import (
    get_worker,
    upsert_worker,
    save_last_matches,
    worker_to_profile,
    delete_worker,
    set_telegram_chat_id,
)
from .applications_store import (
    create_application,
    list_applications,
    application_to_out,
    save_uploaded_document,
    list_documents as list_uploaded_documents,  # renamed: /documents (document-guides) already owns this name below
    get_uploaded_document,
    document_to_out,
)
from .schemes_loader import load_schemes, get_scheme
from .documents_loader import load_document_guides, get_document_guides, get_document_guide

app = FastAPI(title="Haq Saathi Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()
    load_schemes()
    load_document_guides()


@app.get("/health")
def health():
    return {"status": "ok"}


# ---------------------------------------------------------------------------
# MATCHING — this is the endpoint the frontend's Gemini tool call migrates to.
# See llm-communication/mvp-frontend-only-spec.md "Migration Plan" section.
# ---------------------------------------------------------------------------
@app.post("/match", response_model=MatchResponse)
def match(req: MatchRequest, db: Session = Depends(get_db)):
    result = run_match(req.profile, req.lang)

    if req.phone:
        upsert_worker(db, req.phone, req.profile)
        save_last_matches(db, req.phone, result)

    return result


# ---------------------------------------------------------------------------
# WORKER PROFILE (Day 2 memory)
# ---------------------------------------------------------------------------
@app.get("/worker/{phone}")
def get_worker_endpoint(phone: str, db: Session = Depends(get_db)):
    worker = get_worker(db, phone)
    if worker is None:
        raise HTTPException(status_code=404, detail="Worker not found")

    import json
    last_matches = json.loads(worker.last_matches_json) if worker.last_matches_json else None

    return {
        "phone": worker.phone,
        "name": worker.name,
        "profile": worker_to_profile(worker),
        "last_matches": last_matches,
        "created_at": worker.created_at,
        "updated_at": worker.updated_at,
    }


@app.post("/worker")
def upsert_worker_endpoint(req: WorkerUpsertRequest, db: Session = Depends(get_db)):
    worker = upsert_worker(db, req.phone, req.profile)
    return {"phone": worker.phone, "profile": worker_to_profile(worker)}


@app.delete("/worker/{phone}")
def delete_worker_endpoint(phone: str, db: Session = Depends(get_db)):
    deleted = delete_worker(db, phone)
    if not deleted:
        raise HTTPException(status_code=404, detail="Worker not found")
    return {"deleted": True}


@app.post("/worker/{phone}/telegram-link")
def link_telegram(phone: str, body: dict, db: Session = Depends(get_db)):
    """Called by telegram_bot.py once a worker shares their contact — links
    this phone's Telegram chat_id so Feature 3 broadcasts can reach them."""
    chat_id = body.get("chat_id")
    if chat_id is None:
        raise HTTPException(status_code=400, detail="chat_id required")
    set_telegram_chat_id(db, phone, chat_id)
    return {"linked": True}


# ---------------------------------------------------------------------------
# APPLY FROM CHAT + DOCUMENT ARCHIVE (Feature 2, decision-log D-018)
#
# IMPORTANT — what "apply" means here: Haq Saathi has no access to submit
# forms on UPBOCW's or any other government portal (no API, and scripting a
# submission on a worker's behalf without their verified signature/OTP would
# be unreliable and improper). So /apply RECORDS the worker's application —
# what they want to apply for and the details the chat collected — in their
# own Haq Saathi archive, and the reply always includes exactly where they
# (or a CSC operator) still need to go to actually submit it, taken straight
# from the scheme's apply_at / the document guide's online_portal /
# kahan_banta_hai. This is an honest "application readiness + record-keeping"
# feature, not a claim that Haq Saathi files anything with the government.
# ---------------------------------------------------------------------------
@app.post("/apply")
def apply(req: ApplyRequest, db: Session = Depends(get_db)):
    if req.kind not in ("scheme", "document"):
        raise HTTPException(status_code=400, detail="kind must be 'scheme' or 'document'")
    application = create_application(db, req.phone, req.kind, req.target_id, req.details)
    return application_to_out(application)


@app.get("/worker/{phone}/archive", response_model=WorkerArchiveResponse)
def worker_archive(phone: str, db: Session = Depends(get_db)):
    applications = [application_to_out(a) for a in list_applications(db, phone)]
    documents = [document_to_out(d) for d in list_uploaded_documents(db, phone)]
    return WorkerArchiveResponse(applications=applications, documents=documents)


@app.post("/worker/{phone}/documents")
async def upload_document(
    phone: str,
    label: str = Form(...),
    document_id: str | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    content = await file.read()
    document = save_uploaded_document(db, phone, document_id, label, file.filename, content, file.content_type)
    return document_to_out(document)


@app.get("/worker/{phone}/documents/{document_record_id}/file")
def get_uploaded_document_file(phone: str, document_record_id: int, db: Session = Depends(get_db)):
    document = get_uploaded_document(db, phone, document_record_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return FileResponse(
        document.file_path,
        media_type=document.content_type or "application/octet-stream",
        filename=os.path.basename(document.file_path),
    )


# ---------------------------------------------------------------------------
# CHAT (optional — backend-side Gemini brain, for Telegram bot reuse later)
# ---------------------------------------------------------------------------
@app.post("/chat", response_model=ChatMessageOut)
def chat(req: ChatMessageIn, db: Session = Depends(get_db)):
    from .llm_chat import handle_chat_turn

    worker = get_worker(db, req.phone)
    existing_profile = worker_to_profile(worker) if worker else WorkerProfile()

    reply, updated_profile, match_result = handle_chat_turn(
        phone=req.phone,
        message=req.message,
        existing_profile=existing_profile,
        db=db,
    )

    upsert_worker(db, req.phone, updated_profile)
    if match_result:
        save_last_matches(db, req.phone, match_result)

    return ChatMessageOut(
        reply=reply,
        matches=match_result.matches if match_result else None,
        profile=updated_profile,
    )


# ---------------------------------------------------------------------------
# DOCUMENT GUIDES - A-to-Z "how to get this document" instructions.
# Source of truth: llm-communication/document-guides.json (maintained by Claude).
# The frontend/Telegram LLM can call GET /documents/{doc_id} as a tool whenever
# it needs to explain how to obtain a missing document.
# ---------------------------------------------------------------------------
@app.get("/documents")
def list_documents():
    guides = get_document_guides()
    return {
        "total": len(guides["document_guides"]),
        "documents": [
            {"id": g["id"], "name_hi": g["name_hi"], "name_en": g["name_en"]}
            for g in guides["document_guides"]
        ],
    }


@app.get("/documents/{doc_id}")
def get_document(doc_id: str):
    guide = get_document_guide(doc_id)
    if guide is None:
        raise HTTPException(status_code=404, detail=f"No guide found for document: {doc_id}")
    return guide


# ---------------------------------------------------------------------------
# Single scheme lookup — used by the "prepare application" review-card flow
# (decision-log D-021) to show the scheme's real name/benefit/apply_at
# before the worker taps Apply, without needing a fresh /match call.
# ---------------------------------------------------------------------------
@app.get("/schemes/{scheme_id}")
def get_scheme_endpoint(scheme_id: str):
    scheme = get_scheme(scheme_id)
    if scheme is None:
        raise HTTPException(status_code=404, detail=f"No scheme found: {scheme_id}")
    return scheme


# ---------------------------------------------------------------------------
# ADMIN — scheme auto-update approval loop (see scraper/)
# ---------------------------------------------------------------------------
@app.get("/admin/pending-changes")
def get_pending_changes():
    import os, json
    path = "./data/pending_scheme_changes.json"
    if not os.path.exists(path):
        return {"pending": False}
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


@app.post("/admin/approve-changes")
def approve_changes(db: Session = Depends(get_db)):
    import shutil
    pending_path = "./data/pending_scheme_changes.json"
    schemes_path = settings.SCHEMES_JSON_PATH

    if not os.path.exists(pending_path):
        raise HTTPException(status_code=404, detail="No pending changes")

    import json
    with open(pending_path, "r", encoding="utf-8") as f:
        pending = json.load(f)

    with open(schemes_path, "w", encoding="utf-8") as f:
        json.dump(pending["proposed_schemes"], f, ensure_ascii=False, indent=2)

    os.remove(pending_path)
    load_schemes()  # reload in-memory cache

    from .broadcast import broadcast_new_matches
    broadcast_summary = broadcast_new_matches(db)  # Feature 3: tell newly-eligible workers on Telegram

    return {"applied": True, "broadcast": broadcast_summary}


@app.post("/admin/broadcast-now")
def broadcast_now(db: Session = Depends(get_db)):
    """Manual trigger for Feature 3, for demos: re-checks every stored
    worker against the CURRENT scheme data (no scheme update needed first)
    and Telegram-messages anyone newly eligible since their last check."""
    from .broadcast import broadcast_new_matches
    return broadcast_new_matches(db)
