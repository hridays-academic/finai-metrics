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


import harbour_town as town  # noqa: E402

THINGS = {f.__name__.rstrip("_"): (f, True) for f in (
    *town.NEAR, fishhall, lighthouse, crane,
    trawler, dory, yacht, ferry, nets, crates, bollard, buoys, jetty, picket, marram, shorepine, gull, gullwing)}
for f in (*town.BLOCKS, towerSail, towerDeck):
    THINGS[f.__name__] = (f, False)
for k in ("ferry", "crane"):
    THINGS[k] = (THINGS[k][0], False)

if __name__ == "__main__":
    export_place("harbour", THINGS)
