"""Geospatial export service: contour extraction to GeoJSON vector boundaries."""

import logging
from typing import Any, Dict, List, Optional

import cv2
import numpy as np

from app.schemas import GeoJSONFeature, GeoJSONFeatureCollection, GeoJSONGeometry

logger = logging.getLogger(__name__)


def mask_to_geojson(
    mask_u8: np.ndarray,
    geo_meta: Optional[Dict[str, Any]] = None,
    min_area_pixels: float = 12.0,
    simplify_epsilon: float = 1.5,
) -> GeoJSONFeatureCollection:
    """Extracts simplified polygon contours from change mask into GeoJSON FeatureCollection.

    Args:
        mask_u8: Binary change mask (H, W) uint8.
        geo_meta: Optional GeoTIFF metadata with pixel scales and tiepoints.
        min_area_pixels: Minimum contour area threshold to suppress noise.
        simplify_epsilon: Epsilon parameter for Douglas-Peucker polygon simplification.

    Returns:
        GeoJSONFeatureCollection object.
    """
    contours, _ = cv2.findContours(mask_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    features: List[GeoJSONFeature] = []
    has_geotiff = False
    crs_name = "pixel"

    # Check if real coordinates can be derived from GeoTIFF metadata
    if (
        geo_meta
        and geo_meta.get("has_geotiff_tags")
        and geo_meta.get("pixel_scale")
        and geo_meta.get("tiepoint")
    ):
        try:
            scale = geo_meta["pixel_scale"]
            tiepoint = geo_meta["tiepoint"]
            if len(scale) >= 2 and len(tiepoint) >= 6:
                # tiepoint: [i, j, k, x, y, z]
                tp_i, tp_j = tiepoint[0], tiepoint[1]
                tp_x, tp_y = tiepoint[3], tiepoint[4]
                scale_x, scale_y = scale[0], scale[1]
                has_geotiff = True
                crs_name = "EPSG:4326"
        except Exception as e:
            logger.debug("Could not parse GeoTIFF tiepoints: %s", e)

    feature_id = 1
    for contour in contours:
        area = cv2.contourArea(contour)
        if area < min_area_pixels:
            continue

        # Simplify contour using Douglas-Peucker algorithm
        simplified = cv2.approxPolyDP(contour, epsilon=simplify_epsilon, closed=True)
        if len(simplified) < 3:
            continue

        coords_ring: List[List[float]] = []
        for pt in simplified:
            px, py = float(pt[0][0]), float(pt[0][1])
            if has_geotiff:
                real_x = tp_x + (px - tp_i) * scale_x
                real_y = tp_y - (py - tp_j) * scale_y
                coords_ring.append([round(real_x, 6), round(real_y, 6)])
            else:
                coords_ring.append([round(px, 1), round(py, 1)])

        # Ensure ring is explicitly closed
        if coords_ring and coords_ring[0] != coords_ring[-1]:
            coords_ring.append(coords_ring[0])

        x, y, w, h = cv2.boundingRect(contour)
        feature = GeoJSONFeature(
            type="Feature",
            id=feature_id,
            properties={
                "feature_id": feature_id,
                "area_pixels": float(area),
                "bounding_box": [int(x), int(y), int(w), int(h)],
                "classification": "DETECTED_CHANGE",
            },
            geometry=GeoJSONGeometry(
                type="Polygon",
                coordinates=[coords_ring],
            ),
        )
        features.append(feature)
        feature_id += 1

    return GeoJSONFeatureCollection(
        type="FeatureCollection",
        crs=crs_name,
        features=features,
    )
