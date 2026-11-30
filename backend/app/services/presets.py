"""Preset management service: scenarios, pre-generated image pairs, and auto-initialization."""

import logging
from pathlib import Path
from typing import List, Optional

from app.config import get_settings
from app.schemas import PresetItem, ScenarioResponse
from scripts.make_presets import create_all_presets

logger = logging.getLogger(__name__)

SCENARIOS: List[dict] = [
    {
        "id": "building-damage",
        "title": "Building Damage Assessment",
        "description": (
            "Automated structural collapse classification across residential and commercial cadastral "
            "blocks following catastrophic earthquakes or hurricane landfalls."
        ),
        "how_the_model_helps": [
            "Scans wide-area swaths within seconds to isolate high-density collapse clusters.",
            "Generates explainable attention heatmaps separating structural pancake collapse from superficial cosmetic changes.",
            "Exports cadastral vector boundaries directly into GIS disaster response coordination pipelines.",
        ],
        "limitations": [
            "Steep off-nadir satellite look angles and long building shadows can obscure ground-level pancake collapses.",
            "Superficial roof debris or tarps can trigger anomalies requiring human verification before heavy equipment deployment.",
        ],
        "preset_ids": ["preset-building-damage"],
        "synthetic_demo": True,
    },
    {
        "id": "flood-mapping",
        "title": "Flood Inundation & Hydrological Mapping",
        "description": (
            "Rapid boundary delineation of sudden inundation fronts across river valleys, coastal basins, "
            "and agricultural lowlands."
        ),
        "how_the_model_helps": [
            "Delineates expanding water boundary perimeters to forecast downstream inundation trajectories.",
            "Identifies submerged transit intersections and severed bridge approaches for rescue boat logistics.",
            "Employs spectral attention weights to verify standing water against seasonal soil moisture.",
        ],
        "limitations": [
            "Optical satellite sensors cannot penetrate dense storm cloud decks during active landfall (relies on complementary SAR radar fusion).",
            "Seasonal irrigation regimes and tidal flats can mimic disaster inundation without human baseline cross-validation.",
        ],
        "preset_ids": ["preset-flood-mapping"],
        "synthetic_demo": True,
    },
    {
        "id": "infrastructure-collapse",
        "title": "Infrastructure & Transit Route Monitoring",
        "description": (
            "Continuous structural monitoring of critical highway viaducts, bridge spans, and primary logistics corridors."
        ),
        "how_the_model_helps": [
            "Pinpoints compromised bridge spans before relief convoys are dispatched into dead-end disaster zones.",
            "Focuses neural attention on bridge expansion joints and foundation abutments to verify structural integrity.",
            "Assists civil engineering assessment teams by ranking transit route repair priorities based on accessibility.",
        ],
        "limitations": [
            "Sub-surface concrete cracking without visible surface displacement cannot be resolved from optical overhead passes.",
            "Construction staging, resurfacing asphalt, or heavy utility vehicles can generate localized false-positive change alerts.",
        ],
        "preset_ids": ["preset-infrastructure-collapse"],
        "synthetic_demo": True,
    },
    {
        "id": "landslide-debris-flow",
        "title": "Landslide Scarp & Debris Flow Tracking",
        "description": (
            "Detection and runout tracking of catastrophic slope detachments, mudflows, and rockslides across mountainous corridors."
        ),
        "how_the_model_helps": [
            "Maps steep-slope detachment scarps and downslope runout tracks threatening mountain villages.",
            "Identifies river damming choke points where debris deposits create temporary lakes that risk secondary flash floods.",
            "Quantifies total displaced sediment footprint to estimate civil clearance timelines and machinery requirements.",
        ],
        "limitations": [
            "Dense mountain tree canopy can partially conceal initial slow ground creeping and tensile tension cracks.",
            "Deep mountain shadows during low sun elevation angles degrade optical change sensitivity on steep northern aspects.",
        ],
        "preset_ids": ["preset-landslide-debris-flow"],
        "synthetic_demo": True,
    },
]

PRESETS: List[dict] = [
    {
        "id": "preset-building-damage",
        "scenario_id": "building-damage",
        "name": "Urban Seismic Epicenter - Building Collapse",
    },
    {
        "id": "preset-flood-mapping",
        "scenario_id": "flood-mapping",
        "name": "River Basin Inundation - Lowland Flooding",
    },
    {
        "id": "preset-infrastructure-collapse",
        "scenario_id": "infrastructure-collapse",
        "name": "Canyon Viaduct - Express Bridge Span Failure",
    },
    {
        "id": "preset-landslide-debris-flow",
        "scenario_id": "landslide-debris-flow",
        "name": "Mountain Ridge - Slope Detachment & Valley Infill",
    },
]


def ensure_presets_exist() -> None:
    """Verifies that preset image files exist on disk, auto-generating them if missing."""
    settings = get_settings()
    presets_dir = settings.PRESETS_DIR
    needs_generation = False

    for preset in PRESETS:
        p_id = preset["id"]
        t1 = presets_dir / p_id / "t1.png"
        t2 = presets_dir / p_id / "t2.png"
        if not t1.exists() or not t2.exists():
            needs_generation = True
            break

    if needs_generation:
        logger.info("Presets missing or incomplete. Auto-generating procedural preset tiles...")
        create_all_presets(presets_dir)


def get_all_scenarios() -> List[ScenarioResponse]:
    """Returns list of the 4 disaster scenarios."""
    return [ScenarioResponse(**sc) for sc in SCENARIOS]


def get_all_presets(base_url: str = "") -> List[PresetItem]:
    """Returns metadata and URLs for all available preset pairs."""
    ensure_presets_exist()
    items = []
    prefix = base_url.rstrip("/")
    for p in PRESETS:
        p_id = p["id"]
        items.append(
            PresetItem(
                id=p_id,
                scenario_id=p["scenario_id"],
                name=p["name"],
                t1_url=f"{prefix}/api/presets/{p_id}/t1",
                t2_url=f"{prefix}/api/presets/{p_id}/t2",
            )
        )
    return items


def get_preset_image_path(preset_id: str, image_type: str) -> Optional[Path]:
    """Resolves filesystem path for a preset T1 or T2 image."""
    ensure_presets_exist()
    if image_type not in {"t1", "t2"}:
        return None

    settings = get_settings()
    image_path = settings.PRESETS_DIR / preset_id / f"{image_type}.png"
    if image_path.exists():
        return image_path
    return None
