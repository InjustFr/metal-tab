import json
import sys
from pathlib import Path

import numpy as np
import onnxruntime
import torch

from evaluate import load_model
from features import BANDS
from model import Exported, TabNet

MODELS = Path(__file__).parents[1] / "assets/models"
OUTPUTS = ("onset", "sustain", "mute", "bend", "pitch")


def write(net: TabNet, path: Path) -> None:
    example = (torch.rand(1, 4, 1024, BANDS), torch.tensor([[64, 59, 55, 50, 45, 40, 0, 0]]))
    torch.onnx.export(
        Exported(net.eval()).eval(),
        example,
        str(path),
        input_names=["features", "tuning"],
        output_names=list(OUTPUTS),
        dynamic_axes={"features": {2: "frames"}, **{name: {1: "frames"} for name in OUTPUTS}},
        opset_version=17,
        dynamo=False,
    )


def largest_gap(net: TabNet, path: Path, frames: int) -> float:
    values = torch.rand(1, 4, frames, BANDS)
    tuning = torch.tensor([[62, 57, 53, 48, 43, 38, 33, 0]])
    with torch.no_grad():
        expected = Exported(net.eval())(values, tuning)
    session = onnxruntime.InferenceSession(str(path), providers=["CPUExecutionProvider"])
    made = session.run(None, {"features": values.numpy(), "tuning": tuning.numpy()})
    return max(float(np.abs(a.numpy() - b).max()) for a, b in zip(expected, made, strict=True))


def main(checkpoint: str, onset: float, scores: str) -> None:
    MODELS.mkdir(parents=True, exist_ok=True)
    net = load_model(checkpoint)
    path = MODELS / "strings.onnx"
    write(net, path)
    gap = max(largest_gap(net, path, frames) for frames in (1024, 301))
    if gap > 1e-3:
        raise SystemExit(f"the exported model differs by {gap}")
    (MODELS / "strings.json").write_text(json.dumps({"version": 1, "onsetThreshold": onset, "sustainThreshold": 0.4, "development": json.loads(scores)}, indent=2) + "\n")
    print(path.stat().st_size, gap)


if __name__ == "__main__":
    main(sys.argv[1], float(sys.argv[2]), sys.argv[3])
