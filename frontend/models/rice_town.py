"""
The monsoon rice valley (phase 41): long houses on stout posts with great dark roofs that sweep to the ground, woven walls
in warm colours, wide eaves to sit under when it rains, barns on stilts, umbrellas. Grown: towers like stacked terraces.
Nothing here is a copy of a real building, and nothing is a place of worship.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from roofs import _dimmed, _mix
from green import crown

REDW = Tone(0x9a4630, "planks", 0.72)
HONEY = Tone(0xd39a56, "planks", 0.75)
PALEB = Tone(0xe8cf98, "planks", 0.8)
BAMB = Tone(0xc9b45e, "clean", 0.55)
MAT = Tone(0xffffff, "weave", 1.0)       # takes the copy's own colour
REED = Tone(0x8a7050, "weave", 0.96)      # an old roof of reed, brown and grey
CLAYT = Tone(0xa8543a, "slate", 0.78)
STONEF = Tone(0xa89c88, "cobble", 0.92)
MUDB = Tone(0xb9805a, "brick", 0.9)
INDIGO, CHILI, TURM, LEAFG, ROSE = 0x2f4f9a, 0xd8402f, 0xf2b52c, 0x3f8a4a, 0xe0608a
paint = lambda c: Tone(c, "planks", 0.6)

W = lambda x, y, w=1.0, h=1.15, c=INDIGO, kind="rect", **k: win(x, y, w, h, kind, tone=paint(c), trim=HONEY, **k)
D = lambda x, y, w=1.15, h=2.1, c=CHILI, **k: door(x, y, w, h, "rect", tone=paint(c), trim=HONEY, **k)


def posts(s, xs, zs, y1, r=0.17, tone=REDW, y0=0.0):
    for x in xs:
        for z in zs:
            s.rod([(x, y0, z), (x, y1, z)], r, tone, seg=(8, 5, 3)[s.q], caps=False)
            if s.q < 2:
                s.cyl(x, y0, z, r * 1.8, 0.18, STONEF, top=r * 1.4, seg=(9, 6)[s.q], n=0)


def sweep(s, w, d, y, h, over=1.6, ridge=0.62, lift=0.35, tone=REED, courses=6, x=0.0, z=0.0, ry=0.0, horns=True):
    """The valley's roof: thatch in many courses, steep at the top, flat and wide at the eaves, two poles crossed at each end."""
    thatch(s, w, d, y, h, over=over, ridge=ridge, pw=1.55, lift=lift, tone=tone, courses=courses, x=x, z=z, ry=ry)
    if horns and s.q < 2:
        with s.at(x, 0, z, ry=ry):
            c = ridge * w / 2
            for e in (-1, 1):
                for sg in (-1, 1):
                    s.rod([(e * c, y + h - 0.35, sg * 0.5), (e * (c + 0.12), y + h + 0.95, -sg * 0.62)], 0.075, HONEY, seg=(6, 4)[s.q])


def railing(s, pts, y, c=HONEY, h=0.8):
    if s.q == 2:
        return
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        L = math.hypot(bx - ax, bz - az)
        n = max(1, int(L / (0.42 if s.q == 0 else 1.2)))
        for q in (0.35, h):
            s.rod([(ax, y + q, az), (bx, y + q, bz)], 0.05, c, seg=(5, 3)[s.q], caps=False)
        for i in range(n + 1):
            k = i / n
            s.rod([(ax + (bx - ax) * k, y, az + (bz - az) * k), (ax + (bx - ax) * k, y + h, az + (bz - az) * k)], 0.035, c, seg=3, caps=False)


def steps(s, x, z, y, w=1.5, n=None, tone=HONEY):
    """Wooden steps down towards the street from y."""
    n = n or max(2, int(y / 0.3))
    n = (n, n, max(2, n // 2))[s.q]
    for i in range(n):
        s.box(x - w / 2, y * (1 - (i + 1) / (n + 0.3)), z + i * 0.32, w, 0.1, 0.36, tone, n=0)
    for q in (-1, 1):
        s.rod([(x + q * (w / 2 + 0.05), y, z), (x + q * (w / 2 + 0.05), 0.05, z + n * 0.32)], 0.08, REDW, seg=(5, 3, 3)[s.q])


def paperlamp(s, x, y, z, r=0.26, c=0xffb04a):
    if s.q == 2:
        return
    s.rod([(x, y + r, z), (x, y + r + 0.5, z)], 0.015, STICKW, seg=3, caps=False)
    s.ball(x, y, z, r, Tone(c, "clean", 0.5, g=1.0), sy=0.8, seg=(10, 6)[s.q], rings=(7, 4)[s.q])
    for q in (-1, 1):
        s.cyl(x, y + q * r * 0.76 - 0.03, z, r * 0.42, 0.06, DARKWOOD, seg=(8, 5)[s.q], n=0)


def longHouse(s):
    """The long house: six posts wide, raised to the knee, a deep porch under a roof as tall again as the house."""
    w, d, y = 11.2, 6.2, 1.0
    posts(s, np.linspace(-w / 2, w / 2, 5), (-d / 2, d / 2 + 1.5), y + 2.8)
    deck(s, -w / 2 - 0.3, -d / 2 - 0.2, w / 2 + 0.3, d / 2 + 1.7, y, HONEY)
    storey(s, w - 0.5, d - 0.2, y, y + 2.8, MAT, {"f": [D(0, y + 0.02, 2.0, 2.2), W(-4.2, y + 0.75), W(-2.4, y + 0.75), W(2.4, y + 0.75), W(4.2, y + 0.75)], "r": [W(-1.4, y + 0.75), W(1.4, y + 0.75)], "l": [W(-1.4, y + 0.75), W(1.4, y + 0.75)], "b": [W(-3, y + 0.75), W(3, y + 0.75)]}, deep=0.18, trim=HONEY)
    sweep(s, w, d + 1.2, y + 2.65, 4.6, 1.5, 0.6, 0.5, z=0.5)
    railing(s, [(-w / 2, d / 2 + 1.5), (-0.95, d / 2 + 1.5)], y)
    railing(s, [(0.95, d / 2 + 1.5), (w / 2, d / 2 + 1.5)], y)
    steps(s, 0, d / 2 + 1.75, y, 1.8, 3)
    for x in (-3.4, 3.4):
        paperlamp(s, x, y + 1.95, d / 2 + 1.2)
    if s.q < 2:  # maize and chillies hung to dry under the eaves
        for i in range(9):
            x = -4.8 + i * 1.2
            if abs(x) < 1.1:
                continue
            s.ball(x, y + 2.2, d / 2 + 1.55, 0.15, Tone([TURM, CHILI][i % 2], "clean", 0.6), sy=2.0, seg=(6, 5)[s.q], rings=4)
    s.lay(14, 11, 9.6)


def stiltBarn(s):
    """The rice barn: a woven box, wider at the top, on four tall posts with round stones that no mouse can pass."""
    for x in (-1.7, 1.7):
        for z in (-1.6, 1.6):
            s.rod([(x, 0, z), (x, 2.6, z)], 0.24, REDW, seg=(9, 5, 4)[s.q])
            s.cyl(x, 1.75, z, 0.62, 0.14, STONEF, seg=(14, 8, 5)[s.q], n=0)
    s.box(-2.5, 2.6, -2.4, 5.0, 0.3, 4.8, REDW, b=0.05, n=n_(s))
    for ry, W0, D0 in ((0, 2.2, 2.1), (math.pi, 2.2, 2.1), (math.pi / 2, 2.1, 2.2), (-math.pi / 2, 2.1, 2.2)):
        with s.at(0, 0, 0, ry=ry):
            a, b = [(-W0, 2.9, D0), (W0, 2.9, D0)], [(W0 + 0.6, 5.7, D0 + 0.6), (-W0 - 0.6, 5.7, D0 + 0.6)]
            s.quad(*a, *b, MAT)
            for x in (-1, 0, 1):
                s.rod([(x * W0, 2.9, D0 + 0.04), (x * (W0 + 0.6), 5.7, D0 + 0.64)], 0.1, REDW, seg=(6, 4, 3)[s.q])
            for k in (0.33, 0.66):
                s.rod([(-W0 - 0.6 * k, 2.9 + 2.8 * k, D0 + 0.6 * k + 0.03), (W0 + 0.6 * k, 2.9 + 2.8 * k, D0 + 0.6 * k + 0.03)], 0.07, HONEY, seg=(5, 3, 3)[s.q])
    s.box(-0.6, 3.15, 2.18, 1.2, 1.5, 0.26, paint(CHILI), b=0.03, n=n_(s))
    sweep(s, 5.4, 5.2, 5.5, 3.6, 1.1, 0.4, 0.3, courses=5)
    n = (8, 6, 0)[s.q]
    for x in (-0.45, 0.45):
        s.rod([(x, 0, 4.0), (x, 3.1, 2.6)], 0.06, BAMB, seg=(6, 4, 3)[s.q])
    for i in range(n):
        k = (i + 0.7) / n
        s.rod([(-0.45, 3.1 * k, 4.0 - 1.4 * k), (0.45, 3.1 * k, 4.0 - 1.4 * k)], 0.045, BAMB, seg=(5, 3)[s.q])
    for i, x in enumerate((-1.0, 0.3, 1.1)):
        s.ball(x, 0.42, 0.2 - 0.5 * (i % 2), 0.52, Tone(0xe6d6ac, "canvas", 0.95), sy=0.85, seg=(10, 6, 5)[s.q], rings=(7, 4, 3)[s.q])
    s.lay(7.8, 8.4, 10)


def umbrellaHouse(s):
    """The umbrella maker's: open to the street, oiled paper umbrellas in every colour up on the roof edge and out in front."""
    w, d = 8.4, 6.0
    s.box(-w / 2 - 0.2, 0, -d / 2 - 0.2, w + 0.4, 0.45, d + 1.7, STONEF, b=0.05, n=n_(s), skip="y")
    storey(s, w, d, 0.45, 3.5, MAT, {"f": [gap(-1.7, 0.47, 4.2, 2.6), D(2.6, 0.47, c=INDIGO)], "r": [W(0, 1.2)], "l": [W(0, 1.2)], "b": [W(-2, 1.2), W(2, 1.2)]}, deep=0.24, trim=HONEY, room=2.8)
    s.box(-3.6, 0.45, 0.2, 3.8, 0.7, 0.9, HONEY, n=0)
    posts(s, (-w / 2 + 0.1, 0.8, w / 2 - 0.1), (d / 2 + 1.2,), 3.3, y0=0.45, r=0.13)
    roof(s, w, d + 1.0, 3.4, 3.5, CLAYT, over=0.9, ridge=0.6, lift=0.55, pw=1.45, rows=0.42, under=HONEY, z=0.4)
    for x, y, z, r, c, tilt, ry in ((-3.1, 1.35, 4.3, 0.95, CHILI, 0.95, 0.3), (-1.2, 1.2, 4.55, 0.8, TURM, 1.0, -0.2), (0.6, 1.4, 4.25, 0.95, INDIGO, 0.9, 0.1), (3.6, 4.35, 3.35, 0.8, ROSE, 0.75, 0.0), (-3.7, 4.4, 3.3, 0.8, LEAFG, 0.75, 0.0)):
        with s.at(x, y, z, ry=ry, rx=tilt):
            brolly(s, r, c)
    if s.q < 2:
        for i in range(4):
            with s.at(-3.2 + i * 0.95, 2.35, 0.9, rx=math.pi):
                s.cyl(0, 0, 0, 0.12, 0.85, Tone([CHILI, TURM, LEAFG, ROSE][i], "canvas", 0.8), top=0.03, seg=(8, 5)[s.q], n=0)
    steps(s, 2.6, d / 2 + 1.5, 0.45, 1.5, 1, STONEF)
    s.lay(10.6, 10, 7.6)


def brolly(s, r, c, stick=1.3):
    """An open umbrella of paper: ribs, a ring of another colour; its top at 0, its stick down."""
    k = (16, 10, 8)[s.q]
    h = r * 0.42
    for i in range(k):
        a, b = i / k * TAU, (i + 1) / k * TAU
        for r0, r1, col in ((0.02, 0.68, c), (0.68, 0.82, 0xfaf4e4), (0.82, 1.0, c)):
            P = lambda t, q: (math.sin(t) * r * q, -h * q ** 1.4, math.cos(t) * r * q)
            q = [P(a, r1), P(b, r1), P(b, r0), P(a, r0)]
            s.quad(*q, Tone(col, "canvas", 0.75), under=Tone(_mix(col, 0xfaf4e4, 0.35), "canvas", 0.85))
            if s.q == 2:
                break
    s.rod([(0, 0.12, 0), (0, -stick, 0)], 0.03, BAMB, seg=(6, 4, 3)[s.q])


def weaveHouse(s):
    """The weaver's: two floors, the upper open like a balcony all along, long cloths hung from its rail."""
    w, d = 8.6, 6.0
    s.box(-w / 2 - 0.15, 0, -d / 2 - 0.15, w + 0.3, 0.4, d + 0.3, STONEF, b=0.05, n=n_(s), skip="y")
    storey(s, w, d, 0.4, 3.1, MUDB, {"f": [D(-2.6, 0.42, c=LEAFG), shop(1.4, 0.8, 3.6, 2.0, seed=112, roll=False)], "r": [W(-1.2, 1.2), W(1.2, 1.2)], "l": [W(-1.2, 1.2), W(1.2, 1.2)], "b": [W(0, 1.2)]}, deep=0.3, trim=HONEY)
    deck(s, -w / 2 - 0.5, -d / 2 - 0.3, w / 2 + 0.5, d / 2 + 1.3, 3.3, HONEY)
    storey(s, w - 0.8, d - 1.4, 3.3, 5.9, MAT, {"f": [gap(x, 3.32, 2.2, 2.2) for x in (-2.55, 0, 2.55)], "r": [W(0, 4.1)], "l": [W(0, 4.1)], "b": [W(-2, 4.1), W(2, 4.1)]}, cz=-0.6, deep=0.2, trim=HONEY, room=2.4)
    posts(s, np.linspace(-w / 2 - 0.3, w / 2 + 0.3, 4), (d / 2 + 1.1,), 5.9, y0=3.3, r=0.12)
    railing(s, [(-w / 2 - 0.4, d / 2 + 1.15), (w / 2 + 0.4, d / 2 + 1.15)], 3.3)
    sweep(s, w, d, 5.75, 4.0, 1.4, 0.62, 0.45, z=0.15, courses=5)
    for i, x in enumerate((-3.6, -2.0, -0.4, 1.2, 2.8)):
        c = [INDIGO, CHILI, TURM, ROSE, LEAFG][i]
        f = lambda u, v, x=x, i=i: np.stack([x + 1.2 * u, 4.1 - (1.9 + 0.3 * (i % 2)) * v, d / 2 + 1.24 + 0.09 * np.sin(u * 9 + i) * v], -1)
        s.sheet(lambda u, v, f=f: f(u, 1 - v), (7, 4, 2)[s.q], (4, 2, 1)[s.q], Tone(c, "stripe" if i % 2 else "canvas", 0.9))
        s.sheet(f, (7, 4, 2)[s.q], (4, 2, 1)[s.q], Tone(_mix(c, 0x000000, 0.2), "canvas", 0.9))
    s.lay(11, 9.6, 10)


def wheelHouse(s):
    """The mill on the channel: a stone room, a loft of boards, its own water wheel of bamboo at the side (it turns: milled)."""
    with s.at(-1.6, 0, 0):
        w, d = 6.4, 6.4
        storey(s, w, d, 0, 3.0, STONEF.but(c=0xb8ac98), {"f": [D(-1.2, 0.05, c=INDIGO), W(1.5, 1.0)], "l": [W(0, 1.0)], "r": [], "b": []}, deep=0.4, trim=HONEY)
        s.box(-w / 2 - 0.3, 3.0, -d / 2 - 0.3, w + 0.6, 0.24, d + 0.6, REDW, b=0.04, n=n_(s))
        storey(s, w + 0.2, d + 0.2, 3.24, 5.6, HONEY, {"f": [W(-1.6, 3.9, c=CHILI), W(1.6, 3.9, c=CHILI)], "l": [W(0, 3.9, c=CHILI)], "r": [W(0, 4.0, c=CHILI)], "b": []}, deep=0.16, trim=PALEB)
        sweep(s, w, d, 5.5, 3.7, 1.2, 0.45, 0.35, courses=5)
    # The trough that brings the water, on crossed poles, and the wheel's two posts.
    s.box(2.0, 3.55, -4.4, 0.9, 0.1, 2.7, BAMB, n=0)
    for x in (2.0, 2.82):
        s.box(x, 3.55, -4.4, 0.08, 0.42, 2.7, BAMB, n=0)
    s.box(2.1, 3.75, -4.4, 0.7, 0.04, 2.7, Tone(0x8fc8d8, "clean", 0.12), n=0)
    for z in (-4.0, -2.4):
        s.rod([(1.8, 0, z), (2.7, 3.6, z)], 0.08, BAMB, seg=(6, 4, 3)[s.q])
        s.rod([(3.1, 0, z), (2.2, 3.6, z)], 0.08, BAMB, seg=(6, 4, 3)[s.q])
    for x in (1.95, 3.35):
        s.rod([(x, 0, 0.9), (x, 2.3, 0.4)], 0.13, REDW, seg=(7, 4, 3)[s.q])
        s.rod([(x, 0, -0.5), (x, 2.3, 0.4)], 0.13, REDW, seg=(7, 4, 3)[s.q])
    s.box(1.75, 0.02, -2.2, 1.8, 0.05, 5.2, Tone(0x5f9aa8, "clean", 0.1), n=0)
    s.lay(10, 9.4, 9.8)


def milled(s):
    """A water wheel of bamboo, 1.85 out, about x; its middle at 0."""
    wheel(s, 1.85, 1.05, 12, 0.05)
    s.lay(1.3, 4, 4)


def wheel(s, R, wide, n, r, cups=True):
    k = (n * 2, n, max(8, n // 2))[s.q]
    for x in (-wide / 2, wide / 2):
        for q, t in ((R, r * 1.3), (R * 0.78, r)):
            s.rod([(x, math.cos(i / k * TAU) * q, math.sin(i / k * TAU) * q) for i in range(k)], t, BAMB, seg=(5, 4, 3)[s.q], closed=True)
        for i in range((n, n, n // 2)[s.q]):
            a = i / (n, n, n // 2)[s.q] * TAU
            b = a + 0.32
            s.rod([(x * 0.55, math.cos(b) * R * 0.06, math.sin(b) * R * 0.06), (x, math.cos(a) * R * 1.02, math.sin(a) * R * 1.02)], r, BAMB if i % 2 else HONEY, seg=(5, 3, 3)[s.q], caps=False)
    for i in range((n, n, n // 2)[s.q]):
        a = i / (n, n, n // 2)[s.q] * TAU
        c, q = math.cos(a), math.sin(a)
        L = R * 0.11
        s.quad((-wide / 2, c * (R - L), q * (R - L)), (wide / 2, c * (R - L), q * (R - L)), (wide / 2, c * (R + L), q * (R + L)), (-wide / 2, c * (R + L), q * (R + L)), MAT.but(c=0xe2c88a), under=MAT.but(c=0xc8a868))
        if cups and s.q < 2:
            s.rod([(wide / 2 + r, c * R - q * R * 0.05, q * R + c * R * 0.05), (wide / 2 + r, c * R + q * R * 0.09, q * R - c * R * 0.09)], r * 2.1, BAMB, seg=(7, 5)[s.q])
    s.rod([(-wide / 2 - r * 5, 0, 0), (wide / 2 + r * 5, 0, 0)], r * 3, REDW, seg=(9, 6, 4)[s.q])


def teaStall(s):
    """The tea stall: a square roof on four posts like an open umbrella, a clay stove, benches, kettles."""
    s.box(-4.0, 0, -3.4, 8.0, 0.3, 6.8, STONEF, b=0.05, n=n_(s), skip="y")
    posts(s, (-2.9, 2.9), (-2.4, 2.4), 3.2, y0=0.3)
    sweep(s, 6.2, 5.2, 3.0, 3.0, 1.3, 0.25, 0.5, courses=5)
    s.box(-1.6, 0.3, -1.6, 3.2, 0.95, 1.3, MUDB, b=0.05, n=n_(s), skip="y")
    for x in (-0.9, 0.0, 0.9):
        s.cyl(x, 1.25, -0.95, 0.27, 0.32, Tone(0x4a4e54, "clean", 0.35, 0.6), top=0.2, seg=(12, 7, 5)[s.q], n=0)
        s.ball(x, 1.6, -0.95, 0.09, BRASSY, seg=(6, 4, 3)[s.q], rings=(5, 3, 3)[s.q])
        if s.q < 2:
            s.rod([(x + 0.2, 1.4, -0.95), (x + 0.42, 1.55, -0.95)], 0.05, Tone(0x4a4e54, "clean", 0.35, 0.6), seg=5)
    s.box(-2.9, 0.3, -2.5, 5.8, 2.3, 0.14, MAT, n=0)
    for z, x0, x1 in ((1.3, -2.4, -0.4), (1.3, 0.4, 2.4), (2.6, -2.4, -0.4)):
        s.box(x0, 0.68, z - 0.2, x1 - x0, 0.09, 0.4, HONEY, n=0)
        for x in (x0 + 0.2, x1 - 0.2):
            s.box(x - 0.05, 0.3, z - 0.16, 0.1, 0.38, 0.32, HONEY, n=0)
    for x, z in ((-2.4, 2.4), (2.4, 2.4), (0, 2.4)):
        paperlamp(s, x, 2.3, z, 0.24)
    s.lay(9, 8.2, 6.7)


def terraceHouse(s):
    """A house in two steps with grass on the lower roof, a pond before its door, a round window under the gable."""
    base = Tone(0xa89c88, "cobble", 0.92)
    s.box(-5.2, 0, -3.4, 10.4, 0.4, 6.8, base, b=0.05, n=n_(s), skip="y")
    storey(s, 9.6, 6.0, 0.4, 3.1, MUDB, {"f": [D(1.2, 0.42, 1.3, 2.2, TURM), W(-3.3, 1.2, c=TURM), W(-1.4, 1.2, c=TURM), W(3.5, 1.2, c=TURM)], "r": [W(-1.2, 1.2, c=TURM), W(1.2, 1.2, c=TURM)], "l": [W(0, 1.2, c=TURM)], "b": [W(0, 1.2, c=TURM)]}, deep=0.3, trim=HONEY)
    s.box(-5.0, 3.1, -3.2, 10.0, 0.26, 6.5, HONEY, b=0.04, n=n_(s))
    s.box(-4.85, 3.36, -3.05, 9.7, 0.22, 6.2, Tone(0x7fb04a, "turf", 0.95), n=0)
    storey(s, 5.6, 4.6, 3.36, 6.0, MAT, {"f": [W(-1.5, 4.0, c=CHILI), D(0.6, 3.6, 1.1, 2.0, INDIGO)], "r": [W(0, 4.1, c=CHILI)], "l": [W(0, 4.1, c=CHILI)], "b": [W(0, 4.1, c=CHILI)]}, cx=-1.6, cz=-0.5, deep=0.2, trim=HONEY)
    sweep(s, 5.4, 4.6, 5.85, 3.4, 1.2, 0.5, 0.35, courses=5, x=-1.6, z=-0.5)
    railing(s, [(1.6, 3.05), (4.8, 3.05), (4.8, -3.0)], 3.5)
    n = (16, 9, 5)[s.q]
    ends = []
    for i in range(n):
        ends.append(((2.0 + 2.5 * ((i * 0.618) % 1), 3.8, -2.6 + 4.9 * ((i * 0.38) % 1)), 0.32))
    crown(s.m, s.q, ends, (0x4a8a34, 0x86bc48, 0xd4e878), 0.16, (3.2, 3.8, 1.2)[s.q], 0.9)
    s.lay(11, 8.6, 9.6)


def buffaloBarn(s):
    """The buffaloes' barn: posts, a low wall of poles, hay to the roof, a trough."""
    w, d = 8.6, 5.6
    posts(s, (-w / 2, 0, w / 2), (-d / 2, d / 2), 2.9, 0.18)
    sweep(s, w, d, 2.75, 3.6, 1.3, 0.62, 0.3, courses=5)
    s.box(-w / 2, 0, -d / 2, w, 2.6, 0.14, HONEY, n=0)
    for y in (0.45, 0.95):
        s.rod([(-w / 2, y, d / 2), (-0.2, y, d / 2)], 0.07, BAMB, seg=(6, 4, 3)[s.q])
        for x in (-w / 2, w / 2):
            s.rod([(x, y, -d / 2), (x, y, d / 2)], 0.07, BAMB, seg=(6, 4, 3)[s.q])
    for i, (x, z, r) in enumerate(((2.4, -1.4, 1.1), (3.4, -0.4, 0.75), (1.5, -1.9, 0.8))):
        s.ball(x, r * 0.75, z, r, Tone(0xe4bf5e, "weave", 0.98), sy=0.95, seg=(14, 8, 6)[s.q], rings=(9, 6, 4)[s.q])
    with s.at(-2.4, 0, -0.5, ry=0.5):
        buffalo(s, still=True)
    s.box(-3.6, 0, 1.6, 2.4, 0.5, 0.7, STONEF, b=0.05, n=n_(s), skip="y")
    s.box(-3.45, 0.42, 1.72, 2.1, 0.06, 0.46, Tone(0x5f9aa8, "clean", 0.1), n=0)
    s.lay(11.2, 8.4, 7)


def buffalo(s, still=False):
    """A water buffalo, broad and grey, wide curved horns; nose to +x."""
    c = Tone(0x5c5a60, "clean", 0.7)
    s.ball(0, 1.0, 0, 0.62, c, sx=1.75, sy=0.98, sz=0.95, seg=(16, 9, 6)[s.q], rings=(10, 6, 4)[s.q])
    s.ball(0.7, 1.12, 0, 0.52, c, sx=1.0, sy=1.0, sz=0.95, seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.ball(1.32, 1.08, 0, 0.32, c, sx=1.25, sy=0.95, sz=0.85, seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.ball(1.66, 0.94, 0, 0.2, Tone(0x8a8488, "clean", 0.7), sx=1.0, sy=0.85, sz=0.95, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    for z in (-1, 1):
        s.rod([(1.22, 1.3, z * 0.18), (1.12, 1.42, z * 0.55), (0.86, 1.52, z * 0.86), (0.62, 1.66, z * 0.82)], 0.085, Tone(0x3a3638, "clean", 0.5), seg=(7, 4, 3)[s.q], scale=[1.15, 1, 0.7, 0.2])
        s.ball(1.12, 1.16, z * 0.4, 0.14, c, sx=0.5, sy=0.6, sz=1.3, seg=(6, 4, 3)[s.q], rings=(5, 3, 3)[s.q])
        s.ball(1.5, 1.16, z * 0.22, 0.045, Tone(0x14110f, "clean", 0.2), seg=5, rings=4)
        for x in (-0.72, 0.62):
            s.rod([(x, 0.8, z * 0.32), (x + 0.03, 0.4, z * 0.33), (x, 0.02, z * 0.33)], 0.17, c, seg=(8, 5, 4)[s.q], scale=[1.25, 0.8, 0.85])
    s.rod([(-1.05, 1.15, 0), (-1.2, 0.8, 0.03), (-1.18, 0.45, 0)], 0.045, c, seg=(5, 3, 3)[s.q])
    if not still:
        s.lay(3.2, 1.9, 1.8)


# ---------- The grown city ----------

def tierFlats(s):
    """Flats like a hillside of paddies: each floor a curved step back from the last, water and young rice along its edge."""
    n = 5
    k = (22, 12, 7)[s.q]
    a = np.linspace(-1, 1, k)
    s.box(-7.8, 0, -4.6, 15.6, 0.5, 9.4, STONEF, n=0, skip="y")
    for j in range(n):
        y = 0.5 + j * 3.2
        w = 7.6 - 0.5 * j
        f0, f1 = 4.4 - 1.0 * j, 4.4 - 1.0 * (j + 1)
        front = lambda f, w=w, j=j: np.stack([a * w, f - 1.2 * a ** 2 + 0.45 * np.sin(a * 4 + j * 1.3)], 1)
        G = front(f0 - 0.7)
        for i in range(k - 1):
            s.quad((G[i][0], y, G[i][1]), (G[i + 1][0], y, G[i + 1][1]), (G[i + 1][0], y + 3.0, G[i + 1][1]), (G[i][0], y + 3.0, G[i][1]), Tone([0xfff0d0, 0xf0d0a0, 0xffffff][i % 3], "room", 1.0) if i % 2 == 0 else HONEY)
        E = front(f0)
        ring_ = np.concatenate([E, [[w, -4.5], [-w, -4.5]]])
        plate(s, ring_, y + 2.95, 0.34, STONEF.but(c=0xd8c8a8))
        if s.q < 2:
            for i in range(k - 1):
                m = (E[i] + E[i + 1]) / 2
                s.ball(float(m[0]), y + 3.5, float(m[1]) - 0.25, 0.36, LEAFY.but(c=[0x8fc84a, 0x6fae3c, 0xb4d85a][(i + j) % 3]), sy=0.95, seg=(6, 5)[s.q], rings=4)
        s.box(-w, y, -4.4, 2 * w, 3.0, 5.2 - 0.9 * j if f0 > 1 else 3.0, MUDB, n=0, skip="yY")
        with s.at(0, 0, 0, ry=math.pi):
            for i in range(5):
                s.pane(-w + (i + 0.5) * 2 * w / 5, y + 0.8, 1.6, 1.4, 4.43, "room")
        for q in (-1, 1):
            with s.at(0, 0, 0, ry=q * math.pi / 2):
                s.pane(q * 2.6, y + 0.8, 1.5, 1.4, w + 0.03, "room")
    s.lay(16.4, 10.6, 18.5)


def longFlats(s):
    """Three long floors one over the other, every one with its own dark roof, balconies of honey wood."""
    w, d = 14.0, 7.8
    s.box(-w / 2 - 0.2, 0, -d / 2 - 0.2, w + 0.4, 0.5, d + 0.4, STONEF, n=0, skip="y")
    for j in range(4):
        y = 0.5 + j * 3.7
        W_, D_ = w - 0.9 * j, d - 0.8 * j
        s.box(-W_ / 2, y, -D_ / 2, W_, 3.1, D_, MAT.but(c=[0xf2d8a4, 0xe8b87c, 0xf2d8a4, 0xe8b87c][j]), n=0, skip="yY")
        for ry, L, dd in ((0, W_, D_ / 2), (math.pi, W_, D_ / 2), (math.pi / 2, D_, W_ / 2), (-math.pi / 2, D_, W_ / 2)):
            with s.at(0, 0, 0, ry=ry):
                m = max(2, int(L / 2.3))
                for i in range(m):
                    x = -L / 2 + (i + 0.5) * L / m
                    s.pane(x, y + 0.3, L / m - 0.7, 2.3, dd + 0.03, "room" if j else "shop")
                    if s.q < 2:
                        s.box(-L / 2 + i * L / m - 0.1, y, dd, 0.2, 3.1, 0.18, REDW, n=0)
        if s.q < 2 and j:
            railing(s, [(-W_ / 2 - 0.8, D_ / 2 + 0.9), (W_ / 2 + 0.8, D_ / 2 + 0.9)], y + 0.1)
        # The skirt of roof below the next floor, or the roof itself.
        if j < 3:
            k = 1.5
            for ry, L, dd in ((0, W_, D_), (math.pi, W_, D_), (math.pi / 2, D_, W_), (-math.pi / 2, D_, W_)):
                with s.at(0, 0, 0, ry=ry):
                    f = lambda u, v, L=L, dd=dd, y=y: np.stack([(u - 0.5) * (L + 2 * k * (1 - v) - 0.9 * v), y + 2.75 + 0.95 * v ** 1.5 + 0.4 * np.abs(2 * u - 1) ** 4 * (1 - v), dd / 2 + k * (1 - v) - 0.4 * v], -1)
                    s.sheet(f, (10, 5, 2)[s.q], (3, 2, 1)[s.q], CLAYT)
                    s.sheet(lambda u, v, f=f: f(1 - u, v) - np.stack([0 * u, 0 * u + 0.16, 0 * u], -1), (10, 5, 2)[s.q], (3, 2, 1)[s.q], HONEY)
        else:
            roof(s, W_, D_, y + 3.0, 4.0, CLAYT, over=1.4, ridge=0.6, lift=0.5, pw=1.5, under=HONEY, rows=0.5)
    s.lay(17, 11, 20)


def rainHall(s):
    """The hall of the monsoon: three huge roofs like open hands that catch the rain and pour it into a round pool."""
    s.box(-13.4, 0, -7.6, 26.8, 0.6, 15.2, STONEF, b=0.06, n=n_(s), skip="y")
    m, k = (14, 8, 4)[s.q], (10, 6, 3)[s.q]
    for i, (x, z, r, h) in enumerate(((-8.0, -0.8, 6.6, 7.4), (0.4, -1.4, 7.6, 9.8), (8.6, -0.6, 6.2, 6.8))):
        s.rod([(x, 0.6, z), (x, h * 0.55, z), (x, h - 1.0, z)], 0.55, REDW, seg=(12, 7, 5)[s.q], scale=[1.2, 0.85, 1.3])
        for q in range(8):
            a = q / 8 * TAU + 0.2
            s.rod([(x, h * 0.5, z), (x + math.cos(a) * r * 0.4, h * 0.82, z + math.sin(a) * r * 0.34), (x + math.cos(a) * r * 0.86, h + 0.95, z + math.sin(a) * r * 0.7)], 0.17, HONEY, seg=(6, 4, 3)[s.q], scale=[1.2, 1, 0.6])
        def f(u, v, x=x, z=z, r=r, h=h):
            a, q = u * TAU, 0.05 + 0.95 * v
            return np.stack([x + np.cos(a) * r * q * 1.05, h - 0.9 + 2.3 * q ** 1.6 + 0.35 * np.cos(a * 8) * q ** 2, z - np.sin(a) * r * q * 0.86], -1)
        s.sheet(lambda u, v, f=f: f(1 - u, v), m * 3, k, CLAYT)
        s.sheet(lambda u, v, f=f: f(u, v) - np.stack([0 * u, 0 * u + 0.28, 0 * u], -1), m * 3, k, HONEY)
        s.sheet(lambda u, v, f=f: f(u, 0 * v + 1) - np.stack([0 * u, 0.28 * (1 - v), 0 * u], -1), m * 3, 1, Tone(TURM, "planks", 0.6))
        kk = (14, 9, 6)[s.q]
        for q in range(kk):  # glass round the room below
            a0, a1 = q / kk * TAU, (q + 1) / kk * TAU
            P = lambda a: (x + math.sin(a) * r * 0.62, z + math.cos(a) * r * 0.6)
            (xa, za), (xb, zb) = P(a0), P(a1)
            with s.at((xa + xb) / 2, 0, (za + zb) / 2, ry=math.atan2(-(zb - za), xb - xa)):
                L = math.hypot(xb - xa, zb - za)
                s.pane(0, 0.6, L - 0.1, h * 0.6, 0, "shop" if q % 3 else "room")
                s.box(L / 2 - 0.1, 0.6, -0.1, 0.2, h * 0.6, 0.2, REDW, n=0)
        s.cyl(x, 0.6 + h * 0.6, z, r * 0.62, 0.3, HONEY, seg=kk, n=0)
    for i in range(3):
        s.box(-3.4, 0, 7.6 + i * 0.6, 6.8, 0.6 - i * 0.2, 0.6, STONEF, n=0, skip="y")
    s.lay(29, 18.4, 12)


def paddyTower(s):
    """A tower like the valley itself: thin curved floors of green, no two the same outline, glass between."""
    n, k, fh = 24, (28, 14, 9)[s.q], 3.2
    foot(s, 11.5, 4.0, HONEY, 4)
    a = np.arange(k) / k * TAU
    at = lambda j: np.stack([np.sin(a), np.cos(a)], 1) * (4.4 - 0.9 * j / n) + 0.0
    loft(s, at, 4.0, n, fh)
    for j in range(1, n + 1, (1, 2, 4)[s.q]):
        r = 4.4 - 0.9 * j / n + 0.9 + 0.55 * np.sin(a * 2 + j * 0.55) + 0.3 * np.sin(a * 3 - j * 0.8)
        P = np.stack([np.sin(a) * r, np.cos(a) * r], 1)
        plate(s, P, 4.0 + j * fh - 0.2, 0.3 if s.q < 2 else 0.6, PALEB)
        plate(s, P * 0.985, 4.0 + j * fh + 0.1, 0.22 if s.q < 2 else 0.7, Tone([0x8fc84a, 0x6fae3c, 0xa8d458][j % 3], "turf", 0.95))
    y = 4 + n * fh
    sweep(s, 5.6, 5.6, y + 0.3, 4.4, 1.3, 0.05, 0.5, courses=4, horns=False)
    s.lay(12.5, 12.5, y + 5)


def brollyTower(s):
    """A slim round tower of honey wood and glass, five wide roofs like umbrellas up its height, the last one open to the sky."""
    n, k, fh = 25, (24, 13, 8)[s.q], 3.1
    foot(s, 10.5, 4.0, REDW, 4)
    at = lambda j: ring(k, 3.9 - 0.7 * j / n)
    loft(s, at, 4.0, n, fh)
    ribs(s, at, 4.0, n, fh, range(0, k, 3 if s.q == 0 else 2), HONEY, r=0.2, out=0.12)
    for i in range(5):
        y = 4.0 + (i + 1) * n * fh / 5
        r = 6.3 - 0.45 * i
        c = [CHILI, TURM, CHILI, TURM, CHILI][i]
        kk = k * 2 if s.q == 0 else k
        prof = np.array([(r, y - 1.3), (r * 0.8, y - 0.75), (r * 0.55, y - 0.1), (3.2, y + 0.9)] if i < 4 else [(r, y - 0.3), (r * 0.7, y + 0.8), (r * 0.35, y + 1.9), (0.05, y + 2.7)])
        s.lathe(None, Tone(c, "canvas", 0.8), smooth=prof, seg=kk)
        s.lathe(None, HONEY, smooth=(prof - (0, 0.18))[::-1], seg=kk)
        s.lathe([(r * 0.98, prof[0][1] - 0.18), (r + 0.04, prof[0][1] + 0.03)], Tone(0xfaf4e4, "canvas", 0.8), r=0.0, n=0, seg=kk)
    y = 4 + n * fh
    s.rod([(0, y + 2.4, 0), (0, y + 6.0, 0)], 0.18, BRASSY, seg=(6, 4, 3)[s.q], scale=[1, 0.3])
    s.lay(13, 13, y + 6)


def grainTower(s):
    """A tower like an ear of rice: it leans a little, its skin of long pale shells overlapping up to a point."""
    n, k, fh = 26, 12, 3.1
    foot(s, 11, 4.0, HONEY, 4)
    R = lambda t: 4.5 * (1 - max(0, (t - 0.42) / 0.58) ** 2.2) ** 0.62 * (0.86 + 0.14 * min(1, t / 0.42)) + 0.2
    lean = lambda t: 2.0 * t ** 2
    at = lambda j: ring(k, R(j / n)) + (lean(j / n), 0)
    loft(s, at, 4.0, n, fh)
    rows = (9, 7, 4)[s.q]
    for i in range(rows):
        t0, t1 = i / rows * 0.94, min(1.0, (i + 1.55) / rows * 0.94)
        m = (12, 8, 6)[s.q]
        for q in range(m):
            a = (q + 0.5 * (i % 2)) / m * TAU
            def shell_(u, v, a=a, t0=t0, t1=t1):
                t = t0 + (t1 - t0) * v
                r = np.array([R(float(x)) for x in np.ravel(t)]).reshape(t.shape) + 0.22 + 0.55 * v ** 2
                w = TAU / m * 0.5 * np.sin(np.clip(0.12 + 0.9 * v, 0, 1) * math.pi) ** 0.55
                b = a + (u - 0.5) * 2 * w
                return np.stack([np.sin(b) * r + 2.0 * t ** 2, 4.0 + t * n * fh, np.cos(b) * r], -1)
            c = Tone([0xf0d88a, 0xe2c46a, 0xf6e4a8][(q + i) % 3], "leafvein", 0.7)
            s.sheet(shell_, (4, 2, 1)[s.q], (5, 3, 2)[s.q], c)
            if s.q < 2:
                s.sheet(lambda u, v, f=shell_: f(1 - u, v), (4, 2, 1)[s.q], (5, 3, 2)[s.q], Tone(0xc8a850, "leafvein", 0.8))
    y = 4 + n * fh
    for i in range(3):
        s.rod([(2.0, y - 1, 0), (2.4 + 0.5 * i, y + 3.0, 0.4 * (i - 1)), (3.4 + 1.2 * i, y + 6.5 - i, 0.9 * (i - 1))], 0.12, Tone(0xe2c46a, "clean", 0.6), seg=(5, 3, 3)[s.q], scale=[1, 0.7, 0.2])
    s.lay(13, 12, y + 6.5)


def wheelStair(s):
    """The landmark's frame: water is lifted up the hillside by three great wheels, each into the trough that feeds the next.
    What stands still of it: the trestles, the troughs, the round tank at the top. Along +x it climbs, on level ground."""
    for i, (x, y, R) in enumerate(WHEELS):
        for z in (-1.75, 1.75):
            for dx in (-1, 1):
                s.rod([(x + dx * (R * 0.5 + y * 0.12), -0.4, z * (1.1 + y * 0.016)), (x, y, z)], 0.36, REDW, seg=(8, 5, 4)[s.q])
            for k in np.arange(0.25, 0.9, 0.25 if i == 0 else 0.16):  # the ties between them, and a cross in every bay
                e = (R * 0.5 + y * 0.12) * (1 - k)
                s.rod([(x - e, y * k, z * (1 + (0.1 + y * 0.016) * (1 - k))), (x + e, y * k, z * (1 + (0.1 + y * 0.016) * (1 - k)))], 0.17, HONEY, seg=(6, 4, 3)[s.q])
            s.box(x - 0.6, y - 0.35, z - 0.35, 1.2, 0.7, 0.7, HONEY, b=0.06, n=n_(s))
        # The trough that catches what the wheel lifts, and carries it on to the next one.
        x1, y1 = x + R * 0.35, y + R * 0.94
        nx, ny = (WHEELS[i + 1][0] - WHEELS[i + 1][2] * 0.2, WHEELS[i + 1][1] - WHEELS[i + 1][2] - 0.2) if i < 2 else (x + R + 7.0, y + R * 0.86)
        with s.at(0, 0, 2.55):
            n = (12, 7, 4)[s.q]
            for a, b in zip(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1)[1:]):
                p = lambda k: (x1 + (nx - x1) * k, y1 + (ny - y1) * k - 0.3 * math.sin(k * math.pi))
                (xa, ya), (xb, yb) = p(a), p(b)
                s.quad((xa, ya, 0.6), (xb, yb, 0.6), (xb, yb, -0.6), (xa, ya, -0.6), Tone(0x9adcec, "clean", 0.1))
                for z in (-0.68, 0.6):
                    s.quad((xa, ya - 0.35, z + 0.08), (xb, yb - 0.35, z + 0.08), (xb, yb + 0.32, z + 0.08), (xa, ya + 0.32, z + 0.08), BAMB)
                    s.quad((xb, yb - 0.35, z), (xa, ya - 0.35, z), (xa, ya + 0.32, z), (xb, yb + 0.32, z), BAMB)
                    s.quad((xa, ya + 0.32, z + 0.08), (xb, yb + 0.32, z + 0.08), (xb, yb + 0.32, z), (xa, ya + 0.32, z), PALEB)
                s.quad((xb, yb - 0.35, 0.68), (xa, ya - 0.35, 0.68), (xa, ya - 0.35, -0.68), (xb, yb - 0.35, -0.68), BAMB)
            for k in np.linspace(0.18, 0.95, 5):
                px, py = x1 + (nx - x1) * k, y1 + (ny - y1) * k - 0.3 * math.sin(k * math.pi)
                for sg in (-1, 1):
                    s.rod([(px + sg * (0.5 + py * 0.05), -0.4, sg * 1.0), (px - sg * 0.2, py - 0.3, sg * 0.5)], 0.17, BAMB, seg=(6, 4, 3)[s.q])
    x, y, R = WHEELS[2]
    k = (34, 18, 11)[s.q]
    with s.at(x + R + 9.6, 0, 2.55):  # the tank, on its own legs under a wide roof
        yy = y + R * 0.86 - 4.6
        for i in range(8):
            a = i / 8 * TAU
            s.rod([(math.cos(a) * 5.0, -0.4, math.sin(a) * 4.4), (math.cos(a) * 3.3, yy, math.sin(a) * 3.3)], 0.32, REDW, seg=(7, 4, 3)[s.q])
        s.cyl(0, yy, 0, 3.9, 4.2, HONEY, seg=k, n=0)
        for t in (0.25, 0.5, 0.75):
            s.torus(0, yy * t, 0, 4.9 - 1.6 * t, 0.16, HONEY, seg=8, tube=3)
        for q in (0.5, 2.0, 3.6):
            s.torus(0, yy + q, 0, 3.94, 0.12, REDW, seg=k, tube=(5, 4, 3)[s.q])
        for i in range(6):
            a = i / 6 * TAU
            s.rod([(math.cos(a) * 3.5, yy + 4.2, math.sin(a) * 3.5), (math.cos(a) * 3.5, yy + 6.2, math.sin(a) * 3.5)], 0.16, REDW, seg=(6, 4, 3)[s.q])
        cone(s, 5.6, yy + 5.9, 4.0, REED, 6, pw=1.5)
    s.lay(66, 14, 44)


# (x, how high its middle, how far out) of each great wheel.
WHEELS = [(0.0, 9.4, 9.0), (19.5, 21.0, 8.4), (37.5, 32.0, 7.8)]


def bigwheel(s):
    """One of the landmark's wheels: 1 out, turning about z (made to size where it is put)."""
    with s.at(0, 0, 0, ry=math.pi / 2):
        wheel(s, 1.0, 0.24, 24, 0.0095)
    s.lay(2.2, 0.4, 2.2)


NEAR = [longHouse, stiltBarn, umbrellaHouse, weaveHouse, wheelHouse, teaStall, terraceHouse, buffaloBarn]
BLOCKS = [tierFlats, longFlats, rainHall, paddyTower, brollyTower, grainTower, wheelStair]
