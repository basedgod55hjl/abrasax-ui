# Contributing to abrasax-ui

Thanks for helping with the HUD. Short version: change one surface, prove it
against a live node, keep the tree lean.

## Before you start

- Open an issue first for anything that changes a served endpoint or a panel's
  data source — `docs/UI-STACK.md` is the contract and must be updated with it.
- Never commit an `.env`, token, key, capture, or anything over ~50 MB. CI fails
  on credential-shaped strings and `git check-ignore -v <path>` confirms the
  ignore rules before you stage.

## Ground rules

- **No fabricated values.** A panel that cannot reach its source renders `down`.
  Never invent a number, never hard-code a reading.
- **No framework, no CDN, no build step.** The pages under `web/` and `overlay/`
  must load from `python -m http.server` on a clean machine.
- **Backend stays out.** Consume HTTP only; do not import backend Python modules
  from this repo.
- **Screenshots go in the PR description.** Raw captures are not committed;
  reviewed stills live in `assets/art/`.

## What to run

```bash
python -m compileall -q src tools overlay
for f in $(find web overlay -name '*.js'); do node --check "$f"; done
python tools/verify_console.py            # needs a running node
```

CI (`.github/workflows/ci.yml`) runs the first two plus a secrets scan on every
PR; both must be green before review.

## Layout rules

- `web/` is the served tree, `overlay/` the standalone drop-in, `src/` the
  DearPyGui shell, `tools/` verification and regeneration scripts.
- `docs/UI-STACK.md` is the map: surface, path, and the exact endpoint each panel
  reads. Update the table in the same PR that changes behaviour.
- `assets/art/` holds reviewed stills only, each under 1 MB.

## Commits and PRs

- One change per PR, conventional-ish subject (`perf:`, `fix:`, `feat:`, `docs:`).
- Describe what you saw on screen, not just what you changed.
- Squash merge; linear history on `main`.

## License

By contributing you agree your work is licensed under the MIT License (see
`LICENSE`).
