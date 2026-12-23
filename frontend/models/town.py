"""
The town's buildings: houses, shops, flats, offices and towers, each finished on every side.
Every one is drawn three times (arch.py) and each copy takes its own wall colour (white here).
blender -b -P models/town.py -- <raw out> [draft] [only=shopA,flatsA]
Writes town0.glb (close), town1.glb (usual), town2.glb (far) and town.json (sizes).
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import kit  # noqa: E402
from arch import *  # noqa: E402,F403
from arch import Site  # noqa: E402
from fronts import FRONTS  # noqa: E402
from folk import _Shift  # noqa: E402


# ---------- Houses ----------

def houseA(s):
    """A brick house with a pitched roof, a porch and a chimney."""
    w, d, fh = 8.4, 7.0, 3.0
    s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.35, d + 0.2, STONE, b=0.05, n=1)
    s.body(w, d, 0.35, 2, fh, 4, 3, PBRICK, skip={"f": {(1, 0)}, "b": {(2, 0)}, "r": {(1, 0)}}, heads=STONE)
    top = 0.35 + 2 * fh
    s.gable(w, d, top, 3.2, TILE, wall=PBRICK)
    s.chimney(w * 0.3, -0.9, top + 0.6, 3.6)
    at, _ = s.face("f", w, d)
    with at:
        s.door(-w / 8, 0.35, tone=Tone(0x2f6b8a, "clean", 0.4), steps=1)
        if s.q < 2:  # the porch
            for x in (-w / 8 - 1.25, -w / 8 + 1.25):
                s.box(x - 0.1, 0, 1.5, 0.2, 2.95, 0.2, WHITE, b=0.03, n=1 if s.q == 0 else 0)
            s.quad((-w / 8 - 1.6, 2.95, 1.95), (-w / 8 + 1.6, 2.95, 1.95), (-w / 8 + 1.6, 3.6, 0), (-w / 8 - 1.6, 3.6, 0), TILE)
            s.box(-w / 8 - 1.6, 2.83, 1.7, 3.2, 0.14, 0.25, WHITE, b=0.02, n=0)
            s.quad((-w / 8 + 1.6, 2.9, 1.95), (-w / 8 - 1.6, 2.9, 1.95), (-w / 8 - 1.6, 3.5, 0), (-w / 8 + 1.6, 3.5, 0), WHITE)
            for x in (w / 8, 3 * w / 8):  # boxes of flowers under the windows
                s.box(x - 0.7, 0.72, 0.05, 1.4, 0.26, 0.34, WOOD, b=0.03, n=1 if s.q == 0 else 0, skip="z")
                for i in range(4 if s.q == 0 else 0):
                    s.ball(x - 0.5 + i * 0.33, 1.08, 0.24, 0.17, LEAFY.but(c=[0x5a9a3c, 0xe04f6e, 0x5a9a3c, 0xf0b93a][i]), seg=7, rings=5)
    s.lay(w + 0.8, d + 0.8, top + 3.2)


# ---------- Shops with flats above ----------

def shopA(s):
    """Three floors of brick, a striped awning, a moulded top."""
    w, d, fh = 6.8, 8.0, 3.0
    g = 3.7
    s.body(w, d, g, 2, fh, 3, 3, PBRICK, heads=WHITE)
    s.wall_side(w, d, g)
    at, W = s.face("f", w, d)
    with at:
        s.shopfront(W, g, Tone(0x24543f, "clean", 0.42), awning=0xd9482f, sign=0x1d4635)
    top = g + 2 * fh
    s.ledge(w, d, g - 0.02, 0.18, 0.08, WHITE)
    s.ledge(w, d, top - 0.05, 0.4, 0.32, WHITE, teeth=0.55)
    s.parapet(w, d, top + 0.3, 0.7, tone=PBRICK, cap=STONE)
    s.clutter(w, d, top + 0.36, tank=True, vents=1, stair=False, plant=2)
    s.lay(w, d, top + 1)


# ---------- Flats ----------

def flatsA(s):
    """Five floors of painted flats: balconies with plants and washing, tanks on the roof."""
    w, d, fh, n = 15.4, 9.0, 3.1, 5
    b = 6
    door = {"f": {(2, 0), (3, 0)}}
    s.body(w, d, 0, n, fh, b, 3, PSTUCCO, style=PAIR, skip=door)
    at, W = s.face("f", w, d)
    cw = W / b
    with at:
        s.door(0, 0.02, 2.0, 2.6, tone=WOOD, steps=1, hood=WHITE)
        for j in range(1, n):
            for i in (0.5, 4.5) if s.q < 2 else (0.5, 4.5):
                s.balcony(-W / 2 + (i + 0.5) * cw, j * fh + 0.12, cw * 1.86, 1.15, solid=WHITE if j % 2 else None)
        for x in (-cw, cw):  # two piers from the ground to the top
            if s.q < 2:
              with s.trim():
                s.box(x - 0.16, 0, 0, 0.32, n * fh, 0.28, WHITE, b=0.04, n=1 if s.q == 0 else 0, skip="z")
    at, W = s.face("b", w, d)
    with at:
        if s.q < 2:
            for x in (-W * 0.3, W * 0.3):  # rainwater pipes, and a cooler under some windows
                s.rod([(x, 0, 0.1), (x, n * fh, 0.1)], 0.07, WHITE, seg=8 if s.q == 0 else 4)
            for j in range(1, n):
                for i in range(0, b, 2):
                    x = -W / 2 + (i + (j % 2) + 0.5) * cw
                    s.box(x - 0.42, j * fh + 0.12, 0, 0.84, 0.56, 0.36, STEEL, b=0.04, n=1 if s.q == 0 else 0, skip="z")
    top = n * fh
    s.ledge(w, d, top - 0.04, 0.26, 0.3, WHITE)
    s.parapet(w, d, top + 0.2, 0.85, tone=PSTUCCO, cap=WHITE)
    s.clutter(w, d, top + 0.26, vents=2, plant=3)
    s.lay(w, d, top + 1.1)


# ---------- Offices ----------

def officeA(s):
    """Six floors of stone: tall ground floor with columns, moulded edges, a slate top with small windows."""
    w, d, fh, n = 13.0, 12.0, 3.3, 5
    g = 4.4
    s.cbox(0, 0, 0, w + 0.3, 0.5, d + 0.3, STONE, b=0.05, n=1 if s.q == 0 else 0)
    s.body(w, d, g, n, fh, 5, 5, PSTUCCO, style=SASH, heads=STONE)
    for side in "fbrl":
        at, W = s.face(side, w, d)
        with at:
            s.cells(W, 0.5, 1, g - 0.5, 5, PSTUCCO.but(r=0.1), kind="shop") if s.q == 2 else s.arcade(W, 0.5, g, 5, PSTUCCO, door=side == "f")
    s.ledge(w, d, g - 0.05, 0.4, 0.28, STONE, teeth=0)
    top = g + n * fh
    s.ledge(w, d, top - 0.05, 0.5, 0.5, STONE, teeth=0.7)
    s.hip(w - 0.4, d - 0.4, top + 0.42, 3.0, SLATE, over=0.1, flat=0.68)
    if s.q < 2:  # small windows in the slope
        for side in "fbrl":
            at, W = s.face(side, w - 0.4, d - 0.4)
            with at:
                for i in range(4):
                    x = -W / 2 + (i + 0.5) * W / 4
                    s.box(x - 0.65, top + 0.75, -1.5, 1.3, 1.7, 1.3, WHITE, b=0.05, n=1 if s.q == 0 else 0)
                    s.pane(x, top + 0.95, 0.9, 1.25, -0.19)
    s.clutter(w * 0.5, d * 0.5, top + 3.42, vents=2, stair=True, tank=False)
    s.lay(w + 0.6, d + 0.6, top + 3.5)


# ---------- Towers ----------

def towerA(s):
    """Twenty-two floors of glass between white fins; the top steps back round a garden."""
    w, d, fh, n = 13.0, 13.0, 3.2, 17
    g = 5.2
    s.lobby(w, d, g)
    s.glass(w, d, g, n, fh, 8, 8, Tone(0xffffff, "curtain", 1.0), fins=WHITE, bands=None)
    y = g + n * fh
    s.ledge(w, d, y - 0.1, 0.45, 0.2, WHITE)
    s.parapet(w, d, y + 0.3, 0.8, tone=WHITE)
    s.clutter(w, d, y + 0.35, tank=False, vents=0, stair=False, plant=5)
    w2, d2, n2 = 9.4, 9.4, 5
    s.glass(w2, d2, y + 0.3, n2, fh, 6, 6, Tone(0xffffff, "curtain", 1.0), fins=WHITE)
    y2 = y + 0.3 + n2 * fh
    s.ledge(w2, d2, y2 - 0.1, 0.4, 0.2, WHITE)
    s.parapet(w2, d2, y2 + 0.25, 1.2, tone=WHITE)
    s.clutter(w2, d2, y2 + 0.3, tank=False, vents=2, stair=True)
    if s.q < 2:
        s.rod([(1.5, y2, -1), (1.5, y2 + 8, -1)], 0.09, STEEL, seg=6)
        s.ball(1.5, y2 + 8, -1, 0.16, Tone(0xff4a3a, "clean", 0.3, g=1.0), seg=8, rings=5)
    s.lay(w, d, y2 + 1.5)


BUILDINGS = {f.__name__: (f, fine) for f, fine in [(houseA, True), (shopA, True), (flatsA, False), (officeA, False), (towerA, False), *FRONTS]}


def export(out, draft=False, only=None, file="town", every=BUILDINGS):
    t0 = time.time()
    names = [k for k in every if not only or k in only]
    sizes = {}
    for q in (0, 1, 2):
        kit.fresh()
        obs = []
        for i, name in enumerate(names):
            fn, fine = every[name]
            m = kit.Model(40 + i)
            x = i * 60.0  # far enough apart that none shades another while they are baked
            m.pivots["body"] = np.array([x, 0, 0])
            s = Site(_Shift(m, x), q, 40 + i, fine)
            fn(s)
            made = m.objects(name)
            print(f"   {name}{q}", sum(len(o.data.polygons) for o in made.values()), flush=True)
            sizes[name] = getattr(s, "size", [2, 2, 2]) if "size" in s.__dict__ else [2, 2, 2]
            obs.append(made)
        bpy.ops.mesh.primitive_plane_add(size=3000, location=(0, 0, 0))
        kit.shade_corners([o for d in obs for o in d.values()], 24 if draft else (96, 128, 128)[q])
        for d in obs:
            if "over" in d:  # one drawing, not two
                kit.pick([d["over"], d["body"]])
                bpy.context.view_layer.objects.active = d["body"]
                bpy.ops.object.join()
        obs = [d["body"] for d in obs]
        kit.save(obs, f"{out}/{file}{q}.glb")
        print("==", file, q, f"{time.time() - t0:.0f}s", flush=True)
    json.dump(sizes, open(f"{out}/{file}.json", "w"))


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    export(a[0], "draft" in a, next((v[5:].split(",") for v in a if v.startswith("only=")), None))
