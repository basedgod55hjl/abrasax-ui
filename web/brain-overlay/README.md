# ABRASAX · Brain Render Overlay

Drop-in 7D floating-brain overlay for the ABRASAX UI. It merges the
`brain.html` Poincaré renderer with the `abrasax-ui` web stack and drives it
from live **string state** (`brain_state.json`, `jev_feed.jsonl`, the 7-base DNA
strand, and parent-frame `postMessage`).

## Files

| File | Purpose |
|---|---|
| `overlay.js` | Self-mounting renderer. Creates its own canvas/HUD/feed/DNA layer. |
| `index.html` | Standalone host page. |
| `overlay.css` | Optional overrides (overlay.js injects defaults). |

## Run standalone

```bat
python -m http.server 8792 --directory web/brain-overlay
```

Open `http://127.0.0.1:8792/index.html?src=http://127.0.0.1:7801`.

## Embed over unified.html / console

```html
<script src="../brain-overlay/overlay.js?overlay=1&src=http://127.0.0.1:7801"></script>
```

`overlay=1` → fixed, full-screen, transparent, `pointer-events:none`, so it
sits on top of the existing UI without stealing clicks.

## Query parameters

| Param | Meaning |
|---|---|
| `overlay=1` | Transparent non-interactive overlay mode |
| `src=<base>,<base>` | State sources (default `8791`, `7801`, `7798`) |
| `bridge=<base>` | Optional bridge base (e.g. `http://127.0.0.1:8791`) |

## State sources

- `GET <src>/brain_state.json` → 7D state (Poincaré points, spine, DNA)
- `GET <src>/jev_feed.jsonl` → one verdict JSON per line
- `localStorage["abrasax.brain.state"]` → cached last state

### Accepted string formats

`state.spine` (string) is parsed as rows:

```
0.12,0.30,0.1,0.2,0.3,0.1,0.0; 0.20,0.40,...
```

## JS API

```js
window.abxBrain.setState(objOrJsonString);
window.abxBrain.setFeed(arrayOrJsonlString);
window.abxBrain.demo();   // force labeled demo geometry
window.abxBrain.live();   // resume polling
window.abxBrain.state;    // current state
window.abxBrain.bases;    // active source bases
```

## Parent-frame integration

```js
// push state from a host page or iframe
document.getElementById('brainFrame').contentWindow.postMessage(
  { type: 'abrasax:state', state: window.__ABX_STATE }, '*'
);
document.getElementById('brainFrame').contentWindow.postMessage(
  { type: 'abrasax:feed', feed: window.__ABX_FEED }, '*'
);
```

## Design rules (inherited from UI-STACK.md)

1. Every panel shows real freshness (`LIVE` / `source offline — demo geometry`).
2. No fabricated values: offline renders a **labeled** demo geometry, never a
   silent fake.
3. One file, no build step, no framework.

## Data contract

`brain_state.json`

```json
{
  "model_point":   [0.12, 0.30, 0.10, 0.20, 0.30, 0.10, 0.00],
  "verdict_point": [0.40, -0.10, 0.05, 0.10, 0.20, 0.00, 0.10],
  "spine_points":  [[0.12,0.30],[0.20,0.22],[0.40,-0.10]],
  "leg_reach_7":   [0.4,0.6,0.8,0.5,0.7,0.3,0.6],
  "dist": 0.9123, "curvature": -1, "dim": 7, "confidence": 0.87,
  "gguf": true, "n_verdicts": 6, "mood": "safe", "dna": "AAACGGA"
}
```

`jev_feed.jsonl`

```json
{"choice":"safe","confidence":0.91,"ts":"2026-11-08T10:00:00Z","question":"..."}
```
