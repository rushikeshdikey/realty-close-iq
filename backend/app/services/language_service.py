"""Multi-language support for CloseIQ.

Supports: Hindi (hi-IN), English (en-IN), Marathi (mr-IN),
Tamil (ta-IN), Telugu (te-IN), Kannada (kn-IN), Gujarati (gu-IN).
"""

import logging

logger = logging.getLogger(__name__)

# Language config — maps language codes to Sarvam STT/TTS params and AI prompt instructions
SUPPORTED_LANGUAGES = {
    "hi-IN": {
        "name": "Hindi",
        "stt_code": "hi-IN",
        "tts_code": "hi-IN",
        "tts_speaker": "priya",
        "prompt_instruction": "Speak in natural Hindi/Hinglish (mix of Hindi and English, the way Indian sales agents actually talk).",
        "greeting": "Namaste",
    },
    "en-IN": {
        "name": "English (India)",
        "stt_code": "en-IN",
        "tts_code": "en-IN",
        "tts_speaker": "priya",
        "prompt_instruction": "Speak in natural conversational English (Indian English style).",
        "greeting": "Hello",
    },
    "mr-IN": {
        "name": "Marathi",
        "stt_code": "mr-IN",
        "tts_code": "mr-IN",
        "tts_speaker": "priya",
        "prompt_instruction": "Speak in natural Marathi (the way a real Pune/Mumbai resident would talk on phone). Mix in English words for real estate terms.",
        "greeting": "Namaskar",
    },
    "ta-IN": {
        "name": "Tamil",
        "stt_code": "ta-IN",
        "tts_code": "ta-IN",
        "tts_speaker": "priya",
        "prompt_instruction": "Speak in natural Tamil (the way a real Chennai resident would talk on phone). Mix in English words for real estate terms like BHK, RERA, EMI.",
        "greeting": "Vanakkam",
    },
    "te-IN": {
        "name": "Telugu",
        "stt_code": "te-IN",
        "tts_code": "te-IN",
        "tts_speaker": "priya",
        "prompt_instruction": "Speak in natural Telugu (the way a real Hyderabad resident would talk on phone). Mix in English words for real estate terms.",
        "greeting": "Namaskaram",
    },
    "kn-IN": {
        "name": "Kannada",
        "stt_code": "kn-IN",
        "tts_code": "kn-IN",
        "tts_speaker": "priya",
        "prompt_instruction": "Speak in natural Kannada (the way a real Bangalore resident would talk on phone). Mix in English words for real estate terms.",
        "greeting": "Namaskara",
    },
    "gu-IN": {
        "name": "Gujarati",
        "stt_code": "gu-IN",
        "tts_code": "gu-IN",
        "tts_speaker": "priya",
        "prompt_instruction": "Speak in natural Gujarati (the way a real Ahmedabad resident would talk on phone). Mix in English words for real estate terms.",
        "greeting": "Kem cho",
    },
}

# City-to-language mapping for auto-detection
CITY_LANGUAGE_MAP = {
    # Maharashtra (Marathi)
    "pune": "mr-IN",
    "mumbai": "hi-IN",  # Mumbai is cosmopolitan, default Hindi
    "navi mumbai": "hi-IN",
    "thane": "mr-IN",
    "nagpur": "mr-IN",
    "nashik": "mr-IN",
    # Tamil Nadu (Tamil)
    "chennai": "ta-IN",
    "coimbatore": "ta-IN",
    "madurai": "ta-IN",
    # Telangana / Andhra (Telugu)
    "hyderabad": "te-IN",
    "secunderabad": "te-IN",
    "visakhapatnam": "te-IN",
    "vijayawada": "te-IN",
    # Karnataka (Kannada)
    "bangalore": "kn-IN",
    "bengaluru": "kn-IN",
    "mysore": "kn-IN",
    # Gujarat (Gujarati)
    "ahmedabad": "gu-IN",
    "surat": "gu-IN",
    "vadodara": "gu-IN",
    "rajkot": "gu-IN",
    # North India (Hindi)
    "delhi": "hi-IN",
    "new delhi": "hi-IN",
    "noida": "hi-IN",
    "gurgaon": "hi-IN",
    "gurugram": "hi-IN",
    "ghaziabad": "hi-IN",
    "lucknow": "hi-IN",
    "jaipur": "hi-IN",
    "chandigarh": "hi-IN",
    "kolkata": "hi-IN",
    "indore": "hi-IN",
    "bhopal": "hi-IN",
}


def detect_language_from_city(city: str) -> str:
    """Detect most likely language from city name."""
    if not city:
        return "hi-IN"
    return CITY_LANGUAGE_MAP.get(city.lower().strip(), "hi-IN")


def detect_language_from_location(location: str) -> str:
    """Detect language from a location string (may contain city + state)."""
    if not location:
        return "hi-IN"
    location_lower = location.lower()
    for city, lang in CITY_LANGUAGE_MAP.items():
        if city in location_lower:
            return lang
    return "hi-IN"


def get_language_config(language_code: str) -> dict:
    """Get full language configuration."""
    return SUPPORTED_LANGUAGES.get(language_code, SUPPORTED_LANGUAGES["hi-IN"])


def get_prompt_instruction(language_code: str) -> str:
    """Get AI prompt instruction for a language."""
    config = get_language_config(language_code)
    return config["prompt_instruction"]


def get_tts_params(language_code: str) -> dict:
    """Get Sarvam TTS parameters for a language."""
    config = get_language_config(language_code)
    return {
        "language": config["tts_code"],
        "speaker": config["tts_speaker"],
    }


def get_stt_language(language_code: str) -> str:
    """Get Sarvam STT language code."""
    config = get_language_config(language_code)
    return config["stt_code"]


def list_supported_languages() -> list[dict]:
    """List all supported languages with their codes."""
    return [
        {"code": code, "name": config["name"], "greeting": config["greeting"]}
        for code, config in SUPPORTED_LANGUAGES.items()
    ]
