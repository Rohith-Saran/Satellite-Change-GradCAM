"""Generates synthetic procedural satellite image pairs for disaster scenarios."""

import os
import sys
from pathlib import Path
from typing import Tuple

# Ensure backend root is on sys.path
backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

import cv2
import numpy as np
from PIL import Image


def generate_building_damage_pair(size: int = 512) -> Tuple[np.ndarray, np.ndarray]:
    """Generates T1 (intact urban cadastral grid) and T2 (post-earthquake building collapse)."""
    rng = np.random.RandomState(42)

    # Base ground: asphalt and sandy terrain
    t1 = np.full((size, size, 3), 48, dtype=np.uint8)

    # Add subtle ground texture noise
    noise = rng.randint(-6, 7, (size, size, 3), dtype=np.int16)
    t1 = np.clip(t1.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    # Grid of streets (vertical and horizontal)
    street_color = (65, 68, 74)
    for x in range(32, size, 96):
        cv2.line(t1, (x, 0), (x, size), street_color, 14)
    for y in range(32, size, 96):
        cv2.line(t1, (0, y), (size, y), street_color, 14)

    # Building roofs colors: terracotta, beige, slate, tin
    roof_colors = [
        (180, 85, 60),
        (195, 175, 145),
        (120, 130, 145),
        (210, 120, 80),
        (160, 165, 175),
    ]

    buildings = []
    # Place buildings inside city blocks
    for bx in range(48, size - 40, 96):
        for by in range(48, size - 40, 96):
            # 4 small buildings per block
            for ox, oy in [(0, 0), (32, 0), (0, 32), (32, 32)]:
                x1 = bx + ox
                y1 = by + oy
                w = rng.randint(22, 28)
                h = rng.randint(22, 28)
                color = roof_colors[rng.randint(0, len(roof_colors))]
                buildings.append((x1, y1, w, h, color))
                cv2.rectangle(t1, (x1, y1), (x1 + w, y1 + h), color, -1)
                # Roof border
                cv2.rectangle(t1, (x1, y1), (x1 + w, y1 + h), (30, 30, 35), 1)

    # T2 starts as identical copy
    t2 = t1.copy()

    # Earthquake epicenter in center-right quadrant
    epicenter_x, epicenter_y = int(size * 0.58), int(size * 0.52)
    radius = int(size * 0.32)

    for x1, y1, w, h, _ in buildings:
        cx, cy = x1 + w // 2, y1 + h // 2
        dist = np.hypot(cx - epicenter_x, cy - epicenter_y)

        if dist < radius:
            # High probability of collapse or severe structural damage
            prob = 1.0 - (dist / radius)
            dice = rng.rand()

            if dice < prob * 0.85:
                # Total collapse: fill with gray-brown rubble & debris scattered outside footprint
                rubble_color = (95 + rng.randint(-10, 15), 88 + rng.randint(-10, 15), 80 + rng.randint(-10, 15))
                cv2.rectangle(t2, (x1 - 3, y1 - 3), (x1 + w + 3, y1 + h + 3), rubble_color, -1)

                # Speckled debris texture
                for _ in range(35):
                    dx = rng.randint(x1 - 6, x1 + w + 6)
                    dy = rng.randint(y1 - 6, y1 + h + 6)
                    if 0 <= dx < size and 0 <= dy < size:
                        t2[dy, dx] = [170 + rng.randint(-30, 30), 160 + rng.randint(-30, 30), 140]

                # Structural fissure cracks
                cv2.line(t2, (x1 + 2, y1 + 2), (x1 + w - 2, y1 + h - 2), (35, 30, 25), 1)
            elif dice < prob:
                # Moderate fissure / cracked roof
                cv2.line(t2, (x1 + 3, y1 + 3), (x1 + w - 4, y1 + h - 4), (40, 35, 30), 2)
                cv2.line(t2, (x1 + w // 2, y1 + 2), (x1 + w - 2, y1 + h // 2), (40, 35, 30), 1)

    return t1, t2


def generate_flood_mapping_pair(size: int = 512) -> Tuple[np.ndarray, np.ndarray]:
    """Generates T1 (dry agricultural fields with river) and T2 (river basin inundation)."""
    rng = np.random.RandomState(88)

    # Base agricultural patchwork fields
    t1 = np.zeros((size, size, 3), dtype=np.uint8)
    field_palette = [
        (65, 78, 55),
        (85, 102, 68),
        (105, 118, 85),
        (125, 112, 80),
        (95, 88, 65),
    ]

    cell_w, cell_h = 64, 48
    for x in range(0, size, cell_w):
        for y in range(0, size, cell_h):
            color = field_palette[rng.randint(0, len(field_palette))]
            cv2.rectangle(t1, (x, y), (min(size, x + cell_w), min(size, y + cell_h)), color, -1)
            # Crop rows
            for ry in range(y + 6, min(size, y + cell_h), 8):
                cv2.line(t1, (x, ry), (min(size, x + cell_w), ry), (color[0] - 8, color[1] - 8, color[2] - 8), 1)

    # Rural roadways
    road_color = (135, 130, 118)
    cv2.line(t1, (0, 200), (size, 170), road_color, 6)
    cv2.line(t1, (240, 0), (280, size), road_color, 6)

    # Natural meandering river channel (deep navy blue)
    river_points = np.array(
        [
            [40, 0],
            [110, 100],
            [180, 170],
            [270, 210],
            [370, 230],
            [450, 290],
            [512, 380],
        ],
        dtype=np.int32,
    )
    for i in range(len(river_points) - 1):
        cv2.line(t1, tuple(river_points[i]), tuple(river_points[i + 1]), (18, 38, 65), 32)

    t2 = t1.copy()

    # Major flood inundation: polygon covering lowlands and spreading across the basin
    flood_polygon = np.array(
        [
            [40, 0],
            [130, 80],
            [220, 130],
            [340, 150],
            [440, 170],
            [512, 220],
            [512, 450],
            [420, 512],
            [260, 512],
            [150, 420],
            [60, 310],
            [20, 180],
        ],
        dtype=np.int32,
    )

    # Create translucent flood water overlay
    flood_overlay = t2.copy()
    cv2.fillPoly(flood_overlay, [flood_polygon], (0, 160, 225))  # Cyan floodwater

    # Alpha blend floodwater
    alpha = 0.58
    t2 = cv2.addWeighted(flood_overlay, alpha, t2, 1.0 - alpha, 0)

    # Flood boundary shimmer edge
    cv2.polylines(t2, [flood_polygon], True, (130, 230, 255), 2, lineType=cv2.LINE_AA)

    # Submerged bridge marker: intersection of road and flooded channel
    cv2.circle(t2, (260, 190), 8, (255, 45, 45), 2)

    return t1, t2


def generate_infrastructure_collapse_pair(size: int = 512) -> Tuple[np.ndarray, np.ndarray]:
    """Generates T1 (expressway viaduct over canyon) and T2 (collapsed span)."""
    rng = np.random.RandomState(101)

    # Rocky canyon terrain
    t1 = np.full((size, size, 3), (85, 80, 72), dtype=np.uint8)
    noise = rng.randint(-8, 9, (size, size, 3), dtype=np.int16)
    t1 = np.clip(t1.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    # River running through canyon bottom
    river_pts = np.array([[200, 0], [220, 160], [250, 320], [270, 512]], dtype=np.int32)
    for i in range(len(river_pts) - 1):
        cv2.line(t1, tuple(river_pts[i]), tuple(river_pts[i + 1]), (25, 55, 85), 60)

    # Highway viaduct cutting horizontally across the canyon
    bridge_y = 256
    bridge_deck_color = (175, 175, 180)
    shadow_color = (40, 40, 45)

    # Deck shadow
    cv2.rectangle(t1, (0, bridge_y + 14), (size, bridge_y + 24), shadow_color, -1)
    # Concrete deck
    cv2.rectangle(t1, (0, bridge_y - 12), (size, bridge_y + 12), bridge_deck_color, -1)
    # Center divider line
    cv2.line(t1, (0, bridge_y), (size, bridge_y), (235, 235, 240), 2)

    # Pier pillars
    for px in [120, 240, 360]:
        cv2.rectangle(t1, (px - 6, bridge_y + 12), (px + 6, bridge_y + 40), (140, 140, 145), -1)

    t2 = t1.copy()

    # Severed center span: pier at 240 failed, dropping span into river
    span_start_x = 180
    span_end_x = 300

    # Obliterate deck across center span
    cv2.rectangle(t2, (span_start_x, bridge_y - 14), (span_end_x, bridge_y + 26), (25, 55, 85), -1)

    # Fallen concrete rubble in river
    rubble_pts = np.array(
        [
            [span_start_x + 10, bridge_y + 8],
            [span_end_x - 10, bridge_y + 35],
            [span_end_x - 15, bridge_y + 55],
            [span_start_x + 5, bridge_y + 25],
        ],
        dtype=np.int32,
    )
    cv2.fillPoly(t2, [rubble_pts], (150, 150, 155))
    cv2.polylines(t2, [rubble_pts], True, (60, 60, 65), 2)

    # Jagged fracture edges on remaining deck
    cv2.line(t2, (span_start_x - 2, bridge_y - 12), (span_start_x + 5, bridge_y + 12), (40, 40, 45), 3)
    cv2.line(t2, (span_end_x - 4, bridge_y - 12), (span_end_x + 2, bridge_y + 12), (40, 40, 45), 3)

    return t1, t2


def generate_landslide_debris_pair(size: int = 512) -> Tuple[np.ndarray, np.ndarray]:
    """Generates T1 (forested mountain ridge) and T2 (slope detachment scar and debris chute)."""
    rng = np.random.RandomState(34)

    # Dense mountain tree canopy
    t1 = np.full((size, size, 3), (38, 62, 34), dtype=np.uint8)
    canopy_noise = rng.randint(-12, 14, (size, size, 3), dtype=np.int16)
    t1 = np.clip(t1.astype(np.int16) + canopy_noise, 0, 255).astype(np.uint8)

    # Mountain ridge highlights and texture
    for _ in range(400):
        cx = rng.randint(0, size)
        cy = rng.randint(0, size)
        r = rng.randint(4, 9)
        color = (32 + rng.randint(-8, 12), 56 + rng.randint(-10, 15), 28 + rng.randint(-6, 8))
        cv2.circle(t1, (cx, cy), r, color, -1)

    # Valley road winding along slope
    road_pts = np.array(
        [[0, 420], [140, 390], [280, 410], [420, 370], [512, 380]], dtype=np.int32
    )
    for i in range(len(road_pts) - 1):
        cv2.line(t1, tuple(road_pts[i]), tuple(road_pts[i + 1]), (140, 135, 125), 6)

    t2 = t1.copy()

    # Landslide detachment scarp (tan/brown soil exposure) starting at ridge and widening
    debris_chute = np.array(
        [
            [220, 40],
            [280, 40],
            [340, 160],
            [390, 320],
            [430, 460],
            [320, 500],
            [240, 430],
            [210, 280],
            [190, 140],
        ],
        dtype=np.int32,
    )

    # Bare soil/rock scar
    soil_color = (138, 108, 76)
    cv2.fillPoly(t2, [debris_chute], soil_color)

    # Internal sediment flow striations
    for _ in range(120):
        sx = rng.randint(220, 380)
        sy = rng.randint(60, 460)
        if cv2.pointPolygonTest(debris_chute, (float(sx), float(sy)), False) >= 0:
            cv2.line(
                t2,
                (sx, sy),
                (sx + rng.randint(-4, 6), sy + rng.randint(8, 24)),
                (110 + rng.randint(-15, 15), 85 + rng.randint(-10, 15), 58),
                1,
            )

    # Stripped tree debris around perimeter
    cv2.polylines(t2, [debris_chute], True, (90, 68, 48), 2)

    return t1, t2


def create_all_presets(output_dir: Path) -> None:
    """Generates all 4 synthetic scenario preset image pairs into target directory."""
    output_dir.mkdir(parents=True, exist_ok=True)

    generators = {
        "preset-building-damage": generate_building_damage_pair,
        "preset-flood-mapping": generate_flood_mapping_pair,
        "preset-infrastructure-collapse": generate_infrastructure_collapse_pair,
        "preset-landslide-debris-flow": generate_landslide_debris_pair,
    }

    for preset_id, generator_fn in generators.items():
        preset_dir = output_dir / preset_id
        preset_dir.mkdir(parents=True, exist_ok=True)

        t1_path = preset_dir / "t1.png"
        t2_path = preset_dir / "t2.png"

        t1_arr, t2_arr = generator_fn(size=512)

        Image.fromarray(t1_arr).save(t1_path, format="PNG", optimize=True)
        Image.fromarray(t2_arr).save(t2_path, format="PNG", optimize=True)
        print(f"Generated preset '{preset_id}' -> {t1_path.name}, {t2_path.name}")


if __name__ == "__main__":
    base_presets_dir = Path(__file__).resolve().parent.parent / "data" / "presets"
    create_all_presets(base_presets_dir)
