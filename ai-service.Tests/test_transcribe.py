"""Integration tests for POST /transcribe"""

import io
import pytest
from httpx import AsyncClient


async def test_transcribe_returns_text(client: AsyncClient, mock_transcription):
    mock_transcription.transcribe.return_value = "druk op de man"

    response = await client.post("/transcribe", files={
        "audio": ("recording.webm", io.BytesIO(b"fake audio data"), "audio/webm")
    })

    assert response.status_code == 200
    assert response.json()["text"] == "druk op de man"


async def test_transcribe_calls_service_with_correct_args(client: AsyncClient, mock_transcription):
    audio_bytes = b"audio content"

    await client.post("/transcribe", files={
        "audio": ("training.webm", io.BytesIO(audio_bytes), "audio/webm")
    })

    mock_transcription.transcribe.assert_called_once()
    call_args = mock_transcription.transcribe.call_args[0]
    assert call_args[0] == audio_bytes
    assert call_args[1] == "training.webm"


async def test_transcribe_no_file_returns_422(client: AsyncClient):
    response = await client.post("/transcribe")

    assert response.status_code == 422


async def test_transcribe_audio_too_large_returns_413(client: AsyncClient):
    big_audio = b"\x00" * (26 * 1024 * 1024)

    response = await client.post("/transcribe", files={
        "audio": ("big.webm", io.BytesIO(big_audio), "audio/webm")
    })

    assert response.status_code == 413


async def test_transcribe_service_error_returns_500(client: AsyncClient, mock_transcription):
    mock_transcription.transcribe.side_effect = Exception("Groq API down")

    response = await client.post("/transcribe", files={
        "audio": ("recording.webm", io.BytesIO(b"audio"), "audio/webm")
    })

    assert response.status_code == 500
