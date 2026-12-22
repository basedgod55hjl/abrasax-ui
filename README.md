# abrasax-ui

Desktop shell and web HUD for ABRASAX: brain overlay, chat, telemetry panels.

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Status

Pre-1.0 (0.y.z): the served page set and every endpoint it reads may change in
any minor release. This repo consumes the backend API; it never imports backend
Python modules.

## Quickstart

The HUD is plain HTML/CSS/JS — no build step, no framework, no CDN. Serve the
tree and open a surface:

```bash
python -m http.server 8790 --directory web     # http://127.0.0.1:8790/landing.html
```

In a running node the ABXU bridge serves the same files on `:8791` at
`/api/static/<path>`, which is how the console and the overlay are loaded in
production.

The Python dashboards in `src/` are the desktop shell (DearPyGui telemetry,
LM Studio chat, process and log views):

```bash
pip install dearpygui psutil requests rich
python src/abrasax_imgui_dashboard.py
```

## Surfaces

| Surface | Path | Reads |
| --- | --- | --- |
| Surfaces launcher | `web/landing.html` | links all of the below |
| Console | `web/console/index.html` | `:8791/api/*` via the bridge |
| Unified + brain map | `web/unified.html` | `:8791/api/brain` |
| Gateway chat | `web/index.html` | `:9001` (`?gateway=` overrides) |
| Sensors | `web/sensors/index.html` | configurable base URL |
| World | `web/world/index.html` | `:9001` |
| Brain overlay | `overlay/index.html`, `web/brain-overlay/` | `:7801`, `:8791` |

Every panel carries its own freshness pill and every fetch is abortable: a dead
source renders as `down`, never as live. No panel fabricates a value it could
not read — see `docs/UI-STACK.md` for the per-panel sources.

## Backend

`VITE_ABRASAX_API=http://127.0.0.1:8000` is the default the future Vite shell
will read. Today the pages talk to the bridge on `http://127.0.0.1:8791`
(`/api/brain`, `/api/models`, `/api/gpu`, `/api/stress`, `/api/actions`) and to
the gateway on `http://127.0.0.1:9001`. No secret is read or baked in at build
time: LM Studio's bearer token stays in the bridge, which proxies `/v1/models`
so the browser holds nothing.

## Layout

```text
web/            HUD surfaces: console/, chat/, field/, sensors/, world/, brain-overlay/
overlay/        standalone 7D brain overlay (drop-in: overlay.js + css + lore.json)
src/            DearPyGui desktop dashboards and log stream
tools/          verification + regeneration scripts (headless-Chrome checks, landing writer)
assets/art/     rendered stills referenced by docs and the HUD
docs/UI-STACK.md  surface map, panel sources, known limits
```

`web/README.md` documents the chat page and its design tokens; `overlay/README.md`
documents the overlay query parameters and embedding.

## Verify

```bash
python -m compileall -q src tools overlay        # every .py compiles
node --check web/console/console.js              # every .js parses
python tools/verify_console.py                   # headless Chrome, live sources (needs a node)
```

`tools/verify_console.py` and `tools/verify_console_pixels.py` need a live
ABRASAX node; nothing in CI does.

## Contributing / Security

See `CONTRIBUTING.md` and `.github/SECURITY.md`. Report vulnerabilities
privately. Screenshots go in PR descriptions, not raw captures in git.

## License

MIT — see `LICENSE`. "ABRASAX" is a trademark; the license grants no brand
rights. Brand assets: see TRADEMARK.md in the org `.github` repo.
