"""
The white cliff town (phase 41): thick white walls with soft corners, doors in strong colours, roofs like barrels and shells,
outside stairs, vines over terraces; mills with cloth sails. Grown: white towers of shifted cubes, folds and sails.
Nothing here is a copy of a real building, and nothing is a place of worship.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from green import crown

LIMEW = Tone(0xffffff, "concrete", 1.0)       # takes the copy's own colour
CHALKW = Tone(0xfbf7ee, "concrete", 0.95)
CREAM = Tone(0xf2e6cf, "concrete", 0.95)
FLAG = Tone(0xe2d8c6, "cobble", 0.9)
ROCKG = Tone(0xd9c19a, "stone", 0.95)
COB, SEA_, PINK, SAFF, OLIVE, BRICKR = 0x2458c4, 0x1f98b8, 0xe0447c, 0xf2a62c, 0x6f8a3c, 0xd2583a
VINEW = Tone(0x8a6a4a, "wood", 0.85)
BOUG = (0xa81f66, 0xe0448c, 0xff94c4)
paint = lambda c: Tone(c, "planks", 0.55)


def cube(s, x, z, w, d, y0, y1, ops=None, tone=LIMEW, lip=0.34, roof_=True):
    """A white block: thick walls, a low lip round its flat roof, corners rubbed round."""
    storey(s, w, d, y0, y1, tone, ops or {}, cx=x, cz=z, deep=0.34, trim=CHALKW)
    if s.q < 2:
        r = 0.16
        for a in (-1, 1):
            for b in (-1, 1):
                s.rod([(x + a * (w / 2 - r * 0.62), y0, z + b * (d / 2 - r * 0.62)), (x + a * (w / 2 - r * 0.62), y1 + lip * 0.7, z + b * (d / 2 - r * 0.62))], r, tone, seg=(8, 5)[s.q], caps=False)
    if roof_:
        s.box(x - w / 2, y1, z - d / 2, w, 0.02, d, FLAG, n=0)
        t = 0.3
        for bx in ((x - w / 2, z + d / 2 - t, w, t), (x - w / 2, z - d / 2, w, t), (x - w / 2, z - d / 2 + t, t, d - 2 * t), (x + w / 2 - t, z - d / 2 + t, t, d - 2 * t)):
            s.box(bx[0], y1 - 0.02, bx[1], bx[2], lip, bx[3], tone, b=0.09, n=n_(s), skip="y")


def vault(s, w, d, y, x=0.0, z=0.0, tone=LIMEW, h=None, ry=0.0, over=0.18):
    """A roof like half a barrel, along z; ends closed, a rim at the front."""
    h = h or w / 2
    k = (18, 10, 6)[s.q]
    a = np.linspace(0, math.pi, k + 1)
    with s.at(x, 0, z, ry=ry):
        f = lambda u, v: np.stack([-(w / 2) * np.cos(u * math.pi), y + h * np.sin(u * math.pi), d / 2 + over - v * (d + 2 * over)], -1)
        s.sheet(f, k, 1, tone)
        for e in (-1, 1):
            zz = e * d / 2
            V = np.concatenate([[[0, y, zz]], np.stack([np.cos(a) * w / 2, y + h * np.sin(a), 0 * a + zz], 1)])
            F = np.array([[0, 1 + i, 2 + i] for i in range(k)])
            s.add(V, np.tile([0, 0, float(e)], (len(V), 1)), V[:, :2] * 0.5, F if e > 0 else F[:, ::-1], tone)
        if s.q < 2:
            for e in (-1, 1):
                s.rod(np.stack([np.cos(a) * (w / 2 - 0.05), y + (h - 0.05) * np.sin(a), 0 * a + e * (d / 2 + over * 0.7)], 1), 0.13, tone, seg=(6, 4)[s.q])


def stairs(s, x, z, y0, y1, w=1.3, dirx=1, tone=LIMEW, n=None):
    """An outside stair going up along x from (x, y0), solid under it."""
    n = n or max(3, int((y1 - y0) / 0.29))
    m = (n, n // 2, max(2, n // 4))[s.q]
    L = (y1 - y0) * 1.15
    for i in range(m):
        a = i / m
        X = x + dirx * L * a
        s.box(min(X, X + dirx * L / m), y0, z - w / 2, L / m + 0.01, (y1 - y0) * (i + 1) / m, w, tone, n=0, skip="y")
    if s.q < 2:  # a wall beside it
        for i in range(m):
            X = x + dirx * L * i / m
            s.box(min(X, X + dirx * L / m), y0, z + w / 2, L / m + 0.01, (y1 - y0) * (i + 1) / m + 0.6, 0.22, tone, n=0, skip="y")
    return x + dirx * L


def flowerfall(s, x, y, z, w, drop, seed=0, hue=BOUG):
    """Bougainvillea over a wall: heaps on top, a long tail down it."""
    ends = []
    n = max(3, int(w / 0.5))
    for i in range(n):
        ends.append(((x - w / 2 + (i + 0.5) * w / n, y + 0.12 * math.sin(i * 2 + seed), z + 0.1), 0.42 + 0.1 * math.sin(i * 1.7 + seed)))
        if (i + seed) % 2 == 0:
            for j in range(1, int(drop / 0.5) + 1):
                ends.append(((x - w / 2 + (i + 0.5) * w / n + 0.1 * math.sin(j), y - j * 0.5, z + 0.16), 0.36 - 0.035 * j))
    if s.q == 2:
        ends = ends[::2]
    crown(s.m, s.q, ends, hue, 0.17, (3.0, 3.6, 1.2)[s.q], 0.9)


def pots(s, pts, c=COB):
    for i, (x, y, z) in enumerate(pts):
        r = 0.24 + 0.05 * (i % 2)
        s.cyl(x, y, z, r * 0.7, r * 1.9, Tone([c, 0xd2683c, SEA_][i % 3], "clean", 0.45), top=r, seg=(12, 7, 5)[s.q], n=0)
        crown(s.m, s.q, [((x, y + r * 2.5, z), r * 1.35)], [(0x3f6a34, 0x6f9a44, 0xb4d070), (0xb8324a, 0xe8586a, 0xffa0a0)][i % 2], 0.13, (3.4, 3.8, 1.2)[s.q])


W = lambda x, y, w=0.9, h=1.25, c=COB, kind="rect", **k: win(x, y, w, h, kind, tone=paint(c), trim=CHALKW, **k)
A = lambda x, y, w=1.0, h=1.5, c=COB, **k: win(x, y, w, h, "round", tone=paint(c), trim=CHALKW, **k)
D = lambda x, y, w=1.15, h=2.25, c=COB, kind="round", **k: door(x, y, w, h, kind, tone=paint(c), trim=CHALKW, **k)


def base_(s, w, d, h=0.3, x=0.0, z=0.0):
    s.box(x - w / 2 - 0.15, 0, z - d / 2 - 0.15, w + 0.3, h, d + 0.3, FLAG, b=0.06, n=n_(s), skip="y")


def pergola(s, x0, z0, x1, z1, y, c=VINEW, vine=True, seed=0):
    """Poles over a terrace with a vine on them."""
    for x in (x0, x1):
        for z in (z0, z1):
            s.rod([(x, y, z), (x, y + 2.5, z)], 0.09, c, seg=(6, 4, 3)[s.q])
    for z in (z0, z1):
        s.rod([(x0 - 0.3, y + 2.5, z), (x1 + 0.3, y + 2.5, z)], 0.08, c, seg=(6, 4, 3)[s.q])
    n = (int((x1 - x0) / 0.5), int((x1 - x0) / 1.0), 0)[s.q]
    for i in range(n + 1 if n else 0):
        x = x0 + (x1 - x0) * i / n
        s.rod([(x, y + 2.6, z0 - 0.3), (x, y + 2.6, z1 + 0.3)], 0.045, c, seg=(4, 3)[s.q])
    if vine:
        ends = []
        m = (9, 7, 4)[s.q]
        for i in range(m):
            u, v = (i * 0.618 + 0.1 * seed) % 1, (i * 0.381 + 0.2) % 1
            ends.append(((x0 + (x1 - x0) * u, y + 2.72, z0 + (z1 - z0) * v), 0.62))
        crown(s.m, s.q, ends, (0x3f7a34, 0x6fa844, 0xb8d86a) if seed % 2 == 0 else BOUG, 0.24, (2.0, 2.6, 1.1)[s.q], 0.42)


def cubeHouse(s):
    """Three white cubes of different heights leaning on one another, a stair up the side, pink flowers over the wall."""
    base_(s, 9.6, 7.4, 0.3)
    cube(s, -1.9, 0, 5.6, 6.6, 0.3, 3.5, {"f": [D(-0.9, 0.35), W(1.2, 1.3)], "l": [W(-1.4, 1.3), W(1.4, 1.3)], "b": [W(0, 1.3)], "r": []})
    cube(s, 2.8, 0.6, 3.8, 5.2, 0.3, 2.9, {"f": [W(-0.9, 1.1), W(0.8, 1.1)], "r": [W(0.8, 1.1)], "b": []})
    cube(s, -2.7, -1.2, 3.8, 4.0, 3.5, 6.2, {"f": [D(-0.7, 3.6, 1.0, 2.0), W(0.95, 4.3, 0.7, 1.0)], "l": [W(0, 4.4)], "r": [W(0, 4.4)], "b": []})
    stairs(s, 5.6, -2.7, 0.3, 2.9, 1.2, -1)
    flowerfall(s, 3.0, 3.3, 3.2, 2.6, 1.5, 1)
    pots(s, [(-4.5, 0.3, 3.6), (-1.5, 0.3, 3.65), (0.6, 0.3, 3.65)])
    if s.q < 2:
        s.box(-4.1, 6.5, -2.7, 0.7, 0.9, 0.7, LIMEW, b=0.08, n=n_(s))
        s.box(-4.2, 7.4, -2.8, 0.9, 0.12, 0.9, LIMEW, b=0.03, n=n_(s))
    s.lay(10.4, 8.2, 7.6)


def vaultHouse(s):
    """Two long rooms side by side, each under a barrel roof, wide arched windows to the light."""
    base_(s, 9.4, 7.8, 0.3)
    for x, w, h, d, z in ((-2.3, 4.4, 3.0, 7.2, 0), (2.4, 4.2, 2.5, 6.2, 0.4)):
        cube(s, x, z, w, d, 0.3, 0.3 + h, {"f": [D(-0.95, 0.35, 1.1, 2.2, SEA_), A(1.0, 1.1, 1.1, 1.4, SEA_)] if x < 0 else [A(0, 0.9, 1.9, 1.8, SEA_)], "r": [W(-1.5, 1.2, c=SEA_), W(1.2, 1.2, c=SEA_)] if x > 0 else [], "l": [W(-1.5, 1.2, c=SEA_), W(1.2, 1.2, c=SEA_)] if x < 0 else [], "b": [W(0, 1.2, c=SEA_)]}, roof_=False, lip=0)
        vault(s, w, d, 0.3 + h, x, z, h=1.6)
        with s.at(x, 0, z + d / 2 + 0.02):
            s.pane(0, 0.3 + h + 0.45, 0.6, 0.65, 0.0, "room")
            if s.q < 2:
                s.box(-0.36, h + 0.68, 0, 0.72, 0.08, 0.06, paint(SEA_), n=0)
                s.box(-0.36, h + 1.36, 0, 0.72, 0.08, 0.06, paint(SEA_), n=0)
                for q in (-0.36, 0.28):
                    s.box(q, h + 0.68, 0, 0.08, 0.76, 0.06, paint(SEA_), n=0)
    flowerfall(s, 0.2, 3.1, 3.55, 1.4, 1.6, 0)
    pots(s, [(4.0, 0.3, 4.0), (0.35, 0.3, 4.0)], SEA_)
    s.lay(10, 8.6, 5.2)


def shellHouse(s):
    """A round tower under a cobalt roof like a cap, a low house wrapped about it, a terrace between."""
    base_(s, 9.6, 8.0, 0.3)
    cube(s, 1.3, 0.2, 6.6, 6.4, 0.3, 3.2, {"f": [D(0.9, 0.35, c=BRICKR), W(2.5, 1.2, c=BRICKR)], "r": [W(-1.4, 1.2, c=BRICKR), W(1.4, 1.2, c=BRICKR)], "b": [W(0, 1.2, c=BRICKR)], "l": []})
    r = 2.35
    drum(s, r, 0.3, 6.6, LIMEW, [A(0, 1.0, 0.8, 1.3, BRICKR), A(0, 4.3, 0.8, 1.3, BRICKR), A(3.4, 4.3, 0.8, 1.3, BRICKR), A(-3.4, 4.3, 0.8, 1.3, BRICKR)], x=-2.3, z=0.9, deep=0.3, trim=CHALKW)
    k = (24, 14, 9)[s.q]
    with s.at(-2.3, 0, 0.9):
        s.lathe([(r + 0.1, 6.55), (r + 0.34, 6.6), (r + 0.34, 6.85), (r + 0.02, 6.95)], CHALKW, r=0.05, n=1, seg=k)
        t = np.linspace(0, 1, (8, 5, 3)[s.q])
        s.lathe(None, Tone(COB, "slate", 0.6), smooth=np.stack([(r + 0.08) * np.cos(t * math.pi / 2) ** 0.85 + 0.02, 6.9 + 1.5 * np.sin(t * math.pi / 2)], 1), seg=k)
        s.cyl(0, 8.35, 0, 0.34, 0.5, CHALKW, seg=(9, 6, 5)[s.q], n=0)
        s.cyl(0, 8.85, 0, 0.5, 0.12, CHALKW, seg=(9, 6, 5)[s.q], n=0)
    pergola(s, 1.2, -1.6, 4.2, 1.6, 3.2, seed=1)
    pots(s, [(4.6, 0.3, 3.9), (0.9, 0.3, 3.9)], BRICKR)
    s.lay(10, 8.8, 9.2)


def loggiaHouse(s):
    """Two floors of deep arches, one over the other, painted chairs in their shade."""
    w, d = 9.4, 6.6
    base_(s, w, d + 0.4, 0.3)
    storey(s, w, d, 0.3, 3.4, LIMEW, {"f": [gap(x, 0.32, 2.3, 2.6, "round") for x in (-3.0, 0, 3.0)], "r": [W(-1.2, 1.2, c=OLIVE)], "l": [W(-1.2, 1.2, c=OLIVE)], "b": [W(-2, 1.2, c=OLIVE), W(2, 1.2, c=OLIVE)]}, deep=0.45, trim=CHALKW, room=2.6)
    s.box(-w / 2 - 0.1, 3.4, -d / 2 - 0.1, w + 0.2, 0.25, d + 0.2, CHALKW, b=0.06, n=n_(s))
    storey(s, w, d, 3.65, 6.5, LIMEW, {"f": [gap(x, 3.95, 1.7, 2.2, "round") for x in (-3.4, -1.15, 1.15, 3.4)], "r": [W(-1.2, 4.6, c=OLIVE)], "l": [W(-1.2, 4.6, c=OLIVE)], "b": [W(-2, 4.6, c=OLIVE), W(2, 4.6, c=OLIVE)]}, deep=0.45, trim=CHALKW, room=2.6)
    for y in (0.3, 3.66):
        with s.at(0, 0, d / 2 - 2.62):
            s.box(-0.55, y, 0, 1.1, 2.2, 0.08, paint(OLIVE), n=0)
            for x in (-3.0, 3.0):
                s.pane(x, y + 0.9, 1.0, 1.2, 0.03, "room")
    s.box(-w / 2, 6.5, -d / 2, w, 0.04, d, FLAG, n=0)
    for bx in ((-w / 2, d / 2 - 0.3, w, 0.3), (-w / 2, -d / 2, w, 0.3), (-w / 2, -d / 2 + 0.3, 0.3, d - 0.6), (w / 2 - 0.3, -d / 2 + 0.3, 0.3, d - 0.6)):
        s.box(bx[0], 6.48, bx[1], bx[2], 0.6, bx[3], LIMEW, b=0.09, n=n_(s), skip="y")
    pergola(s, -3.6, -2.2, 0.4, 1.8, 6.5, seed=0)
    flowerfall(s, 3.2, 7.1, 3.25, 2.2, 2.0, 1)
    if s.q < 2:
        for x in (-3.0, 0.2, 3.0):
            s.box(x - 0.3, 0.75, 1.6, 0.6, 0.08, 0.55, paint(SAFF), n=0)
            s.box(x - 0.3, 0.75, 1.55, 0.6, 0.7, 0.07, paint(SAFF), n=0)
            for a in (-0.25, 0.25):
                for b in (1.65, 2.1):
                    s.box(x + a - 0.03, 0.3, b - 0.03, 0.06, 0.5, 0.06, paint(SAFF), n=0)
    pots(s, [(-4.5, 0.3, 3.75), (-1.5, 0.3, 3.75), (1.5, 0.3, 3.75), (4.5, 0.3, 3.75)], OLIVE)
    s.lay(10, 8, 9.4)


def potShop(s):
    """The potter's: shelves of blue and orange pots in open arches, an oven like a beehive at its side."""
    w, d = 7.4, 6.4
    base_(s, w + 3.0, d, 0.3, 1.3)
    cube(s, 0, 0, w, d, 0.3, 3.6, {"f": [shop(-1.7, 0.6, 2.8, 2.4, "round", seed=91, roll=False, trim=CHALKW), D(1.7, 0.35, c=SAFF)], "r": [], "l": [W(-1.3, 1.2, c=SAFF), W(1.3, 1.2, c=SAFF)], "b": [W(0, 1.2, c=SAFF)]})
    k = (22, 12, 8)[s.q]
    t = np.linspace(0, 1, (9, 6, 4)[s.q])
    with s.at(w / 2 + 1.35, 0, 0.2):
        s.lathe(None, CREAM, smooth=np.stack([1.62 * np.sqrt(np.maximum(0, 1 - t ** 2.2)) + 0.28 * t, 0.3 + 3.0 * t], 1), seg=k)
        s.cyl(0, 3.2, 0, 0.36, 1.1, CREAM, top=0.28, seg=(10, 6, 5)[s.q], n=0)
        o = shape(0, 0.35, 0.95, 1.05, "round", s.q)
        s.m.slab(o, 1.44, 0.2, Tone(0x33251d, "concrete", 0.95), b=0.02, r=0.0, n=1, bn=1)
        s.ball(0, 0.62, 1.6, 0.24, Tone(0xff8a3c, "clean", 0.4, g=1.0), sy=0.5, sz=0.3, seg=(8, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.quad((-3.4, 2.75, d / 2 + 1.5), (0.0, 2.75, d / 2 + 1.5), (0.0, 3.35, d / 2 + 0.03), (-3.4, 3.35, d / 2 + 0.03), Tone(0xf2a62c, "stripe", 0.9), under=Tone(0xf0dcb4, "canvas", 0.9))
    for x in (-3.3, -0.1):
        s.rod([(x, 0.3, d / 2 + 1.45), (x, 2.75, d / 2 + 1.45)], 0.05, VINEW, seg=(5, 3, 3)[s.q])
    if s.q < 2:
        for i in range((12, 6)[s.q]):
            r = 0.2 + 0.07 * (i % 3)
            x, z = -3.2 + (i % 6) * 0.62, d / 2 + 0.55 + 0.6 * (i // 6)
            s.cyl(x, 0.3, z, r * 0.6, r * 1.5, Tone([COB, 0xd2683c, 0xf6f0e2, SEA_][i % 4], "clean", 0.4), top=r, seg=(10, 6)[s.q], n=0)
            s.cyl(x, 0.3 + r * 1.5, z, r, r * 0.8, Tone([COB, 0xd2683c, 0xf6f0e2, SEA_][i % 4], "clean", 0.4), top=r * 0.5, seg=(10, 6)[s.q], n=0)
        for i in range(5):
            r = 0.26
            s.cyl(-2.8 + i * 1.4, 3.92, -d / 2 + 0.5, r, 0.6, Tone([0xd2683c, COB][i % 2], "clean", 0.4), top=r * 0.6, seg=(10, 6)[s.q], n=0)
    s.lay(11.6, 9.2, 4.8)


def sailMill(s):
    """A mill: a round white tower, a cap of thatch; its sails of cloth are millsails and turn."""
    k = (26, 14, 9)[s.q]
    base_(s, 7.4, 7.4, 0.3)
    s.lathe([(3.0, 0.3), (2.75, 3.5), (2.5, 7.2), (2.62, 7.3), (2.62, 7.5), (2.3, 7.5)], LIMEW, r=0.05, n=1, seg=k)
    for a, y in ((0, 0.34), (0.0, 3.4), (1.7, 3.0), (-1.7, 4.6), (0.0, 5.6)):
        R = 3.0 - 0.07 * y
        with s.at(math.sin(a) * (R - 0.12), 0, math.cos(a) * (R - 0.12), ry=a):
            if y < 1:
                s.m.slab([(q[0] * 1.2, y + (q[1] - y) * 1.07) for q in shape(0, y, 1.15, 2.2, "round", s.q)], -0.2, 0.4, CHALKW, b=0.04, r=0.0, n=1, bn=1)
                s.m.slab(shape(0, y, 1.15, 2.2, "round", s.q), 0.15, 0.1, paint(COB), b=0.02, r=0.0, n=1, bn=1)
            else:
                s.box(-0.42, y - 0.1, -0.1, 0.84, 1.1, 0.3, CHALKW, b=0.04, n=n_(s))
                s.pane(0, y, 0.6, 0.85, 0.22, "room")
    cone(s, 2.75, 7.35, 2.3, OLDTHATCH, 5, pw=0.8)
    s.rod([(0, 7.9, 1.0), (0, 7.9, 3.6)], 0.2, VINEW, seg=(8, 5, 4)[s.q])
    s.lay(7.8, 7.8, 9.9)


def millsails(s):
    """The mill's wheel: ten poles, a cloth sail on each, ropes from tip to tip. Its middle at 0, it turns about z."""
    n = 10
    for i in range(n):
        a = i / n * TAU
        c, q = math.cos(a), math.sin(a)
        s.rod([(0, 0, 0), (c * 4.0, q * 4.0, 0)], 0.055, VINEW, seg=(5, 3, 3)[s.q])
        a2 = a + 0.42
        P = [(c * 1.2, q * 1.2, 0.02), (c * 3.9, q * 3.9, 0.02), (math.cos(a2) * 3.3, math.sin(a2) * 3.3, 0.22)]
        t = Tone([0xfaf4e6, 0xfaf4e6, 0xf2c04a][i % 3] if i % 5 else 0xe0447c, "canvas", 0.9)
        V = np.array(P)
        nn = np.cross(V[1] - V[0], V[2] - V[0])
        nn /= np.linalg.norm(nn)
        s.add(V, np.tile(nn, (3, 1)), V[:, :2] * 0.5, np.array([[0, 1, 2]]), t)
        s.add(V, np.tile(-nn, (3, 1)), V[:, :2] * 0.5, np.array([[0, 2, 1]]), t)
        b = (i + 1) / n * TAU
        if s.q < 2:
            s.rod([(c * 4.0, q * 4.0, 0), (math.cos(b) * 4.0, math.sin(b) * 4.0, 0)], 0.022, ROPE_, seg=3, caps=False)
            s.rod([(c * 4.0, q * 4.0, 0), (0, 0, 1.1)], 0.018, ROPE_, seg=3, caps=False)
    s.rod([(0, 0, -0.1), (0, 0, 1.2)], 0.17, VINEW, seg=(8, 5, 4)[s.q])
    s.lay(8.2, 1.4, 8.2)


ROPE_ = Tone(0xd9c8a0, "canvas", 0.9)


def terraceCafe(s):
    """A café on two terraces under a vine, blue chairs, a low white kitchen with a dome for its oven."""
    s.box(-5.4, 0, -3.8, 10.8, 0.4, 7.6, FLAG, b=0.05, n=n_(s), skip="y")
    s.box(-5.4, 0.4, -3.8, 10.8, 0.85, 3.6, CHALKW, b=0.05, n=n_(s), skip="y")
    cube(s, 2.9, -2.0, 4.4, 3.4, 1.25, 3.9, {"f": [D(-1.1, 1.3, 1.0, 2.0, PINK), W(0.9, 2.0, 1.2, 1.0, PINK)], "r": [W(0, 2.1, c=PINK)], "l": [], "b": []})
    k = (18, 10, 7)[s.q]
    t = np.linspace(0, math.pi / 2, (7, 4, 3)[s.q])
    with s.at(3.6, 0, -2.2):
        s.lathe(None, LIMEW, smooth=np.stack([1.1 * np.cos(t) + 0.02, 3.9 + 1.0 * np.sin(t)], 1), seg=k)
    pergola(s, -4.9, -3.3, 0.2, -0.6, 1.25, seed=0)
    pergola(s, -4.6, 0.4, 4.6, 3.3, 0.4, seed=3)
    for i in range(3):
        s.box(-0.7, 0.4, -0.2 + i * 0.32, 1.4, 0.85 - i * 0.28, 0.33, CHALKW, n=0, skip="y")
    for x, z, y in ((-3.4, 1.7, 0.4), (2.9, 1.9, 0.4), (0.0, 2.2, 0.4), (-3.6, -2.0, 1.25)):
        s.cyl(x, y, z, 0.06, 0.72, CHALKW, seg=(6, 4, 3)[s.q], n=0)
        s.cyl(x, y + 0.72, z, 0.5, 0.06, CHALKW, seg=(14, 8, 6)[s.q], n=0)
        if s.q < 2:
            for a in (0.3, 0.3 + math.pi):
                with s.at(x + math.cos(a) * 0.85, y, z + math.sin(a) * 0.85, ry=-a + math.pi / 2):
                    s.box(-0.21, 0.42, -0.2, 0.42, 0.06, 0.4, paint(COB), n=0)
                    s.box(-0.21, 0.45, 0.16, 0.42, 0.5, 0.05, paint(COB), n=0)
                    for u in (-0.18, 0.13):
                        for v in (-0.18, 0.13):
                            s.box(u, 0, v, 0.05, 0.42, 0.05, paint(COB), n=0)
    flowerfall(s, 4.4, 4.2, -0.3, 1.4, 1.3, 1)
    s.lay(11.4, 8, 5)


def caveHouse(s):
    """A house cut into the rock: a white front with a round-headed door, golden stone humped over it, a garden on top."""
    w = 8.4
    k = (18, 11, 7)[s.q]
    f = lambda u, v: np.stack([(u - 0.5) * (w + 2.6 - 1.6 * v), 0.0 + 5.2 * np.sin(np.clip(v * 1.0, 0, 1) * math.pi / 2) ** 0.9 * (1 - 0.5 * np.abs(2 * u - 1) ** 2.6) + 0.22 * np.sin(u * 17 + v * 5) * v, 2.4 - 5.6 * v ** 1.6], -1)
    s.sheet(f, k, (8, 5, 3)[s.q], ROCKG)
    s.sheet(lambda u, v: np.stack([(0.5 - u) * (w + 1.0), 4.8 * v * (1 - 0.5 * np.abs(2 * u - 1) ** 2.6), 0 * u - 3.2 - 0.8 * (1 - v)], -1), k, 2, ROCKG)
    for q in (-1, 1):
        s.quad(*([(q * (w / 2 + 1.3), 0, 2.4), (q * (w / 2 + 0.5), 0, -4.0), (q * (w / 2 + 0.5), 2.4, -3.2), (q * (w / 2 + 0.9), 1.6, 0.6)][:: q]), ROCKG)
    storey(s, w - 1.2, 3.0, 0.1, 3.4, LIMEW, {"f": [D(0, 0.15, 1.3, 2.4, SEA_), A(-2.4, 1.0, 1.2, 1.5, SEA_), A(2.4, 1.0, 1.2, 1.5, SEA_)], "r": [], "l": []}, cz=1.6, sides="frl", deep=0.36, trim=CHALKW)
    s.box(-(w - 1.2) / 2 - 0.1, 3.4, 0.2, w - 1.0, 0.35, 3.0, LIMEW, b=0.1, n=n_(s))
    for x in (-2.4, 2.4):
        s.cyl(x * 0.9, 3.6, -0.6, 0.3, 1.7 + (0.4 if x > 0 else 0), LIMEW, seg=(9, 6, 4)[s.q], n=0)
        s.cyl(x * 0.9, 5.3 + (0.4 if x > 0 else 0), -0.6, 0.42, 0.16, CHALKW, seg=(9, 6, 4)[s.q], n=0)
    flowerfall(s, -2.2, 3.9, 3.0, 2.2, 1.2, 0)
    crown(s.m, s.q, [((0.4, 5.2, -1.6), 0.7), ((-1.5, 4.9, -1.9), 0.55), ((2.0, 4.7, -2.0), 0.55)], (0x5a7a4a, 0x8aa86a, 0xc4d49a), 0.2, (2.6, 3.2, 1.2)[s.q], 0.7)
    pots(s, [(1.1, 0.1, 3.6), (-1.1, 0.1, 3.6), (3.4, 0.1, 3.6)], SEA_)
    s.box(-4.0, 0, 2.8, 8.0, 0.12, 1.4, FLAG, n=0, skip="y")
    s.lay(11.4, 8.4, 6.2)


def boatGarage(s):
    """Boats below, a home above: two wide doors in colours, a balcony all along, a hoist."""
    w, d = 8.2, 6.6
    base_(s, w, d, 0.2)
    storey(s, w, d, 0.2, 3.5, CREAM, {"f": [door(-2.05, 0.22, 3.2, 2.8, "round", tone=paint(COB), trim=CHALKW), door(2.05, 0.22, 3.2, 2.8, "round", tone=paint(BRICKR), trim=CHALKW)], "r": [W(0, 1.4)], "l": [W(0, 1.4)], "b": []}, deep=0.4, trim=CHALKW)
    s.box(-w / 2 - 0.25, 3.5, -d / 2 - 0.1, w + 0.5, 0.22, d + 1.5, CHALKW, b=0.05, n=n_(s))
    cube(s, 0, -0.3, w - 0.6, d - 1.2, 3.72, 6.7, {"f": [D(0, 3.76, 1.1, 2.1, BRICKR), W(-2.4, 4.5, c=BRICKR), W(2.4, 4.5, c=BRICKR)], "r": [W(0, 4.5, c=BRICKR)], "l": [W(0, 4.5, c=BRICKR)], "b": [W(0, 4.5, c=BRICKR)]})
    rails(s, [(-w / 2 - 0.1, d / 2 + 1.25), (w / 2 + 0.1, d / 2 + 1.25)], 3.72, paint(COB), "plain") if s.q < 2 else None
    for x in (-w / 2 + 0.3, w / 2 - 0.3):
        s.box(x - 0.12, 3.05, d / 2, 0.24, 0.45, 1.1, CHALKW, n=0)
    vault(s, 3.4, d - 1.4, 6.7, 1.9, -0.3, h=1.3)
    flowerfall(s, -3.4, 3.8, d / 2 + 1.25, 1.4, 1.4, 0)
    s.lay(9.2, 9, 8.2)


# ---------- The grown city ----------

def stackFlats(s):
    """Flats like the town itself: white blocks piled in steps, each with a terrace on the one below, blue shades."""
    d = 9.2
    s.box(-7.4, 0, -d / 2, 14.8, 0.6, d, FLAG, n=0, skip="y")
    for i, (x, z, w, D_, y0, n) in enumerate(((-4.3, 0.6, 5.8, 7.4, 0.6, 2), (1.6, 0.9, 5.6, 7.0, 0.6, 2), (5.2, -0.6, 4.0, 6.8, 0.6, 3), (-4.9, -1.2, 4.4, 5.0, 7.0, 1), (0.4, -1.0, 4.8, 5.2, 7.0, 2), (4.4, -1.6, 4.4, 4.6, 10.2, 1))):
        h = n * 3.2
        s.box(x - w / 2, y0, z - D_ / 2, w, h, D_, LIMEW if i % 2 else LIMEW.but(c=0xf4ead6), b=0.12, n=n_(s), skip="y")
        s.box(x - w / 2 - 0.02, y0 + h - 0.02, z - D_ / 2, w + 0.04, 0.42, D_ + 0.02, CHALKW, b=0.1, n=n_(s))
        for ry, W_, D2 in ((0, w, D_ / 2), (math.pi, w, D_ / 2), (math.pi / 2, D_, w / 2), (-math.pi / 2, D_, w / 2)):
            with s.at(x, 0, z, ry=ry):
                for j in range(n):
                    m = 2 if W_ > 4.2 else 1
                    for q in range(m):
                        X = (q - (m - 1) / 2) * W_ / m
                        s.pane(X, y0 + j * 3.2 + (0.25 if (q + j + i) % 3 == 0 else 0.9), 1.15, 2.2 if (q + j + i) % 3 == 0 else 1.35, D2 + 0.03, "room")
                        if s.q < 2 and ry == 0:
                            s.box(X - 0.75, y0 + j * 3.2 + 2.55, D2, 1.5, 0.1, 0.55, paint([COB, SEA_, PINK, SAFF][(i + j + q) % 4]), n=0)
    flowerfall(s, -4.0, 7.3, 4.2, 3.0, 2.4, 1) if s.q < 2 else None
    if s.q < 2:
        t = np.linspace(0, math.pi / 2, (6, 4)[s.q])
        with s.at(0.4, 0, -1.0):
            s.lathe(None, Tone(COB, "slate", 0.6), smooth=np.stack([1.7 * np.cos(t) + 0.02, 13.8 + 1.5 * np.sin(t)], 1), seg=(18, 10)[s.q])
    s.lay(16, 11, 15.6)


def archFlats(s):
    """A long white block full of deep arches, every arch a balcony, no two shades of blue alike."""
    w, d, n = 14.4, 8.4, 4
    s.box(-w / 2, 0, -d / 2, w, 0.6, d, FLAG, n=0, skip="y")
    s.box(-w / 2 + 0.6, 0.6, -d / 2 + 0.6, w - 1.2, n * 3.3, d - 1.2, LIMEW.but(c=0xe6dcca), n=0, skip="yY")
    for ry in (0, math.pi):
        with s.at(0, 0, 0, ry=ry):
            for j in range(n):
                y = 0.6 + j * 3.3
                for i in range(5):
                    x = -w / 2 + (i + 0.5) * w / 5
                    s.pane(x, y + 0.2, 1.8, 2.3, d / 2 - 0.56, "room")
                    if s.q < 2:
                        s.box(x - 1.05, y + 0.1, d / 2 - 0.15, 2.1, 0.85, 0.12, paint([COB, SEA_, 0x4f8fe0, COB, 0x1f6f9a][(i + j * 2) % 5]), n=0)
                if s.q < 2:
                    outer = [(-w / 2, y), (w / 2, y), (w / 2, y + 3.3), (-w / 2, y + 3.3)]
                    s.m.slab(outer, d / 2 - 0.35, 0.35, LIMEW, holes=[shape(-w / 2 + (i + 0.5) * w / 5, y + 0.12, 2.1, 2.85, "round", 1) for i in range(5)], b=0.0, r=0.0, n=1, bn=1)
    for q in (-1, 1):
        s.box(q * (w / 2 - 0.3) - 0.3, 0.6, -d / 2 + 0.02, 0.6, n * 3.3, d - 0.04, LIMEW, n=0, skip="yY")
        with s.at(0, 0, 0, ry=q * math.pi / 2):
            for j in range(n):
                s.pane(0, 1.5 + j * 3.3, 1.3, 1.5, w / 2 + 0.03, "room")
    y = 0.6 + n * 3.3
    s.box(-w / 2 - 0.1, y, -d / 2 - 0.1, w + 0.2, 0.5, d + 0.2, CHALKW, b=0.1, n=n_(s))
    vault(s, 4.2, 6.0, y + 0.5, -4.0, 0, h=1.7)
    vault(s, 4.2, 6.0, y + 0.5, 0.6, 0, h=1.7)
    if s.q < 2:
        pergola(s, 3.6, -2.4, 6.4, 2.4, y + 0.5, seed=1)
    s.lay(15, 9.4, y + 3.4)


def waveHall(s):
    """The hall: five great shells in a row, each a little taller, white outside and blue glass within."""
    L, d = 26.0, 15.0
    s.box(-L / 2 - 0.8, 0, -d / 2 - 0.8, L + 1.6, 0.6, d + 1.6, FLAG, b=0.06, n=n_(s), skip="y")
    k, m = (16, 10, 6)[s.q], (10, 6, 4)[s.q]
    for i in range(5):
        x = -L / 2 + 2.8 + i * 5.1
        h = 7.0 + 1.5 * math.sin((i + 0.6) * 0.75) * 2.2
        half = 3.0
        f = lambda u, v, x=x, h=h: np.stack([x + (u - 0.5) * 2 * half, 0.6 + h * np.sqrt(np.maximum(0, 1 - np.abs(2 * u - 1) ** 2.2)) * (1 - 0.45 * v ** 2), d / 2 + 0.8 - (d + 1.2) * v], -1)
        s.sheet(f, k, m, LIMEW)
        s.sheet(lambda u, v, f=f: f(1 - u, v) - np.stack([0 * u, 0 * u + 0.16, 0 * u], -1), k, m, Tone(0xdfe8ee, "concrete", 0.95))
        a = np.linspace(0, 1, k + 1)
        for z, e in ((d / 2 - 0.5, 1), (-d / 2 + 0.3, -1)):
            hh = h * (1 if e > 0 else 0.56)
            P = np.stack([x + (a - 0.5) * 2 * half * 0.985, 0.6 + (hh - 0.18) * np.sqrt(np.maximum(0, 1 - np.abs(2 * a - 1) ** 2.2)), 0 * a + z], 1)
            V = np.concatenate([[[x, 0.6, z]], P])
            uv = np.stack([(V[:, 0] - x) / 2.0 + 3, (V[:, 1] - 0.6) / 3.2], 1)
            F = np.array([[0, 2 + j, 1 + j] for j in range(k)])
            s.add(V, np.tile([0, 0, float(e)], (len(V), 1)), uv, F if e > 0 else F[:, ::-1], CURTAIN.but(c=0x9cc8ec))
        if s.q < 2:
            s.rod(f(1 - a, 0 * a), 0.16, CHALKW, seg=(6, 4)[s.q])
    with s.at(-L / 2 + 2.8 + 2 * 5.1, 0, d / 2 - 0.45):
        s.box(-1.1, 0.6, 0, 2.2, 2.9, 0.12, paint(COB), n=0)
    for i in range(3):
        s.box(-3.4, 0, d / 2 + 0.8 + i * 0.6, 6.8, 0.6 - i * 0.2, 0.6, FLAG, n=0, skip="y")
    s.lay(28, 18, 11)


def cubeTower(s):
    """White cubes piled to the sky, each shifted off the one below, a garden wherever one leaves a ledge."""
    foot(s, 11, 4.0, CHALKW, 3)
    n = 9
    fh = 3.2
    y = 4.0
    for i in range(n):
        w = 8.6 - 0.28 * i
        x, z = 1.1 * math.sin(i * 2.2), 1.0 * math.cos(i * 1.7)
        at = lambda j: ring(4, w / 2 * math.sqrt(2), turn=math.pi / 4) + (x, z)
        kk = (4, 4, 2)[s.q]

        def ringq(j):
            P = at(j)
            return np.array([P[q] + (P[(q + 1) % 4] - P[q]) * e / kk for q in range(4) for e in range(kk)])
        loft(s, ringq, y, 3, fh, tone=LIMEW.but(c=0xffffff, layer="facade") if i % 3 else CURTAIN, r0=i)
        s.box(x - w / 2 - 0.2, y + 3 * fh - 0.02, z - w / 2 - 0.2, w + 0.4, 0.5, w + 0.4, CHALKW, b=0.08, n=n_(s))
        if s.q < 2:
            for q in range(5):
                s.ball(x + (-w / 2 + 0.6 if i % 2 else w / 2 - 0.6), y + 3 * fh + 0.65, z - w / 2 + 0.8 + q * (w - 1.6) / 4, 0.52, LEAFY.but(c=[0x6f9a44, 0xe0448c, 0x8ab85a][(q + i) % 3]), sy=0.8, seg=(7, 5)[s.q], rings=4)
        y += 3 * fh
    s.box(-1.2, y + 0.4, -1.2, 2.4, 2.2, 2.4, CHALKW, b=0.08, n=n_(s))
    s.lay(13, 13, y + 2.8)


def sailBlade(s):
    """One tall sail of blue glass, its back a smooth white wall that curls over the top."""
    n, fh, m = 27, 3.2, (12, 7, 5)[s.q]
    foot(s, 12, 4.0, CHALKW, 4, d=9)

    def at(j):
        t = j / n
        half = 5.4 * (1 - t ** 2.2 * 0.8)
        x = np.linspace(-half, half, m) + 1.8 * t ** 2
        front = 3.4 * (1 - 0.5 * t) * (1 - (np.linspace(-1, 1, m)) ** 2) + 0.4
        return np.concatenate([np.stack([x, front], 1), np.stack([x[::-1], np.full(m, -1.6 + 0.8 * t)], 1)])
    loft(s, at, 4.0, n, fh, tone=CURTAIN.but(c=0x9cc8ec))
    js = np.linspace(0, n, (24, 12, 6)[s.q])
    for a, b in zip(js, js[1:]):
        A_, B_ = at(a), at(b)
        for (i, j_) in ((2 * m - 1, m),):  # the white back
            p = [(A_[m][0] + 0.25, 4 + a * fh, A_[m][1] - 0.25), (A_[2 * m - 1][0] - 0.25, 4 + a * fh, A_[m][1] - 0.25), (B_[2 * m - 1][0] - 0.25, 4 + b * fh, B_[m][1] - 0.25), (B_[m][0] + 0.25, 4 + b * fh, B_[m][1] - 0.25)]
            s.quad(*p, LIMEW)
            for q, sg in ((m, 1), (2 * m - 1, -1)):
                x0, x1 = A_[q][0] + sg * 0.25, B_[q][0] + sg * 0.25
                z0, z1 = A_[q][1] - 0.25, B_[q][1] - 0.25
                f0, f1 = 0.7, 0.7
                Q = [(x0, 4 + a * fh, z0 + 2.0 + f0), (x0, 4 + a * fh, z0), (x1, 4 + b * fh, z1), (x1, 4 + b * fh, z1 + 2.0 + f1)]
                s.quad(*(Q if sg > 0 else Q[::-1]), LIMEW)
                F_ = [(x0 - sg * 0.5, 4 + a * fh, z0 + 2.7), (x0, 4 + a * fh, z0 + 2.7), (x1, 4 + b * fh, z1 + 2.7), (x1 - sg * 0.5, 4 + b * fh, z1 + 2.7)]
                s.quad(*(F_ if sg > 0 else F_[::-1]), LIMEW)
    y = 4 + n * fh
    plate(s, at(n), y, 0.6, CHALKW, 0.5)
    s.rod([(1.6, y + 0.4, -0.6), (2.4, y + 5.5, -0.4)], 0.22, CHALKW, seg=(6, 4, 3)[s.q], scale=[1, 0.2])
    s.lay(14, 10, y + 5.5)


def foldTower(s):
    """A round tower whose balconies swell and sink like cloth in the wind, white bands over blue."""
    n, k, fh = 24, (30, 16, 10)[s.q], 3.2
    foot(s, 11, 4.0, CHALKW, 4)
    at = lambda j: ring(k, 4.3 - 0.5 * j / n)
    loft(s, at, 4.0, n, fh, tone=CURTAIN.but(c=0xa8d0ec))
    a = np.arange(k) / k * TAU
    for j in range(1, n + 1, (1, 2, 4)[s.q]):
        r = 4.3 - 0.5 * j / n + 0.95 + 0.6 * np.sin(a * 3 + j * 0.42)
        plate(s, np.stack([np.sin(a) * r, np.cos(a) * r], 1), 4.0 + j * fh - 0.25, 0.62 if s.q < 2 else 1.4, LIMEW)
    y = 4 + n * fh
    t = np.linspace(0, math.pi / 2, (7, 4, 3)[s.q])
    s.lathe(None, Tone(COB, "slate", 0.6), smooth=np.stack([3.6 * np.cos(t) + 0.02, y + 0.35 + 2.8 * np.sin(t)], 1), seg=k)
    s.lay(12.5, 12.5, y + 3.4)


def snailTower(s):
    """The landmark: a white tower like a tall shell, a ramp winding round it from the rock to a room of glass at its top,
    flowers over its wall, small arched windows following the ramp. y 0 the rock it stands on."""
    k = (40, 22, 12)[s.q]
    H = 38.0
    R = lambda y: 7.4 * (1 - y / H * 0.62) + 0.5 * math.sin(y * 0.4)
    prof = np.array([(R(y), y) for y in np.linspace(-6, H, (24, 12, 7)[s.q])])
    s.lathe(None, CHALKW, smooth=prof, seg=k)
    turns, n = 5.0, (150, 70, 30)[s.q]
    P = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r)
    for i in range(n):
        f = lambda t: (t * turns * TAU, 0.2 + (H - 3.4) * t)
        (a0, ya), (a1, yb) = f(i / n), f((i + 1) / n)
        ra, rb = R(ya), R(yb)
        w0, w1 = 2.3 - 1.0 * i / n, 2.3 - 1.0 * (i + 1) / n
        s.quad(P(a0, ra + w0, ya), P(a1, rb + w1, yb), P(a1, rb - 0.4, yb), P(a0, ra - 0.4, ya), FLAG)
        s.quad(P(a0, ra + w0, ya - 0.9), P(a1, rb + w1, yb - 0.9), P(a1, rb + w1, yb + 0.95), P(a0, ra + w0, ya + 0.95), CHALKW)
        s.quad(P(a1, rb + w1 - 0.28, yb), P(a0, ra + w0 - 0.28, ya), P(a0, ra + w0 - 0.28, ya + 0.95), P(a1, rb + w1 - 0.28, yb + 0.95), CHALKW)
        s.quad(P(a0, ra + w0, ya + 0.95), P(a1, rb + w1, yb + 0.95), P(a1, rb + w1 - 0.28, yb + 0.95), P(a0, ra + w0 - 0.28, ya + 0.95), CHALKW)
        s.quad(P(a1, rb + w1, yb - 0.9), P(a0, ra + w0, ya - 0.9), P(a0, ra - 0.3, ya - 1.9), P(a1, rb - 0.3, yb - 1.9), CHALKW)
        if s.q < 2 and i % (5 if s.q == 0 else 3) == 0 and i:
            with s.at(math.sin(a0) * (ra - 0.05), 0, math.cos(a0) * (ra - 0.05), ry=a0):
                s.m.slab(shape(0, ya + 0.7, 0.75, 1.35, "round", s.q), 0.0, 0.1, Tone(0xffd890, "clean", 0.4, g=0.4), b=0.01, r=0.0, n=1, bn=1)
                if s.q == 0:
                    s.rod([(x, y, 0.12) for x, y in shape(0, ya + 0.7, 0.82, 1.42, "round", 1)], 0.07, paint(COB), seg=4, closed=True)
    ends = []
    for i in range((60, 34, 12)[s.q]):  # the flowers over the ramp's wall
        t = 0.03 + 0.9 * (i + 0.5) / (60, 34, 12)[s.q]
        if math.sin(i * 0.9) < -0.45:
            continue
        a, y = t * turns * TAU, 0.2 + (H - 3.4) * t
        ends.append((np.array(P(a, R(y) + 2.3 - 1.0 * t, y + 0.75 - 0.35 * (i % 3))), 0.72 + 0.2 * math.sin(i * 2.1)))
    crown(s.m, s.q, ends, BOUG, 0.34, (1.0, 1.4, 1.1)[s.q], 0.85)
    # The room at the top: a ring of arches, glass and a light, under a cobalt cap.
    r = R(H) + 1.5
    s.cyl(0, H - 1.4, 0, r, 1.4, CHALKW, top=r + 0.5, seg=k, n=0)
    s.cyl(0, H, 0, r + 0.6, 0.3, CHALKW, seg=k, n=0)
    s.cyl(0, H + 0.3, 0, r - 0.5, 3.6, CURTAIN.but(c=0xffe6b0) if s.q == 2 else Tone(0xffdf9a, "clean", 0.25, g=0.7), seg=(18, 12, 8)[s.q], n=0)
    m = 10
    for i in range(m):
        a = i / m * TAU
        s.rod([P(a, r - 0.1, H + 0.3), P(a, r - 0.1, H + 3.6)], 0.2, CHALKW, seg=(7, 4, 3)[s.q])
        if s.q < 2:
            b = (i + 1) / m * TAU
            v = np.linspace(0, math.pi, 7)
            pa, pb = np.array(P(a, r - 0.1, 0)), np.array(P(b, r - 0.1, 0))
            s.rod([pa + (pb - pa) * (1 - math.cos(q)) / 2 + (0, H + 2.7 + 0.75 * math.sin(q), 0) for q in v], 0.13, CHALKW, seg=(5, 3)[s.q])
    s.cyl(0, H + 3.6, 0, r + 0.35, 0.4, CHALKW, seg=k, n=0)
    t = np.linspace(0, 1, (10, 6, 4)[s.q])
    s.lathe(None, Tone(COB, "slate", 0.55), smooth=np.stack([(r + 0.1) * (1 - t) ** 0.6 + 0.03, H + 4.0 + 5.2 * t ** 1.1], 1), seg=k)
    s.ball(0, H + 9.4, 0, 0.42, BRASSY, seg=(10, 6, 5)[s.q], rings=(7, 5, 4)[s.q])
    s.lay(20, 20, H + 10)


NEAR = [cubeHouse, vaultHouse, shellHouse, loggiaHouse, potShop, sailMill, terraceCafe, caveHouse, boatGarage]
BLOCKS = [stackFlats, archFlats, waveHall, cubeTower, sailBlade, foldTower, snailTower]
