"""Integration tests for POST/DELETE /ingest/file"""

import pytest
from httpx import AsyncClient


async def test_ingest_file_returns_200_on_success(client: AsyncClient, mock_ingestion):
    response = await client.post("/ingest/file", json={"filename": "cursus.pdf"})

    assert response.status_code == 200
    mock_ingestion.ingest_single_file.assert_called_once_with("cursus.pdf")


async def test_ingest_file_missing_filename_returns_422(client: AsyncClient):
    response = await client.post("/ingest/file", json={})

    assert response.status_code == 422


async def test_ingest_file_not_found_returns_404(client: AsyncClient, mock_ingestion):
    from unittest.mock import AsyncMock
    mock_ingestion.ingest_single_file = AsyncMock(
        side_effect=FileNotFoundError("File not found")
    )

    response = await client.post("/ingest/file", json={"filename": "missing.pdf"})

    assert response.status_code == 404


async def test_delete_file_returns_200_on_success(client: AsyncClient, mock_ingestion):
    response = await client.request("DELETE", "/ingest/file", json={"filename": "cursus.pdf"})

    assert response.status_code == 200
    mock_ingestion.delete_single_file.assert_called_once_with("cursus.pdf")


async def test_delete_file_service_error_returns_500(client: AsyncClient, mock_ingestion):
    from unittest.mock import AsyncMock
    mock_ingestion.delete_single_file = AsyncMock(
        side_effect=Exception("Vector store unavailable")
    )

    response = await client.request("DELETE", "/ingest/file", json={"filename": "cursus.pdf"})

    assert response.status_code == 500
