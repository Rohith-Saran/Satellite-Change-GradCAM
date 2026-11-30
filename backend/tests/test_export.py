"""Tests for GeoJSON boundary and audit report exports."""

import json
import pytest
from httpx import AsyncClient


@pytest.mark.anyio
async def test_export_geojson_valid(client: AsyncClient):
    """Verifies that exported GeoJSON FeatureCollection is syntactically valid."""
    # 1. Run a prediction to generate a job
    pred_res = await client.post(
        "/api/predict",
        data={"preset_id": "preset-building-damage"},
    )
    assert pred_res.status_code == 200
    job_id = pred_res.json()["job_id"]

    # 2. Request GeoJSON export
    geo_res = await client.get(f"/api/export/{job_id}/geojson")
    assert geo_res.status_code == 200
    assert "geo+json" in geo_res.headers["content-type"]

    geojson = geo_res.json()
    assert geojson["type"] == "FeatureCollection"
    assert geojson["crs"] in {"pixel", "EPSG:4326"}
    assert isinstance(geojson["features"], list)

    for feat in geojson["features"]:
        assert feat["type"] == "Feature"
        assert "properties" in feat
        geom = feat["geometry"]
        assert geom["type"] == "Polygon"
        # Coordinates must be a list of linear rings
        coords = geom["coordinates"]
        assert len(coords) >= 1
        ring = coords[0]
        assert len(ring) >= 4  # A closed polygon ring has at least 4 coordinates
        assert ring[0] == ring[-1]  # Closed ring check


@pytest.mark.anyio
async def test_report_has_disclaimer(client: AsyncClient):
    """Verifies that generated audit report contains explicit limitations and disclaimers without invented metrics."""
    pred_res = await client.post(
        "/api/predict",
        data={"preset_id": "preset-flood-mapping"},
    )
    assert pred_res.status_code == 200
    job_id = pred_res.json()["job_id"]

    report_res = await client.get(f"/api/export/{job_id}/report")
    assert report_res.status_code == 200

    report = report_res.json()
    assert report["job_id"] == job_id
    assert report["mode"] in {"model", "baseline"}
    assert "disclaimer" in report
    assert "Heatmap shows model influence, not proof" in report["disclaimer"]
    assert len(report["limitations"]) >= 2
    assert "stats" in report
    assert "parameters" in report


@pytest.mark.anyio
async def test_export_nonexistent_job(client: AsyncClient):
    """Verifies 404 when exporting an unknown or pruned job."""
    res_geo = await client.get("/api/export/00000000-0000-0000-0000-000000000000/geojson")
    assert res_geo.status_code == 404

    res_rep = await client.get("/api/export/00000000-0000-0000-0000-000000000000/report")
    assert res_rep.status_code == 404
