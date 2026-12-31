"""
The blossom town (phase 41): cherry trees in clouds, rows of tea, bamboo, an arched bridge, fish on strings in the wind.
blender -b -P models/blossom.py -- <raw out> [draft] [only=blossom,koiflag]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
from blossom_town import *  # noqa: E402,F401,F403
from blossom_town import BLOCKS, CHALK, NEAR, FOOTS, PALEW, PINK_, POST, PWALL, RED, framed, glow, paper  # noqa: E402
from flora import cloudtree, copse, rush  # noqa: E402
from arch import LEAFY  # noqa: E402

BARKB = Tone(0x5c4338, "bark", 0.95)


def blossom(s):
    """A cherry tree in full flower, wide and low."""
    cloudtree(s, PINK_, 6.4, 3.4, BARKB, 0.25, 1.15, (0.6, 0.2), 11, 0.66, True, 0.3)


def blossomtall(s):
    """A younger one, taller than wide, paler."""
    cloudtree(s, (0xf09ab8, 0xfbc4d6, 0xfff0f4), 7.4, 2.4, BARKB, 0.25, 1.2, (0.3, -0.2), 9, 0.75, False, 0.24)


def gardenpine(s):
    """A pine cut into green clouds."""
    cloudtree(s, (0x24553a, 0x3f7f48, 0x7fb05c), 4.4, 2.3, Tone(0x6a4634, "bark", 0.95), 0.22, 1.1, (0.9, 0.3), 8, 0.42, True, 0.22)


def bamboo(s):
    """A stand of bamboo: jointed green canes, leaves at the top."""
    n = (13, 8, 5)[s.q]
    ends = []
    for i in range(n):
        a, q = i * 2.4, 1.1 * math.sqrt((i + 0.5) / n)
        x, z, H = math.cos(a) * q, math.sin(a) * q, 6.2 + 2.0 * ((i * 0.618) % 1)
        L = 0.7 + 0.3 * math.sin(i)
        P_ = [(x, 0, z), (x + math.cos(a) * L * 0.2, H * 0.5, z + math.sin(a) * L * 0.2), (x + math.cos(a) * L, H, z + math.sin(a) * L)]
        s.rod(P_, 0.085, Tone([0x6fa03c, 0x86b04a, 0x5a8f3a][i % 3], "clean", 0.5), seg=(6, 4, 3)[s.q], scale=[1, 0.9, 0.4])
        if s.q == 0:
            for k in range(1, 6):
                u = k / 6
                p = (1 - u) ** 2 * np.array(P_[0]) + 2 * u * (1 - u) * np.array(P_[1]) + u * u * np.array(P_[2])
                s.cyl(p[0], p[1], p[2], 0.1, 0.05, Tone(0xc8d08a, "clean", 0.6), seg=6, n=0)
        ends += [(np.array([P_[2][0], H * 0.93, P_[2][2]]), 0.75), (np.array([(P_[1][0] + P_[2][0]) / 2, H * 0.72, (P_[1][2] + P_[2][2]) / 2]), 0.6)]
    crown(s.m, s.q, ends[: len(ends) if s.q < 2 else 5], (0x3f7a2c, 0x74a83e, 0xb4d468), 0.36, 0.42, 0.8)
    s.lay(3.6, 3.6, 8.4)


def azalea(s):
    """A clipped round bush, half of it flowers."""
    s.cyl(0, 0, 0, 0.16, 0.4, Tone(0x5a4034, "bark", 0.95), seg=(7, 5, 3)[s.q], n=0)
    crown(s.m, s.q, [((0, 0.42, 0), 0.72)], (0x3f7a34, 0x5f9a40, 0x9cc860), 0.16, 1.2, 0.8)
    crown(s.m, s.q, [((0.1, 0.62, 0.12), 0.62)], (0xd8467a, 0xf07aa4, 0xffc0d4), 0.13, 0.7, 0.7) if s.q < 2 else None
    s.lay(1.7, 1.7, 1.15)


def tearow(s):
    """Eight metres of tea: a long round hedge, bright where the new leaves are."""
    k = (16, 8, 4)[s.q]
    crown(s.m, s.q, [((-4 + 8 * (i + 0.5) / k, 0.34 + 0.04 * math.sin(i * 2.1), 0.06 * math.sin(i * 1.3)), (0.62, 0.8, 1.2)[s.q]) for i in range(k)], (0x3a7430, 0x5f9e3a, 0xa6d458), 0.27, 0.5, 0.72)
    s.lay(8.6, 1.5, 0.95)


def lampstone(s):
    """A garden lamp of stone: a foot, a post, a little lit room, a wide hat."""
    k = (12, 8, 6)[s.q]
    s.lathe([(0.42, 0), (0.42, 0.12), (0.2, 0.2), (0.16, 0.9), (0.36, 1.05), (0.36, 1.15)], FOOTS, r=0.02, n=1 if s.q == 0 else 0, seg=k)
    s.box(-0.2, 1.13, -0.2, 0.4, 0.36, 0.4, LAMPG, n=0)
    for x in (-0.2, 0.2):
        for z in (-0.2, 0.2):
            s.box(x - 0.045, 1.13, z - 0.045, 0.09, 0.38, 0.09, FOOTS, n=0)
    s.lathe([(0.58, 1.47), (0.6, 1.55), (0.2, 1.8), (0.09, 1.84), (0.1, 1.98), (0, 2.02)], FOOTS, r=0.02, n=1 if s.q == 0 else 0, seg=k)
    s.lay(1.2, 1.2, 2.0)


def lampost(s):
    """A street lamp here: a dark post, a crossbar, two paper lanterns."""
    s.box(-0.3, 0, -0.3, 0.6, 0.3, 0.6, FOOTS, b=0.04, n=n_(s))
    s.box(-0.1, 0.2, -0.1, 0.2, 3.7, 0.2, POST, b=0.02, n=n_(s))
    s.box(-0.85, 3.45, -0.07, 1.7, 0.14, 0.14, POST, b=0.02, n=n_(s))
    roof(s, 1.5, 0.3, 3.85, 0.34, Tone(0x46536a, "slate", 0.7), 0.24, 1.0, under=POST, t=0.06)
    for x in (-0.6, 0.6):
        glow(s, x, 3.3, 0, 0.22, 0.6)
    s.lay(2.1, 0.8, 4.3)


def lanternline(s):
    """Two posts and a dipping string of lanterns between them, 9 long."""
    for x in (-4.5, 4.5):
        s.box(x - 0.08, 0, -0.08, 0.16, 4.2, 0.16, POST, n=0)
    k = (9, 9, 5)[s.q]
    f = lambda u: (-4.5 + 9 * u, 4.1 - 1.0 * 4 * u * (1 - u), 0)
    s.rod([f(u) for u in np.linspace(0, 1, 12 if s.q == 0 else 6)], 0.025, POST, seg=3)
    C = [0xffc070, 0xff9f8a, 0xffe0a0]
    for i in range(k):
        x, y, z = f((i + 0.5) / k)
        glow(s, x, y - 0.12, z, 0.21, 0.5, Tone(C[i % 3], "clean", 0.8, g=0.8))
    s.lay(9.2, 0.5, 4.2)


def fishflag(s):
    """Three cloth fish on a tall pole, mouths to the wind."""
    s.cyl(0, 0, 0, 0.3, 0.4, FOOTS, seg=(9, 6, 5)[s.q], n=n_(s))
    s.rod([(0, 0.2, 0), (0, 7.6, 0)], 0.075, PALEW, seg=(7, 4, 3)[s.q])
    s.ball(0, 7.65, 0, 0.17, Tone(0xe0a93c, "clean", 0.3, 0.9), seg=8, rings=5)
    for i, (c, e, y, L) in enumerate(((0x2f4f9a, 0xffffff, 6.9, 3.0), (0xd8402f, 0xffe0c0, 5.8, 2.6), (0xf0a02e, 0xfff4d0, 4.8, 2.2))):
        n, k = (10, 6, 4)[s.q], (10, 7, 5)[s.q]
        r = lambda u: 0.34 * (0.72 + 0.6 * np.sin(np.clip(u * 1.25, 0, 1) * math.pi) ** 0.8) * np.where(u < 0.8, 1.0, 0.55 + (u - 0.8) * 3.4)
        f = lambda u, v, y=y, L=L, i=i: np.stack([0.12 + L * u, y + np.sin(v * TAU) * r(u) * (L / 3.0) - 0.35 * u ** 1.5 + 0.1 * np.sin(u * 7 + i), np.cos(v * TAU) * r(u) * (L / 3.0) * np.where(u < 0.8, 0.7, 0.18) + 0.14 * np.sin(u * 5 + i)], -1)
        for a, b in ((0, 0.25), (0.25, 0.5), (0.5, 0.75), (0.75, 1.0)) if s.q == 0 else ((0, 1.0),):
            s.sheet(lambda u, v: f(a + (b - a) * u, v), max(2, n // 3), k, Tone(c if round(a * 4) % 2 == 0 else e, "canvas", 0.9))
            s.sheet(lambda u, v: f(a + (b - a) * u, 1 - v), max(2, n // 3), k, Tone(c, "canvas", 0.9))
        if s.q < 2:
            for z in (-1, 1):
                s.ball(0.5 * L / 3 + 0.12, y + 0.12, z * 0.25 * L / 3, 0.1, Tone(0xffffff, "clean", 0.5), sz=0.4, seg=7, rings=5)
                s.ball(0.5 * L / 3 + 0.12, y + 0.12, z * 0.285 * L / 3, 0.055, Tone(0x1c1c22, "clean", 0.5), sz=0.4, seg=6, rings=4)
    s.lay(3.4, 1.0, 7.8)


def mooncurve(s):
    """The arched bridge, along z, twelve long: red rails, pale boards that climb and come down, steps where it is steep."""
    H = lambda z: 2.3 * (1 - (z / 6.6) ** 2)
    n = (22, 11, 6)[s.q]
    Z = np.linspace(-6.6, 6.6, n + 1)
    for a, b in zip(Z, Z[1:]):
        y = max(H(a), H(b))
        s.box(-1.6, y - 0.12, a, 3.2, 0.2, b - a + 0.02, PALEW, n=0)
        for x in (-1.72, 1.5):
            s.quad((x + 0.11 + 0.11 * (1 if x > 0 else -1), H(a) - 0.5, a), (x + 0.11 + 0.11 * (1 if x > 0 else -1), H(b) - 0.5, b), (x + 0.11 + 0.11 * (1 if x > 0 else -1), H(b) + 0.14, b), (x + 0.11 + 0.11 * (1 if x > 0 else -1), H(a) + 0.14, a), RED) if x < 0 else s.quad((x + 0.22, H(b) - 0.5, b), (x + 0.22, H(a) - 0.5, a), (x + 0.22, H(a) + 0.14, a), (x + 0.22, H(b) + 0.14, b), RED)
    for x in (-1.6, 1.6):
        s.rod([(x, H(z) + 1.15, z) for z in Z], 0.09, RED, seg=(6, 4, 3)[s.q])
        s.rod([(x, H(z) + 0.65, z) for z in Z], 0.05, RED, seg=(5, 3, 3)[s.q])
        s.rod([(x, H(z) - 0.42, z) for z in Z], 0.16, POST, seg=(6, 4, 3)[s.q])
        for i, z in enumerate(np.linspace(-6.3, 6.3, 9 if s.q < 2 else 5)):
            s.box(x - 0.09, H(z) - 0.1, z - 0.09, 0.18, 1.35, 0.18, RED, n=0)
            if s.q == 0:
                s.ball(x, H(z) + 1.36, z, 0.13, Tone(0xe0a93c, "clean", 0.3, 0.9), seg=7, rings=5)
        for z in (-2.6, 2.6):
            s.box(x * 0.8 - 0.14, -2.2, z - 0.14, 0.28, 2.2 + H(z) - 0.3, 0.28, POST, n=0)
    for z in (-6.6, 6.6):
        s.box(-1.9, -0.4, z - 0.6, 3.8, 0.42, 1.2, FOOTS, b=0.05, n=n_(s))
    s.lay(3.8, 14, 3.7)


def parasol(s):
    """A red paper parasol over a low bench with a red cloth, a tray of tea."""
    s.rod([(0, 0, -0.5), (0, 2.9, -0.5)], 0.05, PALEW, seg=(6, 4, 3)[s.q])
    k = (16, 10, 7)[s.q]
    for i in range(k):
        a0, a1 = i / k * TAU, (i + 1) / k * TAU
        t = Tone(0xd8402f if i % 2 or s.q == 2 else 0xe8604a, "canvas", 0.85)
        p = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r - 0.5)
        A, B, C = p(a0, 1.7, 2.25), p(a1, 1.7, 2.25), (0, 2.95, -0.5)
        q = np.array([A, B, C])
        nn = np.cross(q[1] - q[0], q[2] - q[0])
        nn /= np.linalg.norm(nn)
        s.add(q, np.tile(nn, (3, 1)), q[:, [0, 2]] * 0.4, np.array([[0, 1, 2]]), t)
        s.add(q[::-1], np.tile(-nn, (3, 1)), q[:, [0, 2]] * 0.4, np.array([[0, 1, 2]]), PALEW)
    s.box(-0.95, 0.32, -0.15, 1.9, 0.1, 0.95, RED, b=0.03, n=n_(s))
    for x in (-0.8, 0.8):
        s.box(x - 0.06, 0, 0.0, 0.12, 0.34, 0.7, POST, n=0)
    if s.q < 2:
        s.box(-0.3, 0.42, 0.1, 0.6, 0.05, 0.4, POST, n=0)
        s.ball(-0.08, 0.56, 0.3, 0.12, Tone(0x3f6f5a, "clean", 0.3), seg=8, rings=5)
        s.cyl(0.16, 0.47, 0.3, 0.055, 0.09, CHALK, seg=7, n=0)
    s.lay(3.4, 3.4, 3.0)


def punt(s):
    """A long flat boat with a paper roof, nose to +x; y 0 the water."""
    hull(s, 6.4, 1.7, 0.62, CEDAR, PALEW, POST, 0.2, 0.5, 0.8, 2.0)
    for x in (-1.7, 0.9):
        for z in (-0.62, 0.62):
            s.rod([(x, 0.5, z), (x, 1.75, z)], 0.045, POST, seg=(5, 3, 3)[s.q])
    roof(s, 1.7, 3.0, 1.7, 0.42, PCLOTH, 0.14, 1.0, pw=0.8, under=PALEW, t=0.07, x=-0.4, ry=0)
    if s.q < 2:
        glow(s, 1.25, 1.75, 0, 0.17, 0.4)
        s.box(-1.4, 0.42, -0.45, 2.0, 0.16, 0.9, RED, b=0.03, n=n_(s))
    s.lay(6.6, 1.9, 2.2)


def koi(s):
    """A carp from above, nose to +x."""
    k, n = (9, 6, 4)[s.q], (10, 6, 4)[s.q]
    u = np.linspace(0, 1, n)
    r = 0.2 * np.sin(np.clip(u * 1.1 + 0.06, 0, 1) * math.pi) ** 0.7
    pts = np.stack([0.75 - 1.5 * u, 0 * u, 0 * u], 1)
    half = n // 2
    s.rod(pts[: half + 1], 0.2, Tone(0xffffff, "clean", 0.4), seg=k, scale=list(np.maximum(0.05, r[: half + 1] / 0.2)))
    s.rod(pts[half:], 0.2, Tone(0xffffff, "clean", 0.4), seg=k, scale=list(np.maximum(0.05, r[half:] / 0.2)))
    for z in (-1, 1):
        s.quad((0.25, 0, z * 0.15), (0.05, 0, z * 0.15), (-0.1, -0.02, z * 0.48), (0.05, -0.02, z * 0.5), Tone(0xffe8d8, "canvas", 0.8), under=Tone(0xffe8d8, "canvas", 0.8))
        s.quad((-0.7, 0.03, 0), (-0.72, 0.03, z * 0.05), (-1.15, 0.03, z * 0.3), (-1.0, 0.03, z * 0.04), Tone(0xffe8d8, "canvas", 0.8), under=Tone(0xffe8d8, "canvas", 0.8))
    s.lay(2.0, 1.0, 0.4)


def millwheel(s):
    """The mill's wheel, on its own axle along x, middle at y 0."""
    R, k = 2.6, (16, 12, 8)[s.q]
    with s.at(0, 0, 0, rz=math.pi / 2):
        for x in (-0.55, 0.55):
            s.torus(0, x, 0, R, 0.12, CEDAR, seg=(32, 18, 10)[s.q], tube=(5, 4, 3)[s.q], sq=0.8)
            s.torus(0, x, 0, R * 0.8, 0.08, CEDAR, seg=(32, 18, 10)[s.q], tube=(5, 4, 3)[s.q])
        s.cyl(0, -1.1, 0, 0.24, 2.2, POST, seg=(10, 6, 5)[s.q], n=0)
    for i in range(k):
        a = i / k * TAU
        with s.at(0, 0, 0, rx=a):
            s.box(-0.55, R * 0.78, -0.05, 1.1, R * 0.26, 0.1, PALEW, n=0)
            if i % 2 == 0:
                for x in (-0.55, 0.55):
                    s.box(x - 0.06, 0.1, -0.07, 0.12, R - 0.1, 0.14, CEDAR, n=0)
    s.lay(2.4, 5.6, 2.7)


def tubstack(s):
    """Round tubs in straw rope, three and two and one."""
    for j, n in enumerate((3, 2, 1)):
        for i in range(n):
            with s.at((i - (n - 1) / 2) * 0.95, 0.42 + j * 0.76, 0, rx=math.pi / 2):
                s.cyl(0, -0.45, 0, 0.44, 0.9, Tone([0xf2e6c8, 0xe8d8b0][(i + j) % 2], "weave", 0.95), seg=(14, 8, 6)[s.q], n=n_(s))
                if s.q < 2:
                    for y in (-0.3, 0.3):
                        s.torus(0, y, 0, 0.45, 0.045, Tone(0xc8382e, "canvas", 0.9), seg=14, tube=4)
    s.box(-1.5, 0, -0.5, 3.0, 0.06, 1.0, POST, n=0)
    s.lay(3.0, 1.1, 2.5)


def mossrock(s):
    for x, y, z, r in ((0, 0.3, 0, 0.8), (0.95, 0.16, 0.35, 0.46), (-0.75, 0.12, 0.5, 0.34)):
        rock(s, x, y, z, r, 0.72, FOOTS, (0x7c7a70, 0xa19e92, 0xc4c1b4))
        s.ball(x - 0.05, y + r * 0.42, z, r * 0.62, Tone(0x7fa84a, "turf", 0.95), sy=0.4, seg=(9, 6, 5)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(2.8, 2.0, 1.1)


def iris(s):
    """Tall blue flowers in the wet at the stream's edge."""
    rush(s, 46, 0.55, 1.0, (0.1, 0.3, 0.08), (0.42, 0.6, 0.2), 0.18, 7, 0.15)
    for i in range((9, 6, 4)[s.q]):
        a, q = i * 2.4, 0.5 * math.sqrt((i + 0.5) / 9)
        s.ball(math.cos(a) * q, 1.0 + 0.14 * math.sin(i * 1.9), math.sin(a) * q, 0.12, Tone([0x6a5ac8, 0x8f7ae0, 0xf4f0ff][i % 3], "canvas", 0.9), sy=1.2, seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(1.4, 1.4, 1.2)


# ---------- The country behind the town (phase 46) ----------

GREENW = [(0x3f7a30, 0x6fae44, 0xa8d668), (0x4b8636, 0x86bf50, 0xc0e07c), (0x376f38, 0x5f9f4a, 0x96c868)]
PINKW = [(0xd9688e, 0xf49cb8, 0xffd0de), (0xe07c9e, 0xf9b2c8, 0xffe2ea), (0xcf5c84, 0xee8cac, 0xffc2d4)]
WHITEW = [(0xd8b4c0, 0xf8e4ea, 0xffffff), (0xe2bcc8, 0xfdeef2, 0xffffff), (0xd2b8b4, 0xf6e8e0, 0xffffff)]


def woodpink(s):
    """Cherry trees in a row, in full flower."""
    copse(s, PINKW + PINKW[:1], bark=BARKB, flat=0.72, seed=3)


def woodwhite(s):
    """Pear and plum, white."""
    copse(s, WHITEW + PINKW[1:2], H=7.4, bark=BARKB, flat=0.72, seed=8)


def woodgreen(s):
    """Fresh spring green, a little taller."""
    copse(s, GREENW, H=9.4, bark=BARKB, flat=0.92, seed=5)


def _field(s, water, rows, tall):
    """A field in its own low bank, 22 by 14: grassy rim, a gap where the water runs in."""
    w, d = 22.0, 14.0
    rim = Tone(0x86b552, "turf", 0.95)
    for z in (-1, 1):
        s.box(-w / 2, -0.8, z * (d / 2 - 0.45) - 0.45, w, 1.12, 0.9, rim, b=0.12, n=(2, 1, 0)[s.q], skip="y")
    for x in (-1, 1):
        s.box(x * (w / 2 - 0.45) - 0.45, -0.8, -d / 2 + 0.9, 0.9, 1.12, d - 1.8, rim, b=0.12, n=(2, 1, 0)[s.q], skip="y")
    s.quad((-w / 2 + 0.8, 0.12, d / 2 - 0.8), (w / 2 - 0.8, 0.12, d / 2 - 0.8), (w / 2 - 0.8, 0.12, -d / 2 + 0.8), (-w / 2 + 0.8, 0.12, -d / 2 + 0.8), water)
    n = (rows, rows, rows // 2)[s.q]
    for i in range(n):
        z = -d / 2 + 1.6 + i * (d - 3.2) / (n - 1)
        k = (26, 9, 1)[s.q]
        for j in range(k):
            x = -w / 2 + 1.5 + (j + 0.5) * (w - 3) / k
            c = Tone([0x5fa038, 0x78b848, 0x8cc656][(i * 3 + j * 5) % 3], "turf", 0.95)
            ww = (w - 3) / k * (0.5 if s.q == 0 else 0.86)
            s.box(x - ww / 2, 0.1, z - 0.16 * tall, ww, tall * (0.8 + 0.3 * ((i * 7 + j * 11) % 5) / 5), 0.32 * tall, c, n=0, skip="y")
    s.lay(w, d, 0.5)


def paddy(s):
    """A flooded field with young rice in lines: it holds the sky."""
    _field(s, Tone(0x8fc4da, "clean", 0.06), 8, 0.45)


def paddygreen(s):
    """The same a month later: green all over."""
    _field(s, Tone(0x4f8a34, "turf", 0.95), 12, 0.85)


THATCH = Tone(0x8d7550, "bark", 0.95)


def farmcot(s):
    """A small farmhouse: white walls in dark posts, a deep roof of straw with a ridge of turf, firewood by the wall."""
    w, d = 10.0, 6.6
    framed(s, w, d, 0.3, 3.1, 4, 3)
    at, _ = s.face("f", w, d)
    with at:
        paper(s, -2.7, 1.0, 2.0, 1.4, 0.05)
        paper(s, 2.7, 1.0, 2.0, 1.4, 0.05)
        s.box(-0.7, 0.3, 0, 1.4, 2.2, 0.1, POST, n=0, skip="z")
    s.gable(w, d, 3.0, 4.2, THATCH, 1.1, CHALK, "x", 0.5)
    if s.q < 2:  # (a second coat of straw over the top half: it was laid last autumn)
        s.gable(w * 1.02, d * 0.52, 5.35, 2.05, Tone(0xa48a5e, "bark", 0.95), 1.0, None, "x", 0.42)
    s.box(-w / 2 - 1.0, 7.25, -0.45, w + 2.0, 0.55, 0.9, Tone(0x6f8f3c, "turf", 0.95), b=0.12, n=(2, 1, 0)[s.q])
    if s.q < 2:
        for i in range(5):
            s.box(-w / 2 + 0.6 + i * 2.2, 7.5, -0.75, 0.22, 0.5, 1.5, POST, b=0.03, n=n_(s))
        for i in range(9):
            with s.at(w / 2 + 0.55, 0.3 + (i // 3) * 0.42, -1.4 + (i % 3) * 0.44):
                s.rod([(-0.4, 0, 0), (0.4, 0, 0)], 0.2, PALEW, seg=(8, 5)[s.q])
    s.lay(w + 2.6, d + 2.4, 7)


THINGS = {f.__name__: (f, True) for f in (*NEAR, blossom, blossomtall, gardenpine, bamboo, azalea, tearow, lampstone, lampost, lanternline, fishflag, mooncurve, parasol, punt, koi, millwheel, tubstack, mossrock, iris, woodpink, woodwhite, woodgreen, paddy, paddygreen, farmcot)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("blossom", THINGS)
