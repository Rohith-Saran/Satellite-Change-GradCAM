"""Tests for scenarios and preset image pair retrieval."""

import pytest
from httpx import AsyncClient


@pytest.mark.anyio
async def test_scenarios(client: AsyncClient):
    """Verifies that all 4 disaster scenarios are present with complete metadata."""
    response = await client.get("/api/scenarios")
    assert response.status_code == 200

    scenarios = response.json()
    assert len(scenarios) == 4

    expected_ids = {
        "building-damage",
        "flood-mapping",
        "infrastructure-collapse",
        "landslide-debris-flow",
    }
    found_ids = {sc["id"] for sc in scenarios}
    assert found_ids == expected_ids

    for sc in scenarios:
        assert sc["title"]
        assert sc["description"]
        assert len(sc["how_the_model_helps"]) >= 3
        assert len(sc["limitations"]) >= 2
        assert len(sc["preset_ids"]) >= 1
        assert sc["synthetic_demo"] is True


@pytest.mark.anyio
async def test_presets(client: AsyncClient):
    """Verifies retrieval of preset pairs metadata."""
    response = await client.get("/api/presets")
    assert response.status_code == 200

    presets = response.json()
    assert len(presets) == 4

    for p in presets:
        assert p["id"].startswith("preset-")
        assert p["name"]
        assert "/api/presets/" in p["t1_url"]
        assert "/api/presets/" in p["t2_url"]


@pytest.mark.anyio
async def test_preset_image_downloads(client: AsyncClient):
    """Verifies raw image bytes download for presets."""
    for img_type in ["t1", "t2"]:
        resp = await client.get(f"/api/presets/preset-building-damage/{img_type}")
        assert resp.status_code == 200
        assert resp.headers["content-type"] == "image/png"
        assert len(resp.content) > 1000  # Genuine image bytes


@pytest.mark.anyio
async def test_preset_invalid_requests(client: AsyncClient):
    """Verifies 404 for unknown preset and 422 for invalid image pass type."""
    resp_404 = await client.get("/api/presets/unknown-preset-xyz/t1")
    assert resp_404.status_code == 404

    resp_422 = await client.get("/api/presets/preset-building-damage/t3")
    assert resp_422.status_code == 422
