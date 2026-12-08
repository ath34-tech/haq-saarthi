"""
Persistence for Feature 2 ("apply from chat" + document archive).

Two independent record types, both scoped to a worker's phone number:
  - ApplicationDB   — "I want to apply for scheme S07 / document aadhaar",
                       with whatever details the chat collected.
  - UploadedDocumentDB — a document the worker already has, uploaded with a
                       worker-given label (typed or spoken-then-transcribed).

Uploaded files are written to disk under UPLOAD_DIR/<phone>/, same pattern
as a normal Django/Flask media folder — fine for hackathon scale, swap for
object storage later without changing the API shape.
"""
import json
import os
from datetime import datetime

from sqlalchemy.orm import Session

from .models import ApplicationDB, ApplicationOut, UploadedDocumentDB, UploadedDocumentOut
from .schemes_loader import get_schemes
from .documents_loader import get_document_guide

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./data/uploads")


def _scheme_name_hi(scheme_id: str) -> str | None:
    for scheme in get_schemes()["schemes"]:
        if scheme["id"] == scheme_id:
            return scheme["name_hi"]
    return None


def _target_name_hi(kind: str, target_id: str) -> str | None:
    if kind == "scheme":
        return _scheme_name_hi(target_id)
    guide = get_document_guide(target_id)
    return guide["name_hi"] if guide else None


def create_application(db: Session, phone: str, kind: str, target_id: str, details: dict) -> ApplicationDB:
    application = ApplicationDB(
        phone=phone,
        kind=kind,
        target_id=target_id,
        target_name_hi=_target_name_hi(kind, target_id),
        details_json=json.dumps(details, ensure_ascii=False),
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


def list_applications(db: Session, phone: str) -> list[ApplicationDB]:
    return (
        db.query(ApplicationDB)
        .filter(ApplicationDB.phone == phone)
        .order_by(ApplicationDB.created_at.desc())
        .all()
    )


def application_to_out(application: ApplicationDB) -> ApplicationOut:
    return ApplicationOut(
        id=application.id,
        kind=application.kind,
        target_id=application.target_id,
        target_name_hi=application.target_name_hi,
        details=json.loads(application.details_json or "{}"),
        status=application.status,
        created_at=application.created_at,
    )


def save_uploaded_document(
    db: Session,
    phone: str,
    document_id: str | None,
    label: str,
    filename: str,
    content: bytes,
    content_type: str | None,
) -> UploadedDocumentDB:
    phone_dir = os.path.join(UPLOAD_DIR, phone)
    os.makedirs(phone_dir, exist_ok=True)
    safe_name = f"{int(datetime.utcnow().timestamp() * 1000)}_{os.path.basename(filename or 'upload')}"
    path = os.path.join(phone_dir, safe_name)
    with open(path, "wb") as f:
        f.write(content)

    document = UploadedDocumentDB(
        phone=phone,
        document_id=document_id or None,
        label=label,
        file_path=path,
        content_type=content_type,
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


def list_documents(db: Session, phone: str) -> list[UploadedDocumentDB]:
    return (
        db.query(UploadedDocumentDB)
        .filter(UploadedDocumentDB.phone == phone)
        .order_by(UploadedDocumentDB.created_at.desc())
        .all()
    )


def get_uploaded_document(db: Session, phone: str, document_record_id: int) -> UploadedDocumentDB | None:
    return (
        db.query(UploadedDocumentDB)
        .filter(UploadedDocumentDB.phone == phone, UploadedDocumentDB.id == document_record_id)
        .first()
    )


def document_to_out(document: UploadedDocumentDB) -> UploadedDocumentOut:
    return UploadedDocumentOut(
        id=document.id,
        document_id=document.document_id,
        label=document.label,
        url=f"/worker/{document.phone}/documents/{document.id}/file",
        created_at=document.created_at,
    )
