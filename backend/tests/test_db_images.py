"""Unit tests for optional SQLite/MySQL image persistence (no real MySQL required)."""

import asyncio
import hashlib
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import pytest
from httpx import AsyncClient

from app.config import get_settings
from tests.conftest import make_test_image_bytes

BACKEND_DIR = Path(__file__).resolve().parent.parent


@pytest.fixture
def clear_db_state():
    """Clears settings cache and disposes any test SQLAlchemy engine around a test."""
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()
    if "app.db.images" in sys.modules:
        from app.db.images import reset_engine

        reset_engine()


def test_db_disabled_does_not_import_sqlalchemy():
    """With DB_ENABLED=false (default), /api/predict works identically and never imports SQLAlchemy."""
    script = """
import asyncio
import os
import sys
os.environ["DB_ENABLED"] = "false"
from httpx import ASGITransport, AsyncClient
from app.main import app

async def run():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        res = await ac.post("/api/predict", data={"preset_id": "preset-building-damage"})
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["job_id"]
        assert "sqlalchemy" not in sys.modules
        assert "pymysql" not in sys.modules
        assert "app.db.images" not in sys.modules

asyncio.run(run())
"""
    env = os.environ.copy()
    env["DB_ENABLED"] = "false"
    proc = subprocess.run(
        [sys.executable, "-c", script],
        cwd=str(BACKEND_DIR),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"Subprocess failed:\nSTDOUT:{proc.stdout}\nSTDERR:{proc.stderr}"


@pytest.mark.anyio
async def test_db_enabled_sqlite_stores_expected_kinds_once(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    clear_db_state,
):
    """With DB_ENABLED=true on SQLite, /api/predict saves SAVE_KINDS once per (job_id, kind)."""
    db_file = tmp_path / "test_predict.db"
    db_url = f"sqlite:///{db_file}"

    monkeypatch.setenv("DB_ENABLED", "true")
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("SAVE_KINDS", "t2,mask,heatmap,overlay")
    monkeypatch.setenv("MAX_IMAGE_MB", "5")
    get_settings.cache_clear()

    from sqlalchemy import select
    from sqlalchemy.orm import Session
    from app.db.images import Base, PredictionImage, get_engine, reset_engine, save_prediction_images

    reset_engine()
    engine = get_engine(db_url)
    assert engine is not None
    Base.metadata.create_all(engine)

    res = await client.post(
        "/api/predict",
        data={"preset_id": "preset-building-damage", "threshold": 0.5},
    )
    assert res.status_code == 200
    body = res.json()
    job_id = body["job_id"]

    # Confirm expected response keys remain unchanged
    assert set(body.keys()) == {
        "job_id",
        "mode",
        "image_size",
        "mask_png_base64",
        "heatmap_png_base64",
        "overlay_png_base64",
        "heatmap_type",
        "stats",
        "alignment",
        "timings_ms",
        "warnings",
        "disclaimer",
    }

    with Session(engine) as session:
        rows = session.execute(
            select(PredictionImage).where(PredictionImage.job_id == job_id)
        ).scalars().all()

    assert len(rows) == 4
    assert {r.kind for r in rows} == {"t2", "mask", "heatmap", "overlay"}
    for r in rows:
        assert r.mode == body["mode"]
        assert r.source == "preset"
        assert r.preset_id == "preset-building-damage"
        assert r.width == 512
        assert r.height == 512
        assert r.sha256 == hashlib.sha256(r.png).hexdigest()

    # Duplicate (job_id, kind) upsert check: should remain 4 rows without error
    duplicate_bytes = make_test_image_bytes(64, 64, color=(10, 20, 30))
    save_prediction_images(
        job_id,
        {"mask": duplicate_bytes},
        {"mode": "baseline", "source": "preset", "preset_id": "preset-building-damage", "width": 64, "height": 64},
    )
    with Session(engine) as session:
        rows_after = session.execute(
            select(PredictionImage).where(PredictionImage.job_id == job_id)
        ).scalars().all()
        mask_row = session.execute(
            select(PredictionImage).where(
                PredictionImage.job_id == job_id,
                PredictionImage.kind == "mask",
            )
        ).scalar_one()

    assert len(rows_after) == 4
    assert mask_row.png == duplicate_bytes
    assert mask_row.sha256 == hashlib.sha256(duplicate_bytes).hexdigest()


@pytest.mark.anyio
async def test_db_failure_does_not_affect_predict_response(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    clear_db_state,
):
    """If DB persistence raises internally, /api/predict still returns 200 with the same body."""
    db_url = f"sqlite:///{tmp_path / 'broken.db'}"
    monkeypatch.setenv("DB_ENABLED", "true")
    monkeypatch.setenv("DATABASE_URL", db_url)
    get_settings.cache_clear()

    import app.db.images as db_images

    def broken_get_engine(*args, **kwargs):
        raise RuntimeError("Simulated DB connection outage")

    monkeypatch.setattr(db_images, "get_engine", broken_get_engine)

    res = await client.post(
        "/api/predict",
        data={"preset_id": "preset-building-damage"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["job_id"]
    assert data["mask_png_base64"].startswith("data:image/png;base64,")


@pytest.mark.anyio
async def test_slow_db_does_not_affect_response_time(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    clear_db_state,
):
    """A slow 3s DB write in BackgroundTasks runs strictly after the HTTP response is sent."""
    db_file = tmp_path / "slow.db"
    db_url = f"sqlite:///{db_file}"
    monkeypatch.setenv("DB_ENABLED", "true")
    monkeypatch.setenv("DATABASE_URL", db_url)
    get_settings.cache_clear()

    import app.db.images as db_images
    from app.main import app

    db_timestamps = {}

    def slow_save(job_id, images, meta):
        db_timestamps["start"] = time.perf_counter()
        time.sleep(3.0)
        db_timestamps["end"] = time.perf_counter()

    monkeypatch.setattr(db_images, "save_prediction_images", slow_save)

    # Build raw multipart/form-data body for preset_id=preset-building-damage
    boundary = "----TestBoundary7MA4YWxkTrZu0gW"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="preset_id"\r\n\r\n'
        f"preset-building-damage\r\n"
        f"--{boundary}--\r\n"
    ).encode("utf-8")

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/api/predict",
        "raw_path": b"/api/predict",
        "query_string": b"",
        "headers": [
            (b"host", b"testserver"),
            (b"content-type", f"multipart/form-data; boundary={boundary}".encode("ascii")),
            (b"content-length", str(len(body)).encode("ascii")),
        ],
        "client": ("127.0.0.1", 12345),
        "server": ("testserver", 80),
    }

    request_sent = False

    async def receive():
        nonlocal request_sent
        if not request_sent:
            request_sent = True
            return {"type": "http.request", "body": body, "more_body": False}
        return {"type": "http.disconnect"}

    response_status = None
    response_chunks = []
    response_sent_at = None
    t0 = time.perf_counter()

    async def send(message):
        nonlocal response_status, response_sent_at
        if message["type"] == "http.response.start":
            response_status = message["status"]
        elif message["type"] == "http.response.body":
            response_chunks.append(message.get("body", b""))
            if not message.get("more_body", False):
                response_sent_at = time.perf_counter()

    await app(scope, receive, send)

    assert response_status == 200
    assert response_sent_at is not None
    response_elapsed = response_sent_at - t0
    assert response_elapsed < 1.5, f"Response took too long ({response_elapsed:.2f}s)"

    payload = json.loads(b"".join(response_chunks).decode("utf-8"))
    assert payload["job_id"]
    assert "start" in db_timestamps and "end" in db_timestamps
    assert db_timestamps["start"] >= response_sent_at
    assert (db_timestamps["end"] - db_timestamps["start"]) >= 2.9


@pytest.mark.anyio
async def test_oversized_image_skipped_and_save_kinds_mask_only(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    clear_db_state,
):
    """SAVE_KINDS=mask stores only mask; images exceeding MAX_IMAGE_MB are skipped."""
    db_file = tmp_path / "filter_test.db"
    db_url = f"sqlite:///{db_file}"

    monkeypatch.setenv("DB_ENABLED", "true")
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("SAVE_KINDS", "mask")
    monkeypatch.setenv("MAX_IMAGE_MB", "1")
    get_settings.cache_clear()

    from sqlalchemy import select
    from sqlalchemy.orm import Session
    from app.db.images import Base, PredictionImage, get_engine, reset_engine, save_prediction_images

    reset_engine()
    engine = get_engine(db_url)
    assert engine is not None
    Base.metadata.create_all(engine)

    # 1. SAVE_KINDS=mask via POST /api/predict
    res = await client.post(
        "/api/predict",
        data={"preset_id": "preset-flood-mapping"},
    )
    assert res.status_code == 200
    job_id = res.json()["job_id"]

    with Session(engine) as session:
        rows = session.execute(
            select(PredictionImage).where(PredictionImage.job_id == job_id)
        ).scalars().all()
    assert len(rows) == 1
    assert rows[0].kind == "mask"

    # 2. Oversized image skipped (> MAX_IMAGE_MB=1 MB)
    monkeypatch.setenv("SAVE_KINDS", "t2,mask")
    monkeypatch.setenv("MAX_IMAGE_MB", "1")
    get_settings.cache_clear()

    oversized_bytes = b"X" * (1024 * 1024 + 128)
    small_mask_bytes = make_test_image_bytes(32, 32)
    job_oversize = "11111111-1111-1111-1111-111111111111"

    save_prediction_images(
        job_oversize,
        {"t2": oversized_bytes, "mask": small_mask_bytes},
        {"mode": "baseline", "source": "upload", "preset_id": None, "width": 32, "height": 32},
    )

    with Session(engine) as session:
        rows_oversize = session.execute(
            select(PredictionImage).where(PredictionImage.job_id == job_oversize)
        ).scalars().all()
    assert len(rows_oversize) == 1
    assert rows_oversize[0].kind == "mask"


@pytest.mark.anyio
async def test_startup_succeeds_with_unreachable_database_url(
    monkeypatch: pytest.MonkeyPatch,
    clear_db_state,
):
    """App startup and health check succeed even with an unreachable DATABASE_URL."""
    monkeypatch.setenv("DB_ENABLED", "true")
    monkeypatch.setenv(
        "DATABASE_URL",
        "mysql+pymysql://wrong_user:wrong_pass@127.0.0.1:39999/nonexistent_db",
    )
    get_settings.cache_clear()

    from httpx import ASGITransport
    from app.main import create_app, lifespan

    test_app = create_app()
    async with lifespan(test_app):
        transport = ASGITransport(app=test_app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
            health = await ac.get("/api/health")
            assert health.status_code == 200
            assert health.json()["status"] == "ok"
