"""
The snowy mountain town (phase 36): timber chalets with wide roofs and carved balconies, an inn, painted houses with
shutters, a clock tower, a cable car up the slope; later grand hotels with copper roofs, larch towers and towers like
peaks of ice. (Loose snow is laid on every roof by the shader: lux.ts, uTop.)
blender -b -P models/snow.py -- <raw out> [draft] [only=chaletA,cabin]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402

SNOW = Tone(0xf3f7fb, "concrete", 0.8)
LARCH = Tone(0xa06a3c, "planks", 0.7)
DARKW = Tone(0x5f4029, "planks", 0.75)
BEAM = Tone(0x4c3322, "wood", 0.7)
LOG = Tone(0x8a5c36, "wood", 0.7)
FIELD = Tone(0x8b8f96, "stone", 0.85)
VERDI = Tone(0x5f9c8c, "seam", 0.55, 0.25)
SHUT = [0x2f6a4c, 0xa83a30, 0x2f5f8f, 0x7a4a2c]
CURTAIN = Tone(0xffffff, "curtain", 1.0)
NIGHTY = Tone(0xffb84a, "clean", 0.3, g=1.0)


def shutters(s, W, y0, floors, fh, bays, colour, style=SASH, skip=()):
    """Painted boards at both sides of every window."""
    if s.q == 2:
        return
    wx, w0, w1 = STYLES[style][:3]
    cw = W / bays
    w = cw * (1 - 2 * wx)
    k = min(0.42, cw * wx * 0.8)
    with s.trim():
        for j in range(floors):
            for i in range(bays):
                if (i, j) in skip:
                    continue
                x = -W / 2 + (i + 0.5) * cw
                for q in (-1, 1):
                    s.box(x + q * (w / 2 + k / 2 + 0.03) - k / 2, y0 + (j + w0) * fh, 0, k, (w1 - w0) * fh, 0.07, Tone(colour, "planks", 0.6), b=0, n=0, skip="z")


def flowers(s, x, y, w, z, red=True):
    """A box of winter berries on a rail."""
    s.box(x - w / 2, y, z, w, 0.24, 0.26, BEAM, b=0.02, n=n_(s))
    for i in range(int(w / 0.4) if s.q == 0 else 0):
        s.ball(x - w / 2 + 0.2 + i * 0.4, y + 0.3, z + 0.13, 0.2, LEAFY.but(c=[0x3f7a3c, 0xd0402e, 0x4f8a44][i % 3]), seg=6, rings=4)


def alp(s, w, d, y, h, over=1.2, wall=PPLANK, tone=SLATE, ridge="z", x=0.0, z=0.0):
    """A wide alpine roof: thick, far over the walls, its beams showing under the gable."""
    with s.at(x, 0, z):
        s.gable(w, d, y, h, tone, wall=wall, ridge=ridge, over=over, t=0.32)
        if s.q < 2:
            with s.at(0, 0, 0, ry=0 if ridge == "z" else math.pi / 2):
                W, D = (w, d) if ridge == "z" else (d, w)
                for sg in (-1, 1):
                    for k in (-1.0, 0.0, 1.0):
                        yy = y + h * (1 - abs(k)) - (0.36 if k == 0 else 0.16)
                        s.cbox(k * (W / 2 - 0.1), yy, sg * (D / 2 + over * 0.45), 0.2, 0.24, over * 0.9, BEAM, b=0.02, n=n_(s))


def chaletA(s):
    """The chalet: a stone ground floor, two of timber, a carved balcony all along its front, a low wide gable."""
    w, d, g, fh = 9.4, 8.4, 2.9, 2.7
    s.body(w, d, 0, 1, g, 4, 3, FIELD, skip={"f": {(1, 0)}, "b": {(2, 0)}}, frame=WHITE)
    s.body(w, d, g, 2, fh, 4, 3, PPLANK, frame=WHITE)
    top = g + 2 * fh
    s.cbox(0, g - 0.14, 0, w + 0.24, 0.28, d + 0.24, BEAM, b=0.04, n=n_(s))
    alp(s, w, d, top, 2.9, 1.35)
    s.chimney(w * 0.24, -1.2, top + 1.0, 2.6, tone=FIELD)
    corners(s, w, d, g, top, BEAM)
    at, W = s.face("f", w, d)
    with at:
        s.door(-W / 8, 0.05, 1.3, 2.3, tone=Tone(SHUT[0], "clean", 0.45), steps=1)
        for j in (0, 1):
            y = g + j * fh + 0.05
            s.balcony(0, y, W * (1.02 if j == 0 else 0.62), 1.15, rail=BEAM, slab=BEAM, solid=LARCH, plants=False)
            if s.q < 2:
                flowers(s, 0, y + 0.72, W * (0.9 if j == 0 else 0.5), 1.17)
        shutters(s, W, g, 2, fh, 4, SHUT[1])
        s.pane(0, top + 0.75, 1.1, 1.0, 0.03)
        if s.q < 2:
            for a, b, c, e in ((-0.68, 0.62, 1.36, 0.1), (-0.68, 1.78, 1.36, 0.1), (-0.68, 0.62, 0.1, 1.26), (0.58, 0.62, 0.1, 1.26)):
                s.box(a, top + b, 0, c, e, 0.09, WHITE, b=0.02, n=n_(s), skip="z")
            for x in (-W / 2 + 0.2, W / 2 - 0.2):  # posts that carry the balconies
                s.cbox(x, 0, 1.0, 0.2, g, 0.2, BEAM, b=0.03, n=n_(s))
        if s.q == 0:  # firewood by the door
            for r in range(4):
                for i in range(7 - r):
                    with s.at(W * 0.18 + 0.12 * r + i * 0.25, 0.14 + r * 0.22, 0.05):
                        s.box(-0.1, -0.1, 0, 0.2, 0.2, 0.55, [LOG, OLD, BOARD][(i + r) % 3], n=0)
    s.lay(w + 2.4, d + 2.6, top + 3.2)


def chaletB(s):
    """A log cabin: round timbers that cross at the corners, one deep porch, a tall stone chimney."""
    w, d, fh = 7.8, 6.6, 3.0
    s.box(-w / 2 - 0.15, 0, -d / 2 - 0.15, w + 0.3, 0.45, d + 0.3, FIELD, b=0.05, n=n_(s))
    s.body(w, d, 0.45, 1, fh, 3, 2, PPLANK, skip={"f": {(1, 0)}}, frame=WHITE)
    top = 0.45 + fh
    if s.q < 2:  # the logs' ends
        k = 9 if s.q == 0 else 5
        with s.trim():
            for x in (-1, 1):
                for z in (-1, 1):
                    for i in range(k):
                        y = 0.45 + (i + 0.5) * fh / k
                        r = fh / k * 0.46
                        with s.at(x * (w / 2 - 0.02), y, z * (d / 2 + 0.16)):
                            s.box(-r, -r, -0.24, 2 * r, 2 * r, 0.48, LOG, b=r * 0.5, n=1 if s.q == 0 else 0)
    alp(s, w, d, top, 3.6, 1.0)
    s.cbox(-w / 2 - 0.5, 0, -0.6, 1.1, top + 4.2, 1.4, FIELD, b=0.08, n=n_(s))
    s.cbox(-w / 2 - 0.5, top + 4.2, -0.6, 1.35, 0.25, 1.65, STONE, b=0.04, n=n_(s))
    at, W = s.face("f", w, d)
    with at:
        s.door(0, 0.45, 1.25, 2.2, tone=Tone(SHUT[1], "clean", 0.45), steps=2)
        shutters(s, W, 0.45, 1, fh, 3, SHUT[0], skip={(1, 0)})
        s.pane(0, top + 0.7, 1.0, 1.1, 0.03)
        if s.q < 2:
            for x in (-W * 0.42, W * 0.42):
                s.cbox(x, 0, 0.92, 0.18, top + 0.4, 0.18, BEAM, b=0.03, n=n_(s))
        if s.q == 0:  # a pair of skis against the wall
            for x in (1.0, 1.16):
                s.box(x, 0.45, 0.1, 0.1, 1.9, 0.04, Tone(0x2f7fd0, "clean", 0.35), b=0.015)
    s.lay(w + 1.8, d + 2, top + 4.4)


def inn(s):
    """The inn: a plastered ground floor with an arched door, a bay window, two timber floors with balconies, a hanging sign."""
    w, d, g, fh = 12.6, 9.6, 3.5, 2.8
    s.body(w, d, 0, 1, g, 5, 3, PSTUCCO, skip={"f": {(2, 0)}, "b": {(1, 0)}}, frame=WHITE)
    s.body(w, d, g, 3, fh, 5, 3, LARCH, frame=WHITE)
    top = g + 3 * fh
    s.cbox(0, g - 0.15, 0, w + 0.3, 0.3, d + 0.3, BEAM, b=0.04, n=n_(s))
    alp(s, w, d, top, 3.8, 1.5, wall=LARCH)
    for x in (-w * 0.28, w * 0.28):
        s.chimney(x, -1.5, top + 1.4, 2.6, tone=PSTUCCO)
    corners(s, w, d, g, top, BEAM)
    at, W = s.face("f", w, d)
    with at:
        arched(s, 0, 0.05, 1.9, 2.9, WHITE, point=0.0, z=0.04, layer="shop")
        for j in range(3):
            s.balcony(0, g + j * fh + 0.05, W * (1.0, 1.0, 0.6)[j], 1.2, rail=BEAM, slab=BEAM, solid=DARKW, plants=False)
            if s.q < 2:
                flowers(s, 0, g + j * fh + 0.78, W * (0.94, 0.94, 0.5)[j], 1.22)
        shutters(s, W, g, 3, fh, 5, SHUT[0])
        shutters(s, W, 0, 1, g, 5, SHUT[0], skip={(2, 0)})
        for x in (-1.2, 1.2):
            s.pane(x, top + 0.8, 1.2, 1.2, 0.03)
        if s.q < 2:
            s.rod([(W * 0.36, 3.15, 0), (W * 0.36, 3.15, 1.5)], 0.05, IRON, seg=4)
            s.box(W * 0.36 - 0.05, 1.95, 0.55, 0.1, 1.05, 0.9, Tone(0x24406e, "clean", 0.45), b=0.04, n=n_(s))
            s.ball(W * 0.36, 2.48, 1.0, 0.28, BRASS, sx=0.5, seg=9, rings=6)
            for x in (-1.5, 1.5):
                s.ball(x, 2.6, 0.22, 0.17, LAMP, seg=8, rings=6)
    s.lay(w + 2.8, d + 2.8, top + 4)


def gasseA(s):
    """A tall painted house in a row: shutters, a steep roof with two dormers, a shop below."""
    w, d, g, fh = 7.0, 8.8, 3.6, 2.9
    s.body(w, d, g, 3, fh, 3, 3, PSTUCCO, heads=STONE)
    s.wall_side(w, d, g)
    top = g + 3 * fh
    s.ledge(w, d, top - 0.05, 0.3, 0.12, STONE)
    s.gable(w, d, top + (0.2 if s.q < 2 else 0), 4.6, SLATE, wall=PSTUCCO, over=0.14, t=0.28)
    s.chimney(w * 0.32, -1.4, top + 2.0, 3.4)
    at, W = s.face("f", w, d)
    with at:
        s.shopfront(W, g, Tone(0x6a4428, "clean", 0.45), awning=0xa83a30, sign=0x4a2f1c)
        shutters(s, W, g, 3, fh, 3, SHUT[0])
        for x in (-W * 0.24, W * 0.24):
            with s.at(x, top + 1.1, -1.5):
                s.cbox(0, 0, 0.2, 1.5, 1.4, 1.9, PSTUCCO, b=0.03, n=n_(s))
                s.pane(0, 0.2, 0.95, 1.0, 1.17)
                s.gable(1.5, 2.6, 1.4, 0.9, SLATE, wall=PSTUCCO, ridge="z", over=0.16, t=0.2)
    s.lay(w, d + 0.6, top + 5)


def gasseB(s):
    """A house whose gable climbs in steps to the street, a round window under it, a painted sundial."""
    w, d, g, fh = 7.0, 8.8, 3.6, 2.9
    s.body(w, d, g, 2, fh, 3, 3, PSTUCCO, style=PAIR, frame=WHITE)
    s.wall_side(w, d, g)
    top = g + 2 * fh
    s.gable(w, d - 0.3, top, 5.4, TILE, wall=PSTUCCO, ridge="z", over=0.08, t=0.28)
    corners(s, w, d, g, top, STONE)
    at, W = s.face("f", w, d)
    with at:
        s.shopfront(W, g, Tone(0x2f5f4c, "clean", 0.45), awning=0xf0a52e, sign=0x1d3a30)
        s.balcony(0, g + 0.08, W * 0.9, 1.0, rail=BEAM, slab=BEAM, solid=LARCH)
        shutters(s, W, g, 2, fh, 3, SHUT[1], style=PAIR)
        s.box(-1.3, top + 0.4, 0, 2.6, 0.12, 0.12, WHITE, b=0.02, n=n_(s), skip="z")
        for x in (-0.72, 0.72):
            s.pane(x, top + 0.6, 0.95, 1.3, 0.03)
        if s.q < 2:
            with s.at(0, top + 3.0, 0.02, rx=math.pi / 2):
                s.cyl(0, 0, 0, 0.62, 0.1, Tone(0xf2d79a, "clean", 0.5), seg=18 if s.q == 0 else 9, n=1)
                s.torus(0, 0.08, 0, 0.62, 0.08, BRASS, seg=18 if s.q == 0 else 9, tube=5)
            s.box(-0.03, top + 3.0, 0.1, 0.06, 0.46, 0.06, IRON, n=0)
    s.lay(w, d + 0.4, top + 5.8)


def clocktower(s):
    """The landmark: the town hall's tower, square and white, with four clocks, a bell and a needle of green copper."""
    H = 19.0
    with s.at(6.6, 0, -0.6):  # the hall
        w, d, fh = 9.5, 8.6, 3.3
        s.body(w, d, 0, 2, fh, 4, 3, PSTUCCO, style=TALL, heads=STONE)
        s.ledge(w, d, 2 * fh - 0.05, 0.35, 0.22, STONE)
        s.gable(w, d, 2 * fh + (0.25 if s.q < 2 else 0), 5.2, SLATE, wall=PSTUCCO, over=0.35, t=0.28)
        at, W = s.face("f", w, d)
        with at:
            shutters(s, W, fh, 1, fh, 4, SHUT[1], style=TALL)
    t = 5.6
    s.box(-t / 2 - 0.3, 0, -t / 2 - 0.3, t + 0.6, 1.0, t + 0.6, STONE, b=0.08, n=n_(s))
    for side in "fbrl":
        at, W = s.face(side, t, t)
        with at:
            s.wall(W, 0, 1, H, 1, PSTUCCO, skip={(0, 0)})
            if side == "f":
                s.door(0, 1.0, 1.7, 2.8, tone=WOOD, steps=2, hood=STONE)
            for y in (6.2, 10.0):
                arched(s, 0, y, 0.9, 1.9, STONE, point=0.0)
            if s.q < 2:
                with s.at(0, H - 3.0, 0.03, rx=math.pi / 2):
                    s.cyl(0, 0, 0, 1.7, 0.16, Tone(0xfff6df, "clean", 0.4, g=0.55), seg=28 if s.q == 0 else 12, n=1)
                    s.torus(0, 0.12, 0, 1.72, 0.14, BRASS, seg=28 if s.q == 0 else 12, tube=6 if s.q == 0 else 4)
                    for k in range(12 if s.q == 0 else 0):
                        a = k * TAU / 12
                        s.cbox(math.cos(a) * 1.38, 0.15, math.sin(a) * 1.38, 0.14, 0.05, 0.14, DARK, n=0)
                for a, L in ((0.9, 1.0), (-0.5, 1.35)):
                    with s.at(0, H - 3.0, 0.22, rz=a):
                        s.box(-0.06, -0.15, 0, 0.12, L, 0.05, DARK, n=0)
            else:
                s.box(-1.5, H - 4.5, 0, 3.0, 3.0, 0.08, Tone(0xfff6df, "clean", 0.4, g=0.55), n=0, skip="z")
    if s.q < 2:
        with s.trim():
            for x in (-1, 1):
                for z in (-1, 1):
                    k = 14 if s.q == 0 else 7
                    for i in range(k):  # cornerstones
                        L = 0.95 if i % 2 else 0.65
                        s.cbox(x * (t / 2 - L / 2 + 0.07), 1.0 + i * (H - 1) / k, z * (t / 2 - 0.36), L, (H - 1) / k - 0.08, 0.86, STONE, b=0.03, n=n_(s))
    s.cbox(0, H, 0, t + 0.9, 0.4, t + 0.9, STONE, b=0.06, n=n_(s))
    for x in (-1, 1):  # the belfry
        for z in (-1, 1):
            s.cbox(x * 2.2, H + 0.4, z * 2.2, 0.8, 3.0, 0.8, PSTUCCO, b=0.05, n=n_(s))
    s.cyl(0, H + 0.4, 0, 1.3, 0.2, DARKW, seg=10, n=1)
    s.lathe([(0, H + 1.25), (0.8, H + 1.2), (0.95, H + 1.1), (0.8, H + 1.4), (0.55, H + 2.2), (0.3, H + 2.6), (0, H + 2.7)], BRASS, r=0.05, n=1, seg=(20, 10, 6)[s.q])
    s.cbox(0, H + 3.4, 0, t + 0.7, 0.35, t + 0.7, STONE, b=0.05, n=n_(s))
    # The needle: square at the bottom, eight-sided above.
    n = 8
    a0 = TAU / 16
    rows = [((t / 2 + 0.55) * 1.0, 0.0), (2.0, 2.3), (1.1, 7.0), (0.03, 15.0)]
    ring = [np.array([[math.cos(a0 + i * TAU / n) * r * (1.08 if k else 1.15), H + 3.75 + y, math.sin(a0 + i * TAU / n) * r * (1.08 if k else 1.15)] for i in range(n)]) for k, (r, y) in enumerate(rows)]
    for k in range(3):
        for i in range(n):
            j = (i + 1) % n
            s.quad(ring[k][j], ring[k][i], ring[k + 1][i], ring[k + 1][j], VERDI)
    s.quad(*[ring[0][i] for i in (0, 1, 2, 3)], WHITE)
    s.quad(*[ring[0][i] for i in (0, 3, 4, 7)], WHITE)
    s.quad(*[ring[0][i] for i in (4, 5, 6, 7)], WHITE)
    if s.q < 2:
        y = H + 3.75 + 15
        s.ball(0, y + 0.2, 0, 0.36, BRASS, seg=10, rings=7)
        s.rod([(0, y, 0), (0, y + 1.7, 0)], 0.06, BRASS, seg=5)
        s.box(0.05, y + 1.0, -0.03, 1.0, 0.5, 0.06, BRASS, b=0.02, n=0)
    s.lay(15, 9, H + 19)


def station(s):
    """Where the cable car starts and ends: a timber hall open at both ends, a great wheel under its roof."""
    w, d = 10.0, 13.0
    s.cbox(0, 0, 0, w + 0.6, 0.6, d + 0.6, STONE, b=0.06, n=n_(s))
    for x in (-1, 1):
        with s.at(x * w / 2, 0, 0, ry=x * math.pi / 2):
            s.wall(d, 0.6, 1, 3.0, 4, LARCH, style=RIBBON)
        with s.at(x * (w / 2 - 0.3), 0, 0, ry=-x * math.pi / 2):
            s.quad((-d / 2, 0.6, 0), (d / 2, 0.6, 0), (d / 2, 3.6, 0), (-d / 2, 3.6, 0), LARCH)
        if s.q < 2:
            s.cbox(x * (w / 2 - 0.15), 3.6, 0, 0.42, 0.14, d, BEAM, b=0.02, n=n_(s))
        for z in (-d / 2 + 0.3, 0, d / 2 - 0.3):
            s.cbox(x * (w / 2 - 0.15), 0.6, z, 0.5, 7.0, 0.5, BEAM, b=0.05, n=n_(s))
    for z in (-d / 2 + 0.3, 0, d / 2 - 0.3):
        s.cbox(0, 7.4, z, w + 0.4, 0.45, 0.4, BEAM, b=0.05, n=n_(s))
    s.gable(w, d, 7.8, 3.0, Tone(0xa83a30, "seam", 0.5, 0.2), wall=LARCH, ridge="z", over=1.0, t=0.3)
    if s.q < 2:
        s.torus(0, 6.35, 0, 1.6, 0.17, Tone(0xf0a52e, "clean", 0.4), seg=24 if s.q == 0 else 12, tube=6 if s.q == 0 else 4)
        for i in range(3):
            a = i * math.pi / 3
            s.rod([(math.cos(a) * 1.6, 6.35, math.sin(a) * 1.6), (-math.cos(a) * 1.6, 6.35, -math.sin(a) * 1.6)], 0.08, STEEL, seg=4)
        s.cyl(0, 6.3, 0, 0.25, 1.2, DARK, seg=8, n=1)
        for z in (d / 2 + 0.05, -d / 2 - 0.35):
            s.cbox(0, 8.35, z + 0.15, 4.4, 1.0, 0.16, Tone(0x24406e, "clean", 0.45), b=0.04, n=n_(s))
            for i in range(7 if s.q == 0 else 0):
                s.box((i - 3.5) * 0.5 + 0.1, 8.65, z + (0.22 if z > 0 else 0.02), 0.32, 0.4, 0.07, Tone(0xffe9b8, "clean", 0.4, g=0.5), b=0.02, n=0)
        for x in (-2.6, 2.6):
            s.ball(x, 6.9, d / 2 - 1.2, 0.2, LAMP, seg=8, rings=6)
    s.lay(w + 1, d + 1, 11)


def pylon(s):
    """A steel mast for the cable car, eleven to its arms."""
    G = Tone(0x7f8d98, "clean", 0.45, 0.5)
    s.cbox(0, -2.5, 0, 2.2, 3.0, 2.2, STONE, b=0.08, n=n_(s))
    s.cyl(0, 0.4, 0, 0.55, 10.8, G, top=0.32, seg=(14, 8, 5)[s.q], n=1)
    s.cbox(0, 10.9, 0, 4.6, 0.4, 0.5, G, b=0.05, n=n_(s))
    if s.q < 2:
        for x in (-1.7, 1.7):
            s.cbox(x, 10.55, 0, 0.35, 0.42, 1.9, DARK, b=0.05, n=n_(s))
            for z in (-0.65, 0, 0.65):
                with s.at(x, 10.72, z, rz=math.pi / 2):
                    s.cyl(0, -0.16, 0, 0.18, 0.32, Tone(0xd0402e, "clean", 0.4), seg=10 if s.q == 0 else 6, n=1)
        for i in range(9 if s.q == 0 else 0):  # a ladder
            s.box(-0.25, 1.2 + i * 1.05, 0.42, 0.5, 0.07, 0.1, IRON, n=0)
    s.lay(2.4, 2.4, 11.4)


def cabin(s):
    """A cable-car cabin hanging from 0: its arm, a round-cornered body in the copy's colour, windows that shine at night."""
    y = -4.1
    s.rod([(0, 0.05, 0), (0, -0.5, 0), (0.0, -1.7, 0)], 0.09, DARK, seg=6 if s.q == 0 else 3)
    if s.q < 2:
        s.cbox(0, -0.12, 0, 0.7, 0.24, 0.24, DARK, b=0.04, n=n_(s))
    b = dict(b=0.22 if s.q == 0 else 0.1, n=(3, 1, 0)[s.q])
    s.cbox(0, y, 0, 2.7, 1.0, 2.0, PCLEAN, **b)
    s.cbox(0, y + 0.9, 0, 2.5, 1.1, 1.8, Tone(0x33424f, "clean", 0.15), **b)
    for side in "fbrl":
        at, W = s.face(side, 2.5, 1.8)
        with at:
            s.cells(W - 0.4, y + 1.0, 1, 0.9, 2 if side in "fb" else 1, WHITE, kind="room", z=0.02)
    if s.q < 2:
        for x in (-1.18, 0, 1.18):
            for z in (-0.92, 0.92):
                s.cbox(x, y + 0.9, z, 0.12, 1.1, 0.1, PCLEAN, b=0.02, n=n_(s))
    s.cbox(0, y + 1.95, 0, 2.75, 0.3, 2.05, PCLEAN, **b)
    s.cbox(0, y + 2.2, 0, 2.5, 0.2, 1.85, SNOW, b=0.09, n=(2, 1, 0)[s.q])
    s.lay(2.8, 2.1, 4)


def span(s):
    """One unit of cable along x."""
    s.box(0, -0.05, -0.05, 1, 0.1, 0.1, DARK, n=0)
    s.lay(1, 0.1, 0.1)


def skirun(s):
    """Someone on skis, bent a little, front toward +x."""
    COAT, LEG = PCLEAN, Tone(0x2b3a55, "clean", 0.6)
    for z in (-0.2, 0.2):
        s.box(-0.85, 0, z - 0.06, 1.8, 0.05, 0.12, Tone(0xf0a52e, "clean", 0.35), b=0.01, n=0)
        s.rod([(-0.1, 0.05, z), (0.18, 0.5, z), (-0.12, 0.9, z * 0.8)], 0.13, LEG, seg=6 if s.q == 0 else 4)
        s.rod([(0.05, 1.42, z * 1.5), (0.35, 1.05, z * 2.1), (0.62, 1.12, z * 2.0)], 0.08, COAT, seg=5 if s.q == 0 else 3)
        if s.q < 2:
            s.rod([(0.62, 1.2, z * 2.0), (-0.45, 0.1, z * 2.8)], 0.02, DARK, seg=3)
    s.rod([(-0.12, 0.85, 0), (0.12, 1.5, 0)], 0.27, COAT, seg=8 if s.q == 0 else 5)
    s.ball(0.22, 1.78, 0, 0.21, Tone(0xc98a62, "clean", 0.6), seg=9 if s.q == 0 else 6, rings=6)
    s.ball(0.19, 1.87, 0, 0.22, Tone(0xd0402e, "clean", 0.6), sy=0.75, seg=9 if s.q == 0 else 6, rings=6)
    s.lay(1.8, 0.8, 2)


# ---------- Trees and small things ----------

def _fir(s, H, R, tiers, x=0.0, z=0.0, turn=0.0, q=None, fine=True):
    """Skirts of needles, each with a cushion of snow on it."""
    q = s.q if q is None else q
    tone = Tone(0x24553c, "pine", 0.75)
    pale = Tone(0xf4f8fc, "concrete", 0.85)
    seg = (16, 8, 5)[q]
    s.cyl(x, -0.6, z, 0.3 * H / 8, 0.6 + H * 0.2, P.PBARK, seg=(10, 6, 4)[q], n=1)
    base = H * 0.13
    step = (H - base) / tiers
    for i in range(tiers):
        k = i / tiers
        y, r, h = base + i * step, R * (1 - k) ** 0.85 + 0.12 * R, step * 1.75 if i < tiers - 1 else step
        a = np.linspace(0, TAU, seg * 2 + 1) + i * 0.9 + turn
        jag = np.where(np.arange(seg * 2 + 1) % 2, 0.8, 1.08)
        out = np.stack([x + np.cos(a) * r * jag, y - 0.1 * r * (jag > 1), z + np.sin(a) * r * jag], 1)
        up = np.stack([np.cos(a), np.full(len(a), 0.3), np.sin(a)], 1)  # (Flat enough that the shader's snow stays off the needles.)
        tip = np.array([x, y + h, z])
        m = seg * 2
        rows = [(1.0, 0.0), (0.3, 0.62)] if q < (2 if fine else 1) else [(1.0, 0.0)]
        ring = [np.array([tip * f + o * (1 - f) if f else o for o in out]) for _, f in rows]
        PP, NN = np.concatenate([*ring, [tip]]), np.concatenate([up] * len(ring) + [[[0, 1.0, 0]]])
        F = []
        for j in range(m):
            if len(ring) == 2:
                F += [[j, m + 1 + j, m + 2 + j], [j, m + 2 + j, j + 1]]
            b = (len(ring) - 1) * (m + 1)
            F.append([b + j, len(PP) - 1, b + j + 1])
        s.add(PP, NN, PP[:, [0, 1]] * 0.5, np.array(F), tone)
        # underneath, dark
        c = np.array([[x, y + 0.12 * h, z]])
        if q == 0 or i == 0:
          s.add(np.concatenate([out, c]), np.tile([0, -1.0, 0], (m + 2, 1)), np.concatenate([out, c])[:, [0, 2]] * 0.5, np.array([[j, j + 1, m + 1] for j in range(m)]), tone.but(c=0x16382a))
        # its snow: lies on the upper part, a little proud of the needles, with an edge that dips on every branch
        f = 0.36 + 0.1 * (i % 2)
        lie = np.where(np.arange(m + 1) % 2, f + 0.2, f - 0.02)
        lift = 0.07 * R
        e = out * (1 - lie[:, None]) + tip * lie[:, None] + np.stack([np.cos(a), np.ones(len(a)), np.sin(a)], 1) * lift * 0.6
        top_ = np.array([[x, y + h + lift * 0.6, z]])
        SP = np.concatenate([e, top_])
        s.add(SP, np.concatenate([up * (0.6, 2.8, 0.6), [[0, 1.0, 0]]]), SP[:, [0, 2]] * 0.5, np.array([[j, m + 1, j + 1] for j in range(m)]), pale)


def fir(s):
    """A fir under snow."""
    _fir(s, 9.0, 2.35, (8, 5, 3)[s.q])
    s.lay(4.2, 4.2, 9)


def firs(s):
    """A clump of firs for the slopes."""
    for i, (x, z, k) in enumerate(((0, 0, 1.0), (3.6, 1.6, 0.76), (-3.2, 2.0, 0.84), (1.6, -3.4, 0.9), (-2.6, -2.9, 0.68))):
        _fir(s, 10.0 * k, 2.5 * k, (6, 4, 2)[s.q], x, z, i * 0.7, q=max(1, s.q), fine=s.q == 0)
    s.lay(10, 9, 10)


def lightfir(s):
    """The tall fir on the square, hung with lamps."""
    _fir(s, 15.0, 4.0, (10, 7, 5)[s.q])
    if s.q < 2:
        n = 84 if s.q == 0 else 34
        for i in range(n):
            k = i / n
            r = 4.0 * (1 - k) ** 0.9 + 0.25
            a = i * 2.4
            s.ball(math.cos(a) * r, 2.0 + k * 12.4, math.sin(a) * r, 0.16 if s.q == 0 else 0.2, Tone([0xffd27a, 0xff8a5a, 0xffe9b8][i % 3], "clean", 0.3, g=1.0), seg=6 if s.q == 0 else 4, rings=4 if s.q == 0 else 3)
    s.ball(0, 15.4, 0, 0.4, NIGHTY, seg=8, rings=6)
    s.cbox(0, 0, 0, 3.0, 0.7, 3.0, DARKW, b=0.06, n=n_(s))
    s.lay(8, 8, 15)


def _mound(s, L, W, H, tone=SNOW, seed=0.0, seg=None):
    """A soft heap of snow lying along x."""
    k, n = (12, 6, 4)[s.q], (7, 4, 3)[s.q]
    f = lambda u, v: np.stack([(u - 0.5) * L, H * np.sin(v * math.pi) ** 0.8 * (np.clip(np.sin(u * math.pi), 0, 1) ** 0.4) * (0.85 + 0.15 * np.sin(u * 9 + seed)) - 0.05, (0.5 - v) * W * (0.9 + 0.1 * np.sin(u * 7 + seed))], -1)
    s.sheet(f, k, n, tone)


def drift(s):
    """The snow a plough leaves beside a road, four units long."""
    _mound(s, 4.3, 1.1, 0.55)
    s.lay(4, 1.0, 0.5)


def railfence(s):
    """Two rough rails between posts, a line of snow on each; four units long."""
    for y in (0.45, 0.9):
        s.box(-2, y, -0.05, 4, 0.13, 0.1, OLD, b=0.03, n=n_(s))
        s.box(-1.96, y + 0.13, -0.06, 3.92, 0.07, 0.12, SNOW, b=0.03, n=n_(s))
    for x in (-1.9, 0.1):
        s.cbox(x, -0.1, 0.09, 0.17, 1.3, 0.17, OLD, b=0.03, n=n_(s))
        s.cbox(x, 1.2, 0.09, 0.22, 0.1, 0.22, SNOW, b=0.04, n=n_(s))
    s.lay(4, 0.4, 1.3)


def snowman(s):
    """Three balls, a scarf, a carrot, a pot for a hat."""
    k = dict(seg=(18, 10, 6)[s.q], rings=(12, 7, 4)[s.q])
    s.ball(0, 0.5, 0, 0.62, SNOW, **k)
    s.ball(0, 1.32, 0, 0.45, SNOW, **k)
    s.ball(0, 1.95, 0, 0.32, SNOW, **k)
    s.cyl(0, 2.16, 0, 0.24, 0.34, DARK, seg=(16, 8, 5)[s.q], n=1)
    if s.q < 2:
        s.cyl(0, 2.14, 0, 0.38, 0.05, DARK, seg=(16, 8)[s.q], n=1)
        s.torus(0, 1.68, 0, 0.29, 0.09, Tone(0xd0402e, "knit", 0.9), seg=(16, 8)[s.q], tube=5)
        s.rod([(0, 1.96, 0.28), (0, 1.93, 0.62)], 0.05, Tone(0xf0732c, "clean", 0.5), seg=5, scale=[1, 0.15])
        for x in (-0.11, 0.11):
            s.ball(x, 2.05, 0.28, 0.04, DARK, seg=6, rings=4)
        for y in (1.2, 1.42):
            s.ball(0, y, 0.44, 0.05, DARK, seg=6, rings=4)
        for q in (-1, 1):
            s.rod([(q * 0.4, 1.4, 0), (q * 0.95, 1.75, 0.1)], 0.035, OLD, seg=4)
    s.lay(1.3, 1.3, 2.5)


def woodpile(s):
    """Split logs stacked between two posts."""
    for x in (-1.45, 1.45):
        s.cbox(x, 0, 0, 0.14, 1.5, 0.14, OLD, b=0.02, n=n_(s))
    if s.q == 2:
        s.cbox(0, 0, 0, 2.7, 1.2, 0.9, LOG, n=0)
    else:
        k = 11 if s.q == 0 else 5
        for r in range(6 if s.q == 0 else 3):
            for i in range(k):
                a = 2.7 / k
                s.box(-1.35 + i * a, 0.02 + r * (0.2 if s.q == 0 else 0.4), -0.45, a * 0.94, 0.19 if s.q == 0 else 0.38, 0.9, [LOG, BOARD, OLD, Tone(0xd0a468, "wood", 0.7)][(i * 3 + r * 5) % 4], n=0)
    s.cbox(0, 1.22, 0, 2.9, 0.18, 1.05, SNOW, b=0.08, n=n_(s))
    s.lay(3, 1, 1.4)


def skirack(s):
    """Skis standing in a rack."""
    for x in (-1.2, 1.2):
        s.cbox(x, 0, 0, 0.12, 1.3, 0.12, OLD, b=0.02, n=n_(s))
    s.box(-1.3, 1.1, -0.06, 2.6, 0.12, 0.12, OLD, b=0.02, n=n_(s))
    for i in range(7 if s.q < 2 else 3):
        x = -0.95 + i * (0.32 if s.q < 2 else 0.95)
        c = [0xd0402e, 0x2f7fd0, 0xf0a52e, 0x2f9a78, 0xf6f1e6][i % 5]
        with s.at(x, 0, 0.12, rx=-0.08):
            s.box(-0.055, 0, 0, 0.11, 1.95, 0.04, Tone(c, "clean", 0.35), b=0.015 if s.q == 0 else 0, n=n_(s))
    s.lay(2.8, 0.6, 1.9)


def sleigh(s):
    """A red wooden sleigh with a blanket and curled runners."""
    R = Tone(0xb8322a, "clean", 0.4)
    for z in (-0.55, 0.55):
        s.rod([(-1.4, 0.06, z), (1.1, 0.06, z), (1.6, 0.3, z), (1.68, 0.75, z), (1.4, 0.92, z)], 0.045, IRON, seg=5 if s.q == 0 else 3)
        if s.q < 2:
            for x in (-0.9, 0.7):
                s.rod([(x, 0.06, z), (x, 0.5, z * 0.85)], 0.04, IRON, seg=4)
        s.box(-1.3, 0.48, z - 0.04, 2.4, 0.6, 0.08, R, b=0.04, n=n_(s))
    s.cbox(-0.1, 0.45, 0, 2.4, 0.1, 1.1, DARKW, b=0.03, n=n_(s))
    s.box(-1.42, 0.45, -0.58, 0.12, 1.2, 1.16, R, b=0.05, n=n_(s))
    s.box(1.0, 0.45, -0.58, 0.1, 0.75, 1.16, R, b=0.05, n=n_(s))
    s.cbox(-0.85, 0.55, 0, 0.75, 0.42, 1.0, Tone(0x2f6a4c, "plaid", 0.9), b=0.1, n=n_(s))
    s.lay(3.2, 1.3, 1.6)


def hut(s):
    """A market hut of rough boards: a striped roof edge, warm light, a counter of baskets."""
    w, d = 3.4, 2.4
    for side in "brl":
        at, W = s.face(side, w, d)
        with at:
            s.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, 2.5, 0), (-W / 2, 2.5, 0), LARCH)
    with s.at(0, 0, -d / 2 + 0.08):
        s.quad((-w / 2 + 0.05, 1.05, 0), (w / 2 - 0.05, 1.05, 0), (w / 2 - 0.05, 2.5, 0), (-w / 2 + 0.05, 2.5, 0), Tone(0xffcf8a, "planks", 0.8, g=0.5))
    for x in (-1, 1):
        with s.at(x * (w / 2 - 0.06), 0, 0, ry=-x * math.pi / 2):
            s.quad((-d / 2, 1.0, 0), (d / 2, 1.0, 0), (d / 2, 2.5, 0), (-d / 2, 2.5, 0), Tone(0xe0a868, "planks", 0.8, g=0.25))
    s.box(-w / 2, 0, d / 2 - 0.1, w, 1.05, 0.12, DARKW, b=0.03, n=n_(s))
    s.quad((-w / 2, 1.02, d / 2), (w / 2, 1.02, d / 2), (w / 2, 1.02, -d / 2), (-w / 2, 1.02, -d / 2), BOARD)
    s.box(-w / 2 - 0.1, 1.0, d / 2 - 0.75, w + 0.2, 0.09, 1.0, BOARD, b=0.03, n=n_(s))
    s.gable(w, d, 2.5, 1.1, PCLEAN.but(layer="planks"), wall=LARCH, over=0.42, t=0.14)
    s.awning(w + 0.5, 2.52, 0.75, SHUT[1], drop=0.3, z=d / 2)
    if s.q < 2:
        for i in range(6 if s.q == 0 else 3):
            x = -1.35 + i * (0.54 if s.q == 0 else 1.2)
            c = [0xf0a52e, 0xd0402e, 0xe8c98a, 0x7a4a2c, 0x5a9a3c, 0xf4ead0][i]
            s.cyl(x, 1.09, d / 2 - 0.15, 0.21, 0.14, ROPE, seg=9 if s.q == 0 else 5, n=1)
            s.ball(x, 1.24, d / 2 - 0.15, 0.18, Tone(c, "clean", 0.5), sy=0.6, seg=8 if s.q == 0 else 5, rings=5 if s.q == 0 else 3)
        for x in (-0.9, 0.9):
            s.ball(x, 2.15, d / 2 - 0.3, 0.14, LAMP, seg=8, rings=5)
    s.lay(4.2, 3.6, 3.7)


def garland(s):
    """Lamps on a line between two posts, twelve apart."""
    for x in (-6, 6):
        s.cyl(x, 0, 0, 0.09, 4.8, BEAM, seg=8 if s.q == 0 else 4, n=1)
        if s.q < 2:
            s.cbox(x, 4.8, 0, 0.26, 0.1, 0.26, SNOW, b=0.03, n=n_(s))
    t = np.linspace(0, 1, (25, 13, 7)[s.q])
    line = np.stack([-6 + 12 * t, 4.7 - np.sin(t * math.pi) * 0.9, 0 * t], 1)
    s.rod(line, 0.025 if s.q < 2 else 0.04, DARK, seg=3)
    for i, p in enumerate(line[1:-1]):
        s.ball(p[0], p[1] - 0.16, 0, (0.12, 0.14, 0.18)[s.q], Tone([0xffd27a, 0xff8a5a, 0xfff0c8][i % 3], "clean", 0.3, g=1.0), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(12.2, 0.4, 4.9)


# ---------- The city ----------

def hotel(s):
    """The grand hotel: six floors of pale stone, a copper roof with small windows, a round tower at each corner."""
    w, d, g, fh, n = 17.0, 10.0, 4.2, 3.0, 5
    s.body(w, d, g, n, fh, 7, 4, PSTUCCO, style=TALL, heads=STONE)
    for side in "fbrl":
        at, W = s.face(side, w, d)
        with at:
            s.arcade(W, 0, g, 5 if side in "fb" else 3, STONE, door=side == "f") if side == "f" and s.q < 2 else s.cells(W, 0, 1, g, 5 if side in "fb" else 3, STONE, kind="shop")
    top = g + n * fh
    s.ledge(w, d, g - 0.1, 0.35, 0.3, STONE)
    s.ledge(w, d, top - 0.05, 0.45, 0.35, STONE, teeth=0.7)
    y = top + (0.4 if s.q < 2 else 0)
    s.hip(w, d, y, 4.6, VERDI, over=0.1, flat=0.45)
    at, W = s.face("f", w, d)
    with at:
        for i in range(5):
            x = (i - 2) * 2.7
            with s.at(x, y + 0.5, -1.4):
                s.cbox(0, 0, 0.2, 1.3, 1.9, 1.6, STONE, b=0.03, n=n_(s))
                s.pane(0, 0.3, 0.85, 1.3, 1.02)
                s.gable(1.3, 2.0, 1.9, 0.8, VERDI, wall=STONE, ridge="z", over=0.12, t=0.14)
        for j in range(1, n):
            for x in (-W * 0.215, W * 0.215):
                s.balcony(x, g + j * fh + 0.02, W * 0.26, 0.9, slab=STONE)
    sg = (22, 10, 7)[s.q]
    for x in (-1, 1):
        cx, cz, r = x * (w / 2 - 0.2), d / 2 - 0.4, 1.95
        s.cyl(cx, 0, cz, r, y + 1.6, PSTUCCO, seg=sg, n=1)
        for j in range(n + 1):
            for a in (0.0, x * 0.95):
                with s.at(cx, 0, cz, ry=a):
                    s.pane(0, (g + j * fh + 0.4) if j < n else y + 0.1, 0.8, 1.7 if j < n else 1.1, r + 0.03)
        s.cyl(cx, y + 1.6, cz, r + 0.3, 0.35, STONE, seg=sg, n=1)
        with s.at(cx, 0, cz):
            s.lathe([(r + 0.25, y + 1.95), (r * 0.8, y + 3.6), (r * 0.35, y + 6.2), (0.05, y + 8.6), (0, y + 8.6)], VERDI, r=0.03, n=1, seg=sg)
            if s.q < 2:
                s.ball(0, y + 8.8, 0, 0.24, BRASS, seg=8, rings=6)
    s.lay(w + 3.6, d + 1.6, top + 9)


def lodge(s):
    """Flats like stacked chalets: stone below, five floors of larch, deep balconies, a wide roof broken into two gables."""
    w, d, g, fh, n = 15.4, 9.6, 3.6, 2.95, 5
    s.body(w, d, 0, 1, g, 6, 3, FIELD, style=PAIR, skip={"f": {(2, 0)}})
    s.body(w, d, g, n, fh, 6, 3, PPLANK, style=PAIR, frame=WHITE)
    top = g + n * fh
    at, W = s.face("f", w, d)
    with at:
        s.door(-W / 12, 0.05, 1.6, 2.6, tone=WOOD, steps=1, hood=BEAM)
        for j in range(n):
            for x in (-W * 0.25, W * 0.25):
                s.balcony(x, g + j * fh + 0.02, W * 0.44, 1.35, rail=BEAM, slab=BEAM, solid=[LARCH, DARKW][j % 2], plants=j % 2 == 0)
        if s.q < 2:
            for x in (-W * 0.47, 0, W * 0.47):
                s.cbox(x, 0, 1.25, 0.26, top, 0.26, BEAM, b=0.03, n=n_(s))
    for x in (-1, 1):
        alp(s, w / 2, d, top, 3.0, 0.02, x=x * w / 4)
        if s.q < 2:  # the eaves reach over the balconies
            with s.at(x * w / 4, 0, d / 2 + 0.75):
                s.gable(w / 2, 1.5, top + 0.02, 3.0, SLATE, wall=None, ridge="z", over=0.02, t=0.32)
    for x in (-w * 0.33, w * 0.17):
        s.chimney(x, -1.6, top + 1.2, 2.6, tone=FIELD)
    s.lay(w, d + 3, top + 3.4)


def towerPeak(s):
    """Two shafts of pale glass cut off at a slant, one leaning on the other, like peaks of ice; white edges."""
    g, fh = 5.0, 3.2
    parts = ((-1.9, 0.0, 10.4, 11.0, 19, 17.0, 1), (5.4, 0.8, 6.6, 9.4, 11, 11.0, -1))
    s.lobby(17.6, 11.6, g)
    F = np.array([[0, 1, 2], [0, 2, 3]])
    for k, (cx, cz, w, d, n, h, sg) in enumerate(parts):
        with s.at(cx, 0, cz):
            s.glass(w, d, g, n, fh, max(3, int(w / 1.7)), max(3, int(d / 1.7)), CURTAIN)
            y = g + n * fh
            # the slanted top: high at one side (sg), low at the other
            hi, lo = sg * -w / 2, sg * w / 2
            a, b = (np.array([hi, y + h, z]) for z in (d / 2, -d / 2))
            u = int(h / fh)
            for z, f in ((d / 2, 1), (-d / 2, -1)):
                P_ = np.array([[hi, y, z], [lo, y, z], [hi, y + h, z]], float)
                U_ = np.array([[0, n], [w / 1.7, n], [0, n + u]], float)
                ok = (P_[1] - P_[0])[0] * (P_[2] - P_[0])[1] > 0
                s.add(P_, np.tile([0, 0, float(f)], (3, 1)), U_, np.array([[0, 1, 2]]) if ok == (f > 0) else np.array([[0, 2, 1]]), CURTAIN)
            v = d / 1.7
            P_ = np.array([[hi, y, d / 2], [hi, y, -d / 2], [hi, y + h, -d / 2], [hi, y + h, d / 2]], float)
            s.add(P_, np.tile([-sg, 0, 0.0], (4, 1)), np.array([[0, n], [v, n], [v, n + u], [0, n + u]], float), F if sg < 0 else F[:, ::-1], CURTAIN)
            L = math.hypot(w, h)
            P_ = np.array([[lo, y, d / 2], [lo, y, -d / 2], b, a], float)
            s.add(P_, np.tile([sg * h / L, w / L, 0], (4, 1)), np.array([[0, 40], [v, 40], [v, 40 + L / fh], [0, 40 + L / fh]], float), F if sg > 0 else F[:, ::-1], Tone(0xeaf4fa, "seam", 0.35, 0.2))
            r = (0.2, 0.22, 0.26)[s.q]
            e = (6, 4, 3)[s.q]
            for z in (d / 2, -d / 2):
                s.rod([(hi, g, z), (hi, y + h, z)], r, WHITE, seg=e)
                s.rod([(lo, g, z), (lo, y, z), (hi, y + h, z)], r, WHITE, seg=e)
            s.rod([a, b], r, WHITE, seg=e)
            if s.q < 2:
                for j in range(5, n, 5):
                    s.cbox(0, g + j * fh - 0.14, 0, w + 0.24, 0.28, d + 0.24, WHITE, b=0.03, n=n_(s))
    if s.q < 2:
        s.rod([(-7.0, g + 19 * fh + 17, 0), (-7.0, g + 19 * fh + 23, 0)], 0.1, STEEL, seg=5)
        s.ball(-7.0, g + 19 * fh + 23, 0, 0.2, Tone(0xff4a3a, "clean", 0.3, g=1.0), seg=8, rings=5)
    s.lay(17.6, 12, 84)


def towerLarch(s):
    """Fourteen floors behind upright boards of larch, stepped in half way up, a steep copper roof."""
    w, d, g, fh = 12.6, 11.0, 4.8, 3.1
    s.lobby(w, d, g)
    y = g
    for k, (n, a) in enumerate(((7, 1.0), (7, 0.84))):
        W_, D_ = w * a, d * a
        s.glass(W_, D_, y, n, fh, 7, 6, CURTAIN)
        for side in "fbrl":
            at, W = s.face(side, W_, D_)
            with at:
                m = {0: 15, 1: 8, 2: 4}[s.q]
                for i in range(m + 1):
                    x = -W / 2 + i * W / m
                    s.box(x - (0.1 if s.q < 2 else 0.2), y, 0, 0.2 if s.q < 2 else 0.4, n * fh, 0.34, LARCH, b=0.02, n=0, skip="zyY")
        for j in range(n + 1):
            if s.q == 2 and j not in (0, n):
                continue
            s.cbox(0, y + j * fh - 0.16, 0, W_ + 0.5, 0.32, D_ + 0.5, DARKW, b=0.03, n=n_(s) if j in (0, n) else 0)
        y += n * fh
    s.cbox(0, y, 0, w * 0.84 + 0.7, 0.3, d * 0.84 + 0.7, BEAM, b=0.03, n=n_(s))
    s.gable(w * 0.84, d * 0.84, y + (0.3 if s.q < 2 else 0), 9.0, VERDI, wall=LARCH, ridge="z", over=0.5, t=0.3)
    at, W = s.face("f", w * 0.84, d * 0.84)
    with at:
        s.pane(0, y + 1.0, 4.4, 2.6, 0.03)
        s.pane(0, y + 4.0, 2.2, 1.8, 0.03)
        if s.q < 2:
            for a, b, c in ((-2.3, 0.9, 4.6), (-2.3, 3.55, 4.6), (-1.2, 3.9, 2.4), (-1.2, 5.75, 2.4)):
                s.box(a, y + b, 0, c, 0.14, 0.1, WHITE, b=0.02, n=0, skip="z")
    s.lay(w, d, y + 9.5)


THINGS = {f.__name__: (f, True) for f in (
    chaletA, chaletB, inn, gasseA, gasseB, clocktower, station, pylon, cabin, span, skirun,
    fir, firs, lightfir, drift, railfence, snowman, woodpile, skirack, sleigh, hut, garland)}
for f in (inn, gasseA, clocktower, hotel, lodge, towerPeak, towerLarch):
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("snow", THINGS)
