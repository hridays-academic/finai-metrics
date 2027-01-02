"""
Your nine buildings. Each stands where phase 28's did (front near z = 1 to 3), with the same size and plan.
blender -b -P models/heroes.py -- <raw out> <name> [draft] [lean] [style=blossom]
Close: <name>.glb with two baked light pictures. lean: <name>-lean.glb, fewer corners, shade in the corners.
"""
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import kit  # noqa: E402
from kit import TAU, Tone, rect, spline  # noqa: E402
from parts import *  # noqa: E402,F403
import parts as T  # noqa: E402
from plants import DEEP, FLOWERS, GREEN, bush, clump, tuft  # noqa: E402


class Game(kit.Model):
    """The big ones, seen from further away: nothing visible is lost, but small things have fewer corners."""
    thrift = True
    tiny = 0.13  # below this, no rounded edges

    def box(s, x, y, z, w, h, d, tone, b=0.045, n=1, cut=0.0, skip="", rows=()):
        small = sorted((w, h, d))[1] < s.tiny
        super().box(x, y, z, w, h, d, tone, b=0 if small else b, n=0 if small else min(n, 1), cut=cut, skip=skip, rows=rows)

    def lathe(s, prof, tone, r=0.04, n=2, seg=24, smooth=None, a0=0.0, a1=TAU, bump=None, lining=False):
        big = max(p[0] for p in (prof if smooth is None else smooth)) > 0.6
        super().lathe(prof, tone, r=r, n=n if big else 1, seg=seg if big or seg <= 6 else max(6, int(seg * 0.6)), smooth=smooth, a0=a0, a1=a1, bump=bump, lining=lining)

    def ball(s, cx, cy, cz, r, tone, sy=1.0, sz=1.0, sx=1.0, seg=20, rings=12):
        k = 1 if r > 0.3 else 0.6
        super().ball(cx, cy, cz, r, tone, sy=sy, sz=sz, sx=sx, seg=max(6, int(seg * k)), rings=max(4, int(rings * k)))

    def rod(s, path, r, tone, seg=8, scale=None, closed=False, caps=True):
        super().rod(path, r, tone, seg=min(seg, 4 if r < 0.03 else 6 if r < 0.06 else 8 if r < 0.12 else 12), scale=scale, closed=closed, caps=caps)

    def slab(s, outline, z0, depth, tone, holes=(), b=0.04, r=0.05, n=3, bn=2, back=True, cut=0.0, hr=None):
        super().slab(outline, z0, depth, tone, holes=holes, b=b, r=r, n=min(n, 2), bn=1, back=back, cut=cut, hr=hr)

    def sheet(s, fn, nu, nv, tone, double=0.0, C=None, edges="abcd"):
        super().sheet(fn, nu if nu < 12 else int(nu * 0.7), nv if nv < 6 else int(nv * 0.6), tone, double=double, C=C, edges=edges)

    def stud(s, x, y, z, tone, r=0.3, h=0.17, seg=16):
        super().stud(x, y, z, tone, r=r, h=h, seg=10)


class Lean(kit.Model):
    """The same model with fewer corners."""
    lean = True

    def box(s, x, y, z, w, h, d, tone, b=0.045, n=1, cut=0.0, skip="", rows=()):
        super().box(x, y, z, w, h, d, tone, b=0, n=0, cut=0, skip=skip)

    def lathe(s, prof, tone, r=0.04, n=2, seg=24, smooth=None, a0=0.0, a1=TAU, bump=None, lining=False):
        if seg != 4 and seg != 6:
            seg = max(6, int(seg * 0.36))
        super().lathe(prof, tone, r=r, n=1, seg=seg, smooth=smooth, a0=a0, a1=a1, bump=bump if seg > 30 else None, lining=lining)

    def ball(s, cx, cy, cz, r, tone, sy=1.0, sz=1.0, sx=1.0, seg=20, rings=12):
        if r < 0.06:
            return
        super().ball(cx, cy, cz, r, tone, sy=sy, sz=sz, sx=sx, seg=max(6, seg // 2), rings=max(4, rings // 2))

    def rod(s, path, r, tone, seg=8, scale=None, closed=False, caps=True):
        if r < 0.018 and scale is None:
            return
        super().rod(path, r, tone, seg=4 if seg < 10 else 6, scale=scale, closed=closed, caps=caps)

    def slab(s, outline, z0, depth, tone, holes=(), b=0.04, r=0.05, n=3, bn=2, back=True, cut=0.0, hr=None):
        super().slab(outline, z0, depth, tone, holes=holes, b=0.02, r=0.0, n=1, bn=1, back=back, cut=0)

    def sheet(s, fn, nu, nv, tone, double=0.0, C=None, edges="abcd"):
        super().sheet(fn, max(1, nu // 2), max(1, nv // 2), tone, double=double, C=C, edges=edges)

    def stud(s, *a, **k):
        pass


# ---------- 0: the broken-down shed ----------

def shed(m):
    W, D = 9.0, 6.6
    x0, x1, z1 = -W / 2, W / 2, 1.6
    z0 = z1 - D
    r = m.rng
    rise = 0.213
    roof = lambda z: 4.86 + (z1 + 0.85 - z) * rise
    old = lambda i: Tone(OLDS[i % 5], "wood", 0.85)
    oldh = lambda i: Tone(OLDS[i % 5], "wood", 0.85, turn=True)
    # Trodden earth, and the weeds that come through it.
    with m.into("yard"):
        def earth(u, v):
            a = v * TAU
            R = u * (4.6 + 0.55 * np.sin(a * 3 + 1) + 0.35 * np.sin(a * 7))
            return np.stack([0.4 + np.cos(-a) * R * 1.15, 0.03 + 0.05 * (1 - u ** 3) + 0.012 * wob(np.cos(a) * R * 2, np.sin(a) * R * 2), z1 + 1.3 + np.sin(-a) * R * 0.62], -1)
        m.sheet(earth, 10, 44, Tone(0x7d5c3e, "gravel", 1.0))
        for i in range(16):
            a = r.random() * TAU
            q = 0.4 + r.random() * 3.4
            m.ball(0.4 + math.cos(a) * q, 0.06, z1 + 1.9 + math.sin(a) * q * 0.5, 0.05 + r.random() * 0.07, Tone(0xb9b2a4, "concrete", 0.9), sy=0.6, seg=8, rings=5)
    # It stands on old bricks and a rotten sill.
    for x in (x0 + 0.2, -1.7, 1.4, x1 - 1.15):
        for k in range(2):
            m.box(x + 0.05 * k, 0.21 * k, z1 - 0.72 + 0.04 * k, 0.98, 0.2, 0.66, Tone([0xb5553a, 0xa24a33][k], "brick", 0.9), b=0.025)
        m.box(x, 0, z0 + 0.1, 0.98, 0.4, 0.66, Tone(0xa24a33, "brick", 0.9), b=0.025)
    m.box(x0 - 0.12, 0.4, z1 - 0.62, W + 0.24, 0.27, 0.6, DARKH, b=0.04)
    m.box(x0 - 0.12, 0.4, z0, 0.5, 0.27, D - 0.6, DARKW, b=0.04)
    m.box(x1 - 0.38, 0.4, z0, 0.5, 0.27, D - 0.6, DARKW, b=0.04)
    # The front: upright planks, each its own width and lean. One is missing, and you can see in.
    x, i = x0 + 0.05, 0
    front = z1 - 0.05
    while x < x1 - 0.2:
        w = min(0.66 + ((i * 53) % 5) * 0.07, x1 - 0.05 - x)
        mid = x + w / 2
        lean = ((i * 37) % 7 - 3) * 0.0045
        if i == 1:
            board(m, x, 2.75, front, w, 1.95, 0.13, old(i), 0.02, 0.0)  # snapped off half way
        elif 2.0 < mid < 3.55:
            board(m, x, 0.6, front, w, 1.5, 0.13, old(i), lean * 0.4)
            board(m, x, 3.72, front, w, 1.05, 0.13, old(i), lean * 0.4)
        elif not -1.3 < mid < 1.15:
            board(m, x, 0.6, front, w, 4.25, 0.13, old(i), lean, 0.1)
        if not -1.3 < mid < 1.15:
            for ny in (0.85, 4.45):
                for dx in (0.16, w - 0.16):
                    nail(m, x + dx, ny + r.random() * 0.06, front + 0.005, 0.03, Tone(0x5c4a40, "clean", 0.6, 0.5))
        x += w
        i += 1
    # Corner posts and the frame of the door.
    for px in (x0 - 0.1, x1 - 0.3):
        m.box(px, 0.35, z1 - 0.4, 0.4, 4.6, 0.42, DARKW, b=0.05)
    for px in (-1.36, 1.12):
        m.box(px, 0.66, z1 - 0.22, 0.22, 3.55, 0.34, DARKW, b=0.03)
    m.box(-1.42, 4.12, z1 - 0.22, 2.84, 0.26, 0.38, DARKH, b=0.03)
    # Sides and back: planks that follow the slope.
    for sg in (1, -1):
        with m.at(x1 if sg > 0 else x0, 0, z1 if sg > 0 else z0, ry=math.pi / 2 * sg):
            q, j = 0.42, 0
            while q < D - 0.02:
                w = min(0.62 + ((j * 31) % 5) * 0.06, D - q)
                z = (z1 - q - w) if sg > 0 else (z0 + q + w)
                board(m, q, 0.62, 0, w, roof(max(z, z1 - D)) - 0.62 - 0.42, 0.13, old(j + 2), ((j * 17) % 5 - 2) * 0.004, 0.05)
                for ny in (0.9, 4.2):
                    nail(m, q + w / 2, ny, 0.005, 0.03, Tone(0x5c4a40, "clean", 0.6, 0.5))
                q += w
                j += 1
    with m.at(0, 0, z0, ry=math.pi):
        for j in range(12):
            board(m, x0 + 0.05 + j * 0.742, 0.62, 0, 0.74, roof(z0) - 1.0, 0.13, old(j), ((j * 13) % 5 - 2) * 0.004, 0.06)
    # Inside: a floor, a workbench with tools, a shelf of jars, one bulb on a wire.
    m.box(x0 + 0.1, 0.62, z0 + 0.1, W - 0.2, 0.06, D - 0.4, OAKH, b=0.01)
    m.box(x0 + 0.2, 1.75, z0 + 0.5, 4.4, 0.12, 1.5, PINEH, b=0.03)
    for lx in (x0 + 0.4, -0.4):
        m.box(lx, 0.66, z0 + 0.7, 0.16, 1.1, 0.16, DARKW, b=0.02)
    for q, c in enumerate((0xd8432f, 0xf0c040, 0x3f8fd0)):
        m.cyl(x0 + 0.8 + q * 0.62, 1.87, z0 + 1.1, 0.2, 0.44, Tone(c, "clean", 0.4), seg=14)
    m.box(1.4, 2.6, z0 + 0.16, 2.6, 0.09, 0.6, PINEH, b=0.02)
    for q in range(5):
        jar(m, 1.65 + q * 0.5, 2.69, z0 + 0.45, 0.17, 0.42, (0xd98a3c, 0xb8c65a, 0xa04a3a)[q % 3])
    m.rod([(0.6, roof(-1.4) - 0.2, -1.4), (0.6, 3.95, -1.4)], 0.014, IRON, seg=5)
    m.bulb(0.6, 3.8, -1.4, 0.13, 900)
    sack(m, 2.9, -0.6, 0.95, 0.68)
    # The window: a cracked pane in a tired frame (what the third question mends is further down).
    for (a, b, w, h, t) in ((1.96, 2.06, 1.62, 0.15, oldh(1)), (1.96, 3.58, 1.62, 0.15, oldh(3)), (1.96, 2.2, 0.15, 1.4, old(0)), (3.43, 2.2, 0.15, 1.4, old(4))):
        m.box(a, b, z1 - 0.12, w, h, 0.18, t, b=0.02)
    m.box(1.82, 1.94, z1 - 0.1, 1.9, 0.13, 0.36, oldh(2), b=0.03)
    m.box(2.1, 2.2, z1 - 0.06, 1.34, 1.39, 0.02, GLASS, b=0.003)
    # The roof: rafters, three bent sheets of tin, a brick and a tyre to hold them down.
    for q in range(6):
        rx = x0 + 0.12 + q * 1.72
        m.sweep([(rx, roof(z) - 0.17, z) for z in (z1 + 0.62, z0 - 0.3)], [(-0.09, -0.13), (0.09, -0.13), (0.09, 0.13), (-0.09, 0.13)], DARKW, smooth=False)
    for z in (z1 + 0.3, -1.6, z0 + 0.3):
        m.sweep([(x0 - 0.35, roof(z) - 0.0, z), (x1 + 0.35, roof(z) - 0.0, z)], [(-0.07, -0.05), (0.07, -0.05), (0.07, 0.05), (-0.07, 0.05)], OAKH, smooth=False)
    long = D + 1.75
    corrugated(m, x0 - 0.62, 3.6, z1 + 0.85, long, roof, dy=0.1, lean=0.008, seed=0.3, much=0.3)
    corrugated(m, x0 + 2.75, 3.5, z1 + 0.78, long, roof, dy=0.17, lean=-0.012, seed=2.1, much=0.22, tin=0x8d979f)
    corrugated(m, x0 + 6.0, 3.65, z1 + 0.88, long, roof, dy=0.1, lean=0.01, seed=4.4, much=0.36)
    corrugated(m, x0 + 4.3, 1.8, z1 + 0.72, 2.7, roof, dy=0.28, lean=-0.07, seed=6.0, much=0.95)
    with m.at(x0 + 7.4, roof(-1.9) + 0.24, -1.9, ry=0.3, rx=rise):
        m.box(-0.5, 0, -0.26, 1.0, 0.36, 0.52, Tone(0xb5553a, "brick", 0.9), b=0.03)
        for q in (-0.28, 0, 0.28):
            m.cyl(q, 0.345, 0, 0.09, 0.02, Tone(0x6e3325, "clean", 0.9), b=0.004, seg=10, n=1)
    with m.at(x0 + 2.3, roof(-1.5) + 0.3, -1.5, rx=rise):
        m.torus(0, 0.05, 0, 0.5, 0.17, RUBBER, seg=30, tube=10)
        for q in range(26):
            a = q / 26 * TAU
            with m.at(math.cos(a) * 0.665, 0.05, math.sin(a) * 0.665, ry=-a):
                m.box(-0.012, -0.12, -0.045, 0.03, 0.24, 0.09, RUBBER, b=0.01)
    # A gutter tied up with wire, and its pipe into the barrel.
    a = np.linspace(math.pi, TAU, 9)
    out, in_ = [(math.cos(v) * 0.15, math.sin(v) * 0.13) for v in a], [(math.cos(v) * 0.115, math.sin(v) * 0.095) for v in a[::-1]]
    sec = out + [out[-1], in_[0]] + in_ + [in_[-1], out[0]]  # (the doubled points are the two rims)
    gz, gy = z1 + 1.0, roof(z1 + 0.85) - 0.0
    rust = Tone(0xa0583a, "concrete", 0.7, 0.2)
    m.sweep([(x1 + 0.5, gy + 0.05, gz), (0.2, gy, gz), (x0 - 0.9, gy - 0.1, gz)], sec, rust, sn=np.array([(math.cos(v), math.sin(v)) for v in a] + [(0, 1)] * 2 + [(-math.cos(v), -math.sin(v)) for v in a[::-1]] + [(0, 1)] * 2), fixed=True)
    for q in range(5):
        gx = x0 + 0.1 + q * 2.1
        m.rod([(gx, gy + 0.2, gz - 0.32), (gx, gy + 0.03, gz + 0.17), (gx, gy - 0.14, gz + 0.03), (gx, gy - 0.05, gz - 0.2)], 0.018, IRON, seg=5)
    m.rod(spline([(x0 - 0.82, gy - 0.16, gz), (x0 - 0.86, gy - 0.6, gz - 0.1), (x0 - 1.0, 3.4, z1 - 0.2), (x0 - 1.06, 2.2, z1 - 0.5)], 5), 0.085, rust, seg=10)
    barrel(m, x0 - 1.1, z1 - 0.6, 1.0, water=True)
    # The long side: notices, a shelf of tins, a saw, firewood.
    with m.at(x1 + 0.0, 0, z1, ry=math.pi / 2):
        paper(m, 0.8, 2.0, 0.02, 1.15, 1.5, 0)
        paper(m, 2.15, 2.35, 0.02, 0.9, 1.15, 1)
        m.box(D - 2.6, 2.7, 0.0, 1.95, 0.09, 0.46, PINEH, b=0.02)
        for q in (D - 2.4, D - 0.95):
            m.slab([(0, 0), (0.36, 0.32), (0.36, 0.38), (0, 0.38)], 0, 0.06, DARKW, b=0.01, r=0.02, n=1) if False else m.rod([(q, 2.35, 0.02), (q, 2.68, 0.36)], 0.028, IRON, seg=6)
        for q in range(4):
            m.cyl(D - 2.35 + q * 0.43, 2.79, 0.24, 0.15, 0.38, Tone((0xd8432f, 0x2f7fe6, 0xf0c040, 0x9aa3ad)[q], "clean", 0.4), seg=16)
            m.cyl(D - 2.35 + q * 0.43, 3.16, 0.24, 0.16, 0.03, STEEL, b=0.008, seg=16, n=1)
        for row in range(3):
            for q in range(6 - row):
                lx, ly = D - 2.95 + q * 0.43 + row * 0.215, 0.24 + row * 0.37
                log(m, (lx, ly, 0.06), (lx + (r.random() - 0.5) * 0.06, ly, 1.0 + r.random() * 0.16), 0.2)
        # The saw hangs from a nail.
        with m.at(1.15, 4.05, 0.05, rz=-1.1):
            teeth = [(0.05 + q * 0.09, -0.02 - 0.045 * (q % 2)) for q in range(14)]
            m.slab(teeth + [(1.3, 0.16), (0.0, 0.36)], 0, 0.02, STEEL, b=0.004, r=0.0, n=1)
            m.slab(rect(-0.34, -0.04, 0.06, 0.4), -0.02, 0.07, OAK, holes=[rect(-0.24, 0.08, -0.06, 0.28)], b=0.015, r=0.06, n=2)
    # Bits and pieces.
    crate(m, x1 + 0.5, 0.02, z1 - 1.8, 1.7, 1.2, 1.5, Tone(0xb98a54, "wood", 0.7))
    for q in range(3):
        log(m, (x1 + 0.75 + q * 0.5, 0.35, z1 - 1.65), (x1 + 0.8 + q * 0.5, 0.95, z1 - 0.45), 0.16)
    bucket(m, x1 + 1.0, z1 + 0.42, 1.0, Tone(0xa8603c, "concrete", 0.6, 0.3))
    with m.at(x0 + 0.42, 0, z1 + 1.0, rx=-0.2, rz=0.07):  # a broom against the wall
        m.rod([(0, 0.62, 0), (0, 4.2, 0)], 0.055, PINE, seg=10)
        m.box(-0.4, 0.52, -0.14, 0.8, 0.2, 0.28, OAKH, b=0.04)
        for q in range(26):
            px, pz = -0.36 + (q % 13) * 0.06, -0.07 + 0.14 * (q // 13)
            m.rod([(px, 0.54, pz), (px * 1.12 + (r.random() - 0.5) * 0.05, 0.03, pz * 1.5 + (r.random() - 0.5) * 0.05)], 0.028, Tone([0xd9b25a, 0xc79f4a, 0xe2c070][q % 3], "clean", 0.95), seg=5)
    # The lamp over the door swings a little on its hook.
    m.box(1.7, 4.02, z1 - 0.02, 0.2, 0.5, 0.06, IRON, b=0.015)
    m.rod(spline([(1.8, 4.3, z1 + 0.02), (1.8, 4.46, z1 + 0.35), (1.8, 4.42, z1 + 0.72), (1.8, 4.34, z1 + 0.75)], 5), 0.03, IRON, seg=8)
    hanging_lantern(m, 1.8, 4.32, z1 + 0.75, r=0.19, h=0.42, power=90, node="sway", chain=0.1)
    # A pinwheel somebody left on the fence post.
    m.rod([(x1 + 2.2, 0, z1 - 1.0), (x1 + 2.2, 2.5, z1 - 1.0)], 0.05, OAK, seg=8)
    with m.at(x1 + 2.2, 2.42, z1 - 0.9):
        with m.into("spinz"):
            for q in range(4):
                with m.at(rz=q * TAU / 4):
                    def vane(u, v):
                        return np.stack([0.62 * u, 0.36 * v * (1 - u * 0.4) + 0.02, 0.05 + 0.2 * v * (1 - u)], -1)
                    m.sheet(vane, 4, 4, Tone([0xe2483a, 0xfdf3dc][q % 2], "clean", 0.5), double=0.012)
            m.ball(0, 0, 0.08, 0.07, BRASS, seg=10, rings=7)
    # The door, on its hinges.
    with m.at(-1.12, 0.66, z1 - 0.02):
        with m.into("door"):
            for b in range(4):
                board(m, b * 0.55 + 0.01, 0.02 + (b % 2) * 0.05, 0.05, 0.54, 3.36 - (b % 2) * 0.08, 0.12, old(b * 2 + 1), (b - 1.5) * 0.003, 0.05)
            for y in (0.42, 2.5):
                m.box(0.04, y, 0.05, 2.12, 0.3, 0.07, DARKH, b=0.02)
                for q in range(4):
                    for dy in (0.08, 0.22):
                        nail(m, 0.28 + q * 0.55, y + dy, 0.13, 0.03, IRON)
                m.box(-0.12, y + 0.08, 0.115, 0.8, 0.12, 0.03, Tone(0x7c4630, "concrete", 0.7, 0.3), b=0.01)
            with m.at(1.1, 1.62, 0.05, rz=0.76):
                m.box(-1.22, -0.14, 0, 2.44, 0.28, 0.068, DARKH, b=0.02)
            m.rod([(1.98, 1.5, 0.05), (1.98, 1.52, 0.17), (1.98, 1.86, 0.17), (1.98, 1.88, 0.05)], 0.03, IRON, seg=6)
    # The sign, hanging crooked from two wires (any answer to the first question straightens it).
    sx, sy, sz, sw, sh = -0.5, 4.55, z1 + 1.0, 4.6, 1.35
    with m.at(sx, sy, sz):
        with m.into("crooked"):
            m.box(-sw / 2 - 0.12, -0.1, -0.2, sw + 0.24, sh + 0.2, 0.12, DARKH, b=0.04)
            for b in range(3):
                m.box(-sw / 2, b * sh / 3 + 0.015, -0.09, sw, sh / 3 - 0.03, 0.09, Tone([0xefe8d6, 0xe4dcc8, 0xf1ead9][b], "wood", 0.8, turn=True), b=0.02)
            for q in (-1.7, 1.7):
                m.rod([(q, sh, -0.12), (q * 0.9, sh + 0.72, -0.34)], 0.02, IRON, seg=5)
                nail(m, q, sh - 0.12, 0.01, 0.05, IRON)
    m.mark("sign", sx, sy, sz, w=sw, h=sh)
    # What each question mends. New wood is pale and new tin is bright, so each mend can be seen.
    new = Tone(0xe6b06a, "wood", 0.6)
    newh = new.but(turn=True)
    with m.into("bad0"):
        corrugated(m, x0 + 0.4, 1.5, z1 - 1.2, 1.9, roof, dy=0.22, seed=9, much=1.2, lean=0.05)
    with m.into("good0"):
        corrugated(m, x0 + 0.2, 2.3, z1 - 0.8, 2.9, roof, dy=0.24, much=-3, tin=0xe3eaf0, bend=0.0, tone=Tone(0xffffff, "clean", 0.25, 0.75))
        for nx in (0.35, 1.25, 2.2):
            for nz in (1.0, 3.45):
                m.ball(x0 + 0.2 + nx, roof(z1 - nz) + 0.32, z1 - nz, 0.065, BRASS, seg=10, rings=6, sy=0.6)
    with m.into("good1"):
        board(m, x0 + 0.66, 0.6, z1 - 0.02, 0.86, 4.2, 0.13, new)
        for y in (0.9, 2.6, 4.4):
            for dx in (0.85, 1.32):
                nail(m, x0 + dx, y, z1 - 0.012, 0.04)
    with m.into("bad2"):
        for a, b in (((2.2, 2.4), (2.86, 3.02)), ((2.86, 3.02), (3.25, 2.6)), ((2.86, 3.02), (3.05, 3.5)), ((2.55, 2.75), (2.3, 3.2))):
            m.rod([(a[0], a[1], z1 - 0.035), (b[0], b[1], z1 - 0.035)], 0.014, WHITE, seg=4)
        with m.at(2.75, 2.85, z1 + 0.08, rz=0.5):
            m.box(-1.2, -0.17, 0, 2.4, 0.34, 0.1, oldh(0), b=0.025)
            for q in (-1.0, 1.0):
                nail(m, q, 0.05, 0.105, 0.04, IRON)
                nail(m, q * 0.94, -0.08, 0.105, 0.04, IRON)
    with m.into("good2"):
        for (a, b, w, h) in ((1.94, 2.06, 1.66, 0.16), (1.94, 3.56, 1.66, 0.16), (1.94, 2.06, 0.16, 1.66), (3.44, 2.06, 0.16, 1.66), (2.7, 2.1, 0.09, 1.58), (2.0, 2.84, 1.54, 0.09)):
            m.box(a, b, z1 + 0.02, w, h, 0.12, WHITE, b=0.02)
        pot(m, 2.35, 2.07, z1 + 0.2, 0.17, 0.3)
        bush(m, 2.35, 2.56, z1 + 0.2, 0.24, GREEN, 60, 0.13, [0xf2587a, 0xfdf7ee], 5)
    with m.at(-1.12, 0.66, z1 - 0.02):
        with m.into("good3", parent="door"):
            board(m, 0.56, 0.04, 0.075, 0.55, 3.4, 0.1, new)
            for y in (0.5, 2.58):
                m.box(-0.1, y, 0.16, 1.0, 0.13, 0.035, BRASS, b=0.012)
                for q in (0.1, 0.45, 0.8):
                    nail(m, -0.1 + q, y + 0.065, 0.2, 0.03, IRON)
            m.ball(1.97, 1.7, 0.24, 0.1, BRASS, seg=16, rings=10)
            m.cyl(1.97, 1.6, 0.14, 0.05, 0.02, BRASS, seg=8)
    with m.into("bad4"):
        for wx, wz, q in ((x0 - 0.4, z1 + 0.5, 2.2), (x0 + 2.0, z1 + 0.35, 1.6), (x1 - 0.8, z1 + 0.4, 2.0), (x1 + 0.45, z1 - 3, 2.6), (x0 - 0.5, z1 - 3.4, 2.8), (x1 + 2.6, z1 - 0.6, 1.8), (-2.4, z1 + 2.8, 1.4), (3.1, z1 + 3.0, 1.4)):
            tuft(m, wx, wz, q, n=22)
            tuft(m, wx + 0.25, wz + 0.1, q * 0.7, n=12)
    with m.into("good4"):
        for px, pz, q in ((0.1, z1 + 1.3, 0.62), (0.45, z1 + 2.7, 0.56), (0.1, z1 + 4.0, 0.6)):
            with m.at(px, 0.02, pz, ry=q * 7):
                m.slab([(math.cos(a) * q * (1 + 0.07 * math.sin(a * 3 + q * 9)), math.sin(a) * q * 0.88) for a in np.linspace(0, TAU, 9)[:-1]], 0, 0.12, STONE, b=0.03, r=0.12, n=2) if False else m.lathe([(0, 0.08), (0, 0.13), (q * 0.96, 0.13), (q, 0.08), (q, 0.0)][::-1], STONE, r=0.03, seg=9)
        planter(m, x1 - 2.2, z1 + 0.75, 1.8, 0.72, 0.55, PINEH)
    m.mark("door", 0, 0, z1 + 0.6)
    m.mark("roof", 1.6, 5.9, -1.6)


HEROES = {"shed": (shed, 41)}
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "heroes2.py")):
    from heroes2 import MORE  # noqa: E402
    HEROES.update(MORE)
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "heroes3.py")):
    from heroes3 import MORE as THIRD  # noqa: E402
    HEROES.update(THIRD)
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "heroes4.py")):
    from heroes4 import MORE as FOURTH  # noqa: E402
    HEROES.update(FOURTH)
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "supercars.py")):
    from supercars import MORE as CARS  # noqa: E402
    HEROES.update(CARS)
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "upgrades.py")):
    from upgrades import MORE as UPS  # noqa: E402
    HEROES.update(UPS)


STYLES = {}
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "heroes_blossom.py")):
    from heroes_blossom import WA  # noqa: E402
    STYLES["blossom"] = WA
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "heroes_moon.py")):
    from heroes_moon import WA as MOON  # noqa: E402
    from upgrades_moon import MORE as MOONUPS  # noqa: E402
    STYLES["moon"] = {**MOON, **MOONUPS}


def export(out, name, draft=False, lean=False, style=""):
    t0 = time.time()
    say = lambda *a: print("==", *a, f"{time.time() - t0:.0f}s", flush=True)
    fn, seed = (STYLES[style] if style else HEROES)[name]
    kit.fresh()
    m = (Lean if lean else Game if name in THRIFT else kit.Model)(seed)
    if name not in ("supercars", "upgrades"):
        m.nodes.setdefault("body", [])
    fn(m)
    made = m.objects(name)
    # Pieces that hang from another piece move with it.
    for k, up in m.parents.items():
        c, p = made[k].parent, made[up].parent
        c.location = c.location - p.location
        c.parent = p
    kit.lights(m)
    say(name, {k: len(o.data.polygons) for k, o in made.items()})
    bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, -0.02))
    plain = bpy.context.object
    plain.data.materials.append(bpy.data.materials.new("plain"))
    plain.data.materials[0].diffuse_color = (0.25, 0.3, 0.16, 1)
    # What replaces something else is shaded while the other is away.
    goods = [o for k, o in made.items() if k.startswith("good")]
    rest = [o for k, o in made.items() if not k.startswith("good") and (lean or k != "body")]
    n = 16 if draft else 64
    # (Four cars made on one spot would shade each other: they stand apart meanwhile.)
    cars = [made[k].parent for k in made if name == "supercars" and k not in m.parents]
    for i, c in enumerate(cars):
        c.location.x += 40 * i
    kit.shade_corners(rest + goods, n)
    for i, c in enumerate(cars):
        c.location.x -= 40 * i
    say("corners")
    if not lean and "body" in made:
        for o in goods:
            o.hide_render = True
        size = 1024 if draft else SIZE.get(name, 2048)
        kit.light_map(made["body"], f"{out}/{name}", size, 20 if draft else 96, night=3, sharp=bool(style))
        kit.webp(f"{out}/{name}-day.npy", f"{out}/{name}-day.webp", 78 if style else 88)
        top = kit.webp(f"{out}/{name}-night.npy", f"{out}/{name}-night.webp", 88)
        json.dump({"max": top}, open(f"{out}/{name}.json", "w"))
        say("light")
    kit.save([o for o in made.values()], f"{out}/{name}{'-lean' if lean else ''}.glb")
    say("saved")


SIZE = {}
THRIFT = {"supercars", "upgrades", "shop", "store", "factory", "tower", "mansion", "spire", "skyline"}

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    export(a[0], a[1], "draft" in a, "lean" in a, next((q[6:] for q in a if q.startswith("style=")), ""))
