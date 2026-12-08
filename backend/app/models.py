"""
Pydantic models (API request/response shapes) + SQLAlchemy ORM models (DB tables).
"""
from __future__ import annotations
from typing import Optional, List
from pydantic import BaseModel, Field
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from sqlalchemy.orm import declarative_base
from datetime import datetime

Base = declarative_base()


class WorkerDB(Base):
    __tablename__ = "worker"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=True)
    profile_json = Column(Text, nullable=False, default="{}")
    last_matches_json = Column(Text, nullable=True)
    telegram_chat_id = Column(String, nullable=True, index=True)  # set once worker taps Start + shares contact in the bot (Feature 3)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class ChatMemoryDB(Base):
    __tablename__ = "chat_memory"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String, index=True, nullable=False)
    role = Column(String, nullable=False)
    text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ApplicationDB(Base):
    """One 'apply from chat' record — either for a welfare scheme (once a
    worker is eligible) or for an underlying document (e.g. applying for a
    Labour Card or Aadhaar itself, when that's what's missing). This is a
    RECORD of the worker's application details inside Haq Saathi, with a
    pointer to where to actually submit it (the scheme/document's apply_at
    or online_portal) — Haq Saathi does not submit to any government portal
    on the worker's behalf; see decision-log D-018 for why."""
    __tablename__ = "application"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String, index=True, nullable=False)
    kind = Column(String, nullable=False)  # "scheme" | "document"
    target_id = Column(String, nullable=False)  # scheme_id or document_id
    target_name_hi = Column(String, nullable=True)
    details_json = Column(Text, nullable=False, default="{}")
    status = Column(String, nullable=False, default="recorded")
    created_at = Column(DateTime, default=datetime.utcnow)


class UploadedDocumentDB(Base):
    """A document photo/file the worker already has, uploaded into their own
    archive — named by them (typed, or spoken and transcribed to text by the
    same voice input the chat already uses)."""
    __tablename__ = "uploaded_document"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String, index=True, nullable=False)
    document_id = Column(String, nullable=True)  # matched document-guides.json id, if any
    label = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    content_type = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class WorkerProfile(BaseModel):
    name: Optional[str] = None
    telegram_contact: Optional[str] = None  # worker's own Telegram username/number, given at signup (optional)
    age: Optional[int] = None
    work_days_last_12_months: Optional[int] = None
    upbocw_registered: Optional[bool] = None
    membership_years: Optional[int] = None

    has_newborn: Optional[bool] = None
    children_count: Optional[int] = None
    child_in_school_primary: Optional[bool] = None
    child_in_school_middle: Optional[bool] = None
    child_in_school_secondary: Optional[bool] = None
    child_in_iti_diploma: Optional[bool] = None
    child_merit_percentage: Optional[int] = None
    child_in_higher_education: Optional[bool] = None
    child_age: Optional[int] = None

    has_daughter_marriage: Optional[bool] = None
    daughter_age_at_marriage: Optional[int] = None

    has_own_land: Optional[bool] = None
    has_pucca_house: Optional[bool] = None
    has_bpl_card: Optional[bool] = None
    has_disability: Optional[bool] = None
    disability_percentage: Optional[int] = None
    is_ex_serviceman: Optional[bool] = None

    death_cause: Optional[str] = None
    death_or_disability_during_work: Optional[bool] = None
    has_nominee: Optional[bool] = None

    class Config:
        extra = "allow"


class MissingCriterionDetail(BaseModel):
    """One unmet criterion, with a pointer to the document guide that helps
    close the gap, when one naturally exists (e.g. missing has_bpl_card ->
    the bpl_card document guide). Not every criterion maps to a document —
    some (age, work days, membership years) are just facts about time/self
    with no document to fetch, so related_document_id is None for those."""
    field: str
    message_hi: str
    related_document_id: Optional[str] = None


class SchemeMatchResult(BaseModel):
    scheme_id: str
    name_hi: str
    name_en: Optional[str] = None
    benefit_hi: str
    benefit_amount: Optional[int] = None
    score: int  # 0-100
    eligible: bool  # true only when score == 100 (all known criteria met)
    reason_hi: str  # ALWAYS present — explains the score in plain Hindi
    met_criteria: List[str] = Field(default_factory=list)
    missing_criteria: List[str] = Field(default_factory=list)          # plain strings, backward-compatible
    missing_criteria_detail: List[MissingCriterionDetail] = Field(default_factory=list)  # structured, with doc links

    # Two DIFFERENT document lists — do not confuse them:
    documents_required: List[str] = Field(default_factory=list)
    # ^ Documents needed to APPLY for this scheme, once eligible. Same list
    #   regardless of current eligibility status — it's what the scheme's
    #   application form always asks for (static, from schemes.json).

    documents_to_become_eligible: List[str] = Field(default_factory=list)
    # ^ Documents that would help PROVE a currently-missing criterion (e.g.
    #   if has_bpl_card is missing, this includes "bpl_card"). Derived live
    #   from missing_criteria_detail. Empty when score == 100 (nothing left
    #   to prove) or when the missing criteria are pure facts with no
    #   corresponding document (e.g. age, work days, membership years).

    apply_at: Optional[str] = None


class MatchResponse(BaseModel):
    gate_passed: bool
    gate_error_hi: Optional[str] = None
    matches: List[SchemeMatchResult] = Field(default_factory=list)       # score > 0, ranked best-first
    not_eligible: List[SchemeMatchResult] = Field(default_factory=list)  # score == 0, with reason_hi


class MatchRequest(BaseModel):
    phone: Optional[str] = None
    profile: WorkerProfile
    lang: str = "hi"  # "hi" | "en" | "hinglish" | "mr" (mr/hinglish fall back to hi content for now)


class WorkerUpsertRequest(BaseModel):
    phone: str
    profile: WorkerProfile


class ChatMessageIn(BaseModel):
    phone: str
    message: str


class ChatMessageOut(BaseModel):
    reply: str
    matches: Optional[List[SchemeMatchResult]] = None
    profile: WorkerProfile


# ---------------------------------------------------------------------------
# Document guide schemas (A-to-Z "how to get this document" instructions)
# ---------------------------------------------------------------------------
class DocumentGuide(BaseModel):
    id: str
    name_hi: str
    name_en: str
    kya_hai_hi: str
    kyun_zaroori_hai_hi: str
    kahan_banta_hai: List[str]
    zaroori_dastavez: List[str]
    process_steps: List[str]
    samay_lagta_hai: str
    fees_hi: str
    online_portal: Optional[str] = None
    tips_hi: List[str] = Field(default_factory=list)
    llm_instruction_hi: str



# ---------------------------------------------------------------------------
# Apply-from-chat + document archive (Feature 2, decision-log D-018)
# ---------------------------------------------------------------------------
class ApplyRequest(BaseModel):
    phone: str
    kind: str  # "scheme" | "document"
    target_id: str  # scheme_id (e.g. "S01") or document_id (e.g. "aadhaar")
    details: dict = Field(default_factory=dict)  # whatever the chat collected (name, address, bank a/c, etc.)


class ApplicationOut(BaseModel):
    id: int
    kind: str
    target_id: str
    target_name_hi: Optional[str] = None
    details: dict
    status: str
    created_at: datetime


class UploadedDocumentOut(BaseModel):
    id: int
    document_id: Optional[str] = None
    label: str
    url: str
    created_at: datetime


class WorkerArchiveResponse(BaseModel):
    applications: List[ApplicationOut] = Field(default_factory=list)
    documents: List[UploadedDocumentOut] = Field(default_factory=list)
