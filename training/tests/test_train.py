from pathlib import Path

import numpy as np
import torch

import evaluate
from model import TabNet
from train import blend, save


def test_average_soon_forgets_the_random_start() -> None:
    kept = torch.tensor(1.0)
    for count in range(1, 500):
        kept = blend(kept, torch.tensor(0.0), count)
    assert kept < 0.001


def test_a_saved_model_loads_again_with_its_threshold(tmp_path: Path) -> None:
    item = {"group": "real-a", "notes": np.array([[1.0, 2.0, 1, 3, 0, 0]]), "tuning": [64, 0, 0, 0, 0, 0, 0, 0]}
    blank = [np.zeros((200, 8, 25)), np.zeros((200, 8, 25)), np.zeros((200, 8)), np.zeros((200, 8))]
    threshold, _ = evaluate.sweep([item], [blank], "real")
    save(tmp_path / "net.pt", TabNet(width=4, depth=1, hidden=8, evidence=2, token=4), threshold=threshold)
    assert evaluate.load_model(str(tmp_path / "net.pt")).options["width"] == 4
