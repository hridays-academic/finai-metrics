"""
The city under the sea (phase 41): houses shaped like shells, bells and bubbles, pearl and coral and old copper, round
windows that glow. Grown, it winds up into conches, jelly-bells and branching coral. A great ribbed dome of air stands over it.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from moon_town import geodesic, port
from places import crown  # noqa: F401

PEARL = Tone(0xf6f1ec, "clean", 0.35, 0.1)
PSHELL = Tone(0xffffff, "clean", 1.0)
NACRE = Tone(0xf0d9e6, "clean", 0.2, 0.3)
COPPER = Tone(0xc27a4a, "clean", 0.35, 0.85)
VERD = Tone(0x5fae9c, "clean", 0.55, 0.2)
CORALP = Tone(0xf07f78, "stone", 0.8)
SANDS = Tone(0xf0e2c0, "stone", 0.9)
SEAG = Tone(0x9fe8ec, "clean", 0.08, 0.1)
GLOWA = Tone(0x9ff4ff, "clean", 0.3, g=0.9)
GLOWP = Tone(0xffb8e0, "clean", 0.3, g=0.9)
NAVY = Tone(0x1f3f66, "clean", 0.4, 0.2)


def ridged(s, prof, tone, k=None, ribs=12, deep=0.06, twist=0.0):
    """A turned body with ridges down it, like a shell (twist: they wind round)."""
    k = k or (48, 24, 12)[s.q]
    f = (lambda y, a: deep * np.cos(a * ribs + y * twist)) if s.q < 2 else None
    s.lathe(None, tone, smooth=prof, seg=k, bump=f)


def arch_door(s, x, z, w=1.5, h=2.4, tone=NAVY, trim=COPPER):
    """A round-headed door standing a little out of a curved wall."""
    line = shape(x, 0, w + 0.5, h + 0.3, "round", s.q)
    s.m.slab(line, z - 1.2, 1.35, trim, b=0.04 if s.q == 0 else 0, r=0.0, n=1, bn=1)
    s.m.slab(shape(x, 0.04, w, h, "round", s.q), z + 0.15, 0.06, tone, b=0, r=0.0, n=1, bn=1)
    if s.q < 2:
        with s.at(x, h * 0.62, z + 0.24, rx=math.pi / 2):
            s.torus(0, 0, 0, 0.27, 0.05, trim, seg=12, tube=4)
            s.cyl(0, -0.04, 0, 0.25, 0.05, GLOWA, seg=12, n=0)
        s.ball(x, h + 0.62, z + 0.25, 0.15, GLOWA, seg=8, rings=5)
    s.box(x - w / 2 - 0.3, 0, z + 0.1, w + 0.6, 0.14, 0.9, SANDS, b=0.03, n=n_(s))


def ports(s, y, r, n, at=0.55, frame=COPPER, a0=0.0, skip=()):
    """Round windows in a ring; r says how far out the wall is there."""
    for i in range(n):
        if i in skip:
            continue
        a = a0 + i / n * TAU
        with s.at(math.sin(a) * r, y, math.cos(a) * r, ry=a):
            port(s, 0, 0, at, 0.1, frame)


def conchHouse(s):
    """A house like a sea snail: a great coil lying on the sand with its mouth for a porch, a smaller coil winding up behind."""
    n = (44, 22, 12)[s.q]
    t = np.linspace(0, 1, n)
    a = 0.1 + t * TAU * 1.75
    R = 3.0 * np.exp(-1.35 * t) + 0.15
    rr = 2.5 * np.exp(-1.25 * t)
    P = np.stack([np.sin(a) * R, rr * 0.86 + 3.3 * t ** 1.1, np.cos(a) * R - 0.6], 1)
    s.rod(P, 1.0, PSHELL, seg=(20, 11, 7)[s.q], scale=list(rr))
    if s.q < 2:
        for i in range(2, n - 3, 2 if s.q == 0 else 3):  # the growth lines
            d = P[i + 1] - P[i - 1]
            d /= np.linalg.norm(d)
            u = np.cross(d, [0, 1, 0])
            u /= np.linalg.norm(u)
            v = np.cross(u, d)
            b = np.linspace(0, TAU, 17 if s.q == 0 else 9)
            s.rod([P[i] + (u * math.cos(q) + v * math.sin(q)) * rr[i] * 1.0 for q in b], 0.06 + 0.03 * (i % 4 == 0), CORALP if i % 4 == 0 else NACRE, seg=4)
    with s.at(float(P[0][0]), 0, float(P[0][2]) + 0.2):
        with s.at(0, 2.1, 0.4, rx=math.pi / 2):
            s.torus(0, 0, 0, 2.3, 0.34, CORALP, seg=(28, 14, 9)[s.q], tube=(8, 5, 3)[s.q])
        s.m.slab([(math.cos(q) * 2.2, 2.1 + math.sin(q) * 2.2) for q in np.linspace(0, TAU, (25, 13, 9)[s.q])[:-1]], 0.1, 0.12, Tone(0x3f5f86, "clean", 0.3), b=0, r=0.0, n=1, bn=1)
        arch_door(s, 0, 0.3, 1.4, 2.4)
        for x in (-1.35, 1.35):
            with s.at(x, 2.2, 0.25):
                port(s, 0, 0, 0.42, 0.02)
    for q, y, r in ((2.0, 2.6, 3.9), (3.0, 3.0, 3.6), (4.4, 2.4, 3.6)):
        with s.at(math.sin(q) * r * 0.98, y * 0.75, math.cos(q) * r - 0.6, ry=q):
            port(s, 0, 0, 0.5, 0.5)
    s.lay(11.4, 11.0, 6.6)


def bellHouse(s):
    """An old diving bell of copper plates, portholes round it, a hoist ring on top, a rope rail and lamps."""
    s.cyl(0, 0, 0, 3.9, 0.4, SANDS, seg=(26, 14, 9)[s.q], n=n_(s))
    y = np.array([0.4, 1.4, 2.8, 4.2, 5.3, 6.1, 6.5])
    r = np.array([3.5, 3.4, 3.2, 2.75, 2.05, 1.1, 0.02])
    s.lathe(None, COPPER, smooth=np.stack([r, y], 1), seg=(32, 16, 10)[s.q])
    for yy, rr in ((0.6, 3.54), (2.5, 3.3), (4.3, 2.75)):
        s.torus(0, yy, 0, rr, 0.13, VERD, seg=(32, 16, 10)[s.q], tube=(5, 4, 3)[s.q])
        if s.q == 0:
            for i in range(28):
                a = i / 28 * TAU
                s.ball(math.sin(a) * (rr + 0.1), yy, math.cos(a) * (rr + 0.1), 0.075, BRASSY, seg=5, rings=3)
    for i in range(8 if s.q < 2 else 0):
        a = (i + 0.5) / 8 * TAU
        s.rod([(math.sin(a) * q * 1.012, w, math.cos(a) * q * 1.012) for q, w in zip(r[:-1], y[:-1])], 0.07, VERD, seg=4)
    arch_door(s, 0, 3.45, 1.4, 2.3, NAVY, BRASSY)
    ports(s, 3.3, 3.05, 8, 0.5, BRASSY, skip=(0,))
    ports(s, 1.7, 3.35, 8, 0.45, BRASSY, a0=TAU / 16, skip=())
    s.cyl(0, 6.3, 0, 0.5, 0.5, BRASSY, seg=(12, 8, 5)[s.q], n=n_(s))
    with s.at(0, 7.2, 0, rx=math.pi / 2):
        s.torus(0, 0, 0, 0.5, 0.13, BRASSY, seg=(16, 9, 6)[s.q], tube=5)
    s.rod([(2.4, 4.9, 0.6), (3.4, 5.4, 0.8), (3.6, 4.6, 0.8), (3.7, 0.2, 0.9)], 0.13, VERD, seg=(7, 4, 3)[s.q])
    s.lay(8.8, 9.4, 7.8)


def bubbleHouse(s):
    """Three glass bubbles joined like froth, rooms and green plants inside them, white rims where they meet."""
    for i, (x, y, z, r) in enumerate(((0, 2.6, 0, 3.1), (3.5, 1.7, 1.1, 2.0), (-3.2, 1.5, 1.2, 1.8), (0.9, 5.6, -0.7, 1.7))):
        with s.at(x, 0, z):
            geodesic(s, r, max(0.25, y - r * 0.55), 1.35 if i == 3 else 1.42, (13, 10, 9, 9)[i], PEARL, 0.06, 5)
            f = max(0.25, y - r * 0.55)
            s.cyl(0, max(0.0, f - 0.25), 0, r * 1.02, 0.4, PEARL, seg=(24, 13, 8)[s.q], n=n_(s))
            if i == 0:  # a floor of rooms inside, a stair of light
                s.cyl(0, f + 2.1, 0, r * 0.74, 0.16, NACRE, seg=(20, 11, 7)[s.q], n=0)
                for q in range(5):
                    a = q / 5 * TAU + 0.6
                    s.box(math.sin(a) * 1.4 - 0.4, f + 0.15, math.cos(a) * 1.4 - 0.4, 0.8, 0.8, 0.8, [CORALP, VERD, BRASSY][q % 3], b=0.08, n=n_(s))
                s.ball(0, f + 3.0, 0, 0.42, GLOWA, seg=(10, 7, 5)[s.q], rings=6)
            else:
                for q in range((6, 4, 3)[s.q]):
                    a, w = q * 2.4, r * 0.55 * math.sqrt((q + 0.5) / 6)
                    s.ball(math.cos(a) * w, f + 0.5, math.sin(a) * w, 0.5, LEAFY.but(c=[0x4f9a5c, 0x7fd06a, 0xf5a7bd][q % 3]), seg=7, rings=5)
    s.lathe([(0.9, 3.9), (0.8, 5.0)], PEARL, r=0.02, n=1, seg=(12, 8, 5)[s.q])
    with s.at(0, 0, 2.5):
        arch_door(s, 0, 0.6, 1.4, 2.3, NAVY, PEARL)
    s.lay(11.6, 8.4, 8.2)


def clamShop(s):
    """A shop under an open clam: two ridged halves held apart, a pearl of light between them, counters under the lip."""
    k = (30, 16, 9)[s.q]
    m = (8, 5, 3)[s.q]
    for up in (0, 1):
        def f(u, v, up=up):
            a = (u - 0.5) * 2.5
            r = 5.0 * v * (0.93 + 0.05 * np.cos(u * TAU * 9) * v)
            x = np.sin(a) * r
            z = np.cos(a) * r - 2.6
            bow = 1.35 * np.sin(np.clip(v, 0, 1) * math.pi * 0.72)
            y = (3.5 + 0.62 * r * 0.55 + bow * 0.9) if up else (0.75 - bow * 0.35 + 0.04 * r)
            return np.stack([x, y, z], -1)
        s.sheet(lambda u, v: f(1 - u, v), k, m, PSHELL if up else CORALP)
        s.sheet(lambda u, v: f(u, v) - np.array([0, 0.16, 0]), k, m, NACRE if up else CORALP)
        s.sheet(lambda u, v: f(u, 0 * v + 1) - np.stack([0 * u, 0.16 * (1 - v), 0 * u], -1), k, 1, CORALP)
    s.lathe([(0.0, 0), (3.4, 0), (3.2, 0.72)], SANDS, r=0.03, n=1, seg=(24, 13, 8)[s.q])
    storey(s, 5.6, 3.0, 0.6, 3.9, PSHELL, {"f": [shop(x, 0.7, 2.2, 2.7, "round", seed=80 + i, roll=False) for i, x in enumerate((-1.4, 1.4))]}, cz=-1.0, trim=COPPER, deep=0.3)
    s.ball(0, 4.7, 1.0, 0.62, Tone(0xfff4e8, "clean", 0.15, 0.2, g=0.6), seg=(14, 9, 6)[s.q], rings=(9, 6, 4)[s.q])
    s.rod([(0, 3.8, -1.0), (0, 4.4, 0.4), (0, 4.4, 1.0)], 0.12, COPPER, seg=(6, 4, 3)[s.q])
    for x in (-2.9, 2.9):
        s.rod([(x, 0.5, 0.6), (x * 1.05, 4.0, 0.7)], 0.13, COPPER, seg=(7, 4, 3)[s.q])
    if s.q < 2:
        for i, x in enumerate((-2.6, -0.9, 0.9, 2.6)):
            s.cbox(x, 0.0, 2.6, 1.3, 0.72, 0.8, PEARL, b=0.05, n=n_(s))
            for q in range(4):
                s.ball(x - 0.4 + q * 0.27, 0.85, 2.6, 0.16, Tone([0xf5a7bd, 0xfff4e8, 0x9fe8ec, 0xf4c25a][(i + q) % 4], "clean", 0.3), seg=6, rings=4)
    s.lay(10.6, 8.2, 7.0)


def urchinHouse(s):
    """A round house with a coat of blunt spines, purple and rose, a ring of windows, a lamp on each spine's end by the door."""
    y0, r = 2.7, 3.2
    v = np.linspace(-0.95, math.pi / 2, (12, 7, 5)[s.q])
    s.lathe(None, PSHELL, smooth=np.stack([np.maximum(0.01, r * np.cos(v)), y0 + r * 0.9 * np.sin(v)], 1), seg=(30, 16, 9)[s.q])
    s.cyl(0, 0, 0, 2.4, 0.5, SANDS, seg=(24, 13, 8)[s.q], n=n_(s))
    n = (46, 26, 14)[s.q]
    for i in range(n):
        u = 1 - (i + 0.5) / n * 1.25
        a = i * 2.39996
        q = math.sqrt(max(0, 1 - u * u))
        d = np.array([math.cos(a) * q, u, math.sin(a) * q])
        if d[2] > 0.72 and d[1] < 0.35:
            continue
        p = np.array([0, y0, 0]) + d * (r - 0.1, r * 0.9, r - 0.1)
        s.rod([p, p + d * (1.0 if i % 3 else 1.35)], 0.2, [CORALP, Tone(0x8a5ab8, "clean", 0.5)][i % 2], seg=(7, 4, 3)[s.q], scale=[1, 0.45])
    ports(s, 2.7, 3.12, 10, 0.44, COPPER, a0=TAU / 20)
    arch_door(s, 0, 2.95, 1.4, 2.2)
    s.lay(9.4, 9.0, 7.2)


def tunnelHouse(s):
    """A walk of glass: a long arched tunnel with rooms at both ends, plants and a moving floor light inside."""
    k = (13, 8, 6)[s.q]
    a = np.linspace(0, math.pi, k)
    L, r = 7.0, 1.7
    s.box(-L / 2, 0, -r, L, 0.5, 2 * r, PEARL, b=0.05, n=n_(s), skip="y")
    for i in range((8, 6, 4)[s.q]):
        x = -L / 2 + i * L / ((8, 6, 4)[s.q] - 1)
        s.rod([(x, 0.5 + math.sin(v) * r * 1.25, math.cos(v) * r) for v in a], 0.09, PEARL, seg=(6, 4, 3)[s.q])
    for v in a[1:-1:2]:
        s.rod([(-L / 2, 0.5 + math.sin(v) * r * 1.25, math.cos(v) * r), (L / 2, 0.5 + math.sin(v) * r * 1.25, math.cos(v) * r)], 0.05, PEARL, seg=(4, 3, 3)[s.q])
    for i in range((9, 6, 4)[s.q]):
        s.ball(-L / 2 + 0.5 + i * (L - 1) / ((9, 6, 4)[s.q] - 1), 0.85, -0.8, 0.45, LEAFY.but(c=[0x4f9a5c, 0x7fd06a, 0xe8577a][i % 3]), seg=7, rings=5)
    s.box(-L / 2, 0.52, 0.3, L, 0.05, 0.5, GLOWA, n=0)
    for sg, R in ((-1, 2.7), (1, 2.3)):
        with s.at(sg * (L / 2 + R * 0.75), 0, 0):
            s.cyl(0, 0, 0, R, 2.9, PSHELL, seg=(26, 14, 8)[s.q], n=n_(s), b=0.1)
            v = np.linspace(0, math.pi / 2, (7, 5, 3)[s.q])
            s.lathe(None, VERD, smooth=np.stack([(R + 0.25) * np.cos(v), 2.85 + R * 0.8 * np.sin(v)], 1), seg=(26, 14, 8)[s.q])
            s.torus(0, 2.88, 0, R + 0.2, 0.14, COPPER, seg=(26, 14, 8)[s.q], tube=(5, 4, 3)[s.q])
            ports(s, 1.75, R - 0.04, 6, 0.48, COPPER, skip=(0,) if sg < 0 else ())
            s.ball(0, 2.95 + R * 0.8, 0, 0.26, GLOWP, seg=(9, 6, 4)[s.q], rings=5)
            if sg < 0:
                arch_door(s, 0, R - 0.12, 1.3, 2.2)
    s.lay(16, 6.6, 5.6)


def subDock(s):
    """A small submarine in its cradle under a ribbed half shell, tanks beside it, a propeller to mend."""
    k = (12, 8, 5)[s.q]
    a = np.linspace(0.06, math.pi * 0.62, k)
    for i in range((7, 5, 3)[s.q]):
        x = -4.2 + i * 8.4 / ((7, 5, 3)[s.q] - 1)
        s.rod([(x, 0.2 + math.sin(v) * 4.6, -3.0 + (1 - math.cos(v)) * 2.9) for v in a], 0.17, PEARL, seg=(6, 4, 3)[s.q])
    f = lambda u, v: np.stack([-4.2 + 8.4 * u, 0.2 + np.sin(0.06 + v * math.pi * 0.56) * 4.65, -3.0 + (1 - np.cos(0.06 + v * math.pi * 0.56)) * 2.92], -1)
    s.sheet(lambda u, v: f(1 - u, v) + 0.0, 2, k, PSHELL)
    s.sheet(lambda u, v: f(u, v) - np.array([0, 0.08, 0]), 2, k, NACRE)
    with s.at(0.2, 1.75, 0.4):
        minisub(s, Tone(0xf4b52e, "clean", 0.35))
    for x in (-1.6, 1.9):
        s.box(x - 0.2, 0, -0.7, 0.4, 0.75, 2.2, NAVY, b=0.04, n=n_(s))
    for i, x in enumerate((-4.9, -6.0)):
        s.cyl(x, 0, 1.0 - i * 0.6, 0.5, 2.2, [COPPER, VERD][i], seg=(14, 8, 5)[s.q], n=n_(s))
        s.ball(x, 2.2, 1.0 - i * 0.6, 0.5, [COPPER, VERD][i], sy=0.6, seg=(12, 8, 5)[s.q], rings=5)
    s.lay(13.2, 8.4, 5.6)


def minisub(s, tone):
    """A round-nosed submarine, nose to +x; y 0 its middle."""
    x = np.linspace(-1, 1, (15, 9, 6)[s.q])
    r = 1.05 * np.maximum(0.02, 1 - np.abs(x) ** 2.6) ** 0.5
    s.rod(np.stack([x * 2.6, 0 * x, 0 * x], 1), 1.0, tone, seg=(20, 11, 7)[s.q], scale=list(r))
    s.cyl(-0.2, 0.85, 0, 0.62, 0.75, tone, seg=(16, 9, 6)[s.q], n=n_(s))
    s.torus(-0.2, 1.6, 0, 0.6, 0.09, COPPER, seg=(16, 9, 6)[s.q], tube=4)
    s.rod([(-0.2, 1.5, 0), (-0.2, 2.2, 0), (0.25, 2.2, 0)], 0.07, COPPER, seg=(5, 3, 3)[s.q])
    for q in (0, math.pi):
        with s.at(0, 0, 0, ry=q):
            for i in range(3):
                port(s, -1.1 + i * 1.1, 0.12, 0.33, 1.0 if i == 1 else 0.93, COPPER)
    with s.at(2.25, 0.05, 0, ry=math.pi / 2):
        port(s, 0, 0, 0.55, 0.12, COPPER)
    for q in range(4):
        with s.at(-2.75, 0, 0, rx=q * math.pi / 2 + 0.4):
            s.box(-0.06, 0.1, -0.2, 0.12, 0.75, 0.4, COPPER, b=0.03, n=n_(s))
    for z in (-1, 1):
        s.box(-2.3, -0.06, z * 0.95 - 0.35, 0.8, 0.12, 0.7, tone, b=0.03, n=n_(s))


def kelpFarm(s):
    """Tall glass cylinders with kelp growing in green light, pipes along their feet, a white hut at the end."""
    s.box(-5.6, 0, -2.4, 11.2, 0.4, 4.8, PEARL, b=0.06, n=n_(s), skip="y")
    for i in range(4):
        x = -4.3 + i * 2.35
        h = 5.4 + 0.7 * (i % 2)
        for y in (0.4, h * 0.5, h):
            s.torus(x, y, 0, 0.98, 0.11, COPPER, seg=(20, 11, 7)[s.q], tube=(5, 4, 3)[s.q])
        for q in range((8, 6, 4)[s.q]):
            a = q / (8, 6, 4)[s.q] * TAU
            s.rod([(x + math.cos(a) * 0.98, 0.4, math.sin(a) * 0.98), (x + math.cos(a) * 0.98, h, math.sin(a) * 0.98)], 0.035, SEAG, seg=3)
        v = np.linspace(0, math.pi / 2, (6, 4, 3)[s.q])
        with s.at(x, 0, 0):
            s.lathe(None, VERD, smooth=np.stack([1.05 * np.cos(v), h + 0.6 * np.sin(v)], 1), seg=(16, 9, 6)[s.q])
            for q in range((5, 3, 2)[s.q]):
                a = q * 2.4
                ribbon(s, math.cos(a) * 0.4, 0.4, math.sin(a) * 0.4, h - 1.0 - 0.4 * (q % 3), 0.34, a, (0x2f7a3c, 0x8fd05a))
            s.cyl(0, 0.4, 0, 0.3, 0.12, GLOWA, seg=8, n=0)
    with s.at(4.6, 0.4, 0):
        s.cyl(0, 0, 0, 1.6, 2.7, PSHELL, seg=(22, 12, 8)[s.q], n=n_(s), b=0.1)
        v = np.linspace(0, math.pi / 2, (6, 4, 3)[s.q])
        s.lathe(None, CORALP, smooth=np.stack([1.85 * np.cos(v), 2.65 + 1.3 * np.sin(v)], 1), seg=(22, 12, 8)[s.q])
        arch_door(s, 0, 1.5, 1.2, 2.0)
        ports(s, 1.6, 1.58, 4, 0.4, COPPER, skip=(0,))
    s.lay(12.4, 6.4, 7.2)


def ribbon(s, x, y, z, h, w, a, hue, lean=0.3):
    """A blade of kelp with a wavy edge."""
    n = (12, 7, 4)[s.q]
    d, l = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])

    def f(u, v):
        k = v
        side = (u - 0.5) * w * np.sin(np.clip(k * 0.9 + 0.1, 0, 1) * math.pi) ** 0.5
        mid = lean * k ** 1.5 + 0.3 * k ** 0.5 * np.sin(k * 6 + a)
        return np.array([x, y, z]) + d * side[..., None] + l * (mid + 0.08 * np.sin(k * 16 + u * 3))[..., None] + np.stack([0 * k, h * k, 0 * k], -1)
    # (One sheet: leaves are drawn from both sides, and two in the same place would fight.)
    s.sheet(f, 2 if s.q == 0 else 1, n, Tone(hue[int(abs(x * 97 + z * 57)) % 2], "clean", 0.6, skin="leaf"))


def lanternInn(s):
    """An inn like an anglerfish's lamp: a round belly with a wide lit mouth for its front, a glowing lure over the door."""
    y0, r = 2.6, 3.6
    v = np.linspace(-0.8, math.pi / 2, (12, 7, 5)[s.q])
    with s.at(0, 0, 0, ry=0):
        s.lathe(None, PSHELL, smooth=np.stack([np.maximum(0.01, r * np.cos(v)), y0 + r * 0.95 * np.sin(v)], 1), seg=(32, 17, 10)[s.q])
    with s.at(0, 0, 2.0):
        s.m.slab(shape(0, 0.3, 5.0, 3.4, "low", s.q), 0.2, 1.1, CORALP, b=0.06 if s.q == 0 else 0, r=0.0, n=1, bn=1)
        s.pane(-1.2, 0.8, 1.9, 2.1, 1.34, "shop")
        s.pane(1.2, 0.8, 1.9, 2.1, 1.34, "shop")
        for i in range(8 if s.q < 2 else 0):  # soft round teeth: an awning of shells
            s.ball(-2.0 + i * 0.57, 3.1, 1.45, 0.3, PEARL, sz=0.6, seg=8, rings=5)
        s.rod([(0, 3.4, 0.3), (0, 5.4, 1.6), (0, 5.6, 2.8), (0, 4.8, 3.3)], 0.13, VERD, seg=(7, 4, 3)[s.q])
        s.ball(0, 4.4, 3.35, 0.5, GLOWA, seg=(12, 8, 5)[s.q], rings=7)
    for q in (-1, 1):
        with s.at(q * 2.6, 4.4, 1.9, ry=q * 0.95, rx=-0.45):
            port(s, 0, 0, 0.66, 0.2, BRASSY)
        f = lambda u, v, q=q: np.stack([q * (3.3 + 1.7 * v), 2.6 + (u - 0.5) * 2.6 * (0.3 + 0.7 * v) + 0.2 * np.sin(u * 14) * v, -0.6 - 0.9 * v], -1)
        s.sheet(f, (8, 4, 2)[s.q], 3, CORALP)
        s.sheet(lambda u, v: f(1 - u, v), (8, 4, 2)[s.q], 3, CORALP)
    f = lambda u, v: np.stack([0 * u, 5.4 + 1.6 * v * np.sin(u * math.pi) + 0.0, 1.0 - 4.4 * u], -1)
    s.sheet(f, (9, 5, 3)[s.q], 2, VERD)
    s.sheet(lambda u, v: f(1 - u, v), (9, 5, 3)[s.q], 2, VERD)
    s.cyl(0, 0, 0, 3.0, 0.4, SANDS, seg=(24, 13, 8)[s.q], n=n_(s))
    s.lay(10.6, 9.4, 7.4)


# ---------- The deep city ----------

def barnacleFlats(s):
    """Homes like barnacles: round white cups of three sizes standing on one another, a lit room in every mouth."""
    s.box(-7.4, 0, -4.4, 14.8, 0.6, 8.8, SANDS, b=0.06, n=n_(s), skip="y")
    for j in range(4):
        for i in range(5 - (j % 2)):
            r = 1.75 - 0.12 * j
            x = (i - (4 - (j % 2)) / 2) * 2.95
            y = 0.6 + 2.0 + j * 3.5
            for ry in (0, math.pi):
                with s.at(x if ry == 0 else x, y, 0, ry=ry):
                    with s.at(0, 0, 0.4, rx=math.pi / 2):
                        L = 3.0 + 0.5 * ((i * 2 + j) % 3)
                        s.lathe(None, PSHELL, smooth=[(r * 1.12, -0.4), (r * 1.08, L * 0.4), (r * 0.92, L * 0.8), (r * 0.78, L)], seg=(22, 12, 8)[s.q], bump=(lambda yy, a: 0.05 * np.cos(a * 9)) if s.q == 0 else None)
                        s.torus(0, L, 0, r * 0.76, 0.16, CORALP if (i + j) % 3 else COPPER, seg=(22, 12, 8)[s.q], tube=(5, 4, 3)[s.q])
                    port(s, 0, 0, r * 0.72, 0.4 + L - 0.18, PEARL)
    s.box(-6.4, 0.6, -2.4, 12.8, 14.4, 4.8, NACRE, b=0.1, n=n_(s))
    for i in range(5):
        geodesic_at(s, -5.0 + i * 2.5, 15.0, 0, 1.0 if i % 2 else 1.3)
    s.lay(16, 9.4, 17)


def geodesic_at(s, x, y, z, r):
    q = s.q
    s.q = max(1, q)
    with s.at(x, 0, z):
        geodesic(s, r, y, 1.0, 8, PEARL, 0.05, 3)
        s.ball(0, y + r * 0.35, 0, r * 0.55, LEAFY.but(c=0x6fc06a), seg=7, rings=5)
    s.q = q


def waveFlats(s):
    """Flats in soft waves: pearl floors that swell in and out, sea glass between, corals on the ledges."""
    k = (24, 14, 7)[s.q]
    n, fh = 5, 3.2

    def at(j, o=0.0):
        a = np.arange(k) / k * TAU
        r = 1 + 0.08 * np.sin(a * 5 + j * 1.1)
        return np.stack([np.sin(a) * (7.0 + o) * r * np.maximum(0.3, np.abs(np.sin(a))) ** -0.12, np.cos(a) * (4.0 + o) * r], 1)
    loft(s, lambda j: at(0), 0.3, n, fh)
    for j in range(n + 1):
        plate(s, at(j, 0.7), 0.3 + j * fh - 0.25, 0.5, PSHELL, 0.12)
        if 0 < j < n and s.q < 2:
            p = at(j, 0.45)
            for i in range(0, k, 4):
                s.ball(p[i][0], 0.3 + j * fh + 0.45, p[i][1], 0.36, [CORALP, VERD, Tone(0xf4c25a, "turf", 0.9)][(i // 4 + j) % 3], seg=7, rings=5)
    s.lay(16.4, 10.4, 17)


def oysterHall(s):
    """The hall of pearls: one vast ridged half shell for a roof, open at the front, a pearl of light in it, steps of stone."""
    k = (48, 26, 13)[s.q]
    m = (10, 6, 4)[s.q]
    s.lathe([(0, 0), (13.4, 0), (13.4, 0.5), (12.4, 0.5), (12.4, 1.0), (0, 1.0)], SANDS, r=0.03, n=1, seg=(36, 20, 11)[s.q])

    def f(u, v):
        a = (u - 0.5) * 3.0
        r = 13.0 * v * (0.94 + 0.05 * np.abs(np.cos(u * math.pi * 11)))
        h = 1.2 + 12.6 * np.sin(v * math.pi * 0.5) ** 0.9 * np.cos((u - 0.5) * 2.1)
        return np.stack([np.sin(a) * r, h, -6.0 + np.cos(a) * r * 0.62], -1)
    s.sheet(lambda u, v: f(1 - u, v), k, m, PSHELL)
    s.sheet(lambda u, v: f(u, v) - np.array([0, 0.35, 0]), k, m, NACRE)
    s.sheet(lambda u, v: f(u, 0 * v + 1) - np.stack([0 * u, 0.35 * (1 - v), 0 * u], -1), k, 1, CORALP)
    for i in range(9):
        a = (i / 8 - 0.5) * 2.7
        s.rod([(math.sin(a) * 11.0, 0.9, -5.6 + math.cos(a) * 11.0 * 0.62), (math.sin(a) * 11.6, 1.2 + 11.6 * math.cos(a * 0.7), -5.8 + math.cos(a) * 11.6 * 0.62)], 0.28, COPPER, seg=(7, 4, 3)[s.q])
    for i in range(7):
        a = (i / 6 - 0.5) * 2.2
        with s.at(math.sin(a) * 8.0, 1.0, -6.2 + math.cos(a) * 5.4, ry=a):
            s.pane(0, 0, 2.7, 4.6, 0, "shop")
            for x in (-1.4, 1.4):
                s.box(x - 0.1, 0, -0.1, 0.2, 4.8, 0.25, COPPER, n=0)
            s.box(-1.5, 4.6, -0.1, 3.0, 0.3, 0.4, COPPER, n=0)
    s.ball(0, 7.4, -1.6, 1.8, Tone(0xfff4ec, "clean", 0.12, 0.2, g=0.55), seg=(24, 14, 8)[s.q], rings=(16, 9, 6)[s.q])
    s.rod([(0, 12.6, -2.2), (0, 9.0, -1.6)], 0.12, COPPER, seg=5)
    s.lay(27, 18, 15)


def conchTower(s):
    """A long sea shell standing on its mouth: a band of windows winds round it all the way up to its point."""
    n = (150, 80, 40)[s.q]
    t = np.linspace(0, 1, n)
    turns = 8.0
    a = t * TAU * turns
    R = 3.7 * (1 - t) ** 0.8
    rr = np.maximum(0.25, 3.4 * (1 - t) ** 0.78 + 0.1)
    y = 3.0 + 78 * (1 - (1 - t) ** 1.35)
    P = np.stack([np.sin(a) * R, y, np.cos(a) * R], 1)
    s.rod(P, 1.0, PSHELL, seg=(14, 9, 6)[s.q], scale=list(rr))
    # The windows: small lit rooms along the outside of the coil.
    m = (120, 64, 40)[s.q]
    for i in range(m):
        u = (i + 0.5) / m * 0.93
        b = u * TAU * turns
        r = np.interp(u, t, R) + np.interp(u, t, rr)
        yy = float(np.interp(u, t, y))
        w = 1.9 * (1 - u) + 0.5
        with s.at(math.sin(b) * (r + 0.0), yy, math.cos(b) * (r + 0.0), ry=b):
            s.pane(0, -w * 0.45, w, w * 0.95, 0.06, "room")
    s.rod(P + np.stack([np.sin(a) * rr * 0.86, rr * 0.62, np.cos(a) * rr * 0.86], 1), 0.24, CORALP, seg=(5, 4, 3)[s.q], scale=list(np.maximum(0.3, (1 - t))))
    foot(s, 13, 3.4, PEARL, 4)
    s.ball(0, 82, 0, 0.7, GLOWP, seg=8, rings=5)
    s.lay(16, 16, 83)


def jellyTower(s):
    """A glass bell high up on a slim stem of rooms, with long lit strands hanging from its rim."""
    n, fh, k = 19, 3.2, (20, 13, 8)[s.q]
    foot(s, 9, 4.2, PEARL, 3)
    R = lambda j: 3.5 - 1.0 * math.sin(j / n * math.pi)
    loft(s, lambda j: ring(k, R(j)), 4.2, n, fh)
    ribs(s, lambda j: ring(k, R(j)), 4.2, n, fh, range(0, k, 2), PSHELL, 0.16, 0.06)
    for j in range(0, n, (2, 4, 6)[s.q]):
        plate(s, ring(k, R(j)), 4.2 + j * fh - 0.1, 0.24, NACRE, 0.2)
    H = 4.2 + n * fh
    v = np.linspace(-0.25, math.pi / 2, (12, 7, 5)[s.q])
    kk = (40, 22, 12)[s.q]
    s.lathe(None, CURTAIN, smooth=np.stack([9.6 * np.maximum(0.001, np.cos(v)) ** 0.8, H + 9.0 * np.sin(v)], 1), seg=kk)
    for i in range(12 if s.q < 2 else 6):
        a = i / (12 if s.q < 2 else 6) * TAU
        s.rod([(math.sin(a) * 9.7 * max(0.001, math.cos(b)) ** 0.8, H + 9.1 * math.sin(b), math.cos(a) * 9.7 * max(0.001, math.cos(b)) ** 0.8) for b in v[:-1]], 0.2, PSHELL, seg=(5, 4, 3)[s.q])
    s.torus(0, H - 2.0, 0, 9.4, 0.55, Tone(0xf5a7d0, "clean", 0.3, g=0.5), seg=kk, tube=(6, 4, 3)[s.q])
    for i in range((22, 14, 8)[s.q]):
        a = i / (22, 14, 8)[s.q] * TAU
        L = 20 + 12 * ((i * 0.618) % 1)
        s.rod([(math.sin(a + 0.16 * math.sin(q * 3 + i)) * (9.2 - 2.2 * q), H - 2.2 - L * q, math.cos(a + 0.16 * math.sin(q * 3 + i)) * (9.2 - 2.2 * q)) for q in np.linspace(0, 1, (8, 5, 3)[s.q])], 0.2, [GLOWP, GLOWA, NACRE][i % 3], seg=(4, 3, 3)[s.q], scale=[1, 0.4])
    s.ball(0, H + 9.6, 0, 0.8, GLOWA, seg=8, rings=5)
    s.lay(20, 20, H + 11)


def coralTower(s):
    """A branching coral of towers: one thick trunk of rooms that splits into five, each capped with a glass bud."""
    fh, k = 3.2, (14, 10, 7)[s.q]
    foot(s, 11, 4.0, CORALP, 4)

    def limb(base, top, r0, r1, n):
        base, top = np.array(base, float), np.array(top, float)
        at = lambda j: ring(k, r0 + (r1 - r0) * j / n) + (base + (top - base) * (j / n) ** 1.3)[[0, 2]]
        y0 = base[1]
        loft(s, at, y0, n, (top[1] - y0) / n)
        ribs(s, at, y0, n, (top[1] - y0) / n, range(0, k, 2), PSHELL, 0.2, 0.08)
        for j in range(0, n + 1, (2, 3, 5)[s.q]):
            plate(s, at(j), y0 + j * (top[1] - y0) / n - 0.12, 0.28, CORALP, 0.22)
        v = np.linspace(0, math.pi / 2, (7, 5, 3)[s.q])
        with s.at(float(top[0]), float(top[1]), float(top[2])):
            s.lathe(None, SEAG, smooth=np.stack([r1 * 1.15 * np.cos(v) ** 0.8, 0.2 + r1 * 1.7 * np.sin(v)], 1), seg=(18, 10, 7)[s.q])
            s.ball(0, r1 * 1.9 + 0.2, 0, 0.4, GLOWP, seg=7, rings=4)
    limb((0, 4.0, 0), (0, 80, 0), 5.0, 2.2, 23)
    limb((1.5, 27, 0.8), (8.0, 62, 2.0), 2.7, 1.8, 11)
    limb((-1.4, 33, 0.6), (-7.4, 70, 1.4), 2.6, 1.7, 11)
    limb((0.2, 40, -1.4), (1.6, 66, -7.0), 2.4, 1.6, 8)
    s.lay(22, 18, 86)


def surfaceLift(s):
    """The landmark: the lift to the surface. A clear tube held in three legs goes straight up until it is lost in the light
    (the cabin moves: liftcabin). y 0 the sea bed."""
    H = 170.0
    s.lathe([(0, -1), (11.5, -1), (11.5, 0.6), (9.6, 0.6), (9.6, 1.4), (0, 1.4)], SANDS, r=0.04, n=1, seg=(36, 18, 10)[s.q])
    k = (12, 8, 6)[s.q]
    for i in range(k):
        a = i / k * TAU
        s.rod([(math.sin(a) * 2.5, 1.2, math.cos(a) * 2.5), (math.sin(a) * 2.5, H, math.cos(a) * 2.5)], 0.1, SEAG, seg=(4, 3, 3)[s.q])
    for y in np.arange(4, H, (6.0, 6.0, 12.0)[s.q]):
        s.torus(0, y, 0, 2.55, 0.22 if int(y / 6) % 3 else 0.42, PEARL if int(y / 6) % 3 else COPPER, seg=(24, 14, 8)[s.q], tube=(5, 4, 3)[s.q])
    for i in range(3):
        a = i / 3 * TAU + 0.5
        d = np.array([math.sin(a), 0, math.cos(a)])
        s.rod([d * 10.5 + (0, 0.6, 0), d * 8.2 + (0, 14, 0), d * 3.4 + (0, 30, 0), d * 2.6 + (0, 46, 0)], 0.75, PEARL, seg=(9, 6, 4)[s.q], scale=[1.2, 1, 0.7, 0.4])
        for y in (9, 19):
            q = 9.0 if y == 9 else 6.4
            s.rod([d * q + (0, y, 0), (0, y, 0)], 0.22, COPPER, seg=(6, 4, 3)[s.q])
    # The station round its foot: a ring of lit rooms under a ridged roof.
    s.cyl(0, 1.4, 0, 6.2, 3.6, PSHELL, seg=(32, 16, 10)[s.q], n=n_(s), b=0.2)
    for i in range(12):
        a = i / 12 * TAU
        with s.at(math.sin(a) * 6.18, 2.0, math.cos(a) * 6.18, ry=a):
            s.m.slab(shape(0, 0, 2.2, 2.6, "round", s.q), 0, 0.12, COPPER, b=0, r=0.0, n=1, bn=1)
            s.pane(0, 0.1, 1.7, 2.1, 0.14, "shop")
    ridged(s, np.array([[6.9, 4.9], [6.4, 5.6], [4.6, 6.9], [2.7, 7.6]]), VERD, ribs=16, deep=0.12)
    s.torus(0, 4.95, 0, 6.9, 0.22, COPPER, seg=(32, 16, 10)[s.q], tube=4)
    s.lay(24, 24, H)


def liftcabin(s):
    """The lift's cabin: a pearl with a belt of windows; y 0 its middle."""
    v = np.linspace(-math.pi / 2, math.pi / 2, (12, 7, 5)[s.q])
    s.lathe(None, PEARL, smooth=np.stack([np.maximum(0.01, 2.2 * np.cos(v)), 2.7 * np.sin(v)], 1), seg=(24, 13, 8)[s.q])
    s.torus(0, 0, 0, 2.15, 0.5, Tone(0xffe2a0, "clean", 0.3, g=0.9), seg=(24, 13, 8)[s.q], tube=(6, 4, 3)[s.q])
    for y in (-0.6, 0.6):
        s.torus(0, y, 0, 2.2, 0.14, COPPER, seg=(24, 13, 8)[s.q], tube=4)
    s.lay(5, 5, 5.4)


NEAR = [conchHouse, bellHouse, bubbleHouse, clamShop, urchinHouse, tunnelHouse, subDock, kelpFarm, lanternInn]
BLOCKS = [barnacleFlats, waveFlats, oysterHall, conchTower, jellyTower, coralTower, surfaceLift, liftcabin]
