"""
The sky islands' houses (phase 41): fat white towers with tall blue hats, sails and vanes and canvas, gold at the tips,
round doors, a small airship tied to a roof. Grown: slim spindles, petals of glass, a garden that winds up into the light.
Nothing here is a copy of a real building or of anything in a film or a game.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from places import crown

LIMEW = Tone(0xfbf6ea, "concrete", 0.85)
PLIME = Tone(0xffffff, "concrete", 1.0)
HAT = Tone(0x3f7fd0, "slate", 0.6)
HATC = Tone(0xf0735a, "slate", 0.65)
HATG = Tone(0x2fa79a, "slate", 0.6)
GOLD = Tone(0xf2bf4a, "clean", 0.25, 0.7)
CANV = Tone(0xfdf4e0, "canvas", 0.9)
BLUEW = Tone(0x2f6fc0, "planks", 0.6)
CORALW = Tone(0xe8604a, "planks", 0.6)
WALNUT = Tone(0x8a5a38, "wood", 0.7)
PALEB = Tone(0xd9b88a, "planks", 0.8)
ROCKS = Tone(0xb0a090, "stone", 0.95)
SKYG = Tone(0xbfe6f6, "clean", 0.06, 0.1)
HATS = [HAT, HATC, HATG]


def hat(s, r, y, h, tone=HAT, x=0.0, z=0.0, curl=0.35, tip=True):
    """A tall hat of small tiles in rows: wide brim, a waist, a long point with a gold ball."""
    k = (28, 15, 9)[s.q]
    n = (9, 5, 3)[s.q]
    with s.at(x, 0, z):
        t = np.linspace(0, 1, n + 1)
        R = r * (1 - t) ** (1 + curl) + 0.03
        Y = y + h * t ** 0.92
        if s.q == 0:  # each row stands a little out over the one below
            for i in range(n):
                s.lathe([(R[i], Y[i]), (R[i + 1] * 0.98 + 0.1 * (1 - t[i]), Y[i + 1] + 0.02), (R[i + 1] * 0.98 - 0.02, Y[i + 1] + 0.02)], tone, r=0.0, n=0, seg=k)
        else:
            s.lathe(None, tone, smooth=np.stack([R, Y], 1), seg=k)
        s.lathe([(r * 0.6, y + 0.05), (r, y - 0.12), (r, y)], WALNUT, r=0.0, n=0, seg=k)
        if tip:
            s.ball(0, y + h + 0.15, 0, 0.2, GOLD, seg=(9, 6, 4)[s.q], rings=(7, 5, 3)[s.q])
            s.rod([(0, y + h, 0), (0, y + h + 0.85, 0)], 0.04, GOLD, seg=(5, 3, 3)[s.q])


def pennant(s, x, y, z, c=0xf0735a, L=1.3):
    """A long thin flag on a staff."""
    s.rod([(x, y, z), (x, y + 1.7, z)], 0.045, WALNUT, seg=(5, 3, 3)[s.q])
    f = lambda u, v: np.stack([x + 0.05 + L * u, y + 1.65 - 0.5 * v * (1 - u) - 0.25 * u + 0.09 * np.sin(u * 8), z + 0.12 * np.sin(u * 7)], -1)
    for g in (f, lambda u, v: f(1 - u, v)):
        s.sheet(g, (8, 4, 2)[s.q], 1, Tone(c, "canvas", 0.9))


def rdoor(tone=BLUEW, x=0.0, y=0.05, w=1.3, h=2.5):
    return door(x, y, w, h, "round", tone=tone)


def rwin(x, y, w=0.95, h=1.35, tone=BLUEW):
    return win(x, y, w, h, "round", tone=tone)


def balcony(s, r, y, out=0.9, tone=PALEB, k=None):
    """A ring of boards round a tower, a thin rail, brackets below."""
    k = k or (26, 14, 8)[s.q]
    s.cyl(0, y - 0.14, 0, r + out, 0.16, tone, seg=k, n=n_(s))
    s.torus(0, y + 0.95, 0, r + out - 0.08, 0.05, WALNUT, seg=k, tube=(4, 3, 3)[s.q])
    for i in range((20, 10, 6)[s.q]):
        a = i / (20, 10, 6)[s.q] * TAU
        d = np.array([math.sin(a), 0, math.cos(a)])
        s.rod([d * (r + out - 0.08) + (0, y, 0), d * (r + out - 0.08) + (0, y + 0.95, 0)], 0.035, WALNUT, seg=3)
        if i % 2 == 0:
            s.rod([d * (r - 0.05) + (0, y - 1.0, 0), d * (r + out - 0.15) + (0, y - 0.12, 0)], 0.075, WALNUT, seg=(5, 3, 3)[s.q])


def coneTower(s):
    """A fat round tower in white with a tall blue hat, a balcony all the way round, a small turret on its shoulder."""
    drum(s, 3.7, 0, 4.0, PLIME, [rdoor(), rwin(2.6, 1.2), rwin(-2.6, 1.2), rwin(6.0, 1.2), rwin(-6.0, 1.2), rwin(9.0, 1.2)])
    drum(s, 3.4, 4.0, 7.4, PLIME, [rwin(0, 5.0, 1.2, 1.7), rwin(2.6, 5.0), rwin(-2.6, 5.0), rwin(5.6, 5.0), rwin(-5.6, 5.0), rwin(8.4, 5.0)])
    balcony(s, 3.4, 4.2)
    hat(s, 4.3, 7.4, 6.4, HAT)
    with s.at(3.4, 0, 0.8):
        s.lathe([(0.2, 3.0), (1.1, 4.4)], LIMEW, r=0.0, n=0, seg=(16, 9, 6)[s.q])
        drum(s, 1.15, 4.4, 7.6, PLIME, [rwin(0, 5.4, 0.7, 1.1), rwin(1.7, 5.4, 0.7, 1.1)], deep=0.2)
        hat(s, 1.65, 7.6, 3.0, HATC)
    s.cyl(0, 0, 0, 4.2, 0.22, ROCKS, seg=(26, 14, 8)[s.q], n=n_(s))
    pennant(s, 0, 14.3, 0)
    s.lay(9.4, 9.0, 16)


def vaneHouse(s):
    """A miller's round house: four long sails of canvas on its front, a cap that turns, sacks by the door."""
    k = (28, 15, 9)[s.q]
    prof = np.array([[3.5, 0], [3.2, 2.6], [2.8, 5.6], [2.55, 7.6]])
    s.lathe(None, LIMEW, smooth=prof, seg=k)
    v = np.linspace(0, math.pi / 2, (8, 5, 3)[s.q])
    s.lathe(None, HATG, smooth=np.stack([2.95 * np.cos(v), 7.5 + 2.3 * np.sin(v)], 1), seg=k)
    s.torus(0, 7.5, 0, 2.8, 0.16, WALNUT, seg=k, tube=(5, 4, 3)[s.q])
    s.ball(0, 9.9, 0, 0.22, GOLD, seg=7, rings=5)
    s.m.slab(shape(0, 0, 1.8, 2.8, "round", s.q), 2.7, 0.9, WALNUT, b=0, r=0.0, n=1, bn=1)
    s.m.slab(shape(0, 0.05, 1.4, 2.5, "round", s.q), 3.55, 0.1, CORALW, b=0, r=0.0, n=1, bn=1)
    for i in range(6):
        a = (i + 0.5) / 6 * TAU + 0.3
        for y, r in ((1.4, 3.32), (4.4, 2.96)):
            with s.at(math.sin(a) * r, y, math.cos(a) * r, ry=a):
                s.m.slab(shape(0, 0, 1.1, 1.5, "round", s.q), -0.25, 0.34, BLUEW, b=0, r=0.0, n=1, bn=1)
                s.pane(0, 0.1, 0.8, 1.15, 0.12, "room")
    with s.at(0, 7.0, 3.3):
        s.rod([(0, 0, -1.2), (0, 0, 0.5)], 0.22, WALNUT, seg=(9, 5, 4)[s.q])
        for i in range(4):
            with s.at(0, 0, 0.35, rz=i * math.pi / 2 + 0.4):
                s.box(-0.08, 0, -0.06, 0.16, 5.4, 0.12, WALNUT, n=0)
                f = lambda u, v: np.stack([0.1 + 1.25 * u, 1.0 + 4.2 * v, 0.02 - 0.28 * u + 0.1 * np.sin(v * 3)], -1)
                for g in (f, lambda u, v: f(1 - u, v)):
                    s.sheet(g, 2, (4, 2, 1)[s.q], Tone([0xfdf4e0, 0xf6c86a][i % 2], "canvas", 0.9))
                if s.q == 0:
                    for q in range(6):
                        s.box(0, 1.1 + q * 0.8, 0.02, 1.35, 0.05, 0.05, WALNUT, n=0)
    if s.q < 2:
        for i, x in enumerate((1.6, 2.2, 1.9)):
            s.ball(x, 0.35 + 0.6 * (i == 2), 3.1, 0.36, Tone(0xe8d6b0, "weave", 0.95), sy=1.1, seg=(9, 6)[s.q], rings=(6, 4)[s.q])
    s.lay(8.6, 9.4, 12.6)


def airship_(s, L, R, tone, stripe):
    """A small airship's bag, nose to +x, its middle at y 0."""
    n = (18, 11, 7)[s.q]
    x = np.linspace(-1, 1, n)
    r = R * np.maximum(0.03, (1 - np.abs(x + 0.08) ** 2.3 * 0.86)) ** 0.62
    r[0], r[-1] = 0.12, 0.06
    P = np.stack([x * L / 2, 0 * x, 0 * x], 1)
    s.rod(P, 1.0, tone, seg=(24, 13, 8)[s.q], scale=list(r))
    for i in range((8, 6, 4)[s.q]):
        a = i / (8, 6, 4)[s.q] * TAU
        s.rod([(q * L / 2, math.sin(a) * w * 1.005, math.cos(a) * w * 1.005) for q, w in zip(x[1:-1], r[1:-1])], 0.09, stripe, seg=(4, 3, 3)[s.q])
    for a in (0, math.pi / 2, math.pi, -math.pi / 2):
        with s.at(-L * 0.42, 0, 0, rx=a):
            for q in (1, -1):
                p = [(1.4, 0.3, 0), (-0.9, 0.2, 0), (-1.5, R * 0.95, 0), (-0.1, R * 0.95, 0)]
                s.quad(*(p if q > 0 else p[::-1]), stripe)


def airDock(s):
    """A house with a small airship tied to its roof: a mast, a ladder, coral stripes on the bag."""
    storey(s, 8.4, 6.8, 0, 3.4, PLIME, {"f": [rdoor(CORALW, -1.9), rwin(0.6, 1.1, 1.1, 1.4, CORALW), rwin(2.6, 1.1, 1.1, 1.4, CORALW)], "r": [rwin(0, 1.1, 1.1, 1.4, CORALW)], "l": [rwin(0, 1.1, 1.1, 1.4, CORALW)], "b": []}, trim=GOLD.but(m=0.2, r=0.5))
    s.box(-4.6, 3.4, -3.8, 9.2, 0.3, 7.6, PALEB, b=0.05, n=n_(s))
    edge(s, 9.2, 7.6, 3.7, LIMEW, h=0.7, t=0.2, floor=PALEB, cap=CORALW)
    s.rod([(3.1, 3.7, -1.8), (3.1, 8.2, -1.8)], 0.17, WALNUT, seg=(8, 5, 4)[s.q])
    with s.at(-0.6, 8.6, -0.2, ry=0.12):
        airship_(s, 10.6, 2.0, CANV, HATC.but(layer="canvas"))
        s.box(-1.7, -3.1, -0.65, 3.4, 1.0, 1.3, WALNUT, b=0.12, n=n_(s))
        for x in (-1.4, 1.4):
            for z in (-0.5, 0.5):
                s.rod([(x, -2.1, z), (x * 1.2, -1.2, z * 1.6)], 0.045, WALNUT, seg=3)
    for a, b in (((-3.8, 4.4, 3.0), (-3.4, 7.3, 0.6)), ((3.6, 4.4, 3.0), (2.4, 7.2, 0.6))):
        s.rod([a, b], 0.03, ROPE, seg=3)
    if s.q < 2:
        for i, x in enumerate((-3.4, -2.8, 3.4)):
            s.cbox(x, 3.72, 2.4, 0.55, 0.5, 0.55, [PALEB, BLUEW, PALEB][i], b=0.03, n=n_(s))
        for i in range(7):
            s.box(-1.0 + 0.0 * i, 3.75 + i * 0.28, -0.6, 0.6, 0.05, 0.08, WALNUT, n=0)
    s.lay(11, 8.8, 10.9)


def gliderBarn(s):
    """A rounded barn with its doors open: a glider's long white wings reach out past them, a windsock on the roof."""
    k = (18, 10, 6)[s.q]
    a = np.linspace(0, math.pi, k)
    W_, L, H = 5.0, 8.4, 5.6
    f = lambda u, v: np.stack([W_ * np.cos(v * math.pi), H * np.sin(v * math.pi) ** 0.8, -L / 2 + L * u], -1)
    s.sheet(lambda u, v: f(1 - u, v), 3, k, HAT.but(layer="seam", r=0.55))
    s.sheet(lambda u, v: f(u, v) * (0.97, 0.97, 1), 3, k, PALEB)
    for z in (-L / 2, 0, L / 2):
        s.rod([(W_ * math.cos(q) * 1.02, H * math.sin(q) ** 0.8 * 1.02, z) for q in a], 0.16, LIMEW, seg=(6, 4, 3)[s.q])
    P = [(W_ * math.cos(q) * 0.97, H * math.sin(q) ** 0.8 * 0.97, -L / 2 + 0.1) for q in a]
    s.m.slab([(p[0], p[1]) for p in P], -L / 2, 0.1, PALEB, b=0, r=0.0, n=1, bn=1)
    with s.at(0, 1.5, 1.6):
        s.rod([(0, 0, 3.4), (0, 0.05, 1.5), (0, 0.1, -3.4)], 0.55, CANV, seg=(12, 7, 5)[s.q], scale=[0.25, 1, 0.2])
        for q in (-1, 1):
            g = lambda u, v, q=q: np.stack([q * (0.3 + 7.0 * v), 0.35 + 0.5 * v + 0.08 * np.sin(u * math.pi), 1.9 - (1.5 - 0.7 * v) * u - 0.5 * v], -1)
            s.sheet(g if q < 0 else (lambda u, v: g(1 - u, v)), 3, (6, 3, 2)[s.q], CANV)
            s.sheet(g if q > 0 else (lambda u, v: g(1 - u, v)), 3, (6, 3, 2)[s.q], Tone(0xf0735a, "canvas", 0.9))
            if s.q == 0:
                for i in range(6):
                    s.rod([(q * (0.9 + i * 1.15), 0.42 + 0.08 * i, 1.85 - 0.08 * i), (q * (0.9 + i * 1.15), 0.42 + 0.08 * i, 0.55 + 0.03 * i)], 0.03, WALNUT, seg=3)
        s.ball(0, 0.35, 2.0, 0.42, SKYG, sz=1.5, seg=(10, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
        for x in (-0.7, 0.7):
            s.box(x - 0.08, -1.5, 0.8, 0.16, 1.4, 0.16, WALNUT, n=0)
    pennant(s, 3.0, 4.4, -2.0, 0xf2bf4a, 1.8)
    s.lay(14.8, 9.6, 6.4)


def netCatch(s):
    """Where water comes from up here: tall frames strung with fine net to catch the clouds, a round tank, a keeper's hut."""
    for i, x in enumerate((-4.6, -1.9, 0.8)):
        for q in (-1.15, 1.15):
            s.rod([(x + q, 0, -0.6 + i * 0.3), (x + q, 6.6 + i * 0.5, -0.6 + i * 0.3)], 0.12, WALNUT, seg=(7, 4, 3)[s.q])
        y1 = 6.6 + i * 0.5
        for y in (1.4, y1):
            s.rod([(x - 1.3, y, -0.6 + i * 0.3), (x + 1.3, y, -0.6 + i * 0.3)], 0.09, WALNUT, seg=(6, 4, 3)[s.q])
        n = (13, 7, 4)[s.q]
        for j in range(n):
            v = (j + 0.5) / n
            s.rod([(x - 1.1 + 2.2 * v, 1.4, -0.6 + i * 0.3), (x - 1.1 + 2.2 * v, y1, -0.6 + i * 0.3)], 0.022 if s.q == 0 else 0.03, Tone(0xdfeef4, "clean", 0.4), seg=3, caps=False)
            yy = 1.4 + (y1 - 1.4) * v
            s.rod([(x - 1.1, yy, -0.6 + i * 0.3), (x + 1.1, yy, -0.6 + i * 0.3)], 0.022 if s.q == 0 else 0.03, Tone(0xdfeef4, "clean", 0.4), seg=3, caps=False)
        s.box(x - 1.3, 1.1, -0.85 + i * 0.3, 2.6, 0.2, 0.5, HATG.but(layer="clean"), n=0)
        s.rod([(x + 1.2, 1.1, -0.6 + i * 0.3), (3.2, 0.9, 0.4)], 0.07, GOLD, seg=(5, 3, 3)[s.q])
    with s.at(4.6, 0, 0.6):
        drum(s, 2.4, 0, 3.4, PLIME, [rdoor(BLUEW), rwin(2.0, 1.2, 0.8, 1.2), rwin(-2.0, 1.2, 0.8, 1.2)])
        hat(s, 3.1, 3.4, 3.2, HATG)
    s.cyl(3.2, 0, -3.0, 1.7, 2.6, HAT.but(layer="seam"), seg=(20, 11, 7)[s.q], n=n_(s))
    s.cyl(3.2, 2.6, -3.0, 1.8, 0.2, GOLD, seg=(20, 11, 7)[s.q], n=0)
    s.lay(13.6, 8.8, 8)


def twinDrum(s):
    """Two round houses, one tall and one low, a covered bridge between their upper rooms, a garden under it."""
    with s.at(-3.6, 0, 0):
        drum(s, 2.9, 0, 3.7, PLIME, [rdoor(BLUEW), rwin(2.2, 1.2), rwin(-2.2, 1.2), rwin(-5.0, 1.2)])
        drum(s, 2.7, 3.7, 7.0, PLIME, [rwin(0, 4.7), rwin(-2.2, 4.7), rwin(-5.0, 4.7)])
        s.torus(0, 3.7, 0, 2.9, 0.14, GOLD.but(m=0.3), seg=(26, 14, 8)[s.q], tube=(5, 4, 3)[s.q])
        hat(s, 3.5, 7.0, 4.8, HATC)
    with s.at(4.0, 0, -0.3):
        drum(s, 2.6, 0, 3.4, PLIME, [rwin(0, 1.1, 1.2, 1.6), rwin(2.1, 1.2), rwin(-2.1, 1.2), rwin(4.6, 1.2)])
        drum(s, 2.4, 3.4, 5.6, PLIME, [rwin(0, 4.0, 0.9, 1.2), rwin(2.1, 4.0, 0.9, 1.2)])
        v = np.linspace(0, math.pi / 2, (8, 5, 3)[s.q])
        s.lathe(None, HAT, smooth=np.stack([2.9 * np.cos(v), 5.5 + 2.4 * np.sin(v)], 1), seg=(26, 14, 8)[s.q])
        s.ball(0, 8.05, 0, 0.24, GOLD, seg=7, rings=5)
    s.box(-1.3, 3.55, -1.0, 3.2, 0.22, 1.8, PALEB, n=0)
    for z in (-0.95, 0.65):
        for x in (-1.0, 0.1, 1.2):
            s.box(x - 0.06, 3.75, z, 0.12, 1.9, 0.12, WALNUT, n=0)
        s.box(-1.3, 4.5, z, 3.0, 0.08, 0.1, WALNUT, n=0)
    roof(s, 3.2, 1.9, 5.6, 0.9, HATC, over=0.2, ridge=1, x=0.2, z=-0.1, under=PALEB)
    for i in range(6 if s.q < 2 else 3):
        s.ball(-0.6 + 0.32 * i, 0.4, 1.0 + 0.3 * (i % 2), 0.42, LEAFY.but(c=[0x5fa04a, 0xf28aa8, 0x8fc25a, 0xf6d05a][i % 4]), sy=0.85, seg=(8, 6, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(13.2, 7.4, 12.9)


def starGlobe(s):
    """A house for watching stars: a round white drum, a blue dome split open, a brass tube looking out."""
    drum(s, 3.6, 0, 4.2, PLIME, [rdoor(BLUEW), *[rwin(q, 1.4) for q in (2.7, -2.7, 5.6, -5.6, 8.6)]])
    balcony(s, 3.5, 4.2, 0.75)
    k = (36, 20, 12)[s.q]
    v = np.linspace(0, math.pi / 2, (9, 6, 4)[s.q])
    R = 3.5
    with s.at(0, 4.6, 0):
        for i in range(k):
            a, b = i / k * TAU + 0.12, (i + 1) / k * TAU + 0.12
            m = (a + b) / 2
            if abs(math.atan2(math.sin(m), math.cos(m))) < 0.26:
                continue
            for j in range(len(v) - 1):
                p = lambda w, q: (math.sin(w) * math.cos(q) * R, math.sin(q) * R * 0.98, math.cos(w) * math.cos(q) * R)
                q = [p(a, v[j]), p(b, v[j]), p(b, v[j + 1]), p(a, v[j + 1])]
                if j == len(v) - 2:
                    q[2] = q[3] = p(a, v[j + 1])
                    s.add(np.array(q[:3]), np.array([np.array(w) / np.linalg.norm(w) for w in q[:3]]), np.array(q[:3])[:, :2] * 0.5, np.array([[0, 1, 2]]), HAT)
                    continue
                s.add(np.array(q), np.array([np.array(w) / np.linalg.norm(w) for w in q]), np.array(q)[:, :2] * 0.5, np.array([[0, 1, 2], [0, 2, 3]]), HAT)
        s.cyl(0, -0.4, 0, R + 0.12, 0.45, GOLD.but(m=0.4), seg=k, n=0)
        s.ball(0, 0, 0, R * 0.9, Tone(0x24345a, "clean", 0.6), seg=(20, 11, 7)[s.q], rings=(10, 6, 4)[s.q])
        s.rod([(0, 1.2, 1.0), (0, 2.6, 3.6), (0, 3.3, 4.9)], 0.42, GOLD, seg=(14, 8, 5)[s.q], scale=[0.7, 1, 1.15])
        for q in (-0.26, 0.26):
            s.rod([(math.sin(q + 0.0) * math.cos(w) * R * 1.02, math.sin(w) * R * 1.0, math.cos(q) * math.cos(w) * R * 1.02) for w in v[:-1]], 0.11, GOLD.but(m=0.4), seg=(5, 4, 3)[s.q])
    s.lay(8.8, 9.8, 8.4)


def sailShop(s):
    """A shop under fans of coral and cream canvas, spread like the tail of a bird, kites and pennants for sale."""
    storey(s, 9.6, 6.4, 0, 3.5, PLIME, {"f": [shop(-2.9, 0.5, 2.7, 2.6, "round", seed=71, roll=False), rdoor(CORALW, 0), shop(2.9, 0.5, 2.7, 2.6, "round", seed=73, roll=False)], "r": [rwin(0, 1.1, 1.1, 1.4, CORALW)], "l": [rwin(0, 1.1, 1.1, 1.4, CORALW)], "b": []}, cz=-0.8, trim=GOLD.but(m=0.2, r=0.5))
    s.box(-5.0, 3.5, -4.3, 10.0, 0.25, 7.0, PALEB, b=0.04, n=n_(s))
    n = (13, 9, 7)[s.q]
    a = np.linspace(-1.35, 1.35, n + 1)
    for z, L, y in ((0.6, 6.0, 3.6), (-2.0, 7.4, 3.6)):
        for i in range(n):
            P = lambda q, r: (math.sin(q) * r, y + math.cos(q) * r * 0.92, z - 0.12 * r)
            q = [P(a[i], 0.7), P(a[i + 1], 0.7), P(a[i + 1], L), P(a[i], L)]
            t = Tone([0xf0735a, 0xfdf4e0][i % 2], "canvas", 0.9)
            s.quad(*q[::-1], t, under=t)
        for q in a:
            s.rod([(math.sin(q) * 0.5, y + math.cos(q) * 0.46, z - 0.03), (math.sin(q) * (L + 0.25), y + math.cos(q) * (L + 0.25) * 0.92, z - 0.12 * L)], 0.06, WALNUT, seg=(5, 3, 3)[s.q])
        s.ball(0, y + 0.3, z + 0.05, 0.6, GOLD, sz=0.4, seg=(12, 8, 5)[s.q], rings=(7, 5, 3)[s.q])
    if s.q < 2:
        for i, x in enumerate((-4.4, -1.5, 1.5, 4.4)):
            with s.at(x, 2.9, 2.6, rz=0.3 * (-1) ** i):
                s.quad((0, -0.5, 0), (0.36, 0.05, 0), (0, 0.45, 0), (-0.36, 0.05, 0), Tone([0x3f7fd0, 0xf2bf4a, 0x2fa79a, 0xe8604a][i], "canvas", 0.9), under=Tone(0xfdf4e0, "canvas", 0.9))
    s.lay(13.6, 8.2, 10.9)


def perchHouse(s):
    """A room like an egg on a tall stem, a stair winding up to it, a round balcony, lanterns underneath."""
    s.cyl(0, 0, 0, 2.2, 0.35, ROCKS, seg=(20, 11, 7)[s.q], n=n_(s))
    s.lathe(None, LIMEW, smooth=[(1.5, 0.3), (0.95, 2.0), (0.8, 4.0), (1.1, 5.2)], seg=(18, 10, 7)[s.q])
    v = np.linspace(-math.pi / 2, math.pi / 2, (13, 8, 6)[s.q])
    s.lathe(None, LIMEW, smooth=np.stack([np.maximum(0.02, 3.2 * np.cos(v) * (1 - 0.12 * np.sin(v))), 8.3 + 3.6 * np.sin(v)], 1), seg=(28, 15, 9)[s.q])
    hat(s, 2.55, 10.4, 4.2, HAT, curl=0.2)
    with s.at(0, 3.4, 0):
        balcony(s, 2.7, 3.3, 0.9)
    for i in range(7):
        a = i / 7 * TAU
        with s.at(math.sin(a) * 3.05, 7.4, math.cos(a) * 3.05, ry=a):
            s.m.slab(shape(0, 0, 1.4, 2.0, "round", s.q), -0.4, 0.5, CORALW if i == 0 else BLUEW, b=0, r=0.0, n=1, bn=1)
            s.pane(0, 0.12, 1.05, 1.6, 0.13, "room")
    n = (24, 14, 7)[s.q]
    for i in range(n):
        a, y = 0.6 + i / n * TAU * 1.15, 0.4 + (i + 0.5) / n * 6.2
        with s.at(0, y, 0, ry=a):
            s.box(-0.3 * 24 / n, 0, 0.8, 0.6 * 24 / n, 0.1, 1.5, PALEB, n=0)
    s.rod([(math.sin(0.6 + t * TAU * 1.15) * 2.25, 1.45 + t * 6.2, math.cos(0.6 + t * TAU * 1.15) * 2.25) for t in np.linspace(0, 1, (22, 12, 7)[s.q])], 0.05, WALNUT, seg=(5, 3, 3)[s.q])
    for i in range(4 if s.q < 2 else 0):
        a = i * 1.57 + 0.7
        s.ball(math.sin(a) * 3.1, 6.1, math.cos(a) * 3.1, 0.24, Tone(0xffd890, "clean", 0.3, g=1.0), seg=7, rings=5)
    s.lay(7.6, 7.8, 15.6)


# ---------- The grown city ----------

def drumFlats(s):
    """A cluster of round white blocks of different heights, blue, coral and green hats, bridges between, gardens low down."""
    s.box(-7.4, 0, -4.4, 14.8, 0.35, 8.8, ROCKS, b=0.06, n=n_(s), skip="y")
    for i, (x, z, r, n) in enumerate(((-4.6, 0.4, 2.9, 5), (0.6, -0.9, 3.1, 4), (4.9, 0.5, 2.7, 3), (0.2, 2.6, 1.7, 2))):
        k = (22, 13, 8)[s.q]
        with s.at(x, 0, z):
            s.cyl(0, 0.3, 0, r, n * 3.1, PLIME, seg=k, n=0)
            for j in range(n):
                m = 6 if r > 2 else 4
                for q in range(m):
                    a = q / m * TAU + j * 0.5
                    with s.at(math.sin(a) * (r - 0.02), 0.3 + j * 3.1 + 0.7, math.cos(a) * (r - 0.02), ry=a):
                        s.m.slab(shape(0, 0, 1.5, 2.0, "round", max(1, s.q)), -0.3, 0.38, BLUEW if s.q < 2 else LIMEW, b=0, r=0.0, n=1, bn=1)
                        s.pane(0, 0.12, 1.15, 1.6, 0.1, "room")
                s.torus(0, 0.3 + j * 3.1, 0, r + 0.02, 0.1, GOLD.but(m=0.3, r=0.5), seg=k, tube=3)
            hat(s, r + 0.55, 0.3 + n * 3.1, r * 1.5, HATS[i % 3], curl=0.25)
    s.box(-2.2, 9.6, -0.6, 1.4, 0.2, 1.3, PALEB, n=0)
    for i in range(7 if s.q < 2 else 3):
        s.ball(-6.6 + i * 2.2, 0.75, 3.9, 0.55, LEAFY.but(c=[0x5fa04a, 0xf28aa8, 0x8fc25a][i % 3]), sy=0.85, seg=(8, 6, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(15.8, 10, 20)


def archFlats(s):
    """A long curved terrace on tall round arches, white and gold, deep balconies hung with plants."""
    n, fh = 5, 3.2
    k = (15, 9, 5)[s.q]
    a = np.linspace(-0.62, 0.62, k)
    line = lambda r: np.stack([np.sin(a) * r, np.cos(a) * r - 11.4], 1)
    A, B = line(15.0), line(8.6)
    P = np.concatenate([A, B[::-1]])
    for j in range(n):
        y = 0.4 + j * fh
        loft(s, lambda _: P, y, 1, fh, step=1) if j else None
        plate(s, P, y - 0.12, 0.34, LIMEW, 0.75 if j else 0.4)
        if j and s.q < 2:
            for i in range(k):
                p = line(15.6)[i]
                s.ball(float(p[0]), y + 0.45, float(p[1]), 0.34, LEAFY.but(c=[0x5fa04a, 0xf28aa8, 0x8fc25a, 0xf6d05a][(i + j) % 4]), sy=0.8, seg=6, rings=4)
            s.rod([(float(p[0]), y + 1.05, float(p[1])) for p in line(15.7)], 0.05, GOLD.but(m=0.3), seg=3)
    for i in range(5):  # the arches of the ground floor
        t = (i + 0.5) / 5 * 1.24 - 0.62
        for r, ry in ((15.02, t), (8.58, t + math.pi)):
            with s.at(math.sin(t) * r, 0.4, math.cos(t) * r - 11.4, ry=ry):
                w = r * 1.24 / 5
                s.m.slab([(-w / 2, 0), (w / 2, 0), (w / 2, fh), (-w / 2, fh)], -0.5, 0.5, PLIME, holes=[shape(0, 0.02, w * 0.72, fh - 0.5, "round", s.q)], b=0, r=0.0, n=1, bn=1)
                s.pane(0, 0.05, w * 0.74, fh - 0.45, -0.46, "shop")
    y = 0.4 + n * fh
    plate(s, P, y, 0.5, HAT, 0.5)
    for i in (1, k // 2, k - 2):
        p = (A[i] + B[i]) / 2
        hat(s, 1.8, y + 0.5, 3.0, HATS[i % 3], x=float(p[0]), z=float(p[1]))
    s.lay(19, 9.6, 20)


def windHall(s):
    """The hall of winds: a ring of white columns, over it a great folded sail like an opening flower, gold at every fold."""
    k = 14
    s.lathe([(0, 0), (13.6, 0), (13.6, 0.4), (12.8, 0.4), (12.8, 0.8), (12.0, 0.8), (12.0, 1.2), (0, 1.2)], ROCKS.but(c=0xe6dccb), r=0.03, n=1, seg=(42, 22, 14)[s.q])
    for i in range(k):
        a = i / k * TAU
        x, z = math.sin(a) * 10.6, math.cos(a) * 10.6
        s.cyl(x, 1.2, z, 0.5, 7.0, LIMEW, seg=(12, 7, 5)[s.q], n=0)
        s.cyl(x, 8.1, z, 0.8, 0.4, GOLD.but(m=0.4), top=0.95, seg=(12, 7, 5)[s.q], n=0)
        with s.at(math.sin(a + TAU / k / 2) * 9.2, 1.2, math.cos(a + TAU / k / 2) * 9.2, ry=a + TAU / k / 2):
            s.pane(0, 0, 3.7, 6.4, 0, "shop")
            s.box(-2.1, 0, -0.15, 0.24, 6.8, 0.3, BLUEW, n=0)
            s.box(-2.1, 6.4, -0.15, 4.2, 0.6, 0.3, BLUEW, n=0)
    s.cyl(0, 1.2, 0, 8.7, 9.0, BLUEW, seg=(28, 18, 14)[s.q], n=0)  # (what shows between the glass and the sail)
    m = (9, 6, 4)[s.q]
    folds = 2 * k
    t = np.linspace(0, 1, m + 1)
    A = np.arange(folds + 1) / folds * TAU
    def pt(i, u):
        up = i % 2
        r = 12.6 * (1 - u) + 1.2 * u
        y = 8.6 + (2.0 if up else 0.2) * (1 - u) ** 0.7 + 8.2 * u ** 1.6 + 1.0 * (1 - u) ** 3
        return np.array([math.sin(A[i]) * r, y, math.cos(A[i]) * r])
    for i in range(folds):
        c = Tone([0xfdf4e0, 0xbfe0f6][(i // 2) % 2], "canvas", 0.9)
        for j in range(m):
            q = [pt(i, t[j]), pt(i + 1, t[j]), pt(i + 1, t[j + 1]), pt(i, t[j + 1])]
            s.quad(*q, c, under=CANV)
    for i in range(0, folds, 2):
        s.rod([pt(i + 1, u) + (0, 0.05, 0) for u in t], 0.12, GOLD.but(m=0.5), seg=(5, 4, 3)[s.q])
    s.cyl(0, 16.6, 0, 1.4, 1.0, GOLD, seg=(18, 10, 7)[s.q], n=0)
    hat(s, 1.7, 17.4, 4.0, HATC)
    s.lay(27.4, 27.4, 22.4)


def spindleTower(s):
    """A slim white spindle, wide at its middle, rings of gold, a glass room at the top under a long blue hat."""
    n, k = 26, (24, 14, 8)[s.q]
    foot(s, 9.5, 4.0, LIMEW, 3)
    R = lambda j: 2.7 + 2.6 * math.sin(max(0.0, j / n) ** 1.15 * math.pi * 0.96) ** 1.2
    at = lambda j: ring(k, R(j))
    loft(s, at, 4.0, n, 3.0)
    ribs(s, at, 4.0, n, 3.0, range(0, k, 2), LIMEW, 0.26, 0.1)
    for j in range(0, n, (2, 3, 6)[s.q]):
        plate(s, at(j), 4.0 + j * 3.0 - 0.12, 0.36, LIMEW, 0.22)
    for j in (7, 13, 19):
        y = 4.0 + j * 3.0
        s.cyl(0, y - 0.2, 0, R(j) + 1.6, 0.3, LIMEW, seg=k, n=0)
        s.torus(0, y + 0.9, 0, R(j) + 1.5, 0.08, GOLD, seg=k, tube=3)
        if s.q < 2:
            green_edge(s, [(math.sin(a) * (R(j) + 1.0), math.cos(a) * (R(j) + 1.0)) for a in np.arange(12) / 12 * TAU], y + 0.1, 0.55, (0x5fa04a, 0xf28aa8, 0x8fc25a))
    y = 4.0 + n * 3.0
    s.cyl(0, y, 0, 3.6, 0.4, LIMEW, seg=k, n=0)
    s.cyl(0, y + 0.4, 0, 2.9, 3.0, SKYG, seg=k, n=0)
    hat(s, 3.9, y + 3.3, 10.0, HAT, curl=0.6)
    s.lay(13, 13, y + 14.5)


def bloomTower(s):
    """A stem of rooms that opens at the top into six glass petals round a garden."""
    n, k = 20, (18, 12, 8)[s.q]
    foot(s, 11, 4.0, LIMEW, 4)
    R = lambda j: 4.4 - 1.5 * math.sin(j / n * math.pi * 0.72)
    at = lambda j: ring(k, R(j), turn=j * 0.05)
    loft(s, at, 4.0, n, 3.1)
    ribs(s, at, 4.0, n, 3.1, range(0, k, 3), LIMEW, 0.24, 0.1)
    for j in range(0, n + 1, (1, 2, 5)[s.q]):
        plate(s, at(j), 4.0 + j * 3.1 - 0.12, 0.3, LIMEW, 0.18)
    y = 4.0 + n * 3.1
    s.cyl(0, y - 0.4, 0, 3.2, 0.7, LIMEW, top=5.4, seg=(26, 14, 9)[s.q], n=0)
    for i in range(6):
        with s.at(0, y, 0, ry=i / 6 * TAU):
            f = lambda u, v: np.stack([(u - 0.5) * 6.6 * np.sin(np.clip(0.18 + v * 0.8, 0, 1) * math.pi) ** 0.7, 13.5 * v + 0.0 * u - 1.6 * v ** 3, 3.6 + 5.6 * np.sin(v * 1.9) - 1.4 * (2 * u - 1) ** 2 * (1 - v)], -1)
            s.sheet(f, (6, 4, 2)[s.q], (9, 6, 3)[s.q], CURTAIN.but(c=[0xbfe6f6, 0xffd2c4][i % 2]))
            s.sheet(lambda u, v: f(1 - u, v), (6, 4, 2)[s.q], (9, 6, 3)[s.q], SKYG.but(c=0xdff2fa))
            for u in (0.0, 0.5, 1.0):
                s.rod([f(np.array(u), np.array(q)) for q in np.linspace(0, 1, (10, 6, 4)[s.q])], 0.16, GOLD if u == 0.5 else LIMEW, seg=(5, 4, 3)[s.q])
    for i in range(5):
        a = i * 2.4
        s.ball(math.cos(a) * 1.8, y + 1.6 + 0.6 * (i % 2), math.sin(a) * 1.8, 1.4, LEAFY.but(c=[0x5fa04a, 0x8fc25a, 0xf28aa8][i % 3]), seg=(8, 6, 5)[s.q], rings=(6, 5, 4)[s.q])
    s.lay(19, 19, y + 13)


def coilTower(s):
    """A white tower with a garden path winding round it from the ground to a gold sail at the top."""
    n, k = 23, (24, 14, 9)[s.q]
    foot(s, 11, 4.0, LIMEW, 4)
    R = lambda j: 4.6 * (1 - 0.42 * (j / n) ** 1.3)
    at = lambda j: ring(k, R(j))
    loft(s, at, 4.0, n, 3.1)
    ribs(s, at, 4.0, n, 3.1, range(0, k, 2), LIMEW, 0.2, 0.08)
    turns, m = 5.0, (130, 70, 34)[s.q]
    H = n * 3.1
    for i in range(m):
        t0, t1 = i / m, (i + 1.02) / m
        p = []
        for t in (t0, t1):
            a, r = t * TAU * turns, R(t * n)
            p.append([(math.sin(a) * q, 4.0 + t * H, math.cos(a) * q) for q in (r - 0.1, r + 1.7)])
        (a, b), (c, d) = p
        s.quad(b, d, c, a, Tone(0x74b04e, "turf", 0.95), under=LIMEW)
        lo = lambda v: (v[0], v[1] - 0.6, v[2])
        s.quad(lo(b), lo(d), d, b, LIMEW)
        if s.q < 2 and i % (3 if s.q == 0 else 4) == 0:
            q = (np.array(b) * 0.9 + np.array(a) * 0.1)
            s.ball(float(q[0]), float(q[1]) + 0.55, float(q[2]), 0.72, LEAFY.but(c=[0x5fa04a, 0x8fc25a, 0xf28aa8, 0x4f8a40][(i // 3) % 4]), sy=0.9, seg=6, rings=4)
    y = 4.0 + H
    s.cyl(0, y, 0, R(n) + 0.8, 0.5, LIMEW, seg=k, n=0)
    s.rod([(0, y, 0), (0, y + 14, 0)], 0.25, WALNUT, seg=(8, 5, 4)[s.q])
    f = lambda u, v: np.stack([0.2 + 5.2 * u * (1 - v) ** 0.8, y + 1.5 + 12 * v, 1.1 * np.sin(u * math.pi) * (1 - v)], -1)
    for g in (f, lambda u, v: f(1 - u, v)):
        s.sheet(g, (6, 4, 2)[s.q], (6, 4, 2)[s.q], Tone(0xf6c65a, "canvas", 0.9))
    s.lay(14, 14, y + 14)


def islet(s, r, deep, seed, k=None, green=0x74b04e):
    """A floating piece of land: meadow on top, layered rock below that narrows to a few points."""
    k = k or (40, 22, 12)[s.q]
    a = np.arange(k) / k * TAU
    W_ = 1 + 0.13 * np.sin(a * 2 + seed) + 0.08 * np.sin(a * 3 + seed * 2) + 0.05 * np.sin(a * 7 + seed * 3)
    rows = [(0.0, 0.35, 0), (0.86, 0.3, 0), (1.0, 0.0, 0), (1.01, -0.06, 0), (0.93, -0.18, 1), (0.95, -0.2, 1), (0.72, -0.42, 2), (0.7, -0.45, 2), (0.42, -0.7, 3), (0.36, -0.72, 3), (0.1, -1.0, 4)]
    T = [Tone(green, "turf", 0.95), Tone(green, "turf", 0.95), Tone(0x5a8a3e, "turf", 0.95), Tone(0x9a7a5c, "stone", 0.95), Tone(0xb8a48c, "stone", 0.95), Tone(0xa08a74, "stone", 0.95), Tone(0xc4b29a, "stone", 0.95), Tone(0x94806c, "stone", 0.95), Tone(0xb4a08a, "stone", 0.95), Tone(0x9a8672, "stone", 0.95)]
    line = []
    for f, y, n in rows:
        w = W_ + (0.09 * np.sin(a * 5 + n * 2 + seed) + 0.1 * np.sin(a * 9 - n + seed) if n else 0)
        yy = y * (1.6 if y > 0 else deep) + (0.12 * deep * np.sin(a * 4 + seed) * (n / 4) if n else 0)
        line.append(np.stack([np.sin(a) * r * f * w, yy + 0 * a, np.cos(a) * r * f * w], 1))
    for i in range(len(rows) - 1):
        A, B = line[i], line[i + 1]
        for q in range(k):
            w = (q + 1) % k
            if i == 0:
                s.add(np.array([A[q], B[q], B[w]]), np.tile([0, 1.0, 0], (3, 1)), np.array([A[q], B[q], B[w]])[:, [0, 2]] * 0.3, np.array([[0, 1, 2]]), T[0])
            else:
                s.quad(B[q], B[w], A[w], A[q], T[i])
    s.lathe([(0.02, -deep * 1.2), (r * 0.13, -deep * 0.86)], T[-1], r=0, n=0, seg=(8, 6, 4)[s.q])


def ringIsle(s):
    """The landmark: an island of its own in the sky, with one great tree and a white house, hung inside a ring of gold.
    (The ring's vanes turn: vanering.) y 0 the island's meadow."""
    islet(s, 17, 17, 1.0)
    s.torus(0, -2.2, 0, 24.5, 0.55, LIMEW, seg=(64, 34, 18)[s.q], tube=(8, 5, 4)[s.q])
    s.torus(0, -1.5, 0, 24.5, 0.2, GOLD, seg=(64, 34, 18)[s.q], tube=(5, 4, 3)[s.q])
    for i in range(8):
        a = i / 8 * TAU + 0.2
        d = np.array([math.sin(a), 0, math.cos(a)])
        s.rod([d * 15.4 + (0, -1.4, 0), d * 20 + (0, -3.2, 0), d * 24.3 + (0, -2.2, 0)], 0.3, WALNUT, seg=(7, 4, 3)[s.q])
    B = Tone(0x7a5a42, "bark", 0.95)
    s.rod([(-3, 0.4, 0), (-3.6, 5, 0.6), (-2.2, 10, 0), (-3.0, 14, 0)], 1.25, B, seg=(14, 8, 5)[s.q], scale=[1.5, 1.0, 0.75, 0.4])
    ends = []
    for i in range(9):
        a, u = i * 2.4, (i + 0.5) / 9
        e = np.array([-2.6 + math.cos(a) * 7.0 * math.sqrt(u), 14.0 + 3.4 * (1 - u), math.sin(a) * 6.0 * math.sqrt(u)])
        s.rod([(-2.6, 8.6, 0.1), (e + (-2.6, 9.5, 0.1)) / 2, e], 0.42, B, seg=(7, 4, 3)[s.q], scale=[1, 0.7, 0.35])
        ends.append((tuple(e), 3.6))
    crown(s.m, s.q, ends, (0x3f8a4a, 0x74b84a, 0xc4e07a), (0.55, 0.75, 1.2)[s.q], (0.4, 0.45, 0.5)[s.q], 0.72)
    with s.at(7.6, 0.4, 3.2, ry=0.4):
        drum(s, 2.5, 0, 3.6, PLIME, [rdoor(CORALW), rwin(2.1, 1.2, 0.9, 1.2), rwin(-2.1, 1.2, 0.9, 1.2)])
        hat(s, 3.2, 3.6, 4.4, HATC)
    with s.at(5.4, 0.4, -5.2):
        drum(s, 1.7, 0, 5.4, PLIME, [rwin(0, 3.4, 0.8, 1.2)])
        hat(s, 2.3, 5.4, 3.4, HAT)
    for i in range((14, 8, 4)[s.q]):
        a = i * 2.4
        s.ball(math.cos(a) * 11.6, 0.7, math.sin(a) * 11.6, 0.95, LEAFY.but(c=[0x5fa04a, 0xf28aa8, 0x8fc25a, 0xf6d05a][i % 4]), sy=0.7, seg=(8, 6, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(50, 50, 22)


def vanering(s):
    """The ring's vanes: sixteen sails of coral and cream, all turning round the island together. Its middle at 0."""
    for i in range(16):
        with s.at(0, 0, 0, ry=i / 16 * TAU):
            with s.at(0, 0, 27.6):
                f = lambda u, v: np.stack([(u - 0.5) * 3.0 + 0.7 * v, 0.6 + 7.4 * v, 1.0 * np.sin(u * math.pi) * (1 - 0.6 * v) - 0.2], -1)
                for sg in (1, -1):
                    g = (lambda u, v: f(u, v) * (1, sg, 1)) if sg > 0 else (lambda u, v: f(1 - u, v) * (1, -0.75, 1))
                    t = Tone([0xf0735a, 0xfdf4e0, 0x3f7fd0, 0xfdf4e0][i % 4], "canvas", 0.9)
                    s.sheet(g, (4, 3, 2)[s.q], (3, 2, 1)[s.q], t)
                    s.sheet(lambda u, v: g(1 - u, v), (4, 3, 2)[s.q], (3, 2, 1)[s.q], t)
                s.rod([(0, -6.0, 0), (0, 8.2, 0)], 0.13, WALNUT, seg=(6, 4, 3)[s.q])
                s.ball(0, 8.3, 0, 0.3, GOLD, seg=6, rings=4)
            s.rod([(0, 0, 25.4), (0, 0, 27.6)], 0.16, GOLD, seg=(6, 4, 3)[s.q])
    s.torus(0, 0, 0, 25.6, 0.16, GOLD, seg=(64, 32, 18)[s.q], tube=(5, 4, 3)[s.q])
    s.lay(58, 58, 15)


NEAR = [coneTower, vaneHouse, airDock, gliderBarn, netCatch, twinDrum, starGlobe, sailShop, perchHouse]
BLOCKS = [drumFlats, archFlats, windHall, spindleTower, bloomTower, coilTower, ringIsle, vanering]
