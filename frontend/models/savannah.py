"""
The savannah town (phase 41): flat-topped acacias, baobabs like great bottles, golden grass, aloes in flower, red stones,
painted pots; giraffes, elephants and zebras that walk far off.
blender -b -P models/savannah.py -- <raw out> [draft] [only=acacia,giraffe]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place, lump, rock  # noqa: E402
from savannah_town import *  # noqa: E402,F401,F403
from savannah_town import BLACKP, BLOCKS, BLUEP, CLAYW, CREAM, NEAR, OCHRE, POLE, REDP, STRAWG, TEALP, WHITEP, WOODS, YELP, bands, paint, straw  # noqa: E402
from flora import blade, rush  # noqa: E402

ACA = (0x4f7a2c, 0x86a83c, 0xc4cc64)


def acacia(s, H=6.0, R=4.2, turn=0.0):
    """An acacia: a leaning trunk that forks low, the arms spread like an open hand, the leaves in one or two flat layers."""
    bark = Tone(0x7a5a3e, "bark", 0.95)
    s.rod([(0, -0.1, 0), (0.25, H * 0.2, 0.05), (0.05, H * 0.38, 0)], 0.3, bark, seg=(10, 6, 4)[s.q], scale=[1.35, 0.9, 0.8])
    n = (13, 11, 6)[s.q]
    ends = []
    for i in range(n):
        a, u = i * 2.39996 + turn, (i + 0.4) / n
        r = R * math.sqrt(u)
        low = i % 4 == 3
        p = np.array([math.cos(a) * r + (0.8 if low else 0), H * (0.72 if low else 0.95) - 0.25 * u, math.sin(a) * r])
        ends.append((p, (1.5 if s.q == 2 else 1.18) - 0.25 * u))
        m = np.array([p[0] * 0.45, H * (0.55 if low else 0.7), p[2] * 0.45])
        s.rod([(0.05, H * 0.36, 0), m, p - (0, 0.15, 0)], 0.17, bark, seg=(6, 4, 3)[s.q], scale=[1.1, 0.6, 0.25])
    crown(s.m, s.q, ends, ACA, (0.17, 0.26, 1)[s.q], (1.5, 1.7, 1)[s.q], 0.3)
    s.lay(R * 2.3, R * 2.3, H * 1.1)


def acaciab(s):
    acacia(s, 4.6, 3.1, 1.3)


def baobab(s):
    """A baobab: a trunk as thick as a house, short bare arms like roots, a few leaves at their ends."""
    bark = Tone(0xa8806a, "bark", 0.95)
    k = (26, 14, 8)[s.q]
    prof = np.array([(2.1, -0.2), (1.75, 0.7), (1.7, 2.4), (1.62, 4.4), (1.25, 5.8), (0.8, 6.5), (0.02, 6.7)])
    s.lathe(None, bark, smooth=prof, seg=k, bump=(lambda y, a: 0.11 * np.sin(a * 5 + y * 0.5) + 0.06 * np.sin(a * 11)) if s.q < 2 else None)
    ends = []
    n = (11, 9, 6)[s.q]
    for i in range(n):
        a, u = i * 2.39996, (i % 3) / 2
        r = 2.4 + 1.3 * u
        p = np.array([math.cos(a) * r, 7.4 + 1.5 * (1 - u) + 0.4 * math.sin(i * 2.7), math.sin(a) * r])
        b = np.array([math.cos(a) * 0.7, 5.6 + 0.5 * (i % 2), math.sin(a) * 0.7])
        s.rod([b, (b + p) / 2 + (0, 0.2, 0), p], 0.4, bark, seg=(8, 5, 4)[s.q], scale=[1.0, 0.55, 0.22])
        if s.q < 2:
            for j in (-1, 1):
                e = p + np.array([math.cos(a + j * 0.9) * 0.8, 0.55, math.sin(a + j * 0.9) * 0.8])
                s.rod([(b + p * 2) / 3 + (0, 0.1, 0), e], 0.11, bark, seg=(5, 3)[s.q], scale=[1, 0.4])
                ends.append((e, 0.55))
        ends.append((p, 0.75))
    crown(s.m, s.q, ends, (0x5a8030, 0x8cab44, 0xc0cc6a), (0.17, 0.26, 1)[s.q], (1.2, 1.4, 1)[s.q], 0.6)
    s.lay(7.6, 7.6, 9.6)


def goldgrass(s):
    """Tall golden grass, feather heads bending in the wind."""
    rush(s, 120, 0.9, 1.35, (0.4, 0.24, 0.05), (0.78, 0.5, 0.13), 0.36, 9, 0.4)
    for i in range((26, 11, 4)[s.q]):
        a, r = i * 2.4, 0.85 * math.sqrt((i + 0.5) / 26)
        x, z = math.cos(a) * r, math.sin(a) * r
        s.rod([(x * 1.05, 0.85, z * 1.05), (x * 1.22, 1.45, z * 1.22), (x * 1.22 + math.cos(a) * 0.25, 1.62, z * 1.22 + math.sin(a) * 0.25)], 0.045, Tone(0xe6b852, "weave", 0.95), seg=(4, 3, 3)[s.q], scale=[0.3, 1, 0.3], caps=False)
    s.lay(2.1, 2.1, 1.7)


def shortgrass(s):
    """A low tuft, half green, half gold."""
    rush(s, 70, 0.55, 0.62, (0.34, 0.3, 0.07), (0.72, 0.56, 0.17), 0.6, 8, 0.4)
    s.lay(1.4, 1.4, 0.6)


def aloe(s):
    """An aloe with tall orange flowers."""
    for i in range((15, 11, 7)[s.q]):
        a, t = i * 2.39996, i / 15
        blade(s, np.array([0, 0.05, 0]), a, 0.5 + 0.9 * t, 0.95 - 0.25 * t, 0.12, (0x3f7a62, 0x6aa080, 0xb4d4a4), 0.0, 0.18)
    for x, z, h in ((0.05, 0.05, 1.7), (-0.18, -0.1, 1.35)):
        s.rod([(0, 0.2, 0), (x, h * 0.7, z), (x * 1.3, h, z * 1.3)], 0.035, Tone(0x8a7a3a, "clean", 0.7), seg=(5, 3, 3)[s.q])
        s.lathe(None, Tone(0xf0702a, "weave", 0.7), x * 1.2, z * 1.2, smooth=np.array([(0.05, h * 0.68), (0.13, h * 0.78), (0.09, h * 0.96), (0.01, h * 1.05)]), seg=(8, 5, 4)[s.q])
    s.lay(1.7, 1.7, 1.8)


def redstone(s):
    """Round red stones, grass between them."""
    hue = (0x9a5434, 0xc07a4c, 0xe0a070)
    t = Tone(0xc07a4c, "stone", 0.96)
    rock(s, 0, 0.45, 0, 1.25, 0.72, t, hue)
    rock(s, 1.35, 0.25, 0.4, 0.7, 0.72, t, hue)
    rock(s, -0.3, 1.45, 0.05, 0.72, 0.66, t, hue)
    rush(s, 40, 1.4, 0.7, (0.5, 0.34, 0.1), (0.9, 0.7, 0.3), 0.5, 8, 0.4)
    s.lay(3.6, 2.6, 1.9)


def paintpot(s):
    """Two painted pots, one with a plant in it."""
    for x, z, r, h, c, c1 in ((-0.35, 0, 0.52, 1.05, REDP, WHITEP), (0.6, 0.25, 0.38, 0.7, YELP, BLACKP)):
        prof = np.array([(r * 0.6, 0), (r, h * 0.35), (r * 0.96, h * 0.6), (r * 0.55, h * 0.88), (r * 0.7, h), (r * 0.5, h * 0.97), (r * 0.45, h * 0.8)])
        with s.at(x, 0, z):
            s.lathe(None, Tone(0xb8622f, "concrete", 0.85), smooth=prof, seg=(18, 10, 6)[s.q])
            bands(s, r * 0.985, h * 0.36, h * 0.24, "tri", c, c1, 10)
    if s.q < 2:
        with s.at(-0.35, 0.95, 0):
            rush(s, 40, 0.24, 0.8, (0.1, 0.32, 0.08), (0.46, 0.62, 0.2), 0.5, 9, 0.4)
    s.lay(2.0, 1.4, 1.8)


def polelantern(s):
    """A crooked pole with a tin lantern."""
    s.rod([(0, 0, 0), (0.05, 1.5, 0), (-0.02, 2.7, 0), (0.3, 3.0, 0), (0.6, 2.95, 0)], 0.075, POLE, seg=(7, 4, 3)[s.q], scale=[1.25, 1, 0.9, 0.7, 0.5])
    s.rod([(0.57, 2.95, 0), (0.57, 2.7, 0)], 0.015, POLE, seg=3, caps=False)
    s.cyl(0.57, 2.25, 0, 0.17, 0.36, Tone(0xffc864, "clean", 0.4, g=1.0), seg=(10, 6, 5)[s.q], n=0)
    for y in (2.18, 2.6):
        s.cyl(0.57, y, 0, 0.21, 0.09, Tone(REDP, "clean", 0.5), top=0.21 if y < 2.4 else 0.1, seg=(10, 6, 5)[s.q], n=0)
    s.lay(1.2, 0.5, 3.1)


def stoolset(s):
    """Three carved stools round a low table with a cloth."""
    s.cyl(0, 0, 0, 0.5, 0.45, WOODS, top=0.62, seg=(16, 9, 6)[s.q], n=0)
    s.cyl(0, 0.45, 0, 0.7, 0.07, Tone(TEALP, "stripe", 0.95), seg=(16, 9, 6)[s.q], n=0)
    for i in range(3):
        a = i / 3 * TAU + 0.5
        with s.at(math.cos(a) * 1.35, 0, math.sin(a) * 1.35):
            s.lathe([(0.27, 0), (0.15, 0.2), (0.3, 0.42), (0.02, 0.42)], WOODS, r=0.05, n=1, seg=(12, 7, 5)[s.q])
            s.cyl(0, 0.42, 0, 0.3, 0.05, paint([REDP, YELP, BLUEP][i]), seg=(12, 7, 5)[s.q], n=0)
    s.lay(3.4, 3.4, 0.6)


def shadecloth(s):
    """A shade: four crooked poles, a bright cloth pulled tight between them."""
    P = [(-1.6, 2.5, 1.3), (1.6, 2.15, 1.3), (1.6, 2.6, -1.3), (-1.6, 2.2, -1.3)]
    for x, y, z in P:
        s.rod([(x * 1.12, 0, z * 1.12), (x, y, z)], 0.07, POLE, seg=(6, 4, 3)[s.q])
    A, B, C, D_ = (np.array(p) for p in P)
    f = lambda u, v: (A * ((1 - u) * (1 - v))[..., None] + B * (u * (1 - v))[..., None] + C * (u * v)[..., None] + D_ * ((1 - u) * v)[..., None]) - np.stack([0 * u, 0.32 * np.sin(u * math.pi) * np.sin(v * math.pi), 0 * u], -1)
    n = (8, 5, 2)[s.q]
    s.sheet(f, n, n, Tone(0xf0b030, "stripe", 0.95))
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.03, 0]), n, n, Tone(0xd89a28, "canvas", 0.95))
    s.box(-0.9, 0, -0.35, 1.8, 0.42, 0.7, WOODS, b=0.03, n=n_(s))
    s.box(-0.85, 0.42, -0.32, 1.7, 0.08, 0.64, Tone(REDP, "stripe", 0.95), n=0)
    s.lay(3.8, 3.2, 2.7)


def thornfence(s):
    """Four metres of crooked poles bound together."""
    n = (15, 9, 5)[s.q]
    for i in range(n):
        x = -1.95 + 3.9 * i / (n - 1)
        h = 1.0 + 0.16 * math.sin(i * 2.7)
        s.rod([(x, 0, 0), (x + 0.06 * math.sin(i * 1.9), h, 0.03 * math.sin(i))], 0.06, POLE, seg=(5, 3, 3)[s.q])
    for y in (0.35, 0.75):
        s.rod([(-2.05, y, 0.06), (2.05, y + 0.02, 0.06)], 0.05, WOODS, seg=(5, 3, 3)[s.q])
    s.lay(4.2, 0.25, 1.1)


def logbridge(s):
    """Tree trunks laid over a stream, twelve metres (along x), rails of crooked poles."""
    for z in (-0.95, 0, 0.95):
        s.rod([(-6.3, 0.05, z), (0, 0.32, z), (6.3, 0.05, z)], 0.26, POLE, seg=(9, 5, 4)[s.q])
    n = (30, 14, 7)[s.q]
    for i in range(n):
        x = -6.1 + 12.2 * (i + 0.5) / n
        y = 0.3 + 0.27 * (1 - (x / 6.3) ** 2)
        s.box(x - 5.6 / n, y, -1.25, 11.2 / n, 0.1, 2.5, WOODS, n=0)
    for z in (-1.15, 1.15):
        m = (7, 5, 3)[s.q]
        for i in range(m):
            x = -5.8 + 11.6 * i / (m - 1)
            y = 0.35 + 0.27 * (1 - (x / 6.3) ** 2)
            s.rod([(x, y - 0.1, z), (x + 0.08 * math.sin(i * 3), y + 1.0, z)], 0.07, POLE, seg=(5, 3, 3)[s.q])
        s.rod([(-5.9, 1.3, z), (0, 1.58, z), (5.9, 1.3, z)], 0.06, POLE, seg=(5, 3, 3)[s.q])
    s.lay(12.8, 2.7, 1.7)


# The animals are made in parts, each with its joint at 0, 0, 0, so that they can walk (places/walk.ts): the body stands at its true
# height; a neck or trunk turns at its root; a leg is an upper and a lower half hanging down from hip and knee.
def _limb(s, L, r0, r1, t, hoof=None, foot=0.0):
    """Half a leg, L long, thick at the top; `hoof`: its colour, on the lower half only."""
    s.ball(0, 0, 0, r0 * 1.02, t, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.rod([(0, 0, 0), (0, -L * 0.5, 0), (0, -L + (0.02 if hoof is None else 0.08), 0)], r0, t, seg=(8, 5, 4)[s.q], scale=[1, (r0 + r1) / 2 / r0, r1 / r0])
    if hoof is not None:
        s.cyl(foot, -L, 0, r1 * 1.3, 0.14, Tone(hoof, "clean", 0.7), top=r1 * 1.05, seg=(8, 5, 4)[s.q], n=0)
    s.lay(r0 * 2, r0 * 2, L)


GIR, GIRB = Tone(0xf0c67a, "clean", 0.8), Tone(0xa8622c, "clean", 0.8)
ELE, ELED = Tone(0x8d8a8c, "clean", 0.85), Tone(0x7c787c, "clean", 0.85)
ZEB, ZEBB = Tone(0xf6f1e6, "clean", 0.8), Tone(0x2a2624, "clean", 0.8)


def giraffeleg(s):
    _limb(s, 1.2, 0.2, 0.12, GIR)


def giraffeshin(s):
    _limb(s, 1.24, 0.12, 0.085, GIR, 0x4a3626)


def elephantleg(s):
    _limb(s, 0.84, 0.42, 0.33, ELE)


def elephantshin(s):
    _limb(s, 0.84, 0.33, 0.33, ELE, 0xcfc6bc)


def zebraleg(s):
    _limb(s, 0.55, 0.15, 0.09, ZEB)
    if s.q < 2:
        for y in (-0.12, -0.26, -0.4):
            s.rod([(0, y - 0.025, 0), (0, y + 0.025, 0)], 0.15 + 0.06 * y / 0.55 * 1.7 + 0.012, ZEBB, seg=(8, 5)[s.q], caps=False)


def zebrashin(s):
    _limb(s, 0.57, 0.085, 0.06, ZEB, 0x2a2624)
    if s.q < 2:
        for y in (-0.12, -0.26):
            s.rod([(0, y - 0.022, 0), (0, y + 0.022, 0)], 0.086, ZEBB, seg=(8, 5)[s.q], caps=False)


def tuft(s):
    """A tail: hangs from its root."""
    s.rod([(0, 0, 0), (-0.14, -0.4, 0), (-0.12, -0.85, 0)], 0.05, Tone(0x5a4636, "clean", 0.85), seg=(5, 3, 3)[s.q], scale=[1, 0.6, 1.8])
    s.lay(0.2, 0.1, 0.9)


def giraffe(s):
    """A giraffe's body, cream with brown patches; nose to +x."""
    c, b = GIR, GIRB
    s.rod([(-0.95, 2.35, 0), (0, 2.6, 0), (0.85, 2.85, 0)], 0.56, c, seg=(12, 7, 5)[s.q], scale=[0.75, 1.0, 0.9])
    if s.q < 2:
        for i in range((30, 14)[s.q]):  # patches
            x = -1.15 + 2.0 * ((i * 0.618) % 1)
            a = 0.5 + 2.0 * ((i * 0.382) % 1)
            for sg in ((-1, 1) if s.q == 0 else (1 if i % 2 else -1,)):
                r = 0.56 * (0.78 + 0.22 * math.cos(x * 0.8))
                p = np.array([x, 2.62 + 0.27 * x + math.cos(a) * r, sg * math.sin(a) * r * 1.0])
                s.ball(*p, 0.17, b, sx=1.1, sy=0.75 if a > 1 else 0.3, sz=0.3 if a > 1 else 0.8, seg=5, rings=3)
    s.lay(2.6, 1.3, 3.2)


def giraffeneck(s):
    """Its neck and head, from the shoulder."""
    c, b = GIR, GIRB
    X, Y = 0.8, 2.8
    s.ball(0, 0, 0, 0.44, c, seg=(9, 6, 5)[s.q], rings=(7, 5, 4)[s.q])
    s.rod([(0, 0, 0), (1.35 - X, 3.9 - Y, 0), (1.75 - X, 5.1 - Y, 0)], 0.34, c, seg=(9, 5, 4)[s.q], scale=[1.25, 0.72, 0.55])
    s.rod([(1.62 - X, 5.05 - Y, 0), (1.95 - X, 5.16 - Y, 0), (2.38 - X, 4.93 - Y, 0)], 0.21, c, seg=(8, 5, 4)[s.q], scale=[0.9, 1.0, 0.6])
    for z in (-1, 1):
        s.rod([(1.72 - X, 5.2 - Y, z * 0.1), (1.68 - X, 5.52 - Y, z * 0.13)], 0.045, b, seg=(5, 3, 3)[s.q])
        s.ball(1.62 - X, 5.2 - Y, z * 0.26, 0.11, c, sx=0.5, sy=0.6, sz=1.5, seg=(6, 4, 3)[s.q], rings=(4, 3, 3)[s.q])
        s.ball(2.0 - X, 5.2 - Y, z * 0.17, 0.035, Tone(0x1a1410, "clean", 0.3), seg=4, rings=3)
    s.rod([(0.62 - X, 3.2 - Y, 0), (1.18 - X, 4.1 - Y, 0), (1.56 - X, 5.15 - Y, 0)], 0.07, b, seg=(4, 3, 3)[s.q])
    if s.q < 2:
        for i in range((7, 4)[s.q]):
            k = i / (7, 4)[s.q]
            for sg in (-1, 1):
                s.ball(0.95 + 0.72 * k - X, 3.25 + 1.65 * k - Y, sg * (0.34 - 0.13 * k), 0.13 - 0.03 * k, b, sz=0.3, seg=5, rings=3)
    s.lay(1.7, 0.8, 2.8)


def elephant(s):
    """An elephant's body and head, ears spread; nose to +x."""
    c, d = ELE, ELED
    s.ball(-0.1, 2.05, 0, 1.12, c, sx=1.45, sy=1.0, sz=0.95, seg=(18, 10, 7)[s.q], rings=(12, 7, 5)[s.q])
    s.ball(1.6, 2.5, 0, 0.72, c, sx=1.0, sy=1.08, sz=0.92, seg=(14, 8, 6)[s.q], rings=(10, 6, 4)[s.q])
    for z in (-1, 1):
        s.rod([(2.05, 2.05, z * 0.28), (2.5, 1.62, z * 0.36), (2.98, 1.72, z * 0.32)], 0.085, Tone(0xfaf2e0, "clean", 0.4), seg=(7, 4, 3)[s.q], scale=[1.1, 0.8, 0.15])
        s.ball(1.4, 2.5, z * 0.92, 0.68, d, sx=0.75, sy=1.05, sz=0.14, seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
        s.ball(2.12, 2.72, z * 0.4, 0.05, Tone(0x1a1410, "clean", 0.3), seg=5, rings=4)
    s.lay(4.4, 2.2, 3.3)


def elephantneck(s):
    """Its trunk, from the root."""
    s.rod([(-0.1, 0.05, 0), (0.42, -0.5, 0), (0.54, -1.3, 0), (0.76, -1.78, 0)], 0.27, ELE, seg=(10, 6, 4)[s.q], scale=[1.3, 0.85, 0.6, 0.45])
    s.lay(1.0, 0.5, 1.9)


def zebra(s):
    """A zebra's body; nose to +x."""
    c, b = ZEB, ZEBB
    s.rod([(-0.75, 1.22, 0), (0, 1.16, 0), (0.7, 1.26, 0)], 0.38, c, seg=(12, 7, 5)[s.q], scale=[0.9, 1.0, 0.86])
    if s.q < 2:
        for i in range((9, 5)[s.q]):  # stripes, as bands a hair wider than the body
            x = -0.68 + 1.3 * i / (8, 4)[s.q]
            r = 0.386 * (1 - 0.12 * (x / 0.75) ** 2)
            s.rod([(x - 0.035, 1.17 + 0.1 * x * x, 0), (x + 0.035, 1.17 + 0.1 * x * x, 0)], r, b, seg=(12, 7)[s.q], caps=False)
    s.lay(2.0, 0.9, 1.6)


def zebraneck(s):
    """Its neck and head, from the shoulder."""
    c, b = ZEB, ZEBB
    X, Y = 0.66, 1.34
    s.ball(0, 0, 0, 0.27, c, seg=(9, 6, 5)[s.q], rings=(7, 5, 4)[s.q])
    s.rod([(0, 0, 0), (1.0 - X, 1.72 - Y, 0), (1.12 - X, 1.95 - Y, 0)], 0.23, c, seg=(9, 5, 4)[s.q], scale=[1.2, 0.85, 0.75])
    s.rod([(1.05 - X, 1.95 - Y, 0), (1.35 - X, 1.82 - Y, 0), (1.62 - X, 1.6 - Y, 0)], 0.17, c, seg=(8, 5, 4)[s.q], scale=[1.0, 0.9, 0.6])
    s.ball(1.62 - X, 1.59 - Y, 0, 0.115, b, seg=(6, 4, 3)[s.q], rings=(5, 3, 3)[s.q])
    for z in (-1, 1):
        s.rod([(1.0 - X, 2.05 - Y, z * 0.09), (0.96 - X, 2.28 - Y, z * 0.13)], 0.05, c, seg=(5, 3, 3)[s.q], scale=[1, 0.4])
    s.rod([(0.55 - X, 1.62 - Y, 0), (0.86 - X, 2.0 - Y, 0), (1.02 - X, 2.16 - Y, 0)], 0.06, b, seg=(4, 3, 3)[s.q])
    if s.q < 2:
        for i in range((5, 3)[s.q]):
            k = (i + 0.5) / (5, 3)[s.q]
            p = np.array([0.66 + 0.42 * k - X, 1.36 + 0.52 * k - Y, 0])
            u = np.array([0.6, 0.8, 0]) * 0.03
            s.rod([tuple(p - u), tuple(p + u)], 0.265 - 0.075 * k, b, seg=(9, 5)[s.q], caps=False)
    s.lay(1.2, 0.6, 1.2)


def flattrees(s):
    """Flat-topped trees in a loose row, for standing far off (phase 46): each a leaning trunk that forks and one or two flat layers."""
    rnd = np.random.default_rng(4).random((7, 5))
    bark = Tone(0x6a5038, "bark", 0.95)
    for i in range(6):
        a = rnd[i]
        x, z, h, r = (i - 2.5) * 6.2 + (a[0] - 0.5) * 3, (a[1] - 0.5) * 10, 4.6 + 2.2 * a[2], 3.9 + 1.9 * a[3]
        lean = (a[4] - 0.5) * 1.6
        s.rod([(x, -0.4, z), (x + lean * 0.4, h * 0.45, z)], 0.34, bark, seg=(7, 4, 3)[s.q], caps=False)
        for q in range((4, 3, 2)[s.q]):
            b = q / (4, 3, 2)[s.q] * TAU + i
            s.rod([(x + lean * 0.4, h * 0.43, z), (x + lean + math.cos(b) * r * 0.6, h - 0.5, z + math.sin(b) * r * 0.6)], 0.17, bark, seg=(5, 3, 3)[s.q], caps=False)
        for q in range((5, 4, 2)[s.q]):
            b = q * 2.4 + i
            d = r * 0.55 * (q > 0)
            lump(s, (x + lean + math.cos(b) * d, h - 0.5 * (q % 2), z + math.sin(b) * d), r * (0.62 if q else 0.8), ACA, 0.36, *((10, 5), (7, 4), (6, 3))[s.q])
    s.lay(40, 12, 7)


def termite(s):
    """A termite mound: red earth, taller than a person, all spires."""
    t = Tone(0xb0623a, "stone", 0.96)
    for x, z, r, h in ((0, 0, 0.62, 2.7), (0.45, 0.15, 0.42, 1.8), (-0.4, 0.22, 0.4, 1.45), (0.1, -0.42, 0.38, 1.2), (-0.15, 0.5, 0.3, 0.8)):
        prof = np.array([(r * 1.35, -0.1), (r * 0.95, h * 0.22), (r * 0.7, h * 0.52), (r * 0.42, h * 0.82), (0.02, h)])
        s.lathe(None, t, x, z, smooth=prof, seg=(12, 7, 5)[s.q], bump=(lambda y, a: 0.05 * np.sin(a * 5 + y * 3)) if s.q < 2 else None)
    rush(s, 30, 1.2, 0.7, (0.5, 0.34, 0.1), (0.9, 0.7, 0.3), 0.5, 8, 0.4)
    s.lay(2.4, 2.4, 2.7)


def kopje(s):
    """A hill of great round stones on one another, with grass and a small tree in its cracks."""
    hue = (0x94583c, 0xbd8058, 0xe2b080)
    t = Tone(0xbd8058, "stone", 0.96)
    for x, y, z, r, sy in ((-3.2, 0.9, 0.4, 2.6, 0.7), (1.2, 1.3, -0.6, 3.2, 0.74), (4.6, 0.6, 0.6, 2.0, 0.66), (-0.6, 3.6, -0.4, 2.3, 0.72), (2.9, 3.4, -0.9, 1.7, 0.8), (0.6, 5.5, -0.5, 1.5, 0.78), (-5.6, 0.3, -0.6, 1.3, 0.7), (-1.6, 0.5, 2.6, 1.3, 0.66), (3.2, 0.4, 2.5, 1.1, 0.7)):
        rock(s, x, y, z, r, sy, t, hue)
    with s.at(-3.4, 2.5, -0.2):
        acacia(s, 3.2, 2.0, 0.7)
    rush(s, 90, 6.0, 0.9, (0.5, 0.34, 0.1), (0.9, 0.7, 0.3), 0.5, 8, 0.4)
    s.lay(13, 8, 7)


THINGS = {f.__name__: (f, True) for f in (*NEAR, acacia, acaciab, baobab, goldgrass, shortgrass, aloe, redstone, paintpot, polelantern, stoolset, shadecloth, thornfence, logbridge, giraffe, giraffeneck, giraffeleg, giraffeshin, elephant, elephantneck, elephantleg, elephantshin, zebra, zebraneck, zebraleg, zebrashin, tuft, flattrees, termite, kopje)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("savannah", THINGS)
