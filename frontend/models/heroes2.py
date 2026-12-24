"""The stall, the corner shop, the store and the factory (heroes.py builds them)."""
import math

import numpy as np

import lamp
import store as ST
import traffic
from kit import TAU, Tone, rect, spline
from parts import *  # noqa: F403
from plants import DEEP, FLOWERS, GREEN, bush, clump, tuft

ST.ROOM_LIGHT = 620

BRICK = Tone(0xb9593f, "brick", 0.88)
BRICKH = Tone(0xc56a4c, "brick", 0.88)
TILE = Tone(0xb5523a, "slate", 0.72)
SLATE = Tone(0x59616d, "slate", 0.7)
CONC = Tone(0xc9c4b8, "concrete", 0.85)
PAVE = Tone(0xcfc5b4, "paving", 0.85)
FLOORT = Tone(0xb98452, "parquet", 0.45)
CEIL = Tone(0xf2ead8, "clean", 0.9)
YEL = Tone(0xf2b632, "clean", 0.5)
BLACK = Tone(0x1d1f23, "clean", 0.6)
FRAME = Tone(0x2d3a44, "clean", 0.42, 0.25)


def side(m, sg, x, z1, z0, D):
    """The frame of the right (1) or left (-1) wall: x runs along it, z out of it."""
    return m.at(x, 0, z1 if sg > 0 else z0, ry=math.pi / 2 * sg)


def pane(m, x, y, w, h, z=-0.2):
    m.box(x - 0.01, y - 0.01, z, w + 0.02, h + 0.02, 0.025, GLASS, b=0.003)


def quoins(m, x0, x1, z1, y0, n, step=0.77, tone=WHITE):
    for i in range(n):
        w = 0.98 if i % 2 else 0.66
        d = 0.66 if i % 2 else 0.98
        for s in (-1, 1):
            m.box(x0 - 0.07 if s < 0 else x1 + 0.07 - w, y0 + i * step, z1 - d + 0.07, w, step - 0.07, d, tone, b=0.05)


def pipe(m, x, z, y1, y0=0.0, tone=None):
    t = tone or Tone(0x8d99a6, "clean", 0.42, 0.75)
    m.cbox(x, y1 - 0.4, z, 0.38, 0.4, 0.38, t, b=0.05)
    m.rod(spline([(x, y1 - 0.4, z), (x, y0 + 0.8, z), (x, y0 + 0.5, z), (x, y0 + 0.25, z + 0.25)], 5), 0.095, t, seg=12)
    for q in range(max(2, int((y1 - y0) / 2.6))):
        m.cyl(x, y0 + 1.4 + q * 2.6, z, 0.13, 0.11, t, b=0.03, seg=14)


def panelled(m, w, h, tone, glass=0.5, sg=1, letter=True, knob=BRASS):
    """A door leaf from its hinge (x 0 to w): panes above, a raised panel below."""
    gy = h * (1 - glass)
    m.slab(rect(0, 0, w, h), -0.09, 0.18, tone, holes=[rect(0.24, gy, w - 0.24, h - 0.22)], b=0.03, r=0.02, n=2)
    m.box(0.2, gy - 0.03, -0.015, w - 0.4, h - gy - 0.16, 0.03, GLASS, b=0.004)
    m.cbox(w / 2, gy - 0.02, 0, 0.055, h - gy - 0.18, 0.1, tone, b=0.015)
    m.cbox(w / 2, gy + (h - gy) * 0.46, 0, w - 0.44, 0.055, 0.1, tone, b=0.015)
    for k in range(2):
        m.slab(rect(0.24 + k * (w / 2 - 0.12), 0.3, w / 2 - 0.08 + k * (w / 2 - 0.16), gy - 0.2), 0.06, 0.06, tone, b=0.035, r=0.03, n=2, back=False)
    m.box(0.08, 0.06, 0.085, w - 0.16, 0.2, 0.02, BRASS, b=0.01)
    hx = w - 0.16 if sg > 0 else 0.16
    m.ball(hx, h * 0.42, 0.19, 0.075, knob, seg=16, rings=10)
    m.cyl(hx, h * 0.42 - 0.03, 0.12, 0.035, 0.03, knob, seg=8)
    if letter:
        m.box(w / 2 - 0.3, gy - 0.14, 0.09, 0.6, 0.1, 0.03, BRASS, b=0.015)
    for y in (0.35, h * 0.5, h - 0.4):
        m.cyl(0.0 if sg > 0 else w, y, 0.1, 0.035, 0.22, BRASS, b=0.01, seg=10)


def gridwin(m, x, y, w, h, cols, rows, frame=FRAME, deep=0.3, sill=STONE):
    """A steel window of many small panes, in a hole of a wall whose face is z = 0."""
    t = 0.09
    m.slab(rect(x, y, x + w, y + h), -deep - 0.05, 0.16, frame, holes=[rect(x + t, y + t, x + w - t, y + h - t)], b=0.02, r=0.01, n=1, back=False)
    for i in range(1, cols):
        m.box(x + w * i / cols - 0.028, y + t, -deep, 0.056, h - 2 * t, 0.07, frame, b=0.012)
    for j in range(1, rows):
        m.box(x + t, y + h * j / rows - 0.028, -deep, w - 2 * t, 0.056, 0.07, frame, b=0.012)
    pane(m, x + t, y + t, w - 2 * t, h - 2 * t, -deep + 0.015)
    if sill:
        m.box(x - 0.14, y - 0.18, -deep, w + 0.28, 0.18, deep + 0.18, sill, b=0.04)


# ---------- 1: the market stall and its bicycle ----------

def stall(m):
    W = 10.0
    x0, x1, top = -W / 2, W / 2, 3.1
    r = m.rng
    m.box(x0 - 1.0, 0, -2.6, W + 2, 0.12, 6.4, PAVE, b=0.03, cut=1.0)
    # The counter: boards in a frame, a thick worn top with a blue edge.
    m.box(x0 + 0.2, 0.12, -0.9, W - 0.4, 0.3, 2.86, DARKH, b=0.03)
    for i in range(13):
        board(m, x0 + 0.24 + i * 0.732, 0.4, 2.08, 0.73, top - 0.44, 0.1, Tone([0xa87244, 0x9a6538, 0xb58050, 0xa06c40][i % 4], "wood", 0.6), 0, 0)
        for ny in (0.62, 2.72):
            nail(m, x0 + 0.24 + (i + 0.5) * 0.732, ny, 2.085, 0.03)
    for i in range(4):
        for s, x in ((1, x1 - 0.2), (-1, x0 + 0.2)):
            with m.at(x, 0, 2.02 if s > 0 else -0.86, ry=math.pi / 2 * s):
                board(m, i * 0.72, 0.4, 0, 0.71, top - 0.44, 0.1, Tone([0xa87244, 0xb58050][i % 2], "wood", 0.6))
    m.box(x0 + 0.12, 0.12, 2.0, W - 0.24, 0.3, 0.2, DARKH, b=0.03)
    for k in range(4):
        m.box(x0 - 0.3, top, -1.3 + k * 0.98, W + 0.6, 0.26, 0.965, Tone([0xc08a52, 0xb47e48, 0xc89460, 0xb98450][k], "wood", 0.42, turn=True), b=0.045, n=2)
    m.box(x0 - 0.34, top - 0.2, 2.52, W + 0.68, 0.36, 0.12, BLUE, b=0.03)
    for i in range(12):
        nail(m, x0 - 0.1 + i * 0.93, top - 0.02, 2.645, 0.045, BRASS)
    # Four posts on iron shoes, with braces.
    for px in (x0 + 0.1, x1 - 0.48):
        m.box(px, 0.12, -1.5, 0.38, 9.2, 0.38, OAK, b=0.04)
        m.box(px - 0.05, 0.12, -1.55, 0.48, 0.5, 0.48, IRON, b=0.03)
        m.box(px, top + 0.26, 2.02, 0.32, 3.62, 0.32, OAK, b=0.04)
        m.rod([(px + 0.16, top + 2.2, 2.15), (px + 0.16, top + 3.5, 1.0)], 0.085, OAK, seg=4)
        m.rod([(px + 0.16, 6.2, -1.2), (px + 0.16, 7.5, 0.1)], 0.085, OAK, seg=4)
    m.box(x0 + 0.1, 7.6, -1.42, W - 0.2, 0.26, 0.24, OAKH, b=0.03)
    m.box(x0 + 0.1, 6.62, 2.08, W - 0.2, 0.22, 0.2, OAKH, b=0.03)
    # The cloth.
    canopy(m, x0 - 0.7, 8.55, -1.6, W + 1.4, BLUE, CREAM, 5.1, 1.75, 9)
    # What it sells. (The company's own packets are drawn by the game: heroes.ts.)
    t = top + 0.26
    n = 0
    for sx, k in ((-4.5, 3), (-3.2, 3), (-1.9, 2)):
        for i in range(k):
            m.mark(f"goods{n}", sx + (i % 2) * 0.05, t + i * 1.36, -0.5 + (k - i) * 0.02, w=1.15, h=1.34, d=0.8)
            n += 1
    m.mark(f"goods{n}", -2.5, t, 0.9, w=1.15, h=1.34, d=0.75)
    for cx, cs, kind in ((-0.6, (0xd8402c, 0xe45a34, 0xc9352a), "apple"), (1.55, (0xf2a62e, 0xf5b63c, 0xe8972a), "orange")):
        with m.at(cx + 1.0, t, 1.35, rx=0.16):
            crate(m, -1.0, 0.1, -0.85, 2.0, 0.6, 1.7)
            fruit(m, -0.9, 0.52, -0.75, 1.8, 1.5, cs, 0.215, kind)
    for i in range(3):
        jar(m, 0.05 + i * 0.95, t, -0.55, 0.36, 0.98, (0xf0a03a, 0x9fc552, 0xd8503e)[i], (WHITE, CREAM, WHITE)[i])
    scale(m, 4.2, t, 0.55)
    for i, (c, kind) in enumerate(((0xb9473a, "chilli"), (0xf0e6d0, "onion"), (0xb9473a, "chilli"), (0xc98a4a, "onion"))):
        bunch(m, 0.9 + i * 1.02, 7.6, -1.25, c, kind)
    pricecard(m, 0.4, t + 0.78, 2.32)
    pricecard(m, 2.55, t + 0.78, 2.32)
    pricecard(m, -1.95, t + 1.38, 1.4)
    paper(m, x0 + 0.95, 0.8, 2.1, 1.3, 1.7, 0)
    paper(m, x1 - 3.7, 0.95, 2.1, 1.05, 1.4, 1)
    m.box(x0 - 0.75, 8.5, -1.78, W + 1.5, 0.28, 0.5, PINEH, b=0.05)
    for px in (-2.8, 2.6):
        m.box(px, 8.6, -1.2, 0.2, 1.6, 0.2, DARKW, b=0.03)
    signboard(m, 0, 8.85, -0.55, 7.4, 2.0, lamps=2)
    hanging_lantern(m, 0, 6.66, 2.55, r=0.24, h=0.56, power=520, node="sway1", chain=0.35)
    hanging_lantern(m, -3.7, 6.66, 2.45, r=0.19, h=0.44, power=260, node="sway2", chain=0.22)
    # A string of little flags between the front posts.
    for i in range(11):
        u = i / 10
        fx = x0 + 0.5 + u * (W - 1.0)
        fy = 6.45 - math.sin(u * math.pi) * 0.45
        m.slab([(fx - 0.24, fy), (fx, fy - 0.46), (fx + 0.24, fy)], 2.42, 0.018, Tone([0xf2c03a, 0xe8543a, 0xfdf3dc, 0x3fa07a][i % 4], "canvas", 0.85), b=0.004, r=0.0, n=1)
    m.rod([(x0 + 0.4 + u * (W - 0.8), 6.47 - math.sin(u * math.pi) * 0.45, 2.43) for u in np.linspace(0, 1, 14)], 0.012, CREAM, seg=4)
    # Beside it: sacks of grain, a potted bush, crates.
    sack(m, x1 + 1.25, 1.35)
    sack(m, x1 + 2.3, 0.7, 0.9, c=0xbfa67c)
    m.ball(x1 + 1.25, 1.14, 1.35, 0.24, Tone(0xeed9a0, "gravel", 0.95), sy=0.5, seg=14, rings=8)
    crate(m, x1 + 1.0, 0.12, -1.7, 1.8, 1.1, 1.6)
    crate(m, x1 + 1.15, 1.22, -1.6, 1.5, 0.95, 1.4)
    fruit(m, x1 + 1.25, 1.95, -1.5, 1.3, 1.2, (0x6fae3a, 0x86bd4a), 0.2)
    pot(m, x1 + 1.9, 0.0, 3.2, 0.82, 1.2)
    bush(m, x1 + 1.9, 2.0, 3.2, 1.0, DEEP, 620, 0.2, FLOWERS, 26)
    bicycle(m, x0 - 6.6, 1.7, 0.12)
    m.mark("goodsb", x0 - 7.35, 3.4, 1.3, w=0.7, h=0.85, d=0.7)
    m.mark("goodsc", x0 - 6.6, 3.4, 1.25, w=0.7, h=0.85, d=0.7)


# ---------- 2: the brick corner shop, with its van ----------

def _van(m, x, z, ry, k=1.0):
    was = traffic.COAT
    traffic.COAT = Tone(0x2f7fe6, "clean", 0.3, skin="coat")
    with m.at(x, 0, z, ry=ry, k=k):
        with m.into("van"):
            traffic.van(m, 0) if not getattr(m, "lean", False) else traffic.van(m, 1)
            for hx, hz in m.wheels["at"]:
                with m.at(hx, 0, 0):
                    traffic.wheel(m, 1, m.wheels["r"], 0.42, 0, hz)
            for s in (-1, 1):
                P, _ = traffic.VAN.onto(np.array([[a, 2.3, 0] for a in np.linspace(-2.9, 0.0, 12)]), 2, s, 0.01)
                m.rod(P, 0.05, CREAM, seg=6)
            for a in (-2.4, -1.2, 0.0):
                m.rod([(a, 3.55, -1.15), (a, 3.68, -1.15), (a, 3.68, 1.15), (a, 3.55, 1.15)], 0.03, STEEL, seg=6)
            crate(m, -2.3, 3.72, -0.8, 1.7, 0.6, 1.5)
    traffic.COAT = was


def shop(m):
    W, D, H = 14.0, 8.4, 10.8
    x0, x1, z1 = -W / 2, W / 2, 2.0
    z0 = z1 - D
    g, F2 = 0.42, 6.0
    ST.band(m, 0, [(0.5, 0), (0.5, 0.26), (0.32, 0.36), (0.32, 0.42), (0, 0.42)], Tone(0xb3ab9c, "stone", 0.85), x0, z0, x1, z1, r=0.05)
    m.box(x0, 0.3, z0, W, 0.14, D, CONC, b=0.02, skip="y")
    shows = [(x0 + 0.95, -2.15), (2.15, x1 - 0.95)]
    with m.at(0, 0, z1):
        m.slab(rect(x0, g, x1, H), -0.55, 0.55, BRICK, b=0.035, r=0.012, n=1,
               holes=[rect(-1.4, g + 0.02, 1.4, 5.0)] + [rect(a, 1.55, b, 5.2) for a, b in shows] + [rect(wx, 8.0, wx + 2.0, 10.15) for wx in (-5.4, -1.0, 3.4)])
        for wx in (-5.4, -1.0, 3.4):
            ST.window(m, wx, 8.0, 2.0, 2.15)
        windowbox(m, -5.4, 7.35, 0.12, 2.0, NAVY, 0)
        windowbox(m, 3.4, 7.35, 0.12, 2.0, NAVY, 2)
    for sg in (1, -1):
        with side(m, sg, x1 if sg > 0 else x0, z1, z0, D):
            ups = [rect(1.2 + i * 3.8, 8.0, 3.1 + i * 3.8, 10.15) for i in range(2)]
            low = [rect(D - 3.6, 2.0, D - 1.4, 4.4)]
            m.slab(rect(0.05, g, D - 0.05, H), -0.55, 0.55, BRICK, holes=ups + low if sg > 0 else ups[:1], b=0.035, r=0.012, n=1)
            for h in (ups + low if sg > 0 else ups[:1]):
                ST.window(m, h[0][0], h[0][1], h[1][0] - h[0][0], h[2][1] - h[0][1])
                m.box(h[0][0] - 0.1, h[0][1] - 0.1, -0.85, h[1][0] - h[0][0] + 0.2, h[2][1] - h[0][1] + 0.2, 0.02, Tone(0x4a443c, "canvas", 0.9), b=0.004)
                ST.curtain(m, h[0][0] + 0.05, h[0][1] + 0.05, 0.85, h[2][1] - h[0][1] - 0.1, -0.68, 0xe9dcc0)
    with m.at(0, 0, z0, ry=math.pi):
        m.slab(rect(x0, g, x1, H), -0.55, 0.55, BRICK, b=0.035, r=0.012, n=1, holes=[rect(-4.6, g, -2.8, 3.8), rect(1.4, 2.0, 3.4, 4.0), rect(-4.7, 7.8, -2.7, 9.9), rect(1.4, 7.8, 3.4, 9.9)])
        with m.at(-4.6, g, -0.3):
            panelled(m, 1.8, 3.36, Tone(0x5d6f4a, "wood", 0.5), 0.35)
        for a, b in ((1.4, 2.0), (-4.7, 7.8), (1.4, 7.8)):
            ST.window(m, a, b, 2.0, 2.0 if b < 3 else 2.1)
            m.box(a - 0.1, b - 0.1, -0.85, 2.2, 2.3, 0.02, Tone(0x4a443c, "canvas", 0.9), b=0.004)
    quoins(m, x0, x1, z1, g + 0.02, 7, 0.76)
    ST.band(m, 5.62 + 0.5, [(0, 0), (0.12, 0.02), (0.18, 0.12), (0.26, 0.18), (0.26, 0.3), (0, 0.36)], WHITE, x0, z0, x1, z1)
    # Inside: a counter, shelves to the ceiling, warm lamps.
    zi = z1 - 0.55
    m.box(x0 + 0.5, g, z0 + 0.5, W - 1.0, 0.06, D - 1.0, FLOORT, b=0.01, skip="y")
    m.box(x0 + 0.5, 5.72, z0 + 0.5, W - 1.0, 0.1, D - 1.0, CEIL, b=0.01)
    m.box(x0 + 0.5, g, zi - 4.4, W - 1.0, 5.3, 0.1, Tone(0xf0d9ae, "paper", 0.9), b=0.01)
    for a, b in ((x0 + 0.7, -0.9), (0.9, x1 - 0.7)):
        for i in range(4):
            m.box(a, g + 0.5 + i * 1.15, zi - 4.3, b - a, 0.09, 0.75, OAKH, b=0.02)
            q, j = a + 0.12, 0
            while q < b - 0.9:
                ww = 0.75 + r01(m) * 0.6
                ST.goods(m, q, g + 0.59 + i * 1.15, zi - 4.2, min(ww, b - q - 0.1), 0.48, i + j)
                q += ww + 0.12
                j += 1
        for ex in (a, (a + b) / 2, b - 0.1):
            m.box(ex, g, zi - 4.3, 0.1, 4.9, 0.78, DARKW, b=0.02)
    m.box(-2.2, g, zi - 2.7, 4.4, 1.35, 0.8, NAVY, b=0.05)
    m.box(-2.35, g + 1.35, zi - 2.8, 4.7, 0.12, 1.0, OAKH, b=0.03)
    m.cbox(1.2, g + 1.47, zi - 2.3, 0.75, 0.5, 0.55, BRASS, b=0.08)
    for lx in (-4.6, 0, 4.6):
        m.rod([(lx, 5.7, zi - 1.7), (lx, 5.2, zi - 1.7)], 0.02, IRON, seg=6)
        with m.at(lx, 4.82, zi - 1.7):
            m.lathe([(0.36, 0), (0.36, 0.03), (0.13, 0.32), (0.05, 0.4)], Tone(0x2f6b5c, "clean", 0.5), r=0.02, seg=20)
            m.bulb(0, 0.06, 0, 0.13, 420)
    n = 0
    for wi, (a, b) in enumerate(shows):
        w = b - a
        m.box(a + 0.02, 1.32, zi - 1.6, w - 0.04, 0.14, 1.6, PINEH, b=0.03)
        px, k = a + 0.25, 0
        while px < b - 1.1:
            m.mark(f"goods{n}", px, 1.46, zi - 1.3, w=1.0, h=1.2, d=0.6)
            n += 1
            if k % 2 == 0:
                m.mark(f"goods{n}", px + 0.3, 2.66, zi - 1.35, w=1.0, h=1.2, d=0.6)
                n += 1
            px += 1.12
            k += 1
        for lx in (a + w * 0.25, a + w * 0.75):
            m.bulb(lx, 5.0, zi - 0.5, 0.09, 130)
        with m.at(0, 0, z1):
            t = 0.13
            m.slab(rect(a, 1.55, b, 5.2), -0.4, 0.2, NAVY, b=0.03, r=0.02, n=1, back=False, holes=[rect(a + t, 1.55 + t, b - t, 4.35), rect(a + t, 4.47, b - t, 5.2 - t)])
            pane(m, a + t, 1.55 + t, w - 2 * t, 3.65 - 2 * t, -0.32)
            for q in range(1, 4):
                m.cbox(a + w * q / 4, 4.45, -0.3, 0.05, 0.62, 0.08, NAVY, b=0.015)
            m.box(a - 0.14, 1.38, -0.3, w + 0.28, 0.18, 0.46, WHITE, b=0.05)
            windowbox(m, a + 0.1, 0.86, 0.12, w - 0.2, NAVY, wi * 2)
            ST.awning(m, a - 0.2, 5.62, w + 0.4, 0xf6f1e4, 0x2f7fe6, out=1.9, drop=0.9)
    # The door in its frame, with a light over it.
    with m.at(0, 0, z1):
        m.slab(rect(-1.4, g + 0.02, 1.4, 5.0), -0.5, 0.34, WHITE, b=0.035, r=0.02, n=1, back=False, holes=[rect(-1.18, g + 0.03, 1.18, 4.1), rect(-1.18, 4.26, 1.18, 4.8)])
        pane(m, -1.18, 4.26, 2.36, 0.54, -0.36)
        for s in (-1, 1):
            m.cbox(s * 1.55, g, 0.06, 0.34, 4.9, 0.16, WHITE, b=0.04)
    with m.at(-1.16, g + 0.05, z1 - 0.34):
        with m.into("door"):
            panelled(m, 2.32, 3.98, BLUE, 0.5)
    m.box(-2.0, 0, z1 + 0.4, 4.0, 0.24, 1.35, WHITE, b=0.05)
    m.cbox(0, 0.24, z1 + 0.95, 1.9, 0.035, 0.8, Tone(0x6b4a2c, "weave", 0.95), b=0.01)
    # Upstairs rooms.
    m.box(x0 + 0.5, F2 + 0.1, z0 + 0.5, W - 1.0, 0.12, D - 1.0, FLOORT, b=0.01)
    m.box(x0 + 0.5, H - 0.2, z0 + 0.5, W - 1.0, 0.1, D - 1.0, CEIL, b=0.01)
    for i in range(3):
        ST.room(m, x0 + 0.55 + i * 4.3, x0 + 0.55 + (i + 1) * 4.3, 6.6, (1, 0, 4)[i], zf=zi - 0.05)
    for wx, c in ((-5.4, 0xf4e7cd), (-1.0, 0xd9705a), (3.4, 0x7fa7cf)):
        ST.curtain(m, wx + 0.05, 8.05, 0.8, 2.05, zi - 0.12, c)
        with m.at(2 * wx + 2.0, 0, zi - 0.12, ry=math.pi):
            ST.curtain(m, wx + 0.05, 8.05, 0.8, 2.05, 0, c)
    signboard(m, 0, 5.85, z1 + 0.42, 9.6, 1.7, lamps=3)
    # The top: a cornice on brackets, a brick parapet with a stone cap, a flat roof.
    ST.band(m, H - 0.1, [(0, 0), (0.14, 0.03), (0.2, 0.14), (0.32, 0.2), (0.32, 0.3), (0.5, 0.48), (0.6, 0.52), (0.6, 0.66), (0, 0.72)], WHITE, x0, z0, x1, z1)
    for q in range(17):
        m.cbox(x0 + 0.4 + q * (W - 0.8) / 16, H - 0.34, z1 + 0.16, 0.3, 0.36, 0.34, WHITE, b=0.04)
    for q in range(9):
        m.cbox(x1 + 0.16, H - 0.34, z1 - 0.5 - q * (D - 1.0) / 8, 0.34, 0.36, 0.3, WHITE, b=0.04)
    for (a, b, w, d) in ((x0, z1 - 0.5, W, 0.5), (x0, z0, W, 0.5), (x0, z0 + 0.5, 0.5, D - 1.0), (x1 - 0.5, z0 + 0.5, 0.5, D - 1.0)):
        m.box(a, H + 0.55, b, w, 1.0, d, BRICK, b=0.035)
    for (a, b, w, d) in ((x0 - 0.12, z1 - 0.62, W + 0.24, 0.74), (x0 - 0.12, z0 - 0.12, W + 0.24, 0.74), (x0 - 0.12, z0 + 0.62, 0.74, D - 1.24), (x1 - 0.62, z0 + 0.62, 0.74, D - 1.24)):
        m.box(a, H + 1.55, b, w, 0.2, d, WHITE, b=0.05)
    m.box(x0 + 0.4, H + 0.5, z0 + 0.4, W - 0.8, 0.12, D - 0.8, Tone(0x7c8087, "gravel", 0.95), b=0.02)
    with m.at(x1 - 3.3, H + 0.55, z0 + 2.1):
        m.cbox(0, 0, 0, 1.8, 3.2, 1.6, BRICKH, b=0.04)
        m.cbox(0, 2.5, 0, 1.98, 0.16, 1.78, BRICKH, b=0.03)
        m.cbox(0, 3.2, 0, 2.2, 0.24, 2.0, WHITE, b=0.05)
        for q in (-0.45, 0.45):
            m.cyl(q, 3.44, 0, 0.32, 0.12, CONC, seg=18)
            with m.at(q, 3.5, 0):
                m.lathe([(0.27, 0), (0.23, 0.6), (0.3, 0.66), (0.3, 0.8), (0.2, 0.8), (0.18, 0.1), (0, 0.1)], CLAY, r=0.025, seg=20)
        for q in range(3):
            m.cbox(0, 0.0, 0.82, 1.7, 0.1, 0.12, WHITE, b=0.02) if q == 0 else None
    with m.at(-3.4, H + 0.62, z0 + 2.6):  # a water tank on a stand
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            m.rod([(a * 0.75, 0, b * 0.75), (a * 0.66, 0.9, b * 0.66)], 0.06, IRON, seg=8)
        m.cbox(0, 0.88, 0, 1.7, 0.09, 1.7, DARKH, b=0.02)
        with m.at(0, 0.97, 0):
            m.lathe(None, BLACK, smooth=[(0, 0), (0.8, 0), (0.84, 0.05), (0.84, 1.3), (0.78, 1.42), (0.4, 1.6), (0.36, 1.62), (0.36, 1.72), (0, 1.74)], seg=30, bump=lambda h, a: 0.02 * np.sin(h * 26) * ((h > 0.1) & (h < 1.25)))
        m.rod([(0.8, 1.1, 0), (1.05, 1.0, 0), (1.1, 0.05, 0)], 0.05, STEEL, seg=8)
    m.rod([(1.2, H + 0.6, z0 + 1.4), (1.2, H + 3.6, z0 + 1.4)], 0.035, STEEL, seg=8)  # an aerial
    for q in range(5):
        m.rod([(1.2 - 0.6 + q * 0.07, H + 3.0 + q * 0.12, z0 + 1.4), (1.2 + 0.6 - q * 0.07, H + 3.0 + q * 0.12, z0 + 1.4)], 0.018, STEEL, seg=5)
    pipe(m, x1 + 0.2, z0 + 0.5, H - 0.1, 0.1)
    # In front.
    with m.at(x0 - 2.4, 0, z1 + 3.4):
        lamp.build(m)
    for i, cs in enumerate(((0x7dbb3c, 0x8cc84e, 0x6fae34), (0xd8402c, 0xe45a34, 0xc9352a))):
        with m.at(x1 - 3.5 + i * 2.05, 0.5, z1 + 2.0, rx=0.2):
            crate(m, -0.92, 0, -0.7, 1.84, 0.62, 1.4)
            fruit(m, -0.82, 0.42, -0.6, 1.64, 1.2, cs, 0.2)
        crate(m, x1 - 4.35 + i * 2.05, 0, z1 + 1.35, 1.7, 0.5, 1.25, Tone(0xa87848, "wood", 0.65))
        pricecard(m, x1 - 3.5 + i * 2.05, 1.16, z1 + 2.72, 0.5, 0.36)
    topiary(m, -2.5, z1 + 1.35)
    with m.at(-4.3, 0, z1 + 2.2, ry=0.25):  # a chalk board on the pavement
        for s, t in ((-1, 0.17), (1, -0.17)):
            with m.at(0, 0, s * -0.36, rx=-t):
                m.slab(rect(-0.68, 0, 0.68, 2.0), -0.05, 0.1, PINE, b=0.02, r=0.02, n=1, holes=[rect(-0.54, 0.34, 0.54, 1.88)])
                m.box(-0.55, 0.33, -0.02, 1.1, 1.56, 0.04, Tone(0x24332f, "clean", 0.9), b=0.004)
                if s < 0:
                    for q, L in enumerate((0.72, 0.5, 0.62, 0.36)):
                        m.rod([(-0.4, 1.6 - q * 0.3, 0.028), (-0.4 + L * 0.5, 1.6 - q * 0.3 + 0.03, 0.028), (-0.4 + L, 1.6 - q * 0.3, 0.028)], 0.024, Tone([0xfdf7ee, 0xf6d36a, 0xfdf7ee, 0x9ad6c4][q], "clean", 0.95), seg=5)
    # A basket of flowers by the door, which sways.
    for s in (-1, 1):
        x = s * 1.98
        m.rod(spline([(x, 4.5, z1 + 0.02), (x, 4.62, z1 + 0.3), (x, 4.55, z1 + 0.62)], 5), 0.026, IRON, seg=6)
        with m.at(x, 4.55, z1 + 0.62):
            with m.into(f"sway{'a' if s < 0 else 'b'}"):
                for a in range(3):
                    m.rod([(0, 0, 0), (math.cos(a * 2.1) * 0.3, -0.6, math.sin(a * 2.1) * 0.3)], 0.012, IRON, seg=4)
                m.lathe([(0, -0.95), (0.2, -0.9), (0.33, -0.62), (0.3, -0.6), (0, -0.66)], Tone(0x6b4a2c, "weave", 0.95), r=0.02, seg=18)
                bush(m, 0, -0.5, 0, 0.36, GREEN, 130, 0.14, FLOWERS, 12)
    _van(m, x1 + 3.4, z1 - 3.4, -math.pi / 2, 1.05)


def r01(m):
    return float(m.rng.random())


# ---------- 3: the three-floor store ----------

def store(m):
    ST.build(m)
    m.nodes.pop("letters", None)


# ---------- 4: the factory ----------

def factory(m):
    W, D, H = 27.0, 14.0, 8.6
    x0, x1, z1 = -W / 2, W / 2, 1.0
    z0 = z1 - D
    g = 0.9
    bays = 8
    bw = W / bays
    with m.into("yard"):
        m.box(x0 - 5.6, 0, z0 - 1, W + 6.8, 0.12, D + 5.5, CONC, b=0.03, cut=1.6)
    ST.band(m, 0.1, [(0.32, 0), (0.32, 0.6), (0.2, 0.72), (0.2, 0.8), (0, 0.8)], Tone(0xb3ab9c, "stone", 0.85), x0, z0, x1, z1, r=0.05)
    ox = x1 - 9.2
    wide = bw - 1.34
    bx = [x0 + i * bw + 0.67 for i in range(bays)]
    doors = [rect(x, g + 0.1, x + wide, 5.4) for x in bx[:3]]
    small = [rect(x, 6.2, x + wide, 7.6) for x in bx[:3]]
    tall = [rect(x, 2.0, x + wide, 7.5) for x in bx[3:]]
    with m.at(0, 0, z1):
        m.slab(rect(x0, g, x1, H), -0.5, 0.5, BRICK, holes=doors + small + tall, b=0.035, r=0.012, n=1)
        for i in range(bays + 1):
            px = min(max(x0 + i * bw, x0 + 0.36), x1 - 0.36)
            m.cbox(px, g, 0.08, 0.74, H - g - 0.5, 0.34, BRICKH, b=0.04)
            m.cbox(px, g, 0.12, 0.86, 0.42, 0.42, STONE, b=0.04)
            m.cbox(px, H - 0.75, 0.12, 0.9, 0.34, 0.44, STONE, b=0.04)
        for x in bx[:3]:
            gridwin(m, x, 6.2, wide, 1.4, 4, 2)
            # A ribbed shutter in its rails, partly up on the last one.
            up = 2.3 if x == bx[1] else 0.0
            m.box(x - 0.02, g + 0.1, -0.32, 0.12, 4.4, 0.24, FRAME, b=0.02)
            m.box(x + wide - 0.1, g + 0.1, -0.32, 0.12, 4.4, 0.24, FRAME, b=0.02)
            for q in range(int((4.4 - up) / 0.24)):
                m.box(x + 0.06, g + 0.12 + up + q * 0.24, -0.26, wide - 0.12, 0.225, 0.07, Tone(0xaeb7c0, "clean", 0.42, 0.6), b=0.03)
            m.box(x + 0.06, g + 0.1 + up, -0.27, wide - 0.12, 0.16, 0.1, YEL, b=0.02)
            m.box(x - 0.16, 5.4, -0.1, wide + 0.32, 0.36, 0.55, YEL, b=0.05)
            for q in (-1, 1):
                m.cbox(x + wide / 2 + q * (wide / 2 + 0.1), g + 0.15, 0.2, 0.2, 0.75, 0.2, RUBBER, b=0.04)
        for x in bx[3:]:
            gridwin(m, x, 2.0, wide, 5.5, 4, 7)
            m.slab([(x - 0.12, 7.45), (x + wide + 0.12, 7.45), (x + wide + 0.22, 7.86), (x - 0.22, 7.86)], -0.05, 0.12, STONE, b=0.025, r=0.015, n=1, back=False)
    for sg in (1, -1):
        with side(m, sg, x1 if sg > 0 else x0, z1, z0, D):
            hs = [rect(1.1 + i * 3.3, 2.0, 3.3 + i * 3.3, 7.3) for i in range(4)]
            m.slab(rect(0.05, g, D - 0.05, H), -0.5, 0.5, BRICK, holes=hs, b=0.035, r=0.012, n=1)
            for h in hs:
                gridwin(m, h[0][0], 2.0, 2.2, 5.3, 4, 7)
            for q in range(5):
                m.cbox(min(max(0.55 + q * 3.3, 0.36), D - 0.36), g, 0.08, 0.6, H - g - 0.5, 0.3, BRICKH, b=0.04)
    with m.at(0, 0, z0, ry=math.pi):
        hs = [rect(-11.6 + i * 4.8, 4.2, -8.4 + i * 4.8, 7.4) for i in range(5)] + [rect(-2.2, g, 1.2, 3.9)]
        m.slab(rect(x0, g, x1, H), -0.5, 0.5, BRICK, holes=hs, b=0.035, r=0.012, n=1)
        for h in hs[:5]:
            gridwin(m, h[0][0], 4.2, 3.2, 3.2, 5, 4)
        m.box(-2.2, g, -0.4, 3.4, 3.0, 0.12, NAVY, b=0.03)
        for q in range(8):
            m.box(-2.1, g + 0.2 + q * 0.35, -0.3, 3.2, 0.05, 0.05, NAVY, b=0.01)
    # The hall inside: a floor, a line of boxes on rollers, two vats, pipes, lamps on wires.
    zi = z1 - 0.5
    m.box(x0 + 0.5, g - 0.06, z0 + 0.5, W - 1.0, 0.08, D - 1.0, Tone(0xa9a59a, "concrete", 0.6), b=0.01, skip="y")
    m.box(-6.5, g + 1.2, -4.6, 17.5, 0.12, 1.5, RUBBER, b=0.04)
    for q in range(8):
        for zz in (-4.5, -3.3):
            m.rod([(-6.2 + q * 2.4, g, zz), (-6.2 + q * 2.4, g + 1.2, zz)], 0.07, STEEL, seg=8)
        m.cbox(-5.6 + q * 2.2, g + 1.32, -3.85, 1.1, 0.95, 0.9, Tone([0xc99a5e, 0x2f7fe6, 0xd8b27a][q % 3], "label", 0.75), b=0.03)
    for vx in (-1.5, 3.2, 8.0):
        with m.at(vx, g, -8.6):
            m.lathe([(0, 0), (1.5, 0), (1.5, 3.6), (1.1, 4.4), (0.3, 4.7), (0.3, 5.0), (0, 5.0)], Tone(0xc4a066, "clean", 0.3, 0.9), r=0.06, seg=30)
            for y in (0.8, 2.6):
                m.torus(0, y, 0, 1.51, 0.05, STEEL, seg=30, tube=6)
            m.rod(spline([(0, 5.0, 0), (0, 5.8, 0), (0.6, 6.2, 0.2), (3.6, 6.2, 0.2)], 5), 0.13, STEEL, seg=10)
    for lx in np.linspace(x0 + 2.6, x1 - 2.6, 6):
        for lz in (-1.9, -7.4):
            m.rod([(lx, H + 0.6, lz), (lx, 7.0, lz)], 0.02, IRON, seg=5)
            with m.at(lx, 6.6, lz):
                m.lathe([(0.55, 0), (0.55, 0.04), (0.2, 0.36), (0.1, 0.46), (0, 0.46)], Tone(0x2f6b5c, "clean", 0.4), r=0.02, seg=20)
                m.bulb(0, 0.04, 0, 0.17, 3200)
    # The dock.
    m.box(x0 - 0.15, 0.1, z1 + 0.12, 3 * bw + 0.1, 0.85, 2.05, CONC, b=0.05)
    k = 15
    for q in range(k):
        w = (3 * bw + 0.06) / k
        m.slab([(0, 0), (w * 0.55, 0), (w * 1.0, 0.3), (w * 0.45, 0.3)] if q < k - 1 else [(0, 0), (w * 0.5, 0), (w * 0.5, 0.3), (w * 0.45, 0.3)], 0, 0.02, YEL if True else BLACK, b=0.004, r=0, n=1) if False else m.box(x0 - 0.13 + q * w, 0.58, z1 + 2.17, w, 0.32, 0.03, YEL if q % 2 else BLACK, b=0.006, n=1)
    for s in range(3):
        m.box(x0 + 3 * bw - 0.05 + s * 0.42, 0.1, z1 + 0.3, 0.42, 0.85 - (s + 1) * 0.21, 1.5, CONC, b=0.03)
    m.rod([(x0 + 3 * bw - 0.2, 0.95, z1 + 1.95), (x0 + 3 * bw - 0.2, 1.95, z1 + 1.95), (x0 + 3 * bw + 1.2, 1.15, z1 + 1.95), (x0 + 3 * bw + 1.2, 0.1, z1 + 1.95)], 0.04, YEL, seg=8)
    n = 0
    for i in range(3):
        cx = x0 + 0.45 + i * 2.2
        crate(m, cx, 0.95, z1 + 0.5, 1.7, 1.15, 1.4)
        if i < 2:
            m.mark(f"goods{n}", cx + 0.25, 1.75, z1 + 0.8, w=1.15, h=1.2, d=0.8)
            n += 1
    # The saw-tooth roof: tiled backs, bright glass on the steep sides.
    ST.band(m, H - 0.12, [(0, 0), (0.14, 0.03), (0.2, 0.14), (0.34, 0.22), (0.34, 0.42), (0, 0.5)], STONE, x0, z0, x1, z1)
    teeth = 5
    tw = W / teeth
    y0, rise = H + 0.36, 3.0
    for z in (z1 - 0.5, z0):  # the wall goes on up to the glass
        m.box(x0, H, z, W, y0 - H, 0.5, BRICK, b=0.0, n=0)
    for x in (x0, x1 - 0.5):
        m.box(x, H, z0 + 0.5, 0.5, y0 - H, D - 1.0, BRICK, b=0.0, n=0)
    for i in range(teeth):
        tx = x0 + i * tw
        for z in (z1 - 0.4, z0):
            m.slab([(tx, y0), (tx + tw, y0), (tx + tw, y0 + rise)], z, 0.4, BRICK, b=0.03, r=0.0, n=1)
        a, b = np.array([tx - 0.1, y0 + 0.02]), np.array([tx + tw + 0.16, y0 + rise + 0.12])
        d = (b - a) / np.linalg.norm(b - a)
        up = np.array([-d[1], d[0]]) * 0.16
        m.slab([tuple(a), tuple(b), tuple(b + up), tuple(a + up)], z0 - 0.22, D + 0.44, STONE, b=0.03, r=0.02, n=1)
        m.quad((a[0] + up[0], a[1] + up[1] + 0.012, z1 + 0.05), (b[0] + up[0] - 0.12, b[1] + up[1] - 0.05, z1 + 0.05), (b[0] + up[0] - 0.12, b[1] + up[1] - 0.05, z0 - 0.05), (a[0] + up[0], a[1] + up[1] + 0.012, z0 - 0.05), TILE, cut=6)
        gx = tx + tw
        for q in range(8):
            zz = z0 + 0.4 + q * (D - 0.8) / 7
            m.box(gx - 0.1, y0, zz - 0.05, 0.12, rise + 0.06, 0.1, FRAME, b=0.02)
        for y in (y0 + 0.02, y0 + rise * 0.5, y0 + rise - 0.06):
            m.box(gx - 0.1, y, z0 + 0.4, 0.12, 0.1, D - 0.8, FRAME, b=0.02)
        m.box(gx - 0.06, y0 + 0.05, z0 + 0.4, 0.025, rise - 0.05, D - 0.8, GLASS, b=0.003)
    # Two tall chimneys with a ladder each.
    for ci, cx in enumerate((x1 - 5.2, x1 - 9.6)):
        cz = z0 + 2.55
        with m.at(cx, H, cz):
            m.cbox(0, 0, 0, 2.7, 3.2, 2.7, BRICKH, b=0.05)
            m.cbox(0, 3.2, 0, 3.0, 0.3, 3.0, STONE, b=0.06)
            m.lathe(None, BRICK, smooth=[(1.14, 3.4), (1.1, 5.0), (0.98, 8.5), (0.86, 12.0), (0.85, 12.6)], seg=30)
            for y, rr in ((3.5, 1.2), (6.6, 1.06), (9.6, 0.97)):
                m.lathe([(rr, y), (rr + 0.06, y + 0.05), (rr + 0.06, y + 0.3), (rr, y + 0.35)], STONE, r=0.03, seg=30)
            m.lathe([(0.86, 12.2), (1.02, 12.34), (1.08, 12.6), (1.08, 12.9), (0.74, 12.95), (0.7, 12.0), (0, 12.0)], WHITE, r=0.04, seg=30)
            m.lathe([(0.72, 12.93), (0.7, 11.9), (0, 11.9)], BLACK, r=0.02, seg=24)
            for s in (-0.22, 0.22):
                m.rod([(s, 3.4, 1.32), (s, 12.7, 1.06)], 0.026, IRON, seg=5)
            for q in range(26):
                t = q / 25
                m.rod([(-0.22, 3.6 + t * 8.9, 1.315 - 0.25 * t), (0.22, 3.6 + t * 8.9, 1.315 - 0.25 * t)], 0.018, IRON, seg=4)
    # Three ribbed silos joined by a pipe.
    sx = x0 - 3
    for i, sz in enumerate((z0 + 2.2, z0 + 6.4, z0 + 10.6)):
        with m.at(sx, 0, sz):
            m.cyl(0, 0.1, 0, 1.98, 0.5, CONC, seg=34)
            m.lathe(None, Tone(0xd3dae1, "clean", 0.34, 0.75), smooth=[(1.8, 0.6 + q * 0.32) for q in range(31)], seg=48, bump=lambda h, a: 0.035 * np.cos(h * TAU / 0.64))
            m.lathe([(1.86, 10.18), (1.92, 10.22), (0.5, 11.42), (0.44, 11.5), (0.44, 11.8), (0, 11.86)], Tone(0xc6ced6, "clean", 0.3, 0.8), r=0.03, seg=34)
            for q in range(12):
                a = q / 12 * TAU
                m.rod([(math.cos(a) * 1.9, 10.28, math.sin(a) * 1.9), (math.cos(a) * 0.52, 11.47, math.sin(a) * 0.52)], 0.03, STEEL, seg=5)
            for y in (3.4, 6.8):
                m.lathe([(1.83, y), (1.89, y + 0.02), (1.89, y + 0.42), (1.83, y + 0.44)], BLUE, r=0.012, n=1, seg=40)
            for lx in (0.62, 1.12):
                m.rod([(lx, 0.6, 1.98), (lx, 10.5, 1.98)], 0.03, IRON, seg=5)
            for q in range(24):
                m.rod([(0.62, 0.9 + q * 0.4, 1.98), (1.12, 0.9 + q * 0.4, 1.98)], 0.02, IRON, seg=4)
            for q in range(5):
                a = np.linspace(-0.2, math.pi + 0.2, 10)
                m.rod(np.stack([0.87 + np.cos(a) * 0.36, 0 * a + 3.2 + q * 1.7, 1.98 + np.sin(a) * 0.5], 1), 0.02, IRON, seg=4)
            m.rod(spline([(0, 11.8, 0), (0, 12.15, 0), (0.14, 12.48, 0), (0.5, 12.62, 0), (3.36, 12.62, 0), (3.74, 12.48, 0), (3.9, 12.1, 0), (3.92, H + 1.2, 0)], 5), 0.19, STEEL, seg=12)
    m.rod([(sx - 0.0, 10.9, z0 + 2.2), (sx, 10.9, z0 + 10.6)], 0.05, IRON, seg=6)
    # The front office.
    oz = z1 + 4.4
    m.box(ox - 0.2, 0.1, z1 - 0.2, 8.6, 0.36, 4.8, Tone(0xb3ab9c, "stone", 0.85), b=0.05)
    with m.at(0, 0, oz):
        hs = [rect(ox + 0.6, 1.5, ox + 2.7, 4.1), rect(ox + 5.5, 1.5, ox + 7.6, 4.1), rect(ox + 3.1, 0.44, ox + 5.1, 4.0)]
        m.slab(rect(ox, 0.44, ox + 8.2, 5.3), -0.4, 0.4, STONE, holes=hs, b=0.035, r=0.012, n=1)
        for h in hs[:2]:
            ST.window(m, h[0][0], 1.5, 2.1, 2.6)
        m.slab(rect(ox + 3.1, 0.44, ox + 5.1, 4.0), -0.36, 0.24, WHITE, b=0.03, r=0.02, n=1, back=False, holes=[rect(ox + 3.26, 0.45, ox + 4.94, 3.84)])
    for sg in (1, -1):
        with m.at(ox + 8.2 if sg > 0 else ox, 0, oz if sg > 0 else z1, ry=math.pi / 2 * sg):
            h = rect(1.2, 1.5, 3.3, 4.1)
            m.slab(rect(0.05, 0.44, 4.4, 5.3), -0.4, 0.4, STONE, holes=[h], b=0.035, r=0.012, n=1)
            ST.window(m, 1.2, 1.5, 2.1, 2.6)
    m.box(ox + 0.3, 0.44, z1 + 0.1, 7.6, 0.06, 4.0, FLOORT, b=0.01)
    m.box(ox + 0.3, 0.44, z1 + 0.12, 7.6, 4.7, 0.08, Tone(0xe9d7b4, "paper", 0.9), b=0.01)
    m.box(ox + 0.8, 1.5, z1 + 1.7, 2.6, 0.12, 1.1, OAKH, b=0.03)
    for q in (0.9, 3.2):
        m.box(ox + q, 0.5, z1 + 1.8, 0.12, 1.0, 0.9, DARKW, b=0.02)
    m.cbox(ox + 2.0, 1.62, z1 + 2.0, 0.95, 0.66, 0.08, IRON, b=0.03)
    m.box(ox + 5.6, 0.5, z1 + 0.2, 2.0, 3.2, 0.5, OAK, b=0.03)
    for q in range(4):
        m.box(ox + 5.7, 0.7 + q * 0.76, z1 + 0.32, 1.8, 0.58, 0.45, Tone(0xc9b48c, "book", 0.8), b=0.015)
    for lx in (ox + 2.0, ox + 6.2):
        m.bulb(lx, 4.7, z1 + 2.3, 0.14, 330)
    with m.at(ox + 3.28, 0.48, oz - 0.24):
        with m.into("door"):
            panelled(m, 1.64, 3.34, BLUE, 0.5)
    m.box(ox + 2.7, 0.1, oz + 0.05, 2.8, 0.2, 1.1, WHITE, b=0.05)
    m.box(ox + 2.6, 4.15, oz - 0.05, 3.0, 0.16, 1.5, NAVY, b=0.05)
    for q in (0.25, 2.75):
        m.rod([(ox + 2.6 + q, 4.95, oz), (ox + 2.6 + q, 4.32, oz + 1.3)], 0.025, IRON, seg=6)
    ST.band(m, 5.16, [(0, 0), (0.12, 0.02), (0.2, 0.14), (0.3, 0.2), (0.3, 0.36), (0, 0.42)], WHITE, ox, z1, ox + 8.2, oz)
    m.box(ox, 5.3, z1, 8.2, 0.24, 4.4, Tone(0x8b8f96, "gravel", 0.95), b=0.03)
    m.box(ox - 0.3, 5.5, z1 - 0.1, 8.8, 0.14, 0.36, WHITE, b=0.03)  # where its roof meets the wall
    for (a, b, w, d) in ((ox - 0.05, oz - 0.3, 8.3, 0.35), (ox - 0.05, z1 + 0.1, 0.35, 4.0), (ox + 7.9, z1 + 0.1, 0.35, 4.0)):
        m.box(a, 5.5, b, w, 0.42, d, WHITE, b=0.05)
    for px in (ox + 1.2, ox + 6.8):
        m.box(px, 5.5, z1 + 3.8, 0.2, 2.0, 0.2, IRON, b=0.03)
        m.rod([(px + 0.1, 7.2, z1 + 3.85), (px + 0.1, 5.6, z1 + 2.6)], 0.05, IRON, seg=6)
    signboard(m, ox + 4.1, 6.1, z1 + 4.35, 7.4, 1.6, lamps=3)
    with m.at(ox - 1.4, 0.1, z1 + 5.0):
        lamp.build(m)
    planter(m, ox + 0.4, oz + 0.35, 2.4, 0.75, 0.6, NAVY, 0.1)
    planter(m, ox + 5.5, oz + 0.35, 2.4, 0.75, 0.6, NAVY, 0.1, 2)
    # On the right wall: a vent with a fan that turns, and a pipe.
    with m.at(x1 + 0.02, 0, z1 - 12.6 + 0.0, ry=math.pi / 2):
        pass
    for q, (fx, fz) in enumerate(((x0 + 2.4, z0 + 4.4), (x0 + 2.4 + tw, z0 + 7.6))):
        fy = y0 + 0.5 + rise * 0.45
        m.cyl(fx, fy - 1.0, fz, 0.7, 1.7, STEEL, seg=26)
        with m.at(fx, fy + 0.78, fz):
            m.lathe([(0.7, -0.08), (0.95, 0.0), (0.95, 0.1), (0.7, 0.16), (0, 0.16)], STEEL, r=0.03, seg=26)
            with m.into(f"spiny{q}"):
                for b in range(14):
                    a = b / 14 * TAU
                    def fin(u, v, a=a):
                        h = v * math.pi
                        R = 0.12 + 0.62 * np.sin(h) ** 0.8
                        aa = a + u * 0.4
                        return np.stack([np.cos(aa) * R * (1 - 0.12 * u), 0.16 + 0.85 * v, np.sin(aa) * R * (1 - 0.12 * u)], -1)
                    m.sheet(fin, 2, 8, Tone(0xdfe5ea, "clean", 0.28, 0.8), double=0.012)
                m.ball(0, 1.02, 0, 0.13, STEEL, seg=12, rings=8)


MORE = {"stall": (stall, 12), "shop": (shop, 23), "store": (store, 53), "factory": (factory, 61)}
