/* ============================================================================
   ABRASAX · BRAIN RENDER OVERLAY  (drop-in, string-driven)
   ----------------------------------------------------------------------------
   Combines:
     - the 7D Poincaré floating-brain renderer (brain.html)
     - the abrasax-ui web stack (unified.html / console)
     - string state ingestion (brain_state.json, jev_feed.jsonl, DNA strand,
       and parent-frame postMessage strings)

   Usage (standalone):   open index.html?src=http://127.0.0.1:7801
   Usage (overlay):      <script src="overlay.js?overlay=1&src=http://127.0.0.1:7801"></script>
   Query params:
     overlay=1        transparent, non-interactive, fixed full-screen
     src=<base,...>   comma-separated state sources (default 7801, 7798, 8791)
     bridge=<base>    optional bridge (8791)
   Public API:
     window.abxBrain.setState(obj|string)
     window.abxBrain.setFeed(array|jsonl-string)
     window.abxBrain.demo()        force demo geometry
     window.abxBrain.live()        resume live polling
   postMessage in:
     {type:'abrasax:state', state}
     {type:'abrasax:feed', feed}
   ========================================================================== */
(function () {
  "use strict";
  if (window.abxBrain && window.abxBrain.__mounted) return;

  var qs = new URLSearchParams(location.search);
  var OVERLAY = qs.get("overlay") === "1" || document.documentElement.dataset.abxOverlay === "1";
  var BRIDGE = qs.get("bridge") || "";
  var SRC = (qs.get("src") || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  var BASES = (SRC.length ? SRC : [BRIDGE, "http://127.0.0.1:7801", "http://127.0.0.1:7798", "http://127.0.0.1:8791"])
    .filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; });

  /* ---------------------------------------------------------------- mount --- */
  var styleId = "abx-brain-style";
  if (!document.getElementById(styleId)) {
    var st = document.createElement("style");
    st.id = styleId;
    st.textContent = [
      "#abx-brain-overlay{position:fixed;inset:0;z-index:2147483000;pointer-events:none;",
      "  font-family:Consolas,ui-monospace,monospace;color:#cfe8ff;}",
      "#abx-brain-overlay canvas{position:absolute;inset:0;width:100%;height:100%;",
      "  display:block;pointer-events:none;}",
      "#abx-brain-overlay.abx-solid{background:#05060f;}",
      "#abxHud{position:absolute;top:12px;left:12px;font-size:12px;line-height:1.55;",
      "  white-space:pre;text-shadow:0 0 6px #0af;pointer-events:none;}",
      "#abxFeed{position:absolute;right:12px;top:12px;width:340px;max-height:78vh;",
      "  overflow:hidden;font-size:11px;pointer-events:none;}",
      "#abxFeed .jev{background:rgba(0,20,40,.55);border:1px solid rgba(0,180,255,.25);",
      "  margin-bottom:6px;padding:6px 8px;border-radius:6px;opacity:.92;}",
      "#abxFeed .jev b{color:#7ff;}",
      "#abxFeed .jev.safe{border-color:#0f6}#abxFeed .jev.safe b{color:#0f6}",
      "#abxFeed .jev.risky{border-color:#fa0}#abxFeed .jev.risky b{color:#fa0}",
      "#abxFeed .jev.malicious{border-color:#f33;animation:abxshake .4s}",
      "#abxFeed .jev.malicious b{color:#f33}",
      "@keyframes abxshake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}",
      "#abxDna{position:absolute;left:0;right:0;bottom:44px;height:54px;pointer-events:none;}",
      "#abxLegend{position:absolute;bottom:10px;left:12px;font-size:10px;color:#6a8fbf;",
      "  line-height:1.5;pointer-events:none;}",
      "#abxDeg{position:absolute;bottom:10px;right:12px;font-size:10px;color:#6a8fbf;",
      "  text-align:right;pointer-events:none;}"
    ].join("");
    document.head.appendChild(st);
  }

  var root = document.getElementById("abx-brain-overlay");
  if (!root) {
    root = document.createElement("div");
    root.id = "abx-brain-overlay";
    if (!OVERLAY) root.classList.add("abx-solid");
    root.innerHTML =
      '<canvas id="abxStage"></canvas>' +
      '<div id="abxHud">ABRASAX 7D · Poincaré ball\nawaiting brain_state</div>' +
      '<div id="abxFeed"></div>' +
      '<canvas id="abxDna" width="900" height="54"></canvas>' +
      '<div id="abxLegend">spine = geodesic(model_point → verdict_point) in the Poincaré ball<br>' +
      'disc radius = |x| = 1 · legs = |log_map| per dim · dna = 7-base strand</div>' +
      '<div id="abxDeg">offline</div>';
    document.body.appendChild(root);
  }

  var cv = document.getElementById("abxStage");
  var ctx = cv.getContext("2d");
  var hud = document.getElementById("abxHud");
  var feed = document.getElementById("abxFeed");
  var dnaCv = document.getElementById("abxDna");
  var dctx = dnaCv.getContext("2d");
  var deg = document.getElementById("abxDeg");

  var W = 0, H = 0, DPR = 1, t = 0, state = null, verdicts = [],
      srcOnline = false, demoMode = false, lastFrame = 0, mood = "idle";

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.floor(W * DPR); cv.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var dw = dnaCv.clientWidth || W;
    dnaCv.width = Math.floor(dw * DPR); dnaCv.height = Math.floor(54 * DPR);
    dctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener("resize", resize);

  /* ------------------------------------------------------------ geometry --- */
  function project7(p, cx, cy, R) {
    return {
      x: cx + (p[0] || 0) * R,
      y: cy + (p[1] || 0) * R,
      spread: Math.hypot(p[2] || 0, p[3] || 0),
      energy: Math.hypot(p[4] || 0, p[5] || 0, p[6] || 0)
    };
  }

  var COLORS = { idle: "#2ea8ff", safe: "#2fff8f", risky: "#ffb02e", malicious: "#ff3344" };

  function drawBrain(x, y, r, pulse, color, energy) {
    ctx.save(); ctx.translate(x, y);
    var glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.9);
    glow.addColorStop(0, color); glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.20 + pulse * 0.35;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r * (1.25 + energy * 0.8), 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color; ctx.lineWidth = 1.6;
    for (var i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.28, r * (0.62 - i * 0.05), r * (0.36 - i * 0.04), 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(-r * 0.3, 0, r * 0.34, r * 0.52, -0.5, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.3, 0, r * 0.34, r * 0.52, 0.5, 0, 7); ctx.stroke();
    for (var j = 0; j < 9; j++) {
      var a = (j / 9) * 6.283 + t * 0.6;
      var rr = r * (0.3 + 0.25 * Math.sin(t * 2 + j * 1.7));
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + j));
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.8, 2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.restore();
  }

  function drawSpine(spine, cx, cy, R, color) {
    if (!spine || spine.length < 2) return;
    var pts = spine.map(function (p) { return project7(p, cx, cy, R); });
    ctx.strokeStyle = color; ctx.globalAlpha = 0.75; ctx.lineWidth = 1.5;
    ctx.beginPath();
    pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#7ff"; ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath();
    ctx.arc(pts[pts.length - 1].x, pts[pts.length - 1].y, 4.5, 0, 7); ctx.fill();
    var k = (t * 0.35) % 1, idx = k * (pts.length - 1);
    var i0 = Math.floor(idx), f = idx - i0;
    var a = pts[i0], b = pts[Math.min(i0 + 1, pts.length - 1)];
    ctx.fillStyle = color; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 5, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawLegs(x, y, r, color, reach) {
    var n = (reach && reach.length) ? reach.length : 7;
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    for (var i = 0; i < n; i++) {
      var spread = (i - (n - 1) / 2) * r * 0.30;
      var ext = (reach && reach.length) ? (reach[i] || 0.6) : 0.6;
      var wob = Math.sin(t * 1.8 + i * 1.3) * r * 0.16;
      var footY = y + r * (1.4 + ext * 1.1);
      ctx.beginPath();
      ctx.moveTo(x + spread * 0.3, y + r * 0.7);
      ctx.quadraticCurveTo(x + spread + wob, y + r * (1.2 + ext * 0.4), x + spread + wob * 2, footY);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x + spread + wob * 2, footY, 3, 0, 7); ctx.fill();
    }
  }

  /* -------------------------------------------------------- dna string ----- */
  var BASE_COLOR = { A: "#2fff8f", C: "#2ea8ff", G: "#ffb02e", T: "#ff7ad9", U: "#ff7ad9" };
  function drawDna(str) {
    var w = dnaCv.clientWidth || W, h = 54;
    dctx.clearRect(0, 0, w, h);
    if (!str) return;
    var letters = String(str).replace(/\s+/g, "").toUpperCase().split("");
    var n = letters.length; if (!n) return;
    var pad = 24, step = Math.min(34, (w - pad * 2) / Math.max(n, 1));
    var baseY = h / 2, amp = 12;
    dctx.font = "600 13px Consolas, monospace";
    dctx.textAlign = "center"; dctx.textBaseline = "middle";
    for (var i = 0; i < n; i++) {
      var x = pad + i * step;
      var y1 = baseY + Math.sin(t * 2 + i * 0.9) * amp;
      var y2 = baseY + Math.sin(t * 2 + i * 0.9 + Math.PI) * amp;
      dctx.strokeStyle = "rgba(120,180,255,.35)"; dctx.lineWidth = 1;
      dctx.beginPath(); dctx.moveTo(x, y1); dctx.lineTo(x, y2); dctx.stroke();
      var ch = letters[i];
      dctx.fillStyle = BASE_COLOR[ch] || "#9fc7ff";
      dctx.fillText(ch, x, y1);
      dctx.globalAlpha = 0.55;
      var comp = { A: "T", T: "A", C: "G", G: "C", U: "A" }[ch] || "·";
      dctx.fillText(comp, x, y2);
      dctx.globalAlpha = 1;
    }
  }

  /* ------------------------------------------------------------- state ----- */
  function coerceState(s) {
    if (!s) return null;
    if (typeof s === "string") {
      try { s = JSON.parse(s); } catch (e) { return null; }
    }
    if (s && typeof s === "object") {
      if (s.spine && typeof s.spine === "string") {
        s.spine_points = s.spine.split(/[;\n]+/).map(function (row) {
          return row.split(/[,\s]+/).map(Number);
        }).filter(function (a) { return a.length >= 2 && a.every(Number.isFinite); });
      }
      if (s.dna && typeof s.dna !== "string") s.dna = String(s.dna);
    }
    return s;
  }

  function demoState() {
    var pts = [], n = 12;
    for (var i = 0; i < n; i++) {
      var u = i / (n - 1);
      var ang = u * Math.PI * 1.1 - 0.2;
      var rad = 0.15 + 0.55 * u;
      pts.push([Math.cos(ang) * rad * 0.7, Math.sin(ang) * rad, Math.sin(u * 6) * 0.2,
               Math.cos(u * 4) * 0.2, 0.3 * u, 0.2 * u, 0.1]);
    }
    return {
      model_point: pts[0], verdict_point: pts[n - 1], spine_points: pts,
      leg_reach_7: [0.4, 0.6, 0.8, 0.5, 0.7, 0.3, 0.6],
      dist: 0.0, curvature: -1, dim: 7, confidence: 0, gguf: false,
      dna: "AAACGGA", n_verdicts: 0, mood: "idle", _demo: true
    };
  }

  function setState(s) { var c = coerceState(s); if (c) { state = c; demoMode = false; } }
  function setFeed(f) {
    if (typeof f === "string") {
      verdicts = f.trim().split(/\r?\n/).filter(Boolean).map(function (l) {
        try { return JSON.parse(l); } catch (e) { return null; }
      }).filter(Boolean);
    } else if (Array.isArray(f)) {
      verdicts = f;
    }
    renderFeed();
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function renderFeed() {
    var last = verdicts[verdicts.length - 1];
    if (last) mood = String(last.choice || "idle").toLowerCase();
    feed.innerHTML = verdicts.slice(-14).reverse().map(function (v) {
      var cls = String(v.choice || "idle").toLowerCase();
      return '<div class="jev ' + esc(cls) + '"><b>' + esc(String(v.choice || "?").toUpperCase()) +
        "</b> conf=" + esc(v.confidence != null ? v.confidence : "?") + " @" + esc(v.ts) +
        "<br>" + esc(String(v.question || "").slice(0, 90)) + "</div>";
    }).join("");
  }

  /* -------------------------------------------------------------- fetch ---- */
  async function getJSON(path) {
    for (var i = 0; i < BASES.length; i++) {
      try {
        var r = await fetch(BASES[i] + path, { cache: "no-store" });
        if (!r.ok) continue;
        srcOnline = true;
        return await r.json().catch(function () { return null; });
      } catch (e) { /* next */ }
    }
    return null;
  }
  async function getText(path) {
    for (var i = 0; i < BASES.length; i++) {
      try {
        var r = await fetch(BASES[i] + path, { cache: "no-store" });
        if (!r.ok) continue;
        srcOnline = true;
        return await r.text();
      } catch (e) { /* next */ }
    }
    return null;
  }

  var pollTimer = null;
  async function poll() {
    if (demoMode) return;
    var st = await getJSON("/brain_state.json");
    if (st) setState(st);
    var txt = await getText("/jev_feed.jsonl");
    if (txt) { setFeed(txt); }
    if (state && state.mood) mood = String(state.mood).toLowerCase();
  }

  function startPolling() {
    demoMode = false;
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(poll, 3000);
    poll();
  }

  /* ------------------------------------------------------------ render ----- */
  function frame(now) {
    var dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0.016;
    lastFrame = now;
    t += dt;

    ctx.clearRect(0, 0, W, H);
    if (!OVERLAY) {
      ctx.fillStyle = "#05060f"; ctx.fillRect(0, 0, W, H);
    }

    var R = Math.min(W, H) * 0.34;
    var cx = W * 0.42, cy = H * 0.5;
    var color = COLORS[mood] || COLORS.idle;

    ctx.strokeStyle = "rgba(70,150,255,.30)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(70,150,255,.12)";
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, 7); ctx.stroke();

    for (var i = 0; i < 60; i++) {
      var px = (((Math.sin(i * 12.9898 + t * 0.3) * 43758.5453) % 1) + 1) % 1 * W;
      var py = (((Math.sin(i * 78.233 + t * 0.22) * 12543.3453) % 1) + 1) % 1 * H;
      ctx.fillStyle = "rgba(70,160,255,.22)";
      ctx.beginPath(); ctx.arc(px, py, 1.2, 0, 7); ctx.fill();
    }

    var spine = state && Array.isArray(state.spine_points) ? state.spine_points
      : (state && Array.isArray(state.spine) ? state.spine : null);
    if (spine) drawSpine(spine, cx, cy, R, color);

    var bx = cx, by = cy + Math.sin(t * 0.9) * 18, energy = 0.3;
    if (state && state.model_point) {
      var mp = project7(state.model_point, cx, cy, R);
      bx = mp.x; by = mp.y + Math.sin(t * 0.9) * 10; energy = mp.energy;
    }
    var r = Math.min(W, H) * 0.085 * (1 + 0.05 * Math.sin(t * 2.2));
    var pulse = state ? Math.min(1, (state.n_verdicts || 0) / 6) : 0.3;
    var reach = state ? (state.leg_reach_7 || state.leg_reach) : null;
    drawLegs(bx, by, r, color, reach);
    drawBrain(bx, by, r, pulse, color, energy);

    drawDna(state && state.dna ? state.dna : "AAACGGA");

    if (state) {
      var mpAbs = Math.hypot.apply(null, state.model_point || [0, 0]);
      var vpAbs = Math.hypot.apply(null, state.verdict_point || [0, 0]);
      hud.textContent =
        "ABRASAX 7D · Poincaré ball\n" +
        "feed: " + verdicts.length + " verdicts · mood: " + String(mood).toUpperCase() +
        (demoMode ? " · DEMO" : "") + "\n" +
        "d_H(model,verdict) = " + (typeof state.dist === "number" ? state.dist.toFixed(4) : "—") + "\n" +
        "model |x| = " + mpAbs.toFixed(4) + "   verdict |x| = " + vpAbs.toFixed(4) + "\n" +
        "curvature c = " + (state.curvature != null ? state.curvature : "—") +
        "  ·  dim = " + (state.dim != null ? state.dim : "—") + "\n" +
        "GGUF: " + (state.gguf ? "loaded" : "fallback") +
        "  ·  conf = " + (state.confidence != null ? state.confidence : "—");
    } else {
      hud.textContent = "ABRASAX 7D · Poincaré ball\nawaiting brain_state.json";
    }

    if (demoMode) deg.textContent = "demo geometry (no source)";
    else if (srcOnline) deg.textContent = "LIVE source " + BASES[0];
    else deg.textContent = "source offline — demo geometry";

    requestAnimationFrame(frame);
  }

  /* -------------------------------------------------------------- bridge --- */
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || typeof d !== "object") return;
    if (d.type === "abrasax:state") setState(d.state);
    if (d.type === "abrasax:feed") setFeed(d.feed);
  });

  try {
    var cached = localStorage.getItem("abrasax.brain.state");
    if (cached) setState(cached);
  } catch (e) { /* ignore */ }

  window.abxBrain = {
    __mounted: true,
    setState: function (s) { setState(s); return state; },
    setFeed: setFeed,
    demo: function () { demoMode = true; state = demoState(); verdicts = []; renderFeed(); },
    live: startPolling,
    get state() { return state; },
    get bases() { return BASES.slice(); }
  };

  resize();
  if (qs.get('demo') === '1') { demoMode = true; state = demoState(); }
  else startPolling();
  requestAnimationFrame(frame);
})();
