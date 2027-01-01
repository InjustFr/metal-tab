import pytest

from evaluate import playing


@pytest.mark.parametrize(
    ("name", "kind"),
    [
        ("gs-mic-05_BN1-129-Eb_comp", "comp"),
        ("gs-di-05_BN1-129-Eb_solo", "solo"),
        ("gt-amp-P2_techniques-PalmMute@30", "PalmMute"),
        ("gt-amp-P2_singlenotes-allsinglenotes@210", "singlenotes"),
        ("gt-di-P2_chords-Set4_dim", "chords"),
    ],
)
def test_names_the_kind_of_playing(name: str, kind: str) -> None:
    assert playing(name) == kind
