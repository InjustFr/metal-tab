import json
import sys
from pathlib import Path

import numpy as np
import soundfile
import soxr

from amp import RATE

DATA = Path("/home/user/data")
CLIPS = DATA / "clips"
STANDARD = [64, 59, 55, 50, 45, 40]
HELD_PIECES = ("BN1-129-Eb", "Funk2-108-Eb", "Jazz3-150-C", "Rock2-85-F", "Rock3-117-Bb", "SS1-68-E", "SS3-84-Bb", "BN3-154-E")
HELD_PLAYER = "gs05"
HELD_TECHS = "P2"
PARTLY_LABELLED = ("A", "B", "D", "E", "G", "Gb")
LOOSE = ("P1_chords-Set1_7", "P2_chords-Set2_Maj7", "P2_chords-Drop3_7", "P2_chords-Drop3_Maj7", "P2_chords-Drop3_m7", "P2_chords-Drop3_m7b5")


def split(player: str, piece: str) -> str:
    if player == "egset12":
        return "val"
    if player.startswith("P"):
        return "val" if player == HELD_TECHS else "train"
    held = (player == HELD_PLAYER, piece.rsplit("_", 1)[0] in HELD_PIECES)
    return "val" if all(held) else "unused" if any(held) else "train"


def save(name: str, audio: np.ndarray, rate: int, **meta: object) -> None:
    CLIPS.mkdir(parents=True, exist_ok=True)
    mono = audio if audio.ndim == 1 else audio.mean(1)
    mono = soxr.resample(mono.astype(np.float32), rate, RATE) if rate != RATE else mono
    np.save(CLIPS / f"{name}.npy", (mono / (np.abs(mono).max() + 1e-9)).astype(np.float16))
    (CLIPS / f"{name}.json").write_text(json.dumps({"name": name, **meta}))


def load() -> list[dict]:
    found = [json.loads(path.read_text()) for path in sorted(CLIPS.glob("*.json"))]
    return [clip for clip in found if not clip["name"].endswith(LOOSE)]


def audio(clip: dict) -> np.ndarray:
    return np.load(CLIPS / f"{clip['name']}.npy").astype(np.float32)


def jams_notes(path: Path) -> list[list[float]]:
    found = []
    for annotation in json.loads(path.read_text())["annotations"]:
        if annotation["namespace"] != "note_midi":
            continue
        string = 6 - int(annotation["annotation_metadata"]["data_source"])
        for note in annotation["data"]:
            fret = max(0, round(note["value"] - STANDARD[string - 1]))
            found.append([note["time"], note["time"] + note["duration"], string, fret, -1, -1])
    return sorted(found)


def guitarset(kind: str, suffix: str) -> None:
    for path in sorted((DATA / "guitarset/ann").glob("*.jams")):
        wav = DATA / f"guitarset/{kind}/{path.stem}_{suffix}.wav"
        samples, rate = soundfile.read(wav)
        player, piece = path.stem.split("_", 1)
        save(f"gs-{kind}-{path.stem}", samples, rate, source="guitarset", kind=kind, player=f"gs{player}", piece=piece, tuning=STANDARD, notes=jams_notes(path))


def egset() -> None:
    for path in sorted((DATA / "egset12").glob("*.jams")):
        samples, rate = soundfile.read(path.with_suffix(".wav"))
        save(f"eg-amp-{path.stem}_solo", samples, rate, source="egset12", kind="amp", player="egset12", piece=path.stem, tuning=STANDARD, notes=jams_notes(path))


def guitar_techs() -> None:
    root = DATA / "guitar-techs"
    ready = (root / "READY").read_text().split()
    sys.path.append(str(Path(__file__).parents[1] / "scoring"))
    from guitar_techs import convert

    for midi in sorted(root.glob("P*/P*/midi/*.mid")):
        pack, piece = midi.parents[1].name, midi.stem.removeprefix("midi_")
        if "Harmonics" in piece or pack not in ready:
            continue
        for signal, kind in (("directinput", "di"), ("micamp", "amp")):
            wav = midi.parents[1] / f"audio/{signal}/{signal}_{piece}.wav"
            name = f"gt-{kind}-{pack}-{piece}"
            if not wav.exists() or (CLIPS / f"{name}.json").exists():
                continue
            converted = convert(midi, wav)
            notes = [[n["start"], n["end"], n["string"], n["fret"], float(piece == "PalmMute" and n["end"] - n["start"] < 0.6), n["bend"]] for n in converted.tab["notes"]]
            samples, rate = soundfile.read(wav)
            save(name, samples, rate, source="techs", kind=kind, player=pack.split("_")[0], piece=piece, tuning=STANDARD, notes=notes, lag=converted.alignment.lag)
            print(name, len(notes), round(len(samples) / rate), converted.alignment, flush=True)


if __name__ == "__main__":
    {"guitarset": guitarset, "egset12": egset, "techs": guitar_techs}[sys.argv[1]](*sys.argv[2:])
