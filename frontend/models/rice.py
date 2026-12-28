"""
The monsoon rice valley (phase 41): bamboo in tall bending clumps, betel palms, a tree on fire with red flowers, lotus,
young rice in rows; buffaloes, white herons, umbrellas on poles, bundles of straw, stone lamps.
blender -b -P models/rice.py -- <raw out> [draft] [only=canes,buffalo]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place, rock  # noqa: E402
from rice_town import *  # noqa: E402,F401,F403
from rice_town import BAMB, BLOCKS, CHILI, HONEY, INDIGO, NEAR, REDW, STONEF, TURM, bigwheel, brolly, buffalo, milled, paperlamp  # noqa: E402
from flora import blade, frond, rush  # noqa: E402
from green import P  # noqa: E402

GREENC = Tone(0x8aa83a, "clean", 0.5)


def canes(s):
    """A clump of giant bamboo: yellow-green canes that bend over at the top under their own leaves."""
    n = (15, 11, 7)[s.q]
    at, d, col = [], [], []
    for i in range(n):
        a, r = i * 2.39996, 0.16 + 0.62 * math.sqrt(i / n)
        c, q = math.cos(a), math.sin(a)
        H = 9.6 - 2.6 * (i / n) + 0.8 * math.sin(i * 2.7)
        k = np.linspace(0, 1, (10, 6, 4)[s.q])
        out = 0.35 * k + 2.3 * k ** 3.2
        path = np.stack([c * (r + out), H * (k - 0.13 * k ** 4), q * (r + out)], 1)
        s.rod(path, 0.085, GREENC if i % 3 else BAMB, seg=(7, 4, 3)[s.q], scale=list(1.15 - 0.85 * k))
        if s.q == 0:
            for j in range(2, 8):
                p = path[0] + (path[-1] - path[0]) * 0
                p = np.array([np.interp(j / 9, k, path[:, m]) for m in range(3)])
                s.cyl(p[0], p[1], p[2], 0.1, 0.04, Tone(0xe6e0a0, "clean", 0.6), seg=6, n=0)
        for j in range((36, 26, 5)[s.q]):
            t = 0.38 + 0.62 * s.rng.random()
            p = np.array([np.interp(t, k, path[:, m]) for m in range(3)])
            w = s.rng.normal(size=3) * 0.42 * (0.7 + t)
            at.append(p + w * (1, 0.6, 1))
            d.append(np.array([c * 0.5, -0.55, q * 0.5]) + s.rng.normal(size=3) * 0.55)
            col.append(s.rng.random())
    at, d, u = np.array(at), np.array(d), np.array(col)[:, None]
    lo, hi = np.array((0.1, 0.32, 0.05)), np.array((0.52, 0.68, 0.16))
    P.leaves(s.m, at, d, (0.62, 0.78, 2.0)[s.q], lo + (hi - lo) * u, long=(4.2, 3.8, 2.2)[s.q], fold=0.12, droop=0.25, soft=at - np.array([0, 5.0, 0]))
    s.lay(6.4, 6.4, 10)


def betel(s):
    """A betel palm: a trunk as thin and straight as a pole, a green collar, a small round head."""
    H = 8.4
    s.rod([(0, -0.1, 0), (0.08, 3, 0), (0, H, 0)], 0.13, Tone(0xb0a488, "bark", 0.95), seg=(9, 5, 3)[s.q], scale=[1.35, 0.95, 0.85])
    s.rod([(0, H - 0.1, 0), (0, H + 0.9, 0)], 0.17, Tone(0x5f9a3c, "clean", 0.5), seg=(9, 5, 3)[s.q], scale=[1.0, 0.6])
    n = (11, 9, 6)[s.q]
    for i in range(n):
        frond(s, np.array([0, H + 0.75, 0]), i * 2.39996, 1.0 - 0.7 * i / n, 2.0, 0.85, (0x2a7034, 0x5aa440, 0xb8dc60), 0.5, 14)
    if s.q < 2:
        for i in range((16, 8)[s.q]):
            a = i * 2.4
            s.ball(math.cos(a) * 0.32, H - 0.15 - 0.035 * i, math.sin(a) * 0.32, 0.1, Tone(0xf0902c, "clean", 0.5), seg=6, rings=4)
    s.lay(3.8, 3.8, 10.4)


def flametree(s):
    """A wide low tree covered in red flowers, a few green leaves between them."""
    top = [(0, -0.1, 0), (0.3, 1.5, 0.1), (0.05, 3.0, 0)]
    s.rod(top, 0.36, Tone(0x7a6450, "bark", 0.95), seg=(10, 6, 4)[s.q], scale=[1.35, 0.9, 0.7])
    ends, green = [], []
    n = (11, 9, 5)[s.q]
    for i in range(n):
        a, u = i * 2.39996, (i + 0.4) / n
        r = 3.9 * math.sqrt(u)
        p = np.array([math.cos(a) * r, 5.4 - 1.1 * u ** 1.6 + 0.2 * math.sin(i * 1.9), math.sin(a) * r])
        ends.append((p, 1.35 - 0.3 * u))
        green.append((p - (0, 0.42, 0), 1.2 - 0.3 * u))
        s.rod([(0.05, 2.9, 0), p * (0.5, 0.86, 0.5), p - (0, 0.4, 0)], 0.19, Tone(0x7a6450, "bark", 0.95), seg=(6, 4, 3)[s.q], scale=[1, 0.6, 0.25])
    crown(s.m, s.q, green, (0x2c6a2c, 0x4f9436, 0x8cc04c), (0.24, 0.32, 0.9)[s.q], (0.8, 1.0, 0.8)[s.q], 0.5)
    crown(s.m, s.q, ends, (0xa8142c, 0xe02a40, 0xff7a70), (0.2, 0.28, 0.9)[s.q], (1.3, 1.6, 1.0)[s.q], 0.5)
    s.lay(9.2, 9.2, 6.6)


def shoots(s):
    """Young rice standing in water, four metres by three, in rows."""
    n = (9, 7, 4)[s.q]
    m = (7, 5, 3)[s.q]
    at, d, u = [], [], []
    for i in range(n):
        for j in range(m):
            for k in range((7, 4, 2)[s.q]):
                a = s.rng.random() * TAU
                at.append(((i + 0.5) / n * 4 - 2 + math.cos(a) * 0.05, -0.02, (j + 0.5) / m * 3 - 1.5 + math.sin(a) * 0.05))
                d.append((math.cos(a) * 0.42, 1.2, math.sin(a) * 0.42))
                u.append(s.rng.random())
    lo, hi = np.array((0.16, 0.46, 0.06)), np.array((0.5, 0.78, 0.16))
    P.leaves(s.m, np.array(at), np.array(d), (0.52, 0.6, 0.85)[s.q], lo + (hi - lo) * np.array(u)[:, None], long=(7, 5, 3)[s.q], fold=0.15, droop=0.35, soft=np.array(d))
    s.lay(4, 3, 0.55)


def tallrice(s):
    """A hedge of ripe-looking tall grass: green below, gold ears bending over."""
    rush(s, 110, 0.95, 1.25, (0.1, 0.34, 0.05), (0.45, 0.66, 0.16), 0.32, 9, 0.45)
    for i in range((22, 10, 4)[s.q]):
        a, r = i * 2.4, 0.85 * math.sqrt((i + 0.5) / 22)
        x, z = math.cos(a) * r, math.sin(a) * r
        s.rod([(x, 0.7, z), (x * 1.15, 1.35, z * 1.15), (x * 1.15 + math.cos(a) * 0.32, 1.22, z * 1.15 + math.sin(a) * 0.32)], 0.05, Tone(0xe8c04a, "weave", 0.8), seg=(4, 3, 3)[s.q], scale=[0.3, 1, 0.5], caps=False)
    s.lay(2.1, 2.1, 1.5)


def taro(s):
    """Taro: big heart leaves on tall stalks at the water's edge."""
    for i in range((10, 7, 5)[s.q]):
        blade(s, np.array([0.1 * math.cos(i * 2.4), 0.04, 0.1 * math.sin(i * 2.4)]), i * 2.39996, 1.5 - 0.7 * i / 10, 1.35, 0.44, (0x2a7a3c, 0x55a84c, 0xa8dc78), 0.0, 0.85)
    s.lay(2.4, 2.4, 1.4)


def lotus(s):
    """Lotus leaves and two pink flowers, for a pond (water at y 0)."""
    for i in range((9, 7, 5)[s.q]):
        a, r = i * 2.4, 0.95 * math.sqrt((i + 0.2) / 9)
        x, z, h = math.cos(a) * r, math.sin(a) * r, 0.03 + 0.3 * (i % 3 == 1)
        k = (14, 8, 6)[s.q]
        prof = np.array([(0.0, h - 0.05), (0.2, h), (0.36, h + 0.05)])[::-1]
        with s.at(x, 0, z):
            s.lathe(None, Tone([0x4f9a4a, 0x6fb050, 0x3f8a48][i % 3], "leafvein", 0.6), smooth=prof, seg=k)
            s.lathe(None, Tone(0x4a8a44, "leafvein", 0.7), smooth=prof[::-1], seg=k)
    for x, z, h in ((0.35, -0.2, 0.62), (-0.45, 0.35, 0.5)):
        s.rod([(x, -0.05, z), (x, h, z)], 0.025, Tone(0x5a8a44, "clean", 0.6), seg=3, caps=False)
        for i in range((12, 8, 5)[s.q]):
            a = i * 2.39996
            t = 0.35 + 0.5 * i / 12
            blade(s, np.array([x, h, z]), a, 1.25 - 0.75 * t, 0.32, 0.1, (0xe0588c, 0xf890b4, 0xffdcea), 0.0, 0.25)
        s.ball(x, h + 0.05, z, 0.06, Tone(TURM, "clean", 0.6), seg=(6, 4, 3)[s.q], rings=(4, 3, 3)[s.q])
    s.lay(2.4, 2.4, 0.8)


def brollypole(s):
    """A big paper umbrella on a pole over a round table and two stools."""
    with s.at(0, 2.9, 0, rx=0.12):
        brolly(s, 1.7, CHILI, 0.2)
    s.rod([(0, 0, 0), (0, 2.85, 0)], 0.06, BAMB, seg=(7, 4, 3)[s.q])
    s.cyl(0, 0.68, 0, 0.62, 0.08, HONEY, seg=(16, 9, 6)[s.q], n=0)
    for q in (-1, 1):
        s.cyl(q * 1.05, 0, 0.1, 0.24, 0.45, HONEY, seg=(10, 6, 5)[s.q], n=0)
        s.cyl(q * 1.05, 0.45, 0.1, 0.27, 0.08, Tone([INDIGO, TURM][q > 0], "canvas", 0.9), seg=(10, 6, 5)[s.q], n=0)
    s.lay(3.4, 3.4, 3)


def strawstack(s):
    """Straw stood up round a pole, tied at the top."""
    prof = np.array([(1.0, 0), (1.06, 0.4), (0.86, 1.3), (0.5, 2.0), (0.16, 2.35), (0.24, 2.7), (0.0, 2.72)])
    s.lathe(None, Tone(0xe6c25e, "weave", 0.98), smooth=prof, seg=(16, 9, 6)[s.q], bump=(lambda y, a: 0.05 * np.sin(a * 9 + y * 3)) if s.q < 2 else None)
    s.torus(0, 2.35, 0, 0.19, 0.045, Tone(0xb08a3a, "canvas", 0.9), seg=(10, 6, 5)[s.q], tube=(5, 4, 3)[s.q])
    s.rod([(0, 2.6, 0), (0, 3.1, 0)], 0.05, REDW, seg=(5, 4, 3)[s.q])
    s.lay(2.2, 2.2, 3)


def poleLamp(s):
    """A bent bamboo with a paper lamp hanging from its end."""
    s.rod([(0, 0, 0), (0.03, 1.8, 0), (0.25, 2.8, 0), (0.75, 3.0, 0)], 0.065, BAMB, seg=(7, 4, 3)[s.q], scale=[1.2, 1, 0.8, 0.5])
    c = Tone(0xffb04a, "clean", 0.5, g=1.0)
    s.rod([(0.73, 3.0, 0), (0.73, 2.6, 0)], 0.015, REDW, seg=3, caps=False)
    s.ball(0.73, 2.34, 0, 0.3, c, sy=0.85, seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    for q in (-1, 1):
        s.cyl(0.73, 2.34 + q * 0.23 - 0.03, 0, 0.13, 0.06, REDW, seg=(8, 5, 4)[s.q], n=0)
    s.lay(1.5, 0.7, 3.1)


def polebench(s):
    """A bench of canes with a woven mat."""
    for x in (-0.85, 0.85):
        for z in (-0.22, 0.22):
            s.rod([(x, 0, z), (x, 0.44, z)], 0.055, BAMB, seg=(6, 4, 3)[s.q])
    for z in (-0.24, -0.08, 0.08, 0.24):
        s.rod([(-1.05, 0.46, z), (1.05, 0.46, z)], 0.06, BAMB, seg=(6, 4, 3)[s.q])
    s.box(-0.8, 0.51, -0.25, 1.6, 0.05, 0.5, Tone(0xd8402f, "stripe", 0.95), n=0)
    s.lay(2.2, 0.7, 0.6)


def canefence(s):
    """Four metres of woven cane fence."""
    for x in (-1.9, -0.63, 0.63, 1.9):
        s.rod([(x, 0, 0), (x, 1.0, 0)], 0.06, BAMB, seg=(6, 4, 3)[s.q])
    s.box(-2.0, 0.22, -0.03, 4.0, 0.56, 0.06, Tone(0xd8b868, "weave", 0.95), n=0)
    for y in (0.2, 0.8):
        s.rod([(-2.05, y, 0), (2.05, y, 0)], 0.05, HONEY, seg=(5, 3, 3)[s.q])
    s.lay(4.2, 0.2, 1.0)


def archbridge(s):
    """A bridge of canes in one high arch, twelve metres (along x)."""
    n = (26, 13, 7)[s.q]
    f = lambda k, z=0.0, up=0.0: (-6.2 + 12.4 * k, 0.12 + 1.5 * math.sin(k * math.pi) ** 1.2 + up, z)
    for i in range(n):
        a, b = f(i / n), f((i + 1) / n)
        s.quad((a[0], a[1], 1.05), (b[0], b[1], 1.05), (b[0], b[1], -1.05), (a[0], a[1], -1.05), HONEY if i % 2 else BAMB, under=REDW)
        for z, sg in ((1.05, 1), (-1.05, -1)):
            q = [(a[0], a[1] - 0.14, z), (b[0], b[1] - 0.14, z), (b[0], b[1], z), (a[0], a[1], z)]
            s.quad(*(q if sg > 0 else q[::-1]), REDW)
    m = (12, 7, 4)[s.q]
    for z in (-1.05, 1.05):
        s.rod([f(k, z, 0.95) for k in np.linspace(0, 1, m)], 0.07, BAMB, seg=(6, 4, 3)[s.q])
        s.rod([f(k, z, -0.1) for k in np.linspace(0, 1, m)], 0.13, BAMB, seg=(6, 4, 3)[s.q])
        for k in np.linspace(0.02, 0.98, (11, 7, 4)[s.q]):
            s.rod([f(k, z, 0), f(k, z, 0.95)], 0.045, BAMB, seg=(5, 3, 3)[s.q], caps=False)
        for k in (0.3, 0.7):
            p = f(k, z)
            s.rod([(p[0] * 1.35, -1.2, z), p], 0.11, BAMB, seg=(6, 4, 3)[s.q])
    s.lay(12.6, 2.3, 2.7)


def heron(s):
    """A white heron flying, legs out behind; nose to +x."""
    w = Tone(0xffffff, "clean", 0.7)
    s.ball(0, 0, 0, 0.26, w, sx=1.9, sy=0.8, sz=0.8, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.rod([(0.35, 0.03, 0), (0.62, 0.2, 0), (0.72, 0.1, 0), (0.95, 0.16, 0)], 0.075, w, seg=(6, 4, 3)[s.q])
    s.rod([(0.95, 0.16, 0), (1.35, 0.1, 0)], 0.045, Tone(0xf2b22c, "clean", 0.5), seg=(5, 3, 3)[s.q], scale=[1, 0.2])
    s.rod([(-0.4, -0.02, 0), (-1.15, -0.1, 0)], 0.035, Tone(0x3a3a3e, "clean", 0.6), seg=3)
    for sg in (-1, 1):
        a, b, c = (0.28, 0.08, sg * 0.15), (0.32, 0.36, sg * 0.85), (-0.02, 0.32, sg * 1.75)
        a2, b2 = (-0.36, 0.06, sg * 0.15), (-0.34, 0.32, sg * 0.85)
        q = (a, b, b2, a2)
        s.quad(*(q if sg < 0 else q[::-1]), w, under=w)
        t = (b, c, (-0.2, 0.31, sg * 1.7), b2)
        s.quad(*(t if sg < 0 else t[::-1]), Tone(0xe6ecf0, "clean", 0.7), under=Tone(0xe6ecf0, "clean", 0.7))
    s.lay(2.5, 3.5, 0.6)


def egret(s):
    """The same bird standing, one leg up, in the shallow water."""
    w = Tone(0xffffff, "clean", 0.7)
    s.ball(0, 0.72, 0, 0.24, w, sx=1.6, sy=0.85, sz=0.8, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.rod([(0.28, 0.78, 0), (0.42, 1.05, 0), (0.3, 1.25, 0), (0.42, 1.44, 0)], 0.065, w, seg=(6, 4, 3)[s.q])
    s.rod([(0.42, 1.44, 0), (0.78, 1.38, 0)], 0.045, Tone(0xf2b22c, "clean", 0.5), seg=(5, 3, 3)[s.q], scale=[1, 0.2])
    s.rod([(0, 0.55, 0.06), (0.02, -0.1, 0.06)], 0.028, Tone(0x3a3a3e, "clean", 0.6), seg=3)
    s.lay(1.3, 0.5, 1.5)


THINGS = {f.__name__: (f, True) for f in (*NEAR, canes, betel, flametree, shoots, tallrice, taro, lotus, brollypole, strawstack, poleLamp, polebench, canefence, archbridge, heron, egret, buffalo, milled)}
for f in (*BLOCKS, bigwheel):
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("rice", THINGS)
