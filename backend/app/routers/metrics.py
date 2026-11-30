"""Metrics benchmark reporting router."""

import json
import logging
from fastapi import APIRouter

from app.config import get_settings
from app.schemas import MetricsResponse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["metrics"])


@router.get("/metrics", response_model=MetricsResponse)
async def get_metrics() -> MetricsResponse:
    """Returns benchmark test results from results/metrics.json or nulls if evaluation hasn't been run."""
    settings = get_settings()
    metrics_path = settings.METRICS_PATH

    if not metrics_path.exists():
        return MetricsResponse(
            precision=None,
            recall=None,
            f1=None,
            iou=None,
            dataset=None,
            split=None,
            num_test_images=None,
            date=None,
            note="No evaluation run yet",
        )

    try:
        with open(metrics_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        return MetricsResponse(
            precision=data.get("precision"),
            recall=data.get("recall"),
            f1=data.get("f1"),
            iou=data.get("iou"),
            dataset=data.get("dataset"),
            split=data.get("split"),
            num_test_images=data.get("num_test_images"),
            date=data.get("date"),
            note=None,
        )
    except Exception as exc:
        logger.error("Error reading metrics file %s: %s", metrics_path, exc)
        return MetricsResponse(
            precision=None,
            recall=None,
            f1=None,
            iou=None,
            dataset=None,
            split=None,
            num_test_images=None,
            date=None,
            note="Error loading metrics file",
        )
