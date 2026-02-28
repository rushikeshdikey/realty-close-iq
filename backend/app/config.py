from pydantic_settings import BaseSettings
from functools import lru_cache
from pathlib import Path


BACKEND_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/close_iq"

    # Auth (shared secret with NextAuth)
    NEXTAUTH_SECRET: str = "change-me"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRY_HOURS: int = 24

    # Anthropic Claude
    ANTHROPIC_API_KEY: str = ""

    # Sarvam AI
    SARVAM_API_KEY: str = ""
    SARVAM_BASE_URL: str = "https://api.sarvam.ai"

    # ElevenLabs
    ELEVENLABS_API_KEY: str = ""

    # Telnyx Telephony
    TELNYX_API_KEY: str = ""
    TELNYX_PUBLIC_KEY: str = ""
    TELNYX_CALL_CONTROL_APP_ID: str = ""
    TELNYX_CONNECTION_ID: str = ""
    TELNYX_SIP_OUTBOUND_PROFILE_ID: str = ""

    # WhatsApp Business API (Interakt/Wati/Meta)
    WHATSAPP_API_KEY: str = ""
    WHATSAPP_API_URL: str = "https://api.interakt.ai/v1"
    WHATSAPP_PHONE_NUMBER_ID: str = ""

    # App
    CORS_ORIGINS: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"
    FRONTEND_URL: str = "http://localhost:3000"

    # Load env files by absolute path so settings are stable regardless of launch cwd.
    model_config = {
        "env_file": (
            str(BACKEND_DIR / ".env"),
            str(ROOT_DIR / ".env"),
            str(ROOT_DIR / ".env.local"),
        ),
        "extra": "ignore",
    }


@lru_cache
def get_settings() -> Settings:
    return Settings()
