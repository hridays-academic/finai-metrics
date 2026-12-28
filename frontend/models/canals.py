"""
The canal city (phase 41): slim boats with canopies, a water bus, striped poles, small stepped bridges, cypresses, pink lamps.
blender -b -P models/canals.py -- <raw out> [draft] [only=slimboat,stepbridge]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
from canals_town import *  # noqa: E402,F401,F403
from canals_town import BLOCKS, FLOWERS, MARBLE, NEAR, OAK, POLEW, ROSE, SALT  # noqa: E402
from arch import LEAFY  # noqa: E402

TAR = Tone(0x1f2126, "clean", 0.28, 0.1)


def slimboat(s):
    """The city's boat: long, black and slim, a canopy in the copy's colour on brass posts, both ends curling up. Nose to +x; y 0 the water."""
    n, L = (18, 9, 5)[s.q], 7.6
    x = np.linspace(-L / 2, L / 2, n + 1)
    hw = 0.72 * np.maximum(0, 1 - np.abs(x / (L / 2)) ** 2.6) + 0.02
    tp = 0.42 + 0.95 * np.abs(x / (L / 2)) ** 4
    for sg in (-1, 1):
        for i in range(n):
            a = [(x[i], tp[i], sg * hw[i]), (x[i + 1], tp[i + 1], sg * hw[i + 1])]
            b = [(x[i] * 0.9, -0.3 + 0.25 * abs(x[i] / (L / 2)) ** 4, sg * hw[i] * 0.6), (x[i + 1] * 0.9, -0.3 + 0.25 * abs(x[i + 1] / (L / 2)) ** 4, sg * hw[i + 1] * 0.6)]
            q = (b[0], b[1], a[1], a[0]) if sg > 0 else (b[1], b[0], a[0], a[1])
            s.quad(*q, TAR)
            i_ = [(p[0], p[1] - 0.02, p[2] * 0.9) for p in a]
            j_ = [(x[i], 0.16 + 0.8 * abs(x[i] / (L / 2)) ** 5, 0), (x[i + 1], 0.16 + 0.8 * abs(x[i + 1] / (L / 2)) ** 5, 0)]
            q = (i_[0], i_[1], j_[1], j_[0]) if sg > 0 else (i_[1], i_[0], j_[0], j_[1])
            s.quad(*q, OAK)
        s.rod([(x[i], tp[i], sg * hw[i]) for i in range(n + 1)], 0.045, BRASSY, seg=(5, 3, 3)[s.q])
    for e in (-1, 1):
        s.rod([(e * L / 2 * 0.97, 1.2, 0), (e * (L / 2 + 0.25), 1.75, 0), (e * (L / 2 + 0.1), 2.15 if e > 0 else 1.95, 0)], 0.09, BRASSY if e > 0 else TAR, seg=(6, 4, 3)[s.q], scale=[1.1, 1, 0.6])
    for px in (-1.3, 0.7):
        for z in (-0.52, 0.52):
            s.rod([(px, 0.4, z), (px, 1.75, z)], 0.035, BRASSY, seg=(5, 3, 3)[s.q])
    k = (8, 5, 3)[s.q]
    f = lambda u, v: np.stack([-1.55 + 2.5 * u, 1.72 + 0.42 * np.sin(v * math.pi), 0.68 * (1 - 2 * v)], -1)
    s.sheet(f, 2, k, PCLOTH)
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.03, 0]), 2, k, PCLOTH)
    if s.q < 2:
        s.box(-1.4, 0.3, -0.5, 1.9, 0.28, 1.0, Tone(0xb83a48, "canvas", 0.9), b=0.06, n=n_(s))
        for z in (-0.69, 0.69):
            for i in range(9 if s.q == 0 else 4):
                s.box(-1.55 + i * 2.5 / (9 if s.q == 0 else 4), 1.52, z - 0.015, 2.2 / (9 if s.q == 0 else 4), 0.22, 0.03, PCLOTH, n=0)
    s.lay(8.2, 1.6, 2.3)


def slimrower(s):
    """The long oar and its rest, at the stern (the rower is one of the people)."""
    s.rod([(-2.6, 0.7, 0.5), (-2.6, 1.15, 0.6)], 0.06, OAK, seg=(5, 3, 3)[s.q])
    s.rod([(-2.2, 2.3, 0.3), (-2.62, 1.15, 0.62), (-3.4, -0.7, 1.2)], 0.045, Tone(0xc9a070, "wood", 0.6), seg=(5, 3, 3)[s.q])
    s.box(-3.62, -0.95, 1.1, 0.3, 0.6, 0.06, Tone(0xc9a070, "wood", 0.6), n=0)
    s.lay(2, 1.4, 2.4)


def cargoboat(s):
    """A flat working boat with boxes of fruit and flowers, nose to +x."""
    hull(s, 6.6, 2.0, 0.62, PCLEANB, OAK, SALT, 0.3, 0.35, 0.85, 2.6)
    for i in range((9, 6, 3)[s.q]):
        x, z = -1.7 + (i // 3) * 1.15, -0.55 + (i % 3) * 0.55
        s.cbox(x, 0.5, z, 1.0, 0.3, 0.46, Tone(0xc9a070, "planks", 0.8), b=0.02, n=n_(s))
        s.ball(x, 0.82, z, 0.36, Tone([0xe83f3a, 0xf0a52e, 0x7fb04a, 0xf5a7bd, 0xf4d23a, 0x9a5ac0][i % 6], "turf", 0.9), sy=0.45, sz=0.6, seg=(8, 6, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(6.8, 2.1, 1.4)


PCLEANB = Tone(0xffffff, "clean", 1.0)


def waterbus(s):
    """The water bus: a white hull with a long glass cabin, a roof, a deck at each end. Nose to +x."""
    hull(s, 13.0, 3.2, 0.95, Tone(0xf6f1e6, "clean", 0.4), OAK, Tone(0x2f7f78, "clean", 0.4), 0.45, 0.25, 0.85, 3.0)
    s.box(-4.0, 0.8, -1.3, 7.2, 1.0, 2.6, Tone(0xf6f1e6, "clean", 0.4), b=0.06, n=n_(s))
    for z in (0, math.pi):
        with s.at(-0.4, 0, 0, ry=z):
            for i in range(5):
                s.pane(-2.85 + i * 1.42, 1.75, 1.3, 1.1, 1.28)
            s.box(-3.6, 1.72, 1.2, 7.2, 0.12, 0.14, Tone(0xf0b040, "clean", 0.4), n=0)
    for x in (-4.0, 3.12):
        s.box(x, 1.7, -1.3, 0.1, 1.2, 2.6, Tone(0xf6f1e6, "clean", 0.4), n=0)
    s.box(-4.6, 2.85, -1.5, 8.6, 0.18, 3.0, Tone(0x2f7f78, "clean", 0.4), b=0.05, n=n_(s))
    s.box(1.6, 3.0, -0.8, 1.6, 0.9, 1.6, Tone(0xf6f1e6, "clean", 0.4), b=0.1 if s.q < 2 else 0, n=n_(s))
    if s.q < 2:
        s.ball(6.0, 1.7, 0, 0.16, LAMPG, seg=6, rings=4)
    s.lay(13.2, 3.4, 4.0)


def stripepole(s):
    """A mooring pole striped like a sweet, in the copy's colour, a gold ball on top; stands in the water (y 0 the water)."""
    H, r = 3.3, 0.15
    s.cyl(0, -2.0, 0, r, 2.0 + H, Tone(0xfaf4ea, "clean", 0.5), seg=(9, 6, 5)[s.q], n=0)
    if s.q < 2:
        t = np.linspace(0, 1, 26 if s.q == 0 else 12)
        for p in (0, math.pi):
            s.rod([(math.sin(u * 13 + p) * r * 0.86, 0.1 + u * (H - 0.2), math.cos(u * 13 + p) * r * 0.86) for u in t], 0.085, PCLEANB, seg=4)
    s.ball(0, H + 0.1, 0, 0.22, BRASSY, sy=1.15, seg=(9, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(0.5, 0.5, 3.6)


def stepbridge(s):
    """A small bridge over a canal, along z, 7.6 long: one low arch, wide steps, white rails."""
    H = lambda z: 1.45 * np.maximum(0, np.cos(np.asarray(z) / 4.1 * math.pi / 2)) ** 0.85
    U = lambda z: np.where(np.abs(z) < 2.45, -0.95 + 1.95 * np.sqrt(np.maximum(0, 1 - (np.asarray(z) / 2.45) ** 2)), -1.6)
    n = (18, 12, 6)[s.q]
    Z = np.unique(np.concatenate([np.linspace(-3.8, 3.8, n + 1), [-2.45, 2.45]]))
    W = 1.5
    for a, b in zip(Z, Z[1:]):
        m = (a + b) / 2
        ya, yb = (float(U(a + 1e-3)), float(U(b - 1e-3))) if abs(m) < 2.45 else (-1.6, -1.6)
        ha, hb = float(H(a)) + 0.06, float(H(b)) + 0.06
        s.quad((W, yb, b), (W, ya, a), (W, ha + 0.12, a), (W, hb + 0.12, b), MARBLE)
        s.quad((-W, ya, a), (-W, yb, b), (-W, hb + 0.12, b), (-W, ha + 0.12, a), MARBLE)
        y = max(ha, hb)
        s.box(-W + 0.05, y - 0.35, a, 2 * W - 0.1, 0.35, b - a, SALT, n=0, skip="y")
        if abs(m) < 2.45:
            s.quad((-W, yb, b), (-W, ya, a), (W, ya, a), (W, yb, b), _dimmed_(MARBLE))
    for x in (-W, W):
        P_ = [(x, float(H(z)) + 0.98, z) for z in np.linspace(-3.8, 3.8, 15 if s.q == 0 else 8)]
        s.rod(P_, 0.1, MARBLE, seg=(6, 4, 3)[s.q])
        s.rod([(a, b - 0.86, c) for a, b, c in P_], 0.12, MARBLE, seg=(5, 3, 3)[s.q])
        for z in np.linspace(-3.6, 3.6, (17, 9, 5)[s.q]):
            s.cyl(x, float(H(z)) + 0.1, z, 0.055, 0.86, MARBLE, seg=(6, 4, 3)[s.q], n=0)
        for z in (-3.8, 3.8):
            s.box(x - 0.17, 0, z - 0.17, 0.34, 1.15, 0.34, MARBLE, b=0.03, n=n_(s))
            s.ball(x, 1.3, z, 0.18, MARBLE, seg=(8, 6, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(3.4, 8, 2.6)


def _dimmed_(t):
    from roofs import _dimmed
    return _dimmed(t, 0.6)


def pinklamp(s):
    """The city's lamp: a white stone foot, a green iron post, three glasses of rose light."""
    s.lathe([(0.36, 0), (0.36, 0.25), (0.22, 0.4), (0.2, 0.7), (0.26, 0.78)], MARBLE, r=0.02, n=1 if s.q == 0 else 0, seg=(12, 7, 5)[s.q])
    G = Tone(0x2f5f50, "clean", 0.4, 0.4)
    s.rod([(0, 0.7, 0), (0, 3.7, 0)], 0.07, G, seg=(7, 4, 3)[s.q])
    for a in (0, TAU / 2):
        x = math.cos(a) * 0.62
        s.rod([(0, 3.0, 0), (x * 0.7, 2.95, 0), (x, 3.25, 0)], 0.04, G, seg=(5, 3, 3)[s.q])
        with s.at(x, 0, 0):
            s.lathe(None, ROSEL, smooth=[(0.1, 3.25), (0.24, 3.45), (0.2, 3.75), (0.04, 3.88)], seg=(9, 6, 4)[s.q])
    s.lathe(None, ROSEL, smooth=[(0.1, 3.7), (0.27, 3.92), (0.22, 4.26), (0.04, 4.42)], seg=(9, 6, 4)[s.q])
    s.lay(1.7, 0.8, 4.5)


ROSEL = Tone(0xffb8b0, "clean", 0.3, g=1.0)


def cypress(s):
    """A tall dark cypress."""
    n = (9, 7, 4)[s.q]
    ends = []
    for i in range(n):
        u = (i + 0.4) / n
        ends.append(((0.05 * math.sin(i * 2), 0.9 + 6.9 * u, 0.05 * math.cos(i * 3)), 0.95 * (1 - u) ** 0.6 * (0.72 + 0.6 * min(1, u * 3)) + 0.12))
    s.cyl(0, 0, 0, 0.16, 1.0, Tone(0x6a4634, "bark", 0.95), seg=(8, 5, 4)[s.q], n=0)
    crown(s.m, s.q, ends, (0x1f4a30, 0x3a7040, 0x74a050), 0.2, (1.0, 2.6, 1.0)[s.q], 1.25)
    s.lay(2.2, 2.2, 8.4)


def orange(s):
    """An orange tree in a clay tub."""
    s.lathe([(0.42, 0), (0.6, 0.6), (0.66, 0.62), (0.66, 0.76), (0.5, 0.76)], CLAY, r=0.02, n=1 if s.q == 0 else 0, seg=(14, 8, 6)[s.q])
    s.cyl(0, 0.68, 0, 0.52, 0.04, Tone(0x5a4030, "gravel", 0.95), seg=(12, 7, 5)[s.q], n=0)
    s.rod([(0, 0.7, 0), (0.05, 1.8, 0)], 0.09, Tone(0x6a4a34, "bark", 0.9), seg=(6, 4, 3)[s.q])
    crown(s.m, s.q, [((0.05, 2.35, 0), 0.88)], (0x2f6f34, 0x4f9440, 0x90c050), 0.2, (1.1, 2.4, 1.0)[s.q])
    for i in range((14, 8, 4)[s.q]):
        a, v = i * 2.4, -0.5 + 1.3 * i / 13
        s.ball(0.05 + math.cos(a) * 0.86 * math.cos(v), 2.35 + 0.8 * math.sin(v), math.sin(a) * 0.86 * math.cos(v), 0.12, Tone(0xf58a1e, "clean", 0.55), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(1.9, 1.9, 3.3)


def flowertub(s):
    """A long stone trough of flowers."""
    s.box(-1.0, 0, -0.36, 2.0, 0.5, 0.72, MARBLE, b=0.05, n=n_(s))
    s.box(-1.06, 0.42, -0.42, 2.12, 0.12, 0.84, MARBLE, b=0.03, n=n_(s))
    for i in range((14, 8, 4)[s.q]):
        x = -0.84 + 1.68 * i / ((14, 8, 4)[s.q] - 1)
        s.ball(x, 0.62 + 0.09 * (i % 3), 0.16 * (-1) ** i, 0.2, Tone(FLOWERS[i % 5] if i % 2 else 0x4f9a44, "turf", 0.9), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(2.1, 0.9, 1.0)


def wellhead(s):
    """An old stone well in the middle of a square, a copper lid."""
    s.cyl(0, 0, 0, 1.5, 0.2, SALT, seg=(18, 10, 7)[s.q], n=n_(s))
    s.lathe([(0.7, 0.2), (0.62, 0.5), (0.82, 1.15), (0.92, 1.2), (0.92, 1.35), (0.7, 1.35)], MARBLE, r=0.02, n=1 if s.q == 0 else 0, seg=8)
    s.lathe([(0.72, 1.33), (0.6, 1.5), (0.0, 1.62)], Tone(0x6fae9a, "clean", 0.55), r=0.02, n=1 if s.q == 0 else 0, seg=(16, 9, 6)[s.q])
    s.lay(3.0, 3.0, 1.7)


def cafetable(s):
    """A round table under a cream parasol, two chairs."""
    s.rod([(0, 0, 0), (0, 2.6, 0)], 0.045, OAK, seg=(6, 4, 3)[s.q])
    k = (12, 8, 6)[s.q]
    for i in range(k):
        a0, a1 = i / k * TAU, (i + 1) / k * TAU
        p = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r)
        q = np.array([p(a0, 1.5, 2.2), p(a1, 1.5, 2.2), (0, 2.75, 0)])
        nn = np.cross(q[1] - q[0], q[2] - q[0])
        nn /= np.linalg.norm(nn)
        c = PCLOTH if i % 2 else Tone(0xfaf0dc, "canvas", 0.9)
        s.add(q, np.tile(nn, (3, 1)), q[:, [0, 2]] * 0.4, np.array([[0, 1, 2]]), c)
        s.add(q[::-1], np.tile(-nn, (3, 1)), q[:, [0, 2]] * 0.4, np.array([[0, 1, 2]]), c)
    s.cyl(0, 0.72, 0, 0.55, 0.06, MARBLE, seg=(14, 8, 6)[s.q], n=0)
    for q in (-1, 1):
        s.box(q * 0.95 - 0.2, 0.42, -0.2, 0.4, 0.06, 0.4, OAK, n=0)
        s.box(q * 1.15 - 0.03, 0.45, -0.2, 0.06, 0.5, 0.4, OAK, n=0)
        if s.q < 2:
            for a in (-0.16, 0.16):
                for b in (-0.16, 0.16):
                    s.box(q * 0.95 + a - 0.025, 0, b - 0.025, 0.05, 0.43, 0.05, OAK, n=0)
    s.lay(3, 3, 2.8)


def walllow(s):
    """Four metres of white balustrade for a quay's edge."""
    s.box(-2.0, 0, -0.16, 4.0, 0.16, 0.32, MARBLE, b=0.02, n=n_(s))
    s.box(-2.0, 0.78, -0.17, 4.0, 0.14, 0.34, MARBLE, b=0.03, n=n_(s))
    for i in range((10, 6, 3)[s.q]):
        x = -1.8 + 3.6 * i / ((10, 6, 3)[s.q] - 1)
        s.cyl(x, 0.14, 0, 0.09, 0.66, MARBLE, seg=(7, 5, 4)[s.q], n=0)
    s.lay(4.0, 0.4, 0.95)


THINGS = {f.__name__: (f, True) for f in (*NEAR, slimboat, slimrower, cargoboat, waterbus, stripepole, stepbridge, pinklamp, cypress, orange, flowertub, wellhead, cafetable, walllow)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("canals", THINGS)
