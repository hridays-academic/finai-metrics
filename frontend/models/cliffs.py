"""
The white cliff town (phase 41): olives, lemons and dark slim cypresses, umbrella pines, lavender, pink flowers over walls,
big painted jars, blue benches, boats with a bright sail.
blender -b -P models/cliffs.py -- <raw out> [draft] [only=olive,sailboat]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place, hull, rock  # noqa: E402
from cliffs_town import *  # noqa: E402,F401,F403
from cliffs_town import BLOCKS, BOUG, BRICKR, CHALKW, COB, FLAG, NEAR, SAFF, SEA_, VINEW, millsails, paint  # noqa: E402
from flora import rush  # noqa: E402

OLIVEB = Tone(0x8a7c6c, "bark", 0.95)


def olive(s):
    """An old olive: a trunk of two twisted halves, silver leaves."""
    for sg in (-1, 1):
        s.rod([(sg * 0.22, -0.05, 0), (sg * 0.1, 0.7, 0.14 * sg), (-sg * 0.12, 1.4, -0.1 * sg), (sg * 0.55, 2.3, 0.1 * sg)], 0.24, OLIVEB, seg=(9, 5, 4)[s.q], scale=[1.25, 0.95, 0.8, 0.4])
    ends = [((-0.8, 2.6, 0.2), 0.95), ((0.8, 2.7, 0.1), 1.0), ((0, 3.2, -0.2), 1.0), ((0.1, 2.5, 0.8), 0.75), ((-0.1, 2.5, -0.9), 0.75)]
    crown(s.m, s.q, ends, (0x5a7258, 0x8ba384, 0xc8d6b8), 0.2, (2.6, 3.0, 1.2)[s.q], 0.75)
    s.lay(3.8, 3.6, 4.0)


def lemontree(s):
    """A small round tree full of lemons, in a white ring of stone."""
    s.lathe([(0.75, 0), (0.75, 0.32), (0.55, 0.32), (0.55, 0.2)], CHALKW, r=0.04, n=1, seg=(20, 11, 7)[s.q])
    s.cyl(0, 0, 0, 0.56, 0.22, Tone(0x6e5442, "gravel", 0.98), seg=(16, 9, 6)[s.q], n=0)
    s.rod([(0, 0.1, 0), (0.05, 1.0, 0), (0, 1.7, 0)], 0.1, OLIVEB, seg=(8, 5, 3)[s.q])
    crown(s.m, s.q, [((0, 2.35, 0), 1.0), ((0.35, 2.1, 0.4), 0.7), ((-0.4, 2.2, -0.2), 0.7)], (0x2f6a2c, 0x54983c, 0x9ccc58), 0.19, (2.4, 3.0, 1.2)[s.q])
    n = (18, 11, 5)[s.q]
    for i in range(n):
        u, a = 1 - 2 * (i + 0.5) / n, i * 2.4
        q = math.sqrt(1 - u * u)
        s.ball(math.cos(a) * q * 1.05, 2.3 + u * 0.95, math.sin(a) * q * 1.05, 0.13, Tone(0xffd52e, "clean", 0.45), sy=1.25, seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(2.4, 2.4, 3.4)


def cypressd(s):
    """A cypress like a dark flame."""
    s.rod([(0, 0, 0), (0, 1.0, 0)], 0.13, OLIVEB, seg=(7, 4, 3)[s.q])
    n = (13, 9, 5)[s.q]
    ends = []
    for i in range(n):
        k = i / (n - 1)
        r = 0.72 * math.sin(min(1, 0.22 + k * 0.9) * math.pi) ** 0.8 + 0.12
        ends.append(((0.08 * math.sin(i * 2.4), 0.75 + 5.9 * k, 0.08 * math.cos(i * 2.4)), r))
    crown(s.m, s.q, ends, (0x1f4a34, 0x2f6a40, 0x5a9450), 0.17, (2.4, 3.0, 1.3)[s.q], 1.05)
    s.lay(1.7, 1.7, 7)


def umbrellapine(s):
    """A pine leaning from the wind, its crown one flat green table."""
    s.rod([(0, 0, 0), (0.25, 2.2, 0), (0.95, 4.6, 0.1), (1.1, 6.0, 0)], 0.23, Tone(0x9a6a4c, "bark", 0.95), seg=(10, 6, 4)[s.q], scale=[1.25, 0.95, 0.75, 0.5])
    ends = []
    n = (9, 9, 5)[s.q]
    for i in range(n):
        a, r = i * 2.39996, 2.4 * math.sqrt((i + 0.3) / n)
        p = np.array([1.1 + math.cos(a) * r, 6.5 + 0.2 * math.sin(i * 2) - 0.1 * r, math.sin(a) * r])
        ends.append((p, 1.05))
        if s.q < 2:
            s.rod([(1.0, 5.0 + 0.1 * i, 0.05), (1.05 + math.cos(a) * r * 0.5, 5.9, math.sin(a) * r * 0.5), p], 0.09, Tone(0x9a6a4c, "bark", 0.95), seg=4, scale=[1, 0.7, 0.3])
    crown(s.m, s.q, ends, (0x2c6038, 0x4a8a44, 0x90be5c), 0.27, (1.7, 2.2, 1.1)[s.q], 0.42)
    s.lay(7, 7, 7.4)


def bougbush(s):
    """A heap of pink flowers on green."""
    crown(s.m, s.q, [((0, 0.45, 0), 0.75), ((0.7, 0.35, 0.2), 0.55)], (0x2f6a34, 0x54924a, 0x90bc60), 0.17, (2.4, 3.0, 1.1)[s.q], 0.75)
    if s.q < 2:
        crown(s.m, s.q, [((0.02, 0.62, 0.05), 0.66), ((0.7, 0.48, 0.24), 0.48), ((-0.4, 0.5, 0.25), 0.42)], BOUG, 0.15, (2.6, 2.6)[s.q], 0.72)
    else:
        crown(s.m, 2, [((0.1, 0.62, 0.05), 0.7)], BOUG, 0.15, 1, 0.6)
    s.lay(2.4, 1.9, 1.3)


def lavender(s):
    """A cushion of lavender."""
    n = (90, 34, 12)[s.q]
    a = s.rng.random(n) * TAU
    q = np.sqrt(s.rng.random(n)) * 0.55
    rush(s, 80, 0.6, 0.55, (0.18, 0.3, 0.14), (0.5, 0.62, 0.36), 0.55, 8, 0.2)
    for i in range(n):
        x, z = math.cos(a[i]) * q[i], math.sin(a[i]) * q[i]
        h = 0.62 + 0.2 * s.rng.random()
        s.rod([(x * 1.2, h - 0.12, z * 1.2), (x * 1.42, h + 0.2, z * 1.42)], 0.05 if s.q < 2 else 0.12, Tone([0x7a5ad0, 0x9a7ae8, 0x6a48b8][i % 3], "turf", 0.95), seg=(4, 3, 3)[s.q])
    s.lay(1.7, 1.7, 1)


def bigjar(s):
    """A jar as tall as a child, blue lines round it, a small olive bush in it."""
    k = (22, 12, 7)[s.q]
    s.lathe([(0.34, 0), (0.56, 0.5), (0.6, 0.85), (0.46, 1.2), (0.36, 1.32), (0.44, 1.42), (0.34, 1.42), (0.3, 1.3)], Tone(0xd98a5a, "clean", 0.6), r=0.03, n=1, seg=k)
    if s.q < 2:
        for y, r in ((0.55, 0.575), (0.7, 0.6), (1.05, 0.54)):
            s.torus(0, y, 0, r, 0.035, Tone(COB, "clean", 0.5), seg=k, tube=4)
    crown(s.m, s.q, [((0, 1.7, 0), 0.42)], (0x4a6a48, 0x7d9a70, 0xb8cc9c), 0.15, (3.4, 3.8, 1.2)[s.q])
    s.lay(1.3, 1.3, 2.1)


def bluebench(s):
    """A white bench built of plaster, blue boards to sit on, a cushion."""
    s.box(-1.1, 0, -0.35, 2.2, 0.4, 0.62, CHALKW, b=0.07, n=n_(s), skip="y")
    s.box(-1.1, 0.4, -0.35, 2.2, 0.5, 0.16, CHALKW, b=0.06, n=n_(s))
    for z in (-0.12, 0.06, 0.22):
        s.box(-1.05, 0.4, z - 0.07, 2.1, 0.05, 0.14, paint(COB), n=0)
    s.box(0.2, 0.45, -0.16, 0.6, 0.1, 0.42, Tone(0xf2a62c, "stripe", 0.95), b=0.04, n=n_(s))
    s.lay(2.3, 0.9, 1)


def lampwhite(s):
    """A slim blue post with a white round lamp."""
    s.cyl(0, 0, 0, 0.24, 0.28, CHALKW, top=0.18, seg=(12, 7, 5)[s.q], n=0)
    s.cyl(0, 0.28, 0, 0.055, 2.6, paint(COB), seg=(8, 5, 4)[s.q], n=0)
    s.ball(0, 3.08, 0, 0.24, Tone(0xfff0d0, "clean", 0.3, g=1.0), seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.cyl(0, 2.82, 0, 0.13, 0.07, paint(COB), seg=(8, 5, 4)[s.q], n=0)
    s.cyl(0, 3.28, 0, 0.17, 0.1, paint(COB), top=0.03, seg=(8, 5, 4)[s.q], n=0)
    s.lay(0.6, 0.6, 3.4)


def strawshade(s):
    """A sunshade of straw, two low chairs under it."""
    s.rod([(0, 0, 0), (0, 2.6, 0)], 0.055, VINEW, seg=(7, 4, 3)[s.q])
    cone(s, 1.5, 2.05, 0.75, STRAWC, 3)
    for x in (-0.7, 0.7):
        with s.at(x, 0, 0.35, ry=x * 0.3):
            s.box(-0.32, 0.26, -0.5, 0.64, 0.07, 1.0, Tone(0xfaf4e6, "stripe", 0.95), n=0)
            s.quad((-0.32, 0.3, -0.5), (0.32, 0.3, -0.5), (0.32, 0.95, -0.95), (-0.32, 0.95, -0.95), Tone(0xfaf4e6, "stripe", 0.95), under=Tone(0xfaf4e6, "stripe", 0.95))
            for a in (-0.3, 0.3):
                for b in (-0.45, 0.42):
                    s.box(a - 0.03, 0, b - 0.03, 0.06, 0.28, 0.06, paint(COB), n=0)
    s.lay(3.1, 3.1, 2.9)


STRAWC = Tone(0xe2c27c, "weave", 0.95)


def lowwall(s):
    """Four metres of low white wall with a rounded top."""
    s.box(-2.02, 0, -0.17, 4.04, 0.72, 0.34, CHALKW, b=0.12, n=(3, 2, 1)[s.q], skip="y")
    s.lay(4.1, 0.4, 0.8)


def whitebridge(s):
    """A white footbridge of one low arch, twelve metres, a smooth wall on both sides (along x)."""
    n = (22, 12, 6)[s.q]
    x = np.linspace(-6, 6, n + 1)
    y = 1.25 * np.cos(x / 6 * math.pi / 2) ** 1.2 + 0.1
    low = np.where(np.abs(x) < 4.4, -0.7 + 1.35 * np.sqrt(np.maximum(0, 1 - (x / 4.4) ** 2)), -0.7)
    for i in range(n):
        a, b = i, i + 1
        s.quad((x[a], y[a], 1.3), (x[b], y[b], 1.3), (x[b], y[b], -1.3), (x[a], y[a], -1.3), FLAG)
        s.quad((x[b], low[b], 1.5), (x[a], low[a], 1.5), (x[a], low[a], -1.5), (x[b], low[b], -1.5), CHALKW)
        for sg in (-1, 1):
            q = [(x[a], low[a], sg * 1.55), (x[b], low[b], sg * 1.55), (x[b], y[b] + 0.8, sg * 1.55), (x[a], y[a] + 0.8, sg * 1.55)]
            s.quad(*(q if sg > 0 else q[::-1]), CHALKW)
            q = [(x[a], y[a], sg * 1.27), (x[b], y[b], sg * 1.27), (x[b], y[b] + 0.8, sg * 1.27), (x[a], y[a] + 0.8, sg * 1.27)]
            s.quad(*(q[::-1] if sg > 0 else q), CHALKW)
    for sg in (-1, 1):
        s.rod(np.stack([x, y + 0.8, 0 * x + sg * 1.41], 1), 0.17, CHALKW, seg=(7, 4, 3)[s.q])
        for e in (-6, 6):
            s.box(e - 0.3, -0.7, sg * 1.41 - 0.3, 0.6, 1.95, 0.6, CHALKW, b=0.1, n=n_(s), skip="y")
    s.lay(12.7, 3.5, 2.3)


def sailboat(s):
    """A fishing boat painted in bands, with one slanting sail; nose to +x, y 0 the water."""
    hull(s, 6.4, 2.1, 0.85, Tone(0xffffff, "planks", 1.0), Tone(0xc89a64, "planks", 0.8), paint(COB), 0.5, 0.4, 0.4, 2.2, paint(BRICKR))
    s.rod([(0.4, 0.4, 0), (0.55, 4.6, 0)], 0.075, VINEW, seg=(7, 4, 3)[s.q])
    a, b, c = np.array([2.5, 1.1, 0.0]), np.array([-0.9, 7.0, 0.0]), np.array([-2.8, 1.3, 0.75])
    s.rod([a, (a + b) / 2, b], 0.06, VINEW, seg=(6, 4, 3)[s.q])
    n = (8, 5, 3)[s.q]
    t = Tone(0xffffff, "stripe", 1.0)

    def sail(u, v):
        U, V = u[..., None], v[..., None]
        p = (a + (b - a) * U) * (1 - V) + (c + (b - c) * U) * V
        bow = np.sin(v * math.pi) * (1 - u) * 0.75 * np.sin(np.clip(u + 0.35, 0, 1) * math.pi) ** 0.5
        return p + np.stack([0 * u, 0 * u, bow], -1)
    s.sheet(sail, n, n, t)
    s.sheet(lambda u, v: sail(1 - u, v), n, n, t)
    s.box(-2.2, 0.55, -0.5, 0.9, 0.5, 1.0, paint(SAFF), b=0.05, n=n_(s))
    s.lay(6.8, 2.3, 7.2)


def dolphin(s):
    """A dolphin leaping: nose to +x, its middle at 0."""
    n = (14, 9, 6)[s.q]
    k = np.linspace(-1, 1, n)
    p = np.stack([k * 1.3, -0.34 * k ** 2, 0 * k], 1)
    r = 0.36 * np.maximum(0.05, 1 - np.abs(k * 0.98 + 0.05) ** 2.4) ** 0.8
    s.rod(p, 1.0, Tone(0x4f7a9c, "clean", 0.25), seg=(12, 7, 5)[s.q], scale=list(r))
    s.rod(p[1:-1] - (0, 0.08, 0), 1.0, Tone(0xe4eef2, "clean", 0.3), seg=(10, 6, 4)[s.q], scale=list(r[1:-1] * 0.86))
    s.rod([(1.2, -0.3, 0), (1.62, -0.52, 0)], 0.1, Tone(0x4f7a9c, "clean", 0.25), seg=(6, 4, 3)[s.q], scale=[1, 0.5])
    f = Tone(0x44698a, "clean", 0.3)
    s.quad((0.15, 0.3, 0), (-0.35, 0.22, 0), (-0.42, 0.68, 0), (-0.3, 0.66, 0), f, under=f)
    for sg in (-1, 1):
        s.quad((0.55, -0.2, sg * 0.24), (0.25, -0.22, sg * 0.24), (0.02, -0.5, sg * 0.72), (0.14, -0.48, sg * 0.74), f, under=f)
        s.quad((-1.2, -0.3, 0), (-1.45, -0.44, 0), (-1.75, -0.5, sg * 0.5), (-1.55, -0.44, sg * 0.52), f, under=f)
    s.lay(3.4, 1.5, 1.4)


THINGS = {f.__name__: (f, True) for f in (*NEAR, olive, lemontree, cypressd, umbrellapine, bougbush, lavender, bigjar, bluebench, lampwhite, strawshade, lowwall, whitebridge, sailboat, dolphin, millsails)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("cliffs", THINGS)
