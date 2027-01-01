from pathlib import Path

import numpy as np

from ear import EarNet, heard, image
from export_ear import largest_gap, write
from pluck import Guitar

NOTES = np.array([[1.0, 1.5, 6, 0], [1.02, 1.5, 5, 2], [1.3, 1.6, 4, 2], [3.0, 3.5, 6, 3]])
PITCHES = np.array([40, 47, 52, 43])


def test_a_note_is_listened_to_until_the_next_start_and_knows_what_sounds_with_it() -> None:
    length, others = heard(NOTES, PITCHES, 0)
    assert np.isclose(length, 0.3)
    assert others == [47]


def test_a_lone_note_is_listened_to_for_the_longest_time() -> None:
    assert heard(NOTES, PITCHES, 3) == (0.38, [])


def test_a_stiffer_string_draws_its_line_further_right() -> None:
    sides = []
    for stiffness in (2e-5, 4e-4):
        guitar = Guitar(np.random.default_rng(1))
        guitar.stiffness[:] = stiffness
        guitar.detune[:] = 0
        sound = guitar.pluck(1, 0, 0.6, False)[::2]
        levels = image(sound, 0, 0.38, guitar.tuning[0], [])[2, 5:20].astype(float).mean(0)
        sides.append(int(levels.argmax()))
    assert sides[0] < sides[1]


def test_silence_past_the_end_gives_an_image() -> None:
    assert image(np.zeros(100), 2.0, 0.3, 40, [47]).shape == (4, 40, 28)


def test_the_exported_ear_answers_like_the_trained_one(tmp_path: Path) -> None:
    net = EarNet(8)
    write(net, tmp_path / "ear.onnx")
    assert largest_gap(net, tmp_path / "ear.onnx", 5) < 1e-4
