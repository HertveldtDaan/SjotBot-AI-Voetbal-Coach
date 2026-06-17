"""
Composition root — creates shared service instances once at startup.
Singletons are safe here because the services hold no per-request state.
"""

from services.chat_service import ChatService
from services.transcription_service import TranscriptionService
from services.vision_service import VisionService

_chat_service          = ChatService()
_vision_service        = VisionService()
_transcription_service = TranscriptionService()


def get_chat_service() -> ChatService:
    return _chat_service


def get_vision_service() -> VisionService:
    return _vision_service


def get_transcription_service() -> TranscriptionService:
    return _transcription_service
