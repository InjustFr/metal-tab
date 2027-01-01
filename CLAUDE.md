# Metal Tab — project guide for Claude

Web app that turns a heavy, distorted guitar recording into a tab, string by string, then listens to the player and marks every late or wrong note. For metal and punk guitarists and guitar pupils.

It writes down and checks what people played. It never generates music, video or exercises.

The architecture, rules and tooling are those of [mossytrunk](https://github.com/mossyleaf-studio/mossytrunk): its `CLAUDE.md`, `AGENTS.md` and `docs/guides/` apply here unless this file says otherwise. UI languages: **French and English**. URLs, code, commits: **English**.

**Business rules live in [`docs/business/`](docs/business/README.md)**: read the page before touching a concept, update it in the same commit when a rule changes.

## Code style

- **Never write comments**, in any language: names, small functions and types carry the intent. Only type-only PHPDoc is allowed.
- **SOLID in every layer**: one use case per handler, one route per controller, one exception per file, interfaces owned by Domain and Application.
- No user-visible string is hardcoded: `assets/vue/i18n/<locale>/<namespace>.json` and `translations/`.

## Where things live

| Folder | Contains |
|---|---|
| `src/<Context>/{Domain,Application,Infrastructure,Presentation}/` | Symfony back end, onion per bounded context, enforced by `deptrac.yaml`. Contexts: `Tab` (saved tabs), `Practice` (takes and their marks), `Identity`, `Shared` |
| `assets/vue/{domain,application,infrastructure,presentation}/` | Vue front end, layers enforced by ESLint |
| `assets/vue/domain/engine/` | the listening engine: pure TypeScript, no DOM, no framework |
| `training/` | Python: data preparation, training and export of the model to ONNX |
| `scoring/` | Python: the scorer of `docs/business/scoring.md`, owned by whoever holds the hidden test |

## Engine

Transcription and coaching run **in the browser**. The recording never leaves the player's device; the server keeps only tabs and marks.

## Data

- Only data whose licence allows commercial use trains or ships: [`docs/business/data.md`](docs/business/data.md) lists every source with its licence.
- No audio, dataset file, hidden-test name or tab of somebody else's song is ever committed: this repository is public.
- The hidden test lives outside the repository. Builders never open it.

## Testing

Tests first, one test per rule at the lowest layer that can see it. Limits are mossytrunk's: PHPStan level 10, CRAP ≤ 10, Deptrac without skipped violations.

## Git

One commit per feature, conventional messages. No co-author lines.
