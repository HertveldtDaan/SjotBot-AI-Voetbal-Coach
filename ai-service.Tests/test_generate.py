"""Integration tests for POST /generate"""

import pytest
from httpx import AsyncClient


async def test_generate_returns_200_with_response(client: AsyncClient, mock_chat):
    mock_chat.generate.return_value = {"response": "Mocked AI response"}

    response = await client.post("/generate", json={
        "message": "Hoe was de training?",
        "history": [],
    })

    assert response.status_code == 200
    assert response.json()["response"] == "Mocked AI response"


async def test_generate_calls_service_with_message(client: AsyncClient, mock_chat):
    await client.post("/generate", json={
        "message": "Feedback vraag",
        "history": [],
        "age_group": "U12",
        "coach_name": "Jan",
    })

    mock_chat.generate.assert_called_once()
    call_args = mock_chat.generate.call_args
    assert call_args[0][0] == "Feedback vraag"


async def test_generate_passes_history_to_service(client: AsyncClient, mock_chat):
    history = [{"role": "user", "content": "Eerste vraag"}, {"role": "bot", "content": "Antwoord"}]

    await client.post("/generate", json={"message": "Vervolgvraag", "history": history})

    call_args = mock_chat.generate.call_args
    passed_history = call_args[0][1]
    assert len(passed_history) == 2
    assert passed_history[0]["role"] == "user"


async def test_generate_returns_500_on_service_error(client: AsyncClient, mock_chat):
    mock_chat.generate.side_effect = Exception("LLM unavailable")

    response = await client.post("/generate", json={"message": "Vraag", "history": []})

    assert response.status_code == 500
    assert "Genereren van antwoord mislukt" in response.json()["detail"]


async def test_generate_with_optional_fields_missing(client: AsyncClient, mock_chat):
    response = await client.post("/generate", json={"message": "Test", "history": []})

    assert response.status_code == 200
    mock_chat.generate.assert_called_once()


async def test_generate_missing_message_field_returns_422(client: AsyncClient):
    response = await client.post("/generate", json={"history": []})

    assert response.status_code == 422


async def test_generate_with_session_id_passes_it_to_service(client: AsyncClient, mock_chat):
    await client.post("/generate", json={"message": "Vraag", "history": [], "session_id": 42})

    call_args = mock_chat.generate.call_args
    assert call_args[0][4] == 42
