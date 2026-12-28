"""
The jungle treehouse town (phase 41): houses up in living trees, round huts with leaf roofs, decks and winding stairs,
rope bridges from one to the next, woven pods that hang. Grown: towers like trunks and buds with gardens in their crowns.
Nothing here is a copy of a real building or of anything in a film or a game.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from roofs import _dimmed, _mix
from green import crown

BARKJ = Tone(0x7d6450, "bark", 0.95)
BARKD = Tone(0x5e4a3c, "bark", 0.95)
PLANKJ = Tone(0xc08a54, "planks", 0.78)
PLANKL = Tone(0xdcae74, "planks", 0.75)
WEAVEJ = Tone(0xe2c083, "weave", 0.95)
POLEJ = Tone(0x8a6238, "wood", 0.85)
LEAFTH = Tone(0x9a9a4c, "weave", 0.95)
STRAW = Tone(0xd8b468, "weave", 0.95)
ROPEJ = Tone(0xd9bf8a, "canvas", 0.95)
PAINTW = Tone(0xffffff, "planks", 1.0)
TEAL, CORAL, SUN, PLUM = 0x1f9a8c, 0xf0704a, 0xf6c23a, 0x8a4a9a
JUNGLE = (0x1c5a2c, 0x3a8f3a, 0x8fcc50)
DEEP = (0x174a2c, 0x2c7a3c, 0x66b04a)


def giant(s, x, z, r, top, seed=0.0, roots=6, lean=0.5, tone=BARKJ):
    """The trunk a house is built round: buttress roots at its foot, a long uneven bole."""
    seg_ = (16, 9, 6)[s.q]
    p = [(x, -0.1, z), (x + 0.15, top * 0.3, z), (x - 0.1, top * 0.65, z + 0.1), (x + lean, top, z)]
    s.rod(p, r, tone, seg=seg_, scale=[1.12, 0.95, 0.82, 0.5])
    for i in range((roots, roots, 4)[s.q]):
        a = i / (roots if s.q < 2 else 4) * TAU + seed
        c, q = math.cos(a), math.sin(a)
        H, L = r * (2.4 + 0.5 * math.sin(i * 2.3)), r * (2.3 + 0.4 * math.sin(i * 1.7))
        t = r * 0.16
        m = (5, 3, 2)[s.q]
        k = np.linspace(0, 1, m + 1)
        X, Y = r * 0.7 + (L - r * 0.7) * k, H * (1 - k) ** 2.0 + 0.02
        for sg in (-1, 1):
            for j in range(m):
                A = lambda d, y, e: (x + c * d - q * e * sg, y, z + q * d + c * e * sg)
                P = [A(X[j], -0.1, t * 1.9), A(X[j + 1], -0.1, t * 1.9 * (1 - k[j + 1] * 0.6)), A(X[j + 1], Y[j + 1], t * 0.5), A(X[j], Y[j], t * 0.5)]
                s.quad(*(P if sg > 0 else P[::-1]), tone)
        s.rod([(x + c * X[j], Y[j] + 0.01, z + q * X[j]) for j in range(m + 1)], t * 0.75, tone, seg=(5, 3, 3)[s.q])
    return p[-1]


def boughs(s, top, spread, n, r, hue=JUNGLE, size=0.62, up=1.6, thick=0.3, seed=0.0, sy=0.66, dense=1.0):
    """The crown over a treehouse: arms out from the trunk's top, a cloud of leaves on each."""
    ends = []
    n = (n, n, max(4, n - 2))[s.q]
    for i in range(n):
        a = i * 2.39996 + seed
        q = spread * math.sqrt((i + 0.35) / n)
        p = np.array([top[0] + math.cos(a) * q, top[1] + up * (1.15 - (q / spread) ** 1.7) + 0.35 * math.sin(i * 1.9), top[2] + math.sin(a) * q])
        ends.append((p, r * (0.86 + 0.26 * math.sin(i * 2.1 + 1))))
        if s.q < 2:
            b = np.array(top) - (0, 0.9 + 0.12 * i, 0)
            s.rod([b, b + (p - b) * 0.5 + (0, 0.35, 0), p - (0, 0.3, 0)], thick, BARKJ, seg=(7, 4)[s.q], scale=[1, 0.6, 0.25])
    crown(s.m, s.q, ends, hue, (size, size * 0.95, 1)[s.q], (0.62 * dense, 0.95 * dense, 1)[s.q], sy)


def ringdeck(s, r0, r1, y, x=0.0, z=0.0, tone=PLANKJ, rail=True, door=0.0, gapw=0.5, props=True, k=None, posts=ROPEJ):
    """A round deck of boards: arms under it to the trunk, a rope rail left open where the stairs come up (angle door)."""
    k = k or (22, 12, 8)[s.q]
    P = lambda a, r, yy: (x + math.sin(a) * r, yy, z + math.cos(a) * r)
    for i in range(k):
        a0, a1 = i / k * TAU, (i + 1) / k * TAU
        t = tone if i % 2 else tone.but(c=_mix(tone.c, 0xffffff, 0.12))
        s.quad(P(a0, r1, y), P(a1, r1, y), P(a1, r0, y), P(a0, r0, y), t)
        s.quad(P(a0, r1, y - 0.22), P(a1, r1, y - 0.22), P(a1, r1, y), P(a0, r1, y), BARKD)
        if s.q < 2:
            s.quad(P(a1, r1, y - 0.2), P(a0, r1, y - 0.2), P(a0, r0, y - 0.2), P(a1, r0, y - 0.2), BARKD)
        m = ((a0 + a1) / 2 - door + math.pi) % TAU - math.pi
        if rail and s.q < 2:
            s.rod([P(a0, r1 - 0.1, y - 0.1), P(a0, r1 - 0.1, y + 0.95)], 0.055, POLEJ, seg=(5, 3)[s.q])
            if abs(m) > gapw:
                for h in (0.5, 0.92):
                    s.rod([P(a0, r1 - 0.1, y + h), P((a0 + a1) / 2, r1 - 0.12, y + h - 0.07), P(a1, r1 - 0.1, y + h)], 0.03, posts, seg=3, caps=False)
        if props and s.q < 2 and i % 3 == 0:
            s.rod([P(a0, r0 * 0.95, y - min(2.2, y * 0.6)), P(a0, r1 * 0.86, y - 0.2)], 0.11, POLEJ, seg=(6, 4)[s.q])


def winding(s, r, y1, a0=0.0, turns=0.8, x=0.0, z=0.0, w=1.0, y0=0.0, tone=PLANKL):
    """Steps set into the trunk, going round it up to y1 (which they reach at angle a0)."""
    n = max(4, int((y1 - y0) / 0.32))
    n = (n, n, max(4, n // 3))[s.q]
    pts = []
    for i in range(n):
        k = (i + 1) / (n + 0.0)
        a = a0 - (1 - k) * turns * TAU
        y = y0 + (y1 - y0) * k
        with s.at(x + math.sin(a) * (r + w / 2 - 0.1), y - 0.1, z + math.cos(a) * (r + w / 2 - 0.1), ry=a):
            s.box(-0.2, 0, -w / 2, 0.42 if s.q < 2 else 1.0, 0.1, w, tone, n=0)
        pts.append((x + math.sin(a) * (r + w - 0.12), y + 0.85, z + math.cos(a) * (r + w - 0.12)))
        if s.q == 0 and i % 3 == 0:
            s.rod([(pts[-1][0], y, pts[-1][2]), pts[-1]], 0.035, POLEJ, seg=4)
    if s.q < 2:
        s.rod(pts, 0.035, ROPEJ, seg=3, caps=False)


def glowpod(s, x, y, z, r=0.24, c=0xffc864):
    """A gourd with a light in it, on a string."""
    if s.q == 2:
        return
    s.rod([(x, y + r * 1.0, z), (x, y + r * 3.2, z)], 0.02, ROPEJ, seg=3, caps=False)
    s.ball(x, y, z, r, Tone(c, "clean", 0.4, g=1.0), sy=1.15, seg=(9, 6)[s.q], rings=(7, 4)[s.q])
    s.cyl(x, y + r * 0.95, z, r * 0.35, r * 0.35, POLEJ, top=r * 0.15, seg=(6, 4)[s.q], n=0)


W = lambda x, y, w=0.9, h=1.1, kind="round", **k: win(x, y, w, h, kind, tone=PLANKL, trim=PLANKL, **k)
D = lambda x, y, w=1.1, h=2.1, c=TEAL, **k: door(x, y, w, h, "round", tone=Tone(c, "planks", 0.6), trim=PLANKL, **k)


def trunkHut(s):
    """A round hut built about a living trunk: its deck, its cone of leaves, steps winding up, the tree's crown above it."""
    y = 4.6
    top = giant(s, 0, 0, 1.15, 13.2, 0.4)
    ringdeck(s, 1.0, 4.3, y, door=0.75)
    winding(s, 1.05, y, 0.75, 0.72)
    drum(s, 3.05, y, y + 2.7, WEAVEJ.but(c=0xffffff), [D(0, y + 0.03), W(2.6, y + 0.95), W(-2.6, y + 0.95), W(5.2, y + 0.95), W(-5.2, y + 0.95)], deep=0.16, trim=PLANKL)
    cone(s, 4.2, y + 2.55, 2.9, LEAFTH, 5)
    boughs(s, top, 3.9, 8, 2.0, seed=0.5)
    for a in (0.45, -0.5, 2.2):
        glowpod(s, math.sin(a) * 3.95, y + 1.75, math.cos(a) * 3.95)
    s.lay(9.4, 9.4, 16)


def twinHuts(s):
    """Two small huts on two trees, one higher than the other, a rope bridge between them."""
    for x, y, c, h, sd in ((-3.9, 3.4, CORAL, 10.6, 0.2), (3.9, 5.2, SUN, 12.4, 1.1)):
        top = giant(s, x, -0.4, 0.85, h, sd, lean=0.3 if x > 0 else -0.3)
        ringdeck(s, 0.8, 3.0, y, x, -0.4, door=(math.pi / 2 if x < 0 else -math.pi / 2), gapw=0.42)
        with s.at(x, 0, -0.4):
            drum(s, 2.1, y, y + 2.3, WEAVEJ.but(c=0xffffff), [D(0, y + 0.03, 0.95, 1.85, c), W(3.0, y + 0.8, 0.7, 0.8), W(-3.0, y + 0.8, 0.7, 0.8)], deep=0.14, trim=PLANKL)
            cone(s, 3.0, y + 2.15, 2.3, STRAW if x < 0 else LEAFTH, 4)
            boughs(s, (top[0] - x, top[1], 0), 2.9, 6, 1.65, JUNGLE if x < 0 else DEEP, seed=sd)
            if x < 0:
                winding(s, 0.8, y, -0.6, 0.66, w=0.9)
    n = (15, 7, 4)[s.q]
    f = lambda k, z=0.0, up=0.0: (-1.0 + 2.0 * k, 3.4 + 1.8 * k - 0.75 * math.sin(k * math.pi) + up, -0.4 + z)
    for i in range(n):
        a = f((i + 0.5) / n)
        s.box(a[0] - 0.8 / n, a[1] - 0.05, a[2] - 0.5, 1.6 / n, 0.07, 1.0, PLANKL, n=0)
    for z in (-0.5, 0.5):
        for up in (0.0, 0.9):
            s.rod([f(k, z, up) for k in np.linspace(0, 1, (8, 5, 3)[s.q])], 0.035, ROPEJ, seg=3, caps=False)
    glowpod(s, -2.0, 5.0, 1.6)
    glowpod(s, 5.8, 6.7, 1.6)
    s.lay(14.2, 7.6, 15)


def rootHouse(s):
    """A house in the foot of a great tree: a round door between two roots, small round windows, smoke hole, moss on top."""
    r = 3.0
    k = (20, 12, 8)[s.q]
    prof = [(3.7, 0), (3.2, 0.8), (3.0, 2.2), (2.9, 3.6), (2.3, 5.2), (1.7, 7.0), (1.45, 9.4), (1.1, 12.6)]
    v = np.array(prof)
    s.lathe(None, BARKJ, smooth=v, seg=k, bump=(lambda y, a: 0.2 * np.sin(a * 7) * np.clip(1.2 - y / 7, 0.15, 1)) if s.q < 2 else None)
    for i in range((7, 7, 4)[s.q]):  # roots between which you walk in
        a = 0.62 + i * (TAU - 1.24) / ((7, 7, 4)[s.q] - 1)
        c, q = math.sin(a), math.cos(a)
        s.rod([(c * 2.5, 3.4, q * 2.5), (c * 3.5, 1.5, q * 3.5), (c * 4.5, 0.45, q * 4.5), (c * 5.5, -0.15, q * 5.5)], 0.62, BARKJ, seg=(8, 5, 4)[s.q], scale=[0.7, 1.0, 0.75, 0.3])
    with s.at(0, 0, 3.32):
        s.box(-1.1, 0, -0.75, 2.2, 0.16, 1.7, PLANKL, n=0)
        o = shape(0, 0.16, 1.5, 2.25, "round", s.q)
        s.m.slab([(p[0] * 1.22, 0.02 + p[1] * 1.08) for p in o], -0.55, 0.62, PLANKL, b=0.03, r=0.0, n=1, bn=1)
        s.m.slab(o, 0.02, 0.12, Tone(CORAL, "planks", 0.6), b=0.02, r=0.0, n=1, bn=1)
        s.ball(0.45, 1.2, 0.18, 0.08, BRASSY, seg=6, rings=4)
        if s.q < 2:
            s.pane(0, 1.55, 0.5, 0.45, 0.16, "room")
    for a, y in ((-0.75, 2.6), (0.75, 2.7), (0.1, 4.55), (2.2, 2.5), (-2.2, 2.6)):
        R = float(np.interp(y, v[:, 1], v[:, 0])) + 0.12
        with s.at(math.sin(a) * R, y, math.cos(a) * R, ry=a, rx=-0.1):
            if s.q < 2:
                with s.at(0, 0, 0, rx=math.pi / 2):
                    s.torus(0, 0, 0, 0.5, 0.11, PLANKL, seg=(16, 9)[s.q], tube=(6, 4)[s.q])
            m = (12, 8, 5)[s.q]
            t = np.arange(m) / m * TAU
            V = np.concatenate([[[0, 0, 0.03]], np.stack([np.cos(t) * 0.45, np.sin(t) * 0.45, 0 * t + 0.03], 1)])
            s.add(V, np.tile([0, 0, 1.0], (m + 1, 1)), V[:, :2] * 0.5 + 0.5, np.array([[0, 1 + i, 1 + (i + 1) % m] for i in range(m)]), Tone(0xffd890, "clean", 0.3, g=0.55))
    ringdeck(s, 1.7, 3.6, 7.0, door=math.pi, gapw=0.0)
    boughs(s, (0, 12.4, 0), 4.6, 9, 2.15, DEEP, seed=1.7, up=1.9, thick=0.45)
    if s.q < 2:
        crown(s.m, s.q, [((2.2, 0.35, 4.4), 0.5), ((-2.4, 0.3, 4.3), 0.45)], (0x2c7a3c, 0x4fa04a, 0xa8dc68), 0.2, 3.0, 0.7)
    glowpod(s, 1.35, 2.3, 4.0)
    glowpod(s, -1.35, 2.3, 4.0)
    s.lay(11, 11, 16.6)


def bowed(s, w, d, y, h, rise, tone=LEAFTH, over=0.9):
    saddle(s, d, w, y, h, rise=rise, jut=1.1, over=over, tone=tone, ry=math.pi / 2, gable=WEAVEJ)


def stiltLodge(s):
    """The long lodge: high on poles among thin trees, a roof bowed like a leaf, hammocks in the shade under it."""
    w, d, y = 11.0, 5.2, 3.3
    for x in np.linspace(-w / 2 + 0.4, w / 2 - 0.4, 5):
        for z in (-d / 2 + 0.2, d / 2 + 0.9):
            s.rod([(x + 0.15 * math.sin(x * 3), 0, z), (x, y, z), (x, y + (2.6 if z < 0 else 0.95), z)], 0.15, POLEJ, seg=(7, 4, 3)[s.q])
    deck(s, -w / 2 - 0.2, -d / 2 - 0.2, w / 2 + 0.2, d / 2 + 1.2, y, PLANKJ)
    storey(s, w - 0.6, d, y, y + 2.6, WEAVEJ.but(c=0xffffff), {"f": [D(-2.4, y + 0.03, c=PLUM), W(-4.2, y + 0.8, 1.0, 1.2), W(0, y + 0.8, 1.0, 1.2), W(2.0, y + 0.8, 1.0, 1.2), W(4.0, y + 0.8, 1.0, 1.2)], "r": [W(0, y + 0.8)], "l": [W(0, y + 0.8)], "b": [W(-3, y + 0.8), W(3, y + 0.8)]}, deep=0.16, trim=PLANKL)
    bowed(s, w - 0.4, d + 0.6, y + 2.5, 2.7, 1.3)
    if s.q < 2:
        for a, b in zip(np.linspace(-w / 2, w / 2, 9), np.linspace(-w / 2, w / 2, 9)[1:]):
            if abs((a + b) / 2) > 0.9:
                for h in (0.5, 0.92):
                    s.rod([(a, y + h, d / 2 + 1.1), ((a + b) / 2, y + h - 0.06, d / 2 + 1.1), (b, y + h, d / 2 + 1.1)], 0.03, ROPEJ, seg=3, caps=False)
            s.rod([(a, y, d / 2 + 1.1), (a, y + 0.95, d / 2 + 1.1)], 0.05, POLEJ, seg=(5, 3)[s.q])
    n = (10, 10, 4)[s.q]
    for i in range(n):  # the stair, straight down to the street
        k = i / n
        s.box(-0.75, y * (1 - k) - 0.1 - 0.0, d / 2 + 1.15 + k * 2.2, 1.5, 0.1, 0.3 if s.q < 2 else 0.6, PLANKL, n=0)
    for x in (-0.8, 0.8):
        s.rod([(x, y - 0.1, d / 2 + 1.2), (x, 0, d / 2 + 3.5)], 0.08, POLEJ, seg=(5, 4, 3)[s.q])
    for i, x in enumerate((-3.7, 3.7)):  # hammocks
        if s.q < 2:
            f = lambda u, v: np.stack([x - 1.0 + 2.0 * u, 1.9 - 1.1 * np.sin(u * math.pi) ** 0.8 + 0.25 * (2 * v - 1) ** 2, 0.4 + (v - 0.5) * 0.9 * np.sin(u * math.pi) ** 0.6], -1)
            t = Tone([CORAL, TEAL][i], "stripe", 0.9)
            s.sheet(f, (10, 5)[s.q], (4, 2)[s.q], t)
            s.sheet(lambda u, v: f(1 - u, v), (10, 5)[s.q], (4, 2)[s.q], t)
    glowpod(s, -5.3, y + 1.8, d / 2 + 1.0)
    glowpod(s, 5.3, y + 1.8, d / 2 + 1.0)
    s.lay(12.6, 9.4, 9.6)


def ladderLoft(s):
    """A tall thin house on four leaning poles, three small floors, a basket on a rope for whatever is too heavy to carry."""
    for x in (-1, 1):
        for z in (-1, 1):
            s.rod([(x * 2.7, 0, z * 2.6), (x * 2.15, 4.2, z * 2.05), (x * 2.0, 10.0, z * 1.95)], 0.17, POLEJ, seg=(8, 5, 4)[s.q])
    for y, w, c in ((2.7, 4.6, TEAL), (5.5, 4.2, CORAL), (8.1, 3.6, SUN)):
        deck(s, -w / 2 - 0.7, -w / 2 - 0.5, w / 2 + 0.7, w / 2 + 0.9, y, PLANKJ)
        storey(s, w - 0.3, w - 0.5, y, y + 2.15, PAINTW.but(c=c), {"f": [D(-0.8, y + 0.03, 0.9, 1.75, 0xf6ead0), W(0.95, y + 0.7, 0.8, 0.9)], "r": [W(0, y + 0.7, 0.9, 0.9)], "l": [W(0, y + 0.7, 0.9, 0.9)], "b": [W(0, y + 0.7, 0.9, 0.9)]}, deep=0.14, trim=PLANKL)
        if s.q < 2:
            for a, b in (((-w / 2 - 0.65, w / 2 + 0.85), (w / 2 + 0.65, w / 2 + 0.85)), ((w / 2 + 0.65, w / 2 + 0.85), (w / 2 + 0.65, -w / 2 - 0.45)), ((-w / 2 - 0.65, w / 2 + 0.85), (-w / 2 - 0.65, -w / 2 - 0.45))):
                for h in (0.45, 0.85):
                    s.rod([(a[0], y + h, a[1]), (b[0], y + h, b[1])], 0.035, ROPEJ, seg=3, caps=False)
                s.rod([(a[0], y - 0.1, a[1]), (a[0], y + 0.9, a[1])], 0.05, POLEJ, seg=(5, 3)[s.q])
            s.rod([(w / 2 + 0.65, y - 0.1, w / 2 + 0.85), (w / 2 + 0.65, y + 0.9, w / 2 + 0.85)], 0.05, POLEJ, seg=(5, 3)[s.q])
    thatch(s, 3.6, 3.4, 10.15, 2.6, over=1.0, ridge=0.02, tone=STRAW, pw=0.85)
    n = (9, 6, 0)[s.q]
    for x in (-1.9, -1.2):
        s.rod([(x, 0, 3.7), (x, 3.5, 3.0)], 0.06, POLEJ, seg=(6, 4, 3)[s.q])
    for i in range(n):
        k = (i + 0.5) / n
        s.rod([(-1.9, 3.3 * k, 3.7 - 0.66 * k), (-1.2, 3.3 * k, 3.7 - 0.66 * k)], 0.045, POLEJ, seg=(5, 3)[s.q])
    s.rod([(1.4, 9.9, 1.6), (2.6, 10.4, 3.6)], 0.09, POLEJ, seg=(6, 4, 3)[s.q])
    s.rod([(2.6, 10.4, 3.6), (2.6, 1.9, 3.6)], 0.03, ROPEJ, seg=3)
    s.cyl(2.6, 1.0, 3.6, 0.42, 0.75, STRAW, top=0.55, seg=(12, 8, 5)[s.q], n=0)
    if s.q < 2:
        for i in range(5):
            s.ball(2.6 + 0.24 * math.cos(i * 1.3), 1.78, 3.6 + 0.24 * math.sin(i * 1.3), 0.19, Tone([0xf6a02c, 0xe04f3c, 0x9cc83c][i % 3], "clean", 0.5), seg=6, rings=4)
    glowpod(s, -2.4, 4.3, 3.1)
    s.lay(7.6, 8.4, 13.2)


def podHouse(s):
    """Three woven pods, like great baskets, hung from a bough between two trees; a deck below, ladders of rope."""
    tops = [giant(s, x, -1.2, 0.75, 8.8, x, roots=5, lean=-0.25 * x / 4.4) for x in (-4.4, 4.4)]
    s.rod([(-4.6, 7.4, -1.2), (-2, 8.05, -0.2), (2, 8.05, -0.2), (4.6, 7.4, -1.2)], 0.36, BARKJ, seg=(9, 6, 4)[s.q])
    k = (20, 12, 8)[s.q]
    for x, y, R, c in ((-2.5, 3.6, 1.25, SUN), (0, 2.9, 1.45, CORAL), (2.5, 3.8, 1.2, TEAL)):
        t = np.linspace(0, 1, (12, 7, 5)[s.q])
        prof = np.stack([np.maximum(0.03, R * np.sin(t * math.pi) ** 0.62 * (1 - 0.22 * t)), y - R * 1.15 + t * R * 2.7], 1)
        with s.at(x, 0, -0.2):
            s.lathe(None, WEAVEJ, smooth=prof, seg=k)
            if s.q < 2:
                for j in (3, 5, 7, 9) if s.q == 0 else (2, 4):
                    s.torus(0, prof[j][1], 0, prof[j][0] + 0.02, 0.06, Tone(c, "canvas", 0.9), seg=k, tube=4)
            s.rod([(0, y + R * 1.5, 0), (0, 8.0, 0)], 0.07, ROPEJ, seg=(5, 3, 3)[s.q])
            o = shape(0, y - 0.55, 1.05, 1.5, "round", s.q)
            s.m.slab(o, R * 0.9, 0.16, Tone(0xffd890, "clean", 0.4, g=0.5), b=0.02, r=0.0, n=1, bn=1)
            if s.q < 2:
                pts = [(p[0] * 1.06, p[1] + (p[1] - y) * 0.06, R * 0.9 + 0.12) for p in o]
                s.rod(pts, 0.08, PLANKL, seg=4, closed=True)
                for q in (-0.28, 0.28):
                    s.rod([(q, y - 0.6, R * 1.02), (q, 1.0, R * 1.02)], 0.03, ROPEJ, seg=3)
                for i in range(int((y - 1.6) / 0.36)):
                    s.rod([(-0.28, 1.2 + i * 0.36, R * 1.02), (0.28, 1.2 + i * 0.36, R * 1.02)], 0.04, POLEJ, seg=4)
    deck(s, -4.0, -2.0, 4.0, 2.6, 0.55, PLANKJ)
    for x in (-3.7, 0, 3.7):
        for z in (-1.7, 2.3):
            s.rod([(x, 0, z), (x, 0.5, z)], 0.16, POLEJ, seg=(7, 4, 3)[s.q])
    s.box(-0.9, 0, 2.6, 1.8, 0.28, 0.5, PLANKL, n=0)
    for i, x in enumerate((-4.4, 4.4)):
        with s.at(x, 0, -1.2):
            boughs(s, (tops[i][0] - x, 8.8, 0), 3.0, 6, 1.75, DEEP if i else JUNGLE, seed=i * 1.3)
    s.lay(13.6, 8, 12)


def leafMarket(s):
    """The market: a round platform with stalls under one great leaf-shaped roof on a bent trunk, awnings in colours."""
    s.cyl(0, 0, 0, 4.7, 0.5, PLANKJ, seg=(22, 13, 9)[s.q], n=0)
    s.cyl(0, 0.5, 0, 4.5, 0.05, PLANKL, seg=(22, 13, 9)[s.q], n=0)
    giant(s, 0, -2.8, 0.8, 6.8, 0.8, roots=5, lean=-0.1)
    n = (9, 5, 4)[s.q]
    m = (15, 9, 5)[s.q]

    def leaf_(u, v):  # a leaf with a raised spine, its tip hanging over the street
        t = u * 2 - 1
        half = 5.2 * np.sin(np.clip(v * 0.94 + 0.05, 0, 1) * math.pi) ** 0.7
        return np.stack([t * half, 6.7 - 0.5 * np.abs(t) ** 1.5 - 2.0 * v ** 2.6 - 0.6 * (1 - v) ** 3 + 0.12 * np.abs(np.sin(v * 24)) * np.abs(t), -4.6 + 11.0 * v], -1)
    g = Tone(0x6aae3c, "leafvein", 0.7)
    s.sheet(lambda u, v: leaf_(1 - u, v), m, n * 2, g)
    s.sheet(lambda u, v: leaf_(u, v) - np.stack([0 * u, 0 * u + 0.1, 0 * u], -1), m, n * 2, Tone(0x8fbf52, "leafvein", 0.8))
    vv = np.linspace(0, 1, (10, 6, 4)[s.q])
    s.rod(leaf_(0 * vv + 0.5, vv) + (0, 0.06, 0), 0.14, Tone(0xb8d86a, "bark", 0.8), seg=(6, 4, 3)[s.q], scale=list(1.3 - 0.9 * vv))
    for x in (-3.4, 3.4):
        s.rod([(x, 0.5, 1.6), (x * 0.96, 5.0, 1.4), (x * 0.86, 6.2, 1.0)], 0.12, POLEJ, seg=(6, 4, 3)[s.q])
    for i, (a, c) in enumerate(((-0.95, CORAL), (0.0, SUN), (0.95, TEAL))):
        with s.at(math.sin(a) * 2.6, 0.5, math.cos(a) * 2.4 - 0.4, ry=a):
            s.box(-1.05, 0, -0.45, 2.1, 0.85, 0.9, WEAVEJ, n=0)
            s.box(-1.15, 0.85, -0.55, 2.3, 0.1, 1.1, PLANKL, n=0)
            s.quad((-1.15, 0.25, 0.57), (1.15, 0.25, 0.57), (1.15, 0.86, 0.57), (-1.15, 0.86, 0.57), Tone(c, "stripe", 0.9))
            if s.q < 2:
                for q in range(12 if s.q == 0 else 6):
                    s.ball(-0.9 + (q % 6) * 0.36, 1.08, -0.2 + 0.4 * (q // 6), 0.17, Tone([0xf6a02c, 0xe04f3c, 0x9cc83c, 0xf6d23a, 0x9a4aa0][(q + i) % 5], "clean", 0.5), seg=6, rings=4)
    for i in range(2):
        s.box(-1.2, 0, 4.5 + i * 0.4, 2.4, 0.4 - 0.18 * i, 0.4, PLANKL, n=0)
    for x in (-2.4, 0, 2.4):
        glowpod(s, x, 4.5, 2.6)
    s.lay(11, 12, 7.2)


def drumHouse(s):
    """The music house: open all round, a high pointed roof, three great drums on its floor."""
    k = (20, 12, 8)[s.q]
    s.cyl(0, 0, 0, 4.1, 0.8, BARKD, seg=k, n=0)
    s.cyl(0, 0.8, 0, 4.3, 0.12, PLANKL, seg=k, n=0)
    for i in range(8):
        a = (i + 0.5) / 8 * TAU
        c, q = math.sin(a), math.cos(a)
        s.rod([(c * 3.8, 0.8, q * 3.8), (c * 3.95, 2.5, q * 3.95), (c * 3.5, 4.1, q * 3.5)], 0.15, POLEJ, seg=(7, 4, 3)[s.q])
        if s.q < 2:
            for t, y in ((CORAL, 1.5), (TEAL, 1.8), (SUN, 2.1)):
                s.torus(c * 3.9, y, q * 3.9, 0.17, 0.06, Tone(t, "clean", 0.6), seg=(9, 5)[s.q], tube=4)
    cone(s, 5.0, 3.75, 5.2, LEAFTH, 7, pw=1.25)
    for x, z, r, h, c in ((-1.4, 0.7, 0.75, 1.2, CORAL), (1.3, 0.9, 0.62, 1.5, SUN), (0, -0.9, 0.95, 1.05, TEAL)):
        s.cyl(x, 0.92, z, r * 0.78, h, Tone(c, "planks", 0.6), top=r, seg=(16, 9, 6)[s.q], n=0)
        s.cyl(x, 0.92 + h, z, r * 1.04, 0.09, Tone(0xf6ead0, "canvas", 0.8), seg=(16, 9, 6)[s.q], n=0)
    for i in range(2):
        s.box(-1.1, 0, 4.0 + i * 0.42, 2.2, 0.6 - 0.28 * i, 0.44, PLANKL, n=0)
    for a in (0.55, -0.55, 2.0, -2.0):
        glowpod(s, math.sin(a) * 3.2, 3.0, math.cos(a) * 3.2)
    s.lay(10.4, 10.4, 9.2)


# ---------- The grown city ----------

def planted(s, w, d, y, x=0.0, z=0.0, n=7, seed=0):
    """Green hanging over an edge of a terrace."""
    if s.q == 2:
        s.box(x - w / 2, y - 0.4, z + d / 2 - 0.3, w, 0.8, 0.6, LEAFY.but(c=0x3f8f3c), n=0)
        return
    for i in range(n):
        X = x - w / 2 + (i + 0.5) * w / n
        s.ball(X, y + 0.1 - 0.12 * (i % 2), z + d / 2 - 0.1, w / n * 0.62, LEAFY.but(c=[0x2f7f38, 0x4f9f40, 0x7fc04c, 0xe85a7a][(i * 3 + seed) % 4]), sy=0.9 + 0.35 * (i % 2), seg=(7, 5)[s.q], rings=(5, 4)[s.q])


def vineFlats(s):
    """Flats like shelves in a tree: timber floors that step in and out, every edge green, big shaded windows."""
    n, w, d = 4, 14.6, 9.6
    for j in range(n):
        y = 0.6 + j * 3.3
        dx, dz = [0, 0.8, -0.8, 0.5][j], [0, -0.5, 0.2, -0.7][j]
        W_ = w - 1.6
        s.box(dx - W_ / 2, y, dz - d / 2 + 0.4, W_, 3.05, d - 1.6, PLANKJ.but(c=[0xb8824c, 0xd2a066, 0xb8824c, 0xd2a066][j]), n=0, skip="yY")
        for ry, D_ in ((0, d / 2 - 1.2), (math.pi, d / 2 - 0.4)):
            with s.at(dx, 0, dz, ry=ry):
                for i in range(5):
                    s.pane(-W_ / 2 + (i + 0.5) * W_ / 5, y + 0.3, W_ / 5 - 0.6, 2.35, D_ + 0.03, "room" if j else "shop")
                    if s.q < 2:
                        s.box(-W_ / 2 + i * W_ / 5 - 0.12, y, D_, 0.24, 3.05, 0.22, POLEJ, n=0)
        for q in (-1, 1):
            with s.at(dx, 0, dz - 0.4, ry=q * math.pi / 2):
                s.pane(0, y + 0.7, 1.8, 1.6, W_ / 2 + 0.03, "room")
        s.box(dx - w / 2, y + 3.05, dz - d / 2, w, 0.26, d, PLANKL, n=0)
        planted(s, w, d, y + 3.4, dx, dz, 8, j)
        with s.at(dx, 0, dz, ry=math.pi):
            planted(s, w, d, y + 3.4, 0, 0, 8, j + 2)
    s.box(-w / 2 + 0.4, 0, -d / 2 + 0.3, w - 0.8, 0.6, d - 0.6, BARKD, n=0, skip="y")
    y = 0.6 + n * 3.3
    if s.q < 2:
        crown(s.m, s.q, [((-3.4, y + 1.6, -0.8), 1.5), ((2.8, y + 1.9, -1.2), 1.7)], JUNGLE, 0.5, 0.9, 0.8)
        for x, z in ((-3.4, -0.8), (2.8, -1.2)):
            s.rod([(x, y, z), (x, y + 1.4, z)], 0.16, BARKJ, seg=5)
    s.lay(16, 11, y + 3.4)


def nestFlats(s):
    """Three fat woven drums of flats grown together, their floors marked by rings of timber, gardens on their heads."""
    for x, z, r, n, sd in ((-4.4, 0.4, 3.7, 4, 0), (3.6, -0.8, 4.2, 5, 3), (-0.4, 2.4, 3.0, 3, 5)):
        k = (16, 12, 8)[s.q]
        at = lambda j: ring(k, r * (1 + 0.06 * math.sin(j * 1.9 + sd)), turn=0.1) + (x, z)
        loft(s, at, 0.5, n, 3.2, WEAVEJ.but(c=[0xf2dcae, 0xe8c890, 0xf6e6c0][sd % 3], layer="facade"), r0=sd)
        for j in range(n + 1):
            plate(s, at(j), 0.5 + j * 3.2 - 0.18, 0.4, PLANKJ, 0.35)
            if s.q < 2 and j:
                for i in range(0, k, 2):
                    p = at(j)[(i + j) % k]
                    v = p - (x, z)
                    p = (x, z) + v * (1 + 0.28 / r)
                    s.ball(float(p[0]), 0.5 + j * 3.2 + 0.22, float(p[1]), 0.42, LEAFY.but(c=[0x2f7f38, 0x5fae44, 0xf08ab0][(i // 2 + j) % 3]), sy=0.85, seg=(6, 5)[s.q], rings=4)
        s.box(x - r * 0.8, 0, z - r * 0.8, r * 1.6, 0.5, r * 1.6, BARKD, n=0, skip="y")
        cone(s, r * 0.72, 0.5 + n * 3.2 + 0.2, 2.2, LEAFTH, 3, x=x, z=z)
    s.lay(16, 11, 19)


def canopyHall(s):
    """The hall: a wood of eight timber trees whose arms carry one roof of leaves, glass between them."""
    L, d = 26.0, 14.0
    s.box(-L / 2 - 0.6, 0, -d / 2 - 0.6, L + 1.2, 0.6, d + 1.2, BARKD, b=0.06, n=n_(s), skip="y")
    s.box(-L / 2 + 1, 0.6, -d / 2 + 1, L - 2, 7.0, d - 2, CURTAIN.but(c=0xb8dcc0), n=0, skip="yY") if s.q == 2 else None
    if s.q < 2:
        for ry, WW, D_ in ((0, L - 2, d / 2 - 1), (math.pi, L - 2, d / 2 - 1), (math.pi / 2, d - 2, L / 2 - 1), (-math.pi / 2, d - 2, L / 2 - 1)):
            with s.at(0, 0, 0, ry=ry):
                m = int(WW / 3)
                for i in range(m):
                    s.pane(-WW / 2 + (i + 0.5) * WW / m, 0.6, WW / m - 0.16, 6.9, D_, "shop" if i % 2 else "room")
    for i in range(4):
        x = -L / 2 + 3.4 + i * 6.4
        for z in (-d / 2 + 1.4, d / 2 - 1.4):
            s.rod([(x, 0.6, z), (x, 5.0, z)], 0.42, BARKJ, seg=(9, 6, 4)[s.q], scale=[1.25, 0.85])
            for q in range((6, 4, 3)[s.q]):
                a = q / (6, 4, 3)[s.q] * TAU + 0.3
                s.rod([(x, 4.6, z), (x + math.cos(a) * 1.3, 6.6, z + math.sin(a) * 1.3), (x + math.cos(a) * 2.7, 8.4, z + math.sin(a) * 2.2)], 0.2, BARKJ, seg=(5, 4, 3)[s.q], scale=[1, 0.7, 0.4])
    m, n = (28, 16, 9)[s.q], (14, 8, 5)[s.q]
    roof_ = lambda u, v: np.stack([(u - 0.5) * (L + 4), 8.6 + 2.6 * np.sin(np.pi * v) ** 0.8 + 0.7 * np.cos(u * TAU * 4) * np.sin(np.pi * v) - 1.2 * np.abs(2 * u - 1) ** 3, (0.5 - v) * (d + 4) * (1 - 0.12 * np.abs(2 * u - 1) ** 2)], -1)
    s.sheet(roof_, m, n, Tone(0x5fa53c, "leafvein", 0.8))
    s.sheet(lambda u, v: roof_(1 - u, v) - np.stack([0 * u, 0 * u + 0.25, 0 * u], -1), m, n, PLANKL)
    for j in range(5 if s.q < 2 else 0):
        u = (j + 0.5) / 5
        vv = np.linspace(0, 1, 9)
        s.rod(roof_(0 * vv + u, vv) + (0, 0.06, 0), 0.16, Tone(0xb8d86a, "bark", 0.8), seg=(5, 3)[s.q])
    s.box(-1.8, 0.6, d / 2 - 1.05, 3.6, 3.6, 0.2, Tone(CORAL, "planks", 0.6), n=0)
    for i in range(3):
        s.box(-3, 0, d / 2 + 0.5 + i * 0.6, 6, 0.6 - i * 0.2, 0.6, PLANKL, n=0, skip="y")
    s.lay(30, 18.5, 12)


def trunkTower(s):
    """A tower like a trunk: ribs that twist as they climb and open at the top into arms with a garden on them."""
    n, k, fh = 24, (20, 12, 8)[s.q], 3.2
    R = lambda j: 5.2 - 1.5 * math.sin(min(1, j / n * 1.15) * math.pi * 0.62) + 1.2 * max(0, (j / n - 0.78) / 0.22) ** 2
    at = lambda j: ring(k, R(j), turn=j * 0.07)
    foot(s, 11.5, 4.0, BARKD, 4)
    loft(s, at, 4.0, n, fh)
    ribs(s, at, 4.0, n, fh, range(0, k, 2), BARKJ, r=0.36, out=0.18)
    for j in range(0, n + 1, (2, 4, 8)[s.q]):
        plate(s, at(j), 4.0 + j * fh - 0.16, 0.36, PLANKL, 0.12)
    y = 4.0 + n * fh
    plate(s, at(n), y, 0.8, BARKD, 0.8)
    ends = []
    for i in range(7):
        a = i / 7 * TAU
        p = (math.cos(a) * 5.4, y + 4.0 + 0.8 * math.sin(i * 2), math.sin(a) * 5.4)
        s.rod([(math.cos(a) * 3.0, y, math.sin(a) * 3.0), (math.cos(a) * 3.9, y + 2.0, math.sin(a) * 3.9), p], 0.34, BARKJ, seg=(6, 4, 3)[s.q], scale=[1, 0.8, 0.4])
        ends.append((np.array(p) + (0, 0.7, 0), 2.1))
    ends.append((np.array([0, y + 5.4, 0]), 2.8))
    crown(s.m, s.q, ends, JUNGLE, (0.8, 0.9, 1)[s.q], (0.3, 0.45, 1)[s.q], 0.7)
    s.lay(13, 13, y + 8)


def budTower(s):
    """A closed bud: green glass between five pale petals that fold over one another towards the tip."""
    n, k, fh = 26, (20, 10, 10)[s.q], 3.1
    R = lambda j: 0.4 + 5.0 * max(0.0, 1 - (max(0, j / n - 0.34) / 0.66) ** 2.1) ** 0.8 * (0.8 + 0.2 * min(1, j / n / 0.34))
    at = lambda j: ring(k, R(j))
    foot(s, 11, 4.0, PLANKL, 4)
    loft(s, at, 4.0, n, fh)
    m = (14, 8, 4)[s.q]
    for p in range(5):
        a0 = p / 5 * TAU
        def petal(u, v, a0=a0):
            t = v ** 0.9
            j = t * n
            r = np.array([R(q) for q in np.ravel(j)]).reshape(j.shape) + 0.55 - 0.25 * v
            w = 0.62 * np.sin(np.clip(0.18 + 0.82 * v, 0, 1) * math.pi) ** 0.7 + 0.05
            a = a0 + (u - 0.5) * 2 * w * 0.8 + 0.35 * v
            return np.stack([np.sin(a) * r, 3.6 + t * n * fh, np.cos(a) * r], -1)
        s.sheet(petal, (6, 3, 2)[s.q], m, Tone([0xd8f0b8, 0xc0e498][p % 2], "leafvein", 0.6))
        s.sheet(lambda u, v, f=petal: f(1 - u, v), (6, 3, 2)[s.q], m, Tone(0x9cc870, "leafvein", 0.7))
    s.rod([(0, 4 + n * fh - 1, 0), (0, 4 + n * fh + 5, 0)], 0.25, BRASSY, seg=(6, 4, 3)[s.q], scale=[1, 0.2])
    s.lay(12, 12, 4 + n * fh + 5)


def mossTower(s):
    """A slim tower with great round balconies like the shelves of fungus on a trunk, each one a garden."""
    n, k, fh = 22, (18, 12, 8)[s.q], 3.2
    at = lambda j: ring(k, 3.9 - 0.5 * j / n)
    foot(s, 10, 4.0, BARKD, 3)
    loft(s, at, 4.0, n, fh, tone=CURTAIN)
    for i in range(0, 11):
        j = 1 + i * 2
        a = i * 2.2
        y = 4.0 + j * fh
        r = 3.7 - 0.12 * i
        c = (math.sin(a) * 2.6, math.cos(a) * 2.6)
        P = ring((18, 11, 8)[s.q], r) + c
        plate(s, P, y - 0.5, 0.55, Tone([0xf6e2b8, 0xf0a878, 0xffd87a][i % 3], "clean", 0.7), 0.1)
        if s.q < 2:
            for q in range(0, len(P), 2 if s.q == 0 else 3):
                p = P[q]
                if math.hypot(*p) > 4.0:
                    s.ball(float(p[0]), y + 0.3, float(p[1]), 0.62, LEAFY.but(c=[0x2f7f38, 0x5fae44, 0x9ccc54][(q + i) % 3]), sy=0.8, seg=(7, 5)[s.q], rings=4)
    y = 4 + n * fh
    plate(s, at(n), y, 0.7, PLANKL, 0.3)
    s.lathe([(3.3, y + 0.7), (3.0, y + 2.6), (1.6, y + 4.4), (0.05, y + 5.0)], Tone(0x4fa03c, "leafvein", 0.7), r=0.0, n=0, seg=k)
    s.lay(13, 13, y + 5)


def greatKapok(s):
    # (Nobody comes closer to it than forty metres: its nearest size is the middle one, with more leaves.)
    q, s.q = s.q, max(1, s.q)
    _kapok(s, q)
    s.q = q


def _kapok(s, near):
    """The landmark: the oldest tree in the forest, sixty metres of it, a town wound round its trunk: a ramp that climbs in
    three turns, huts on the way, lit platforms in its arms, and a crown as wide as a field."""
    bark = BARKJ.but(c=0x8c7460)
    k = (26, 14, 9)[s.q]
    prof = np.array([(8.6, -1.5), (6.2, 1.5), (4.9, 5), (4.3, 12), (3.9, 24), (3.5, 36), (2.9, 44)])
    s.lathe(None, bark, smooth=prof, seg=k, bump=(lambda y, a: 0.4 * np.sin(a * 6) * np.clip(1.3 - y / 14, 0.12, 1)) if s.q < 2 else None)
    for i in range((9, 9, 6)[s.q]):  # the buttresses, taller than a house
        a = i / (9, 9, 6)[s.q] * TAU + 0.2
        c, q = math.cos(a), math.sin(a)
        H, L, m = 11.0 + 2.4 * math.sin(i * 2.1), 14.0 + 2.6 * math.sin(i * 1.3), (7, 4, 2)[s.q]
        t = np.linspace(0, 1, m + 1)
        X, Y = 3.4 + (L - 3.4) * t, H * (1 - t) ** 2.1
        wv = 0.7 * np.sin(t * 5 + i)
        for sg in (-1, 1):
            for j in range(m):
                A = lambda jj, y, e: (c * X[jj] - q * (e * sg + wv[jj]), y, q * X[jj] + c * (e * sg + wv[jj]))
                P = [A(j, -1.5, 0.75), A(j + 1, -1.5, 0.75 * (1 - 0.6 * t[j + 1])), A(j + 1, Y[j + 1], 0.22), A(j, Y[j], 0.22)]
                s.quad(*(P if sg > 0 else P[::-1]), bark)
        s.rod([(c * X[j] - q * wv[j], Y[j], q * X[j] + c * wv[j]) for j in range(m + 1)], 0.34, bark, seg=(6, 4, 3)[s.q])
    # The ramp.
    turns, n = 3.0, (90, 42, 18)[s.q]
    y0, y1 = 0.6, 33.0
    rr = lambda y: float(np.interp(y, prof[:, 1], prof[:, 0]))
    for i in range(n):
        f = lambda t: (t * turns * TAU, y0 + (y1 - y0) * t)
        (a0, ya), (a1, yb) = f(i / n), f((i + 1) / n)
        P = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r)
        ra, rb = rr(ya), rr(yb)
        s.quad(P(a0, ra + 2.5, ya), P(a1, rb + 2.5, yb), P(a1, rb - 0.6, yb), P(a0, ra - 0.6, ya), PLANKL)
        s.quad(P(a0, ra + 2.5, ya - 0.4), P(a1, rb + 2.5, yb - 0.4), P(a1, rb + 2.5, yb), P(a0, ra + 2.5, ya), PLANKJ)
        s.quad(P(a1, rb + 2.5, yb - 0.4), P(a0, ra + 2.5, ya - 0.4), P(a0, ra - 0.6, ya - 0.4), P(a1, rb - 0.6, yb - 0.4), BARKD)
        if s.q < 2:
            s.rod([P(a0, ra + 2.4, ya + 1.0), P(a1, rb + 2.4, yb + 1.0)], 0.06, ROPEJ, seg=3, caps=False)
            if i % 2 == 0:
                s.rod([P(a0, ra + 2.4, ya), P(a0, ra + 2.4, ya + 1.05)], 0.07, POLEJ, seg=3)
            if i % 3 == 0:
                s.rod([P(a0, ra + 0.0, ya - 2.0), P(a0, ra + 2.3, ya - 0.4)], 0.15, POLEJ, seg=(5, 3)[s.q])
            if i % (6 if s.q == 0 else 5) == 0:
                p = P(a0, ra + 2.5, ya + 1.5)
                s.ball(*p, 0.4, Tone(0xffc864, "clean", 0.4, g=1.0), seg=(8, 5)[s.q], rings=(6, 4)[s.q])
    # Huts that lean out from the trunk, each on its own deck.
    for i, (a, y, c) in enumerate(((0.5, 9.0, CORAL), (2.9, 15.0, SUN), (5.2, 20.5, TEAL), (1.5, 27.0, PLUM), (0.0, 36.5, CORAL), (3.6, 37.5, SUN))):
        r = rr(y) + 3.4
        with s.at(math.sin(a) * r, y, math.cos(a) * r, ry=a):
            s.cyl(0, -0.4, 0, 3.6, 0.4, PLANKJ, seg=(16, 9, 7)[s.q], n=0)
            for q in (-1, 0, 1):
                s.rod([(q * 0.8, -4.0, -3.2), (q * 2.2, -0.3, 1.6)], 0.2, POLEJ, seg=(6, 4, 3)[s.q])
            drum(s, 2.35, 0, 2.5, WEAVEJ.but(c=0xf6e0b0), [D(0, 0.03, 1.1, 2.0, c), W(2.8, 0.8), W(-2.8, 0.8)], deep=0.14, trim=PLANKL, k=(12, 8, 8)[s.q])
            cone(s, 3.4, 2.3, 2.8, STRAW if i % 2 else LEAFTH, 4)
    # Arms, and the crown.
    ends = []
    m = (30, 26, 13)[s.q]
    for i in range(m):
        u = (i + 0.4) / m
        a = i * 2.39996
        r = 25.0 * math.sqrt(u)
        p = np.array([math.cos(a) * r, 56.0 - 9.5 * u ** 1.5 + 1.8 * math.sin(i * 1.9), math.sin(a) * r])
        ends.append((p, 6.0 - 1.5 * u + 0.8 * math.sin(i * 2.3)))
        b = np.array([0, 38.0 + 5.0 * (1 - u), 0])
        if i % 2 == 0 or s.q == 0:
            s.rod([b, b + (p - b) * 0.5 + (0, 1.2, 0), p - (0, 1.5, 0)], 1.1, bark, seg=(7, 4, 3)[s.q], scale=[1.0, 0.55, 0.2])
    crown(s.m, min(1, s.q), ends, (0x1c5a2c, 0x3f9438, 0x9cd454), (1.75, 1.9, 2.8)[s.q], (0.062, 0.15 if near == 0 else 0.11, 0.05)[s.q], 0.56)
    if s.q < 2:  # what hangs from the arms: vines with flowers, lights
        for i in range((36, 16)[s.q]):
            a, r = i * 2.39996 + 0.3, 7 + 17 * ((i * 0.618) % 1)
            y = 50.0 - 8.0 * (r / 25) ** 2
            L = 5 + 9 * ((i * 0.37) % 1)
            s.rod([(math.cos(a) * r, y, math.sin(a) * r), (math.cos(a) * r + 0.5, y - L * 0.6, math.sin(a) * r), (math.cos(a) * r, y - L, math.sin(a) * r)], 0.09, Tone(0x4f8a3c, "bark", 0.9), seg=3)
            if i % 2 == 0:
                s.ball(math.cos(a) * r, y - L, math.sin(a) * r, 0.6, Tone([0xffc864, 0xff9a5a, 0xffe08a][i % 3], "clean", 0.4, g=1.0), seg=(8, 5)[s.q], rings=(6, 4)[s.q])
    s.lay(54, 54, 64)


NEAR = [trunkHut, twinHuts, rootHouse, stiltLodge, ladderLoft, podHouse, leafMarket, drumHouse]
BLOCKS = [vineFlats, nestFlats, canopyHall, trunkTower, budTower, mossTower, greatKapok]
