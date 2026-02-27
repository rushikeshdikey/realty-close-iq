"""Telephony routes — call initiation, hangup, WebRTC token, webhooks"""

import asyncio
import base64
import json
import logging

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.config import get_settings
from app.database import get_db, async_session
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.call_session import CallSession
from app.models.did_number import DIDNumber
from app.models.enums import Role, LeadStatus
from app.models.project import Project
from app.schemas.telephony import (
    CallInitiateRequest, CallInitiateResponse,
    CallHangupRequest, WebRTCTokenResponse, CallStatusResponse,
)
from app.services.telephony_service import (
    initiate_call, hangup_call, start_audio_streaming,
    start_recording, generate_webrtc_token, verify_webhook_signature,
)
from app.services.ai_call_controller import AICallController, get_controller, remove_controller
from app.websockets.call_events import call_event_manager

router = APIRouter()
settings = get_settings()
logger = logging.getLogger(__name__)


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.post("/initiate", response_model=CallInitiateResponse)
async def initiate(
    body: CallInitiateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Initiate an outbound call to a lead."""
    # Verify lead
    query = select(Lead).where(
        Lead.id == body.leadId,
        Lead.builderId == current_user.builderId,
    )
    if current_user.role != Role.BUILDER_ADMIN:
        query = query.where(Lead.agentId == current_user.id)

    result = await db.execute(query)
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    # Get agent's DID number (or default for builder)
    did_result = await db.execute(
        select(DIDNumber).where(
            DIDNumber.builderId == current_user.builderId,
            DIDNumber.isActive == True,
        ).order_by(
            # Prefer agent-assigned DID
            (DIDNumber.assignedAgentId == current_user.id).desc()
        ).limit(1)
    )
    did = did_result.scalar_one_or_none()
    if not did:
        raise HTTPException(
            status_code=400,
            detail="No DID number configured. Please add a DID number in settings.",
        )

    # Create call session
    session_id = _cuid()
    to_number = lead.phone if lead.phone.startswith("+") else f"+91{lead.phone}"

    call_session = CallSession(
        id=session_id,
        leadId=body.leadId,
        agentId=current_user.id,
        callStatus="initiating",
        callerNumber=did.phoneNumber,
        calleeNumber=to_number,
        callDirection="outbound",
    )
    db.add(call_session)

    # Update lead status
    if lead.status == LeadStatus.NEW:
        lead.status = LeadStatus.CONTACTED

    await db.flush()

    # Place call via Telnyx
    webhook_url = f"{settings.BACKEND_URL}/api/v1/telephony/webhook"
    client_state = base64.b64encode(json.dumps({"sessionId": session_id}).encode()).decode()
    logger.info(f"Initiating call: to={to_number}, from={did.phoneNumber}, webhook_url={webhook_url}, BACKEND_URL={settings.BACKEND_URL}")

    try:
        telnyx_result = await initiate_call(
            from_number=did.phoneNumber,
            to_number=to_number,
            webhook_url=webhook_url,
            client_state=client_state,
        )

        call_session.telephonyCallId = telnyx_result["call_control_id"]
        call_session.callStatus = "initiated"
        await db.flush()

        return CallInitiateResponse(
            sessionId=session_id,
            telephonyCallId=telnyx_result["call_control_id"],
            status="initiated",
        )
    except Exception as e:
        call_session.callStatus = "failed"
        call_session.hangupCause = str(e)
        await db.flush()
        logger.error(f"Failed to initiate call: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to place call: {str(e)}")


@router.post("/hangup")
async def hangup(
    body: CallHangupRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Hang up an active call."""
    result = await db.execute(
        select(CallSession).where(
            CallSession.id == body.sessionId,
            CallSession.agentId == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session or not session.telephonyCallId:
        raise HTTPException(status_code=404, detail="Active call not found")

    try:
        await hangup_call(session.telephonyCallId)
        session.callStatus = "completed"
        session.hangupSource = "agent"
        await db.flush()
    except Exception as e:
        logger.error(f"Failed to hangup: {e}")

    return {"success": True}


@router.get("/webrtc-token", response_model=WebRTCTokenResponse)
async def webrtc_token(
    current_user: Agent = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate WebRTC credentials for the agent's browser."""
    # Find agent's DID
    did_result = await db.execute(
        select(DIDNumber).where(
            DIDNumber.builderId == current_user.builderId,
            DIDNumber.isActive == True,
        ).limit(1)
    )
    did = did_result.scalar_one_or_none()

    try:
        cred = await generate_webrtc_token()
        return WebRTCTokenResponse(
            token=cred["token"],
            sipUsername=cred["sip_username"],
            sipPassword=cred["sip_password"],
            callerIdNumber=did.phoneNumber if did else "",
        )
    except Exception as e:
        logger.error(f"Failed to generate WebRTC token: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate WebRTC credentials")


@router.post("/webhook")
async def telnyx_webhook(request: Request):
    """Handle Telnyx call event webhooks.

    NOTE: DB session is acquired lazily so webhook receipt is logged even
    when the connection pool is saturated.
    """
    logger.info(f"=== WEBHOOK RECEIVED === method={request.method} url={request.url}")
    # Verify webhook signature
    request_body = await request.body()
    logger.info(f"Webhook body length: {len(request_body)} bytes")
    if not verify_webhook_signature(request_body.decode(), request.headers):
        logger.warning("Invalid webhook signature received")
        # Don't reject — Telnyx requires 200 OK; log and ignore

    body = json.loads(request_body)
    event_data = body.get("data", {})
    event_type = event_data.get("event_type", "")
    payload = event_data.get("payload", {})
    logger.info(f"Webhook event_type: {event_type}")

    # Decode client_state to get session ID (no DB needed)
    client_state_b64 = payload.get("client_state", "")
    session_id = None
    if client_state_b64:
        try:
            decoded = json.loads(base64.b64decode(client_state_b64))
            session_id = decoded.get("sessionId")
        except Exception:
            pass

    call_control_id = payload.get("call_control_id", "")
    logger.info(f"Webhook: {event_type}, session_id={session_id}, call_control_id={call_control_id}")

    # Acquire DB session lazily (not via Depends) so webhook receipt is
    # always logged even when the pool is saturated.
    try:
        async with async_session() as db:
            # If no session_id from client_state, look up by call_control_id
            if not session_id and call_control_id:
                result = await db.execute(
                    select(CallSession).where(CallSession.telephonyCallId == call_control_id)
                )
                session = result.scalar_one_or_none()
                if session:
                    session_id = session.id

            if not session_id:
                logger.warning(f"Webhook received but no session found: {event_type}")
                return {"status": "ok"}

            # Fetch session
            result = await db.execute(select(CallSession).where(CallSession.id == session_id))
            session = result.scalar_one_or_none()
            if not session:
                return {"status": "ok"}

            logger.info(f"Webhook processing: {event_type} for session {session_id}")

            if event_type == "call.initiated":
                session.callStatus = "initiated"
                session.telephonyCallId = call_control_id

            elif event_type == "call.ringing":
                session.callStatus = "ringing"
                await call_event_manager.send(session_id, {
                    "type": "call_status",
                    "status": "ringing",
                })

            elif event_type == "call.answered":
                session.callStatus = "answered"
                await call_event_manager.send(session_id, {
                    "type": "call_status",
                    "status": "answered",
                })

                # Start audio streaming for STT
                try:
                    stream_url = f"wss://{settings.BACKEND_URL.replace('http://', '').replace('https://', '')}/ws/audio/{session_id}"
                    await start_audio_streaming(call_control_id, stream_url)
                except Exception as e:
                    logger.error(f"Failed to start audio streaming: {e}")

                # Start recording
                try:
                    await start_recording(call_control_id)
                except Exception as e:
                    logger.error(f"Failed to start recording: {e}")

                # Create AI Call Controller for this session
                logger.info(f"Creating AI controller for session {session_id}, call_control_id={call_control_id}")
                try:
                    # Fetch lead + project info for AI context
                    lead_result = await db.execute(
                        select(Lead).where(Lead.id == session.leadId)
                    )
                    lead = lead_result.scalar_one_or_none()

                    project_info = {
                        "builderName": "CloseIQ",
                        "projectName": "Property",
                        "location": "",
                        "configs": [],
                        "priceRange": "",
                        "amenities": [],
                    }
                    lead_info = {
                        "name": lead.name if lead else "Customer",
                        "budget": "",
                        "configPref": "",
                        "source": "",
                        "language": "hi-IN",
                    }

                    if lead:
                        lead_info["budget"] = str(lead.budget) if lead.budget else ""
                        lead_info["configPref"] = lead.configPref or ""
                        lead_info["source"] = lead.source or ""
                        lead_info["language"] = lead.language or "hi-IN"

                        if lead.projectId:
                            proj_result = await db.execute(
                                select(Project).where(Project.id == lead.projectId)
                            )
                            project = proj_result.scalar_one_or_none()
                            if project:
                                project_info["projectName"] = project.name
                                project_info["location"] = project.location or ""

                    controller = AICallController(
                        session_id=session_id,
                        call_control_id=call_control_id,
                        lead_info=lead_info,
                        project_info=project_info,
                    )

                    # Speak greeting in background (don't block webhook response)
                    asyncio.create_task(controller.speak_greeting())

                except Exception as e:
                    logger.error(f"Failed to create AI controller: {e}")

            elif event_type == "call.hangup":
                session.callStatus = "completed"
                session.hangupCause = payload.get("hangup_cause", "normal_clearing")
                session.hangupSource = payload.get("hangup_source", "unknown")

                duration = payload.get("duration_seconds")
                if duration:
                    session.durationSeconds = int(duration)

                # Save AI conversation transcript if controller exists
                ctrl = get_controller(session_id)
                if ctrl:
                    transcript_text = ctrl.get_full_transcript()
                    if transcript_text:
                        session.transcript = transcript_text
                    ctrl.cleanup()

                await call_event_manager.send(session_id, {
                    "type": "call_status",
                    "status": "completed",
                    "hangupCause": session.hangupCause,
                    "durationSeconds": session.durationSeconds,
                })

            elif event_type == "call.recording.saved":
                recording_url = payload.get("recording_urls", {}).get("mp3")
                if recording_url:
                    session.recordingUrl = recording_url

            elif event_type in ("call.speak.started", "call.speak.ended",
                                "call.playback.started", "call.playback.ended"):
                # Audio events — log but no state change needed
                logger.debug(f"Audio event {event_type} for session {session_id}")

            await db.commit()

    except Exception as e:
        logger.error(f"Webhook DB error for {event_type}: {e}")

    return {"status": "ok"}


@router.get("/call-status/{session_id}", response_model=CallStatusResponse)
async def call_status(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(
        select(CallSession).where(CallSession.id == session_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    return CallStatusResponse(
        sessionId=session.id,
        status=session.callStatus or "unknown",
        durationSeconds=session.durationSeconds,
        telephonyCallId=session.telephonyCallId,
    )
