"""Export router for GeoJSON vector masks and audit assessment reports."""

import json
import logging
from pathlib import Path
from fastapi import APIRouter, HTTPException, Response
import numpy as np
from PIL import Image

from app.config import get_settings
from app.schemas import (
    AlignmentInfo,
    GeoJSONFeatureCollection,
    ImageSize,
    PredictionStats,
    ReportParameters,
    ReportResponse,
)
from app.services.geo import mask_to_geojson

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/export", tags=["export"])


@router.get("/{job_id}/geojson", response_model=GeoJSONFeatureCollection)
async def export_geojson(job_id: str) -> Response:
    """Exports polygon vector boundaries of detected change in standard GeoJSON format."""
    settings = get_settings()
    job_dir = settings.OUTPUTS_DIR / job_id
    mask_path = job_dir / "mask.png"
    meta_path = job_dir / "metadata.json"

    if not mask_path.exists() or not meta_path.exists():
        raise HTTPException(
            status_code=404,
            detail=f"Job '{job_id}' not found or has been pruned.",
        )

    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    mask_pil = Image.open(mask_path).convert("L")
    mask_u8 = np.array(mask_pil, dtype=np.uint8)

    geo_meta = meta.get("geo_meta")
    geojson_data = mask_to_geojson(mask_u8, geo_meta=geo_meta)

    geojson_bytes = json.dumps(geojson_data.model_dump(), indent=2).encode("utf-8")

    return Response(
        content=geojson_bytes,
        media_type="application/geo+json",
        headers={
            "Content-Disposition": f'attachment; filename="change_vectors_{job_id}.geojson"'
        },
    )


@router.get("/{job_id}/report", response_model=ReportResponse)
async def export_report(job_id: str) -> ReportResponse:
    """Returns a structured JSON audit report detailing pipeline configuration and parameters."""
    settings = get_settings()
    job_dir = settings.OUTPUTS_DIR / job_id
    meta_path = job_dir / "metadata.json"

    if not meta_path.exists():
        raise HTTPException(
            status_code=404,
            detail=f"Job '{job_id}' not found or has been pruned.",
        )

    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    limitations = [
        "Optical overhead imagery cannot resolve internal foundation damage or lower-story pancake collapse.",
        "Superficial changes such as seasonal vegetation, tarps, or moving vehicles may be highlighted as change.",
        "Look angle disparity between passes can introduce false-positive building parallax displacements.",
    ]

    disclaimer = (
        "Heatmap shows model influence, not proof. Detected change is not automatically damage."
    )

    return ReportResponse(
        job_id=job_id,
        timestamp=meta.get("created_at", ""),
        mode=meta["mode"],
        heatmap_type=meta["heatmap_type"],
        parameters=ReportParameters(**meta["parameters"]),
        image_size=ImageSize(**meta["image_size"]),
        stats=PredictionStats(**meta["stats"]),
        alignment=AlignmentInfo(**meta["alignment"]),
        warnings=meta.get("warnings", []),
        limitations=limitations,
        disclaimer=disclaimer,
    )
