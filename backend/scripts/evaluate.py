"""Evaluation script: computes precision, recall, F1, and IoU on paired test images.

Usage:
    python scripts/evaluate.py --data /path/to/test_folder --dataset LEVIR-CD --split test
"""

import argparse
import json
import logging
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Tuple

# Ensure backend root is on sys.path
backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

import cv2
import numpy as np
import torch
from PIL import Image

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def compute_confusion_matrix(pred_mask: np.ndarray, gt_mask: np.ndarray) -> Tuple[int, int, int, int]:
    """Computes TP, FP, FN, TN pixel counts between binary prediction and ground truth."""
    pred_bin = (pred_mask > 127).astype(bool)
    gt_bin = (gt_mask > 127).astype(bool)

    tp = int(np.logical_and(pred_bin, gt_bin).sum())
    fp = int(np.logical_and(pred_bin, ~gt_bin).sum())
    fn = int(np.logical_and(~pred_bin, gt_bin).sum())
    tn = int(np.logical_and(~pred_bin, ~gt_bin).sum())

    return tp, fp, fn, tn


def evaluate_dataset(
    data_dir: Path,
    dataset_name: str = "LEVIR-CD",
    split: str = "test",
    weights_path: Path = None,
    threshold: float = 0.5,
    output_path: Path = None,
) -> dict:
    """Evaluates Siamese model or baseline on a directory containing A/, B/, and label/ subfolders."""
    if split.lower() in {"train", "training"}:
        raise ValueError("Evaluation must NEVER be run on training data split. Use 'test' or 'val'.")

    dir_a = data_dir / "A"
    dir_b = data_dir / "B"
    dir_label = data_dir / "label"

    if not dir_a.exists() or not dir_b.exists() or not dir_label.exists():
        raise FileNotFoundError(
            f"Dataset folder '{data_dir}' must contain 'A/', 'B/', and 'label/' subdirectories."
        )

    # Gather matching image files
    valid_exts = {".png", ".jpg", ".jpeg", ".tif", ".tiff"}
    image_files: List[str] = [
        f.name for f in dir_a.iterdir() if f.suffix.lower() in valid_exts and (dir_b / f.name).exists() and (dir_label / f.name).exists()
    ]
    image_files.sort()

    if not image_files:
        raise ValueError(f"No corresponding triplet image files found in '{data_dir}'.")

    # Load model if weights available
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = None
    if weights_path and weights_path.exists():
        from app.services.model import SiameseResNet18

        logger.info("Loading model weights from %s...", weights_path)
        model = SiameseResNet18(pretrained=False)
        state = torch.load(weights_path, map_location=device, weights_only=True)
        if isinstance(state, dict) and "state_dict" in state:
            state = state["state_dict"]
        model.load_state_dict(state)
        model.to(device)
        model.eval()
    else:
        from app.services.baseline import compute_baseline_change

        logger.info("No weights specified or found. Evaluating classical baseline mode.")

    total_tp = 0
    total_fp = 0
    total_fn = 0
    total_tn = 0

    from app.services.preprocess import normalize_for_model

    logger.info("Evaluating %d test image pairs...", len(image_files))

    for idx, fname in enumerate(image_files):
        t1_pil = Image.open(dir_a / fname).convert("RGB")
        t2_pil = Image.open(dir_b / fname).convert("RGB")
        gt_pil = Image.open(dir_label / fname).convert("L")

        t1_np = np.array(t1_pil, dtype=np.uint8)
        t2_np = np.array(t2_pil, dtype=np.uint8)
        gt_np = np.array(gt_pil, dtype=np.uint8)

        # Match dimensions if needed
        if t2_np.shape[:2] != t1_np.shape[:2]:
            t2_np = cv2.resize(t2_np, (t1_np.shape[1], t1_np.shape[0]), interpolation=cv2.INTER_LINEAR)
        if gt_np.shape[:2] != t1_np.shape[:2]:
            gt_np = cv2.resize(gt_np, (t1_np.shape[1], t1_np.shape[0]), interpolation=cv2.INTER_NEAREST)

        if model is not None:
            t1_tensor = normalize_for_model(t1_np).to(device)
            t2_tensor = normalize_for_model(t2_np).to(device)
            with torch.no_grad():
                logits = model(t1_tensor, t2_tensor)
                probs = torch.sigmoid(logits).squeeze().cpu().numpy()
                pred_mask = (probs >= threshold).astype(np.uint8) * 255
        else:
            pred_mask, _, _ = compute_baseline_change(t1_np, t2_np, threshold=threshold)

        tp, fp, fn, tn = compute_confusion_matrix(pred_mask, gt_np)
        total_tp += tp
        total_fp += fp
        total_fn += fn
        total_tn += tn

    # Quantitative Metrics
    precision = total_tp / (total_tp + total_fp) if (total_tp + total_fp) > 0 else 0.0
    recall = total_tp / (total_tp + total_fn) if (total_tp + total_fn) > 0 else 0.0
    f1 = (2 * precision * recall) / (precision + recall) if (precision + recall) > 0 else 0.0
    iou = total_tp / (total_tp + total_fp + total_fn) if (total_tp + total_fp + total_fn) > 0 else 0.0

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    metrics_payload = {
        "precision": round(float(precision), 4),
        "recall": round(float(recall), 4),
        "f1": round(float(f1), 4),
        "iou": round(float(iou), 4),
        "dataset": dataset_name,
        "split": split,
        "num_test_images": len(image_files),
        "date": today,
    }

    if output_path is None:
        output_path = Path(__file__).resolve().parent.parent / "results" / "metrics.json"

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2)

    logger.info("Evaluation metrics successfully written to %s:\n%s", output_path, json.dumps(metrics_payload, indent=2))
    return metrics_payload


def main():
    parser = argparse.ArgumentParser(description="Evaluate change detection model on test benchmark dataset.")
    parser.add_argument("--data", type=Path, required=True, help="Path to folder containing A/, B/, label/")
    parser.add_argument("--dataset", type=str, default="LEVIR-CD", help="Dataset name")
    parser.add_argument("--split", type=str, default="test", help="Data split (test or val only)")
    parser.add_argument("--weights", type=Path, default=None, help="Optional model.pt path")
    parser.add_argument("--threshold", type=float, default=0.5, help="Decision threshold")
    parser.add_argument("--output", type=Path, default=None, help="Output metrics.json path")

    args = parser.parse_args()
    evaluate_dataset(
        data_dir=args.data,
        dataset_name=args.dataset,
        split=args.split,
        weights_path=args.weights,
        threshold=args.threshold,
        output_path=args.output,
    )


if __name__ == "__main__":
    main()
