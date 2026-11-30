"""Tests for prediction execution, validation, error handling, and job retrieval."""

import io
import pytest
from httpx import AsyncClient
from PIL import Image

from tests.conftest import make_test_image_bytes


@pytest.mark.anyio
async def test_predict_with_preset(client: AsyncClient):
    """Verifies change detection execution using a preset ID."""
    response = await client.post(
        "/api/predict",
        data={
            "preset_id": "preset-building-damage",
            "threshold": 0.5,
            "align": True,
            "explain": True,
        },
    )
    assert response.status_code == 200

    data = response.json()
    assert data["job_id"]
    assert data["mode"] in {"model", "baseline"}
    if data["mode"] == "baseline":
        assert data["heatmap_type"] == "difference_magnitude"
    else:
        assert data["heatmap_type"] == "grad_cam"

    assert data["image_size"]["width"] == 512
    assert data["image_size"]["height"] == 512
    assert data["mask_png_base64"].startswith("data:image/png;base64,")
    assert data["heatmap_png_base64"].startswith("data:image/png;base64,")
    assert data["overlay_png_base64"].startswith("data:image/png;base64,")

    stats = data["stats"]
    assert stats["changed_pixels"] >= 0
    assert 0.0 <= stats["changed_percent"] <= 100.0
    assert stats["num_regions"] >= 0

    assert "disclaimer" in data
    assert "Detected change is not automatically damage" in data["disclaimer"]


@pytest.mark.anyio
async def test_predict_with_uploaded_files(client: AsyncClient):
    """Verifies prediction with custom uploaded PNG images."""
    t1_bytes = make_test_image_bytes(256, 256, color=(50, 60, 70))
    # Create T2 with a modified red square
    img2 = Image.new("RGB", (256, 256), color=(50, 60, 70))
    for x in range(50, 100):
        for y in range(50, 100):
            img2.putpixel((x, y), (220, 30, 30))
    buf = io.BytesIO()
    img2.save(buf, format="PNG")
    t2_bytes = buf.getvalue()

    response = await client.post(
        "/api/predict",
        files={
            "t1": ("baseline.png", t1_bytes, "image/png"),
            "t2": ("post_event.png", t2_bytes, "image/png"),
        },
        data={"threshold": 0.3, "align": False, "explain": True},
    )
    assert response.status_code == 200

    data = response.json()
    assert data["job_id"]
    assert data["image_size"]["width"] == 256
    assert data["image_size"]["height"] == 256
    assert data["stats"]["changed_pixels"] > 0


@pytest.mark.anyio
async def test_predict_dimension_mismatch_warning(client: AsyncClient):
    """Verifies that differing image dimensions are resized to T1 and reported in warnings."""
    t1_bytes = make_test_image_bytes(200, 200, color=(60, 70, 80))
    t2_bytes = make_test_image_bytes(100, 100, color=(160, 170, 180))

    response = await client.post(
        "/api/predict",
        files={
            "t1": ("t1.png", t1_bytes, "image/png"),
            "t2": ("t2.png", t2_bytes, "image/png"),
        },
        data={"align": True},
    )
    assert response.status_code == 200

    data = response.json()
    assert data["image_size"]["width"] == 200
    assert data["image_size"]["height"] == 200

    warnings = data["warnings"]
    assert any("differed from T1" in w for w in warnings)


@pytest.mark.anyio
async def test_oversize_rejected(client: AsyncClient):
    """Verifies 413 Payload Too Large when an image exceeds 15 MB."""
    # 16 MB dummy payload
    oversize_bytes = b"0" * (16 * 1024 * 1024)
    normal_bytes = make_test_image_bytes(64, 64)

    response = await client.post(
        "/api/predict",
        files={
            "t1": ("oversize.png", oversize_bytes, "image/png"),
            "t2": ("normal.png", normal_bytes, "image/png"),
        },
    )
    assert response.status_code == 413
    assert "exceeds maximum allowed size" in response.json()["detail"]


@pytest.mark.anyio
async def test_bad_filetype_rejected(client: AsyncClient):
    """Verifies 422 Unprocessable Entity when uploading non-image corrupted files."""
    corrupted_bytes = b"This is a text file masquerading as a satellite image."
    valid_bytes = make_test_image_bytes(64, 64)

    response = await client.post(
        "/api/predict",
        files={
            "t1": ("fake.png", corrupted_bytes, "image/png"),
            "t2": ("valid.png", valid_bytes, "image/png"),
        },
    )
    assert response.status_code == 422
    assert "not a valid or readable image" in response.json()["detail"]


@pytest.mark.anyio
async def test_missing_inputs_rejected(client: AsyncClient):
    """Verifies 422 when neither preset nor image files are supplied."""
    response = await client.post("/api/predict", data={})
    assert response.status_code == 422
    assert "Must provide either" in response.json()["detail"]


@pytest.mark.anyio
async def test_invalid_threshold_rejected(client: AsyncClient):
    """Verifies 422 when threshold is out of range [0.0, 1.0]."""
    response = await client.post(
        "/api/predict",
        data={"preset_id": "preset-building-damage", "threshold": 2.5},
    )
    assert response.status_code == 422
    assert "Threshold" in response.json()["detail"]


@pytest.mark.anyio
async def test_job_retrieval_and_downloads(client: AsyncClient):
    """Verifies GET /api/jobs/{job_id} metadata and image file downloads."""
    # 1. Run prediction
    pred_res = await client.post(
        "/api/predict",
        data={"preset_id": "preset-flood-mapping"},
    )
    assert pred_res.status_code == 200
    job_id = pred_res.json()["job_id"]

    # 2. Fetch job metadata
    job_res = await client.get(f"/api/jobs/{job_id}")
    assert job_res.status_code == 200
    assert job_res.json()["job_id"] == job_id

    # 3. Download mask, heatmap, and overlay images
    for img_name in ["mask", "heatmap", "overlay"]:
        download_res = await client.get(f"/api/jobs/{job_id}/{img_name}.png")
        assert download_res.status_code == 200
        assert download_res.headers["content-type"] == "image/png"
        assert len(download_res.content) > 500
