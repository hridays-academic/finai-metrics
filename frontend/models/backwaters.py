"""
The backwaters (phase 41): tall leaning palms, mango and banana, beds of lotus, kingfishers, cane lanterns; houseboats with
woven roofs, slim black boats, the great nets.
blender -b -P models/backwaters.py -- <raw out> [draft] [only=palmyra,houseboat]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flora  # noqa: E402
from places import *  # noqa: E402,F403
from places import crown, export_place, hull  # noqa: E402
from backwaters_town import *  # noqa: E402,F401,F403
from backwaters_town import BLOCKS, BRASSB, CANED, CANEW, CREAM, NEAR, PLINTH, POLE, ROPEB, TEAKB, TEAKD, paint  # noqa: E402
from flora import blade, frond, lump  # noqa: E402


def palmyra(s):
    """A tall palm that leans out over the water, gold nuts under its crown."""
    flora.coco(s, 11.5, 3.6, L=4.1, n=17, hue=(0x3a7430, 0x74ac40, 0xcce070))


def palmlow(s):
    flora.coco(s, 6.8, -1.6, L=3.4, n=15, hue=(0x3a7430, 0x74ac40, 0xcce070))


def bananab(s):
    flora.banana(s)


def mango(s):
    """A wide old mango: dark leaves, new ones red, fruit among them."""
    b = Tone(0x6e5240, "bark", 0.95)
    s.rod([(0, -0.1, 0), (0.1, 1.2, 0), (0, 2.4, 0)], 0.36, b, seg=(10, 6, 4)[s.q], scale=[1.4, 0.95, 0.85])
    n = (10, 8, 4)[s.q]
    ends = []
    for i in range(n):
        a, u = i * 2.39996, (i + 0.5) / n
        r = 2.4 * math.sqrt(u)
        p = np.array([math.cos(a) * r, 5.3 - 1.7 * u, math.sin(a) * r])
        s.rod([(0, 2.2, 0), p * (0.5, 0.75, 0.5), p], 0.16, b, seg=(6, 4, 3)[s.q], scale=[1.2, 0.7, 0.3])
        ends.append((p, 1.15 if s.q < 2 else 1.6))
    crown(s.m, s.q, ends, (0x24602c, 0x4a9034, 0xa8c850), 0.27, (1.5, 1.6, 1)[s.q], 0.75)
    if s.q < 2:
        for i in range((16, 7)[s.q]):
            a = i * 2.39996
            r = 1.2 + 1.7 * ((i * 0.618) % 1)
            s.ball(math.cos(a) * r, 3.3 + 0.5 * math.sin(i), math.sin(a) * r, 0.13, Tone([0xf2a62c, 0xe8743a][i % 2], "clean", 0.55), sy=1.3, seg=(7, 5)[s.q], rings=(5, 3)[s.q])
    s.lay(6.6, 6.6, 6.4)


def ixora(s):
    """A bush full of small orange heads."""
    ends = [((0, 0.5, 0), 0.55), ((0.52, 0.4, 0.1), 0.42), ((-0.5, 0.4, 0.12), 0.42)]
    crown(s.m, s.q, ends, (0x2c6a2c, 0x58a03c, 0xa8d060), 0.2, (2.2, 2.0, 1)[s.q], 0.85)
    for i in range((26, 14, 6)[s.q]):
        a, u = i * 2.39996, (i + 0.5) / (26, 14, 6)[s.q]
        r = 0.86 * math.sqrt(u)
        c = (math.cos(a) * r, 1.02 - 0.5 * u ** 1.4, math.sin(a) * r * 0.66)
        t = Tone([0xf0582e, 0xff8a4a, 0xf8b03c][i % 3], "clean", 0.75)
        if s.q == 0:
            for j in range(6):
                b = j * 2.4
                s.ball(c[0] + math.cos(b) * 0.07, c[1] + 0.03 * (j % 2), c[2] + math.sin(b) * 0.07, 0.045, t, seg=5, rings=3)
        else:
            s.ball(*c, 0.1, t, sy=0.7, seg=(6, 5, 4)[s.q], rings=(4, 3, 3)[s.q])
    s.lay(1.9, 1.5, 1.2)


def lotusbed(s):
    """Broad leaves flat on the water, pink flowers above them (y 0 the water)."""
    for i in range((14, 10, 7)[s.q]):
        a, r = i * 2.39996, 1.75 * math.sqrt((i + 0.2) / 14)
        x, z, h = math.cos(a) * r, math.sin(a) * r * 0.8, 0.03 + 0.34 * (i % 4 == 1)
        k = (14, 8, 6)[s.q]
        prof = np.array([(0.0, h - 0.05), (0.26, h), (0.45, h + 0.05)])[::-1]
        with s.at(x, 0, z):
            s.lathe(None, Tone([0x4f9a4a, 0x7ab850, 0x3f8a48][i % 3], "leafvein", 0.6), smooth=prof, seg=k)
            s.lathe(None, Tone(0x4a8a44, "leafvein", 0.7), smooth=prof[::-1], seg=k)
    for x, z, h in ((0.55, -0.4, 0.7), (-0.75, 0.5, 0.55), (-0.2, -0.9, 0.62), (1.2, 0.5, 0.5)):
        s.rod([(x, -0.05, z), (x, h, z)], 0.028, Tone(0x5a8a44, "clean", 0.6), seg=3, caps=False)
        m = (13, 8, 5)[s.q]
        for i in range(m):
            t = 0.35 + 0.5 * i / m
            blade(s, np.array([x, h, z]), i * 2.39996, 1.25 - 0.75 * t, 0.38, 0.12, (0xe0508c, 0xf890b4, 0xffe4ee), 0.0, 0.25)
        s.ball(x, h + 0.06, z, 0.07, Tone(0xf2b52c, "clean", 0.6), seg=(6, 4, 3)[s.q], rings=(4, 3, 3)[s.q])
    s.lay(4.2, 3.6, 1.0)


def canelamp(s):
    """A post with a lantern of woven cane hung from its arm."""
    s.rod([(0, 0, 0), (0, 2.75, 0)], 0.075, TEAKB, seg=(7, 5, 3)[s.q])
    s.rod([(0, 2.6, 0), (0.42, 2.78, 0), (0.6, 2.7, 0)], 0.05, TEAKB, seg=(5, 4, 3)[s.q])
    s.rod([(0.58, 2.7, 0), (0.58, 2.5, 0)], 0.015, ROPEB, seg=3, caps=False)
    s.ball(0.58, 2.22, 0, 0.27, Tone(0xffc870, "weave", 0.6, g=0.9), sy=1.15, seg=(11, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    for y, r in ((2.5, 0.13), (1.92, 0.12)):
        s.cyl(0.58, y - 0.03, 0, r, 0.06, TEAKD, seg=(8, 5, 4)[s.q], n=0)
    s.cyl(0, 0, 0, 0.16, 0.3, PLINTH, seg=(8, 5, 4)[s.q], n=0)
    s.lay(1.5, 0.6, 2.9)


def swingbench(s):
    """A carved seat hung on brass chains from its own frame."""
    for x in (-1.15, 1.15):
        for z in (-0.5, 0.5):
            s.rod([(x, 0, z), (x, 2.1, 0)], 0.07, TEAKB, seg=(6, 4, 3)[s.q])
    s.rod([(-1.35, 2.1, 0), (1.35, 2.1, 0)], 0.08, TEAKB, seg=(6, 4, 3)[s.q])
    s.box(-0.9, 0.48, -0.28, 1.8, 0.08, 0.56, TEAKB, n=0)
    s.box(-0.9, 0.62, -0.32, 1.8, 0.45, 0.06, TEAKB, n=0)
    s.box(-0.8, 0.56, -0.22, 1.6, 0.09, 0.46, paint(0xe8a830), b=0.02, n=n_(s))
    for x in (-0.82, 0.82):
        for z in (-0.22, 0.22):
            s.rod([(x, 0.52, z), (x, 2.08, 0)], 0.022, BRASSB, seg=3, caps=False)
    s.lay(2.7, 1.2, 2.2)


def coirheap(s):
    """Coconuts in a heap, and rolls of rope beside them."""
    P = [(0, 0), (0.36, 0.05), (-0.34, 0.1), (0.15, 0.36), (-0.2, 0.42), (0.16, -0.32), (-0.2, -0.28)]
    for i, (x, z) in enumerate(P):
        s.ball(x, 0.19, z, 0.2, Tone([0x8fa83c, 0xc89a44, 0x8a5a34][i % 3], "clean", 0.75), sy=1.15, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    for x, z in ((0.05, 0.1), (-0.12, -0.02), (0.2, -0.05)):
        s.ball(x, 0.5, z, 0.2, Tone(0x9ab040, "clean", 0.75), sy=1.15, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    for i in range(3):
        s.torus(1.0, 0.09 + i * 0.15, 0, 0.3 - 0.02 * i, 0.085, ROPEB, seg=(14, 8, 5)[s.q], tube=(5, 4, 3)[s.q])
    s.lay(2.0, 1.2, 0.9)


def jars(s):
    """Two big clay jars and a brass pot."""
    jar(s, -0.4, 0, 0, 0.36)
    jar(s, 0.35, 0, 0.15, 0.27, Tone(0x8a4630, "concrete", 0.85))
    s.lathe(None, BRASSB, 0.05, 0.55, smooth=np.array([(0.12, 0), (0.24, 0.16), (0.12, 0.34), (0.18, 0.42)]), seg=(11, 7, 5)[s.q])
    s.lay(1.4, 1.2, 0.9)


def canescreen(s):
    """Four metres of low fence, cane woven between posts."""
    for x in (-1.95, 0, 1.95):
        s.rod([(x, 0, 0), (x, 1.05, 0)], 0.06, TEAKB, seg=(6, 4, 3)[s.q])
    s.box(-1.95, 0.12, -0.03, 3.9, 0.72, 0.06, CANEW, n=0)
    s.rod([(-2.02, 0.92, 0), (2.02, 0.92, 0)], 0.05, TEAKB, seg=(6, 4, 3)[s.q])
    s.lay(4.1, 0.3, 1.1)


def ghat(s):
    """Steps of red stone down into the water: 8 wide, the top at the bank's level, z 0 its edge."""
    for i in range(6):
        s.box(-4, -2.2, -0.4 + i * 0.5, 8, 2.24 - i * 0.3, 0.5, PLINTH, n=0, skip="y")
    for q in (-1, 1):
        s.box(q * 4.35 - 0.35, -2.2, -0.5, 0.7, 2.75, 3.1, PLINTH, b=0.04, n=n_(s), skip="y")
        s.box(q * 4.35 - 0.42, 0.52, -0.57, 0.84, 0.12, 3.24, CREAM, n=0)
        s.lathe(None, BRASSB, q * 4.35, 1.9, smooth=np.array([(0.2, 0.64), (0.26, 0.74), (0.08, 0.9), (0.24, 1.14), (0.03, 1.3)]), seg=(11, 7, 5)[s.q])
    s.lay(9.4, 3.4, 1.4)


def houseboat(s):
    """A houseboat: a long dark hull, a roof of woven cane in three swells with windows in it, a deck in front with a chair. Bow +x."""
    hull(s, 17.0, 4.0, 1.25, Tone(0x4a3026, "planks", 0.6), deck=Tone(0xb88a58, "planks", 0.7), rail=Tone(0x6b4030, "planks", 0.6), low=0.5, sheer=1.0, stern=0.6, blunt=2.0)
    n, k = (24, 14, 8)[s.q], (12, 8, 5)[s.q]
    def f(u, v, o=0.0):
        x = -6.6 + 10.6 * u
        swell = np.abs(np.sin(u * 3 * math.pi)) ** 0.5
        h = 2.0 + 0.42 * swell
        a = v * math.pi
        w = 1.78 + 0.12 * swell
        return np.stack([x, 1.15 + (h + o) * np.sin(a) ** 0.62, np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.8 * (w + o)], -1)
    s.sheet(lambda u, v: f(u, v), n, k, CANEW)
    s.sheet(lambda u, v: f(1 - u, v, -0.08), n, k, CANED)
    for u in (0.0, 1 / 3, 2 / 3, 1.0):
        v = np.linspace(0, 1, k + 1)
        s.rod(f(0 * v + u, v, 0.03), 0.1, TEAKB, seg=(6, 4, 3)[s.q])
    for q in (0, math.pi):
        with s.at(-1.3, 0, 0, ry=q):
            for x in (-3.5, 0, 3.5):
                s.box(x - 0.85, 1.55, 1.8, 1.7, 1.1, 0.16, TEAKB, n=0)
                s.pane(x, 1.65, 1.45, 0.9, 1.99, "room")
                if s.q < 2:
                    s.quad((x - 0.95, 2.75, 1.95), (x + 0.95, 2.75, 1.95), (x + 0.95, 2.45, 2.55), (x - 0.95, 2.45, 2.55), CANED, under=CANED)
    # The deck in front: a flat canopy on posts, two chairs, a round lamp.
    for x in (4.4, 6.3):
        for z in (-1.2, 1.2):
            s.rod([(x, 1.1, z), (x, 3.2, z)], 0.06, TEAKB, seg=(6, 4, 3)[s.q])
    g = lambda u, v: np.stack([3.9 + 3.0 * u, 3.15 + 0.4 * np.sin(v * math.pi), 1.65 - 3.3 * v], -1)
    s.sheet(g, 4, (8, 5, 3)[s.q], CANEW)
    s.sheet(lambda u, v: g(1 - u, v) - np.array([0, 0.06, 0]), 4, (8, 5, 3)[s.q], CANED)
    for z in (-0.6, 0.6):
        s.box(5.0, 1.15, z - 0.3, 0.6, 0.4, 0.6, paint(0xe8a830), b=0.03, n=n_(s))
        s.box(4.92, 1.5, z - 0.3, 0.12, 0.6, 0.6, TEAKB, n=0)
    s.ball(6.35, 2.75, 0, 0.2, Tone(0xffc870, "clean", 0.4, g=1.0), seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.ball(8.4, 2.75, 0, 0.17, BRASSB, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(17.4, 4.6, 3.8)


def canoeb(s):
    """A slim black boat with a load of coconuts, its ends turned up."""
    hull(s, 6.6, 1.1, 0.5, Tone(0x2f2622, "planks", 0.55), deck=TEAKB, rail=BRASSB, low=0.25, sheer=1.1, stern=0.4, blunt=1.8)
    for i in range((9, 6, 3)[s.q]):
        s.ball(-0.9 + 0.32 * (i % 5), 0.5 + 0.2 * (i > 4), -0.14 + 0.28 * (i % 2), 0.17, Tone([0x8fa83c, 0xc89a44][i % 2], "clean", 0.75), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.rod([(1.6, 0.55, 0.3), (-1.9, 0.62, -0.1)], 0.03, POLE, seg=3)
    s.lay(6.8, 1.3, 1.1)


def halcyon(s):
    """A kingfisher in flight: blue back, orange breast, a long bill; nose to +x."""
    b, o = Tone(0x1f8fd0, "clean", 0.45), Tone(0xf08a3a, "clean", 0.6)
    s.ball(0, 0, 0, 0.15, o, sx=1.6, sy=0.85, sz=0.85, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.ball(-0.02, 0.05, 0, 0.14, b, sx=1.6, sy=0.8, sz=0.85, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.ball(0.25, 0.07, 0, 0.12, b, seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.rod([(0.33, 0.05, 0), (0.66, 0.03, 0)], 0.035, Tone(0x2a2a30, "clean", 0.5), seg=(4, 3, 3)[s.q], scale=[1, 0.2])
    s.rod([(-0.2, 0.04, 0), (-0.42, 0.02, 0)], 0.05, b, seg=(4, 3, 3)[s.q])
    for sg in (-1, 1):
        q = ((0.12, 0.08, sg * 0.08), (0.16, 0.24, sg * 0.62), (-0.14, 0.2, sg * 0.6), (-0.16, 0.06, sg * 0.08))
        s.quad(*(q if sg < 0 else q[::-1]), b, under=o)
    s.lay(1.1, 1.3, 0.4)


def palmshore(s):
    """A piece of a far bank (phase 46), long along x: palms at every height over a dark thicket, one red roof among them."""
    rnd = np.random.default_rng(5).random((24, 6))
    for i in range((13, 12, 10)[s.q]):
        a = rnd[i]
        x, z = (i - 5.5) * 2.5 + a[0], (a[1] - 0.5) * 9
        h, ln = 7.5 + 6.5 * a[2], (a[3] - 0.5) * 5
        k = np.linspace(0, 1, (8, 5, 3)[s.q])
        path = np.stack([x + ln * (1 - (1 - k) ** 1.6) * k ** 0.4, -0.3 + h * k, z + 0.2 * np.sin(k * 3)], 1)
        s.rod(path, 1.0, Tone(0x8a7a66, "bark", 0.95), seg=(6, 4, 3)[s.q], scale=list(0.24 - 0.09 * k))
        hue = ((0x2f6a2c, 0x5c9c3a, 0xb4d468), (0x3a7430, 0x74ac40, 0xcce070), (0x2a6034, 0x4c8c40, 0x98c45c))[i % 3]
        for j in range((13, 9, 7)[s.q]):
            u = j / (13, 9, 7)[s.q]
            frond(s, path[-1], j * 2.39996 + a[4] * 6, 0.9 - 1.1 * u, 3.7, 0.8 + 0.3 * u, hue, 0.8, 9)
    for i in range((14, 12, 8)[s.q]):
        a = rnd[i + 8]
        n = (14, 12, 8)[s.q]
        lump(s.m, ((i + 0.5 - n / 2) * 30 / n, 0.7 + a[0], (a[1] - 0.5) * 10), 1.9 + 1.5 * a[2], ((0x24562c, 0x3f7f38, 0x7cb04c), (0x2f6430, 0x55923c, 0x9cc858))[i % 2], 0.85, *((9, 6), (7, 4), (5, 3))[s.q])
    s.lay(32, 13, 12)


THINGS = {f.__name__: (f, True) for f in (*NEAR, palmyra, palmlow, bananab, mango, ixora, lotusbed, canelamp, swingbench, coirheap, jars, canescreen, ghat, houseboat, canoeb, halcyon, palmshore)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("backwaters", THINGS)
