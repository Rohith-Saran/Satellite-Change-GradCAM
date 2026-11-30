"""Baseline classical change detection service."""

import logging
from typing import Tuple

import cv2
import numpy as np

from app.schemas import PredictionStats

logger = logging.getLogger(__name__)


def compute_baseline_change(
    t1_rgb: np.ndarray,
    t2_rgb: np.ndarray,
    threshold: float = 0.5,
) -> Tuple[np.ndarray, np.ndarray, PredictionStats]:
    """Computes change detection using classical image differencing.

    Pipeline:
        1. Absolute difference between T1 and T2.
        2. Convert to grayscale magnitude and Gaussian smoothing.
        3. Thresholding (scaled user threshold combined with Otsu bounds).
        4. Morphological opening and closing for noise reduction.

    Args:
        t1_rgb: Baseline image (H, W, 3) uint8.
        t2_rgb: Post-event image (H, W, 3) uint8.
        threshold: Sensitivity threshold in [0.0, 1.0].

    Returns:
        Tuple of:
            - mask: (H, W) uint8 with 255 for change, 0 for unchanged.
            - heatmap: (H, W) float32 in [0.0, 1.0] representing difference magnitude.
            - stats: PredictionStats (changed_pixels, changed_percent, num_regions).
    """
    h, w = t1_rgb.shape[:2]

    # 1. Absolute difference in color space
    diff = cv2.absdiff(t1_rgb, t2_rgb)
    diff_gray = cv2.cvtColor(diff, cv2.COLOR_RGB2GRAY)

    # 2. Gaussian smoothing to suppress sensor noise & misalignments
    diff_smooth = cv2.GaussianBlur(diff_gray, (7, 7), 1.5)

    # Heatmap is the smoothed difference magnitude in [0.0, 1.0]
    heatmap = diff_smooth.astype(np.float32) / 255.0

    # 3. Otsu thresholding with optional user sensitivity modulation
    # Otsu automatically separates change foreground from background variance
    otsu_thresh, _ = cv2.threshold(diff_smooth, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    # Modulate Otsu threshold by user sensitivity (default 0.5 uses pure Otsu)
    if otsu_thresh > 5:
        # Scale Otsu threshold proportionally
        effective_thresh = int(np.clip(otsu_thresh * (threshold / 0.5), 5, 250))
    else:
        effective_thresh = int(np.clip(threshold * 255.0, 5, 250))

    _, binary_mask = cv2.threshold(diff_smooth, effective_thresh, 255, cv2.THRESH_BINARY)

    # 4. Morphological filtering (remove single pixel speckles, close minor holes)
    kernel_small = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    kernel_close = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
    clean_mask = cv2.morphologyEx(binary_mask, cv2.MORPH_OPEN, kernel_small)
    clean_mask = cv2.morphologyEx(clean_mask, cv2.MORPH_CLOSE, kernel_close)

    # 5. Extract contours and stats
    contours, _ = cv2.findContours(clean_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    # Filter out tiny noise contours < 12 px
    significant_regions = [c for c in contours if cv2.contourArea(c) >= 12]

    changed_pixels = int(np.count_nonzero(clean_mask))
    total_pixels = h * w
    changed_percent = round((changed_pixels / total_pixels) * 100.0, 2) if total_pixels > 0 else 0.0

    stats = PredictionStats(
        changed_pixels=changed_pixels,
        changed_percent=changed_percent,
        num_regions=len(significant_regions),
    )

    return clean_mask, heatmap, stats
