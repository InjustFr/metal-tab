import json
import sys

import pytest

from score_command import score_command

TAB = json.dumps({"tuning": [64, 59, 55, 50, 45, 40], "notes": [{"start": 0.0, "string": 1, "fret": 0}]})
WRITES_THE_TAB = f"import sys; assert sys.argv[1].endswith('in.wav'); open(sys.argv[2], 'w').write({TAB!r})"


@pytest.fixture
def folders(tmp_path):
    audio, truth = tmp_path / "audio", tmp_path / "truth"
    audio.mkdir()
    truth.mkdir()
    for name in ("01", "02"):
        (audio / f"{name}.wav").write_bytes(b"")
        (truth / f"{name}.json").write_text(TAB)
    return audio, truth


def test_a_command_that_writes_the_right_tab_scores_full_marks(folders):
    score, recordings, failures = score_command([sys.executable, "-c", WRITES_THE_TAB], *folders)
    assert (score.f1, recordings, failures) == (1, 2, 0)


@pytest.mark.parametrize("program", ["raise SystemExit(1)", "pass", "import sys; open(sys.argv[2], 'w').write('{}')"])
def test_a_command_without_a_valid_tab_scores_zero(folders, program):
    score, _, failures = score_command([sys.executable, "-c", program], *folders)
    assert (score.f1, failures) == (0, 2)
