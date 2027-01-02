"""
Where the windows of the nine buildings are, for tapping: built without baking, only the places are kept.
blender -b -P models/windows.py -- <out.json> [style=blossom]
Each one: middle x y z, width, height, turn about y, lean back, and for round ones how round the corners are.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import heroes  # noqa: E402
import heroes2 as H2  # noqa: E402
import heroes3 as H3  # noqa: E402
import heroes4 as H4  # noqa: E402
import kit  # noqa: E402
import store as ST  # noqa: E402

found = []


def keep(m, x, y, w, h, z, r=0.0):
    A = m.M[-1]
    c = (A @ np.array([x + w / 2, y + h / 2, z, 1.0]))[:3]
    n = A[:3, :3] @ np.array([0, 0, 1.0])
    found.append((c, w * np.linalg.norm(A[:3, 0]), h, n, r))


def spy(mod, name, how):
    real = getattr(mod, name)

    def f(m, *a, **k):
        how(m, *a, **k)
        return real(m, *a, **k)

    for q in (heroes, ST, H2, H3, H4):
        if getattr(q, name, None) is real:
            setattr(q, name, f)


def cells(m, a, b, c, d, bays, floors, *_, **__):
    a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d))
    A = m.M[-1]
    n = np.cross(b - a, d - a)
    n = A[:3, :3] @ (n / np.linalg.norm(n))
    at = lambda u, t: (a + (b - a) * u) * (1 - t) + (d + (c - d) * u) * t
    for i in range(bays):
        for j in range(floors):
            u, t = (i + 0.5) / bays, (j + 0.5) / floors
            p = at(u, t)
            w = np.linalg.norm(at((i + 1) / bays, t) - at(i / bays, t))
            h = np.linalg.norm(at(u, (j + 1) / floors) - at(u, j / floors))
            found.append(((A @ np.append(p, 1))[:3] + n * 0.03, w * 0.93, h * 0.94, n, 0.0))


spy(ST, "window", lambda m, x, y, w, h, *a, **k: keep(m, x + 0.13, y + 0.13, w - 0.26, h - 0.26, -k.get("deep", 0.3) - 0.03))
spy(H2, "pane", lambda m, x, y, w, h, z=-0.2: keep(m, x, y, w, h, z + 0.05))
spy(H3, "glazing", cells)
spy(H4, "rooms", lambda m, x, y, w, h, z=-0.3: keep(m, x, y, w, h, z + 0.04))

style = next((q[6:] for q in sys.argv if q.startswith("style=")), "")
BOOK = heroes.STYLES[style] if style else heroes.HEROES
if style == "blossom":
    import heroes_blossom as HB  # noqa: E402

    real = HB.screen
    HB.screen = lambda s, x, y, w, h, z=0.05, *a, **k: (keep(s.m, x - w / 2, y, w, h, z + 0.1), real(s, x, y, w, h, z, *a, **k))[1]
if style == "moon":
    import heroes_moon as HM  # noqa: E402

    def watch(name, how):
        real = getattr(HM, name)
        setattr(HM, name, lambda *a, **k: (how(*a, **k), real(*a, **k))[1])

    def shape(m, line, z, *_, **__):
        L = np.asarray(line, float)
        (x0, y0), (x1, y1) = L.min(0), L.max(0)
        # (How round it is: the widest step between the edge of its box and its corner points.)
        top = L[L[:, 1] > y1 - 1e-4][:, 0]
        keep(m, x0, y0, x1 - x0, y1 - y0, z + 0.03, max(0.0, (x1 - x0 - (top.max() - top.min())) / 2))
    watch("lookin", shape)
    watch("porthole", lambda m, x0, y0, x1, y1, r, z=0.07, deep=0.3, *a, **k: k.get("glass", 1) is not None and keep(m, x0, y0, x1 - x0, y1 - y0, z - deep * 0.6 + 0.09, r))

    def big(m, a, b, y0, y1, z=0.0, cols=2):
        at, L = HM.side(m, a, b, y0, y1)
        with at:
            for i in range(cols):
                keep(m, L * i / cols + 0.06, y0 + 0.1, L / cols - 0.12, (y1 - y0) * 0.72 - 0.12, 0.1)
    watch("showglass", big)

out = {}
for name in ("shed", "stall", "shop", "store", "factory", "tower", "mansion", "spire"):
    fn, seed = BOOK[name]
    found.clear()
    kit.fresh()
    m = heroes.Game(seed)
    m.nodes.setdefault("body", [])
    fn(m)
    if name == "shed" and style != "moon":
        found.append((np.array([2.77, 2.9, 1.575]), 1.34, 1.39, np.array([0, 0, 1.0]), 0.0))
    seen = set()
    rows = []
    for c, w, h, n, r in found:
        if n[1] > 0.6 or (n[2] < 0.25 and n[0] < 0.4):  # the back and the far side are never seen
            continue
        k = tuple(np.round(c, 1))
        if k in seen:
            continue
        seen.add(k)
        ry = math.atan2(n[0], n[2])
        rows.append([round(float(v), 2) for v in (*c, w, h, ry, -math.asin(max(-1, min(1, n[1]))))] + ([round(float(r), 2)] if r else []))
    out[name] = rows
    print("==", name, len(rows), "windows")
json.dump(out, open(sys.argv[sys.argv.index("--") + 1], "w"), separators=(",", ":"))
