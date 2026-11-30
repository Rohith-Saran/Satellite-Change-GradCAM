"""Grad-CAM service for explainable neural change detection."""

import logging
from typing import Tuple

import numpy as np
import torch
import torch.nn.functional as F

from app.services.model import SiameseResNet18

logger = logging.getLogger(__name__)


class GradCAM:
    """Computes Gradient-weighted Class Activation Mapping (Grad-CAM) on the Siamese network."""

    def __init__(self, model: SiameseResNet18, target_layer: str = "fuse4"):
        self.model = model
        self.target_layer_name = target_layer
        self.target_module = getattr(model, target_layer, model.fuse4)

    def generate_heatmap(
        self,
        t1_tensor: torch.Tensor,
        t2_tensor: torch.Tensor,
        threshold: float = 0.5,
    ) -> Tuple[np.ndarray, np.ndarray]:
        """Generates change logits mask and corresponding normalized Grad-CAM heatmap.

        Args:
            t1_tensor: Normalized baseline tensor (1, 3, H, W).
            t2_tensor: Normalized post-event tensor (1, 3, H, W).
            threshold: Probability threshold for defining the change region.

        Returns:
            Tuple of:
                - binary_mask: (H, W) uint8 in {0, 255}.
                - heatmap: (H, W) float32 in [0.0, 1.0].
        """
        device = next(self.model.parameters()).device
        t1_tensor = t1_tensor.to(device)
        t2_tensor = t2_tensor.to(device)

        orig_h, orig_w = t1_tensor.shape[2:]

        activations = []
        gradients = []

        def forward_hook(module, inp, out):
            activations.append(out)

        def backward_hook(module, grad_in, grad_out):
            gradients.append(grad_out[0])

        f_handle = self.target_module.register_forward_hook(forward_hook)
        b_handle = self.target_module.register_full_backward_hook(backward_hook)

        try:
            self.model.zero_grad()

            with torch.enable_grad():
                # Ensure input tensors allow gradient tracking if necessary
                logits = self.model(t1_tensor, t2_tensor)
                probs = torch.sigmoid(logits)

                # Determine target region: mean change confidence over predicted change pixels
                change_mask = probs >= threshold
                if change_mask.sum() > 0:
                    score = probs[change_mask].mean()
                else:
                    # Fallback to mean of top 5% highest change logits
                    flat_probs = probs.flatten()
                    k = max(1, int(len(flat_probs) * 0.05))
                    top_k_values, _ = torch.topk(flat_probs, k)
                    score = top_k_values.mean()

                score.backward(retain_graph=False)

            if not activations or not gradients:
                raise RuntimeError("Failed to capture feature activations or gradients during Grad-CAM.")

            act = activations[0]  # Shape: (1, C, H_feat, W_feat)
            grad = gradients[0]   # Shape: (1, C, H_feat, W_feat)

            # Global average pooling of gradients per feature channel
            weights = torch.mean(grad, dim=(2, 3), keepdim=True)  # (1, C, 1, 1)

            # Weighted sum of feature activations
            cam = torch.sum(weights * act, dim=1, keepdim=True)   # (1, 1, H_feat, W_feat)

            # Apply ReLU: only positive influence on change score is highlighted
            cam = F.relu(cam)

            # Upsample CAM to original image resolution
            cam = F.interpolate(cam, size=(orig_h, orig_w), mode="bilinear", align_corners=False)

            # Normalize to [0.0, 1.0]
            cam_min = cam.min()
            cam_max = cam.max()
            if cam_max - cam_min > 1e-7:
                cam = (cam - cam_min) / (cam_max - cam_min)
            else:
                cam = torch.zeros_like(cam)

            heatmap_np = cam.squeeze().detach().cpu().numpy().astype(np.float32)

            # Extract binary segmentation mask
            probs_np = probs.squeeze().detach().cpu().numpy()
            binary_mask = (probs_np >= threshold).astype(np.uint8) * 255

            return binary_mask, heatmap_np

        finally:
            # Crucial: Always remove hooks to prevent GPU/CPU memory leaks
            f_handle.remove()
            b_handle.remove()
