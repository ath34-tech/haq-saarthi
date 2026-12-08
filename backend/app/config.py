"""
Central configuration for Haq Saathi backend.
Loads from .env file. Copy .env.example to .env and fill in values.
"""
import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./haq_saathi.db")
    SCHEMES_JSON_PATH: str = os.getenv("SCHEMES_JSON_PATH", "./data/schemes.json")
    CORS_ORIGINS: list[str] = os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://localhost:3000"
    ).split(",")

settings = Settings()
