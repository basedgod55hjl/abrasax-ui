# Changelog

All notable changes to `abrasax-ui` are recorded here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[SemVer](https://semver.org/). Pre-1.0, minor bumps may break.

## [Unreleased]

## [0.1.0] - 2026-12-22

### Added

- Initial import of the ABRASAX HUD, split out of the `ABRASAX-REBUILD` monolith.
- `web/` — surfaces launcher, console, unified view + brain map, gateway chat,
  sensors, world, phone and ROCm docs pages, plus the shared design tokens.
- `overlay/` — standalone 7D brain overlay (`overlay.js`, `overlay.css`,
  `lore.json`, `build_lore.py`) and the in-HUD copy at `web/brain-overlay/`.
- `src/` — DearPyGui desktop dashboards, live GUI and log stream.
- `tools/` — verification and regeneration scripts (headless-Chrome pixel and
  console checks, landing writer, endpoint probe).
- `assets/art/` — rendered stills referenced by the docs.
- `docs/UI-STACK.md` — surface map, panel data sources, known limits.
- CI (JS parse, Python compile, secrets scan), release workflow, CODEOWNERS,
  security policy, dependabot for Actions, MIT `LICENSE`.

[Unreleased]: https://github.com/basedgod55hjl/abrasax-ui/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/basedgod55hjl/abrasax-ui/releases/tag/v0.1.0
