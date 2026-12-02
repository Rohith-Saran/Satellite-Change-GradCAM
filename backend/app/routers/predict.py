"""Prediction and inference execution router with rate limiting and job caching."""

import json
import logging
import shutil
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

import cv2
import numpy as np
import torch
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Request, Response, UploadFile
from PIL import Image

from app.config import get_settings
from app.schemas import (
    AlignmentInfo,
    ImageSize,
    JobMetadata,
    PredictionResponse,
    PredictionStats,
    TimingsMs,
)
from app.services.baseline import compute_baseline_change
from app.services.gradcam import GradCAM
from app.services.model import get_model
from app.services.preprocess import align_images, load_and_validate_image, normalize_for_model
from app.services.presets import get_preset_image_path
from app.services.render import generate_all_renderings, save_image_png

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["predict"])


def prune_old_jobs(outputs_dir: Path, max_jobs: int = 50) -> None:
    """Retains only the most recent N job directories in outputs/."""
    try:
        job_dirs = [d for d in outputs_dir.iterdir() if d.is_dir()]
        if len(job_dirs) > max_jobs:
            job_dirs.sort(key=lambda d: d.stat().st_mtime)
            dirs_to_remove = job_dirs[: len(job_dirs) - max_jobs]
            for d in dirs_to_remove:
                shutil.rmtree(d, ignore_errors=True)
    except Exception as exc:
        logger.warning("Job pruning error: %s", exc)


@router.post("/predict", response_model=PredictionResponse)
async def predict(
    request: Request,
    background_tasks: BackgroundTasks,
    t1: Optional[UploadFile] = File(None),
    t2: Optional[UploadFile] = File(None),
    preset_id: Optional[str] = Form(None),
    threshold: float = Form(0.5),
    align: bool = Form(True),
    explain: bool = Form(True),
) -> PredictionResponse:
    """Executes bi-temporal satellite change detection and explainability heatmap generation.

    Accepts either:
        - Uploaded files 't1' (baseline) and 't2' (post-event)
        - Or 'preset_id' corresponding to a pre-generated scenario tile pair.
    """
    settings = get_settings()

    # 1. Parameter Validation
    if not (0.0 <= threshold <= 1.0):
        raise HTTPException(
            status_code=422,
            detail=f"Threshold {threshold} is invalid. Threshold must be between 0.0 and 1.0.",
        )

    # 2. Acquire Image Bytes
    t1_bytes: bytes
    t2_bytes: bytes
    geo_meta = None
    source: str

    if preset_id:
        source = "preset"
        p1 = get_preset_image_path(preset_id, "t1")
        p2 = get_preset_image_path(preset_id, "t2")
        if not p1 or not p2:
            raise HTTPException(
                status_code=422,
                detail=f"Unknown or invalid preset_id '{preset_id}'.",
            )
        t1_bytes = p1.read_bytes()
        t2_bytes = p2.read_bytes()
    elif t1 is not None and t2 is not None:
        source = "upload"
        # Check upload sizes
        t1_bytes = await t1.read()
        t2_bytes = await t2.read()

        if len(t1_bytes) > settings.MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File 't1' ({len(t1_bytes) // (1024 * 1024)} MB) exceeds maximum allowed size of {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
            )
        if len(t2_bytes) > settings.MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File 't2' ({len(t2_bytes) // (1024 * 1024)} MB) exceeds maximum allowed size of {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
            )
    else:
        raise HTTPException(
            status_code=422,
            detail="Must provide either both 't1' and 't2' image files or a valid 'preset_id'.",
        )

    # 3. Preprocessing & Validation
    t_start = time.perf_counter()
    try:
        t1_rgb, geo1 = load_and_validate_image(t1_bytes, filename="t1")
        t2_rgb, _ = load_and_validate_image(t2_bytes, filename="t2")
        geo_meta = geo1
    except ValueError as val_err:
        raise HTTPException(status_code=422, detail=str(val_err)) from val_err

    # Alignment
    t2_aligned, alignment_info, warnings = align_images(t1_rgb, t2_rgb, enabled=align)
    t_pre = (time.perf_counter() - t_start) * 1000.0

    # 4. Model vs. Baseline Mode Selection
    model = get_model()
    is_model_mode = model is not None
    mode_str = "model" if is_model_mode else "baseline"

    t_inf_start = time.perf_counter()
    t_exp_ms = 0.0

    if is_model_mode:
        heatmap_type = "grad_cam"
        device = settings.device
        t1_tensor = normalize_for_model(t1_rgb).to(device)
        t2_tensor = normalize_for_model(t2_aligned).to(device)

        if explain:
            t_exp_start = time.perf_counter()
            gradcam_engine = GradCAM(model)
            binary_mask, heatmap_float = gradcam_engine.generate_heatmap(
                t1_tensor, t2_tensor, threshold=threshold
            )
            t_exp_ms = (time.perf_counter() - t_exp_start) * 1000.0
            t_inf_ms = (time.perf_counter() - t_inf_start) * 1000.0 - t_exp_ms
        else:
            with torch.no_grad():
                logits = model(t1_tensor, t2_tensor)
                probs = torch.sigmoid(logits).squeeze().cpu().numpy()
                binary_mask = (probs >= threshold).astype(np.uint8) * 255
                heatmap_float = probs.astype(np.float32)
            t_inf_ms = (time.perf_counter() - t_inf_start) * 1000.0

        # Extract regions & pixel stats
        contours, _ = cv2.findContours(binary_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        significant_contours = [c for c in contours if cv2.contourArea(c) >= 12]
        changed_pixels = int(np.count_nonzero(binary_mask))
        total_pixels = binary_mask.shape[0] * binary_mask.shape[1]
        changed_percent = round((changed_pixels / total_pixels) * 100.0, 2) if total_pixels > 0 else 0.0

        stats = PredictionStats(
            changed_pixels=changed_pixels,
            changed_percent=changed_percent,
            num_regions=len(significant_contours),
        )
    else:
        # Baseline classical mode
        heatmap_type = "difference_magnitude"  # Strictly named per specification
        binary_mask, heatmap_float, stats = compute_baseline_change(
            t1_rgb, t2_aligned, threshold=threshold
        )
        t_inf_ms = (time.perf_counter() - t_inf_start) * 1000.0

    # 5. Rendering & Encoding
    t_rend_start = time.perf_counter()
    mask_rgb, heatmap_rgb, overlay_rgb, mask_b64, heat_b64, over_b64 = generate_all_renderings(
        t2_aligned, binary_mask, heatmap_float
    )
    t_rend_ms = (time.perf_counter() - t_rend_start) * 1000.0

    # 6. Job Persistence
    job_id = str(uuid.uuid4())
    job_dir = settings.OUTPUTS_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    save_image_png(mask_rgb, job_dir / "mask.png")
    save_image_png(heatmap_rgb, job_dir / "heatmap.png")
    save_image_png(overlay_rgb, job_dir / "overlay.png")
    save_image_png(t1_rgb, job_dir / "t1.png")
    save_image_png(t2_aligned, job_dir / "t2.png")

    h, w = t1_rgb.shape[:2]
    image_size = ImageSize(width=w, height=h)
    timings = TimingsMs(
        preprocess=round(t_pre, 2),
        inference=round(t_inf_ms, 2),
        explain=round(t_exp_ms, 2),
        render=round(t_rend_ms, 2),
    )

    meta_dict = {
        "job_id": job_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "mode": mode_str,
        "heatmap_type": heatmap_type,
        "image_size": image_size.model_dump(),
        "stats": stats.model_dump(),
        "alignment": alignment_info.model_dump(),
        "timings_ms": timings.model_dump(),
        "warnings": warnings,
        "parameters": {
            "threshold": threshold,
            "align": align,
            "explain": explain,
        },
        "geo_meta": geo_meta,
    }

    with open(job_dir / "metadata.json", "w", encoding="utf-8") as f:
        json.dump(meta_dict, f, indent=2)

    # Prune old jobs (keep max 50)
    prune_old_jobs(settings.OUTPUTS_DIR, max_jobs=settings.MAX_SAVED_JOBS)

    response = PredictionResponse(
        job_id=job_id,
        mode=mode_str,
        image_size=image_size,
        mask_png_base64=mask_b64,
        heatmap_png_base64=heat_b64,
        overlay_png_base64=over_b64,
        heatmap_type=heatmap_type,
        stats=stats,
        alignment=alignment_info,
        timings_ms=timings,
        warnings=warnings,
    )

    if settings.db_enabled:
        try:
            from app.db.images import save_prediction_images

            wanted_kinds = settings.save_kinds_list
            kind_to_path = {
                "t1": job_dir / "t1.png",
                "t2": job_dir / "t2.png",
                "mask": job_dir / "mask.png",
                "heatmap": job_dir / "heatmap.png",
                "overlay": job_dir / "overlay.png",
            }
            images_bytes = {
                kind: path.read_bytes()
                for kind, path in kind_to_path.items()
                if kind in wanted_kinds and path.exists()
            }
            db_meta = {
                "mode": mode_str,
                "source": source,
                "preset_id": preset_id,
                "width": w,
                "height": h,
            }
            background_tasks.add_task(save_prediction_images, job_id, images_bytes, db_meta)
        except Exception as exc:
            logger.warning(
                "Failed to schedule DB image save for job %s (%s)",
                job_id,
                type(exc).__name__,
            )

    return response


@router.get("/jobs/{job_id}", response_model=JobMetadata)
async def get_job(job_id: str) -> JobMetadata:
    """Returns stored metadata for a processed change detection job."""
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

    # Re-encode stored images to base64 if needed
    mask_b64 = ""
    heat_b64 = ""
    over_b64 = ""

    if (job_dir / "mask.png").exists():
        from app.services.render import numpy_to_base64_png
        mask_b64 = numpy_to_base64_png(np.array(Image.open(job_dir / "mask.png")))
    if (job_dir / "heatmap.png").exists():
        from app.services.render import numpy_to_base64_png
        heat_b64 = numpy_to_base64_png(np.array(Image.open(job_dir / "heatmap.png")))
    if (job_dir / "overlay.png").exists():
        from app.services.render import numpy_to_base64_png
        over_b64 = numpy_to_base64_png(np.array(Image.open(job_dir / "overlay.png")))

    return JobMetadata(
        job_id=meta["job_id"],
        created_at=meta.get("created_at", datetime.now(timezone.utc).isoformat()),
        mode=meta["mode"],
        image_size=ImageSize(**meta["image_size"]),
        mask_png_base64=mask_b64,
        heatmap_png_base64=heat_b64,
        overlay_png_base64=over_b64,
        heatmap_type=meta["heatmap_type"],
        stats=PredictionStats(**meta["stats"]),
        alignment=AlignmentInfo(**meta["alignment"]),
        timings_ms=TimingsMs(**meta["timings_ms"]),
        warnings=meta.get("warnings", []),
    )


@router.get("/jobs/{job_id}/{image_name}.png")
async def download_job_image(job_id: str, image_name: str) -> Response:
    """Returns raw PNG image download for 'mask', 'heatmap', or 'overlay'."""
    allowed_images = {"mask", "heatmap", "overlay", "t1", "t2"}
    if image_name.lower() not in allowed_images:
        raise HTTPException(
            status_code=404,
            detail=f"Invalid image type '{image_name}'. Allowed: {', '.join(allowed_images)}",
        )

    settings = get_settings()
    img_path = settings.OUTPUTS_DIR / job_id / f"{image_name.lower()}.png"

    if not img_path.exists():
        raise HTTPException(
            status_code=404,
            detail=f"Image '{image_name}.png' for job '{job_id}' not found.",
        )

    with open(img_path, "rb") as f:
        data = f.read()

    return Response(
        content=data,
        media_type="image/png",
        headers={"Content-Disposition": f'inline; filename="{image_name}_{job_id}.png"'},
    )
