import numpy as np

from unlabelled import RATE, unlabelled


def test_a_struck_note_without_a_label_is_found_and_a_rest_is_not() -> None:
    sound = np.zeros(RATE * 5)
    for at in (0.5, 1.0, 2.0, 2.5):
        time = np.arange(int(0.45 * RATE)) / RATE
        sound[int(at * RATE) : int(at * RATE) + len(time)] = np.sin(2 * np.pi * 220 * time) * np.exp(-3 * time)
    labels = np.array([[0.5, 0.9], [1.0, 1.4], [2.5, 4.0]])
    assert unlabelled(sound, labels) == [2.0]
