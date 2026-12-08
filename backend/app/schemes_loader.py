"""
Loads schemes.json (maintained by Claude in llm-communication/) once at startup
and keeps it in memory. The auto-update cron job (scraper/) rewrites this file
after admin approval — call reload_schemes() after that happens.
"""
import json
import threading
from .config import settings

_lock = threading.Lock()
_schemes_cache: dict | None = None


def load_schemes() -> dict:
    global _schemes_cache
    with _lock:
        with open(settings.SCHEMES_JSON_PATH, "r", encoding="utf-8") as f:
            _schemes_cache = json.load(f)
        return _schemes_cache


def get_schemes() -> dict:
    if _schemes_cache is None:
        return load_schemes()
    return _schemes_cache


def reload_schemes() -> dict:
    """Call this after the admin approves a scheme update from the scraper."""
    return load_schemes()


def get_scheme(scheme_id: str) -> dict | None:
    """Single scheme lookup by id — used by GET /schemes/{id}, which the
    'prepare application review card' flow (decision-log D-021) calls to
    show a scheme's real name/benefit/apply_at before the worker confirms."""
    for scheme in get_schemes()["schemes"]:
        if scheme["id"] == scheme_id:
            return scheme
    return None
