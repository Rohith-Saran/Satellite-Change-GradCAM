"""Tests for Grad-CAM tensor mechanics, dimensions, and normalization ranges."""

import numpy as np
import pytest
import torch

from app.services.gradcam import GradCAM
from app.services.model import SiameseResNet18


def test_gradcam_shape_and_range():
    """Verifies that Grad-CAM outputs valid mask and heatmap shapes and bounds.

    Note: This is strictly an architectural mechanics test with randomly initialized weights,
    NOT an accuracy benchmark.
    """
    device = "cpu"
    model = SiameseResNet18(pretrained=False).to(device)
    model.eval()

    gradcam = GradCAM(model, target_layer="fuse4")

    # Synthetic normalized inputs: (1, 3, 256, 256)
    t1 = torch.randn(1, 3, 256, 256, dtype=torch.float32, device=device)
    t2 = torch.randn(1, 3, 256, 256, dtype=torch.float32, device=device)

    mask, heatmap = gradcam.generate_heatmap(t1, t2, threshold=0.5)

    # 1. Shape verifications
    assert isinstance(mask, np.ndarray)
    assert isinstance(heatmap, np.ndarray)

    assert mask.shape == (256, 256)
    assert heatmap.shape == (256, 256)

    # 2. Type and value ranges
    assert mask.dtype == np.uint8
    unique_vals = set(np.unique(mask))
    assert unique_vals.issubset({0, 255})

    assert heatmap.dtype == np.float32
    assert float(heatmap.min()) >= 0.0 - 1e-6
    assert float(heatmap.max()) <= 1.0 + 1e-6


def test_siamese_architecture_forward():
    """Verifies SiameseResNet18 forward pass on arbitrary resolutions."""
    model = SiameseResNet18(pretrained=False)
    model.eval()

    t1 = torch.zeros(1, 3, 128, 128)
    t2 = torch.zeros(1, 3, 128, 128)

    with torch.no_grad():
        logits, bottleneck = model(t1, t2, return_bottleneck=True)

    assert logits.shape == (1, 1, 128, 128)
    assert bottleneck.shape == (1, 256, 4, 4)  # stride 32 bottleneck
