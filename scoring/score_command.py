import argparse
import json
import shlex
import shutil
import subprocess
import tempfile
from dataclasses import asdict
from pathlib import Path

from score import RecordingScore, mean_score, score_recording
from tab import InvalidTab, Tab, read_tab

LONGEST_RUN_SECONDS = 1800


def transcribe(command: list[str], audio: Path) -> Tab | None:
    with tempfile.TemporaryDirectory() as folder:
        recording, tab = Path(folder) / "in.wav", Path(folder) / "out.json"
        shutil.copyfile(audio, recording)
        try:
            subprocess.run(
                [*command, str(recording), str(tab)],
                check=True,
                timeout=LONGEST_RUN_SECONDS,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            return read_tab(tab)
        except (subprocess.SubprocessError, OSError, InvalidTab):
            return None


def score_command(command: list[str], audio_folder: Path, truth_folder: Path) -> tuple[RecordingScore, int, int]:
    truth_paths = sorted(truth_folder.glob("*.json"))
    if not truth_paths:
        raise FileNotFoundError(f"no truth tabs in {truth_folder}")
    for path in truth_paths:
        if not (audio_folder / f"{path.stem}.wav").exists():
            raise FileNotFoundError("a truth tab has no recording")
    tabs = [transcribe(command, audio_folder / f"{path.stem}.wav") for path in truth_paths]
    scores = [score_recording(read_tab(path), tab) for path, tab in zip(truth_paths, tabs, strict=True)]
    return mean_score(scores), len(tabs), tabs.count(None)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("command")
    parser.add_argument("audio", type=Path)
    parser.add_argument("truth", type=Path)
    arguments = parser.parse_args()
    score, recordings, failures = score_command(shlex.split(arguments.command), arguments.audio, arguments.truth)
    print(json.dumps({"recordings": recordings, "failures": failures, "mean": asdict(score)}))


if __name__ == "__main__":
    main()
