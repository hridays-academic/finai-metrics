"""
The city under the sea (phase 41): corals, kelp, sea fans, shoals, a whale, small round submarines instead of cars.
blender -b -P models/domes.py -- <raw out> [draft] [only=kelp,shoal]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
from domes_town import *  # noqa: E402,F401,F403
from domes_town import BLOCKS, CORALP, COPPER, GLOWA, GLOWP, NACRE, NAVY, NEAR, PEARL, SANDS, VERD, minisub, ribbon  # noqa: E402


def kelp(s):
    """A tall stand of kelp, ribbons all swaying one way."""
    for i in range((13, 8, 4)[s.q]):
        a, q = i * 2.4, 0.9 * math.sqrt((i + 0.5) / 13)
        ribbon(s, math.cos(a) * q, 0, math.sin(a) * q, 5.2 + 3.0 * ((i * 0.618) % 1), (0.6, 0.8, 1.3)[s.q], a * 1.7, [(0x2a6a3a, 0x7fb84a), (0x3f7a34, 0xb8c84a), (0x2f7a5a, 0x5fc08a)][i % 3], 0.9)
    s.lay(3.4, 3.4, 8.4)


def treecoral(s):
    """A coral as large as a tree: a trunk, thick arms, round ends, in rose."""
    B = Tone(0xf07f98, "clean", 0.8)
    rng = np.random.default_rng(3)

    def arm(p, d, r, L, k):
        e = p + d * L
        s.rod([p, p + d * L * 0.5 + (0, 0.1, 0), e], r, B, seg=(8, 5, 3)[s.q], scale=[1, 0.86, 0.72])
        if k == 0 or (s.q == 2 and k == 1):
            s.ball(e[0], e[1], e[2], r * 1.25, Tone(0xffd0d8, "clean", 0.8), seg=(8, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
            return
        for i in range(3):
            a = i / 3 * TAU + rng.uniform(0, 1.5)
            v = d * 0.75 + np.array([math.cos(a) * 0.62, 0.34, math.sin(a) * 0.62])
            arm(e, v / np.linalg.norm(v), r * 0.7, L * 0.74, k - 1)
    arm(np.zeros(3), np.array([0.06, 1.0, 0.02]), 0.36, 1.7, 3 if s.q == 0 else 2)
    s.cyl(0, 0, 0, 0.7, 0.2, SANDS, top=0.45, seg=(12, 7, 5)[s.q], n=0)
    s.lay(4.8, 4.8, 5.6)


def fan(s):
    """A sea fan: one flat lace of violet branches."""
    B = Tone(0x8f5ac8, "stone", 0.85)

    def arm(p, a, r, L, k):
        e = p + np.array([math.sin(a) * L, math.cos(a) * L, 0.0])
        s.rod([p, e], r, B, seg=(5, 3, 3)[s.q], scale=[1, 0.75], caps=False)
        if k:
            for q in (-0.42, 0.0, 0.42) if k > 1 else (-0.4, 0.4):
                arm(e, a + q, r * 0.72, L * 0.78, k - 1)
    arm(np.array([0.0, 0, 0]), 0.0, 0.13, 0.75, (4, 3, 2)[s.q])
    s.lay(3.4, 0.6, 3.0)


def brain(s):
    """A round coral with winding grooves, and two small ones."""
    for x, z, r, c in ((0, 0, 0.85, 0xf0b858), (1.0, 0.4, 0.5, 0x7fd0a8), (-0.75, 0.6, 0.38, 0xf07f98)):
        v = np.linspace(0, math.pi / 2, (9, 6, 4)[s.q])
        with s.at(x, 0, z):
            s.lathe(None, Tone(c, "stone", 0.9), smooth=np.stack([np.maximum(0.001, r * np.cos(v)), r * 0.82 * np.sin(v)], 1), seg=(28, 14, 8)[s.q], bump=(lambda y, a: 0.035 * np.sin(a * 9 + np.sin(y * 9) * 2.2)) if s.q == 0 else None)
    s.lay(2.8, 1.8, 0.8)


def tubes(s):
    """Tube sponges in yellow and orange, open at the top."""
    for i in range((8, 6, 4)[s.q]):
        a, q = i * 2.4, 0.6 * math.sqrt((i + 0.4) / 8)
        h, r = 0.9 + 1.2 * ((i * 0.618) % 1), 0.2 + 0.06 * (i % 3)
        with s.at(math.cos(a) * q, 0, math.sin(a) * q, rx=0.12 * math.sin(a), rz=-0.12 * math.cos(a)):
            c = [0xf4b83a, 0xf08a3a, 0xf4d86a][i % 3]
            s.lathe([(r * 0.8, 0), (r, h), (r * 0.66, h), (r * 0.6, h * 0.5)], Tone(c, "stone", 0.9), r=0.03 if s.q == 0 else 0, n=1, seg=(12, 7, 5)[s.q])
    s.lay(1.8, 1.8, 2.2)


def anemone(s):
    """A low ring of soft arms with glowing tips."""
    s.cyl(0, 0, 0, 0.5, 0.34, CORALP, top=0.42, seg=(14, 8, 6)[s.q], n=0)
    for i in range((22, 12, 7)[s.q]):
        a, q = i * 2.4, 0.42 * math.sqrt((i + 0.5) / 22)
        d = np.array([math.cos(a), 0, math.sin(a)])
        p = d * q + (0, 0.32, 0)
        s.rod([p, p + d * 0.16 + (0, 0.35, 0), p + d * 0.42 + (0, 0.5, 0)], 0.055, Tone(0xf5a7d0, "clean", 0.5), seg=(5, 3, 3)[s.q])
        s.ball(*(p + d * 0.42 + (0, 0.52, 0)), 0.075, GLOWP if i % 2 else GLOWA, seg=5, rings=3)
    s.lay(1.7, 1.7, 1.0)


def pearlamp(s):
    """The city's lamp: a copper stem that curls over like a fern, a pearl of light at its end."""
    s.lathe([(0.36, 0), (0.36, 0.2), (0.16, 0.42)], PEARL, r=0.02, n=1, seg=(12, 7, 5)[s.q])
    a = np.linspace(0, math.pi * 1.25, (10, 6, 4)[s.q])
    s.rod([(0, 0.3, 0), (0, 3.0, 0), *[(0.62 - 0.62 * math.cos(v), 3.0 + 0.95 * math.sin(v), 0) for v in a[1:]]], 0.075, COPPER, seg=(7, 4, 3)[s.q])
    s.ball(1.02, 2.35, 0, 0.36, GLOWA, seg=(12, 8, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.lay(1.9, 0.8, 4.0)


def clamseat(s):
    """A bench made of an open shell."""
    k = (22, 11, 6)[s.q]

    def fan(up):
        def f(u, v):  # a round shell with ribs, its hinge at the back of the seat
            a = (u - 0.5) * 3.0
            r = v * (1.12 + 0.05 * np.cos(u * TAU * 7))
            rib = 0.05 * np.cos(u * TAU * 7) * v
            if up:
                return np.stack([np.sin(a) * r, 0.44 + np.cos(a) * r * 0.98, -0.34 - 0.34 * v ** 2 - rib], -1)
            return np.stack([np.sin(a) * r, 0.42 + 0.1 * v ** 2 + rib, -0.36 + np.cos(a) * r * 0.92], -1)
        return f
    for up in (0, 1):
        f = fan(up)
        inner, outer = (NACRE, PSHELL_)
        flip = (lambda u, v, f=f: f(1 - u, v))
        s.sheet(flip if up == 0 else f, k, 3, inner)
        back = np.array([0, -0.05, 0.0]) if up == 0 else np.array([0, 0, -0.05])
        s.sheet((lambda u, v, f=f: f(u, v) + back) if up == 0 else (lambda u, v, f=f: f(1 - u, v) + back), k, 3, outer)
    s.box(-0.7, 0, -0.3, 1.4, 0.4, 0.6, SANDS, b=0.05, n=n_(s))
    s.lay(2.4, 1.3, 1.4)


PSHELL_ = Tone(0xf6e6ee, "clean", 0.4)


def rail(s):
    """Four metres of low copper rail with small lights."""
    for x in (-1.5, 0.5):
        s.cyl(x, 0, 0, 0.09, 0.62, COPPER, seg=(8, 5, 4)[s.q], n=0)
        s.ball(x, 0.7, 0, 0.13, GLOWA, seg=(7, 5, 4)[s.q], rings=4)
    s.rod([(-2, 0.46, 0), (2, 0.46, 0)], 0.05, COPPER, seg=(6, 4, 3)[s.q])
    s.lay(4, 0.3, 0.85)


def crates_(s):
    """Netted glass floats and a chest."""
    s.cbox(-0.5, 0, 0, 1.2, 0.6, 0.8, Tone(0x7a5236, "planks", 0.8), b=0.04, n=n_(s))
    with s.at(-0.5, 0.6, 0, rz=0):
        k = (8, 5, 3)[s.q]
        s.sheet(lambda u, v: np.stack([-0.6 + 1.2 * u, 0.32 * np.sin(v * math.pi), 0.4 * (1 - 2 * v)], -1), 1, k, Tone(0x7a5236, "planks", 0.8))
        for ry in (math.pi / 2, -math.pi / 2):  # (its two ends)
            with s.at(0, 0, 0, ry=ry):
                s.m.slab([(0.4 * math.cos(v), 0.32 * math.sin(v)) for v in np.linspace(0, math.pi, k + 1)], 0.55, 0.05, Tone(0x7a5236, "planks", 0.8), b=0, r=0.0, n=1, bn=1)
        for x in (-0.45, 0.45):
            s.rod([(x, 0.34 * math.sin(v), 0.42 * math.cos(v)) for v in np.linspace(0, math.pi, k + 1)], 0.05, BRASSY, seg=4)
    for x, z, r, c in ((0.6, 0.1, 0.42, 0x5fc8d8), (1.2, -0.2, 0.32, 0x7fe0b0), (0.95, 0.5, 0.26, 0xf0a0c0)):
        s.ball(x, r, z, r, Tone(c, "clean", 0.08, 0.1), seg=(12, 8, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.lay(2.6, 1.3, 1.0)


def sub(s):
    """A small submarine for the road, in the copy's colour: nose to +x, y 0 the road."""
    with s.at(0, 1.55, 0):
        minisub(s, PCLEANS)
    for z in (-0.75, 0.75):
        s.box(-1.4, 0.32, z - 0.12, 2.8, 0.14, 0.24, NAVY, b=0.03, n=n_(s))
        for x in (-0.9, 0.9):
            s.rod([(x, 0.4, z), (x, 0.9, z * 0.7)], 0.06, NAVY, seg=(5, 3, 3)[s.q])
    s.lay(5.8, 2.4, 3.8)


PCLEANS = Tone(0xffffff, "clean", 1.0)


def onefish(s, p, d, L, c, belly):
    """A small fish at p swimming along d (flat, two sides and a tail)."""
    d = np.array(d, float)
    d /= np.linalg.norm(d)
    side = np.cross(d, [0, 1, 0])
    side /= np.linalg.norm(side)
    up = np.array([0, 1.0, 0])
    p = np.array(p, float)
    s.rod([p + d * L * 0.5, p + d * L * 0.15, p - d * L * 0.4], L * 0.2, Tone(c, "clean", 0.35, 0.3), seg=4 if s.q == 0 else 3, scale=[0.15, 1.0, 0.12])
    a, b1, b2 = p - d * L * 0.36, p - d * L * 0.62 + up * L * 0.22, p - d * L * 0.62 - up * L * 0.22
    s.quad(a, b1, p - d * L * 0.52, b2, Tone(belly, "clean", 0.5), under=Tone(belly, "clean", 0.5))


def shoal(s):
    """Sixty small fish turning together, nose to +x; y 0 the middle."""
    n = (60, 40, 22)[s.q]
    for i in range(n):
        a, u = i * 2.39996, (i + 0.5) / n
        r = 3.0 * math.sqrt(u) * (0.75 + 0.25 * math.sin(i))
        x = -3.4 + 6.8 * ((i * 0.618) % 1)
        k = 1 - (x / 4.4) ** 2 * 0.6
        onefish(s, (x, math.sin(a) * r * 0.55 * k, math.cos(a) * r * k), (1, 0.06 * math.sin(i * 2), 0.12 * math.sin(i * 3)), 0.8 + 0.25 * (i % 3), [0xf4c23a, 0xf59a3a, 0xf4e08a][i % 3], 0xfff0c0)
    s.lay(8, 6, 4)


def shoalb(s):
    """Another kind: fewer, larger, blue with a yellow tail."""
    n = (26, 18, 10)[s.q]
    for i in range(n):
        a, u = i * 2.39996, (i + 0.5) / n
        r = 3.2 * math.sqrt(u)
        x = -3.2 + 6.4 * ((i * 0.618) % 1)
        onefish(s, (x, math.sin(a) * r * 0.5, math.cos(a) * r), (1, 0.05 * math.sin(i * 2), 0.1 * math.sin(i * 3)), 1.3, [0x3f8ae0, 0x5fb0f0][i % 2], 0xf4d23a)
    s.lay(8, 7, 4)


def whale(s):
    """A great whale, slow and kind, nose to +x; y 0 its middle."""
    x = np.array([9.5, 9.0, 7.5, 5.0, 2.0, -1.5, -5.0, -8.5, -11.5, -13.0])
    r = np.array([0.25, 1.1, 1.95, 2.55, 2.7, 2.45, 1.8, 1.05, 0.5, 0.34])
    y = np.array([-0.3, -0.3, -0.2, 0, 0.1, 0.15, 0.3, 0.6, 0.9, 1.0])
    B = Tone(0x3f6a94, "clean", 0.55)
    s.rod(np.stack([x, y, 0 * x], 1), 1.0, B, seg=(24, 13, 8)[s.q], scale=list(r))
    s.rod(np.stack([x[1:7], y[1:7] - 0.42, 0 * x[1:7]], 1), 0.93, Tone(0xdfe8ee, "clean", 0.6), seg=(20, 11, 7)[s.q], scale=list(r[1:7]))
    if s.q < 2:
        for i in range(-4, 5):  # the pleats of its throat
            a = i * 0.16
            s.rod([(q, w - 0.42 - 0.945 * k * math.cos(a), 0.945 * k * math.sin(a)) for q, w, k in zip(x[1:6], y[1:6], r[1:6])], 0.05, Tone(0xa9bccb, "clean", 0.6), seg=3)
        for z in (-1, 1):
            s.ball(6.6, -0.35, z * 2.02, 0.2, Tone(0x14181e, "clean", 0.2), seg=8, rings=5)
            s.rod([(9.2, -0.75, z * 0.7), (7.4, -0.95, z * 1.75), (6.0, -0.7, z * 2.3)], 0.07, Tone(0x2f5274, "clean", 0.6), seg=4)
    for z in (-1, 1):
        f = lambda u, v, z=z: np.stack([3.6 - 3.6 * v - 1.7 * u * (1 - v * 0.6), -1.2 - 1.6 * v, z * (2.0 + 4.6 * v)], -1)
        s.sheet(f if z > 0 else (lambda u, v: f(1 - u, v)), 3, 5, B)
        s.sheet(f if z < 0 else (lambda u, v: f(1 - u, v)), 3, 5, Tone(0xdfe8ee, "clean", 0.6))
        g = lambda u, v, z=z: np.stack([-12.6 - 2.6 * v ** 0.8 - 1.5 * u * (1 - v), 1.0 + 0.25 * v, z * 3.6 * v], -1)
        s.sheet(g if z > 0 else (lambda u, v: g(1 - u, v)), 3, 5, B)
        s.sheet(g if z < 0 else (lambda u, v: g(1 - u, v)), 3, 5, B)
    s.lay(26, 14, 6)


def ray(s):
    """A manta, wings up a little; nose to +x."""
    n = (14, 8, 5)[s.q]
    f = lambda u, v: np.stack([1.4 * (1 - np.abs(2 * v - 1) ** 1.4) * (1 - 1.7 * u) + 0.2 - 0.5 * np.abs(2 * v - 1), 0.5 * np.abs(2 * v - 1) ** 1.6 + 0.3 * np.sin(u * math.pi) * (1 - np.abs(2 * v - 1)), 3.0 * (2 * v - 1)], -1)
    s.sheet(f, 5, n, Tone(0x2f4a78, "clean", 0.5))
    s.sheet(lambda u, v: f(1 - u, v) - np.stack([0 * u, 0.36 * np.sin(u * math.pi) * (1 - np.abs(2 * v - 1)), 0 * u], -1), 5, n, Tone(0xeaf0f4, "clean", 0.6))
    s.rod([(-0.8, 0.05, 0), (-3.6, 0.1, 0)], 0.06, Tone(0x2f4a78, "clean", 0.5), seg=4, scale=[1, 0.3])
    for z in (-0.35, 0.35):
        s.rod([(1.5, 0.05, z), (2.0, 0.0, z * 1.1)], 0.09, Tone(0x2f4a78, "clean", 0.5), seg=4)
    s.lay(6, 6.2, 1)


def starfish(s):
    """Three starfish and a few shells on the sand."""
    for x, z, r, c in ((0, 0, 0.5, 0xf0803a), (0.9, 0.5, 0.34, 0xe8577a), (-0.6, 0.7, 0.3, 0xf4c25a)):
        for i in range(5):
            a = i / 5 * TAU + x
            s.rod([(x, 0.1, z), (x + math.cos(a) * r, 0.05, z + math.sin(a) * r)], r * 0.26, Tone(c, "stone", 0.9), seg=(6, 4, 3)[s.q], scale=[1, 0.4])
    for i in range(4 if s.q < 2 else 2):
        s.ball(0.3 + 0.35 * math.cos(i * 2.4), 0.08, -0.5 + 0.3 * math.sin(i * 2.4), 0.13, NACRE, sy=0.7, seg=6, rings=4)
    s.lay(2.4, 2.0, 0.3)


def seabush(s):
    """A low clump of sea grass and soft coral."""
    from flora import rush
    rush(s, 40, 0.55, 1.0, (0.05, 0.3, 0.16), (0.3, 0.75, 0.4), 0.35, 6, 0.35)
    for i in range(3):
        s.ball(math.cos(i * 2.2) * 0.5, 0.22, math.sin(i * 2.2) * 0.5, 0.24, Tone([0xf07f98, 0xf4b83a, 0x8f5ac8][i], "stone", 0.9), seg=(8, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(1.6, 1.6, 1.1)


def reefrock(s):
    """A rock grown over with coral."""
    for x, y, z, r in ((0, 0.5, 0, 1.5), (1.4, 0.3, 0.5, 0.9), (-1.2, 0.2, 0.7, 0.7)):
        rock(s, x, y, z, r, 0.75, Tone(0x7a8a98, "stone", 0.95), (0x4f6278, 0x7a90a0, 0xa8bcc4))
    for i in range((12, 8, 5)[s.q]):
        a, q = i * 2.4, 1.3 * math.sqrt((i + 0.5) / 12)
        s.ball(math.cos(a) * q, 1.55 - q * 0.55, math.sin(a) * q, 0.3 + 0.1 * (i % 3), Tone([0xf07f98, 0xf4b83a, 0x8f5ac8, 0x5fc8a8, 0xf08a3a][i % 5], "stone", 0.9), seg=(8, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(4.6, 3.4, 2.1)


def shellbridge(s):
    """A bridge for people, 13 long: a low arch of pearl with a rail of shells (along z)."""
    L, n = 13.0, (22, 12, 6)[s.q]
    z = np.linspace(-L / 2, L / 2, n + 1)
    y = 0.05 + 1.15 * np.cos(z / L * math.pi)
    for i in range(n):
        a, b = (z[i], y[i]), (z[i + 1], y[i + 1])
        s.quad((-1.3, b[1], b[0]), (1.3, b[1], b[0]), (1.3, a[1], a[0]), (-1.3, a[1], a[0]), SANDS)
        s.quad((-1.3, a[1] - 0.4, a[0]), (1.3, a[1] - 0.4, a[0]), (1.3, b[1] - 0.4, b[0]), (-1.3, b[1] - 0.4, b[0]), NACRE)
        for q in (-1.3, 1.3):
            p = [(q, a[1] - 0.4, a[0]), (q, a[1], a[0]), (q, b[1], b[0]), (q, b[1] - 0.4, b[0])]
            s.quad(*(p if q > 0 else p[::-1]), PSHELL_)
    for q in (-1.25, 1.25):
        s.rod([(q, v + 0.95, w) for w, v in zip(z, y)], 0.07, COPPER, seg=(6, 4, 3)[s.q])
        for i in range(0, n + 1, 2):
            s.rod([(q, y[i], z[i]), (q, y[i] + 0.95, z[i])], 0.05, COPPER, seg=(5, 3, 3)[s.q])
            s.ball(q, y[i] + 1.05, z[i], 0.14, GLOWA if i % 4 == 0 else NACRE, seg=(7, 5, 4)[s.q], rings=4)
    s.lay(2.8, 13.4, 2.4)


def fardome(s):
    """Another town of the same sea, seen from outside: a lit dome with towers in it, a tube to the next. 60 across."""
    v = np.linspace(0, math.pi / 2, (10, 7, 5)[s.q])
    k = (36, 22, 14)[s.q]
    s.lathe(None, CURTAIN, smooth=np.stack([28 * np.cos(v), 1.5 + 21 * np.sin(v)], 1), seg=k)
    s.lathe([(32, -2), (31, 1.8), (28, 1.8)], SANDS, r=0.0, n=0, seg=k)
    for i in range((12, 12, 8)[s.q]):
        a = i / (12, 12, 8)[s.q] * TAU
        s.rod([(math.sin(a) * 28.3 * math.cos(b), 1.5 + 21.3 * math.sin(b), math.cos(a) * 28.3 * math.cos(b)) for b in v], 0.42, PEARL, seg=(5, 4, 3)[s.q])
    for b in (0.42, 0.86):
        s.torus(0, 1.5 + 21.3 * math.sin(b), 0, 28.3 * math.cos(b), 0.34, PEARL, seg=k, tube=(5, 4, 3)[s.q])
    s.torus(0, 2.0, 0, 28.6, 0.8, GLOWA, seg=k, tube=(5, 4, 3)[s.q])
    s.cyl(0, 22.2, 0, 2.2, 1.6, COPPER, seg=(14, 9, 6)[s.q], n=0)
    s.lay(64, 64, 25)


def tubespan(s):
    """Twelve metres of glass tube on the sea floor, ringed (along x)."""
    k = (14, 9, 6)[s.q]
    a = np.linspace(-0.2, math.pi + 0.2, k)
    for i in range(k - 1):
        p, q = (math.sin(a[i]) * 2.4, math.cos(a[i]) * 2.4), (math.sin(a[i + 1]) * 2.4, math.cos(a[i + 1]) * 2.4)
        s.quad((-6, 0.6 + p[0], p[1]), (6, 0.6 + p[0], p[1]), (6, 0.6 + q[0], q[1]), (-6, 0.6 + q[0], q[1]), Tone(0x8fd8e8, "clean", 0.12, 0.1))
    for x in (-6, 0):
        s.rod([(x, 0.6 + math.sin(b) * 2.5, math.cos(b) * 2.5) for b in a], 0.2, PEARL, seg=(5, 4, 3)[s.q])
    s.box(-6, 1.4, 2.36, 12, 0.18, 0.1, GLOWA, n=0)
    s.lay(12, 5.4, 3.3)


THINGS = {f.__name__: (f, True) for f in (*NEAR, shellbridge, kelp, treecoral, fan, brain, tubes, anemone, pearlamp, clamseat, rail, crates_, sub, shoal, shoalb, whale, ray, starfish, seabush, reefrock)}
for f in (*BLOCKS, fardome, tubespan):
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("domes", THINGS)
