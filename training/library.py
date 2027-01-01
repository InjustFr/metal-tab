import json

import numpy as np
import soundfile

import amp
import clips
from clips import DATA, guitarset_notes, split

LONGEST = 2.5
SHORTEST = 0.12


class Library:
    def __init__(self) -> None:
        self.parts: list[np.ndarray] = []
        self.notes: list[dict] = []
        self.size = 0

    def add(self, sound: np.ndarray, **meta: object) -> None:
        top = np.abs(sound).max()
        if top < 1e-3:
            return
        held = (sound / top * 32000).astype(np.int16)
        self.notes.append({"at": self.size, "length": len(held), **meta})
        self.parts.append(held)
        self.size += len(held)

    def add_notes(self, sound: np.ndarray, notes: list[list[float]], guitar: str) -> None:
        ordered = sorted(notes)
        for index, (start, end, string, fret, muted, bend) in enumerate(ordered):
            following = ordered[index + 1][0] if index + 1 < len(ordered) else np.inf
            until = min(end + 0.03, following - 0.01, start + LONGEST)
            if until - start >= SHORTEST and bend <= 0:
                piece = sound[int(max(0, start - 0.004) * amp.RATE) : int(until * amp.RATE)]
                self.add(piece, string=int(string), fret=int(fret), muted=bool(muted > 0), guitar=guitar)


def build() -> None:
    library = Library()
    for path in sorted((DATA / "guitarset/ann").glob("*.jams")):
        player, piece = path.stem.split("_", 1)
        if split(f"gs{player}", piece) != "train":
            continue
        sound, rate = soundfile.read(DATA / f"guitarset/hex/{path.stem}_hex_cln.wav", dtype="float32")
        notes = guitarset_notes(path)
        for string in range(1, 7):
            library.add_notes(sound[:, 6 - string], [n for n in notes if n[2] == string], f"gs{player}")
    for clip in clips.load():
        if clip["source"] == "techs" and clip["kind"] == "di" and clip["piece"] in ("allsinglenotes", "PalmMute") and split(clip["player"], clip["piece"]) == "train":
            library.add_notes(clips.audio(clip), clip["notes"], clip["player"])
    np.save(DATA / "library.npy", np.concatenate(library.parts))
    (DATA / "library.json").write_text(json.dumps(library.notes))
    print(len(library.notes), library.size / amp.RATE / 60)


if __name__ == "__main__":
    build()
