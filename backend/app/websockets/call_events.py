"""WebSocket manager for real-time call events pushed to agent UI."""

import logging
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()
logger = logging.getLogger(__name__)


class CallEventManager:
    """Manages WebSocket connections per call session."""

    def __init__(self):
        self._connections: dict[str, list[WebSocket]] = {}

    async def connect(self, session_id: str, ws: WebSocket):
        await ws.accept()
        self._connections.setdefault(session_id, []).append(ws)
        logger.info(f"WS connected for session {session_id}")

    def disconnect(self, session_id: str, ws: WebSocket):
        conns = self._connections.get(session_id, [])
        if ws in conns:
            conns.remove(ws)
        if not conns:
            self._connections.pop(session_id, None)
        logger.info(f"WS disconnected for session {session_id}")

    async def send(self, session_id: str, data: dict):
        conns = self._connections.get(session_id, [])
        dead = []
        for ws in conns:
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(session_id, ws)


# Singleton
call_event_manager = CallEventManager()


@router.websocket("/ws/call/{session_id}")
async def call_events_ws(websocket: WebSocket, session_id: str):
    await call_event_manager.connect(session_id, websocket)
    try:
        while True:
            # Keep alive; receive any agent actions
            data = await websocket.receive_json()
            # Could handle agent_note, mute events, etc.
            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        call_event_manager.disconnect(session_id, websocket)
