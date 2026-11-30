"""Preprocessing service: image loading, validation, ORB/ECC alignment, and normalization."""

import io
import logging
from typing import List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image

from app.config import get_settings
from app.schemas import AlignmentInfo

logger = logging.getLogger(__name__)


def load_and_validate_image(
    file_bytes: bytes, filename: str = "upload"
) -> Tuple[np.ndarray, Optional[dict]]:
    """Validates raw image bytes and returns an RGB numpy array (uint8).

    Raises:
        ValueError: If the file type is unsupported, exceeds dimensions, or is corrupted.
    """
    settings = get_settings()

    # 1. Size check
    if len(file_bytes) > settings.MAX_UPLOAD_BYTES:
        raise ValueError(
            f"File '{filename}' exceeds maximum allowed size of {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB."
        )

    # 2. Open with Pillow to verify genuine image content
    try:
        pil_img = Image.open(io.BytesIO(file_bytes))
        pil_img.verify()  # Verify integrity
    except Exception as exc:
        raise ValueError(f"File '{filename}' is not a valid or readable image: {exc}") from exc

    # Re-open after verify() (Pillow requirement)
    pil_img = Image.open(io.BytesIO(file_bytes))

    # Format check
    fmt = (pil_img.format or "").lower()
    valid_formats = {"png", "jpeg", "jpg", "tiff", "tif"}
    if fmt not in valid_formats:
        raise ValueError(
            f"File format '{fmt}' is not supported. Allowed formats: PNG, JPEG, TIFF."
        )

    # Dimension check
    width, height = pil_img.size
    if width > settings.MAX_IMAGE_DIMENSION or height > settings.MAX_IMAGE_DIMENSION:
        raise ValueError(
            f"Image dimensions ({width}x{height}) exceed maximum allowed dimension of {settings.MAX_IMAGE_DIMENSION}px."
        )

    # Convert to RGB (handles RGBA, Palette, Grayscale, etc.)
    if pil_img.mode != "RGB":
        pil_img = pil_img.convert("RGB")

    rgb_array = np.array(pil_img, dtype=np.uint8)

    # Check for basic GeoTIFF spatial metadata if present
    geo_meta = None
    if fmt in {"tiff", "tif"}:
        try:
            # Check for TIFF tag 33550 (ModelPixelScaleTag) or 33922 (ModelTiepointTag)
            if hasattr(pil_img, "tag_v2"):
                tags = pil_img.tag_v2
                if 33550 in tags or 33922 in tags:
                    geo_meta = {
                        "has_geotiff_tags": True,
                        "pixel_scale": list(tags.get(33550, [])),
                        "tiepoint": list(tags.get(33922, [])),
                    }
        except Exception as e:
            logger.debug("GeoTIFF tag extraction failed: %s", e)

    return rgb_array, geo_meta


def align_images(
    t1_rgb: np.ndarray, t2_rgb: np.ndarray, enabled: bool = True
) -> Tuple[np.ndarray, AlignmentInfo, List[str]]:
    """Performs bi-temporal co-registration of T2 to T1 using ORB + RANSAC with ECC fallback.

    Args:
        t1_rgb: Baseline image (H, W, 3) uint8.
        t2_rgb: Post-event image (H2, W2, 3) uint8.
        enabled: Whether to attempt geometric alignment.

    Returns:
        Tuple of (aligned_t2_rgb, AlignmentInfo, warnings_list).
    """
    warnings: List[str] = []
    h1, w1 = t1_rgb.shape[:2]
    h2, w2 = t2_rgb.shape[:2]

    # Resize T2 if dimensions do not match T1
    if (h1, w1) != (h2, w2):
        logger.warning(
            "T2 size (%dx%d) differed from T1 size (%dx%d); resizing T2 to match T1.",
            w2,
            h2,
            w1,
            h1,
        )
        t2_rgb = cv2.resize(t2_rgb, (w1, h1), interpolation=cv2.INTER_LINEAR)
        warnings.append(
            f"T2 dimensions ({w2}x{h2}) differed from T1 ({w1}x{h1}); resized T2 to match T1."
        )

    if not enabled:
        return t2_rgb, AlignmentInfo(applied=False, method="none", warning=None), warnings

    # Convert to grayscale for keypoint matching
    t1_gray = cv2.cvtColor(t1_rgb, cv2.COLOR_RGB2GRAY)
    t2_gray = cv2.cvtColor(t2_rgb, cv2.COLOR_RGB2GRAY)

    # 1. ORB Feature Detection & RANSAC Homography
    try:
        orb = cv2.ORB_create(nfeatures=2500, fastThreshold=12)
        kp1, des1 = orb.detectAndCompute(t1_gray, None)
        kp2, des2 = orb.detectAndCompute(t2_gray, None)

        if des1 is not None and des2 is not None and len(kp1) >= 15 and len(kp2) >= 15:
            matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=False)
            matches = matcher.knnMatch(des2, des1, k=2)

            # Lowe's ratio test
            good_matches = []
            for m_n in matches:
                if len(m_n) == 2:
                    m, n = m_n
                    if m.distance < 0.75 * n.distance:
                        good_matches.append(m)

            if len(good_matches) >= 12:
                src_pts = np.float32([kp2[m.queryIdx].pt for m in good_matches]).reshape(-1, 1, 2)
                dst_pts = np.float32([kp1[m.trainIdx].pt for m in good_matches]).reshape(-1, 1, 2)

                homography, inliers = cv2.findHomography(src_pts, dst_pts, cv2.RANSAC, 4.0)
                if homography is not None and inliers is not None and np.sum(inliers) >= 8:
                    aligned_t2 = cv2.warpPerspective(
                        t2_rgb,
                        homography,
                        (w1, h1),
                        borderMode=cv2.BORDER_REFLECT_101,
                    )
                    return (
                        aligned_t2,
                        AlignmentInfo(applied=True, method="ORB_RANSAC", warning=None),
                        warnings,
                    )
    except Exception as exc:
        logger.debug("ORB alignment failed: %s", exc)

    # 2. Fallback to Enhanced Correlation Coefficient (ECC) Maximization
    try:
        warp_matrix = np.eye(2, 3, dtype=np.float32)
        criteria = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 1e-4)
        # Downscale for faster, robust convergence if image is large
        scale = 1.0
        if max(h1, w1) > 1024:
            scale = 512.0 / max(h1, w1)
            t1_small = cv2.resize(t1_gray, (int(w1 * scale), int(h1 * scale)))
            t2_small = cv2.resize(t2_gray, (int(w1 * scale), int(h1 * scale)))
        else:
            t1_small = t1_gray
            t2_small = t2_gray

        _, warp_matrix = cv2.findTransformECC(
            t1_small, t2_small, warp_matrix, cv2.MOTION_EUCLIDEAN, criteria
        )

        if scale != 1.0:
            warp_matrix[0, 2] /= scale
            warp_matrix[1, 2] /= scale

        aligned_t2 = cv2.warpAffine(
            t2_rgb,
            warp_matrix,
            (w1, h1),
            borderMode=cv2.BORDER_REFLECT_101,
        )
        return (
            aligned_t2,
            AlignmentInfo(applied=True, method="ECC_EUCLIDEAN", warning=None),
            warnings,
        )
    except Exception as exc:
        logger.debug("ECC alignment failed: %s", exc)

    # 3. Alignment could not be computed reliably; proceed with unaligned images
    align_warning = (
        "Feature match count too low or scene variance too high; proceeding with unaligned passes."
    )
    warnings.append(align_warning)
    return (
        t2_rgb,
        AlignmentInfo(applied=False, method="failed", warning=align_warning),
        warnings,
    )


def normalize_for_model(img_rgb: np.ndarray):
    """Converts (H, W, 3) uint8 image to PyTorch float32 tensor with ImageNet normalization.

    Returns:
        torch.Tensor of shape (1, 3, H, W).
    """
    import torch

    img_float = img_rgb.astype(np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    norm = (img_float - mean) / std

    # (H, W, C) -> (1, C, H, W)
    tensor = torch.from_numpy(norm.transpose(2, 0, 1)).unsqueeze(0)
    return tensor
