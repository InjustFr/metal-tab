import io
import sys
import time
import zipfile
import zlib
from collections.abc import Iterator
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import soundfile
import soxr

import amp
import clips
from ear import LATE, RATE, heard, image
from evalset import SAMPLED, padded
from evaluate import playing

CUES = Path("/home/user/data/cues")
DRIVES = (0.0, 0.35, 0.7, 1.0, 1.5)
TONES = 3


def sounds(direct: np.ndarray, name: str) -> Iterator[tuple[float, int, np.ndarray]]:
    yield -1.0, 0, direct
    for tone in range(TONES):
        for drive in DRIVES:
            yield drive, tone, amp.amplify(direct, np.random.default_rng((zlib.crc32(name.encode()), tone)), drive)


def pictures(sound: np.ndarray, rate: int, notes: np.ndarray, pitches: np.ndarray, picks: np.ndarray) -> np.ndarray:
    samples = soxr.resample(sound.astype(np.float32), rate, RATE)
    made = []
    for index in picks:
        length, others = heard(notes, pitches, index)
        made.append(image(samples, max(0, notes[index, 0] - LATE / 2), length, pitches[index], others))
    return np.stack(made)


def keep(name: str, group: str, rows: list[tuple[float, int, np.ndarray]], notes: np.ndarray, pitches: np.ndarray, picks: np.ndarray, tuning: list[int]) -> None:
    drives, tones, images = zip(*rows, strict=True)
    np.savez(CUES / f"{name}.npz", image=np.stack(images), drive=drives, tone=tones, group=group, notes=notes, picks=picks, pitch=pitches[picks], string=notes[picks, 2].astype(int) - 1, tuning=padded(tuning))


def playing_clip(clip: dict) -> str:
    rng = np.random.default_rng(zlib.crc32(clip["name"].encode()))
    audio, notes = clips.audio(clip), np.array(clip["notes"], np.float64)[:, :6]
    seconds = 75
    if len(audio) > seconds * amp.RATE:
        begin = rng.uniform(5, len(audio) / amp.RATE - seconds) if clip["piece"] not in ("allsinglenotes", "PalmMute", "Vibrato", "Bendings") else 0
        if begin:
            audio = audio[int(begin * amp.RATE) : int((begin + seconds) * amp.RATE)]
            notes = notes[(notes[:, 0] > begin + 0.1) & (notes[:, 0] < begin + seconds - 0.5)] - [begin, begin, 0, 0, 0, 0]
    pitches = np.array(clip["tuning"])[notes[:, 2].astype(int) - 1] + notes[:, 3].astype(int)
    picks = np.sort(rng.permutation(len(notes))[:140])
    rows = [(drive, tone, pictures(sound, amp.RATE, notes, pitches, picks)) for drive, tone, sound in sounds(audio, clip["name"])]
    keep(clip["name"], f"{clip['player']}-{playing(clip['name'])}", rows, notes, pitches, picks, clip["tuning"])
    return clip["name"]


def struck(sound: np.ndarray, rate: int) -> float:
    level = np.abs(sound)
    return float(np.argmax(level > 0.1 * level.max()) / rate)


def every_note(pickup: str) -> str:
    effects, rows, notes, pitches = ("Clean", "TubeScreamer", "RAT"), [], [], []
    names = [set(zipfile.ZipFile(clips.DATA / f"egfxset/{effect}.zip").namelist()) for effect in effects]
    places = [(s, f) for s in range(1, 7) for f in range(23) if all(f"{e}/{pickup}/{s}-{f}.wav" in n for e, n in zip(effects, names, strict=True))]
    for number, effect in enumerate(effects):
        with zipfile.ZipFile(clips.DATA / f"egfxset/{effect}.zip") as held:
            images, notes, pitches = [], [], []
            for string, fret in places:
                sound, rate = soundfile.read(io.BytesIO(held.read(f"{effect}/{pickup}/{string}-{fret}.wav")))
                sound = (sound if sound.ndim == 1 else sound.mean(1)).astype(np.float32)
                note = np.array([[struck(sound, rate), len(sound) / rate, string, fret, 0, 0]])
                pitch = np.array([clips.STANDARD[string - 1] + fret])
                images.append(pictures(sound, rate, note, pitch, np.arange(1))[0])
                notes.append(note[0])
                pitches.append(pitch[0])
        rows.append((float(number), 0, np.stack(images)))
    keep(f"egfx-{pickup}", "egfx", rows, np.array(notes), np.array(pitches), np.arange(len(notes)), clips.STANDARD)
    return f"egfx-{pickup}"


def wanted(clip: dict) -> bool:
    if clip["kind"] != "di" or not clip["notes"]:
        return False
    if clip["player"] == "P1":
        return not any(f"_{pack}-" in clip["name"] and clip["piece"] not in some for pack, some in SAMPLED.items())
    held = clip["piece"].rsplit("_", 1)[0] in clips.HELD_PIECES
    return held if clip["player"] == "gs04" else clip["player"] in ("gs00", "gs01", "gs02", "gs03") and not held


def work(job: tuple[str, object]) -> str:
    kind, value = job
    return every_note(value) if kind == "egfx" else playing_clip(value)


if __name__ == "__main__":
    CUES.mkdir(exist_ok=True)
    found = [c for c in clips.load() if wanted(c)]
    assert not any(clips.split(c["player"], c["piece"]) == "val" for c in found)
    held = [c for c in found if c["player"] in ("P1", "gs04")]
    others = [c for c in found if c["player"] not in ("P1", "gs04")]
    picked = [others[i] for i in np.random.default_rng(0).permutation(len(others))[: int(sys.argv[1])]]
    jobs = [("egfx", pickup) for pickup in ("Bridge", "Bridge-Middle", "Middle", "Middle-Neck", "Neck")] + [("clip", c) for c in held + picked]
    jobs = [j for j in jobs if not (CUES / f"{'egfx-' + j[1] if j[0] == 'egfx' else j[1]['name']}.npz").exists()]
    began = time.time()
    with Pool(3) as workers:
        for done, name in enumerate(workers.imap_unordered(work, jobs), 1):
            print(done, len(jobs), round(time.time() - began), name, flush=True)
