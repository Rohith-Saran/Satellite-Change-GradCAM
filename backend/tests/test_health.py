"""Tests for GET /api/health."""

import pytest
from httpx import AsyncClient


@pytest.mark.anyio
async def test_health(client: AsyncClient):
    """Verifies health endpoint diagnostics, version, and mode."""
    response = await client.get("/api/health")
    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "ok"
    assert data["version"] == "1.0.0"
    assert data["mode"] in {"model", "baseline"}
    assert data["device"] in {"cpu", "cuda"}
    assert isinstance(data["weights_loaded"], bool)
