"""Rendering service: colormaps, overlays, and base64 PNG conversion."""

import base64
import io
import logging
from pathlib import Path
from typing import Tuple

import cv2
import numpy as np
from PIL import Image

logger = logging.getLogger(__name__)


def numpy_to_base64_png(img: np.ndarray) -> str:
    """Encodes a numpy image (RGB or RGBA) into a base64 data URI string."""
    pil_img = Image.fromarray(img)
    buffer = io.BytesIO()
    pil_img.save(buffer, format="PNG", optimize=True)
    b64_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64_str}"


def save_image_png(img: np.ndarray, path: Path) -> None:
    """Saves a numpy image (RGB or RGBA) to disk as PNG."""
    path.parent.mkdir(parents=True, exist_ok=True)
    pil_img = Image.fromarray(img)
    pil_img.save(path, format="PNG")


def render_mask_rgb(mask_u8: np.ndarray) -> np.ndarray:
    """Renders single-channel binary change mask into crisp RGB visual.

    White (255, 255, 255) indicates detected change; black (0, 0, 0) is baseline.
    """
    if len(mask_u8.shape) == 2:
        return cv2.cvtColor(mask_u8, cv2.COLOR_GRAY2RGB)
    return mask_u8


def render_heatmap_rgb(heatmap_float: np.ndarray) -> np.ndarray:
    """Maps a normalized [0.0, 1.0] float32 heatmap to a false-color Turbo RGB image."""
    clipped = np.clip(heatmap_float, 0.0, 1.0)
    u8_map = (clipped * 255.0).astype(np.uint8)
    bgr_turbo = cv2.applyColorMap(u8_map, cv2.COLORMAP_TURBO)
    rgb_turbo = cv2.cvtColor(bgr_turbo, cv2.COLOR_BGR2RGB)
    return rgb_turbo


def render_overlay_rgb(
    base_rgb: np.ndarray,
    heatmap_rgb: np.ndarray,
    mask_u8: np.ndarray,
    alpha: float = 0.45,
) -> np.ndarray:
    """Creates a composite hybrid overlay of post-event imagery, attention heatmap, and boundaries."""
    h, w = base_rgb.shape[:2]

    # Ensure heatmap matches dimensions
    if heatmap_rgb.shape[:2] != (h, w):
        heatmap_rgb = cv2.resize(heatmap_rgb, (w, h), interpolation=cv2.INTER_LINEAR)
    if mask_u8.shape[:2] != (h, w):
        mask_u8 = cv2.resize(mask_u8, (w, h), interpolation=cv2.INTER_NEAREST)

    # 1. Alpha blend heatmap over post-event base image
    blended = cv2.addWeighted(base_rgb, 1.0 - alpha, heatmap_rgb, alpha, 0)

    # 2. Trace change mask boundary contours with bright electric blue/red contour
    contours, _ = cv2.findContours(mask_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    overlay = blended.copy()
    cv2.drawContours(overlay, contours, -1, (255, 51, 68), 2, lineType=cv2.LINE_AA)

    return overlay


def generate_all_renderings(
    t2_rgb: np.ndarray,
    mask_u8: np.ndarray,
    heatmap_float: np.ndarray,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, str, str, str]:
    """Generates RGB images and base64 data URIs for mask, heatmap, and overlay."""
    mask_rgb = render_mask_rgb(mask_u8)
    heatmap_rgb = render_heatmap_rgb(heatmap_float)
    overlay_rgb = render_overlay_rgb(t2_rgb, heatmap_rgb, mask_u8)

    mask_b64 = numpy_to_base64_png(mask_rgb)
    heat_b64 = numpy_to_base64_png(heatmap_rgb)
    over_b64 = numpy_to_base64_png(overlay_rgb)

    return mask_rgb, heatmap_rgb, overlay_rgb, mask_b64, heat_b64, over_b64
