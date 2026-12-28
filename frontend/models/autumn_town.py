"""
The autumn hills (phase 41): houses of dark timber frames and cream or honey walls under steep roofs of old wood shingles,
stone chimneys, a round-ended barn, a cider mill, a small station. Grown: towers of timber lattice, of copper leaves, of
stacked gables. A long brick viaduct crosses the valley behind the town, with a steam train on it. All our own shapes.
"""
from roofs import *  # noqa: F401,F403
from roofs import _dimmed, _mix
from places import crown  # noqa: F401
from green import P  # noqa: F401

WALLA = Tone(0xffffff, "concrete", 1.0)      # takes the copy's own colour
OAK = Tone(0x5a3a26, "planks", 0.8)
SHING = Tone(0x7d5a44, "slate", 0.88)
SHINGR = Tone(0x9a4a34, "slate", 0.85)
SHINGG = Tone(0x5c6a4c, "slate", 0.88)
FIELDS = Tone(0xb4a48c, "stone", 0.94)
BRICKA = Tone(0xb8603c, "brick", 0.9)
BRICKD = Tone(0x9a4c30, "brick", 0.9)
BARN = Tone(0xb8803e, "planks", 0.82)
CREAMA = Tone(0xf6ead0, "clean", 0.7)
COPPERA = Tone(0xc8713c, "clean", 0.35, 0.7)
BRASSA = Tone(0xe0a83c, "clean", 0.35, 0.8)
IRONA = Tone(0x2c2c34, "clean", 0.45, 0.5)
STEEL = Tone(0x8a8e96, "clean", 0.35, 0.7)
LAMPA = Tone(0xffc864, "clean", 0.4, g=1.0)
wood = lambda c: Tone(c, "planks", 0.6)
W = lambda x, y, w=1.0, h=1.25, c=0x3f6a4a, kind="rect", **k: win(x, y, w, h, kind, tone=wood(c), trim=CREAMA, **k)
D = lambda x, y, w=1.2, h=2.2, c=0x3f6a4a, kind="rect", **k: door(x, y, w, h, kind, tone=wood(c), trim=CREAMA, **k)


def frame(s, W0, y0, y1, z, n=5, brace=True, skip=()):
    """Dark timbers on a wall (its face at z): posts, a rail at the top and the foot, a brace in the end bays, curved."""
    t = 0.17 if s.q < 2 else 0.24
    for y in (y0, y1 - t):
        s.box(-W0 / 2, y, z, W0, t, 0.08, OAK, n=0)
    for i in range(n + 1):
        if i in skip:
            continue
        x = -W0 / 2 + i * (W0 - t) / n
        s.box(x, y0, z + 0.005, t, y1 - y0, 0.08, OAK, n=0)
    if brace and s.q < 2:
        b = (W0 - t) / n
        for sg in (-1, 1):
            x0, x1 = sg * (W0 / 2 - t), sg * (W0 / 2 - b)
            pts = [(x0, y0 + 0.2), (x0 + (x1 - x0) * 0.35, y0 + (y1 - y0) * 0.55), (x1, y1 - 0.25)]
            s.rod([(x, y, z + 0.03) for x, y in pts], 0.085, OAK, seg=(5, 4)[s.q])


def framed(s, w, d, y0, y1, tone, ops, cx=0.0, cz=0.0, n=(5, 3), **k):
    """A storey with its timbers on all four sides."""
    storey(s, w, d, y0, y1, tone, ops, cx=cx, cz=cz, deep=k.get("deep", 0.3), trim=CREAMA, room=k.get("room", 0.0))
    for ry, L, dd, m in ((0, w, d, n[0]), (math.pi, w, d, n[0]), (math.pi / 2, d, w, n[1]), (-math.pi / 2, d, w, n[1])):
        with s.at(cx, 0, cz, ry=ry):
            frame(s, L, y0, y1, dd / 2 + 0.005, m, skip=k.get("skip", ()) if ry == 0 else ())


def gable(s, w, d, y, h, tone, wall, over=0.6, x=0.0, z=0.0, ry=0.0, kick=0.18, face=True):
    """A steep roof with its ridge front to back: shingles that flare a little at the eaves, timbered gables, carved verges."""
    with s.at(x, 0, z, ry=ry):
        m = (7, 4, 2)[s.q]
        L = d + 2 * over
        W2 = w / 2 + over * 0.8
        f = lambda t: (W2 * (1 - t), y - 0.25 + (h + 0.25) * (t * (1 - kick) + kick * t ** 2.2))
        for sg in (-1, 1):
            for i in range(m):
                (xa, ya), (xb, yb) = f(i / m), f((i + 1) / m)
                q = [(sg * xa, ya, L / 2), (sg * xa, ya, -L / 2), (sg * xb, yb, -L / 2), (sg * xb, yb, L / 2)]
                s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), tone)
                q = [(sg * xa, ya - 0.16, -L / 2), (sg * xa, ya - 0.16, L / 2), (sg * xb, yb - 0.16, L / 2), (sg * xb, yb - 0.16, -L / 2)]
                s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), OAK)
            q = [(sg * W2, y - 0.41, L / 2), (sg * W2, y - 0.41, -L / 2), (sg * W2, y - 0.25, -L / 2), (sg * W2, y - 0.25, L / 2)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), OAK)
            for zz in (L / 2, -L / 2):
                s.rod([(sg * a, b - 0.1, zz) for a, b in (f(t) for t in np.linspace(0, 1, m + 1))], 0.13, CREAMA, seg=(5, 4, 3)[s.q])
        s.rod([(0, y + h + 0.02, L / 2), (0, y + h + 0.02, -L / 2)], 0.15, OAK, seg=(6, 4, 3)[s.q])
        if face:
            for zz, r in ((d / 2, 0), (-d / 2, math.pi)):
                with s.at(0, 0, 0, ry=r):
                    top = h * (1 - 0.06)
                    s.m.slab([(-w / 2, y - 0.02), (w / 2, y - 0.02), (0, y + top)], d / 2 - 0.3, 0.3, wall, b=0, r=0.0, n=1, bn=1)
                    if s.q < 2:
                        zf = d / 2 + 0.005
                        s.box(-0.09, y, zf, 0.18, top * 0.93, 0.08, OAK, n=0)
                        s.box(-w * 0.27, y + top * 0.42, zf, w * 0.54, 0.16, 0.08, OAK, n=0)
                        for sg in (-1, 1):
                            s.rod([(sg * w * 0.36, y + 0.1, zf + 0.03), (sg * w * 0.16, y + top * 0.22, zf + 0.03), (sg * 0.1, y + top * 0.42, zf + 0.03)], 0.08, OAK, seg=(5, 4)[s.q])


def chimney(s, x, z, y0, y1, w=0.9, tone=FIELDS):
    s.box(x - w / 2, y0, z - w / 2, w, y1 - y0, w, tone, b=0.03, n=n_(s))
    s.box(x - w / 2 - 0.1, y1, z - w / 2 - 0.1, w + 0.2, 0.18, w + 0.2, CREAMA, n=0)
    for q in (-0.2, 0.2):
        s.cyl(x + q, y1 + 0.18, z, 0.14, 0.42, BRICKA, top=0.11, seg=(8, 5, 4)[s.q], n=0)


def lampa(s, x, y, z):
    if s.q == 2:
        return
    s.box(x - 0.13, y - 0.18, z - 0.13, 0.26, 0.36, 0.26, LAMPA, n=0)
    s.box(x - 0.17, y + 0.18, z - 0.17, 0.34, 0.07, 0.34, IRONA, n=0)
    s.box(x - 0.17, y - 0.24, z - 0.17, 0.34, 0.07, 0.34, IRONA, n=0)


def crossHouse(s):
    """The family house: stone below, timber above, one tall gable to the street with a bay under it, a porch, a great chimney."""
    w, d = 8.8, 6.2
    storey(s, w, d, 0, 2.9, FIELDS, {"f": [D(2.6, 0.04, c=0xb8452c), W(0.4, 0.9)], "r": [W(-1.3, 1.0), W(1.3, 1.0)], "l": [W(0, 1.0)], "b": [W(-2, 1.0), W(2, 1.0)]}, deep=0.36, trim=CREAMA)
    framed(s, w + 0.4, d + 0.4, 2.9, 5.2, WALLA, {"f": [W(2.8, 3.4, 0.95, 1.2), W(0.9, 3.4, 0.95, 1.2)], "r": [W(-1.3, 3.4), W(1.3, 3.4)], "l": [W(0, 3.4)], "b": [W(-2.4, 3.4), W(0, 3.4), W(2.4, 3.4)]}, n=(6, 4))
    gable(s, d + 0.4, w + 0.4, 5.2, 3.5, SHING, WALLA, ry=math.pi / 2)
    # The gable that faces you, a storey further out, with its bay.
    with s.at(-2.4, 0, 2.6):
        storey(s, 3.6, 2.6, 0, 2.9, FIELDS, {"f": [gap(0, 0.6, 2.4, 1.9)], "r": [], "l": [], "b": []}, deep=0.3, trim=CREAMA, room=1.6)
        for x in (-0.8, 0, 0.8):
            s.pane(x, 0.65, 0.72, 1.75, 1.1, "room")
        framed(s, 4.0, 2.9, 2.9, 5.2, WALLA, {"f": [W(-0.8, 3.4, 0.95, 1.2), W(0.8, 3.4, 0.95, 1.2)], "r": [], "l": [], "b": []}, n=(4, 2))
        gable(s, 4.0, 3.9, 5.2, 3.4, SHING, WALLA, over=0.5, z=-0.5)
        s.pane(0, 5.7, 0.7, 0.9, 1.48, "room")
    chimney(s, 3.4, -1.4, 0, 9.6, 1.1)
    s.box(1.7, 2.55, d / 2, 1.9, 0.14, 1.5, SHING, n=0)
    for x in (1.85, 3.45):
        s.rod([(x, 0, d / 2 + 1.35), (x, 2.6, d / 2 + 1.35)], 0.09, OAK, seg=(6, 4, 3)[s.q])
    s.box(1.6, 0, d / 2, 2.1, 0.16, 1.6, FIELDS, n=0)
    lampa(s, 1.95, 1.95, d / 2 + 0.25)
    s.lay(10.4, 9.8, 10)


def longBarn(s):
    """The barn: honey boards, a roof that bends twice like a loaf, great doors with crossed braces, hay in the loft."""
    w, d = 8.4, 8.6
    s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.5, d + 0.2, FIELDS, b=0.04, n=n_(s), skip="y")
    prof = [(w / 2 + 0.5, 3.5), (w / 2 - 0.4, 5.4), (w / 2 - 2.0, 7.1), (0.0, 8.0)]
    s.box(-w / 2, 0.5, -d / 2, w, 3.3, d, BARN, n=0, skip="yY")
    for zz, r in ((d / 2, 0), (-d / 2, math.pi)):
        with s.at(0, 0, 0, ry=r):
            s.m.slab([(-w / 2, 3.75), (w / 2, 3.75), (w / 2 - 0.5, 5.3), (w / 2 - 2.05, 6.95), (0, 7.85), (-w / 2 + 2.05, 6.95), (-w / 2 + 0.5, 5.3)], d / 2 - 0.3, 0.3, BARN, b=0, r=0.0, n=1, bn=1)
    L = d + 1.4
    for sg in (-1, 1):
        for (xa, ya), (xb, yb) in zip(prof, prof[1:]):
            q = [(sg * xa, ya, L / 2), (sg * xa, ya, -L / 2), (sg * xb, yb, -L / 2), (sg * xb, yb, L / 2)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), SHINGG)
            q = [(sg * xa, ya - 0.18, -L / 2), (sg * xa, ya - 0.18, L / 2), (sg * xb, yb - 0.18, L / 2), (sg * xb, yb - 0.18, -L / 2)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), OAK)
            for zz in (L / 2, -L / 2):
                s.rod([(sg * xa, ya - 0.08, zz), (sg * xb, yb - 0.08, zz)], 0.13, CREAMA, seg=(5, 4, 3)[s.q])
        q = [(sg * prof[0][0], 3.32, L / 2), (sg * prof[0][0], 3.32, -L / 2), (sg * prof[0][0], 3.5, -L / 2), (sg * prof[0][0], 3.5, L / 2)]
        s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), OAK)
    for x in (-1.12, 1.12):  # the doors
        s.box(x - 1.05, 0.5, d / 2, 2.1, 2.9, 0.12, wood(0x8a4a2a), n=0)
        if s.q < 2:
            for a, b in (((-1, 0.6), (1, 3.3)), ((1, 0.6), (-1, 3.3))):
                s.rod([(x + a[0], a[1], d / 2 + 0.14), (x + b[0], b[1], d / 2 + 0.14)], 0.07, CREAMA, seg=4)
            for y in (0.55, 3.3):
                s.box(x - 1.05, y, d / 2 + 0.12, 2.1, 0.13, 0.07, CREAMA, n=0)
    s.box(-0.95, 4.3, d / 2 + 0.0, 1.9, 1.6, 0.06, Tone(0x3a2a20, "clean", 0.95), n=0)
    s.ball(0, 4.75, d / 2 + 0.05, 0.72, Tone(0xe6c25e, "weave", 0.98), sx=1.15, sy=0.75, sz=0.5, seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.rod([(0, 7.0, d / 2 - 0.2), (0, 7.0, d / 2 + 1.3)], 0.12, OAK, seg=(6, 4, 3)[s.q])
    s.rod([(0, 7.0, d / 2 + 1.2), (0, 5.9, d / 2 + 1.2)], 0.025, OAK, seg=3, caps=False)
    for ry in (math.pi / 2, -math.pi / 2):
        with s.at(0, 0, 0, ry=ry):
            for x in (-2.4, 0, 2.4):
                s.box(x - 0.55, 1.5, w / 2, 1.1, 1.1, 0.08, CREAMA, n=0)
                s.pane(x, 1.62, 0.86, 0.86, w / 2 + 0.1, "room")
    with s.at(0, 8.0, -1.2):  # a small louvred turret with a vane
        s.box(-0.7, -0.5, -0.7, 1.4, 1.5, 1.4, CREAMA, n=0)
        s.lathe(None, SHINGG, smooth=np.array([(1.15, 0.95), (0.5, 1.6), (0.02, 2.3)]), seg=(12, 8, 5)[s.q])
        s.rod([(0, 2.2, 0), (0, 3.0, 0)], 0.04, IRONA, seg=(5, 3, 3)[s.q])
        s.box(-0.5, 2.85, -0.02, 1.0, 0.12, 0.05, BRASSA, n=0)
    s.lay(9.8, 10.6, 10.8)


def ciderMill(s):
    """The cider mill: one long roof swept down over a press, barrels, crates of red and gold apples."""
    with s.at(-1.6, 0, -0.4):
        w, d = 6.4, 6.0
        framed(s, w, d, 0, 3.2, WALLA, {"f": [gap(-0.4, 0.04, 3.4, 2.5), W(2.3, 1.0, 0.9)], "r": [], "l": [W(0, 1.0)], "b": [W(0, 1.0)]}, room=3.0, n=(4, 3), skip=(1, 2))
        gable(s, w, d, 3.2, 3.8, SHINGR, WALLA)
        chimney(s, -1.6, -1.6, 3.0, 7.7, 0.8, BRICKA)
        s.cyl(-0.4, 0.05, 0.6, 1.0, 0.5, OAK, seg=(16, 9, 6)[s.q], n=0)  # the press
        s.cyl(-0.4, 0.55, 0.6, 0.85, 0.7, Tone(0xc89a5a, "planks", 0.8), seg=(16, 9, 6)[s.q], n=0)
        s.rod([(-0.4, 1.2, 0.6), (-0.4, 2.5, 0.6)], 0.12, STEEL, seg=(7, 4, 3)[s.q])
        s.box(-1.5, 2.2, 0.5, 2.2, 0.22, 0.24, OAK, n=0)
    for x in (2.0, 4.6):
        for z in (-3.0, 2.6):
            s.rod([(x, 0, z), (x, 2.7, z)], 0.12, OAK, seg=(6, 4, 3)[s.q])
    f = [(1.3, 3.2, 3.2), (5.2, 2.5, 3.2), (5.2, 2.5, -3.6), (1.3, 3.2, -3.6)]
    s.quad(*f, SHINGR, under=OAK)
    for i, (x, y, z) in enumerate(((2.4, 0.5, -1.8), (3.5, 0.5, -1.8), (4.4, 0.5, -1.8), (2.95, 1.4, -1.8), (3.95, 1.4, -1.8))):  # barrels on their sides
        with s.at(x, y, z, rx=math.pi / 2):
            pr = np.array([(0.36, -0.65), (0.47, 0.0), (0.36, 0.65), (0.01, 0.65)])
            s.lathe(None, Tone(0xa8713c, "planks", 0.75), smooth=pr, seg=(14, 8, 5)[s.q])
            for q in (-0.4, 0.4):
                s.torus(0, q, 0, 0.43, 0.035, IRONA, seg=(14, 8, 5)[s.q], tube=(4, 3, 3)[s.q])
    for i, (x, z, c) in enumerate(((2.3, 1.5, 0xc8352a), (3.5, 1.7, 0xe8b838), (4.6, 1.4, 0x9ab83c), (-4.0, 3.4, 0xc8352a))):
        s.box(x - 0.5, 0, z - 0.4, 1.0, 0.55, 0.8, Tone(0xc89a5a, "planks", 0.8), b=0.02, n=n_(s))
        for j in range((12, 6, 3)[s.q]):
            s.ball(x - 0.36 + 0.24 * (j % 4), 0.58 + 0.03 * (j % 3), z - 0.26 + 0.25 * (j // 4), 0.14, Tone(c, "clean", 0.45), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(11, 8.8, 7.8)


def cornerInn(s):
    """The inn on the corner: three floors, each a hand further out than the one below, a round turret with a copper cap."""
    w, d = 7.4, 6.4
    storey(s, w, d, 0, 3.0, FIELDS, {"f": [D(0.4, 0.04, 1.4, 2.4, 0x8a3a2a, "round"), W(2.4, 0.9, 1.2, 1.5, kind="round")], "r": [W(-1.4, 1.0), W(1.4, 1.0)], "l": [W(1, 1.0)], "b": [W(-2, 1.0), W(2, 1.0)]}, deep=0.38, trim=CREAMA)
    framed(s, w + 0.5, d + 0.4, 3.0, 5.7, WALLA, {"f": [W(x, 3.6) for x in (0.0, 1.45, 2.9)], "r": [W(-1.6, 3.6), W(0, 3.6), W(1.6, 3.6)], "l": [W(1, 3.6)], "b": [W(-2, 3.6), W(0, 3.6), W(2, 3.6)]}, n=(5, 4))
    framed(s, w + 1.0, d + 0.8, 5.7, 8.3, WALLA, {"f": [W(x, 6.3) for x in (0.1, 1.6, 3.1)], "r": [W(-1.7, 6.3), W(0, 6.3), W(1.7, 6.3)], "l": [W(1, 6.3)], "b": [W(-2, 6.3), W(0, 6.3), W(2, 6.3)]}, n=(5, 4))
    gable(s, d + 0.8, w + 1.0, 8.3, 3.7, SHINGR, WALLA, ry=math.pi / 2, over=0.5)
    with s.at(-3.3, 0, 2.8):
        k = (20, 12, 8)[s.q]
        drum(s, 1.75, 0, 9.4, WALLA, [W(0, y, 0.95, 1.3) for y in (1.0, 4.0, 7.0)] + [W(1.7, y, 0.85, 1.2) for y in (4.0, 7.0)] + [W(-1.7, y, 0.85, 1.2) for y in (1.0, 4.0, 7.0)], deep=0.3, trim=CREAMA, k=k)
        for y in (3.0, 5.75, 9.25):
            s.lathe([(1.74, y - 0.12), (1.95, y - 0.05), (1.95, y + 0.1), (1.74, y + 0.16)], OAK, r=0.0, n=0, seg=k)
        s.lathe(None, COPPERA, smooth=np.array([(2.2, 9.3), (2.1, 9.75), (1.5, 10.6), (0.7, 11.9), (0.24, 13.0), (0.02, 13.4)]), seg=k)
        s.lathe([(1.7, 9.36), (2.2, 9.28)], OAK, r=0.0, n=0, seg=k)
        s.ball(0, 13.5, 0, 0.16, BRASSA, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    chimney(s, 2.4, -2.0, 8.0, 13.2, 0.9, BRICKA)
    if s.q < 2:  # a sign on an iron arm: a golden leaf
        s.rod([(3.7, 3.3, d / 2 + 0.1), (3.7, 3.3, d / 2 + 1.3)], 0.05, IRONA, seg=4)
        with s.at(3.7, 2.6, d / 2 + 0.8, ry=math.pi / 2):
            s.m.slab([(0, -0.45), (0.38, -0.1), (0.3, 0.3), (0, 0.55), (-0.3, 0.3), (-0.38, -0.1)], -0.04, 0.08, BRASSA, b=0, r=0.0, n=1, bn=1)
    lampa(s, -0.7, 2.1, d / 2 + 0.3)
    s.lay(10.8, 9.2, 13.6)


def tinyStation(s):
    """The halt: a long low house of brick under a deep canopy on iron brackets, a clock, a platform with milk cans and trunks."""
    s.box(-6.4, 0, -2.8, 12.8, 0.55, 6.6, Tone(0xcbb898, "paving", 0.85), b=0.04, n=n_(s), skip="y")
    w, d = 9.6, 4.4
    with s.at(0, 0, -0.5):
        storey(s, w, d, 0.55, 3.6, BRICKA, {"f": [D(0, 0.57, 1.5, 2.3, 0x2f5a4a), W(-1.9, 1.3), W(-3.6, 1.3), W(1.9, 1.3), W(3.6, 1.3)], "r": [W(0, 1.4)], "l": [W(0, 1.4)], "b": [W(-2, 1.4), W(2, 1.4)]}, deep=0.34, trim=CREAMA)
        gable(s, d, w, 3.6, 2.4, SHING, BRICKA, ry=math.pi / 2, over=0.5)
        with s.at(0, 0, 0.2):
            gable(s, 3.0, d + 0.2, 3.9, 2.3, SHING, WALLA, over=0.4)
            with s.at(0, 4.85, d / 2 + 0.2, rx=math.pi / 2):
                s.cyl(0, 0, 0, 0.55, 0.12, OAK, seg=(18, 10, 7)[s.q], n=0)
                s.cyl(0, 0.05, 0, 0.45, 0.1, Tone(0xfff6dc, "clean", 0.5, g=0.4), seg=(18, 10, 7)[s.q], n=0)
            if s.q < 2:
                s.box(-0.03, 4.85, d / 2 + 0.36, 0.06, 0.34, 0.03, IRONA, n=0)
                s.box(0, 4.82, d / 2 + 0.36, 0.25, 0.06, 0.03, IRONA, n=0)
        z0, z1 = d / 2, d / 2 + 2.2
        s.quad((-5.4, 3.05, z1), (5.4, 3.05, z1), (5.4, 3.45, z0), (-5.4, 3.45, z0), SHINGG, under=CREAMA)
        for i in range((28, 14, 0)[s.q]):  # its cut edge
            x = -5.4 + (i + 0.5) * 10.8 / (28, 14, 1)[s.q]
            r = 5.4 / (28, 14, 1)[s.q]
            s.quad((x - r, 2.95, z1 + 0.02), (x, 2.75, z1 + 0.02), (x + r, 2.95, z1 + 0.02), (x, 3.12, z1 + 0.02), CREAMA)
        s.box(-5.4, 2.95, z1 - 0.02, 10.8, 0.12, 0.05, CREAMA, n=0)
        for x in (-4.8, -1.7, 1.7, 4.8):
            s.rod([(x, 0.55, z1 - 0.3), (x, 3.05, z1 - 0.3)], 0.08, IRONA, seg=(6, 4, 3)[s.q])
            for q in (-1, 1):
                s.rod([(x, 2.3, z1 - 0.3), (x + q * 0.25, 2.8, z1 - 0.3), (x + q * 0.7, 3.02, z1 - 0.3)], 0.045, IRONA, seg=(5, 3, 3)[s.q])
    for x in (-5.4, -5.0):
        s.lathe(None, STEEL, x, 1.7, smooth=np.array([(0.2, 0.55), (0.2, 1.0), (0.12, 1.15), (0.14, 1.3), (0.01, 1.31)]), seg=(10, 6, 5)[s.q])
    s.box(4.7, 0.55, 1.7, 1.1, 0.5, 0.6, wood(0x8a4a2a), b=0.03, n=n_(s))
    s.box(4.8, 1.05, 1.75, 0.8, 0.36, 0.5, wood(0x3f6a4a), b=0.03, n=n_(s))
    lampa(s, 3.0, 2.4, 2.2)
    s.lay(13, 7.4, 7.2)


def millCottage(s):
    """A small house with a curved thatch-steep roof down to the door on one side, a round window, a garden wall of stone."""
    w, d = 6.8, 6.6
    framed(s, w, d, 0, 2.9, WALLA, {"f": [D(-0.7, 0.04, 1.25, 2.2, 0x2f5a7a, "round"), W(1.6, 0.9, 1.3, 1.2)], "r": [W(0, 1.0)], "l": [], "b": [W(0, 1.0)]}, n=(4, 4), skip=(2,))
    m = (9, 5, 3)[s.q]
    L = d + 1.2
    C = [(-w / 2 - 2.0, 1.0), (-w / 2 - 0.9, 2.2), (-w / 2 + 0.9, 4.3), (-0.6, 6.6), (0.2, 7.3), (1.5, 5.7), (w / 2 + 0.6, 2.75)]
    P_ = [tuple(np.array([np.interp(t, np.linspace(0, 1, len(C)), [c[j] for c in C]) for j in (0, 1)])) for t in np.linspace(0, 1, m * 2 + 1)]
    for (xa, ya), (xb, yb) in zip(P_, P_[1:]):
        s.quad((xb, yb, L / 2), (xb, yb, -L / 2), (xa, ya, -L / 2), (xa, ya, L / 2), SHING)
        s.quad((xa, ya - 0.18, L / 2), (xa, ya - 0.18, -L / 2), (xb, yb - 0.18, -L / 2), (xb, yb - 0.18, L / 2), OAK)
    for zz in (L / 2, -L / 2):
        s.rod([(x, y - 0.09, zz) for x, y in P_], 0.13, CREAMA, seg=(5, 4, 3)[s.q])
    for x, y in (P_[0], P_[-1]):
        s.box(x - 0.09, y - 0.19, -L / 2, 0.18, 0.2, L, OAK, n=0)
    for r in (0, math.pi):
        with s.at(0, 0, 0, ry=r):
            line = [(-w / 2, 2.85), (w / 2, 2.85), (1.5, 5.4), (0.2, 7.0), (-0.6, 6.3), (-w / 2 + 0.9, 4.0), (-w / 2, 3.1)]
            if r:
                line = [(-x, y) for x, y in line][::-1]
            s.m.slab(line, d / 2 - 0.3, 0.3, WALLA, b=0, r=0.0, n=1, bn=1)
            if not r:
                with s.at(0.1, 4.6, d / 2 + 0.02, rx=math.pi / 2):
                    s.cyl(0, 0, 0, 0.62, 0.1, OAK, seg=(16, 9, 6)[s.q], n=0)
                    s.cyl(0, 0.03, 0, 0.48, 0.1, Tone(0xffd890, "clean", 0.3, g=0.6), seg=(16, 9, 6)[s.q], n=0)
                if s.q < 2:
                    s.box(0.07, 4.12, d / 2 + 0.16, 0.06, 0.96, 0.03, OAK, n=0)
                    s.box(-0.38, 4.57, d / 2 + 0.16, 0.96, 0.06, 0.03, OAK, n=0)
    for x in (-w / 2 - 1.8,):
        for z in (-d / 2, 0, d / 2):
            s.rod([(x, 0, z), (x, 1.05, z)], 0.1, OAK, seg=(6, 4, 3)[s.q])
        for i in range((9, 5, 3)[s.q]):  # firewood stacked under the low eave
            for j in range(3 if s.q < 2 else 1):
                with s.at(x + 0.5, 0.18 + 0.3 * j, -2.6 + i * 5.2 / (9, 5, 3)[s.q], rz=math.pi / 2):
                    s.cyl(0, -0.45, 0, 0.16, 0.9, Tone([0xb8834a, 0xa8723c][(i + j) % 2], "bark", 0.95), seg=(7, 5, 4)[s.q], n=0)
    chimney(s, 1.9, -1.2, 3.0, 7.6, 0.85)
    lampa(s, 0.3, 2.0, d / 2 + 0.25)
    s.lay(10.6, 8, 8.2)


NEAR = [crossHouse, longBarn, ciderMill, cornerInn, tinyStation, millCottage]


# ---------- The grown city ----------

def gableFlats(s):
    """Flats as five tall timbered houses shoulder to shoulder, their gables at five heights."""
    n = 5
    w = 3.3
    for i in range(n):
        x = (i - 2) * w
        h = (12.0, 14.8, 13.0, 16.2, 12.6)[i]
        c = (0xf4e0b8, 0xe8b870, 0xf6ecd4, 0xd89a58, 0xf0d09a)[i]
        t = Tone(c, "concrete", 0.92)
        s.box(x - w / 2, 0, -4.0, w, h, 8.0, t, n=0, skip="yY")
        s.box(x - w / 2, 0, -4.02, w, 2.8, 8.04, FIELDS, n=0, skip="yY")
        for r in (0, math.pi):
            with s.at(x, 0, 0, ry=r):
                fl = int((h - 2.8) // 3.0)
                for j in range(fl + 1):
                    y = 0.7 + j * 3.0
                    if s.q < 2 and j:
                        s.box(-w / 2, y - 0.65, 4.0, w, 0.16, 0.1, OAK, n=0)
                    for q in (-0.78, 0.78):
                        s.pane(q, y, 1.05, 1.7, 4.05, "room" if j else "shop")
                        if s.q < 2:
                            s.box(q - 0.6, y - 0.12, 4.0, 1.2, 0.1, 0.12, CREAMA, n=0)
                if s.q < 2:
                    for q in (-w / 2, -0.08, w / 2 - 0.16):
                        s.box(q, 2.8, 4.0, 0.16, h - 2.8, 0.1, OAK, n=0)
        gable(s, w, 8.0, h, 3.6, (SHING, SHINGR, SHINGG, SHING, SHINGR)[i], t, over=0.35, x=x)
    s.lay(17.2, 9.2, 20.4)


def brickLofts(s):
    """An old brick works made into flats: great arched windows, copper-green top floor set back, trees on its roof."""
    w, d, n = 14.4, 8.0, 5
    h = 0.5 + n * 3.6
    s.box(-w / 2, 0, -d / 2, w, h, d, BRICKA, n=0, skip="y")
    for ry, L, dd in ((0, w, d / 2), (math.pi, w, d / 2), (math.pi / 2, d, w / 2), (-math.pi / 2, d, w / 2)):
        with s.at(0, 0, 0, ry=ry):
            m = int(round(L / 2.4))
            for i in range(m + 1):
                x = -L / 2 + i * (L - 0.44) / m
                s.box(x, 0, dd, 0.44, h, 0.26, BRICKD, n=0)
            for i in range(m):
                x = -L / 2 + 0.22 + (i + 0.5) * (L - 0.44) / m
                for j in range(n):
                    y = 0.9 + j * 3.6
                    s.pane(x, y, 1.5, 2.3, dd + 0.04, "room" if j else "shop")
                    if s.q < 2:
                        s.box(x - 0.85, y - 0.2, dd, 1.7, 0.18, 0.2, CREAMA, n=0)
                        s.box(x - 0.85, y + 2.32, dd, 1.7, 0.24, 0.14, CREAMA, n=0)
    s.box(-w / 2 - 0.3, h, -d / 2 - 0.3, w + 0.6, 0.4, d + 0.6, CREAMA, n=0)
    s.box(-w / 2 + 1.3, h + 0.4, -d / 2 + 1.3, w - 2.6, 3.0, d - 2.6, Tone(0x5a8a78, "seam", 0.6), n=0)
    with s.at(0, 0, 0):
        for i in range(5):
            s.pane(-4.6 + i * 2.3, h + 0.9, 1.7, 2.0, d / 2 - 1.26, "room")
    gable(s, d - 2.6, w - 2.6, h + 3.4, 1.9, Tone(0x5a8a78, "seam", 0.6), Tone(0x5a8a78, "seam", 0.6), over=0.3, ry=math.pi / 2)
    if s.q < 2:
        ends = [((x, h + 1.0, d / 2 - 0.6), 0.55) for x in (-6.0, -3.0, 0.0, 3.0, 6.0)]
        crown(s.m, s.q, ends, (0xb8401c, 0xe8782a, 0xf8c04a), 0.22, (1.6, 1.4, 1)[s.q], 0.9)
    s.lay(15.8, 9.4, 24.5)


def marketHall(s):
    """The covered market: tall timber arches one behind another like the ribs of a leaf, glass between, a long lantern on top."""
    s.box(-13.2, 0, -7.4, 26.4, 0.5, 14.8, FIELDS, b=0.05, n=n_(s), skip="y")
    m = (12, 7, 4)[s.q]
    n = 8
    f = lambda t: (math.cos(t * math.pi) * -7.0 * (1 + 0.06 * math.sin(t * math.pi)), 0.5 + 10.2 * math.sin(t * math.pi) ** 0.62)  # z, y across
    for i in range(n + 1):
        x = -12.6 + i * 25.2 / n
        s.rod([(x, f(t)[1], f(t)[0]) for t in np.linspace(0, 1, m * 2 + 1)], 0.3, OAK, seg=(7, 5, 4)[s.q])
    T = np.linspace(0, 1, m + 1)
    for a, b in zip(T, T[1:]):
        (z0, y0), (z1, y1) = f(a), f(b)
        mid = (a + b) / 2
        t = SHINGR if 0.2 < mid < 0.8 else Tone(0xbfe0e4, "clean", 0.08, 0.1)
        s.quad((-12.6, y0 + 0.1, z0), (-12.6, y1 + 0.1, z1), (12.6, y1 + 0.1, z1), (12.6, y0 + 0.1, z0), t, under=CREAMA)
    for sg, r in ((1, math.pi / 2), (-1, -math.pi / 2)):  # its two ends
        with s.at(0, 0, 0, ry=r):
            k = (12, 8, 5)[s.q]
            for i in range(k):
                x = -6.6 + (i + 0.5) * 13.2 / k
                h = 10.0 * math.sqrt(max(0.05, 1 - (abs(x) / 7.2) ** 2.4))
                s.pane(x, 0.5, 13.2 / k - 0.25, h, 12.45, "shop")
    for i in range(n):  # arched ways in along the front
        x = -12.6 + (i + 0.5) * 25.2 / n
        for q in (1, -1):
            with s.at(x, 0, 0, ry=0 if q > 0 else math.pi):
                s.m.slab(shape(0, 0.5, 2.3, 3.0, "round", s.q), 6.6, 0.7, CREAMA, b=0, r=0.0, n=1, bn=1)
                s.pane(0, 0.5, 1.8, 2.6, 7.34, "shop")
    s.box(-11, 10.3, -1.4, 22, 1.4, 2.8, Tone(0xffe0a0, "clean", 0.3, g=0.35), n=0)
    s.box(-11.4, 11.7, -1.9, 22.8, 0.3, 3.8, SHINGR, n=0)
    for x in (-11.0, 11.0):
        s.rod([(x, 11.9, 0), (x, 14.0, 0)], 0.12, BRASSA, seg=(5, 4, 3)[s.q], scale=[1, 0.3])
    s.lay(27.6, 16, 14)


def latticeTower(s):
    """A tower of great timbers crossing over glass, floor after floor, narrowing to a copper point."""
    n, fh = 27, 3.1
    foot(s, 11.5, 4.0, OAK, 4)
    sq = np.array([(-1, 1), (0, 1.14), (1, 1), (1.14, 0), (1, -1), (0, -1.14), (-1, -1), (-1.14, 0)], float)
    at = lambda j: sq * (4.3 - 1.3 * j / n)
    loft(s, at, 4.0, n, fh)
    tiers = 6
    for t in range(tiers):
        j0, j1 = t * n / tiers, (t + 1) * n / tiers
        A, B = at(j0) * 1.05, at(j1) * 1.05
        y0, y1 = 4 + j0 * fh, 4 + j1 * fh
        for i in range(0, 8, 2):
            q = (i + 2) % 8
            s.rod([(A[i][0], y0, A[i][1]), (B[i][0], y1, B[i][1])], 0.34, OAK, seg=(6, 4, 4)[s.q])
            for a, b in ((i, q), (q, i)):
                m = (A[(i + 1) % 8] + B[(i + 1) % 8]) / 2 * 1.02
                s.rod([(A[a][0], y0, A[a][1]), (m[0], (y0 + y1) / 2, m[1]), (B[b][0], y1, B[b][1])], 0.24, Tone(0x8a5a38, "planks", 0.8), seg=(5, 4, 3)[s.q])
        plate(s, B * 1.05, y1 - 0.25, 0.45, CREAMA)
    y = 4 + n * fh
    s.lathe(None, COPPERA, smooth=np.array([(4.4, y), (3.0, y + 2.0), (1.3, y + 5.0), (0.3, y + 9), (0.02, y + 10.5)]), seg=(16, 8, 8)[s.q])
    s.lay(12, 12, y + 10.5)


def leafTower(s):
    """A tower like a leaf stood on its stalk: a pointed plan, a rib up the middle, its glass going from gold to red."""
    n, k, fh = 28, 14, 3.1
    foot(s, 9.5, 4.0, BRICKA, 4)
    a = np.arange(k) / k * TAU
    base = np.stack([np.sin(a) * 1.0, np.cos(a) * 0.5], 1)
    R = lambda t: 1.6 + 4.6 * math.sin(math.pi * min(1, 0.16 + 0.82 * t) ** 0.8)
    at = lambda j: base * R(j / n)
    loft(s, at, 4.0, n, fh)
    for j in range(1, n + 1, (1, 2, 4)[s.q]):
        t = j / n
        c = _mix(0xf2b83a, 0xc8351f, t)
        plate(s, at(j) * 1.05, 4 + j * fh - 0.45, 0.55 if s.q < 2 else 1.4, Tone(c, "clean", 0.4, 0.2))
    for i in (0, k // 2):
        s.rod([(at(j)[i][0] * 1.06, 4 + j * fh, at(j)[i][1] * 1.06) for j in range(0, n + 1, 4)], 0.28, BRASSA, seg=(6, 4, 3)[s.q])
    y = 4 + n * fh
    s.rod([(0, y - 1, 0), (0, y + 9, 0)], 0.6, Tone(0xc8351f, "clean", 0.4, 0.2), seg=(8, 5, 4)[s.q], scale=[1, 0.05])
    s.lay(12.6, 8, y + 9)


def stackTower(s):
    """Seven timbered houses stood one on another, each turned a quarter, each with its own roof between."""
    foot(s, 10.5, 4.0, FIELDS, 4)
    y = 4.0
    for i in range(7):
        w = 8.6 - 0.55 * i
        h = 9.3
        c = (0xf4e0b8, 0xd89a58, 0xf6ecd4, 0xc8703c)[i % 4]
        with s.at(0, 0, 0, ry=(i % 2) * math.pi / 2):
            s.box(-w / 2, y, -w / 2, w, h, w, Tone(c, "concrete", 0.92), n=0, skip="y")
            for r in range(4):
                with s.at(0, 0, 0, ry=r * math.pi / 2):
                    m = 4
                    for j in range(3):
                        for q in range(m):
                            s.pane(-w / 2 + (q + 0.5) * w / m, y + 0.7 + j * 3.05, w / m - 0.55, 1.9, w / 2 + 0.05, "room")
                        if s.q < 2:
                            s.box(-w / 2, y + 0.05 + j * 3.05, w / 2, w, 0.2, 0.1, OAK, n=0)
                    if s.q < 2:
                        for q in range(m + 1):
                            s.box(-w / 2 + q * (w - 0.18) / m, y, w / 2 + 0.005, 0.18, h, 0.1, OAK, n=0)
            if i < 6:
                k = 1.15
                for r in range(4):
                    with s.at(0, 0, 0, ry=r * math.pi / 2):
                        a, b = w / 2 + k, w / 2 - 0.45
                        s.quad((-a, y + h - 0.5, a), (a, y + h - 0.5, a), (b, y + h + 1.0, b), (-b, y + h + 1.0, b), (SHING, SHINGR, SHINGG)[i % 3], under=OAK)
            else:
                gable(s, w, w, y + h, 6.5, SHINGR, Tone(c, "concrete", 0.92), over=0.6)
        y += h + (0.6 if i < 6 else 0)
    s.lay(12, 12, y + 7)


def viaduct(s):
    """Two arches of the brick viaduct, 24 metres of it along x: tall slim piers, a stone string, a parapet, rails on top (y 24)."""
    H, L = 24.0, 24.0
    n = (18, 10, 6)[s.q]
    for i in range(2):
        cx = -L / 4 + i * L / 2
        r = 4.7
        ys = H - 2.4 - r
        # The wall over the arch, front and back, as strips from the curve up to the string.
        for sg in (1, -1):
            for q in range(n):
                a, b = math.pi * (1 - q / n), math.pi * (1 - (q + 1) / n)
                xa, xb = cx + math.cos(a) * r, cx + math.cos(b) * r
                ya, yb = ys + math.sin(a) * r, ys + math.sin(b) * r
                p = [(xa, ya, sg * 2.1), (xb, yb, sg * 2.1), (xb, H - 0.9, sg * 2.1), (xa, H - 0.9, sg * 2.1)]
                s.quad(*(p if sg > 0 else [p[1], p[0], p[3], p[2]]), BRICKA)
                if s.q < 2:  # the ring of the arch, paler
                    e = 1.11
                    p = [(cx + math.cos(a) * r, ya, sg * 2.16), (cx + math.cos(b) * r, yb, sg * 2.16), (cx + math.cos(b) * r * e, ys + math.sin(b) * r * e, sg * 2.16), (cx + math.cos(a) * r * e, ys + math.sin(a) * r * e, sg * 2.16)]
                    s.quad(*(p if sg > 0 else [p[1], p[0], p[3], p[2]]), Tone(0xe0b48a, "brick", 0.9))
        for q in range(n):
            a, b = math.pi * (1 - q / n), math.pi * (1 - (q + 1) / n)
            s.quad((cx + math.cos(a) * r, ys + math.sin(a) * r, -2.1), (cx + math.cos(b) * r, ys + math.sin(b) * r, -2.1), (cx + math.cos(b) * r, ys + math.sin(b) * r, 2.1), (cx + math.cos(a) * r, ys + math.sin(a) * r, 2.1), BRICKD)
    for i in range(3):  # piers (half a one at each end), wider at the foot
        x0, x1 = -L / 2 + i * L / 2 - 1.3, -L / 2 + i * L / 2 + 1.3
        x0, x1 = max(x0, -L / 2), min(x1, L / 2)
        ys = H - 2.4 - 4.7
        for sg in (1, -1):
            p = [(x0, -6.0, sg * 3.0), (x1, -6.0, sg * 3.0), (x1, ys, sg * 2.1), (x0, ys, sg * 2.1)]
            s.quad(*(p if sg > 0 else [p[1], p[0], p[3], p[2]]), BRICKA)
            p = [(x0, ys, sg * 2.1), (x1, ys, sg * 2.1), (x1, H - 0.9, sg * 2.1), (x0, H - 0.9, sg * 2.1)]
            s.quad(*(p if sg > 0 else [p[1], p[0], p[3], p[2]]), BRICKA)
        for x, sg in ((x1, 1), (x0, -1)):
            if abs(x) < L / 2 - 0.01:
                p = [(x, -6.0, 3.0), (x, -6.0, -3.0), (x, ys, -2.1), (x, ys, 2.1)]
                s.quad(*(p if sg > 0 else [p[1], p[0], p[3], p[2]]), BRICKD)
        if s.q < 2:
            s.box(x0, ys - 0.5, -2.4, x1 - x0, 0.5, 4.8, Tone(0xe0b48a, "stone", 0.9), n=0)
    s.box(-L / 2, H - 0.9, -2.5, L, 0.5, 5.0, Tone(0xe0b48a, "stone", 0.9), n=0, skip="")
    s.box(-L / 2, H - 0.4, -2.3, L, 0.4, 4.6, FIELDS, n=0)
    for z in (-2.3, 2.0):
        s.box(-L / 2, H, z, L, 0.95, 0.3, BRICKA, n=0)
        s.box(-L / 2, H + 0.95, z - 0.07, L, 0.14, 0.44, Tone(0xe0b48a, "stone", 0.9), n=0)
    for z in (-0.72, 0.62):
        s.box(-L / 2, H + 0.08, z, L, 0.12, 0.1, STEEL, n=0)
    for i in range((30, 15, 0)[s.q]):
        s.box(-L / 2 + (i + 0.3) * L / (30, 15, 1)[s.q], H, -1.1, 0.3, 0.09, 2.2, OAK, n=0)
    s.lay(24, 6, 25)


def tunnel(s):
    """Where the line goes into the hill: a stone front with an arch, the dark behind it (its rails at y 24, the way in faces +x)."""
    H = 24.0
    with s.at(0, H, 0, ry=math.pi / 2):
        k = (16, 9, 6)[s.q]
        pts = [(math.cos(math.pi * (1 - i / k)) * 2.5, 2.6 + math.sin(math.pi * i / k) * 2.5) for i in range(k + 1)]
        L_ = [(-2.5, -0.5)] + pts + [(2.5, -0.5)]
        for (xa, ya), (xb, yb) in zip(L_, L_[1:]):
            top = 7.4
            s.quad((xa, ya, 0), (xb, yb, 0), (xb, top, 0), (xa, top, 0), FIELDS) if xb - xa > 1e-6 else None
            s.quad((xa, ya, -8), (xb, yb, -8), (xb, yb, 0), (xa, ya, 0), Tone(0x4a3a30, "brick", 0.95))
        for x in (-5.2, 2.5):
            s.box(x, -4.0, -1.0, 2.7, 11.4, 1.0, FIELDS, n=0)
        s.box(-5.5, 7.4, -1.2, 11.0, 0.6, 1.5, Tone(0xe0b48a, "stone", 0.9), n=0)
        s.box(-2.6, -0.6, -8.0, 5.2, 6.0, 0.1, Tone(0x120d0a, "clean", 1.0), n=0)
        s.box(-2.5, -0.5, -8, 5.0, 0.1, 8, Tone(0x3a302a, "gravel", 0.95), n=0)
    s.lay(8, 11, 34)


BLOCKS = [gableFlats, brickLofts, marketHall, latticeTower, leafTower, stackTower, viaduct, tunnel]


# ---------- The train ----------

def _wheelset(s, xs, r, z=0.72):
    for x in xs:
        for sg in (-1, 1):
            with s.at(x, r, sg * z, rx=math.pi / 2):
                s.cyl(0, -0.08, 0, r, 0.16, Tone(0xc8352a, "clean", 0.5), seg=(18, 10, 6)[s.q], n=0)
                s.cyl(0, -0.1, 0, r * 0.3, 0.2, IRONA, seg=(8, 5, 4)[s.q], n=0)


def steamer(s):
    """A small steam engine and its tender, green with brass bands; nose to +x, y 0 the top of the rails."""
    g = Tone(0x24664a, "clean", 0.35, 0.15)
    s.box(-2.6, 0.95, -0.95, 6.6, 0.24, 1.9, IRONA, n=0)
    with s.at(0, 1.95, 0, rz=-math.pi / 2):
        s.cyl(0, 0.0, 0, 0.82, 3.7, g, seg=(20, 11, 7)[s.q], n=0)
        s.cyl(0, 3.7, 0, 0.84, 0.18, IRONA, seg=(20, 11, 7)[s.q], n=0)
        for y in (0.5, 1.6, 2.7):
            s.torus(0, y, 0, 0.83, 0.045, BRASSA, seg=(20, 11, 7)[s.q], tube=(5, 4, 3)[s.q])
        s.cyl(0, 3.88, 0, 0.32, 0.06, BRASSA, seg=(12, 7, 5)[s.q], n=0)
    s.cyl(3.2, 2.7, 0, 0.24, 0.95, IRONA, top=0.36, seg=(12, 7, 5)[s.q], n=0)
    s.cyl(3.2, 3.62, 0, 0.4, 0.12, BRASSA, seg=(12, 7, 5)[s.q], n=0)
    s.lathe(None, BRASSA, 1.6, 0, smooth=np.array([(0.36, 2.68), (0.34, 3.0), (0.2, 3.2), (0.01, 3.24)]), seg=(12, 7, 5)[s.q])
    s.box(-2.5, 1.15, -1.0, 2.4, 1.1, 2.0, g, n=0)
    for x in (-2.45, -0.22):
        for z in (-0.95, 0.83):
            s.box(x, 2.2, z, 0.12, 1.15, 0.12, g, n=0)
    s.box(-2.8, 3.3, -1.15, 2.9, 0.14, 2.3, IRONA, b=0.05, n=n_(s))
    s.box(-0.35, 2.25, -0.9, 0.12, 1.0, 1.8, Tone(0xffd890, "clean", 0.3, g=0.5), n=0)
    s.cyl(3.95, 1.9, 0, 0.01, 0.01, BRASSA, seg=4, n=0)
    s.ball(3.98, 2.5, 0, 0.17, LAMPA, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.box(3.95, 0.7, -0.95, 0.2, 0.42, 1.9, Tone(0xc8352a, "clean", 0.5), n=0)
    _wheelset(s, (-1.4, 0.1, 1.6), 0.62)
    _wheelset(s, (3.0,), 0.38)
    for sg in (-1, 1):
        s.box(-1.5, 0.6, sg * 0.87 - 0.04, 3.2, 0.1, 0.08, STEEL, n=0)
    s.box(-5.7, 0.95, -0.95, 2.8, 0.2, 1.9, IRONA, n=0)
    s.box(-5.6, 1.15, -0.95, 2.6, 1.15, 1.9, g, b=0.04, n=n_(s), skip="Y")
    s.box(-5.5, 1.9, -0.85, 2.4, 0.3, 1.7, Tone(0x1c1a1c, "gravel", 0.95), n=0)
    s.box(-3.0, 1.0, -0.2, 0.5, 0.15, 0.4, IRONA, n=0)
    _wheelset(s, (-5.0, -3.6), 0.42)
    s.lay(10.2, 2.4, 3.9)


def coach(s):
    """A coach: cream over red, a round roof, lit windows; its middle at 0, along x."""
    s.box(-4.2, 0.8, -0.95, 8.4, 0.2, 1.9, IRONA, n=0)
    s.box(-4.2, 1.0, -1.05, 8.4, 0.95, 2.1, Tone(0xa8322a, "clean", 0.4), n=0)
    s.box(-4.2, 1.95, -1.05, 8.4, 1.05, 2.1, Tone(0xf6e6c4, "clean", 0.45), n=0)
    m = (10, 6, 4)[s.q]
    for i in range(m):
        a, b = math.pi * i / m, math.pi * (i + 1) / m
        s.quad((-4.35, 3.0 + 0.55 * math.sin(a), 1.12 * math.cos(a)), (4.35, 3.0 + 0.55 * math.sin(a), 1.12 * math.cos(a)), (4.35, 3.0 + 0.55 * math.sin(b), 1.12 * math.cos(b)), (-4.35, 3.0 + 0.55 * math.sin(b), 1.12 * math.cos(b)), Tone(0x5a5650, "clean", 0.6))
    for x, sg in ((4.2, 1), (-4.2, -1)):
        with s.at(x, 0, 0, ry=sg * math.pi / 2):
            s.m.slab([(-1.05, 2.98), (1.05, 2.98)] + [(1.05 * math.cos(math.pi * i / m), 3.0 + 0.5 * math.sin(math.pi * i / m)) for i in range(1, m)], -0.05, 0.1, Tone(0xf6e6c4, "clean", 0.45), b=0, r=0.0, n=1, bn=1)
    for r in (0, math.pi):
        with s.at(0, 0, 0, ry=r):
            for i in range(6):
                s.box(-3.95 + i * 1.33, 2.08, 1.05, 1.0, 0.72, 0.03, Tone(0xffdf9c, "clean", 0.3, g=0.55), n=0)
            s.box(-4.2, 1.9, 1.05, 8.4, 0.09, 0.04, BRASSA, n=0)
    _wheelset(s, (-3.2, -2.1, 2.1, 3.2), 0.4)
    s.box(4.2, 0.95, -0.15, 0.45, 0.14, 0.3, IRONA, n=0)
    s.lay(9.2, 2.3, 3.6)
