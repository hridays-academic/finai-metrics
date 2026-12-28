"""
The harbour's houses, built again for phase 38 (depth.py): a working quayside. Tarred net lofts, a boat shed with a hull in
it, the harbour master's look-out, huts on legs, a smokehouse, a sail loft, a crooked inn, stepped gables, stone cottages.
"""
import math

from arch import LEAFY, PBRICK, SLATE, STEEL
from depth import *  # noqa: F401,F403
from places import PPLANK

TAR = Tone(0x2f3236, "planks", 0.85)
PAINTW = Tone(0xf2ece0, "planks", 0.7)
GREY = Tone(0x9a958c, "planks", 0.9)
SALT = Tone(0x7d6a56, "planks", 0.9)
RUBBLE = Tone(0xa9a196, "stone", 0.95)
PSTONE = Tone(0xffffff, "stone", 1.0)
RED = Tone(0xb23a2c, "planks", 0.6)
NAVY = Tone(0x27466e, "planks", 0.6)
SEAG = Tone(0x2f7a6c, "planks", 0.6)
MUSTARD = Tone(0xd9a032, "planks", 0.6)
SAILC = Tone(0xefe3c8, "canvas", 0.9)
SAILR = Tone(0xa83a28, "canvas", 0.9)
HULLB = Tone(0x2c6ea8, "planks", 0.5)
OLDTILE = Tone(0xa9553a, "slate", 0.85)
CREAM = Tone(0xf1e8d6, "concrete", 0.85)


def boards(s, w, d, y0, y1, tone=TAR):
    """Posts at the corners of a wooden house."""
    if s.q == 2:
        return
    for x in (-1, 1):
        for z in (-1, 1):
            s.cbox(x * (w / 2 - 0.03), y0, z * (d / 2 - 0.03), 0.2, y1 - y0, 0.2, tone, n=0)


def hoist(s, x, y, out=1.1, L=1.6):
    """A beam with a wheel and a rope, for lifting nets."""
    if s.q == 2:
        return
    s.box(x - 0.09, y, -0.1, 0.18, 0.2, out + 0.1, DARKWOOD, b=0.02, n=n_(s))
    bracket(s, x, y, out * 0.7, 0.6, DARKWOOD, 0.1)
    with s.at(x, y - 0.16, out - 0.16, ry=math.pi / 2):
        s.torus(0, 0, 0, 0.12, 0.035, IRONB, seg=10 if s.q == 0 else 6, tube=4)
    s.rod([(x, y - 0.2, out - 0.05), (x, y - L, out - 0.05)], 0.02, ROPE, seg=3, caps=False)
    s.ball(x, y - L - 0.06, out - 0.05, 0.08, IRONB, seg=6, rings=4)


def pots_(s, x, z, n=3, ry=0.0):
    """Lobster pots, piled."""
    for i in range(n if s.q < 2 else 0):
        with s.at(x + (i % 2) * 0.62, (i // 2) * 0.42, z, ry=ry):
            s.box(-0.28, 0, -0.42, 0.56, 0.06, 0.84, SALT, n=0)
            if s.q == 0:
                for k in range(3):
                    zz = -0.38 + k * 0.38
                    s.rod([(-0.26, 0.05, zz), (-0.2, 0.32, zz), (0, 0.42, zz), (0.2, 0.32, zz), (0.26, 0.05, zz)], 0.02, SALT, seg=3)
                for k in (-0.18, 0, 0.18):
                    s.rod([(k, 0.36 - abs(k) * 0.4, -0.4), (k, 0.36 - abs(k) * 0.4, 0.4)], 0.014, ROPE, seg=3)
            else:
                s.box(-0.22, 0.06, -0.4, 0.44, 0.3, 0.8, Tone(0x3a5a4c, "weave", 0.9), n=0)


def floats(s, x, y, z, n=4):
    for i in range(n if s.q == 0 else min(n, 2) if s.q == 1 else 0):
        s.ball(x + 0.22 * math.sin(i * 2.1), y - i * 0.26, z + 0.08 * (i % 2), 0.17, Tone([0xe8622a, 0xf2ece0, 0xe8b02a][i % 3], "clean", 0.4), seg=8, rings=5)


def eaves(s, w, d, y, h, tone=OLDTILE, wall=PPLANK, ridge="z", over=0.45):
    s.gable(w, d, y, h, tone, over=over, wall=wall, ridge=ridge)


def netTower(s):
    """A net loft: thin, tall, black with tar; a door on every floor with a beam over it, nets drying down its front."""
    w, d, f = 4.8, 5.2, 2.9
    y = 0.3
    s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.3, d + 0.2, RUBBLE, b=0.04, n=n_(s), skip="y")
    for i in range(3):
        storey(s, w, d, y, y + f, TAR, {"f": [door(-0.5, y + 0.08, 1.35, 2.2, tone=[RED, SALT, RED][i], plain=i > 0), win(1.45, y + 1.1, 0.7, 0.8, tone=PAINTW, band=False)], "r": [win(-1.0, y + 1.0, 0.75, 0.9, tone=PAINTW, band=False), win(1.2, y + 1.0, 0.75, 0.9, tone=PAINTW, band=False)][: 2 - i % 2], "l": [win(0, y + 1.0, 0.75, 0.9, tone=PAINTW, band=False)], "b": []}, deep=0.26, trim=PAINTW)
        y += f
    eaves(s, w, d, y, 2.4, OLDTILE, TAR)
    boards(s, w, d, 0.3, y)
    at, W = s.face("f", w, d)
    with at:
        hoist(s, -0.5, y + 1.0, 1.3, 3.4)
        for yy in (0.3 + f, 0.3 + 2 * f):  # a sill to stand on
            s.box(-1.4, yy - 0.12, 0, 1.8, 0.14, 0.62, SALT, b=0.02, n=n_(s), skip="z")
            for x in (-1.3, 0.2):
                bracket(s, x, yy - 0.12, 0.55, 0.4, SALT, 0.08)
        if s.q < 2:  # a net
            k = 5 if s.q == 0 else 2
            g = lambda u, v: np.stack([1.15 + u * 1.1, 6.9 - 4.6 * (1 - v), 0.14 + 0.16 * np.sin(np.pi * v) + 0.05 * np.sin(u * 9 + v * 4)], -1)
            s.sheet(g, k, k, Tone(0x2f6a5c, "weave", 0.95))
            floats(s, 1.2, 2.5, 0.3, 4)
    with s.at(w / 2, 0, 0, ry=math.pi / 2):
        stairs(s, -d / 2 + 0.4, 0, 3.2, 0.0, 0.95, SALT, 1, 0.3)
    pots_(s, -2.0, d / 2 + 0.75, 4)
    s.lay(w + 1.2, d + 1.6, y + 2.6)


def slipHouse(s):
    """A boat shed: its whole front open, a hull on the stocks inside, tools and planks, a slip running down."""
    w, d, h = 8.6, 10.4, 4.2
    storey(s, w, d, 0, h, PPLANK, {"f": [gap(0, 0.02, 6.6, 3.6)], "r": [win(-2.8, 1.4, 1.3, 1.1, tone=PAINTW), win(0.4, 1.4, 1.3, 1.1, tone=PAINTW), door(3.4, 0.05, 1.1, 2.2, tone=NAVY)], "l": [win(-2.4, 1.4, 1.3, 1.1, tone=PAINTW), win(1.4, 1.4, 1.3, 1.1, tone=PAINTW)], "b": [win(-1.6, 1.4, 1.3, 1.2, tone=PAINTW), win(1.6, 1.4, 1.3, 1.2, tone=PAINTW)]}, trim=PAINTW)
    boards(s, w, d, 0, h, PAINTW)
    eaves(s, w, d, h, 2.9, Tone(0x5c6a6c, "slate", 0.8), PPLANK)
    for sg in (-1, 1):  # its inside
        x = sg * (w / 2 - 0.4)
        p = [(x, 0, d / 2 - 0.4), (x, 0, -d / 2 + 0.4), (x, h, -d / 2 + 0.4), (x, h, d / 2 - 0.4)]
        s.quad(*(p if sg < 0 else p[::-1]), SALT)
    s.quad((-w / 2 + 0.4, 0, -d / 2 + 0.42), (w / 2 - 0.4, 0, -d / 2 + 0.42), (w / 2 - 0.4, h, -d / 2 + 0.42), (-w / 2 + 0.4, h, -d / 2 + 0.42), SALT)
    s.quad((-w / 2 + 0.4, h - 0.02, -d / 2 + 0.4), (w / 2 - 0.4, h - 0.02, -d / 2 + 0.4), (w / 2 - 0.4, h - 0.02, d / 2 - 0.4), (-w / 2 + 0.4, h - 0.02, d / 2 - 0.4), DARKWOOD)
    s.quad((-w / 2 + 0.3, 0.03, d / 2 + 0.1), (w / 2 - 0.3, 0.03, d / 2 + 0.1), (w / 2 - 0.3, 0.03, -d / 2 + 0.4), (-w / 2 + 0.3, 0.03, -d / 2 + 0.4), GREY)
    # The hull: ribs and planks, half painted.
    n = (12, 7, 4)[s.q]
    def hullshape(u, v, sg):
        z = (0.5 - u) * 7.0 + 0.6
        b = np.sin(np.pi * np.clip(u * 0.86 + 0.1, 0, 1)) ** 0.7
        return np.stack([sg * 1.45 * b * np.sin(v * np.pi / 2) ** 0.75, 0.7 + 1.55 * v ** 1.6 + 0.45 * (np.abs(u - 0.5) * 2) ** 2 * v, z], -1)
    for sg in (-1, 1):
        f = lambda u, v, sg=sg: hullshape(u if sg > 0 else 1 - u, v, sg)
        s.sheet(f, n, (6, 4, 2)[s.q], HULLB)
        s.sheet(lambda u, v, f=f: f(1 - u, v) * (0.96, 1, 0.99), n, (6, 4, 2)[s.q], TEAK)
    if s.q < 2:
        for z in (-2.2, 0.2, 2.6):
            s.box(-1.3, 0, z - 0.14, 2.6, 0.62, 0.28, SALT, b=0.03, n=n_(s), skip="y")
            for sg in (-1, 1):
                s.rod([(sg * 1.9, 0, z), (sg * 1.25, 1.7, z)], 0.07, SALT, seg=5 if s.q == 0 else 3)
        for i in range(4):  # planks against the wall, a bench
            s.box(-w / 2 + 0.5 + i * 0.12, 0.05 + i * 0.0, -3.6, 0.09, 0.3 + 0.12 * i, 5.2, GREY, n=0)
        s.box(w / 2 - 1.3, 0.75, -3.4, 0.8, 0.12, 4.0, TEAK, b=0.02, n=n_(s))
        s.box(w / 2 - 1.2, 0, -3.3, 0.6, 0.75, 0.3, TEAK, n=0)
        lantern(s, 0, 3.4, 2.6, 0.22, 0)
    with s.at(0, 0, d / 2):  # the slip and the doors slid aside
        for x in (-1.3, 1.3):
            s.box(x - 0.14, 0, 0, 0.28, 0.12, 2.6, SALT, b=0.02, n=n_(s))
        for q in (-1, 1):
            s.box(q * 3.75 - 0.55, 0.1, 0.06, 1.1, 3.6, 0.12, NAVY, b=0.02, n=n_(s))
        s.box(-w / 2, 3.72, 0.04, w, 0.14, 0.2, IRONB, n=0)
        sign(s, 0, 5.0, 0.9, 0x27466e, 1)
    pots_(s, w / 2 + 0.7, 2.0, 4, 1.57)
    s.lay(w + 1, d + 2.6, h + 3)


def masterHouse(s):
    """The harbour master's: whitewashed, a balcony facing the boats, and a glazed look-out on the roof under a flag."""
    w, d, h1, h2 = 8.4, 7.4, 3.5, 6.6
    s.box(-w / 2 - 0.12, 0, -d / 2 - 0.12, w + 0.24, 0.5, d + 0.24, RUBBLE, b=0.04, n=n_(s), skip="y")
    storey(s, w, d, 0.5, h1, CREAM, {"f": [door(0, 0.55, 1.15, 2.25, tone=NAVY, band=True), win(-2.6, 1.4, 1.1, 1.4, tone=NAVY, shut=(165, 172), shut_tone=NAVY), win(2.6, 1.4, 1.1, 1.4, tone=NAVY, shut=(172, 150), shut_tone=NAVY)], "r": [win(-1.8, 1.4, 1.0, 1.4, tone=NAVY), win(1.8, 1.4, 1.0, 1.4, tone=NAVY)], "l": [win(0, 1.4, 1.0, 1.4, tone=NAVY)], "b": [win(0, 1.4, 1.0, 1.4)]}, trim=RUBBLE)
    storey(s, w, d, h1, h2, CREAM, {"f": [win(-2.6, h1 + 0.9, 1.1, 1.4, tone=NAVY, shut=(170, 120), shut_tone=NAVY), door(0, h1 + 0.15, 1.3, 2.3, tone=NAVY, plain=True), win(2.6, h1 + 0.9, 1.1, 1.4, tone=NAVY, shut=(165, 172), shut_tone=NAVY)], "r": [win(-1.8, h1 + 0.9, 1.0, 1.4, tone=NAVY, shut=(172, 172), shut_tone=NAVY), win(1.8, h1 + 0.9, 1.0, 1.4, tone=NAVY)], "l": [win(0, h1 + 0.9, 1.0, 1.4, tone=NAVY)], "b": [win(0, h1 + 0.9, 1.0, 1.4)]}, trim=RUBBLE)
    at, W = s.face("f", w, d)
    with at:
        carved(s, 0, h1 + 0.08, 4.4, 2.5, 1.3, 2, PAINTW, None, "cross", None, drop=0.8)
        step(s, 0, 1.5, 3)
        wall_lamp(s, 0.95, 2.6, 0.45, 0)
        s.box(-1.95, 1.5, 0, 0.7, 0.9, 0.09, DARKWOOD, b=0.02, n=n_(s), skip="z")
        s.cyl(-1.6, 1.98, 0.08, 0.24, 0.05, BRASSY, seg=10, n=0) if s.q == 0 else None
    s.hip(w, d, h2, 2.0, Tone(0x5a636b, "slate", 0.75), over=0.55, flat=0.45)
    y = h2 + 1.9  # the look-out
    storey(s, 3.6, 3.4, y - 0.4, y + 0.8, PAINTW, {}, deep=0.2)
    for i, (x, z, ry, W2) in enumerate(((0, 1.7, 0, 3.6), (1.8, 0, math.pi / 2, 3.4), (-1.8, 0, -math.pi / 2, 3.4), (0, -1.7, math.pi, 3.6))):
        with s.at(x, 0, z, ry=ry):
            s.pane(0, y + 0.8, W2 - 0.1, 1.4, -0.12)
            if s.q < 2:
                for k in range(4):
                    s.box(-W2 / 2 + k * (W2 - 0.1) / 3, y + 0.8, -0.1, 0.1, 1.4, 0.1, PAINTW, n=0, skip="yY")
                rails(s, [(-W2 / 2 - 0.75, 0.75), (W2 / 2 + 0.75, 0.75)], y - 0.02, PAINTW, "cross")
    s.box(-2.65, y - 0.14, -2.55, 5.3, 0.14, 5.1, GREY, b=0.02, n=n_(s))
    s.hip(3.6, 3.4, y + 2.2, 1.1, Tone(0x3f7f74, "slate", 0.6), over=0.5)
    s.rod([(0, y + 3.1, 0), (0, y + 6.0, 0)], 0.045, PAINTW, seg=5 if s.q == 0 else 3)
    if s.q < 2:
        for sg in (1, -1):
            g = lambda u, v, sg=sg: np.stack([0.05 + (u if sg > 0 else 1 - u) * 1.5, y + 5.1 + 0.8 * v, 0.12 * np.sin((u if sg > 0 else 1 - u) * 5) + 0.004 * sg], -1)
            s.sheet(g, 5 if s.q == 0 else 2, 1, Tone(0xc8372d, "canvas", 0.85))
    s.chimney(2.9, -1.6, h2 + 0.5, 2.3)
    s.lay(w + 1, d + 2, y + 5)


def step(s, x, w, n=2, out=0.32):
    for i in range(n):
        s.box(x - w / 2 - 0.1 * (n - 1 - i), 0, 0, w + 0.2 * (n - 1 - i), 0.17 * (i + 1), out * (n - i), RUBBLE, b=0.03, n=n_(s), skip="yz")


def stiltHuts(s):
    """Two painted huts on legs with a deck between them, a ladder, floats and a rowing boat hung up below."""
    s.box(-5.4, 1.7, -2.4, 10.8, 0.16, 5.6, GREY, b=0.02, n=n_(s))
    for x in (-5.1, -2.6, 0, 2.6, 5.1):
        for z in (-2.1, 2.9):
            s.rod([(x + 0.06, 0, z), (x, 1.7, z)], 0.14, SALT, seg=seg(s, 7, 5, 3))
        if s.q < 2 and x > -5:
            s.rod([(x - 2.4, 0.25, 2.9), (x - 0.1, 1.55, 2.9)], 0.07, SALT, seg=5 if s.q == 0 else 3)
    for i, (x, w, h, t, tr) in enumerate(((-3.2, 3.7, 2.7, PPLANK, PAINTW), (2.9, 4.2, 3.1, RED, PAINTW))):
        with s.at(x, 1.86, -0.5):
            storey(s, w, 3.6, 0, h, t, {"f": [door(-w * 0.2, 0.03, 0.95, 2.05, tone=[MUSTARD, NAVY][i]), win(w * 0.24, 0.9, 0.95, 1.0, tone=PAINTW, shut=(165, 172), shut_tone=[MUSTARD, NAVY][i])], "r": [win(0, 0.9, 0.95, 1.0, tone=PAINTW)], "l": [win(0, 0.9, 0.95, 1.0, tone=PAINTW)], "b": []}, trim=PAINTW, deep=0.24)
            boards(s, w, 3.6, 0, h, tr)
            eaves(s, w, 3.6, h, 1.5 + 0.2 * i, [Tone(0x5c6a6c, "slate", 0.8), GREY][i], t, over=0.4)
            if s.q < 2:
                floats(s, w * 0.44, h - 0.5, 1.95, 4)
                s.cyl(w * 0.2, h + 0.7, -0.6, 0.11, 1.3, IRONB, seg=7, n=0, b=0)
                s.cyl(w * 0.2, h + 2.0, -0.6, 0.2, 0.12, IRONB, seg=7, n=0, b=0)
    if s.q < 2:
        rails(s, [(-5.3, 3.1), (-0.8, 3.1)], 1.86, SALT, "panel")
        rails(s, [(0.8, 3.1), (5.3, 3.1)], 1.86, SALT, "panel")
        for q in (-0.35, 0.35):
            s.rod([(q, 0, 4.4), (q, 1.9, 3.15)], 0.05, SALT, seg=5 if s.q == 0 else 3)
        for i in range(6 if s.q == 0 else 3):
            u = (i + 0.5) / (6 if s.q == 0 else 3)
            s.box(-0.36, u * 1.85, 4.35 - u * 1.25, 0.72, 0.06, 0.16, SALT, n=0)
    pots_(s, -4.8, 2.4, 4)
    with s.at(3.4, 1.86, 2.5):
        for i in range(2 if s.q < 2 else 0):
            s.box(-0.5 + i * 0.1, i * 0.36, -0.35, 1.0, 0.34, 0.66, [NAVY, SEAG][i], b=0.02, n=n_(s))
    s.lay(11, 7, 7.2)


def smokeHouse(s):
    """The smokehouse: soot over old brick, slatted vents on the roof, fish on racks, logs, a red door ajar."""
    w, d, h = 7.0, 6.6, 3.8
    storey(s, w, d, 0, h, PBRICK, {"f": [door(-1.6, 0.05, 1.4, 2.5, "low", tone=RED, band=True), win(1.0, 1.5, 0.7, 0.9, "low", tone=TAR, bars=True), win(2.4, 1.5, 0.7, 0.9, "low", tone=TAR, bars=True)], "r": [win(-1.4, 1.5, 0.7, 0.9, "low", tone=TAR), win(1.4, 1.5, 0.7, 0.9, "low", tone=TAR)], "l": [win(0, 1.5, 0.7, 0.9, "low", tone=TAR)], "b": []}, trim=RUBBLE)
    course(s, w, d, h - 0.15, 0.12, 0.2, RUBBLE, teeth=0.45)
    eaves(s, w, d, h, 3.0, OLDTILE, PBRICK, ridge="x")
    for x in (-1.9, 0.4, 2.4) if s.q < 2 else (0.4,):  # the vents
        with s.at(x, h + 2.7, 0):
            s.cbox(0, 0, 0, 1.0, 1.5, 1.0, TAR, n=0)
            for i in range(5 if s.q == 0 else 0):
                for q in (-1, 1):
                    s.box(-0.56, 0.25 + i * 0.24, q * 0.52 - 0.05, 1.12, 0.07, 0.1, SALT, n=0)
                    s.box(q * 0.52 - 0.05, 0.25 + i * 0.24, -0.5, 0.1, 0.07, 1.0, SALT, n=0)
            s.gable(1.0, 1.0, 1.5, 0.5, OLDTILE, over=0.2, wall=TAR)
    if s.q < 2:  # racks of fish
        for z in (0.9, 1.9):
            for x in (0.2, 3.6):
                s.rod([(x, 0, d / 2 + z), (x, 2.0, d / 2 + z)], 0.05, SALT, seg=4)
            s.rod([(0.1, 1.95, d / 2 + z), (3.7, 1.95, d / 2 + z)], 0.035, SALT, seg=4)
            for i in range(11 if s.q == 0 else 5):
                x = 0.45 + i * (0.3 if s.q == 0 else 0.68)
                s.ball(x, 1.62, d / 2 + z, 0.1, Tone([0xd9a25c, 0xc98a44, 0xb9c4c8][i % 3], "clean", 0.35, 0.3), seg=5, rings=4, sy=2.8)
        for i in range(9 if s.q == 0 else 3):  # logs
            r = i // 4
            s.rod([(-3.3 + (i % 4) * 0.34 + 0.17 * r, 0.17 + r * 0.29, d / 2 + 0.1), (-3.3 + (i % 4) * 0.34 + 0.17 * r, 0.17 + r * 0.29, d / 2 + 1.0)], 0.16, SALT, seg=7 if s.q == 0 else 4)
    s.lay(w + 0.6, d + 3, h + 5)


def sailLoft(s):
    """The sail loft: rubble below, boards above, a great red sail let down out of its loft doors to dry."""
    w, d, h1, h2 = 9.4, 7.6, 3.6, 6.8
    storey(s, w, d, 0, h1, PSTONE, {"f": [shop(-2.4, 0.05, 3.0, 2.6, "low", seed=141, sells="cloth", roll=False, tone=TAR), door(0.9, 0.05, 1.1, 2.3, "low", tone=SEAG, band=True), win(3.2, 1.2, 1.3, 1.2, "low", tone=PAINTW)], "r": [win(-2, 1.3, 1.0, 1.1, tone=PAINTW), win(1.4, 1.3, 1.0, 1.1, tone=PAINTW)], "l": [win(-2, 1.3, 1.0, 1.1, tone=PAINTW, shut=(172, 172), shut_tone=SEAG), door(0.4, 0.05, 1.1, 2.2, tone=SEAG, band=True), win(2.4, 1.3, 1.0, 1.1, tone=PAINTW, shut=(172, 172), shut_tone=SEAG)], "b": [win(0, 1.3, 1.0, 1.1)]}, trim=RUBBLE, deep=0.46)
    c = 0.3
    storey(s, w, d, h1, h2, PPLANK, {"f": [door(-0.2, h1 + 0.3, 2.4, 2.5, tone=TAR, plain=True), win(-3.3, h1 + 0.9, 1.3, 1.4, tone=PAINTW), win(3.0, h1 + 0.9, 1.3, 1.4, tone=PAINTW)], "r": [win(-2.2, h1 + 0.9, 1.1, 1.4, tone=PAINTW), win(0, h1 + 0.9, 1.1, 1.4, tone=PAINTW), win(2.2, h1 + 0.9, 1.1, 1.4, tone=PAINTW)], "l": [win(x, h1 + 0.9, 1.1, 1.4, tone=PAINTW) for x in (-2.2, 0, 2.2)], "b": [win(0, h1 + 0.9, 1.1, 1.4)]}, cz=c, trim=PAINTW)
    with s.at(0, 0, c):
        boards(s, w, d, h1, h2, PAINTW)
        eaves(s, w, d, h2, 3.0, Tone(0x5c6a6c, "slate", 0.8), PPLANK, ridge="x", over=0.5)
    with s.at(0, 0, d / 2 + c):
        beams(s, w, h1 - 0.1, -0.3, 0.42)
        hoist(s, -0.2, h2 + 0.1, 1.5, 0.6)
        k = (8, 4, 2)[s.q]
        for sg in (1, -1):
            g = lambda u, v, sg=sg: np.stack([-0.2 + ((u if sg > 0 else 1 - u) - 0.5) * (3.0 * (1 - v * 0.62)), h2 - 0.55 - 5.0 * (1 - v), 1.35 - 0.95 * (1 - v) ** 2 * 0.2 + 0.18 * np.sin((u if sg > 0 else 1 - u) * 7 + v * 3) * (1 - v) + 0.012 * sg], -1)
            s.sheet(g, k, k, SAILC if sg > 0 else SAILC.but(c=0xb5a888))
        sign(s, 2.0, h1 - 0.35, 0.9, 0x2f7a6c, 0)
    for i in range(3 if s.q < 2 else 0):  # coils of rope
        s.torus(3.6 + 0.1 * i, 0.12 + i * 0.16, d / 2 + 0.8, 0.36, 0.09, ROPE, seg=14 if s.q == 0 else 7, tube=5 if s.q == 0 else 3)
    s.lay(w + 0.8, d + 3, h2 + 3.2)


def timbers(s, W, y0, y1, xs, tone=TAR):
    """A timber frame on a plastered wall: posts, a rail and braces."""
    if s.q == 2:
        return
    for x in (-W / 2 + 0.1, *xs, W / 2 - 0.1):
        s.box(x - 0.1, y0 + 0.1, -0.02, 0.2, y1 - y0 - 0.12, 0.09, tone, n=0, skip="z")
    for y in (y0, y1 - 0.16):
        s.box(-W / 2, y, -0.02, W, 0.2, 0.11, tone, n=0, skip="z")
    for sg in (-1, 1):
        s.rod([(sg * (W / 2 - 0.2), y0 + 0.25, 0.03), (sg * (W / 2 - 0.2 - 0.75), y1 - 0.3, 0.03)], 0.09, tone, seg=4, caps=False)


def quayInn(s):
    """The inn: three floors that lean on each other, bay windows, a board on a chain, tables outside."""
    w, d = 8.8, 8.0
    ys = [0, 3.4, 6.1, 8.7]
    storey(s, w, d, 0, ys[1], TAR, {"f": [door(0, 0.2, 1.3, 2.4, "low", tone=RED, band=True)], "r": [win(-1.6, 1.2, 1.1, 1.3, tone=PAINTW), win(1.6, 1.2, 1.1, 1.3, tone=PAINTW)], "l": [win(-2.2, 1.1, 1.4, 1.4, tone=PAINTW, pots=3), door(0.3, 0.1, 1.05, 2.2, tone=RED), win(2.5, 1.1, 1.2, 1.4, tone=PAINTW)], "b": [win(0, 1.2, 1.1, 1.3)]}, trim=PAINTW)
    for i in (1, 2):
        a, b, c = ys[i], ys[i + 1], 0.34 * i
        storey(s, w + 0.16 * i, d, a, b, CREAM if i == 1 else PSTUCCO, {"f": [win(x, a + 0.8, 0.95, 1.35, tone=PAINTW, shut=v, shut_tone=SEAG, pots=2 if i == 2 else 0) for x, v in (((-3.1, None), (0.0, (165, 172)), (3.1, None)) if i == 2 else ((0.0, (172, 120)),))], "r": [win(-1.6, a + 0.8, 0.95, 1.3, tone=PAINTW), win(1.6, a + 0.8, 0.95, 1.3, tone=PAINTW, shut=(170, 170), shut_tone=SEAG)], "l": [win(x, a + 0.8, 0.95, 1.3, tone=PAINTW, shut=v, shut_tone=SEAG, pots=2 if i == 1 else 0) for x, v in ((-2.3, (172, 172)), (0.1, None), (2.4, (165, 120)))], "b": [win(0, a + 0.8, 0.95, 1.3)]}, cz=c, trim=PAINTW)
        with s.at(0, 0, d / 2 + c):
            beams(s, w, a - 0.12, -0.34, 0.44, 0.7)
            s.box(-w / 2 - 0.1, a - 0.04, 0, w + 0.2, 0.2, 0.1, TAR, b=0.02, n=n_(s), skip="z")
    for y0, y1, z in ((0.5, 2.7, d / 2), (ys[1] + 0.5, ys[2] - 0.2, d / 2 + 0.34)):  # bays, three sides each
        for x in (-2.9, 2.9):
            with s.at(x, 0, z):
                bw, o = 1.7, 0.7
                for (cx, cz, ry, W2) in ((0, o, 0, bw), (bw / 2 + 0.3, o / 2, 0.86, 0.92), (-bw / 2 - 0.3, o / 2, -0.86, 0.92)):
                    with s.at(cx, 0, cz, ry=ry):
                        s.box(-W2 / 2, y0 - 0.4, -0.2, W2, 0.75, 0.24, TAR if y0 < 1 else PAINTW, n=0)
                        s.pane(0, y0 + 0.35, W2, y1 - y0 - 0.35, -0.05)
                        if s.q < 2:
                            for k in range(3 if W2 > 1 else 2):
                                s.box(-W2 / 2 + k * (W2 - 0.08) / (2 if W2 > 1 else 1), y0 + 0.35, -0.05, 0.08, y1 - y0 - 0.35, 0.1, PAINTW, n=0, skip="yY")
                            for k in range(1, 3):
                                s.box(-W2 / 2, y0 + 0.35 + k * (y1 - y0 - 0.35) / 3, -0.04, W2, 0.06, 0.08, PAINTW, n=0)
                hood(s, 0, y1 + 0.1, bw + 1.7, o + 0.45, OLDTILE)
    with s.at(0, 0, 0.68):
        eaves(s, w + 0.3, d, ys[3], 2.7, OLDTILE, PSTUCCO, ridge="x", over=0.5)
        s.chimney(-3.2, -1.0, ys[3] + 1.2, 2.6)
        s.chimney(3.0, 0.6, ys[3] + 1.0, 2.5)
        if s.q < 2:
            for x in (-2.2, 2.2):  # dormers
                with s.at(x, ys[3] + 0.35, d / 2 - 1.1):
                    s.cbox(0, 0, 0, 1.5, 1.4, 1.8, CREAM, n=0)
                    s.pane(0, 0.3, 0.9, 0.9, 0.93)
                    s.box(-0.55, 0.2, 0.9, 1.1, 0.1, 0.16, PAINTW, n=0)
                    s.gable(1.5, 1.8, 1.4, 0.6, OLDTILE, over=0.2, wall=CREAM, ridge="z")
    at, W = s.face("l", w, d)  # its end: timbers, a lamp over the side door, floats
    with at:
        for i in (1, 2):
            with s.at(0, 0, 0.08 * i):
                timbers(s, d, ys[i], ys[i + 1], [-3.4, -1.1, 1.3, 3.5])
        if s.q < 2:
            s.torus(-0.9, 1.75, 0.12, 0.34, 0.08, SAILR, seg=14 if s.q == 0 else 8, tube=5) if s.q == 0 else None
            wall_lamp(s, 1.15, 2.5, 0.45, 1)
            pots_(s, -3.0, 0.75, 4, 1.57)
    at, W = s.face("f", w, d)
    with at:
        step(s, 0, 1.7, 1)
        sign(s, 1.1, 3.0, 1.3, 0x27466e, 0)
        wall_lamp(s, -1.0, 2.7, 0.5, 0)
        if s.q < 2:
            for x in (-2.9, 2.9):  # barrels and a table
                s.cyl(x, 0, 2.3, 0.42, 0.95, SALT, seg=seg(s, 12, 7), n=1)
                for q in (-0.75, 0.75):
                    s.cyl(x + q, 0, 2.4, 0.22, 0.5, TEAK, seg=seg(s, 9, 6), n=1)
    s.lay(w + 1, d + 4, ys[3] + 5)


def stepGable(s):
    """A thin merchant's house, its gable cut in steps, a hoist at the top, a shop below, a door up five stairs."""
    w, d = 6.0, 9.0
    ys = [0, 3.7, 6.6, 9.2]
    storey(s, w, d, 0, ys[1], PBRICK, {"f": [shop(-0.9, 0.35, 2.9, 2.4, seed=151, sells="lamps", roll=False, cloth=0x27466e, out=1.4), door(1.95, 0.7, 1.05, 2.4, "round", tone=SEAG, band=True)], "r": [win(-2, 1.3, 1.0, 1.4)], "l": [win(2, 1.3, 1.0, 1.4)], "b": [win(0, 1.3, 1.0, 1.4)]}, trim=CREAM)
    for i in (1, 2):
        a, b = ys[i], ys[i + 1]
        storey(s, w, d, a, b, PBRICK, {"f": [win(x, a + 0.7, 1.05, 1.6, ("low", "round")[i - 1], tone=PAINTW, trim=CREAM, shut=v, shut_tone=SEAG) for x, v in ((-1.9, (172, 172) if i == 1 else None), (0, None), (1.9, (170, 110) if i == 1 else None))], "r": [win(x, a + 0.7, 0.95, 1.4, "low", tone=PAINTW, trim=CREAM) for x in (-2.6, 1.0)], "l": [win(x, a + 0.7, 0.95, 1.4, "low", tone=PAINTW, trim=CREAM) for x in (-1.0, 2.6)], "b": [win(0, a + 0.7, 0.95, 1.4)]}, trim=CREAM)
        course(s, w, d, a - 0.1, 0.12, 0.2, CREAM)
    H, n = 4.0, 5
    if s.q < 2:  # the steps
        for z, ry in ((d / 2, 0), (-d / 2, math.pi)):
            with s.at(0, 0, z, ry=ry):
                for i in range(n):
                    ww = w * (1 - i / n) + 0.1
                    s.box(-ww / 2, ys[3] + i * H / n, -0.42, ww, H / n + 0.02, 0.42, PBRICK, b=0.0, n=0, cut=1.6 if s.q == 0 else 0)
                    if ry == 0:
                        for sg in (-1, 1):
                            s.box(sg * (ww / 2 - 0.3) - 0.36, ys[3] + (i + 1) * H / n, -0.48, 0.72, 0.12, 0.56, CREAM, b=0.02, n=n_(s))
                if ry == 0:
                    s.box(-0.7, ys[3] + 0.35, 0.0, 1.4, 1.9, 0.1, SEAG, n=0, skip="z")
                    s.box(-0.8, ys[3] + 0.25, 0.0, 1.6, 0.14, 0.26, CREAM, n=0, skip="z")
                    hoist(s, 0, ys[3] + 2.6, 1.3, 1.9)
    s.gable(w - 0.2, d - 0.8, ys[3], H - 0.7, OLDTILE, over=0.05, wall=PBRICK, ridge="z")
    s.chimney(1.5, -2.4, ys[3] + 1.2, 2.6)
    at, W = s.face("f", w, d)
    with at:
        for i in range(4):
            s.box(1.35 - 0.0, 0, 0.0, 1.2, 0.17 * (i + 1), 1.5 - i * 0.32, RUBBLE, b=0.02, n=n_(s), skip="yz")
        pipe(s, -w / 2 + 0.16, 0, ys[3])
    s.lay(w, d + 2, ys[3] + H)


def stoneCottage(s):
    """A low cottage of stone under a deep old roof with two eyebrow windows, a porch, a garden wall, nets and a cat's bench."""
    w, d, h = 9.2, 6.4, 2.9
    storey(s, w, d, 0, h, PSTONE, {"f": [door(-0.4, 0.05, 1.1, 2.15, tone=RED, band=True), win(-3.0, 0.95, 1.2, 1.15, tone=PAINTW, shut=(170, 172), shut_tone=RED, pots=2), win(2.6, 0.95, 1.5, 1.15, tone=PAINTW, shut=(172, 140), shut_tone=RED, pots=3)], "r": [win(0, 0.95, 1.1, 1.1, tone=PAINTW)], "l": [win(0, 0.95, 1.1, 1.1, tone=PAINTW)], "b": [win(-2, 0.95, 1.1, 1.1), win(2, 0.95, 1.1, 1.1)]}, trim=CREAM, deep=0.5)
    eaves(s, w, d, h, 3.4, Tone(0x6b6f70, "slate", 0.85), PSTONE, ridge="x", over=0.55)
    if s.q < 2:
        for x in (-2.4, 2.3):
            with s.at(x, h + 0.25, d / 2 - 0.75):
                s.cbox(0, 0, 0, 1.7, 1.35, 1.7, CREAM, n=0)
                s.pane(0, 0.35, 1.0, 0.85, 0.88)
                s.box(-0.04, 0.35, 0.86, 0.08, 0.85, 0.06, PAINTW, n=0)
                s.box(-0.62, 0.24, 0.84, 1.24, 0.1, 0.18, PAINTW, n=0)
                s.gable(1.7, 1.7, 1.35, 0.75, Tone(0x6b6f70, "slate", 0.85), over=0.25, wall=CREAM, ridge="z")
    for x, hh in ((-w / 2 + 0.5, 2.0), (w / 2 - 0.5, 1.7)):
        s.cbox(x, h + 2.3, 0, 0.95, hh, 0.85, RUBBLE, b=0.04, n=n_(s))
        if s.q < 2:
            s.cbox(x, h + 2.3 + hh, 0, 1.15, 0.16, 1.05, RUBBLE, b=0.03, n=n_(s))
            s.cyl(x, h + 2.46 + hh, 0, 0.17, 0.5, CLAY, seg=7, n=0, b=0)
    at, W = s.face("f", w, d)
    with at:
        for x in (-1.2, 0.4):
            s.box(x - 0.07, 0, 1.0, 0.14, 2.2, 0.14, PAINTW, n=0, skip="y")
        with s.at(-0.4, 0, 0.55):
            s.gable(1.9, 1.3, 2.25, 0.8, Tone(0x6b6f70, "slate", 0.85), over=0.18, wall=PAINTW, ridge="z")
        if s.q == 0:
            s.box(1.7, 0.42, 0.25, 1.7, 0.08, 0.42, TEAK, b=0.02, n=1)
            for x in (1.85, 3.2):
                s.box(x, 0, 0.3, 0.1, 0.42, 0.32, TEAK, n=0)
        floats(s, -1.75, 2.1, 0.16, 5)
    s.lay(w + 0.8, d + 2, h + 4.6)


NEAR = [netTower, slipHouse, masterHouse, stiltHuts, smokeHouse, sailLoft, quayInn, stepGable, stoneCottage]


# ---------- Further off ----------

def wharfHouse(s):
    """A warehouse made into homes: brick piers, a stack of loading doors with iron balconies, a sawtooth of glass on top."""
    w, d, fh, n = 15.0, 11.0, 3.5, 5
    y = 0
    for i in range(n):
        q = s.q
        if i > 1:
            s.q = max(1, q)
        xs = (-5.8, -3.0, 0.0, 3.0, 5.8)
        o = [(shop(x, 0.05, 2.0, 2.7, "low", seed=160 + k, roll=False, cloth=[None, 0x27466e, None, 0xb23a2c, None][k], out=1.3) if x else door(0, 0.05, 2.0, 2.8, "low", tone=NAVY, band=True)) if i == 0 else (door(x, y + 0.1, 1.7, 2.6, "low", tone=NAVY, plain=True) if x == 0 else win(x, y + 0.8, 1.7, 1.9, "low", tone=TAR, trim=CREAM)) for k, x in enumerate(xs)]
        storey(s, w, d, y, y + fh, PBRICK, {"f": o}, sides="f", trim=CREAM)
        s.q = max(1, q)
        storey(s, w, d, y, y + fh, PBRICK, {"b": [win(x, y + 0.9, 1.5, 1.7, "low") for x in (-4, 0, 4)], "r": [win(x, y + 0.9, 1.5, 1.7, "low", tone=TAR) for x in (-3.4, 0, 3.4)], "l": [win(x, y + 0.9, 1.5, 1.7, "low", tone=TAR) for x in (-3.4, 0, 3.4)]}, sides="brl", trim=CREAM)
        s.q = q
        with s.at(0, 0, d / 2):
            if i:
                s.balcony(0, y + 0.1, 2.6, 1.2, rail=IRONB, slab=STEEL, plants=False)
            if i in (2, 4) and s.q < 2:
                for x in (-4.4, 4.4):
                    s.balcony(x, y + 0.1, 3.6, 1.1, rail=IRONB, slab=STEEL)
        y += fh
    for x in (-w / 2, -4.4, -1.5, 1.5, 4.4, w / 2):
        s.box(x - 0.3, 0, d / 2 - 0.05, 0.6, y, 0.34, PBRICK, n=0, skip="yz")
    course(s, w, d, 3.4, 0.4, 0.24, CREAM)
    course(s, w, d, y - 0.2, 0.42, 0.34, CREAM, teeth=0.6 if s.q == 0 else 0)
    s.parapet(w, d, y, 0.7, tone=PBRICK)
    for i in range(3):  # studios with slanted glass
        x = -4.8 + i * 4.8
        a, b, t = x - 2.0, x + 2.0, y + 0.1
        P = [(a, t, 2.6), (b, t, 2.6), (b, t + 2.9, -0.4), (a, t + 2.9, -0.4)]
        s.quad(*P, Tone(0x9fc0c8, "clean", 0.08))
        s.quad((b, t, -3), (a, t, -3), (a, t + 2.9, -0.4), (b, t + 2.9, -0.4), Tone(0x5c6a6c, "slate", 0.8))
        if s.q < 2:
            for xx, o_ in ((a, 1), (b, -1)):
                T = [(xx, t, 2.6), (xx, t + 2.9, -0.4), (xx, t, -3)]
                V = np.array(T if o_ > 0 else T[::-1], float)
                s.add(V, np.tile([-o_, 0, 0.0], (3, 1)), V[:, [2, 1]] * 0.5, np.array([[0, 1, 2]]), PBRICK)
                s.add(V, np.tile([o_, 0, 0.0], (3, 1)), V[:, [2, 1]] * 0.5, np.array([[0, 2, 1]]), PBRICK)
            for k in range(5):
                xx = a + k * 1.0
                s.rod([(xx, t + 0.05, 2.62), (xx, t + 2.92, -0.38)], 0.05, IRONB, seg=4)
    s.lay(w, d + 1.4, y + 3)


def bayFlats(s):
    """Flats by the sea: boarded in soft colours, bays that step in and out, roofs at different heights."""
    fh = 3.0
    for k, (x, w, n, t, z) in enumerate(((-5.2, 5.2, 6, PPLANK, 0.0), (0.1, 5.2, 7, PAINTW, 0.7), (5.4, 5.2, 5, PPLANK, 0.2))):
        d = 9.4
        with s.at(x, 0, z):
            storey(s, w, d, 0, 3.6, PSTONE, {"f": [shop(-1.2, 0.05, 2.1, 2.6, seed=170 + k, roll=False, cloth=[0x2f7a6c, None, 0xd9a032][k], out=1.3), door(1.3, 0.05, 1.2, 2.4, tone=[NAVY, RED, SEAG][k], band=True)]}, trim=CREAM)
            for i in range(n - 1):
                y = 3.6 + i * fh
                q = s.q
                if i > 1:
                    s.q = max(1, q)
                storey(s, w, d, y, y + fh, t, {"f": [door(1.3, y + 0.1, 1.3, 2.3, tone=PAINTW, plain=True)] if i % 2 == k % 2 else [win(1.3, y + 0.8, 1.3, 1.5, tone=PAINTW)]}, sides="f", trim=PAINTW, deep=0.26)
                s.q = max(1, q)
                storey(s, w, d, y, y + fh, t, {"b": [win(-1.2, y + 0.8, 1.1, 1.4), win(1.2, y + 0.8, 1.1, 1.4)], "r": [win(-2.4, y + 0.8, 1.1, 1.4), win(1.6, y + 0.8, 1.1, 1.4)] if k == 2 or i >= 5 else [], "l": [win(-2.4, y + 0.8, 1.1, 1.4), win(1.6, y + 0.8, 1.1, 1.4)] if k == 0 or i >= 5 else []}, sides="brl", trim=PAINTW, deep=0.26)
                s.q = q
                with s.at(0, 0, d / 2):
                    # A bay of glass on the left of each.
                    s.box(-2.3, y - 0.1, 0, 2.2, 0.75, 0.95, [SEAG, NAVY, MUSTARD][k], n=0, skip="z")
                    s.pane(-1.2, y + 0.65, 2.2, fh - 0.75, 0.95)
                    for q2 in (-1, 1):
                        with s.at(-1.2 + q2 * 1.1, 0, 0.475, ry=q2 * math.pi / 2):
                            s.pane(0, y + 0.65, 0.95, fh - 0.75, 0.0)
                    if s.q < 2:
                        for xx in (-2.3, -1.25, -0.18):
                            s.box(xx, y + 0.65, 0.93, 0.09, fh - 0.75, 0.08, PAINTW, n=0, skip="yY")
                    if i % 2 == k % 2:
                        s.balcony(1.35, y + 0.1, 2.1, 1.2, rail=IRONB, slab=PAINTW)
            top = 3.6 + (n - 1) * fh
            with s.at(0, 0, d / 2):
                s.box(-2.4, top - 0.12, 0, 2.4, 0.16, 1.1, PAINTW, n=0, skip="z")
            if k == 1:
                s.parapet(w, d, top, 0.9, tone=PAINTW)
                s.clutter(w, d, top + 0.05, stair=False)
            else:
                s.gable(w, d, top, 2.6, [Tone(0x5c6a6c, "slate", 0.8), None, OLDTILE][k], over=0.3, wall=t, ridge="z")
    s.lay(16.4, 12.4, 25)


BLOCKS = [wharfHouse, bayFlats]
