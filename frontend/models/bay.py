"""
The hill city by the bay (phase 41): clipped street trees, magnolias in flower, dark cypresses bent by the wind, blue and
pink hydrangeas, picket fences, twin lamps, a flower cart; cable trams, sailing boats, gulls.
blender -b -P models/bay.py -- <raw out> [draft] [only=planetree,tramcar]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place, hull  # noqa: E402
from bay_town import *  # noqa: E402,F401,F403
from bay_town import BLOCKS, GOLDT, IRONB, NEAR, NAVYD, REDD, STONEB, TRIMW, YELD, tram, wood  # noqa: E402
from flora import blade  # noqa: E402
from green import P  # noqa: E402


def planetree(s):
    """A street tree, its crown kept round, in a square of iron at its foot."""
    b = Tone(0xa89880, "birch", 0.9)
    s.box(-0.75, 0, -0.75, 1.5, 0.06, 1.5, IRONB, n=0)
    s.rod([(0, 0, 0), (0.06, 1.3, 0), (0, 2.7, 0)], 0.17, b, seg=(9, 5, 4)[s.q], scale=[1.3, 0.9, 0.8])
    ends = [((0, 4.3, 0), 1.35)]
    for i in range((7, 6, 3)[s.q]):
        a = i * 2.39996
        p = np.array([math.cos(a) * 1.15, 3.6 + 0.35 * (i % 3), math.sin(a) * 1.15])
        ends.append((p, 0.95))
        s.rod([(0, 2.4, 0), p], 0.09, b, seg=(6, 4, 3)[s.q], scale=[1, 0.4])
    crown(s.m, s.q, ends, (0x2f7440, 0x5fa850, 0xb4d880), 0.24, (1.7, 1.8, 1)[s.q], 0.9)
    s.lay(4.2, 4.2, 5.6)


def magnolia(s):
    """A magnolia: bare grey arms, large pink and white cups at every end."""
    b = Tone(0x8a7a70, "bark", 0.95)
    s.rod([(0, -0.1, 0), (0.15, 0.9, 0), (0, 1.8, 0)], 0.18, b, seg=(8, 5, 4)[s.q], scale=[1.4, 0.95, 0.8])
    n = (12, 9, 5)[s.q]
    ends = []
    for i in range(n):
        a, u = i * 2.39996, (i + 0.5) / n
        r = 1.9 * math.sqrt(u)
        p = np.array([math.cos(a) * r, 4.5 - 1.5 * u, math.sin(a) * r])
        s.rod([(0, 1.7, 0), p * (0.6, 0.78, 0.6), p], 0.1, b, seg=(6, 4, 3)[s.q], scale=[1.1, 0.6, 0.3])
        ends.append((p, 0.62 if s.q < 2 else 1.0))
    crown(s.m, s.q, ends, (0xd86a9a, 0xf6a8c8, 0xfff0f6), (0.24, 0.32, 1)[s.q], (1.7, 1.9, 1)[s.q], 0.85)
    s.lay(4.8, 4.8, 5.2)


def windcypress(s):
    """A cypress by the sea, all its flat dark layers blown to one side."""
    b = Tone(0x6a5a4c, "bark", 0.95)
    s.rod([(0, -0.1, 0), (0.2, 1.6, 0), (0.9, 3.2, 0.1), (1.9, 4.6, 0)], 0.3, b, seg=(9, 5, 4)[s.q], scale=[1.35, 0.95, 0.7, 0.3])
    ends = []
    n = (9, 8, 5)[s.q]
    for i in range(n):
        u = (i + 0.4) / n
        p = np.array([0.4 + 3.1 * u + 0.4 * math.sin(i * 2.1), 3.2 + 1.9 * u + 0.35 * math.sin(i * 3.3), 1.15 * math.sin(i * 2.4) * (1 - 0.4 * u)])
        s.rod([(0.7, 2.9, 0.1), (0.7 + (p[0] - 0.7) * 0.6, p[1] - 0.5, p[2] * 0.5), p], 0.1, b, seg=(5, 4, 3)[s.q], scale=[1, 0.6, 0.3])
        ends.append((p, 1.05 - 0.2 * u))
    crown(s.m, s.q, ends, (0x1f4a34, 0x3a7048, 0x7a9c5c), 0.22, (1.5, 1.6, 1)[s.q], 0.42)
    s.lay(7, 4, 6)


def hydrangea(s):
    """A bush with round heads of blue, violet and pink."""
    crown(s.m, s.q, [((0, 0.42, 0), 0.62), ((0.5, 0.34, 0.1), 0.46), ((-0.48, 0.34, 0.12), 0.46)], (0x2f6a3a, 0x559a48, 0x9cc868), 0.2, (2.0, 1.9, 1)[s.q], 0.75)
    n = (17, 10, 5)[s.q]
    for i in range(n):
        a, u = i * 2.39996, (i + 0.5) / n
        r = 0.92 * math.sqrt(u)
        c = (math.cos(a) * r, 0.88 - 0.42 * u ** 1.4, math.sin(a) * r * 0.72)
        hue = [(0x4a6ac8, 0x7a9cf0, 0xc8dcff), (0x9a5ac8, 0xc48af0, 0xeed0ff), (0xd85a94, 0xf690b8, 0xffd8e8)][i % 3]
        if s.q == 0:
            P.clump(s.m, np.array(c), 0.2, 26, 0.13, hue, sy=0.85, core=0.8)
        else:
            s.ball(*c, 0.2, Tone(hue[1], "clean", 0.8), sy=0.85, seg=(7, 6, 5)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(2.0, 1.6, 1.1)


def twinlamp(s):
    """A cast-iron post with two globes."""
    g = Tone(0x24544c, "clean", 0.45, 0.3)
    s.cyl(0, 0, 0, 0.2, 0.5, g, top=0.12, seg=(12, 7, 5)[s.q], n=0)
    s.rod([(0, 0.45, 0), (0, 2.9, 0)], 0.07, g, seg=(8, 5, 3)[s.q], scale=[1.2, 0.8])
    s.rod([(-0.42, 2.95, 0), (-0.3, 2.72, 0), (0, 2.68, 0), (0.3, 2.72, 0), (0.42, 2.95, 0)], 0.045, g, seg=(6, 4, 3)[s.q])
    for x in (-0.42, 0.42):
        s.ball(x, 3.16, 0, 0.21, Tone(0xffe9b0, "clean", 0.3, g=1.0), seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
        s.cyl(x, 2.92, 0, 0.12, 0.07, GOLDT, seg=(9, 6, 5)[s.q], n=0)
    s.ball(0, 3.0, 0, 0.08, GOLDT, seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(1.3, 0.5, 3.4)


def parkbench(s):
    """A bench of teal slats on iron scrolls."""
    t = wood(0x2fa09a)
    for x in (-0.85, 0.85):
        s.rod([(x, 0, 0.24), (x, 0.4, 0.2), (x, 0.44, -0.18), (x, 0.92, -0.32)], 0.04, IRONB, seg=(6, 4, 3)[s.q])
        s.rod([(x, 0, -0.26), (x, 0.42, -0.16)], 0.04, IRONB, seg=(6, 4, 3)[s.q])
    for z in (-0.12, 0.04, 0.2):
        s.box(-1.05, 0.44, z - 0.065, 2.1, 0.05, 0.13, t, n=0)
    for y in (0.6, 0.78):
        s.box(-1.05, y, -0.3 - 0.06 * (y - 0.6) * 5, 2.1, 0.12, 0.045, t, n=0)
    s.lay(2.2, 0.7, 1.0)


def flowercart(s):
    """A barrow of flowers under a striped cloth."""
    s.box(-0.95, 0.55, -0.5, 1.9, 0.35, 1.0, wood(REDD), b=0.03, n=n_(s))
    for z in (-0.58, 0.58):
        with s.at(-0.3, 0.42, z, rx=math.pi / 2):
            s.torus(0, 0, 0, 0.38, 0.045, wood(YELD), seg=(16, 9, 6)[s.q], tube=(5, 4, 3)[s.q])
            for i in range(6):
                a = i / 6 * TAU
                s.rod([(0, 0, 0), (math.cos(a) * 0.36, 0, math.sin(a) * 0.36)], 0.025, wood(YELD), seg=3, caps=False)
    s.rod([(0.8, 0.55, 0), (0.8, 0, 0)], 0.05, IRONB, seg=(5, 4, 3)[s.q])
    for x in (-0.88, 0.88):
        for z in (-0.45, 0.45):
            s.rod([(x, 0.85, z), (x, 2.05, z)], 0.035, TRIMW, seg=(5, 4, 3)[s.q])
    f = lambda u, v: np.stack([-1.15 + 2.3 * u, 2.05 + 0.28 * np.sin(v * math.pi), 0.72 - 1.44 * v], -1)
    s.sheet(f, (6, 4, 2)[s.q], (8, 4, 2)[s.q], Tone(0xf07f8a, "stripe", 0.9))
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.03, 0]), (6, 4, 2)[s.q], (8, 4, 2)[s.q], Tone(0xf6ead8, "canvas", 0.9))
    for i in range((22, 12, 6)[s.q]):
        x, z = -0.8 + 1.6 * ((i * 0.618) % 1), -0.38 + 0.76 * ((i * 0.382) % 1)
        y = 1.0 + 0.22 * ((i * 0.27) % 1)
        s.ball(x, y, z, 0.13, Tone([0xf07fa8, 0xffd45e, 0xffffff, 0x9a7ae0, 0xf0603a][i % 5], "clean", 0.75), sy=0.8, seg=(6, 5, 4)[s.q], rings=(4, 3, 3)[s.q])
    s.box(-0.85, 0.86, -0.42, 1.7, 0.1, 0.84, Tone(0x4f9a48, "turf", 0.95), n=0)
    s.lay(2.4, 1.6, 2.4)


def firepost(s):
    """A water post in yellow, and a red letter box beside it."""
    y = Tone(0xf0b83c, "clean", 0.45)
    s.lathe(None, y, -0.4, 0, smooth=np.array([(0.19, 0), (0.14, 0.1), (0.13, 0.52), (0.18, 0.56), (0.13, 0.72), (0.02, 0.8)]), seg=(12, 7, 5)[s.q])
    s.rod([(-0.62, 0.42, 0), (-0.18, 0.42, 0)], 0.06, y, seg=(8, 5, 4)[s.q])
    s.box(0.2, 0.0, -0.22, 0.46, 0.95, 0.44, Tone(0xc8443a, "clean", 0.45), b=0.05, n=n_(s))
    s.cyl(0.43, 0.95, 0, 0.23, 0.12, Tone(0xc8443a, "clean", 0.45), top=0.1, seg=(12, 7, 5)[s.q], n=0)
    s.box(0.28, 0.72, 0.22, 0.3, 0.05, 0.02, Tone(0x14181e, "clean", 0.8), n=0)
    s.lay(1.6, 0.6, 1.1)


def picket(s):
    """Four metres of white picket fence."""
    for y in (0.28, 0.68):
        s.box(-2.02, y, -0.05, 4.04, 0.08, 0.06, TRIMW, n=0)
    n = (16, 10, 5)[s.q]
    for i in range(n):
        x = -1.95 + 3.9 * i / (n - 1)
        s.m.slab([(x - 0.07, 0.08), (x + 0.07, 0.08), (x + 0.07, 0.86), (x, 1.0), (x - 0.07, 0.86)], 0.01, 0.04, TRIMW, b=0, r=0.0, n=1, bn=1)
    s.lay(4.1, 0.2, 1.0)


def quayrail(s):
    """Four metres of rail along the water: teal posts, two steel lines."""
    t = Tone(0x24544c, "clean", 0.45, 0.3)
    for x in (-1.95, 0, 1.95):
        s.cyl(x, 0, 0, 0.09, 0.98, t, top=0.06, seg=(8, 5, 4)[s.q], n=0)
        s.ball(x, 1.03, 0, 0.09, GOLDT, seg=(7, 4, 3)[s.q], rings=(5, 3, 3)[s.q])
    for y in (0.45, 0.85):
        s.rod([(-2.03, y, 0), (2.03, y, 0)], 0.035, TRIMW, seg=(5, 3, 3)[s.q])
    s.lay(4.1, 0.2, 1.1)


def tramcar(s):
    tram(s)


def sloop(s):
    """A white sailing boat, two sails full; its bow to +x, y 0 the water."""
    hull(s, 7.4, 2.1, 1.0, Tone(0xfaf8f2, "clean", 0.35), deck=Tone(0xc89a64, "planks", 0.7), rail=Tone(NAVYD, "clean", 0.45))
    s.box(-1.4, 0.75, -0.5, 2.2, 0.5, 1.0, Tone(0xfaf8f2, "clean", 0.35), b=0.08, n=n_(s))
    s.rod([(0.4, 0.6, 0), (0.4, 9.2, 0)], 0.07, STEELW, seg=(6, 4, 3)[s.q], scale=[1, 0.6])
    s.rod([(0.4, 1.7, 0), (-2.9, 1.6, 0.35)], 0.05, STEELW, seg=(5, 4, 3)[s.q])
    n = (7, 4, 2)[s.q]
    A = lambda u, v: np.stack([0.32 - (3.1 * (1 - v)) * u, 1.8 + 7.2 * v, (0.35 + 0.5 * np.sin(v * math.pi * 0.8)) * u * (1 - v) * 1.3 + 0.35 * np.sin(u * math.pi) * (1 - v)], -1)
    c, d = Tone(0xffffff, "canvas", 0.85), Tone(0xeaf0f4, "canvas", 0.85)
    s.sheet(A, n, n, d)
    s.sheet(lambda u, v: A(1 - u, v) + np.array([0, 0, 0.02]), n, n, c)
    B = lambda u, v: np.stack([3.35 - 2.85 * v - 1.9 * u * (1 - v), 0.95 + 7.4 * v, 0.55 * np.sin(u * math.pi * 0.9) * (1 - v) + 0.2 * u], -1)
    k, l = Tone(0xf07f6a, "canvas", 0.85), Tone(0xe87060, "canvas", 0.85)
    s.sheet(B, n, n, l)
    s.sheet(lambda u, v: B(1 - u, v) + np.array([0, 0, 0.02]), n, n, k)
    s.lay(7.8, 2.4, 9.3)


def gull(s):
    """A gull gliding; nose to +x."""
    w, g = Tone(0xffffff, "clean", 0.7), Tone(0xb8c4d0, "clean", 0.7)
    s.ball(0, 0, 0, 0.18, w, sx=2.0, sy=0.8, sz=0.85, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.ball(0.32, 0.06, 0, 0.12, w, seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.rod([(0.42, 0.05, 0), (0.58, 0.02, 0)], 0.035, Tone(0xf2b22c, "clean", 0.5), seg=(4, 3, 3)[s.q], scale=[1, 0.2])
    for sg in (-1, 1):
        for q, t in ((((0.16, 0.05, sg * 0.1), (0.26, 0.2, sg * 0.55), (-0.08, 0.17, sg * 0.55), (-0.16, 0.04, sg * 0.1)), w), (((0.26, 0.2, sg * 0.55), (-0.1, 0.12, sg * 1.2), (-0.18, 0.11, sg * 1.15), (-0.08, 0.17, sg * 0.55)), g)):
            s.quad(*(q if sg < 0 else q[::-1]), t, under=t)
    s.lay(1.2, 2.4, 0.4)


THINGS = {f.__name__: (f, True) for f in (*NEAR, planetree, magnolia, windcypress, hydrangea, twinlamp, parkbench, flowercart, firepost, picket, quayrail, tramcar, sloop, gull)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("bay", THINGS)
