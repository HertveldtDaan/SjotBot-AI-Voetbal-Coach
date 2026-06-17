"""Integration tests for POST /sessions/{session_id}/ingest-document"""

import pytest
from unittest.mock import AsyncMock
from httpx import AsyncClient


async def test_ingest_document_returns_200_with_session_id(client: AsyncClient, mocker):
    mocker.patch("repos.session_store_repo.create_session_store", new=AsyncMock(return_value=5))

    response = await client.post("/sessions/42/ingest-document", json={
        "document_text": "VTS cursusmateriaal over coachingsprincipes. " * 20,
        "file_name": "cursus.pdf",
    })

    assert response.status_code == 200
    data = response.json()
    assert data["session_id"] == 42
    assert data["file_name"] == "cursus.pdf"
    assert data["chunks"] > 0


async def test_ingest_document_empty_text_returns_400(client: AsyncClient):
    # Splitter returns [] for empty string, so no mock needed — 400 is raised before create_session_store
    response = await client.post("/sessions/1/ingest-document", json={
        "document_text": "",
        "file_name": "leeg.txt",
    })

    assert response.status_code == 400
    assert "geen tekst" in response.json()["detail"].lower()


async def test_ingest_document_reports_chunk_count(client: AsyncClient, mocker):
    mocker.patch("repos.session_store_repo.create_session_store", new=AsyncMock(return_value=3))

    response = await client.post("/sessions/10/ingest-document", json={
        "document_text": "Tekst " * 500,
        "file_name": "document.docx",
    })

    assert response.status_code == 200
    assert response.json()["chunks"] == 3


async def test_ingest_document_missing_required_fields_returns_422(client: AsyncClient):
    response = await client.post("/sessions/1/ingest-document", json={
        "document_text": "Tekst"
    })

    assert response.status_code == 422
