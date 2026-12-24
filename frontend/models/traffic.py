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
from kit import TAU, Tone, curve, rect, rounded, smax, smin  # noqa: E402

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
        m.lathe([(0, -w / 2), (r * 0.94, -w / 2), (r, -w / 2 + 0.05), (r, w / 2 - 0.05), (r * 0.94, w / 2), (r * 0.66, w / 2 - 0.01), (r * 0.62, w / 2 - 0.09), (0, w / 2 - 0.09)] if q == 0 else [(0, -w / 2), (r, -w / 2), (r, w / 2), (r * 0.64, w / 2), (0, w / 2 - 0.06)], RUB, r=0.03, n=2 if q == 0 else 1, seg=seg)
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


class Shape:
    """A car body of our own: outlines from the side and from above, blended, then the openings cut (car.py's way)."""

    def __init__(s, hood, roof, sill, wide, ends, sides, front, back, ax, r=0.64, cab=1.2, cabin=(-3.0, 1.7), waist=1.2, lamp=1.1):
        s.hood, s.roof, s.sill, s.wide = (curve(*c) for c in (hood, roof, sill, wide))
        s.L0, s.L1 = ends
        s.sides = [rounded(p, 0.12, 5)[0] for p in sides]
        s.front, s.back, s.ax, s.r, s.cab, s.cabin, s.waist, s.lamp = front, back, ax, r, cab, cabin, waist, lamp

    def outer(s, x, y, z):
        z = np.abs(z)
        w = s.wide(x) - 0.10 * np.clip((y - 1.05) / 0.6, 0, 1.4) ** 2 - 0.10 * np.clip((0.95 - y) / 0.5, 0, 1.4) ** 2
        d = smax(z - w, (y - s.hood(x)) * 0.95, 0.16)
        d = smax(d, (s.sill(x) - y) * 0.98, 0.10)
        e = np.maximum(x - (s.L1 - 0.02 - 0.20 * (z / 1.2) ** 2 - 0.10 * np.clip(np.abs(y - 0.86) / 0.5, 0, 1.3) ** 2), (s.L0 + 0.03 + 0.14 * (z / 1.2) ** 2 + 0.07 * np.clip(np.abs(y - 0.95) / 0.5, 0, 1.3) ** 2) - x)
        low = smax(d, e, 0.14)
        top = float(np.max(s.roof(np.linspace(*s.cabin, 30))))
        w = s.cab - 0.26 * np.clip((y - s.waist - 0.35) / max(1.1, top - 1.6), -0.2, 1.2)
        c = smax(z - w, (y - s.roof(x)) * 0.82, 0.2)
        c = smax(np.maximum(c, np.maximum(x - s.cabin[1], s.cabin[0] - x)), s.waist - y, 0.05)
        return smin(low, c, 0.07)

    def arches(s, x, y, r):
        return np.minimum(np.hypot(x - s.ax[0], y - s.r), np.hypot(x - s.ax[1], y - s.r)) - r

    def skin(s, x, y, z):
        d = s.outer(x, y, z)
        rr = np.minimum(np.hypot(x - s.ax[0], y - s.r), np.hypot(x - s.ax[1], y - s.r))
        lip = np.sqrt((rr - s.r - 0.19) ** 2 + ((np.abs(z) - s.wide(x) + 0.03) * 0.8) ** 2) - 0.065
        return smin(d, np.where(y > 0.42, lip, 1.0), 0.06)

    def panes(s, x, y, z, grow=0.0):
        az = np.abs(z)
        side = np.maximum(np.min([kit.d_poly(x, y, p) for p in s.sides], 0), 0.62 - az)
        def pane(y0, y1, half):
            a, b = az - half + 0.14, np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + 0.14
            return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - 0.14
        f = np.maximum(pane(*s.front[:3]), s.front[3] - x)
        b = np.maximum(pane(*s.back[:3]), x - s.back[3])
        return np.minimum(np.minimum(side, f), b) - grow

    def onto(s, P, axis, sign, up=0.0):
        """Points pushed on to the body along one axis from outside; and which way it faces there."""
        P = np.array(P, float)
        lo, hi = np.zeros(len(P)), np.full(len(P), 5.0)
        for _ in range(36):
            mid = (lo + hi) / 2
            Q = P.copy()
            Q[:, axis] = sign * mid
            ins = s.outer(*Q.T) < 0
            lo, hi = np.where(ins, mid, lo), np.where(ins, hi, mid)
        P[:, axis] = sign * (lo + hi) / 2
        e = 0.01
        g = np.stack([s.outer(*(P + d).T) - s.outer(*(P - d).T) for d in np.eye(3) * e], -1)
        g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        return P + g * up, g

    def glass(s, m, up=0.014):
        """Dark shining panes lying on the body, for the usual size: clean edges, few corners."""
        def lay(ring, axis, sign):
            c = ring.mean(0)
            half = c + (ring - c) * 0.5
            P = np.vstack([ring, half, [c]])
            P, N = s.onto(P, axis, sign, up)
            n = len(ring)
            F = [[i, (i + 1) % n, n + (i + 1) % n] for i in range(n)] + [[i, n + (i + 1) % n, n + i] for i in range(n)] + [[n + i, n + (i + 1) % n, 2 * n] for i in range(n)]
            m.add(P, N, P[:, :2] * 0.5, kit._face_out(P, N, np.array(F)), GLASS)
        for p in s.sides:
            q = p[:: max(1, len(p) // 12)]
            for sg in (-1, 1):
                lay(np.column_stack([q, np.zeros(len(q))]), 2, sg)
        for (y0, y1, half, _), sg in ((s.front, 1), (s.back, -1)):
            q, _n = rounded(rect(y0, -half, y1, half), 0.14, 2)
            q = np.vstack([np.linspace(a, b, 3)[:-1] for a, b in zip(q, np.roll(q, -1, 0))])
            lay(np.column_stack([np.zeros(len(q)), q]), 0, sg)


HATCH = Shape(([-3.1, -2.9, -2.4, -1.5, 0.0, 1.0, 1.6, 2.3, 2.75, 3.0, 3.15], [1.36, 1.5, 1.6, 1.64, 1.64, 1.62, 1.57, 1.42, 1.25, 1.06, 0.85]),
              ([-3.15, -3.0, -2.72, -2.35, -1.8, -0.8, 0.1, 0.55, 1.0, 1.5, 1.8], [0.9, 1.25, 1.78, 2.4, 2.68, 2.78, 2.72, 2.58, 2.15, 1.55, 1.05]),
              ([-3.1, -2.6, -1.0, 1.0, 2.6, 3.15], [0.68, 0.5, 0.42, 0.42, 0.48, 0.62]), ([-3.1, -2.95, -2.5, -1.6, 0.0, 1.6, 2.5, 2.95, 3.15], [0.95, 1.13, 1.29, 1.36, 1.36, 1.34, 1.24, 1.02, 0.78]),
              (-3.05, 3.1), [[(-0.62, 1.74), (0.94, 1.74), (0.42, 2.4), (-0.62, 2.5)], [(-2.2, 1.76), (-0.84, 1.74), (-0.84, 2.5), (-1.78, 2.42)]], (1.74, 2.46, 0.86, 0.3), (1.84, 2.4, 0.84, -2.0), (-1.92, 1.98))
SALOON = Shape(([-3.6, -3.4, -2.9, -2.2, 0.0, 1.0, 1.7, 2.5, 3.1, 3.4, 3.6], [1.3, 1.5, 1.6, 1.64, 1.62, 1.6, 1.55, 1.42, 1.26, 1.08, 0.85]),
               ([-3.2, -2.9, -2.5, -2.0, -1.5, -0.6, 0.2, 0.6, 1.1, 1.6, 1.9], [1.0, 1.3, 1.72, 2.25, 2.52, 2.6, 2.54, 2.42, 2.05, 1.55, 1.1]),
               ([-3.6, -3.0, -1.0, 1.0, 3.0, 3.6], [0.66, 0.5, 0.42, 0.42, 0.48, 0.62]), ([-3.6, -3.4, -2.8, -1.6, 0.0, 1.8, 2.8, 3.35, 3.6], [1.0, 1.18, 1.32, 1.4, 1.4, 1.38, 1.28, 1.08, 0.86]),
               (-3.55, 3.55), [[(-0.5, 1.74), (1.06, 1.74), (0.52, 2.28), (-0.5, 2.36)], [(-1.98, 1.76), (-0.72, 1.74), (-0.72, 2.36), (-1.42, 2.3)]], (1.74, 2.32, 0.86, 0.4), (1.78, 2.28, 0.84, -1.5), (-2.2, 2.25), cabin=(-2.9, 1.8))
JEEP = Shape(([-3.1, -2.9, 0.0, 1.2, 1.7, 2.6, 2.95, 3.1], [1.7, 1.86, 1.92, 1.92, 1.88, 1.8, 1.66, 1.4]),
             ([-3.1, -2.95, -2.7, -1.6, -0.2, 0.6, 1.0, 1.35, 1.7], [2.2, 2.75, 3.12, 3.24, 3.22, 3.1, 2.8, 2.3, 1.7]),
             ([-3.1, -2.6, 2.6, 3.1], [0.8, 0.66, 0.66, 0.78]), ([-3.1, -2.9, -2.0, 0.0, 2.0, 2.9, 3.1], [1.24, 1.36, 1.42, 1.42, 1.4, 1.32, 1.18]),
             (-3.05, 3.05), [[(-0.55, 2.02), (0.98, 2.02), (0.66, 2.86), (-0.55, 2.94)], [(-1.62, 2.02), (-0.78, 2.02), (-0.78, 2.94), (-1.62, 2.94)], [(-2.62, 2.04), (-1.85, 2.02), (-1.85, 2.94), (-2.56, 2.88)]], (2.02, 2.9, 1.0, 0.6), (2.06, 2.86, 0.92, -2.4), (-1.95, 1.95), r=0.78, cab=1.34, cabin=(-3.02, 1.45), waist=1.5, lamp=1.36)
VAN = Shape(([-3.5, -3.3, 0.0, 1.8, 2.4, 3.0, 3.3, 3.5], [1.6, 1.8, 1.8, 1.8, 1.72, 1.5, 1.3, 1.0]),
            ([-3.5, -3.3, -2.9, -1.0, 0.6, 1.2, 1.7, 2.3, 2.7], [2.9, 3.5, 3.78, 3.86, 3.8, 3.6, 3.05, 2.1, 1.5]),
            ([-3.5, -3.0, 3.0, 3.5], [0.66, 0.5, 0.48, 0.62]), ([-3.5, -3.3, -2.0, 0.0, 2.0, 3.0, 3.5], [1.3, 1.42, 1.48, 1.48, 1.44, 1.24, 0.9]),
            (-3.45, 3.45), [[(0.3, 1.9), (1.86, 1.9), (1.2, 3.0), (0.3, 3.05)]], (1.92, 3.2, 1.05, 1.0), (2.1, 3.1, 0.98, -3.0), (-2.15, 2.2), r=0.68, cab=1.42, cabin=(-3.42, 2.4), waist=1.4, lamp=1.12)


def carved(m, q, sh, two=None, tris=9000):
    """The body, its panes, lamps, bumpers, door gaps, handles, mirrors and wheels."""
    X0, X1, top = sh.L0 - 0.25, sh.L1 + 0.25, float(np.max(sh.roof(np.linspace(*sh.cabin, 40)))) + 0.2
    if q == 2:
        m.carve(sh.outer, (X0, 0.3, -1.6), (X1, top, 1.6), 0.13, COAT, tris=170, C=lambda P, N: np.where((sh.panes(*P.T, 0.06) < 0)[:, None], GLASS.rgb, COAT.rgb))
        tyres(m, q, sh.r, 0.42, 1.36, sh.ax)
        lights(m, sh.L0 + 0.1, sh.L1 - 0.12, 1.12, sh.lamp, 0.86, 1)
        return
    paint = np.array(COAT.rgb)

    def tint(P, N):
        x, y, z = P.T
        c = np.tile(paint, (len(P), 1))
        c[(sh.arches(x, y, sh.r + 0.2) < 0) & (np.abs(z) < sh.wide(x) - 0.05) & (N[:, 1] < 0.4)] = (0.02, 0.02, 0.022)
        return c

    def solid(x, y, z):
        d = smax(sh.skin(x, y, z), -np.maximum(np.maximum(sh.arches(x, y, sh.r + 0.15), 0.72 - np.abs(z)), y - sh.hood(x) + 0.14), 0.03)
        return smax(d, -np.maximum(np.abs(sh.outer(x, y, z)) - 0.05, sh.panes(x, y, z)), 0.012) if q == 0 else d

    h, t = ((0.035, tris), (0.08, 1300))[q]
    line = 99 if two is None else float(np.max(sh.roof(np.linspace(*sh.cabin, 40)))) - 0.28
    m.carve(lambda x, y, z: np.maximum(solid(x, y, z), y - line), (X0, 0.25, -1.75), (X1, min(top, line + 0.12), 1.75), h, COAT, tris=t, C=tint, even=0.4 if q == 0 else 0)
    if two is not None:
        m.carve(lambda x, y, z: np.maximum(solid(x, y, z), line - y), (sh.cabin[0], line - 0.2, -1.5), (sh.cabin[1], top, 1.5), h, two, tris=t // 9)
    if q == 0:
        g = 0.03
        m.carve(lambda x, y, z: np.maximum(np.abs(sh.outer(x, y, z) + g + 0.03) - 0.03, sh.panes(x, y, z, 0.03)), (X0, 1.5, -1.6), (sh.cabin[1] + 0.3, top, 1.6), h * 0.9, GLASS, tris=1600)
    else:
        sh.glass(m)
    tyres(m, q, sh.r, 0.42, 1.36, sh.ax)
    lights(m, sh.L0 + 0.1, sh.L1 - 0.12, 1.12, sh.lamp, 0.86, q, 0.2)
    for x0, s, y in ((sh.L1 + 0.06, 1, 0.58), (sh.L0 - 0.07, -1, 0.62)):
        zs = np.linspace(-1.18, 1.18, 13 if q == 0 else 5)
        p = np.stack([x0 - s * 0.32 * np.abs(zs / 1.2) ** 2.6, np.full_like(zs, y), zs], -1)
        m.sweep(p, rect(-0.05, -0.1, 0.05, 0.1), CHROME if sh is not VAN else TRIM, fixed=True)
    if q:
        return
    m.box(sh.L1 - 0.17, sh.lamp - 0.3, -0.5, 0.1, 0.28, 1.0, TRIM, b=0.03)
    for k in range(4):
        m.box(sh.L1 - 0.1, sh.lamp - 0.27 + k * 0.065, -0.47, 0.05, 0.025, 0.94, CHROME, b=0.008)
    for x, y in ((sh.L1 + 0.14, 0.58), (sh.L0 - 0.14, 0.74)):
        m.box(x - 0.02, y - 0.1, -0.36, 0.04, 0.2, 0.72, Tone(0xf6f4ee, "clean", 0.45), b=0.012)
    # Door gaps: dark lines on the body round each side window and down to the sill.
    for s_ in (-1, 1):
        for p in sh.sides[:2]:
            x0, x1 = p[:, 0].min() - 0.12, p[:, 0].max() + 0.14
            ring = C.dense(rounded([(x0, 0.62), (x1, 0.62), (x1, p[:, 1].min()), (p[p[:, 1].argmax(), 0] if False else x1 - 0.02, p[:, 1].min() + 0.02)][:3], 0.1, 3)[0], 0.12)
            low = C.dense(np.array([(x0, p[:, 1].min()), (x0, 0.62), (x1, 0.62), (x1, p[:, 1].min())]), 0.1, closed=False)
            P, N = sh.onto(np.column_stack([low, np.zeros(len(low))]), 2, s_, 0.004)
            m.rod(P, 0.011, Tone(0x0d0e10, "clean", 0.9), seg=4)
            hx = x0 + 0.28
            H, _ = sh.onto(np.array([[hx - 0.12, p[:, 1].min() - 0.28, 0], [hx + 0.12, p[:, 1].min() - 0.28, 0]]), 2, s_, 0.03)
            m.rod([H[0] - (0, 0, s_ * 0.05), H[0] + (0, 0, s_ * 0.03), H[1] + (0, 0, s_ * 0.03), H[1] - (0, 0, s_ * 0.05)], 0.022, CHROME, seg=6)
        M, _ = sh.onto(np.array([[sh.sides[0][:, 0].max() - 0.12, sh.sides[0][:, 1].min() + 0.1, 0.0]]), 2, s_, 0.1)
        m.ball(*M[0], 0.14, COAT, sx=0.7, seg=12, rings=8)


CREAM = Tone(0xfaf3e2, "clean", 0.38, skin="coat")


def hatch(m, q):
    """The studio's car, for streets full of them."""
    carved(m, q, HATCH, CREAM)


def saloon(m, q):
    """Longer and lower, with a boot; a few of them are taxis (a sign on the roof)."""
    carved(m, q, SALOON)
    if q < 2:
        m.box(-0.75, 2.6, -0.36, 0.34, 0.2, 0.72, Tone(0xffe9b0, "clean", 0.4, g=0.8), b=0.05, n=2 if q == 0 else 0)


def jeep(m, q):
    """Tall and square, big wheels, a spare one on the back, a rack on the roof."""
    carved(m, q, JEEP)
    n = 1 if q == 0 else 0
    with m.at(-3.2, 1.75, 0, rz=math.pi / 2):
        m.cyl(0, 0, 0, 0.62, 0.3, RUB, seg=(24, 10, 6)[q], n=1)
        m.cyl(0, 0.3, 0, 0.4, 0.03, CHROME, seg=(20, 8, 5)[q], n=1)
    if q == 2:
        return
    for z in (-0.95, 0.95):
        m.rod([(-2.5, 3.2, z), (-2.4, 3.42, z), (0.1, 3.42, z), (0.2, 3.2, z)], 0.045, TRIM, seg=6)
    for i in range(6 if q == 0 else 3):
        x = -2.3 + i * (2.3 / (5 if q == 0 else 2))
        m.rod([(x, 3.42, -0.95), (x, 3.42, 0.95)], 0.03, TRIM, seg=5)
    m.box(-1.9, 3.45, -0.6, 1.2, 0.45, 1.1, Tone(0x9a6238, "leather", 0.7), b=0.08, n=n)


def van(m, q):
    """A tall delivery van."""
    carved(m, q, VAN)
    if q == 0:
        for z in (-1, 1):  # a rail along each side
            P, _ = VAN.onto(np.array([[x, 1.62, 0] for x in np.linspace(-3.0, 0.1, 9)]), 2, z, 0.012)
            m.rod(P, 0.035, TRIM, seg=5)


def _panes(m, x0, x1, y0, y1, z, k, q, gap=0.14):
    """A row of windows on both sides."""
    if q == 2:
        for s in (-1, 1):
            m.box(x0, y0, s * z - 0.03, x1 - x0, y1 - y0, 0.06, LIT, n=0)
        return
    w = (x1 - x0) / k
    for s in (-1, 1):
        for i in range(k):
            m.box(x0 + i * w + gap / 2, y0, s * z - 0.03, w - gap, y1 - y0, 0.06, LIT, b=0.02, n=1 if q == 0 else 0)


LIT = Tone(0x2f3f4c, "clean", 0.06, g=0.35, skin="coat")


def lorry(m, q):
    """A cab in the copy's colour, a pale box behind."""
    n = 2 if q == 0 else 1 if q == 1 else 0
    b = 0.12 if q < 2 else 0
    m.box(1.55, 0.75, -1.4, 2.0, 1.35, 2.8, COAT, b=b, n=n)
    m.slab([(1.55, 1.9), (3.5, 1.9), (3.18, 3.35), (1.55, 3.5)], -1.32, 2.64, COAT, b=b, r=0.12, n=n) if q < 2 else m.box(1.55, 2.0, -1.3, 1.8, 1.4, 2.6, COAT, n=0)
    if q < 2:
        with m.at(3.51, 2.02, 0, rz=0.217):
            m.box(-0.02, 0, -1.12, 0.05, 1.18, 2.24, GLASS, b=0.03, n=1)
        for s in (-1, 1):
            m.slab([(1.95, 2.05), (3.18, 2.05), (2.95, 3.05), (1.95, 3.12)], s * 1.33 - 0.02, 0.04, GLASS, b=0.01, r=0.06, n=1)
            m.rod([(3.3, 2.7, s * 1.3), (3.42, 2.75, s * 1.62)], 0.03, TRIM, seg=5)
            m.box(3.36, 2.35, s * 1.62 - 0.1, 0.1, 0.62, 0.2, TRIM, b=0.03, n=1)
    else:
        m.box(3.33, 2.1, -1.1, 0.06, 1.1, 2.2, GLASS, n=0)
    m.box(-4.1, 1.05, -1.5, 5.45, 3.2, 3.0, Tone(0xf4efe2, "clean", 0.5), b=0.05 if q < 2 else 0, n=n)
    if q == 0:
        for x in np.linspace(-3.9, 1.1, 12):
            for s in (-1, 1):
                m.box(x, 1.15, s * 1.5 - 0.02, 0.06, 3.0, 0.05, WHITEISH, b=0.01, n=0)
        for z in (-0.7, 0.7):
            m.rod([(-4.12, 1.2, z), (-4.12, 4.1, z)], 0.04, STEELY, seg=6)
    m.box(-4.05, 0.62, -0.55, 7.3, 0.4, 1.1, TRIM, n=0)
    m.box(3.45, 0.5, -1.35, 0.2, 0.4, 2.7, TRIM, b=0.05, n=n)
    if q == 0:
        for k in range(4):
            m.box(3.52, 1.0 + k * 0.14, -0.7, 0.06, 0.06, 1.4, TRIM, b=0.01)
    lights(m, -4.1, 3.5, 0.85, 1.2, 1.02, q, 0.17, box=True)
    tyres(m, q, 0.72, 0.5, 1.45, (-2.5, 2.4))


WHITEISH = Tone(0xe2dccd, "clean", 0.55)
STEELY = Tone(0xaab2bb, "clean", 0.35, 0.9)


def bus(m, q):
    """A town bus: cream above, the copy's colour below, a number board that lights."""
    n = 3 if q == 0 else 1 if q == 1 else 0
    b = 0.2 if q == 0 else 0.14 if q == 1 else 0
    L_ = 11.4
    m.box(-L_ / 2, 0.55, -1.45, L_, 1.5, 2.9, COAT, b=b, n=n)
    m.box(-L_ / 2 + 0.02, 1.75, -1.43, L_ - 0.04, 2.35, 2.86, CREAM, b=b, n=n)
    _panes(m, -L_ / 2 + 0.5, L_ / 2 - 1.6, 2.15, 3.35, 1.44, 7, q)
    m.box(L_ / 2 - 0.04, 1.95, -1.2, 0.07, 1.5, 2.4, GLASS, b=0.02, n=min(n, 1))
    m.box(-L_ / 2 - 0.03, 2.2, -1.1, 0.07, 1.1, 2.2, GLASS, b=0.02, n=min(n, 1))
    m.box(L_ / 2 - 0.04, 3.52, -0.95, 0.08, 0.36, 1.9, Tone(0xffb648, "clean", 0.4, g=0.9), b=0.02, n=min(n, 1))
    if q < 2:
        m.box(L_ / 2 - 1.5, 0.75, 1.4, 1.1, 2.7, 0.08, GLASS, b=0.03, n=1)
        m.box(-3.4, 4.08, -0.8, 2.6, 0.3, 1.6, WHITEISH, b=0.08, n=1)
        m.box(-L_ / 2 + 0.1, 1.98, -1.47, L_ - 0.2, 0.08, 2.94, CHROME, b=0.02, n=0)
        for s in (-1, 1):
            m.rod([(L_ / 2, 3.3, s * 1.2), (L_ / 2 + 0.3, 3.35, s * 1.55), (L_ / 2 + 0.3, 2.7, s * 1.58)], 0.035, TRIM, seg=5)
            m.box(L_ / 2 + 0.22, 2.3, s * 1.58 - 0.12, 0.12, 0.6, 0.24, TRIM, b=0.03, n=1)
            for x in (-3.4, 3.2):
                with m.at(x, 0.74, s * 1.2, rx=math.pi / 2):
                    m.cyl(0, -0.255 if s < 0 else 0.235, 0, 0.88, 0.02, TRIM, seg=20 if q == 0 else 10, n=1)
    m.box(L_ / 2 - 0.02, 0.5, -1.3, 0.14, 0.34, 2.6, TRIM, b=0.05, n=min(n, 1))
    lights(m, -L_ / 2, L_ / 2, 1.0, 1.15, 1.08, q, 0.17, box=True)
    tyres(m, q, 0.74, 0.46, 1.5, (-3.4, 3.2))


def auto(m, q):
    """The three-wheeler: green below, a yellow hood, open at the sides, one seat in front of the other."""
    n = 2 if q == 0 else 1 if q == 1 else 0
    G, Y = Tone(0x2b8a4c, "clean", 0.35, skin="coat"), Tone(0xf4c22e, "canvas", 0.75)
    b = 0.05 if q < 2 else 0
    m.slab([(-1.55, 0.5), (1.15, 0.5), (1.62, 0.85), (1.5, 1.62), (1.05, 1.66), (0.8, 0.82), (-0.45, 0.82), (-0.6, 1.5), (-1.55, 1.5)], -0.85, 1.7, G, b=b, r=0.08, n=n)
    roof = np.array([(-1.6, 1.5), (-1.62, 2.35), (-1.35, 2.72), (0.7, 2.78), (1.18, 2.5), (1.22, 2.36), (0.7, 2.62), (-1.28, 2.56), (-1.5, 2.3), (-1.48, 1.5)])
    m.slab(roof, -0.9, 1.8, Y, b=0.03 if q < 2 else 0, r=0.06, n=n)
    if q < 2:
        for s in (-1, 1):
            m.slab([(-1.55, 1.5), (-0.75, 1.5), (-0.7, 2.6), (-1.5, 2.6)], s * 0.87 - 0.03, 0.06, Y, b=0.012, r=0.05, n=1)
            m.rod([(1.38, 1.6, s * 0.78), (1.12, 2.55, s * 0.8)], 0.045, TRIM, seg=6)
            m.rod([(1.5, 1.7, s * 0.6), (1.62, 1.95, s * 1.0)], 0.025, TRIM, seg=5)
            m.ball(1.62, 2.0, s * 1.02, 0.11, TRIM, sx=0.4, seg=10, rings=6)
        with m.at(1.4, 1.62, 0, rz=0.27):
            m.box(-0.02, 0, -0.74, 0.04, 0.92, 1.48, GLASS, b=0.012, n=1)
        m.box(-1.3, 1.0, -0.72, 0.75, 0.22, 1.44, TRIM.but(layer="leather"), b=0.06, n=n)
        m.box(-1.45, 1.15, -0.72, 0.2, 0.7, 1.44, TRIM.but(layer="leather"), b=0.06, n=n)
        m.box(0.0, 1.0, -0.5, 0.5, 0.18, 1.0, TRIM.but(layer="leather"), b=0.05, n=n)
        m.rod([(0.95, 1.1, 0), (0.85, 1.85, 0)], 0.035, TRIM, seg=6)
        m.rod([(0.85, 1.85, -0.38), (0.85, 1.85, 0.38)], 0.04, TRIM, seg=6)
        m.box(1.48, 0.95, -0.2, 0.16, 0.5, 0.4, Y.but(layer="clean", r=0.4), b=0.05, n=n)
    else:
        m.box(1.3, 1.62, -0.72, 0.05, 0.85, 1.44, GLASS, n=0)
    with m.at(1.6, 1.2, 0, rz=-math.pi / 2):
        m.cyl(0, 0, 0, 0.2, 0.08, HEAD, seg=(18, 8, 5)[q], n=1)
    for s in (-1, 1):
        m.box(-1.6, 0.95, s * 0.6 - 0.1, 0.08, 0.22, 0.2, TAIL, b=0.02, n=min(n, 1))
    if q == 2:
        for x, z in ((-0.95, 0.72), (-0.95, -0.72), (1.2, 0)):
            wheel(m, q, 0.42, 0.24, x, z or 0.001)
    else:
        m.wheels = {"r": 0.42, "at": [[-0.95, 0.74], [-0.95, -0.74], [1.22, 0.04]]}


def tram(m, q):
    """Two joined cars on rails, a wire above."""
    n = 3 if q == 0 else 1 if q == 1 else 0
    b = 0.22 if q == 0 else 0.14 if q == 1 else 0
    for i, x0 in enumerate((-9.0, 0.35)):
        w = 8.65
        m.box(x0, 0.45, -1.5, w, 1.65, 3.0, COAT, b=b, n=n)
        m.box(x0 + 0.03, 1.8, -1.47, w - 0.06, 2.5, 2.94, CREAM, b=b, n=n)
        _panes(m, x0 + 0.4, x0 + w - 0.4, 2.1, 3.5, 1.48, 6, q)
        for s in (-1, 1):
            if q < 2:
                m.box(x0 + 3.3, 0.6, s * 1.49 - 0.03, 1.5, 2.9, 0.07, GLASS, b=0.03, n=1)
        m.box(x0 + 1.2, 0.12, -1.1, 1.9, 0.5, 2.2, TRIM, b=0.05, n=0)
        m.box(x0 + w - 3.1, 0.12, -1.1, 1.9, 0.5, 2.2, TRIM, b=0.05, n=0)
        if q < 2:
            m.box(x0 + 2.4, 4.25, -0.9, 3.6, 0.35, 1.8, WHITEISH, b=0.1, n=1)
    m.box(-0.45, 0.8, -1.25, 0.9, 3.2, 2.5, TRIM.but(layer="rubber"), b=0.04, n=0)
    for e in (-1, 1):
        m.box(e * 9.0 - 0.04, 2.0, -1.25, 0.08, 1.6, 2.5, GLASS, b=0.03, n=min(n, 1))
        m.box(e * 9.0 - 0.04, 3.72, -0.8, 0.1, 0.36, 1.6, Tone(0xffb648, "clean", 0.4, g=0.9), b=0.02, n=min(n, 1))
    lights(m, -9.0, 9.0, 1.05, 1.1, 1.05, q, 0.17, box=True)
    if q < 2:
        for a, bb in (((-3.6, 4.6), (-4.9, 5.5)), ((-4.9, 5.5), (-3.9, 6.5))):
            for z in (-0.5, 0.5):
                m.rod([(a[0], a[1], z), (bb[0], bb[1], z)], 0.04, STEELY, seg=5)
        m.rod([(-3.9, 6.52, -0.95), (-3.9, 6.52, 0.95)], 0.05, STEELY, seg=5)
    m.wheels = {"r": 0.42, "at": []}


KINDS = {f.__name__: f for f in (hatch, saloon, jeep, van, lorry, bus, auto, tram)}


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
                if not w["at"]:
                    continue
                # One wheel, shaded in its arch: built at the first place, then hung from its own middle.
                m2 = kit.Model(9)
                m2.pivots["body"] = np.array([x, w["r"], 0])
                wheel(_Shift(m2, x), q, w["r"], 0.42 * (w["r"] / 0.64) ** 0.7 * (0.62 if name == "auto" else 1), 0, 0.0001)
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
