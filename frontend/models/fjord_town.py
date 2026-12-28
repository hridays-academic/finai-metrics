"""
The northern fjord's houses (phase 41): upright boards in ox red, ochre, white and sea blue, roofs of turf with flowers on
them, stone feet, lofts that lean out, boat sheds standing in the water. Grown: towers of pale timber and green glass.
Nothing here is a copy of a real building, and nothing is a place of worship.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from canyon_town import gable

OXRED = 0xa8322a
OCHRE = 0xe0a23a
CHALK = 0xf4efe4
SEAB = 0x3a6a94
PINEG = 0x3f6a54
BOARD = Tone(0xffffff, "planks", 1.0)
TRIMW = Tone(0xfaf7f0, "planks", 0.6)
TAR = Tone(0x4a3a34, "planks", 0.85)
LOG = Tone(0x9a6f4a, "wood", 0.85)
GREYW = Tone(0xb8aea0, "planks", 0.9)
FIELDST = Tone(0x8a9098, "stone", 0.95)
TURF = Tone(0x6f9a44, "turf", 0.95)
SLATEB = Tone(0x4f5a66, "slate", 0.75)
PINEW = Tone(0xdab888, "planks", 0.7)
COPG = Tone(0x5fa890, "seam", 0.6, 0.2)


def turfroof(s, w, d, y, h, over=0.7, x=0.0, z=0.0, ry=0.0, flowers=True, trim=TRIMW):
    """A roof of growing grass, thick at its edge, birch bark showing under it, small flowers all over it."""
    with s.at(x, 0, z, ry=ry):
        a, b = w / 2 + over, d / 2 + over
        t = 0.34
        for q in (0, math.pi):
            with s.at(0, 0, 0, ry=q):
                n = (10, 5, 2)[s.q]
                f = lambda u, v: np.stack([-a + 2 * a * u, y - over * h / (d / 2) + (h + over * h / (d / 2)) * v + t + 0.05 * np.sin(u * 23 + v * 9) * (1 - np.abs(2 * v - 1)), b * (1 - v)], -1)
                s.sheet(f, n, (4, 2, 1)[s.q], TURF)
                s.quad((-a, y - over * h / (d / 2) - 0.05, b), (a, y - over * h / (d / 2) - 0.05, b), (a, y - over * h / (d / 2) + t, b), (-a, y - over * h / (d / 2) + t, b), Tone(0x7a6248, "bark", 0.95))
                s.quad((a, y - over * h / (d / 2) - 0.05, b), (-a, y - over * h / (d / 2) - 0.05, b), (-a, y + h - 0.05, 0), (a, y + h - 0.05, 0), PINEW)
                if s.q < 2 and flowers:
                    for i in range((34, 14)[s.q]):
                        u, v = (i * 0.618034) % 1, (i * 0.381966 + 0.1) % 1
                        p = f(np.array(u), np.array(0.06 + 0.88 * v))
                        s.ball(float(p[0]), float(p[1]) + 0.06, float(p[2]), 0.12 if s.q == 0 else 0.17, Tone([0xf6d64a, 0xfaf6ea, 0xc89af0, 0x8fb858, 0xf6d64a][i % 5], "turf", 0.95), seg=5, rings=3)
        yy = y - over * h / (d / 2)
        for sg in (-1, 1):  # the boards along the gables
            for q in (-1, 1):
                s.quad(*[(sg * (a + 0.02), v, w_) for w_, v in ((q * b, yy - 0.15), (0, y + h - 0.12), (0, y + h + t + 0.06), (q * b, yy + t + 0.06))][:: 1 if sg * q < 0 else -1], trim)
                s.quad(*[(sg * (a - 0.06), v, w_) for w_, v in ((q * b, yy - 0.15), (0, y + h - 0.12), (0, y + h + t + 0.06), (q * b, yy + t + 0.06))][:: -1 if sg * q < 0 else 1], trim)


def boards(s, w, d, y0, y1, c, ops, cx=0.0, cz=0.0, trim=TRIMW, deep=0.2):
    """Walls of upright boards with white corner boards."""
    storey(s, w, d, y0, y1, BOARD.but(c=c), ops, cx=cx, cz=cz, deep=deep, trim=trim)
    if s.q < 2:
        for x in (-1, 1):
            for z in (-1, 1):
                s.box(cx + x * w / 2 - 0.13, y0, cz + z * d / 2 - 0.13, 0.26, y1 - y0, 0.26, trim, n=0, skip="yY")


def base_(s, w, d, h=0.5, cx=0.0, cz=0.0):
    s.box(cx - w / 2 - 0.12, 0, cz - d / 2 - 0.12, w + 0.24, h, d + 0.24, FIELDST, b=0.07, n=n_(s), skip="y")


def doorstep(s, x, z, h=0.5, w=1.8):
    n = 2
    for i in range(n):
        s.box(x - w / 2, 0, z + i * 0.34, w, h * (n - i) / (n + 0.6), 0.36, FIELDST, b=0.04, n=n_(s), skip="y")


def stack_(s, x, z, y0, y1, w=0.75):
    s.box(x - w / 2, y0, z - w / 2, w, y1 - y0, w, FIELDST, b=0.05, n=n_(s), skip="y")
    s.box(x - w / 2 - 0.1, y1, z - w / 2 - 0.1, w + 0.2, 0.18, w + 0.2, SLATEB, b=0.03, n=n_(s))


W = lambda x, y, w=1.0, h=1.3, **k: win(x, y, w, h, tone=TRIMW, trim=TRIMW, **k)


def turfHouse(s):
    """The ox-red farmhouse: a long low house under a thick roof of grass and flowers, white window frames, a bench outside."""
    w, d = 11.4, 6.6
    base_(s, w, d)
    boards(s, w, d, 0.5, 3.5, OXRED, {"f": [door(0, 0.55, 1.15, 2.2, tone=Tone(0x2f5a4a, "planks", 0.6)), W(-3.9, 1.3), W(-2.1, 1.3), W(2.1, 1.3), W(3.9, 1.3)], "r": [W(-1.4, 1.3), W(1.4, 1.3)], "l": [W(-1.4, 1.3), W(1.4, 1.3)], "b": [W(-3, 1.3), W(3, 1.3)]})
    turfroof(s, w, d, 3.45, 3.0)
    for q in (-1, 1):
        gable(s, q * (w / 2 - 0.02), 3.45, 0, d, 2.9, BOARD.but(c=OXRED), q)
        with s.at(q * (w / 2), 0, 0, ry=q * math.pi / 2):
            s.pane(0, 4.05, 0.9, 1.0, 0.03, "room")
            s.box(-0.55, 3.95, 0, 1.1, 0.1, 0.1, TRIMW, n=0)
            s.box(-0.55, 5.05, 0, 1.1, 0.1, 0.1, TRIMW, n=0)
            for x in (-0.55, 0.45):
                s.box(x, 3.95, 0, 0.1, 1.2, 0.1, TRIMW, n=0)
    stack_(s, 2.6, 0, 5.6, 7.6)
    doorstep(s, 0, d / 2)
    # (The little roof over the door, on two turned posts.)
    for x in (-0.95, 0.95):
        s.rod([(x, 0.3, d / 2 + 0.95), (x, 2.9, d / 2 + 0.95)], 0.08, TRIMW, seg=(7, 4, 3)[s.q])
    roof(s, 1.9, 1.5, 2.95, 0.8, SLATEB, over=0.18, ridge=1, z=d / 2 + 0.55, ry=math.pi / 2, under=TRIMW)
    if s.q < 2:
        s.box(-4.6, 0.45, d / 2 + 0.25, 1.9, 0.1, 0.45, PINEW, n=0)
        for x in (-4.4, -2.9):
            s.box(x - 0.06, 0, d / 2 + 0.3, 0.12, 0.45, 0.35, PINEW, n=0)
    s.lay(12.8, 9.4, 7.8)


def loftHouse(s):
    """A storehouse of dark logs on stone mushrooms: small below, its loft leaning out all round, carved posts."""
    w, d = 5.6, 5.4
    for x in (-2.3, 0, 2.3):
        for z in (-2.2, 2.2):
            s.cyl(x, 0, z, 0.3, 0.6, FIELDST, top=0.22, seg=(9, 6, 4)[s.q], n=0)
            s.cyl(x, 0.6, z, 0.52, 0.16, FIELDST, seg=(10, 6, 5)[s.q], n=n_(s))
    s.box(-w / 2, 0.76, -d / 2, w, 0.3, d, LOG, b=0.04, n=n_(s))
    n = (9, 5, 0)[s.q]
    storey(s, w - 0.3, d - 0.3, 1.0, 3.9, LOG.but(layer="planks", c=0x8a5a3a), {"f": [door(0, 1.05, 1.1, 2.1, "round", tone=Tone(0x2f7a74, "planks", 0.6))], "r": [W(0, 1.9, 0.8, 0.9)], "l": [W(0, 1.9, 0.8, 0.9)], "b": []}, deep=0.28, trim=PINEW)
    for i in range(n):  # the logs' round backs and their crossed ends
        y = 1.15 + i * 2.75 / max(1, n - 1)
        for z in (-d / 2 + 0.1,):
            s.rod([(-w / 2 - 0.35, y, z), (w / 2 + 0.35, y, z)], 0.17, LOG, seg=(7, 4)[s.q])
        for x in (-w / 2 + 0.1, w / 2 - 0.1):
            for a, b in ((-d / 2 - 0.35, -0.6), (0.6, d / 2 + 0.35)):
                s.rod([(x, y, a), (x, y, b)], 0.17, LOG, seg=(7, 4)[s.q])
    W2, D2 = 7.4, 7.0
    s.box(-W2 / 2, 3.9, -D2 / 2, W2, 0.3, D2, LOG, b=0.05, n=n_(s))
    storey(s, W2, D2, 4.2, 6.9, BOARD.but(c=0xa06a42), {"f": [W(-2.0, 4.9, 0.9, 1.1), W(0, 4.9, 0.9, 1.1), W(2.0, 4.9, 0.9, 1.1)], "r": [W(-1.6, 4.9, 0.9, 1.1), W(1.6, 4.9, 0.9, 1.1)], "l": [W(-1.6, 4.9, 0.9, 1.1), W(1.6, 4.9, 0.9, 1.1)], "b": [W(0, 4.9, 0.9, 1.1)]}, deep=0.18, trim=PINEW)
    for x in (-W2 / 2, W2 / 2):
        for z in (-D2 / 2, D2 / 2):
            s.rod([(x * 0.72, 3.0, z * 0.74), (x * 0.98, 4.1, z * 0.98)], 0.13, LOG, seg=(6, 4, 3)[s.q])
            s.rod([(x, 4.1, z), (x, 6.9, z)], 0.18, LOG, seg=(8, 5, 4)[s.q])
    turfroof(s, D2, W2, 6.85, 2.6, 0.75, ry=math.pi / 2, trim=LOG)
    for q in (-1, 1):
        with s.at(0, 0, 0, ry=math.pi / 2):
            gable(s, q * (D2 / 2 - 0.02), 6.85, 0, W2, 2.5, BOARD.but(c=0xa06a42), q)
    for i in range(3):
        s.box(-0.9, 0, d / 2 + 0.1 + i * 0.36, 1.8, 0.8 - i * 0.26, 0.38, FIELDST, b=0.04, n=n_(s), skip="y")
    s.lay(8.8, 9.0, 9.9)


def boatShed(s):
    """A boat shed: tarred boards, wide doors open on a clinker boat, floats and nets along the wall."""
    w, d = 7.6, 9.4
    base_(s, w, d, 0.35)
    storey(s, w, d, 0.35, 3.5, TAR, {"f": [gap(0, 0.36, 4.4, 2.9)], "r": [W(-2, 1.3), W(1.6, 1.3)], "l": [W(-2, 1.3), W(1.6, 1.3)], "b": []}, deep=0.22, trim=TRIMW, room=4.5)
    s.box(-w / 2 + 0.25, 0.36, -d / 2 + 0.25, w - 0.5, 0.05, d - 0.5, GREYW, n=0)
    s.quad((-w / 2 + 0.23, 0.35, -1.0), (w / 2 - 0.23, 0.35, -1.0), (w / 2 - 0.23, 3.5, -1.0), (-w / 2 + 0.23, 3.5, -1.0), Tone(0x6a5444, "planks", 0.95))
    roof(s, d, w, 3.45, 3.3, SLATEB, over=0.5, ridge=1, ry=math.pi / 2, under=PINEW, cap=SLATEB)
    with s.at(0, 0, 0, ry=math.pi / 2):
        for q in (-1, 1):
            gable(s, q * (d / 2 - 0.02), 3.45, 0, w, 3.25, TAR, q)
    s.pane(0, 4.4, 1.0, 1.1, d / 2 + 0.02, "room")
    for a in (-0.6, 0.5):
        s.box(a, 4.3, d / 2, 0.1, 1.3, 0.1, TRIMW, n=0)
    for y in (4.3, 5.5):
        s.box(-0.6, y, d / 2, 1.2, 0.1, 0.1, TRIMW, n=0)
    for q in (-1, 1):  # the doors, swung open
        with s.at(q * 2.25, 0, d / 2 + 0.02, ry=-q * 0.5 if q > 0 else 0.5):
            s.box(0 if q > 0 else -2.1, 0.4, 0, 2.1, 2.85, 0.1, Tone(OXRED, "planks", 0.7), n=0)
            s.box(0 if q > 0 else -2.1, 1.0, 0.1, 2.1, 0.14, 0.05, TRIMW, n=0)
            s.box(0 if q > 0 else -2.1, 2.5, 0.1, 2.1, 0.14, 0.05, TRIMW, n=0)
    with s.at(0, 0.65, 2.6, ry=-math.pi / 2):
        clinker(s, 5.4, 0.85, CHALK)
    if s.q < 2:
        for i in range(7):
            s.ball(w / 2 + 0.16, 2.6 - 0.1 * (i % 2), -3.6 + i * 0.42, 0.2, Tone([0xf07a2a, 0xf4d24a, 0xd8402f][i % 3], "clean", 0.5), seg=(8, 5)[s.q], rings=(6, 4)[s.q])
    s.lay(9.0, 12, 7.2)


def clinker(s, L, hw, c, tone2=0xa8322a):
    """An open boat with a pointed stem and stern, planks overlapping; along x, y 0 its keel."""
    n = (18, 10, 6)[s.q]
    m = (6, 4, 2)[s.q]
    x = np.linspace(-1, 1, n)
    wide = hw * np.maximum(0.02, 1 - np.abs(x) ** 2.4)
    keel = 0.5 * np.abs(x) ** 3
    rim = 0.8 + 0.6 * np.abs(x) ** 3
    for sg in (-1, 1):
        for j in range(m):
            a, b = j / m, (j + 1) / m
            f = lambda t: (wide * np.sin(t * math.pi / 2) ** 0.8, keel + (rim - keel) * t ** 1.4)
            (wa, ya), (wb, yb) = f(a), f(b)
            wb = wb + 0.03
            t = Tone(tone2 if j == m - 1 else c, "planks", 0.6 if j == m - 1 or c != 0xffffff else 1.0)
            for i in range(n - 1):
                q = [(x[i] * L / 2, ya[i], sg * wa[i]), (x[i + 1] * L / 2, ya[i + 1], sg * wa[i + 1]), (x[i + 1] * L / 2, yb[i + 1], sg * wb[i + 1]), (x[i] * L / 2, yb[i], sg * wb[i])]
                q = q if sg > 0 else q[::-1]
                if np.linalg.norm(np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0]))) + np.linalg.norm(np.cross(np.subtract(q[2], q[0]), np.subtract(q[3], q[0]))) < 1e-7:
                    continue
                s.quad(*q, t, under=PINEW)
        s.rod(np.stack([x * L / 2, rim + 0.02, sg * (wide + 0.02)], 1), 0.05, PINEW, seg=(5, 3, 3)[s.q])
    for q in (-1, 1):
        s.rod([(q * L / 2 * 0.98, 0.4, 0), (q * L / 2 * 1.03, 1.0, 0), (q * L / 2 * 1.05, 1.75, 0)], 0.06, PINEW, seg=(5, 4, 3)[s.q])
    if s.q < 2:
        for q in (-0.45, 0, 0.45):
            z = hw * (1 - abs(q) ** 2.4) * 0.92
            s.box(q * L / 2 - 0.14, 0.58, -z, 0.28, 0.06, 2 * z, PINEW, n=0)


def gableShop(s):
    """The harbour store: tall and narrow in ochre, a hoist beam under the gable, a shop below with a striped blind."""
    w, d = 7.0, 8.2
    base_(s, w, d)
    boards(s, w, d, 0.5, 3.7, OCHRE, {"f": [shop(-1.4, 0.75, 2.9, 2.4, seed=51, roll=False), door(1.9, 0.55, 1.15, 2.3, tone=Tone(0x2f4f6a, "planks", 0.6))], "r": [W(-2, 1.4), W(1.5, 1.4)], "l": [W(-2, 1.4), W(1.5, 1.4)], "b": []})
    boards(s, w, d, 3.7, 6.9, OCHRE, {"f": [W(-2.1, 4.6), W(0, 4.4, 1.2, 1.9), W(2.1, 4.6)], "r": [W(-2, 4.6), W(1.5, 4.6)], "l": [W(-2, 4.6), W(1.5, 4.6)], "b": [W(0, 4.6)]})
    s.box(-w / 2 - 0.12, 3.6, -d / 2 - 0.12, w + 0.24, 0.2, d + 0.24, TRIMW, n=0)
    roof(s, d, w, 6.9, 4.2, SLATEB, over=0.5, ridge=1, ry=math.pi / 2, under=TRIMW, rows=0.36)
    with s.at(0, 0, 0, ry=math.pi / 2):
        for q in (-1, 1):
            gable(s, q * (d / 2 - 0.02), 6.9, 0, w, 4.1, BOARD.but(c=OCHRE), q)
    z = d / 2
    s.pane(0, 7.5, 1.1, 1.5, z + 0.02, "room")
    for a in (-0.65, 0.55):
        s.box(a, 7.4, z, 0.1, 1.7, 0.1, TRIMW, n=0)
    for y in (7.4, 9.0):
        s.box(-0.65, y, z, 1.3, 0.1, 0.1, TRIMW, n=0)
    s.box(-0.12, 9.8, z - 0.2, 0.24, 0.24, 1.6, LOG, b=0.03, n=n_(s))
    s.rod([(0, 9.8, z + 1.2), (0, 6.6, z + 1.2)], 0.035, ROPE, seg=3)
    s.cbox(0, 6.0, z + 1.2, 0.7, 0.6, 0.7, PINEW, b=0.04, n=n_(s))
    s.quad((-3.0, 2.6, z + 1.5), (0.2, 2.6, z + 1.5), (0.2, 3.35, z + 0.05), (-3.0, 3.35, z + 0.05), Tone(0xf6f1e6, "stripe", 0.9), under=Tone(0xe8d8c0, "canvas", 0.9))
    doorstep(s, 1.9, z)
    if s.q < 2:
        for i, x in enumerate((-2.7, -1.9, -1.1)):
            s.cbox(x, 0, z + 0.7, 0.7, 0.45, 0.6, PINEW, b=0.03, n=n_(s))
            for q in range(4):
                s.ball(x - 0.2 + 0.14 * q, 0.5, z + 0.6 + 0.15 * (q % 2), 0.12, Tone([0xc8d4dc, 0xd8402f, 0xf4c23a][i], "clean", 0.45), seg=6, rings=4)
    s.lay(8.2, 11, 11.3)


def twinHouse(s):
    """Two gables side by side in white and sea blue, a glazed porch between them full of plants."""
    d = 7.4
    for x, c, h in ((-3.7, CHALK, 6.2), (3.7, SEAB, 5.6)):
        w = 5.4
        base_(s, w, d, cx=x)
        boards(s, w, d, 0.5, h, c, {"f": [W(x_, y, 1.0, 1.35) for x_ in (-1.3, 1.3) for y in (1.3, h - 2.0)], "r": [W(q, y, 1.0, 1.3) for q in (-1.8, 1.8) for y in (1.3, h - 2.0)], "l": [W(q, y, 1.0, 1.3) for q in (-1.8, 1.8) for y in (1.3, h - 2.0)], "b": []}, cx=x)
        roof(s, d, w, h, 3.0, SLATEB, over=0.45, ridge=1, x=x, ry=math.pi / 2, under=TRIMW, rows=0.36)
        with s.at(x, 0, 0, ry=math.pi / 2):
            for q in (-1, 1):
                gable(s, q * (d / 2 - 0.02), h, 0, w, 2.9, BOARD.but(c=c), q)
        s.pane(x, h + 0.7, 0.8, 0.9, d / 2 + 0.02, "room")
        s.box(x - 0.5, h + 0.62, d / 2, 1.0, 0.09, 0.09, TRIMW, n=0)
    s.box(-1.0, 0, -1.6, 2.0, 0.45, 4.6, FIELDST, n=0)
    s.box(-1.05, 0.45, -1.4, 2.1, 3.2, 0.1, BOARD.but(c=CHALK), n=0)
    for x in (-0.95, 0, 0.95):
        s.box(x - 0.06, 0.45, 2.8, 0.12, 2.9, 0.12, TRIMW, n=0)
    s.pane(-0.48, 0.5, 0.85, 2.8, 2.84, "room")
    s.box(0.05, 0.5, 2.78, 0.9, 2.7, 0.06, Tone(OXRED, "planks", 0.6), n=0)
    s.quad((-1.05, 3.3, 3.1), (1.05, 3.3, 3.1), (1.05, 3.9, -1.5), (-1.05, 3.9, -1.5), COPG, under=TRIMW)
    doorstep(s, 0.5, 3.0, 0.45, 1.5)
    stack_(s, -5.0, -1.2, 7.4, 10.2)
    s.lay(13.6, 9.8, 10.4)


def netLoft(s):
    """The net maker's: a long shed on posts with an open side, nets in blue and orange hung to dry, stairs outside."""
    w, d = 11.6, 5.4
    for x in np.linspace(-w / 2 + 0.3, w / 2 - 0.3, 5):
        for z in (-d / 2 + 0.3, d / 2 - 0.3):
            s.rod([(x, 0, z), (x, 6.0, z)], 0.17, LOG, seg=(8, 5, 3)[s.q])
    s.box(-w / 2, 0, -d / 2, w, 2.9, 0.25, TAR, n=0)
    s.box(-w / 2, 0, -d / 2, 4.0, 2.9, d - 0.2, TAR, n=0)
    with s.at(-w / 2 + 2.0, 0, d / 2 - 0.2):
        s.box(-0.55, 0.05, 0, 1.1, 2.2, 0.08, Tone(0x2f7a74, "planks", 0.6), n=0)
        s.pane(1.25, 1.0, 0.8, 1.0, 0.04, "room")
    deck(s, -w / 2 - 0.2, -d / 2 - 0.2, w / 2 + 0.2, d / 2 + 0.9, 3.05, GREYW)
    boards(s, w - 4.0, d - 0.6, 3.05, 5.9, OXRED, {"f": [W(-2.5, 3.9), door(0, 3.1, 1.1, 2.1, tone=TRIMW, plain=True), W(2.5, 3.9)], "r": [W(0, 3.9)], "l": [W(0, 3.9)], "b": [W(0, 3.9)]}, cx=2.0)
    turfroof(s, w, d, 5.9, 2.1, 0.7)
    for q in (-1, 1):
        gable(s, w / 2 - 0.22 if q > 0 else -1.78, 5.9, 0, d - 0.6, 1.95, BOARD.but(c=OXRED), q)
    for i, (x0, x1, c) in enumerate(((-1.4, 1.9, 0x2f7fc0), (2.2, 5.4, 0xf07a2a))):
        f = lambda u, v: np.stack([x0 + (x1 - x0) * u, 2.8 - (2.0 + 0.3 * np.sin(u * 9)) * v, d / 2 - 0.25 + 0.16 * np.sin(u * 12) * v], -1)
        s.sheet(f, (14, 7, 3)[s.q], 3, Tone(c, "weave", 0.95))
        s.sheet(lambda u, v: f(1 - u, v), (14, 7, 3)[s.q], 3, Tone(c, "weave", 0.95))
    n = 9
    for i in range(n if s.q < 2 else 3):
        k = i / ((n if s.q < 2 else 3) - 1)
        s.box(-w / 2 - 1.3, 0.2 + 2.7 * k, d / 2 + 0.7 - 3.2 * k, 1.1, 0.1, 0.4, PINEW, n=0)
    s.lay(14.2, 8.2, 8.6)


def bakeHouse(s):
    """The bakery: round-cornered, white, one big stone oven at its end that steams, loaves in the window."""
    w, d = 9.4, 6.8
    base_(s, w, d)
    boards(s, w, d, 0.5, 3.8, CHALK, {"f": [shop(-2.3, 0.85, 3.2, 2.2, seed=57, roll=False), door(0.7, 0.55, 1.2, 2.3, tone=Tone(SEAB, "planks", 0.6)), W(3.0, 1.4, 1.2, 1.4)], "r": [W(1.4, 1.4)], "l": [W(0, 1.4)], "b": []}, trim=Tone(SEAB, "planks", 0.6))
    roof(s, w, d, 3.8, 3.4, SLATEB, over=0.55, ridge=0.55, lift=0.0, under=TRIMW, rows=0.36)
    for x in (-1.9, 1.9):  # dormers
        with s.at(x, 0, 1.2):
            storey(s, 1.7, 1.9, 4.5, 6.0, BOARD.but(c=CHALK), {"f": [W(0, 4.8, 0.9, 0.95)], "r": [], "l": []}, cz=0.6, deep=0.14, sides="frl", trim=TRIMW)
            roof(s, 2.4, 1.7, 6.0, 0.8, SLATEB, over=0.2, ridge=1, z=0.3, ry=math.pi / 2, under=TRIMW)
            s.add(np.array([[-0.85, 6.0, 1.56], [0.85, 6.0, 1.56], [0, 6.75, 1.56]]), np.tile([0, 0, 1.0], (3, 1)), np.array([[0, 0], [1, 0], [0.5, 0.6]], float), np.array([[0, 1, 2]]), BOARD.but(c=CHALK))
    k = (22, 12, 8)[s.q]
    with s.at(w / 2 + 0.6, 0, -0.6):
        s.lathe([(1.75, 0), (1.75, 1.6), (1.3, 2.9), (0.7, 3.8), (0.55, 8.2), (0.7, 8.2), (0.7, 8.5), (0.4, 8.5)], FIELDST, r=0.05, n=1, seg=k)
    doorstep(s, 0.7, d / 2)
    s.quad((-4.1, 3.0, d / 2 + 1.3), (-0.5, 3.0, d / 2 + 1.3), (-0.5, 3.6, d / 2 + 0.05), (-4.1, 3.6, d / 2 + 0.05), Tone(0xf4c25a, "stripe", 0.9), under=Tone(0xf0dcb4, "canvas", 0.9))
    s.lay(12.6, 9.4, 8.7)


def saunaHut(s):
    """A sauna like a barrel lying down, grass round its feet, a deck with a tub, birch logs stacked beside it."""
    deck(s, -5.0, -3.0, 5.0, 3.6, 0.35, GREYW)
    s.box(-5.0, 0, -3.0, 10.0, 0.2, 6.6, FIELDST, n=0, skip="y")
    k = (24, 14, 9)[s.q]
    a = np.arange(k + 1) / k * TAU
    R, L = 2.1, 5.2
    with s.at(-1.6, 2.35, -0.2):
        for i in range(k):
            p, q = (math.cos(a[i]) * R, math.sin(a[i]) * R), (math.cos(a[i + 1]) * R, math.sin(a[i + 1]) * R)
            s.quad((p[0], p[1], -L / 2), (p[0], p[1], L / 2), (q[0], q[1], L / 2), (q[0], q[1], -L / 2), Tone([0xc48a58, 0xb87c4c][i % 2], "wood", 0.8), under=PINEW)
        for z in (-L / 2 + 0.5, 0, L / 2 - 0.5):
            with s.at(0, 0, z, rx=math.pi / 2):
                s.torus(0, 0, 0, R + 0.03, 0.06, IRONB, seg=k, tube=4)
        with s.at(0, 0, L / 2 - 0.35):
            s.m.slab([(math.cos(q) * R * 0.98, math.sin(q) * R * 0.98) for q in a[:-1]], -0.1, 0.1, PINEW, b=0, r=0.0, n=1, bn=1)
            s.box(-0.5, -1.7, 0.02, 1.0, 2.5, 0.1, Tone(OXRED, "planks", 0.7), n=0)
            s.pane(1.15, -0.3, 0.7, 0.8, 0.04, "room")
            s.pane(-1.15, -0.3, 0.7, 0.8, 0.04, "room")
        s.cyl(0.6, R - 0.15, -1.2, 0.2, 1.7, IRONB, seg=(9, 6, 4)[s.q], n=0)
        s.cyl(0.6, R + 1.5, -1.2, 0.38, 0.3, IRONB, top=0.03, seg=(9, 6, 4)[s.q], n=0)
    for z in (-2.0, 1.6):
        s.box(-3.4, 0.35, z - 0.15, 3.6, 0.5, 0.3, LOG, n=0)
    s.cyl(2.9, 0.35, 0.9, 1.25, 1.1, Tone(0xb87c4c, "planks", 0.8), seg=(20, 11, 7)[s.q], n=0)
    for y in (0.6, 1.2):
        s.torus(2.9, y, 0.9, 1.27, 0.05, IRONB, seg=(20, 11, 7)[s.q], tube=3)
    s.cyl(2.9, 1.38, 0.9, 1.12, 0.03, Tone(0x5fb8c8, "clean", 0.1), seg=(20, 11, 7)[s.q], n=0)
    for i in range((22, 10, 5)[s.q]):  # the woodpile
        r, c = i // 7, i % 7
        with s.at(1.4 + c * 0.44 + 0.2 * (r % 2), 0.6 + r * 0.4, -2.3, rx=math.pi / 2):
            s.cyl(0, -0.5, 0, 0.21, 1.0, Tone(0xefe8da, "bark", 0.9), seg=(8, 5, 4)[s.q], n=0)
    s.lay(10.4, 7.2, 6.6)


def lampKeeper(s):
    """The pilot's house: white boards, a room of glass on the roof with a lamp in it, a flagpole without a flag."""
    w, d = 7.8, 7.4
    base_(s, w, d)
    boards(s, w, d, 0.5, 3.6, CHALK, {"f": [door(0, 0.55, 1.2, 2.3, tone=Tone(OXRED, "planks", 0.6)), W(-2.4, 1.4), W(2.4, 1.4)], "r": [W(-1.8, 1.4), W(1.8, 1.4)], "l": [W(-1.8, 1.4), W(1.8, 1.4)], "b": [W(0, 1.4)]}, trim=Tone(OXRED, "planks", 0.6))
    boards(s, w, d, 3.6, 6.4, CHALK, {"f": [W(-2.4, 4.4), W(0, 4.4), W(2.4, 4.4)], "r": [W(-1.8, 4.4), W(1.8, 4.4)], "l": [W(-1.8, 4.4), W(1.8, 4.4)], "b": [W(0, 4.4)]}, trim=Tone(OXRED, "planks", 0.6))
    roof(s, w, d, 6.4, 2.0, SLATEB, over=0.55, ridge=0.02, under=TRIMW, rows=0.36)
    k = 8
    s.cyl(0, 7.6, 0, 1.55, 0.9, Tone(OXRED, "planks", 0.7), seg=k, n=n_(s))
    s.cyl(0, 8.5, 0, 1.95, 0.16, TRIMW, seg=k, n=0)
    for i in range(k):
        t = (i + 0.5) / k * TAU
        s.rod([(math.sin(t) * 1.4, 8.6, math.cos(t) * 1.4), (math.sin(t) * 1.4, 10.4, math.cos(t) * 1.4)], 0.07, TRIMW, seg=(5, 3, 3)[s.q])
        if s.q < 2:
            u = (i + 1.5) / k * TAU
            s.rod([(math.sin(t) * 1.9, 9.4, math.cos(t) * 1.9), (math.sin(u) * 1.9, 9.4, math.cos(u) * 1.9)], 0.04, TRIMW, seg=3)
            s.rod([(math.sin(t) * 1.9, 8.6, math.cos(t) * 1.9), (math.sin(t) * 1.9, 9.4, math.cos(t) * 1.9)], 0.04, TRIMW, seg=3)
    s.cyl(0, 8.7, 0, 0.55, 1.4, Tone(0xffe2a0, "clean", 0.3, g=1.0), seg=(12, 8, 6)[s.q], n=0)
    s.cyl(0, 10.35, 0, 1.75, 1.0, COPG, top=0.1, seg=k, n=0)
    s.ball(0, 11.45, 0, 0.2, BRASSY, seg=7, rings=5)
    doorstep(s, 0, d / 2)
    s.lay(9.2, 9.4, 11.7)


# ---------- The grown city ----------

def pierFlats(s):
    """Wharf flats: five steep gables in a row, five colours, balconies over the water side."""
    d, n = 9.0, 4
    cs = [OXRED, CHALK, OCHRE, SEAB, PINEG]
    for i, c in enumerate(cs):
        w, x = 3.05, -6.2 + i * 3.1
        h = (3 + (i * 2) % 3) * 3.0 + 1.0
        s.box(x - w / 2, 0, -d / 2, w, 0.7, d, FIELDST, n=0, skip="y")
        s.box(x - w / 2, 0.7, -d / 2, w, h - 0.7, d, BOARD.but(c=c), n=0, skip="yY")
        for ry in (0, math.pi):
            with s.at(x, 0, 0, ry=ry):
                for j in range(int((h - 0.7) / 3.0 + 0.2)):
                    y = 0.7 + j * 3.0
                    if (i + j) % 2 and j:
                        s.pane(0, y + 0.25, 2.1, 2.2, d / 2 + 0.03, "room")
                        s.box(-1.3, y + 0.05, d / 2, 2.6, 0.14, 1.0, PINEW, n=0)
                        if s.q < 2:
                            s.box(-1.3, y + 0.95, d / 2 + 0.92, 2.6, 0.09, 0.08, TRIMW, n=0)
                            for q in range(6 if s.q == 0 else 3):
                                s.box(-1.27 + q * 2.5 / ((6 if s.q == 0 else 3) - 1), y + 0.18, d / 2 + 0.93, 0.05, 0.8, 0.05, TRIMW, n=0)
                    else:
                        for q in (-0.75, 0.75):
                            s.pane(q, y + 0.8, 0.9, 1.4, d / 2 + 0.03, "room")
                            if s.q < 2:
                                s.box(q - 0.55, y + 0.7, d / 2, 1.1, 0.1, 0.12, TRIMW, n=0)
                                s.box(q - 0.55, y + 2.2, d / 2, 1.1, 0.1, 0.12, TRIMW, n=0)
        roof(s, d, w, h, 2.7, SLATEB, over=0.12, ridge=1, x=x, ry=math.pi / 2, under=TRIMW)
        with s.at(x, 0, 0, ry=math.pi / 2):
            for q in (-1, 1):
                gable(s, q * (d / 2), h, 0, w, 2.65, BOARD.but(c=c), q)
    s.lay(15.8, 11, 19)


def stepFlats(s):
    """Long timber terraces under grass: each floor steps back, the roofs are meadows, big panes to the light."""
    n = 4
    for j in range(n):
        w, d = 15.2 - j * 0.9, 10.0 - j * 1.9
        y, z = j * 3.4, -j * 0.8
        s.box(-w / 2, y, z - d / 2, w, 3.3, d, PINEW.but(c=[0xc89a68, 0xdab888, 0xb88458, 0xdab888][j]), n=0, skip="yY")
        for ry, D in ((0, d), (math.pi, d)):
            with s.at(0, 0, z, ry=ry):
                m = 5
                for i in range(m):
                    s.pane(-w / 2 + (i + 0.5) * w / m, y + 0.35, w / m - 0.7, 2.5, D / 2 + 0.03, "room" if j else "shop")
                    if s.q < 2:
                        s.box(-w / 2 + i * w / m - 0.13, y, D / 2, 0.26, 3.3, 0.3, LOG, n=0)
        for ry in (math.pi / 2, -math.pi / 2):
            with s.at(0, 0, z, ry=ry):
                s.pane(0, y + 0.7, 1.6, 1.8, w / 2 + 0.03, "room")
        s.box(-w / 2 - 0.4, y + 3.3, z - d / 2 - 0.4, w + 0.8, 0.24, d + 0.8, PINEW, b=0.04, n=n_(s))
        s.box(-w / 2 - 0.2, y + 3.5, z - d / 2 - 0.2, w + 0.4, 0.2, d + 0.4, TURF, n=0)
        if s.q < 2:
            for i in range(9):
                s.ball(-w / 2 + 0.7 + i * (w - 1.4) / 8, y + 3.75, z + d / 2 - 0.3, 0.32, LEAFY.but(c=[0x6f9a44, 0xc89af0, 0xf6d64a, 0x4f7a3a][(i + j) % 4]), sy=0.8, seg=6, rings=4)
    s.lay(16.4, 11, 15)


def hullHall(s):
    """The hall of the fjord: a great timber hull turned over, ribs outside, glass at both ends, a grass bank to its door."""
    L, k = 26.0, (22, 13, 8)[s.q]
    a = np.linspace(0.0, math.pi, k)
    n = (13, 9, 6)[s.q]
    x = np.linspace(-1, 1, n)
    wide = 7.2 * (1 - 0.32 * np.abs(x) ** 2.4)
    tall = 12.0 * (1 + 0.16 * np.abs(x) ** 2.2)
    line = lambda i, o=0.0: np.stack([np.full(k, x[i] * L / 2), 0.6 + (tall[i] + o) * np.sin(a) ** 0.85, (wide[i] + o) * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.75], 1)
    s.box(-L / 2 - 0.8, 0, -8.4, L + 1.6, 0.6, 16.8, FIELDST, b=0.08, n=n_(s), skip="y")
    for i in range(n - 1):
        A, B = line(i), line(i + 1)
        for j in range(k - 1):
            s.quad(A[j], B[j], B[j + 1], A[j + 1], Tone([0xb88458, 0xa87448][(j + (i % 2)) % 2], "planks", 0.8), under=PINEW)
    for i in range(n):
        s.rod(line(i, 0.22), 0.24, LOG, seg=(7, 4, 3)[s.q])
    s.rod([(x[i] * L / 2 * 1.02, 0.6 + tall[i] + 0.35, 0) for i in range(n)], 0.4, LOG, seg=(8, 5, 4)[s.q])
    for q, i in ((-1, 0), (1, n - 1)):  # glass ends
        A = line(i)
        A[:, 0] -= q * 0.5
        m = np.array([A[0][0], 0.6, 0])
        V = np.concatenate([[m], A])
        uv = np.stack([3.0 + (V[:, 2] + 8) / 3.2, (V[:, 1] - 0.6) / 3.2], 1)
        F = np.array([[0, 1 + j, 2 + j] for j in range(k - 1)])
        s.add(V, np.tile([float(q), 0, 0], (len(V), 1)), uv, F if q < 0 else F[:, ::-1], CURTAIN.but(c=0xbfe4e0))
        for z in (-3.6, -1.2, 1.2, 3.6):
            s.rod([(A[0][0] + q * 0.1, 0.6, z), (A[0][0] + q * 0.1, 0.6 + tall[i] * (1 - (abs(z) / wide[i]) ** 2.6) ** 0.42, z)], 0.14, LOG, seg=(6, 4, 3)[s.q])
    # The way in, at the side you see: a tall gable of glass standing out of the hull.
    with s.at(0, 0, 6.0):
        for x_ in (-2.6, 2.6):
            s.rod([(x_, 0.6, 2.2), (x_ * 0.05, 8.0, 2.2)], 0.3, LOG, seg=(8, 5, 4)[s.q])
        V = np.array([[-2.4, 0.6, 2.1], [2.4, 0.6, 2.1], [0, 7.5, 2.1]])
        s.add(V, np.tile([0, 0, 1.0], (3, 1)), np.array([[0, 0], [2, 0], [1, 2.4]], float), np.array([[0, 1, 2]]), CURTAIN.but(c=0xffe2b0))
        for q in (-1, 1):
            p = [(q * 2.6, 0.6, 2.3), (0, 8.1, 2.3), (0, 8.1, -2.5), (q * 2.6, 0.6, -0.4)]
            s.quad(*(p if q > 0 else p[::-1]), TURF, under=PINEW)
        s.box(-0.8, 0.6, 2.12, 1.6, 2.6, 0.1, Tone(OXRED, "planks", 0.6), n=0)
        for i in range(3):
            s.box(-3.4, 0, 2.4 + i * 0.7, 6.8, 0.6 - i * 0.2, 0.7, FIELDST, b=0.04, n=n_(s), skip="y")
    s.lay(28, 19, 14.6)


def birchTower(s):
    """A pale tower with dark flecks like a birch's bark, floors turning a little, a garden wood on its roof."""
    n, k = 25, (20, 12, 8)[s.q]
    foot(s, 12, 4.0, PINEW, 4)
    R = lambda j: 5.0 - 0.9 * (j / n) ** 2
    at = lambda j: ring(k, R(j), soft=2.8, turn=j * 0.035)
    loft(s, at, 4.0, n, 3.1)
    for j in range(0, n + 1, (1, 2, 5)[s.q]):
        plate(s, at(j), 4.0 + j * 3.1 - 0.16, 0.42 if s.q < 2 else 0.8, Tone(0xf6f2ea, "planks", 0.6), 0.28)
    if s.q < 2:
        for i in range((170, 80)[s.q]):
            j = (i * 0.618034 % 1) * (n - 1)
            q = int((i * 0.7548) % 1 * k)
            p = at(j)[q] * (1 + 0.22 / R(j))
            t = math.atan2(p[0], p[1])
            with s.at(float(p[0]), 4.0 + int(j) * 3.1, float(p[1]), ry=t):
                s.box(-0.5, 0.2, -0.05, 1.0, 2.7, 0.14, [Tone(0xf6f2ea, "planks", 0.6), Tone(0x3a3634, "planks", 0.8), Tone(0xf6f2ea, "planks", 0.6)][i % 3], n=0)
    y = 4.0 + n * 3.1
    plate(s, at(n), y, 1.0, Tone(0xf6f2ea, "planks", 0.6), 0.4)
    for i in range(7):
        a, q = i * 2.4, 2.9 * math.sqrt((i + 0.4) / 7)
        s.rod([(math.cos(a) * q, y + 0.9, math.sin(a) * q), (math.cos(a) * q, y + 2.8, math.sin(a) * q)], 0.1, Tone(0xefe8da, "bark", 0.9), seg=(5, 3, 3)[s.q])
        s.ball(math.cos(a) * q, y + 3.7, math.sin(a) * q, 1.15, LEAFY.but(c=[0x8fb84a, 0x74a43c, 0xb4cc5a][i % 3]), sy=1.3, seg=(8, 6, 5)[s.q], rings=(6, 5, 4)[s.q])
    s.lay(13, 13, y + 5.3)


def sailTower(s):
    """Two tall sails of white and glass leaning together, timber masts at their edges."""
    n, fh, m = 24, 3.2, (12, 7, 4)[s.q]
    foot(s, 13, 4.0, PINEW, 4, d=10)

    def sail(j, sg):
        t = j / n
        a = np.linspace(-1, 1, m)
        half = 5.6 * (1 - t ** 1.7 * 0.86)
        bow = sg * (0.5 + 3.6 * (1 - a ** 2) * (1 - 0.55 * t))
        x = a * half + sg * 1.1 * t * 2.2
        return ringof(x, bow, sg)

    def ringof(x, bow, sg):
        A = np.stack([x, bow], 1)
        B = np.stack([x, np.full(len(x), sg * 0.3)], 1)
        return np.concatenate([A, B[::-1]]) if sg > 0 else np.concatenate([B, A[::-1]])
    for sg, c in ((1, 0xbfe4e0), (-1, 0x9fd0d8)):
        nn = n if sg > 0 else n - 5
        loft(s, lambda j: sail(j * n / nn, sg), 4.0, nn, fh)
        for j in range(0, nn + 1, (2, 3, 6)[s.q]):
            plate(s, sail(j * n / nn, sg), 4.0 + j * fh - 0.14, 0.34, Tone(0xfaf7f0, "clean", 0.5), 0.2)
        for e in (0, m - 1):
            i = e if sg > 0 else 2 * m - 1 - e
            s.rod([(float(sail(j * n / nn, sg)[i][0]) * 1.03, 4.0 + j * fh, float(sail(j * n / nn, sg)[i][1])) for j in np.linspace(0, nn, (14, 8, 5)[s.q])], 0.28, LOG, seg=(7, 4, 3)[s.q])
    s.lay(14, 11, 4 + n * fh + 1)


def crestTower(s):
    """Three slim gabled shafts standing back to back, each a different height, dark slate and lit rooms under steep roofs."""
    foot(s, 13, 4.0, FIELDST, 4)
    for i, (x, z, n, c) in enumerate(((0, 1.4, 25, 0xbfe0dc), (-3.4, -1.8, 20, 0xe8d4a8), (3.4, -1.8, 16, 0xa8ccdc))):
        w, d = 5.6, 5.6
        at = lambda j: np.array([[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]])
        kk = (3, 3, 2)[s.q]

        def ringq(j):
            P = at(j)
            out = []
            for q in range(4):
                for e in range(kk):
                    out.append(P[q] + (P[(q + 1) % 4] - P[q]) * e / kk)
            return np.array(out)
        loft(s, ringq, 4.0, n, 3.1)
        y = 4.0 + n * 3.1
        T = [Tone(0x4f5a66, "slate", 0.75), Tone(OXRED, "planks", 0.7), Tone(0xf4efe4, "planks", 0.7)][i]
        for cx in (x - w / 2, x + w / 2):
            for cz in (z - d / 2, z + d / 2):
                s.box(cx - 0.3, 4.0, cz - 0.3, 0.6, y - 4.0, 0.6, T, n=0, skip="yY")
        for j in range(0, n, (4, 5, 9)[s.q]):
            s.box(x - w / 2 - 0.2, 4.0 + j * 3.1 - 0.2, z - d / 2 - 0.2, w + 0.4, 0.5, d + 0.4, T, n=0)
        roof(s, w, d, y, 7.2, Tone(0x4f5a66, "slate", 0.75), over=0.4, ridge=0.02, x=x, z=z, under=PINEW)
        s.ball(x, y + 7.4, z, 0.3, BRASSY, seg=6, rings=4)
    s.lay(14, 13, 90)


def lookout(s):
    """The landmark: a long walk of timber that sweeps out from the top of the cliff over the water and turns back up like the
    prow of a ship, a house of glass under it, cable car at its foot. The cliff's edge is at x 0, its top at y 0; it goes out along +x."""
    k = (30, 18, 10)[s.q]
    t = np.linspace(0, 1, k)
    X = -16 + 56 * t
    Y = 1.0 + 3.0 * t + 13.0 * np.maximum(0, (t - 0.62) / 0.38) ** 2.6
    wide = 3.6 * (1 - 0.72 * np.maximum(0, (t - 0.55) / 0.45) ** 1.6)
    for i in range(k - 1):
        for yy, tone, up in ((0, PINEW, True), (-0.9, LOG, False)):
            q = [(X[i], Y[i] + yy, wide[i]), (X[i + 1], Y[i + 1] + yy, wide[i + 1]), (X[i + 1], Y[i + 1] + yy, -wide[i + 1]), (X[i], Y[i] + yy, -wide[i])]
            s.quad(*(q if up else q[::-1]), tone)
        for sg in (-1, 1):
            q = [(X[i], Y[i] - 0.9, sg * wide[i]), (X[i + 1], Y[i + 1] - 0.9, sg * wide[i + 1]), (X[i + 1], Y[i + 1], sg * wide[i + 1]), (X[i], Y[i], sg * wide[i])]
            s.quad(*(q if sg > 0 else q[::-1]), LOG)
    q = [(X[-1], Y[-1] - 0.9, wide[-1]), (X[-1], Y[-1] - 0.9, -wide[-1]), (X[-1], Y[-1], -wide[-1]), (X[-1], Y[-1], wide[-1])]
    s.quad(*q, LOG)
    for sg in (-1, 1):
        s.rod(np.stack([X, Y + 1.15, sg * (wide - 0.1)], 1), 0.09, TRIMW, seg=(5, 4, 3)[s.q])
        for i in range(0, k, 1 if s.q < 2 else 3):
            s.rod([(X[i], Y[i], sg * (wide[i] - 0.1)), (X[i], Y[i] + 1.15, sg * (wide[i] - 0.1))], 0.06, TRIMW, seg=3)
        # The two great beams that hold it, from the cliff's face.
        s.rod([(-2, -21, sg * 2.4), (10, -8, sg * 2.6), (25, 2.3, sg * 2.2)], 0.7, LOG, seg=(9, 6, 4)[s.q], scale=[1.2, 1, 0.7])
        s.rod([(-2, -9, sg * 2.8), (12, 1.2, sg * 2.8)], 0.5, LOG, seg=(8, 5, 4)[s.q])
    for x in (5, 12, 19):
        s.rod([(x, -9 + x * 0.42 - 3, -2.5), (x, -9 + x * 0.42 - 3, 2.5)], 0.3, LOG, seg=(7, 4, 3)[s.q])
    # The house on the cliff: turf over glass, and the cable car's hall.
    with s.at(-15, 0, 0, ry=math.pi / 2):
        storey(s, 14, 9, -0.5, 4.6, PINEW.but(c=0xb88458), {side: [shop(x, 0.4, 2.6, 3.4, seed=60 + i, roll=False) for i, x in enumerate((-4.6, -1.55, 1.55, 4.6) if side in "fb" else (-2, 2))] for side in "fbrl"}, deep=0.3, trim=LOG)
        turfroof(s, 14, 9, 4.6, 3.2, 1.2, trim=LOG)
        for q in (-1, 1):
            gable(s, q * 6.98, 4.6, 0, 9, 3.1, PINEW, q)
    s.lay(70, 16, 20)


def cablecar(s):
    """The red car, hung from its rope: y 0 where its wheels run."""
    s.rod([(0, 0.1, 0), (0, -1.6, 0)], 0.09, IRONB, seg=(6, 4, 3)[s.q])
    s.box(-0.9, -0.05, -0.12, 1.8, 0.28, 0.24, IRONB, b=0.04, n=n_(s))
    s.box(-1.9, -4.4, -1.2, 3.8, 1.0, 2.4, Tone(0xd8322a, "clean", 0.4), b=0.18, n=n_(s))
    s.box(-1.9, -2.0, -1.2, 3.8, 0.4, 2.4, Tone(0xd8322a, "clean", 0.4), b=0.15, n=n_(s))
    s.box(-1.75, -3.45, -1.05, 3.5, 1.5, 2.1, Tone(0x27485a, "clean", 0.1, 0.2, g=0.12), n=0, skip="yY")
    for x in (-1.82, -0.6, 0.6, 1.82):
        for z in (-1.1, 1.1):
            s.box(x - 0.07, -3.45, z - 0.07, 0.14, 1.5, 0.14, TRIMW, n=0)
    s.lay(4, 2.5, 4.5)


NEAR = [turfHouse, loftHouse, boatShed, gableShop, twinHouse, netLoft, bakeHouse, saunaHut, lampKeeper]
BLOCKS = [pierFlats, stepFlats, hullHall, birchTower, sailTower, crestTower, lookout, cablecar]
