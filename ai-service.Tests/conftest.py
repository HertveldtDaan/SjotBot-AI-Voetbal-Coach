"""
Shared pytest fixtures for AI service integration tests.

Environment variables must be set before any app modules are imported because
config.py reads them at module load time.  Service constructors (ChatService,
VisionService, TranscriptionService) only create API clients — they make no
network calls — so fake credentials are enough to allow the import.
"""

import io
import os

# Set fake credentials before any app import so config.py doesn't blow up.
os.environ.setdefault("AZURE_OPENAI_KEY",      "test-fake-key-xxx")
os.environ.setdefault("AZURE_OPENAI_ENDPOINT", "https://fake.openai.azure.com/")
os.environ.setdefault("GROQ_API_KEY",          "test-groq-key")
os.environ.setdefault("DATABASE_URL",          "postgresql://test:test@localhost:5432/testdb")
os.environ.setdefault("CHAT_MODEL",            "test-model")
os.environ.setdefault("COURSE_MATERIAL_PATH",  "/tmp/test-course-material")

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import ASGITransport, AsyncClient


# ---------------------------------------------------------------------------
# Session-scoped app fixture with ingestion patched to prevent startup errors
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def app():
    with patch("services.ingestion_service.IngestionService.run", new_callable=lambda: lambda self: AsyncMock()):
        from main import app as _app
        return _app


@pytest.fixture
async def client(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac


# ---------------------------------------------------------------------------
# Per-test service mocks
# ---------------------------------------------------------------------------

@pytest.fixture
def mock_chat(app):
    import api.dependencies as deps
    original = deps._chat_service
    svc = AsyncMock()
    svc.generate = AsyncMock(
        return_value={"response": "Goed gedaan coach!", "is_escalated": False, "escalation_reason": None}
    )
    deps._chat_service = svc
    yield svc
    deps._chat_service = original


@pytest.fixture
def mock_vision(app):
    import api.dependencies as deps
    original = deps._vision_service
    svc = AsyncMock()
    svc.analyze = AsyncMock(return_value="Spelers staan in een driehoek")
    deps._vision_service = svc
    yield svc
    deps._vision_service = original


@pytest.fixture
def mock_transcription(app):
    import api.dependencies as deps
    original = deps._transcription_service
    svc = MagicMock()
    svc.transcribe = MagicMock(return_value="druk op de man")
    deps._transcription_service = svc
    yield svc
    deps._transcription_service = original


@pytest.fixture
def mock_ingestion(mocker):
    """Patches IngestionService at the router level."""
    svc = AsyncMock()
    svc.ingest_single_file = AsyncMock(return_value={"chunks": 5})
    svc.delete_single_file = AsyncMock(return_value={"deleted": 1})
    mocker.patch("api.routers.ingest.IngestionService", return_value=svc)
    return svc


# ---------------------------------------------------------------------------
# Helper factories used in tests
# ---------------------------------------------------------------------------

def make_image_bytes(size: int = 100) -> bytes:
    """Returns a minimal JPEG-header byte string."""
    return b"\xff\xd8\xff\xe0" + b"\x00" * size
