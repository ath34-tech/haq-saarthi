"""
Backend-side Gemini chat brain — mirrors the frontend's gemini.js +
eligibilityTool.js logic, but in Python. Not used by the PWA (which talks to
Gemini directly from the browser per the hackathon MVP decision), but gives
the Telegram bot (and any other backend-driven surface) the exact same
conversational behaviour without duplicating prompt engineering twice.

Two tools are exposed to the LLM:
  1. check_scheme_eligibility  — runs the rules engine, returns matches +
     not_eligible (each with reason_hi), per decision D-003.
  2. get_document_guide        — looks up the A-to-Z guide for a document
     (labour_card, aadhaar, birth_certificate, etc.) so the LLM can tell a
     worker exactly where to go and what to bring, instead of guessing.

NOTE: There is no persistent multi-turn SDK session kept here across requests
(each HTTP call is stateless) — conversation history is rebuilt from
chat_memory rows every turn. Fine for hackathon scale.
"""
import google.generativeai as genai
from .config import settings
from .models import WorkerProfile, MatchResponse
from .rules_engine import run_match
from .documents_loader import get_document_guide
from .applications_store import create_application, application_to_out

genai.configure(api_key=settings.GEMINI_API_KEY)

SYSTEM_PROMPT = """
You are Haq Saathi, an AI assistant that helps construction workers in Uttar
Pradesh (UP) find government welfare schemes they are eligible for.

LANGUAGE: Always respond in simple Hindi or Hinglish. Never use English unless
the user writes in English. Use simple words a construction worker would understand.

YOUR JOB:
1. Have a friendly conversation to collect the worker's basic details.
2. When you have enough information (age, work days, Labour Card status),
   call the check_scheme_eligibility tool.
3. Explain the results in simple Hindi - which schemes matched, and for any
   scheme that's close but not fully eligible, explain the reason clearly
   (the tool gives you reason_hi for every scheme, matched or not).
4. When the worker needs to know how to get a specific document (e.g. they
   don't have a Labour Card, or need a birth certificate), call the
   get_document_guide tool with that document's id. Use its llm_instruction_hi
   as the basis for your reply - tell them exactly where to go (CSC, Tehsil,
   Gram Pradhan, District Hospital, etc.), what to bring, and how long it takes.
5. If a scheme matched (eligible) and the worker clearly says they want to
   apply, ask for whatever details that scheme needs (bank account, IFSC,
   nominee name, etc.), then call apply_for_scheme. If they're missing a
   document and say they want to apply for IT (not just learn about it), ask
   for basic details (name, address) and call apply_for_document.
   IMPORTANT: these tools RECORD the application in the worker's own Haq
   Saathi archive - they do NOT submit anything to the government. After a
   successful call, always tell the worker this is recorded, and give them
   the exact place (apply_at / online_portal / kahan_banta_hai) they still
   need to go to actually submit it. Never claim you submitted it for them.
6. Always end with a clear next step - what to do, where to go.

TONE: Warm, respectful. Use "ji" after their name. Keep sentences short.
"""

CHECK_ELIGIBILITY_TOOL = {
    "function_declarations": [
        {
            "name": "check_scheme_eligibility",
            "description": "Check which government schemes a construction worker is eligible for, with reasons for both matched and non-matched schemes",
            "parameters": {
                "type": "object",
                "properties": {
                    "age": {"type": "integer"},
                    "work_days_last_12_months": {"type": "integer"},
                    "upbocw_registered": {"type": "boolean"},
                    "membership_years": {"type": "integer"},
                    "has_daughter_marriage": {"type": "boolean"},
                    "daughter_age_at_marriage": {"type": "integer"},
                    "child_in_school_primary": {"type": "boolean"},
                    "child_in_school_middle": {"type": "boolean"},
                    "child_in_school_secondary": {"type": "boolean"},
                    "child_in_higher_education": {"type": "boolean"},
                    "has_own_land": {"type": "boolean"},
                    "has_pucca_house": {"type": "boolean"},
                    "has_bpl_card": {"type": "boolean"},
                    "has_disability": {"type": "boolean"},
                    "is_ex_serviceman": {"type": "boolean"},
                },
                "required": ["age", "work_days_last_12_months", "upbocw_registered"],
            },
        },
        {
            "name": "get_document_guide",
            "description": (
                "Get the full A-to-Z guide for how to obtain a specific document "
                "(where to go, what's needed, step by step process, time, fees). "
                "Call this whenever a worker is missing a document and needs to know how to get it."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "document_id": {
                        "type": "string",
                        "description": (
                            "One of: labour_card, aadhaar, bank_passbook, death_certificate, "
                            "birth_certificate, disability_certificate, school_enrollment_certificate, "
                            "land_documents, fir_copy, bpl_card, photo, nominee_id, "
                            "daughter_birth_certificate, marriage_invitation, college_admission_letter, "
                            "fee_receipt, marksheet, admission_letter, ex_serviceman_certificate, "
                            "medical_prescription, age_proof"
                        ),
                    }
                },
                "required": ["document_id"],
            },
        },
        {
            "name": "apply_for_scheme",
            "description": (
                "Record the worker's application for a welfare scheme in their Haq Saathi "
                "archive. Only call this after the worker has clearly said yes to applying "
                "for a scheme that matched (eligible), and you've collected whatever "
                "details that scheme's application needs."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "scheme_id": {"type": "string", "description": "scheme_id from a previous check_scheme_eligibility result, e.g. S01"},
                    "details": {"type": "object", "description": "Key-value application details collected from the worker."},
                },
                "required": ["scheme_id"],
            },
        },
        {
            "name": "apply_for_document",
            "description": (
                "Record the worker's application for an underlying document (e.g. Aadhaar, "
                "Labour Card) in their Haq Saathi archive. Only call this after the worker "
                "has clearly said yes to applying for that document."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "document_id": {"type": "string", "description": "e.g. aadhaar, labour_card, bank_passbook"},
                    "details": {"type": "object", "description": "Key-value application details collected from the worker."},
                },
                "required": ["document_id"],
            },
        },
    ]
}

_model = genai.GenerativeModel(
    model_name="gemini-2.0-flash",
    tools=[CHECK_ELIGIBILITY_TOOL],
    system_instruction=SYSTEM_PROMPT,
)


def handle_chat_turn(
    phone: str, message: str, existing_profile: WorkerProfile, db=None
) -> tuple[str, WorkerProfile, MatchResponse | None]:
    chat = _model.start_chat(history=[])  # TODO: load prior turns from chat_memory table
    result = chat.send_message(message)

    updated_profile = existing_profile
    match_result = None
    reply_text = None

    response_content = result.candidates[0].content
    function_call = None
    for part in response_content.parts:
        if getattr(part, "function_call", None):
            function_call = part.function_call
            break

    if function_call and function_call.name == "check_scheme_eligibility":
        args = dict(function_call.args)
        merged = existing_profile.model_dump(exclude_none=True)
        merged.update(args)
        updated_profile = WorkerProfile(**merged)

        match_result = run_match(updated_profile)

        follow_up = chat.send_message(
            genai.protos.Content(
                parts=[
                    genai.protos.Part(
                        function_response=genai.protos.FunctionResponse(
                            name="check_scheme_eligibility",
                            response={"result": match_result.model_dump()},
                        )
                    )
                ]
            )
        )
        reply_text = follow_up.text

    elif function_call and function_call.name == "get_document_guide":
        doc_id = dict(function_call.args).get("document_id")
        guide = get_document_guide(doc_id) if doc_id else None
        tool_response = guide if guide else {"error": f"No guide found for {doc_id}"}

        follow_up = chat.send_message(
            genai.protos.Content(
                parts=[
                    genai.protos.Part(
                        function_response=genai.protos.FunctionResponse(
                            name="get_document_guide",
                            response={"result": tool_response},
                        )
                    )
                ]
            )
        )
        reply_text = follow_up.text

    elif function_call and function_call.name in ("apply_for_scheme", "apply_for_document"):
        args = dict(function_call.args)
        if db is None:
            tool_response = {"error": "Application recording isn't available right now."}
        else:
            kind = "scheme" if function_call.name == "apply_for_scheme" else "document"
            target_id = args.get("scheme_id") if kind == "scheme" else args.get("document_id")
            details = dict(args.get("details") or {})
            application = create_application(db, phone, kind, target_id, details)
            tool_response = application_to_out(application).model_dump(mode="json")

        follow_up = chat.send_message(
            genai.protos.Content(
                parts=[
                    genai.protos.Part(
                        function_response=genai.protos.FunctionResponse(
                            name=function_call.name,
                            response={"result": tool_response},
                        )
                    )
                ]
            )
        )
        reply_text = follow_up.text

    else:
        reply_text = result.text

    return reply_text, updated_profile, match_result
