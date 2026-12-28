"""
The crystal cave town (phase 41): a mining town in a cavern as large as a valley. Houses cut out of standing stones, split
geodes with a door in them, workshops of slate and brass, all lit by the crystals that grow through them. Grown: towers of
six-sided crystal. Our own shapes; the crystals are the light.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from roofs import _dimmed, _mix

SLATEV = Tone(0x6a6488, "slate", 0.75)
STONEV = Tone(0xa79cc0, "stone", 0.9)
BLOCKV = Tone(0xffffff, "brick", 1.0)       # takes the copy's own colour
LIMEV = Tone(0xf2ecf8, "concrete", 0.85)
CAVE = Tone(0x7d7296, "stone", 0.95)
BRASSC = Tone(0xe0a83c, "clean", 0.3, 0.85)
IRONC = Tone(0x3c3a52, "clean", 0.5, 0.4)
TIMB = Tone(0x7a5540, "planks", 0.8)
TIMBL = Tone(0xb98a5c, "planks", 0.8)
RUG = Tone(0xd85a9a, "stripe", 0.95)
AME, ROSEQ, AQUA, LEMON, MINT = 0xa86cf0, 0xff7ec0, 0x4fd8ec, 0xffd45e, 0x6cf0b8
gem = lambda c, g=0.22: Tone(c, "clean", 0.12, 0.05, g=g)
door_ = lambda c: Tone(c, "planks", 0.55)
W = lambda x, y, w=1.0, h=1.3, c=0x3a6ad0, kind="round", **k: win(x, y, w, h, kind, tone=door_(c), trim=LIMEV, **k)
D = lambda x, y, w=1.2, h=2.3, c=0xd85a9a, kind="round", **k: door(x, y, w, h, kind, tone=door_(c), trim=LIMEV, **k)


def shard(s, x, y, z, h, r, c, lean=0.0, a=0.0, turn=0.3, g=0.22, sides=6, tip=0.26, low=0.82):
    """One crystal: six flat sides, every other one a little lighter, cut to a slanted point."""
    u = np.array([math.cos(a) * math.sin(lean), math.cos(lean), math.sin(a) * math.sin(lean)])
    e1 = np.cross(u, (0, 0, 1.0)) if abs(u[2]) < 0.9 else np.cross(u, (1.0, 0, 0))
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(e1, u)
    o = np.array([x, y, z], float)
    P = lambda i, k, q: o + u * h * k + (e1 * math.cos(turn + i / sides * TAU) + e2 * math.sin(turn + i / sides * TAU)) * r * q
    top = o + u * h + e1 * r * 0.22
    for i in range(sides):
        t = gem([c, _mix(c, 0xffffff, 0.32), _mix(c, 0x1a1040, 0.16)][i % 3], g)
        k0 = 1 - tip * (0.8 + 0.4 * ((i * 0.618) % 1))
        k1 = 1 - tip * (0.8 + 0.4 * (((i + 1) % sides * 0.618) % 1))
        q = [P(i, 0, low), P(i + 1, 0, low), P(i + 1, k1, 1), P(i, k0, 1)]
        n = np.cross(q[1] - q[0], q[3] - q[0])
        out = P(i + 0.5, 0.3, 1) - (o + u * h * 0.3)
        f = 1 if np.dot(n, out) > 0 else -1
        s.quad(*(q if f > 0 else [q[1], q[0], q[3], q[2]]), t)
        q = [P(i, k0, 1), P(i + 1, k1, 1), top, top]
        s.quad(*(q if f > 0 else [q[1], q[0], top, top]), gem(_mix(c, 0xffffff, 0.45 if i % 2 else 0.2), g))


def bunch(s, x, y, z, R, n, c, spread=0.55, seed=0, g=0.22, tall=1.0):
    """A bunch of crystals growing out of one spot."""
    n = (n, max(3, int(n * 0.7)), max(2, int(n * 0.45)))[s.q]
    for i in range(n):
        a = i * 2.39996 + seed
        k = (i + 0.2) / n
        h = R * (1.0 - 0.55 * k) * (0.9 + 0.2 * math.sin(i * 3.1 + seed)) * tall
        rr = R * 0.34 * math.sqrt(k)
        shard(s, x + math.cos(a) * rr, y - 0.05 * R, z + math.sin(a) * rr, h, R * (0.17 - 0.05 * k), c if i % 4 else _mix(c, 0xffffff, 0.35), spread * k ** 0.7, a, i, g)


def lampc(s, x, y, z, r=0.2, c=AQUA):
    """A crystal in a small brass cage, lit."""
    if s.q == 2:
        return
    shard(s, x, y - r, z, r * 2.2, r * 0.62, c, g=1.0)
    s.cyl(x, y - r * 1.25, z, r * 0.8, r * 0.28, BRASSC, seg=(9, 6)[s.q], n=0)
    s.cyl(x, y + r * 1.2, z, r * 0.7, r * 0.3, BRASSC, top=r * 0.2, seg=(9, 6)[s.q], n=0)


def spire_roof(s, r, y, h, tone=SLATEV, x=0.0, z=0.0, k=None, out=0.35):
    """A steep pointed roof of slates, its foot flared, a brass ball on top."""
    k = k or (26, 13, 8)[s.q]
    prof = np.array([(r + out, y), (r * 0.86, y + h * 0.16), (r * 0.52, y + h * 0.48), (r * 0.2, y + h * 0.82), (0.05, y + h)])
    with s.at(x, 0, z):
        s.lathe(None, tone, smooth=prof, seg=k)
        s.lathe([(0.02, y - 0.02), (r + out, y - 0.02), (r + out + 0.02, y + 0.06)], TIMB, r=0.0, n=0, seg=k)
        s.ball(0, y + h + 0.1, 0, 0.18, BRASSC, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])


def stoneHouse(s):
    """A house cut out of a standing stone: it narrows as it goes up in slow waves, round windows, a crystal for its top."""
    n = (40, 20, 11)[s.q]
    prof = np.array([(4.1, -0.2), (3.9, 0.7), (3.45, 1.8), (3.3, 3.2), (2.9, 4.4), (2.75, 5.8), (2.2, 7.2), (1.7, 8.2), (1.15, 9.0), (0.75, 9.2)])
    s.lathe(None, CAVE.but(c=0xb0a2cc), smooth=prof, seg=n, bump=(lambda y, a: 0.16 * np.sin(a * 5 + y * 0.8) + 0.1 * np.sin(a * 9 - y * 1.7)) if s.q < 2 else None)
    rr = lambda y: float(np.interp(y, prof[:, 1], prof[:, 0]))
    for a, y, w, h, c in ((0.0, 0.05, 1.3, 2.3, 0xd85a9a), (0.75, 1.3, 0.9, 1.2, 0), (-0.75, 1.3, 0.9, 1.2, 0), (2.4, 1.3, 0.9, 1.2, 0), (-2.4, 1.3, 0.9, 1.2, 0), (0.25, 4.3, 0.95, 1.3, 0), (-0.95, 4.6, 0.8, 1.1, 0), (1.5, 4.4, 0.8, 1.1, 0), (3.1, 4.4, 0.8, 1.1, 0), (0.0, 6.6, 0.7, 0.9, 0)):
        r = rr(y + h * 0.5)
        with s.at(math.sin(a) * r, 0, math.cos(a) * r, ry=a):  # a pale frame standing out of the rock, glass or a door in it
            tip = math.atan2(rr(y) - rr(y + h), h) * 0.9
            with s.at(0, y, 0.1, rx=-tip):
                s.m.slab(shape(0, -0.14, w + 0.42, h + 0.34, "round", s.q), -0.55, 0.8, LIMEV, b=0.03 if s.q == 0 else 0, r=0.0, n=1, bn=1)
                s.m.slab(shape(0, 0, w, h, "round", s.q), 0.2, 0.09, door_(c) if c else Tone(0xffd890, "clean", 0.3, g=0.55), b=0, r=0.0, n=1, bn=1)
                if not c and s.q < 2:
                    s.box(-0.035, 0, 0.27, 0.07, h * 0.97, 0.06, TIMB, n=0)
                    s.box(-w / 2, h * 0.42, 0.27, w, 0.07, 0.06, TIMB, n=0)
                if c:
                    s.ball(w * 0.3, h * 0.45, 0.33, 0.07, BRASSC, seg=6, rings=4)
    s.box(-1.1, 0, 3.7, 2.2, 0.16, 1.0, STONEV, b=0.03, n=n_(s))
    bunch(s, 0, 9.05, 0, 2.6, 6, AQUA, 0.45, 1.0, g=0.5)
    bunch(s, 3.6, 0, 1.6, 1.5, 6, AME, 0.6, 0.4)
    for x in (-1.25, 1.25):
        lampc(s, x, 2.3, 3.95, 0.2, LEMON)
    s.lay(9.4, 9.6, 11.6)


def geodeHouse(s):
    """A house in a split geode: rough grey outside, inside a ring of violet points round a tall glass front."""
    R = 4.3
    n, m = (34, 18, 10)[s.q], (14, 8, 5)[s.q]
    # The rough half that is left, its cut face to the street and tipped a little back.
    def shell_(u, v):
        a, b = u * TAU, v * math.pi / 2
        w = 1 + (0.05 * np.sin(a * 5 + v * 4) + 0.035 * np.sin(a * 11 - v * 7)) * (1 - v * 0.3) * np.minimum(1, v * 7)  # (its lip meets the band)
        return np.stack([np.cos(a) * np.cos(b) * R * 1.05 * w, 3.7 + np.sin(a) * np.cos(b) * R * 0.95 * w, 1.6 - np.sin(b) * R * 1.05 * w], -1)
    s.sheet(lambda u, v: shell_(1 - u, v), n, m, CAVE)
    band = lambda q, z: (lambda u: np.stack([np.cos(u * TAU) * R * q * 1.05, 3.7 + np.sin(u * TAU) * R * q * 0.95, 0 * u + z], -1))
    def strip(f, g, tone):
        s.sheet(lambda u, v: f(u) * (1 - v)[..., None] + g(u) * v[..., None], n, 1, tone)
    strip(band(1.0, 1.6), band(0.92, 1.72), Tone(0xe8def2, "clean", 0.4))
    strip(band(0.92, 1.72), band(0.86, 1.6), Tone(AQUA, "clean", 0.25, g=0.35))
    strip(band(0.86, 1.6), band(0.6, 0.2), gem(0x8a4fe0, 0.18))
    strip(band(0.6, 0.2), band(0.02, -0.14), gem(0x5a2ea8, 0.12))  # (the back of it, behind the glass)
    k = (30, 18, 10)[s.q]
    for i in range(k):  # the points, all looking at the middle
        a = i / k * TAU + 0.05 * math.sin(i * 7)
        if -2.05 < (a - TAU if a > math.pi else a) < -1.1:
            continue
        q = 0.8 + 0.06 * math.sin(i * 5)
        L = 1.0 + 0.45 * math.sin(i * 3.7)
        p = np.array([math.cos(a) * R * q * 1.05, 3.7 + math.sin(a) * R * q * 0.95, 1.15])
        with s.at(*p, rz=a + math.pi / 2):
            shard(s, 0, 0, 0, L, 0.3 + 0.08 * math.sin(i * 2.3), [AME, 0xc79cff, ROSEQ][i % 3], 0.35, math.pi / 2, i, g=0.3)
    # The front inside it: glass, a door, a floor.
    s.box(-2.3, 0.0, -0.1, 4.6, 0.75, 3.4, STONEV, b=0.05, n=n_(s), skip="y")
    s.m.slab(shape(0, 0.7, 4.7, 5.0, "round", s.q), -0.1, 0.3, LIMEV, b=0, r=0.0, n=1, bn=1)
    s.m.slab(shape(0, 2.9, 3.9, 2.45, "round", s.q), 0.2, 0.06, Tone(0xffdc9a, "clean", 0.25, g=0.6), b=0, r=0.0, n=1, bn=1)
    s.m.slab(shape(0, 0.75, 1.3, 2.0, "rect", s.q), 0.2, 0.1, door_(0x2f7ad0), b=0, r=0.0, n=1, bn=1)
    for x in (-1.5, 1.5):
        s.m.slab(shape(x, 1.05, 1.0, 1.4, "rect", s.q), 0.2, 0.06, Tone(0xffdc9a, "clean", 0.25, g=0.6), b=0, r=0.0, n=1, bn=1)
    if s.q < 2:
        for x in (-0.98, 0, 0.98):
            s.box(x - 0.05, 2.9, 0.24, 0.1, 2.2 if x == 0 else 1.75, 0.1, TIMB, n=0)
        s.box(-1.95, 3.8, 0.24, 3.9, 0.1, 0.1, TIMB, n=0)
    for i in range(3):
        s.box(-1.1, 0, 3.3 + i * 0.35, 2.2, 0.6 - i * 0.2, 0.4, STONEV, n=0, skip="y")
    for i, (x, z) in enumerate(((-3.6, 0.2), (3.5, -0.2), (-2.0, -2.0), (2.2, -1.8))):  # what it stands on
        s.ball(x, 0.2, z, 1.25, CAVE, sy=0.75, seg=(10, 6, 5)[s.q], rings=(7, 5, 3)[s.q])
    s.lay(9.8, 9.0, 8.6)


def cutterShop(s):
    """The stone cutter's: slate roof with two points, an open front with a great grinding wheel, gems laid out on cloth."""
    w, d = 8.8, 6.0
    storey(s, w, d, 0, 3.5, BLOCKV, {"f": [gap(-1.9, 0.04, 4.0, 2.9, "round"), D(1.5, 0.04, c=0x2fa08a), W(3.4, 1.0, 0.9)], "r": [W(0, 1.1)], "l": [W(0, 1.1)], "b": [W(-2, 1.1), W(2, 1.1)]}, deep=0.4, trim=LIMEV, room=3.0)
    course(s, w, d, 3.4, tone=LIMEV)
    roof(s, w, d, 3.55, 3.0, SLATEV, over=0.55, ridge=0.55, lift=0.15, pw=1.25, rows=0.4, under=TIMB)
    for x in (-2.4, 2.4):
        with s.at(x, 4.2, 1.7):
            s.box(-0.8, 0, -1.2, 1.6, 1.3, 1.9, LIMEV, n=0)
            s.pane(0, 0.25, 0.8, 0.9, 0.73, "room")
            spire_roof(s, 0.95, 1.25, 1.9, SLATEV, z=-0.25, k=(8, 8, 6)[s.q])
    with s.at(-2.6, 1.15, 1.4, ry=0.4, rx=math.pi / 2):
        s.cyl(0, -0.2, 0, 1.0, 0.4, STONEV, seg=(24, 13, 8)[s.q], n=0)
        s.cyl(0, -0.45, 0, 0.12, 0.9, BRASSC, seg=(8, 5, 4)[s.q], n=0)
    s.box(-3.5, 0, 3.4, 3.4, 0.85, 1.0, TIMBL, b=0.03, n=n_(s))
    s.box(-3.6, 0.85, 3.32, 3.6, 0.06, 1.16, Tone(0x4a2a7a, "canvas", 0.9), n=0)
    for i in range((8, 5, 3)[s.q]):
        x = -3.3 + i * 3.0 / (8, 5, 3)[s.q]
        bunch(s, x + 0.15, 0.9, 3.85 + 0.2 * (i % 2 * 2 - 1), 0.5, 4, [AME, AQUA, ROSEQ, LEMON, MINT][i % 5], 0.5, i, g=0.45)
    shade(s, -1.9, 3.05, 4.5, 1.6, 0xd85a9a, z=3.02)
    lampc(s, 0.55, 2.6, 3.4, 0.24, LEMON)
    s.lay(10.4, 9.0, 8.4)


def winchHouse(s):
    """The pithead: a tall timber frame with its wheel, an engine house of stone, a short track with a cart on it."""
    with s.at(-1.8, 0, -0.6):
        storey(s, 6.0, 5.4, 0, 3.3, STONEV, {"f": [D(-1.5, 0.04, c=0x3a6ad0), W(1.0, 1.0, 1.5, 1.5)], "l": [W(0, 1.0)], "r": [W(0, 1.0)], "b": []}, deep=0.4, trim=LIMEV)
        roof(s, 6.0, 5.4, 3.2, 2.2, SLATEV, over=0.5, ridge=0.6, pw=1.1, rows=0.4, under=TIMB)
        s.cyl(-1.9, 3.6, -1.4, 0.42, 3.4, BLOCKV.but(c=0xc8786a), top=0.34, seg=(12, 7, 5)[s.q], n=0)
        s.cyl(-1.9, 7.0, -1.4, 0.46, 0.24, LIMEV, seg=(12, 7, 5)[s.q], n=0)
    for x in (2.2, 4.4):
        for z in (-1.4, 1.4):
            s.rod([(x + (0.35 if x > 3 else -0.35), 0, z * 1.25), (x, 7.4, z * 0.5)], 0.16, TIMB, seg=(6, 4, 4)[s.q])
        for k in (0.25, 0.5, 0.75):
            s.rod([(x + (0.35 if x > 3 else -0.35) * (1 - k), 7.4 * k, -1.4 * (1.25 - 0.75 * k)), (x + (0.35 if x > 3 else -0.35) * (1 - k), 7.4 * k, 1.4 * (1.25 - 0.75 * k))], 0.1, TIMBL, seg=(5, 3, 3)[s.q])
    for z in (-1, 1):
        for k in (0.0, 0.36):
            s.rod([(1.95, 7.4 * k + 0.2, z * (1.72 - 1.0 * k)), (4.55, 7.4 * (k + 0.34), z * (1.72 - 1.0 * (k + 0.34)))], 0.08, TIMBL, seg=(5, 3, 3)[s.q])
    s.box(1.9, 7.3, -0.95, 2.8, 0.2, 1.9, TIMB, n=0)
    with s.at(3.3, 8.5, 0, rx=math.pi / 2):  # its wheel, spoked
        k = (24, 14, 8)[s.q]
        s.torus(0, 0, 0, 1.15, 0.1, BRASSC, seg=k, tube=(6, 4, 3)[s.q])
        s.cyl(0, -0.25, 0, 0.2, 0.5, IRONC, seg=(9, 6, 5)[s.q], n=0)
        for i in range(8 if s.q < 2 else 4):
            a = i / (8 if s.q < 2 else 4) * TAU
            s.rod([(0, 0, 0), (math.cos(a) * 1.12, 0, math.sin(a) * 1.12)], 0.05, IRONC, seg=(5, 3, 3)[s.q], caps=False)
    for z in (-0.45, 0.45):
        s.rod([(3.3, 7.4, z), (3.3, 8.5, z)], 0.1, IRONC, seg=(5, 4, 3)[s.q])
    s.rod([(3.3, 8.6, 1.14), (3.3, 0.4, 1.14)], 0.03, IRONC, seg=3, caps=False)
    s.rod([(3.3, 9.62, 0.2), (0.9, 4.2, -0.4)], 0.03, IRONC, seg=3, caps=False)
    with s.at(3.3, 0, 2.9):
        for x in (-0.45, 0.45):
            s.box(x - 0.05, 0.08, -1.5, 0.1, 0.1, 3.4, IRONC, n=0)
        for i in range((7, 4, 3)[s.q]):
            s.box(-0.75, 0, -1.4 + i * 3.1 / ((7, 4, 3)[s.q] - 1), 1.5, 0.1, 0.22, TIMB, n=0)
        with s.at(0, 0.18, 0.6, ry=math.pi / 2):
            cart(s, ROSEQ)
    s.lay(10.4, 9.0, 10.0)


def cart(s, c=AME):
    """A mine cart full of crystals: x along the track, y 0 the top of the rails."""
    for x in (-0.48, 0.48):
        for z in (-0.45, 0.45):
            with s.at(x, 0.2, z, rx=math.pi / 2):
                s.cyl(0, -0.06, 0, 0.21, 0.12, IRONC, seg=(12, 7, 5)[s.q], n=0)
    s.box(-0.85, 0.28, -0.42, 1.7, 0.14, 0.84, IRONC, n=0)
    prof = [(-0.72, 0.42), (0.72, 0.42), (1.0, 1.15), (-1.0, 1.15)]
    s.m.slab(prof, -0.55, 1.1, Tone(0xc85a48, "planks", 0.7), b=0.03 if s.q == 0 else 0, r=0.0, n=1, bn=1)
    s.box(-1.04, 1.1, -0.6, 2.08, 0.12, 1.2, BRASSC, n=0)
    for i, (x, z) in enumerate(((-0.5, 0.1), (0.05, -0.15), (0.5, 0.12))):
        bunch(s, x, 1.18, z, 0.62, 4, [c, AQUA, c][i], 0.55, i * 2, g=0.35)


def lanternInn(s):
    """The inn: three storeys of pale plaster, a jutting corner tower with a pointed roof, a gallery hung with crystal lamps."""
    w, d = 9.4, 6.6
    storey(s, w, d, 0, 3.3, STONEV, {"f": [D(0.6, 0.04, 1.5, 2.5, 0x7a4ac8), W(-1.4, 0.9, 1.1, 1.5), W(3.0, 0.9, 1.3, 1.5)], "r": [W(-1.4, 1.0), W(1.4, 1.0)], "l": [W(1.2, 1.0)], "b": [W(-2, 1.0), W(2, 1.0)]}, deep=0.4, trim=LIMEV)
    storey(s, w + 0.5, d + 0.4, 3.3, 6.2, LIMEV, {"f": [W(-0.6, 4.1, 0.95, 1.35), W(1.3, 4.1, 0.95, 1.35), W(3.2, 4.1, 0.95, 1.35)], "r": [W(-1.5, 4.1), W(1.5, 4.1)], "l": [W(1.2, 4.1)], "b": [W(-2.4, 4.1), W(0, 4.1), W(2.4, 4.1)]}, deep=0.3, trim=SLATEV)
    s.box(-w / 2 - 0.4, 3.2, -d / 2 - 0.35, w + 0.8, 0.24, d + 0.7, TIMB, b=0.03, n=n_(s))
    roof(s, w + 0.5, d + 0.4, 6.2, 3.4, SLATEV, over=0.6, ridge=0.6, pw=1.25, lift=0.15, rows=0.4, under=TIMB)
    with s.at(-3.6, 0, 2.7):
        drum(s, 1.9, 0, 7.6, LIMEV, [W(0, 1.2, 1.0, 1.4), W(0, 4.2, 1.0, 1.4), W(1.9, 4.2, 0.9, 1.3), W(-1.9, 4.2, 0.9, 1.3), W(-2.2, 1.2, 0.9, 1.3)], trim=SLATEV, k=(20, 12, 8)[s.q])
        spire_roof(s, 1.95, 7.5, 3.6)
    m = (6, 4, 0)[s.q]
    for i in range(m):
        x = -0.9 + i * 5.2 / max(1, m - 1)
        s.rod([(x, 3.2, d / 2 + 0.55), (x, 2.95, d / 2 + 0.55)], 0.015, IRONC, seg=3, caps=False)
        lampc(s, x, 2.68, d / 2 + 0.55, 0.17, [AQUA, ROSEQ, LEMON, MINT, AME, AQUA][i])
    s.rod([(-1.4, 3.2, d / 2 + 0.55), (4.9, 3.2, d / 2 + 0.55)], 0.05, BRASSC, seg=(5, 4, 3)[s.q])
    s.lay(11.4, 9.4, 11.4)


def prismHouse(s):
    """A house of crystal prisms: five six-sided columns of different heights, stone at the foot, glass above, slanted tops."""
    K = (6, 6, 6)[s.q]
    for x, z, r, h, c in ((0, -0.3, 2.35, 8.0, AQUA), (-3.0, 0.5, 1.75, 5.4, 0x7fb0ff), (3.0, 0.3, 1.85, 6.2, MINT), (-1.7, -2.6, 1.6, 6.6, 0x7fb0ff), (1.9, -2.7, 1.6, 4.8, AQUA)):
        a = np.arange(K) / K * TAU + math.pi / 6
        P = np.stack([np.sin(a) * r + x, np.cos(a) * r + z], 1)
        for i in range(K):
            p, q = P[i], P[(i + 1) % K]
            t0, t1 = h + 0.55 * r * math.sin(a[i] + 0.6), h + 0.55 * r * math.sin(a[(i + 1) % K] + 0.6)
            s.quad((p[0], 0, p[1]), (q[0], 0, q[1]), (q[0], 1.0, q[1]), (p[0], 1.0, p[1]), STONEV)
            tint = _mix(c, 0xffffff, [0.35, 0.55, 0.2][i % 3])
            s.quad((p[0], 1.0, p[1]), (q[0], 1.0, q[1]), (q[0], t1, q[1]), (p[0], t0, p[1]), Tone(tint, "clean", 0.12, 0.05, g=0.12))
            s.quad((p[0], t0, p[1]), (q[0], t1, q[1]), (x, h, z), (x, h, z), Tone(_mix(c, 0xffffff, 0.6), "clean", 0.12, 0.05, g=0.2))
            s.rod([(p[0], 0, p[1]), (p[0], t0, p[1])], 0.09, LIMEV, seg=(6, 4, 3)[s.q])
            s.rod([(p[0], t0, p[1]), (q[0], t1, q[1])], 0.09, LIMEV, seg=(6, 4, 3)[s.q])
            if s.q < 2:
                for y in np.arange(3.1, min(t0, t1) - 0.4, 2.2):
                    s.rod([(p[0], y, p[1]), (q[0], y, q[1])], 0.06, LIMEV, seg=(5, 3)[s.q])
                m, nrm = (p + q) / 2, np.array([math.sin(a[i] + math.pi / K), math.cos(a[i] + math.pi / K)])
                if i in (4, 5, 0):  # lit rooms behind the glass
                    for y in np.arange(1.35, min(t0, t1) - 1.8, 2.2):
                        with s.at(m[0], y, m[1], ry=math.atan2(nrm[0], nrm[1])):
                            if not (x == 0 and y < 2 and i == 5):
                                s.box(-r * 0.3, 0, -0.02, r * 0.6, 1.3, 0.05, Tone(0xffe0a0, "clean", 0.3, g=0.6), n=0)
    with s.at(0, 0, -0.3 + 2.35 * math.cos(math.pi / 6)):
        s.m.slab(shape(0, 0, 1.6, 2.7, "round", s.q), -0.2, 0.5, LIMEV, b=0, r=0.0, n=1, bn=1)
        s.m.slab(shape(0, 0.05, 1.2, 2.35, "round", s.q), 0.3, 0.06, door_(0xd85a9a), b=0, r=0.0, n=1, bn=1)
        s.box(-1.0, 0, 0.2, 2.0, 0.14, 0.9, STONEV, n=0)
        for x in (-1.1, 1.1):
            lampc(s, x, 1.9, 0.45, 0.18, LEMON)
    s.lay(9.8, 8.8, 9.4)


def mossHouse(s):
    """A low round house under a roof of glowing moss, a ring of small windows, a chimney of stones."""
    drum(s, 3.9, 0, 2.9, LIMEV, [D(0, 0.04, 1.3, 2.2, 0x2f7ad0), W(1.9, 0.9), W(-1.9, 0.9), W(4.2, 0.9), W(-4.2, 0.9)], deep=0.4, trim=STONEV, k=(24, 14, 9)[s.q])
    k = (34, 18, 10)[s.q]
    prof = np.array([(4.75, 2.55), (4.7, 2.95), (4.0, 3.8), (2.7, 4.7), (1.2, 5.25), (0.02, 5.35)])
    s.lathe(None, Tone(0x3fb0a0, "turf", 0.95), smooth=prof, seg=k, bump=(lambda y, a: 0.1 * np.sin(a * 6 + y) + 0.06 * np.sin(a * 13)) if s.q < 2 else None)
    s.lathe([(3.7, 2.62), (4.74, 2.54)], TIMB, r=0.0, n=0, seg=k)
    for i in range((16, 9, 5)[s.q]):
        a, r = i * 2.4, 4.0 * math.sqrt((i + 0.5) / 16)
        y = float(np.interp(r, prof[::-1, 0], prof[::-1, 1]))
        toad(s, math.cos(a) * r, y - 0.05, math.sin(a) * r, 0.42 + 0.2 * (i % 3), [AQUA, MINT, ROSEQ][i % 3])
    s.cyl(1.9, 3.6, -1.7, 0.5, 2.8, CAVE, top=0.4, seg=(12, 7, 5)[s.q], n=0)
    s.cyl(1.9, 6.4, -1.7, 0.56, 0.2, LIMEV, seg=(12, 7, 5)[s.q], n=0)
    s.box(-1.0, 0, 3.8, 2.0, 0.14, 0.9, STONEV, n=0)
    for x in (-1.2, 1.2):
        lampc(s, x, 2.0, 4.25, 0.18, AQUA)
    s.lay(9.6, 9.6, 6.8)


def toad(s, x, y, z, h, c, lean=0.12):
    """A glowing mushroom, h high."""
    k = (12, 7, 5)[s.q]
    with s.at(x, y, z, rx=lean):
        s.rod([(0, 0, 0), (0.03 * h, h * 0.5, 0), (0, h * 0.86, 0)], 0.085 * h, Tone(0xf0e6fa, "clean", 0.6, g=0.12), seg=(7, 4, 3)[s.q], scale=[1.3, 0.8, 0.9], caps=False)
        prof = np.array([(0.42 * h, 0.72 * h), (0.44 * h, 0.78 * h), (0.34 * h, 0.94 * h), (0.14 * h, 1.03 * h), (0.003, 1.05 * h)])
        s.lathe(None, Tone(c, "clean", 0.4, g=0.5), smooth=prof, seg=k)
        s.lathe([(0.03 * h, 0.8 * h), (0.42 * h, 0.72 * h)], Tone(_mix(c, 0xffffff, 0.6), "clean", 0.6, g=0.7), r=0.0, n=0, seg=k)


# ---------- The grown city ----------

def hexgrid(s, P, y0, n, fh, c, y_top=None, bars=True):
    """A six-sided tower face by face: stripes of lit rooms, pale edges; P its corners."""
    K = len(P)
    for i in range(K):
        p, q = P[i], P[(i + 1) % K]
        L = math.hypot(*(q - p))
        m = (p + q) / 2
        with s.at(m[0], 0, m[1], ry=math.atan2(-(q[1] - p[1]), q[0] - p[0])):
            bays = max(1, int(round(L / 2.6)))
            for j in range(n):
                y = y0 + j * fh
                s.box(-L / 2, y + fh - 0.5, -0.3, L, 0.5, 0.3, Tone(_mix(c, 0xffffff, 0.4 if i % 2 else 0.15), "clean", 0.2, g=0.08), n=0)
                for b in range(bays):
                    s.pane(-L / 2 + (b + 0.5) * L / bays, y, L / bays - (0.3 if s.q < 2 else 0.1), fh - 0.5, -0.05, "room")
            if s.q < 2:
                for b in range(bays + 1):
                    s.box(-L / 2 + b * L / bays - 0.12, y0, -0.2, 0.24, n * fh, 0.28, LIMEV if b in (0, bays) else SLATEV, n=0)


def combFlats(s):
    """Flats in a bundle of six-sided columns, each its own height, a crystal growing out of every roof."""
    R = 3.4
    for i, (x, z, n, c) in enumerate(((-5.2, 1.4, 4, AME), (0, 1.8, 6, 0x7fb0ff), (5.2, 1.4, 5, ROSEQ), (-2.6, -2.6, 7, AQUA), (2.7, -2.6, 8, AME))):
        a = np.arange(6) / 6 * TAU + math.pi / 6
        P = np.stack([np.sin(a) * R + x, np.cos(a) * R + z], 1)
        h = n * 3.1
        plate(s, P, 0, 0.6, STONEV)
        hexgrid(s, P, 0.6, n, 3.1, c)
        plate(s, P * 1.0, 0.6 + h, 0.45, LIMEV)
        bunch(s, x, 1.0 + h, z, 3.0, 5, c, 0.35, i, g=0.4)
    s.lay(17.4, 11.4, 30)


def slateFlats(s):
    """Tall gabled houses in one row, every one its own colour, all with the same steep slate roof and one lit round window."""
    n = 4
    w = 3.9
    for i in range(n):
        x = (i - (n - 1) / 2) * w
        h = (13.0, 15.2, 12.0, 14.2)[i]
        c = (0xe0c8f0, 0xf4d8e4, 0xc8dcf4, 0xf6e6c8)[i]
        s.box(x - w / 2, 0, -4.2, w, h, 8.4, Tone(c, "concrete", 0.9), n=0, skip="yY")
        for ry, zz in ((0, 4.2), (math.pi, 4.2)):
            with s.at(x, 0, 0, ry=ry):
                for j in range(int((h - 1) // 3.2)):
                    for q in (-0.95, 0.95):
                        if s.q < 2:
                            s.box(q - 0.68, 0.8 + j * 3.2, zz, 1.36, 2.2, 0.1, LIMEV, n=0)
                        s.pane(q, 0.95 + j * 3.2, 1.1, 1.9, zz + 0.12, "room" if j else "shop")
                y1 = h + 3.6
                s.m.slab([(-w / 2, h), (w / 2, h), (0, y1)], zz - 0.3, 0.32, Tone(c, "concrete", 0.9), b=0, r=0.0, n=1, bn=1)
                with s.at(0, h + 1.15, zz + 0.04, rx=math.pi / 2):
                    s.cyl(0, 0, 0, 0.62, 0.08, LIMEV, seg=(16, 9, 6)[s.q], n=0)
                    s.cyl(0, 0.03, 0, 0.46, 0.08, Tone(LEMON, "clean", 0.3, g=0.9), seg=(16, 9, 6)[s.q], n=0)
        for sg in (-1, 1):  # the roof's two sides, and the verge that closes them
            a, b = np.array([x + sg * (w / 2 + 0.05), h - 0.25]), np.array([x, h + 3.9])
            q = [(a[0], a[1], 4.6), (a[0], a[1], -4.6), (b[0], b[1], -4.6), (b[0], b[1], 4.6)]
            s.quad(*(q if sg > 0 else [q[1], q[0], q[3], q[2]]), SLATEV)
            s.rod([(a[0], a[1] - 0.05, 4.6), (b[0], b[1] - 0.05, 4.6)], 0.16, LIMEV, seg=(5, 4, 3)[s.q])
            s.rod([(a[0], a[1] - 0.05, -4.6), (b[0], b[1] - 0.05, -4.6)], 0.16, LIMEV, seg=(5, 4, 3)[s.q])
    s.lay(16.4, 9.6, 19.4)


def geodeHall(s):
    """The great hall: a giant geode lying open like a shell, its inside a wall of violet and rose points over a glass front."""
    s.box(-13.2, 0, -7.2, 26.4, 0.7, 14.8, STONEV, b=0.06, n=n_(s), skip="y")
    n, m = (40, 20, 11)[s.q], (16, 8, 5)[s.q]
    A = lambda q=1.0: (12.4 * q, 10.6 * q, 7.6 * q)
    def out(u, v):
        a, b = u * math.pi, v * math.pi / 2
        w = 1 + (0.045 * np.sin(a * 7 + v * 5) + 0.03 * np.sin(a * 13 - v * 9)) * np.minimum(1, v * 7)
        X, Y, Z = A()
        return np.stack([np.cos(a) * np.cos(b) * X * w, 0.6 + np.sin(a) * np.cos(b) * Y * w, 2.4 - np.sin(b) * Z * 1.15 * w], -1)
    s.sheet(lambda u, v: out(1 - u, v), n, m, CAVE)
    def edge_(q, z):
        X, Y, _ = A(q)
        return lambda u: np.stack([np.cos(u * math.pi) * X, 0.6 + np.sin(u * math.pi) * Y, 0 * u + z], -1)
    for f, g, t in ((edge_(1.0, 2.4), edge_(0.95, 2.7), Tone(0xe8def2, "clean", 0.4)), (edge_(0.95, 2.7), edge_(0.91, 2.5), Tone(AQUA, "clean", 0.25, g=0.4)), (edge_(0.91, 2.5), edge_(0.66, -1.4), gem(0x8a4fe0, 0.2))):
        s.sheet(lambda u, v, f=f, g=g: f(u) * (1 - v)[..., None] + g(u) * v[..., None], n, 1, t)
    k = (34, 20, 11)[s.q]
    for i in range(k):
        a = (i + 0.5) / k * math.pi
        for row, (q, z, L) in enumerate(((0.86, 1.6, 2.2), (0.76, 0.2, 2.8))):
            if row and i % 2:
                continue
            X, Y, _ = A(q)
            with s.at(math.cos(a) * X, 0.6 + math.sin(a) * Y, z, rz=a + math.pi / 2):
                shard(s, 0, 0, 0, L * (0.85 + 0.35 * math.sin(i * 3.7 + row)), 0.62, [AME, 0xc79cff, ROSEQ][(i + row) % 3], 0.35, math.pi / 2, i, g=0.3)
    X, Y, _ = A(0.68)
    kk = (13, 9, 5)[s.q]
    for i in range(kk):
        x = -X + (i + 0.5) * 2 * X / kk
        h = Y * math.sqrt(max(0.05, 1 - (x / X) ** 2))
        s.pane(x, 0.7, 2 * X / kk - 0.2, h, -1.35, "shop" if i % 3 != 1 else "room")
        s.box(x - X / kk - 0.12, 0.7, -1.4, 0.24, max(0.5, Y * math.sqrt(max(0.02, 1 - ((x - X / kk) / X) ** 2))), 0.3, BRASSC, n=0)
    for y in (4.0,):
        s.box(-X * 0.86, y, -1.42, 2 * X * 0.86, 0.3, 0.34, BRASSC, n=0)
    for i in range(3):
        s.box(-4.0, 0, 7.6 + i * 0.6, 8.0, 0.7 - i * 0.22, 0.6, STONEV, n=0, skip="y")
    bunch(s, -11.4, 0.6, 4.6, 4.2, 7, AQUA, 0.5, 1.0, g=0.35)
    bunch(s, 11.2, 0.6, 4.8, 3.6, 7, ROSEQ, 0.5, 2.0, g=0.35)
    s.lay(27.6, 18, 12.4)


def shardTower(s):
    """One tall crystal, a hundred metres of it: six sides, slanted at the top, a line of light down every edge."""
    n, fh = 27, 3.2
    foot(s, 11.5, 4.0, LIMEV, 4)
    a = np.arange(6) / 6 * TAU + 0.35
    at = lambda j: np.stack([np.sin(a), np.cos(a)], 1) * (5.0 - 0.5 * j / n)
    loft(s, at, 4.0, n, fh)
    y1 = 4.0 + n * fh
    T, B = at(n), at(0)
    ht = [y1 + 5.2 + 4.8 * math.sin(q + 0.9) for q in a]
    peak = np.array([1.2, y1 + 13.5, 0.8])
    for i in range(6):
        j = (i + 1) % 6
        p, q = T[i], T[j]
        s.quad((p[0], y1, p[1]), (q[0], y1, q[1]), (q[0], ht[j], q[1]), (p[0], ht[i], p[1]), Tone(_mix(AME, 0xffffff, 0.3 + 0.2 * (i % 2)), "clean", 0.12, 0.05, g=0.15))
        s.quad((p[0], ht[i], p[1]), (q[0], ht[j], q[1]), peak, peak, Tone(_mix(AME, 0xffffff, 0.5 + 0.2 * (i % 2)), "clean", 0.12, 0.05, g=0.25))
        s.rod([(B[i][0], 4.0, B[i][1]), (p[0], y1, p[1]), (p[0], ht[i], p[1])], 0.24, Tone(0xe6d2ff, "clean", 0.3, g=0.6), seg=(6, 4, 3)[s.q])
        s.rod([(p[0], ht[i], p[1]), tuple(peak)], 0.2, Tone(0xe6d2ff, "clean", 0.3, g=0.6), seg=(6, 4, 3)[s.q])
    s.lay(12, 12, y1 + 13.5)


def clusterTower(s):
    """Seven crystals grown together, the tallest in the middle, floors of light behind their sides."""
    foot(s, 12, 4.0, STONEV, 4)
    fh = 3.2
    for i, (x, z, r, n, c) in enumerate(((0, 0, 3.0, 28, AQUA), (3.1, 1.0, 1.9, 21, 0x7fb0ff), (-2.9, 1.5, 1.9, 18, MINT), (0.6, 3.2, 1.8, 14, AQUA), (-1.6, -3.0, 1.8, 23, 0x7fb0ff), (2.5, -2.3, 1.7, 16, MINT))):
        a = np.arange(6) / 6 * TAU + 0.2 + i
        P = np.stack([np.sin(a) * r + x, np.cos(a) * r + z], 1)
        at = lambda j, P=P: P
        loft(s, at, 4.0, n, fh)
        y1 = 4 + n * fh
        for q in range(6):
            p0, p1 = P[q], P[(q + 1) % 6]
            top = (x + 0.3 * r, y1 + 2.3 * r, z)
            s.quad((p0[0], y1, p0[1]), (p1[0], y1, p1[1]), top, top, Tone(_mix(c, 0xffffff, 0.25 + 0.25 * (q % 2)), "clean", 0.12, 0.05, g=0.3))
            s.rod([(p0[0], 4.0, p0[1]), (p0[0], y1, p0[1])], 0.17, LIMEV, seg=(5, 4, 3)[s.q])
    s.lay(12.5, 12.5, 100)


def turnTower(s):
    """A tower of slate and gold that turns as it goes up, every third floor a ring of lit crystals."""
    n, fh = 26, 3.2
    foot(s, 11, 4.0, SLATEV, 4)
    a = np.arange(8) / 8 * TAU
    at = lambda j: np.stack([np.sin(a + j * 0.075), np.cos(a + j * 0.075)], 1) * (4.7 - 1.1 * (j / n) ** 1.6)
    loft(s, at, 4.0, n, fh)
    ribs(s, at, 4.0, n, fh, range(8), BRASSC, r=0.26, out=0.12)
    for j in range(3, n + 1, 3):
        P = at(j)
        plate(s, P * 1.12, 4 + j * fh - 0.25, 0.4, SLATEV)
        if s.q < 2:
            for q in range(8):
                shard(s, P[q][0] * 1.06, 4 + j * fh + 0.12, P[q][1] * 1.06, 1.5, 0.28, [ROSEQ, LEMON][j // 3 % 2], 0.25, math.atan2(P[q][1], P[q][0]), q, g=0.7)
    y = 4 + n * fh
    spire_roof(s, 3.7, y + 0.1, 8.0, SLATEV, k=(16, 8, 8)[s.q])
    s.lay(12, 12, y + 8.5)


def greatGeode(s):
    """The landmark: a stone as tall as a tower, cracked down the middle; between its two halves the whole inside is alight."""
    near = s.q
    for sg, tone, c in ((-1, CAVE, AME), (1, CAVE.but(c=0x8a7fa4), ROSEQ)):
        with s.at(sg * 5.4, -1.0, 0, rz=-sg * 0.17, ry=-sg * 0.34):
            H, R = 47.0, 15.5
            n, m = (30, 18, 10)[near], (24, 14, 8)[near]
            r = lambda v: R * np.sin(np.clip(0.07 + 0.93 * v, 0, 1) * math.pi) ** 0.62
            def rough(u, v):  # half of an egg, u from the front edge round the back to the other edge
                a = (u - 0.5) * math.pi
                w = 1 + (0.05 * np.sin(a * 6 + v * 9) + 0.035 * np.sin(a * 11 - v * 17)) * np.cos(a) ** 0.5
                return np.stack([sg * np.cos(a) * r(v) * w, v * H, np.sin(a) * r(v) * w * sg], -1)
            s.sheet(lambda u, v: rough(1 - u, v), n, m, tone)
            face = lambda q, x: (lambda t, e: np.stack([0 * t + x, 0.5 * H + (t - 0.5) * H * (0.985 * q), e * r(t) * q], -1))
            def strip(q0, x0, q1, x1, t):
                f, g = face(q0, x0), face(q1, x1)
                for e in (-1, 1):
                    F = lambda u, v, e=e: f(v, e) * (1 - u)[..., None] + g(v, e) * u[..., None]
                    s.sheet((lambda u, v, F=F: F(u, v)) if e * sg < 0 else (lambda u, v, F=F: F(1 - u, v)), 1, m * 2, t)
            strip(1.0, 0, 0.93, -sg * 0.5, Tone(0xe8def2, "clean", 0.4))
            strip(0.93, -sg * 0.5, 0.87, -sg * 0.1, Tone(AQUA, "clean", 0.25, g=0.5))
            strip(0.87, -sg * 0.1, 0.6, sg * 5.0, gem(_mix(c, 0x2a1060, 0.25), 0.25))
            strip(0.6, sg * 5.0, 0.0, sg * 7.0, Tone(_mix(c, 0xffffff, 0.35), "clean", 0.3, g=0.75))
            k = (30, 20, 11)[near]
            for row, (q, x, L) in enumerate(((0.84, 0.8, 4.4), (0.68, 3.4, 5.6), (0.44, 5.6, 5.0))):
                kk = (k, int(k * 0.7), int(k * 0.45))[row]
                for i in range(kk):
                    e = -1 if i % 2 else 1
                    t = 0.05 + 0.9 * (i + 0.5) / kk
                    p = face(q, sg * x)(np.array(t), e)
                    toward = np.array([-sg * 0.9, (0.5 - t) * 0.9, -e * 0.75])
                    toward /= np.linalg.norm(toward)
                    shard(s, *p, L * (0.8 + 0.4 * math.sin(i * 3.3 + row) ** 2), 0.95 - 0.1 * row, [c, _mix(c, 0xffffff, 0.4), 0xc79cff][(i + row) % 3], math.acos(toward[1]), math.atan2(toward[2], toward[0]), i, g=0.4)
    # The way in: steps, a bridge between the halves, lamps.
    for i in range(6):
        s.box(-3.0, -0.5, 9.0 + i * 1.0, 6.0, 2.9 - i * 0.45, 1.0, STONEV, n=0)
    s.box(-3.0, -0.5, -8.0, 6.0, 2.9, 17.0, STONEV, n=0)
    for i in range(5):
        for x in (-2.7, 2.7):
            shard(s, x, 2.3, 7.5 - i * 3.4, 2.2, 0.4, LEMON, g=0.9)
    for a, d, R, c in ((0.5, 19, 8, AQUA), (2.6, 20, 9, AME), (3.6, 19, 7, MINT), (5.4, 20, 7.5, ROSEQ), (1.3, 21, 5, LEMON)):
        bunch(s, math.cos(a) * d, -0.4, math.sin(a) * d * 0.8, R, 7, c, 0.5, a, g=0.35)
    s.lay(46, 36, 48)


def stoneArch(s):
    """One rib of the cavern: a natural arch of rock a hundred and fifty metres wide, stones hanging from it."""
    n, k = (40, 22, 12)[s.q], (14, 9, 6)[s.q]
    t = np.linspace(0, 1, n)
    X = np.cos(math.pi * (1 - t)) * 78
    Y = np.sin(math.pi * t) ** 0.72 * 66 - 6
    th = 7.0 + 8.5 * np.abs(2 * t - 1) ** 2.4
    s.rod(np.stack([X, Y, 3.5 * np.sin(t * 9)], 1), 1.0, CAVE.but(c=0x6d6390), seg=k, scale=list(th * (1 + 0.1 * np.sin(t * 31) + 0.07 * np.sin(t * 53 + 1))), caps=False)
    for i in range((15, 11, 7)[s.q]):
        u = 0.16 + 0.68 * (i + 0.5) / (15, 11, 7)[s.q]
        x, y = np.interp(u, t, X), np.interp(u, t, Y) - np.interp(u, t, th) * 0.7
        L = 7 + 7 * ((i * 0.618) % 1)
        s.rod([(x, y + 3, 0), (x, y - L * 0.4, 0), (x, y - L, 0)], 2.2, CAVE.but(c=0x7d72a0), seg=(8, 6, 4)[s.q], scale=[1.0, 0.55, 0.06])
    for i, (u, c) in enumerate(((0.1, AME), (0.9, AQUA), (0.24, ROSEQ), (0.78, AME))):
        x, y = np.interp(u, t, X), np.interp(u, t, Y)
        bunch(s, x * 0.97, y + 4, 5.0, 12, 6, c, 0.7, i, g=0.35)
    s.lay(180, 34, 72)


NEAR = [stoneHouse, geodeHouse, cutterShop, winchHouse, lanternInn, prismHouse, mossHouse]
BLOCKS = [combFlats, slateFlats, geodeHall, shardTower, clusterTower, turnTower, greatGeode, stoneArch]
