"""
Your nine buildings as Blossom town would build them (phase 44): dark timber, paper windows, swept tile roofs with deep eaves,
lanterns, a split curtain over the door, a stone foot. A tea hut at first, at last a tower with an eave on every floor.
Doors, signs, sizes, goods and what stands outside are where heroes.py has them, so everything else in the game fits as it is.
blender -b -P models/heroes.py -- <raw out> <name> style=blossom [draft] [lean]
"""
import math

import numpy as np

import heroes2 as H2
import heroes3 as H3
import heroes4 as H4
import lamp
import props
import store as ST
import traffic
from arch import Site
from blossom_town import CEDAR, FOOTS, INK, PALEW, PAPER, PINK_, POST, PWALL, RED, RIDGE, curtain as _curtain, eave, glow, paper as _paper, slats, top
from flora import cloudtree
from kit import TAU, Tone, rect, spline
from parts import *  # noqa: F403
from plants import DEEP, FLOWERS, GREEN, bush, tuft
from roofs import _side

around = H3.around
OLDWALL = Tone(0xe9dfc8, "concrete", 0.95)
LATH = Tone(0xb08a56, "weave", 0.95)
POSTH = POST.but(turn=True)
PALEH = PALEW.but(turn=True)
MATS = Tone(0xc9c07e, "weave", 0.95)
WARM = Tone(0xf0dcb0, "paper", 0.9)
FACE = Tone(0xf7edd6, "wood", 0.7, turn=True)
PINES = (0x2c5f3a, 0x4a8a4a, 0x86b45c)


def site(m, seed=5):
    return Site(m, 1 if getattr(m, "lean", False) else 0, seed)


# ---------- Parts ----------

def screen(s, x, y, w, h, z=0.05, cols=3, rows=4):
    """A paper window (windows.py lists them, for tapping)."""
    _paper(s, x, y, w, h, z, cols, rows)
    s.box(x - w / 2 - 0.12, y - 0.2, z - 0.03, w + 0.24, 0.13, 0.26, POSTH, n=0, skip="z")


def noren(m, x, y, w, h=1.1, z=0.3, k=4, tone=BLUE):
    """The split curtain over a door, in the company's blue with a pale hem."""
    m.rod([(x - w / 2 - 0.15, y + 0.02, z), (x + w / 2 + 0.15, y + 0.02, z)], 0.04, PALEW, seg=6)
    cloth = Tone(tone.c, "canvas", 0.88)
    for i in range(k):
        a, b = x - w / 2 + i * w / k + 0.02, w / k - 0.04
        for v0, v1, t in ((0.0, 0.16, CREAM.but(layer="canvas")), (0.16, 1.0, cloth)):
            m.sheet(lambda u, v, v0=v0, v1=v1: np.stack([a + b * u, y - h * (1 - (v0 + (v1 - v0) * v)), z + 0.045 * np.sin(u * 3.1 + i * 1.7) * (1 - (v0 + (v1 - v0) * v))], -1), 4, 2 if v0 else 1, t, double=0.015)


def ends(s, f, n, r=0.1):
    """The round end of every row of tiles, along the edge of a roof."""
    if s.q:
        return
    for i in range(1, n):
        p = f(np.array([i / n]), np.array([0.0]))[0]
        s.m.ball(p[0], p[1] - 0.05, p[2] + 0.02, r, RIDGE, sz=0.45, seg=7, rings=3)


def wroof(s, x0, x1, z0, z1, y, h, over=1.1, ridge=0.62, lift=0.5, pw=1.35, rows=0.42, sides="fr"):
    """A whole swept roof over a plan, with rafters under its eaves and round tile ends on the sides you see."""
    w, d, cx, cz = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2
    top(s, w, d, y, h, over=over, ridge=ridge, lift=lift, pw=pw, x=cx, z=cz)
    with s.at(cx, 0, cz):  # (the wall goes up to the roof's underside: no slit to look in through)
        for q in (-1, 1):
            up = [h * (over / (e / 2 + over)) ** pw - 0.12 for e in (d, w)]
            s.box(-w / 2 + 0.04, y - 0.4, q * (d / 2 - 0.12) - 0.06, w - 0.08, 0.4 + up[0], 0.12, PWALL, n=0)
            s.box(q * (w / 2 - 0.12) - 0.06, y - 0.4, -d / 2 + 0.04, 0.12, 0.4 + up[1], d - 0.08, PWALL, n=0)
    if s.q:
        return
    a, b, c = w / 2 + over, d / 2 + over, ridge * w / 2
    for side in sides:
        long = side == "f"
        f = _side(a, b, c, y, h, pw, lift, long)
        L = 2 * (a if long else b)
        with s.at(cx, 0, cz, ry=0 if long else math.pi / 2):
            ends(s, f, int(L / rows))
            k = int(L / 0.7)
            for i in range(2, k - 1):  # (they stop where the wall begins)
                v = np.linspace(0.015, over / ((d if long else w) / 2 + over) * 0.98, 3)
                X = (i / k * 2 - 1) * L / 2
                half = a + (c - a) * v if long else b * (1 - v)
                if np.any(np.abs(X) > half - 0.1):
                    continue
                s.rod(f((X / half + 1) / 2, v) - (0, 0.31, 0), 0.06, CEDAR, seg=4)


def skirt(s, x0, x1, z0, z1, y, h=0.8, out=1.2, sides="fbrl"):
    """The low roof round a floor."""
    with s.at((x0 + x1) / 2, 0, (z0 + z1) / 2):
        eave(s, x1 - x0, z1 - z0, y, h=h, out=out, sides=sides)
        if s.q == 0 and "f" in sides:
            w, d = x1 - x0, z1 - z0
            a = w / 2 + out
            for i in range(1, int(2 * a / 0.42)):
                u = i / int(2 * a / 0.42)
                s.m.ball((u * 2 - 1) * a, y + 0.28 * abs(u * 2 - 1) ** 5 - 0.03, d / 2 + out + 0.02, 0.09, RIDGE, sz=0.45, seg=7, rings=3)
            for i in range(1, int(w / 0.8)):
                s.box(-w / 2 + i * 0.8 - 0.05, y - 0.28, d / 2, 0.1, 0.13, out - 0.12, CEDAR, n=0)


def lean_roof(s, x0, x1, zf, zb, yf, yb, lift=0.3, pw=1.25):
    """One slope only, leaning back on a wall or on posts."""
    f = lambda u, v: np.stack([x0 + (x1 - x0) * u, yf + (yb - yf) * v ** pw + lift * np.abs(2 * u - 1) ** 4 * (1 - v) ** 2, zf + (zb - zf) * v], -1)
    s.sheet(f, 12, 6, INK)
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.2, 0]), 12, 6, CEDAR)
    s.sheet(lambda u, v: f(u, 0 * v) - np.stack([0 * u, 0.2 * (1 - v), 0 * u], -1), 12, 1, RIDGE)
    s.sheet(lambda u, v: f(1 - u, 0 * v + 1) - np.stack([0 * u, 0.2 * (1 - v), 0 * u], -1), 12, 1, RIDGE)
    for e in (0, 1):
        s.sheet(lambda u, v, e=e: f(0 * u + e, 1 - u if e else u) - np.stack([0 * u, 0.2 * v, 0 * u], -1) if e == 0 else f(0 * u + 1, u) - np.stack([0 * u, 0.2 * (1 - v), 0 * u], -1), 6, 1, RIDGE)
        s.rod(f(np.full(6, float(e)), np.linspace(0, 1, 6)) + (0, 0.05, 0), 0.12, INK, seg=6)
    s.rod(f(np.linspace(0, 1, 8), np.full(8, 1.0)) + (0, 0.08, 0), 0.17, RIDGE, seg=6)
    if s.q == 0:
        n = int((x1 - x0) / 0.42)
        for i in range(1, n):
            s.rod(f(np.full(6, i / n), np.linspace(0, 1, 6)) + (0, 0.02, 0), 0.055, INK, seg=4, caps=False)
        ends(s, f, n)


def shell(m, x0, x1, z0, z1, y0, y1, holes=(), tone=PWALL, t=0.35):
    """Four plaster walls; the front one with its holes."""
    with m.at(0, 0, z1):
        m.slab(rect(x0, y0, x1, y1), -t, t, tone, holes=list(holes), b=0.01, r=0.0, n=1)
    m.box(x0, y0, z0, x1 - x0, y1 - y0, t, tone, n=0, cut=3)
    for x in (x0, x1 - t):
        m.box(x, y0, z0 + t, t, y1 - y0, z1 - z0 - 2 * t, tone, n=0, cut=3)


def frame(m, x0, x1, z0, z1, y0, y1, xs=None, k=3, n=4, mid=None, w=0.26):
    """The dark posts and beams that hold them."""
    for i, (at, L) in enumerate(around(m, x0, z0, x1, z1)):
        with at:
            ps = [x - x0 for x in xs] if i == 0 and xs else np.linspace(0, L, (n if i in (0, 2) else k) + 1)
            for p in ps:
                p = min(max(p, w / 2 - 0.04), L - w / 2 + 0.04)
                m.box(p - w / 2, y0, -0.03, w, y1 - y0, 0.15, POST, b=0.02)
            for y, h in ((y0, 0.24), (y1 - 0.28, 0.28), *(((mid, 0.14),) if mid and i != 0 else ())):
                m.box(0, y, -0.03, L, h, 0.12, POSTH, b=0.02)


def footing(m, x0, x1, z0, z1, h=0.42, out=0.2):
    """Fitted stones under the walls."""
    m.box(x0 - out, 0, z0 - out, x1 - x0 + 2 * out, h, z1 - z0 + 2 * out, FOOTS, b=0.05, cut=1.4)
    for at, L in around(m, x0 - out, z0 - out, x1 + out, z1 + out):
        with at:
            n = max(2, int(L / 1.1))
            for i in range(n):
                q = 0.86 + 0.12 * math.sin(i * 2.7)
                m.box(L * i / n + 0.03, 0.02, -0.05, L / n * q - 0.02, h - 0.07 - 0.05 * (i % 2), 0.12, FOOTS.but(c=[0xb3b0a6, 0x9c998f, 0xa9a69e][i % 3]), b=0.04)


def kanban(s, x, y, z, w, h, roof=True, legs=0.0):
    """The name board: pale wood in a dark frame, under a small tiled roof of its own."""
    m = s.m
    m.slab(rect(x - w / 2 - 0.22, y - 0.2, x + w / 2 + 0.22, y + h + 0.2), z - 0.34, 0.28, POSTH, b=0.05, r=0.03, n=1)
    m.slab(rect(x - w / 2 - 0.1, y - 0.1, x + w / 2 + 0.1, y + h + 0.1), z - 0.08, 0.1, POST, b=0.03, r=0.02, n=1, back=False, holes=[rect(x - w / 2, y, x + w / 2, y + h)])
    m.box(x - w / 2 - 0.02, y - 0.02, z - 0.14, w + 0.04, h + 0.04, 0.1, FACE, b=0.01)
    m.mark("sign", x, y, z, w=w, h=h)
    for q in (-1, 1):
        for v in (y - 0.12, y + h + 0.12):
            m.box(x + q * (w / 2 + 0.16) - 0.16, v - 0.14, z - 0.36, 0.32, 0.28, 0.42, BRASS, b=0.03)
        if legs:
            m.box(x + q * w * 0.36 - 0.12, y - legs, z - 0.32, 0.24, legs, 0.24, POST, b=0.02)
    if roof:
        with s.at(x, 0, z - 0.16):
            top(s, w + 0.3, 0.5, y + h + 0.3, 0.5, over=0.42, ridge=0.93, lift=0.16)


def lit(s, x, y, z, r=0.26, h=0.66, power=130, mark=None, tone=None):
    """A paper lantern that also lights what is near it."""
    glow(s, x, y, z, r, h, tone)
    s.m.light(x, y - h / 2, z + 0.25, power, 0.2)
    if mark is not None:
        s.m.mark(f"lamp{mark}", x, y - h / 2, z)


def leaf_door(m, w, h, sg=1):
    """A door of boards below and paper above, from its hinge (x 0 to w)."""
    a, b = (0.0, w) if sg > 0 else (-w, 0.0)
    m.slab(rect(a, 0, b, h), -0.08, 0.16, CEDAR, holes=[rect(a + 0.16, h * 0.34, b - 0.16, h - 0.18)], b=0.03, r=0.01, n=1)
    m.box(a + 0.14, h * 0.33, -0.02, w - 0.28, h * 0.62, 0.04, PAPER, b=0.004)
    for i in range(1, 4):
        m.cbox(a + w * i / 4, h * 0.34, 0, 0.05, h * 0.62, 0.09, POST, b=0.01)
    for i in range(1, 5):
        m.cbox((a + b) / 2, h * 0.34 + h * 0.6 * i / 5, 0, w - 0.3, 0.05, 0.09, POSTH, b=0.01)
    for i in range(3):
        m.box(a + 0.12 + i * (w - 0.24) / 3 + 0.02, 0.12, 0.06, (w - 0.24) / 3 - 0.04, h * 0.34 - 0.22, 0.06, CEDAR, b=0.02)
    hx = b - 0.14 if sg > 0 else a + 0.14
    m.box(hx - 0.06, h * 0.4, 0.07, 0.12, 0.5, 0.05, BRASS, b=0.02)


def deck_up(s, x, z, w, d, y, low):
    """The drying deck of an old town roof: boards on posts over the ridge. (Whatever a question puts on the roof stands on it.)"""
    m = s.m
    for q in range(max(2, int(d / 0.34))):
        m.box(x - w / 2, y - 0.12, z - d / 2 + q * d / int(d / 0.34), w, 0.12, d / int(d / 0.34) - 0.03, PALEH, b=0.02)
    for px in np.linspace(x - w / 2 + 0.2, x + w / 2 - 0.2, max(2, int(w / 2.4) + 1)):
        for pz in (z - d / 2 + 0.15, z + d / 2 - 0.15):
            m.box(px - 0.1, low, pz - 0.1, 0.2, y - 0.12 - low, 0.2, POST, b=0.02)
        m.box(px - 0.07, y - 0.32, z - d / 2, 0.14, 0.2, d, POST, b=0.02)


def tub(s, x, z, H=2.3, hue=PINES, y=0.0):
    """A small shaped tree in a cedar tub."""
    m = s.m
    m.cyl(x, y, z, 0.62, 0.75, CEDAR, top=0.72, seg=18)
    for h in (0.14, 0.56):
        m.torus(x, y + h, z, 0.65 + h * 0.13, 0.03, PALEW, seg=20, tube=5)
    m.cyl(x, y + 0.74, z, 0.64, 0.04, SOIL, seg=16)
    with s.at(x, y + 0.72, z):
        cloudtree(s, hue, H, 0.85, k=6, size=0.2, lean=(0.25, 0.1), r=0.1)


def stone_lantern(m, x, z, k=1.0, y=0.0):
    with m.at(x, y, z, k=k):
        m.lathe([(0.55, 0), (0.55, 0.18), (0.34, 0.3), (0.22, 0.4), (0.2, 1.3), (0.3, 1.42), (0.55, 1.52), (0.55, 1.68), (0, 1.69)], FOOTS, r=0.03, seg=6)
        m.cbox(0, 1.68, 0, 0.56, 0.5, 0.56, FOOTS, b=0.03)
        m.cbox(0, 1.76, 0, 0.3, 0.34, 0.6, PAPER.but(g=0.8), b=0.02)
        m.cbox(0, 1.76, 0, 0.6, 0.34, 0.3, PAPER.but(g=0.8), b=0.02)
        m.lathe([(0, 2.17), (0.85, 2.18), (0.8, 2.3), (0.3, 2.56), (0.12, 2.6), (0.16, 2.74), (0.0, 2.92)], FOOTS, r=0.03, seg=6)


def room(m, x0, x1, y0, y1, zf, deep=3.2, lamps=3, power=380):
    """What you see inside: mats, a warm wall, lamps."""
    m.box(x0, y0, zf - deep, x1 - x0, 0.06, deep, MATS, b=0.01, skip="y")
    m.box(x0, y1 - 0.1, zf - deep, x1 - x0, 0.1, deep, PALEH, b=0.01)
    m.box(x0, y0, zf - deep - 0.1, x1 - x0, y1 - y0, 0.1, WARM, b=0.01)
    for i in range(lamps):
        m.bulb(x0 + (i + 0.5) * (x1 - x0) / lamps, y1 - 0.75, zf - deep * 0.45, 0.17, power)


def shelves(m, a, b, y0, z, n=4, step=1.1):
    for i in range(n):
        m.box(a, y0 + 0.45 + i * step, z, b - a, 0.08, 0.7, PALEH, b=0.02)
        q, j = a + 0.12, 0
        while q < b - 0.8:
            w = 0.7 + float(m.rng.random()) * 0.6
            ST.goods(m, q, y0 + 0.53 + i * step, z + 0.1, min(w, b - q - 0.1), 0.46, i + j)
            q += w + 0.14
            j += 1
    for x in (a, b - 0.1):
        m.box(x, y0, z, 0.1, n * step + 0.4, 0.74, POST, b=0.02)


# ---------- 0: the run-down tea hut ----------

def shed(m):
    s = site(m)
    W, D = 9.0, 6.6
    x0, x1, z1 = -W / 2, W / 2, 1.6
    z0 = z1 - D
    zc = (z0 + z1) / 2
    r = m.rng
    y0, y1, over, rise = 0.6, 4.5, 0.8, 2.3
    b_ = D / 2 + over
    slope = lambda z: y1 + rise * np.clip(1 - (z - zc) / b_, 0, 1) ** 1.3
    old = lambda i: Tone([0x6e5140, 0x7d5f4a, 0x5f4636, 0x86705c, 0x75584a][i % 5], "wood", 0.85)
    oldh = lambda i: old(i).but(turn=True)
    with m.into("yard"):
        def earth(u, v):
            a = v * TAU
            R = u * (4.6 + 0.55 * np.sin(a * 3 + 1) + 0.35 * np.sin(a * 7))
            return np.stack([0.4 + np.cos(-a) * R * 1.15, 0.03 + 0.05 * (1 - u ** 3), z1 + 1.3 + np.sin(-a) * R * 0.62], -1)
        m.sheet(earth, 10, 44, Tone(0x8a6f50, "gravel", 1.0))
    # It stands on field stones, not two alike.
    for i, x in enumerate(np.linspace(x0 + 0.4, x1 - 0.4, 6)):
        m.ball(x, 0.24, z1 - 0.3, 0.56 + 0.06 * (i % 2), FOOTS.but(c=[0xb3b0a6, 0x9c998f][i % 2]), sy=0.62, sz=0.8, seg=12, rings=8)
        m.ball(x, 0.24, z0 + 0.3, 0.55, FOOTS, sy=0.62, sz=0.8, seg=10, rings=6)
    for z in (-3.2, -1.2):
        m.ball(x1 - 0.2, 0.24, z, 0.55, FOOTS, sy=0.62, sz=0.8, seg=12, rings=8)
    m.box(x0 - 0.05, 0.4, z0 - 0.05, W + 0.1, 0.24, D + 0.1, DARKH, b=0.04)
    # Walls of old plaster between posts that have moved a little.
    shell(m, x0, x1, z0, z1, y0, y1, [rect(-1.3, 0.66, 1.1, 4.1), rect(2.1, 2.2, 3.44, 3.6), rect(x0 + 0.62, 0.9, x0 + 1.62, 4.1)], OLDWALL, 0.3)
    for i, px in enumerate((x0 + 0.05, x0 + 1.72, -1.42, 1.22, x1 - 0.05)):
        m.rod([(px, 0.5, z1 - 0.02), (px + 0.05 * (-1) ** i, 2.6, z1 + 0.02), (px, y1 + 0.1, z1)], 0.15, old(i), seg=8)
    for q, y in ((0, y1 - 0.26), (1, y0)):
        m.box(x0 - 0.1, y, z1 - 0.08, W + 0.2, 0.24, 0.2, oldh(q), b=0.03)
    for i, (at, L) in enumerate(around(m, x0, z0, x1, z1)):
        if i:
            with at:
                for k in range(4):
                    m.box(min(max(L * k / 3, 0.1), L - 0.1) - 0.12, y0, -0.03, 0.24, y1 - y0, 0.14, old(k + i), b=0.02)
                for y in (y0, 2.5, y1 - 0.26):
                    m.box(0, y, -0.03, L, 0.2, 0.11, oldh(i), b=0.02)
    # Where the plaster has come off, the split bamboo shows.
    with m.at(0, 0, z1):
        for x, y, w, h in ((-3.9 + 1.2, 1.0, 0.8, 0.9), (1.45, 0.95, 0.9, 0.7)):
            m.slab([(x, y), (x + w * 0.5, y - 0.12), (x + w, y + 0.1), (x + w * 1.1, y + h * 0.6), (x + w * 0.6, y + h), (x + 0.05, y + h * 0.8)], 0.0, 0.012, LATH, b=0.003, r=0.05, n=1, back=False)
    # Inside: mats, a sunk hearth, a shelf of jars, one lantern.
    m.box(x0 + 0.3, 0.62, z0 + 0.3, W - 0.6, 0.06, D - 0.6, MATS, b=0.01)
    m.box(x0 + 0.3, 0.6, z0 + 0.32, W - 0.6, 3.8, 0.05, Tone(0xc9ab7a, "paper", 0.9), b=0.01)
    m.box(1.6, 2.7, z0 + 0.4, 2.4, 0.08, 0.6, PALEH, b=0.02)
    for q in range(4):
        jar(m, 1.9 + q * 0.55, 2.78, z0 + 0.7, 0.17, 0.42, (0xd98a3c, 0xb8c65a, 0xa04a3a)[q % 3])
    m.cbox(-0.4, 0.66, -1.4, 1.7, 0.16, 1.5, POST, b=0.03)
    m.cyl(-0.4, 0.8, -1.4, 0.34, 0.42, IRON, top=0.26, seg=16)
    m.bulb(0.4, 3.6, -1.2, 0.15, 900)
    # The window: torn paper in a tired frame.
    for a, b, w, h, i in ((1.96, 2.06, 1.62, 0.15, 1), (1.96, 3.58, 1.62, 0.15, 3), (1.96, 2.2, 0.15, 1.4, 0), (3.43, 2.2, 0.15, 1.4, 4)):
        m.box(a, b, z1 - 0.12, w, h, 0.2, oldh(i) if w > h else old(i), b=0.02)
    # The roof: old tiles in long waves, moss at the foot, a stone or two to hold them down.
    aged = INK.but(c=0x566070)
    top(s, W, D, y1, rise, aged, over=over, ridge=0.6, lift=0.35, pw=1.3, z=zc)
    f = _side(W / 2 + over, b_, 0.3 * W, y1, rise, 1.3, 0.35, True)
    with s.at(0, 0, zc):
        for i in range(1, 25):
            if i % 7 != 3:  # (here and there an end is gone)
                p = f(np.array([i / 25]), np.array([0.0]))[0]
                m.ball(p[0], p[1] - 0.05, p[2] + 0.02, 0.1, RIDGE, sz=0.45, seg=8, rings=5)
    for i in range(9):
        x = -4.6 + i * 1.1 + 0.3 * math.sin(i * 2.3)
        z = zc + b_ * (0.93 - 0.16 * (i % 3))
        m.ball(x, float(slope(z)) + 0.05, z, 0.24 + 0.09 * (i % 3), Tone(0x7d9a48, "turf", 1.0), sy=0.4, seg=9, rings=6)
    for x, z in ((2.9, 0.2), (3.5, 0.5), (-1.7, -0.3)):
        m.ball(x, float(slope(z)) + 0.17, z, 0.27, FOOTS, sy=0.7, seg=10, rings=7)
    # A gutter of split bamboo to the barrel.
    gz, gy = z1 + over + 0.12, y1 - 0.12
    m.rod([(x1 + 0.7, gy + 0.1, gz), (0, gy, gz), (x0 - 0.9, gy - 0.1, gz)], 0.1, PALEW, seg=8)
    m.rod(spline([(x0 - 0.86, gy - 0.16, gz), (x0 - 0.92, gy - 0.7, gz - 0.3), (x0 - 1.06, 2.2, z1 - 0.5)], 5), 0.07, PALEW, seg=8)
    barrel(m, x0 - 1.1, z1 - 0.6, 1.0, water=True)
    # The long side: a paper screen, firewood, a fence of bamboo.
    with m.at(x1, 0, z1, ry=math.pi / 2):
        screen(s, 2.0, 2.0, 1.7, 1.5, 0.08)
        for row in range(3):
            for q in range(6 - row):
                lx, ly = D - 2.95 + q * 0.43 + row * 0.215, 0.24 + row * 0.37
                log(m, (lx, ly, 0.2), (lx + (r.random() - 0.5) * 0.06, ly, 0.72 + r.random() * 0.12), 0.2)
    crate(m, x1 + 0.5, 0.02, z1 - 1.8, 1.7, 1.2, 1.5, Tone(0x8f6a48, "wood", 0.7))
    for q in range(3):
        log(m, (x1 + 0.75 + q * 0.5, 0.35, z1 - 1.65), (x1 + 0.8 + q * 0.5, 0.95, z1 - 0.45), 0.16)
    bucket(m, x1 + 1.0, z1 + 0.42, 1.0, CEDAR)
    with m.at(x0 + 0.62, 0, z1 + 1.0, rx=-0.2, rz=0.07):  # a broom of twigs
        m.rod([(0, 0.62, 0), (0, 4.0, 0)], 0.05, PALEW, seg=8)
        for q in range(26):
            a = q * 2.4
            m.rod([(0, 0.95, 0), (math.cos(a) * 0.1 * (1 + q / 26), 0.5, math.sin(a) * 0.1), (math.cos(a) * 0.34 * (0.4 + q / 40), 0.03, math.sin(a) * 0.26)], 0.02, Tone([0x9a7444, 0x7f5e38][q % 2], "clean", 0.95), seg=4)
    m.box(1.72, y1 - 0.62, z1 + 0.06, 0.16, 0.16, 0.7, POST, b=0.02)
    with m.at(1.8, y1 - 0.62, z1 + 0.68):
        with m.into("sway"):
            glow(s, 0, 0.0, 0, 0.24, 0.62)
        m.light(0, -0.35, 0.1, 90, 0.15)
        m.mark("lamp0", 0, -0.3, 0)
    m.rod([(x1 + 2.2, 0, z1 - 1.0), (x1 + 2.2, 2.5, z1 - 1.0)], 0.05, PALEW, seg=8)
    with m.at(x1 + 2.2, 2.42, z1 - 0.9):  # a pinwheel
        with m.into("spinz"):
            for q in range(4):
                with m.at(rz=q * TAU / 4):
                    m.sheet(lambda u, v: np.stack([0.62 * u, 0.36 * v * (1 - u * 0.4) + 0.02, 0.05 + 0.2 * v * (1 - u)], -1), 4, 4, Tone([0xe2483a, 0xfdf3dc][q % 2], "clean", 0.5), double=0.012)
            m.ball(0, 0, 0.08, 0.07, BRASS, seg=10, rings=7)
    # The door: grey boards, half its paper gone.
    with m.at(-1.12, 0.66, z1 - 0.02):
        with m.into("door"):
            for b in range(4):
                board(m, b * 0.55 + 0.01, 0.02, 0.05, 0.54, 1.5, 0.12, old(b * 2 + 1), (b - 1.5) * 0.002, 0.0)
            m.slab(rect(0.01, 1.5, 2.19, 3.36), -0.07, 0.12, old(2), holes=[rect(0.2, 1.66, 2.0, 3.2)], b=0.02, r=0.0, n=1)
            for q in range(1, 4):
                m.cbox(0.2 + 1.8 * q / 4, 1.62, -0.02, 0.06, 1.6, 0.08, old(q), b=0.01)
            for q in range(1, 3):
                m.cbox(1.1, 1.66 + 1.54 * q / 3, -0.02, 1.84, 0.06, 0.08, oldh(q), b=0.01)
            m.slab([(0.2, 1.66), (1.1, 1.66), (1.55, 2.05), (1.1, 2.3), (1.3, 2.75), (0.9, 3.2), (0.2, 3.2)], -0.05, 0.02, PAPER, b=0.003, r=0.0, n=1)
            m.box(0.04, 0.42, 0.05, 2.12, 0.22, 0.07, oldh(1), b=0.02)
            m.box(1.9, 1.2, 0.06, 0.12, 0.42, 0.06, IRON, b=0.02)
    # The name board, crooked on its two cords (any answer to the first question straightens it).
    sx, sy, sz, sw, sh = -0.5, 4.55, z1 + 1.0, 4.6, 1.35
    with m.at(sx, sy, sz):
        with m.into("crooked"):
            m.box(-sw / 2 - 0.14, -0.12, -0.2, sw + 0.28, sh + 0.24, 0.12, POSTH, b=0.04)
            for b in range(3):
                m.box(-sw / 2, b * sh / 3 + 0.015, -0.09, sw, sh / 3 - 0.03, 0.09, Tone([0xefe4cc, 0xe6d9bd, 0xf1e8d2][b], "wood", 0.8, turn=True), b=0.02)
            for q in (-1.7, 1.7):
                m.rod([(q, sh, -0.12), (q * 0.9, sh + 0.5, -0.5)], 0.03, LATH, seg=5)
    m.mark("sign", sx, sy, sz, w=sw, h=sh)
    # What each question mends: new tiles, fresh plaster, whole paper, a sound door, a swept path.
    def patch(xa, xb, za, zb, off, tone):
        g = lambda u, v: np.stack([xa + (xb - xa) * u, slope(zb + (za - zb) * v) + off, zb + (za - zb) * v], -1)
        m.sheet(g, 3, 5, tone, double=0.05)
        return g
    with m.into("bad0"):
        patch(x0 + 0.9, x0 + 2.6, -0.9, 1.3, 0.08, Tone(0x2a211c, "clean", 1.0))
        for i in range(3):
            with m.at(x0 + 1.75, float(slope(0.9 - i * 0.75)) + 0.2, 0.9 - i * 0.75, ry=0.16 * (i - 1), rx=0.52):
                m.box(-1.15, -0.03, -0.14, 2.3, 0.07, 0.28, oldh(i), b=0.02)
    with m.into("good0"):
        fresh = INK.but(c=0x4a6fa0)
        g = patch(x0 + 0.7, x0 + 2.8, -1.1, 1.75, 0.1, fresh)
        for i in range(6):
            m.rod(g(np.full(5, i / 5), np.linspace(0, 1, 5)) + (0, 0.05, 0), 0.07, fresh, seg=5)
    with m.into("bad1"):
        with m.at(0, 0, z1):
            m.box(x0 + 0.6, 0.88, -0.2, 1.04, 3.24, 0.04, LATH, b=0.003)
            for i in range(4):
                m.rod([(x0 + 0.72 + i * 0.27, 0.9, -0.12), (x0 + 0.76 + i * 0.27, 4.1, -0.12)], 0.035, PALEW, seg=5)
    with m.into("good1"):
        with m.at(0, 0, z1):
            m.box(x0 + 0.6, 0.88, -0.26, 1.04, 3.24, 0.27, Tone(0xffffff, "concrete", 0.95), b=0.01)
            m.box(x0 + 0.6, 2.4, -0.02, 1.04, 0.12, 0.08, PALEH, b=0.02)
    with m.into("bad2"):
        m.box(2.1, 2.2, z1 - 0.1, 1.34, 0.5, 0.02, PAPER, b=0.003)
        m.slab([(2.1, 2.7), (2.5, 2.7), (2.35, 3.1), (2.7, 3.6), (2.1, 3.6)], z1 - 0.1, 0.02, PAPER, b=0.003, r=0.0, n=1)
        with m.at(2.75, 2.85, z1 + 0.08, rz=0.5):
            m.box(-1.2, -0.17, 0, 2.4, 0.34, 0.1, oldh(0), b=0.025)
            for q in (-1.0, 1.0):
                nail(m, q, 0.05, 0.105, 0.04, IRON)
    with m.into("good2"):
        screen(s, 2.77, 2.16, 1.4, 1.46, z1 + 0.08)
        pot(m, 2.35, 2.12, z1 + 0.42, 0.17, 0.3)
        bush(m, 2.35, 2.6, z1 + 0.42, 0.24, GREEN, 60, 0.13, [0xf2587a, 0xfdf7ee], 5)
        m.box(1.95, 2.0, z1 + 0.02, 1.64, 0.12, 0.62, PALEH, b=0.03)
    with m.at(-1.12, 0.66, z1 - 0.02):
        with m.into("good3", parent="door"):
            m.box(0.18, 1.64, 0.055, 1.84, 1.58, 0.02, PAPER, b=0.003)
            for q in range(1, 4):
                m.cbox(0.2 + 1.8 * q / 4, 1.62, 0.09, 0.06, 1.62, 0.05, PALEW, b=0.01)
            for q in range(1, 4):
                m.cbox(1.1, 1.64 + 1.58 * q / 4, 0.09, 1.86, 0.06, 0.05, PALEH, b=0.01)
            board(m, 0.56, 0.04, 0.09, 0.55, 1.42, 0.1, PALEW)
            m.box(1.86, 1.15, 0.12, 0.16, 0.5, 0.05, BRASS, b=0.02)
    with m.into("bad4"):
        for wx, wz, q in ((x0 - 0.4, z1 + 0.5, 2.2), (x0 + 2.0, z1 + 0.35, 1.6), (x1 - 0.8, z1 + 0.4, 2.0), (x1 + 0.45, z1 - 3, 2.6), (x0 - 0.5, z1 - 3.4, 2.8), (x1 + 2.6, z1 - 0.6, 1.8), (-2.4, z1 + 2.8, 1.4), (3.1, z1 + 3.0, 1.4)):
            tuft(m, wx, wz, q, n=22)
            tuft(m, wx + 0.25, wz + 0.1, q * 0.7, n=12)
    with m.into("good4"):
        for px, pz, q in ((0.1, z1 + 1.3, 0.62), (0.45, z1 + 2.7, 0.56), (0.1, z1 + 4.0, 0.6)):
            with m.at(px, 0.02, pz, ry=q * 7):
                m.lathe([(q, 0.0), (q, 0.08), (q * 0.96, 0.13), (0, 0.13)], FOOTS, r=0.03, seg=9)
        stone_lantern(m, x1 - 1.3, z1 + 1.15, 0.72)
    m.mark("door", 0, 0, z1 + 0.6)


# ---------- 1: the food stall ----------

def stall(m):
    s = site(m)
    W = 10.0
    x0, x1, tp = -W / 2, W / 2, 3.1
    m.box(x0 - 1.0, 0, -2.6, W + 2, 0.12, 6.4, FOOTS, b=0.03, cut=1.0)
    # The counter: a lattice front with paper behind it, a thick worn top.
    m.box(x0 + 0.2, 0.12, -0.9, W - 0.4, 0.3, 2.86, POSTH, b=0.03)
    m.box(x0 + 0.24, 0.4, 1.9, W - 0.48, tp - 0.44, 0.1, CEDAR, b=0.02)
    with m.at(0, 0, 2.0):
        for i in range(4):
            slats(s, x0 + 1.36 + i * 2.43, 0.62, 2.2, tp - 0.95, 0.03, PALEW, 0.2)
    for i in range(4):
        for sg, x in ((1, x1 - 0.2), (-1, x0 + 0.2)):
            with m.at(x, 0, 2.02 if sg > 0 else -0.86, ry=math.pi / 2 * sg):
                board(m, i * 0.72, 0.4, 0, 0.71, tp - 0.44, 0.1, CEDAR)
    for k in range(4):
        m.box(x0 - 0.3, tp, -1.3 + k * 0.98, W + 0.6, 0.26, 0.965, Tone([0xc08a52, 0xb47e48, 0xc89460, 0xb98450][k], "wood", 0.42, turn=True), b=0.045)
    m.box(x0 - 0.34, tp - 0.2, 2.52, W + 0.68, 0.36, 0.12, POSTH, b=0.03)
    for px in (x0 + 0.1, x1 - 0.48):
        m.box(px, 0.12, -1.5, 0.38, 8.3, 0.38, POST, b=0.04)
        m.box(px - 0.06, 0.12, -1.56, 0.5, 0.5, 0.5, FOOTS, b=0.05)
        m.box(px, tp + 0.26, 2.02, 0.34, 3.75, 0.34, POST, b=0.04)
        m.rod([(px + 0.17, tp + 2.4, 2.15), (px + 0.17, tp + 3.9, 0.8)], 0.09, POST, seg=4)
    m.box(x0 + 0.1, 7.5, -1.42, W - 0.2, 0.26, 0.24, POSTH, b=0.03)
    m.box(x0 - 0.2, 6.72, 2.06, W + 0.4, 0.28, 0.26, POSTH, b=0.03)
    for i in range(12):
        m.box(x0 + 0.3 + i * 0.84, 6.98, 1.9, 0.14, 0.16, 1.4, CEDAR, b=0.02)
    lean_roof(s, x0 - 0.9, x1 + 0.9, 3.6, -2.4, 7.1, 8.95, 0.35)
    noren(m, 0, 6.68, W - 1.3, 1.15, 2.4, 8)
    # What it sells. (The company's own packets are drawn by the game: heroes.ts.)
    t = tp + 0.26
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
    pricecard(m, 0.4, t + 0.78, 2.32)
    pricecard(m, 2.55, t + 0.78, 2.32)
    kanban(s, 0, 8.85, -0.55, 7.4, 2.0, roof=False, legs=0.7)
    deck_up(s, 0, -1.6, 9.8, 1.3, 11.2, 8.2)
    for i, x in enumerate((-5.55, 5.55)):
        with m.at(x, 6.95, 2.95):
            with m.into(f"sway{i + 1}"):
                glow(s, 0, 0, 0, 0.36, 1.0)
            m.light(0, -0.5, 0.2, 380, 0.25)
            m.mark(f"lamp{i}", 0, -0.5, 0)
    for x in (-2.6, 0.0, 2.6):
        lit(s, x, 7.1, 0.6, 0.24, 0.6, 260)
    # Beside it: sacks of rice, a small tree in a tub, crates, the bicycle.
    sack(m, x1 + 1.25, 1.35)
    sack(m, x1 + 2.3, 0.7, 0.9, c=0xbfa67c)
    crate(m, x1 + 1.0, 0.12, -1.7, 1.8, 1.1, 1.6)
    crate(m, x1 + 1.15, 1.22, -1.6, 1.5, 0.95, 1.4)
    fruit(m, x1 + 1.25, 1.95, -1.5, 1.3, 1.2, (0x6fae3a, 0x86bd4a), 0.2)
    tub(s, x1 + 1.9, 3.2, 2.6, PINK_)
    bicycle(m, x0 - 6.6, 1.7, 0.12)
    m.mark("goodsb", x0 - 7.35, 3.4, 1.3, w=0.7, h=0.85, d=0.7)
    m.mark("goodsc", x0 - 6.6, 3.4, 1.25, w=0.7, h=0.85, d=0.7)


# ---------- 2: the town-house shop, with its van ----------

def shop(m):
    s = site(m)
    W, D = 14.0, 8.4
    x0, x1, z1 = -W / 2, W / 2, 2.0
    z0 = z1 - D
    g = 0.42
    footing(m, x0, x1, z0, z1, g)
    shows = [(x0 + 0.95, -2.15), (2.15, x1 - 0.95)]
    shell(m, x0, x1, z0, z1, g, 5.75, [rect(-1.4, g + 0.02, 1.4, 4.9)] + [rect(a, 1.5, b, 4.75) for a, b in shows])
    frame(m, x0, x1, z0, z1, g, 5.75, xs=(x0, x0 + 0.8, -2.0, -1.52, 1.52, 2.0, x1 - 0.8, x1), mid=2.4)
    zi = z1 - 0.35
    room(m, x0 + 0.36, x1 - 0.36, g, 5.6, zi, 4.4, 3, 520)
    shelves(m, x0 + 0.6, -1.0, g, zi - 4.3)
    shelves(m, 1.0, x1 - 0.6, g, zi - 4.3)
    m.box(-2.2, g, zi - 2.7, 4.4, 1.3, 0.8, CEDAR, b=0.04)
    m.box(-2.35, g + 1.3, zi - 2.8, 4.7, 0.12, 1.0, PALEH, b=0.03)
    n = 0
    for a, b in shows:
        w = b - a
        m.box(a + 0.02, 1.32, zi - 1.6, w - 0.04, 0.14, 1.6, PALEH, b=0.03)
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
            m.bulb(lx, 4.5, zi - 0.5, 0.09, 130)
        with m.at(0, 0, z1):
            H2.pane(m, a, 1.5, w, 3.25, -0.24)
            for q in range(5):
                m.cbox(a + w * q / 4, 1.5, -0.14, 0.12, 3.25, 0.16, POST, b=0.02)
            m.cbox((a + b) / 2, 3.95, -0.14, w, 0.1, 0.14, POSTH, b=0.02)
            for q in range(int(w / 0.22)):  # a close lattice over the upper panes
                m.box(a + 0.1 + q * 0.22, 4.0, -0.12, 0.07, 0.72, 0.07, POST, n=0)
            m.box(a - 0.14, 1.3, -0.3, w + 0.28, 0.2, 0.5, PALEH, b=0.04)
            slats(s, (a + b) / 2, 0.52, w - 0.1, 0.72, 0.06, CEDAR, 0.18)
    with m.at(0, 0, z1):
        m.slab(rect(-1.4, g + 0.02, 1.4, 4.9), -0.33, 0.2, POST, b=0.02, r=0.0, n=1, back=False, holes=[rect(-1.18, g + 0.03, 1.18, 4.08), rect(-1.18, 4.22, 1.18, 4.75)])
        m.box(-1.18, 4.22, -0.26, 2.36, 0.53, 0.03, PAPER, b=0.003)
        for q in range(1, 8):
            m.box(-1.18 + q * 0.295 - 0.025, 4.22, -0.24, 0.05, 0.53, 0.07, POST, n=0)
    noren(m, 0, 4.78, 2.9, 1.25, z1 + 0.42)
    with m.at(-1.16, g + 0.05, z1 - 0.3):
        with m.into("door"):
            leaf_door(m, 2.32, 3.98)
    m.box(-2.0, 0, z1 + 0.3, 4.0, 0.24, 1.35, FOOTS, b=0.06)
    # The eave over the front, with the board standing on it; upstairs, paper windows.
    skirt(s, x0, x1, z0, z1, 4.95, 0.85, 1.55, "frl")
    kanban(s, 0, 5.85, z1 + 0.42, 9.6, 1.7, roof=False)
    m.box(x0 + 0.1, 5.7, z0 + 0.1, W - 0.2, 5.0, D - 0.2, PWALL, n=0, cut=3, skip="yY")
    frame(m, x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, 5.7, 10.7, n=6, mid=7.7)
    with m.at(0, 0, z1 - 0.1):
        for x in (-4.45, 0, 4.45):
            screen(s, x, 7.95, 3.6 if x else 3.4, 2.2, 0.06, 6, 4)
    for i, (at, L) in enumerate(around(m, x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1)):
        if i in (1, 3):
            with at:
                for x in (2.05, 6.15):
                    screen(s, x, 7.95, 1.9, 2.0, 0.06)
        elif i == 2:
            with at:
                for x in (2.4, 6.9, 11.4):
                    slats(s, x, 7.9, 2.2, 1.8)
    for i, (at, L) in enumerate(around(m, x0, z0, x1, z1)):
        if i in (1, 3):
            with at:
                screen(s, D - 2.5, 2.3, 2.2, 1.7, 0.06, 4, 4)
    wroof(s, x0, x1, z0, z1, 10.65, 3.4, 1.15, 0.66, 0.55)
    deck_up(s, 0, -2.2, 8.0, 3.2, 14.5, 12.6)
    for i, x in enumerate((-5.9, -2.1, 2.1, 5.9)):
        lit(s, x, 4.72, z1 + 1.15, 0.29, 0.8, 170, i if i in (1, 2) else None)
    # In front: a standing lamp, crates of fruit, a tree in a tub, a bench, the van.
    with m.at(x0 - 2.4, 0, z1 + 3.4):
        lamp.build(m)
    for i, cs in enumerate(((0x7dbb3c, 0x8cc84e, 0x6fae34), (0xd8402c, 0xe45a34, 0xc9352a))):
        with m.at(x1 - 3.5 + i * 2.05, 0.5, z1 + 2.0, rx=0.2):
            crate(m, -0.92, 0, -0.7, 1.84, 0.62, 1.4)
            fruit(m, -0.82, 0.42, -0.6, 1.64, 1.2, cs, 0.2)
        crate(m, x1 - 4.35 + i * 2.05, 0, z1 + 1.35, 1.7, 0.5, 1.25, Tone(0x8f6a48, "wood", 0.65))
        pricecard(m, x1 - 3.5 + i * 2.05, 1.16, z1 + 2.72, 0.5, 0.36)
    tub(s, -2.5, z1 + 1.45, 2.4)
    m.box(-6.4, 0.5, z1 + 0.75, 2.8, 0.14, 0.75, RED, b=0.03)
    for x in (-6.1, -4.0):
        m.box(x, 0, z1 + 0.85, 0.16, 0.5, 0.55, POST, b=0.02)
    H2._van(m, x1 + 3.4, z1 - 3.4, -math.pi / 2, 1.05)


# ---------- 3: the three-floor store ----------

def store(m):
    s = site(m)
    W, D, G, FH = ST.W, ST.D, ST.G0, ST.FH
    x0, x1, z0, z1, tp = ST.X0, ST.X1, ST.Z0, ST.Z1, ST.TOP
    footing(m, x0, x1, z0, z1, G)
    shows = [x0 + 0.95, x0 + 4.75, x1 - 8.25, x1 - 4.45]
    sw, a0, a1 = 3.5, G + 0.75, G + 3.95
    shell(m, x0, x1, z0, z1, G, 5.6, [rect(x, a0, x + sw, a1) for x in shows] + [rect(-1.85, G + 0.02, 1.85, G + 4.1)])
    frame(m, x0, x1, z0, z1, G, 5.6, xs=(x0, x0 + 0.78, x0 + 4.6, -2.2, 2.2, x1 - 4.6, x1 - 0.78, x1), k=4, n=8, mid=2.3)
    zi = z1 - 0.35
    room(m, x0 + 0.4, x1 - 0.4, G, 5.4, zi, 4.8, 7, 420)
    shelves(m, x0 + 0.7, -2.4, G, zi - 4.7)
    shelves(m, 2.4, x1 - 0.7, G, zi - 4.7)
    m.cbox(0, G + 0.05, zi - 3.0, 3.2, 1.25, 0.85, CEDAR, b=0.05)
    m.cbox(0, G + 1.3, zi - 3.0, 3.4, 0.12, 1.0, PALEH, b=0.03)
    for i, x in enumerate(shows):
        m.box(x + 0.05, G + 0.05, zi - 1.45, sw - 0.1, 0.62, 1.4, PALEH, b=0.04)
        if i % 2 == 0:
            for q in range(3):  # tall jars and folded cloth
                jar(m, x + 0.65 + q * 1.1, G + 0.7, zi - 0.8, 0.36, 1.0 + 0.4 * (q % 2), (0x2f66c0, 0xd8503e, 0xf0b42e)[(q + i) % 3])
        else:
            for q in range(3):
                for j in range(3):
                    m.cbox(x + 0.65 + q * 1.1, G + 0.7 + j * 0.24, zi - 0.8, 0.9, 0.22, 0.7, Tone([0xe8577a, 0x2f66c0, 0xf4c23a, 0x1f9a8c, 0xf7a8c2][(q * 2 + j + i) % 5], "canvas", 0.9), b=0.06)
        with m.at(0, 0, z1):
            H2.pane(m, x, a0, sw, a1 - a0, -0.24)
            for q in range(5):
                m.cbox(x + sw * q / 4, a0, -0.14, 0.12, a1 - a0, 0.16, POST, b=0.02)
            for q in range(15):
                m.box(x + 0.1 + q * 0.23, a1 - 0.8, -0.12, 0.07, 0.78, 0.07, POST, n=0)
            m.cbox(x + sw / 2, a1 - 0.86, -0.14, sw, 0.1, 0.14, POSTH, b=0.02)
            m.box(x - 0.12, a0 - 0.2, -0.3, sw + 0.24, 0.2, 0.5, PALEH, b=0.04)
            slats(s, x + sw / 2, G + 0.1, sw - 0.2, 0.42, 0.05, CEDAR, 0.18)
    m.box(-3.3, 0, z1 + 0.3, 6.6, 0.25, 2.15, FOOTS, b=0.05)
    m.box(-3.0, 0.22, z1 + 0.3, 6.0, 0.26, 1.55, FOOTS, b=0.05)
    with m.at(0, 0, z1):
        m.slab(rect(-1.85, G + 0.02, 1.85, G + 4.1), -0.33, 0.2, POST, b=0.02, r=0.0, n=1, back=False, holes=[rect(-1.6, G + 0.03, 1.6, G + 3.2), rect(-1.6, G + 3.36, 1.6, G + 3.95)])
        m.box(-1.6, G + 3.36, -0.26, 3.2, 0.59, 0.03, PAPER, b=0.003)
        for q in range(1, 12):
            m.box(-1.6 + q * 0.267 - 0.025, G + 3.36, -0.24, 0.05, 0.59, 0.07, POST, n=0)
    for sg, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(sg * 1.58, G + 0.05, z1 - 0.42):
            with m.into(nm):
                leaf_door(m, 1.55, 3.12, -sg)
    noren(m, 0, G + 4.0, 3.7, 1.15, z1 + 0.45, 5)
    m.mark("lamp0", 0, 4.4, z1 + 1.1)
    # Two floors above, each under its own eave, with a gallery along the first.
    skirt(s, x0, x1, z0, z1, 4.75, 0.9, 1.7, "frl")
    y2, y3 = 5.6, 10.1
    for i, (y, yt, q) in enumerate(((y2, y3, 0.35), (y3, tp + 0.1, 0.7))):
        a, b, c, d = x0 + q, x1 - q, z0 + q, z1 - q
        m.box(a, y - 0.1, c, b - a, yt - y + 0.1, d - c, PWALL, n=0, cut=3, skip="yY")
        frame(m, a, b, c, d, y - 0.1, yt, n=7, k=4)
        for k, (at, L) in enumerate(around(m, a, c, b, d)):
            nb = 7 if k in (0, 2) else 4
            with at:
                for j in range(nb):
                    if k == 2:
                        if j % 2:
                            slats(s, (j + 0.5) * L / nb, y + 1.3, L / nb - 0.7, 2.0)
                    else:
                        screen(s, (j + 0.5) * L / nb, y + 0.85, L / nb - 0.5, 2.5, 0.05, 5, 5)
        if i == 0:
            skirt(s, a, b, c, d, y3 - 0.6, 0.8, 1.35, "frl")
    zg = z1 - 0.35
    m.box(x0 - 0.2, 5.75, zg, W + 0.4, 0.16, 1.15, PALEH, b=0.03)
    for y in (6.35, 6.85):
        m.box(x0 - 0.2, y, zg + 1.02, W + 0.4, 0.1, 0.12, RED if y > 6.5 else POSTH, b=0.02)
    for i in range(29):
        m.box(x0 - 0.18 + i * (W + 0.24) / 28, 5.9, zg + 1.04, 0.1 if i % 4 else 0.18, 1.05 if i % 4 else 1.2, 0.1, POST, b=0.02)
    wroof(s, x0 + 0.7, x1 - 0.7, z0 + 0.7, z1 - 0.7, tp + 0.05, 4.4, 1.75, 0.66, 0.75)
    kanban(s, 0, 15.54, z1 + 0.58, 7.2, 1.62, legs=0.9)
    deck_up(s, 0, -3.75, 9.8, 3.2, 19.35, 17.4)
    for i, x in enumerate((-9.2, -5.9, -2.6, 2.6, 5.9, 9.2)):
        lit(s, x, 4.5, z1 + 1.35, 0.32, 0.9, 170, i if i in (2, 3) else None)
    for i, x in enumerate((-7.5, 7.5)):
        lit(s, x, 9.3, z1 + 0.75, 0.26, 0.7, 120)
    tub(s, -4.0, z1 + 2.3, 2.7)
    tub(s, 4.0, z1 + 2.3, 2.7, PINK_)
    for sg in (-1, 1):
        with m.at(sg * 12.2, 0, z1 + 2.8):
            lamp.build(m)
    m.box(6.2, 0.5, z1 + 1.0, 3.4, 0.14, 0.8, RED, b=0.03)
    for x in (6.5, 9.1):
        m.box(x, 0, z1 + 1.1, 0.16, 0.5, 0.6, POST, b=0.02)


# ---------- 4: the brewery works ----------

def factory(m):
    s = site(m)
    W, D, H = 27.0, 14.0, 8.6
    x0, x1, z1 = -W / 2, W / 2, 1.0
    z0 = z1 - D
    g, bays = 0.9, 8
    bw = W / bays
    with m.into("yard"):
        m.box(x0 - 5.6, 0, z0 - 1, W + 6.8, 0.12, D + 5.5, Tone(0xc9c1b0, "gravel", 0.95), b=0.03, cut=1.6)
    footing(m, x0, x1, z0, z1, g)
    ox = x1 - 9.2
    wide = bw - 1.34
    bx = [x0 + i * bw + 0.67 for i in range(bays)]
    shell(m, x0, x1, z0, z1, g, H, [rect(bx[1], g + 0.1, bx[1] + wide, 5.4)])
    # Dark boards below, white plaster above, posts between.
    for i, (at, L) in enumerate(around(m, x0, z0, x1, z1)):
        with at:
            q = 0.05
            k = 0
            while q < L - 0.1:
                w = min(0.52 + 0.08 * ((k * 7) % 3), L - 0.05 - q)
                if not (i == 0 and any(b - 0.1 < x0 + q + w / 2 < b + wide + 0.1 for b in bx[:3])):
                    m.box(q + 0.015, g + 0.2, 0, w - 0.03, 3.5, 0.08, CEDAR.but(c=[0x5c3524, 0x4e2d1f, 0x66402c][k % 3]), b=0.015)
                q += w
                k += 1
            m.box(0, g + 3.66, -0.02, L, 0.16, 0.2, POSTH, b=0.03)
    frame(m, x0, x1, z0, z1, g, H, n=bays, k=4)
    with m.at(0, 0, z1):
        for i, x in enumerate(bx):
            if i < 3:
                slats(s, x + wide / 2, 6.0, wide, 1.5)
                m.box(x - 0.16, 5.4, -0.1, wide + 0.32, 0.3, 0.5, POSTH, b=0.04)
                if i != 1:  # two board doors, one pair rolled open
                    for q in range(5):
                        m.box(x + q * wide / 5 + 0.01, g + 0.12, 0.03, wide / 5 - 0.02, 4.25, 0.12, Tone([0x7d5238, 0x6d462f][q % 2], "wood", 0.7), b=0.02)
                    for y in (1.6, 4.4):
                        m.box(x, y, 0.13, wide, 0.24, 0.07, IRON, b=0.02)
            else:
                screen(s, x + wide / 2, 5.2, wide, 2.4, 0.06, 4, 5)
    for i, (at, L) in enumerate(around(m, x0, z0, x1, z1)):
        if i:
            with at:
                nb = bays if i == 2 else 4
                for j in range(nb):
                    if i != 2 or j % 2 == 0:
                        screen(s, (j + 0.5) * L / nb, 5.2, L / nb - 1.0, 2.4, 0.06, 4, 5)
    room(m, bx[1] - 1.5, bx[1] + wide + 1.5, g, 5.8, z1 - 0.35, 5.0, 2, 1500)
    for i in range(3):
        m.cyl(bx[1] - 0.3 + i * 1.6, g, -3.4, 0.7, 1.9, PALEW, top=0.78, seg=18)
    # The dock and what waits on it.
    m.box(x0 - 0.15, 0.1, z1 + 0.14, 3 * bw + 0.1, 0.85, 2.05, FOOTS, b=0.05, cut=1.2)
    for q in range(3):
        m.box(x0 + 3 * bw - 0.05 + q * 0.42, 0.1, z1 + 0.3, 0.42, 0.85 - (q + 1) * 0.21, 1.5, FOOTS, b=0.03)
    n = 0
    for i in range(3):
        cx = x0 + 0.45 + i * 2.2
        crate(m, cx, 0.95, z1 + 0.5, 1.7, 1.15, 1.4, Tone(0x8f6a48, "wood", 0.65))
        if i < 2:
            m.mark(f"goods{n}", cx + 0.25, 1.75, z1 + 0.8, w=1.15, h=1.2, d=0.8)
            n += 1
    # The great roof, a raised vent along its ridge, two brick chimneys.
    wroof(s, x0, x1, z0, z1, H - 0.1, 4.6, 1.3, 0.78, 0.55, 1.3)
    zc = (z0 + z1) / 2
    with m.at(0, 0, zc):
        m.box(-7.0, 11.4, -1.3, 14.0, 3.0, 2.6, PWALL, n=0, cut=2, skip="yY")
        for ry in (0, math.pi):
            with m.at(0, 0, 0, ry=ry):
                with m.at(0, 0, 1.3):
                    for j in range(6):
                        slats(s, -5.83 + j * 2.33, 13.1, 1.9, 1.0)
        for x in np.linspace(-7, 7, 7):
            for z in (-1.3, 1.3):
                m.cbox(x, 11.4, z, 0.24, 3.0, 0.24, POST, b=0.02)
    wroof(s, -7.0, 7.0, zc - 1.3, zc + 1.3, 14.25, 1.5, 0.95, 0.85, 0.35)
    deck_up(s, -6.0, -1.6, 9.8, 3.2, 11.5, 9.2)
    for cx in (x1 - 5.2, x1 - 9.6):
        with m.at(cx, H, z0 + 2.55):
            m.cbox(0, 0, 0, 2.7, 3.2, 2.7, H2.BRICKH, b=0.05)
            m.cbox(0, 3.2, 0, 3.0, 0.3, 3.0, FOOTS, b=0.06)
            m.lathe(None, H2.BRICK, smooth=[(1.14, 3.4), (1.1, 5.0), (0.98, 8.5), (0.86, 12.0), (0.85, 12.6)], seg=30)
            for y, rr in ((3.5, 1.2), (6.6, 1.06), (9.6, 0.97)):
                m.lathe([(rr, y), (rr + 0.06, y + 0.05), (rr + 0.06, y + 0.3), (rr, y + 0.35)], IRON, r=0.03, seg=30)
            m.lathe([(0.86, 12.2), (1.02, 12.34), (1.08, 12.6), (1.08, 12.9), (0.74, 12.95), (0.7, 12.0), (0, 12.0)], FOOTS, r=0.04, seg=30)
    # Three great cedar vats with hoops of plaited bamboo, each under a small round roof.
    sx = x0 - 3
    for i, sz in enumerate((z0 + 2.2, z0 + 6.4, z0 + 10.6)):
        with m.at(sx, 0, sz):
            m.cyl(0, 0.1, 0, 1.98, 0.5, FOOTS, seg=34)
            k = 22
            for q in range(k):
                a, b = (q + 0.03) / k * TAU, (q + 0.97) / k * TAU
                m.sheet(lambda u, v, a=a, b=b: np.stack([np.cos(b + (a - b) * u) * (1.72 + 0.13 * v), 0.55 + 8.2 * v, np.sin(b + (a - b) * u) * (1.72 + 0.13 * v)], -1), 2, 2, Tone([0xb0794a, 0xa06a3e, 0xbd8856][q % 3], "wood", 0.7))
            m.cyl(0, 0.55, 0, 1.68, 8.1, POST, seg=20, b=0)
            for y in (1.2, 1.55, 3.6, 5.6, 7.6, 7.95):
                m.torus(0, y, 0, 1.75 + 0.13 * (y - 0.55) / 8.2, 0.085, Tone(0xd9c07a, "weave", 0.9), seg=34, tube=6)
            t = np.linspace(0, 1, 7)
            m.lathe(None, INK, smooth=[(2.5 - 2.35 * v, 9.0 + 2.3 * v ** 1.4) for v in t], seg=30, bump=lambda h, a: 0.03 * np.cos(a * 30))
            m.lathe([(0, 8.75), (2.42, 8.78), (2.5, 9.0)], CEDAR, r=0.01, n=1, seg=30)
            m.lathe([(0.2, 11.2), (0.3, 11.35), (0.2, 11.6), (0, 11.75)], RIDGE, r=0.03, seg=14)
            for lx in (0.62, 1.12):
                m.rod([(lx, 0.6, 2.05), (lx, 9.2, 2.05)], 0.045, PALEW, seg=6)
            for q in range(17):
                m.rod([(0.62, 0.9 + q * 0.5, 2.05), (1.12, 0.9 + q * 0.5, 2.05)], 0.03, PALEW, seg=5)
    # The office at the front, with the door and the board.
    oz = z1 + 4.4
    footing(m, ox, ox + 8.2, z1 + 0.2, oz, 0.44, 0.15)
    shell(m, ox, ox + 8.2, z1 + 0.1, oz, 0.44, 5.0, [rect(ox + 3.1, 0.46, ox + 5.1, 4.0)])
    frame(m, ox, ox + 8.2, z1 + 0.1, oz, 0.44, 5.0, xs=(ox, ox + 2.95, ox + 5.25, ox + 8.2), k=2)
    room(m, ox + 0.4, ox + 7.8, 0.44, 4.8, oz - 0.35, 3.0, 2, 420)
    with m.at(0, 0, oz):
        for a in (ox + 1.5, ox + 6.7):
            screen(s, a, 1.35, 2.3, 2.6, 0.06, 5, 5)
    for sg in (1, -1):
        with m.at(ox + 8.2 if sg > 0 else ox, 0, oz if sg > 0 else z1, ry=math.pi / 2 * sg):
            screen(s, 2.2, 1.35, 2.6, 2.6, 0.06, 5, 5)
    with m.at(ox + 3.28, 0.48, oz - 0.24):
        with m.into("door"):
            leaf_door(m, 1.64, 3.34)
    noren(m, ox + 4.1, 3.95, 2.3, 1.0, oz + 0.42)
    m.box(ox + 2.7, 0.1, oz + 0.12, 2.8, 0.22, 1.1, FOOTS, b=0.05)
    lean_roof(s, ox - 0.8, ox + 9.0, oz + 1.25, z1 + 0.1, 4.75, 6.6, 0.35)
    kanban(s, ox + 4.1, 6.1, z1 + 4.35, 7.4, 1.6, legs=0.9)
    for i, x in enumerate((ox + 0.5, ox + 7.7)):
        lit(s, x, 4.6, oz + 0.85, 0.3, 0.8, 190, i)
    with m.at(ox - 1.4, 0.1, z1 + 5.0):
        lamp.build(m)
    tub(s, ox + 1.5, oz + 0.95, 2.0, PINES, 0.1)
    tub(s, ox + 6.8, oz + 0.95, 2.0, PINK_, 0.1)


# ---------- 5: the tower of offices ----------

def tower(m):
    s = site(m)
    W, D = 15.0, 14.0
    x0, x1, z1 = -W / 2, W / 2, 3.0
    z0 = z1 - D
    zc = (z0 + z1) / 2
    g0, yy = 0.4, 6.6
    with m.into("yard"):
        m.box(x0 - 3.4, 0, z0 - 2, W + 6.8, g0, D + 6.6, FOOTS, b=0.06, cut=1.7)
        for q in range(2):
            m.box(-5.4, 0, z1 + 4.58, 10.8, g0 - (q + 1) * 0.13, 0.4 * (q + 1), FOOTS, b=0.03)
    # The hall: great posts, clear glass between them, mats and lamps inside.
    m.box(x0 + 0.3, g0, z0 + 0.3, W - 0.6, 0.06, D - 0.6, PALEH, b=0.01, skip="y")
    m.box(x0 + 0.2, yy - 0.16, z0 + 0.2, W - 0.4, 0.14, D - 0.4, PALEH, b=0.01)
    m.box(x0 + 1.2, g0, z0 + 1, W - 2.4, yy - g0 - 0.1, D - 6.4, WARM, b=0.03)
    zb = z0 + 1 + D - 6.4
    with m.at(0, 0, zb):
        for i in range(6):
            slats(s, -5.2 + i * 2.08, g0 + 0.4, 1.8, 4.9, 0.06, CEDAR, 0.2)
    m.cbox(0, g0, z1 - 3.7, 4.2, 1.3, 0.85, CEDAR, b=0.05)
    m.cbox(0, g0 + 1.3, z1 - 3.7, 4.5, 0.12, 1.15, PALEH, b=0.03)
    for i in range(5):
        x, y = -5.2 + i * 2.6, yy - 1.0 - (i % 2) * 0.5
        glow(s, x, y, z1 - 2.4, 0.36, 0.9)
        m.light(x, y - 0.6, z1 - 2.4, 620, 0.3)
    for k, (at, L) in enumerate(around(m, x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2)):
        with at:
            n = 6
            for i in range(n):
                if k == 0 and i in (2, 3):
                    m.box(L * i / n, g0 + 4.1, -0.03, L / n, yy - g0 - 4.1, 0.03, GLASS, b=0.004)
                    continue
                m.box(L * i / n, g0, -0.03, L / n, yy - g0, 0.03, GLASS, b=0.004)
                for q in range(1, 4):
                    m.box(L * (i + q / 4) / n - 0.03, g0, -0.05, 0.06, yy - g0, 0.1, POST, n=0)
                slats(s, L * (i + 0.5) / n, g0 + 0.1, L / n - 0.3, 0.8, 0.05, CEDAR, 0.2)
            for i in range(n + 1):
                if not (k == 0 and i == 3):
                    m.cbox(min(max(L * i / n, 0.2), L - 0.2), g0, 0.02, 0.42, yy - g0, 0.42, POST, b=0.04)
                    m.cbox(min(max(L * i / n, 0.2), L - 0.2), g0, 0.02, 0.62, 0.3, 0.62, FOOTS, b=0.05)
            m.box(0, g0 + 3.98, -0.1, L, 0.16, 0.24, POSTH, b=0.02)
    for sg, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(sg * 1.9, g0 + 0.05, z1 - 0.2):
            with m.into(nm):
                leaf_door(m, 1.87, 3.9, -sg)
    noren(m, 0, g0 + 4.55, 4.6, 0.95, z1 + 0.5, 6)
    lean_roof(s, -5.4, 5.4, z1 + 3.1, z1 + 0.05, 5.0, 6.35, 0.4)
    for q in (-1, 1):
        m.box(q * 4.7 - 0.16, g0, z1 + 2.5, 0.32, 4.75, 0.32, POST, b=0.04)
        m.cbox(q * 4.7, g0, z1 + 2.66, 0.56, 0.3, 0.56, FOOTS, b=0.05)
    m.box(-5.0, 4.86, z1 + 2.5, 10.0, 0.28, 0.3, POSTH, b=0.03)
    for i, x in enumerate((-3.4, 3.4)):
        lit(s, x, 4.8, z1 + 2.2, 0.36, 1.0, 340, i)
    m.box(x0 - 0.1, yy, z0 - 0.1, W + 0.2, 0.5, D + 0.2, POSTH, b=0.05)
    kanban(s, 0, 7.1, z1 + 0.95, 9.6, 1.9, legs=0.7)
    # Six tiers of two floors, each a little slimmer and under its own eave: paper screens and rooms by turns.
    y, tier, fh = 7.0, 6.45, 3.1
    for t in range(6):
        q = 0.36 * t
        a, b, c, d = x0 + q, x1 - q, z0 + q, z1 - q
        for k, (at, L) in enumerate(around(m, a, c, b, d)):
            n = 8
            with at:
                with m.into("panes"):
                    H3.glazing(m, (0, y, 0), (L, y, 0), (L, y + 2 * fh, 0), (0, y + 2 * fh, 0), n, 2, 0xf3d9a8, r0=t * 13 + k * 5)
                for f in range(2):
                    for j in range(n):
                        if t == 0 and f == 0 and k == 0 and 1 < j < 6:
                            continue  # (behind the board)
                        x, q4 = (j + 0.5) * L / n, (j + t + f * 2 + k) % 4
                        if q4 < 2:
                            screen(s, x, y + f * fh + 0.5, L / n - 0.3, 2.25, 0.06, 3, 4)
                        elif q4 == 2 or (j // 4 + t + f) % 2:  # plaster over a low wall of boards
                            m.box(x - L / n / 2, y + f * fh + 0.2, 0.0, L / n, fh - 0.2, 0.08, PWALL, n=0, skip="zyY")
                            m.box(x - L / n / 2, y + f * fh + 0.2, 0.06, L / n, 0.72, 0.07, CEDAR, n=0, skip="zy")
                    m.box(0, y + f * fh, -0.02, L, 0.26, 0.24, POSTH, b=0.03)
                    m.box(0, y + f * fh + 0.95, 0.2, L, 0.09, 0.09, PALEH, n=0) if f else None
                for j in range(n + 1):
                    m.box(min(max(L * j / n, 0.12), L - 0.12) - 0.12, y, -0.04, 0.24, 2 * fh + 0.25, 0.3, POST, b=0.03)
        y += 2 * fh
        m.box(a - 0.05, y, c - 0.05, b - a + 0.1, tier - 2 * fh, d - c + 0.1, POSTH, b=0.03)
        if t < 5:
            skirt(s, a, b, c, d, y - 0.55, 0.95, 1.55 - 0.05 * t)
        y += tier - 2 * fh
    q = 0.36 * 5
    wroof(s, x0 + q, x1 - q, z0 + q, z1 - q, y - 0.05, 4.4, 1.9, 0.9, 0.95, 1.5)
    deck_up(s, 0, zc, 9.8, 3.2, y + 4.8, y + 2.6)
    # In front: planters of pine, stone lanterns, benches, two parked cars.
    for px in (x0 - 1.6, x1 + 1.6):
        m.cbox(px, g0, z1 + 2.3, 2.2, 0.75, 1.4, POSTH, b=0.04)
        with m.at(px, g0 + 0.7, z1 + 2.3):
            cloudtree(s, PINES, 2.8, 1.0, k=7, size=0.22, lean=(0.4, 0.1), r=0.12)
    for x, z in ((x0 - 2, z0 + 4), (x1 + 2, z0 + 3), (x0 - 2, z0 + 10)):
        with m.at(x, g0, z, ry=x + z):
            m.cbox(0, 0, 0, 1.7, 0.1, 1.7, IRON, b=0.02)
            cloudtree(s, PINK_, 5.2, 2.1, k=8, size=0.34)
    with m.at(x1 + 1.8, g0, z1 - 2.6, ry=-math.pi / 2):
        props.bench(m, 3.2)
    for sg in (-1, 1):
        stone_lantern(m, sg * (W / 2 + 2.2), z1 + 3.9, 1.1, g0)
    with m.into("car"):
        H3.car(m, -12.8, z1 - 2.5, math.pi / 2, 0xf4b52e)
    with m.into("car2"):
        H3.car(m, x1 + 5.6, z1 - 2.5, math.pi / 2, 0xd8443a, traffic.saloon)


# ---------- 6: the garden estate ----------

F, P, DD = H4.F, H4.P, H4.D
MW, LW, WW, WZ = H4.MW, H4.LW, H4.WW, H4.WZ
X = MW / 2 + LW + WW


def hall(s, x0, x1, z0, z1, y, h, n, k, gallery=True):
    """One floor of the house: posts, paper all round, a gallery to walk on."""
    m = s.m
    m.box(x0, y, z0, x1 - x0, h, z1 - z0, PWALL, n=0, cut=3, skip="yY")
    frame(m, x0, x1, z0, z1, y, y + h, n=n, k=k, w=0.34)
    for i, (at, L) in enumerate(around(m, x0, z0, x1, z1)):
        c = n if i in (0, 2) else k
        with at:
            for j in range(c):
                if i == 2 and j % 2:
                    continue
                screen(s, (j + 0.5) * L / c, y + 0.4, L / c - 0.55, h - 1.5, 0.06, 4, 5)
            if gallery and i != 2:
                m.box(-1.0, y - 0.08, 0.02, L + 2.0, 0.16, 1.05, PALEH, b=0.03)
                m.box(-1.0, y + 0.85, 0.94, L + 2.0, 0.12, 0.12, RED, b=0.02)
                for j in range(int(L / 1.3) + 1):
                    m.box(j * L / int(L / 1.3) - 0.07, y + 0.05, 0.93, 0.14, 0.95, 0.14, POST, n=0)


def house(m, s):
    footing(m, -X - 0.2, X + 0.2, -DD - 0.2, 0.2, P, 0.2)
    for sg in (-1, 1):
        a = MW / 2 + LW if sg > 0 else -X
        footing(m, a, a + WW, -1.0, WZ + 0.2, P, 0.2)
    m.box(-13.2, 0, 0.3, 26.4, P, 6.3, FOOTS, b=0.08, cut=2.2)
    m.box(-13.35, P - 0.2, 0.3, 26.7, 0.2, 6.45, PALEH, b=0.05)
    for i in range(6):
        m.box(-9.4, 0, 6.6, 18.8, P - (i + 1) * P / 6.6, 0.75 + i * 0.75, FOOTS, b=0.045)
    for sg in (-1, 1):
        m.box(sg * 10.4 - 0.9, 0, 6.4, 1.8, P + 0.35, 5.6, FOOTS, b=0.06)
        stone_lantern(m, sg * 10.4, 11.0, 1.15, P + 0.35)
        # The wings: two floors, the upper one set back, each under its own roof.
        a = MW / 2 + LW if sg > 0 else -X
        hall(s, a, a + WW, -DD + 0.6, WZ - 1.0, P, F - 0.6, 5, 6)
        skirt(s, a, a + WW, -DD + 0.6, WZ - 1.0, P + F - 1.0, 1.05, 1.9, sides="frl")
        hall(s, a + 1, a + WW - 1, -DD + 1.6, WZ - 2.0, P + F, F - 1.4, 4, 5)
        wroof(s, a + 1, a + WW - 1, -DD + 1.6, WZ - 2.0, P + 2 * F - 1.5, 5.2, 2.0, 0.34, 0.95, 1.4)
        # The covered way to the middle, open to the garden, with a roof garden's worth of tiles over it.
        l0 = MW / 2 if sg > 0 else -MW / 2 - LW
        m.box(l0, P, -9.0, LW, 4.6, 5.4, PWALL, n=0, cut=3, skip="yY")
        with m.at(0, 0, -3.6):
            for j in range(3):
                screen(s, l0 + (j + 0.5) * LW / 3, P + 0.4, LW / 3 - 0.5, 3.6, 0.06, 4, 5)
            for j in range(4):
                m.cbox(l0 + j * LW / 3, P, 0.04, 0.3, 4.6, 0.3, POST, b=0.03)
        for j in range(4):
            m.box(l0 + 0.3 + j * (LW - 0.9) / 3, P, -1.3, 0.3, 4.3, 0.3, POST, b=0.03)
        with s.at(l0 + LW / 2, 0, -5.4):
            top(s, LW + 0.2, 8.6, P + 4.4, 2.4, over=0.1, ridge=1.0, lift=0.0, pw=1.25)
    # The middle: a high hall, a floor above it, and a lookout on top.
    m.box(-4.0, P, -7.0, 8.0, 0.05, 6.7, MATS, b=0.01)
    m.box(-4.0, P, -7.1, 8.0, 6.0, 0.1, WARM, b=0.01)
    for q in (-1, 1):
        m.box(q * 4.0 - 0.05, P, -7.0, 0.1, 6.0, 6.7, WARM, b=0.01)
    m.box(-4.0, P + 5.9, -7.0, 8.0, 0.1, 6.7, PALEH, b=0.01)
    m.bulb(0, P + 4.4, -2.6, 0.3, 1800)
    shell(m, -MW / 2, MW / 2, -DD, 0, P, P + F, [rect(-1.7, P + 0.01, 1.7, P + 5.4)])
    frame(m, -MW / 2, MW / 2, -DD, 0, P, P + F, xs=(-12, -8.6, -5.2, -1.95, 1.95, 5.2, 8.6, 12), k=5, n=8, w=0.36)
    for q in (-1, 1):
        for c in (3.6, 6.9, 10.3):
            screen(s, q * c, P + 0.4, 2.7, 4.5, 0.06, 5, 6)
    for i, (at, L) in enumerate(around(m, -MW / 2, -DD, MW / 2, 0)):
        if i in (1, 3):
            with at:
                for c in (1.5, 13.5):
                    screen(s, c, P + 0.4, 2.2, 4.5, 0.06, 4, 6)
    skirt(s, -MW / 2, MW / 2, -DD, 0, P + F - 0.5, 1.1, 1.9)
    hall(s, -MW / 2 + 1, MW / 2 - 1, -DD + 1, -1, P + F + 0.4, F - 0.9, 8, 5)
    wroof(s, -MW / 2 + 1, MW / 2 - 1, -DD + 1, -1, P + 2 * F - 0.6, 6.0, 2.4, 0.6, 1.15, 1.45)
    zc = -DD / 2
    with m.at(0, 0, zc):
        for i, (at, L) in enumerate(around(m, -4.6, -3.0, 4.6, 3.0)):
            with at:
                m.box(0, 18.0, -0.2, L, 6.4, 0.2, PWALL, n=0, cut=2)
                c = 5 if i in (0, 2) else 3
                for j in range(c):
                    screen(s, (j + 0.5) * L / c, 21.3, L / c - 0.45, 2.3, 0.06, 4, 4)
                for j in range(c + 1):
                    m.cbox(min(max(j * L / c, 0.12), L - 0.12), 18.0, 0.03, 0.3, 6.4, 0.3, POST, b=0.03)
                for y in (18.9, 20.8, 24.1):
                    m.box(0, y, -0.02, L, 0.26, 0.2, POSTH, b=0.02)
    wroof(s, -4.6, 4.6, zc - 3.0, zc + 3.0, 24.2, 4.4, 1.9, 0.5, 0.9, 1.5)
    deck_up(s, -7.6, -3.1, 8.8, 3.0, 17.6, 14.8)
    # The great door.
    m.slab(rect(-2.4, P, 2.4, P + 5.75), -0.02, 0.24, POST, b=0.05, r=0.02, n=1, back=False, holes=[rect(-1.7, P + 0.005, 1.7, P + 5.4)])
    m.slab(rect(-1.7, P, 1.7, P + 5.4), -0.33, 0.2, CEDAR, b=0.03, r=0.0, n=1, back=False, holes=[rect(-1.58, P + 0.01, 1.58, P + 4.25), rect(-1.58, P + 4.42, 1.58, P + 5.28)])
    m.box(-1.6, P + 4.4, -0.3, 3.2, 0.9, 0.03, PAPER, b=0.004)
    for q in range(1, 12):
        m.box(-1.6 + q * 0.267 - 0.03, P + 4.4, -0.27, 0.06, 0.9, 0.08, POST, n=0)
    for sg, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(sg * 1.57, P + 0.04, -0.3):
            with m.into(nm):
                leaf_door(m, 1.54, 4.18, -sg)
    noren(m, 0, P + 5.2, 3.5, 1.2, 0.55, 5)
    # The porch: tall posts, a beam with the board, and one wide bowed gable over it.
    pz, ch = 4.6, F * 2 - 0.9
    dz = pz + 1.2
    for x in (-7.9, -3.4, 3.4, 7.9):
        for z in (pz,) if abs(x) < 5 else (pz, 1.2):
            m.cbox(x, P, z, 0.78, ch, 0.78, POST, b=0.06)
            m.cbox(x, P, z, 1.2, 0.5, 1.2, FOOTS, b=0.07)
            for y in (P + 1.1, P + ch - 1.2):
                m.cbox(x, y, z, 0.86, 0.22, 0.86, BRASS, b=0.03)
    for y, h, w in ((P + 6.2, 0.5, 0.4), (P + ch - 1.0, 0.6, 0.5)):
        m.box(-8.3, y, pz - w / 2, 16.6, h, w, POSTH, b=0.04)
    for j in range(15):
        m.box(-7.6 + j * 1.06, P + 6.7, pz - 0.08, 0.16, ch - 7.7, 0.16, CEDAR, b=0.02)
    m.box(-8.8, P + ch - 0.1, dz - 0.34, 17.6, 1.16, 0.4, POSTH, b=0.06)
    m.mark("sign", 0, P + ch + 0.04, dz + 0.16, w=11.5, h=0.92)
    m.box(-5.9, P + ch - 0.02, dz - 0.0, 11.8, 1.04, 0.1, BRASS, b=0.03)
    m.box(-5.77, P + ch + 0.02, dz + 0.04, 11.54, 0.96, 0.12, FACE, b=0.02)
    for x in (-7.9, -6.6, 6.6, 7.9):
        m.cbox(x, P + ch + 0.2, dz + 0.1, 0.5, 0.5, 0.12, BRASS, b=0.05)
    gy = P + ch + 1.25
    bow = lambda u: gy + 3.2 * np.maximum(0, np.cos((u * 2 - 1) * math.pi / 2)) ** 1.5 + 0.8 * np.abs(u * 2 - 1) ** 4
    f = lambda u, v: np.stack([(u * 2 - 1) * 10.2, bow(u), -2.0 + (dz + 1.3 + 2.0) * (1 - v)], -1)
    n = 30 if s.q == 0 else 14
    s.sheet(f, n, 3, INK)
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.34, 0]), n, 3, CEDAR)
    s.sheet(lambda u, v: np.stack([(u * 2 - 1) * 10.2, bow(u) - 0.62 * (1 - v), 0 * u + dz + 1.32], -1), n, 1, PALEW)
    s.sheet(lambda u, v: np.stack([(u * 2 - 1) * 8.7, gy - 0.1 + (bow(u * 0.853 + 0.0735) - 0.3 - gy + 0.1) * v, 0 * u + dz - 0.1], -1), n, 2, PWALL)
    for e in (0.0, 1.0):  # (its two cut sides)
        s.sheet(lambda u, v, e=e: f(0 * u + e, u if e else 1 - u) - np.stack([0 * u, 0.34 * (1 - v), 0 * u], -1), 3, 1, PALEW)
    for q in range(1, 48 if s.q == 0 else 1):
        s.rod(f(np.full(2, q / 48), np.array([0.0, 1.0])) + (0, 0.03, 0), 0.07, INK, seg=4, caps=False)
        p = f(np.array([q / 48]), np.array([0.0]))[0]
        m.ball(p[0], p[1] - 0.04, p[2] + 0.04, 0.13, RIDGE, sz=0.45, seg=8, rings=5)
    s.rod([(0, float(bow(np.array([0.5]))[0]) + 0.16, dz + 1.5), (0, float(bow(np.array([0.5]))[0]) + 0.16, -2.0)], 0.26, RIDGE, seg=8)
    with m.at(0, gy + 1.45, dz - 0.05, rx=math.pi / 2):
        m.lathe([(0, 0.16), (0.8, 0.16), (0.86, 0.22), (1.05, 0.22), (1.1, 0.08), (1.1, 0)], BRASS, r=0.03, seg=36)
        for q in range(5):  # five petals
            a = q / 5 * TAU
            m.ball(math.cos(a) * 0.42, 0.2, math.sin(a) * 0.42, 0.3, Tone(0xf7a8c2, "clean", 0.5), sy=0.3, seg=12, rings=8)
    for i, x in enumerate((-5.65, 0, 5.65)):
        with m.at(x, P + 6.1 if x else P + ch - 1.1, 2.9 if not x else pz):
            if x:
                glow(s, 0, 0, 0, 0.62, 1.7)
            else:
                with m.into("sway"):
                    glow(s, 0, 0, 0, 0.8, 2.2)
            m.light(0, -1.2, 0.5, 1500, 0.4)
            m.mark(f"lamp{i}", 0, -1.0, 0)
    for sg in (-1, 1):
        for x in (3.6, 7.6, 11.4, 23.6, 30.4):
            m.light(sg * x, P + 0.35 if x < 13 else 0.5, 0.9 if x < 13 else WZ + 0.9, 330, 0.12)


def gate(m, s):
    gz = 46.0
    with m.into("gates"):
        for sg in (-1, 1):
            a = 6.0 if sg > 0 else -34.5
            m.box(a, 0, gz - 0.42, 28.5, 0.7, 0.84, FOOTS, b=0.06, cut=1.4)
            m.box(a, 0.7, gz - 0.3, 28.5, 1.9, 0.6, PWALL, b=0.02, cut=3)
            for i in range(12):
                m.box(a + 0.1 + i * 2.55, 0.7, gz - 0.34, 0.22, 1.9, 0.68, POST, b=0.02)
            with s.at(a + 14.25, 0, gz):
                top(s, 28.5, 0.6, 2.55, 0.6, over=0.5, ridge=0.985, lift=0.1)
            for z in (gz - 1.3, gz + 1.3):
                m.box(sg * 5.0 - 0.36, 0, z - 0.36, 0.72, 5.4, 0.72, POST, b=0.05)
                m.cbox(sg * 5.0, 0, z, 1.1, 0.4, 1.1, FOOTS, b=0.06)
            with m.at(sg * 4.6, 0.15, gz, ry=(1.15 if sg > 0 else -1.15) + (math.pi if sg > 0 else 0)):  # a leaf of the gate, open
                for i in range(6):
                    m.box(i * 0.68, 0, -0.08, 0.66, 4.4, 0.16, CEDAR, b=0.03)
                for y in (0.6, 2.2, 3.8):
                    m.box(0, y, -0.12, 4.08, 0.28, 0.24, POSTH, b=0.02)
                    for i in range(6):
                        m.ball(0.34 + i * 0.68, y + 0.14, 0.13, 0.1, BRASS, sz=0.5, seg=10, rings=6)
        for z in (gz - 1.3, gz + 1.3):
            m.box(-6.2, 4.9, z - 0.3, 12.4, 0.6, 0.6, POSTH, b=0.05)
        for x in (-5, 0, 5):
            m.box(x - 0.2, 5.2, gz - 1.9, 0.4, 0.4, 3.8, POST, b=0.03)
        with s.at(0, 0, gz):
            top(s, 10.6, 2.8, 5.6, 2.3, over=1.3, ridge=0.8, lift=0.6)
        for q in (-3.4, 3.4):
            glow(s, q, 4.85, gz + 1.3, 0.42, 1.2)


def mansion(m):
    s = site(m)
    m.tiny = 0.31
    house(m, s)
    # The grounds are the usual ones; what is carved, clipped or gilded there becomes stone, pine and cedar.
    keep = {k: getattr(H4, k) for k in ("statue", "cone", "M", "MB", "GOLD", "IRON", "pine")}
    try:
        H4.statue = lambda m_, x, y, z, k=1.0, arm=1: stone_lantern(m_, x, z, 1.5 * k, y)
        H4.M = H4.MB = FOOTS.but(c=0xbdbab0)
        H4.GOLD = BRASS

        def small(m_, x, z, h=2.5, r=0.9):
            with m_.at(x, 0, z):
                cloudtree(s, PINES, 3.0, 1.1, k=6, size=0.31, dense=0.55, lean=(0.3, 0.1), r=0.13)
        H4.cone = small

        def blossom(m_, q):
            cloudtree(s, PINK_, 7.4, 3.2, k=8, size=0.6, dense=0.55)
        H4.pine = blossom
        H4.grounds(m)
    finally:
        for k, v in keep.items():
            setattr(H4, k, v)
    m.nodes.pop("gates", None)
    gate(m, s)
    m.mark("door", 0, 0, 12.4)


# ---------- 7: the tower of eaves ----------

def spire(m):
    s = site(m)
    W7, H = H3.W7, H3.H
    g0, lob = 0.45, 8.4
    x0, x1, z0, z1 = -W7 / 2, W7 / 2, -W7 / 2, W7 / 2
    e, yy = 1.1, g0 + lob
    with m.into("yard"):
        m.box(-17, 0, -15, 34, g0, 34, FOOTS, b=0.06, cut=2.0)
    # The hall, three storeys of glass between great posts.
    m.box(x0 + 0.4, g0, z0 + 0.4, W7 - 0.8, 0.06, W7 - 0.8, PALEH, b=0.01, skip="y")
    m.box(x0 + 0.3, yy - 0.2, z0 + 0.3, W7 - 0.6, 0.2, W7 - 0.6, PALEH, b=0.01)
    m.box(-6, g0, z0 + 3, 12, lob - 0.1, 9, WARM, b=0.04)
    with m.at(0, 0, z0 + 12.02):
        for i in range(5):
            slats(s, -4.8 + i * 2.4, g0 + 0.5, 2.0, 6.6, 0.06, CEDAR, 0.22)
    m.cbox(0, g0, z1 - 5.6, 7.2, 1.4, 0.95, CEDAR, b=0.06)
    m.cbox(0, g0 + 1.4, z1 - 5.6, 7.6, 0.14, 1.35, PALEH, b=0.04)
    for q in (-1, 1):
        with m.at(q * 6.6, g0, z1 - 4.0):
            cloudtree(s, PINK_, 4.6, 1.7, k=7, size=0.3)
    for i in range(7):
        x, y = -6.6 + i * 2.2, yy - 1.4 - abs(i - 3) * 0.5
        glow(s, x, y, z1 - 3.0, 0.42, 1.1)
        m.light(x, y - 0.7, z1 - 3.0, 900, 0.3)
    for k, (at, L) in enumerate(around(m, x0 + e, z0 + e, x1 - e, z1 - e)):
        with at:
            n = 8
            for i in range(n):
                if k == 0 and i in (3, 4):
                    m.box(L * i / n, g0 + 4.6, -0.03, L / n, lob - 4.6, 0.03, GLASS, b=0.004)
                    continue
                m.box(L * i / n, g0, -0.03, L / n, lob, 0.03, GLASS, b=0.004)
                for q in range(1, 4):
                    m.box(L * (i + q / 4) / n - 0.03, g0, -0.06, 0.07, lob, 0.12, POST, n=0)
                slats(s, L * (i + 0.5) / n, g0 + 0.1, L / n - 0.36, 0.9, 0.05, CEDAR, 0.22)
            for y in (g0 + 4.5, g0 + 6.5):
                m.box(0, y, -0.1, L, 0.18, 0.26, POSTH, b=0.02)
    for i in range(9):  # the posts that carry it, outside the glass
        for q in (-1, 1):
            u = -1 + i / 4
            if abs(u) > 0.2 or q < 0:
                m.cbox(u * (W7 / 2 - 0.4), g0, q * (W7 / 2 - 0.4), 0.72, lob, 0.72, POST, b=0.06)
                m.cbox(u * (W7 / 2 - 0.4), g0, q * (W7 / 2 - 0.4), 1.1, 0.4, 1.1, FOOTS, b=0.06)
            if 0 < i < 8:
                m.cbox(q * (W7 / 2 - 0.4), g0, u * (W7 / 2 - 0.4), 0.72, lob, 0.72, POST, b=0.06)
                m.cbox(q * (W7 / 2 - 0.4), g0, u * (W7 / 2 - 0.4), 1.1, 0.4, 1.1, FOOTS, b=0.06)
    # The turning door, in cedar, under a deep porch.
    with m.at(0, g0, z1 - e):
        m.lathe([(1.6, 4.15), (1.68, 4.2), (1.68, 4.5), (0, 4.6)], CEDAR, r=0.04, seg=40)
        m.lathe([(1.68, 0.02), (1.68, 0.1), (1.5, 0.1)], CEDAR, r=0.02, seg=40)
        for a in range(4):
            b = a / 4 * TAU + 0.5
            m.lathe([(1.6, 0.05), (1.6, 4.2)], GLASS, r=0, n=1, seg=8, a0=b, a1=b + 0.55)
        with m.into("spinydoor"):
            m.cyl(0, 0.05, 0, 0.07, 4.1, POST, seg=12)
            for a in range(4):
                with m.at(0, 0, 0, ry=a / 4 * TAU):
                    m.slab(rect(0.07, 0.08, 1.46, 4.1), -0.035, 0.07, CEDAR, holes=[rect(0.16, 0.34, 1.38, 4.0)], b=0.012, r=0.01, n=1)
                    m.box(0.14, 0.3, -0.01, 1.26, 3.74, 0.02, PAPER, b=0.003)
        for q in (-1, 1):
            m.slab(rect(q * 2.15 - 0.45, 0.02, q * 2.15 + 0.45, 4.6), -0.07, 0.14, CEDAR, holes=[rect(q * 2.15 - 0.36, 0.25, q * 2.15 + 0.36, 4.45)], b=0.02, r=0.01, n=1)
            m.box(q * 2.15 - 0.38, 0.22, -0.012, 0.76, 4.26, 0.024, PAPER, b=0.003)
    noren(m, 0, g0 + 4.75, 5.4, 0.9, z1 + 0.35, 6)
    lean_roof(s, -7.4, 7.4, z1 + 4.9, z1 - 0.6, g0 + 5.1, g0 + 7.0, 0.55)
    for q in (-1, 1):
        for x in (6.4, 3.4):
            m.cbox(q * x, g0, z1 + 4.0, 0.5, 4.7, 0.5, POST, b=0.05)
            m.cbox(q * x, g0, z1 + 4.0, 0.85, 0.34, 0.85, FOOTS, b=0.06)
    m.box(-7.0, g0 + 4.6, z1 + 3.75, 14.0, 0.36, 0.5, POSTH, b=0.04)
    for i, x in enumerate((-4.9, 4.9)):
        lit(s, x, g0 + 4.55, z1 + 4.0, 0.5, 1.35, 520, i)
    kanban(s, 0, g0 + 5.4, z1 + 4.6, 10.4, 1.7, legs=0.6)
    m.box(x0 - 0.3, yy, z0 - 0.3, W7 + 0.6, 0.8, W7 + 0.6, POSTH, b=0.1)
    # The body: ten tiers, each under an eave of tiles that turns up at its eight corners.
    y0 = yy + 0.8
    tiers = 10
    step = H / tiers

    def ring_eave(v, out, h):
        A, B, C = H3._ring(v, out), H3._ring(min(H, v + h), 0.02), H3._ring(v, 0.0)
        for c in range(8):
            d = (c + 1) % 8
            a0, a1, b0, b1 = (np.array([p[0], p[1]]) for p in (A[c], A[d], B[c], B[d]))
            def g(u, w, a0=a0, a1=a1, b0=b0, b1=b1):
                lo, hi = a0 + (a1 - a0) * u[..., None], b0 + (b1 - b0) * u[..., None]
                p = lo + (hi - lo) * w[..., None]
                return np.stack([p[..., 0], y0 + v + h * w ** 1.35 + 0.42 * np.abs(2 * u - 1) ** 5 * (1 - w) ** 2, p[..., 1]], -1)
            s.sheet(g, 8, 4, INK)
            s.sheet(lambda u, w, g=g: g(1 - u, w) - np.array([0, 0.24, 0]), 8, 2, CEDAR)
            s.sheet(lambda u, w, g=g: g(u, 0 * w) - np.stack([0 * u, 0.24 * (1 - w), 0 * u], -1), 8, 1, RIDGE)
            m.rod(g(np.zeros(5), np.linspace(0, 1, 5)) + (0, 0.05, 0), 0.15, RIDGE, seg=6)
            L = float(np.linalg.norm(a1 - a0))
            if s.q == 0:
                k = max(2, int(L / 0.62))
                for i in range(1, k):
                    m.rod(g(np.full(4, i / k), np.linspace(0, 1, 4)) + (0, 0.02, 0), 0.075, INK, seg=4, caps=False)
    for t in range(tiers):
        lo, hi = t * step, (t + 1) * step
        A, B = H3._ring(lo), H3._ring(hi)
        for c in range(8):
            d = (c + 1) % 8
            w = math.dist(A[c], A[d])
            with m.into("panes"):
                H3.glazing(m, (A[c][0], y0 + lo, A[c][1]), (A[d][0], y0 + lo, A[d][1]), (B[d][0], y0 + hi, B[d][1]), (B[c][0], y0 + hi, B[c][1]), max(1, round(w / 1.7)), 3, 0xf3d9a8, r0=c * 11 + t * 5)
            # Paper on some of it, slim posts, a rail at each floor.
            n = 6 if c % 2 == 0 else 2
            at = lambda u, v, o=0.0: (np.array([A[c][0], y0 + lo, A[c][1]]) * (1 - u) + np.array([A[d][0], y0 + lo, A[d][1]]) * u) * (1 - v) + (np.array([B[c][0], y0 + hi, B[c][1]]) * (1 - u) + np.array([B[d][0], y0 + hi, B[d][1]]) * u) * v + o * nn
            q = np.cross(np.array([A[d][0] - A[c][0], 0, A[d][1] - A[c][1]]), np.array([0, 1.0, 0]))
            nn = q / np.linalg.norm(q)
            if nn @ np.array([A[c][0] + A[d][0], 0, A[c][1] + A[d][1]]) < 0:
                nn = -nn
            for j in range(n + 1):
                if j or c % 2 == 0:
                    m.rod([at(j / n, 0, 0.06), at(j / n, 1, 0.06)], 0.2 if j in (0, n) else 0.11, POST, seg=4)
            for f in range(3):
                m.rod([at(0, f / 3, 0.08), at(1, f / 3, 0.08)], 0.13, POST, seg=4)
                for j in range(n):
                    kind = (j + 2 * f + t + c) % 4 if n > 2 else (0, 2, 3)[(f + t) % 3]
                    if kind == 2:  # plaster
                        u0, u1, v0, v1 = j / n, (j + 1) / n, f / 3, (f + 1) / 3
                        m.quad(at(u0, v0, 0.1), at(u1, v0, 0.1), at(u1, v1, 0.1), at(u0, v1, 0.1), PWALL)
                    if kind < 2:
                        u0, u1, v0, v1 = (j + 0.09) / n, (j + 0.91) / n, (f + 0.16) / 3, (f + 0.86) / 3
                        m.quad(at(u0, v0, 0.1), at(u1, v0, 0.1), at(u1, v1, 0.1), at(u0, v1, 0.1), PAPER)
                        if s.q == 0:
                            for z in (1 / 3, 2 / 3):
                                m.rod([at(u0 + (u1 - u0) * z, v0, 0.12), at(u0 + (u1 - u0) * z, v1, 0.12)], 0.03, POST, seg=4, caps=False)
                                m.rod([at(u0, v0 + (v1 - v0) * z, 0.12), at(u1, v0 + (v1 - v0) * z, 0.12)], 0.03, POST, seg=4, caps=False)
        if t < tiers - 1:
            ring_eave(hi - 0.35, 2.3 - 0.07 * t, 1.25)
    # The top: one last great roof, and through its middle a round deck for the helicopter.
    tp = y0 + H
    th = H3._half(H)
    m.box(-th - 0.1, tp - 0.1, -th - 0.1, th * 2 + 0.2, 0.6, th * 2 + 0.2, POSTH, b=0.08)
    wroof(s, -th, th, -th, th, tp + 0.35, 3.6, 2.5, 0.42, 1.2, 1.5)
    pad = tp + 5.3
    for a in range(8):
        q = a / 8 * TAU + 0.2
        m.rod([(math.cos(q) * 2.2, tp + 1.8, math.sin(q) * 2.2), (math.cos(q) * 4.2, pad - 0.05, math.sin(q) * 4.2)], 0.2, POST, seg=6)
    with m.at(0, pad, 0):
        m.lathe([(0, -0.3), (5.0, -0.3), (5.25, -0.2), (5.25, 0.26), (5.1, 0.3), (0, 0.3)], PALEW, r=0.04, seg=48)
        m.lathe([(4.25, 0.312), (3.85, 0.312)], Tone(0xfaf4e8, "clean", 0.6), r=0, n=1, seg=48)
        for hx in (-1.3, 0.75):
            m.box(hx, 0.29, -1.7, 0.55, 0.03, 3.4, Tone(0xfaf4e8, "clean", 0.6), b=0.005)
        m.box(-0.9, 0.29, -0.28, 1.8, 0.03, 0.56, Tone(0xfaf4e8, "clean", 0.6), b=0.005)
        for i in range(16):
            a = i / 16 * TAU
            m.cyl(math.cos(a) * 5.1, 0.28, math.sin(a) * 5.1, 0.09, 0.5, POST, seg=6)
            m.ball(math.cos(a) * 5.1, 0.84, math.sin(a) * 5.1, 0.17, Tone(0xffd890, "clean", 0.3, g=1.0), seg=8, rings=5)
        m.torus(0, 0.62, 0, 5.1, 0.05, RED, seg=48, tube=5)
    m.mark("pad", 0, pad + 0.3, 0)
    with m.at(0, pad + 0.3, 0):
        with m.into("heli"):
            H3.helicopter(m)
    # The square in front: two long pools with jets, blossom trees, benches, stone lanterns.
    for sg in (-1, 1):
        a = 8.6 if sg > 0 else -14.6
        with m.at(0, g0, 0):
            for bx, bz, w, d in ((a, z1 + 3.2, 6, 0.42), (a, z1 + 5.2, 6, 0.42), (a, z1 + 3.62, 0.42, 1.58), (a + 5.58, z1 + 3.62, 0.42, 1.58)):
                m.box(bx, 0, bz, w, 0.8, d, FOOTS, b=0.08)
            m.box(a + 0.42, 0.05, z1 + 3.62, 5.16, 0.05, 1.58, Tone(0x2f86a8, "panel", 0.2), b=0.0, n=0)
            m.box(a + 0.42, 0.62, z1 + 3.62, 5.16, 0.02, 1.58, H3.WATER, b=0.0, n=0)
            for i in range(4):
                m.cyl(a + 1.2 + i * 1.2, 0.6, z1 + 4.4, 0.09, 0.12, BRASS, seg=12)
                m.mark(f"jet{'ab'[sg > 0]}{i}", a + 1.2 + i * 1.2, 0.7, z1 + 4.4)
            for z in (z1 - 3, z1 - 11):
                with m.at(sg * 14.8, 0, z, ry=z):
                    m.cbox(0, 0, 0, 1.7, 0.1, 1.7, IRON, b=0.02)
                    cloudtree(s, PINK_, 6.0, 2.3, k=8, size=0.38)
            with m.at(sg * 13.0, 0, z1 - 7, ry=-sg * math.pi / 2):
                props.bench(m, 3.4)
            stone_lantern(m, sg * 7.6, z1 + 7, 1.2)


WA = {"shed": (shed, 41), "stall": (stall, 12), "shop": (shop, 23), "store": (store, 53), "factory": (factory, 61), "tower": (tower, 71), "mansion": (mansion, 97), "spire": (spire, 83)}
