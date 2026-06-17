"""Integration tests for monitoring/health endpoints"""

import pytest
from httpx import AsyncClient


async def test_health_returns_200(client: AsyncClient):
    response = await client.get("/health")

    assert response.status_code == 200


async def test_health_returns_healthy_status(client: AsyncClient):
    response = await client.get("/health")

    data = response.json()
    assert data["status"] == "healthy"


async def test_health_includes_vector_store_chunks(client: AsyncClient):
    response = await client.get("/health")

    data = response.json()
    assert "vector_store_chunks" in data
    assert isinstance(data["vector_store_chunks"], int)
