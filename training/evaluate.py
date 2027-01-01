import sys
from collections import defaultdict

import numpy as np
import torch

import evalset
from decode import decode
from model import Exported, TabNet
from score import f1, pitch_keys, start_keys, tab_keys


def load_model(path: str) -> TabNet:
    kept = torch.load(path, map_location="cpu", weights_only=True)
    net = TabNet(**kept["options"])
    net.load_state_dict(kept["weights"])
    return net.eval()


@torch.no_grad()
def activations(net: TabNet, item: dict) -> list[np.ndarray]:
    values = torch.from_numpy(item["features"].astype(np.float32) / 255)[None]
    tuning = torch.as_tensor(item["tuning"], dtype=torch.long)[None]
    return [out[0].numpy() for out in Exported(net.eval())(values, tuning)]


def scores(items: list[dict], outputs: list[list[np.ndarray]], onset: float, sustain: float) -> dict[str, dict[str, float]]:
    rows: dict = defaultdict(lambda: defaultdict(list))
    for item, out in zip(items, outputs, strict=True):
        guess = decode(*out[:4], onset, sustain)
        row = rows[item["group"]]
        row["tab"].append(f1(tab_keys(item["notes"]), tab_keys(guess)))
        row["pitch"].append(f1(pitch_keys(item["notes"], item["tuning"]), pitch_keys(guess, item["tuning"])))
        row["start"].append(f1(start_keys(item["notes"]), start_keys(guess)))
    return {group: {key: float(np.mean(values)) for key, values in row.items()} for group, row in rows.items()}


def sweep(items: list[dict], outputs: list[list[np.ndarray]], group: str) -> tuple[float, dict]:
    tried = [(threshold, scores(items, outputs, threshold, 0.4)) for threshold in np.round(np.arange(0.15, 0.75, 0.05), 2)]
    return max(tried, key=lambda t: np.mean([row["tab"] for name, row in t[1].items() if name.startswith(group)]))


def show(table: dict[str, dict[str, float]]) -> str:
    return "  ".join(f"{name} {100 * row['tab']:.1f}/{100 * row['pitch']:.1f}/{100 * row['start']:.1f}" for name, row in sorted(table.items()))


if __name__ == "__main__":
    torch.set_num_threads(3)
    network = load_model(sys.argv[1])
    held = evalset.load()
    made = [activations(network, item) for item in held]
    for prefix in ("real", "reamp", "mix"):
        if any(item["group"].startswith(prefix) for item in held):
            threshold, table = sweep(held, made, prefix)
            print(prefix, threshold, show(table))
