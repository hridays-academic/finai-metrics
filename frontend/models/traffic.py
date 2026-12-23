"""
Traffic in three sizes, for copying many times. Forward is +x. Each has its wheels apart, so they can turn and steer.
Paint is white here: each copy takes its own colour.
blender -b -P models/traffic.py -- <raw out> [draft] [only=hatch,bus]
"""
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import car as C  # noqa: E402
import kit  # noqa: E402
from folk import _Shift  # noqa: E402
from kit import TAU, Tone, rect, smax, smin  # noqa: E402

COAT = Tone(0xffffff, "clean", 1.0, skin="coat")
GLASS = Tone(0x18222c, "clean", 0.05, skin="coat")
CHROME = Tone(0xdfe3e8, "clean", 0.16, 1.0)
TRIM = Tone(0x1b1d22, "clean", 0.5)
RUB = Tone(0x1f2124, "rubber", 0.85)
HEAD = Tone(0xfff3d8, "clean", 0.12, g=0.8)
TAIL = Tone(0xd8281c, "clean", 0.15, g=0.6)
AMBER = Tone(0xff9a2e, "clean", 0.15, g=0.15)


def wheel(m, q, r, w, x, z, hub=CHROME):
    """Axle along z, middle at (x, r, z)."""
    with m.at(x, r, z, rx=math.pi / 2 * (1 if z > 0 else -1)):
        seg = (26, 11, 7)[q]
        if q == 2:
            m.cyl(0, -w / 2, 0, r, w, RUB, seg=seg, n=1, b=0.02)
            return
        m.lathe([(0, -w / 2), (r * 0.94, -w / 2), (r, -w / 2 + 0.05), (r, w / 2 - 0.05), (r * 0.94, w / 2), (r * 0.66, w / 2 - 0.01), (r * 0.62, w / 2 - 0.09), (0, w / 2 - 0.09)] if q == 0 else [(r, -w / 2), (r, w / 2), (r * 0.64, w / 2), (0, w / 2 - 0.06)], RUB, r=0.03, n=2 if q == 0 else 1, seg=seg)
        m.lathe([(r * 0.64, w / 2 - 0.1), (r * 0.6, w / 2 + 0.005), (r * 0.5, w / 2 + 0.0), (r * 0.4, w / 2 - 0.05), (r * 0.2, w / 2 - 0.03), (0, w / 2 - 0.02)] if q == 0 else [(r * 0.62, w / 2 - 0.02), (0, w / 2)], hub, r=0.015, n=2 if q == 0 else 1, seg=seg)
        if q == 0:
            for k in range(6):
                a = k / 6 * TAU
                with m.at(0, w / 2 - 0.045, 0, ry=-a):
                    m.box(r * 0.18, 0, -0.045, r * 0.36, 0.05, 0.09, hub, b=0.014)
            m.cyl(0, w / 2 - 0.03, 0, r * 0.15, 0.05, TRIM, seg=12, n=1, b=0.01)


def tyres(m, q, r, w, hw, axles, hub=CHROME):
    """Wheels as parts of their own up close; far off they are simply there."""
    if q == 2:
        for x in axles:
            for s in (-1, 1):
                wheel(m, q, r, w, x, s * (hw - w / 2 + 0.02), hub)
        return
    m.wheels = {"r": r, "at": [[x, s * (hw - w / 2 + 0.02)] for x in axles for s in (-1, 1)]}


def lights(m, x0, x1, y0, y1, z, q, rf=0.2, box=False):
    """Two at each end."""
    n = 1 if q == 0 else 0
    for s in (-1, 1):
        if q == 0 and not box:
            with m.at(x1, y1, s * z, rz=-math.pi / 2):
                m.lathe([(rf + 0.045, -0.1), (rf + 0.045, 0.03), (rf, 0.035)], CHROME, r=0.012, seg=20)
                m.lathe([(rf, 0.0), (rf * 0.8, 0.05), (0, 0.075)], HEAD, r=0.02, seg=20)
        else:
            m.box(x1 - 0.06, y1 - rf * 0.8, s * z - rf, 0.12, rf * 1.6, rf * 2, HEAD, b=0.03, n=n, skip="x")
        m.box(x0 - 0.05, y0 - 0.16, s * z - 0.15, 0.1, 0.32, 0.3, TAIL, b=0.03, n=n, skip="X")


def hatch(m, q):
    """The studio's car, for streets full of them."""
    if q == 2:
        m.carve(C.outer, (-3.3, 0.3, -1.6), (3.3, 2.95, 1.6), 0.13, COAT, tris=170, C=lambda P, N: np.where((C.panes(*P.T, 0.06) < 0)[:, None], GLASS.rgb, COAT.rgb))
        tyres(m, q, 0.64, 0.4, 1.36, C.AX)
        lights(m, -2.95, 2.98, 1.12, 1.1, 0.86, 1)
        return
    red = np.array(COAT.rgb)

    def tint(P, N):
        x, y, z = P.T
        c = np.tile(red, (len(P), 1))
        c[(C.arches(x, y, 0.84) < 0) & (np.abs(z) < C.wide(x) - 0.05) & (N[:, 1] < 0.4)] = (0.02, 0.02, 0.022)
        return c

    def solid(x, y, z):
        d = smax(C.skin(x, y, z), -np.maximum(C.arches(x, y, 0.79), 0.72 - np.abs(z)), 0.03)
        return smax(d, -np.maximum(np.abs(C.outer(x, y, z)) - 0.05, C.panes(x, y, z)), 0.012) if q == 0 else d

    h, t = ((0.035, 9000), (0.08, 1300))[q]
    line = 2.5
    cream = Tone(0xfaf3e2, "clean", 0.38, skin="coat")
    m.carve(lambda x, y, z: np.maximum(solid(x, y, z), y - line), (-3.3, 0.25, -1.65), (3.35, 2.62, 1.65), h, COAT, tris=t, C=tint, even=0.4 if q == 0 else 0)
    m.carve(lambda x, y, z: np.maximum(solid(x, y, z), line - y), (-2.6, 2.3, -1.4), (1.3, 3.0, 1.4), h, cream, tris=t // 9)
    # Dark, shining panes a little way in.
    g = 0.03 if q == 0 else -0.012
    m.carve(lambda x, y, z: np.maximum(np.abs(C.outer(x, y, z) + g + 0.03) - 0.03, C.panes(x, y, z, 0.03 if q == 0 else 0)), (-3, 1.6, -1.5), (1.7, 2.75, 1.5), h * 0.9, GLASS, tris=(1600, 420)[q])
    tyres(m, q, 0.64, 0.42, 1.36, C.AX)
    lights(m, -2.95, 2.98, 1.12, 1.1, 0.86, q, 0.2)
    for x0, s, y in ((3.16, 1, 0.56), (-3.12, -1, 0.6)):
        zs = np.linspace(-1.18, 1.18, 13 if q == 0 else 5)
        p = np.stack([x0 - s * 0.32 * np.abs(zs / 1.2) ** 2.6, np.full_like(zs, y), zs], -1)
        m.sweep(p, rect(-0.05, -0.1, 0.05, 0.1), CHROME, fixed=True)
    if q == 0:
        m.box(2.93, 0.8, -0.5, 0.1, 0.28, 1.0, TRIM, b=0.03)
        for k in range(4):
            m.box(3.0, 0.83 + k * 0.065, -0.47, 0.05, 0.025, 0.94, CHROME, b=0.008)
        for x, t in ((3.24, 0.56), (-3.19, 0.72)):
            m.box(x - 0.02, t - 0.1, -0.36, 0.04, 0.2, 0.72, Tone(0xf6f4ee, "clean", 0.45), b=0.012)
        side = lambda poly, s: C.onto(np.column_stack([C.dense(poly, 0.09), np.zeros(len(C.dense(poly, 0.09)))]), 2, s)
        for s in (-1, 1):
            C.seam(m, side(C.DOOR, s), COAT)
            for x in (-0.5, -1.62):
                m.rod([(x - 0.12, 1.44, s * 1.33), (x - 0.1, 1.45, s * 1.4), (x + 0.1, 1.45, s * 1.4), (x + 0.12, 1.44, s * 1.33)], 0.024, CHROME, seg=6)
            m.ball(0.9, 1.88, s * 1.42, 0.13, COAT, sx=0.7, seg=12, rings=8)


KINDS = {"hatch": hatch}


def export(out, draft=False, only=None):
    t0 = time.time()
    names = [k for k in KINDS if not only or k in only]
    info = {}
    for q in (0, 1, 2):
        kit.fresh()
        obs = []
        for i, name in enumerate(names):
            x = i * 40.0
            m = kit.Model(90 + i)
            m.pivots["body"] = np.array([x, 0, 0])
            t = _Shift(m, x)
            KINDS[name](t, q)
            obs.append(m.objects(name)["body"])
            print(f"   {name}{q}", len(obs[-1].data.polygons), flush=True)
            if q < 2:
                w = m.wheels
                info[name] = w
                # One wheel, shaded in its arch: built at the first place, then hung from its own middle.
                m2 = kit.Model(9)
                m2.pivots["body"] = np.array([x, w["r"], 0])
                wheel(_Shift(m2, x), q, w["r"], 0.42 * w["r"] / 0.64, 0, 0.0001)
                o = m2.objects(f"{name}-wheel")["body"]
                o.location.y -= 14  # (off to the side while it is shaded)
                o.parent.location.y -= 14
                o.location.y += 14
                obs.append(o)
        bpy.ops.mesh.primitive_plane_add(size=3000, location=(0, 0, 0))
        kit.shade_corners(obs, 24 if draft else 96)
        kit.save(obs, f"{out}/traffic{q}.glb")
        print("== traffic", q, f"{time.time() - t0:.0f}s", flush=True)
    json.dump(info, open(f"{out}/traffic.json", "w"))


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    export(a[0], "draft" in a, next((v[5:].split(",") for v in a if v.startswith("only=")), None))
