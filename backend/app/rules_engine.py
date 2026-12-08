"""
Pure deterministic rules engine — NO LLM, NO RAG involved in the matching
decision itself (decision D-003). The LLM's only job is to extract fields
from natural Hindi conversation and phrase results back in Hindi — never to
decide eligibility.

Every scheme always gets a reason explaining its score, whether it matched
or not — this is what makes the system auditable/explainable for a government
context, and is what the chatbot uses to tell a worker clearly why a scheme
isn't available to them yet.

Two separate "which documents" questions are answered, deliberately kept
distinct (see models.py SchemeMatchResult docstring):
  1. documents_required            -> needed to APPLY once eligible (static)
  2. documents_to_become_eligible  -> would help PROVE a missing criterion
                                       (derived from missing_criteria_detail)

Language: callers pass lang ("hi" | "en" | "hinglish" | "mr"). The API's
field names (name_hi, benefit_hi, reason_hi, message_hi) are kept as-is for
backward compatibility with the frontend's existing tool/response wiring —
but the VALUE inside them is picked in whichever language was requested
(falling back to Hindi for "mr"/"hinglish" until those get full content
translations too — see decision-log.md D-015).
"""
from typing import Any
from .models import WorkerProfile, SchemeMatchResult, MatchResponse, MissingCriterionDetail
from .schemes_loader import get_schemes


def _text(d: dict, base_key: str, lang: str) -> str:
    """Pick base_key (Hindi) or base_key_en depending on lang, with a safe
    fallback to Hindi if an English field wasn't supplied for something."""
    if lang == "en":
        return d.get(f"{base_key}_en") or d.get(base_key, "")
    return d.get(base_key, "")


def _check_operator(operator: str, value: Any, target: Any) -> bool:
    if operator == "gte":
        return value >= target
    if operator == "lte":
        return value <= target
    if operator == "eq":
        return value == target
    if operator == "between":
        lo, hi = target
        return lo <= value <= hi
    raise ValueError(f"Unknown operator: {operator}")


def check_gate(profile: dict, lang: str = "hi") -> tuple[bool, str | None]:
    schemes = get_schemes()
    for gate in schemes["gate_criteria"]:
        field = gate["field"]
        val = profile.get(field)
        message = _text(gate, "message_hi", lang) or f"ज़रूरी जानकारी उपलब्ध नहीं है: {field}"
        if val is None:
            return False, message
        if not _check_operator(gate["operator"], val, gate["value"]):
            return False, message
    return True, None


_REASON_TEMPLATES = {
    "hi": {
        "full": "आप इस योजना के लिए पूरी तरह योग्य हैं! अभी आवेदन कर सकते हैं।",
        "zero": "अभी इस योजना के लिए योग्य नहीं हैं। कारण: {reasons}",
        "partial": "कुछ शर्तें पूरी होती हैं, लेकिन यह भी चाहिए: {reasons}",
    },
    "en": {
        "full": "You are fully eligible for this scheme! You can apply now.",
        "zero": "Not eligible for this scheme yet. Reason: {reasons}",
        "partial": "Some conditions are met, but this is also needed: {reasons}",
    },
}


def _build_reason(score: int, met: list[str], missing: list[str], lang: str) -> str:
    templates = _REASON_TEMPLATES.get(lang, _REASON_TEMPLATES["hi"])
    reasons = " ; ".join(missing)
    if score == 100:
        return templates["full"]
    if score == 0:
        return templates["zero"].format(reasons=reasons)
    return templates["partial"].format(reasons=reasons)


# ---------------------------------------------------------------------------
# Maps a WorkerProfile field name to the document-guides.json id that would
# help a worker PROVE that fact, where such a document naturally exists.
# Fields left unmapped (age, work_days_last_12_months, membership_years,
# children_count, disability_percentage, child_merit_percentage,
# daughter_age_at_marriage, child_age) are plain facts/numbers with no
# single document to go fetch — the worker just needs time to pass, or the
# fact is self-declared with no separate proof document in our scheme set.
# ---------------------------------------------------------------------------
FIELD_TO_DOCUMENT: dict[str, str] = {
    "upbocw_registered": "labour_card",
    "has_bpl_card": "bpl_card",
    "has_disability": "disability_certificate",
    "has_own_land": "land_documents",
    "has_pucca_house": "land_documents",  # same land record usually establishes this
    "is_ex_serviceman": "ex_serviceman_certificate",
    "has_daughter_marriage": "marriage_invitation",
    "has_newborn": "birth_certificate",
    "child_in_school_primary": "school_enrollment_certificate",
    "child_in_school_middle": "school_enrollment_certificate",
    "child_in_school_secondary": "school_enrollment_certificate",
    "child_in_higher_education": "college_admission_letter",
    "child_in_iti_diploma": "admission_letter",
    "death_cause": "death_certificate",
    "death_or_disability_during_work": "fir_copy",
    "has_nominee": "nominee_id",
}


def check_scheme(scheme: dict, profile: dict, lang: str = "hi") -> SchemeMatchResult:
    met: list[str] = []
    missing: list[str] = []
    missing_detail: list[MissingCriterionDetail] = []

    criteria = scheme.get("extra_criteria", [])
    for c in criteria:
        field = c["field"]
        val = profile.get(field)
        message = _text(c, "message_hi", lang)
        if val is None:
            missing.append(message)
            missing_detail.append(
                MissingCriterionDetail(
                    field=field,
                    message_hi=message,
                    related_document_id=FIELD_TO_DOCUMENT.get(field),
                )
            )
            continue
        try:
            passed = _check_operator(c["operator"], val, c["value"])
        except Exception:
            passed = False
        if passed:
            met.append(message)
        else:
            missing.append(message)
            missing_detail.append(
                MissingCriterionDetail(
                    field=field,
                    message_hi=message,
                    related_document_id=FIELD_TO_DOCUMENT.get(field),
                )
            )

    total = len(criteria)
    score = round((len(met) / total) * 100) if total > 0 else 100

    # Dedupe + drop Nones, preserve order
    seen = set()
    documents_to_become_eligible = []
    for m in missing_detail:
        if m.related_document_id and m.related_document_id not in seen:
            seen.add(m.related_document_id)
            documents_to_become_eligible.append(m.related_document_id)

    return SchemeMatchResult(
        scheme_id=scheme["id"],
        name_hi=_text(scheme, "name_hi", lang),
        name_en=scheme.get("name_en"),
        benefit_hi=_text(scheme, "benefit_hi", lang),
        benefit_amount=scheme.get("benefit_amount"),
        score=score,
        eligible=(score == 100),
        reason_hi=_build_reason(score, met, missing, lang),
        met_criteria=met,
        missing_criteria=missing,
        missing_criteria_detail=missing_detail,
        documents_required=scheme.get("documents_required", []),
        documents_to_become_eligible=documents_to_become_eligible,
        apply_at=scheme.get("apply_at"),
    )


def run_match(profile: WorkerProfile, lang: str = "hi") -> MatchResponse:
    """
    Main entrypoint. Called by:
      - POST /match (directly, from frontend's tool call)
      - the chat pipeline (if/when backend-side chat is wired in)

    Every scheme in schemes.json is evaluated and comes back with a reason,
    whether it ended up in `matches` (score > 0) or `not_eligible` (score == 0).
    Nothing is silently dropped — this is what makes the system explainable.
    `lang` picks which language the text fields come back in (see module
    docstring) — defaults to Hindi.
    """
    profile_dict = profile.model_dump(exclude_none=True)

    gate_passed, gate_error = check_gate(profile_dict, lang)
    if not gate_passed:
        return MatchResponse(gate_passed=False, gate_error_hi=gate_error, matches=[], not_eligible=[])

    schemes = get_schemes()
    results = [check_scheme(s, profile_dict, lang) for s in schemes["schemes"]]

    matched = [r for r in results if r.score > 0]
    matched.sort(key=lambda r: r.score, reverse=True)

    not_eligible = [r for r in results if r.score == 0]

    return MatchResponse(gate_passed=True, matches=matched[:10], not_eligible=not_eligible)
