"""Training script for Siamese ResNet18 on LEVIR-CD style datasets.

Combines Binary Cross-Entropy with Dice Loss and saves best checkpoint to weights/model.pt.
"""

import argparse
import logging
import random
import sys
from pathlib import Path

# Ensure backend root is on sys.path
backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from PIL import Image

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def set_seed(seed: int = 42) -> None:
    """Fix random seeds for reproducibility."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


class DiceLoss(nn.Module):
    """Dice loss for extreme class imbalance in satellite change masks."""

    def __init__(self, smooth: float = 1.0):
        super().__init__()
        self.smooth = smooth

    def forward(self, logits: torch.Tensor, targets: torch.Tensor) -> torch.Tensor:
        probs = torch.sigmoid(logits)
        probs_flat = probs.view(-1)
        targets_flat = targets.view(-1)

        intersection = (probs_flat * targets_flat).sum()
        dice = (2.0 * intersection + self.smooth) / (probs_flat.sum() + targets_flat.sum() + self.smooth)
        return 1.0 - dice


class BCEDiceLoss(nn.Module):
    """Combined BCE + Dice Loss."""

    def __init__(self, bce_weight: float = 0.5):
        super().__init__()
        self.bce = nn.BCEWithLogitsLoss()
        self.dice = DiceLoss()
        self.bce_weight = bce_weight

    def forward(self, logits: torch.Tensor, targets: torch.Tensor) -> torch.Tensor:
        return self.bce_weight * self.bce(logits, targets) + (1.0 - self.bce_weight) * self.dice(logits, targets)


class PairedSatelliteDataset(Dataset):
    """Dataset loader for bi-temporal image pairs with binary change labels."""

    def __init__(self, root_dir: Path, img_size: int = 256):
        self.root_dir = root_dir
        self.img_size = img_size
        self.dir_a = root_dir / "A"
        self.dir_b = root_dir / "B"
        self.dir_label = root_dir / "label"

        exts = {".png", ".jpg", ".jpeg", ".tif"}
        self.files = [
            f.name for f in self.dir_a.iterdir()
            if f.suffix.lower() in exts and (self.dir_b / f.name).exists() and (self.dir_label / f.name).exists()
        ]
        self.files.sort()

    def __len__(self) -> int:
        return len(self.files)

    def __getitem__(self, idx: int):
        fname = self.files[idx]
        t1 = Image.open(self.dir_a / fname).convert("RGB").resize((self.img_size, self.img_size))
        t2 = Image.open(self.dir_b / fname).convert("RGB").resize((self.img_size, self.img_size))
        lbl = Image.open(self.dir_label / fname).convert("L").resize((self.img_size, self.img_size))

        t1_arr = (np.array(t1, dtype=np.float32) / 255.0 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        t2_arr = (np.array(t2, dtype=np.float32) / 255.0 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        lbl_arr = (np.array(lbl, dtype=np.float32) > 127).astype(np.float32)

        t1_tensor = torch.from_numpy(t1_arr.transpose(2, 0, 1)).float()
        t2_tensor = torch.from_numpy(t2_arr.transpose(2, 0, 1)).float()
        lbl_tensor = torch.from_numpy(lbl_arr).unsqueeze(0).float()

        return t1_tensor, t2_tensor, lbl_tensor


def train(
    data_dir: Path,
    epochs: int = 15,
    batch_size: int = 8,
    lr: float = 1e-4,
    output_weights: Path = None,
) -> None:
    """Trains Siamese model on paired satellite dataset."""
    set_seed(42)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    logger.info("Starting training on device: %s", device)

    from app.services.model import SiameseResNet18

    model = SiameseResNet18(pretrained=True).to(device)
    dataset = PairedSatelliteDataset(data_dir)
    loader = DataLoader(dataset, batch_size=batch_size, shuffle=True, drop_last=True)

    criterion = BCEDiceLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)

    if output_weights is None:
        output_weights = Path(__file__).resolve().parent.parent / "weights" / "model.pt"

    output_weights.parent.mkdir(parents=True, exist_ok=True)

    model.train()
    for epoch in range(1, epochs + 1):
        running_loss = 0.0
        for t1, t2, targets in loader:
            t1, t2, targets = t1.to(device), t2.to(device), targets.to(device)

            optimizer.zero_grad()
            logits = model(t1, t2)
            loss = criterion(logits, targets)
            loss.backward()
            optimizer.step()

            running_loss += loss.item()

        avg_loss = running_loss / max(1, len(loader))
        logger.info("Epoch [%d/%d] - Average Loss: %.4f", epoch, epochs, avg_loss)

    torch.save({"state_dict": model.state_dict()}, output_weights)
    logger.info("Training complete. Model weights saved to %s", output_weights)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, required=True, help="Directory containing A/, B/, label/")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--output", type=Path, default=None)
    args = parser.parse_args()

    train(args.data, epochs=args.epochs, batch_size=args.batch_size, lr=args.lr, output_weights=args.output)
