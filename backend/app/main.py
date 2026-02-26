import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import auth, leads, projects, agents, calls, scripts, follow_ups, ai, ai_demo, sarvam, telephony
from app.routers.settings import router as settings_router
from app.websockets import call_events, audio_stream

logging.basicConfig(level=logging.INFO)
settings = get_settings()

app = FastAPI(
    title="CloseIQ API",
    description="AI Sales Co-Pilot for Real Estate — Backend API",
    version="1.0.0",
)

# CORS
origins = [o.strip() for o in settings.CORS_ORIGINS.split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# REST routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(leads.router, prefix="/api/v1/leads", tags=["leads"])
app.include_router(projects.router, prefix="/api/v1/projects", tags=["projects"])
app.include_router(agents.router, prefix="/api/v1/agents", tags=["agents"])
app.include_router(calls.router, prefix="/api/v1/calls", tags=["calls"])
app.include_router(scripts.router, prefix="/api/v1/scripts", tags=["scripts"])
app.include_router(follow_ups.router, prefix="/api/v1/followups", tags=["followups"])
app.include_router(ai.router, prefix="/api/v1/ai", tags=["ai"])
app.include_router(ai_demo.router, prefix="/api/v1/ai-demo", tags=["ai-demo"])
app.include_router(sarvam.router, prefix="/api/v1/sarvam", tags=["sarvam"])
app.include_router(telephony.router, prefix="/api/v1/telephony", tags=["telephony"])
app.include_router(settings_router, prefix="/api/v1/settings", tags=["settings"])

# WebSocket routers
app.include_router(call_events.router, tags=["websockets"])
app.include_router(audio_stream.router, tags=["websockets"])


@app.get("/health")
async def health():
    return {"status": "ok", "service": "closeiq-backend"}
