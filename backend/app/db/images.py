"""Lazy SQLAlchemy 2.0 persistence module for prediction_images."""

import hashlib
import logging
import re
from datetime import datetime
from typing import Any, Dict, Optional

from sqlalchemy import (
    CHAR,
    BigInteger,
    DateTime,
    Integer,
    LargeBinary,
    String,
    UniqueConstraint,
    create_engine,
    func,
    select,
)
from sqlalchemy.dialects.mysql import MEDIUMBLOB
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from sqlalchemy.pool import StaticPool

from app.config import ALLOWED_SAVE_KINDS, get_settings

logger = logging.getLogger(__name__)

_engine: Optional[Engine] = None
_engine_key: Optional[tuple] = None


def mask_db_url(url: Optional[str]) -> str:
    """Masks any password inside a database URL before displaying or logging."""
    if not url:
        return "<unset>"
    return re.sub(r"://([^:/]+):(.+)@([^@]+)$", r"://\1:***@\3", url)


class Base(DeclarativeBase):
    """Declarative base for database models."""


class PredictionImage(Base):
    """ORM model matching the existing MySQL `prediction_images` table."""

    __tablename__ = "prediction_images"
    __table_args__ = (UniqueConstraint("job_id", "kind", name="uq_prediction_images_job_kind"),)

    id: Mapped[int] = mapped_column(
        BigInteger().with_variant(Integer, "sqlite"),
        primary_key=True,
        autoincrement=True,
    )
    job_id: Mapped[str] = mapped_column(CHAR(36), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    mode: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    source: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    preset_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    sha256: Mapped[str] = mapped_column(CHAR(64), nullable=False)
    png: Mapped[bytes] = mapped_column(
        MEDIUMBLOB().with_variant(LargeBinary, "sqlite"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp(),
        nullable=False,
    )


def reset_engine() -> None:
    """Disposes and clears the cached SQLAlchemy engine (used in tests)."""
    global _engine, _engine_key
    if _engine is not None:
        try:
            _engine.dispose()
        except Exception:
            pass
    _engine = None
    _engine_key = None


def get_engine(database_url: Optional[str] = None) -> Optional[Engine]:
    """Returns a lazily-created SQLAlchemy Engine configured for MySQL or SQLite."""
    global _engine, _engine_key

    settings = get_settings()
    url = database_url or settings.DATABASE_URL
    if not url:
        return None

    key = (url, settings.DB_SSL, settings.DB_SSL_CA)
    if _engine is not None and _engine_key == key:
        return _engine

    if _engine is not None:
        reset_engine()

    if url.startswith("sqlite"):
        kwargs: Dict[str, Any] = {"connect_args": {"check_same_thread": False}}
        if ":memory:" in url or url.endswith("mode=memory"):
            kwargs["poolclass"] = StaticPool
        _engine = create_engine(url, **kwargs)
    else:
        connect_args: Dict[str, Any] = {"connect_timeout": 5}
        if settings.DB_SSL == "true":
            if settings.DB_SSL_CA:
                connect_args["ssl"] = {"ca": settings.DB_SSL_CA}
            else:
                import certifi

                connect_args["ssl"] = {"ca": certifi.where()}

        _engine = create_engine(
            url,
            pool_pre_ping=True,
            pool_recycle=280,
            pool_size=2,
            max_overflow=2,
            connect_args=connect_args,
        )

    _engine_key = key
    return _engine


def save_prediction_images(
    job_id: str,
    images: Dict[str, bytes],
    meta: Dict[str, Any],
) -> None:
    """Saves prediction PNG images for a job in a single transaction.

    Filters by SAVE_KINDS, skips oversized payloads (> MAX_IMAGE_MB), computes SHA-256,
    and upserts on duplicate (job_id, kind). Logs a short warning on error and never raises.
    """
    try:
        settings = get_settings()
        if not settings.db_enabled:
            return

        engine = get_engine()
        if engine is None:
            logger.warning("DB_ENABLED is true but DATABASE_URL is not configured; skipping save.")
            return

        allowed_kinds = settings.save_kinds_list
        if not allowed_kinds:
            return

        max_bytes = max(0, int(settings.MAX_IMAGE_MB * 1024 * 1024))

        mode = meta.get("mode")
        source = meta.get("source")
        preset_id = meta.get("preset_id")
        width = meta.get("width")
        height = meta.get("height")

        rows_to_persist: Dict[str, Dict[str, Any]] = {}
        for kind in allowed_kinds:
            if kind not in ALLOWED_SAVE_KINDS:
                continue
            png_bytes = images.get(kind)
            if not png_bytes:
                continue
            if len(png_bytes) > max_bytes:
                logger.warning(
                    "Skipping DB save for job %s kind=%s: size %d bytes exceeds MAX_IMAGE_MB=%s.",
                    job_id,
                    kind,
                    len(png_bytes),
                    settings.MAX_IMAGE_MB,
                )
                continue

            digest = hashlib.sha256(png_bytes).hexdigest()
            rows_to_persist[kind] = {
                "mode": mode,
                "source": source,
                "preset_id": preset_id,
                "width": width,
                "height": height,
                "sha256": digest,
                "png": png_bytes,
            }

        if not rows_to_persist:
            return

        with Session(engine) as session:
            with session.begin():
                existing_stmt = select(PredictionImage).where(
                    PredictionImage.job_id == job_id,
                    PredictionImage.kind.in_(list(rows_to_persist.keys())),
                )
                existing_rows = {
                    row.kind: row for row in session.execute(existing_stmt).scalars().all()
                }

                for kind, payload in rows_to_persist.items():
                    if kind in existing_rows:
                        existing = existing_rows[kind]
                        existing.mode = payload["mode"]
                        existing.source = payload["source"]
                        existing.preset_id = payload["preset_id"]
                        existing.width = payload["width"]
                        existing.height = payload["height"]
                        existing.sha256 = payload["sha256"]
                        existing.png = payload["png"]
                    else:
                        session.add(
                            PredictionImage(
                                job_id=job_id,
                                kind=kind,
                                mode=payload["mode"],
                                source=payload["source"],
                                preset_id=payload["preset_id"],
                                width=payload["width"],
                                height=payload["height"],
                                sha256=payload["sha256"],
                                png=payload["png"],
                            )
                        )
    except Exception as exc:
        logger.warning(
            "Failed to persist prediction images for job %s (%s)",
            job_id,
            type(exc).__name__,
        )
