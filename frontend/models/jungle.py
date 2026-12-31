"""
The jungle treehouse town (phase 41): tall trees with roots like walls, tree ferns, broad shining leaves, red and orange
flowers, gourd lamps, rope bridges; parrots, and baskets that go to and fro on ropes.
blender -b -P models/jungle.py -- <raw out> [draft] [only=kapok,basket]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place, rock  # noqa: E402
from jungle_town import *  # noqa: E402,F401,F403
from jungle_town import BARKD, BARKJ, BLOCKS, DEEP, JUNGLE, NEAR, PLANKJ, PLANKL, POLEJ, ROPEJ, boughs, giant, glowpod  # noqa: E402
from flora import blade, copse, frond, lump, rush  # noqa: E402


def kapok(s):
    """A forest tree: a pale straight trunk on buttress roots, its leaves in flat layers high up."""
    top = giant(s, 0, 0, 0.62, 11.5, 0.3, roots=5, lean=0.4)
    boughs(s, top, 4.2, 9, 1.9, JUNGLE, seed=0.2, up=1.4, thick=0.26, sy=0.55)
    s.lay(8.6, 8.6, 14.6)


def figtree(s):
    """A lower, wider tree, roots hanging down from its arms."""
    top = giant(s, 0, 0, 0.6, 5.4, 1.1, roots=6, lean=-0.3)
    boughs(s, top, 3.6, 8, 1.75, DEEP, seed=1.0, up=1.5, thick=0.3, sy=0.66)
    if s.q < 2:
        for i in range((14, 7)[s.q]):
            a, r = i * 2.4, 1.3 + 1.6 * ((i * 0.618) % 1)
            s.rod([(math.cos(a) * r, 5.7, math.sin(a) * r), (math.cos(a) * r + 0.1, 3.6 - 1.4 * (i % 2), math.sin(a) * r)], 0.045, BARKJ, seg=3)
    s.lay(7.2, 7.2, 8.6)


def treefern(s):
    """A tree fern: a dark shaggy trunk, a wheel of long arching leaves."""
    H = 3.4
    s.rod([(0, 0, 0), (0.12, 1.7, 0), (0, H, 0)], 0.19, Tone(0x4a3626, "bark", 0.98), seg=(9, 5, 4)[s.q], scale=[1.3, 0.85, 0.95])
    n = (16, 11, 7)[s.q]
    for i in range(n):
        frond(s, np.array([0, H - 0.05, 0]), i * 2.39996, 0.95 - 0.75 * (i / n), 2.9, 0.62 + 0.35 * i / n, (0x1f6a30, 0x4a9a3c, 0xa8d85c), 0.52, 17)
    for i in range(3 if s.q < 2 else 0):  # young leaves, still rolled up
        a = i * 2.1
        s.rod([(0, H, 0), (math.cos(a) * 0.2, H + 0.8, math.sin(a) * 0.2), (math.cos(a) * 0.45, H + 1.0, math.sin(a) * 0.45), (math.cos(a) * 0.5, H + 0.8, math.sin(a) * 0.5)], 0.05, Tone(0x8fae4a, "bark", 0.9), seg=4)
    s.lay(5.4, 5.4, 4.6)


def bigleaf(s):
    """A clump of huge shining leaves."""
    n = (13, 9, 6)[s.q]
    for i in range(n):
        u = i / n
        blade(s, np.array([0.12 * math.cos(i * 2.4), 0.05, 0.12 * math.sin(i * 2.4)]), i * 2.39996, 1.25 - 0.55 * u, 1.75 - 0.25 * u, 0.5, (0x1c6a34, 0x3f9a40, 0x9ad860), 0.0, 0.78)
    s.lay(2.8, 2.8, 1.6)


def heliconia(s):
    """Tall leaves with hanging flowers in red and yellow."""
    n = (9, 7, 5)[s.q]
    for i in range(n):
        blade(s, np.array([0.1 * math.cos(i * 2.4), 0.05, 0.1 * math.sin(i * 2.4)]), i * 2.39996 + 0.6, 1.7 - 0.6 * i / n, 1.75, 0.24, (0x2a7a34, 0x54a844, 0xaee068), 0.0, 0.75)
    for i in range((4, 3, 2)[s.q]):
        a = i * 1.9 + 0.3
        c, q = math.cos(a), math.sin(a)
        s.rod([(0, 0.2, 0), (c * 0.2, 1.25, q * 0.2), (c * 0.5, 1.5, q * 0.5), (c * 0.7, 1.05, q * 0.7)], 0.035, Tone(0xe0482c, "clean", 0.5), seg=(5, 3, 3)[s.q])
        for j in range((5, 3, 2)[s.q]):
            k = j / (5, 3, 2)[s.q]
            p = (c * (0.52 + 0.17 * k), 1.45 - 0.38 * k, q * (0.52 + 0.17 * k))
            e = 1 if j % 2 else -1
            s.rod([p, (p[0] - q * 0.24 * e, p[1] + 0.06, p[2] + c * 0.24 * e)], 0.075, Tone([0xe8402c, 0xffb42c][j % 2], "clean", 0.5), seg=(5, 4, 3)[s.q], scale=[1, 0.15])
    s.lay(2.4, 2.4, 1.9)


def fernclump(s):
    """Ferns on the forest floor."""
    n = (12, 8, 5)[s.q]
    for i in range(n):
        frond(s, np.array([0, 0.05, 0]), i * 2.39996, 1.0 - 0.5 * i / n, 1.15, 0.75, (0x2c7a34, 0x58a83c, 0xb4e068), 0.26, 13)
    s.lay(2.0, 2.0, 0.8)


def mossboulder(s):
    """A round stone under moss, ferns at its foot."""
    rock(s, 0, 0.3, 0, 0.95, 0.75, Tone(0x7a867c, "stone", 0.95), (0x3f7a3c, 0x6a8a68, 0x8fae7a))
    rock(s, 0.95, 0.12, 0.3, 0.45, 0.75, Tone(0x7a867c, "stone", 0.95), (0x3f7a3c, 0x6a8a68, 0x8fae7a))
    rush(s, 30, 0.95, 0.65, (0.08, 0.3, 0.06), (0.42, 0.68, 0.2), 0.7, 7, 0.5)
    s.lay(2.8, 2.2, 1.1)


def gourdlamp(s):
    """A bent pole with a lit gourd hanging from it."""
    s.rod([(0, 0, 0), (0.02, 1.9, 0), (0.18, 2.75, 0), (0.6, 2.95, 0)], 0.075, POLEJ, seg=(7, 4, 3)[s.q], scale=[1.2, 1, 0.8, 0.5])
    s.rod([(0.58, 2.95, 0), (0.58, 2.62, 0)], 0.02, ROPEJ, seg=3)
    s.ball(0.58, 2.32, 0, 0.26, Tone(0xffc864, "clean", 0.4, g=1.0), sy=1.2, seg=(12, 7, 5)[s.q], rings=(9, 5, 4)[s.q])
    s.ball(0.58, 2.62, 0, 0.13, Tone(0xc8803c, "clean", 0.6), seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(1.3, 0.6, 3)


def logseat(s):
    """Half a log to sit on, a woven cushion."""
    with s.at(0, 0.42, 0, rz=math.pi / 2):
        s.cyl(0, -1.05, 0, 0.3, 2.1, BARKJ, seg=(12, 7, 5)[s.q], n=0)
    s.box(-1.0, 0.56, -0.27, 2.0, 0.12, 0.54, PLANKL, b=0.03, n=n_(s))
    for x in (-0.7, 0.7):
        s.box(x - 0.12, 0, -0.26, 0.24, 0.3, 0.52, BARKD, b=0.03, n=n_(s))
    s.box(-0.7, 0.68, -0.22, 0.62, 0.08, 0.44, Tone(0xf0704a, "stripe", 0.95), b=0.03, n=n_(s))
    s.lay(2.2, 0.7, 0.8)


def fruitcart(s):
    """Baskets of fruit under a big leaf on a stick."""
    for x, z, c in ((-0.6, 0, 0xf6a02c), (0.35, 0.3, 0xe04f3c), (0.1, -0.55, 0x9cc83c)):
        s.cyl(x, 0, z, 0.34, 0.42, Tone(0xd8b468, "weave", 0.95), top=0.45, seg=(12, 7, 5)[s.q], n=0)
        for i in range((9, 5, 3)[s.q]):
            a = i * 2.4
            r = 0.3 * math.sqrt((i + 0.3) / 9)
            s.ball(x + math.cos(a) * r, 0.47 + 0.08 * (1 - r * 3), z + math.sin(a) * r, 0.14, Tone(c, "clean", 0.5), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.rod([(-0.2, 0, -0.2), (-0.15, 2.2, -0.2)], 0.05, POLEJ, seg=(6, 4, 3)[s.q])
    for i in range((7, 6, 5)[s.q]):
        blade(s, np.array([-0.15, 2.15, -0.2]), i * TAU / (7, 6, 5)[s.q], 0.35, 1.5, 0.42, (0x2c7a34, 0x5fb044, 0xb4e068), 0.0, 0.55)
    s.lay(2.6, 2.6, 2.5)


def ropearch(s):
    """A rope bridge over a path or a brook, twelve metres, on two trunks at each end (along x)."""
    n = (24, 12, 6)[s.q]
    f = lambda k, z=0.0, up=0.0: (-6 + 12 * k, 0.5 + 0.55 * math.sin(k * math.pi) + up, z)
    for i in range(n):
        p = f((i + 0.5) / n)
        s.box(p[0] - 5.4 / n, p[1], -0.95, 10.8 / n, 0.09, 1.9, PLANKL if i % 2 else PLANKJ, n=0)
    for z in (-1.0, 1.0):
        s.rod([f(k, z, 0.0) for k in np.linspace(0, 1, (11, 6, 4)[s.q])], 0.09, BARKD, seg=(5, 3, 3)[s.q])
        s.rod([f(k, z, 1.0 + 0.45 * (2 * k - 1) ** 2) for k in np.linspace(0, 1, (11, 6, 4)[s.q])], 0.05, ROPEJ, seg=(4, 3, 3)[s.q])
        for x in (-6, 6):
            s.rod([(x, -0.8, z), (x, 2.2, z)], 0.17, BARKJ, seg=(8, 5, 4)[s.q])
        for i in range((9, 5, 0)[s.q]):
            k = (i + 1) / (10 if s.q == 0 else 6)
            s.rod([f(k, z), f(k, z, 1.0 + 0.45 * (2 * k - 1) ** 2)], 0.028, ROPEJ, seg=3, caps=False)
    s.lay(12.4, 2.4, 2.3)


def polefence(s):
    """Four metres of bound poles."""
    for x in (-1.9, 0, 1.9):
        s.rod([(x, 0, 0), (x, 1.05, 0)], 0.075, POLEJ, seg=(6, 4, 3)[s.q])
    for y in (0.45, 0.88):
        s.rod([(-2.05, y, 0.07), (2.05, y + 0.03, 0.07)], 0.055, POLEJ, seg=(5, 3, 3)[s.q])
    for x in (-1.9, 0, 1.9) if s.q == 0 else ():
        for y in (0.45, 0.88):
            s.torus(x, y, 0.03, 0.11, 0.025, ROPEJ, seg=8, tube=3)
    s.lay(4.2, 0.3, 1.1)


def basket(s):
    """A cable basket: woven, open, hung by four ropes from two wheels; y 0 where its wheels run."""
    s.rod([(-0.5, 0.05, 0), (0.5, 0.05, 0)], 0.07, POLEJ, seg=(5, 4, 3)[s.q])
    for x in (-0.4, 0.4):
        with s.at(x, 0.1, 0, rx=math.pi / 2):
            s.cyl(0, -0.05, 0, 0.17, 0.1, Tone(0x4a3626, "wood", 0.7), seg=(10, 6, 5)[s.q], n=0)
    for x in (-0.75, 0.75):
        for z in (-0.6, 0.6):
            s.rod([(x * 0.4, 0, 0), (x, -1.6, z), (x, -2.4, z)], 0.03, ROPEJ, seg=3)
    s.box(-0.95, -3.1, -0.75, 1.9, 0.75, 1.5, Tone(0xe2c083, "weave", 0.95), b=0.12, n=n_(s), skip="Y")
    s.box(-1.0, -2.42, -0.8, 2.0, 0.12, 1.6, Tone(0xf0704a, "canvas", 0.9), b=0.04, n=n_(s))
    for q, c in ((-0.35, 0xf6a02c), (0.35, 0x9cc83c)):
        s.ball(q, -2.35, 0, 0.36, Tone(c, "canvas", 0.9), sy=0.75, seg=(8, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(2.1, 1.7, 3.3)


def ropeway(s):
    """One unit of rope along x."""
    s.rod([(0, 0, 0), (1, 0, 0)], 0.045, Tone(0x8a7450, "canvas", 0.9), seg=4, caps=False)
    s.lay(1, 0.2, 0.2)


def ropepost(s):
    """What a rope is tied to: a tall trunk with a small roofed platform, its rope 9 up (along x)."""
    s.rod([(0, 0, 0), (0.1, 4.5, 0), (0, 10.2, 0)], 0.42, BARKJ, seg=(10, 6, 4)[s.q], scale=[1.25, 0.9, 0.7])
    deck(s, -1.6, -1.5, 1.6, 1.5, 6.0, PLANKJ)
    for x in (-1.4, 1.4):
        for z in (-1.3, 1.3):
            s.rod([(x * 0.3, 4.4, z * 0.3), (x, 5.9, z)], 0.09, POLEJ, seg=(5, 3, 3)[s.q])
            s.rod([(x, 6.0, z), (x, 6.95, z)], 0.055, POLEJ, seg=(5, 3, 3)[s.q])
        s.rod([(x, 6.9, -1.3), (x, 6.9, 1.3)], 0.035, ROPEJ, seg=3)
    s.rod([(-0.9, 9.0, 0), (0.9, 9.0, 0)], 0.12, POLEJ, seg=(6, 4, 3)[s.q])
    cone(s, 2.1, 9.6, 1.7, LEAFTH, 3)
    for i in range((15, 8, 0)[s.q]):
        s.rod([(0.38, 0.35 + i * 0.4 * 15 / (15, 8, 1)[s.q], -0.3), (0.38, 0.35 + i * 0.4 * 15 / (15, 8, 1)[s.q], 0.3)], 0.045, POLEJ, seg=4)
    s.lay(4.2, 4.2, 11.4)


def parrot(s):
    """A parrot in flight, wings half down: red, yellow and blue; nose to +x."""
    R, B, Y = (Tone(c, "clean", 0.6) for c in (0xe2342c, 0x2a6fd0, 0xf8c82c))
    s.ball(0, 0, 0, 0.3, R, sx=1.6, sy=0.85, sz=0.8, seg=(10, 6, 5)[s.q], rings=(7, 5, 3)[s.q])
    s.ball(0.5, 0.12, 0, 0.19, R, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.rod([(0.62, 0.14, 0), (0.78, 0.08, 0), (0.78, -0.03, 0)], 0.07, Tone(0xf6ead0, "clean", 0.5), seg=(5, 4, 3)[s.q], scale=[1.1, 0.8, 0.3])
    s.rod([(-0.4, 0, 0), (-1.0, -0.06, 0), (-1.5, -0.16, 0)], 0.13, B, seg=(5, 4, 3)[s.q], scale=[1, 0.8, 0.25])
    for sg in (-1, 1):
        a, b, c = (0.22, 0.12, sg * 0.18), (0.18, 0.4, sg * 0.75), (-0.12, 0.36, sg * 1.35)
        a2, b2, c2 = (-0.3, 0.08, sg * 0.18), (-0.42, 0.34, sg * 0.75), (-0.4, 0.32, sg * 1.3)
        m1, m2 = (0.05, 0.1, sg * 0.18), (-0.05, 0.37, sg * 0.75)
        for q, t in (((a, b, m2, m1), R), ((m1, m2, b2, a2), Y), ((b, c, c2, b2), B)):
            s.quad(*(q if sg < 0 else q[::-1]), t, under=t)
    s.lay(2.4, 2.8, 0.7)


# The forest further off, a piece at a time (phase 46): crowns packed close, no two neighbours one colour.
CANOPY = [(0x1f5c2e, 0x3a8a3a, 0x7cbf4c), (0x2a6a2c, 0x55a040, 0xa0d458), (0x1c5434, 0x2f7d44, 0x66b45a), (0x3a7428, 0x74ae3c, 0xc0dc60)]
BLOOM = [(0x8a3a5c, 0xd8608c, 0xf8a0bc), (0xa86a18, 0xe8a42c, 0xfcd868)]


def canopylow(s):
    """Round heads side by side."""
    copse(s, CANOPY[:3], L=30, D=17, H=12, k=11, bark=BARKJ, flat=0.72, seed=2, leaf=0.85, dense=0.11)


def canopybright(s):
    """Lighter leaves, one tree in flower."""
    copse(s, CANOPY[1:] + CANOPY[1:3] + BLOOM[:1], L=30, D=17, H=13, k=11, bark=BARKJ, flat=0.66, seed=6, leaf=0.85, dense=0.11)


def canopytall(s):
    """Two trees stand high out of the rest on pale trunks, their heads flat and wide."""
    copse(s, [CANOPY[0], CANOPY[2], CANOPY[1], CANOPY[0]], L=30, D=17, H=12, k=10, bark=BARKJ, flat=0.72, seed=9, leaf=0.85, dense=0.11)
    for x, z, h, r, hue in ((-7.5, 1.5, 21, 5.2, CANOPY[1]), (6.0, -2.0, 18, 4.4, CANOPY[3])):
        s.rod([(x, -0.3, z), (x + 0.4, h * 0.6, z), (x, h - 1.4, z)], 0.5, Tone(0xb8a48c, "bark", 0.95), seg=(8, 5, 4)[s.q], scale=[1.4, 0.9, 0.7])
        ends = [(np.array([x, h - 0.6, z]), r * 0.62)] + [(np.array([x + math.cos(a) * r * 0.6, h - 1.5 + 0.5 * (i % 2), z + math.sin(a) * r * 0.6]), r * 0.5) for i, a in enumerate(np.arange((5, 5, 3)[s.q]) * 2 * math.pi / (5, 5, 3)[s.q])]
        if s.q < 2:
            crown(s.m, s.q, ends, hue, 0.8, 0.12, 0.5)
        else:
            for q, rr in ends:
                lump(s.m, q, rr, hue, 0.5, 6, 4)


THINGS = {f.__name__: (f, True) for f in (*NEAR, kapok, figtree, treefern, bigleaf, heliconia, fernclump, mossboulder, gourdlamp, logseat, fruitcart, ropearch, polefence, basket, ropeway, ropepost, parrot, canopylow, canopybright, canopytall)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("jungle", THINGS)
