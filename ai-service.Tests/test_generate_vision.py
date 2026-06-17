"""Integration tests for POST /generate/vision"""

import io
import pytest
from httpx import AsyncClient
from conftest import make_image_bytes


async def test_vision_returns_200_with_response(client: AsyncClient, mock_chat):
    mock_chat.generate.return_value = {"response": "Goed georganiseerd!"}
    image = make_image_bytes()

    response = await client.post("/generate/vision", data={"message": "Wat zie je?", "history": "[]"}, files={
        "image": ("foto.jpg", io.BytesIO(image), "image/jpeg")
    })

    assert response.status_code == 200
    assert response.json()["response"] == "Goed georganiseerd!"


async def test_vision_calls_chat_service_directly(client: AsyncClient, mock_chat):
    image = make_image_bytes()

    await client.post("/generate/vision", data={"message": "Beschrijf", "history": "[]"}, files={
        "image": ("foto.png", io.BytesIO(image), "image/png")
    })

    # In single-pass mode, ChatService.generate is called once with the image bytes.
    # The router passes everything positionally:
    #   generate(message, history, age_group, coach_name, session_id, image_bytes, image_content_type)
    mock_chat.generate.assert_called_once()
    args, kwargs = mock_chat.generate.call_args
    assert args[5] == image
    assert args[6] == "image/png"


async def test_vision_unsupported_image_type_returns_415(client: AsyncClient):
    response = await client.post("/generate/vision", data={"message": "Test", "history": "[]"}, files={
        "image": ("file.bmp", io.BytesIO(b"data"), "image/bmp")
    })

    assert response.status_code == 415


async def test_vision_image_too_large_returns_413(client: AsyncClient):
    big_image = b"\xff\xd8\xff\xe0" + b"\x00" * (21 * 1024 * 1024)

    response = await client.post("/generate/vision", data={"message": "", "history": "[]"}, files={
        "image": ("big.jpg", io.BytesIO(big_image), "image/jpeg")
    })

    assert response.status_code == 413


async def test_vision_returns_500_on_service_error(client: AsyncClient, mock_chat):
    mock_chat.generate.side_effect = Exception("Chat API down")
    image = make_image_bytes()

    response = await client.post("/generate/vision", data={"message": "Test", "history": "[]"}, files={
        "image": ("foto.jpg", io.BytesIO(image), "image/jpeg")
    })

    assert response.status_code == 500
