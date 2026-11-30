"""Router for disaster scenarios and synthetic preset satellite pairs."""

import logging
from typing import List
from fastapi import APIRouter, HTTPException, Request, Response

from app.schemas import PresetItem, ScenarioResponse
from app.services.presets import (
    get_all_presets,
    get_all_scenarios,
    get_preset_image_path,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["scenarios"])


@router.get("/scenarios", response_model=List[ScenarioResponse])
async def list_scenarios() -> List[ScenarioResponse]:
    """Returns the 4 core disaster scenarios with model capabilities and limitations."""
    return get_all_scenarios()


@router.get("/presets", response_model=List[PresetItem])
async def list_presets(request: Request) -> List[PresetItem]:
    """Returns available pre-generated synthetic satellite image pairs."""
    base_url = str(request.base_url).rstrip("/")
    return get_all_presets(base_url=base_url)


@router.get("/presets/{preset_id}/{image_type}")
async def get_preset_image(preset_id: str, image_type: str) -> Response:
    """Returns the raw PNG image bytes for a preset pass ('t1' or 't2')."""
    if image_type.lower() not in {"t1", "t2"}:
        raise HTTPException(
            status_code=422,
            detail="Invalid image_type. Must be either 't1' (pre-event) or 't2' (post-event).",
        )

    img_path = get_preset_image_path(preset_id, image_type.lower())
    if not img_path or not img_path.exists():
        raise HTTPException(
            status_code=404,
            detail=f"Preset image '{image_type}' for preset '{preset_id}' was not found.",
        )

    with open(img_path, "rb") as f:
        img_bytes = f.read()

    return Response(content=img_bytes, media_type="image/png")
