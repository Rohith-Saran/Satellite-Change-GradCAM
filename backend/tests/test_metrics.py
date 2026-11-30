"""Tests for metrics reporting and honesty guarantees."""

import json
from pathlib import Path
import pytest
from httpx import AsyncClient

from app.config import get_settings


@pytest.mark.anyio
async def test_metrics_null_when_missing(client: AsyncClient):
    """Verifies that all metrics fields return null when results/metrics.json is absent."""
    settings = get_settings()
    metrics_path = settings.METRICS_PATH

    # Backup metrics file if it exists
    backup_data = None
    if metrics_path.exists():
        backup_data = metrics_path.read_text(encoding="utf-8")
        metrics_path.unlink()

    try:
        response = await client.get("/api/metrics")
        assert response.status_code == 200

        data = response.json()
        assert data["precision"] is None
        assert data["recall"] is None
        assert data["f1"] is None
        assert data["iou"] is None
        assert data["dataset"] is None
        assert data["split"] is None
        assert data["num_test_images"] is None
        assert data["date"] is None
        assert data["note"] == "No evaluation run yet"
    finally:
        # Restore backup if it existed
        if backup_data is not None:
            metrics_path.write_text(backup_data, encoding="utf-8")


@pytest.mark.anyio
async def test_metrics_when_present(client: AsyncClient):
    """Verifies metrics reading when results/metrics.json is written by evaluate.py."""
    settings = get_settings()
    metrics_path = settings.METRICS_PATH

    sample_metrics = {
        "precision": 0.9124,
        "recall": 0.8872,
        "f1": 0.8996,
        "iou": 0.8175,
        "dataset": "LEVIR-CD",
        "split": "test",
        "num_test_images": 128,
        "date": "2026-11-30",
    }

    metrics_path.parent.mkdir(parents=True, exist_ok=True)
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(sample_metrics, f)

    try:
        response = await client.get("/api/metrics")
        assert response.status_code == 200

        data = response.json()
        assert data["precision"] == 0.9124
        assert data["recall"] == 0.8872
        assert data["f1"] == 0.8996
        assert data["iou"] == 0.8175
        assert data["dataset"] == "LEVIR-CD"
        assert data["split"] == "test"
        assert data["num_test_images"] == 128
        assert data["date"] == "2026-11-30"
        assert data["note"] is None
    finally:
        # Clean up so default state stays intact
        if metrics_path.exists():
            metrics_path.unlink()
