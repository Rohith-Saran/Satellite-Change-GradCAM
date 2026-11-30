"""Pydantic schemas and response models for the API."""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Health status and current inference mode."""

    status: str = "ok"
    mode: Literal["model", "baseline"]
    device: Literal["cpu", "cuda"]
    version: str = "1.0.0"
    weights_loaded: bool


class ScenarioResponse(BaseModel):
    """Disaster scenario description and metadata."""

    id: str
    title: str
    description: str
    how_the_model_helps: List[str]
    limitations: List[str]
    preset_ids: List[str]
    synthetic_demo: bool = True


class PresetItem(BaseModel):
    """Metadata for a pre-generated satellite image pair."""

    id: str
    scenario_id: str
    name: str
    t1_url: str
    t2_url: str


class ImageSize(BaseModel):
    """Dimensions of processed imagery."""

    width: int
    height: int


class PredictionStats(BaseModel):
    """Quantitative change statistics."""

    changed_pixels: int
    changed_percent: float
    num_regions: int


class AlignmentInfo(BaseModel):
    """Details regarding bi-temporal image registration."""

    applied: bool
    method: str
    warning: Optional[str] = None


class TimingsMs(BaseModel):
    """Pipeline execution latency breakdown in milliseconds."""

    preprocess: float
    inference: float
    explain: float
    render: float


class PredictionResponse(BaseModel):
    """Complete prediction result with masks, heatmaps, and stats."""

    job_id: str
    mode: Literal["model", "baseline"]
    image_size: ImageSize
    mask_png_base64: str
    heatmap_png_base64: str
    overlay_png_base64: str
    heatmap_type: Literal["grad_cam", "difference_magnitude"]
    stats: PredictionStats
    alignment: AlignmentInfo
    timings_ms: TimingsMs
    warnings: List[str] = Field(default_factory=list)
    disclaimer: str = (
        "Heatmap shows model influence, not proof. Detected change is not automatically damage."
    )


class JobMetadata(PredictionResponse):
    """Stored job metadata with original request details."""

    created_at: str


class GeoJSONGeometry(BaseModel):
    """GeoJSON geometry object."""

    type: str = "Polygon"
    coordinates: List[List[List[float]]]


class GeoJSONFeature(BaseModel):
    """GeoJSON individual polygon feature."""

    type: str = "Feature"
    id: int
    properties: Dict[str, Any]
    geometry: GeoJSONGeometry


class GeoJSONFeatureCollection(BaseModel):
    """Complete GeoJSON polygon boundary collection."""

    type: str = "FeatureCollection"
    crs: str = "pixel"
    features: List[GeoJSONFeature]


class ReportParameters(BaseModel):
    """Parameters passed to the prediction job."""

    threshold: float
    align: bool
    explain: bool


class ReportResponse(BaseModel):
    """Exportable audit report in JSON format."""

    job_id: str
    timestamp: str
    mode: Literal["model", "baseline"]
    heatmap_type: Literal["grad_cam", "difference_magnitude"]
    parameters: ReportParameters
    image_size: ImageSize
    stats: PredictionStats
    alignment: AlignmentInfo
    warnings: List[str]
    limitations: List[str]
    disclaimer: str


class MetricsResponse(BaseModel):
    """Model evaluation benchmarks from results/metrics.json."""

    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    iou: Optional[float] = None
    dataset: Optional[str] = None
    split: Optional[str] = None
    num_test_images: Optional[int] = None
    date: Optional[str] = None
    note: Optional[str] = None
