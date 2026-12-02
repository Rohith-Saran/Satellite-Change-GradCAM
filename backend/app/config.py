"""Application configuration using Pydantic Settings."""

from functools import lru_cache
from pathlib import Path
from typing import List, Optional, Set, Union

from dotenv import load_dotenv
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_ENV_FILE = _BACKEND_DIR / ".env"

# Load backend/.env for local CLI scripts and uvicorn runs (does not override existing env vars)
load_dotenv(_ENV_FILE, override=False)

ALLOWED_SAVE_KINDS: Set[str] = {"t1", "t2", "mask", "heatmap", "overlay"}


class Settings(BaseSettings):
    """Global configuration settings for the Explainable Satellite Change Detection API."""

    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # API Metadata
    APP_NAME: str = "Explainable Satellite Change Detection API"
    VERSION: str = "1.0.0"
    DEBUG: bool = False

    # Security & CORS
    ALLOWED_ORIGINS: Union[List[str], str] = [
        "https://satellite-change-grad-cam.vercel.app",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_allowed_origins(cls, value: Union[List[str], str]) -> List[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    # Rate Limiting
    RATE_LIMIT_PREDICT: str = "20/minute"

    # Upload & Processing Limits
    MAX_UPLOAD_BYTES: int = 15 * 1024 * 1024  # 15 MB
    MAX_IMAGE_DIMENSION: int = 4096
    ALLOWED_EXTENSIONS: List[str] = ["png", "jpg", "jpeg", "tif", "tiff"]

    # Storage Paths
    BASE_DIR: Path = Path(__file__).resolve().parent.parent
    WEIGHTS_PATH: Path = BASE_DIR / "weights" / "model.pt"
    PRESETS_DIR: Path = BASE_DIR / "data" / "presets"
    OUTPUTS_DIR: Path = BASE_DIR / "outputs"
    RESULTS_DIR: Path = BASE_DIR / "results"
    METRICS_PATH: Path = BASE_DIR / "results" / "metrics.json"

    # Cache Management
    MAX_SAVED_JOBS: int = 50

    # Device
    FORCE_CPU: bool = False

    # Optional MySQL Prediction Image Persistence (disabled by default)
    DB_ENABLED: str = "false"
    DATABASE_URL: Optional[str] = None
    SAVE_KINDS: str = "t2,mask,heatmap,overlay"
    MAX_IMAGE_MB: float = 5.0
    DB_SSL: str = "false"
    DB_SSL_CA: Optional[str] = None

    @property
    def db_enabled(self) -> bool:
        """Only the exact string 'true' enables database persistence."""
        return self.DB_ENABLED == "true"

    @property
    def save_kinds_list(self) -> List[str]:
        """Parses SAVE_KINDS into a validated, deduplicated list preserving order."""
        kinds: List[str] = []
        for raw in self.SAVE_KINDS.split(","):
            kind = raw.strip().lower()
            if kind in ALLOWED_SAVE_KINDS and kind not in kinds:
                kinds.append(kind)
        return kinds

    @property
    def device(self) -> str:
        """Determines CPU vs CUDA based on availability and configuration."""
        if self.FORCE_CPU:
            return "cpu"
        try:
            import torch

            return "cuda" if torch.cuda.is_available() else "cpu"
        except Exception:
            return "cpu"


@lru_cache()
def get_settings() -> Settings:
    """Returns singleton instance of Settings."""
    settings = Settings()
    # Ensure standard directories exist
    settings.OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
    settings.PRESETS_DIR.mkdir(parents=True, exist_ok=True)
    settings.RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    settings.WEIGHTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    return settings
