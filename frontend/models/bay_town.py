"""
The hill city by the bay (phase 41): tall narrow wooden houses in ice-cream colours, shoulder to shoulder on streets that go
straight up the hills: bays that stand out, round corner turrets, white trim, stairs up to the doors. Grown: towers like
folded sails and stacked waves. Behind it a bridge of our own: two white arches like a harp, the road hung in them.
"""
from roofs import *  # noqa: F401,F403
from roofs import _dimmed, _mix
from places import crown  # noqa: F401

BOARD = Tone(0xffffff, "seam", 1.0)          # takes the copy's own colour (painted boards)
TRIMW = Tone(0xfdfaf2, "clean", 0.6)
SHINGLE = Tone(0x6a7484, "slate", 0.85)
SHINGLEP = Tone(0x9a6a72, "slate", 0.85)
STONEB = Tone(0xcfc6b8, "stone", 0.9)
BRICKB = Tone(0xb8644c, "brick", 0.9)
GOLDT = Tone(0xe8b44a, "clean", 0.35, 0.75)
IRONB = Tone(0x2f3848, "clean", 0.45, 0.4)
STEELW = Tone(0xf4f6f8, "clean", 0.35, 0.15)
TEALC = Tone(0x2fa09a, "clean", 0.45, 0.2)
wood = lambda c: Tone(c, "planks", 0.55)
NAVYD, REDD, YELD, MINTD, PLUMD = 0x2a4a7a, 0xc8443a, 0xf0b83c, 0x3f9a80, 0x7a4a7a
W = lambda x, y, w=0.95, h=1.45, c=NAVYD, kind="rect", **k: win(x, y, w, h, kind, tone=TRIMW, trim=TRIMW, **k)
D = lambda x, y, w=1.15, h=2.3, c=REDD, kind="round", **k: door(x, y, w, h, kind, tone=wood(c), trim=TRIMW, **k)


def cornice(s, w, d, y, tone=TRIMW, out=0.32, h=0.5, cx=0.0, cz=0.0, teeth=True, sides="fbrl"):
    """A deep moulded edge with small brackets under it."""
    course(s, w, d, y, out, h, tone, 0.34 if teeth and s.q < 2 else 0.0, cx=cx, cz=cz, sides=sides)
    if s.q < 2:  # (its inner side, which you see from above standing over the flat roof)
        with s.at(cx, 0, cz):
            for side in sides:
                at, W = s.face(side, w, d)
                with at:
                    s.quad((W / 2, y, -0.02), (-W / 2, y, -0.02), (-W / 2, y + h, -0.02), (W / 2, y + h, -0.02), tone)


def bay(s, x, y0, y1, w, out, tone, floors, z=0.0, cap=True, foot_=True):
    """A bay with three sides, windows all round on each floor, panels between, a moulded head and foot."""
    e = out * 0.75
    P = [(x - w / 2, z), (x - w / 2 + e, z + out), (x + w / 2 - e, z + out), (x + w / 2, z)]
    for (ax, az), (bx, bz) in zip(P, P[1:]):
        L = math.hypot(bx - ax, bz - az)
        with s.at((ax + bx) / 2, 0, (az + bz) / 2, ry=math.atan2(-(bz - az), bx - ax)):
            s.box(-L / 2, y0, -0.2, L, y1 - y0, 0.2, tone, n=0)
            fh = (y1 - y0) / floors
            for j in range(floors):
                y = y0 + j * fh
                ww = L - (0.34 if L < 1.3 else 0.5)
                m = 1 if ww < 1.4 else 2
                for i in range(m):
                    cx = (i - (m - 1) / 2) * ww / m
                    s.pane(cx, y + fh * 0.3, ww / m - 0.1, fh * 0.52, 0.03, "room")
                    if s.q < 2:
                        s.box(cx - ww / m / 2, y + fh * 0.55, 0.02, ww / m, 0.06, 0.05, TRIMW, n=0)
                if s.q < 2:
                    for a in (-ww / 2 - 0.05, ww / 2 - 0.05):
                        s.box(a, y + fh * 0.26, 0, 0.1, fh * 0.6, 0.1, TRIMW, n=0)
                    s.box(-L / 2, y + fh * 0.22, 0, L, 0.12, 0.14, TRIMW, n=0)
                    s.box(-L / 2, y + fh * 0.86, 0, L, 0.14, 0.12, TRIMW, n=0)
                    if s.q == 0:
                        s.box(-ww / 2, y + 0.12, 0, ww, fh * 0.1, 0.06, _dimmed(tone, 0.8), n=0)
    ring_ = [(x - w / 2 - 0.12, z - 0.05), (x - w / 2 + e - 0.06, z + out + 0.12), (x + w / 2 - e + 0.06, z + out + 0.12), (x + w / 2 + 0.12, z - 0.05)]
    for y, h in ((y1, 0.24),) + (((y0 - 0.2, 0.22),) if foot_ else ()):
        for (ax, az), (bx, bz) in zip(ring_, ring_[1:]):
            s.quad((ax, y, az), (bx, y, bz), (bx, y + h, bz), (ax, y + h, az), TRIMW)
        a, b, c, d = ring_
        s.quad((a[0], y + h, a[1]), (b[0], y + h, b[1]), (c[0], y + h, c[1]), (d[0], y + h, d[1]), TRIMW)
        s.quad((d[0], y, d[1]), (c[0], y, c[1]), (b[0], y, b[1]), (a[0], y, a[1]), TRIMW)
    if cap:
        a, b, c, d = ring_
        t = (x, y1 + 0.24 + out * 0.9, z - 0.02)
        for p, q in ((a, b), (b, c), (c, d)):
            s.quad((p[0], y1 + 0.24, p[1]), (q[0], y1 + 0.24, q[1]), t, t, SHINGLE)


def stoop(s, x, z, y, w=1.6, n=None, rail=True):
    """Stairs up from the street to a door, with their walls and a ball on each post."""
    n = (int(y / 0.24), 4, 2)[s.q]
    run = 0.34 * int(y / 0.24)
    for i in range(n):
        s.box(x - w / 2, 0, z + run * i / n, w, y * (1 - i / n), run / n, STONEB, n=0, skip="y")
    if rail:
        for q in (-1, 1):
            xx = x + q * (w / 2 + 0.12)
            line = [(z, 0), (z + run + 0.1, 0), (z + run + 0.1, 0.7), (z, y + 0.75)]
            with s.at(xx, 0, 0, ry=-math.pi / 2):
                s.m.slab(line, -0.11, 0.22, TRIMW, b=0, r=0.0, n=1, bn=1)
            s.box(xx - 0.17, 0, z + run - 0.05, 0.34, 1.0, 0.34, TRIMW, n=0)
            s.ball(xx, 1.13, z + run + 0.12, 0.16, TRIMW, seg=(9, 5, 4)[s.q], rings=(6, 4, 3)[s.q])


def paintedHouse(s):
    """The painted house: three floors and an attic, one tall bay, a gable full of cut boards, a porch up a flight of steps."""
    w, d, b = 6.6, 8.2, 1.2
    s.box(-w / 2, 0, -d / 2, w, b, d, STONEB, n=0, skip="yY")
    storey(s, w, d, b, 4.4, BOARD, {"f": [D(1.8, b + 0.04, c=REDD)], "r": [W(-2.2, 2.2), W(0, 2.2), W(2.2, 2.2)], "l": [W(0, 2.2)], "b": [W(-1.4, 2.2), W(1.4, 2.2)]}, deep=0.24, trim=TRIMW)
    storey(s, w, d, 4.4, 7.5, BOARD, {"f": [W(1.8, 5.2)], "r": [W(-2.2, 5.2), W(0, 5.2), W(2.2, 5.2)], "l": [W(0, 5.2)], "b": [W(-1.4, 5.2), W(1.4, 5.2)]}, deep=0.24, trim=TRIMW)
    course(s, w, d, 4.32, 0.12, 0.2, TRIMW)
    cornice(s, w, d, 7.4)
    bay(s, -1.45, b, 7.35, 3.0, 1.0, BOARD, 2, d / 2)
    gable_(s, w, d, 7.9, 3.4, SHINGLE, BOARD)
    s.box(0.9, 4.2, d / 2, 2.2, 0.18, 1.5, TRIMW, n=0)
    for x in (1.0, 3.0):
        s.rod([(x, b, d / 2 + 1.35), (x, 4.2, d / 2 + 1.35)], 0.1, TRIMW, seg=(8, 5, 4)[s.q])
    s.box(0.9, b - 0.15, d / 2, 2.2, 0.17, 1.5, TRIMW, n=0)
    stoop(s, 1.95, d / 2 + 1.45, b, 1.5)
    s.lay(7.6, 12, 11.6)


def gable_(s, w, d, y, h, tone, wall, over=0.45, x=0.0, z=0.0, ry=0.0, fancy=True):
    """A steep gable to the street: shingles, white verges, a half-round window, fish-scale boards, a cut board at the top."""
    with s.at(x, 0, z, ry=ry):
        L = d + 2 * over
        a, b = (w / 2 + over, y - over * h / (w / 2)), (0.0, y + h)
        for sg in (-1, 1):
            q = [(sg * a[0], a[1], L / 2), (sg * a[0], a[1], -L / 2), (0, b[1], -L / 2), (0, b[1], L / 2)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), tone, cut=(3, 1, 1)[s.q])
            q = [(sg * a[0], a[1] - 0.2, -L / 2), (sg * a[0], a[1] - 0.2, L / 2), (0, b[1] - 0.2, L / 2), (0, b[1] - 0.2, -L / 2)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), TRIMW)
            q = [(sg * a[0], a[1] - 0.2, L / 2), (sg * a[0], a[1] - 0.2, -L / 2), (sg * a[0], a[1], -L / 2), (sg * a[0], a[1], L / 2)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), TRIMW)
            for zz in (L / 2 - 0.02, -L / 2 + 0.02):
                s.rod([(sg * a[0], a[1] - 0.1, zz), (0, b[1] - 0.1, zz)], 0.15, TRIMW, seg=(5, 4, 3)[s.q])
        for r in (0, math.pi):
            with s.at(0, 0, 0, ry=r):
                s.m.slab([(-w / 2, y - 0.02), (w / 2, y - 0.02), (0, y + h * 0.97)], d / 2 - 0.3, 0.3, wall, b=0, r=0.0, n=1, bn=1)
                if fancy:
                    s.m.slab(shape(0, y + 0.45, w * 0.24, h * 0.42, "round", s.q), d / 2 - 0.02, 0.1, TRIMW, b=0, r=0.0, n=1, bn=1)
                    s.pane(0, y + 0.55, w * 0.17, h * 0.26, d / 2 + 0.1, "room")
                    if s.q < 2:
                        s.box(-w * 0.22, y + h * 0.56, d / 2 + 0.22, w * 0.44, 0.13, 0.1, TRIMW, n=0)
                        s.m.slab([(-w * 0.2, y + h * 0.6), (w * 0.2, y + h * 0.6), (0, y + h * 0.95)], d / 2 + 0.2, 0.08, wall.but(c=0xf6d8a0), b=0, r=0.0, n=1, bn=1)
        s.rod([(0, b[1] + 0.05, L / 2), (0, b[1] + 0.05, -L / 2)], 0.1, TRIMW, seg=(5, 4, 3)[s.q])


def turretHouse(s):
    """A house with a round turret on its corner, a pointed cap like a hat, a balcony under the gable."""
    w, d, b = 7.6, 7.8, 0.9
    s.box(-w / 2, 0, -d / 2, w, b, d, STONEB, n=0, skip="yY")
    for y0, y1, ops in ((b, 4.1, {"f": [D(0.9, b + 0.04, c=MINTD), W(2.6, 1.9, 1.1, 1.5)], "r": [W(-2, 1.9), W(0.4, 1.9), W(2.4, 1.9)], "l": [W(-1, 1.9)], "b": [W(-1.6, 1.9), W(1.6, 1.9)]}), (4.1, 7.2, {"f": [W(0.7, 4.9), W(2.5, 4.9)], "r": [W(-2, 4.9), W(0.4, 4.9), W(2.4, 4.9)], "l": [W(-1, 4.9)], "b": [W(-1.6, 4.9), W(1.6, 4.9)]})):
        storey(s, w, d, y0, y1, BOARD, ops, deep=0.24, trim=TRIMW)
    course(s, w, d, 4.0, 0.12, 0.2, TRIMW)
    cornice(s, w, d, 7.1)
    gable_(s, d, w, 7.6, 3.0, SHINGLEP, BOARD, ry=math.pi / 2)
    with s.at(-w / 2 + 0.9, 0, d / 2 - 0.7):
        k = (22, 13, 8)[s.q]
        r = 1.85
        s.cyl(0, 0, 0, r + 0.08, b, STONEB, seg=k, n=0)
        ops = [W(a * r, y, 0.85, 1.5) for y in (1.8, 4.8, 7.8) for a in (-1.15, -0.38, 0.38)] + [W(1.15 * r, 7.8, 0.85, 1.5)]
        drum(s, r, b, 9.9, BOARD, ops, deep=0.22, trim=TRIMW, k=k)
        for y in (3.95, 7.0, 9.75):
            s.lathe([(r, y), (r + 0.18, y + 0.05), (r + 0.18, y + 0.22), (r, y + 0.28)], TRIMW, r=0.0, n=0, seg=k)
        s.lathe(None, SHINGLEP, smooth=np.array([(r + 0.45, 9.95), (r + 0.3, 10.3), (1.25, 11.8), (0.5, 13.4), (0.05, 14.6)]), seg=k)
        s.lathe([(r, 10.0), (r + 0.46, 9.93)], TRIMW, r=0.0, n=0, seg=k)
        s.ball(0, 14.7, 0, 0.17, GOLDT, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    stoop(s, 0.9, d / 2 + 0.05, b, 1.6)
    s.lay(9.6, 11, 14.8)


def cornerCafe(s):
    """The café on the corner: glass all along the street under a scalloped awning, a flat above behind two bays, a deep crown."""
    w, d = 9.4, 7.2
    storey(s, w, d, 0, 3.6, BOARD, {"f": [shop(-2.4, 0.75, 3.2, 2.2, seed=41, roll=False), D(0.4, 0.04, 1.3, 2.5, YELD), shop(2.9, 0.75, 2.6, 2.2, seed=42, roll=False)], "r": [shop(0.8, 0.75, 3.4, 2.2, seed=43, roll=False)], "l": [W(0, 1.2)], "b": [W(-2, 1.2), W(2, 1.2)]}, deep=0.3, trim=TRIMW)
    storey(s, w, d, 3.6, 7.0, BOARD, {"f": [W(0.3, 4.5)], "r": [W(-2, 4.5), W(0.2, 4.5), W(2.2, 4.5)], "l": [W(0, 4.5)], "b": [W(-2.4, 4.5), W(0, 4.5), W(2.4, 4.5)]}, deep=0.24, trim=TRIMW)
    course(s, w, d, 3.5, 0.16, 0.26, TRIMW)
    for x in (-2.5, 2.9):
        bay(s, x, 3.95, 6.85, 2.7, 0.9, BOARD, 1, d / 2, cap=False)
    cornice(s, w, d, 6.95, out=0.5, h=0.75)
    lid(s, w - 0.4, d - 0.4, 7.05, STONEB)
    s.m.slab([(-1.9, 7.7), (1.9, 7.7), (1.5, 8.3), (0.8, 8.35), (0, 8.9), (-0.8, 8.35), (-1.5, 8.3)], d / 2 + 0.05, 0.28, TRIMW, b=0, r=0.0, n=1, bn=1)
    with s.at(0, 8.15, d / 2 + 0.34, rx=math.pi / 2):
        s.cyl(0, 0, 0, 0.3, 0.05, GOLDT, seg=(12, 7, 5)[s.q], n=0)
    for x0, x1 in ((-4.3, -0.5), (1.3, 4.6)):
        f = lambda u, v, x0=x0, x1=x1: np.stack([x0 + (x1 - x0) * u, 3.35 - 0.75 * v, d / 2 + 0.3 + 1.35 * v ** 0.9], -1)
        s.sheet(lambda u, v, f=f: f(u, 1 - v), (8, 4, 2)[s.q], (3, 2, 1)[s.q], Tone(0xf07f8a, "stripe", 0.9))
        s.sheet(lambda u, v, f=f: f(u, v) - np.array([0, 0.04, 0]), (8, 4, 2)[s.q], (3, 2, 1)[s.q], Tone(0xe8d8d0, "canvas", 0.9))
        n = (11, 6, 0)[s.q]
        for i in range(n):
            xa, xb = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            s.quad((xa, 2.36, d / 2 + 1.66), (xb, 2.36, d / 2 + 1.66), (xb, 2.62, d / 2 + 1.66), (xa, 2.62, d / 2 + 1.66), Tone([0xf07f8a, 0xfdfaf2][i % 2], "canvas", 0.9), under=Tone(0xe8d8d0, "canvas", 0.9))
    for x in (-3.4, -1.6, 3.2):  # tables outside
        with s.at(x, 0, d / 2 + 2.4):
            s.cyl(0, 0, 0, 0.05, 0.72, IRONB, seg=(6, 4, 3)[s.q], n=0)
            s.cyl(0, 0.72, 0, 0.42, 0.06, TRIMW, seg=(14, 8, 6)[s.q], n=0)
            for q in (-1, 1):
                s.cyl(q * 0.72, 0, 0.1, 0.2, 0.46, wood([REDD, YELD][q > 0]), seg=(9, 6, 5)[s.q], n=0)
    s.lay(10.6, 11, 9)


def twinHouse(s):
    """Two homes in one front, a stair up to each door, flat-topped with a false front stepped like a wedding cake."""
    w, d, b = 9.6, 7.4, 1.0
    s.box(-w / 2, 0, -d / 2, w, b, d, STONEB, n=0, skip="yY")
    s.box(-w / 2 + 0.4, 0, d / 2 - 0.02, 2.6, 0.02, 0.02, STONEB, n=0)
    storey(s, w, d, b, 4.2, BOARD, {"f": [D(-0.95, b + 0.04, 1.1, 2.3, NAVYD), D(0.95, b + 0.04, 1.1, 2.3, PLUMD)], "r": [W(-1.6, 2), W(1.6, 2)], "l": [W(-1.6, 2), W(1.6, 2)], "b": [W(-2.6, 2), W(0, 2), W(2.6, 2)]}, deep=0.24, trim=TRIMW)
    storey(s, w, d, 4.2, 7.3, BOARD, {"f": [W(-0.75, 5.0, 0.8), W(0.75, 5.0, 0.8)], "r": [W(-1.6, 5), W(1.6, 5)], "l": [W(-1.6, 5), W(1.6, 5)], "b": [W(-2.6, 5), W(0, 5), W(2.6, 5)]}, deep=0.24, trim=TRIMW)
    course(s, w, d, 4.1, 0.12, 0.2, TRIMW)
    for x in (-3.2, 3.2):
        bay(s, x, b, 7.15, 2.7, 0.95, BOARD, 2, d / 2, cap=False)
    cornice(s, w, d, 7.2, out=0.42, h=0.6)
    lid(s, w - 0.4, d - 0.4, 7.3, STONEB)
    line = [(-w / 2, 7.7), (w / 2, 7.7), (w / 2, 8.3), (3.4, 8.3), (3.4, 8.9), (1.7, 8.9), (1.7, 9.5), (-1.7, 9.5), (-1.7, 8.9), (-3.4, 8.9), (-3.4, 8.3), (-w / 2, 8.3)]
    s.m.slab(line, d / 2 - 0.3, 0.34, BOARD, b=0, r=0.0, n=1, bn=1)
    for x0, x1, y in ((-1.85, 1.85, 9.5), (-3.55, -1.7, 8.9), (1.7, 3.55, 8.9), (-w / 2 - 0.15, -3.4, 8.3), (3.4, w / 2 + 0.15, 8.3)):
        s.box(x0, y, d / 2 - 0.4, x1 - x0, 0.16, 0.6, TRIMW, n=0)
    stoop(s, 0, d / 2 + 0.05, b, 3.2)
    s.lay(10.4, 10.8, 9.8)


def garageHouse(s):
    """A house over its garage: one wide door at the street, a side stair, a great arched window and a garden on the roof."""
    w, d = 6.8, 8.0
    storey(s, w, d, 0, 3.0, STONEB, {"f": [door(-0.9, 0.04, 3.4, 2.4, "rect", tone=wood(0xf4f0e6), trim=TRIMW)], "r": [], "l": [], "b": [W(0, 1.0)]}, deep=0.3, trim=TRIMW)
    storey(s, w, d, 3.0, 6.8, BOARD, {"f": [W(-0.9, 3.8, 3.2, 2.5, kind="round"), D(2.35, 3.04, 1.0, 2.3, YELD)], "r": [W(-2.2, 3.9), W(0, 3.9), W(2.2, 3.9)], "l": [W(0, 3.9)], "b": [W(-1.4, 3.9), W(1.4, 3.9)]}, deep=0.24, trim=TRIMW)
    cornice(s, w, d, 6.7, out=0.4, h=0.55)
    lid(s, w - 0.4, d - 0.4, 6.9, STONEB)
    s.box(1.75, 2.85, d / 2, 1.65, 0.17, 1.2, TRIMW, n=0)
    n = (12, 6, 3)[s.q]
    for i in range(n):  # the stair comes down along the front
        s.box(1.75 + 0.02, 0, d / 2 + 1.2 + i * 2.6 / n, 1.6, 2.85 * (1 - (i + 0.5) / n), 2.6 / n, STONEB, n=0, skip="y")
    for x in (1.72, 3.42):
        s.rod([(x, 3.85, d / 2 + 0.1), (x, 3.85, d / 2 + 1.2), (x, 0.95, d / 2 + 3.8)], 0.05, IRONB, seg=(5, 4, 3)[s.q])
        if s.q < 2:
            for i in range(8):
                k = i / 7
                s.rod([(x, 2.95 - 2.85 * k, d / 2 + 1.2 + 2.6 * k), (x, 3.85 - 2.9 * k, d / 2 + 1.2 + 2.6 * k)], 0.03, IRONB, seg=3, caps=False)
    ends = [((x, 7.35, z), 0.62) for x, z in ((-2.3, 2.6), (-0.6, 3.0), (1.2, 2.7), (2.5, 1.2), (-2.6, 0.4))]
    crown(s.m, s.q, ends, (0x3f7a3a, 0x7ab04c, 0xc0dc78), 0.2, (1.8, 1.7, 1)[s.q], 0.8)
    if s.q < 2:
        for i in range((26, 12)[s.q]):
            (x, y, z), r = ends[i % 5]
            a = i * 2.4
            s.ball(x + math.cos(a) * 0.5, y + 0.2 + 0.2 * math.sin(i), z + math.sin(a) * 0.5, 0.1, Tone([0xf07fa8, 0xffd45e, 0xffffff][i % 3], "clean", 0.7), seg=5, rings=3)
    s.lay(7.8, 13, 8.2)


def tramBarn(s):
    """The tram shed: a wide brick front with two great arches, tracks out of them, a clock in its gable, a bell."""
    w, d = 11.4, 7.6
    storey(s, w, d, 0, 4.4, BRICKB, {"f": [gap(-2.7, 0.04, 3.6, 3.7, "round"), gap(2.7, 0.04, 3.6, 3.7, "round")], "r": [W(-2, 1.4), W(0.4, 1.4), W(2.6, 1.4)], "l": [W(0, 1.4)], "b": [W(-3, 1.4), W(0, 1.4), W(3, 1.4)]}, deep=0.4, trim=TRIMW, room=5.0)
    course(s, w, d, 4.3, 0.2, 0.3, TRIMW, 0.4 if s.q < 2 else 0)
    gable_(s, w, d, 4.6, 3.6, SHINGLE, BRICKB, over=0.4, fancy=False)
    with s.at(0, 6.2, d / 2 + 0.03, rx=math.pi / 2):
        s.cyl(0, 0, 0, 0.8, 0.14, TRIMW, seg=(22, 12, 8)[s.q], n=0)
        s.cyl(0, 0.05, 0, 0.64, 0.12, Tone(0xfff6dc, "clean", 0.5, g=0.45), seg=(22, 12, 8)[s.q], n=0)
    if s.q < 2:
        s.box(-0.035, 6.2, d / 2 + 0.21, 0.07, 0.46, 0.03, IRONB, n=0)
        s.box(0, 6.16, d / 2 + 0.21, 0.34, 0.07, 0.03, IRONB, n=0)
    for x in (-2.7, 2.7):
        for q in (-0.5, 0.5):
            s.box(x + q - 0.04, 0.02, -1.0, 0.08, 0.05, d / 2 + 3.6, IRONB, n=0)
    with s.at(-2.7, 0.07, 1.6, ry=-math.pi / 2):
        tram(s, inside=True)
    with s.at(0, 8.1, 0):
        for x in (-0.5, 0.5):
            for z in (-0.5, 0.5):
                s.rod([(x, 0, z), (x, 1.3, z)], 0.08, TRIMW, seg=(6, 4, 3)[s.q])
        s.lathe(None, GOLDT, smooth=np.array([(0.36, 0.35), (0.26, 0.6), (0.16, 0.9), (0.02, 0.98)]), seg=(12, 7, 5)[s.q])
        s.lathe(None, SHINGLE, smooth=np.array([(0.95, 1.25), (0.5, 1.7), (0.03, 2.4)]), seg=(12, 8, 5)[s.q])
    s.lay(12.4, 11.4, 10.6)


def tram(s, inside=False):
    """A small cable tram: open seats at the front, a lit room behind, cream over deep red, gold lines; nose to +x."""
    r = Tone(0x8a2f3a, "clean", 0.4)
    c = Tone(0xfaf0dc, "clean", 0.45)
    s.box(-2.7, 0.32, -0.95, 5.4, 0.22, 1.9, IRONB, n=0)
    for x in (-1.5, 1.5):
        for z in (-0.62, 0.62):
            with s.at(x, 0.28, z, rx=math.pi / 2):
                s.cyl(0, -0.06, 0, 0.27, 0.12, IRONB, seg=(12, 7, 5)[s.q], n=0)
    s.box(-2.5, 0.54, -0.95, 3.0, 0.8, 1.9, r, b=0.03, n=n_(s))
    s.box(-2.5, 1.34, -0.93, 3.0, 1.0, 1.86, c, n=0)
    for ry in (0, math.pi):
        with s.at(-1.0, 0, 0, ry=ry):
            for i in range(3):
                s.box(-1.35 + i * 0.95, 1.45, 0.93, 0.78, 0.76, 0.03, Tone(0xffdf9c, "clean", 0.3, g=0.5), n=0)
            s.box(-1.5, 1.28, 0.94, 3.0, 0.07, 0.04, GOLDT, n=0)
    s.box(0.5, 0.54, -0.35, 1.9, 0.42, 0.7, wood(0xb8834a), n=0)
    s.box(0.5, 0.96, -0.07, 1.9, 0.5, 0.14, wood(0xb8834a), n=0)
    s.box(2.45, 0.54, -0.9, 0.1, 0.75, 1.8, r, n=0)
    for x in (0.62, 1.5, 2.5):
        for z in (-0.9, 0.9):
            s.rod([(x, 0.54, z), (x, 2.4, z)], 0.04, GOLDT, seg=(6, 4, 3)[s.q])
    n = (8, 5, 3)[s.q]
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n
        s.quad((-2.75, 2.34 + 0.34 * math.sin(a), 1.02 * math.cos(a)), (2.75, 2.34 + 0.34 * math.sin(a), 1.02 * math.cos(a)), (2.75, 2.34 + 0.34 * math.sin(b), 1.02 * math.cos(b)), (-2.75, 2.34 + 0.34 * math.sin(b), 1.02 * math.cos(b)), c)
    s.box(-2.75, 2.28, -1.02, 5.5, 0.07, 2.04, r, n=0)
    for x, sg in ((2.75, 1), (-2.75, -1)):
        with s.at(x, 0, 0, ry=sg * math.pi / 2):
            s.m.slab([(-1.02, 2.32), (1.02, 2.32)] + [(1.02 * math.cos(math.pi * i / 6), 2.34 + 0.34 * math.sin(math.pi * i / 6)) for i in range(1, 6)], -0.05, 0.06, c, b=0, r=0.0, n=1, bn=1)
    s.ball(2.62, 1.05, 0, 0.17, Tone(0xffe9a0, "clean", 0.3, g=1.0), seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    if not inside:
        s.lay(5.6, 2.1, 2.8)


NEAR = [paintedHouse, turretHouse, cornerCafe, twinHouse, garageHouse, tramBarn]


# ---------- The grown city ----------

def off(s):
    """How much further from its wall a pane stands at the plainest size: these flats are seen from a kilometre away, over the water."""
    return 0.3 if s.q == 2 else 0.0


def bayFlats(s):
    """Flats six floors high: a row of round bays all the way up, each its own pastel, white rings at every floor."""
    n, w = 4, 3.9
    h = 0.8 + 6 * 3.1
    s.box(-n * w / 2, 0, -4.4, n * w, h, 7.6, BOARD, n=0, skip="y")
    k = (12, 8, 5)[s.q]
    cs = (0xf8c8d0, 0xbfe4d8, 0xfbe2a8, 0xc4d4f2)
    for i in range(n):
        x = (i - (n - 1) / 2) * w
        for r in (0, math.pi):
            with s.at(x, 0, -0.6, ry=r):
                a = np.linspace(-math.pi / 2, math.pi / 2, k + 1)
                P = np.stack([np.sin(a) * 1.55, 3.8 + np.cos(a) * 1.15], 1)
                for (p, q) in zip(P, P[1:]):
                    L = math.hypot(*(q - p))
                    with s.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, ry=math.atan2(-(q[1] - p[1]), q[0] - p[0])):
                        s.box(-L / 2 - 0.02, 0.0, -0.25, L + 0.04, h, 0.25, Tone(cs[i], "seam", 0.7), n=0, skip="y")
                        for j in range(6):
                            s.pane(0, 1.5 + j * 3.1, L - 0.12, 1.75, 0.03 + off(s), "room" if j else "shop")
                if s.q < 2:
                    for j in range(7):
                        y = 0.72 + j * 3.1
                        for (p, q) in zip(P * (1.06, 1.0) + (0, 0.1), P[1:] * (1.06, 1.0) + (0, 0.1)):
                            s.quad((p[0], y, p[1]), (q[0], y, q[1]), (q[0], y + 0.26, q[1]), (p[0], y + 0.26, p[1]), TRIMW)
                            s.quad((p[0], y + 0.26, p[1]), (q[0], y + 0.26, q[1]), (q[0], y + 0.26, q[1] - 0.3), (p[0], y + 0.26, p[1] - 0.3), TRIMW)
    s.box(-n * w / 2 - 0.3, h, -5.9, n * w + 0.6, 0.5, 10.6, TRIMW, n=0)
    s.box(-n * w / 2 + 1, h + 0.5, -4.2, n * w - 2, 1.0, 7.2, SHINGLE, n=0)
    for q in (-1, 1):
        with s.at(0, 0, -0.6, ry=q * math.pi / 2):
            for i in range(3):
                for j in range(6):
                    s.pane(-2.4 + i * 2.4, 1.5 + j * 3.1, 1.2, 1.7, n * w / 2 + 0.03 + off(s), "room")
    s.lay(16.8, 11.4, 21)


def stepFlats(s):
    """Flats that step down like the hill, each step another colour, gardens on every roof."""
    cs = (0xfbe2a8, 0xf8c8d0, 0xbfe4d8, 0xc4d4f2, 0xf6b8a0)
    for i in range(5):
        x, f = -6.4 + i * 3.2, 8 - i
        h = 0.6 + f * 3.0
        s.box(x - 1.6, 0, -4.2, 3.2, h, 8.4, Tone(cs[i], "seam", 0.7), n=0, skip="y")
        for r in (0, math.pi):
            with s.at(x, 0, 0, ry=r):
                for j in range(f):
                    y = 0.9 + j * 3.0
                    s.pane(0, y, 2.3, 1.9, 4.23 + off(s), "room" if j else "shop")
                    if s.q < 2:
                        s.box(-1.3, y - 0.18, 4.2, 2.6, 0.14, 0.75 if (i + j) % 2 else 0.2, TRIMW, n=0)
        s.box(x - 1.7, h, -4.35, 3.4, 0.3, 8.7, TRIMW, n=0)
        if s.q < 2:
            crown(s.m, s.q, [((x, h + 0.6, z), 0.62) for z in (-2.6, 0, 2.6)], (0x3f7a3a, 0x7ab04c, 0xc0dc78), 0.24, (1.2, 1.3, 1)[s.q], 0.8)
    for q, f in ((-1, 8), (1, 4)):
        with s.at(0, 0, 0, ry=q * math.pi / 2):
            for i in range(3):
                for j in range(f):
                    s.pane(-2.6 + i * 2.6, 0.9 + j * 3.0, 1.3, 1.7, 8.03 + off(s), "room")
    s.lay(17.2, 9.4, 26)


def pierHall(s):
    """The great hall on the water's old pier: a long white shed, a glass vault, a slim clock tower in the middle of its front."""
    s.box(-13.4, 0, -7.4, 26.8, 0.6, 14.8, STONEB, b=0.05, n=n_(s), skip="y")
    for x0 in (-13.0, 2.6):
        s.box(x0, 0.6, -6.6, 10.4, 6.2, 13.2, BOARD, n=0, skip="yY")
        for r in (0, math.pi):
            with s.at(0, 0, 0, ry=r):
                c = x0 + 5.2 if r == 0 else -(x0 + 5.2)
                for i in range(4):
                    x = c - 3.9 + i * 2.6
                    s.m.slab(shape(x, 0.6, 2.1, 4.4, "round", s.q), 6.55, 0.16, TRIMW, b=0, r=0.0, n=1, bn=1)
                    s.pane(x, 0.7, 1.6, 3.2, 6.73, "shop")
        k = (12, 7, 4)[s.q]
        for i in range(k):
            a, b = math.pi * i / k, math.pi * (i + 1) / k
            t = Tone(0xbfe4ea, "clean", 0.08, 0.1) if i not in (0, k - 1) else SHINGLE
            s.quad((x0, 6.8 + 3.2 * math.sin(a), 6.8 * math.cos(a)), (x0 + 10.4, 6.8 + 3.2 * math.sin(a), 6.8 * math.cos(a)), (x0 + 10.4, 6.8 + 3.2 * math.sin(b), 6.8 * math.cos(b)), (x0, 6.8 + 3.2 * math.sin(b), 6.8 * math.cos(b)), t)
        for i in range(5 if s.q < 2 else 3):
            x = x0 + i * 10.4 / (4 if s.q < 2 else 2)
            s.rod([(x, 6.8 + 3.3 * math.sin(math.pi * j / k), 6.9 * math.cos(math.pi * j / k)) for j in range(k + 1)], 0.16, TRIMW, seg=(5, 4, 3)[s.q])
        for x, sg in ((x0, -1), (x0 + 10.4, 1)):
            with s.at(x, 0, 0, ry=sg * math.pi / 2):
                s.m.slab([(-6.7, 6.78)] + [(6.7, 6.78)] + [(6.7 * math.cos(math.pi * i / k), 6.8 + 3.1 * math.sin(math.pi * i / k)) for i in range(1, k)], -0.2, 0.2, BOARD, b=0, r=0.0, n=1, bn=1)
    s.box(-2.7, 0.6, -2.7, 5.4, 20.0, 7.6, BOARD, n=0, skip="y")
    for r in range(4):
        with s.at(0, 0, 1.1, ry=r * math.pi / 2):
            dd = 3.8 if r % 2 == 0 else 2.7
            for y in (8.2, 11.4, 14.6):
                s.pane(0, y, 1.6, 2.2, dd + 0.03, "room")
            with s.at(0, 18.6, dd + 0.02, rx=math.pi / 2):
                s.cyl(0, 0, 0, 1.35, 0.2, GOLDT, seg=(22, 12, 8)[s.q], n=0)
                s.cyl(0, 0.06, 0, 1.12, 0.2, Tone(0xfff6dc, "clean", 0.5, g=0.45), seg=(22, 12, 8)[s.q], n=0)
    s.m.slab(shape(0, 0.6, 3.4, 5.2, "round", s.q), 4.85, 0.24, TRIMW, b=0, r=0.0, n=1, bn=1)
    s.pane(0, 0.7, 2.7, 3.7, 5.12, "shop")
    s.box(-3.0, 20.6, -3.0, 6.0, 0.5, 8.2, TRIMW, n=0)
    with s.at(0, 21.1, 1.1):
        for i in range(8):
            a = i / 8 * TAU
            s.rod([(math.cos(a) * 1.8, 0, math.sin(a) * 1.8), (math.cos(a) * 1.8, 3.2, math.sin(a) * 1.8)], 0.2, TRIMW, seg=(6, 4, 3)[s.q])
        s.lathe(None, TEALC, smooth=np.array([(2.5, 3.1), (2.2, 4.0), (1.2, 5.2), (0.4, 6.2), (0.05, 8.0)]), seg=(20, 12, 8)[s.q])
    s.lay(28, 16, 29)


def sailTower(s):
    """A tower like a sail full of wind: flat behind, one long curve in front that leans out and comes back to a point."""
    n, k, fh = 30, 14, 3.1
    foot(s, 11.5, 4.0, TRIMW, 4)
    def at(j):
        t = j / n
        w = 5.6 * (1 - t ** 1.7) + 0.35
        b = 2.4 + 3.2 * math.sin(math.pi * min(1, t * 0.95 + 0.1)) * (1 - 0.3 * t)
        a = np.linspace(-math.pi / 2, math.pi / 2, k - 2)
        F = np.stack([np.sin(a) * w, -2.6 + np.cos(a) * b * 1.5], 1)
        return np.concatenate([F, [[w * 0.5, -3.1], [-w * 0.5, -3.1]]])
    loft(s, at, 4.0, n, fh)
    for i in (0, k - 3):
        s.rod([(at(j)[i][0] * 1.02, 4 + j * fh, at(j)[i][1]) for j in range(0, n + 1, 3)], 0.34, STEELW, seg=(7, 5, 4)[s.q])
    for j in range(2, n, (2, 4, 8)[s.q]):
        P = at(j)[: k - 2]
        for p, q in zip(P * (1.03, 1.0) + (0, 0.22), P[1:] * (1.03, 1.0) + (0, 0.22)):
            s.quad((p[0], 4 + j * fh - 0.35, p[1]), (q[0], 4 + j * fh - 0.35, q[1]), (q[0], 4 + j * fh + 0.1, q[1]), (p[0], 4 + j * fh + 0.1, p[1]), STEELW, under=STEELW)
    y = 4 + n * fh
    s.rod([(0, y - 3, -2.8), (0, y + 9, -2.8)], 0.3, STEELW, seg=(7, 4, 3)[s.q], scale=[1, 0.2])
    s.lay(13, 11, y + 9)


def swellTower(s):
    """A tower whose every floor is a little wave, one over another, so the whole side seems to move."""
    n, k, fh = 28, (30, 16, 10)[s.q], 3.1
    foot(s, 10.5, 4.0, STONEB, 4)
    a = np.arange(k) / k * TAU
    base = np.stack([np.sin(a), np.cos(a)], 1) * (1 - 0.08 * np.cos(4 * a))[:, None]
    at = lambda j: base * 4.0
    loft(s, at, 4.0, n, fh)
    for j in range(1, n + 1, (1, 1, 3)[s.q]):
        r = 1.0 + 0.24 * (0.5 + 0.5 * np.sin(a * 3 + j * 0.42)) + 0.05
        plate(s, base * 4.0 * r[:, None], 4 + j * fh - 0.28, 0.36 if s.q < 2 else 0.9, STEELW)
    y = 4 + n * fh
    s.cyl(0, y, 0, 3.0, 2.6, TEALC, seg=k, n=0)
    s.cyl(0, y + 2.6, 0, 3.3, 0.4, STEELW, seg=k, n=0)
    s.lay(11.6, 11.6, y + 3)


def pinTower(s):
    """A slim square tower set on its corner, pale bricks and long lines of glass, a lantern of teal glass at the top."""
    n, fh = 26, 3.1
    foot(s, 9.5, 4.0, TRIMW, 4)
    sq = np.array([(0, 1.0), (0.42, 0.62), (1.0, 0), (0.62, -0.42), (0, -1.0), (-0.42, -0.62), (-1.0, 0), (-0.62, 0.42)], float)
    def at(j):
        r = 5.0 if j < 12 else 4.3 if j < 20 else 3.6
        return sq * r
    for a, b in ((0, 12), (12, 20), (20, 26)):
        loft(s, lambda j, a=a: at(a), 4.0 + a * fh, b - a, fh)
        ribs(s, lambda j, a=a: at(a), 4.0 + a * fh, b - a, fh, range(8), Tone(0xf8d8c8, "brick", 0.9), r=0.42, out=0.1)
        plate(s, at(a) * 1.12, 4 + b * fh - 0.1, 0.7, TRIMW)
    y = 4 + n * fh + 0.6
    s.cyl(0, y, 0, 2.6, 5.0, Tone(0x8fe4da, "clean", 0.1, 0.1, g=0.35), seg=8, n=0)
    s.lathe(None, TEALC, smooth=np.array([(3.2, y + 5), (2.0, y + 7), (0.5, y + 9.5), (0.05, y + 13)]), seg=(16, 8, 8)[s.q])
    s.lay(11, 11, y + 13)


def harpBridge(s):
    """The landmark: a bridge of our own. Two white arches lean together over the water like the frame of a harp, one after the
    other, and the road hangs in them from thin cables. Along x, 190 metres; y 0 the water; the road 17 up."""
    n = (40, 24, 12)[s.q]
    Y = 17.0
    for cx, half, H in ((-46.0, 52.0, 66.0), (52.0, 44.0, 52.0)):
        t = np.linspace(0, 1, n + 1)
        arch = np.stack([cx - half + 2 * half * t, H * np.sin(t * math.pi) ** 0.82 - 3.0, 0 * t], 1)
        for sg in (-1, 1):
            z = sg * (7.4 - 6.2 * np.sin(t * math.pi) ** 1.1)
            P = arch.copy()
            P[:, 2] = z
            s.rod(P, 1.55, STEELW, seg=(9, 6, 4)[s.q], scale=list(1.25 - 0.55 * np.sin(t * math.pi)))
            m = (19, 13, 7)[s.q]
            for i in range(1, m):
                u = i / m
                x, y, zz = (np.interp(u, t, P[:, q]) for q in range(3))
                if y > Y + 3:
                    s.rod([(x + (cx - x) * 0.1, Y + 0.6, sg * 5.2), (x, y, zz)], 0.11 if s.q < 2 else 0.16, Tone(0xf0f4f6, "clean", 0.4), seg=(4, 3, 3)[s.q], caps=False)
        for u in (0.24, 0.38, 0.5, 0.62, 0.76):  # ties between the two halves of an arch
            x, y = np.interp(u, t, arch[:, 0]), np.interp(u, t, arch[:, 1])
            z = 7.4 - 6.2 * math.sin(u * math.pi) ** 1.1
            s.rod([(x, y, -z), (x, y, z)], 0.5, STEELW, seg=(6, 4, 3)[s.q])
        for x in (cx - half, cx + half):
            for z in (-7.4, 7.4):
                s.box(x - 4, -9, z - 3, 8, 11.5, 6, STONEB, b=0.1, n=n_(s))
    s.box(-120, Y - 0.9, -5.6, 240, 1.2, 11.2, STEELW, n=0)
    s.box(-120, Y + 0.3, -4.6, 240, 0.06, 9.2, Tone(0x6a7078, "asphalt", 0.9), n=0)
    for z in (-5.5, 5.3):
        s.box(-120, Y + 0.3, z, 240, 0.9, 0.2, Tone(0xf07f6a, "clean", 0.5), n=0)
    for x in (-112, 110):
        for z in (-4, 4):
            s.rod([(x, -8, z), (x, Y - 0.9, z)], 1.1, STEELW, seg=(8, 5, 4)[s.q])
    if s.q < 2:
        for i in range(24):
            s.rod([(-115 + i * 10, Y + 0.3, -5.4), (-115 + i * 10, Y + 4.4, -5.4)], 0.1, STEELW, seg=4)
            s.ball(-115 + i * 10, Y + 4.6, -5.4, 0.34, Tone(0xffe9b0, "clean", 0.3, g=1.0), seg=6, rings=4)
    s.lay(240, 24, 66)


BLOCKS = [bayFlats, stepFlats, pierHall, sailTower, swellTower, pinTower, harpBridge]
