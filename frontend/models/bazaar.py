"""
The bazaar town (phase 36): tall painted houses wall to wall, with carved bays, domed look-outs on their roofs and shops
below; cloth over the lanes, spice stalls, lamps on strings, kites; a clock gate; later towers behind stone lace.
blender -b -P models/bazaar.py -- <raw out> [draft] [only=havA,gate]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
from desert import cloth, plain  # noqa: E402
import kit  # noqa: E402
from bazaar_town import NEAR  # noqa: E402
from bazaar_far import FAR, TOWERS  # noqa: E402

LIMEW = Tone(0xfaf1df, "concrete", 0.8)
SAND = Tone(0xd98f62, "concrete", 0.85)
ROSE = Tone(0xd9775e, "concrete", 0.85)
GOLD = Tone(0xe0a93c, "clean", 0.3, 0.9)
TEAK = Tone(0x74432a, "planks", 0.6)
INDIGO = Tone(0x2f4fa0, "planks", 0.6)
STICK = Tone(0x6e4a2c, "wood", 0.75)
CURTAIN = Tone(0xffffff, "curtain", 1.0)
DECKT = Tone(0xc98a62, "cobble", 0.9)
CLOTHS = [0xe8357a, 0xf28a1e, 0x1fa89a, 0x7b2f9c, 0xf4c52e, 0x2f6fd0]
SPICES = [0xd9482f, 0xf0b42e, 0xc8672c, 0x8a5a2c, 0x6f9a3c, 0xa82f2f, 0xe8d0a0, 0xf28a1e]


def sg(s, a=16, b=8, c=6):
    return (a, b, c)[s.q]


def eave(s, w, d, y, out=0.55, drop=0.3, tone=LIMEW):
    """A thin sloping shade of stone all round (nothing far off)."""
    if s.q == 2:
        return
    a, b = (w / 2, d / 2), (w / 2 + out, d / 2 + out)
    P_ = lambda k, y_: [(-k[0], y_, k[1]), (k[0], y_, k[1]), (k[0], y_, -k[1]), (-k[0], y_, -k[1])]
    I, O = P_(a, y), P_(b, y - drop)
    U, V = P_(a, y - 0.12), P_(b, y - drop - 0.1)
    for i in range(4):
        j = (i + 1) % 4
        s.quad(O[i], O[j], I[j], I[i], tone)
        s.quad(V[i], V[j], O[j], O[i], tone)
        s.quad(U[i], U[j], V[j], V[i], tone)


# ---------- In the lanes ----------

def canopy(s):
    """Cloth stretched over the lane between four poles, a lamp under it."""
    for x in (-3.9, 3.9):
        for z in (-2.2, 2.2):
            s.rod([(x, 0, z), (x, 4.7 if z < 0 else 4.2, z)], 0.07, STICK, seg=sg(s, 6, 4, 3))
    with s.at(0, 4.4, 0, rx=0.11):
        k = (9, 5, 2)[s.q]
        f = lambda u, v: np.stack([(u - 0.5) * 7.9, -0.55 * np.sin(np.pi * u) * np.sin(np.pi * v), (0.5 - v) * 4.5], -1)
        s.sheet(f, k, k, PCLOTH)
        s.sheet(lambda u, v: f(u, 1 - v), k, k, PCLOTH)
        if s.q < 2:
            for z in (-2.25, 2.25):  # a gold hem
                s.rod([((i / 8 - 0.5) * 7.9, 0.0, z) for i in range(9)], 0.06, GOLD.but(m=0.0, r=0.6), seg=4)
    if s.q < 2:
        s.rod([(0, 3.85, 0), (0, 3.3, 0)], 0.015, IRON, seg=3)
        s.lathe([(0.05, 3.3), (0.24, 3.05), (0.2, 2.75), (0.05, 2.62)], LAMP, r=0.02, n=1, seg=sg(s, 10, 6))
    s.lay(8.0, 4.6, 5)


def laneCloth(s):
    """Cloth tied between two house fronts, 5.2 apart along x: no poles, so nothing stands in the way."""
    k = (8, 4, 2)[s.q]
    f = lambda u, v: np.stack([(u - 0.5) * 4.9, 4.75 - 0.5 * np.sin(np.pi * u) * (0.75 + 0.25 * np.sin(np.pi * v)) + 0.25 * (v - 0.5) * (u - 0.4), (0.5 - v) * 3.1], -1)
    s.sheet(f, k, k, PCLOTH)
    s.sheet(lambda u, v: f(u, 1 - v) - np.stack([0 * u, 0 * u + 0.03, 0 * u], -1), k, k, PCLOTH)
    if s.q < 2:
        for u in (0.0, 1.0):
            for v in (0.0, 1.0):
                p = f(np.array(u), np.array(v))
                s.rod([p, p + ((u - 0.5) * 1.0, 0.25, 0)], 0.02, ROPE, seg=3)
    s.lay(5.6, 3.2, 5)


def laneLamps(s):
    """Lamps and small flags on a rope from wall to wall, 5.2 apart along x."""
    n = (9, 5, 3)[s.q]
    at = lambda u: np.array([(u - 0.5) * 5.4, 4.9 - 0.7 * math.sin(math.pi * u), 0.0])
    s.rod([at(i / 10) for i in range(11)] if s.q < 2 else [at(0), at(0.5), at(1)], 0.018, ROPE, seg=3)
    for i in range(n):
        p = at((i + 0.7) / (n + 0.4))
        if i % 2 == 0:
            s.ball(p[0], p[1] - 0.2, 0, 0.13, Tone(0xffd98a, "clean", 0.4, g=1.0), seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
        elif s.q < 2:
            c = Tone(CLOTHS[(i // 2) % 6], "canvas", 0.9)
            s.box(p[0] - 0.12, p[1] - 0.34, -0.01, 0.24, 0.32, 0.02, c, n=0)
    s.lay(5.4, 0.3, 5)


def garland(s):
    """Two tall posts with strings between them: little flags, and lamps that glow at night."""
    L, H = 9.0, 6.4
    for x in (-L / 2, L / 2):
        s.rod([(x, 0, 0), (x, H + 0.3, 0)], 0.08, TEAK, seg=sg(s, 7, 4, 3))
        s.ball(x, H + 0.36, 0, 0.14, GOLD, seg=sg(s, 8, 5, 4), rings=sg(s, 6, 4, 3))
    n = (13, 9, 5)[s.q]
    for r, (y, sag) in enumerate(((H, 1.1), (H - 0.9, 0.9))):
        t = np.linspace(0, 1, n + 1)
        p = np.stack([(t - 0.5) * L, y - np.sin(t * math.pi) * sag, 0 * t], 1)
        if s.q < 2:
            s.rod(p, 0.018, IRON, seg=3)
        for i in range(n):
            m = (p[i] + p[i + 1]) / 2
            if (i + r) % 2 == 0:
                c = Tone(CLOTHS[(i + r * 2) % 6], "canvas", 0.85)
                b = 0.22 if s.q < 2 else 0.4
                for z, f in ((0.012, 1), (-0.012, -1)):
                    P_ = np.array([[m[0] - b, m[1], z], [m[0] + b, m[1], z], [m[0], m[1] - 0.52, z]])
                    s.add(P_, np.tile([0, 0, float(f)], (3, 1)), P_[:, :2], np.array([[0, 2, 1]] if f > 0 else [[0, 1, 2]]), c)
            else:
                s.ball(m[0], m[1] - 0.16, 0, 0.13 if s.q < 2 else 0.2, LAMP, sy=1.25, seg=sg(s, 8, 5, 4), rings=sg(s, 6, 4, 3))
    s.lay(L + 0.4, 0.6, H + 0.6)


def spicestall(s):
    """Spice in steep coloured heaps on three steps, brass scales, a shade of cloth."""
    for x in (-1.6, 1.6):
        s.rod([(x, 0, -0.8), (x, 3.0, -0.8)], 0.05, STICK, seg=sg(s, 5, 3, 3))
        s.rod([(x, 0, 0.95), (x, 2.55, 0.95)], 0.05, STICK, seg=sg(s, 5, 3, 3))
    k = (8, 4, 2)[s.q]
    f = lambda u, v: np.stack([(u - 0.5) * 3.7, 2.58 + 0.45 * v - 0.16 * np.sin(np.pi * u) * np.sin(np.pi * v), 1.15 - 2.15 * v], -1)
    s.sheet(f, k, k, PCLOTH)
    s.sheet(lambda u, v: f(1 - u, v), k, k, PCLOTH)
    if s.q == 0:
        for i in range(9):
            s.ball(-1.7 + i * 0.425, 2.5, 1.16, 0.09, GOLD.but(m=0), seg=6, rings=4)
    for j in range(3):
        s.cbox(0, 0, 0.55 - j * 0.55, 3.0, 0.45 + j * 0.32, 0.56, STICK if j % 2 else BOARD, b=0.02, n=0)
        if s.q == 2:
            s.cbox(0, 0.45 + j * 0.32, 0.55 - j * 0.55, 2.8, 0.25, 0.4, Tone(SPICES[j], "gravel", 0.9), n=0, skip="y")
            continue
        for i in range(5):
            with s.at(-1.2 + i * 0.6, 0.45 + j * 0.32, 0.55 - j * 0.55):
                s.lathe([(0.24, 0), (0.27, 0.12), (0, 0.12)], BRASS if (i + j) % 2 else ROPE, r=0.01, n=1, seg=sg(s, 10, 5))
                s.lathe([(0.25, 0.12), (0.015, 0.5), (0, 0.5)], Tone(SPICES[(i + j * 3) % 8], "gravel", 0.9), r=0.01, n=1, seg=sg(s, 10, 5))
    s.lay(3.8, 2.4, 3.1)


def dyed(s):
    """New cloth, just dyed, drying in long lengths over a high frame."""
    for x in (-2.7, 2.7):
        s.rod([(x, 0, 0), (x, 3.5, 0)], 0.07, STICK, seg=sg(s, 6, 4, 3))
        s.rod([(x, 0, 0.9), (x, 1.7, 0)], 0.05, STICK, seg=sg(s, 5, 3, 3))
    s.rod([(-2.9, 3.45, 0), (2.9, 3.45, 0)], 0.06, STICK, seg=sg(s, 6, 4, 3))
    for i in range(6):
        x, L = -2.2 + i * 0.88, 2.6 + 0.35 * ((i * 5) % 3)
        c = Tone(CLOTHS[i], "canvas", 0.85)
        k = (7, 3, 1)[s.q]
        f = lambda u, v, x=x, L=L, i=i: np.stack([x + (u - 0.5) * 0.78, 3.5 - L + L * v, 0.09 + 0.09 * np.sin(v * 5 + i) * (1 - v) + 0 * u], -1)
        s.sheet(f, 1, k, c)
        s.sheet(lambda u, v, f=f: f(1 - u, v) - (0, 0, 0.02), 1, k, c)
        s.box(x - 0.39, 2.2, -0.16, 0.78, 1.32, 0.05, c, n=0)
    s.lay(6, 1.4, 3.6)


def handcart(s):
    """A cart with two big wheels, heaped with oranges and green bananas."""
    s.cbox(0, 0.85, 0, 2.3, 0.14, 1.2, BOARD, b=0.03, n=n_(s))
    for z in (-0.6, 0.6):
        s.box(-1.15, 0.95, z - 0.04, 2.3, 0.22, 0.08, INDIGO, b=0.02, n=0)
        with s.at(0.1, 0.55, z * 1.13, rx=math.pi / 2):
            s.torus(0, 0, 0, 0.5, 0.055, TEAK, seg=sg(s, 20, 10, 6), tube=sg(s, 6, 4, 3))
            for i in range((5, 3, 0)[s.q]):
                a = i * math.pi / (5 if s.q == 0 else 3)
                s.rod([(math.cos(a) * 0.5, 0, math.sin(a) * 0.5), (-math.cos(a) * 0.5, 0, -math.sin(a) * 0.5)], 0.025, TEAK, seg=3)
        s.rod([(1.1, 0.95, z * 0.7), (2.0, 1.05, z * 0.7)], 0.04, STICK, seg=sg(s, 5, 3, 3))
        s.rod([(-0.95, 0, z * 0.7), (-0.95, 0.87, z * 0.7)], 0.045, STICK, seg=sg(s, 5, 3, 3))
    s.rod([(2.0, 1.05, -0.45), (2.0, 1.05, 0.45)], 0.04, STICK, seg=sg(s, 5, 3, 3))
    if s.q == 2:
        s.cbox(0, 0.97, 0, 1.9, 0.5, 0.9, Tone(0xf28a1e, "clean", 0.6), n=0, skip="y")
    else:
        for j, (n, m) in enumerate(((5, 4), (4, 3), (3, 2))):
            for a in range(n):
                for b in range(m):
                    s.ball(-0.6 + (a - (n - 1) / 2) * 0.24, 1.1 + j * 0.17, (b - (m - 1) / 2) * 0.24, 0.13, Tone(0xf28a1e if (a + b) % 4 else 0xf4b52e, "clean", 0.5), seg=sg(s, 8, 5), rings=sg(s, 6, 4))
        for i in range(9):
            a = 0.5 + i * 0.26
            s.rod([(0.45 + 0.05 * (i % 3), 1.05 + 0.1 * (i // 3), -0.4 + i * 0.1), (0.72, 1.22 + 0.1 * (i // 3), -0.42 + i * 0.1), (0.95, 1.12 + 0.1 * (i // 3), -0.4 + i * 0.1)], 0.06, Tone(0x9ab83c if i % 2 else 0xd8c43c, "clean", 0.5), seg=5 if s.q == 0 else 3)
    s.lay(3.3, 1.6, 1.7)


def brass(s):
    """Pots, trays and jugs of polished brass on a red cloth."""
    s.cbox(0, 0, 0, 2.6, 0.08, 1.6, Tone(0xb8322a, "weave", 0.9), b=0.02, n=0)
    for i, (x, z, r) in enumerate(((-0.8, -0.35, 0.36), (0.05, -0.4, 0.44), (0.85, -0.3, 0.33), (-0.45, 0.35, 0.24), (0.45, 0.35, 0.27))):
        with s.at(x, 0.08, z):
            t = BRASS if i % 3 else COPPER.but(c=0xc8733c)
            s.lathe(None, t, smooth=[(r * 0.6, 0), (r, r * 0.8), (r * 0.8, r * 1.5), (r * 0.42, r * 1.85), (r * 0.6, r * 2.1), (r * 0.5, r * 2.05), (0, r * 1.9)], seg=sg(s, 16, 8, 5))
    s.lay(2.7, 1.7, 1.1)


def jali(s):
    """A low wall of stone lace, four long."""
    s.box(-2, 0, -0.16, 4, 0.22, 0.32, LIMEW, b=0.03, n=n_(s))
    s.box(-2, 0.86, -0.16, 4, 0.16, 0.32, LIMEW, b=0.03, n=n_(s))
    for x in (-1.98, -0.68, 0.62):
        if s.q < 2:
            s.box(x, 0.2, -0.13, 0.2 if x > -1.9 else 0.2, 0.7, 0.26, SAND, b=0.02, n=0, skip="yY")
    s.box(1.78, 0.2, -0.13, 0.2, 0.7, 0.26, SAND, b=0.02, n=0, skip="yY")
    if s.q == 0:
        for i in range(12):
            a = -1.95 + i * 0.325
            for q in (0, 1):
                s.rod([(a + 0.325 * q, 0.2, 0), (a + 0.325 * (1 - q), 0.88, 0)], 0.045, SAND, seg=4)
    else:
        s.box(-1.9, 0.2, -0.05, 3.8, 0.68, 0.1, SAND, n=0, skip="yY")
    s.lay(4, 0.4, 1)


def kiosk(s):
    """A stone pavilion by the water: four stout posts on a step, wooden arms, a deep tiled roof."""
    s.cbox(0, 0, 0, 4.4, 0.3, 4.4, SAND, b=0.04, n=n_(s))
    for x in (-1.6, 1.6):
        for z in (-1.6, 1.6):
            s.cbox(x, 0.3, z, 0.42, 0.5, 0.42, SAND, b=0.04, n=n_(s))
            s.cbox(x, 0.8, z, 0.24, 2.3, 0.24, TEAK, b=0.03, n=n_(s))
            if s.q == 0:
                for ry in (0, math.pi / 2):
                    q = -math.copysign(1, x if ry == 0 else z)
                    at = (lambda k: (x + q * k, z)) if ry == 0 else (lambda k: (x, z + q * k))
                    s.rod([(at(0.1)[0], 2.2, at(0.1)[1]), (at(0.75)[0], 3.05, at(0.75)[1])], 0.055, TEAK, seg=5)
    for z in (-1.6, 1.6):
        s.box(-1.8, 3.05, z - 0.12, 3.6, 0.22, 0.24, TEAK, b=0.03, n=n_(s))
        s.box(z - 0.12, 3.05, -1.48, 0.24, 0.22, 2.96, TEAK, b=0.03, n=n_(s), skip="zZ")
    s.hip(3.6, 3.6, 3.27, 1.5, Tone(0xb9603c, "slate", 0.8), over=0.7)
    s.lay(4.4, 4.4, 6)


def shikara(s):
    """A long flat boat with a striped cloth roof."""
    y, f, top = hull(s, 6.4, 1.5, 0.5, Tone(0x2f8a7a, "clean", 0.5), rail=GOLD.but(m=0), sheer=0.7, stern=0.45)
    for x in (-1.6, 0.7):
        for z in (-0.55, 0.55):
            s.rod([(x, y, z), (x, 2.0, z)], 0.035, STICK, seg=sg(s, 5, 3, 3))
    k = (8, 4, 2)[s.q]
    g = lambda u, v: np.stack([-1.8 + 2.7 * u, 1.95 + 0.35 * np.sin(np.pi * v), (0.5 - v) * 1.5], -1)
    s.sheet(g, 1, k, PCLOTH)
    s.sheet(lambda u, v: g(1 - u, v) - (0, 0.02, 0), 1, k, PCLOTH)
    if s.q < 2:
        s.cbox(-0.4, y, 0, 1.7, 0.3, 1.0, Tone(0xe8357a, "canvas", 0.9), b=0.08, n=n_(s))
    s.lay(6.4, 1.6, 2.4)


def flametree(s):
    """A wide flat tree in scarlet flower."""
    s.rng = s.m.rng
    top = stem(s, s.q, 2.9, 0.3, P.BARK, (0.3, 0.1))
    hue = (0xb82418, 0xf0452a, 0xff8a5c)
    ends = [(top + (0.0, 1.35, 0.0), 1.25), (top + (0.3, 0.9, 0.5), 1.1)]
    n = (7, 6, 4)[s.q]
    for i in range(n):
        a = i / n * TAU + 0.3
        e = top + np.array([math.cos(a) * 1.75, 0.8 + 0.35 * (i % 2), math.sin(a) * 1.75])
        if s.q < 2:
            P.branches(s, top - (0, 0.2, 0), e, 0.12, 0.05, P.BARK, k=4 if s.q == 0 else 2, seg=6 if s.q == 0 else 3)
        ends.append((e, 1.0))
    if s.q == 0:
        for i, (c, r) in enumerate(ends):
            P.clump(s, c, r, 84, 0.46, hue if i % 4 else (0x4a7a24, 0x86a838, 0xf0682a), sy=0.7, core=0.7)
    elif s.q == 1:
        for i, (c, r) in enumerate(ends):
            lump(s, c, r * 0.7, (hue[0], hue[0], hue[1]), 0.7, 7, 4)
            P.clump(s, c, r * 1.05, 26, 0.86, hue if i % 4 else (0x4a7a24, 0x86a838, 0xf0682a), sy=0.7, inner=0.55)
    else:
        for i, (c, r) in enumerate(ends):
            lump(s, c, r * 1.3, hue, 0.72, 6, 3)
    s.lay(6, 6, 5.4)


def kite(s):
    """A paper kite, leaning into the wind, with a tail; the copy's colour, and white."""
    q = [(0, 0.95, 0), (0.8, 0.0, 0), (0, -0.95, 0), (-0.8, 0.0, 0)]
    a = Tone(0xffffff, "clean", 1.0)
    w = Tone(0xfff3d8, "clean", 0.8)
    for f in (1, -1):
        for i in range(4):
            tri = np.array([(0, 0, 0.01 * f), q[i], q[(i + 1) % 4]], float)
            tri[:, 2] = 0.01 * f
            s.add(tri, np.tile([0, 0, float(f)], (3, 1)), tri[:, :2], np.array([[0, 2, 1]] if f > 0 else [[0, 1, 2]]), a if i % 2 else w)
    s.rod([(0, 0.95, 0), (0, -0.95, 0)], 0.018, STICK, seg=3)
    s.rod([(-0.8, 0, 0), (0, 0.2, 0), (0.8, 0, 0)], 0.018, STICK, seg=3)
    t = np.linspace(0, 1, (14, 8, 4)[s.q])
    s.rod(np.stack([0.16 * np.sin(t * 9), -0.95 - 2.1 * t, 0.1 * np.sin(t * 7)], 1), 0.03, w, seg=3)
    for i in range((5, 5, 0)[s.q]):
        k = 0.18 + i * 0.19
        s.cbox(0.16 * math.sin(k * 9), -0.98 - 2.1 * k, 0, 0.34, 0.1, 0.05, a, n=0)
    s.lay(1.6, 0.4, 1)


# ---------- The city ----------

THINGS = {f.__name__: (f, True) for f in (*NEAR, *FAR, laneCloth, laneLamps, canopy, garland, spicestall, dyed, handcart, brass, jali, kiosk, shikara, flametree, kite)}
THINGS.update({f.__name__: (f, False) for f in (*TOWERS, FAR[3], FAR[4])})

if __name__ == "__main__":
    export_place("bazaar", THINGS)
