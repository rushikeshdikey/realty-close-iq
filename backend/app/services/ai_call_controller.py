"""AI Call Controller — orchestrates the AI voice agent during live Telnyx calls."""

import asyncio
import logging
import traceback
from typing import Optional

from app.services.ai_agent_service import build_agent_system_prompt, generate_conversation_turn
from app.services.sarvam_service import text_to_speech
from app.services.telephony_service import play_audio, speak_text, hangup_call
from app.websockets.call_events import call_event_manager

logger = logging.getLogger(__name__)

# Global registry of active controllers keyed by session_id
_controllers: dict[str, "AICallController"] = {}


def get_controller(session_id: str) -> Optional["AICallController"]:
    return _controllers.get(session_id)


def remove_controller(session_id: str) -> None:
    _controllers.pop(session_id, None)


class AICallController:
    """Manages the AI voice agent conversation for a single call session."""

    def __init__(
        self,
        session_id: str,
        call_control_id: str,
        lead_info: dict,
        project_info: dict,
    ):
        self.session_id = session_id
        self.call_control_id = call_control_id
        self.lead_info = lead_info
        self.project_info = project_info

        self.conversation_history: list[dict] = []
        self.pending_transcript = ""
        self.is_speaking = False
        self.turn_count = 0
        self.is_ended = False
        self._silence_task: Optional[asyncio.Task] = None
        self._silence_delay = 2.0  # seconds of silence before AI responds

        # Build the agent system prompt
        self.system_prompt = build_agent_system_prompt(project_info, lead_info)

        # Register in global registry
        _controllers[session_id] = self
        logger.info(f"AI controller created for session {session_id}")

    async def speak_greeting(self) -> None:
        """Speak the opening greeting when the call is answered."""
        if self.is_ended:
            return

        try:
            # Generate greeting using Claude
            greeting = await generate_conversation_turn(
                speaker="agent",
                conversation_history=[],
                system_prompt=self.system_prompt,
                turn_number=0,
            )

            if not greeting.strip():
                return

            # Clean any [CALL_END] marker
            greeting = greeting.replace("[CALL_END]", "").strip()

            logger.info(f"[{self.session_id}] AI greeting: {greeting}")

            # Add to conversation history
            self.conversation_history.append({"role": "agent", "text": greeting})
            self.turn_count += 1

            # Push text to frontend
            await call_event_manager.send(self.session_id, {
                "type": "transcript",
                "text": greeting,
                "speaker": "agent",
            })

            # Convert to speech and play
            await self._speak_text(greeting)

        except Exception as e:
            logger.error(f"[{self.session_id}] Greeting failed: {e}\n{traceback.format_exc()}")

    async def on_transcript(self, text: str) -> None:
        """Called when a transcript chunk arrives from Sarvam STT."""
        logger.info(f"[{self.session_id}] Received transcript: '{text[:80]}' (is_speaking={self.is_speaking}, is_ended={self.is_ended})")
        if self.is_ended or self.is_speaking or not text.strip():
            return

        # Accumulate transcript text
        self.pending_transcript += " " + text.strip()

        # Cancel any existing silence timer
        if self._silence_task and not self._silence_task.done():
            self._silence_task.cancel()

        # Start a new silence timer — if no more speech for N seconds, respond
        self._silence_task = asyncio.create_task(self._silence_timeout())

    async def _silence_timeout(self) -> None:
        """Wait for silence, then trigger AI response."""
        try:
            await asyncio.sleep(self._silence_delay)
            # Silence detected — generate response
            if self.pending_transcript.strip():
                lead_text = self.pending_transcript.strip()
                self.pending_transcript = ""
                await self._generate_and_speak(lead_text)
        except asyncio.CancelledError:
            pass  # New speech arrived, timer cancelled

    async def _generate_and_speak(self, lead_text: str) -> None:
        """Generate AI response, convert to speech, play into call."""
        if self.is_ended or self.is_speaking:
            return

        self.is_speaking = True

        try:
            # Add lead's text to history
            self.conversation_history.append({"role": "lead", "text": lead_text})

            # Push lead transcript to frontend
            await call_event_manager.send(self.session_id, {
                "type": "transcript",
                "text": lead_text,
                "speaker": "lead",
            })

            # Generate agent response
            response = await generate_conversation_turn(
                speaker="agent",
                conversation_history=self.conversation_history,
                system_prompt=self.system_prompt,
                turn_number=self.turn_count,
            )

            if not response.strip():
                return

            # Check for call end marker
            should_end = "[CALL_END]" in response
            response = response.replace("[CALL_END]", "").strip()

            if not response:
                return

            logger.info(f"[{self.session_id}] AI response (turn {self.turn_count}): {response}")

            # Add to conversation history
            self.conversation_history.append({"role": "agent", "text": response})
            self.turn_count += 1

            # Push agent response to frontend
            await call_event_manager.send(self.session_id, {
                "type": "transcript",
                "text": response,
                "speaker": "agent",
            })

            # Convert to speech and play
            await self._speak_text(response)

            # If conversation should end, hang up after a short delay
            if should_end:
                await asyncio.sleep(2)
                await self._end_call()

        except Exception as e:
            logger.error(f"[{self.session_id}] AI response failed: {e}")
        finally:
            self.is_speaking = False

    async def _speak_text(self, text: str) -> None:
        """Speak text into the live Telnyx call.

        Uses Telnyx built-in speak (most reliable, supports hi-IN natively).
        Telnyx speak converts text to audio server-side — no base64/WAV issues.
        """
        language = self.lead_info.get("language", "hi-IN")

        try:
            await speak_text(self.call_control_id, text, language=language)
            logger.info(f"[{self.session_id}] Telnyx speak: '{text[:60]}...'")
        except Exception as e:
            logger.error(f"[{self.session_id}] Telnyx speak failed: {e}\n{traceback.format_exc()}")
            # Last resort: try Sarvam TTS + playback_content
            try:
                from app.services.language_service import get_tts_params
                tts_params = get_tts_params(language)
                audio_base64 = await text_to_speech(
                    text, tts_params["language"], speaker=tts_params["speaker"]
                )
                if audio_base64:
                    await play_audio(self.call_control_id, audio_base64, audio_type="wav")
                    logger.info(f"[{self.session_id}] Played Sarvam TTS audio as fallback")
            except Exception as e2:
                logger.error(f"[{self.session_id}] Both TTS methods failed: {e2}\n{traceback.format_exc()}")

    async def _end_call(self) -> None:
        """End the call gracefully."""
        if self.is_ended:
            return
        self.is_ended = True

        try:
            await hangup_call(self.call_control_id)
        except Exception as e:
            logger.error(f"[{self.session_id}] Hangup failed: {e}")

    def get_full_transcript(self) -> str:
        """Get the full conversation transcript as text."""
        lines = []
        for msg in self.conversation_history:
            speaker = "Agent" if msg["role"] == "agent" else "Lead"
            lines.append(f"{speaker}: {msg['text']}")
        return "\n".join(lines)

    def cleanup(self) -> None:
        """Clean up resources."""
        if self._silence_task and not self._silence_task.done():
            self._silence_task.cancel()
        self.is_ended = True
        remove_controller(self.session_id)
        logger.info(f"AI controller cleaned up for session {self.session_id}")
