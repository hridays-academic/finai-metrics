"""
Everything small, and everything there is only one or two of: lamps, benches, stalls, the bandstand,
the windmill, bridges, boats, the railway. Three sizes each, for copying (town.py's way).
blender -b -P models/things.py -- <raw out> [draft] [only=lamp,bench]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import lamp as L  # noqa: E402
import plants as P  # noqa: E402
from arch import *  # noqa: E402,F403
from fronts import COPPER, CREAM, GREEN, NAVY, PLANK, RED, n_  # noqa: E402
from green import lump  # noqa: E402
from kit import TAU, Tone, rect  # noqa: E402

BOARD = Tone(0xb07a48, "wood", 0.6)
OLD = Tone(0x7a5a3c, "wood", 0.7)
CANVAS = Tone(0xf7efdf, "canvas", 0.85)
SOIL = Tone(0x6b4a32, "gravel", 0.95)
RAIL = Tone(0x8b8f96, "clean", 0.3, 0.9)
BRICKS = Tone(0xb8755a, "brick", 0.85)
FL = [0xf2587a, 0xffc93c, 0xfdf7ee, 0x9a6cff, 0xff8a3c]
G = lambda i: LEAFY.but(c=[0x4f8a35, 0x6aae3c, 0x5a9a3c][i % 3])
ROOM = Tone(0xffffff, "room", 0.1)


def lamp(s):
    """The studio's iron lamp."""
    if s.q == 0:
        L.build(s, 7.2)
        return
    h = 7.2
    I = Tone(0x233245, "clean", 0.42, 0.55)
    s.cyl(0, 0, 0, 0.55, 0.16, STONE, seg=8 if s.q == 1 else 5, n=1)
    s.cyl(0, 0.16, 0, 0.34, 1.3, I, top=0.24, seg=6 if s.q == 1 else 4, n=1)
    s.cyl(0, 1.4, 0, 0.13, h - 1.5, I, top=0.09, seg=6 if s.q == 1 else 3, n=1)
    if s.q == 1:
        s.rod([(-0.72, h - 1.05, 0), (0.72, h - 1.05, 0)], 0.045, I, seg=4)
        s.cyl(0, h - 0.2, 0, 0.2, 0.2, I, top=0.34, seg=6, n=1)
    s.cyl(0, h, 0, 0.3, 1.1, Tone(0xffe3b0, "clean", 0.3, g=1.0), top=0.5, seg=6 if s.q == 1 else 4, n=1)
    s.cyl(0, h + 1.1, 0, 0.62, 0.6, I, top=0.08, seg=6 if s.q == 1 else 4, n=1)


def roadlight(s):
    """A taller, plainer light for city streets; its arm reaches over the road (towards +z)."""
    T = Tone(0x3a424c, "clean", 0.4, 0.6)
    sg = (10, 6, 3)[s.q]
    s.cyl(0, 0, 0, 0.26, 0.9, T, seg=sg, n=1)
    s.cyl(0, 0.9, 0, 0.13, 7.0, T, top=0.09, seg=sg, n=1)
    s.rod([(0, 7.8, 0), (0, 8.25, 0.5), (0, 8.4, 2.0)] if s.q < 2 else [(0, 7.8, 0), (0, 8.4, 2.0)], 0.075, T, seg=max(3, sg - 2))
    s.box(-0.22, 8.28, 1.5, 0.44, 0.16, 1.1, T, b=0.04, n=n_(s))
    s.box(-0.16, 8.2, 1.6, 0.32, 0.09, 0.9, Tone(0xffe3b0, "clean", 0.3, g=1.0), n=0)


def bench(s):
    """Slats on cast iron, facing +z."""
    if s.q == 2:
        s.box(-1.4, 0.35, -0.35, 2.8, 0.12, 0.7, BOARD, n=0)
        s.box(-1.4, 0.45, -0.4, 2.8, 0.6, 0.1, BOARD, n=0)
        return
    n = n_(s)
    k = 4 if s.q == 0 else 2
    for i in range(k):
        w = 0.72 / k
        s.box(-1.4, 0.74, -0.3 + i * w, 2.8, 0.07, w - 0.04, BOARD, b=0.02, n=n)
    for i in range(3 if s.q == 0 else 1):
        with s.at(0, 0.98 + i * 0.2, -0.36 - i * 0.05, rx=-0.24):
            s.box(-1.4, 0, 0, 2.8, 0.15 if s.q == 0 else 0.55, 0.06, BOARD, b=0.02, n=n)
    for x in (-1.15, 1.15):
        if s.q == 0:
            s.rod([(x, 0.02, 0.45), (x, 0.4, 0.34), (x, 0.72, 0.42)], 0.05, IRON, seg=8)
            s.rod([(x, 0.02, -0.5), (x, 0.4, -0.3), (x, 0.72, -0.3), (x, 1.5, -0.5)], 0.05, IRON, seg=8)
            s.rod([(x, 0.72, 0.42), (x, 1.05, 0.44), (x, 1.12, 0.2), (x, 1.1, -0.36)], 0.045, IRON, seg=8)
            s.rod([(x, 0.7, -0.3), (x, 0.7, 0.42)], 0.045, IRON, seg=6)
        else:
            s.box(x - 0.05, 0, -0.45, 0.1, 1.4, 0.1, IRON, n=0)
            s.box(x - 0.05, 0, 0.35, 0.1, 0.75, 0.1, IRON, n=0)


def stall(s):
    """A market stall: a striped cover in the copy's own colour, crates of fruit. 3.8 wide."""
    n = n_(s)
    if s.q < 2:
        for x in (-1.75, 1.75):
            for z, h in ((-1.1, 3.0), (1.1, 2.55)):
                s.cyl(x, 0, z, 0.07, h, BOARD, seg=7 if s.q == 0 else 4, n=1)
    s.box(-1.75, 0, -0.5, 3.5, 0.95, 1.5, PLANK, b=0.03, n=n)
    s.box(-1.85, 0.95, -0.6, 3.7, 0.1, 1.7, BOARD, b=0.03, n=n)
    k = 6 if s.q < 2 else 2
    for i in range(k):
        a, b = -1.95 + i * 3.9 / k, -1.95 + (i + 1) * 3.9 / k
        t = Tone(0xffffff, "canvas", 1.0) if i % 2 == 0 else CANVAS
        s.quad((a, 2.5, 1.65), (b, 2.5, 1.65), (b, 3.25, -1.3), (a, 3.25, -1.3), t)
        s.quad((a, 2.22, 1.65), (b, 2.22, 1.65), (b, 2.5, 1.65), (a, 2.5, 1.65), t)
        s.quad((b, 2.47, 1.63), (a, 2.47, 1.63), (a, 3.22, -1.3), (b, 3.22, -1.3), Tone(0xb9ad98, "canvas", 0.9))
    cs = [0xe8542f, 0xf2b93a, 0x7dbb3c, 0xc7463a, 0xf08a3c]
    for i in range(5 if s.q < 2 else 1):
        x = -1.36 + i * 0.68
        if s.q == 2:
            s.box(-1.6, 1.05, -0.4, 3.2, 0.3, 1.2, Tone(0xe08a3a, "clean", 0.7), n=0)
            break
        s.box(x - 0.31, 1.05, -0.35, 0.62, 0.26, 1.2, PLANK, b=0.02, n=n)
        if s.q == 0:
            for a in range(3):
                for b in range(5):
                    s.ball(x - 0.19 + a * 0.19, 1.34 + 0.04 * ((a + b) % 2), -0.22 + b * 0.23, 0.115, Tone(cs[i], "clean", 0.5), seg=8, rings=5)
        else:
            s.box(x - 0.27, 1.25, -0.3, 0.54, 0.16, 1.1, Tone(cs[i], "clean", 0.6), b=0.06, n=0)


def bandstand(s):
    """Eight sides, thin iron posts, a copper roof with a gold ball."""
    sg = 8
    s.cyl(0, 0, 0, 3.6, 0.75, BRICKS, seg=sg, n=1)
    s.cyl(0, 0.75, 0, 3.8, 0.14, WHITE, seg=sg, n=1)
    s.box(-1.0, 0, 3.0, 2.0, 0.5, 0.9, STONE, b=0.04, n=n_(s))
    s.box(-1.0, 0, 3.6, 2.0, 0.25, 0.9, STONE, b=0.04, n=n_(s))
    p = [(math.cos(a) * 3.35, math.sin(a) * 3.35) for a in np.arange(8) / 8 * TAU]
    for i, (x, z) in enumerate(p):
        s.cyl(x, 0.85, z, 0.1, 3.0, WHITE, seg=8 if s.q == 0 else 4, n=1)
        x2, z2 = p[(i + 1) % 8]
        if s.q == 2 or i == 1:
            continue
        s.rod([(x, 1.75, z), (x2, 1.75, z2)], 0.05, NAVY, seg=5 if s.q == 0 else 3)
        s.rod([(x, 3.7, z), (x2, 3.7, z2)], 0.09, WHITE, seg=5 if s.q == 0 else 3)
        if s.q == 0:
            s.rod([(x, 1.05, z), (x2, 1.05, z2)], 0.04, NAVY, seg=5)
            for k in range(1, 6):
                t = k / 6
                a, b = x + (x2 - x) * t, z + (z2 - z) * t
                s.rod([(a, 1.05, b), (a, 1.75, b)], 0.025, NAVY, seg=4)
            for e in (0.12, 0.88):  # curls under the eaves
                a, b = x + (x2 - x) * e, z + (z2 - z) * e
                s.rod([(a, 3.65, b), (x if e < 0.5 else x2, 3.1, z if e < 0.5 else z2)], 0.03, WHITE, seg=4)
    s.cyl(0, 3.75, 0, 4.1, 0.2, WHITE, seg=sg, n=1)
    s.lathe([(4.15, 3.95), (2.6, 4.75), (1.3, 5.75), (0.5, 6.3), (0, 6.35)] if s.q < 2 else [(4.15, 3.95), (0, 6.2)], COPPER, r=0.02, n=1, seg=sg)
    if s.q < 2:
        s.rod([(0, 6.3, 0), (0, 7.2, 0)], 0.06, BRASS, seg=5)
        s.ball(0, 6.6, 0, 0.24, BRASS, seg=10, rings=7)


def swings(s):
    n = 8 if s.q == 0 else 4
    for x in (-2.6, 2.6):
        for z in (-1.2, 1.2):
            s.rod([(x, 0, z), (x * 0.95, 3.2, 0)], 0.09, RED, seg=n)
    s.rod([(-2.7, 3.2, 0), (2.7, 3.2, 0)], 0.1, RED, seg=n)
    if s.q == 2:
        return
    for i, x in enumerate((-1.25, 1.25)):
        sw = [0.35, -0.25][i]
        for d in (-0.32, 0.32):
            s.rod([(x + d, 3.15, 0), (x + d, 0.85, sw)], 0.02, STEEL, seg=4)
        s.box(x - 0.42, 0.78, sw - 0.17, 0.84, 0.08, 0.34, NAVY, b=0.02, n=n_(s))


def pond(s):
    """The stones round a pond, reeds and a few lilies; its water is separate (at y 0.16)."""
    k = (26, 16, 8)[s.q]
    for i in range(k):
        a = i / k * TAU
        r = 5.6 + 0.5 * math.sin(a * 3 + 1)
        w = TAU * r / k * 0.96
        with s.at(math.cos(a) * r, -0.05, math.sin(a) * r * 0.78, ry=-a + math.pi / 2 + 0.1 * math.sin(i * 7)):
            s.box(-w / 2, 0, -0.35, w, 0.3 + 0.1 * math.sin(i * 5), 0.7, STONE.but(c=[0xcfc6b2, 0xbdb5a4, 0xd8cfba][i % 3]), b=0.09 if s.q == 0 else 0, n=2 if s.q == 0 else 0)
    # The water: dark in the middle, lighter where it is shallow.
    ring = lambda k_, y: [(math.cos(i / k * TAU) * (5.6 + 0.5 * math.sin(i / k * TAU * 3 + 1)) * k_, y, math.sin(i / k * TAU) * (5.6 + 0.5 * math.sin(i / k * TAU * 3 + 1)) * 0.78 * k_) for i in range(k)]
    out, mid, hub = ring(0.98, 0.16), ring(0.62, 0.16), ring(0.01, 0.16)
    for i in range(k):
        j = (i + 1) % k
        s.quad(out[j], out[i], mid[i], mid[j], Tone(0x4fa3a0, "plain", 0.05, 0.1))
        s.quad(mid[j], mid[i], hub[i], hub[j], Tone(0x2f7f88, "plain", 0.05, 0.1))
    if s.q == 2:
        return
    for i, (x, z) in enumerate(((-3.6, -1.8), (-2.9, -2.5), (3.5, -1.9), (4.0, 0.4), (-4.2, 0.8))):
        for j in range(6 if s.q == 0 else 3):
            a = j * 1.9 + i
            s.rod([(x + math.cos(a) * 0.25, 0.05, z + math.sin(a) * 0.25), (x + math.cos(a) * 0.42, 1.3 + 0.3 * math.sin(a * 3), z + math.sin(a) * 0.4)], 0.035, G(j), seg=4)
            if j % 2 == 0 and s.q == 0:
                s.cyl(x + math.cos(a) * 0.42, 1.25 + 0.3 * math.sin(a * 3), z + math.sin(a) * 0.4, 0.06, 0.3, OLD, seg=6, n=1)
    for x, z in ((-1.2, 0.9), (0.4, 1.5), (1.6, -0.6)):
        s.cyl(x, 0.17, z, 0.48, 0.03, G(1), seg=10 if s.q == 0 else 6, n=1)
        s.ball(x + 0.1, 0.27, z, 0.15, Tone(0xffb7cc, "clean", 0.6), sy=0.7, seg=8, rings=5)


def bed(s):
    """Two units of flower bed."""
    s.box(-1, 0, -0.5, 2, 0.26, 1, SOIL, b=0.06, n=n_(s))
    if s.q == 0:
        for i in range(9):
            x, z = -0.86 + (i % 5) * 0.43, -0.24 + (i // 5) * 0.46 + 0.08 * math.sin(i * 3)
            P.bush(s, x, 0.42, z, 0.26, P.GREEN, 34, 0.17, [FL[i % 5], FL[(i + 2) % 5]], 5)
    else:
        for i in range(4 if s.q == 1 else 2):
            x = (i - 1.5) * 0.5 if s.q == 1 else (i - 0.5) * 1.0
            s.ball(x, 0.36, 0.12 * (-1) ** i, 0.3 if s.q == 1 else 0.5, G(i), sy=0.7, seg=6, rings=4)
            s.ball(x + 0.08, 0.52, 0.12 * (-1) ** i + 0.08, 0.16 if s.q == 1 else 0.24, Tone(FL[i % 5], "clean", 0.7), seg=5, rings=3)


def veg(s):
    """A bed of cabbages, 1.4 by 4."""
    s.box(-0.7, 0, -2, 1.4, 0.22, 4, SOIL, b=0.07, n=n_(s))
    for i in range(4 if s.q < 2 else 1):
        if s.q == 2:
            s.box(-0.45, 0.2, -1.8, 0.9, 0.35, 3.6, G(1), n=0)
            break
        z = -1.5 + i
        lump(s, (0, 0.46, z), 0.4, P.GREEN if i % 2 else P.LIME, 0.75, *((10, 6) if s.q == 0 else (6, 4)))
        if s.q == 0:
            P.clump(s, (0, 0.42, z), 0.46, 26, 0.42, P.LIME if i % 2 else P.GREEN, sy=0.7, inner=0.85, long=1.1)


def pump(s):
    """A hand pump on a stone slab, a bucket under it."""
    n = n_(s)
    I = Tone(0x2358b8, "clean", 0.4, 0.2)
    s.box(-1.5, 0, -1.3, 3, 0.2, 2.6, STONE, b=0.05, n=n)
    if s.q == 2:
        s.box(-0.25, 0.2, -0.25, 0.5, 2.3, 0.5, I, n=0)
        return
    s.lathe([(0.36, 0.2), (0.36, 0.34), (0.24, 0.44), (0.22, 1.75), (0.3, 1.85), (0.3, 2.05), (0.2, 2.2), (0, 2.34)], I, r=0.03, n=2 if s.q == 0 else 1, seg=16 if s.q == 0 else 7)
    s.rod([(0, 1.55, 0), (-0.55, 1.6, 0.15), (-0.8, 1.42, 0.22), (-0.8, 1.2, 0.22)], 0.1, I, seg=10 if s.q == 0 else 5)
    s.rod([(-0.3, 2.35, -0.05), (0.2, 2.4, 0), (1.05, 1.75, 0.05), (1.25, 1.1, 0.05)], 0.055, IRON, seg=8 if s.q == 0 else 4)
    s.ball(0, 2.36, 0, 0.12, BRASS, seg=10, rings=7)
    with s.at(-0.8, 0, 0.22):
        s.lathe([(0.3, 0.2), (0.42, 0.78), (0.45, 0.8), (0.4, 0.8), (0.29, 0.3), (0, 0.3)], STEEL, r=0.015, n=1, seg=18 if s.q == 0 else 8)
        s.cyl(0, 0.6, 0, 0.37, 0.02, Tone(0x6fb3c8, "clean", 0.08), seg=12, n=1)


def table(s):
    """A round table and three stools under a parasol in the copy's own colour."""
    sg = (24, 10, 6)[s.q]
    s.cyl(0, 0, 0, 0.5, 0.1, IRON, seg=sg, n=1)
    s.cyl(0, 0.1, 0, 0.055, 3.5, WHITE, seg=max(4, sg // 3), n=1)
    s.cyl(0, 1.25, 0, 0.95, 0.09, WHITE, seg=sg, n=1)
    k = 8
    for i in range(k):
        a, b = i / k * TAU, (i + 1) / k * TAU
        A, B = (np.array([math.cos(v) * 1.95, 2.85, math.sin(v) * 1.95]) for v in (a, b))
        T = np.array([0, 3.65, 0])
        t = Tone(0xffffff, "canvas", 1.0) if i % 2 else CANVAS
        nn = np.cross(T - A, B - A)
        nn /= np.linalg.norm(nn)
        V = np.array([A, B, T])
        s.add(V, np.tile(nn, (3, 1)), V[:, [0, 2]] * 0.5, np.array([[0, 2, 1]]), t)
        if s.q < 2:
            s.add(V - (0, 0.03, 0), np.tile(-nn, (3, 1)), V[:, [0, 2]] * 0.5, np.array([[0, 1, 2]]), Tone(0xb9ad98, "canvas", 0.9))
            d = np.array([0, 0.24, 0])
            s.quad(B - d, A - d, A, B, t)
    for i in range(3 if s.q < 2 else 0):
        a = i * 2.1 + 0.4
        x, z = math.cos(a) * 1.5, math.sin(a) * 1.5
        s.cyl(x, 0.72, z, 0.36, 0.09, BOARD, seg=14 if s.q == 0 else 7, n=1)
        for j in range(3 if s.q == 0 else 1):
            b = j * TAU / 3
            s.rod([(x + math.cos(b) * 0.3 * (s.q == 0), 0, z + math.sin(b) * 0.3 * (s.q == 0)), (x, 0.72, z)], 0.035, IRON, seg=5)
    if s.q == 0:
        s.cyl(0.3, 1.34, 0.2, 0.09, 0.16, WHITE, seg=12, n=1)
        s.cyl(-0.35, 1.34, -0.1, 0.1, 0.02, WHITE, seg=12, n=1)
        s.cyl(-0.1, 1.34, 0.42, 0.07, 0.24, Tone(0xf2a53a, "clean", 0.2), seg=10, n=1)


def fence(s):
    """Four units of white pickets."""
    for y in (0.35, 0.95):
        s.box(-2, y, -0.05, 4, 0.1, 0.07, WHITE, b=0.015, n=0)
    k = (12, 8, 4)[s.q]
    for i in range(k):
        x = -2 + (i + 0.5) * 4 / k
        w = 0.2 if s.q < 2 else 0.4
        s.slab([(x - w / 2, 0), (x + w / 2, 0), (x + w / 2, 1.15), (x, 1.32), (x - w / 2, 1.15)], 0.02, 0.05, WHITE, b=0.012 if s.q == 0 else 0, r=0, n=1, back=True) if s.q < 2 else s.box(x - w / 2, 0, 0, w, 1.2, 0.05, WHITE, n=0)


def topiary(s):
    """A clipped tree in a pot."""
    s.lathe([(0.42, 0), (0.46, 0.05), (0.6, 0.78), (0.68, 0.82), (0.68, 0.95), (0.58, 0.95), (0.55, 0.85), (0, 0.85)] if s.q < 2 else [(0.45, 0), (0.65, 0.9), (0, 0.9)], Tone(0xc56a42, "clean", 0.8), r=0.02, n=1, seg=(22, 9, 5)[s.q])
    s.rod([(0, 0.8, 0), (0, 1.7, 0)], 0.08, OLD, seg=6 if s.q == 0 else 3)
    if s.q == 0:
        for y, r in ((2.1, 0.72), (3.1, 0.5)):
            P.clump(s, (0, y, 0), r, int(900 * r), 0.15, P.DEEP, sy=0.95, inner=0.88, under=1.1, core=0.86)
    else:
        for y, r in ((2.1, 0.76), (3.1, 0.54)):
            lump(s, (0, y, 0), r, P.DEEP, 0.95, *((9, 6) if s.q == 1 else (5, 4)))


def pole(s):
    """A telephone pole; wires run along x to the next one, 14 away."""
    s.cyl(0, 0, 0, 0.19, 9, OLD, top=0.13, seg=(9, 5, 3)[s.q], n=1)
    s.box(-0.08, 8, -1.1, 0.16, 0.18, 2.2, OLD, b=0.02, n=n_(s))
    for z in (-0.95, 0, 0.95):
        if s.q < 2:
            s.cyl(0, 8.18, z, 0.08, 0.24, WHITE, top=0.05, seg=7 if s.q == 0 else 4, n=1)
        if s.q < 2 and z:
            t = np.linspace(0, 1, 7 if s.q == 0 else 4)
            s.rod(np.stack([t * 14, 8.42 - np.sin(t * math.pi) * 0.8, 0 * t + z], -1), 0.022, DARK, seg=3, caps=False)


def hay(s):
    with s.at(0, 0.78, 0, rx=math.pi / 2):
        s.cyl(0, -0.7, 0, 0.8, 1.4, Tone(0xdcbc5c, "turf", 0.95), seg=(22, 10, 6)[s.q], n=1, b=0.05)
        if s.q == 0:
            for y in (-0.35, 0.35):
                s.torus(0, y, 0, 0.81, 0.02, OLD, seg=22, tube=4)


# ---------- One of each ----------

def mill(s):
    """The windmill's body. Its sails turn on their own at (0, 12.4, 4.3)."""
    sg = (28, 12, 8)[s.q]
    s.lathe([(4.4, 0), (4.4, 0.5), (4.2, 0.6), (2.75, 13)] if s.q < 2 else [(4.3, 0), (2.75, 13)], WHITE.but(layer="concrete", r=0.8), r=0.05, n=1, seg=sg)
    s.lathe([(3.05, 12.9), (3.1, 13.2), (2.7, 14.6), (1.6, 15.9), (0.35, 16.5), (0, 16.55)] if s.q < 2 else [(3.1, 13), (0, 16.4)], TILE, r=0.04, n=1, seg=sg)
    s.ball(0, 16.7, 0, 0.3, BRASS, seg=8, rings=6)
    if s.q < 2:  # the balcony round it
        s.cyl(0, 5.6, 0, 5.0, 0.22, BOARD, seg=sg, n=1)
        for i in range(12 if s.q == 0 else 6):
            a = i / (12 if s.q == 0 else 6) * TAU
            c, e = math.cos(a), math.sin(a)
            s.rod([(c * 4.8, 5.8, e * 4.8), (c * 4.8, 6.8, e * 4.8)], 0.06, WHITE, seg=4)
            s.rod([(c * 4.7, 5.6, e * 4.7), (c * 3.8, 4.3, e * 3.8)], 0.08, BOARD, seg=4)
        s.torus(0, 6.8, 0, 4.8, 0.06, WHITE, seg=sg, tube=4)
    for y, r, a in ((8.6, 3.32, 0), (8.6, 3.32, 1.7), (3.2, 3.98, 1.3), (3.2, 3.98, -1.2), (8.6, 3.32, -1.8)):
        with s.at(math.sin(a) * r, 0, math.cos(a) * r, ry=a):
            s.pane(0, y, 0.95, 1.4, 0.1)
            if s.q < 2:
                s.box(-0.62, y - 0.14, -0.1, 1.24, 0.14, 0.32, BOARD, b=0.02, n=0)
                s.box(-0.62, y + 1.4, -0.1, 1.24, 0.14, 0.28, BOARD, b=0.02, n=0)
    with s.at(0, 0, 4.2):
        s.door(0, 0.05, 1.5, 2.7, tone=NAVY, steps=1)
    with s.at(0, 12.4, 2.2, rx=math.pi / 2):
        s.cyl(0, 0, 0, 0.36, 2.0, OLD, seg=8, n=1)
    s.lay(9, 9, 17)


def sails(s):
    """Four sails in the x-y plane, turning about z."""
    s.ball(0, 0, 0.1, 0.55, OLD, seg=10, rings=7)
    for i in range(4):
        with s.at(0, 0, 0, rz=i * math.pi / 2):
            s.box(-0.14, 0, 0, 0.28, 9.4, 0.22, OLD, b=0.03, n=n_(s))
            if s.q == 2:
                s.box(0.14, 2, 0.03, 1.7, 7.2, 0.06, CANVAS, n=0)
                continue
            with s.at(0, 0, 0.06, ry=0.14):
                s.sheet(lambda u, v: np.stack([0.16 + 1.66 * u, 2 + 7.2 * v, 0.06 + 0.1 * np.sin(u * math.pi)], -1), 4 if s.q == 0 else 2, 6 if s.q == 0 else 2, CANVAS, double=0.02)
                for j in range(6 if s.q == 0 else 3):
                    s.box(0.1, 2.0 + j * (1.4 if s.q == 0 else 3.4), 0.12, 1.8, 0.09, 0.09, BOARD, n=0)
                s.box(1.76, 1.95, 0.1, 0.09, 7.3, 0.09, BOARD, n=0)


def _bridge(s, span, rise):
    """A humped stone bridge along z, over water from -span/2 to span/2, 4.4 wide."""
    S = Tone(0xddd0b4, "stone", 0.8)
    Ln = span + 3.4
    k = (18, 8, 4)[s.q]
    t = np.linspace(-1, 1, k + 1)
    y = 0.12 + rise * np.cos(t * math.pi / 2) ** 1.4
    z = t * Ln / 2
    W = 2.2
    ar = span * 0.44
    for i in range(k):
        s.quad((-W, y[i], z[i + 1] * 0 + z[i]), (-W, y[i + 1], z[i + 1]), (W, y[i + 1], z[i + 1]), (W, y[i], z[i]), Tone(0xcdbb98, "cobble", 0.85))
    m = (12, 6, 4)[s.q]
    a = np.linspace(math.pi, 0, m + 1)
    hole = [(math.cos(v) * ar, max(-0.4, -0.35 + math.sin(v) * (rise + 0.05))) for v in a]
    top = [(z[i], y[i] + 0.95) for i in range(k + 1)][::-1]
    outline = [(-Ln / 2, -0.4), *hole, (Ln / 2, -0.4), *top]
    for x in (-W - 0.42, W):
        with s.at(x, 0, 0, ry=-math.pi / 2):
            with s.at(0, 0, -0.42):
                s.slab(outline, 0, 0.42, S, b=0.04 if s.q == 0 else 0, r=0, n=1)
    for sx in (-1, 1):
        if s.q < 2:
            p = np.array([[sx * (W + 0.21), y[i] + 0.99, z[i]] for i in range(k + 1)])
            s.sweep(p, rect(-0.32, -0.08, 0.32, 0.1), WHITE.but(layer="stone", r=0.7), fixed=True)
        for e in (-1, 1):
            s.cbox(sx * (W + 0.21), 0, e * Ln / 2, 0.95, 1.5, 0.95, S, b=0.05, n=n_(s))
            if s.q < 2:
                s.cbox(sx * (W + 0.21), 1.5, e * Ln / 2, 1.15, 0.16, 1.15, WHITE, b=0.04, n=n_(s))
                s.ball(sx * (W + 0.21), 1.92, e * Ln / 2, 0.32, WHITE, seg=12 if s.q == 0 else 6, rings=8 if s.q == 0 else 4)
    # Under the arch.
    for i in range(m):
        (z0, y0), (z1, y1) = hole[i], hole[i + 1]
        s.quad((W, y0, z0), (W, y1, z1), (-W, y1, z1), (-W, y0, z0), S.but(c=0xa89c84))


def bridgeS(s):
    _bridge(s, 8.0, 1.5)


def bridgeM(s):
    _bridge(s, 12.0, 2.0)


def bridgeL(s):
    """The city's road bridge: a deck on cables between two white towers, along z, over 34 of water. The road lies at y 3."""
    L, w, H = 34.0, 9.0, 25.0
    n = n_(s)
    C = Tone(0xd9d4c8, "concrete", 0.8)
    P_ = Tone(0xf5f1e8, "clean", 0.45)
    ROADWAY = Tone(0x5d6168, "gravel", 0.9)
    a, b = -L / 2 - 6, L / 2 + 6
    # The deck, a rib under it, the way up at both ends.
    s.box(-w / 2, 2.35, a, w, 0.62, b - a, C, b=0.08 if s.q == 0 else 0, n=n)
    s.box(-w / 2 + 1.6, 1.75, a, w - 3.2, 0.6, b - a, C.but(c=0xbdb7aa), n=0)
    s.box(-w / 2 + 1.1, 2.97, a, w - 2.2, 0.05, b - a, ROADWAY, n=0)
    for e in (-1, 1):
        z0, z1 = e * (L / 2 + 6), e * (L / 2 + 14)
        x = w / 2
        up = lambda q, y0, y1, t: s.quad(*(((-q, y1, z1), (q, y1, z1), (q, y0, z0), (-q, y0, z0)) if e > 0 else ((-q, y0, z0), (q, y0, z0), (q, y1, z1), (-q, y1, z1))), t)
        up(x, 2.97, 0.05, C)
        up(x - 1.1, 3.02, 0.1, ROADWAY)
        for sx in (-1, 1):
            tri = [(sx * x, 0, z0), (sx * x, 0, z1), (sx * x, 2.97, z0)]
            s.quad(*(tri + [tri[2]] if sx * e < 0 else [tri[0], tri[2], tri[2], tri[1]]), C)
        s.box(-w / 2 + 0.3, 0, z0 - 0.7, w - 0.6, 2.4, 1.4, STONE, b=0.06 if s.q == 0 else 0, n=n)
    if s.q < 2:
        for i in range(12 if s.q == 0 else 6):
            step = (b - a) / (12 if s.q == 0 else 6)
            s.box(-0.09, 3.0, a + i * step + 0.6, 0.18, 0.05, 1.6, WHITE, n=0)
    # Railings.
    for sx in (-1, 1):
        x = sx * (w / 2 - 0.12)
        for y in ((3.45, 3.95) if s.q < 2 else (3.9,)):
            s.box(x - 0.05, y, a, 0.1, 0.1, b - a, P_, b=0.02 if s.q == 0 else 0, n=0)
        if s.q < 2:
            k = 24 if s.q == 0 else 10
            for i in range(k + 1):
                s.box(x - 0.06, 2.95, a + (b - a) * i / k - 0.05, 0.12, 1.05, 0.1, P_, n=0)
        for i in range(6):
            z = a + (b - a) * (i + 0.5) / 6
            if s.q < 2:
                s.cyl(x, 2.95, z, 0.09, 1.75, STEEL, top=0.06, seg=8 if s.q == 0 else 4, n=1)
            s.ball(x, 4.85, z, 0.27, Tone(0xffe3b0, "clean", 0.3, g=1.0), seg=(12, 6, 4)[s.q], rings=(8, 4, 3)[s.q])
    # Towers on piers, leaning in a little, with two beams across; five cables each way.
    for z in (-L * 0.26, L * 0.26):
        for sx in (-1, 1):
            f, t = sx * (w / 2 + 0.75), sx * (w / 2 + 0.1)
            s.box(f - 1.15, -2.2, z - 1.5, 2.3, 3.4, 3.0, STONE, b=0.12 if s.q == 0 else 0, n=n)
            s.box(f - 1.3, 1.2, z - 1.65, 2.6, 0.3, 3.3, WHITE.but(layer="stone", r=0.7), b=0.05 if s.q == 0 else 0, n=n)
            m = 4 if s.q == 0 else 2 if s.q == 1 else 1
            for i in range(m):
                y0, y1 = 1.5 + (H - 1.5) * i / m, 1.5 + (H - 1.5) * (i + 1) / m
                k0, k1 = 1 - 0.35 * i / m, 1 - 0.35 * (i + 1) / m
                x0, x1 = f + (t - f) * i / m, f + (t - f) * (i + 1) / m
                lo = [(x0 + u * 0.7 * k0, y0, z + v * 0.9 * k0) for u, v in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
                hi = [(x1 + u * 0.7 * k1, y1, z + v * 0.9 * k1) for u, v in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
                for j in range(4):
                    g = (j + 1) % 4
                    s.quad(lo[j], lo[g], hi[g], hi[j], P_)
                if i and s.q == 0:
                    s.box(x0 - 0.7 * k0 - 0.05, y0 - 0.08, z - 0.9 * k0 - 0.05, 1.4 * k0 + 0.1, 0.16, 1.8 * k0 + 0.1, STEEL, b=0.02, n=1)
            s.box(t - 0.62, H, z - 0.75, 1.24, 0.4, 1.5, P_, b=0.08 if s.q == 0 else 0, n=n)
            s.cyl(t, H + 0.4, z, 0.2, 0.5, Tone(0xff4a3a, "clean", 0.4, g=1.0), top=0.14, seg=(10, 6, 3)[s.q], n=1)
            for i in range(1, 6):
                if s.q == 2 and i % 2 == 0:
                    continue
                for d in (-1, 1):
                    y = H - 0.8 - i * 0.95
                    p, q_ = np.array([f + (t - f) * y / H, y, z + d * 0.62]), np.array([sx * (w / 2 - 0.12), 3.35, z + d * i * L * 0.048])
                    s.rod([tuple(p + (q_ - p) * u) for u in ((0, 0.12, 0.9, 1) if s.q < 2 else (0, 1))], 0.06, STEEL.but(c=0xe8e6df), seg=(6, 4, 3)[s.q])
                    if s.q == 0:
                        s.cyl(sx * (w / 2 - 0.12), 2.9, z + d * i * L * 0.048, 0.14, 0.45, STEEL, seg=8, n=1)
        for y in (H - 6.8, H - 1.6):
            # (Cut in lengths, so only the ends are in the towers' shade.)
            e, zz = w / 2 - 0.2, 0.5
            c4 = [(y, z - zz), (y, z + zz), (y + 1.1, z + zz), (y + 1.1, z - zz)]
            m = (8, 4, 1)[s.q]
            for i in range(m):
                xa, xb = -e + 2 * e * i / m, -e + 2 * e * (i + 1) / m
                for j in range(4):
                    (ya, za), (yb, zb) = c4[j], c4[(j + 1) % 4]
                    s.quad((xa, ya, za), (xb, ya, za), (xb, yb, zb), (xa, yb, zb), P_)


def boat(s):
    """A small river boat in the copy's own colour, front toward +x. It floats at y 0."""
    k = (14, 7, 4)[s.q]
    x = np.linspace(-2.7, 3.3, k + 1)
    hw = 1.1 * np.clip(1 - ((x + 0.6) / 4.0).clip(0) ** 2.4, 0, 1)
    top = 0.62 + 0.4 * ((x + 2.7) / 6.0) ** 2.5
    P_ = Tone(0xffffff, "clean", 1.0)
    for sg in (-1, 1):
        for i in range(k):
            a = [(x[i], top[i], sg * hw[i]), (x[i + 1], top[i + 1], sg * hw[i + 1]), (x[i + 1], -0.3, sg * hw[i + 1] * 0.7), (x[i], -0.3, sg * hw[i] * 0.7)]
            s.quad(*(a if sg < 0 else a[::-1]), P_, under=BOARD if s.q < 2 else None)
        s.rod(np.stack([x, top, sg * hw], -1), 0.07, WHITE, seg=5 if s.q == 0 else 3)
    s.quad((-2.7, -0.3, -hw[0] * 0.7), (-2.7, -0.3, hw[0] * 0.7), (-2.7, top[0], hw[0]), (-2.7, top[0], -hw[0]), P_)
    for i in range(k):
        s.quad((x[i], 0.5, hw[i] * 0.97), (x[i + 1], 0.5, hw[i + 1] * 0.97), (x[i + 1], 0.5, -hw[i + 1] * 0.97), (x[i], 0.5, -hw[i] * 0.97), BOARD)
    s.box(-1.7, 0.5, -0.68, 1.9, 1.35, 1.36, WHITE, b=0.06, n=n_(s))
    s.box(-1.9, 1.85, -0.85, 2.3, 0.12, 1.7, NAVY, b=0.04, n=n_(s))
    if s.q < 2:
        for sg in (-1, 1):
            for a in (-1.5, -0.7):
                s.box(a, 1.05, sg * 0.69 - 0.02, 0.6, 0.5, 0.04, Tone(0x9fc0cb, "clean", 0.12), n=0)
        s.box(0.19, 1.0, -0.5, 0.04, 0.6, 1.0, Tone(0x9fc0cb, "clean", 0.12), n=0)
        s.cyl(-1.2, 1.95, 0, 0.16, 0.6, RED, seg=8, n=1)
        for a in (-1.8, -0.5, 0.8):
            for sg in (-1, 1):
                with s.at(a, 0.35, sg * 1.02, rx=math.pi / 2):
                    s.torus(0, 0, 0, 0.17, 0.07, Tone(0x24272c, "rubber", 0.9), seg=10 if s.q == 0 else 6, tube=5 if s.q == 0 else 3)


# ---------- The railway ----------

def arch(s):
    """Nine units of viaduct along x. The rails lie at y 0; the piers go 7 down."""
    d = 4.8
    B = BRICKS
    k = (12, 6, 4)[s.q]
    a = np.linspace(math.pi, 0, k + 1)
    r = 3.5
    hole = [(-r, -7.0), *[(math.cos(v) * r, -3.9 + math.sin(v) * 2.7) for v in a], (r, -7.0)]
    outline = [(-4.5, -7), *hole, (4.5, -7), (4.5, -0.5), (-4.5, -0.5)]
    s.slab(outline, -d / 2, d, B, b=0.03 if s.q == 0 else 0, r=0, n=1)
    s.box(-4.5, -0.55, -d / 2 - 0.28, 9, 0.3, d + 0.56, STONE, b=0.03, n=0, skip="xX")
    for z in (-d / 2 - 0.05, d / 2 - 0.25):
        s.box(-4.5, -0.25, z, 9, 0.75, 0.3, B, n=0, skip="xX")
        if s.q < 2:
            s.box(-4.5, 0.5, z - 0.05, 9, 0.12, 0.4, STONE, b=0.02, n=0, skip="xX")
    s.quad((-4.5, -0.22, d / 2), (4.5, -0.22, d / 2), (4.5, -0.22, -d / 2), (-4.5, -0.22, -d / 2), GRAVEL)
    for z in (-0.75, 0.75):
        s.box(-4.5, -0.1, z - 0.06, 9, 0.12, 0.12, RAIL, n=0, skip="xXy")
    if s.q == 0:
        for i in range(12):
            s.box(-4.35 + i * 0.75, -0.22, -1.25, 0.32, 0.1, 2.5, OLD, b=0.015, n=0, skip="y")
        # Pale stones round the arch.
        for i in range(k):
            v = (a[i] + a[i + 1]) / 2
            for z in (d / 2, -d / 2 - 0.08):
                with s.at(math.cos(v) * (r + 0.28), -3.9 + math.sin(v) * 2.98, z, rz=v - math.pi / 2):
                    s.box(-0.36, -0.28, 0, 0.7, 0.56, 0.08, STONE, b=0.02, n=0)


def _coach(s, body, band, front=False):
    """13 long, wheels on y 0."""
    n = n_(s)
    L_, W = 12.6, 2.8
    s.box(-L_ / 2, 0.85, -W / 2, L_, 1.25, W, band, b=0.12, n=n + (s.q == 0))
    s.box(-L_ / 2 + 0.02, 2.0, -W / 2 + 0.02, L_ - 0.04, 2.15, W - 0.04, body, b=0.12, n=n + (s.q == 0))
    s.box(-L_ / 2 + 0.1, 4.1, -W / 2 + 0.12, L_ - 0.2, 0.3, W - 0.24, STEEL.but(r=0.5), b=0.12, n=n)
    for sg in (-1, 1):
        with s.at(0, 0, sg * W / 2, ry=0 if sg > 0 else math.pi):
            if s.q == 2:
                s.box(-L_ / 2 + 0.5, 2.5, -0.02, L_ - 1, 1.1, 0.05, Tone(0x3a4c5a, "clean", 0.15, g=0.35), n=0)
            else:
                for i in range(7):
                    x = -L_ / 2 + 0.95 + i * 1.78
                    door = i in (2, 5)
                    s.box(x - 0.55, 1.2 if door else 2.5, -0.03, 1.1, 2.45 if door else 1.15, 0.07, band if door else IRON, b=0.02, n=n)
                    s.box(x - 0.45, 2.6, 0.0, 0.9, 0.95, 0.06, Tone(0x4a5f70, "clean", 0.12, g=0.4), b=0.02, n=n)
                s.box(-L_ / 2 + 0.1, 2.02, -0.02, L_ - 0.2, 0.1, 0.05, WHITE, n=0)
    for x in (-4.3, 4.3):
        s.box(x - 1.3, 0.35, -1.0, 2.6, 0.5, 2.0, DARK, b=0.04, n=0)
        for q in (-0.8, 0.8):
            for z in (-0.95, 0.95):
                with s.at(x + q, 0.45, z, rx=math.pi / 2):
                    s.cyl(0, -0.09, 0, 0.45, 0.18, STEEL.but(r=0.4), seg=(16, 8, 5)[s.q], n=1)
    if front:
        s.box(L_ / 2 - 0.03, 2.55, -W / 2 + 0.3, 0.08, 1.2, W - 0.6, Tone(0x22303e, "clean", 0.08), b=0.03, n=n)
        for z in (-0.9, 0.9):
            s.box(L_ / 2 - 0.03, 1.25, z - 0.2, 0.09, 0.28, 0.4, Tone(0xfff0c8, "clean", 0.2, g=1.0), b=0.03, n=n)
        s.box(L_ / 2 - 0.05, 0.4, -1.1, 0.35, 0.5, 2.2, DARK, b=0.06, n=n)


def engine(s):
    _coach(s, Tone(0xf0b22e, "clean", 0.35), Tone(0xc63a28, "clean", 0.35), True)


def coach(s):
    _coach(s, Tone(0xf6f1e6, "clean", 0.38), Tone(0x2468c8, "clean", 0.35))


def station(s):
    """A platform 26 long beside the line, a roof on iron posts, a brick hall behind. Platform top at y 1.1."""
    w = 26.0
    n = n_(s)
    s.box(-w / 2, 0.7, 0, w, 0.4, 5, STONE, b=0.05, n=n)
    # It stands as high as the line does: arches of brick all along the front, a stair up at one end.
    V, dk = Tone(0xb8755a, "brick", 0.85), Tone(0x3b3230, "plain", 0.95)
    s.box(-w / 2 + 0.2, -7, 0.4, w - 0.4, 7.7, 4.3, V, n=0)
    s.box(-6.6, -7, 4.7, 13.2, 7.0, 6.2, V, n=0)
    s.box(-6.8, -0.1, 4.6, 13.6, 0.2, 6.5, STONE, b=0.04 if s.q == 0 else 0, n=0)
    if s.q < 2:
        r = 1.5
        for x in (-10.6, -7.9 + 0.0, 8.0, 10.9, -4.4, 0.0, 4.4):
            z = 10.92 if abs(x) < 6 else 4.72
            if abs(x) == 7.9:
                x = -8.0 + 0.2
            kk = 10 if s.q == 0 else 6
            pts = [(x + math.cos(a) * r * 0.8, -2.6 + math.sin(a) * r * 0.8, z) for a in np.linspace(0, math.pi, kk + 1)]
            for i in range(kk):
                s.quad((x, -2.6, z), pts[i], pts[i + 1], pts[i + 1], dk)
            s.quad((x - r * 0.8, -7, z), (x + r * 0.8, -7, z), (x + r * 0.8, -2.6, z), (x - r * 0.8, -2.6, z), dk)
            if s.q == 0:
                s.sweep(np.array([(px, py, z + 0.04) for px, py, _ in pts]), rect(-0.16, -0.08, 0.16, 0.08), STONE)
    s.box(-w / 2, 1.1, 0.1, w, 0.04, 0.35, Tone(0xf2c230, "clean", 0.6), n=0)
    for i in range(7):
        x = -w / 2 + 1.5 + i * (w - 3) / 6
        s.cyl(x, 1.1, 2.7, 0.13, 3.6, GREEN, seg=(12, 5, 3)[s.q], n=1)
        if s.q == 0:
            for q in (-1, 1):
                s.rod([(x, 3.6, 2.7), (x, 4.2, 2.7 + q * 0.5), (x, 4.55, 2.7 + q * 1.3)], 0.05, GREEN, seg=6)
    for z0, z1, y0, y1 in ((0.2, 2.7, 5.15, 4.75), (2.7, 5.2, 4.75, 5.15)):
        s.quad((-w / 2 + 0.4, y1, z1), (w / 2 - 0.4, y1, z1), (w / 2 - 0.4, y0, z0), (-w / 2 + 0.4, y0, z0), Tone(0x9fb3b8, "seam", 0.4, 0.3), cut=3 if s.q == 0 else 1)
        if s.q < 2:
            s.quad((w / 2 - 0.4, y1 - 0.03, z1), (-w / 2 + 0.4, y1 - 0.03, z1), (-w / 2 + 0.4, y0 - 0.03, z0), (w / 2 - 0.4, y0 - 0.03, z0), WHITE)
    s.box(-w / 2 + 0.4, 4.85, 0.15, w - 0.8, 0.35, 0.1, GREEN, n=0)
    B = Tone(0xb8634a, "brick", 0.85)
    with s.at(0, 0, 8.0):
        s.body(11, 5.4, 0, 1, 5.4, 5, 2, B, style=TALL, skip={"f": {(2, 0)}, "b": {(2, 0)}})
        s.gable(11, 5.4, 5.4, 2.4, SLATE, wall=B, over=0.5)
        with s.at(0, 0, -2.7, ry=math.pi):
            s.door(0, 1.1, 1.8, 2.8, tone=GREEN, steps=0)
        with s.at(0, 0, 2.7):
            s.door(0, 0.1, 1.8, 2.8, tone=GREEN, steps=1, hood=WHITE)
        s.chimney(-3.6, 0.4, 6.4, 2.4, tone=B)
    if s.q == 0:
        with s.at(5.2, 4.2, 2.7, rx=math.pi / 2):
            s.cyl(0, -0.12, 0, 0.42, 0.24, Tone(0xfff6dc, "clean", 0.4, g=0.5), seg=20, n=1)
            s.torus(0, 0.12, 0, 0.43, 0.05, IRON, seg=20, tube=6)
    s.lay(w, 11, 8)


def net(s):
    """A net across a court, 12 long."""
    s.box(-6, 0, -0.05, 0.1, 1.3, 0.1, IRON, n=0)
    s.box(5.9, 0, -0.05, 0.1, 1.3, 0.1, IRON, n=0)
    s.box(-6, 0.2, -0.01, 12, 0.9, 0.02, Tone(0x3a424c, "weave", 0.9), n=0)
    s.box(-6, 1.1, -0.03, 12, 0.12, 0.06, WHITE, n=0)


THINGS = {f.__name__: (f, True) for f in (lamp, roadlight, bench, stall, bandstand, swings, pond, bed, veg, pump, table, fence, topiary, pole, hay, mill, sails, bridgeS, bridgeM, bridgeL, boat, arch, engine, coach, station, net)}

if __name__ == "__main__":
    from town import export
    a = sys.argv[sys.argv.index("--") + 1:]
    export(a[0], "draft" in a, next((v[5:].split(",") for v in a if v.startswith("only=")), None), "things", THINGS)
