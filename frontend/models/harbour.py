"""
The fishing harbour (phase 36): painted wooden houses with steep gables, net lofts, a fish market, boats, a lighthouse;
later warehouses, tall gabled rows, towers shaped like sails and like the decks of a ship.
blender -b -P models/harbour.py -- <raw out> [draft] [only=trawler,gull]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402

FISH = Tone(0xa9b8c4, "clean", 0.25, 0.5)
ICE = Tone(0xe6f1f5, "clean", 0.35)
NET = Tone(0x4f8f86, "weave", 0.9)
NETR = Tone(0xc4713e, "weave", 0.9)


def cottageA(s):
    """Tall and narrow, painted boards, its gable to the street."""
    w, d, fh = 7.0, 7.6, 2.8
    s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.5, d + 0.2, STONE, b=0.05, n=1)
    s.body(w, d, 0.5, 2, fh, 3, 3, PPLANK, skip={"f": {(0, 0)}, "b": {(2, 0)}}, heads=WHITE)
    top = 0.5 + 2 * fh
    s.gable(w, d, top, 4.0, SLATE, wall=PPLANK, ridge="z", over=0.45)
    corners(s, w, d, 0.5, top)
    s.chimney(w * 0.22, -1.6, top + 1.4, 3.2)
    at, _ = s.face("f", w, d)
    with at:
        s.door(-w / 3, 0.5, tone=NAVY, steps=2, hood=WHITE)
        if s.q < 2:
            s.pane(0, top + 0.7, 0.95, 1.1, 0.03)
            for a, b, c, e in ((-0.62, 0.6, 1.24, 0.1), (-0.62, 1.8, 1.24, 0.1), (-0.62, 0.6, 0.1, 1.3), (0.52, 0.6, 0.1, 1.3), (-0.05, 0.6, 0.1, 1.3)):
                s.box(a, top + b, 0, c, e, 0.1, WHITE, b=0.02, n=n_(s), skip="z")
            for x in (0.0, w / 3):  # boxes of flowers
                s.box(x - 0.7, 0.9, 0.05, 1.4, 0.24, 0.34, WHITE, b=0.03, n=n_(s), skip="z")
                for i in range(4 if s.q == 0 else 0):
                    s.ball(x - 0.5 + i * 0.33, 1.22, 0.24, 0.17, LEAFY.but(c=[0x5a9a3c, 0xe04f6e, 0x5a9a3c, 0xf7f1e4][i]), seg=7, rings=5)
    s.lay(w + 0.8, d + 0.9, top + 4)


def cottageB(s):
    """Low and whitewashed, slate down to the eaves, two small windows in the roof, a chimney at each end."""
    w, d, fh = 9.0, 6.2, 2.9
    s.box(-w / 2 - 0.12, 0, -d / 2 - 0.12, w + 0.24, 0.4, d + 0.24, Tone(0x6d7278, "stone", 0.85), b=0.05, n=1)
    s.body(w, d, 0.4, 1, fh, 5, 3, PSTUCCO, style=PAIR, skip={"f": {(2, 0)}, "b": {(1, 0)}}, frame=WHITE)
    top = 0.4 + fh
    s.gable(w, d, top, 3.4, SLATE, wall=PSTUCCO, over=0.35)
    for x in (-w / 2 + 0.55, w / 2 - 0.55):
        s.chimney(x, 0, top + 1.9, 2.5, tone=PSTUCCO)
    at, _ = s.face("f", w, d)
    with at:
        s.door(0, 0.4, tone=Tone(0x2f6fae, "clean", 0.42), steps=1)
        for x in (-w * 0.24, w * 0.24):
            with s.at(x, top + 0.5, -0.9):
                s.cbox(0, 0, 0.2, 1.7, 1.25, 1.5, PSTUCCO, b=0.03, n=n_(s))
                s.pane(0, 0.2, 1.1, 0.9, 0.97)
                for k in (-1, 1):
                    q = [(k * 1.05, 1.15, 1.15), (0, 1.95, 1.15), (0, 1.95, -1.2), (k * 1.05, 1.15, -0.35)]
                    s.quad(*(q if k < 0 else [q[1], q[0], q[3], q[2]]), SLATE, under=WHITE)
                P_ = np.array([[-0.85, 1.23, 0.97], [0.85, 1.23, 0.97], [0, 1.9, 0.97]], float)
                s.add(P_, np.tile([0, 0, 1.0], (3, 1)), P_[:, :2] * 0.5, np.array([[0, 1, 2]]), PSTUCCO)
        if s.q == 0:  # a bench, a lifebelt, a rope of floats by the door
            s.box(1.2, 0.75, 0.1, 1.7, 0.09, 0.5, BOARD, b=0.02)
            for x in (1.3, 2.7):
                s.box(x, 0.4, 0.15, 0.1, 0.36, 0.4, BOARD, n=0)
            with s.at(-1.35, 2.0, 0.09, rx=math.pi / 2):
                s.torus(0, 0, 0, 0.32, 0.09, WHITE, seg=16, tube=6)
                for k in range(4):
                    a = k * TAU / 4 + 0.4
                    s.ball(math.cos(a) * 0.32, 0.02, math.sin(a) * 0.32, 0.11, RED, seg=7, rings=5)
    s.lay(w + 0.8, d + 0.8, top + 3.4)


def netloft(s):
    """Tarred boards, wide doors for the boat below, a stair up the side, a beam to hoist the nets."""
    w, d, fh = 7.6, 8.4, 3.1
    s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.3, d + 0.2, STONE, b=0.05, n=1)
    s.body(w, d, 0.3, 1, fh + 0.3, 3, 3, PPLANK, skip={"f": {(0, 0), (1, 0), (2, 0)}})
    s.body(w, d, 0.6 + fh, 1, fh - 0.3, 3, 3, PPLANK, skip={"f": {(1, 0)}, "r": {(1, 0)}})
    top = 0.3 + 2 * fh
    T = Tone(0x9a4a36, "seam", 0.6, 0.1)
    s.gable(w, d, top, 3.0, T, wall=PPLANK, ridge="z", over=0.5)
    corners(s, w, d, 0.3, top, tone=Tone(0x3a3f46, "planks", 0.7))
    at, _ = s.face("f", w, d)
    with at:
        s.box(-2.3, 0.3, 0, 4.6, 2.9, 0.1, Tone(0x3a3f46, "planks", 0.7), b=0.03, n=n_(s), skip="z")
        for k in (-1, 1):
            s.box(k * 1.1 - 1.0, 0.36, 0.08, 2.0, 2.7, 0.1, Tone(0xe8dfcc, "planks", 0.7), b=0.03, n=n_(s), skip="z")
        s.box(-0.8, 0.75 + fh, 0, 1.6, 2.1, 0.12, Tone(0xe8dfcc, "planks", 0.7), b=0.03, n=n_(s), skip="z")
        if s.q < 2:
            s.box(-0.1, top + 1.3, -0.6, 0.2, 0.22, 2.3, OLD, b=0.03, n=n_(s))
            s.rod([(0, top + 1.3, 1.45), (0, top - 0.9, 1.45)], 0.035, ROPE, seg=5)
            s.box(-0.32, top - 1.5, 1.15, 0.64, 0.6, 0.6, Tone(0xc88a4a, "weave", 0.8), b=0.05, n=n_(s))
    with s.at(w / 2, 0, 0, ry=math.pi / 2):  # the stair
        n = 9
        if s.q < 2:
            for i in range(n):
                s.box(-3.4 + i * 0.36, 0.1 + i * 0.36, 0, 0.42, 0.09, 1.0, DECK, n=0)
            for z in (0.06, 0.98):
                s.rod([(-3.5, 0.0, z), (-3.5 + n * 0.36, n * 0.36, z)], 0.07, OLD, seg=4)
            s.rod([(-3.4, 1.0, 0.98), (-3.4 + n * 0.36, 1.0 + n * 0.36, 0.98), (1.2, 1.0 + n * 0.36, 0.98)], 0.05, OLD, seg=4)
            for x in (-3.4, -1.7, -0.1, 1.15):
                s.box(x, 0 if x > -0.5 else (x + 3.4), 0.93, 0.1, (1.0 + min(n * 0.36, x + 3.4)) if x > -0.5 else 1.0, 0.1, OLD, n=0)
        s.box(-0.25, 0.1 + n * 0.36, 0, 1.6, 0.1, 1.05, DECK, n=0)
        s.box(-0.35, 0.2 + n * 0.36, 0, 1.2, 2.1, 0.1, Tone(0xe8dfcc, "planks", 0.7), b=0.03, n=n_(s), skip="z")
    s.lay(w + 1.4, d + 1, top + 3)


def boathouse(s):
    """A wide shed with a boat in its doorway and rails down from it."""
    w, d, h = 11.0, 9.0, 4.4
    T = Tone(0x8a9298, "seam", 0.5, 0.5)
    for side in "bl":
        at, W = s.face(side, w, d)
        with at:
            s.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, h, 0), (-W / 2, h, 0), PPLANK, cut=3 if s.q == 0 else 1)
    s.body(w, d, 0, 1, h, 4, 3, PPLANK, sides="r")
    at, W = s.face("f", w, d)
    with at:
        for a, b in ((-W / 2, -2.7), (2.7, W / 2)):
            s.quad((a, 0, 0), (b, 0, 0), (b, h, 0), (a, h, 0), PPLANK)
        s.quad((-2.7, 3.7, 0), (2.7, 3.7, 0), (2.7, h, 0), (-2.7, h, 0), PPLANK)
        s.box(-2.9, 0, -0.1, 0.24, 3.8, 0.22, WHITE, b=0.03, n=n_(s))
        s.box(2.66, 0, -0.1, 0.24, 3.8, 0.22, WHITE, b=0.03, n=n_(s))
        s.box(-2.9, 3.6, -0.1, 5.8, 0.24, 0.22, WHITE, b=0.03, n=n_(s))
        s.quad((-2.7, 0, -4), (2.7, 0, -4), (2.7, 3.7, -4), (-2.7, 3.7, -4), Tone(0x2b2723, "planks", 0.9))
        for sg in (-1, 1):
            q = [(sg * 2.7, 0, 0), (sg * 2.7, 0, -4), (sg * 2.7, 3.7, -4), (sg * 2.7, 3.7, 0)]
            s.quad(*(q if sg > 0 else q[::-1]), Tone(0x3a332c, "planks", 0.9))
            s.box(sg * 3.9 - 1.15, 0.1, 0.06, 2.3, 3.5, 0.12, Tone(0xe8dfcc, "planks", 0.7), b=0.03, n=n_(s))
        with s.at(0, 0.75, -0.4, ry=-math.pi / 2):
            hull(s, 5.6, 2.1, 0.8, Tone(0x2f7fb8, "clean", 0.4), band=Tone(0xb03a2e, "clean", 0.5))
    s.gable(w, d, h, 3.2, T, wall=PPLANK, ridge="z", over=0.6)
    s.lay(w + 1.2, d + 1.4, h + 3.2)


def fishhall(s):
    """The fish market: posts and arches of white timber, slabs of ice with the day's catch, a long glazed ridge."""
    w, d, h = 22.0, 9.0, 4.4
    s.cbox(0, 0, 0, w + 0.8, 0.3, d + 0.8, STONE, b=0.05, n=n_(s))
    k = 6
    for side in "fb":
        at, W = s.face(side, w, d)
        with at:
            for i in range(k + 1):
                x = -W / 2 + 0.2 + i * (W - 0.4) / k
                s.box(x - 0.17, 0.3, -0.4, 0.34, h - 0.3, 0.34, WHITE, b=0.04, n=n_(s))
                if s.q < 2 and i < k:
                    c, r = x + (W - 0.4) / k / 2, (W - 0.4) / k / 2 - 0.1
                    a = np.linspace(0, math.pi, 9 if s.q == 0 else 5)
                    s.rod(np.stack([c + np.cos(a) * r, h - 0.5 - r * 0.5 + np.sin(a) * r * 0.5, 0 * a - 0.22], -1), 0.09, WHITE, seg=5 if s.q == 0 else 3)
            s.box(-W / 2, h - 0.5, -0.35, W, 0.5, 0.3, Tone(0x2f6fae, "clean", 0.45), b=0.04, n=n_(s))
    s.box(-w / 2 + 1, 0.3, -d / 2 + 1.1, w - 2, h - 0.3, 0.12, Tone(0xdfe7e6, "clean", 0.5), b=0.02, n=0)
    for i in range(k):  # the slabs
        x = -w / 2 + (i + 0.5) * w / k
        s.box(x - 1.45, 0.3, 1.5, 2.9, 0.85, 1.7, Tone(0x3f8fb0 if i % 2 else 0xe8e2d2, "clean", 0.4), b=0.04, n=n_(s))
        s.box(x - 1.45, 1.15, 1.5, 2.9, 0.2, 1.7, ICE, b=0.06, n=n_(s))
        if s.q == 0:
            for a in range(5):
                for b in range(2):
                    with s.at(x - 1.1 + a * 0.55, 1.42, 1.95 + b * 0.75, ry=0.3):
                        c = [FISH, Tone(0xe08a5a, "clean", 0.3, 0.2), FISH][(a + i) % 3]
                        s.ball(0, 0, 0, 0.3, c, sx=0.5, sy=0.32, seg=8, rings=6)
                        s.quad((-0.1, 0.02, -0.42), (0.1, 0.02, -0.42), (0.02, 0.02, -0.22), (-0.02, 0.02, -0.22), c, under=c)
        elif s.q == 1:
            s.box(x - 1.2, 1.3, 1.7, 2.4, 0.1, 1.3, FISH, n=0)
    s.gable(w, d, h, 2.6, Tone(0x5f8f9c, "seam", 0.5, 0.3), wall=PPLANK, over=0.7)
    s.cbox(0, h + 2.2, 0, w * 0.72, 1.0, 1.7, WHITE, b=0.04, n=n_(s))
    for z in (0.87, -0.87):
        with s.at(0, 0, z, ry=0 if z > 0 else math.pi):
            s.cells(w * 0.7, h + 2.35, 1, 0.75, 8, WHITE, kind="room")
    s.gable(w * 0.72, 1.7, h + 3.2, 0.7, Tone(0x5f8f9c, "seam", 0.5, 0.3), wall=WHITE, over=0.25)
    s.lay(w, d, h + 4)


def quayA(s):
    """A merchant's house: four floors of boards under a steep gable, a shop below, a hoist on top."""
    w, d, fh, g = 6.8, 8.6, 2.9, 3.6
    s.body(w, d, g, 3, fh, 3, 3, PPLANK, heads=WHITE, skip={"f": {(1, 1), (1, 2)}})
    s.wall_side(w, d, g)
    at, W = s.face("f", w, d)
    top = g + 3 * fh
    with at:
        s.shopfront(W, g, Tone(0xf2ead8, "clean", 0.42), awning=0x2f6fae, sign=0x24406e)
        for j in (1, 2):
            s.box(-0.75, g + j * fh + 0.3, 0, 1.5, 2.0, 0.12, GREEN, b=0.03, n=n_(s), skip="z")
        s.pane(0, top + 1.0, 1.0, 1.3, 0.03)
        if s.q < 2:
            for a, b, c, e in ((-0.65, 0.9, 1.3, 0.1), (-0.65, 2.3, 1.3, 0.1), (-0.65, 0.9, 0.1, 1.5), (0.55, 0.9, 0.1, 1.5)):
                s.box(a, top + b, 0, c, e, 0.1, WHITE, b=0.02, n=n_(s), skip="z")
            s.box(-0.1, top + 3.1, -0.6, 0.2, 0.22, 2.0, OLD, b=0.03, n=n_(s))
            s.rod([(0, top + 3.1, 1.2), (0, top + 0.4, 1.2)], 0.03, ROPE, seg=4)
    s.gable(w, d, top, 4.4, TILE, wall=PPLANK, ridge="z", over=0.3)
    corners(s, w, d, g, top)
    s.lay(w, d, top + 4.4)


def quayB(s):
    """Painted plaster, three floors, a stepped gable, a balcony with washing over the shop."""
    w, d, fh, g = 6.8, 8.6, 3.0, 3.6
    s.body(w, d, g, 2, fh, 3, 3, PSTUCCO, style=TALL)
    s.wall_side(w, d, g)
    at, W = s.face("f", w, d)
    top = g + 2 * fh
    with at:
        s.shopfront(W, g, Tone(0x2f6b8a, "clean", 0.42), awning=0xe0523a, sign=0x1d3f52)
        s.balcony(0, g + 0.1, W * 0.96, 0.95)
        for k, (hw, h) in enumerate(((W / 2, 0.9), (W * 0.38, 0.9), (W * 0.26, 0.9), (W * 0.13, 0.9))):
            y = top + k * 0.9
            s.box(-hw, y, -0.42, hw * 2, h, 0.42, PSTUCCO, b=0.03, n=n_(s))
            if s.q < 2:
                for q in (-1, 1):
                    s.box(q * hw - (W * 0.12 if q > 0 else 0) - 0.04, y + h, -0.46, W * 0.12 + 0.08, 0.12, 0.5, WHITE, b=0.03, n=n_(s))
        s.pane(0, top + 0.6, 0.9, 1.2, 0.02)
    s.gable(w, d - 0.4, top, 3.2, SLATE, over=0.02, wall=PSTUCCO, ridge="z")
    s.chimney(w * 0.3, -2.4, top + 0.6, 3.0)
    s.lay(w, d, top + 3.6)


def quayRow(s):
    """Three narrow houses that share their walls: each its own height, colour and gable."""
    fh, g, d = 2.9, 3.5, 9.0
    cs = [PPLANK, Tone(0xe9e2d0, "planks", 0.8), PSTUCCO]
    for i, (n, h) in enumerate(((4, 3.8), (3, 3.4), (4, 3.2))):
        w = 5.13
        with s.at((i - 1) * 5.13, 0, 0):
            top = g + n * fh
            t = cs[i]
            s.body(w, d, g, n, fh, 2, 3, t, style=[SASH, PAIR, TALL][i], sides="fb" + ("l" if i == 0 else "") + ("r" if i == 2 else ""), heads=WHITE if i < 2 else None)
            if i == 1 or n == 4:
                for sg in (-1, 1):
                    with s.at(sg * w / 2, 0, 0, ry=sg * math.pi / 2):
                        s.quad((-d / 2, g, 0), (d / 2, g, 0), (d / 2, top, 0), (-d / 2, top, 0), t) if not ((i == 0 and sg < 0) or (i == 2 and sg > 0)) else None
            s.gable(w, d, top, h, [TILE, SLATE, TILE][i], wall=t, ridge="z", over=0.02)
            at, W = s.face("f", w, d)
            with at:
                s.shopfront(W - 0.1, g, Tone([0x2c6a4e, 0xa8442f, 0x2f5f9e][i], "clean", 0.42), awning=[0x2f9a78, 0xf0a52e, 0x2f73c9][i], sign=[0x1d4635, 0x6e2a1e, 0x24406e][i])
                s.pane(0, top + 0.7, 0.9, 1.2, 0.03)
            at, W = s.face("b", w, d)
            with at:
                s.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, g, 0), (-W / 2, g, 0), t)
            if i != 1:
                sg = i - 1
                with s.at(sg * w / 2, 0, 0, ry=sg * math.pi / 2):
                    s.quad((-d / 2, 0, 0), (d / 2, 0, 0), (d / 2, g, 0), (-d / 2, g, 0), t)
    s.chimney(-2.5, -1.5, g + 3 * fh + 1.5, 5.2)
    s.chimney(2.5, -1.5, g + 3 * fh + 1.5, 5.0)
    s.lay(15.4, d, g + 4 * fh + 3.8)


def store_(s):
    """A brick warehouse: five floors of arched windows, loading doors up the middle, a hoist, a row of three gables."""
    w, d, fh, n = 15.0, 10.0, 3.2, 5
    s.body(w, d, 0.0, n, fh, 6, 4, PBRICK, heads=STONE, skip={"f": {(2, j) for j in range(n)} | {(3, j) for j in range(n)}, "b": {(1, 0)}})
    at, W = s.face("f", w, d)
    top = n * fh
    with at:
        for j in range(n):
            s.box(-1.35, j * fh + 0.12, 0, 2.7, 2.5, 0.14, GREEN if j else Tone(0x5a4632, "planks", 0.7), b=0.03, n=n_(s), skip="z")
            if j and s.q < 2:
                s.box(-1.6, j * fh - 0.08, 0, 3.2, 0.16, 1.0, OLD, b=0.03, n=n_(s), skip="z")
        if s.q < 2:
            s.box(-0.14, top + 1.4, -0.6, 0.28, 0.3, 2.4, IRON, b=0.03, n=n_(s))
            s.rod([(0, top + 1.4, 1.5), (0, 6.6, 1.5)], 0.04, IRON, seg=4)
            s.box(-0.6, 5.6, 1.0, 1.2, 1.0, 1.0, Tone(0xc88a4a, "planks", 0.8), b=0.04, n=n_(s))
            for x in (-W / 2 + 0.3, W / 2 - 0.3, -2.0, 2.0):
                with s.trim():
                    s.box(x - 0.22, 0, 0, 0.44, top, 0.16, PBRICK, b=0.03, n=n_(s), skip="z")
    s.ledge(w, d, top - 0.05, 0.4, 0.25, STONE, teeth=0.7)
    for i in range(3):
        with s.at((i - 1) * w / 3, 0, 0):
            s.gable(w / 3, d, top + (0.3 if s.q < 2 else 0), 2.6, SLATE, wall=PBRICK, ridge="z", over=0.05)
    s.lay(w, d, top + 3)


def flatsSea(s):
    """Seven floors of flats like the decks of a ship: long white balconies with round ends, two round windows, a flag."""
    w, d, fh, n = 15.4, 9.4, 3.05, 7
    s.body(w, d, 0, n, fh, 7, 3, PSTUCCO, style=RIBBON, skip={"f": {(3, 0)}})
    at, W = s.face("f", w, d)
    top = n * fh
    with at:
        s.door(0, 0.02, 2.0, 2.6, tone=NAVY, steps=1, hood=WHITE)
        for j in range(1, n):
            y = j * fh
            if s.q == 2:
                s.box(-W * 0.46, y - 0.1, 0, W * 0.92, 0.9, 1.4, WHITE, n=0, skip="z")
                continue
            r = 1.4
            a = np.linspace(0, math.pi / 2, 7 if s.q == 0 else 4)
            out = [(-W * 0.46, 0), *[(-W * 0.46 + r - math.cos(v) * r, math.sin(v) * r) for v in a], *[(W * 0.46 - r + math.sin(v) * r, math.cos(v) * r) for v in a], (W * 0.46, 0)]
            path = np.array([(x, y + 0.32, z) for x, z in out], float)
            s.sweep(path, np.array([[0.05, -0.42], [0.05, 0.42], [-0.05, 0.42], [-0.05, -0.42]]), WHITE, smooth=False)
            P_ = np.array([(x, y - 0.02, z) for x, z in out], float)
            m = len(P_)
            F = np.array([[0, i, i + 1] for i in range(1, m - 1)])
            s.add(P_, np.tile([0, 1.0, 0], (m, 1)), P_[:, [0, 2]] * 0.5, F, DECK)
            s.add(P_ - (0, 0.1, 0), np.tile([0, -1.0, 0], (m, 1)), P_[:, [0, 2]] * 0.5, F[:, ::-1], WHITE)
            if s.q == 0:
                s.rod(path + (0, 0.62, 0), 0.035, STEEL, seg=5)
    s.ledge(w, d, top - 0.04, 0.3, 0.3, WHITE)
    s.parapet(w, d, top + (0.2 if s.q < 2 else 0), 0.85 if s.q < 2 else 1.05, tone=WHITE)
    s.clutter(w, d, top + 0.26, tank=False, vents=2, plant=3)
    if s.q < 2:
        s.cyl(w * 0.3, top + 0.3, -1, 0.95, 2.6, NAVY, seg=16 if s.q == 0 else 7, n=1)  # a funnel, for fun
        s.cyl(w * 0.3, top + 2.2, -1, 0.99, 0.5, RED, seg=16 if s.q == 0 else 7, n=1)
        s.rod([(-w * 0.36, top, 2), (-w * 0.36, top + 5, 2)], 0.06, WHITE, seg=5)
    s.lay(w, d + 1.4, top + 3)


def towerSail(s):
    """A tower shaped like a sail full of wind: glass that leans to a point behind one white edge."""
    d, fh, n = 11.0, 3.2, 24
    g = 5.2
    base = 15.0
    H = g + n * fh
    s.lobby(base, d, g)
    chunk = (2, 3, 6)[s.q]
    back = -base / 2
    wide = lambda y: base * (1 - max(0.0, (y - g) / (H - g)) ** 1.9 * 0.9)
    CW = Tone(0xffffff, "curtain", 1.0)
    r0 = 4
    for i in range(0, n, chunk):
        y0, y1 = g + i * fh, g + (i + chunk) * fh
        a, b = wide(y0), wide(y1)
        F = np.array([[0, 1, 2], [0, 2, 3]])
        for z in (d / 2, -d / 2):  # the flat sides: the glass is cut along the curve
            P_ = np.array([[back, y0, z], [back + a, y0, z], [back + b, y1, z], [back, y1, z]], float)
            U_ = np.array([[r0, i], [r0 + a / 1.7, i], [r0 + b / 1.7, i + chunk], [r0, i + chunk]], float)
            s.add(P_, np.tile([0, 0, 1.0 if z > 0 else -1.0], (4, 1)), U_, F if z > 0 else F[:, ::-1], CW)
        nrm = lambda y: np.array([2.0, wide(y - 1) - wide(y + 1), 0]) / np.hypot(2.0, wide(y - 1) - wide(y + 1))
        P_ = np.array([[back + a, y0, d / 2], [back + a, y0, -d / 2], [back + b, y1, -d / 2], [back + b, y1, d / 2]], float)
        s.add(P_, np.array([nrm(y0), nrm(y0), nrm(y1), nrm(y1)]), np.array([[r0, i], [r0 + 6, i], [r0 + 6, i + chunk], [r0, i + chunk]], float), F, CW)
        if s.q < 2 and i and i % 6 == 0:  # a white belt every six floors
            s.box(back, y0 - 0.15, -d / 2 - 0.15, a + 0.15, 0.3, d + 0.3, WHITE, b=0.04, n=n_(s))
    ys = np.linspace(g - 0.4, H + 4, (26, 12, 7)[s.q])
    for z in (d / 2 + 0.1, -d / 2 - 0.1):  # the white edges
        s.rod([(back + wide(min(y, H)) + 0.15 - max(0, y - H) * 0.5, y, z) for y in ys], 0.3, WHITE, seg=(8, 5, 3)[s.q])
    s.box(back, H - 0.1, -d / 2, wide(H), 0.3, d, WHITE, n=0)
    s.box(back - 0.5, 0, -d / 2 - 0.3, 0.6, H + 5, d + 0.6, WHITE, b=0.08, n=n_(s))
    if s.q < 2:
        s.rod([(back - 0.2, H + 5, 0), (back - 0.2, H + 13, 0)], 0.12, STEEL, seg=6)
        s.ball(back - 0.2, H + 13, 0, 0.2, Tone(0xff4a3a, "clean", 0.3, g=1.0), seg=8, rings=5)
    s.lay(base, d, H + 5)


def towerDeck(s):
    """Twenty floors of white decks and blue glass, with a bridge, a radar and a mast on top."""
    w, d, fh, n, g = 13.0, 12.0, 3.2, 16, 5.0
    s.lobby(w, d, g)
    s.glass(w - 1.0, d - 1.0, g, n, fh, 8, 7, Tone(0xffffff, "curtain", 1.0), fins=None)
    for j in range(n + 1):
        y = g + j * fh
        if s.q == 2 and j % 2:
            continue
        o = 0.9 if j % 4 else 1.5
        s.cbox(0, y - 0.3, 0, w - 1 + o, 0.62 if s.q < 2 else 0.9, d - 1 + o, WHITE, b=0.12 if s.q == 0 else 0, n=n_(s))
    y = g + n * fh
    s.cbox(0, y + 0.3, 0, w - 3, 2.8, d - 4, WHITE, b=0.1, n=n_(s))
    for side in "fbrl":
        at, W = s.face(side, w - 3, d - 4)
        with at:
            s.cells(W - 0.4, y + 1.2, 1, 1.4, 5, WHITE, kind="room", z=0.03)
    s.cbox(0, y + 3.1, 0, w - 2.4, 0.3, d - 3.4, NAVY, b=0.06, n=n_(s))
    if s.q < 2:
        s.cyl(-2.5, y + 3.4, 0, 1.1, 3.4, RED, seg=18 if s.q == 0 else 8, n=1)
        s.cyl(-2.5, y + 6.0, 0, 1.14, 0.7, DARK, seg=18 if s.q == 0 else 8, n=1)
        s.rod([(2.5, y + 3.4, 0), (2.5, y + 12, 0)], 0.12, WHITE, seg=6)
        s.box(1.0, y + 8, -0.1, 3.0, 0.22, 0.2, WHITE, b=0.03, n=n_(s))
        s.ball(2.5, y + 12, 0, 0.2, Tone(0xff4a3a, "clean", 0.3, g=1.0), seg=8, rings=5)
    s.lay(w, d, y + 6)


def lighthouse(s):
    """The landmark: white with red bands, a gallery, a lantern that shines, the keeper's house at its foot."""
    H, sg = 24.0, (32, 14, 8)[s.q]
    r = lambda y: 3.1 - 1.35 * (y / H) ** 0.8
    s.lathe([(4.2, 0), (4.2, 0.8), (3.6, 1.1), (0, 1.1)], STONE, r=0.05, n=1, seg=sg)
    bands = 5
    for i in range(bands):
        a, b = 1.0 + i * (H - 1) / bands, 1.0 + (i + 1) * (H - 1) / bands
        ys = np.linspace(a, b, 4 if s.q == 0 else 2)
        s.lathe(None, Tone(0xd0402e, "clean", 0.5) if i % 2 else Tone(0xf6f1e6, "concrete", 0.6), smooth=[(r(y), y) for y in ys], seg=sg)
    s.cyl(0, H - 0.3, 0, 2.7, 0.35, WHITE, seg=sg, n=1)
    if s.q < 2:
        k = 14 if s.q == 0 else 8
        for i in range(k):
            a = i / k * TAU
            s.rod([(math.cos(a) * 2.5, H, math.sin(a) * 2.5), (math.cos(a) * 2.5, H + 1.1, math.sin(a) * 2.5)], 0.04, IRON, seg=4)
        for y in (0.6, 1.1):
            s.torus(0, H + y, 0, 2.5, 0.05, IRON, seg=sg, tube=4)
        for j, y in enumerate((4.2, 9.0, 13.8, 18.4)):
            with s.at(0, 0, 0, ry=0.25 + j * 0.5):
                s.box(-0.5, y - 0.1, r(y) - 0.3, 1.0, 1.6, 0.5, WHITE, b=0.04, n=n_(s))
                s.pane(0, y + 0.05, 0.7, 1.25, r(y) + 0.22)
    s.cyl(0, H, 0, 1.45, 0.9, RED, seg=sg, n=1)
    s.cyl(0, H + 0.9, 0, 1.2, 2.1, GLOW, seg=max(6, sg // 2), n=1)
    if s.q < 2:
        for i in range(8):
            a = i / 8 * TAU
            s.rod([(math.cos(a) * 1.34, H + 0.9, math.sin(a) * 1.34), (math.cos(a) * 1.34, H + 3.0, math.sin(a) * 1.34)], 0.05, IRON, seg=4)
    s.lathe([(1.75, H + 3.0), (1.6, H + 3.3), (0.7, H + 4.4), (0.25, H + 4.8), (0, H + 5.0)], RED, r=0.03, n=1, seg=sg)
    if s.q < 2:
        s.ball(0, H + 5.2, 0, 0.3, BRASS, seg=10, rings=7)
    with s.at(6.2, 0, 1.2):
        s.body(7.0, 5.0, 0, 1, 3.2, 3, 2, Tone(0xf6f1e6, "concrete", 0.7), skip={"f": {(1, 0)}})
        s.gable(7.0, 5.0, 3.2, 2.2, RED.but(layer="slate"), wall=Tone(0xf6f1e6, "concrete", 0.7))
        at, _ = s.face("f", 7.0, 5.0)
        with at:
            s.door(0, 0.02, tone=RED, steps=1)
        s.chimney(2.4, 0, 4.4, 2.2, tone=Tone(0xf6f1e6, "concrete", 0.7))
    s.lay(12, 9, H + 5)


def crane(s):
    """A dock crane on four legs: the cab, a long arm over the water (towards +z), a hook."""
    Y = Tone(0xe8a32c, "clean", 0.45, 0.2)
    sg = 5 if s.q == 0 else 3
    for x in (-2.6, 2.6):
        for z in (-2.2, 2.2):
            s.rod([(x, 0.3, z), (x * 0.55, 8.6, z * 0.6)], 0.24, Y, seg=sg)
            if s.q < 2:
                s.cbox(x, 0, z, 1.1, 0.5, 0.8, DARK, b=0.05, n=n_(s))
        if s.q < 2:
            s.rod([(x * 0.93, 1.6, -2.05), (x * 0.68, 6.4, 1.5)], 0.1, Y, seg=3)
            s.rod([(x * 0.93, 1.6, 2.05), (x * 0.68, 6.4, -1.5)], 0.1, Y, seg=3)
    s.cbox(0, 8.4, 0, 4.2, 0.6, 3.8, Y, b=0.06, n=n_(s))
    s.cbox(0, 9.0, -0.6, 2.8, 2.6, 3.4, Tone(0xf2ede0, "clean", 0.5), b=0.08, n=n_(s))
    with s.at(0, 0, 1.1):
        s.cells(2.4, 9.7, 1, 1.5, 2, WHITE, kind="room", z=0.02)
    s.cbox(0, 11.6, -0.6, 3.1, 0.22, 3.7, DARK, b=0.05, n=n_(s))
    tip = np.array([0, 20.0, 13.0])
    for x in (-0.7, 0.7):
        s.rod([(x, 9.6, 1.1), (x * 0.3, *tip[1:])], 0.16, Y, seg=sg)
        s.rod([(x, 11.8, -0.6), (x * 0.3, tip[1] - 0.4, tip[2] - 0.5)], 0.1, Y, seg=sg)
    if s.q < 2:
        for i in range(8 if s.q == 0 else 4):
            t = (i + 0.5) / (8 if s.q == 0 else 4)
            a, b = np.array([0, 9.6, 1.1]) * (1 - t) + tip * t, np.array([0, 11.8, -0.6]) * (1 - t) + (tip - (0, 0.4, 0.5)) * t
            s.rod([a, b], 0.07, Y, seg=3)
        s.rod([(0, 14.5, -2.0), (0, 11.8, -2.0)], 0.14, Y, seg=sg)
        s.rod([(0, 14.4, -2.0), tuple(tip)], 0.05, DARK, seg=3)
        s.rod([tuple(tip), (0, 8.0, 13.0)], 0.05, DARK, seg=3)
        s.cbox(0, 7.0, 13.0, 0.7, 1.0, 0.5, DARK, b=0.06, n=n_(s))
    s.lay(7, 6, 16)


# ---------- Boats ----------

def trawler(s):
    """A fishing boat: high bow, wheelhouse, a mast with its boom, floats and a net on deck."""
    L, W = 10.5, 3.7
    y, hw, top = hull(s, L, W, 1.35, PCLEAN, band=Tone(0x8c2f26, "clean", 0.6), sheer=0.6)
    s.cbox(1.6, y, 0, 2.6, 2.5, 2.2, WHITE, b=0.08, n=n_(s))
    s.cbox(1.6, y + 2.5, 0, 3.1, 0.16, 2.6, Tone(0xd0402e, "clean", 0.45), b=0.05, n=n_(s))
    for side in "fbrl":
        at, w = s.face(side, 2.6, 2.2)
        with s.at(1.6, 0, 0):
            with at:
                s.cells(w - 0.3, y + 1.35, 1, 0.85, 3 if side in "fb" else 2, WHITE, kind="room", z=0.03)
    sg = 6 if s.q == 0 else 3
    s.rod([(-0.4, y, 0), (-0.4, y + 6.2, 0)], 0.11, BOARD, seg=sg)
    s.rod([(-0.4, y + 2.0, 0), (-4.4, y + 4.3, 0)], 0.08, BOARD, seg=sg)
    if s.q < 2:
        s.rod([(-0.4, y + 6.0, 0), (-4.4, y + 4.3, 0)], 0.025, DARK, seg=3)
        s.rod([(-0.4, y + 6.0, 0), (L / 2 - 0.3, float(top(L / 2 - 0.3)), 0)], 0.025, DARK, seg=3)
        s.rod([(-0.4, y + 6.0, 0), (-L / 2 + 0.2, float(top(-L / 2 + 0.2)), 0)], 0.025, DARK, seg=3)
        s.rod([(-4.2, y + 4.2, 0), (-4.2, y + 1.6, 0)], 0.03, DARK, seg=3)
        with s.at(-3.0, y, 0):
            lump(s, (0, 0.35, 0), 1.05, (0x2f6a62, 0x4f8f86, 0x8fc4b8), 0.5, 9, 5, tone=NET)
        for i, c in enumerate((0xf0732c, 0xf0732c, 0xf6e27a)):
            s.ball(-1.6 + i * 0.36, y + 0.24, -0.9 + i * 0.1, 0.24, Tone(c, "clean", 0.4), seg=9 if s.q == 0 else 6, rings=6)
        for sg_ in (-1, 1):
            for x in (-3.2, -1.2, 0.8):
                with s.at(x, 0.72, sg_ * (float(hw(x)) + 0.06), rx=math.pi / 2):
                    s.torus(0, 0, 0, 0.3, 0.11, RUBBER, seg=12 if s.q == 0 else 6, tube=5 if s.q == 0 else 3)
        s.ball(-0.4, y + 6.25, 0, 0.14, GLOW, seg=7, rings=5)
        s.quad((-0.4, y + 5.9, 0.0), (-1.3, y + 5.65, 0.05), (-1.3, y + 5.1, 0.05), (-0.4, y + 5.3, 0.0), PCLOTH, under=PCLOTH)
    s.lay(L, W, 7)


def dory(s):
    """A rowing boat with its oars in."""
    y, hw, top = hull(s, 4.6, 1.7, 0.6, PCLEAN, rail=BOARD, deck=BOARD, sheer=0.5, low=0.25)
    if s.q < 2:
        for x in (-1.0, 0.5):
            s.cbox(x, 0.5, 0, 0.36, 0.07, float(hw(x)) * 1.86, BOARD, n=0)
        for z in (-0.3, 0.3):
            s.rod([(-1.9, 0.62, z), (1.3, 0.66, z * 1.4)], 0.04, OLD, seg=4)
            s.cbox(1.55, 0.62, z * 1.45, 0.6, 0.05, 0.2, OLD, n=0)
    s.lay(4.6, 1.7, 1)


def yacht(s):
    """White, with one tall sail in the copy's own colour and a jib."""
    y, hw, top = hull(s, 8.0, 2.5, 0.85, WHITE, band=NAVY, rail=BOARD, sheer=0.4)
    s.cbox(0.2, y, 0, 2.8, 0.75, 1.3, WHITE, b=0.15 if s.q == 0 else 0, n=n_(s))
    s.rod([(0.7, y, 0), (0.7, 11.2, 0)], 0.09, STEEL, seg=6 if s.q == 0 else 3)
    s.rod([(0.7, 1.9, 0), (-3.4, 1.8, 0.35)], 0.07, STEEL, seg=5 if s.q == 0 else 3)
    k = (8, 4, 2)[s.q]
    for a, b, c, belly, t in (((0.62, 1.95), (0.62, 11.0), (-3.3, 1.9), 0.55, PCLOTH), ((3.8, 1.35), (0.8, 9.6), (0.9, 1.6), 0.5, CANVAS)):
        def f(u, v, a=a, b=b, c=c, belly=belly):
            v = v * 0.985
            x = (a[0] + (b[0] - a[0]) * v) * (1 - u) + (c[0] + (b[0] - c[0]) * v) * u
            yy = (a[1] + (b[1] - a[1]) * v) * (1 - u) + (c[1] + (b[1] - c[1]) * v) * u
            return np.stack([x, yy, np.sin(u * math.pi * 0.9) * belly * (1 - v ** 3)], -1)
        s.sheet(f, k, k, t, double=0.03)
    s.lay(8, 2.5, 11)


def ferry(s):
    """The harbour ferry: two decks of windows, a striped funnel."""
    L, W = 22.0, 6.4
    y, hw, top = hull(s, L, W, 1.9, NAVY, band=RED, sheer=0.3, blunt=3.4)
    for lv, (l, w) in enumerate(((15.5, 5.2), (11.5, 4.6))):
        yy = y + 0.1 + lv * 2.7
        s.cbox(-1.4, yy, 0, l, 2.55, w, WHITE, b=0.1, n=n_(s))
        s.cbox(-1.4, yy + 2.5, 0, l + 1.0, 0.18, w + 0.7, WHITE, b=0.05, n=n_(s))
        for side in "fbrl":
            at, k = s.face(side, l, w)
            with s.at(-1.4, 0, 0):
                with at:
                    s.cells(k - 0.6, yy + 1.0, 1, 1.05, 11 if side in "fb" and lv == 0 else 8 if side in "fb" else 3, WHITE, kind="room", z=0.03)
    t = y + 5.5
    s.cbox(3.4, t, 0, 2.2, 1.9, 3.0, WHITE, b=0.08, n=n_(s))
    with s.at(3.4, 0, 0):
        at, k = s.face("r", 2.2, 3.0)
        with at:
            s.cells(k - 0.3, t + 0.8, 1, 0.8, 3, WHITE, kind="room", z=0.03)
    s.cyl(-2.6, t, 0, 0.95, 2.8, Tone(0xe8a32c, "clean", 0.45), seg=16 if s.q == 0 else 7, n=1)
    s.cyl(-2.6, t + 1.9, 0, 0.99, 0.6, NAVY, seg=16 if s.q == 0 else 7, n=1)
    if s.q < 2:
        s.rod([(3.4, t + 1.9, 0), (3.4, t + 4.6, 0)], 0.07, WHITE, seg=5)
        for x in (-6.5, -5.4, 0.8):
            for z in (-2.5, 2.5):
                s.ball(x, y + 3.1, z, 0.45, Tone(0xf0732c, "clean", 0.45), sx=1.7, sy=0.7, seg=9 if s.q == 0 else 6, rings=6)
    s.lay(L, W, 10)


# ---------- On the quay ----------

def nets(s):
    """Nets hung out to dry on a rail, with their floats."""
    for x in (-2.4, 0, 2.4):
        for z in (-0.7, 0.7):
            s.rod([(x, 0, z), (x, 2.5, 0)], 0.07, OLD, seg=5 if s.q == 0 else 3)
    s.rod([(-2.8, 2.5, 0), (2.8, 2.5, 0)], 0.07, OLD, seg=5 if s.q == 0 else 3)
    k = (10, 5, 2)[s.q]
    for i, t in ((-1, NET), (1, NETR)):
        def f(u, v, i=i):
            x = i * 1.25 + (u - 0.5) * 2.3
            sag = np.abs(np.sin(u * math.pi * 3)) * 0.16 * v
            return np.stack([x, 2.55 - v * 1.95 + sag, 0.1 + v * 0.75 + np.sin(u * 14) * 0.07 * v], -1)
        s.sheet(f, k, max(2, k // 2), t, double=0.03)
    if s.q == 0:
        for i in range(9):
            s.ball(-2.3 + i * 0.57, 0.6 + 0.12 * (i % 2), 0.9, 0.12, Tone([0xf0732c, 0xf6e27a, 0xf7f1e4][i % 3], "clean", 0.4), seg=7, rings=5)
    s.lay(5.4, 1.8, 2.6)


def crates(s):
    """Fish boxes in the copy's colour, a lobster pot or two, a coil of rope."""
    for i, (x, y, z, r) in enumerate(((-0.9, 0, 0, 0.1), (-0.85, 0.5, 0.02, -0.05), (0.35, 0, 0.1, -0.15), (-0.8, 1.0, 0, 0.2))):
        with s.at(x, y, z, ry=r):
            s.cbox(0, 0, 0, 1.1, 0.46, 0.75, PCLEAN, b=0.04, n=n_(s))
            if s.q == 0:
                s.cbox(0, 0.4, 0, 0.98, 0.08, 0.63, ICE if i % 2 else FISH, b=0.02)
    for x, z in ((1.5, -0.1), (1.45, 0.75)) if s.q < 2 else ((1.5, 0.2),):
        with s.at(x, 0.05, z):
            if s.q < 2:
                s.cbox(0, 0, 0, 1.0, 0.06, 0.62, BOARD, n=0)
                for a in (-0.45, 0, 0.45):
                    v = np.linspace(0, math.pi, 7 if s.q == 0 else 4)
                    s.rod(np.stack([0 * v + a, np.sin(v) * 0.5 + 0.03, np.cos(v) * 0.3], -1), 0.035, OLD, seg=4)
                v = np.linspace(0, math.pi, 7)
                s.sheet(lambda p, q: np.stack([(p - 0.5) * 0.9, np.sin(q * math.pi) * 0.47 + 0.03, np.cos(q * math.pi) * 0.28], -1), 2, 6 if s.q == 0 else 3, NET, double=0.02)
            else:
                s.cbox(0, 0, 0, 1.0, 0.45, 0.6, NET, n=0)
    if s.q == 0:
        for k in range(3):
            s.torus(0.4, 0.08 + k * 0.11, 0.95, 0.36 - k * 0.03, 0.06, ROPE, seg=16, tube=5)
    s.lay(3.4, 1.9, 1.5)


def bollard(s):
    s.cyl(0, 0, 0, 0.36, 0.12, IRON, seg=(14, 7, 4)[s.q], n=1)
    s.lathe([(0.22, 0.1), (0.2, 0.55), (0.34, 0.68), (0.32, 0.84), (0, 0.9)], IRON, r=0.03, n=1, seg=(14, 7, 4)[s.q])
    if s.q == 0:
        for k in range(3):
            s.torus(0, 0.3 + k * 0.09, 0, 0.25, 0.05, ROPE, seg=14, tube=5)
    s.lay(0.8, 0.8, 0.9)


def buoys(s):
    """Round floats hung on a post, and a lifebelt."""
    s.rod([(0, 0, 0), (0, 2.7, 0)], 0.1, OLD, seg=7 if s.q == 0 else 3)
    if s.q < 2:
        s.rod([(-0.75, 2.45, 0), (0.75, 2.45, 0)], 0.06, OLD, seg=5)
        for i, (x, y, c) in enumerate(((-0.6, 1.95, 0xf0732c), (-0.2, 1.6, 0xf6e27a), (0.35, 1.9, 0xe8e2d2), (0.65, 1.5, 0xf0732c))):
            s.ball(x, y, 0.12, 0.24, Tone(c, "clean", 0.4), seg=9 if s.q == 0 else 6, rings=6)
            s.rod([(x, y + 0.2, 0.12), (x * 0.95, 2.45, 0)], 0.02, ROPE, seg=3)
    else:
        s.cbox(0, 1.5, 0, 1.3, 0.8, 0.4, Tone(0xf0732c, "clean", 0.4), n=0)
    s.lay(1.5, 0.6, 2.7)


def jetty(s):
    """Eight units of wooden pier along z, its deck at y 0, on piles that go 4 down."""
    k = 14 if s.q == 0 else 1
    for i in range(k):
        L = 8 / k
        s.box(-1.5, -0.16, -4 + i * L, 3.0, 0.16, L - (0.05 if k > 1 else 0), DECK, b=0.02, n=n_(s))
    for z in (-3.2, 0.8):
        for x in (-1.35, 1.35):
            s.cyl(x, -4, z, 0.2, 4.7 if z > 0 else 4.0, OLD, seg=8 if s.q == 0 else 4, n=1)
        if s.q < 2:
            s.box(-1.5, -0.45, z - 0.12, 3.0, 0.28, 0.24, OLD, n=0)
    s.lay(3, 8, 0.8)


def picket(s):
    """A white fence, four units long."""
    for y in (0.4, 0.85):
        s.box(-2, y, -0.04, 4, 0.09, 0.07, WHITE, n=0)
    k = (14, 7, 0)[s.q]
    for i in range(k):
        x = -2 + (i + 0.5) * 4 / k
        s.box(x - 0.075, 0.05, 0.02, 0.15, 1.05, 0.05, WHITE, b=0.02 if s.q == 0 else 0, n=n_(s))
    if s.q == 2:
        s.box(-2, 0.15, 0, 4, 0.9, 0.06, WHITE, n=0)
    for x in (-1.95, 1.95):
        s.cbox(x, 0, 0, 0.16, 1.2, 0.16, WHITE, b=0.03, n=n_(s))
    s.lay(4, 0.3, 1.2)


def marram(s):
    """Tufts of tall grass from the dunes."""
    n = (90, 26, 9)[s.q]
    a = s.rng.random(n) * TAU
    r = np.sqrt(s.rng.random(n)) * 0.75
    at = np.stack([np.cos(a) * r, 0 * a, np.sin(a) * r], 1)
    d = np.stack([np.cos(a) * 0.5 + 0.25, 0 * a + 1.3, np.sin(a) * 0.5], 1) + s.rng.normal(size=(n, 3)) * 0.12
    u = s.rng.random((n, 1))
    lo, hi = np.array([0.24, 0.3, 0.1]), np.array([0.62, 0.6, 0.27])
    P.leaves(s.m, at, d, (1.15, 1.4, 1.7)[s.q], lo + (hi - lo) * u, long=(7, 4.5, 3)[s.q], fold=0.15, droop=0.5, soft=d)
    s.lay(1.6, 1.6, 1.1)


def shorepine(s):
    """A pine the sea wind has bent: a leaning trunk, flat clouds of needles."""
    s.rng = s.m.rng
    tip = stem(s.m, s.q, 4.6, 0.28, P.PBARK, (1.5, 0.2), 1.4)
    ends = [(tip + (0.5, 0.5, 0), 1.35), (tip + (-0.6, 0.0, 0.9), 1.0), (tip + (1.6, 0.1, -0.7), 1.0), (tip + (-0.9, -0.9, -0.7), 0.85), (tip + (0.8, -0.8, 1.1), 0.8)]
    ends = ends[: (5, 5, 3)[s.q]]
    if s.q < 2:
        for e, _ in ends[1:]:
            P.branches(s.m, tip - (0.4, 0.9, 0), e, 0.1, 0.04, P.PBARK, k=4, seg=5 if s.q == 0 else 3)
    crown(s.m, s.q, ends, (0x1f4a34, 0x3a7a4c, 0x7fae62), 0.3, 1.2, sy=0.5)
    s.lay(4, 3.4, 6)


def gull(s):
    """A gull's body, front toward +x; its wings are gullwing, beating on their own."""
    k = (12, 7, 5)[s.q]
    W_ = Tone(0xf8f6f0, "clean", 0.6)
    s.ball(0, 0, 0, 0.34, W_, sx=1.7, sy=0.7, sz=0.75, seg=k, rings=max(4, k // 2))
    s.ball(0.56, 0.1, 0, 0.17, W_, seg=k, rings=max(4, k // 2))
    s.quad((-0.95, 0.02, 0.2), (-0.45, 0.05, 0.12), (-0.45, 0.05, -0.12), (-0.95, 0.02, -0.2), Tone(0xe8e6e0, "clean", 0.6), under=W_)
    s.cyl(0.0, 0, 0, 0.001, 0.001, W_, seg=3, n=1)
    s.ball(0.76, 0.06, 0, 0.07, Tone(0xf0a52e, "clean", 0.4), sx=1.8, sy=0.6, seg=6, rings=4)
    s.lay(1.8, 0.6, 0.4)


def gullwing(s):
    """One wing, from the shoulder at 0 out along +z."""
    G = Tone(0xb8c2cc, "clean", 0.6)
    D = Tone(0x3a4048, "clean", 0.6)
    W_ = Tone(0xf8f6f0, "clean", 0.6)
    s.quad((-0.28, 0.0, 0.0), (-0.24, 0.07, 0.85), (0.3, 0.07, 0.85), (0.32, 0.0, 0.0), G, under=W_)
    s.quad((-0.24, 0.07, 0.85), (-0.34, 0.0, 1.55), (0.02, 0.0, 1.55), (0.3, 0.07, 0.85), G, under=W_)
    s.quad((-0.34, 0.0, 1.55), (-0.42, -0.03, 1.85), (-0.28, -0.03, 1.85), (0.02, 0.0, 1.55), D, under=D)
    s.lay(1, 1.9, 0.2)


THINGS = {f.__name__.rstrip("_"): (f, True) for f in (
    cottageA, cottageB, netloft, boathouse, fishhall, quayA, quayB, quayRow, store_, flatsSea, towerSail, towerDeck, lighthouse, crane,
    trawler, dory, yacht, ferry, nets, crates, bollard, buoys, jetty, picket, marram, shorepine, gull, gullwing)}
for k in ("quayRow", "store", "flatsSea", "towerSail", "towerDeck", "ferry", "crane"):
    THINGS[k] = (THINGS[k][0], False)

if __name__ == "__main__":
    export_place("harbour", THINGS)
