"""
The blossom town's houses (phase 41): white plaster between dark posts, paper windows that glow, deep tiled roofs whose
corners turn up, and a bench under every eave. Grown, it keeps its roofs on every floor and its trees on every terrace.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from flora import cloudtree
from places import crown, stem  # noqa: F401

INK = Tone(0x46536a, "slate", 0.7)  # dark blue tiles
PINK_ = (0xe8769c, 0xf7a8c2, 0xffdbe6)
CEDAR = Tone(0x5c3524, "planks", 0.75)
POST = Tone(0x4a2c1e, "wood", 0.7)
PALEW = Tone(0xd9b27c, "wood", 0.7)
CHALK = Tone(0xfaf4e8, "concrete", 0.9)
PWALL = Tone(0xffffff, "concrete", 1.0)
PAPER = Tone(0xffe6b8, "clean", 0.9, g=0.2)
FOOTS = Tone(0xa9a69e, "stone", 0.9)
RIDGE = Tone(0x35404f, "slate", 0.7)
RED = Tone(0xc8382e, "clean", 0.5)
WATERW = Tone(0x4f3a2a, "planks", 0.85)


def paper(s, x, y, w, h, z=0.0, cols=3, rows=4, frame=POST):
    """A paper window: warm white behind a grid of thin bars."""
    s.box(x - w / 2, y, z, w, h, 0.05, PAPER, n=0, skip="z")
    t = 0.09
    for q in (-1, 1):
        s.box(x + q * (w / 2) - t / 2, y - t / 2, z, t, h + t, 0.12, frame, n=0, skip="z")
        s.box(x - w / 2, y + (h if q > 0 else 0) - t / 2, z, w, t, 0.12, frame, n=0, skip="z")
    if s.q < 2:
        for i in range(1, cols):
            s.box(x - w / 2 + i * w / cols - 0.02, y, z, 0.04, h, 0.08, frame, n=0, skip="z")
        for i in range(1, rows if s.q == 0 else 2):
            s.box(x - w / 2, y + i * h / (rows if s.q == 0 else 2) - 0.02, z, w, 0.04, 0.08, frame, n=0, skip="z")


def slats(s, x, y, w, h, z=0.05, tone=CEDAR, step=0.16):
    """A screen of upright slats with light behind it."""
    s.box(x - w / 2, y, z - 0.02, w, h, 0.03, PAPER, n=0, skip="z")
    n = max(3, int(w / (step if s.q == 0 else step * 2.4 if s.q == 1 else step * 5)))
    for i in range(n + 1):
        s.box(x - w / 2 + i * w / n - 0.04, y, z, 0.08 if s.q < 2 else 0.2, h, 0.09, tone, n=0, skip="z")
    for yy in (y, y + h):
        s.box(x - w / 2 - 0.05, yy - 0.06, z, w + 0.1, 0.12, 0.13, tone, n=0, skip="z")


def curtain(s, x, y, w, tone, h=0.8, z=0.3, k=4):
    """The short split curtain over a door."""
    s.rod([(x - w / 2 - 0.12, y, z), (x + w / 2 + 0.12, y, z)], 0.035, POST, seg=(5, 3, 3)[s.q])
    for i in range(k):
        a = x - w / 2 + i * w / k + 0.015
        f = lambda u, v, a=a, i=i: np.stack([a + (w / k - 0.03) * u, y - h * (1 - v), z + 0.05 * np.sin(u * 3.1 + i) * (1 - v)], -1)
        s.sheet(f, (4, 2, 1)[s.q], (3, 1, 1)[s.q], tone)


def framed(s, w, d, y0, y1, n=3, m=3, tone=PWALL, foot_=True, cz=0.0, cx=0.0, mid=True):
    """A box of plaster held in dark posts and beams, on a low stone foot."""
    with s.at(cx, 0, cz):
        s.box(-w / 2, y0, -d / 2, w, y1 - y0, d, tone, n=0, skip="yY")
        t = 0.2
        for ax, L, D, k in (("f", w, d, n), ("r", d, w, m)):
            for flip in (0, math.pi):
                with s.at(0, 0, 0, ry=(0 if ax == "f" else math.pi / 2) + flip):
                    for i in range(k + 1):
                        x = -L / 2 + i * L / k
                        s.box(x - t / 2, y0, D / 2 - 0.02, t, y1 - y0, 0.11, POST, n=0, skip="z")
                    for y in ((y0, y1 - 0.24, y0 + (y1 - y0) * 0.36) if mid and s.q == 0 else (y0, y1 - 0.24)):
                        s.box(-L / 2, y, D / 2 - 0.02, L, 0.24 if y != y0 + (y1 - y0) * 0.36 else 0.12, 0.09, POST, n=0, skip="z")
        if foot_:
            s.box(-w / 2 - 0.15, 0, -d / 2 - 0.15, w + 0.3, max(0.12, y0), d + 0.3, FOOTS, b=0.05, n=n_(s), skip="y")


def eave(s, w, d, y, tone=INK, h=0.8, out=1.1, sides="fbrl", rows=0.42):
    """The low skirt roof between two floors."""
    for side in sides:
        L, D, r = (w, d, {"f": 0, "b": math.pi}.get(side)) if side in "fb" else (d, w, math.pi / 2 if side == "r" else -math.pi / 2)
        with s.at(0, 0, 0, ry=r):
            a, z0, z1 = L / 2 + out, D / 2 + out, D / 2 - 0.05
            f = lambda u, v: np.stack([(u * 2 - 1) * (a + (L / 2 - a) * v), y + h * v ** 1.3 + 0.28 * (1 - v) ** 2 * np.abs(u * 2 - 1) ** 5, z0 + (z1 - z0) * v], -1)
            s.sheet(f, (10, 5, 2)[s.q], (3, 2, 1)[s.q], tone)
            if s.q < 2:
                s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.16, 0]), 5, 1, CEDAR)
                s.sheet(lambda u, v: f(u, 0 * v) - np.stack([0 * u, 0.16 * (1 - v), 0 * u], -1), 8, 1, tone)
            if s.q == 0:
                n = int(2 * a / rows)
                for i in range(1, n):
                    u = i / n
                    x = (u * 2 - 1) * a
                    top = 1.0 if abs(x) < L / 2 else (a - abs(x)) / out
                    v = np.linspace(0, top, 4)
                    k = (x / (a + (L / 2 - a) * v) + 1) / 2
                    s.rod(f(np.clip(k, 0, 1), v) + (0, 0.02, 0), 0.05, tone, seg=4, caps=False)


def top(s, w, d, y, h, tone=INK, over=1.1, ridge=0.62, lift=0.55, pw=1.35, **k):
    """This town's roof: heavy tiles, a sweep, corners that turn up, a pale edge to the ridge with a curl at each end."""
    roof(s, w, d, y, h, tone, over, ridge, lift, pw, 0.42, under=CEDAR, cap=RIDGE, t=0.22, **k)
    c = ridge * w / 2 if ridge < 1 else w / 2 + over
    if s.q < 2:
        with s.at(k.get("x", 0), 0, k.get("z", 0), ry=k.get("ry", 0)):
            s.box(-c, y + h - 0.05, -0.15, 2 * c, 0.32, 0.3, INK, b=0.05, n=n_(s))
            for q in (-1, 1):
                s.rod([(q * (c - 0.25), y + h + 0.2, 0), (q * (c + 0.2), y + h + 0.4, 0), (q * (c + 0.34), y + h + 0.78, 0)], 0.13, INK, seg=6, scale=[1.1, 1, 0.4])


def porch(s, x0, x1, z0, z1, y, tone=PALEW):
    """The boards along a house, on short posts: somewhere to sit."""
    deck(s, x0, z0, x1, z1, y, tone)
    if s.q < 2:
        for x in np.linspace(x0 + 0.15, x1 - 0.15, max(2, int((x1 - x0) / 1.6))):
            s.box(x - 0.08, 0, z1 - 0.25, 0.16, y, 0.16, POST, n=0)


def glow(s, x, y, z, r=0.24, h=0.6, tone=None, band=RED):
    """A paper lantern, long and ribbed."""
    t = tone or Tone(0xffd9a0, "clean", 0.8, g=0.8)
    a = np.linspace(0, 1, (7, 5, 3)[s.q])
    with s.at(x, y - h, z):
        s.lathe(None, t, smooth=[(max(0.02, r * (0.55 + 0.45 * math.sin(math.pi * v))), h * v) for v in a], seg=(10, 7, 5)[s.q])
        if s.q < 2:
            for q in (0, h):
                s.cyl(0, q - 0.03, 0, r * 0.6, 0.07, band, seg=8, n=0)
            s.rod([(0, h, 0), (0, h + 0.3, 0)], 0.015, POST, seg=3)


def tubs(s, x, z, i=0):
    if s.q < 2:
        s.cyl(x, 0, z, 0.32, 0.5, CEDAR, top=0.36, seg=10, n=0)
        s.ball(x, 0.78, z, 0.42, LEAFY.but(c=[0xf7a8c2, 0x5f9a44, 0xf4ead0][i % 3]), seg=7, rings=5)


def teaHouse(s):
    """A tea house: one low room open on two sides, boards all round, a great sweeping roof with a smaller one on top."""
    w, d = 8.6, 6.6
    porch(s, -w / 2 - 1.2, w / 2 + 1.2, -d / 2 - 0.4, d / 2 + 1.5, 0.6)
    framed(s, w, d, 0.6, 3.5, 4, 3, foot_=False)
    for x in (-3.2, -1.05, 1.05, 3.2):
        at, _ = s.face("f", w, d)
        with at:
            paper(s, x, 0.72, 1.9, 2.3, 0.05)
    for sd in "rl":
        at, _ = s.face(sd, w, d)
        with at:
            paper(s, -1.1, 0.72, 1.9, 2.3, 0.05)
            paper(s, 1.1, 0.72, 1.9, 2.3, 0.05)
    at, _ = s.face("b", w, d)
    with at:
        slats(s, 0, 1.2, 4.0, 1.4)
    for x in np.linspace(-w / 2 - 1.0, w / 2 + 1.0, 5):
        s.box(x - 0.09, 0.6, d / 2 + 1.2, 0.18, 2.75, 0.18, POST, n=0)
    top(s, w + 1.0, d + 1.6, 3.4, 1.5, over=0.9, ridge=0.55, lift=0.6)
    with s.at(0, 0, 0):
        framed(s, 4.4, 2.6, 4.5, 5.5, 3, 2, foot_=False, mid=False)
        for z, r in ((1.3, 0), (-1.3, math.pi)):
            with s.at(0, 0, z, ry=r):
                paper(s, 0, 4.85, 3.4, 0.5, 0.05, 6, 2)
        top(s, 4.4, 2.6, 5.4, 1.3, over=0.95, ridge=0.6, lift=0.45)
    if s.q < 2:
        for x in (-3.4, 0, 3.4):
            glow(s, x, 3.05, d / 2 + 1.0, 0.24, 0.62)
        for x in (-2.2, 2.2):
            s.box(x - 0.8, 0.6, d / 2 + 0.35, 1.6, 0.36, 0.7, RED, b=0.04, n=n_(s))
        s.box(-0.9, 0, d / 2 + 1.5, 1.8, 0.3, 0.6, FOOTS, b=0.05, n=n_(s))
    tubs(s, -5.0, 5.0, 0)
    tubs(s, 5.0, 5.0, 1)
    s.lay(12.6, 10.6, 7.2)


def latticeHouse(s):
    """A long town house: slatted front below, a low storey with a row of paper windows above, a roof between them."""
    w, d, h = 10.4, 7.2, 3.3
    framed(s, w, d, 0.3, h, 5, 3)
    at, _ = s.face("f", w, d)
    with at:
        for x in (-4.15, -2.07, 2.07, 4.15):
            slats(s, x, 0.75, 1.8, 2.05)
        paper(s, 0, 0.32, 1.7, 2.45, 0.05, 4, 5)
        curtain(s, 0, 2.85, 1.9, Tone(0x2f4f86, "canvas", 0.9), 0.85, 0.34)
    for sd in "rlb":
        at, W = s.face(sd, w, d)
        with at:
            for x in (-1.9, 1.9):
                paper(s, x, 1.3, 1.3, 1.2, 0.05)
    eave(s, w, d, h - 0.35, h=0.75, out=1.05)
    framed(s, w - 0.5, d - 0.5, h, 5.7, 5, 3, foot_=False)
    for sd, xs in (("f", (-3.9, -1.95, 0, 1.95, 3.9)), ("b", (-3, 0, 3)), ("r", (-1.6, 1.6)), ("l", (-1.6, 1.6))):
        at, _ = s.face(sd, w - 0.5, d - 0.5)
        with at:
            for x in xs:
                paper(s, x, h + 0.75, 1.5, 1.15, 0.05, 4, 3)
    top(s, w - 0.5, d - 0.5, 5.6, 2.3, ridge=0.68)
    if s.q < 2:
        glow(s, -1.35, 2.75, d / 2 + 0.65, 0.22, 0.56)
        glow(s, 1.35, 2.75, d / 2 + 0.65, 0.22, 0.56)
        s.box(2.0, 0, d / 2 + 0.3, 2.4, 0.42, 0.6, PALEW, b=0.04, n=n_(s))
    tubs(s, -4.6, d / 2 + 0.7, 0)
    tubs(s, -3.7, d / 2 + 0.75, 1)
    s.lay(12.8, 9.8, 8.6)


def gateHouse(s):
    """A house behind its own wall: a tiled garden wall, a roofed gate, a blossom tree leaning over."""
    with s.at(-1.2, 0, -2.4):
        framed(s, 7.6, 5.6, 0.5, 3.4, 4, 3)
        at, _ = s.face("f", 7.6, 5.6)
        with at:
            for x in (-2.85, -0.95, 0.95, 2.85):
                paper(s, x, 0.6, 1.7, 2.3, 0.05)
        for sd in "rlb":
            at, _ = s.face(sd, 7.6, 5.6)
            with at:
                paper(s, 0, 1.2, 1.8, 1.4, 0.05)
        porch(s, -3.9, 3.9, 2.8, 3.9, 0.5)
        top(s, 7.6, 5.6, 3.3, 2.5, ridge=0.6, lift=0.6)
    zf = 4.6
    for x0, x1 in ((-5.6, -1.4), (1.4, 5.6)):
        s.box(x0, 0, zf - 0.2, x1 - x0, 1.7, 0.4, CHALK, b=0.03, n=n_(s), skip="y")
        s.box(x0, 0, zf - 0.26, x1 - x0, 0.45, 0.52, FOOTS, b=0.04, n=n_(s), skip="y")
        roof(s, x1 - x0, 0.4, 1.68, 0.42, INK, 0.28, 1.0, rows=0.42, under=CEDAR, cap=RIDGE, x=(x0 + x1) / 2, z=zf, t=0.1)
    for x in (-5.4, 5.4):
        s.box(x - 0.2, 0, -5.0, 0.4, 1.7, 9.4, CHALK, b=0.03, n=n_(s), skip="y")
        roof(s, 9.4, 0.4, 1.68, 0.42, INK, 0.28, 1.0, rows=0.42, under=CEDAR, cap=RIDGE, x=x, z=-0.3, ry=math.pi / 2, t=0.1)
    for x in (-1.25, 1.25):
        s.box(x - 0.16, 0, zf - 0.16, 0.32, 2.9, 0.32, POST, n=0)
    s.box(-1.7, 2.5, zf - 0.13, 3.4, 0.26, 0.26, POST, n=0)
    for x in (-0.56, 0.56):
        s.box(x - 0.54, 0.05, zf - 0.05, 1.08, 2.4, 0.1, CEDAR, b=0.02, n=n_(s))
    top(s, 3.2, 1.0, 2.85, 0.95, over=0.75, ridge=0.72, lift=0.3)
    with s.at(3.4, 0, 1.4):
        cloudtree(s, PINK_, 5.4, 2.1, k=8, size=0.34, lean=(0.5, 0.3))
    if s.q < 2:
        glow(s, -1.75, 2.35, zf + 0.35, 0.2, 0.5)
        glow(s, 1.75, 2.35, zf + 0.35, 0.2, 0.5)
        for i in range(4):
            s.cyl(0.1 * (-1) ** i, 0, 3.6 - i * 0.85, 0.42, 0.1, FOOTS, seg=9, n=0)
    s.lay(12, 11.6, 6.8)


def bathHouse(s):
    """The bath house: a wide curved gable over the door, a tall chimney, a pool of steaming water at its side."""
    w, d, h = 9.6, 7.0, 4.2
    framed(s, w, d, 0.4, h, 5, 3)
    at, _ = s.face("f", w, d)
    with at:
        for x in (-3.84, -1.95, 1.95, 3.84):
            paper(s, x, 1.5, 1.5, 1.9, 0.05, 3, 4)
        paper(s, 0, 0.42, 1.8, 2.5, 0.05, 4, 5)
        curtain(s, 0, 3.0, 2.0, Tone(0xc8382e, "canvas", 0.9), 1.0, 0.36)
    for sd in "rlb":
        at, _ = s.face(sd, w, d)
        with at:
            for x in (-1.7, 1.7):
                slats(s, x, 2.0, 1.5, 1.3)
    top(s, w, d, h - 0.1, 3.0, ridge=0.6, lift=0.6)
    # The porch's own curved gable.
    zf = d / 2 + 1.9
    for x in (-1.9, 1.9):
        s.box(x - 0.14, 0.2, zf - 0.3, 0.28, 3.3, 0.28, POST, n=0)
    bow = lambda u: 3.35 + 1.25 * np.maximum(0, np.cos((u * 2 - 1) * math.pi / 2)) ** 1.6 + 0.35 * np.abs(u * 2 - 1) ** 4
    f = lambda u, v: np.stack([(u * 2 - 1) * 2.8, bow(u), d / 2 - 0.6 + (zf + 0.35 - d / 2 + 0.6) * (1 - v)], -1)
    n = (16, 9, 4)[s.q]
    s.sheet(f, n, 1, INK)
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.2, 0]), n, 1, CEDAR)
    s.sheet(lambda u, v: np.stack([(u * 2 - 1) * 2.8, bow(u) - 0.24 * (1 - v), 0 * u + zf + 0.36], -1), n, 1, PALEW)
    if s.q == 0:
        for u in np.linspace(0.05, 0.95, 13):
            s.rod(f(np.full(2, u), np.array([0.0, 1.0])) + (0, 0.02, 0), 0.05, INK, seg=4, caps=False)
    s.box(-2.3, 0, d / 2, 4.6, 0.24, 2.1, FOOTS, b=0.04, n=n_(s), skip="y")
    s.cyl(3.3, 3, -2.2, 0.55, 7.4, Tone(0xb5523a, "brick", 0.9), top=0.42, seg=(12, 8, 5)[s.q], n=n_(s))
    s.cyl(3.3, 10.3, -2.2, 0.52, 0.3, FOOTS, seg=(12, 8, 5)[s.q], n=n_(s))
    with s.at(-6.4, 0, 0.6):  # the pool
        a = np.linspace(0, TAU, (15, 10, 7)[s.q])[:-1]
        s.cyl(0, 0.0, 0, 1.6, 0.34, Tone(0x7fd0d8, "clean", 0.12), seg=(18, 10, 7)[s.q], n=0)
        for i, v in enumerate(a):
            r = 1.75 + 0.12 * math.sin(i * 2.3)
            s.ball(math.cos(v) * r, 0.18, math.sin(v) * r, 0.42 + 0.1 * math.sin(i * 1.7), FOOTS, sy=0.8, seg=(8, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
        if s.q < 2:
            for i, (x, z, r) in enumerate(((0.2, 0.3, 0.4), (-0.5, -0.3, 0.32), (0.5, -0.6, 0.26))):
                s.ball(x, 1.0 + i * 0.55, z, r, Tone(0xffffff, "plain", 1.0), seg=7, rings=5)
    if s.q < 2:
        for x in (-2.35, 2.35):
            glow(s, x, 3.1, zf - 0.1, 0.27, 0.7)
    s.lay(16.4, 11.2, 11)


def silkHouse(s):
    """The dyers' house: long cloths hung to dry from a high frame, a workshop with an open front."""
    with s.at(1.6, 0, -0.4):
        w, d = 7.4, 6.6
        framed(s, w, d, 0.4, 3.5, 4, 3)
        at, _ = s.face("f", w, d)
        with at:
            s.box(-1.7, 0.42, 0.03, 3.4, 2.5, 0.05, Tone(0x2a1c16, "clean", 0.9), n=0, skip="z")
            for i in range(5 if s.q < 2 else 3):
                s.cyl(-1.35 + i * 0.68, 0.45, 0.32, 0.25, 0.7 + 0.2 * (i % 2), Tone([0xe8577a, 0x2f66c0, 0xf0b42e, 0x1f9a8c, 0x8a4fb0][i], "canvas", 0.9), seg=(10, 6, 5)[s.q], n=0)
            for x in (-2.75, 2.75):
                paper(s, x, 0.9, 1.5, 1.9, 0.05)
        for sd in "rlb":
            at, _ = s.face(sd, w, d)
            with at:
                paper(s, 0, 1.3, 2.2, 1.3, 0.05, 5, 3)
        eave(s, w, d, 3.1, h=0.7, out=1.0)
        framed(s, w - 0.6, d - 0.6, 3.5, 5.6, 4, 3, foot_=False)
        for sd in "fbrl":
            at, _ = s.face(sd, w - 0.6, d - 0.6)
            with at:
                paper(s, 0, 4.2, 3.8, 1.0, 0.05, 8, 3)
        top(s, w - 0.6, d - 0.6, 5.5, 2.1, ridge=0.6)
    for x in (-6.4, -3.4):
        for z in (-2.6, 2.8):
            s.box(x - 0.1, 0, z - 0.1, 0.2, 6.4, 0.2, POST, n=0)
        s.box(x - 0.08, 6.2, -2.9, 0.16, 0.2, 6.0, POST, n=0)
    for z in (-2.2, -0.9, 0.4, 1.7):
        s.rod([(-6.6, 6.45, z), (-3.2, 6.45, z)], 0.06, PALEW, seg=(5, 3, 3)[s.q])
    for i, (z, x) in enumerate(((-2.2, -5.6), (-2.2, -4.2), (-0.9, -5.0), (0.4, -5.7), (0.4, -4.3), (1.7, -5.0))):
        c = Tone([0xe8577a, 0x2f66c0, 0xf4c23a, 0x1f9a8c, 0xf7a8c2, 0x8a4fb0][i], "canvas", 0.9)
        L = 5.2 - 0.5 * (i % 3)
        for sg in (1, -1):
            f = lambda u, v: np.stack([x + (u - 0.5) * 1.15 * sg, 6.45 - L * (1 - v), z + 0.16 * np.sin(v * 7 + i) * (1 - v) + 0.02 * sg], -1)
            s.sheet(f, (3, 2, 1)[s.q], (9, 5, 2)[s.q], c)
    s.lay(14.6, 9.6, 8.0)


def lanternShop(s):
    """The lantern maker's: a narrow two-storey shop hung with lanterns of every colour from eave to step."""
    w, d = 6.6, 6.6
    framed(s, w, d, 0.3, 3.4, 3, 3)
    at, _ = s.face("f", w, d)
    with at:
        s.pane(-1.05, 0.7, 3.6, 2.2, 0.04, "shop")
        for x in (-2.85, -1.05, 0.75):
            s.box(x - 0.07, 0.6, 0.02, 0.14, 2.4, 0.12, POST, n=0, skip="z")
        paper(s, 2.0, 0.32, 1.5, 2.5, 0.05)
        curtain(s, 2.0, 2.9, 1.6, Tone(0xc8382e, "canvas", 0.9), 0.8, 0.32, 3)
    for sd in "rlb":
        at, _ = s.face(sd, w, d)
        with at:
            paper(s, 0, 1.2, 2.0, 1.4, 0.05)
    eave(s, w, d, 3.0, h=0.7, out=1.15)
    framed(s, w - 0.6, d - 0.6, 3.4, 6.2, 3, 3, foot_=False)
    for sd in "fbrl":
        at, _ = s.face(sd, w - 0.6, d - 0.6)
        with at:
            for x in (-1.9, 0, 1.9):
                paper(s, x, 4.3, 1.5, 1.35, 0.05)
    top(s, w - 0.6, d - 0.6, 6.1, 2.6, ridge=0.45, lift=0.6)
    C = [0xff9f6a, 0xffd98a, 0xff8fa8, 0xa8e0c8, 0xffe9b8, 0xc8b0ff]
    if s.q < 2:
        for i in range(7):
            glow(s, -3.6 + i * 1.2, 2.95 - 0.1 * (i % 2), d / 2 + 0.95, 0.27, 0.7 + 0.12 * (i % 3), Tone(C[i % 6], "clean", 0.8, g=0.8))
        for i in range(4):
            glow(s, -2.4 + i * 1.6, 5.85, d / 2 + 0.35, 0.2, 0.5, Tone(C[(i + 2) % 6], "clean", 0.8, g=0.8))
    tubs(s, 3.4, d / 2 + 0.6, 0)
    s.lay(9.0, 9.2, 9.2)


def millHouse(s):
    """The rice mill: a stone foot, boards above, a race of water on posts running to its great wheel (the wheel turns: millwheel)."""
    w, d = 7.2, 6.4
    s.box(-w / 2, 0, -d / 2, w, 1.5, d, Tone(0xb3b0a6, "stone", 0.9), b=0.06, n=n_(s), skip="y")
    framed(s, w, d, 1.5, 4.6, 4, 3, foot_=False, tone=PWALL)
    at, _ = s.face("f", w, d)
    with at:
        slats(s, -2.0, 2.2, 1.9, 1.7)
        slats(s, 2.0, 2.2, 1.9, 1.7)
        s.box(-0.65, 0.1, 0, 1.3, 3.3, 0.1, CEDAR, b=0.02, n=n_(s), skip="z")
    for sd in "lb":
        at, _ = s.face(sd, w, d)
        with at:
            paper(s, 0, 2.3, 2.0, 1.4, 0.05)
    top(s, w, d, 4.5, 3.2, ridge=0.7, lift=0.4, over=1.0)
    for z in (-3.0, 3.0):
        s.box(5.35, 0, z - 0.14, 0.28, 3.1, 0.28, POST, n=0)
        s.box(4.2, 2.45, z - 0.12, 1.4, 0.24, 0.24, POST, n=0)
    s.box(3.6, 0.0, -3.4, 2.7, 0.16, 6.8, Tone(0x5fb0c8, "clean", 0.12), n=0)
    for x in (3.55, 6.2):
        s.box(x, 0, -3.5, 0.22, 0.42, 7.0, FOOTS, b=0.05, n=n_(s))
    for i, z in enumerate((3.9, 4.7)):
        s.ball(-2.4 + i * 1.0, 0.45, z - 0.2, 0.5, Tone(0xe6d8b4, "weave", 0.95), sy=0.9, seg=(9, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(13.4, 10.4, 8.4)


def kiteShop(s):
    """The kite maker's: a steep roof with its gable to the street, painted kites on the front and one flying from the ridge."""
    w, d, h = 7.2, 7.6, 3.4
    framed(s, w, d, 0.3, h, 4, 3)
    at, _ = s.face("f", w, d)
    with at:
        for x in (-2.7, 2.7):
            paper(s, x, 0.75, 1.5, 2.0, 0.05)
        s.pane(0, 0.4, 3.2, 2.4, 0.04, "shop")
        for x in (-1.65, 0, 1.65):
            s.box(x - 0.07, 0.3, 0.02, 0.14, 2.6, 0.12, POST, n=0, skip="z")
    for sd in "rlb":
        at, _ = s.face(sd, w, d)
        with at:
            for x in (-1.8, 1.8):
                paper(s, x, 1.2, 1.6, 1.4, 0.05)
    roof(s, d, w, h - 0.05, 4.4, INK, 0.9, 1.0, 0.0, 1.2, 0.42, under=CEDAR, cap=RIDGE, ry=math.pi / 2, t=0.22)
    for sg in (0, math.pi):
        with s.at(0, 0, 0, ry=sg):
            n = (7, 5, 3)[s.q]
            v = np.linspace(0, 1, n)
            half = lambda q: (w / 2 + 0.9) * (1 - q)
            pts = [(x, y) for x, y in zip(half(v), h - 0.05 + 4.4 * v ** 1.2) if x < w / 2 + 0.01] or [(0, h + 4.3)]
            line = [(-w / 2, h), (w / 2, h), *[(p[0], p[1] - 0.12) for p in pts], *[(-p[0], p[1] - 0.12) for p in pts[::-1][1:]]]
            s.m.slab(line, d / 2 - 0.2, 0.18, PWALL, b=0, r=0.0, n=1, bn=1)
            with s.at(0, 0, d / 2):
                paper(s, 0, h + 0.7, 2.0, 1.3, 0.0, 5, 3)
                s.box(-2.4, h + 0.3, -0.02, 4.8, 0.2, 0.12, POST, n=0)
    eave(s, w, d, h - 0.45, h=0.55, out=0.95, sides="f")
    if s.q < 2:
        for x, y, c, e in ((-2.5, 4.35, 0xf0633c, 0x2f66c0), (2.5, 4.3, 0x1f9a8c, 0xf4c23a), (0, 6.0, 0xe8577a, 0xffffff)):
            for k, (r, t) in enumerate(((0.72, c), (0.4, e))):
                z = d / 2 + 0.16 + k * 0.03
                s.quad((x - r, y, z), (x, y - r * 1.3, z), (x + r, y, z), (x, y + r, z), Tone(t, "canvas", 0.9))
            s.rod([(x, y - 0.9, d / 2 + 0.18), (x + 0.12, y - 1.3, d / 2 + 0.25), (x - 0.05, y - 1.7, d / 2 + 0.2)], 0.03, Tone(e, "canvas", 0.9), seg=4)
        glow(s, -3.3, 2.7, d / 2 + 0.75, 0.22, 0.55)
        glow(s, 3.3, 2.7, d / 2 + 0.75, 0.22, 0.55)
    s.lay(9.4, 9.8, 8.6)


def courtHouse(s):
    """An L of two rooms round a small garden of raked stones, a pine on a rock, a bench under the eave."""
    with s.at(-2.9, 0, -0.2):
        framed(s, 4.8, 8.6, 0.5, 3.4, 3, 4)
        for sd in "frlb":
            at, W = s.face(sd, 4.8, 8.6)
            with at:
                for x in ((-1.1, 1.1) if sd in "fb" else (-2.9, -0.95, 0.95, 2.9)):
                    paper(s, x, 0.62, 1.7, 2.2, 0.05)
        top(s, 8.6, 4.8, 3.3, 2.3, ridge=0.62, ry=math.pi / 2)
    with s.at(2.6, 0, -2.3):
        framed(s, 6.2, 4.4, 0.5, 3.0, 3, 2)
        at, _ = s.face("f", 6.2, 4.4)
        with at:
            for x in (-2.0, 0.0, 2.0):
                paper(s, x, 0.62, 1.8, 2.0, 0.05)
        at, _ = s.face("b", 6.2, 4.4)
        with at:
            slats(s, 0, 1.2, 3.0, 1.2)
        porch(s, -3.1, 3.1, 2.2, 3.2, 0.5)
        top(s, 6.2, 4.4, 2.9, 1.9, ridge=0.62)
    s.box(-0.3, 0, 1.0, 6.2, 0.14, 3.4, Tone(0xe6e0d0, "gravel", 1.0), b=0.03, n=n_(s), skip="y")
    if s.q == 0:
        for i in range(9):
            s.box(-0.1, 0.13, 1.25 + i * 0.36, 5.8, 0.03, 0.12, Tone(0xf3eee0, "gravel", 1.0), n=0)
    for x, z, r in ((1.2, 2.2, 0.55), (1.95, 2.6, 0.36), (4.4, 3.2, 0.42)):
        s.ball(x, 0.25, z, r, FOOTS, sy=0.85, seg=(9, 6, 5)[s.q], rings=(7, 5, 3)[s.q])
    with s.at(4.3, 0.1, 2.2):
        cloudtree(s, (0x2c5f3a, 0x4a8a4a, 0x86b45c), 3.1, 1.25, k=6, size=0.22, lean=(-0.5, 0.2), r=0.14)
    s.lay(12, 10.4, 6.4)


# ---------- The blossom city ----------

def eaveFlats(s):
    """Flats that keep the old roofs: a tiled skirt over every floor, slatted balconies, a blossom terrace on top."""
    w, d, fh = 13.6, 9.4, 3.3
    q = s.q
    for i in range(5):
        y = i * fh
        k = 0.45 * i
        s.q = q if i < 2 else max(1, q)
        framed(s, w - k, d - k, y + (0.3 if i == 0 else 0), y + fh, 5, 4, foot_=i == 0, mid=False)
        for sd, n, L in (("f", 5, w - k), ("b", 5, w - k), ("r", 4, d - k), ("l", 4, d - k)):
            at, _ = s.face(sd, w - k, d - k)
            with at:
                for j in range(n):
                    x = (j - (n - 1) / 2) * L / n
                    if i == 0:
                        slats(s, x, 0.6, L / n - 0.45, 2.1) if (j % 2) else s.pane(x, 0.5, L / n - 0.35, 2.3, 0.05, "shop")
                    else:
                        paper(s, x, y + 0.75, L / n - 0.5, 1.75, 0.05, 4, 3) if (j + i) % 4 else s.pane(x, y + 0.75, L / n - 0.5, 1.75, 0.05)
        if i < 4:
            eave(s, w - k, d - k, y + fh - 0.45, h=0.6, out=1.0)
    s.q = q
    top(s, w - 1.8, d - 1.8, 5 * fh - 0.1, 3.0, ridge=0.62, lift=0.8)
    s.lay(15.8, 11.6, 20.6)


def screenFlats(s):
    """New flats in pale timber: deep frames of screens that slide, whole floors cut back for blossom trees."""
    w, d, fh = 14.4, 8.8, 3.2
    q = s.q
    for i in range(6):
        y = i * fh
        cut = i in (2, 4)
        W, D, z = (w - 5.0, d - 1.0, -0.4) if cut else (w, d, 0)
        x0 = (-2.4 if i == 2 else 2.4) if cut else 0
        with s.at(x0, 0, z):
            for sd, L in (("f", W), ("b", W), ("r", D), ("l", D)):
                at, _ = s.face(sd, W, D)
                with at:
                    n = max(3, int(L / 1.75))
                    if s.q == 2:
                        s.pane(0, y + 0.2, L, fh - 0.2, 0, "shop" if i == 0 else "room")
                    if s.q < 2:
                        for j in range(n):
                            xx = (j + 0.5 - n / 2) * L / n
                            s.pane(xx, y + 0.2, L / n, fh - 0.2, 0, "shop" if i == 0 else "room")
                            if (j * 5 + i * 3) % 4 != 0 and i > 0:
                                slats(s, xx, y + 0.3, L / n - 0.1, fh - 0.5, 0.14, PALEW, 0.2)
                    elif i % 2:
                        slats(s, 0, y + 0.4, L * 0.7, fh - 0.7, 0.1, PALEW, 0.5)
        s.box(-w / 2 - 0.4, y + fh - 0.16, -d / 2 - 0.4, w + 0.8, 0.34, d + 0.8, PALEW if i % 2 else CHALK, b=0.04, n=n_(s))
        if cut:
            for k, x in enumerate((4.6, 6.2) if i == 2 else (-4.6, -6.2)):
                with s.at(x, y + 0.15, 1.6 - k * 3.4):
                    s.q = max(1, q)
                    cloudtree(s, PINK_, 2.9, 1.35, k=5, size=0.34, r=0.1)
                    s.q = q
    s.box(-w / 2 - 0.2, 0, -d / 2 - 0.2, w + 0.4, 0.22, d + 0.4, FOOTS, b=0.03, n=n_(s), skip="y")
    top(s, w * 0.6, d * 0.6, 6 * fh + 0.1, 1.9, ridge=0.6, lift=0.5)
    s.lay(16, 10.4, 22)


def longHall(s):
    """The town's hall: a very long roof that sweeps nearly to the ground at its ends, a second above, wide steps."""
    w, d = 25.0, 11.0
    s.box(-w / 2 - 1.6, 0, -d / 2 - 1.6, w + 3.2, 1.2, d + 3.2, FOOTS, b=0.08, n=n_(s), skip="y")
    framed(s, w - 3, d - 2, 1.2, 5.6, 9, 4, foot_=False)
    for sd, n, L in (("f", 9, w - 3), ("b", 9, w - 3), ("r", 4, d - 2), ("l", 4, d - 2)):
        at, _ = s.face(sd, w - 3, d - 2)
        with at:
            for j in range(n):
                paper(s, (j - (n - 1) / 2) * L / n, 1.35, L / n - 0.36, 3.3, 0.05, 4, 6)
    for x in np.linspace(-w / 2 + 0.3, w / 2 - 0.3, 10):
        for z in (-d / 2 - 0.1, d / 2 + 0.1):
            s.cyl(x, 1.2, z, 0.26, 4.3, RED, seg=(10, 6, 4)[s.q], n=0)
    top(s, w, d + 0.6, 5.3, 3.4, over=1.7, ridge=0.6, lift=1.2, pw=1.4)
    framed(s, w * 0.52, d * 0.42, 8.0, 10.2, 7, 3, foot_=False, mid=False)
    for z, r in ((d * 0.21, 0), (-d * 0.21, math.pi)):
        with s.at(0, 0, z, ry=r):
            for j in range(7):
                paper(s, (j - 3) * w * 0.52 / 7, 8.7, w * 0.52 / 7 - 0.4, 1.0, 0.05, 3, 2)
    top(s, w * 0.52, d * 0.42, 10.1, 2.8, over=1.5, ridge=0.62, lift=0.9, pw=1.4)
    for i in range(4):
        s.box(-3.6, 0, d / 2 + 1.6, 7.2, 0.3 * (4 - i), 0.4 * (i + 1), FOOTS, b=0.03, n=n_(s), skip="y")
    if s.q < 2:
        for x in (-8.3, -5.5, 5.5, 8.3):
            glow(s, x, 4.9, d / 2 + 0.6, 0.42, 1.1)
    s.lay(30, 17, 14.4)


def petalTower(s):
    """Five petals of glass round a stem, turning as they climb and opening at the top."""
    n, fh, k = 25, 3.2, (30, 20, 10)[s.q]
    P0 = lambda j: 6.6 * (1 - 0.34 * math.sin(min(1, j / n * 1.15) * math.pi * 0.62)) * (1 + (0.34 * max(0, (j / n - 0.72) / 0.28) ** 2))

    def at(j):
        a = np.arange(k) / k * TAU
        r = P0(j) * (0.86 + 0.16 * np.cos(5 * a))
        b = a + 0.9 * j / n
        return np.stack([np.sin(b) * r, np.cos(b) * r], 1)
    foot(s, 12, 4.4, CHALK, 4)
    loft(s, at, 4.4, n, fh, Tone(0xffeaf0, "curtain", 1.0))
    ribs(s, at, 4.4, n, fh, range(0, k, k // 10), Tone(0xf7b6cb, "clean", 0.5), 0.22, 0.1)
    for j in range(0, n + 1, (1, 3, 6)[s.q]):
        plate(s, at(j), 4.4 + j * fh - 0.14, 0.24, CHALK, 0.22)
    H = 4.4 + n * fh
    for i in range(5):
        a = i / 5 * TAU + 0.9
        r = P0(n) * 0.72
        with s.at(math.sin(a) * r, H + 0.1, math.cos(a) * r, ry=a):
            q = s.q
            s.q = max(1, q)
            cloudtree(s, PINK_, 4.4, 2.0, k=6, size=0.4, r=0.16)
            s.q = q
    s.lay(16, 16, H + 5)


def terraceTower(s):
    """A slim tower in dark timber and glass that steps back three times; pink trees stand on every step."""
    fh, y = 3.2, 0.5
    s.box(-7.2, 0, -7.2, 14.4, 0.5, 14.4, FOOTS, b=0.05, n=n_(s), skip="y")
    for i, (w, m, dx, dz) in enumerate(((12.6, 7, 0, 0), (10.2, 7, -1.0, -1.0), (7.8, 7, 0.0, -1.6), (5.4, 5, 0.6, -1.0))):
        sq = np.array([[-1, 1], [1, 1], [1, -1], [-1, -1]]) * w / 2 + (dx, dz)
        k = (6, 3, 1)[s.q]
        pts = np.concatenate([sq[a] + (sq[(a + 1) % 4] - sq[a]) * (np.arange(k) / k)[:, None] for a in range(4)])
        loft(s, lambda j: pts, y, m, fh)
        ribs(s, lambda j: pts, y, m, fh, range(len(pts)), CEDAR, 0.18, 0.1)
        for j in range(0, m, (1, 2, 4)[s.q]):
            plate(s, sq, y + j * fh - 0.12, 0.22, PALEW, 0.3)
        y += m * fh
        plate(s, sq, y - 0.1, 0.4, CHALK, 0.55)
        if i < 3:
            q = s.q
            s.q = max(1, q)
            for x, z in ((w / 2 - 1.3 + dx, w / 2 - 1.2 + dz), (w / 2 - 1.2 + dx, dz - 1.0), (dx - w / 2 + 2.0, w / 2 - 1.0 + dz)):
                with s.at(x, y + 0.3, z):
                    cloudtree(s, PINK_, 3.6, 1.7, k=5, size=0.42, r=0.13)
            s.q = q
    top(s, 5.4, 5.4, y + 0.25, 3.4, over=1.4, ridge=0.35, lift=1.0, pw=1.6, x=0.6, z=-1.0)
    s.lay(15, 15, y + 4.4)


def fanTower(s):
    """A tower folded like a paper fan: narrow at its foot, spreading as it rises, pale ribs on every fold."""
    n, fh = 24, 3.2
    m = (12, 8, 4)[s.q]

    def at(j):
        u = j / n
        w = 5.2 + 4.2 * u ** 1.5
        x = np.linspace(-w, w, m + 1)
        zig = np.where(np.arange(m + 1) % 2 == 0, 0.0, 0.9)
        bow = 1.6 * (1 - (x / w) ** 2)
        f = np.stack([x, 2.6 + zig + bow], 1)
        b = np.stack([x[::-1], -2.6 - 0 * x], 1)
        return np.concatenate([f, b[:: m]])
    foot(s, 9.4, 4.4, CEDAR, 3, 5.6)
    loft(s, at, 4.4, n, fh)
    ribs(s, at, 4.4, n, fh, range(0, m + 1, 2), CHALK, 0.26, 0.05)
    ribs(s, at, 4.4, n, fh, [m + 1, m + 2], CHALK, 0.3, 0.05)
    for j in range(3, n, (3, 6, 12)[s.q]):
        plate(s, at(j), 4.4 + j * fh - 0.14, 0.26, PALEW, 0.14)
    plate(s, at(n), 4.4 + n * fh - 0.1, 1.0, RED, 0.3)
    s.lay(20, 9, 4.4 + n * fh + 2)


def greatTree(s):
    # (Nobody comes closer to it than thirty metres: its nearest size is the middle one, with more blossom.)
    q, s.q = s.q, max(1, s.q)
    _great(s, q)
    s.q = q


def _great(s, near):
    """The landmark: one enormous old blossom tree on a mound, its low arms held up on props, a tea platform wound round it."""
    v = np.linspace(0, 1, (8, 5, 4)[s.q])
    s.lathe(None, Tone(0x9cc46a, "turf", 0.95), smooth=np.stack([np.maximum(0.01, 17 * (1 - v)), -1.2 + 4.6 * np.sin(v * math.pi / 2)], 1), seg=(36, 20, 10)[s.q], bump=(lambda y, a: 0.5 * np.sin(a * 3) + 0.3 * np.sin(a * 7)) if s.q < 2 else None)
    bark = Tone(0x5c4338, "bark", 0.95)
    with s.at(0, 2.8, 0):
        for i in range(7):  # roots
            a = i / 7 * TAU
            s.rod([(math.cos(a) * 1.0, 1.4, math.sin(a) * 1.0), (math.cos(a) * 2.3, 0.35, math.sin(a) * 2.3), (math.cos(a) * 4.0, -0.7, math.sin(a) * 4.0)], 0.7, bark, seg=(8, 5, 4)[s.q], scale=[1.1, 0.8, 0.35])
        s.rod([(0, 0, 0), (0.5, 3.4, 0.2), (-0.3, 7.2, -0.1), (0.4, 11.0, 0.2)], 1.65, bark, seg=(14, 8, 6)[s.q], scale=[1.1, 0.95, 0.8, 0.45])
        ends = []
        n = (26, 22, 12)[s.q]
        for i in range(n):
            u = (i + 0.5) / n
            a = i * 2.39996
            r = 15.0 * math.sqrt(1 - u ** 1.5) * (0.62 + 0.38 * ((i * 0.618) % 1))
            y = 5.8 + 11.4 * u + 1.0 * math.sin(i * 1.9) - (1.6 if u < 0.3 else 0)
            p = np.array([math.cos(a) * r, y, math.sin(a) * r])
            ends.append((p, 3.7 - 1.0 * abs(u - 0.4) + 0.5 * math.sin(i * 2.3)))
            if u < 0.75:
                b = np.array([0, 4.2 + 5.6 * u, 0])
                m = b + (p - b) * 0.55 + (0, 1.2, 0)
                s.rod([b, m, p - (0, 0.8, 0)], 0.62, bark, seg=(7, 4, 3)[s.q], scale=[1.0, 0.6, 0.2])
            if s.q < 2 and i < 8 and r > 8:
                s.rod([(p[0] * 0.92, y - 1.2, p[2] * 0.92), (p[0] * 0.96, -2.4, p[2] * 0.96)], 0.16, POST, seg=5)
        crown(s.m, s.q, ends, (0xe06a94, 0xf59cba, 0xffe0ea), (0.95, 0.9, 2.0)[s.q], (0.2, 0.42 if near == 0 else 0.3, 0.3)[s.q], 0.62)
    # The tea platform: boards in a ring round the trunk, red mats, a rail, lanterns in the branches.
    k = (16, 10, 8)[s.q]
    for i in range(k):
        a0, a1 = i / k * TAU, (i + 1) / k * TAU
        p = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r)
        s.quad(p(a0, 7.4, 4.2), p(a1, 7.4, 4.2), p(a1, 3.0, 4.2), p(a0, 3.0, 4.2), PALEW)
        s.quad(p(a0, 7.4, 3.8), p(a1, 7.4, 3.8), p(a1, 7.4, 4.2), p(a0, 7.4, 4.2), CEDAR)
        s.rod([p(a0, 7.1, 0.6), p(a0, 7.1, 5.1)], 0.12, POST, seg=(5, 3, 3)[s.q])
        if i != 0:
            s.rod([p(a0, 7.1, 5.05), p(a1, 7.1, 5.05)], 0.07, RED, seg=(5, 3, 3)[s.q])
        if s.q < 2 and i % 2:
            with s.at(math.sin(a0) * 5.4, 4.2, math.cos(a0) * 5.4, ry=a0):
                s.box(-0.9, 0, -0.5, 1.8, 0.4, 1.0, RED, b=0.04, n=n_(s))
    for i in range(5):
        s.box(-1.2, 0.3, 7.4, 2.4, 0.7 * (5 - i), 0.55 * (i + 1), PALEW, n=0, skip="y")
    if s.q < 2:
        for i in range(14):
            a = i * 2.4
            r = 5.0 + (i % 4) * 2.4
            glow(s, math.sin(a) * r, 8.2 + (i % 3) * 0.7, math.cos(a) * r, 0.42, 1.0)
    s.lay(36, 36, 25)


NEAR = [teaHouse, latticeHouse, gateHouse, bathHouse, silkHouse, lanternShop, millHouse, kiteShop, courtHouse]
BLOCKS = [eaveFlats, screenFlats, longHall, petalTower, terraceTower, fanTower, greatTree]
