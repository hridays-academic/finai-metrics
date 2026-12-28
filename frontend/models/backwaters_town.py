"""
The backwaters (phase 41): low houses under steep red tiled roofs, a carved gable at each end, verandas on turned posts,
white, ochre and laterite walls; boats under roofs of woven cane. Grown: towers like oars and palm leaves. Out on the water
a row of lift nets as tall as a church: our own, all poles and ropes, that dip and rise by themselves.
"""
from depth import *  # noqa: F401,F403
from roofs import *  # noqa: F401,F403
from roofs import _dimmed, _mix
from places import hull  # noqa: F401

TILE = Tone(0xc65f3a, "slate", 0.8)
TILED = Tone(0xa84c34, "slate", 0.82)
WASHW = Tone(0xffffff, "plain", 1.0)         # takes the copy's own colour (washed walls)
LATER = Tone(0xb8664a, "brick", 0.92)
PLINTH = Tone(0x9a4e3c, "stone", 0.9)
TEAKB = Tone(0x7a4a2c, "planks", 0.65)
TEAKD = Tone(0x5a3522, "planks", 0.68)
CANEW = Tone(0xd8b272, "weave", 0.92)
CANED = Tone(0xb08a50, "weave", 0.94)
BRASSB = Tone(0xe0ac44, "clean", 0.3, 0.85)
ROPEB = Tone(0xd8c49a, "weave", 0.8)
POLE = Tone(0x96683c, "wood", 0.75)
CREAM = Tone(0xfaf4e6, "clean", 0.7)
GREENS, BLUES, MAROON, TURMC = 0x2f8a66, 0x2f6f9a, 0x9a3444, 0xe8a830
paint = lambda c: Tone(c, "planks", 0.6)
W = lambda x, y, w=1.0, h=1.25, c=GREENS, kind="rect", **k: win(x, y, w, h, kind, tone=paint(c), trim=TEAKB, **k)
D = lambda x, y, w=1.2, h=2.2, c=GREENS, **k: door(x, y, w, h, "rect", tone=paint(c), trim=TEAKB, **k)


def tiled(s, w, d, y, h, over=1.0, ridge=0.62, tone=TILE, x=0.0, z=0.0, ry=0.0, gablets=True):
    """The backwaters' roof: tiles in rows, a carved gable standing up at both ends of the ridge with a brass point on it."""
    roof(s, w, d, y, h, tone, over, ridge, 0.0, 1.14, 0.42, under=TEAKD, cap=TILED, t=0.16, x=x, z=z, ry=ry)
    if not gablets:
        return
    with s.at(x, 0, z, ry=ry):
        c = ridge * w / 2
        gh = h * 0.46
        half = (d / 2 + over) * 0.46
        for e in (0, math.pi):
            with s.at(0, 0, 0, ry=e):
                # (Its own little roof runs out along the ridge, past the slope of the end.)
                x1 = c + (w / 2 + over - c) * 0.46
                yb, yt = y + h - gh, y + h + 0.1
                for sg in (-1, 1):
                    q = [(c - 0.2, yt, 0), (x1 + 0.35, yt, 0), (x1 + 0.35, yb, sg * half), (c - 0.2, yb, sg * half)]
                    s.quad(*(q if sg < 0 else q[::-1]), tone, under=TEAKD)
                    s.rod([(x1 + 0.35, yt, 0), (x1 + 0.35, yb - 0.05, sg * half)], 0.1, CREAM, seg=(5, 4, 3)[s.q])
                with s.at(x1, 0, 0, ry=math.pi / 2):
                    s.m.slab([(-half * 0.94, yb), (half * 0.94, yb), (0, yt - 0.06)], -0.12, 0.12, TEAKB, b=0, r=0.0, n=1, bn=1)
                    if s.q < 2:
                        s.m.slab([(-half * 0.6, yb + 0.12), (half * 0.6, yb + 0.12), (0, yb + gh * 0.72)], 0.01, 0.07, paint(TURMC), b=0, r=0.0, n=1, bn=1)
                        for i in range(5):
                            u = (i - 2) / 2
                            s.rod([(u * half * 0.55, yb + 0.1, 0.12), (0, yb + gh * 0.72, 0.12)], 0.035, TEAKD, seg=3, caps=False)
                s.lathe(None, BRASSB, x1 + 0.35, 0, smooth=np.array([(0.05, yt), (0.13, yt + 0.12), (0.05, yt + 0.24), (0.02, yt + 0.55)]), seg=(8, 5, 4)[s.q])


def posts(s, xs, z, y0, y1, r=0.13, tone=TEAKB):
    """Turned posts: a square foot, a round belly, a carved head."""
    for x in xs:
        if s.q == 2:
            s.rod([(x, y0, z), (x, y1, z)], r, tone, seg=4, caps=False)
            continue
        H = y1 - y0
        s.box(x - r * 1.5, y0, z - r * 1.5, r * 3, 0.3, r * 3, PLINTH, n=0)
        s.lathe(None, tone, x, z, smooth=np.array([(r * 1.3, y0 + 0.3), (r * 0.8, y0 + 0.42), (r * 1.25, y0 + H * 0.4), (r * 0.8, y0 + H * 0.72), (r * 1.3, y1 - 0.24), (r * 1.3, y1 - 0.12)]), seg=(10, 6)[s.q])
        s.box(x - 0.34, y1 - 0.14, z - r * 1.3, 0.68, 0.14, r * 2.6, tone, n=0)


def seat(s, x0, x1, z, y):
    """A bench with a leaning back between two posts of a veranda."""
    s.box(x0, y + 0.38, z - 0.24, x1 - x0, 0.08, 0.46, TEAKB, n=0)
    if s.q == 2:
        return
    n = max(3, int((x1 - x0) / (0.22 if s.q == 0 else 0.6)))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        s.rod([(x, y + 0.44, z + 0.2), (x, y + 0.98, z + 0.42)], 0.03, TEAKB, seg=3, caps=False)
    s.rod([(x0, y + 1.0, z + 0.43), (x1, y + 1.0, z + 0.43)], 0.05, TEAKB, seg=(5, 3)[s.q])


def base(s, w, d, h=0.5, front=0.0, z=0.0):
    s.box(-w / 2, 0, z - d / 2, w, h, d + front, PLINTH, b=0.03, n=n_(s), skip="y")
    s.box(-w / 2 - 0.08, h - 0.1, z - d / 2 - 0.08, w + 0.16, 0.12, d + front + 0.16, CREAM, n=0)


def treads(s, x, z, y, w=1.8, n=3):
    for i in range(n):
        s.box(x - w / 2, 0, z + i * 0.32, w, y * (1 - i / n) - 0.02, 0.33, PLINTH, n=0, skip="y")


def tileHouse(s):
    """A house with a veranda all along its front, a leaning bench, a tulsi pot's worth of green, one deep red roof."""
    w, d = 9.2, 5.8
    base(s, w + 0.6, d, 0.5, 2.4)
    storey(s, w, d, 0.5, 3.4, WASHW, {"f": [W(-3.1, 1.3), D(0, 0.54), W(3.1, 1.3)], "r": [W(-1.2, 1.3), W(1.2, 1.3)], "l": [W(0, 1.3)], "b": [W(-2.6, 1.3), W(0, 1.3), W(2.6, 1.3)]}, deep=0.3, trim=TEAKB)
    posts(s, (-4.5, -1.6, 1.6, 4.5), d / 2 + 2.1, 0.5, 3.0)
    s.box(-4.9, 2.98, d / 2 + 1.98, 9.8, 0.18, 0.24, TEAKB, n=0)
    seat(s, -4.3, -1.8, d / 2 + 2.0, 0.5)
    seat(s, 1.8, 4.3, d / 2 + 2.0, 0.5)
    tiled(s, w + 0.4, d + 2.4, 3.3, 3.5, 0.9, z=1.2)
    treads(s, 0, d / 2 + 2.4, 0.5)
    for x, i in ((-4.6, 0), (4.6, 1)):
        pot_plant(s, x, 0.0, d / 2 + 3.0, 0.22, i) if s.q < 2 else None
    s.lay(11.4, 10.4, 7)


def courtHouse(s):
    """Two wings with their gables to the street and a low hall between them, an open court in front with a lotus stone."""
    base(s, 11.8, 9.0, 0.5)
    for x in (-4.0, 4.0):
        with s.at(x, 0, 0):
            storey(s, 3.6, 8.4, 0.5, 3.7, WASHW, {"f": [W(0, 1.3, 1.5, 1.4, MAROON)], "r": [W(-2, 1.4), W(1, 1.4)] if x > 0 else [D(2.4, 0.54, c=MAROON)], "l": [W(-1, 1.4), W(2, 1.4)] if x < 0 else [D(-2.4, 0.54, c=MAROON)], "b": [W(0, 1.4)]}, deep=0.3, trim=TEAKB)
            tiled(s, 8.4, 3.6, 3.6, 2.7, 0.8, 0.66, ry=math.pi / 2)
    storey(s, 4.6, 3.6, 0.5, 3.4, WASHW, {"f": [D(0, 0.54, 1.5, 2.3, TURMC)], "r": [], "l": [], "b": [W(0, 1.4)]}, cz=-2.2, deep=0.3, trim=TEAKB)
    roof(s, 4.8, 3.6, 3.3, 1.9, TILE, 0.7, 1.0, 0.0, 1.0, 0.42, under=TEAKD, cap=TILED, t=0.16, z=-2.2)
    posts(s, (-1.5, 1.5), 0.2, 0.5, 2.9)
    s.box(-2.1, 2.86, 0.08, 4.2, 0.18, 0.24, TEAKB, n=0)
    s.quad((-2.2, 2.9, 0.7), (2.2, 2.9, 0.7), (2.2, 3.7, -0.6), (-2.2, 3.7, -0.6), TILE, under=TEAKD)
    s.box(-0.5, 0.5, 2.4, 1.0, 0.7, 1.0, CREAM, b=0.05, n=n_(s))
    s.ball(0, 1.45, 2.9, 0.42, Tone(0x4f9a48, "turf", 0.9), seg=(9, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
    treads(s, 0, 4.5, 0.5)
    s.lay(13.2, 11, 6.6)


def boatBarn(s):
    """The boatbuilder's: posts, a high tiled roof, and under it a long black boat with its ribs still bare."""
    w, d = 7.2, 10.4
    s.box(-w / 2, 0, -d / 2, w, 0.12, d, Tone(0xb89a70, "gravel", 0.95), n=0)
    for z in (-4.9, -1.65, 1.65, 4.9):
        for x in (-3.3, 3.3):
            s.rod([(x, 0, z), (x, 4.0, z)], 0.17, TEAKB, seg=(8, 5, 4)[s.q])
            s.rod([(x, 2.9, z), (x * 0.62, 4.0, z)], 0.09, TEAKB, seg=(5, 4, 3)[s.q])
        s.box(-3.6, 3.9, z - 0.13, 7.2, 0.24, 0.26, TEAKB, n=0)
    storey(s, w - 0.6, 0.3, 0.12, 3.8, LATER, {"f": [], "b": [], "r": [], "l": []}, cz=-4.9, deep=0.1)
    tiled(s, d, w, 4.1, 3.4, 0.8, 0.8, ry=math.pi / 2)
    with s.at(0, 1.05, 0.2, ry=-math.pi / 2):
        hull(s, 8.6, 1.7, 0.85, Tone(0x3a2c26, "planks", 0.6), deck=TEAKB, rail=BRASSB, low=0.35, sheer=1.1, stern=0.4, blunt=1.8)
        for i in range((9, 5, 0)[s.q]):
            x = -3.0 + i * 6.0 / 8
            s.rod([(x, 0.2, -0.74), (x, 1.35, -0.86)], 0.05, POLE, seg=4)
            s.rod([(x, 0.2, 0.74), (x, 1.35, 0.86)], 0.05, POLE, seg=4)
    for z in (-2.4, 2.8):
        for q in (-1, 1):
            s.rod([(q * 0.95, 0.1, z), (q * 0.3, 0.95, z)], 0.1, POLE, seg=(5, 4, 3)[s.q])
    for i in range(4):
        s.box(2.2, 0.12 + i * 0.2, -3.2, 0.8, 0.16, 4.4, [TEAKB, POLE][i % 2], n=0)
    s.lay(9.2, 12.4, 8.2)


def spiceShop(s):
    """The spice shop: sacks of red, yellow and green at an open front, rooms above with a carved balcony."""
    w, d = 8.4, 6.6
    base(s, w, d, 0.3, 1.2)
    storey(s, w, d, 0.3, 3.5, WASHW, {"f": [shop(-2.1, 0.9, 3.2, 1.9, seed=61, roll=False), D(1.0, 0.34, 1.2, 2.3, MAROON), shop(3.0, 0.9, 1.7, 1.9, seed=62, roll=False)], "r": [W(-1.6, 1.3), W(1.4, 1.3)], "l": [W(0, 1.3)], "b": [W(-2, 1.3), W(2, 1.3)]}, deep=0.34, trim=TEAKB)
    storey(s, w, d, 3.5, 6.5, WASHW, {"f": [W(-2.6, 4.4, 1.1, 1.5, BLUES), D(0, 3.6, 1.2, 2.2, BLUES), W(2.6, 4.4, 1.1, 1.5, BLUES)], "r": [W(-1.6, 4.5), W(1.4, 4.5)], "l": [W(0, 4.5)], "b": [W(-2, 4.5), W(2, 4.5)]}, deep=0.3, trim=TEAKB)
    s.box(-w / 2, 3.42, d / 2 - 0.05, w, 0.16, 1.5, TEAKD, n=0)
    posts(s, (-4.0, -1.35, 1.35, 4.0), d / 2 + 1.2, 0.3, 3.42, 0.11)
    posts(s, (-4.0, -1.35, 1.35, 4.0), d / 2 + 1.2, 3.58, 6.1, 0.1)
    rails(s, [(-4.0, d / 2 + 1.25), (4.0, d / 2 + 1.25)], 3.58, TEAKB) if s.q < 2 else s.box(-4.0, 3.58, d / 2 + 1.2, 8.0, 0.8, 0.06, TEAKB, n=0)
    tiled(s, w, d + 1.2, 6.3, 3.0, 0.8, z=0.6)
    for i in range(6):
        x = -3.6 + i * 0.78 + (1.6 if i > 3 else 0)
        s.cyl(x, 0.3, d / 2 + 0.75, 0.32, 0.5, Tone(0xe6d6b0, "canvas", 0.95), top=0.36, seg=(11, 7, 5)[s.q], n=0)
        s.ball(x, 0.78, d / 2 + 0.75, 0.32, Tone([0xd8402a, 0xf0b42a, 0x6f8f3a, 0x8a5230, 0xe8d8a8, 0xc85a24][i], "turf", 0.95), sy=0.5, seg=(11, 7, 5)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(10, 9.6, 9.6)


def teaStall(s):
    """The tea stall: a hut of cane under a tiled roof, kettles steaming on its counter, two benches, a blue shutter propped open."""
    w, d = 4.6, 4.0
    with s.at(-1.0, 0, -0.6):
        base(s, w, d, 0.24)
        s.box(-w / 2, 0.24, -d / 2, w, 2.6, 0.16, CANEW, n=0)
        for x in (-w / 2, w / 2 - 0.16):
            s.box(x, 0.24, -d / 2, 0.16, 2.6, d, CANEW, n=0)
        s.box(-w / 2, 0.24, d / 2 - 0.2, w, 0.9, 0.2, paint(BLUES), n=0)
        s.box(-w / 2 - 0.1, 1.14, d / 2 - 0.4, w + 0.2, 0.1, 0.7, TEAKB, n=0)
        for x in (-w / 2 + 0.05, w / 2 - 0.05):
            s.rod([(x, 1.2, d / 2), (x, 2.9, d / 2)], 0.08, TEAKB, seg=(6, 4, 3)[s.q])
        for x, r in ((-1.3, 0.24), (-0.6, 0.18)):
            s.lathe(None, BRASSB, x, d / 2 - 0.1, smooth=np.array([(r * 0.7, 1.24), (r, 1.24 + r * 0.7), (r * 0.5, 1.24 + r * 1.6), (0.02, 1.24 + r * 1.9)]), seg=(11, 7, 5)[s.q])
        for i in range((5, 3, 0)[s.q]):
            s.cyl(0.3 + i * 0.22, 1.24, d / 2 - 0.05, 0.07, 0.18, Tone(0xc87a3a, "clean", 0.2), seg=6, n=0)
        for i in range((6, 4, 2)[s.q]):
            s.rod([(-1.9 + i * 0.7, 2.75, d / 2 - 0.15), (-1.9 + i * 0.7, 2.15, d / 2 - 0.1)], 0.13, Tone([0xf0c83c, 0x7aa83c][i % 2], "clean", 0.7), seg=(6, 4, 3)[s.q], scale=[0.3, 1.0, 0.7])
        tiled(s, w, d, 2.8, 2.0, 0.9)
    for x, z in ((2.6, 0.3), (0.0, 3.0)):
        s.box(x - 1.0, 0.42, z - 0.2, 2.0, 0.09, 0.4, TEAKB, n=0)
        for q in (-0.8, 0.8):
            s.box(x + q - 0.06, 0, z - 0.16, 0.12, 0.42, 0.32, TEAKD, n=0)
    s.lay(8.4, 7, 5.2)


def jettyHouse(s):
    """A house of wood on short posts, its wide deck railed, cane blinds half let down, a slim boat hung under the eaves."""
    w, d = 7.4, 5.6
    for x in (-3.5, -1.2, 1.2, 3.5):
        for z in (-2.7, 0, 2.7, 4.9):
            s.rod([(x, 0, z), (x, 0.95, z)], 0.15, TEAKD, seg=(6, 4, 3)[s.q], caps=False)
    deck(s, -4.2, -3.1, 4.2, 5.2, 1.0, TEAKB)
    storey(s, w, d, 1.0, 3.9, Tone(0xffffff, "planks", 0.7), {"f": [W(-2.4, 1.8, 1.3, 1.3, TURMC), D(0, 1.04, c=TURMC), W(2.4, 1.8, 1.3, 1.3, TURMC)], "r": [W(0, 1.8, 1.4, 1.3, TURMC)], "l": [W(0, 1.8, 1.4, 1.3, TURMC)], "b": [W(-2, 1.8), W(2, 1.8)]}, deep=0.2, trim=TEAKD)
    posts(s, (-4.0, -1.4, 1.4, 4.0), 5.0, 1.0, 3.5, 0.1)
    for x0, x1 in ((-3.9, -1.5), (1.5, 3.9)):
        rails(s, [(x0, 5.0), (x1, 5.0)], 1.0, TEAKB) if s.q < 2 else s.box(x0, 1.0, 4.97, x1 - x0, 0.8, 0.06, TEAKB, n=0)
        s.box(x0, 2.6, 5.06, x1 - x0, 0.85, 0.05, CANEW, n=0)
    tiled(s, w + 0.6, d + 2.2, 3.7, 3.1, 0.8, z=1.05)
    for i in range(4):
        s.box(-0.8, 1.0 * (1 - (i + 1) / 4.4), 5.2 + i * 0.3, 1.6, 0.1, 0.32, TEAKB, n=0)
    s.lay(9.8, 11, 7.2)


def schoolHouse(s):
    """The school: a long yellow front with five arches, a bell in a small tower over the door."""
    w, d = 12.0, 6.0
    base(s, w, d, 0.4, 1.8)
    storey(s, w, d, 0.4, 3.6, WASHW, {"f": [W(-4.4, 1.2, 1.2, 1.4, BLUES), W(-2.2, 1.2, 1.2, 1.4, BLUES), D(0, 0.44, 1.5, 2.3, BLUES), W(2.2, 1.2, 1.2, 1.4, BLUES), W(4.4, 1.2, 1.2, 1.4, BLUES)], "r": [W(0, 1.3)], "l": [W(0, 1.3)], "b": [W(-4, 1.3), W(-1.4, 1.3), W(1.4, 1.3), W(4, 1.3)]}, deep=0.3, trim=TEAKB)
    with s.at(0, 0, d / 2 + 1.5):
        wall(s, w, 0.4, 3.5, [gap(-4.8 + i * 2.4, 0.42, 1.8, 2.7, "round") for i in range(5)], CREAM, 0.3, trim=None)
    tiled(s, w, d + 1.8, 3.5, 3.0, 0.8, 0.7, z=0.9)
    with s.at(0, 5.0, 1.6):
        s.box(-0.95, 0, -0.95, 1.9, 1.7, 1.9, CREAM, n=0)
        for x in (-0.8, 0.8):
            for z in (-0.8, 0.8):
                s.rod([(x, 1.7, z), (x, 3.1, z)], 0.1, TEAKB, seg=(6, 4, 3)[s.q])
        s.lathe(None, BRASSB, smooth=np.array([(0.42, 2.0), (0.3, 2.3), (0.18, 2.7), (0.02, 2.8)]), seg=(12, 7, 5)[s.q])
        roof(s, 1.9, 1.9, 3.1, 1.5, TILE, 0.4, 0.02, 0, 1.1, 0.4, under=TEAKD, cap=TILED, t=0.12)
    treads(s, 0, d / 2 + 1.8, 0.4, 2.2, 2)
    s.lay(13.8, 9.8, 9.8)


NEAR = [tileHouse, courtHouse, boatBarn, spiceShop, teaStall, jettyHouse, schoolHouse]


# ---------- The grown city ----------

def verandaFlats(s):
    """Six floors of deep verandas under one great tiled roof."""
    w, d, n, fh = 15.0, 8.6, 6, 3.05
    s.box(-w / 2, 0, -d / 2, w, 0.5 + n * fh, d - 1.6, WASHW, n=0, skip="y")
    for j in range(n):
        y = 0.5 + j * fh
        for r in (0, math.pi):
            with s.at(0, 0, 0, ry=r):
                z = d / 2 - 1.6 if r == 0 else d / 2
                for i in range(5):
                    s.pane(-6.0 + i * 3.0, y + 0.55, 1.9, 1.9, z + 0.03, "room" if j else "shop")
        s.box(-w / 2 - 0.2, y - 0.12, -d / 2 - 0.15, w + 0.4, 0.24, d + 0.3, CREAM, n=0)
        if s.q < 2 and j:
            s.box(-w / 2, y + 0.12, d / 2 - 0.12, w, 0.7, 0.1, CANEW if j % 2 else paint(GREENS), n=0)
    for i in range(6):
        s.rod([(-7.4 + i * 2.96, 0.3, d / 2 - 0.1), (-7.4 + i * 2.96, 0.5 + n * fh, d / 2 - 0.1)], 0.16, TEAKB, seg=(7, 4, 3)[s.q])
    for q in (-1, 1):
        with s.at(0, 0, -0.8, ry=q * math.pi / 2):
            for i in range(2):
                for j in range(n):
                    s.pane(-1.6 + i * 3.2, 1.05 + j * fh, 1.4, 1.7, w / 2 + 0.03, "room")
    tiled(s, w, d, 0.5 + n * fh, 4.6, 1.1, 0.7)
    s.lay(17.4, 11.2, 24)


def tierFlats(s):
    """Three houses' worth of flats one on another, each smaller, each with its own skirt of tiles."""
    y = 0.4
    for k, (w, d, n) in enumerate(((15.0, 9.0, 3), (11.6, 7.4, 2), (8.2, 5.8, 2))):
        h = n * 3.05
        s.box(-w / 2, y - 0.4 if k == 0 else y - 1.2, -d / 2, w, h + (0.4 if k == 0 else 1.2), d, WASHW, n=0, skip="y")
        for r in range(4):
            W_, D_ = (w, d) if r % 2 == 0 else (d, w)
            with s.at(0, 0, 0, ry=r * math.pi / 2):
                mm = max(1, int(W_ / 2.6))
                for i in range(mm):
                    for j in range(n):
                        s.pane((i - (mm - 1) / 2) * W_ / mm, y + 0.65 + j * 3.05, 1.5, 1.7, D_ / 2 + 0.03, "room" if j or k else "shop")
        for j in range(1, n):
            course(s, w, d, y + j * 3.05, 0.14, 0.2, CREAM)
        y += h
        if k < 2:
            roof(s, w, d, y, 1.7, TILE, 1.1, 0.6, 0, 1.0, 0.42, under=TEAKD, cap=TILED, t=0.16)
            y += 1.2
    tiled(s, 8.2, 5.8, y, 3.6, 1.0, 0.6)
    s.lay(17.4, 11.4, 30)


def boatHall(s):
    """The great hall: a roof like the keel of a long racing boat turned over, ribs of teak, both ends curling up to a brass point."""
    n = (30, 16, 8)[s.q]
    k = (10, 6, 3)[s.q]
    L = 15.0
    s.box(-13.2, 0, -6.6, 26.4, 0.6, 13.2, PLINTH, b=0.05, n=n_(s), skip="y")
    s.box(-11.4, 0.6, -4.6, 22.8, 4.2, 9.2, Tone(0xffffff, "curtain", 1.0), n=0, skip="yY")
    for q in range(-4, 5):
        for z in (-5.9, 5.9):
            s.rod([(q * 2.9, 0.6, z), (q * 2.9, 4.9, z * 0.985)], 0.2, TEAKB, seg=(8, 5, 4)[s.q])
    def f(u, v, sg):
        t = 2 * u - 1
        half = 7.4 * np.clip(1 - np.abs(t) ** 2.6, 0, 1) ** 0.8 + 0.12
        ridge = 11.6 + 5.2 * np.abs(t) ** 3.2
        low = 4.3 + 9.5 * np.abs(t) ** 4.5
        a = v * math.pi / 2
        return np.stack([t * L, low + (ridge - low) * np.sin(a) ** 0.9, sg * half * np.cos(a)], -1)
    for sg in (-1, 1):
        g = (lambda u, v: f(u, v, 1)) if sg > 0 else (lambda u, v: f(1 - u, v, -1))
        s.sheet(g, n, k, TILE)
        s.sheet(lambda u, v, g=g: g(1 - u, v * 0.99) - np.array([0, 0.25, 0]), n, k, TEAKD)
        for i in range(0, n + 1, (2, 2, 4)[s.q]):
            u = np.full(7, i / n)
            s.rod(f(u, np.linspace(0, 1, 7), sg) + (0, 0.06, 0), 0.13, TILED, seg=(5, 4, 3)[s.q])
    u = np.linspace(0, 1, n + 1)
    s.rod(f(u, 0 * u + 1.0, 1) + (0, 0.1, 0), 0.32, TEAKB, seg=(7, 5, 4)[s.q])
    for q in (-1, 1):
        s.ball(q * L, 17.0, 0, 0.6, BRASSB, seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.lay(30.4, 15, 17.6)


def oarTower(s):
    """A tower like an oar stood on its handle: slim below, a broad blade above, ribs of warm wood from foot to tip."""
    n, k, fh = 30, (22, 14, 10)[s.q], 3.1
    foot(s, 9.0, 4.0, CREAM, 4)
    a = np.arange(k) / k * TAU
    def at(j):
        t = j / n
        w = 3.2 + 2.6 * math.sin(min(1, max(0, (t - 0.28) / 0.72)) * math.pi) ** 0.8 * (t > 0.28)
        w *= 1 if t < 0.86 else math.sqrt(max(0.05, 1 - ((t - 0.86) / 0.145) ** 2))
        return np.stack([np.cos(a) * w, np.sin(a) * (3.0 - 1.0 * t)], 1)
    loft(s, at, 4.0, n, fh)
    ribs(s, at, 4.0, n, fh, range(0, k, 2), Tone(0xc8823e, "clean", 0.55), r=0.24, out=0.12)
    s.rod([(0, 4 + n * fh - 1, 0), (0, 4 + n * fh + 6, 0)], 0.25, BRASSB, seg=(7, 4, 3)[s.q], scale=[1, 0.2])
    s.lay(12, 8, 104)


def leafSpire(s):
    """Three tall leaves that lean together, green glass between their pale edges."""
    n, fh = 28, 3.1
    foot(s, 11.0, 4.0, PLINTH, 4)
    for i, (H, sc) in enumerate(((28, 1.0), (23, 0.9), (18, 0.82))):
        a0 = i / 3 * TAU + 0.4
        k = (12, 8, 6)[s.q]
        b = np.arange(k) / k * TAU
        P = np.stack([np.cos(b) * 3.3 * sc, np.sin(b) * 1.7 * sc], 1)
        c, sn = math.cos(a0), math.sin(a0)
        def at(j, H=H, P=P, c=c, sn=sn):
            t = j / H
            r = (0.72 + 0.5 * math.sin(t * math.pi * 0.86)) * (1 if t < 0.8 else math.sqrt(max(0.03, 1 - ((t - 0.8) / 0.205) ** 2)))
            Q = P * r
            off = 2.9 * (1 - 0.55 * t ** 1.5)
            x, z = Q[:, 0], Q[:, 1] + off
            return np.stack([x * c + z * sn, -x * sn + z * c], 1)
        loft(s, at, 4.0, H, fh)
        ribs(s, at, 4.0, H, fh, (0, k // 2), CREAM, r=0.4, out=0.15)
    s.lay(13, 13, 92)


def lampTower(s):
    """A tower of stacked round lamps: bands of cane-coloured screens, a tiled brim under each, a brass top."""
    k, fh = (24, 14, 10)[s.q], 3.1
    foot(s, 10.0, 4.0, CREAM, 4)
    a = np.arange(k) / k * TAU
    ring_ = np.stack([np.cos(a), np.sin(a)], 1)
    j0 = 0
    for m, r in ((6, 4.6), (6, 4.2), (5, 3.8), (5, 3.3), (4, 2.7)):
        def at(j, m=m, r=r, j0=j0):
            t = (j) / m
            return ring_ * r * (0.9 + 0.16 * math.sin(t * math.pi))
        loft(s, at, 4.0 + j0 * fh, m, fh)
        ribs(s, at, 4.0 + j0 * fh, m, fh, range(0, k, 2), Tone(0xb08a50, "clean", 0.7), r=0.14, out=0.06)
        y = 4.0 + (j0 + m) * fh
        s.lathe(None, TILE, smooth=np.array([(r * 1.32, y - 0.5), (r * 1.05, y + 0.25), (r * 0.8, y + 1.1)]), seg=k)
        s.lathe([(r * 0.8, y - 0.42), (r * 1.32, y - 0.52)], TEAKD, r=0.0, n=0, seg=k)
        j0 += m
    y = 4.0 + j0 * fh
    s.lathe(None, TILE, smooth=np.array([(2.9, y + 0.2), (1.6, y + 2.0), (0.4, y + 4.4), (0.1, y + 5.2)]), seg=k)
    s.lathe(None, BRASSB, smooth=np.array([(0.3, y + 5.0), (0.6, y + 5.8), (0.25, y + 6.5), (0.05, y + 8.6)]), seg=(10, 6, 4)[s.q])
    s.lay(12.4, 12.4, y + 9)


# The lift net, about 40 metres high: what stands still, and what dips (turning about the axle at the top of the posts, 14 up).
NETY = 14.0


def netfoot(s):
    """A stage of poles in the water, two leaning masts, the axle between them. y 0 the water; the net goes out along +z."""
    for x in (-5, 5):
        for z in (-9, -4.5, 0):
            s.rod([(x, -6, z), (x, 3.0, z)], 0.44, POLE, seg=(8, 5, 4)[s.q])
    for z in (-9, -4.5, 0):
        s.rod([(-6.4, 2.7, z), (6.4, 2.7, z)], 0.34, POLE, seg=(6, 4, 3)[s.q])
    for i in range((13, 8, 4)[s.q]):
        m = (13, 8, 4)[s.q]
        s.box(-6.0 + i * 12 / m, 2.95, -10.4, 12 / m - (0.16 if s.q < 2 else 0.0), 0.2, 11.4, TEAKB, n=0)
    for q in (-1, 1):
        s.rod([(q * 6.2, 3.0, 0.4), (q * 3.4, NETY + 0.9, 0)], 0.55, POLE, seg=(9, 5, 4)[s.q], scale=[1.1, 0.8])
        s.rod([(q * 5.6, 3.0, -8.6), (q * 3.5, NETY + 0.4, -0.2)], 0.44, POLE, seg=(8, 5, 4)[s.q], scale=[1.1, 0.8])
        s.rod([(q * 5.85, 7.2, -4.4), (q * 4.9, 7.2, 0.3)], 0.26, POLE, seg=(6, 4, 3)[s.q])
        for i in range((4, 2, 0)[s.q]):
            s.torus(q * 3.4, NETY - 0.5 + i * 0.3, 0, 0.55, 0.09, ROPEB, seg=10, tube=4)
    s.rod([(-4.6, NETY, 0), (4.6, NETY, 0)], 0.36, TEAKB, seg=(9, 6, 4)[s.q])
    # A little hut for whoever works it.
    s.box(-1.9, 3.15, -9.6, 3.8, 2.1, 3.2, CANEW, n=0)
    s.pane(0, 3.3, 1.0, 1.7, -6.37, "room")
    roof(s, 3.8, 3.2, 5.2, 1.6, TILE, 0.6, 0.5, 0, 1.0, 0.42, under=TEAKD, cap=TILED, t=0.12, z=-8.0)
    s.ball(5.4, 4.6, 0.6, 0.42, Tone(0xffc870, "clean", 0.3, g=1.0), seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(13, 13, 15)


def netarm(s):
    """What dips: the long arm, the four bent poles, the net between them, stones on ropes behind. Its axle is at 0, 0, 0."""
    seg = (8, 5, 4)[s.q]
    for q in (-1, 1):
        s.rod([(q * 3.0, 0, 0), (q * 1.4, 11.5, 13.0), (0, 21.0, 24.0)], 0.55, POLE, seg=seg, scale=[1.1, 0.85, 0.6])
        s.rod([(q * 3.0, 0, 0), (q * 2.2, 4.6, -7.4)], 0.55, POLE, seg=seg)
        for i in range(3):
            z = -2.6 - i * 2.2
            s.rod([(q * (2.9 - i * 0.24), -z * 0.62, z), (q * (2.9 - i * 0.24), -z * 0.62 - 4.4 + i * 0.7, z)], 0.07, ROPEB, seg=3, caps=False)
            s.ball(q * (2.9 - i * 0.24), -z * 0.62 - 4.8 + i * 0.7, z, 0.68, Tone(0x9a958c, "stone", 0.95), sy=1.15, seg=(9, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
    for i in range(1, (7, 5, 3)[s.q]):
        k = i / (7, 5, 3)[s.q]
        s.rod([(-(3.0 - 3.0 * k), 21 * k ** 0.97, 24 * k), (3.0 - 3.0 * k, 21 * k ** 0.97, 24 * k)], 0.21, POLE, seg=(5, 4, 3)[s.q])
    s.rod([(-2.4, 4.6, -7.4), (2.4, 4.6, -7.4)], 0.39, POLE, seg=(6, 4, 3)[s.q])
    # The four poles bend down from the arm's end to the corners of the net, which hangs in a wide bowl.
    top = np.array([0, 20.6, 23.6])
    C = [np.array([sx * 9.6, 6.4, 23.6 + sz * 9.6]) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for c in C:
        t = np.linspace(0, 1, (9, 6, 4)[s.q])[:, None]
        P = top + (c - top) * t + np.array([0, 4.6, 0]) * (4 * t * (1 - t)) * 0.7
        s.rod(P, 0.24, POLE, seg=(6, 4, 3)[s.q], scale=list(np.linspace(1.2, 0.5, len(t))))
    def net(u, v):
        x, z = 2 * u - 1, 2 * v - 1
        pull = 1 - 0.1 * (1 - np.abs(x) * np.abs(z)) * np.maximum(np.abs(x), np.abs(z))
        return np.stack([x * 9.6 * pull, 6.4 - 4.6 * (1 - np.maximum(np.abs(x), np.abs(z)) ** 2.0) - 0.9 * (1 - np.minimum(np.abs(x), np.abs(z))) * 1.0, 23.6 + z * 9.6 * pull], -1)
    m = (18, 10, 6)[s.q]
    line = Tone(0xf6eedc, "clean", 0.9)
    t = np.linspace(0, 1, (15, 9, 5)[s.q])
    for i in range(m + 1):
        k = i / m
        r = 0.14 if i in (0, m) else (0.05, 0.075, 0.11)[s.q]
        s.rod(net(0 * t + k, t), r, line, seg=3, caps=False)
        s.rod(net(t, 0 * t + k), r, line, seg=3, caps=False)
    s.lay(20, 42, 24)


BLOCKS = [verandaFlats, tierFlats, boatHall, oarTower, leafSpire, lampTower, netfoot, netarm]
