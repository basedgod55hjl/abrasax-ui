"""field_server.py — ABRASAX field UI server on 127.0.0.1:8791.

Serves UI/abrasax-ui/web/field/ (index.html = the APK-styled golden-field console)
and exposes live GPU telemetry:
  GET /api/health          -> {"ok": true, ...}
  GET /api/gpu             -> {"nvidia":[{name,mem_used,mem_total,util}], "amd":[{name}], "ts":...}
  GET /api/gpu/cl          -> cached result of SCRIPTS/gpu/amd_opencl.py (AMD kernel run, 0-dependency ctypes)
  GET /api/gpu/cuda        -> cached result of SCRIPTS/gpu/golden_field.exe
  GET /api/gpu/blender     -> cached result of the Blender headless GPU render
All child spawns are console-suppressed (CREATE_NO_WINDOW + SW_HIDE).
"""
import http.server
import json
import os
import socketserver
import subprocess
import sys
import threading
import time

ROOT = r"C:\abrasax"
WEB = os.path.join(ROOT, "UI", "abrasax-ui", "web")
GPU_DIR = os.path.join(ROOT, "SCRIPTS", "gpu")
LOGS = os.path.join(ROOT, "LOGS", "gpu")
PORT = 8791
HOST = "127.0.0.1"

CREATE_NO_WINDOW = 0x08000000
STARTUPINFO = subprocess.STARTUPINFO()
STARTUPINFO.dwFlags |= subprocess.STARTF_USESHOWWINDOW
STARTUPINFO.wShowWindow = 0

_cache = {}
_lock = threading.Lock()


def run(cmd, cwd=None, timeout=120):
    try:
        p = subprocess.run(cmd, cwd=cwd or ROOT, capture_output=True, text=True, timeout=timeout,
                           creationflags=CREATE_NO_WINDOW, startupinfo=STARTUPINFO)
        return {"code": p.returncode, "out": (p.stdout or "")[-4000:], "err": (p.stderr or "")[-2000:]}
    except Exception as exc:
        return {"code": -1, "out": "", "err": str(exc)[:500]}


def nvidia_info():
    smi = "C:/Windows/System32/nvidia-smi.exe"
    r = run([smi, "--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu",
             "--format=csv,noheader,nounits"], timeout=8)
    gpus = []
    if r["code"] == 0:
        for line in r["out"].strip().splitlines():
            parts = [p.strip() for p in line.split(",")]
            if len(parts) >= 5:
                gpus.append({"name": parts[0], "mem_used": parts[1], "mem_total": parts[2],
                             "util": parts[3], "temp": parts[4]})
    return gpus


def amd_info():
    ps = ("Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion | ConvertTo-Json -Compress")
    r = run(["powershell.exe", "-NoProfile", "-Command", ps], timeout=15)
    out = []
    try:
        data = json.loads(r["out"] or "[]")
        if isinstance(data, dict):
            data = [data]
        for d in data:
            nm = d.get("Name") or ""
            if "NVIDIA" not in nm.upper():
                out.append({"name": nm, "driver": d.get("DriverVersion"),
                            "vram": d.get("AdapterRAM")})
    except Exception:
        pass
    return out


def _one_shot(key, fn, ttl):
    with _lock:
        c = _cache.get(key)
        if c and time.time() - c["t"] < ttl:
            return c
    try:
        val = fn()
    except Exception as exc:
        val = {"ok": False, "error": str(exc)[:300]}
    with _lock:
        _cache[key] = {"t": time.time(), "v": val}
    return _cache[key]


def _parse_json_last(text):
    for line in reversed((text or "").strip().splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                return json.loads(line)
            except Exception:
                continue
    return None


def cl_run():
    r = run([sys.executable, os.path.join(GPU_DIR, "amd_opencl.py")], cwd=GPU_DIR, timeout=180)
    j = _parse_json_last(r["out"]) or {"ok": False, "raw": r["out"][-800:], "err": r["err"][-500:]}
    return j


def cuda_run():
    exe = os.path.join(GPU_DIR, "golden_field.exe")
    if not os.path.exists(exe):
        return {"ok": False, "error": "golden_field.exe missing (run build_cuda.cmd)"}
    r = run([exe], cwd=GPU_DIR, timeout=120)
    j = _parse_json_last(r["out"])
    if j is None:
        j = {"ok": r["code"] == 0, "raw": r["out"][-600:]}
    j["_stderr"] = r["err"][-300:]
    return j


def blender_run():
    log = os.path.join(LOGS, "blender_gpu.log")
    if os.path.exists(log):
        with open(log, "r", errors="replace") as fh:
            txt = fh.read()
        for line in reversed(txt.splitlines()):
            if line.startswith("BLENDER_GPU_REPORT "):
                try:
                    return json.loads(line[len("BLENDER_GPU_REPORT "):])
                except Exception:
                    break
    return {"ok": False, "error": "no blender report yet"}


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=WEB, **kw)

    def log_message(self, format, *args):
        pass

    def json_out(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/":
            self.path = "/field/index.html"
            return super().do_GET()
        if path == "/api/health":
            return self.json_out({"ok": True, "ts": time.time(), "port": PORT})
        if path == "/api/gpu":
            nv = _one_shot("nv", nvidia_info, 5)["v"]
            amd = _one_shot("amd", amd_info, 30)["v"]
            return self.json_out({"nvidia": nv, "amd": amd, "ts": time.time()})
        if path == "/api/gpu/cl":
            return self.json_out(_one_shot("cl", cl_run, 60)["v"])
        if path == "/api/gpu/cuda":
            return self.json_out(_one_shot("cuda", cuda_run, 60)["v"])
        if path == "/api/gpu/blender":
            return self.json_out(_one_shot("blender", blender_run, 15)["v"])
        return super().do_GET()


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    srv = Server((HOST, PORT), Handler)
    print(f"ABRASAX field UI on http://{HOST}:{PORT}  (web root {WEB})", flush=True)
    srv.serve_forever()
