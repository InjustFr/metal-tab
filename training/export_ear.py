import json
import sys
from pathlib import Path

import numpy as np
import onnxruntime
import torch
from torch import Tensor, nn

from ear import PARTIALS, STIFFNESS, STRINGS, WINDOWS, EarNet, load_ear
from export import MODELS


class ExportedEar(nn.Module):
    def __init__(self, net: EarNet) -> None:
        super().__init__()
        self.net = net

    def forward(self, image: Tensor, pitch: Tensor, tuning: Tensor) -> Tensor:
        return self.net(image, pitch, tuning).softmax(1)


def example(count: int) -> tuple[Tensor, Tensor, Tensor]:
    tuning = torch.tensor([[64, 59, 55, 50, 45, 40, 0, 0]]).repeat(count, 1)
    return torch.rand(count, len(WINDOWS) + 1, PARTIALS, len(STIFFNESS)), torch.randint(40, 80, (count,)), tuning


def write(net: EarNet, path: Path) -> None:
    names = ("image", "pitch", "tuning")
    axes = {name: {0: "notes"} for name in (*names, "strings")}
    torch.onnx.export(ExportedEar(net.eval()).eval(), example(3), str(path), input_names=list(names), output_names=["strings"], dynamic_axes=axes, opset_version=17, dynamo=False)


def largest_gap(net: EarNet, path: Path, count: int) -> float:
    inputs = example(count)
    with torch.no_grad():
        expected = ExportedEar(net.eval())(*inputs).numpy()
    session = onnxruntime.InferenceSession(str(path), providers=["CPUExecutionProvider"])
    made = session.run(["strings"], dict(zip(("image", "pitch", "tuning"), (value.numpy() for value in inputs), strict=True)))[0]
    return float(np.abs(expected - made).max())


def main(checkpoint: str, scores: str) -> None:
    net = load_ear(checkpoint)
    path = MODELS / "ear.onnx"
    write(net, path)
    gap = max(largest_gap(net, path, count) for count in (1, 64))
    if gap > 1e-3:
        raise SystemExit(f"the exported model differs by {gap}")
    (MODELS / "ear.json").write_text(json.dumps({"version": 1, "strings": STRINGS, "development": json.loads(scores)}, indent=2) + "\n")
    print(path.stat().st_size, gap)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
