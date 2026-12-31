"""
The autumn hills (phase 41): maples in red, orange and gold, birches with yellow leaves, dark pines between them, fallen
leaves, pumpkins, corn stooks, a split-rail fence, a covered bridge; lamps, a handcart of apples.
blender -b -P models/autumn.py -- <raw out> [draft] [only=maplered,coveredbridge]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place  # noqa: E402
from autumn_town import *  # noqa: E402,F401,F403
from autumn_town import BARN, BLOCKS, BRASSA, CREAMA, FIELDS, IRONA, LAMPA, NEAR, OAK, SHINGR, coach, gable, steamer, wood  # noqa: E402
from flora import blade, rush  # noqa: E402
from green import P  # noqa: E402

RED = (0x8a1c14, 0xd8402a, 0xff8a4a)
AMBER = (0xb04a10, 0xf08a24, 0xffc85a)
GOLDL = (0xb87a14, 0xf2bc30, 0xffe67a)
from flora import copse  # noqa: E402


def maple(s, hue, H=6.4, R=2.6, turn=0.0):
    """A maple: a dark trunk, arms that go up and out, a broad crown, a few leaves lying under it."""
    bark = Tone(0x4f3a2e, "bark", 0.95)
    s.rod([(0, -0.1, 0), (0.12, H * 0.2, 0.05), (0, H * 0.42, 0)], 0.27, bark, seg=(10, 6, 4)[s.q], scale=[1.5, 0.95, 0.8])
    n = (10, 8, 5)[s.q]
    ends = [((0.05, H * 0.86, 0), 1.35), ((0, H * 0.62, 0), 1.3)]
    for i in range(n):
        a, u = i * 2.39996 + turn, (i + 0.5) / n
        r = R * (0.55 + 0.45 * math.sin(math.pi * (0.25 + 0.6 * u)))
        p = np.array([math.cos(a) * r, H * (0.42 + 0.46 * u), math.sin(a) * r])
        ends.append((p, (1.4 if s.q == 2 else 1.12) - 0.25 * u))
        s.rod([(0, H * (0.3 + 0.14 * u), 0), p * (0.5, 0.92, 0.5), p], 0.13, bark, seg=(6, 4, 3)[s.q], scale=[1.1, 0.7, 0.3])
    crown(s.m, s.q, ends, hue, (0.27, 0.36, 1)[s.q], (1.0, 1.35, 1)[s.q], 0.85)
    if s.q == 0:
        m = 60
        a, r = s.rng.random(m) * TAU, np.sqrt(s.rng.random(m)) * R * 1.25
        at = np.stack([np.cos(a) * r, 0 * a + 0.05, np.sin(a) * r], 1)
        d = np.stack([np.cos(a * 7), 0 * a + 0.12, np.sin(a * 7)], 1)
        c = np.array([(0.66, 0.1, 0.04), (0.86, 0.3, 0.04), (0.88, 0.55, 0.08)])[s.rng.integers(0, 3, m)]
        P.leaves(s.m, at, d, 0.3, c, long=1.3, fold=0.2, droop=0.1, soft=np.tile((0, 1.0, 0), (m, 1)))
    s.lay(R * 2.5, R * 2.5, H * 1.08)


def maplered(s):
    maple(s, RED)


def mapleamber(s):
    maple(s, AMBER, 7.2, 2.9, 1.0)


def maplegold(s):
    maple(s, GOLDL, 5.6, 2.3, 2.2)


def birchgold(s):
    """Three white stems of birch under small yellow leaves."""
    w = Tone(0xf4f0e6, "birch", 0.8)
    ends = []
    for i, (x, z, H, l) in enumerate(((0, 0, 7.4, 0.3), (0.55, 0.25, 6.2, 0.9), (-0.45, 0.3, 5.4, -0.8))):
        s.rod([(x, -0.1, z), (x + l * 0.35, H * 0.5, z), (x + l, H, z + 0.1)], 0.13, w, seg=(8, 5, 4)[s.q], scale=[1.25, 0.85, 0.3])
        for j in range((5, 4, 2)[s.q]):
            t = 0.46 + 0.13 * j
            a = j * 2.4 + i * 2
            ends.append((np.array([x + l * t + math.cos(a) * 0.55, H * t * 1.06, z + math.sin(a) * 0.55]), 0.72 - 0.05 * j if s.q < 2 else 0.95))
    crown(s.m, s.q, ends, GOLDL, (0.19, 0.28, 1)[s.q], (1.0, 1.3, 1)[s.q], 1.05)
    s.lay(3.6, 2.8, 7.9)


def darkpine(s):
    """A dark spruce, for the shade between the bright trees."""
    H = 8.6
    s.rod([(0, -0.1, 0), (0, H * 0.96, 0)], 0.2, Tone(0x4a3828, "bark", 0.95), seg=(8, 5, 4)[s.q], scale=[1.2, 0.2])
    rows = (12, 8, 4)[s.q]
    for i in range(rows):
        t = i / rows
        y, r = 1.0 + t * (H - 1.6), 2.0 * (1 - t) ** 0.85 + 0.16
        k = (13, 8, 6)[s.q]
        h = (H - 1.0) / rows * 1.7
        for j in range(k):
            a, b = (j + 0.5 * (i % 2)) / k * TAU, (j + 0.5 * (i % 2) + 1) / k * TAU
            m = (a + b) / 2
            tip = (math.cos(m) * r * 1.08, y - 0.18 * r, math.sin(m) * r * 1.08)
            A, B = (math.cos(a) * r * 0.72, y + h * 0.18, math.sin(a) * r * 0.72), (math.cos(b) * r * 0.72, y + h * 0.18, math.sin(b) * r * 0.72)
            top = (0, y + h, 0)
            c = Tone([0x2c5a3c, 0x356a44, 0x2a5236][(i + j) % 3], "pine", 0.9)
            s.quad(tip, A, top, top, c, under=Tone(0x1c3a28, "pine", 0.95))
            s.quad(B, tip, top, top, c, under=Tone(0x1c3a28, "pine", 0.95))
    s.lay(4.2, 4.2, 8.8)


def rustbush(s):
    """A low round bush gone red and gold, berries on it."""
    s.cyl(0, 0, 0, 0.13, 0.35, OAK, seg=5, n=0)
    crown(s.m, s.q, [((0, 0.42, 0), 0.62), ((0.5, 0.33, 0.12), 0.42), ((-0.4, 0.3, 0.2), 0.36)], (0x8a2c14, 0xe06a24, 0xf8b848), 0.18, (3.0, 2.8, 1.0)[s.q], 0.8)
    s.lay(1.9, 1.5, 1.0)


def leafpile(s):
    """A heap of fallen leaves, a rake in it."""
    n = (260, 90, 26)[s.q]
    a, q = s.rng.random(n) * TAU, np.sqrt(s.rng.random(n))
    h = 0.62 * (1 - q ** 1.7)
    at = np.stack([np.cos(a) * q * 1.05, h + 0.03, np.sin(a) * q * 0.9], 1)
    d = np.stack([np.cos(a * 5), 0.35 + 0 * a, np.sin(a * 5)], 1) + s.rng.normal(size=(n, 3)) * 0.2
    c = np.array([(0.62, 0.07, 0.03), (0.86, 0.26, 0.03), (0.88, 0.52, 0.07), (0.5, 0.2, 0.05)])[s.rng.integers(0, 4, n)]
    s.ball(0, 0.0, 0, 0.92, Tone(0x9a4a1c, "clean", 0.95), sx=1.08, sy=0.6, sz=0.95, seg=(14, 8, 6)[s.q], rings=(8, 5, 3)[s.q])
    P.leaves(s.m, at, d, (0.3, 0.45, 0.8)[s.q], c, long=1.3, fold=0.22, droop=0.15, soft=at * (1, 1, 1) + np.array([0, 0.5, 0]))
    s.rod([(0.5, 0.3, 0.4), (1.25, 1.75, 0.75)], 0.035, wood(0xc89a5a), seg=(6, 4, 3)[s.q])
    s.lay(2.7, 2.2, 1.8)


def pumpkin(s, x, z, r, c, y=0.0):
    k = (28, 16, 9)[s.q]
    prof = np.array([(0.02, 0.06), (0.55, 0.0), (0.95, 0.28), (1.0, 0.6), (0.78, 0.98), (0.3, 1.1), (0.03, 1.0)]) * r
    with s.at(x, y, z):
        s.lathe(None, Tone(c, "clean", 0.55), smooth=prof, seg=k, bump=(lambda yy, a: 0.07 * r * np.abs(np.cos(a * 5)) * np.clip(np.sin(np.clip(yy / (1.1 * r), 0, 1) * math.pi), 0, 1)) if s.q < 2 else None)
        s.rod([(0, r * 0.95, 0), (0.05 * r, r * 1.25, 0), (0.22 * r, r * 1.38, 0)], 0.09 * r, Tone(0x7a8a3a, "bark", 0.9), seg=(6, 4, 3)[s.q], scale=[1.4, 0.9, 0.7])


def pumpkins(s):
    """Pumpkins in three sizes round a stook of corn."""
    pumpkin(s, -0.55, 0.35, 0.52, 0xf0802a)
    pumpkin(s, 0.45, 0.5, 0.4, 0xf6a83a)
    pumpkin(s, 0.95, -0.05, 0.3, 0xe8d8b0)
    pumpkin(s, -1.15, 0.0, 0.3, 0xd85a20)
    rush(s, 60, 0.3, 2.0, (0.5, 0.34, 0.1), (0.86, 0.68, 0.28), 0.2, 11, 0.25)
    s.torus(0, 1.0, 0, 0.3, 0.05, Tone(0xc8352a, "canvas", 0.9), seg=(10, 6, 5)[s.q], tube=(5, 4, 3)[s.q])
    s.lay(3.0, 1.9, 2.1)


def handcart(s):
    """A handcart of apples with two wheels."""
    s.box(-0.8, 0.62, -0.5, 1.6, 0.42, 1.0, wood(0x3f6a4a), b=0.03, n=n_(s))
    for z in (-0.6, 0.6):
        with s.at(0, 0.46, z, rx=math.pi / 2):
            s.torus(0, 0, 0, 0.42, 0.045, wood(0xc8352a), seg=(18, 10, 7)[s.q], tube=(5, 4, 3)[s.q])
            s.cyl(0, -0.05, 0, 0.09, 0.1, IRONA, seg=(8, 5, 4)[s.q], n=0)
            for i in range(6):
                a = i / 6 * TAU
                s.rod([(0, 0, 0), (math.cos(a) * 0.4, 0, math.sin(a) * 0.4)], 0.028, wood(0xc8352a), seg=3, caps=False)
    for z in (-0.4, 0.4):
        s.rod([(-0.7, 0.75, z), (-1.6, 0.95, z)], 0.045, OAK, seg=(5, 3, 3)[s.q])
    s.rod([(0.7, 0.62, 0), (0.72, 0, 0)], 0.05, OAK, seg=(5, 3, 3)[s.q])
    for i in range((34, 16, 7)[s.q]):
        a, r = i * 2.4, math.sqrt((i + 0.4) / 34)
        s.ball(math.cos(a) * r * 0.66, 1.06 + 0.16 * (1 - r), math.sin(a) * r * 0.38, 0.13, Tone([0xc8302a, 0xd8482a, 0xe8b838][i % 3], "clean", 0.45), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(2.8, 1.4, 1.4)


def oldlamp(s):
    """An iron post with a four-sided lantern."""
    s.cyl(0, 0, 0, 0.17, 0.4, IRONA, top=0.09, seg=(10, 6, 5)[s.q], n=0)
    s.rod([(0, 0.35, 0), (0, 2.6, 0)], 0.055, IRONA, seg=(7, 4, 3)[s.q])
    s.box(-0.17, 2.6, -0.17, 0.34, 0.46, 0.34, LAMPA, n=0)
    for x in (-0.18, 0.18):
        for z in (-0.18, 0.18):
            s.rod([(x, 2.58, z), (x * 1.15, 3.08, z * 1.15)], 0.022, IRONA, seg=3, caps=False)
    s.lathe(None, IRONA, smooth=np.array([(0.32, 3.06), (0.18, 3.24), (0.03, 3.36)]), seg=(8, 5, 4)[s.q])
    s.ball(0, 3.4, 0, 0.05, BRASSA, seg=(6, 4, 3)[s.q], rings=(4, 3, 3)[s.q])
    s.lay(0.7, 0.7, 3.5)


def logbench(s):
    """A bench of a split log on two stumps, a rug on it."""
    for x in (-0.75, 0.75):
        s.cyl(x, 0, 0, 0.22, 0.4, Tone(0x7a5a40, "bark", 0.95), seg=(10, 6, 5)[s.q], n=0)
    s.box(-1.1, 0.4, -0.26, 2.2, 0.13, 0.52, wood(0xb8834a), b=0.03, n=n_(s))
    s.box(-0.65, 0.53, -0.28, 0.8, 0.05, 0.56, Tone(0xc8452c, "plaid", 0.95), n=0)
    s.lay(2.3, 0.7, 0.6)


def splitrail(s):
    """Four metres of split-rail fence."""
    for x in (-1.95, 1.95):
        s.box(x - 0.09, 0, -0.09, 0.18, 1.15, 0.18, OAK, n=0)
    s.box(-0.08, 0, -0.08, 0.16, 1.05, 0.16, OAK, n=0)
    for y, t in ((0.35, 0.03), (0.75, -0.03)):
        s.rod([(-2.05, y, 0.06), (0, y + t, 0.08), (2.05, y, 0.06)], 0.07, wood(0x9a7048), seg=(5, 4, 3)[s.q])
    s.lay(4.2, 0.35, 1.2)


def coveredbridge(s):
    """The covered bridge, thirteen metres (along x): a floor on two beams, crossed timbers for its sides, a long shingled roof."""
    s.box(-6.6, 0.12, -1.7, 13.2, 0.18, 3.4, wood(0xa87848), n=0)
    for z in (-1.75, 1.55):
        s.box(-6.6, -0.3, z, 13.2, 0.42, 0.2, OAK, n=0)
    n = (8, 8, 4)[s.q]
    for z in (-1.68, 1.68):
        for i in range(n + 1):
            x = -6.4 + 12.8 * i / n
            s.box(x - 0.09, 0.3, z - 0.09, 0.18, 2.7, 0.18, wood(0xa8482c), n=0)
            if i < n and s.q < 2:
                x1 = -6.4 + 12.8 * (i + 1) / n
                s.rod([(x, 0.45, z), (x1, 2.85, z)], 0.07, wood(0xa8482c), seg=4)
                s.rod([(x1, 0.45, z), (x, 2.85, z)], 0.07, wood(0xa8482c), seg=4)
        s.box(-6.5, 0.3, z - 0.07, 13.0, 0.85, 0.14, wood(0xa8482c), n=0)
        s.box(-6.5, 2.85, z - 0.11, 13.0, 0.24, 0.22, OAK, n=0)
    gable(s, 3.6, 13.0, 3.05, 1.9, SHINGR, wood(0xa8482c), over=0.35, ry=math.pi / 2)
    for x in (-6.2, 6.2):
        s.box(x - 0.7, -1.6, -2.0, 1.4, 1.7, 4.0, FIELDS, b=0.05, n=n_(s))
    s.lay(14, 4.6, 5.1)


def goose(s):
    """A wild goose flying south; nose to +x."""
    g, d = Tone(0x8a7a68, "clean", 0.8), Tone(0x2a2622, "clean", 0.7)
    s.ball(0, 0, 0, 0.27, g, sx=1.9, sy=0.8, sz=0.8, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.rod([(0.35, 0.04, 0), (0.75, 0.12, 0), (1.05, 0.14, 0)], 0.08, d, seg=(6, 4, 3)[s.q])
    s.ball(1.1, 0.15, 0, 0.11, d, sx=1.3, seg=(6, 4, 3)[s.q], rings=(5, 3, 3)[s.q])
    s.ball(-0.5, 0.02, 0, 0.14, Tone(0xf4f0e6, "clean", 0.8), sx=1.6, seg=(6, 4, 3)[s.q], rings=(4, 3, 3)[s.q])
    for sg in (-1, 1):
        for q, t in ((((0.26, 0.08, sg * 0.15), (0.3, 0.32, sg * 0.8), (-0.3, 0.28, sg * 0.8), (-0.34, 0.06, sg * 0.15)), g), (((0.3, 0.32, sg * 0.8), (-0.04, 0.27, sg * 1.6), (-0.2, 0.26, sg * 1.55), (-0.3, 0.28, sg * 0.8)), d)):
            s.quad(*(q if sg < 0 else q[::-1]), t, under=t)
    s.lay(2.2, 3.2, 0.6)


# The woods further off, a piece at a time (phase 46).
REDW = [(0x8e2a1c, 0xcc4a28, 0xf08a48), (0x9c3a1c, 0xdc6a2c, 0xf8a850), (0x7e2424, 0xb83c30, 0xe87a50)]
AMBERW = [(0xa8561a, 0xe08a2a, 0xfcc460), (0xb06c1c, 0xe8a434, 0xfcd878), (0x9c4a1c, 0xd4722a, 0xf4a850)]
GOLDW = [(0xb0861c, 0xe8bc3c, 0xfce88c), (0xa87c24, 0xd8a834, 0xf4d470), (0x7c8430, 0xaeb048, 0xdcd878)]
PINEW = [(0x24482e, 0x3a6a40, 0x6a9454), (0x2c5434, 0x4a7a48, 0x7ea45c)]


def woodred(s):
    """Maples, red and orange."""
    copse(s, REDW + AMBERW[:1], H=9.4, seed=4, leaf=0.7, dense=0.16)


def woodamber(s):
    """Beech and oak, amber, one of them still red."""
    copse(s, AMBERW + REDW[1:2], H=9, seed=7, leaf=0.7, dense=0.16)


def woodgold(s):
    """Birch and lime, gold, a dark pine among them."""
    copse(s, GOLDW + AMBERW[1:2] + PINEW[:1], H=9.8, bark=Tone(0xd8ccb8, "bark", 0.9), flat=0.95, seed=12, leaf=0.7, dense=0.16)


THINGS = {f.__name__: (f, True) for f in (*NEAR, maplered, mapleamber, maplegold, birchgold, darkpine, rustbush, leafpile, pumpkins, handcart, oldlamp, logbench, splitrail, coveredbridge, steamer, coach, goose, woodred, woodamber, woodgold)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("autumn", THINGS)
