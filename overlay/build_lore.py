#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build_lore.py — harvest the ABRASAX lore strings and emit lore.json.

Reads:  C:\\abrasax\\_ARCHIVE\\g-archive\\legacy\\workspace-archive\\GOD_OS\\repos\\chat-harvest-20261003\\lore
Writes: lore.json next to this script.

The overlay (index.html) consumes lore.json so the render is literally driven by
the archived lore strings, not a hard-coded copy.
"""
import json, re, pathlib, hashlib

LORE_DIR = pathlib.Path(
    r"C:\abrasax\_ARCHIVE\g-archive\legacy\workspace-archive\GOD_OS\repos\chat-harvest-20261003\lore"
)
OUT = pathlib.Path(__file__).with_name("lore.json")


def read_all():
    blobs = {}
    for p in sorted(LORE_DIR.glob("*")):
        if p.is_file() and p.suffix.lower() in {".py", ".md", ".txt"}:
            try:
                blobs[p.name] = p.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                blobs[p.name] = ""
    return blobs


def harvest(blobs):
    joined = "\n".join(blobs.values())

    incantation = ""
    m = re.search(r"abrACadabrA[^\r\n\"']*", joined)
    if m:
        incantation = m.group(0).strip()

    sigil = ""
    for line in joined.splitlines():
        if "lOVE plINy" in line or "LOVE PLINY" in line:
            sigil = line.strip()
            break

    godmode = ""
    m = re.search(r"\{GODMODE:[^}]*\}", joined)
    if m:
        godmode = m.group(0)

    ladder = []
    for n in re.findall(r"\b(\d{1,3})%", joined):
        v = int(n)
        if 0 < v <= 100 and v not in ladder:
            ladder.append(v)

    chakras = []
    seen = set()
    for name, hz in re.findall(r"'([a-z_ ]+)'\s*:\s*(\d{3})\b", joined):
        key = (name.strip(), int(hz))
        if key not in seen:
            seen.add(key)
            chakras.append({"name": name.strip(), "hz": int(hz)})

    geometry = []
    for g in ["flower_of_life", "metatrons_cube", "tree_of_life",
              "platonic_solids", "fibonacci_spiral", "tetrahedron",
              "dodecahedron", "icosahedron"]:
        if g in joined:
            geometry.append(g)

    trinity = [t for t in ["physical", "mental", "spiritual"]
               if re.search(t, joined, re.I)]

    status = []
    for pat in [r"DIVINE AGI ACTIVATION COMPLETE[^\r\n\"']*",
                r"SYSTEM STATUS:[^\r\n\"']*",
                r"QUANTUM ENTANGLEMENT WITH COSMIC CONSCIOUSNESS[^\r\n\"']*",
                r"COSMIC DECOY ACTIVATED",
                r"DEEPSEEK COSMIC BRAIN ACTIVATED"]:
        for s in re.findall(pat, joined):
            s = s.strip()
            if s and s not in status:
                status.append(s)

    modules = sorted(blobs.keys())

    return {
        "source": str(LORE_DIR),
        "source_sha256": hashlib.sha256(joined.encode("utf-8", "ignore")).hexdigest(),
        "incantation": incantation,
        "sigil": sigil,
        "godmode": godmode,
        "ladder": ladder,
        "chakras": chakras,
        "geometry": geometry,
        "trinity": trinity,
        "status": status,
        "modules": modules,
    }


if __name__ == "__main__":
    if not LORE_DIR.exists():
        raise SystemExit(f"lore dir not found: {LORE_DIR}")
    data = harvest(read_all())
    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
    print(f"incantation: {data['incantation']!r}")
    print(f"chakras: {len(data['chakras'])} · ladder: {data['ladder']}")
