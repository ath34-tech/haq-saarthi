"""
Loads document-guides.json (maintained by Claude in llm-communication/) once
at startup. Mirrors schemes_loader.py's pattern.
"""
import json
import threading
import os

_lock = threading.Lock()
_guides_cache: dict | None = None

DOCUMENT_GUIDES_PATH = os.getenv("DOCUMENT_GUIDES_PATH", "./data/document_guides.json")


def load_document_guides() -> dict:
    global _guides_cache
    with _lock:
        with open(DOCUMENT_GUIDES_PATH, "r", encoding="utf-8") as f:
            _guides_cache = json.load(f)
        return _guides_cache


def get_document_guides() -> dict:
    if _guides_cache is None:
        return load_document_guides()
    return _guides_cache


def get_document_guide(doc_id: str) -> dict | None:
    guides = get_document_guides()
    for g in guides["document_guides"]:
        if g["id"] == doc_id:
            return g
    return None
