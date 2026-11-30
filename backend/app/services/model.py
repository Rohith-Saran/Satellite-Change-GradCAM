"""Siamese ResNet18 neural network architecture and weights loader."""

import logging
from pathlib import Path
from typing import Optional, Tuple

import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision.models import resnet18, ResNet18_Weights

from app.config import get_settings

logger = logging.getLogger(__name__)


class ConvBlock(nn.Module):
    """Standard Conv2d -> BatchNorm -> ReLU block."""

    def __init__(self, in_channels: int, out_channels: int, kernel_size: int = 3, padding: int = 1):
        super().__init__()
        self.conv = nn.Sequential(
            nn.Conv2d(in_channels, out_channels, kernel_size, padding=padding, bias=False),
            nn.BatchNorm2d(out_channels),
            nn.ReLU(inplace=True),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.conv(x)


class DecoderBlock(nn.Module):
    """Upsampling decoder block with skip-connection fusion."""

    def __init__(self, in_channels: int, skip_channels: int, out_channels: int):
        super().__init__()
        self.up = nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False)
        self.conv = nn.Sequential(
            ConvBlock(in_channels + skip_channels, out_channels),
            ConvBlock(out_channels, out_channels),
        )

    def forward(self, x: torch.Tensor, skip: torch.Tensor) -> torch.Tensor:
        x = self.up(x)
        # Handle odd dimension mismatches
        if x.shape[2:] != skip.shape[2:]:
            x = F.interpolate(x, size=skip.shape[2:], mode="bilinear", align_corners=False)
        x = torch.cat([x, skip], dim=1)
        return self.conv(x)


class SiameseResNet18(nn.Module):
    """Siamese Network with shared ResNet-18 backbone and multi-scale difference fusion.

    Architecture:
        - Shared encoder extracts 4 feature stages: (64, 128, 256, 512 channels).
        - Multi-scale fusion: computes absolute difference |F1 - F2| and concatenation [|F1-F2|, F1, F2].
        - U-Net style decoder with skip connections reconstructs pixel-level change logits.
        - Output is a single-channel logit map at input resolution.
    """

    def __init__(self, pretrained: bool = False):
        super().__init__()
        weights = ResNet18_Weights.DEFAULT if pretrained else None
        base = resnet18(weights=weights)

        # Stage 0: Initial convolution & maxpool
        self.encoder_init = nn.Sequential(
            base.conv1,
            base.bn1,
            base.relu,
        )
        self.maxpool = base.maxpool

        # 4 Residual Stages
        self.layer1 = base.layer1  # 64 channels, stride 4
        self.layer2 = base.layer2  # 128 channels, stride 8
        self.layer3 = base.layer3  # 256 channels, stride 16
        self.layer4 = base.layer4  # 512 channels, stride 32

        # Fusion projections: [abs_diff, f1, f2] -> 3 * channels -> projected channels
        self.fuse1 = ConvBlock(64 * 3, 64)
        self.fuse2 = ConvBlock(128 * 3, 128)
        self.fuse3 = ConvBlock(256 * 3, 256)
        self.fuse4 = ConvBlock(512 * 3, 256)  # Bottleneck layer (target for Grad-CAM)

        # Decoder Blocks
        self.dec3 = DecoderBlock(in_channels=256, skip_channels=256, out_channels=128)
        self.dec2 = DecoderBlock(in_channels=128, skip_channels=128, out_channels=64)
        self.dec1 = DecoderBlock(in_channels=64, skip_channels=64, out_channels=32)

        # Final head to full resolution (stride 4 -> stride 1)
        self.final_head = nn.Sequential(
            nn.Upsample(scale_factor=4, mode="bilinear", align_corners=False),
            ConvBlock(32, 16),
            nn.Conv2d(16, 1, kernel_size=1),
        )

    def extract_features(
        self, x: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
        """Extracts hierarchical multi-scale feature representations."""
        x0 = self.encoder_init(x)
        x_pool = self.maxpool(x0)
        c1 = self.layer1(x_pool)  # stride 4
        c2 = self.layer2(c1)      # stride 8
        c3 = self.layer3(c2)      # stride 16
        c4 = self.layer4(c3)      # stride 32
        return c1, c2, c3, c4

    def fuse_features(self, f1: torch.Tensor, f2: torch.Tensor, fuse_layer: nn.Module) -> torch.Tensor:
        """Computes absolute difference and concatenates representations."""
        diff = torch.abs(f1 - f2)
        combined = torch.cat([diff, f1, f2], dim=1)
        return fuse_layer(combined)

    def forward(
        self, t1: torch.Tensor, t2: torch.Tensor, return_bottleneck: bool = False
    ) -> torch.Tensor | Tuple[torch.Tensor, torch.Tensor]:
        """Forward pass taking T1 and T2 tensors of shape (B, 3, H, W).

        Returns:
            Logits tensor of shape (B, 1, H, W).
            If return_bottleneck=True, also returns the fused stage-4 bottleneck features.
        """
        orig_h, orig_w = t1.shape[2:]

        # Shared encoder passes
        t1_c1, t1_c2, t1_c3, t1_c4 = self.extract_features(t1)
        t2_c1, t2_c2, t2_c3, t2_c4 = self.extract_features(t2)

        # Bi-temporal multi-scale difference fusion
        s1 = self.fuse_features(t1_c1, t2_c1, self.fuse1)
        s2 = self.fuse_features(t1_c2, t2_c2, self.fuse2)
        s3 = self.fuse_features(t1_c3, t2_c3, self.fuse3)
        s4 = self.fuse_features(t1_c4, t2_c4, self.fuse4)  # Bottleneck layer

        # Decoder path
        d3 = self.dec3(s4, s3)
        d2 = self.dec2(d3, s2)
        d1 = self.dec1(d2, s1)

        logits = self.final_head(d1)

        # Interpolate if input size is not an exact multiple of 32
        if logits.shape[2:] != (orig_h, orig_w):
            logits = F.interpolate(logits, size=(orig_h, orig_w), mode="bilinear", align_corners=False)

        if return_bottleneck:
            return logits, s4
        return logits


# Global model cache
_CACHED_MODEL: Optional[nn.Module] = None
_CACHED_WEIGHTS_MTIME: Optional[float] = None


def get_model(weights_path: Optional[Path] = None, device: Optional[str] = None) -> Optional[nn.Module]:
    """Loads and caches SiameseResNet18 weights if present on disk.

    Returns:
        SiameseResNet18 module in eval mode, or None if weights file is absent.
    """
    global _CACHED_MODEL, _CACHED_WEIGHTS_MTIME

    settings = get_settings()
    path = weights_path or settings.WEIGHTS_PATH
    target_device = device or settings.device

    if not path.exists():
        logger.info("Weights file not found at %s. Operating in baseline mode.", path)
        _CACHED_MODEL = None
        return None

    try:
        mtime = path.stat().st_mtime
        if _CACHED_MODEL is not None and _CACHED_WEIGHTS_MTIME == mtime:
            return _CACHED_MODEL

        logger.info("Loading model weights from %s onto %s...", path, target_device)
        model = SiameseResNet18(pretrained=False)
        state_dict = torch.load(path, map_location=target_device, weights_only=True)

        # Support both raw state dict and checkpoint dictionary
        if isinstance(state_dict, dict) and "state_dict" in state_dict:
            state_dict = state_dict["state_dict"]

        model.load_state_dict(state_dict)
        model.to(target_device)
        model.eval()

        _CACHED_MODEL = model
        _CACHED_WEIGHTS_MTIME = mtime
        return model
    except Exception as exc:
        logger.error("Failed to load weights from %s: %s. Falling back to baseline mode.", path, exc)
        _CACHED_MODEL = None
        return None


def clear_model_cache() -> None:
    """Clears cached model from memory."""
    global _CACHED_MODEL, _CACHED_WEIGHTS_MTIME
    _CACHED_MODEL = None
    _CACHED_WEIGHTS_MTIME = None
