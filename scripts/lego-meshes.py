#!/usr/bin/env python3
"""Gera as malhas das peças LEGO do Criador de Robôs a partir da biblioteca LDraw.

    pip install numpy && python3 scripts/lego-meshes.py [id ...]

Lê `scripts/lego-parts.json` (id da peça no site, arquivos LDraw e giros), baixa os
.dat com as subpeças, junta os triângulos por cor e grava um arquivo compactado por
peça em `public/models/pecas`. Formato, lido por `stage3d/part-meshes.ts`: tamanho do
cabeçalho (uint32), cabeçalho JSON e, por cor, posições (int16, centésimos de mm),
normais (int8) e índices. As peças são da LDraw.org, CC BY 2.0 (ver LICENSES.md).
"""
import concurrent.futures
import gzip
import json
import math
import pathlib
import re
import struct
import sys
import urllib.error
import urllib.request

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT.parent / "public/models/pecas"
CACHE = ROOT.parent / ".cache/ldraw"
ORIGINS = ROOT.parent / "features/quickbrick/shared/lib/robot-core/ldraw-origins.json"
SOURCE = "https://raw.githubusercontent.com/gkjohnson/ldraw-parts-library/master/"
CREASE = math.cos(math.radians(38))
MAIN = 16  # código LDraw da cor escolhida por quem monta


def clean(name):
    return name.strip().lower().replace("\\", "/")


def fetch(name):
    """Texto de um arquivo LDraw, guardado em disco para a próxima vez."""
    if ".." in name or not re.fullmatch(r"[\w./ -]+", name):
        raise ValueError(f"nome de arquivo estranho na biblioteca: {name!r}")
    hit = CACHE / name.replace("/", "__")
    if hit.exists():
        return hit.read_text()
    for folder in ("parts/", "p/"):
        try:
            with urllib.request.urlopen(f"{SOURCE}complete/ldraw/{folder}{name.replace(' ', '%20')}", timeout=30) as r:
                text = r.read().decode("utf8", "replace")
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
            continue
        hit.write_text(text)
        return text
    raise FileNotFoundError(name)


def references(text):
    fields = (line.split(None, 14) for line in text.splitlines() if line.strip().startswith("1 "))
    return {clean(f[14]) for f in fields if len(f) == 15}


def download(names):
    library, todo = {}, set(names)
    with concurrent.futures.ThreadPoolExecutor(16) as pool:
        while todo:
            batch = dict(zip(todo, pool.map(fetch, todo)))
            library.update({k: v.splitlines() for k, v in batch.items()})
            todo = set().union(*map(references, batch.values())) - set(library)
    return library


def palette():
    with urllib.request.urlopen(f"{SOURCE}colors/ldcfgalt.ldr", timeout=30) as r:
        found = re.findall(r"!COLOUR \S+\s+CODE\s+(\d+)\s+VALUE\s+(#\w{6})", r.read().decode())
    return {int(code): value.lower() for code, value in found}


def flatten(library, name, matrix, origin, color, inverted, out):
    """Percorre a árvore de subpeças e junta os triângulos por cor, com a face para fora."""
    ccw, invert_next = True, False
    for line in library[name]:
        f = line.split()
        if not f:
            continue
        if f[0] == "0" and f[1:2] == ["BFC"]:
            ccw = {"CW": False, "CCW": True}.get(next((w for w in f[2:] if w in ("CW", "CCW")), ""), ccw)
            invert_next = "INVERTNEXT" in f
        elif f[0] == "1":
            v = np.array(f[2:14], float)
            m = v[3:].reshape(3, 3)
            flip = (np.linalg.det(m) < 0) != invert_next
            tone = color if int(f[1], 0) == MAIN else int(f[1], 0)
            flatten(library, clean(line.split(None, 14)[14]), matrix @ m, matrix @ v[:3] + origin, tone, inverted != flip, out)
            invert_next = False
        elif f[0] in ("3", "4"):
            n = int(f[0])
            v = np.array(f[2 : 2 + 3 * n], float).reshape(n, 3) @ matrix.T + origin
            tone = color if int(f[1], 0) == MAIN else int(f[1], 0)
            v = v if ccw != inverted else v[::-1]
            out.setdefault(tone, []).extend(v[list(t)] for t in ((0, 1, 2), (0, 2, 3))[: n - 2])


def turn(axis, degrees):
    c, s = round(math.cos(math.radians(degrees)), 9), round(math.sin(math.radians(degrees)), 9)
    return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis])


# LDraw (−Y para cima, 0,4 mm por unidade) → robô em mm: x direita, y frente, z cima
TO_ROBOT = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]]) * 0.4
# robô → modelo 3D do site: X = −direita, Y = cima, Z = frente
TO_MODEL = np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]])


def assemble(library, colors, part):
    """Triângulos da peça por cor (None = cor escolhida), centrados, e a medida em mm."""
    groups = {}
    for file in part["files"]:
        found = {}
        flatten(library, file["ldraw"] + ".dat", np.eye(3), np.zeros(3), MAIN, False, found)
        for code, triangles in found.items():
            color = file.get("color") if code == MAIN else colors.get(code, "#888888")
            if color not in part.get("drop", []):
                groups.setdefault(color, []).append(np.array(triangles) @ TO_ROBOT.T + np.array(file.get("shift", [0, 0, 0])))
    rotation = np.eye(3)
    for axis, degrees in part.get("turn", []):
        rotation = turn(axis, degrees) @ rotation
    groups = {c: np.concatenate(t) @ rotation.T for c, t in groups.items()}
    points = np.concatenate([t.reshape(-1, 3) for t in groups.values()])
    low, high = points.min(0), points.max(0)
    middle = (low + high) / 2
    # onde fica a origem do desenho LDraw na peça do site: usado para abrir arquivos do Studio
    origin = {"part": part["id"], "turn": [int(round(v)) for v in rotation.flatten()], "center": [round(float(v), 2) for v in middle]}
    return {c: (t - middle) @ TO_MODEL.T for c, t in groups.items()}, high - low, origin


def index(triangles):
    """Vértices únicos, com a normal suavizada até o ângulo de quina."""
    q = np.round(triangles * 100).astype(np.int32)
    normal = np.cross((q[:, 1] - q[:, 0]).astype(float), (q[:, 2] - q[:, 0]).astype(float))
    area = np.linalg.norm(normal, axis=1)
    q, normal, area = q[area > 1e-6], normal[area > 1e-6], area[area > 1e-6]
    unit = normal / area[:, None]
    corners = {}
    for i, triangle in enumerate(q):
        for corner in triangle:
            corners.setdefault(tuple(corner), []).append(i)
    corners = {k: np.array(v) for k, v in corners.items()}
    seen, positions, normals, indices = {}, [], [], []
    for i, triangle in enumerate(q):
        for corner in triangle:
            near = corners[tuple(corner)]
            n = normal[near[unit[near] @ unit[i] > CREASE]].sum(0)
            n = tuple(np.round(n / (np.linalg.norm(n) or 1) * 127).astype(int))
            key = (tuple(corner), n)
            if key not in seen:
                seen[key] = len(positions)
                positions.append(key[0])
                normals.append(n)
            indices.append(seen[key])
    return np.array(positions, np.int16), np.array(normals, np.int8), np.array(indices, np.uint32)


def pack(groups, size):
    body, header = bytearray(), []

    def add(array):
        body.extend(b"\0" * (-len(body) % 4))
        at = len(body)
        body.extend(array.tobytes())
        return at

    for color, triangles in groups.items():
        p, n, i = index(triangles)
        wide = len(p) > 65535
        header.append([color, add(p), add(n), add(i if wide else i.astype(np.uint16)), len(p), len(i), int(wide)])
    head = json.dumps({"size": [round(float(v), 1) for v in size], "groups": header}, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    return struct.pack("<I", len(head)) + head + bytes(body)


def main(only):
    parts = [p for p in json.loads((ROOT / "lego-parts.json").read_text()) if not only or p["id"] in only]
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    library, colors, total = download(f["ldraw"] + ".dat" for p in parts for f in p["files"]), palette(), 0
    origins = json.loads(ORIGINS.read_text()) if ORIGINS.exists() else {}
    for part in parts:
        groups, size, origin = assemble(library, colors, part)
        origins[part["files"][0]["ldraw"]] = origin
        # mtime fixo: rodar de novo sem mudança não altera o arquivo
        data = gzip.compress(pack(groups, size), 9, mtime=0)
        (OUT / f"{part['id']}.bin.gz").write_bytes(data)
        total += len(data)
    known = {p["files"][0]["ldraw"] for p in json.loads((ROOT / "lego-parts.json").read_text())}
    lines = [f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in sorted(origins.items()) if k in known]
    ORIGINS.write_text("{\n" + ",\n".join(lines) + "\n}\n")
    print(f"{len(parts)} peças, {total / 1024:.0f} KB")


if __name__ == "__main__":
    main(set(sys.argv[1:]))
