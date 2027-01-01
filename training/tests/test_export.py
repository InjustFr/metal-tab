from pathlib import Path

from export import largest_gap, write
from model import TabNet


def test_the_exported_model_answers_like_the_trained_one(tmp_path: Path) -> None:
    net = TabNet(width=16, depth=2, hidden=32)
    write(net, tmp_path / "net.onnx")
    assert largest_gap(net, tmp_path / "net.onnx", 301) < 1e-4
