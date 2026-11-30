"""Health check and inference mode diagnostic router."""

import logging
from fastapi import APIRouter

from app.config import get_settings
from app.schemas import HealthResponse
from app.services.model import get_model

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Returns system status, active inference mode, compute device, and weights presence."""
    settings = get_settings()
    model = get_model()

    weights_loaded = model is not None
    mode = "model" if weights_loaded else "baseline"
    device = settings.device

    return HealthResponse(
        status="ok",
        mode=mode,
        device=device,
        version=settings.VERSION,
        weights_loaded=weights_loaded,
    )
