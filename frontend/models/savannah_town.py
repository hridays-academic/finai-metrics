"""
The savannah town (phase 41): round houses of warm clay painted with bold bands and triangles (our own patterns), under
wide roofs of golden straw; a granary like a great pot, a shop full of cloth, a canvas lodge on a deck. Grown: towers
woven like baskets, stacked like beads, folded like a termite hill. Nothing here is a copy of a real building.
"""
from roofs import *  # noqa: F401,F403
from roofs import _dimmed, _mix

CLAYW = Tone(0xffffff, "concrete", 1.0)     # takes the copy's own colour
OCHRE = Tone(0xc8793c, "concrete", 0.95)
CREAM = Tone(0xf6e8cc, "concrete", 0.95)
STRAWG = Tone(0xdfb25a, "weave", 0.97)
POLE = Tone(0x7a5638, "bark", 0.95)
WOODS = Tone(0xa8733f, "planks", 0.8)
CANVAS = Tone(0xf2e4c4, "canvas", 0.95)
BLACKP, WHITEP, REDP, YELP, BLUEP, TEALP = 0x2c2624, 0xfbf3e2, 0xc8452c, 0xf0b030, 0x2f6fae, 0x2a9a8a
paint = lambda c: Tone(c, "concrete", 0.9)
wood = lambda c: Tone(c, "planks", 0.6)
W = lambda x, y, w=0.9, h=1.0, c=TEALP, kind="rect", **k: win(x, y, w, h, kind, tone=wood(c), trim=CREAM, **k)
D = lambda x, y, w=1.2, h=2.15, c=BLUEP, kind="rect", **k: door(x, y, w, h, kind, tone=wood(c), trim=CREAM, **k)


def bands(s, r, y, h, kind, c0, c1, n=16, skip=0.0, a0=0.0, sides=0):
    """A painted ring round a round wall: triangles, diamonds or steps of c1 on c0 (skip: the gap for a door, metres wide; sides: how many
    flat pieces a drum has, and the paint then lies on each)."""
    if sides:
        half, m = r * math.sin(math.pi / sides), max(1, round(n / sides))
        for i in range(sides):
            a = i / sides * TAU
            t = (a + math.pi) % TAU - math.pi
            lo, hi = -half - 0.012, half + 0.012
            if abs(t) * r - half < skip / 2:  # (beside the door the ring starts later; over it there is none)
                if i == 0:
                    parts = [(lo, -skip / 2), (skip / 2, hi)]
                else:
                    gap = skip / 2 - half
                    parts = [(lo + gap, hi)] if t > 0 else [(lo, hi - gap)]
            else:
                parts = [(lo, hi)]
            with s.at(math.sin(a) * r * math.cos(math.pi / sides), 0, math.cos(a) * r * math.cos(math.pi / sides), ry=a):
                for u, v in parts:
                    if v - u > 0.05:
                        s.quad((u, y, 0.05), (v, y, 0.05), (v, y + h, 0.05), (u, y + h, 0.05), paint(c0))
                for j in range(m if s.q < 2 else 0):
                    x, w = (j + 0.5) / m * 2 * half - half, half / m * 0.84
                    if any(u <= x - w and x + w <= v for u, v in parts):
                        P = lambda t, v: (x + t * w, y + h * v, 0.09)
                        s.quad(*((P(-1, 0.1), P(1, 0.1), P(0, 0.9), P(0, 0.9)) if kind == "tri" else (P(-1, 0.5), P(0, 0.08), P(1, 0.5), P(0, 0.92))), paint(c1))
        return
    k = (n * 2, n, max(8, n // 2))[s.q]
    g = skip / r / 2
    def ring_(r0, y0, y1, c):
        for i in range(k):
            a, b = i / k * TAU, (i + 1) / k * TAU
            m = ((a + b) / 2 - a0 + math.pi) % TAU - math.pi
            if abs(m) < g:
                continue
            P = lambda t, y_: (math.sin(t) * r0, y_, math.cos(t) * r0)
            s.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), paint(c))
    ring_(r + 0.06, y, y + h, c0)
    if s.q == 2:
        return
    r1 = r + 0.1
    for i in range(n):
        m, w = (i + 0.5) / n * TAU, TAU / n * 0.42
        q = (m - a0 + math.pi) % TAU - math.pi
        if abs(q) < g + w:
            continue
        P = lambda t, v: (math.sin(m + t * w) * r1 * (1 / math.cos(w * 0.5) if t == 0 else 1), y + h * v, math.cos(m + t * w) * r1 * (1 / math.cos(w * 0.5) if t == 0 else 1))
        if kind == "tri":
            s.quad(P(-1, 0.1), P(1, 0.1), P(0, 0.9), P(0, 0.9), paint(c1))
        elif kind == "dia":
            s.quad(P(-1, 0.5), P(0, 0.08), P(1, 0.5), P(0, 0.92), paint(c1))
        else:
            for j, (u, v0, v1) in enumerate(((0.95, 0.08, 0.36), (0.6, 0.36, 0.64), (0.26, 0.64, 0.92))):
                s.quad(P(-u, v0), P(u, v0), P(u, v1), P(-u, v1), paint(c1))


def straw(s, r, y, h, x=0.0, z=0.0, courses=5, pw=0.95, tone=STRAWG):
    """A straw cone in rings, bound at the top, its poles showing under the edge."""
    cone(s, r, y, h, tone, courses, pw, x, z)
    if s.q < 2:
        with s.at(x, 0, z):
            n = (18, 10)[s.q]
            for i in range(n):
                a = i / n * TAU
                s.rod([(math.cos(a) * r * 0.6, y + 0.42 * h * 0.4, math.sin(a) * r * 0.6), (math.cos(a) * r * 0.99, y - 0.1, math.sin(a) * r * 0.99)], 0.05, POLE, seg=(5, 3)[s.q], caps=False)
            s.torus(0, y + h * 0.97, 0, 0.2, 0.06, Tone(REDP, "canvas", 0.9), seg=(10, 6)[s.q], tube=(5, 3)[s.q])


def roundHouse(s):
    """The round house: painted in two bands, a deep straw roof on a ring of posts, a clay bench all round."""
    r, k = 3.0, (26, 15, 9)[s.q]
    s.cyl(0, 0, 0, 4.2, 0.28, OCHRE, top=4.1, seg=k, n=0)
    sides = drum(s, r, 0.28, 3.0, CLAYW, [D(0, 0.3, 1.2, 2.1, BLUEP), W(1.75, 1.2), W(-1.75, 1.2), W(4.4, 1.2), W(-4.4, 1.2)], deep=0.3, trim=CREAM, k=(24, 14, 9)[s.q])
    bands(s, r, 0.3, 0.75, "tri", REDP, WHITEP, 18, 1.6, sides=sides)
    bands(s, r, 2.42, 0.55, "dia", BLACKP, YELP, 20, sides=sides)
    straw(s, 4.7, 2.75, 3.3)
    for i in range((10, 8, 6)[s.q]):
        a = (i + 0.5) / (10, 8, 6)[s.q] * TAU
        s.rod([(math.sin(a) * 4.0, 0.2, math.cos(a) * 4.0), (math.sin(a) * 4.0, 3.2, math.cos(a) * 4.0)], 0.1, POLE, seg=(6, 4, 3)[s.q])
    jar(s, 1.6, 0.28, 3.4, 0.3, Tone(0xa8552e, "concrete", 0.9)) if s.q < 2 else None
    s.lay(9.6, 9.6, 6.4)


def twinRounds(s):
    """Two round houses, a painted wall between them with a stepped gate."""
    for x, r, h, c0, c1, kd, col in ((-3.6, 2.35, 2.8, YELP, REDP, "dia", REDP), (3.7, 2.0, 2.5, TEALP, WHITEP, "tri", TEALP)):
        with s.at(x, 0, -0.6):
            sides = drum(s, r, 0, h, CLAYW, [D(0, 0.04, 1.1, 2.0, col), W(1.9, 1.1, 0.8, 0.9), W(-1.9, 1.1, 0.8, 0.9)], deep=0.28, trim=CREAM, k=(22, 13, 8)[s.q])
            bands(s, r, 0.02, 0.7, kd, c0, c1, 14, 1.5, sides=sides)
            straw(s, r + 1.35, h - 0.2, r + 0.55, courses=5)
    line = [(-1.7, 0), (2.2, 0), (2.2, 1.7), (1.6, 1.7), (1.6, 2.1), (1.15, 2.1), (1.15, 2.9), (0.65, 2.9), (0.65, 3.3), (-0.15, 3.3), (-0.15, 2.9), (-0.65, 2.9), (-0.65, 2.1), (-1.1, 2.1), (-1.1, 1.7), (-1.7, 1.7)]
    s.m.slab(line, 0.35, 0.36, CREAM, b=0.03 if s.q == 0 else 0, r=0.0, n=1, bn=1)
    s.m.slab([(-0.4, 0.02), (0.9, 0.02), (0.9, 2.2), (-0.4, 2.2)], 0.72, 0.05, wood(BLUEP), b=0, r=0.0, n=1, bn=1)
    if s.q < 2:
        for i, x in enumerate((-1.4, -0.95, 1.4, 1.85)):
            s.m.slab([(x - 0.2, 0.35), (x + 0.2, 0.35), (x, 1.3)], 0.71, 0.05, paint([REDP, BLACKP][i % 2]), b=0, r=0.0, n=1, bn=1)
        s.m.slab([(-0.1, 2.45), (0.25, 2.35), (0.6, 2.45), (0.25, 2.8)], 0.71, 0.05, paint(YELP), b=0, r=0.0, n=1, bn=1)
    s.lay(13.2, 8.2, 5.6)


def grainPot(s):
    """The granary: a great clay pot on stone feet under a straw cap, a ladder to its little door."""
    for i in range(6):
        a = i / 6 * TAU
        s.ball(math.cos(a) * 1.9, 0.3, math.sin(a) * 1.9, 0.5, Tone(0x9a8a78, "stone", 0.95), sy=0.85, seg=(9, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
    prof = np.array([(0.02, 0.62), (1.9, 0.64), (2.5, 1.3), (2.75, 2.4), (2.55, 3.8), (2.05, 4.9), (1.7, 5.5)])
    s.lathe(None, CLAYW, smooth=prof, seg=(30, 16, 10)[s.q])
    rr = lambda y: float(np.interp(y, prof[:, 1], prof[:, 0]))
    for y, h, kd, c0, c1 in ((1.55, 0.7, "tri", BLACKP, WHITEP), (3.0, 0.6, "dia", REDP, YELP)):
        bands(s, max(rr(y), rr(y + h)), y, h, kd, c0, c1, 18)
    straw(s, 3.15, 5.15, 2.5, courses=4)
    with s.at(0, 0, rr(4.4) + 0.02, rx=-0.32):
        s.box(-0.5, 3.95, -1.02 + 0.98, 1.0, 1.0, 0.3, wood(BLUEP), b=0.03, n=n_(s))
    for x in (-0.42, 0.42):
        s.rod([(x, 0, 4.0), (x, 4.6, 2.55)], 0.07, POLE, seg=(6, 4, 3)[s.q])
    for i in range((10, 7, 0)[s.q]):
        k = (i + 0.6) / (10, 7, 1)[s.q]
        s.rod([(-0.42, 4.5 * k, 4.0 - 1.42 * k), (0.42, 4.5 * k, 4.0 - 1.42 * k)], 0.05, POLE, seg=(5, 3)[s.q])
    s.lay(6.6, 8, 7.8)


def clothShop(s):
    """The cloth seller's: a painted front with a stepped top, bolts and hanging cloths in every pattern."""
    w, d = 9.0, 5.6
    storey(s, w, d, 0, 3.4, CLAYW, {"f": [gap(-1.6, 0.04, 4.4, 2.5), D(2.8, 0.04, c=TEALP)], "r": [W(0, 1.2)], "l": [W(0, 1.2)], "b": [W(-2, 1.2), W(2, 1.2)]}, deep=0.34, trim=CREAM, room=2.8)
    lid(s, w - 0.5, d - 0.5, 3.35, OCHRE)
    line = [(-w / 2, 3.3), (w / 2, 3.3), (w / 2, 3.9), (3.4, 3.9), (3.4, 4.3), (2.2, 4.3), (2.2, 4.75), (-2.2, 4.75), (-2.2, 4.3), (-3.4, 4.3), (-3.4, 3.9), (-w / 2, 3.9)]
    s.m.slab(line, d / 2 - 0.34, 0.36, CREAM, b=0.03 if s.q == 0 else 0, r=0.0, n=1, bn=1)
    for z in (-d / 2, ):
        s.box(-w / 2, 3.3, z, w, 0.6, 0.3, CREAM, n=0)
    for x in (-w / 2, w / 2 - 0.3):
        s.box(x, 3.3, -d / 2 + 0.3, 0.3, 0.6, d - 0.64, CREAM, n=0)
    if s.q < 2:
        for i in range(9):
            x = -4.0 + i
            s.m.slab([(x - 0.42, 3.42), (x + 0.42, 3.42), (x, 3.84)], d / 2 + 0.01, 0.05, paint([REDP, BLACKP, TEALP][i % 3]), b=0, r=0.0, n=1, bn=1)
        for i in range(3):
            x = -1.3 + i * 1.3
            s.m.slab([(x - 0.45, 4.42), (x, 4.12), (x + 0.45, 4.42), (x, 4.68)], d / 2 + 0.01, 0.05, paint([YELP, REDP, YELP][i]), b=0, r=0.0, n=1, bn=1)
    s.box(-3.7, 0, 1.6, 4.1, 0.95, 0.8, WOODS, b=0.02, n=n_(s))
    cs = (REDP, YELP, BLUEP, TEALP, 0xe86a9a, 0xf07f2c)
    for i in range((9, 6, 3)[s.q]):  # bolts on the counter, more stood up behind
        x = -3.4 + i * 3.6 / (9, 6, 3)[s.q]
        with s.at(x, 1.1, 2.0, rx=math.pi / 2):
            s.cyl(0, -0.36, 0, 0.16, 0.72, Tone(cs[i % 6], "stripe" if i % 2 else "canvas", 0.95), seg=(9, 6, 5)[s.q], n=0)
        s.cyl(x, 0.05, 0.4, 0.2, 1.9 - 0.3 * (i % 3), Tone(cs[(i + 2) % 6], "canvas" if i % 2 else "stripe", 0.95), seg=(9, 6, 5)[s.q], n=0)
    s.rod([(-4.4, 3.0, d / 2 + 1.3), (4.4, 3.0, d / 2 + 1.3)], 0.07, POLE, seg=(6, 4, 3)[s.q])
    for x in (-4.3, 0.95, 4.3):
        s.rod([(x, 0, d / 2 + 1.3), (x, 3.05, d / 2 + 1.3)], 0.09, POLE, seg=(6, 4, 3)[s.q])
    for x0, x1 in ((-4.4, 4.4),):
        f = lambda u, v: np.stack([x0 + (x1 - x0) * u, 3.25 - 0.22 * v - 0.12 * np.sin(v * math.pi), d / 2 + 0.05 + 1.35 * v], -1)
        s.sheet(lambda u, v: f(u, 1 - v), (8, 4, 2)[s.q], (4, 2, 1)[s.q], Tone(0xf07f2c, "stripe", 0.95))
        s.sheet(lambda u, v: f(u, v) - np.array([0, 0.04, 0]), (8, 4, 2)[s.q], (4, 2, 1)[s.q], Tone(0xd06a24, "canvas", 0.95))
    for i in range((5, 4, 3)[s.q]):
        x = -4.0 + i * (4.5 if s.q == 0 else 4.5) / (5, 4, 3)[s.q]
        g = lambda u, v, x=x, i=i: np.stack([x + 0.75 * u, 2.98 - (1.5 + 0.25 * (i % 2)) * v, d / 2 + 1.38 + 0.05 * np.sin(u * 9 + i) * v], -1)
        s.sheet(lambda u, v, g=g: g(u, 1 - v), (5, 3, 2)[s.q], (3, 2, 1)[s.q], Tone(cs[(i + 1) % 6], "stripe", 0.95))
        s.sheet(g, (5, 3, 2)[s.q], (3, 2, 1)[s.q], Tone(_mix(cs[(i + 1) % 6], 0, 0.2), "canvas", 0.95))
    s.lay(9.8, 8.6, 4.9)


def tentLodge(s):
    """The lodge: a canvas house on a wooden deck, its roof one great sail on poles, chairs that look out."""
    deck(s, -4.8, -3.2, 4.8, 4.2, 1.2, WOODS)
    for x in (-4.4, -1.5, 1.5, 4.4):
        for z in (-2.8, 0.5, 3.8):
            s.rod([(x, 0, z), (x, 1.1, z)], 0.15, POLE, seg=(7, 4, 3)[s.q])
    storey(s, 7.4, 4.6, 1.2, 3.7, CANVAS, {"f": [gap(0, 1.22, 2.6, 2.2), W(-2.6, 2.0, 1.2, 1.1, 0x8a5a34), W(2.6, 2.0, 1.2, 1.1, 0x8a5a34)], "r": [W(0, 2.0, 1.4, 1.1, 0x8a5a34)], "l": [W(0, 2.0, 1.4, 1.1, 0x8a5a34)], "b": []}, cz=-0.7, deep=0.12, trim=WOODS, room=2.6)
    f = lambda u, v: np.stack([(u - 0.5) * 11.4, 4.2 + 1.9 * np.cos((v - 0.42) * 3.0) ** 2 - 0.5 * np.sin(u * math.pi) * (0.4 + np.abs(2 * v - 1)), 4.9 - 9.4 * v], -1)
    s.sheet(f, (16, 8, 4)[s.q], (12, 6, 3)[s.q], CANVAS)
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.07, 0]), (16, 8, 4)[s.q], (12, 6, 3)[s.q], Tone(0xd8c49c, "canvas", 0.95))
    for x in (-5.6, 5.6):
        for v, z in ((0.0, 4.9), (1.0, -4.5)):
            y = float(4.2 + 1.9 * math.cos((v - 0.42) * 3.0) ** 2)
            s.rod([(x * 0.99, y, z), (x * 0.92, 0, z * 0.93)], 0.09, POLE, seg=(6, 4, 3)[s.q])
    for x in (-3.4, 3.2):
        with s.at(x, 1.28, 2.6, ry=0.3 if x < 0 else -0.3):
            s.box(-0.4, 0.4, -0.4, 0.8, 0.08, 0.8, CANVAS.but(c=0xe0703a), n=0)
            s.box(-0.4, 0.45, -0.46, 0.8, 0.75, 0.08, CANVAS.but(c=0xe0703a), n=0)
            for a in (-0.36, 0.36):
                for b in (-0.36, 0.36):
                    s.rod([(a, 0, b), (a, 0.75, b)], 0.035, POLE, seg=(5, 3, 3)[s.q])
    rails(s, [(-4.7, 4.1), (-0.9, 4.1)], 1.28, WOODS, "plain") if s.q == 0 else None
    n = 4
    for i in range(n):
        s.box(-0.8, 1.2 * (1 - (i + 1) / (n + 0.4)), 4.2 + i * 0.34, 1.6, 0.1, 0.36, WOODS, n=0)
    s.lay(11.6, 10.6, 6.2)


def sunHouse(s):
    """A new house in the old colours: two thick clay walls, a roof like open wings with panels on it, a tank for the rain."""
    w, d = 8.2, 5.6
    storey(s, w, d, 0, 3.2, CLAYW, {"f": [D(-0.4, 0.04, 1.3, 2.3, YELP), W(-2.7, 0.9, 1.5, 1.5), W(2.3, 0.9, 1.7, 1.5)], "r": [W(-1, 1.1), W(1, 1.1)], "l": [W(0, 1.1)], "b": [W(-2, 1.1), W(2, 1.1)]}, deep=0.42, trim=CREAM)
    lid(s, w - 0.1, d - 0.1, 3.16, CLAYW)  # (the wings stand clear of the walls: without a ceiling you look into nothing)
    if s.q < 2:
        for i in range(5):
            y = 0.35 + i * 0.52
            s.m.slab([(0.75, y), (1.15, y), (1.15, y + 0.26), (0.75, y + 0.26)], d / 2 + 0.0, 0.05, paint([REDP, BLACKP][i % 2]), b=0, r=0.0, n=1, bn=1)
    for sg in (-1, 1):
        a, b = (0.0, 3.55), (sg * (w / 2 + 1.0), 4.75)
        for up, t in ((0.0, Tone(0xb0704a, "seam", 0.6)), (-0.16, WOODS)):
            q = [(a[0], a[1] + up, d / 2 + 1.0), (b[0], b[1] + up, d / 2 + 1.0), (b[0], b[1] + up, -d / 2 - 0.6), (a[0], a[1] + up, -d / 2 - 0.6)]
            flip = (sg < 0) ^ (up < 0)
            s.quad(*(q if not flip else [q[1], q[0], q[3], q[2]]), t)
        for z, f in ((d / 2 + 1.0, 1), (-d / 2 - 0.6, -1)):
            q = [(a[0], a[1] - 0.16, z), (b[0], b[1] - 0.16, z), (b[0], b[1], z), (a[0], a[1], z)]
            s.quad(*(q if f * sg > 0 else [q[1], q[0], q[3], q[2]]), CREAM)
        q = [(b[0], b[1] - 0.16, d / 2 + 1.0), (b[0], b[1] - 0.16, -d / 2 - 0.6), (b[0], b[1], -d / 2 - 0.6), (b[0], b[1], d / 2 + 1.0)]
        s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), CREAM)
        for x in (sg * 1.6, sg * 3.7):
            for z in (-2.2, 2.2):
                s.rod([(x, 3.1, z), (x, 3.45 + abs(x) * 0.235, z)], 0.09, POLE, seg=(5, 4, 3)[s.q])
        for i in range(2):
            x0, x1 = sg * (1.2 + i * 1.75), sg * (2.75 + i * 1.75)
            y0, y1 = 3.62 + abs(x0) * 0.235, 3.62 + abs(x1) * 0.235
            q = [(x0, y0, 2.4), (x1, y1, 2.4), (x1, y1, -2.0), (x0, y0, -2.0)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), Tone(0x27437e, "panel", 0.25, 0.2))
    s.cyl(4.9, 0, -1.4, 0.95, 2.6, Tone(0xc87a4a, "seam", 0.6), seg=(18, 10, 7)[s.q], n=0)
    s.cyl(4.9, 2.6, -1.4, 1.02, 0.16, CREAM, seg=(18, 10, 7)[s.q], n=0)
    s.lay(11, 8.2, 5)


NEAR = [roundHouse, twinRounds, clothShop, tentLodge, sunHouse, grainPot]


# ---------- The grown city ----------

def bomaFlats(s):
    """Flats as a ring of round towers, painted at the foot and the top, each under its own straw-coloured shade."""
    k = (18, 11, 7)[s.q]
    for x, z, r, n, c0, c1 in ((-4.6, 1.2, 3.1, 5, REDP, WHITEP), (4.6, 1.0, 3.1, 6, BLACKP, YELP), (0, -2.0, 3.3, 8, TEALP, WHITEP)):
        with s.at(x, 0, z):
            h = 0.6 + n * 3.1
            s.cyl(0, 0, 0, r, h + 0.6, CLAYW, seg=k, n=0)
            for j in range(n):
                y = 0.9 + j * 3.1
                for i in range(k):
                    if i % 3 == 2:
                        continue
                    with s.at(0, 0, 0, ry=(i + 0.5) / k * TAU):
                        s.pane(0, y, TAU * r / k * 0.62, 1.8, r * math.cos(math.pi / k) + 0.04, "room" if j else "shop")
                if s.q < 2 and j:
                    s.lathe([(r, y - 0.45), (r + 0.75, y - 0.4), (r + 0.75, y - 0.2), (r, y - 0.18)], CREAM, r=0.0, n=0, seg=k)
            bands(s, r + 0.02, h - 0.05, 0.62, "tri", c0, c1, 12)
            straw(s, r + 1.0, h + 0.75, 2.4, courses=3 if s.q else 4)
    s.lay(16, 10.6, 28)


def weaveFlats(s):
    """A long block behind a screen of clay lattice, one strong colour of panel on each floor, a garden of straw shades on top."""
    w, d, n = 14.0, 7.6, 6
    h = 0.6 + n * 3.1
    s.box(-w / 2, 0, -d / 2, w, h, d, CLAYW, n=0, skip="y")
    cs = (REDP, YELP, TEALP, 0xf07f2c, BLUEP, REDP)
    for ry, L, dd in ((0, w, d / 2), (math.pi, w, d / 2), (math.pi / 2, d, w / 2), (-math.pi / 2, d, w / 2)):
        with s.at(0, 0, 0, ry=ry):
            m = int(round(L / 2.0))
            for j in range(n):
                y = 0.9 + j * 3.1
                for i in range(m):
                    x = -L / 2 + (i + 0.5) * L / m
                    if (i * 2 + j) % 5 == 0 and j:
                        s.box(x - L / m / 2 + 0.15, y - 0.1, dd, L / m - 0.3, 2.5, 0.14, paint(cs[j]), n=0)
                    else:
                        s.pane(x, y, L / m - 0.5, 2.0, dd + 0.05, "room" if j else "shop")
                if s.q < 2:
                    s.box(-L / 2 - 0.3, y - 0.42, dd, L + 0.6, 0.26, 0.8, CREAM, n=0)
            if s.q == 0:
                for i in range(m * 2 + 1):  # the slender poles of the screen, leaning by turns
                    x = -L / 2 + i * L / (m * 2)
                    s.rod([(x, 0.6 + 3.1, dd + 0.72), (x + (0.5 if i % 2 else -0.5), h, dd + 0.72)], 0.06, OCHRE, seg=4, caps=False)
    s.box(-w / 2 - 0.2, h, -d / 2 - 0.2, w + 0.4, 0.4, d + 0.4, OCHRE, n=0)
    for x in (-4.2, 0, 4.2):
        s.rod([(x, h, 0), (x, h + 2.4, 0)], 0.12, POLE, seg=(5, 4, 3)[s.q])
        straw(s, 1.9, h + 2.0, 1.3, x, 0, 2)
    s.lay(15.8, 9.4, 23)


def gatherHall(s):
    """The meeting hall: one straw roof in three high waves on trunks that branch like acacias, open underneath."""
    s.box(-13, 0, -7.2, 26, 0.5, 14.6, OCHRE, b=0.05, n=n_(s), skip="y")
    n, m = (48, 24, 12)[s.q], (14, 8, 4)[s.q]
    top = lambda x, z: 6.0 + 3.4 * np.cos(x / 13.6 * math.pi * 1.5) ** 2 * np.exp(-(z / 9) ** 2) + 0.9 * np.cos(z / 8.2 * math.pi / 2) - 0.02 * x * x * 0.8
    X = lambda u, v: (u - 0.5) * (27.6 - 3.0 * np.abs(2 * v - 1) ** 2)
    Z = lambda u, v: 8.2 - 16.4 * v
    s.sheet(lambda u, v: np.stack([X(u, v), top(X(u, v), Z(u, v)), Z(u, v)], -1), n, m, STRAWG)
    s.sheet(lambda u, v: np.stack([X(1 - u, v), top(X(1 - u, v), Z(u, v)) - 0.4, Z(u, v)], -1), n, m, WOODS)
    def rim(P):  # the edge all round
        for a, b in zip(P, P[1:]):
            s.quad((a[0], a[1] - 0.4, a[2]), (b[0], b[1] - 0.4, b[2]), b, a, Tone(0xb8893c, "weave", 0.97))
    E = lambda u, v: (float(X(u, v)), float(top(X(u, v), Z(u, v))), float(Z(u, v)))
    U, V = np.linspace(0, 1, n + 1), np.linspace(0, 1, m + 1)
    rim([E(u, 0.0) for u in U]); rim([E(1.0, v) for v in V]); rim([E(u, 1.0) for u in U[::-1]]); rim([E(0.0, v) for v in V[::-1]])
    for x in (-9.0, 0.0, 9.0):
        for z in (-3.4, 3.4):
            yy = float(top(np.array(x), np.array(z)))
            s.rod([(x, 0.4, z), (x, yy * 0.52, z)], 0.38, POLE, seg=(10, 6, 4)[s.q], scale=[1.25, 0.8])
            for i in range((6, 5, 3)[s.q]):
                a = i / (6, 5, 3)[s.q] * TAU + 0.4
                ex, ez = x + math.cos(a) * 3.0, z + math.sin(a) * 2.6
                s.rod([(x, yy * 0.5, z), (x + math.cos(a) * 1.5, yy * 0.78, z + math.sin(a) * 1.3), (ex, float(top(np.array(ex), np.array(ez))) - 0.45, ez)], 0.19, POLE, seg=(6, 4, 3)[s.q], scale=[1.1, 0.8, 0.5])
    for x in (-8.6, -0.2, 8.4):  # round rooms and a ring of seats under it
        with s.at(x, 0.5, -1.6):
            s.cyl(0, 0, 0, 2.7, 3.0, CLAYW, seg=(20, 12, 8)[s.q], n=0)
            bands(s, 2.7, 0.05, 0.7, "tri", REDP if x else TEALP, WHITEP, 14)
            for i in range((8, 6, 5)[s.q]):
                with s.at(0, 0, 0, ry=i / (8, 6, 5)[s.q] * TAU):
                    s.pane(0, 1.0, 1.1, 1.5, 2.74, "shop")
    s.lay(28, 17, 10)


def basketTower(s):
    """A tower woven like a basket: it swells and draws in, crossing strips of straw colour over its glass."""
    n, k, fh = 27, (24, 14, 8)[s.q], 3.1
    foot(s, 11, 4.0, WOODS, 4)
    R = lambda t: 3.6 + 1.3 * math.sin(0.35 + t * 5.2) * (1 - 0.35 * t) - 0.5 * t
    at = lambda j: ring(k, R(j / n))
    loft(s, at, 4.0, n, fh)
    m = (12, 8, 5)[s.q]
    for sg in (-1, 1):
        for i in range(m):
            pts = []
            for q in range((34, 18, 9)[s.q]):
                t = q / ((34, 18, 9)[s.q] - 1)
                a = i / m * TAU + sg * t * 3.0
                r = R(t) + 0.32
                pts.append((math.sin(a) * r, 4 + t * n * fh, math.cos(a) * r))
            s.rod(pts, 0.2, Tone([0xe2b45c, 0xc8793c][sg > 0], "weave", 0.95), seg=(5, 4, 3)[s.q], caps=False)
    for t in (0.0, 0.17, 0.48, 0.78, 1.0):
        s.torus(0, 4 + t * n * fh, 0, R(t) + 0.34, 0.24, paint(REDP), seg=k, tube=(6, 4, 3)[s.q])
    y = 4 + n * fh
    straw(s, R(1) + 1.4, y + 0.5, 4.6, courses=4)
    s.lay(12, 12, y + 5)


def beadTower(s):
    """A string of beads stood on end: each four floors another colour, thin necks between them."""
    foot(s, 10.5, 4.0, OCHRE, 4)
    k = (24, 14, 9)[s.q]
    y = 4.0
    cs = (REDP, WHITEP, BLUEP, YELP, BLACKP, 0xf07f2c, TEALP, WHITEP)
    for i, c in enumerate(cs):
        r, h = (4.6 - 0.24 * i), 10.6 - 0.2 * i
        prof = [(r * (0.55 + 0.45 * math.sin(t * math.pi) ** 0.55), y + h * t) for t in np.linspace(0, 1, (11, 7, 5)[s.q])]
        s.lathe(None, paint(c).but(layer="clean", r=0.6), smooth=np.array(prof), seg=k)
        for j in range(3):
            t = 0.25 + j * 0.25
            rr = r * (0.55 + 0.45 * math.sin(t * math.pi) ** 0.55)
            for q in range(k):
                if s.q == 2 and q % 2:
                    continue
                with s.at(0, 0, 0, ry=(q + 0.5) / k * TAU):
                    s.pane(0, y + h * t - 0.85, TAU * rr / k * (0.7 if s.q < 2 else 1.4), 1.7, rr + 0.03, "room")
        s.torus(0, y + h, 0, r * 0.6, 0.26, Tone(0xe0a83c, "clean", 0.35, 0.8), seg=k, tube=(5, 4, 3)[s.q])
        y += h
    straw(s, 3.2, y + 0.1, 3.4, courses=3)
    s.lay(11, 11, y + 3.6)


def moundTower(s):
    """A tower like the hills the ants build: earth-coloured fins that lean together, slits of glass, air going up inside."""
    n, k, fh = 26, 12, 3.1
    foot(s, 11.5, 4.0, OCHRE, 4)
    R = lambda t: 4.5 - 2.4 * t ** 1.5
    at = lambda j: ring(k, R(j / n))
    loft(s, at, 4.0, n, fh)
    f = (12, 12, 6)[s.q]
    for i in range(f):
        a = i / f * TAU + 0.13
        top = 0.72 + 0.34 * ((i * 0.618) % 1)
        q = (12, 7, 4)[s.q]
        pts = [(math.sin(a + 0.22 * t) * (R(min(1, t)) + 0.35 + 0.8 * (1 - t)), 2.0 + t * n * fh, math.cos(a + 0.22 * t) * (R(min(1, t)) + 0.35 + 0.8 * (1 - t))) for t in np.linspace(0, top, q)]
        s.rod(pts, 0.85, Tone([0xb8703c, 0xc8824a, 0xa8623a][i % 3], "concrete", 0.98), seg=(8, 5, 4)[s.q], scale=list(np.linspace(1.25, 0.35, q)))
    y = 4 + n * fh
    s.rod([(0, y - 2, 0), (0.3, y + 4, 0), (0.1, y + 9, 0)], 1.9, Tone(0xb8703c, "concrete", 0.98), seg=(12, 8, 5)[s.q], scale=[1.0, 0.7, 0.2])
    s.lay(13, 13, y + 9)


def balanceRock(s):
    """The landmark: three stones as large as houses, each balanced on the one below; a stair winds up, a lookout on the top."""
    g = lambda c: Tone(c, "stone", 0.96)
    k, m = (40, 22, 12)[s.q], (22, 12, 7)[s.q]
    def stone(x, y, z, rx, ry, rz, c, seed, tilt=0.0):
        with s.at(x, y, z, rz=tilt):
            a = np.linspace(-math.pi / 2, math.pi / 2, m)
            def f(u, v):
                A, B = u * TAU, (v - 0.5) * math.pi
                w = 1 + 0.055 * np.sin(A * 3 + seed) * np.cos(B) + 0.045 * np.sin(A * 2 - B * 3 + seed * 2) + 0.02 * np.sin(A * 7 + B * 5)
                cb, sb = np.sign(np.cos(B)) * np.abs(np.cos(B)) ** 0.72, np.sign(np.sin(B)) * np.abs(np.sin(B)) ** 0.85
                return np.stack([np.sin(A) * cb * rx * w, sb * ry * w, np.cos(A) * cb * rz * w], -1)
            s.sheet(f, k, m, g(c))
    stone(0, 7.0, 0, 15.5, 9.5, 12.5, 0xc07a4c, 0.3)
    stone(-2.2, 21.0, 0.4, 10.0, 6.2, 8.6, 0xcc8a58, 1.7, 0.12)
    stone(1.6, 33.0, -0.2, 11.6, 6.8, 9.0, 0xb87044, 3.1, -0.08)
    stone(-13.5, 2.4, 6.5, 6.0, 4.2, 5.0, 0xcc8a58, 4.0)
    stone(14.0, 2.0, 5.0, 5.4, 3.8, 5.2, 0xb87044, 5.2)
    stone(8.5, 1.6, 11.5, 3.6, 2.7, 3.4, 0xc07a4c, 6.0)
    # A stair of planks on poles, once round the stones.
    n = (64, 34, 16)[s.q]
    P = []
    for i in range(n + 1):
        t = i / n
        a = -0.5 + t * TAU * 1.35
        r = 18.2 - 4.4 * math.sin(min(1, t * 1.05) * math.pi) - 3.6 * t
        P.append((math.sin(a) * r, 0.2 + 38.6 * t, math.cos(a) * r * 0.86))
    for i in range(n):
        a, b = np.array(P[i]), np.array(P[i + 1])
        o = np.array([a[0], 0, a[2]]) / math.hypot(a[0], a[2]) * 1.15
        o2 = np.array([b[0], 0, b[2]]) / math.hypot(b[0], b[2]) * 1.15
        s.quad(tuple(a + o), tuple(b + o2), tuple(b - o2), tuple(a - o), WOODS, under=POLE)
        if s.q < 2:
            s.rod([tuple(a + o + (0, 1.0, 0)), tuple(b + o2 + (0, 1.0, 0))], 0.06, POLE, seg=3, caps=False)
            if i % 2 == 0:
                s.rod([tuple(a + o), tuple(a + o + (0, 1.0, 0))], 0.07, POLE, seg=3)
        if i % (4 if s.q < 2 else 3) == 0:  # what holds it: poles to the ground low down, brackets to the stone higher up
            if a[1] < 16:
                s.rod([(a[0] * 1.02, -0.4, a[2] * 1.02), tuple(a)], 0.17, POLE, seg=(5, 4, 3)[s.q])
            else:
                s.rod([(a[0] * 0.55, a[1] - 3.2, a[2] * 0.55), tuple(a)], 0.2, POLE, seg=(5, 4, 3)[s.q])
    # The lookout: a deck, a straw roof, bright cloths.
    with s.at(1.6, 39.2, -0.2):
        s.cyl(0, 0, 0, 7.6, 0.4, WOODS, seg=(26, 14, 9)[s.q], n=0)
        for i in range(8):
            a = i / 8 * TAU
            s.rod([(math.cos(a) * 5.4, -1.8, math.sin(a) * 5.0), (math.cos(a) * 5.8, 4.4, math.sin(a) * 5.8)], 0.2, POLE, seg=(6, 4, 3)[s.q])
            if s.q < 2:
                b = (i + 1) / 8 * TAU
                s.rod([(math.cos(a) * 7.3, 1.4, math.sin(a) * 7.3), (math.cos(b) * 7.3, 1.4, math.sin(b) * 7.3)], 0.08, POLE, seg=4, caps=False)
                s.rod([(math.cos(a) * 7.3, 0.4, math.sin(a) * 7.3), (math.cos(a) * 7.3, 1.45, math.sin(a) * 7.3)], 0.08, POLE, seg=4)
        s.cyl(0, 0.4, 0, 3.0, 3.6, CLAYW.but(c=0xe8a868), seg=(20, 12, 8)[s.q], n=0)
        bands(s, 3.0, 0.5, 0.9, "tri", REDP, WHITEP, 14)
        straw(s, 7.8, 4.2, 5.0, courses=6)
    s.lay(44, 38, 50)


BLOCKS = [bomaFlats, weaveFlats, gatherHall, basketTower, beadTower, moundTower, balanceRock]
