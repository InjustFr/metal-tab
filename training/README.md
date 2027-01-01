# Training

Trains the model of [`CONTRACT.md`](CONTRACT.md) and exports it to `assets/models/`. Sources and licences: [`docs/business/data.md`](../docs/business/data.md). Rules of the score: [`docs/business/scoring.md`](../docs/business/scoring.md).

## Commands

```bash
uv sync
uv run pytest
uv run python clips.py guitarset di mix
uv run python clips.py guitarset mic mic
uv run python clips.py techs
uv run python library.py
uv run python backing.py <groove.zip> 220
uv run python evalset.py
uv run python shards.py --prefix c --count 300 --workers 3
uv run python train.py <name> --prefixes c --steps 4000
uv run python evaluate.py /home/user/runs/<name>.pt
uv run python whole.py /home/user/runs/<name>.pt <onset threshold>
uv run python export.py /home/user/runs/<name>.pt <onset threshold> '<scores as JSON>'
```

Data sits in `/home/user/data`, runs in `/home/user/runs`; neither is committed. `train.py` uses CUDA when it finds it.
