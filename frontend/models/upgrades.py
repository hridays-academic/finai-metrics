"""
The 20 upgrades: one for every question (1 to 5) and every score (0 = 100, 1 = 85, 2 = 50, 3 = 25).
Each stands on its own spot, far from the others so none shades another; features.ts takes the one it needs
and moves the pieces named f<question><score><piece>. Built through heroes.py, like the buildings.
"""
import contextlib
import math

import numpy as np

import arch
import heroes4 as H4
import lamp
import props
import traffic
from arch import Site
from heroes2 import BRICK, BRICKH, CONC, SLATE, gridwin
from heroes3 import big_pot, car, glazing, round_table
from heroes4 import GOLD, GRAVEL, M, MB
from kit import TAU, Tone, rect, spline
from parts import *  # noqa: F403
from plants import DEEP, FLOWERS, GREEN, LEAF, bush, clump, unit

BULB = Tone(0xffd9a0, "clean", 0.35, g=0.9)
RED = Tone(0xc4262c, "clean", 0.42)
CARPET = Tone(0xb8182c, "weave", 0.95)
ROPE = Tone(0x9a1226, "weave", 0.85)
BLACK = Tone(0x1c1f24, "clean", 0.4)
CREAMW = Tone(0xf6ecd4, "concrete", 0.8)
ROOF = Tone(0xb5523a, "slate", 0.72)
RAIL = Tone(0xb9bec4, "clean", 0.22, 0.95)
SAFETY = Tone(0xf5b82e, "clean", 0.42)
LIT = Tone(0xffe2a8, "clean", 0.35, g=0.75)
LEATHER = Tone(0x6b3f24, "leather", 0.6)
ORANGE = Tone(0xf07a24, "clean", 0.32, skin="coat")


def bend(a, b, dip, n=9):
    """A rope between two points."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, n)[:, None]
    p = a + (b - a) * t
    p[:, 1] -= dip * np.sin(t[:, 0] * math.pi)
    return p


def post(m, x, z, tone=BRASS, h=1.5):
    with m.at(x, 0, z):
        m.lathe([(0, 0), (0.34, 0), (0.34, 0.07), (0.2, 0.13), (0.07, 0.2), (0.06, h - 0.12), (0.1, h - 0.1), (0.1, h - 0.02), (0.06, h)], tone, r=0.025, seg=22)
        m.ball(0, h + 0.09, 0, 0.13, tone, seg=16, rings=11)


def posy(m, x, y, z, r, colours, heads=5, leaves_=9):
    """A cheap clump for beds with a hundred of them: broad leaves, and flowers of five petals in one piece."""
    rng = m.rng
    clump(m, (x, y, z), r, int(leaves_ / 0.7), r * 0.62, GREEN, sy=0.8, inner=0.4)
    for i in range(heads):
        a, q = i / heads * TAU + rng.random(), (0.62 if i else 0.0)
        p = np.array([x + math.cos(a) * r * q, y + r * (0.95 - 0.35 * q) + rng.random() * 0.05, z + math.sin(a) * r * q])
        up = unit(np.array([math.cos(a) * q * 0.7, 1.0, math.sin(a) * q * 0.7]))
        e = unit(np.cross(up, [0.3, 0.1, 0.9]))
        f = np.cross(up, e)
        k = 10
        w = r * 0.46
        t = np.arange(k) / k * TAU
        R = np.where(np.arange(k) % 2 == 0, w, w * 0.62)[:, None]
        V = np.vstack([p[None], p + up * 0.06 + (e * np.cos(t)[:, None] + f * np.sin(t)[:, None]) * R])
        N = np.vstack([up[None], unit(up + (e * np.cos(t)[:, None] + f * np.sin(t)[:, None]) * 0.5)])
        c = Tone(colours[int(rng.integers(len(colours)))]).rgb
        C = np.vstack([c * 0.62, np.tile(c, (k, 1))])
        m.add(V, N, np.zeros((k + 1, 2)) + 0.5, np.array([[0, 1 + (j + 1) % k, 1 + j] for j in range(k)]), LEAF, C=C)
        m.ball(*(p + up * 0.03), w * 0.26, Tone(0xffc93c, "clean", 0.6), seg=6, rings=4)


# ---------- 1: the front ----------

def f13(m):
    """One new lamp by the door."""
    with m.at(2.7, 0, 0.5, k=0.5):
        lamp.build(m, 7.2)


def f12(m):
    """A table and three chairs under a parasol, a mat, two clipped trees."""
    m.box(-1.35, 0, 0.2, 2.7, 0.07, 1.5, Tone(0x2358b8, "weave", 0.95), b=0.03)
    for q in (0.12, 1.32):
        m.box(-1.25, 0.065, 0.2 + q, 2.5, 0.012, 0.07, Tone(0xf6ecd4, "weave", 0.95), n=0)
    x, z = -4.4, 2.2
    with m.at(x, 0, z, k=2.15):
        round_table(m, 0, 0, 0.44)
    with m.at(x, 0, z):
        m.cyl(0, 0, 0, 0.5, 0.14, IRON, b=0.04, seg=26)
        m.rod([(0, 0.1, 0), (0, 4.9, 0)], 0.065, OAK, seg=10)
        n = 8
        for i in range(n):
            a, b = i / n * TAU, (i + 1) / n * TAU
            def gore(u, v, a=a, b=b):
                t = a + (b - a) * v
                q = 2.15 * u * (1 - 0.05 * np.sin(v * math.pi) * u)
                return np.stack([np.cos(t) * q, 4.75 - 0.95 * u ** 1.3, np.sin(t) * q], -1)
            c = Tone(0xfaf5e8 if i % 2 else 0x2f7fe6, "canvas", 0.88)
            m.sheet(gore, 7, 5, c, double=0.02, edges="b")
            def hem(u, v, a=a, b=b):
                t = a + (b - a) * u
                q = 2.15 * (1 - 0.05 * np.sin(u * math.pi))
                return np.stack([np.cos(t) * q, 3.8 - (0.18 + 0.12 * np.sin(u * math.pi)) * v, np.sin(t) * q], -1)
            m.sheet(hem, 6, 2, c, double=0.02, edges="cd")
            m.rod([(0, 4.68, 0), (math.cos(a) * 1.1, 4.36, math.sin(a) * 1.1), (math.cos(a) * 2.12, 3.8, math.sin(a) * 2.12)], 0.022, OAK, seg=5)
            m.rod([(0, 3.7, 0), (math.cos(a) * 1.1, 4.33, math.sin(a) * 1.1)], 0.016, OAK, seg=4)
        m.ball(0, 5.0, 0, 0.1, BRASS, seg=12, rings=8)
    for a in (0.4, 2.5, 4.6):  # bent-wood chairs
        with m.at(x + math.cos(a) * 1.75, 0, z + math.sin(a) * 1.75, ry=-a - math.pi / 2):
            m.cyl(0, 0.86, 0, 0.44, 0.09, OAKH, b=0.03, seg=24)
            m.torus(0, 0.45, 0, 0.36, 0.025, OAK, seg=22, tube=6)
            for q in range(4):
                b = q / 4 * TAU + 0.78
                m.rod([(math.cos(b) * 0.33, 0.88, math.sin(b) * 0.33), (math.cos(b) * 0.43, 0, math.sin(b) * 0.43)], 0.035, OAK, seg=7)
            for w, h in ((0.4, 1.0), (0.24, 0.78)):
                m.rod(spline([(-w, 0.9, -0.24), (-w * 1.02, 0.9 + h * 0.6, -0.36), (0, 0.9 + h, -0.42), (w * 1.02, 0.9 + h * 0.6, -0.36), (w, 0.9, -0.24)], 5), 0.034, OAK, seg=7)
    for q, c in ((-0.35, 0xf6f1e6), (0.4, 0xf6f1e6)):  # two cups on saucers, a small vase
        with m.at(x + q, TABLE, z + 0.35 * (1 if q > 0 else -1)):
            m.lathe([(0, 0), (0.17, 0.02), (0.2, 0.05), (0.1, 0.04), (0.08, 0.05), (0.13, 0.2), (0.11, 0.2), (0.09, 0.14), (0, 0.13)], Tone(c, "clean", 0.25), r=0.01, n=1, seg=18)
    topiary(m, 2.5, 0.6, s=0.95)
    topiary(m, -2.3, 0.3, s=0.95)


TABLE = 1.42  # the top of its table


def f11(m):
    """A queue between ropes, up to a welcome board with bulbs."""
    for x in (0.7, 3.1):
        for i in range(5):
            post(m, x, 1.6 + i * 1.45)
            if i < 4:
                m.rod(bend((x, 1.36, 1.68 + i * 1.45), (x, 1.36, 1.6 + (i + 1) * 1.45 - 0.08), 0.34), 0.062, ROPE, seg=9)
                for z in (1.72 + i * 1.45, 1.6 + (i + 1) * 1.45 - 0.12):
                    m.ball(x, 1.35, z, 0.085, BRASS, seg=10, rings=7)
    # The board: a moulded frame, three pictures of the goods, bulbs all round.
    for x in (-4.0, -1.5):
        m.rod([(x + 0.1, 0, 0.9), (x + 0.1, 4.75, 0.9)], 0.09, BRASS, seg=12)
        m.cyl(x + 0.1, 0, 0.9, 0.36, 0.12, IRON, b=0.04, seg=20)
        m.ball(x + 0.1, 4.86, 0.9, 0.15, BRASS, seg=14, rings=9)
    m.slab(rect(-4.12, 1.68, -1.18, 4.52), 0.72, 0.34, NAVY, b=0.06, r=0.1, n=2)
    m.slab(rect(-3.86, 1.94, -1.44, 4.26), 1.04, 0.08, BRASS, b=0.025, r=0.03, n=1, back=False, holes=[rect(-3.76, 2.04, -1.54, 4.16)])
    m.box(-3.78, 2.02, 1.03, 2.24, 2.16, 0.05, Tone(0xffe2a4, "clean", 0.5, g=0.2), b=0.01)
    for i in range(9):
        for y in (1.81, 4.39):
            m.ball(-3.95 + i * 0.325, y, 1.08, 0.075, BULB, seg=9, rings=6)
    for i in range(6):
        for x in (-3.98, -1.32):
            m.ball(x, 2.18 + i * 0.37, 1.08, 0.075, BULB, seg=9, rings=6)
    for i in range(3):
        m.mark(f"goods{i}", -3.6 + i * 0.7, 2.3, 1.09, w=0.6, h=0.9, d=0.12)
    m.box(-3.6, 3.55, 1.08, 1.88, 0.13, 0.02, NAVY, n=0)
    m.box(-3.25, 3.3, 1.08, 1.2, 0.1, 0.02, NAVY, n=0)


def f10(m):
    """A red carpet with a gold edge, a lit gold arch, ropes on both sides."""
    m.box(-1.5, 0, 0.3, 3.0, 0.08, 7.6, CARPET, b=0.025, cut=1.2)
    for x in (-1.56, 1.38):
        m.box(x, 0.012, 0.3, 0.18, 0.09, 7.6, Tone(0xe0ab3e, "weave", 0.6, 0.4), b=0.02)
    for s in (-1, 1):
        with m.at(s * 2.1, 0, 0.7):
            m.cbox(0, 0, 0, 0.9, 0.16, 0.9, M, b=0.04)
            m.cbox(0, 0.16, 0, 0.76, 0.2, 0.76, GOLD, b=0.05)
            fl = lambda y, a: -0.018 * np.maximum(0, np.cos(a * 12)) ** 0.6 * ((y > 0.7) & (y < 3.3))
            m.lathe(None, GOLD, smooth=[(0.32, 0.36), (0.32, 0.44), (0.25, 0.52), (0.25, 0.66), (0.24, 0.72), (0.23, 2.0), (0.205, 3.28), (0.205, 3.36), (0.26, 3.42), (0.24, 3.5), (0.34, 3.62)], seg=48, bump=fl)
            m.cbox(0, 3.6, 0, 0.8, 0.16, 0.8, GOLD, b=0.04)
            m.cbox(0, 3.76, 0, 0.62, 0.12, 0.62, M, b=0.03)
        for i in range(4):
            post(m, s * 2.25, 2.6 + i * 1.7, GOLD, 1.4)
            if i < 3:
                m.rod(bend((s * 2.25, 1.28, 2.68 + i * 1.7), (s * 2.25, 1.28, 4.22 + i * 1.7), 0.33), 0.062, ROPE, seg=9)
        big_pot(m, s * 3.35, 0.9, 0, 0.9, Tone(0xfdfcf9, "clean", 0.3))
    a = np.linspace(0, math.pi, 25)
    for r, w in ((2.1, 0.17), (1.74, 0.07)):
        m.rod(np.stack([np.cos(a) * r, 3.86 + np.sin(a) * r * 0.72, 0 * a + 0.7], 1), w, GOLD, seg=12)
    for i in range(12):  # leaves of gold between the two rings
        b = (i + 0.5) / 12 * math.pi
        with m.at(math.cos(b) * 1.91, 3.86 + math.sin(b) * 1.37, 0.7, rz=b):
            m.ball(0, 0, 0, 0.09, GOLD, sy=1.7, sz=0.6, seg=10, rings=7)
    for i in range(15):
        b = i / 14 * math.pi
        m.ball(math.cos(b) * 2.1, 3.86 + math.sin(b) * 1.52, 0.9, 0.085, BULB, seg=10, rings=7)
    # A gold sun on top.
    with m.at(0, 5.66, 0.72):
        m.ball(0, 0, 0, 0.3, GOLD, sz=0.5, seg=22, rings=12)
        for i in range(12):
            b = i / 12 * TAU
            m.rod([(math.cos(b) * 0.34, math.sin(b) * 0.34, 0), (math.cos(b) * (0.62 if i % 2 else 0.5), math.sin(b) * (0.62 if i % 2 else 0.5), 0)], 1.0, GOLD, seg=6, scale=[0.05, 0.012])


# ---------- 2: the left, deliveries ----------

def f23(m):
    """A sack trolley with one box, strapped on."""
    for z in (0.03, 0.87):
        m.rod(spline([(0.02, 0.24, z), (0.0, 0.4, z), (0.86, 2.86, z), (1.02, 3.1, z), (1.24, 3.16, z)], 4), 0.05, BLUE, seg=9)
        m.rod([(1.12, 3.14, z), (1.38, 3.17, z)], 0.072, RUBBER, seg=9)
        with m.at(0.2, 0.32, z + (0.16 if z > 0.4 else -0.16), rx=math.pi / 2):
            m.torus(0, 0, 0, 0.25, 0.085, RUBBER, seg=26, tube=9)
            m.lathe([(0.2, -0.05), (0.2, 0.05), (0.07, 0.03), (0.06, 0.09), (0, 0.09)], STEEL, r=0.015, n=1, seg=20)
            m.lathe([(0, -0.09), (0.06, -0.09), (0.07, -0.03), (0.2, -0.05)], STEEL, r=0.01, n=1, seg=20)
    m.rod([(0.2, 0.32, -0.12), (0.2, 0.32, 1.02)], 0.03, STEEL, seg=7)
    for u in (0.1, 0.36, 0.62, 0.9):
        m.rod([(0.86 * u, 0.4 + 2.46 * u, 0.03), (0.86 * u, 0.4 + 2.46 * u, 0.87)], 0.038, BLUE, seg=8)
    with m.at(0.0, 0.24, 0, rz=-0.3):
        m.slab([(-1.1, 0.0), (0.03, 0.0), (0.03, 0.05), (-1.1, 0.02)], 0.0, 0.9, STEEL, b=0.01, r=0.01, n=1)
    with m.at(-0.02, 0.27, 0.45, rz=-0.3):
        m.cbox(-0.52, 0, 0, 1.0, 1.05, 0.92, Tone(0xc99a5e, "paper", 0.85), b=0.03)
        m.cbox(-0.52, 1.03, 0, 0.18, 0.03, 0.93, Tone(0xe8d6a8, "clean", 0.35), b=0.005)
        for y in (0.3, 0.76):
            m.cbox(-0.52, y, 0, 1.03, 0.07, 0.95, Tone(0x2358b8, "weave", 0.8), b=0.008)
        m.box(-0.86, 0.42, 0.462, 0.36, 0.26, 0.012, WHITE, b=0.003)


def f22(m):
    """A delivery van in the company's colour, and what it brought."""
    car(m, 0, 0, -math.pi / 2, 0x2f7fe6, traffic.van, 0)
    crate(m, 1.95, 0, 0.6, 1.5, 0.85, 1.25)
    crate(m, 2.05, 0.86, 0.7, 1.3, 0.75, 1.05)
    m.mark("goods0", 2.2, 1.0, 0.85, w=1.0, h=1.0, d=0.7)
    sack(m, 2.5, 2.6, 0.95)
    m.mark("goods1", 1.95, 0, 3.5, w=0.9, h=1.05, d=0.65)


def f21(m):
    """A loading bay: two shutters half up, a canopy, two lorries backed on to it. (Its back is to the hills.)"""
    with m.at(0, 0, 0, ry=-math.pi / 2):
        m.slab([(-2.6, 0), (2.6, 0), (2.6, 1.2), (-2.6, 1.2)], -7, 14, CONC, b=0.05, r=0.03, n=1, cut=0)
        m.box(2.56, 0.98, -7, 0.07, 0.22, 14, SAFETY, b=0.01)
        for i in range(14):
            m.box(2.575, 0.98, -6.9 + i, 0.07, 0.22, 0.45, BLACK, b=0.008)
        with m.at(-2.2, 0, 0, ry=math.pi / 2):  # the wall, seen from the yard
            m.slab(rect(-7, 1.2, 7, 6.2), -0.4, 0.4, BRICK, holes=[rect(q - 1.6, 1.21, q + 1.6, 4.7) for q in (-3.5, 3.5)], b=0.03, r=0.0, n=1, bn=1)
            for q in (-3.5, 3.5):
                m.box(q - 1.78, 1.2, -0.1, 0.18, 3.6, 0.2, SAFETY, b=0.02)
                m.box(q + 1.6, 1.2, -0.1, 0.18, 3.6, 0.2, SAFETY, b=0.02)
                m.box(q - 1.78, 4.7, -0.1, 3.56, 0.4, 0.36, STEEL, b=0.05)
                k0 = 5 if q < 0 else 0
                for i in range(k0, 9):
                    m.box(q - 1.6, 1.24 + i * 0.385, -0.24, 3.2, 0.36, 0.09, Tone(0xd3d8df, "clean", 0.36, 0.5), b=0.025)
                if k0:  # half open: shelves of boxes in the lit room behind
                    m.box(q - 1.6, 1.21, -2.2, 3.2, 3.5, 0.06, Tone(0x8a6a48, "planks", 0.8, g=0.12), n=0)
                    for g in (-1.66, 1.6):
                        m.box(q + g, 1.21, -2.2, 0.06, 3.5, 1.8, Tone(0x8a6a48, "planks", 0.8, g=0.12), n=0)
                    for a in range(3):
                        m.box(q - 1.5 + a * 1.02, 1.21, -1.9, 0.92, 0.9 + 0.3 * (a % 2), 0.8, Tone([0xc99a5e, 0xb98a4e, 0xd3a96c][a], "paper", 0.85), b=0.03)
                with m.at(q, 5.62, 0.05):
                    m.rod([(0, 0, 0), (0, 0.15, 0.35), (0, 0.02, 0.6)], 0.035, IRON, seg=7)
                    with m.at(0, 0, 0.62):
                        m.lathe([(0.3, -0.24), (0.31, -0.22), (0.13, -0.03), (0.05, 0.06), (0, 0.07)], NAVY, r=0.01, n=1, seg=20)
                        m.lathe([(0, -0.05), (0.12, -0.06), (0.29, -0.23)], WHITE, r=0.01, n=1, seg=20, lining=True)
                        m.ball(0, -0.15, 0, 0.1, BULB, seg=10, rings=7)
                # Rubber buffers under each door.
                for g in (-1, 1):
                    m.box(q + g * 1.25 - 0.17, 0.45, 4.78, 0.34, 0.6, 0.16, RUBBER, b=0.03)
        for z in (-3.5, 3.5):
            crate(m, 0.0, 1.2, z - 1.45, 1.5, 0.95, 1.25)
            crate(m, 0.1, 1.2, z + 0.3, 1.4, 0.95, 1.25)
            m.mark(f"goods{int(z > 0)}", 0.25, 2.2, z - 1.25, w=1.0, h=1.0, d=0.7, ry=1)
        # The canopy: steel beams, ribbed sheets, a blue edge.
        for z in (-6.7, -2.2, 2.2, 6.7):
            m.cyl(3.1, 0, z, 0.15, 6.0, STEEL, seg=12, b=0.02)
            m.cbox(3.1, 0, z, 0.55, 0.12, 0.55, CONC, b=0.03)
            m.slab([(-2.5, 5.9), (3.3, 5.9), (3.3, 6.14), (-2.5, 6.14)], z - 0.09, 0.18, STEEL, b=0.02, r=0.01, n=1)
        m.box(-2.7, 6.14, -7.3, 6.3, 0.14, 14.6, Tone(0xdfe3e6, "seam", 0.45, 0.4), b=0.03, cut=1.5)
        m.box(3.52, 5.86, -7.36, 0.14, 0.62, 14.72, BLUE, b=0.03)
        for z in (-7.36, 7.24):
            m.box(-2.7, 5.86, z, 6.3, 0.62, 0.12, BLUE, b=0.03)
        for i, z in enumerate((-3.5, 3.5)):
            car(m, 7.0, z, 0, [0x2f7fe6, 0xd8352a][i], traffic.lorry, 0)


def _wheelset(m, x, r, tone, spokes, side, t=0.12):
    with m.at(side * x, r, 0, ry=side * math.pi / 2):
        with m.at(rx=math.pi / 2):
            m.lathe([(r - 0.12, -t / 2), (r + 0.06, -t / 2), (r + 0.06, -t / 4), (r, -t / 4), (r, t / 2), (r - 0.12, t / 2)], RAIL, r=0.01, n=1, seg=30)
            m.torus(0, 0.0, 0, r - 0.1, 0.05, tone, seg=26, tube=6)
            m.cyl(0, -t / 2, 0, 0.12, t * 1.3, tone, b=0.02, seg=14)
        for q in range(spokes):
            a = q / spokes * TAU
            m.rod([(math.cos(a) * 0.08, math.sin(a) * 0.08, 0), (math.cos(a) * (r - 0.1), math.sin(a) * (r - 0.1), 0)], 0.032, tone, seg=5)


def _engine(m):
    """A small saddle engine: red boiler, brass bands, a green-black cab roof. Runs towards -z."""
    P = Tone(0xc8281e, "clean", 0.24, skin="coat")
    m.box(-1.2, 0.92, -3.5, 2.4, 0.3, 6.7, BLACK, b=0.04)
    m.box(-1.28, 1.2, -3.4, 2.56, 0.08, 6.5, P, b=0.02)
    with m.at(0, 2.2, 0, rx=math.pi / 2):  # the boiler, its axis along z (up = +z here)
        m.lathe([(0, -3.5), (0.86, -3.46), (0.98, -3.38), (1.0, -3.3)], BLACK, r=0.03, seg=40)
        m.lathe([(1.0, -3.3), (1.0, -2.35)], BLACK, r=0.01, seg=40)
        m.lathe([(1.04, -2.35), (1.04, 1.1)], P, r=0.01, seg=40)
        for z in (-2.35, -1.2, -0.05, 1.0):
            m.lathe([(1.04, z), (1.075, z + 0.02), (1.075, z + 0.1), (1.04, z + 0.12)], BRASS, r=0.01, n=1, seg=40)
        m.lathe([(0, -3.6), (0.2, -3.58), (0.24, -3.5)], BRASS, r=0.02, seg=20)
        for q in range(10):
            a = q / 10 * TAU
            m.ball(math.cos(a) * 0.86, -3.45, math.sin(a) * 0.86, 0.045, STEEL, seg=7, rings=5)
    with m.at(0, 0, -2.8):  # chimney, flared, brass cap
        m.lathe([(0.36, 3.05), (0.28, 3.2), (0.22, 3.4), (0.26, 4.2), (0.3, 4.28)], BLACK, r=0.03, seg=24)
        m.lathe([(0.3, 4.26), (0.42, 4.4), (0.42, 4.52), (0.3, 4.52), (0.27, 4.4)], BRASS, r=0.03, seg=24)
    for z, r in ((-1.5, 0.36), (0.1, 0.42)):  # domes
        with m.at(0, 3.1, z):
            m.lathe(None, BRASS, smooth=[(r * 1.3, 0.0), (r * 1.05, 0.1), (r, 0.25), (r, 0.45), (r * 0.85, 0.66), (r * 0.5, 0.8), (0, 0.85)], seg=26)
    m.rod([(0, 3.2, 0.75), (0, 3.7, 0.75)], 0.05, BRASS, seg=8)  # whistle
    m.ball(0, 3.74, 0.75, 0.09, BRASS, seg=10, rings=7)
    # The cab.
    m.box(-1.24, 1.26, 1.05, 2.48, 1.5, 0.14, P, b=0.03)
    for s in (-1, 1):
        with m.at(s * 1.24, 0, 2.1, ry=s * math.pi / 2):
            m.slab(rect(-1.05, 1.26, 1.05, 4.0), -0.1, 0.1, P, holes=[rect(-0.7, 2.7, 0.7, 3.75)], b=0.02, r=0.12, n=2)
            m.slab(rect(-0.8, 1.45, 0.8, 2.45), 0.0, 0.02, BRASS, holes=[rect(-0.75, 1.5, 0.75, 2.4)], b=0.006, r=0.08, n=1, back=False)
            m.slab(rect(-0.76, 2.64, 0.76, 3.81), 0.0, 0.03, BRASS, holes=[rect(-0.68, 2.72, 0.68, 3.73)], b=0.006, r=0.1, n=1, back=False)
    for x in (-0.6, 0.6):
        with m.at(x, 3.35, 1.02, rx=-math.pi / 2):
            m.torus(0, 0, 0, 0.26, 0.04, BRASS, seg=20, tube=6)
            m.cyl(0, -0.03, 0, 0.25, 0.04, Tone(0x24343f, "clean", 0.06), b=0.01, seg=20)
    m.box(-1.2, 2.7, 1.05, 2.4, 1.3, 0.12, P, b=0.03)
    m.box(-0.8, 1.7, 1.2, 1.6, 1.3, 0.1, Tone(0x3a2a20, "clean", 0.6, 0.4), b=0.03)
    m.ball(0, 1.95, 1.33, 0.2, Tone(0xff8a30, "clean", 0.5, g=0.8), sz=0.4, seg=12, rings=8)
    t = np.linspace(-1, 1, 9)
    m.sweep([(x * 1.5, 4.24 - 0.24 * x * x, 2.1) for x in t], [(-1.35, -0.04), (1.35, -0.04), (1.35, 0.05), (-1.35, 0.05)], BLACK)
    m.box(-1.2, 1.26, 3.05, 2.4, 1.1, 0.12, P, b=0.03)
    for i in range(12):
        m.ball((i % 4 - 1.5) * 0.5, 2.1 + 0.1 * (i % 3), 2.55 + 0.2 * (i // 4), 0.24, Tone(0x26282c, "gravel", 0.6), seg=7, rings=5)
    # Tanks, lamps, buffers, wheels and the rods between them.
    m.box(-1.2, 0.5, -3.72, 2.4, 0.42, 0.26, RED, b=0.04)
    m.slab([(-1.1, 0.12), (1.1, 0.12), (0.7, 0.55), (-0.7, 0.55)], -3.75, 0.08, BLACK, b=0.01, r=0.02, n=1)
    for x in (-0.8, 0.8):
        with m.at(x, 0.74, -3.72, rx=-math.pi / 2):
            m.lathe([(0.09, 0), (0.09, 0.26), (0.2, 0.28), (0.2, 0.33), (0, 0.36)], STEEL, r=0.012, n=1, seg=16)
    with m.at(0, 3.4, -3.25):
        m.box(-0.2, -0.1, -0.05, 0.4, 0.5, 0.4, BLACK, b=0.05)
        with m.at(0, 0.15, -0.05, rx=-math.pi / 2):
            m.lathe([(0.19, 0), (0.19, 0.08), (0.15, 0.09)], BRASS, r=0.01, n=1, seg=18)
            m.lathe([(0, 0.07), (0.15, 0.05)], Tone(0xfff0c8, "clean", 0.15, g=0.9), r=0.01, n=1, seg=18)
    for s in (-1, 1):
        for z in (-2.4, -0.75, 0.9):
            with m.at(0, 0.3, z):
                _wheelset(m, 1.02, 0.6, RED, 10, s)
        m.box(s * 1.15 - 0.03, 0.72, -2.4, 0.06, 0.13, 3.3, RAIL, b=0.02)
        for z in (-2.4, -0.75, 0.9):
            with m.at(s * 1.15, 0.785, z, rz=math.pi / 2):
                m.cyl(0, -0.07, 0, 0.1, 0.14, RAIL, b=0.02, seg=12)
        with m.at(s * 1.2, 1.0, -2.95, rx=math.pi / 2):
            m.cyl(0, -0.45, 0, 0.27, 0.95, P, b=0.03, seg=22)
            m.cyl(0, -0.5, 0, 0.29, 0.1, BRASS, b=0.02, seg=22)
        m.rod([(s * 1.2, 1.0, -2.5), (s * 1.2, 0.82, -0.75)], 0.04, RAIL, seg=7)


def _line(m, z0, long):
    m.slab([(-2.1, -0.02), (2.1, -0.02), (1.6, 0.16), (-1.6, 0.16)], z0, long, Tone(0x9a948c, "gravel", 0.95), b=0.02, r=0.02, n=1)
    k = round(long / 1.15)
    for i in range(k):
        z = z0 + (i + 0.5) * long / k - 0.23
        m.box(-1.45, 0.12, z, 2.9, 0.15, 0.46, DARKH.but(c=[0x5f4128, 0x6b4a30, 0x553a24][i % 3]), b=0.025)
        for x in (-0.95, 0.95):
            m.box(x - 0.16, 0.26, z + 0.06, 0.32, 0.05, 0.34, IRON, b=0.01, n=0)
    for x in (-0.95, 0.95):  # rails with a foot, a web and a head
        m.slab([(x - 0.12, 0.29), (x + 0.12, 0.29), (x + 0.03, 0.34), (x + 0.03, 0.42), (x + 0.075, 0.44), (x + 0.075, 0.52), (x - 0.075, 0.52), (x - 0.075, 0.44), (x - 0.03, 0.42), (x - 0.03, 0.34)], z0, long, RAIL, b=0.0, r=0.008, n=1, bn=1)


def f20(m):
    """A small railway: sleepers in gravel, rails in chairs, a stone platform with a lamp, a steam engine with three wagons."""
    # (Three lengths of line: features.ts shows as many as the plot has room for, and as many wagons.)
    for name, z0, long in (("", -9, 18), ("f20r1", -19, 10), ("f20r2", -31, 12)):
        with m.into(name, parent="f20") if name else contextlib.nullcontext():
            _line(m, z0, long)
    m.box(2.0, 0, -4, 2.3, 0.86, 13, Tone(0xcfc4b0, "stone", 0.8), b=0.03, cut=3)
    m.box(1.9, 0.86, -4.08, 2.48, 0.12, 13.16, Tone(0xe0d6c2, "paving", 0.8), b=0.03, cut=3)
    m.box(1.98, 0.975, -4, 0.22, 0.012, 13, Tone(0xf5c93a, "clean", 0.6), n=0)
    with m.at(3.6, 0.97, 4.6, k=0.72):
        lamp.build(m, 7.2)
    with m.at(3.35, 0.97, 1.3, ry=-math.pi / 2, k=0.85):
        props.bench(m)
    planter(m, 3.55, -3.4, 0.7, 1.9, 0.55, NAVY, 0.97, 2)
    for z, c in ((-0.7, 0x8a5a38), (-0.1, 0x3b5a78)):  # two suitcases
        m.box(3.4, 0.97, z, 0.42, 0.72 if c > 0x500000 else 0.55, 0.5, Tone(c, "leather", 0.55), b=0.06, n=2)
    with m.into("f20train", parent="f20"):
        with m.at(0, 0.24, 0):
            _engine(m)
            for i in range(3):
                with m.at(0, 0, 4.5 + i * 4.9), m.into(f"f20w{i}", parent="f20train") if i else contextlib.nullcontext():
                    c = Tone([0x2f7fe6, 0x3a8a5a, 0xe0a52e][i], "planks", 0.55)
                    m.box(-1.12, 0.86, -2.1, 2.24, 0.26, 4.2, BLACK, b=0.03)
                    m.rod([(0, 0.95, -2.75), (0, 0.95, -2.05)], 0.06, STEEL, seg=8)
                    for s in (-1, 1):
                        m.box(s * 1.16 - 0.06, 1.12, -2.05, 0.12, 1.2, 4.1, c, b=0.025)
                        for z in (-2.0, -0.68, 0.62, 1.86):
                            m.box(s * 1.24 - 0.05, 0.95, z, 0.1, 1.42, 0.14, BLACK, b=0.015)
                        for z in (-1.3, 1.3):
                            with m.at(0, 0.3, z):
                                _wheelset(m, 1.0, 0.46, IRON, 6, s)
                    for z in (-2.05, 1.93):
                        m.box(-1.16, 1.12, z, 2.32, 1.2, 0.12, c, b=0.025)
                    m.box(-1.1, 1.12, -1.95, 2.2, 0.06, 3.9, DARKH, n=0)
                    if i == 1:
                        for q in range(6):
                            sack(m, -0.5 + (q % 2), -1.25 + (q // 2) * 1.2, 0.92, 1.18, [0xcdb489, 0xd9c49c][q % 2])
                    elif i == 0:
                        for q in range(3):
                            crate(m, -0.95, 1.2, -1.85 + q * 1.25, 1.9, 1.45, 1.1)
                    else:
                        for q in range(5):
                            log(m, (-0.62 + (q % 3) * 0.62 + (0.31 if q > 2 else 0), 1.5 + 0.56 * (q > 2), -1.85), (-0.62 + (q % 3) * 0.62 + (0.31 if q > 2 else 0), 1.5 + 0.56 * (q > 2), 1.85), 0.31)
                        for q in range(1):
                            log(m, (0, 2.62, -1.8), (0, 2.62, 1.8), 0.31)


# ---------- 3: the right, making ----------

def f33(m):
    """A workbench with a vice, a saw, a hammer and a mug."""
    for i, z in enumerate((-0.66, -0.22, 0.22)):
        m.box(-1.6, 1.34, z, 3.2, 0.16, 0.43, OAKH.but(c=[0xa8784a, 0xb58352, 0x9d6f44][i]), b=0.025)
    m.box(-1.45, 1.06, 0.42, 2.9, 0.28, 0.1, OAKH, b=0.02)
    for x in (-1.42, 1.18):
        for z in (-0.58, 0.3):
            m.box(x, 0, z, 0.24, 1.34, 0.24, OAK, b=0.03)
        m.box(x + 0.05, 0.3, -0.4, 0.14, 0.16, 0.8, OAKH, b=0.02)
    for z in (-0.5, 0.02):
        m.box(-1.35, 0.44, z, 2.7, 0.08, 0.48, PINEH, b=0.015)
    crate(m, -0.95, 0.52, -0.42, 0.9, 0.45, 0.75, slats=2)
    bucket(m, 0.65, 0.0, 0.62, y=0.52)
    with m.at(0.95, 1.5, 0.3):  # the vice
        V = Tone(0x2358b8, "clean", 0.4, 0.2)
        m.box(-0.22, 0, -0.32, 0.44, 0.1, 0.5, V, b=0.03)
        m.box(-0.2, 0.08, -0.2, 0.4, 0.34, 0.16, V, b=0.04)
        m.box(-0.2, 0.08, 0.06, 0.4, 0.34, 0.14, V, b=0.04)
        m.box(-0.2, 0.32, -0.05, 0.4, 0.1, 0.03, STEEL, b=0.005)
        with m.at(0, 0.2, 0.18, rx=math.pi / 2):
            m.cyl(0, 0, 0, 0.045, 0.36, STEEL, seg=10)
        m.rod([(-0.24, 0.2, 0.5), (0.24, 0.2, 0.5)], 0.025, STEEL, seg=7)
    with m.at(-0.55, 1.51, 0.0, ry=0.25):  # a saw lying down, a hammer
        with m.at(rx=-math.pi / 2):
            m.slab([(-0.72, -0.05), (0.5, -0.16), (0.5, 0.2), (-0.72, 0.04)], 0.005, 0.018, Tone(0xc6ccd2, "clean", 0.22, 0.95), b=0.003, r=0.01, n=1)
            m.slab([(0.44, -0.2), (0.86, -0.18), (0.9, 0.2), (0.44, 0.22)], 0, 0.06, DARKH, holes=[rect(0.56, -0.07, 0.76, 0.1)], b=0.02, r=0.06, n=2)
    m.rod([(0.05, 1.54, 0.28), (0.5, 1.54, 0.08)], 0.032, PINE, seg=8)
    with m.at(0.06, 1.55, 0.28, ry=0.42):
        m.cbox(0, -0.04, 0, 0.11, 0.1, 0.34, IRON, b=0.025)
    with m.at(-1.25, 1.5, -0.35):
        m.lathe([(0, 0), (0.12, 0), (0.13, 0.27), (0.11, 0.27), (0.1, 0.2), (0, 0.2)], RED, r=0.015, seg=20)
        m.rod(spline([(0.12, 0.22, 0), (0.22, 0.19, 0), (0.21, 0.08, 0), (0.11, 0.06, 0)], 4), 0.02, RED, seg=6)
    for q in range(9):  # curls of wood on the ground
        with m.at(-0.6 + m.rng.random() * 1.6, 0.03, 0.7 + m.rng.random() * 0.5, ry=m.rng.random() * 6, rx=math.pi / 2 * 0.9):
            m.torus(0, 0, 0, 0.06, 0.012, PINE, seg=10, tube=4)


def _beams(m, W, H, tone, z=0.06):
    """Half timber: posts, rails and two slanting braces, on a wall face at z 0."""
    b = dict(b=0.025)
    for x in (-W / 2, -W / 6 - 0.12, W / 6 - 0.12, W / 2 - 0.26):
        m.box(x, 0, -0.05, 0.26, H, 0.05 + z, tone, **b)
    for y in (0, H * 0.46, H - 0.26):
        m.box(-W / 2, y, -0.05, W, 0.24, 0.03 + z, tone.but(turn=True), **b)
    for s in (-1, 1):
        m.slab([(s * W / 2, 0.2), (s * (W / 2 - 0.3), 0.2), (s * (W / 6 + 0.1), H * 0.46), (s * (W / 6 + 0.4), H * 0.46)][:: s], -0.04, 0.02 + z, tone, b=0.015, r=0.01, n=1)


def f32(m):
    """A workshop: half timber on a stone foot, a tiled roof, a chimney, a wide door that stands open."""
    a = Site(m, 0, 5)
    a.trim = contextlib.nullcontext  # (one piece, so it comes and goes with the rest)
    m.box(-3.05, 0, -2.65, 6.1, 0.6, 5.1, STONE, b=0.05)
    for s, (ry, off, W) in enumerate(((0, 2.3, 5.8), (math.pi, 2.5, 5.8), (math.pi / 2, 2.9, 4.8), (-math.pi / 2, 2.9, 4.8))):
        with m.at(math.sin(ry) * off, 0.6, math.cos(ry) * off - (0.1 if s > 1 else 0), ry=ry):
            holes = [rect(-2.45, 0.02, -0.45, 2.85), rect(0.55, 1.0, 2.2, 2.7)] if s == 0 else [rect(-0.8, 1.0, 0.8, 2.6)] if s > 1 else []
            # (Cut into small pieces: the timber covers the wall's own corners, and shade is kept in corners.)
            m.slab(rect(-W / 2, 0, W / 2, 3.6), -0.22, 0.22, CREAMW, holes=holes, b=0.02, r=0.0, n=1, bn=1, cut=0.6)
            if s == 0:
                for x in (-2.72, -0.44, 0.28, 2.22, 2.64):
                    m.box(x, 0, -0.05, 0.26, 3.6, 0.13, DARKW, b=0.025)
                for y, x0, x1 in ((2.86, -2.9, 2.9), (3.36, -2.9, 2.9), (0.0, -0.2, 2.9)):
                    m.box(x0, y, -0.05, x1 - x0, 0.22, 0.12, DARKH, b=0.025)
                a.window(1.38, 1.0, 1.65, 1.7, deep=0.16, kind="sash")
                # Inside the door: warm light on a tool wall.
                m.box(-2.7, 0.0, -1.7, 2.6, 3.0, 0.06, Tone(0xb98a56, "planks", 0.8, g=0.3), n=0)
                for q in range(4):
                    m.rod([(-2.2 + q * 0.42, 1.4, -1.6), (-2.2 + q * 0.42, 2.3, -1.6)], 0.035, [STEEL, DARKW, STEEL, RED][q], seg=6)
                    m.box(-2.3 + q * 0.42, 2.2, -1.62, 0.2, 0.16, 0.06, IRON, b=0.02)
                m.box(-2.3, 0, -1.55, 1.7, 0.95, 0.5, OAKH, b=0.03)
                m.ball(-1.45, 2.6, -1.0, 0.12, BULB, seg=10, rings=7)
                for g in (-1, 1):  # the two leaves, folded back
                    with m.at(-1.45 + g * 1.0, 0.03, 0.06, ry=g * 1.95):
                        with m.at(0, 0, 0, ry=0 if g > 0 else math.pi):
                            for q in range(3):
                                m.box(-(0.02 + q * 0.33) - 0.31, 0, -0.05, 0.31, 2.8, 0.1, Tone(0x2f7fe6, "wood", 0.5), b=0.02)
                            for y in (0.4, 2.2):
                                m.box(-0.97, y, 0.04, 0.95, 0.12, 0.05, IRON, b=0.012)
                                m.box(-0.97, y, -0.09, 0.95, 0.12, 0.05, IRON, b=0.012)
            else:
                _beams(m, W, 3.6, DARKW)
                if s > 1:
                    a.window(0, 1.0, 1.6, 1.6, deep=0.16, kind="pair")
    with m.at(0, 0, -0.1):
        a.gable(5.8, 4.8, 4.2, 2.3, ROOF, over=0.45, wall=CREAMW, ridge="x")
        for x in (-1, 1):  # timber in each gable
            with m.at(x * 2.92, 4.2, 0, ry=x * math.pi / 2):
                m.box(-0.12, 0, -0.02, 0.24, 2.0, 0.08, DARKW, b=0.02)
                for g in (-1, 1):
                    m.rod([(g * 1.5, 0.02, 0.02), (g * 0.05, 1.3, 0.02)], 0.08, DARKW, seg=6)
    m.box(1.4, 4.7, -1.65, 0.95, 3.1, 0.95, BRICK, b=0.025, cut=1)
    m.box(1.3, 7.6, -1.75, 1.15, 0.16, 1.15, BRICKH, b=0.03)
    m.box(1.24, 7.76, -1.81, 1.27, 0.16, 1.27, STONE, b=0.04)
    m.cyl(1.87, 7.92, -1.17, 0.27, 0.6, CLAY, top=0.23, seg=18)
    m.cyl(1.87, 8.5, -1.17, 0.2, 0.03, Tone(0x120f0d, "clean", 1.0), seg=14, n=1)
    barrel(m, 3.75, 1.5, 0.9)
    crate(m, 3.2, 0, -0.5, 1.3, 0.95, 1.1)
    for q in range(6):  # firewood against the wall
        log(m, (3.15 + 0.24 * (q % 3) + 0.12 * (q > 2), 0.16 + 0.26 * (q > 2), -2.2), (3.15 + 0.24 * (q % 3) + 0.12 * (q > 2), 0.16 + 0.26 * (q > 2), -0.8), 0.13)


def f31(m):
    """A factory wing: brick piers, tall steel windows, a saw-tooth roof of glass, two chimneys."""
    m.box(-5.05, 0, -4.05, 10.1, 0.8, 8.1, Tone(0xb9b1a2, "stone", 0.85), b=0.05, cut=2.5)
    for s, (ry, off, W, n) in enumerate(((0, 3.9, 9.8, 4), (math.pi, 3.9, 9.8, 4), (math.pi / 2, 4.9, 7.8, 3), (-math.pi / 2, 4.9, 7.8, 3))):
        with m.at(math.sin(ry) * off, 0, math.cos(ry) * off, ry=ry):
            cw = W / n
            hs = [rect(-W / 2 + (i + 0.5) * cw - 0.82, 1.7, -W / 2 + (i + 0.5) * cw + 0.82, 5.6) for i in range(n)]
            m.slab(rect(-W / 2, 0.8, W / 2, 6.6), -0.35, 0.35, BRICK, holes=hs, b=0.02, r=0.0, n=1, bn=1, back=False)
            for i in range(n):
                x = -W / 2 + (i + 0.5) * cw
                gridwin(m, x - 0.82, 1.7, 1.64, 3.9, 3, 6, deep=0.25)
                glazing(m, (x - 0.8, 1.72, -0.27), (x + 0.8, 1.72, -0.27), (x + 0.8, 5.58, -0.27), (x - 0.8, 5.58, -0.27), 1, 2, 0xffffff, "room", s * 5 + i)
                with m.at(x, 5.62, 0.02):
                    m.slab([(-1.0, 0), (1.0, 0), (1.1, 0.36), (-1.1, 0.36)], -0.05, 0.12, Tone(0xe9dcc3, "stone", 0.75), b=0.02, r=0.0, n=1, cut=0.5)  # (its ends are inside the piers)
            for i in range(n + 1):
                x = -W / 2 + i * cw
                m.cbox(x, 0.8, 0.06, 0.56 if 0 < i < n else 0.7, 5.8, 0.3, BRICKH, b=0.03)
                m.cbox(x, 6.2, 0.1, 0.74, 0.22, 0.4, STONE, b=0.04)
    m.box(-5.2, 6.6, -4.2, 10.4, 0.4, 8.4, STONE, b=0.07)
    m.box(-4.9, 7.0, -3.9, 9.8, 0.1, 7.8, Tone(0x6d7278, "gravel", 0.95), n=0)
    for i in range(3):
        x = -4.8 + i * 3.2
        m.slab([(x, 7.05), (x + 3.15, 7.05), (x + 3.15, 9.0), (x + 3.0, 9.0)], -3.8, 7.6, Tone(0x8b95a0, "seam", 0.5, 0.4), b=0.03, r=0.02, n=1)
        with m.at(x + 3.17, 7.2, 0, ry=math.pi / 2):
            gridwin(m, -3.6, 0, 7.2, 1.65, 8, 2, deep=-0.02, sill=None)
            glazing(m, (-3.55, 0.05, 0.0), (3.55, 0.05, 0.0), (3.55, 1.6, 0.0), (-3.55, 1.6, 0.0), 4, 1, 0xffffff, "room", i * 7)
    for x in (-2.6, 2.2):
        with m.at(x, 7.0, -2.4):
            m.cbox(0, 0, 0, 1.7, 1.1, 1.7, BRICK, b=0.04)
            m.cbox(0, 1.1, 0, 1.86, 0.16, 1.86, STONE, b=0.04)
            m.lathe([(0.74, 1.2), (0.56, 6.6)], BRICK, r=0.01, seg=28)
            for y in (5.5, 5.9):
                m.lathe([(0.59, y), (0.66, y + 0.03), (0.66, y + 0.16), (0.58, y + 0.2)], WHITE, r=0.02, n=1, seg=28)
            m.lathe([(0.56, 6.6), (0.7, 6.7), (0.7, 7.0), (0.45, 7.0), (0.42, 6.5)], STONE, r=0.03, seg=28)
            m.cyl(0, 6.4, 0, 0.43, 0.05, Tone(0x120f0d, "clean", 1.0), seg=16, n=1)
            for q in range(9):  # climbing irons
                m.rod([(-0.12, 1.7 + q * 0.52, 0.74 - q * 0.015), (-0.12, 1.7 + q * 0.52, 0.86 - q * 0.015), (0.12, 1.7 + q * 0.52, 0.86 - q * 0.015), (0.12, 1.7 + q * 0.52, 0.74 - q * 0.015)], 0.02, IRON, seg=4)
    # A side door with a lamp, pipes, a pallet.
    m.rod([(5.0, 7.0, 3.0), (5.3, 6.5, 3.0), (5.3, 0.4, 3.0), (5.3, 0.1, 3.3)], 0.11, IRON, seg=10)
    crate(m, 5.5, 0, 0.6, 1.4, 1.0, 1.4)
    crate(m, 5.6, 1.0, 0.7, 1.2, 0.8, 1.2)


def f30(m):
    """A glass hall: a round roof on white ribs, a moving belt, two machines, two robot arms."""
    m.box(-6.45, 0, -4.45, 12.9, 0.4, 8.9, CONC, b=0.05, cut=3)
    m.box(-6.05, 0.4, -4.05, 12.1, 0.06, 8.1, Tone(0xe7ebf0, "paving", 0.3), b=0.01, cut=2)
    W = Tone(0xf6f5f0, "clean", 0.35)
    ring = lambda r, x: [(x, 5.6 + math.sin(a) * r * 0.62, math.cos(a) * r) for a in np.linspace(0, math.pi, 23)]
    for x in np.linspace(-6.1, 6.1, 7):
        for z in (-4.1, 4.1):
            m.cbox(x, 0.4, z, 0.2, 5.25, 0.24, W, b=0.03)
            m.cbox(x, 0.4, z, 0.4, 0.14, 0.44, STEEL, b=0.02)
        m.rod(ring(4.1, x), 0.12, W, seg=8)
    for a in np.linspace(0, math.pi, 8):
        m.rod([(-6.2, 5.6 + math.sin(a) * 2.54, math.cos(a) * 4.1), (6.2, 5.6 + math.sin(a) * 2.54, math.cos(a) * 4.1)], 0.055, W, seg=6)
    for z in (-4.1, 4.1):
        for y in (2.1, 3.85):
            m.box(-6.1, y, z - 0.05, 12.2, 0.09, 0.1, W, b=0.02)
    for x in (-6.1, 6.1):  # the round ends
        for y in (2.1, 3.85, 5.55):
            m.box(x - 0.05, y, -4.1, 0.1, 0.09, 8.2, W, b=0.02)
        for z in (-2.05, 0, 2.05):
            m.box(x - 0.05, 0.45, z - 0.05, 0.1, 5.1 + 2.54 * math.sqrt(1 - (z / 4.1) ** 2), 0.1, W, b=0.02)
    # (Its glass is drawn by the game, so what is inside stays clear.)
    for x in (-3.05, 3.05):  # long lamps over the belt
        m.box(x - 1.3, 5.3, -0.2, 2.6, 0.1, 0.4, W, b=0.02)
        m.box(x - 1.22, 5.26, -0.13, 2.44, 0.05, 0.26, Tone(0xffeecb, "clean", 0.4, g=0.9), n=0)
        for q in (-1.1, 1.1):
            m.rod([(x + q, 5.4, 0), (x + q, 7.9, 0)], 0.018, STEEL, seg=4)
        m.mark(f"lamp{int(x > 0)}", x, 4.9, 0.3)
    # The belt.
    m.box(-5.4, 1.5, -0.62, 10.8, 0.12, 1.24, Tone(0x2a2d32, "rubber", 0.8), b=0.03, cut=1)
    for z in (-0.86, 0.72):
        m.box(-5.5, 1.32, z, 11, 0.4, 0.14, SAFETY, b=0.03)
        m.box(-5.5, 1.74, z + 0.03, 11, 0.05, 0.08, STEEL, b=0.015)
    for x in (-5.4, 5.4):
        with m.at(x, 1.5, 0, rx=math.pi / 2):
            m.cyl(0, -0.62, 0, 0.2, 1.24, STEEL, b=0.02, seg=18)
    for i in range(6):
        for z in (-0.86, 0.72):
            m.box(-5.0 + i * 1.95, 0.46, z, 0.16, 0.9, 0.14, IRON, b=0.02)
        m.box(-5.0 + i * 1.95, 0.7, -0.8, 0.12, 0.1, 1.6, IRON, b=0.02)
    for i, x in enumerate((-2.6, 2.6)):  # two machines behind it
        m.box(x - 1.1, 0.46, -3.4, 2.2, 3.1, 1.9, Tone(0xf3f4f2, "clean", 0.28, skin="coat"), b=0.12, n=2)
        m.box(x - 1.12, 0.46, -3.42, 2.24, 0.34, 1.94, NAVY, b=0.04)
        m.slab(rect(x - 0.8, 1.75, x + 0.35, 2.95), -1.52, 0.05, IRON, b=0.02, r=0.08, n=2)
        m.slab(rect(x - 0.73, 1.82, x + 0.28, 2.88), -1.49, 0.04, Tone(0x24465c, "clean", 0.08, g=0.35), b=0.01, r=0.06, n=1)
        for q in range(4):
            m.box(x - 0.62, 2.0 + q * 0.2, -1.455, 0.3 + 0.17 * ((q * 2 + i) % 4), 0.08, 0.012, Tone([0x5ae08a, 0x5fd0ff, 0xffd35a, 0xff8a6a][q], "clean", 0.4, g=0.8), n=0)
        for q in range(3):
            m.ball(x + 0.6 + (q % 2) * 0.24, 2.7 - q * 0.28, -1.5, 0.07, [RED, SAFETY, Tone(0x46b868, "clean", 0.3, g=0.5)][q], seg=10, rings=7)
        with m.at(x + 0.7, 3.56, -2.5):
            m.cyl(0, 0, 0, 0.09, 0.3, IRON, seg=10)
            for q, c in enumerate((0x46d878, 0xffc23a, 0xe04838)):
                m.cyl(0, 0.3 + q * 0.17, 0, 0.12, 0.15, Tone(c, "clean", 0.3, g=0.8 if q == 0 else 0.1), seg=14, b=0.02)
        m.rod(spline([(x - 0.6, 3.5, -2.6), (x - 0.6, 4.3, -2.6), (x - 0.5, 4.6, -3.2), (x - 0.5, 4.7, -4.0)], 4), 0.16, STEEL, seg=12)
    for i, s in enumerate((-1, 1)):  # the arms
        with m.at(s * 2.2, 0.46, 2.3):
            m.cyl(0, 0, 0, 0.62, 0.16, IRON, b=0.04, seg=26)
            with m.into(f"f30arm{i}", parent="f30"):
                m.lathe([(0.52, 0.16), (0.5, 0.42), (0.34, 0.56), (0.3, 0.72), (0, 0.74)], ORANGE, r=0.05, seg=26)
                for g in (-1, 1):
                    m.slab([(-0.24, 0.5), (0.24, 0.5), (0.62, 1.95), (0.42, 2.3), (0.16, 2.1), (-0.1, 1.3)], g * 0.23 - 0.06, 0.12, ORANGE, b=0.03, r=0.12, n=3)
                with m.at(0.38, 2.05, 0, rx=math.pi / 2):
                    m.cyl(0, -0.34, 0, 0.23, 0.68, IRON, b=0.04, seg=20)
                    m.cyl(0, -0.37, 0, 0.12, 0.74, STEEL, b=0.02, seg=14)
                m.sweep([(0.38, 2.08, 0.0), (0.34, 2.34, -0.7), (0.24, 2.44, -1.55)], [(-0.14, -0.14), (0.14, -0.14), (0.14, 0.14), (-0.14, 0.14)], ORANGE, scale=[1.1, 0.9, 0.66])
                m.ball(0.24, 2.44, -1.6, 0.17, IRON, seg=16, rings=10)
                m.cyl(0.24, 2.02, -1.6, 0.07, 0.36, STEEL, seg=12)
                m.cbox(0.24, 1.96, -1.6, 0.42, 0.08, 0.2, IRON, b=0.02)
                for g in (-1, 1):
                    m.cbox(0.24 + g * 0.19, 1.72, -1.6, 0.05, 0.28, 0.16, STEEL, b=0.012)
                m.rod(spline([(-0.05, 0.6, 0.2), (0.0, 1.5, 0.36), (0.3, 2.42, 0.3), (0.3, 2.62, -0.6), (0.24, 2.56, -1.4)], 5), 0.04, RUBBER, seg=6)


# ---------- 4: the roof ----------

def f43(m):
    m.cyl(0, 0, 0, 0.2, 0.22, IRON, b=0.04, seg=16)
    m.cyl(0, 0.2, 0, 0.055, 2.4, WHITE, top=0.04, b=0.01, seg=12)
    m.ball(0, 2.68, 0, 0.1, BRASS, seg=14, rings=9)
    with m.at(0, 1.5, 0):
        with m.into("f43flag", parent="f43"):
            for k, c in enumerate((0x2f7fe6, 0xfaf5e8, 0x2f7fe6)):
                def f(u, v, k=k):
                    return np.stack([0.05 + 1.5 * u, k * 0.31 + 0.31 * v - 0.1 * u, 0.15 * np.sin(u * 7) * u ** 0.6], -1)
                m.sheet(f, 20, 4, Tone(c, "canvas", 0.85), double=0.014)


def _frame(m, xs, top, back):
    """Iron legs, slanting stays and cross wires behind a board."""
    for x in xs:
        m.box(x - 0.09, 0, -0.24, 0.18, top, 0.16, IRON, b=0.02)
        m.rod([(x, 0.05, -back), (x, top * 0.94, -0.2)], 0.055, IRON, seg=7)
        for z in (-0.16, -back):
            m.cbox(x, 0, z, 0.4, 0.08, 0.4, IRON, b=0.02)
    for a, b in zip(xs[:-1], xs[1:]):
        m.rod([(a, 0.25, -0.17), (b, top * 0.6, -0.17)], 0.022, STEEL, seg=5)
        m.rod([(b, 0.25, -0.17), (a, top * 0.6, -0.17)], 0.022, STEEL, seg=5)


def f42(m):
    """A painted billboard with a walkway and three lamps."""
    _frame(m, (-2.6, 0, 2.6), 3.6, 1.6)
    m.slab(rect(-3.55, 1.45, 3.55, 4.65), -0.12, 0.24, WHITE, b=0.05, r=0.05, n=2)
    m.box(-3.32, 1.68, 0.1, 6.64, 2.74, 0.05, Tone(0xffd26a, "paper", 0.7), b=0.005)
    m.slab([(-3.32, 1.68), (3.32, 1.68), (3.32, 2.5), (2.4, 2.86), (1.5, 2.88), (0.6, 2.6), (-0.4, 2.38), (-1.6, 2.5), (-2.5, 2.82), (-3.32, 2.86)], 0.13, 0.045, Tone(0x2f7fe6, "paper", 0.6), b=0.01, r=0.12, n=3, back=False)
    m.slab([(-3.32, 1.68), (3.32, 1.68), (3.32, 2.05), (2.2, 2.3), (0.9, 2.1), (-0.6, 1.92), (-2.0, 2.2), (-3.32, 2.3)], 0.16, 0.04, Tone(0x2358b8, "paper", 0.6), b=0.01, r=0.12, n=3, back=False)
    with m.at(1.95, 3.5, 0.14, rx=math.pi / 2):
        m.cyl(0, 0, 0, 0.56, 0.06, Tone(0xfff6dc, "paper", 0.6), b=0.01, seg=30)
        for i in range(12):
            a = i / 12 * TAU
            m.rod([(math.cos(a) * 0.66, 0.02, math.sin(a) * 0.66), (math.cos(a) * 0.86, 0.02, math.sin(a) * 0.86)], 0.035, Tone(0xfff6dc, "clean", 0.6), seg=5)
    for i in range(3):
        m.mark(f"goods{i}", -2.7 + i * 0.98, 2.2, 0.21, w=0.85, h=1.2, d=0.12)
    m.box(-3.6, 1.2, 0.05, 7.2, 0.08, 0.75, Tone(0x3a3f46, "panel", 0.6, 0.4), b=0.02)
    for x in np.linspace(-3.5, 3.5, 6):
        m.rod([(x, 1.24, 0.76), (x, 1.75, 0.76)], 0.022, IRON, seg=5)
    m.rod([(-3.55, 1.75, 0.76), (3.55, 1.75, 0.76)], 0.028, IRON, seg=6)
    from store import sign_lamp
    for x in (-2.3, 0, 2.3):
        sign_lamp(m, x, 4.55, 0.02, out=0.9)


def f41(m):
    """A big lit sign: a sun over a wave, bulbs all round. No name."""
    _frame(m, (-3.4, -1.1, 1.1, 3.4), 4.6, 1.9)
    m.slab(rect(-4.6, 1.5, 4.6, 6.0), -0.2, 0.5, NAVY, b=0.09, r=0.4, n=5)
    m.slab(rect(-4.18, 1.92, 4.18, 5.58), 0.28, 0.07, BRASS, b=0.02, r=0.24, n=4, back=False, holes=[rect(-4.1, 2.0, 4.1, 5.5)], hr=0.2)
    m.slab(rect(-4.12, 1.98, 4.12, 5.52), 0.24, 0.07, Tone(0xffd488, "clean", 0.5, g=0.16), b=0.005, r=0.2, n=4, back=False)
    with m.at(0, 4.0, 0.3, rx=math.pi / 2):
        m.cyl(0, 0, 0, 1.0, 0.12, Tone(0xf0641c, "clean", 0.35, g=0.3), b=0.03, seg=44)
        for i in range(14):
            a = i / 14 * TAU
            m.rod([(math.cos(a) * 1.14, 0.05, math.sin(a) * 1.14), (math.cos(a) * 1.42, 0.05, math.sin(a) * 1.42)], 0.05, Tone(0xf0641c, "clean", 0.35, g=0.3), seg=6)
    wave = lambda x, a, b: a + b * math.sin(x * 1.35 + 0.6)
    for a, b, z, c in ((3.0, 0.42, 0.36, 0x3f8cf0), (2.6, 0.36, 0.42, 0x2358b8)):
        top = [(x, wave(x + (0.9 if z > 0.4 else 0), a, b)) for x in np.linspace(4.06, -4.06, 27)]
        m.slab([(-4.06, 2.04), (4.06, 2.04), *top], z, 0.07, Tone(c, "clean", 0.35, g=0.22), b=0.015, r=0.0, n=1, back=False)
    n = 46
    P = 2 * (8.8 + 4.1)
    for i in range(n):
        u = i / n * P
        x, y = (-4.4 + u, 5.8) if u < 8.8 else (4.4, 5.8 - (u - 8.8)) if u < 12.9 else (4.4 - (u - 12.9), 1.7) if u < 21.7 else (-4.4, 1.7 + (u - 21.7))
        x, y = x * (0.985 if abs(y - 3.75) > 1.7 else 1), y
        m.ball(x, y, 0.34, 0.105, BULB, seg=10, rings=7)


def f40(m):
    """An airship: a white hull of long panels, blue fins and band, a cabin with lit windows, two engines. Its mooring mast stays on the roof."""
    m.cyl(0, 0, 0, 0.3, 0.2, IRON, b=0.04, seg=16)
    m.cyl(0, 0.2, 0, 0.09, 2.2, WHITE, top=0.05, b=0.01, seg=12)
    m.lathe([(0.02, 2.4), (0.16, 2.6), (0.18, 2.7), (0.1, 2.68), (0, 2.6)], BRASS, r=0.02, seg=18)
    with m.at(0, 40, 0):
        with m.into("f40ship", parent="f40"):
            rad = lambda u: 2.45 * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 2.3, 0, 1)) * (1 - 0.13 * u)
            def hull(u0, u1, out=0.0):
                def f(u, v):
                    q = u0 + (u1 - u0) * u
                    a = v * TAU
                    r = rad(q) + out - 0.03 * np.abs(np.cos(a * 8)) * (rad(q) > 0.4)
                    return np.stack([7.2 - q * 14.4, np.cos(a) * r, np.sin(a) * r], -1)
                return f
            m.sheet(hull(0, 1), 40, 64, Tone(0xfaf8f1, "clean", 0.3, skin="coat"))
            for u0, u1, c in ((0.33, 0.43, 0x2f7fe6), (0.455, 0.475, 0xffc64a)):
                m.sheet(hull(u0, u1, 0.02), 6, 64, Tone(c, "clean", 0.3, skin="coat"))
            m.ball(7.2, 0, 0, 0.2, BRASS, sx=1.4, seg=16, rings=10)
            for i in range(4):
                with m.at(-5.7, 0, 0, rx=i * math.pi / 2):
                    m.slab([(1.0, 1.35), (-1.2, 0.95), (-1.75, 2.85), (-1.1, 3.05), (-0.1, 2.7)], -0.07, 0.14, BLUE, b=0.05, r=0.16, n=3)
                    m.slab([(-1.3, 1.1), (-1.18, 1.1), (-1.6, 2.8), (-1.75, 2.8)], -0.085, 0.17, WHITE, b=0.02, r=0.03, n=1)
            # The cabin.
            m.slab([(-1.9, -3.3), (1.5, -3.3), (2.1, -2.75), (2.1, -2.2), (-2.1, -2.2)], -0.68, 1.36, NAVY, b=0.14, r=0.22, n=4)
            for s in (-1, 1):
                for k in range(6):
                    m.slab(rect(-1.7 + k * 0.56, -2.88, -1.28 + k * 0.56, -2.48), s * 0.69 - 0.02, 0.04, Tone(0xffdf9e, "clean", 0.2, g=0.7), b=0.008, r=0.09, n=2)
                m.box(-1.9, -3.08, s * 0.69 - 0.015, 3.5, 0.05, 0.03, BRASS, n=0)
                m.rod([(-0.6, -2.7, s * 0.6), (-0.6, -2.55, s * 1.35)], 0.05, STEEL, seg=7)
                with m.at(-0.6, -2.55, s * 1.5, rz=-math.pi / 2):
                    m.lathe([(0, -0.62), (0.13, -0.58), (0.24, -0.3), (0.27, 0.1), (0.22, 0.42), (0.12, 0.5), (0, 0.5)], STEEL, r=0.05, seg=20)
                with m.at(-1.26, -2.55, s * 1.5):
                    with m.into(f"f40prop{int(s > 0)}", parent="f40ship"):
                        for q in range(3):
                            with m.at(rx=q / 3 * TAU):
                                m.slab([(-0.03, 0.05), (0.05, 0.05), (0.07, 0.6), (-0.01, 0.62)], -0.07, 0.14, OAK, b=0.015, r=0.02, n=1)
                        m.ball(0, 0, 0, 0.09, BRASS, seg=12, rings=8)
            for x in (-1.2, 1.2):
                m.cyl(x, -3.55, 0, 0.22, 0.26, STEEL, top=0.16, seg=16)
                m.cyl(x, -3.58, 0, 0.17, 0.04, LIT, seg=14, n=1)
            for a in np.linspace(-1.5, 1.5, 4):
                for s in (-1, 1):
                    m.rod([(a, -2.25, s * 0.5), (a * 1.2, -2.02, s * 1.0)], 0.02, STEEL, seg=4)


# ---------- 5: the grounds ----------

def f53(m):
    """One small bed of flowers in a stone edge."""
    m.box(-1.65, 0, -0.55, 3.3, 0.3, 1.3, STONE, b=0.06, n=2)
    m.box(-1.45, 0.26, -0.36, 2.9, 0.1, 0.92, SOIL, b=0.03)
    for i in range(12):
        x, z = -1.2 + (i % 6) * 0.48, -0.12 + (i // 6) * 0.42
        bush(m, x + m.rng.normal() * 0.05, 0.52, z, 0.27, GREEN, 60, 0.17, [FLOWERS[(i * 2) % 5]], 5)
    for i in range(7):
        x, z = -1.3 + i * 0.43, 0.02 + m.rng.random() * 0.2
        m.rod([(x, 0.4, z), (x + 0.03, 1.1, z)], 0.018, Tone(0x5f9a35, "clean", 0.6), seg=5)
        m.ball(x + 0.03, 1.2, z, 0.12, Tone([0xf2587a, 0xffc93c, 0xfdf7ee][i % 3], "clean", 0.5), sy=1.35, seg=12, rings=8)
    with m.at(1.25, 0.3, 0.42, rx=-0.15):
        m.rod([(0, 0, 0), (0, 0.5, 0)], 0.022, DARKW, seg=5)
        m.box(-0.16, 0.42, 0, 0.32, 0.22, 0.03, WHITE, b=0.01)


def f52(m):
    """The studio's fountain, ringed with paving and four pots."""
    m.lathe([(4.6, 0), (4.6, 0.06), (0, 0.06)], Tone(0xe0d6c2, "paving", 0.82), r=0.02, n=1, seg=48)
    with m.at(0, 0.05, 0):
        props.fountain(m, 2.5)
    for i in range(4):
        a = i / 4 * TAU + 0.78
        x, z = math.cos(a) * 3.9, math.sin(a) * 3.9
        pot(m, x, 0.06, z, 0.4, 0.62)
        bush(m, x, 0.98, z, 0.46, GREEN, 150, 0.2, [FLOWERS[i], FLOWERS[(i + 2) % 5]], 9)


def f51(m):
    """A walled garden: hedges round four beds, roses, a figure in the middle, two benches."""
    m.box(-6.3, 0, -5.1, 12.6, 0.06, 10.4, GRAVEL, b=0.02, cut=2)
    for ix, x in enumerate((-6, 1.2)):
        for iz, z in enumerate((-4.8, 1.2)):
            for bx, bz, w, d in ((x, z, 4.8, 0.8), (x, z + 3.0, 4.8, 0.8), (x, z + 0.8, 0.8, 2.2), (x + 4.0, z + 0.8, 0.8, 2.2)):
                H4.hedge(m, bx, bz, w, d, 0.9, 0.05, 6)
            m.box(x + 0.75, 0.05, z + 0.75, 3.3, 0.22, 2.3, SOIL, b=0.02)
            for i in range(18):
                px, pz = x + 1.05 + (i % 6) * 0.54 + m.rng.normal() * 0.06, z + 1.1 + (i // 6) * 0.78 + m.rng.normal() * 0.06
                cs = [[0xf2587a, 0xffd0dc], [0xffc93c, 0xfdf7ee], [0xfdf7ee, 0xf2587a], [0x9a6cff, 0xffd0dc]][ix * 2 + iz]
                posy(m, px, 0.42, pz, 0.42, cs, 6, 14)
            H4.cone(m, x + (4.4 if ix == 0 else 0.4), z + (3.4 if iz == 0 else 0.4), 2.2, 0.5)
    m.lathe([(1.5, 0.05), (1.5, 0.18), (0, 0.18)], STONE, r=0.04, seg=40)
    H4.statue(m, 0, 0.16, 0.05, 1.0)
    for x, ry in ((-5.3, math.pi / 2), (5.3, -math.pi / 2)):
        with m.at(x, 0.05, 0.1, ry=ry, k=0.62):
            props.bench(m)


def f50(m):
    """Palace gates standing open, clipped trees in marble tubs, two carpets of flowers."""
    m.box(-2.7, 0, -4.6, 5.4, 0.06, 11.2, GRAVEL, b=0.02, cut=2)
    for s in (-1, 1):
        with m.at(s * 4.2, 0, 5):
            m.cbox(0, 0, 0, 2.0, 0.45, 2.0, MB, b=0.06)
            m.cbox(0, 0.45, 0, 1.6, 4.5, 1.6, MB, b=0.05)
            for q in range(5):
                m.cbox(0, 0.56 + q * 0.87, 0, 1.72, 0.77, 1.72, M, b=0.06)
            m.cbox(0, 4.95, 0, 1.8, 0.16, 1.8, GOLD, b=0.03)
            m.cbox(0, 5.11, 0, 2.15, 0.34, 2.15, M, b=0.09)
            m.lathe([(0.46, 5.45), (0.28, 5.6), (0.28, 5.7)], M, r=0.03, seg=20)
            m.ball(0, 6.25, 0, 0.6, GOLD, seg=24, rings=16)
            with m.at(0, 3.7, 0.9):
                m.cbox(0, 0, 0.1, 0.36, 0.56, 0.24, IRON, b=0.04)
                m.cbox(0, 0.08, 0.13, 0.26, 0.4, 0.24, Tone(0xffe0a8, "clean", 0.4, g=0.9), b=0.03)
        with m.at(s * 3.4, 0, 5, ry=math.pi / 2 + (0.7 if s > 0 else -0.7)):
            for i in range(10):
                x, h = 0.06 + i * 0.335, 3.1 + math.sin(i / 9 * math.pi / 2) * 1.15
                m.rod([(x, 0.2, 0), (x, 0.2 + h, 0)], 0.045, GOLD, seg=6)
                m.cyl(x, 0.2 + h, 0, 0.09, 0.36, GOLD, top=0.004, seg=6, n=1, b=0.01)
            for y in (0.4, 1.7, 2.9):
                m.box(0, y, -0.05, 3.15, 0.12, 0.1, GOLD, b=0.02)
            for q in range(4):
                with m.at(0.4 + q * 0.74, 2.3, 0, rx=math.pi / 2):
                    m.torus(0, 0, 0, 0.3, 0.035, GOLD, seg=20, tube=5)
        x0 = 5.2 if s > 0 else -9.6
        m.box(x0, 0, -4.4, 4.4, 0.34, 7.6, M, b=0.07, n=2, cut=2)
        m.box(x0 + 0.28, 0.3, -4.12, 3.84, 0.09, 7.04, SOIL, b=0.02)
        cs = [0xf2587a, 0xfdf7ee, 0xffc93c] if s > 0 else [0x9a6cff, 0xfdf7ee, 0xffc93c]
        for i in range(7):
            for k in range(12):
                c = cs[0] if i in (0, 6) or k in (0, 11) else cs[2] if abs(i - 3) + abs(k - 5.5) < 2.2 else cs[1]
                posy(m, x0 + 0.62 + i * 0.53, 0.46, -3.75 + k * 0.6, 0.42, [c], 6, 9)
        for i in range(3):
            with m.at(s * 3.6, 0, -4 + i * 3.4):
                m.lathe([(0.42, 0), (0.46, 0.08), (0.4, 0.14), (0.56, 0.62), (0.62, 0.66), (0.62, 0.76), (0.5, 0.76), (0.48, 0.66), (0, 0.65)], M, r=0.03, seg=24)
                m.rod([(0, 0.6, 0), (0, 3.0, 0)], 0.06, DARKW, seg=7)
                for q in range(3):
                    clump(m, (0, 1.25 + q * 0.98, 0), 0.62 - q * 0.14, int(230 - q * 60), 0.24, DEEP, sy=0.95, inner=0.88, under=1.1, core=0.88)


ALL = [f13, f12, f11, f10, f23, f22, f21, f20, f33, f32, f31, f30, f43, f42, f41, f40, f53, f52, f51, f50]


def upgrades(m):
    m.tiny = 0.1
    marks = {}
    for i, fn in enumerate(ALL):
        m.marks = {}
        with m.at((i % 5) * 80, 0, (i // 5) * 80):
            with m.into(fn.__name__):
                fn(m)
        marks.update({fn.__name__ + k: v for k, v in m.marks.items()})
    m.marks = marks


MORE = {"upgrades": (upgrades, 91)}
