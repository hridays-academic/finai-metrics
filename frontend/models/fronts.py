"""The rest of the town's fronts (town.py builds them): each its own shape, finished on every side."""
import math

import numpy as np

from arch import *  # noqa: F401,F403
from kit import TAU, Tone, rect

n_ = lambda s: 1 if s.q == 0 else 0
CREAM = Tone(0xf3e6c8, "concrete", 0.7)
GLASSY = Tone(0xffffff, "curtain", 1.0)
RED = Tone(0xa8442f, "clean", 0.45)
GREEN = Tone(0x2c6a4e, "clean", 0.42)
NAVY = Tone(0x24406e, "clean", 0.42)
COPPER = Tone(0x5fa08c, "seam", 0.6, 0.2)
OLDRED = Tone(0x9c3f2e, "planks", 0.8)
PLANK = Tone(0x8a5f3c, "planks", 0.75)


def bay(s, x, y0, w, h, floors, tone, out=0.95, roof=SLATE):
    """A window that stands out from the wall, three-sided, over one or more floors."""
    fh = h / floors
    with s.at(x, 0, 0):
        A, B = np.array([w * 0.5, 0.0]), np.array([w * 0.29, out])
        L, turn = np.linalg.norm(A - B), math.atan2(out, w * 0.21)
        for k in (-1, 0, 1):
            m = (A + B) / 2 if k else np.array([0, out])
            with s.at((k or 1) * m[0], 0, m[1], ry=k * turn):
                s.cells(L if k else w * 0.58, y0, floors, fh, 1, tone, style=1)
        if s.q < 2:
            for f in range(floors + 1):
                s.cbox(0, y0 + f * fh - 0.12, out * 0.42, w * 0.78, 0.24, out * 1.32, WHITE, b=0.04, n=n_(s))
        s.quad((-w * 0.32, y0 + h, out + 0.1), (w * 0.32, y0 + h, out + 0.1), (w * 0.3, y0 + h + 0.7, 0), (-w * 0.3, y0 + h + 0.7, 0), roof)
        for k in (-1, 1):
            a = [(k * w * 0.32, y0 + h, out + 0.1), (k * w * 0.52, y0 + h, 0), (k * w * 0.3, y0 + h + 0.7, 0)]
            P = np.array(a if k > 0 else a[::-1], float)
            nn = np.cross(P[1] - P[0], P[2] - P[0])
            s.add(P, np.tile(nn / np.linalg.norm(nn), (3, 1)), P[:, [0, 2]] * 0.5, np.array([[0, 1, 2]]), roof)


# ---------- Houses ----------

def houseB(s):
    """Painted plaster, a four-sided slate roof, a two-storey bay and a dormer."""
    w, d, fh = 8.2, 7.4, 3.0
    s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.35, d + 0.2, STONE, b=0.05, n=1)
    s.body(w, d, 0.35, 2, fh, 3, 3, PSTUCCO, style=PAIR, skip={"f": {(0, 0), (2, 0), (2, 1)}, "b": {(1, 0)}})
    top = 0.35 + 2 * fh
    s.hip(w, d, top + 0.12, 2.7, SLATE, over=0.5)
    s.chimney(-w * 0.3, -1.0, top + 0.6, 2.9)
    at, _ = s.face("f", w, d)
    with at:
        s.door(-w / 3, 0.35, tone=RED, steps=1, hood=WHITE)
        bay(s, w / 3 - 0.25, 0.35, 2.9, 2 * fh - 0.25, 2, PSTUCCO)
        with s.at(-0.7, top + 0.55, -1.2):  # the dormer
            s.cbox(0, 0, 0.35, 1.6, 1.35, 1.0, PSTUCCO, b=0.03, n=n_(s))
            s.pane(0, 0.25, 1.05, 0.95, 0.87)
            if s.q < 2:
                for a, b in ((-0.56, 0.0), (0.56, 0.0)):
                    s.box(a - 0.05, 0.2, 0.86, 0.1, 1.05, 0.08, WHITE, n=0)
            for k in (-1, 1):
                q = [(k * 1.0, 1.25, 1.05), (0, 2.0, 1.05), (0, 2.0, -0.62), (k * 1.0, 1.25, 0.12)]
                s.quad(*(q if k < 0 else [q[1], q[0], q[3], q[2]]), SLATE, under=WHITE)
            P = np.array([[-0.85, 1.33, 0.9], [0.85, 1.33, 0.9], [0, 1.98, 0.9]], float)
            s.add(P, np.tile([0, 0, 1.0], (3, 1)), P[:, :2] * 0.5, np.array([[0, 1, 2]]), WHITE)
        if s.q == 0:
            for k in range(3):
                s.ball(-w * 0.08 + k * 0.42, 0.75, 0.4, 0.3, LEAFY.but(c=[0x5a9a3c, 0x4f8a35, 0x6aae3c][k]), seg=8, rings=6)
    s.lay(w + 1, d + 1, top + 2.8)


def houseC(s):
    """A cottage: boards above brick, a gable that comes forward, a veranda along the front."""
    w, d, fh = 8.6, 6.4, 2.9
    s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.35, d + 0.2, STONE, b=0.05, n=1)
    s.body(w, d, 0.35, 1, fh, 4, 3, Tone(0xb5674a, "brick", 0.85), skip={"f": {(1, 0)}, "b": {(2, 0)}}, heads=WHITE)
    s.body(w, d, 0.35 + fh, 1, fh - 0.4, 4, 3, PPLANK, style=PAIR, skip={"f": {(2, 0), (3, 0)}})
    top = 0.35 + 2 * fh - 0.4
    s.gable(w, d, top, 2.6, TILE, wall=PPLANK, over=0.5)
    if s.q < 2:
        s.ledge(w, d, 0.35 + fh - 0.05, 0.2, 0.08, WHITE)
    s.chimney(-w * 0.32, 0.4, top + 1.2, 2.6, tone=Tone(0xb5674a, "brick", 0.85))
    with s.at(w * 0.24, 0, d / 2 + 0.35):  # the gable in front
        with s.at(0, 0, 0.62):
            s.cells(3.9, 0.35 + fh, 1, fh - 0.4, 2, PPLANK, style=1)
        for k in (-1, 1):
            with s.at(k * 1.95, 0, 0, ry=k * math.pi / 2):
                s.quad((-0.62, 0.35 + fh, 0), (0.62, 0.35 + fh, 0), (0.62, top, 0), (-0.62, top, 0), PPLANK)
        s.gable(3.9, 2.2, top, 1.75, TILE, wall=PPLANK, ridge="z", over=0.35)
    at, _ = s.face("f", w, d)
    with at:
        s.door(-w / 8, 0.35, tone=NAVY, steps=1)
        yy = 0.35 + fh
        s.quad((-w / 2 - 0.2, yy - 0.5, 2.0), (w / 2 + 0.2, yy - 0.5, 2.0), (w / 2 + 0.2, yy + 0.02, 0), (-w / 2 - 0.2, yy + 0.02, 0), SLATE, cut=2 if s.q == 0 else 1)
        if s.q < 2:
            s.quad((w / 2 + 0.2, yy - 0.6, 2.0), (-w / 2 - 0.2, yy - 0.6, 2.0), (-w / 2 - 0.2, yy - 0.08, 0), (w / 2 + 0.2, yy - 0.08, 0), WHITE)
            s.box(-w / 2 - 0.2, 0, 0, w + 0.4, 0.3, 2.0, PLANK, b=0.03, n=n_(s), skip="z")
            for i in range(5):
                x = -w / 2 + 0.05 + i * (w - 0.1) / 4
                s.box(x - 0.09, 0.3, 1.75, 0.18, yy - 0.85, 0.18, WHITE, b=0.03, n=n_(s))
            s.box(-w / 2 - 0.2, yy - 0.66, 1.72, w + 0.4, 0.18, 0.24, WHITE, b=0.03, n=n_(s))
            for a, b in ((-w / 2 + 0.05, -w / 4), (0, w / 2 - 0.05)):
                s.box(a, 1.1, 1.8, b - a, 0.08, 0.08, WHITE, n=0)
                for i in range(int((b - a) / 0.3) if s.q == 0 else 0):
                    s.box(a + 0.15 + i * 0.3, 0.3, 1.81, 0.05, 0.8, 0.05, WHITE, n=0, skip="yY")
    s.lay(w + 1, d + 3, top + 2.7)


# ---------- Shops ----------

def shopB(s):
    """Three floors of painted plaster under a stepped gable, with one long balcony."""
    w, d, fh, g = 6.8, 8.0, 3.0, 3.7
    s.body(w, d, g, 2, fh, 3, 3, PSTUCCO, style=TALL)
    s.wall_side(w, d, g)
    at, W = s.face("f", w, d)
    top = g + 2 * fh
    with at:
        s.shopfront(W, g, Tone(0x2f5f9e, "clean", 0.42), awning=0x2f73c9, sign=0x24406e)
        s.balcony(0, g + 0.1, W * 0.96, 0.95)
        # The gable: three steps, a round window, a cap on each step.
        for k, (hw, h) in enumerate(((W / 2, 1.1), (W / 3, 1.05), (W / 6, 1.1))):
            y = top + [0, 1.1, 2.15][k]
            s.box(-hw, y, -0.42, hw * 2, h, 0.42, PSTUCCO, b=0.03, n=n_(s))
            if s.q < 2:
                for q in (-1, 1):
                    i = W / 6
                    s.box(q * hw - (i if q > 0 else 0) - 0.05, y + h, -0.48, i + 0.1, 0.14, 0.54, WHITE, b=0.03, n=n_(s))
        with s.at(0, top + 1.35, 0.0, rx=math.pi / 2):
            if s.q < 2:
                s.torus(0, 0, 0, 0.55, 0.09, WHITE, seg=20 if s.q == 0 else 8, tube=6)
        s.pane(0, top + 0.95, 0.8, 0.8, 0.02)
    s.gable(w, d - 0.4, top, 2.3, TILE, over=0.02, wall=PSTUCCO, ridge="z")
    s.chimney(w * 0.3, -2.4, top + 0.4, 2.4)
    s.ledge(w, d, top - 0.05, 0.24, 0.12, WHITE)
    s.lay(w, d, top + 3.2)


def shopC(s):
    """Boards, a window standing out over the shop, a steep slate top with small windows in it."""
    w, d, fh, g = 6.8, 8.0, 3.0, 3.7
    s.body(w, d, g, 2, fh, 3, 3, PPLANK, style=SASH, skip={"f": {(1, 0), (1, 1)}}, heads=WHITE)
    s.wall_side(w, d, g)
    at, W = s.face("f", w, d)
    top = g + 2 * fh
    with at:
        s.shopfront(W, g, Tone(0xd0893a, "clean", 0.42), awning=0x2f9a78, sign=0x5a2f22)
        bay(s, 0, g + 0.3, 2.7, 2 * fh - 0.7, 2, PPLANK, out=0.8)
        if s.q < 2:
            for x in (-W / 2 + 0.12, W / 2 - 0.12):
                with s.trim():
                    s.box(x - 0.14, g, 0, 0.28, 2 * fh, 0.12, WHITE, b=0.03, n=n_(s), skip="z")
    s.ledge(w, d, top - 0.05, 0.3, 0.24, WHITE, teeth=0.7)
    s.hip(w - 0.1, d - 0.1, top + 0.22, 2.3, SLATE, over=0.05, flat=0.62)
    with at:
        for x in (-W / 4, W / 4):
            s.box(x - 0.6, top + 0.5, -1.15, 1.2, 1.5, 1.05, WHITE, b=0.04, n=n_(s))
            s.pane(x, top + 0.7, 0.84, 1.05, -0.09)
            s.box(x - 0.7, top + 2.0, -1.2, 1.4, 0.14, 1.2, SLATE, b=0.03, n=n_(s))
    s.chimney(w * 0.32, -1.5, top + 1.0, 2.6)
    s.lay(w, d, top + 2.6)


def shopRow(s):
    """Three shops under two floors of flats, one tiled roof over them all."""
    w, d, fh, g = 15.4, 9.0, 3.0, 3.6
    s.body(w, d, g, 2, fh, 6, 3, PSTUCCO, style=PAIR)
    s.wall_side(w, d, g)
    at, W = s.face("f", w, d)
    top = g + 2 * fh
    with at:
        for i, (c, a, b) in enumerate(((0x2c6a4e, 0x2f9a78, 0x1d4635), (0xa8442f, 0xf0a52e, 0x6e2a1e), (0x2f5f9e, 0x2f73c9, 0x24406e))):
            with s.at((i - 1) * W / 3, 0, 0):
                s.shopfront(W / 3 - 0.12, g, Tone(c, "clean", 0.42), awning=a, sign=b)
        for i in (0.5, 2.5, 4.5):
            s.balcony(-W / 2 + (i + 0.5) * W / 6, g + fh + 0.1, W / 6 * 1.8, 0.95)
        if s.q < 2:
            for i in range(4):
                with s.trim():
                    s.box(-W / 2 + i * W / 3 - 0.16 + (0.16 if i == 0 else -0.16 if i == 3 else 0), 0, 0, 0.32, top, 0.3, WHITE, b=0.04, n=n_(s), skip="z")
    s.ledge(w, d, top - 0.05, 0.3, 0.3, WHITE)
    s.hip(w, d, top + 0.4, 2.6, TILE, over=0.55)
    for x in (-w * 0.3, 0.6, w * 0.32):
        s.chimney(x, -1.4, top + 1.6, 2.2)
    s.lay(w, d, top + 3)


# ---------- Flats ----------

def flatsB(s):
    """Six floors: a glass stair up the middle, long windows, corners that turn into balconies."""
    w, d, fh, n, b = 15.4, 9.0, 3.05, 6, 7
    s.body(w, d, 0, n, fh, b, 3, PSTUCCO, style=RIBBON, skip={"f": {(3, j) for j in range(n)} | {(2, 0), (4, 0)}})
    at, W = s.face("f", w, d)
    cw = W / b
    top = n * fh
    with at:
        with s.at(0, 0, 0.7):  # the stair
            s.cells(cw * 1.05, 2.9, n, fh - 0.25, 2, Tone(0xbcd3d8, "curtain", 0.3), kind="curtain")
            for k in (-1, 1):
                with s.at(k * cw * 0.525, 0, -0.35, ry=k * math.pi / 2):
                    s.cells(0.7, 2.9, n, fh - 0.25, 1, Tone(0xbcd3d8, "curtain", 0.3), kind="curtain")
        s.box(-cw * 0.62, 2.9 + n * (fh - 0.25), -0.4, cw * 1.24, 0.5, 1.3, WHITE, b=0.05, n=n_(s))
        s.box(-cw * 0.9, 2.62, 0, cw * 1.8, 0.28, 1.7, WHITE, b=0.05, n=n_(s), skip="z")
        s.door(0, 0.02, 1.7, 2.35, tone=NAVY, steps=1, light=True)
        for j in range(1, n):
            for k in (-1, 1):
                s.balcony(k * (W / 2 - cw * 0.75), j * fh + 0.1, cw * 1.6, 1.05, solid=PSTUCCO.but(r=0.75, c=0xf7f1e4) if (j + (k > 0)) % 2 else None)
    at, W = s.face("b", w, d)
    with at:
        if s.q < 2:
            for x in (-W * 0.36, 0, W * 0.36):
                s.rod([(x, 0, 0.1), (x, top, 0.1)], 0.07, STEEL, seg=8 if s.q == 0 else 4)
    s.ledge(w, d, top - 0.04, 0.3, 0.2, WHITE)
    s.parapet(w, d, top + 0.24, 0.7, tone=PSTUCCO, cap=WHITE)
    s.clutter(w, d, top + 0.3, vents=3, plant=0)
    if s.q < 2:  # a pergola on the roof
        for x in (0.8, 3.0, 5.2):
            for z in (0.4, 3.2):
                s.cbox(x, top + 0.3, z, 0.14, 2.2, 0.14, WOOD, n=0)
        for i in range(7):
            s.box(0.5 + i * 0.78, top + 2.5, 0.1, 0.1, 0.14, 3.4, WOOD, n=0)
    s.lay(w, d, top + 1)


def flatsC(s):
    """Ten floors of brick with white corners and a set-back top."""
    w, d, fh, n = 13.4, 10.6, 3.05, 9
    b = 5
    s.cbox(0, 0, 0, w + 0.3, 0.4, d + 0.3, STONE, b=0.05, n=n_(s))
    s.body(w, d, 0.4, 1, 3.3, b, 4, STONE.but(r=0.8), style=TALL, skip={"f": {(2, 0)}, "b": {(2, 0)}})
    g = 3.7
    s.body(w, d, g, n - 1, fh, b, 4, PSTUCCO, style=PAIR)
    top = g + (n - 1) * fh
    for side in "fb":
        at, W = s.face(side, w, d)
        cw = W / b
        with at:
            s.door(0, 0.4, 2.0, 2.5, tone=GREEN, steps=2, hood=WHITE)
            for j in range(1, n - 1):
                if side == "f" or j % 2:
                    s.balcony(0, g + j * fh + 0.05, cw * 1.05, 1.1)
            if s.q < 2:
                for k in (-1, 1):
                    with s.trim():
                        s.box(k * (W / 2 - 0.32) - 0.34, g, 0, 0.68, (n - 1) * fh, 0.16, WHITE, b=0.04, n=n_(s), skip="z")
    s.ledge(w, d, g - 0.04, 0.3, 0.2, WHITE)
    s.ledge(w, d, top - 0.04, 0.34, 0.34, WHITE, teeth=0.8)
    s.parapet(w, d, top + 0.26, 0.8, tone=PSTUCCO, cap=WHITE)
    w2, d2 = w - 4.4, d - 4
    s.body(w2, d2, top + 0.3, 1, 3.0, 4, 3, CREAM, style=RIBBON)
    s.ledge(w2, d2, top + 3.3, 0.3, 0.6, WHITE)
    if s.q == 2:
        s.quad((-w2 / 2, top + 3.3, d2 / 2), (w2 / 2, top + 3.3, d2 / 2), (w2 / 2, top + 3.3, -d2 / 2), (-w2 / 2, top + 3.3, -d2 / 2), WHITE)
    s.clutter(w2, d2, top + 3.6, vents=1, stair=False)
    s.clutter(w * 1.5, d, top + 0.3, tank=False, vents=0, stair=False, plant=0)
    s.lay(w, d, top + 4)


# ---------- Offices ----------

def officeB(s):
    """Eight floors of glass held in a pale stone frame."""
    w, d, fh, n = 13.0, 12.0, 3.3, 7
    g = 4.6
    s.lobby(w, d, g)
    s.glass(w - 0.7, d - 0.7, g, n, fh, 8, 8, GLASSY)
    top = g + n * fh
    F = CREAM
    if s.q < 2:
        for side in "fbrl":
            at, W = s.face(side, w, d)
            with at:
                for i in range(5):
                    x = -W / 2 + 0.25 + i * (W - 0.5) / 4
                    s.box(x - 0.25, g, -0.4, 0.5, n * fh, 0.45, F, b=0.04, n=n_(s), skip="yY")
                for j in range(0, n + 1, 1 if s.q == 0 else 2):
                    s.box(-W / 2, g + j * fh - 0.2, -0.4, W, 0.4, 0.38, F, b=0.04, n=0, skip="xX")
    s.ledge(w, d, top - 0.1, 0.6, 0.15, F)
    s.parapet(w, d, top + 0.45, 0.6, tone=F)
    s.clutter(w, d, top + 0.5, tank=False, vents=3, stair=True, plant=2)
    if s.q == 0:  # solar panels
        for i in range(4):
            with s.at(w * 0.2 + (i % 2) * 2.1, top + 0.6, -d * 0.3 + (i // 2) * 1.7, rx=-0.4):
                s.box(-0.95, 0, 0, 1.9, 0.07, 1.3, Tone(0x1d2c4c, "clean", 0.15), n=0)
    s.lay(w, d, top + 1)


# ---------- Towers ----------

def towerB(s):
    """Stone, in three steps with ribs running all the way up, and a green copper crown."""
    fh, g = 3.2, 5.0
    w, d = 14.0, 13.0
    s.cbox(0, 0, 0, w + 0.4, 0.5, d + 0.4, STONE, b=0.05, n=n_(s))
    for side in "fbrl":
        at, W = s.face(side, w, d)
        with at:
            s.cells(W, 0.5, 1, g - 0.5, 4, STONE.but(r=0.1), kind="shop") if s.q == 2 else s.arcade(W, 0.5, g, 5, STONE, door=side == "f")
    y = g
    for (ww, dd, n, k) in ((14.0, 13.0, 7, 7), (11.0, 10.2, 6, 5), (8.0, 7.6, 5, 4)):
        s.body(ww, dd, y, n, fh, k, k, PSTUCCO, style=TALL) if s.q else s.body(ww, dd, y, n, fh, k, k, PSTUCCO, style=TALL, sills=False)
        for side in "fbrl" if s.q < 2 else "":
            at, W = s.face(side, ww, dd)
            with at:
                for i in range(k + 1):
                    x = -W / 2 + i * W / k
                    with s.trim():
                        s.box(x - 0.16, y, 0, 0.32, n * fh + 0.7, 0.3, PSTUCCO, b=0.04, n=0 if s.q else 1, skip="z")
        y += n * fh
        s.ledge(ww, dd, y - 0.06, 0.36, 0.3, STONE)
        s.parapet(ww, dd, y + 0.3, 0.6, tone=PSTUCCO)
        y += 0.3
    s.cbox(0, y, 0, 5.4, 2.6, 5.2, PSTUCCO, b=0.05, n=n_(s))
    s.hip(5.4, 5.2, y + 2.7, 6.2, COPPER, over=0.3)
    if s.q < 2:
        s.rod([(0, y + 8.8, 0), (0, y + 12.6, 0)], 0.09, BRASS, seg=6)
        s.ball(0, y + 9.6, 0, 0.3, BRASS, seg=8, rings=6)
        for side in "fbrl":
            at, W = s.face(side, 5.4, 5.2)
            with at:
                s.pane(0, y + 0.5, 1.4, 1.7, 0.03)
    s.lay(w, d, y + 9)


def towerC(s):
    """Flats, twenty floors: white floors that stick out all round like plates."""
    w, d, fh, n = 11.6, 11.6, 3.1, 19
    g = 4.8
    s.lobby(w + 1.6, d + 1.6, g)
    s.body(w, d, g, n, fh, 5, 5, PSTUCCO, style=RIBBON, sills=False) if s.q else s.body(w, d, g, n, fh, 5, 5, PSTUCCO, style=RIBBON)
    for j in range(n + 1):
        if s.q == 2 and j % 3:
            continue
        k = 0.9 + 0.75 * (1 if j % 2 == 0 else 0.45)
        s.cbox(0, g + j * fh - 0.16, 0, w + k * 2, 0.26 if s.q < 2 else 0.5, d + k * 2, WHITE, b=0.05, n=n_(s))
        if s.q < 2 and j < n and k > 1.2:
            for side in "fbrl":
                at, W = s.face(side, w + k * 2, d + k * 2)
                with at:
                    s.box(-W / 2 + 0.05, g + j * fh + 0.1, -0.1, W - 0.1, 0.85, 0.05, Tone(0x9fc0cb, "clean", 0.12), n=0, skip="y")
    y = g + n * fh
    s.parapet(w + 1.6, d + 1.6, y + 0.1, 0.8, tone=WHITE)
    s.cbox(0, y + 0.1, 0, w * 0.6, 3.2, d * 0.6, PSTUCCO, b=0.05, n=n_(s))
    s.cbox(0, y + 3.3, 0, w * 0.6 + 1.2, 0.3, d * 0.6 + 1.2, WHITE, b=0.05, n=n_(s))
    s.clutter(w * 0.6, d * 0.6, y + 3.6, vents=2, stair=False)
    s.lay(w + 1.8, d + 1.8, y + 4)


def towerD(s):
    """A glass tower whose top is cut at a slant, with braces crossing its sides."""
    w, d, fh, g = 12.4, 12.4, 3.2, 5.0
    n, more = 18, 5
    s.lobby(w, d, g)
    s.glass(w, d, g, n, fh, 7, 7, GLASSY)
    y = g + n * fh
    h = more * fh
    G = GLASSY
    # The slanted part: full height at the back, none at the front.
    with s.at(0, 0, -d / 2, ry=math.pi):
        s.cells(w, y, more, fh, 7, G, kind="curtain")
    for k in (-1, 1):
        P = np.array([[k * w / 2, y, d / 2], [k * w / 2, y, -d / 2], [k * w / 2, y + h, -d / 2]], float)
        s.add(P, np.tile([k, 0, 0.0], (3, 1)), np.array([[0, 0], [7, 0], [7, more]], float), np.array([[0, 1, 2]] if k > 0 else [[0, 2, 1]]), G)
    nn = np.array([0, d, h]) / math.hypot(d, h)
    P = np.array([[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y + h, -d / 2], [-w / 2, y + h, -d / 2]], float)
    s.add(P, np.tile(nn, (4, 1)), np.array([[0, 0], [7, 0], [7, 6], [0, 6]], float), np.array([[0, 1, 2], [0, 2, 3]]), G)
    if s.q < 2:
        r = 0.16
        for side in "fbrl":
            at, W = s.face(side, w, d)
            with at:
                for k in range(3):
                    a, b = g + k * 6 * fh, g + (k + 1) * 6 * fh
                    s.rod([(-W / 2, a, 0.12), (W / 2, b, 0.12)], r, WHITE, seg=6 if s.q == 0 else 4)
                    s.rod([(W / 2, a, 0.12), (-W / 2, b, 0.12)], r, WHITE, seg=6 if s.q == 0 else 4)
                for x in (-W / 2, W / 2):
                    s.rod([(x, g, 0.05), (x, y, 0.05)], r, WHITE, seg=6 if s.q == 0 else 4)
        for k in (-1, 1):
            s.rod([(k * w / 2, y, d / 2), (k * w / 2, y + h, -d / 2)], r, WHITE, seg=6 if s.q == 0 else 4)
            s.rod([(k * w / 2, y + h, -d / 2), (k * w / 2, y, -d / 2 + 0.01)], r, WHITE, seg=6 if s.q == 0 else 4)
        s.rod([(-w / 2, y + h, -d / 2), (w / 2, y + h, -d / 2)], r, WHITE, seg=6)
        s.rod([(-w / 2, y, d / 2), (w / 2, y, d / 2)], r, WHITE, seg=6)
    s.lay(w, d, y + h)


# ---------- The market hall, the clock, the barn ----------

def hall(s):
    """A market hall: iron arches, a glass roof in a curve, open sides with stalls behind."""
    w, d, h = 20.0, 9.0, 4.6
    s.cbox(0, 0, 0, w + 0.6, 0.3, d + 0.6, STONE, b=0.05, n=n_(s))
    T = Tone(0x2f6b58, "clean", 0.42)
    for side in "fbrl":
        at, W = s.face(side, w, d)
        k = 5 if side in "fb" else 3
        with at:
            s.cells(W, 0.3, 1, h - 1.0, k, Tone(0xffffff, "shop", 0.1), kind="shop", z=-0.3)
            s.box(-W / 2, h - 0.75, -0.3, W, 0.75, 0.42, T, b=0.04, n=n_(s))
            if s.q < 2:
                for i in range(k + 1):
                    x = -W / 2 + 0.2 + i * (W - 0.4) / k
                    s.box(x - 0.2, 0.3, -0.25, 0.4, h - 1.0, 0.4, T, b=0.04, n=n_(s))
                    if s.q == 0 and i < k:
                        c, r = x + (W - 0.4) / k / 2, (W - 0.4) / k / 2 - 0.2
                        a = np.linspace(0, math.pi, 9)
                        s.rod(np.stack([c + np.cos(a) * r, h - 0.8 - r * 0.35 + np.sin(a) * r * 0.35, 0 * a + 0.05], -1), 0.06, T, seg=5)
    m = 10 if s.q == 0 else 6 if s.q == 1 else 4
    a = np.linspace(0, math.pi, m + 1)
    R, k = d / 2 + 0.3, 0.62
    G = Tone(0xa8c4c8, "clean", 0.12)
    for i in range(m):
        p = [(math.cos(v) * R, h + math.sin(v) * R * k) for v in (a[i], a[i + 1])]
        s.quad((-w / 2, p[0][1], p[0][0]), (w / 2, p[0][1], p[0][0]), (w / 2, p[1][1], p[1][0]), (-w / 2, p[1][1], p[1][0]), G if 0 < i < m - 1 else COPPER)
    for x in (-w / 2, w / 2):
        c = np.array([[x, h, 0]] + [[x, h + math.sin(v) * R * k, math.cos(v) * R] for v in a])
        F = np.array([[0, i + 1, i + 2] for i in range(m)])
        sg = 1 if x > 0 else -1
        s.add(c, np.tile([sg, 0, 0.0], (len(c), 1)), c[:, [2, 1]] * 0.5, F if sg < 0 else F[:, ::-1], G)
    if s.q < 2:
        for i in range(6):
            x = -w / 2 + i * w / 5
            s.rod(np.stack([0 * a + x, h + np.sin(a) * R * k, np.cos(a) * R], -1), 0.11, T, seg=5 if s.q == 0 else 3)
        s.cbox(0, h + R * k - 0.1, 0, w * 0.7, 0.8, 1.7, T, b=0.04, n=n_(s))
        s.cbox(0, h + R * k + 0.7, 0, w * 0.7 + 0.4, 0.16, 2.2, COPPER, b=0.04, n=n_(s))
    s.lay(w, d, h + 4)


def clock(s):
    """The town clock: a brick tower, four faces, a copper point."""
    w = 4.4
    B = Tone(0xb8634a, "brick", 0.85)
    s.cbox(0, 0, 0, w + 0.9, 0.5, w + 0.9, STONE, b=0.05, n=n_(s))
    s.cbox(0, 0.5, 0, w + 0.4, 3.4, w + 0.4, STONE.but(r=0.8), b=0.06, n=n_(s))
    s.cbox(0, 3.9, 0, w, 9.4, w, B, b=0.04, n=n_(s))
    s.cbox(0, 13.3, 0, w + 0.5, 4.3, w + 0.5, CREAM, b=0.05, n=n_(s))
    s.ledge(w, w, 3.85, 0.3, 0.32, WHITE)
    s.ledge(w, w, 13.1, 0.4, 0.5, WHITE)
    s.ledge(w + 0.5, w + 0.5, 17.5, 0.4, 0.4, WHITE)
    s.hip(w + 0.3, w + 0.3, 17.95, 5.4, COPPER, over=0.3)
    for side in "fbrl":
        at, W = s.face(side, w + 0.5, w + 0.5)
        with at:
            with s.at(0, 15.45, 0.04, rx=math.pi / 2):
                s.cyl(0, 0, 0, 1.6, 0.06, Tone(0xfff6dc, "clean", 0.4, g=0.5), seg=(28, 14, 8)[s.q], n=1, b=0.01)
                if s.q < 2:
                    s.torus(0, 0.06, 0, 1.62, 0.13, BRASS, seg=28 if s.q == 0 else 12, tube=6 if s.q == 0 else 4)
            if s.q < 2:
                for i in range(12 if s.q == 0 else 4):
                    a = i * TAU / (12 if s.q == 0 else 4)
                    with s.at(math.sin(a) * 1.3, 15.45 + math.cos(a) * 1.3, 0.13, rz=-a):
                        s.box(-0.05, -0.13, 0, 0.1, 0.26, 0.03, DARK, n=0)
                for a, L, t in ((-0.9, 0.85, 0.11), (0.95, 1.2, 0.08)):
                    with s.at(0, 15.45, 0.15, rz=-a):
                        s.box(-t / 2, -0.15, 0, t, L, 0.03, DARK, n=0)
        at, W = s.face(side, w, w)
        with at:
            for y in (5.2, 8.0, 10.8):
                s.pane(0, y, 0.9, 1.7, 0.03)
                if s.q < 2:
                    for x in (-0.55, 0.45):
                        s.box(x, y - 0.05, 0, 0.1, 1.8, 0.12, WHITE, n=0, skip="z")
                    s.box(-0.65, y + 1.7, 0, 1.3, 0.2, 0.18, WHITE, b=0.03, n=n_(s), skip="z")
            if s.q < 2:
                for x in (-W / 2 + 0.3, W / 2 - 0.3):
                    with s.trim():
                        s.box(x - 0.3, 3.9, 0, 0.6, 9.2, 0.14, STONE, b=0.04, n=n_(s), skip="z")
            if side == "f":
                s.door(0, 0.5, 1.4, 2.4, tone=GREEN, steps=2)
    if s.q < 2:
        s.rod([(0, 23.2, 0), (0, 25.4, 0)], 0.07, BRASS, seg=6)
        s.ball(0, 23.6, 0, 0.24, BRASS, seg=8, rings=6)
    s.lay(w + 1, w + 1, 23)


def barn(s):
    """Red boards, a roof that bends half way down, tall doors with white crosses, hay inside."""
    w, d, h = 11.0, 9.0, 4.4
    s.cbox(0, 0, 0, w + 0.2, 0.35, d + 0.2, STONE, b=0.05, n=n_(s))
    prof = [(d / 2 + 0.45, h - 0.25), (d / 2 * 0.62, h + 2.5), (0, h + 3.9)]
    for side in "fb":
        at, W = s.face(side, w, d)
        with at:
            s.quad((-W / 2, 0.35, 0), (W / 2, 0.35, 0), (W / 2, h, 0), (-W / 2, h, 0), OLDRED, cut=3 if s.q == 0 else 1)
    for k in (-1, 1):
        x = k * w / 2
        ring = np.array([[x, 0.35, d / 2], [x, h, d / 2], [x, prof[1][1] - 0.05, prof[1][0] - 0.05], [x, prof[2][1] - 0.05, 0], [x, prof[1][1] - 0.05, -prof[1][0] + 0.05], [x, h, -d / 2], [x, 0.35, -d / 2]], float)
        F = np.array([[0, i, i + 1] for i in range(1, 6)])
        s.add(ring, np.tile([k, 0, 0.0], (7, 1)), ring[:, [2, 1]] * 0.5, F if k < 0 else F[:, ::-1], OLDRED)
    for z in (1, -1):
        for (a, b) in zip(prof[:-1], prof[1:]):
            p = [(-w / 2 - 0.4, a[1], z * a[0]), (w / 2 + 0.4, a[1], z * a[0]), (w / 2 + 0.4, b[1], z * b[0]), (-w / 2 - 0.4, b[1], z * b[0])]
            s.quad(*(p if z > 0 else [p[1], p[0], p[3], p[2]]), Tone(0x6f7680, "seam", 0.5, 0.5), cut=3 if s.q == 0 else 1, under=WHITE)
            if s.q < 2:
                for x in (-w / 2 - 0.4, w / 2 + 0.4):
                    s.rod([(x, a[1], z * a[0]), (x, b[1], z * b[0])], 0.1, WHITE, seg=5)
    at, W = s.face("f", w, d)
    with at:
        s.box(-1.9, 0.35, 0, 3.8, 3.5, 0.1, WHITE, b=0.03, n=n_(s), skip="z")
        for k in (-1, 1):
            s.box(k * 0.93 - 0.85, 0.4, 0.08, 1.7, 3.3, 0.1, OLDRED, b=0.03, n=n_(s), skip="z")
            if s.q < 2:
                L = math.hypot(1.5, 3.1)
                for q in (-1, 1):
                    with s.at(k * 0.93, 2.05, 0.18, rz=q * math.atan2(1.5, 3.1)):
                        s.box(-0.08, -L / 2, 0, 0.16, L, 0.05, WHITE, n=0, skip="z")
        for x in (-W * 0.34, W * 0.34):
            s.pane(x, 1.5, 1.2, 1.2, 0.03)
            if s.q < 2:
                s.box(x - 0.7, 1.4, 0, 1.4, 0.12, 0.12, WHITE, n=0, skip="z")
                s.box(x - 0.7, 2.7, 0, 1.4, 0.12, 0.12, WHITE, n=0, skip="z")
    for k in (-1, 1):
        with s.at(k * w / 2, 0, 0, ry=k * math.pi / 2):
            s.pane(0, h + 0.9, 1.3, 1.3, 0.04)
            if s.q < 2:
                s.box(-0.8, h + 0.75, 0, 1.6, 0.14, 0.16, WHITE, n=0, skip="z")
                s.box(-0.8, h + 2.2, 0, 1.6, 0.14, 0.16, WHITE, n=0, skip="z")
    if s.q < 2:
        s.cbox(0, h + 3.8, 0, 1.2, 1.1, 1.2, OLDRED, b=0.03, n=n_(s))
        s.hip(1.2, 1.2, h + 4.95, 0.8, Tone(0x6f7680, "seam", 0.5, 0.5), over=0.2)
        for i in range(3):
            with s.at(w / 2 + 1.0, 0.55, -2.2 + i * 1.3, rx=math.pi / 2):
                s.cyl(0, -0.55, 0, 0.6, 1.1, Tone(0xd9b85a, "turf", 0.95), seg=14 if s.q == 0 else 8, n=1)
    s.lay(w, d, h + 4)


FRONTS = [(houseB, True), (houseC, True), (shopB, True), (shopC, True), (shopRow, False), (flatsB, False), (flatsC, False), (officeB, False), (towerB, False), (towerC, False), (towerD, False), (hall, False), (clock, True), (barn, True)]
