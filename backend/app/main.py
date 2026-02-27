import asyncio
import logging

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import auth, leads, projects, agents, calls, scripts, follow_ups, ai, ai_demo, sarvam, telephony
from app.routers.settings import router as settings_router
from app.routers import portal_ingest, site_visits, lead_scoring, whatsapp, follow_up_sequences
from app.websockets import call_events, audio_stream

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
settings = get_settings()


async def _background_processor():
    """Periodic background task for auto-calls and follow-up sequences."""
    from app.database import async_session
    from app.services.auto_call_service import process_pending_auto_calls
    from app.services.follow_up_sequence_service import process_due_sequences

    # Wait 60s after startup before first run to let connections stabilize
    await asyncio.sleep(60)

    while True:
        try:
            async with asyncio.timeout(45):  # hard timeout per cycle
                async with async_session() as db:
                    await process_pending_auto_calls()
                    await process_due_sequences(db)
                    await db.commit()
        except asyncio.TimeoutError:
            logger.warning("Background processor timed out, will retry next cycle")
        except Exception:
            logger.exception("Background processor error")
        await asyncio.sleep(120)  # Run every 2 minutes (reduced frequency to save DB connections)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start background tasks on app startup."""
    task = asyncio.create_task(_background_processor())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title="CloseIQ API",
    description="AI Sales Co-Pilot for Real Estate — Backend API",
    version="1.0.0",
    lifespan=lifespan,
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
app.include_router(portal_ingest.router, prefix="/api/v1/portal", tags=["portal-ingest"])
app.include_router(site_visits.router, prefix="/api/v1/site-visits", tags=["site-visits"])
app.include_router(lead_scoring.router, prefix="/api/v1/leads", tags=["lead-scoring"])
app.include_router(whatsapp.router, prefix="/api/v1/whatsapp", tags=["whatsapp"])
app.include_router(follow_up_sequences.router, prefix="/api/v1/sequences", tags=["follow-up-sequences"])

# WebSocket routers
app.include_router(call_events.router, tags=["websockets"])
app.include_router(audio_stream.router, tags=["websockets"])


@app.get("/health")
async def health():
    return {"status": "ok", "service": "closeiq-backend"}
