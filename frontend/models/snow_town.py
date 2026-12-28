"""
The mountain town's houses, built again for phase 38 (depth.py): larch and stone under wide roofs, carved galleries,
painted plaster with an oriel, a mill with its wheel frozen, a hay store on stone feet, a sledge maker's, a turret.
"""
import math

from arch import LEAFY, PBRICK, SLATE, STEEL
from depth import *  # noqa: F401,F403
from places import PPLANK

BEAM = Tone(0x4c3322, "wood", 0.7)
LOG = Tone(0x8a5c36, "wood", 0.7)
OLDLOG = Tone(0x6f4a30, "wood", 0.8)
PSTONE = Tone(0xd9d4cc, "stone", 0.9)
FIELD = Tone(0x8b8f96, "stone", 0.85)
PALEW = Tone(0xf5efe2, "planks", 0.6)
CREAM = Tone(0xf6efe0, "concrete", 0.85)
SHAKE = Tone(0x6a5648, "slate", 0.85)
VERDI = Tone(0x5f9c8c, "seam", 0.55, 0.25)
ICE = Tone(0xcfe6f2, "clean", 0.12)
PINE = Tone(0x2f6a4c, "planks", 0.6)
BERRY = Tone(0xa83a30, "planks", 0.6)
BLUE = Tone(0x2f5f8f, "planks", 0.6)
OCHRE = Tone(0xd9a24a, "planks", 0.6)


def alp(s, w, d, y, h, over=1.2, wall=PPLANK, tone=SHAKE, ridge="z", x=0.0, z=0.0, ice=True):
    """A wide alpine roof: thick, far over the walls, carved beam ends under the gable, icicles along its edge."""
    with s.at(x, 0, z, ry=0 if ridge == "z" else math.pi / 2):
        W, D = (w, d) if ridge == "z" else (d, w)
        s.gable(W, D, y, h, tone, wall=wall, ridge="z", over=over, t=0.32)
        if s.q == 2:
            return
        for sg in (-1, 1):
            for k in (-1.0, -0.5, 0.0, 0.5, 1.0) if s.q == 0 else (-1.0, 0.0, 1.0):
                yy = y + h * (1 - abs(k)) - (0.36 if k == 0 else 0.16)
                s.cbox(k * (W / 2 - 0.1), yy, sg * (D / 2 + over * 0.45), 0.2, 0.24, over * 0.9, BEAM, b=0.02, n=n_(s))
        if ice and s.q == 0:
            drop = h * over / (W / 2)
            for sg in (-1, 1):
                for i in range(int(D / 0.55)):
                    L = 0.16 + 0.42 * abs(math.sin(i * 2.7 + sg)) ** 2
                    if i % 5 == 3:
                        continue
                    s.cyl(sg * (W / 2 + over - 0.06), y - drop - L - 0.04, -D / 2 + 0.3 + i * 0.55, 0.004, L, ICE, seg=5, n=0, b=0, top=0.055)


def logs(s, w, d, y0, y1, tone=LOG):
    """Log ends crossing at the corners."""
    if s.q == 2:
        return
    n = int((y1 - y0) / 0.36)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for i in range(n if s.q == 0 else 0):
                y = y0 + 0.18 + i * (y1 - y0) / n
                if i % 2:
                    s.rod([(sx * (w / 2 - 0.1), y, sz * (d / 2 - 0.12)), (sx * (w / 2 + 0.3), y, sz * (d / 2 - 0.12))], 0.16, tone, seg=7)
                else:
                    s.rod([(sx * (w / 2 - 0.12), y, sz * (d / 2 - 0.1)), (sx * (w / 2 - 0.12), y, sz * (d / 2 + 0.3))], 0.16, tone, seg=7)
            if s.q == 1:
                s.cbox(sx * (w / 2 + 0.02), y0, sz * (d / 2 + 0.02), 0.3, y1 - y0, 0.3, tone, n=0)


def berries(s, x, y, w, z=0.0):
    s.box(x - w / 2, y, z, w, 0.24, 0.28, BEAM, b=0.02, n=n_(s), skip="z")
    for i in range(int(w / 0.34) if s.q == 0 else 0):
        s.ball(x - w / 2 + 0.17 + i * 0.34, y + 0.3, z + 0.14, 0.18, LEAFY.but(c=[0x3f7a3c, 0xd0402e, 0x4f8a44][i % 3]), seg=6, rings=4)


def gallery(s, W, y, out=1.3, tone=OLDLOG, posts=4, h=2.6, box=True):
    """A gallery of cut boards all along a front (call it standing at the face)."""
    s.box(-W / 2, y - 0.16, 0, W, 0.18, out, tone, b=0.02, n=n_(s), skip="z")
    if s.q == 2:
        s.box(-W / 2, y, out - 0.12, W, 0.95, 0.12, tone, n=0, skip="y")
        return
    n = max(2, int(W / 2.2))
    for i in range(n + 1):
        bracket(s, -W / 2 + 0.12 + i * (W - 0.24) / n, y - 0.16, out * 0.86, 0.75, tone, 0.14)
    b = int(W / (0.3 if s.q == 0 else 0.9))
    for i in range(b):  # boards, each cut to a waist
        x = -W / 2 + (i + 0.5) * W / b
        k = W / b
        if s.q == 0:
            for (yy, hh, ww) in ((0.0, 0.3, 0.86), (0.3, 0.2, 0.5), (0.5, 0.34, 0.86)):
                s.box(x - k * ww / 2, y + yy, out - 0.09, k * ww, hh, 0.06, tone, n=0)
        else:
            s.box(x - k * 0.45, y, out - 0.09, k * 0.9, 0.84, 0.06, tone, n=0)
    s.box(-W / 2 - 0.04, y + 0.84, out - 0.16, W + 0.08, 0.12, 0.2, BEAM, b=0.02, n=n_(s))
    for sg in (-1, 1):
        s.box(sg * (W / 2 - 0.04) - 0.04, y, 0, 0.08, 0.9, out - 0.1, tone, n=0)
    for i in range(posts if h else 0):
        x = -W / 2 + 0.1 + i * (W - 0.2) / (posts - 1)
        s.box(x - 0.08, y, out - 0.18, 0.16, h, 0.16, BEAM, b=0.02, n=n_(s), skip="y")
    if box:
        for i in range(posts - 1):
            berries(s, -W / 2 + (i + 0.5) * W / (posts - 1), y + 0.72, W / (posts - 1) * 0.72, out - 0.02)


def woodstack(s, x, z, w=2.2, h=1.3):
    if s.q == 2:
        s.box(x - w / 2, 0, z - 0.4, w, h, 0.8, LOG, n=0)
        return
    r = 0.15 if s.q == 0 else 0.3
    for j in range(int(h / (r * 1.8))):
        for i in range(int(w / (r * 2))):
            s.rod([(x - w / 2 + r + i * r * 2 + (j % 2) * r * 0.6, r + j * r * 1.75, z - 0.42), (x - w / 2 + r + i * r * 2 + (j % 2) * r * 0.6, r + j * r * 1.75, z + 0.42)], r * 0.94, [LOG, OLDLOG][(i * 3 + j) % 4 == 0], seg=7 if s.q == 0 else 5)


def skis(s, x, y, n=2):
    for i in range(n if s.q == 0 else 0):
        for q in (0, 0.13):
            s.box(x + i * 0.42 + q, y, 0.16, 0.09, 1.95, 0.04, Tone([0xd0402e, 0x2f7fd0, 0xf0a52e][i % 3], "clean", 0.3), n=0)


def greatChalet(s):
    """The great chalet: stone below, two galleries of cut boards, a deep gable with a little loggia under its point."""
    w, d, g, f1, f2 = 10.4, 9.0, 3.1, 5.9, 8.6
    storey(s, w, d, 0, g, FIELD, {"f": [door(-1.0, 0.1, 1.3, 2.4, "low", tone=PINE, band=True), win(-3.6, 1.1, 1.3, 1.3, "low", tone=PALEW, shut=(170, 172), shut_tone=PINE), win(1.6, 1.1, 1.3, 1.3, "low", tone=PALEW), win(3.8, 1.1, 1.3, 1.3, "low", tone=PALEW)], "r": [win(-2, 1.1, 1.1, 1.2, tone=PALEW), win(2, 1.1, 1.1, 1.2, tone=PALEW)], "l": [win(-2, 1.1, 1.1, 1.2, tone=PALEW), win(2, 1.1, 1.1, 1.2, tone=PALEW)], "b": [win(0, 1.1, 1.1, 1.2)]}, trim=CREAM, deep=0.5)
    for a, b in ((g, f1), (f1, f2)):
        o = [win(x, a + 0.75, 1.15, 1.35, tone=PALEW, shut=(172, 172), shut_tone=PINE) for x in (-3.5, 3.5)] + ([door(0, a + 0.12, 1.5, 2.15, tone=PALEW, plain=True)] if a == g else [win(-1.1, a + 0.75, 1.0, 1.35, tone=PALEW), win(1.1, a + 0.75, 1.0, 1.35, tone=PALEW)])
        sd = [win(x, a + 0.75, 1.0, 1.3, tone=PALEW, shut=(172, 165), shut_tone=PINE) for x in (-2.6, 0.2, 2.8)]
        storey(s, w, d, a, b, PPLANK, {"f": o, "r": sd, "l": sd, "b": [win(-2, a + 0.75, 1.0, 1.3), win(2, a + 0.75, 1.0, 1.3)]}, trim=PALEW, deep=0.28)
    logs(s, w, d, g, f2, OLDLOG)
    s.cbox(0, g - 0.14, 0, w + 0.24, 0.26, d + 0.24, BEAM, b=0.04, n=n_(s))
    alp(s, w, d, f2, 3.4, 1.7)
    at, W = s.face("f", w, d)
    with at:
        gallery(s, W + 0.5, g + 0.14, 1.45, posts=5, h=2.7)
        gallery(s, W - 0.4, f1 + 0.12, 1.2, posts=4, h=0)
        s.pane(0, f2 + 0.5, 1.6, 1.3, -0.02 + 0.06)
        if s.q < 2:
            for x in (-0.85, 0, 0.85):
                s.box(x - 0.05, f2 + 0.45, 0.0, 0.1, 1.4, 0.12, PALEW, n=0, skip="z")
            for y in (f2 + 0.4, f2 + 1.8):
                s.box(-0.95, y, 0, 1.9, 0.12, 0.2, PALEW, n=0, skip="z")
        wall_lamp(s, 0.1, 2.5, 0.5, 0)
        s.box(-1.9, 0, 0, 1.8, 0.16, 0.9, FIELD, b=0.03, n=n_(s), skip="yz")
        skis(s, 2.45, 0.05, 2)
    with s.at(w / 2, 0, 0, ry=math.pi / 2):
        woodstack(s, 0, 0.5, 2.6, 1.0)
    s.chimney(2.6, -1.4, f2 + 1.0, 2.9, tone=FIELD)
    s.lay(w + 2, d + 3, f2 + 4)


def logHut(s):
    """A cabin of whole logs with a porch on posts, a stone chimney up one end, a bench, a stack of wood, a sledge. (Its base goes deep: some stand on a slope.)"""
    w, d, h = 7.6, 5.8, 2.9
    s.box(-w / 2 - 0.15, -3.4, -d / 2 - 0.15, w + 0.3, 3.85, d + 0.3 + 1.7, FIELD, b=0.05, n=n_(s), skip="y")
    storey(s, w, d, 0.45, h + 0.45, LOG, {"f": [door(0.2, 0.5, 1.05, 2.1, tone=BERRY, band=True), win(-2.2, 1.35, 1.2, 1.1, tone=PALEW, shut=(170, 172), shut_tone=BERRY), win(2.5, 1.35, 1.2, 1.1, tone=PALEW, shut=(172, 172), shut_tone=BERRY)], "r": [win(0, 1.35, 1.1, 1.1, tone=PALEW)], "l": [], "b": [win(0, 1.35, 1.1, 1.1)]}, trim=PALEW, deep=0.34)
    if s.q == 0:  # round logs on its walls, round the openings
        for z in (-d / 2, d / 2):
            for i in range(8):
                y = 0.65 + i * 0.36
                spans = [(-w / 2, w / 2)] if z < 0 or not 1.2 < y < 2.75 else [(-w / 2, -3.0), (-1.35, -0.6), (0.95, 1.7), (3.25, w / 2)]
                for a, b in spans:
                    if z < 0 and 1.2 < y < 2.75:
                        continue
                    s.rod([(a, y, z), (b, y, z)], 0.15, LOG, seg=8, caps=False)
    logs(s, w, d, 0.45, h + 0.45)
    y = h + 0.45
    alp(s, w, d + 1.6, y, 2.5, 0.9, wall=LOG, z=0.8, ridge="z")
    with s.at(0, 0, d / 2):
        if s.q < 2:
            for x in (-w / 2 + 0.2, -1.2, 1.4, w / 2 - 0.2):
                s.cyl(x, 0.45, 1.5, 0.15, h, OLDLOG, seg=seg(s, 9, 6), n=0, b=0)
            rails(s, [(-w / 2 + 0.2, 1.5), (-1.2, 1.5)], 0.45, OLDLOG, "cross")
            rails(s, [(1.4, 1.5), (w / 2 - 0.2, 1.5)], 0.45, OLDLOG, "cross")
            s.box(-3.0, 0.85, 0.1, 1.6, 0.1, 0.45, LOG, b=0.02, n=n_(s))
            for x in (-2.9, -1.6):
                s.box(x, 0.45, 0.14, 0.1, 0.4, 0.36, LOG, n=0)
            lantern(s, 0.1, h + 0.1, 1.2, 0.2, 0)
        s.box(-0.8, 0, 1.75, 2.0, 0.24, 0.5, FIELD, b=0.03, n=n_(s), skip="yz")
    s.cbox(-w / 2 - 0.55, 0, -0.6, 1.2, h + 3.2, 1.5, FIELD, b=0.06, n=n_(s), cut=1.0 if s.q == 0 else 0)
    s.cbox(-w / 2 - 0.55, h + 3.2, -0.6, 1.4, 0.2, 1.7, FIELD, b=0.04, n=n_(s))
    with s.at(w / 2, 0, -0.4, ry=math.pi / 2):
        woodstack(s, 0, 0.75, 2.6, 1.5)
    s.lay(w + 2.4, d + 4, h + 4)


def hayStore(s):
    """The hay store: a dark old barn standing on stone feet, wider above than below, hay in its loft door, a ladder."""
    w, d = 7.0, 6.4
    s.box(-2.7, 0, -2.6, 5.4, 1.5, 4.6, FIELD, b=0.05, n=n_(s), cut=1.0 if s.q == 0 else 0)
    if s.q < 2:
        s.box(-0.8, 0, 1.98, 1.6, 1.3, 0.06, SOOT, n=0)
        for x in (-3.0, 0, 3.0):
            for z in (-2.7, 2.7):
                s.cyl(x, 0, z, 0.24, 1.5, FIELD, seg=seg(s, 9, 6), top=0.17, n=0, b=0)
                s.cyl(x, 1.5, z, 0.52, 0.16, FIELD, seg=seg(s, 12, 7), n=1 if s.q == 0 else 0)
    storey(s, w, d, 1.75, 4.5, OLDLOG, {"f": [door(-1.2, 1.85, 1.2, 1.95, tone=LOG, band=True), win(1.7, 2.7, 0.9, 0.8, tone=LOG, bars=True)], "r": [win(0, 2.8, 0.7, 0.7, tone=LOG, bars=True)], "l": [win(0, 2.8, 0.7, 0.7, tone=LOG, bars=True)], "b": []}, trim=OLDLOG, deep=0.26)
    storey(s, w + 0.7, d + 0.7, 4.5, 6.9, OLDLOG, {"f": [gap(0, 4.75, 2.2, 1.9)], "r": [], "l": [], "b": []}, trim=OLDLOG, deep=0.26)
    logs(s, w, d, 1.75, 4.5, OLDLOG)
    logs(s, w + 0.7, d + 0.7, 4.5, 6.9, OLDLOG)
    alp(s, w + 0.7, d + 0.7, 6.9, 2.5, 1.2, wall=OLDLOG)
    with s.at(0, 0, d / 2 + 0.35):
        beams(s, w + 0.7, 4.4, -0.3, 0.4, 0.8)
        HAY = Tone(0xd9b45a, "weave", 0.95)
        s.quad((-1.5, 4.75, -0.9), (1.5, 4.75, -0.9), (1.5, 6.8, -0.9), (-1.5, 6.8, -0.9), SOOT)
        for i in range(7 if s.q == 0 else 3):
            s.ball(-0.8 + (i % 4) * 0.52, 4.95 + (i // 4) * 0.5, -0.32, 0.5, HAY, seg=8, rings=5, sy=0.8)
        if s.q < 2:
            for x in (-0.3, 0.3):
                s.rod([(x + 0.5, 0, 1.6), (x + 0.5, 5.1, 0.1)], 0.06, LOG, seg=5)
            for i in range(11 if s.q == 0 else 0):
                u = (i + 0.6) / 11
                s.rod([(0.2, 5.1 * u, 1.6 - 1.5 * u), (0.8, 5.1 * u, 1.6 - 1.5 * u)], 0.04, LOG, seg=4)
    with s.at(-1.2, 0, d / 2):
        s.box(-0.8, 1.6, 0, 1.6, 0.14, 0.9, LOG, b=0.02, n=n_(s), skip="z")
        stairs(s, -0.75, 0, 1.6, 0.0, 0.85, LOG, -1, 0.3)
    s.lay(w + 2, d + 3, 9.6)


def paintedHouse(s):
    """A plastered town house: a bay that climbs two floors under a copper cap, painted frames, a shop, a stepped-in attic."""
    w, d = 7.8, 8.4
    ys = [0, 3.6, 6.4, 9.0]
    storey(s, w, d, 0, ys[1], PSTUCCO, {"f": [shop(-1.8, 0.4, 3.0, 2.5, "round", seed=181, sells="bread", roll=False, tone=PINE), door(1.9, 0.15, 1.3, 2.6, "round", tone=BERRY, band=True)], "r": [win(-2, 1.2, 1.0, 1.4, "low", tone=PALEW), win(2, 1.2, 1.0, 1.4, "low", tone=PALEW)], "l": [win(-2, 1.2, 1.0, 1.4, "low", tone=PALEW), win(2, 1.2, 1.0, 1.4, "low", tone=PALEW)], "b": [win(0, 1.2, 1.0, 1.4)]}, trim=CREAM, deep=0.46)
    for i in (1, 2):
        a, b = ys[i], ys[i + 1]
        o = [win(x, a + 0.65, 1.0, 1.5, tone=PALEW, trim=CREAM, shut=(172, 172 - 40 * (i == 2)), shut_tone=PINE) for x in (-0.3, 2.4)]
        sd = [win(x, a + 0.65, 0.95, 1.4, tone=PALEW, trim=CREAM, shut=(172, 172), shut_tone=PINE) for x in (-2.6, 0, 2.6)]
        storey(s, w, d, a, b, PSTUCCO, {"f": o, "r": sd, "l": sd, "b": [win(0, a + 0.65, 1.0, 1.4)]}, trim=CREAM)
        course(s, w, d, a - 0.1, 0.12, 0.2, CREAM)
    alp(s, w, d, ys[3], 4.4, 0.7, wall=PSTUCCO, tone=SHAKE)
    at, W = s.face("f", w, d)
    with at:
        # The bay, five-sided.
        for k, (cx, cz, ry, W2) in enumerate(((0, 1.05, 0, 1.3), (0.92, 0.58, 0.92, 1.1), (-0.92, 0.58, -0.92, 1.1))):
            with s.at(-2.6 + cx, 0, cz, ry=ry):
                for i in (1, 2):
                    y = ys[i]
                    s.box(-W2 / 2, y - 0.15, -0.3, W2, 0.9, 0.34, PSTUCCO, n=0)
                    s.pane(0, y + 0.75, W2 - 0.1, 1.45, -0.06)
                    s.box(-W2 / 2, y + 2.2, -0.3, W2, 0.5, 0.34, PSTUCCO, n=0)
                    if s.q < 2:
                        for x in (-W2 / 2, W2 / 2 - 0.1):
                            s.box(x, y + 0.7, -0.08, 0.1, 1.55, 0.14, PALEW, n=0)
                        s.box(-W2 / 2, y + 1.6, -0.06, W2, 0.07, 0.1, PALEW, n=0)
                        s.box(-W2 / 2, y + 0.62, -0.1, W2, 0.12, 0.24, CREAM, n=0)
                if s.q == 0:
                    s.box(-W2 / 2 + 0.12, ys[1] + 0.05, 0.03, W2 - 0.24, 0.36, 0.05, [BERRY, PINE, PINE][k], n=0)
        with s.at(-2.6, 0, 0.42):
            s.cyl(0, ys[1] - 1.0, 0, 0.2, 0.86, CREAM, seg=seg(s, 12, 8), top=1.2, n=0, b=0)
            s.cyl(0, ys[3] + 0.05, 0, 1.55, 1.7, VERDI, seg=seg(s, 12, 8), top=0.05, n=0, b=0)
            s.ball(0, ys[3] + 1.9, 0, 0.14, BRASSY, seg=7, rings=5)
        win_y = ys[3] + 0.8
        s.pane(0.6, win_y, 1.2, 1.4, 0.05)
        if s.q < 2:
            for x in (-0.05, 0.55, 1.15):
                s.box(x, win_y - 0.05, 0.0, 0.1, 1.5, 0.12, PALEW, n=0, skip="z")
            berries(s, 0.6, win_y - 0.32, 1.5)
        sign(s, 0.65, 3.3, 1.2, 0xd0402e, 0)
        wall_lamp(s, 3.0, 2.7, 0.45, 0)
        s.box(1.05, 0, 0, 1.7, 0.15, 0.7, FIELD, b=0.02, n=n_(s), skip="yz")
    s.chimney(2.0, -1.8, ys[3] + 1.6, 3.0, tone=PSTUCCO)
    s.lay(w + 1, d + 3, ys[3] + 5)


def frozenMill(s):
    """The mill: rough stone, a great wheel hung with ice at its side, the flume on trestles, a timber top floor."""
    w, d, h1, h2 = 7.4, 7.0, 3.8, 6.5
    storey(s, w, d, 0, h1, PSTONE, {"f": [door(-1.2, 0.1, 1.4, 2.5, "round", tone=BLUE, band=True), win(1.8, 1.3, 1.1, 1.3, "low", tone=PALEW, shut=(165, 172), shut_tone=BLUE)], "r": [win(-2.2, 2.4, 0.7, 0.9, "low", tone=PALEW)], "l": [win(-1.6, 1.3, 1.0, 1.2, "low", tone=PALEW), win(1.6, 1.3, 1.0, 1.2, "low", tone=PALEW)], "b": []}, trim=FIELD, deep=0.55)
    c = 0.35
    storey(s, w + 0.5, d + 0.4, h1, h2, PPLANK, {"f": [door(-1.2, h1 + 0.2, 1.4, 2.0, tone=BLUE, plain=True), win(1.7, h1 + 0.75, 1.2, 1.3, tone=PALEW, shut=(172, 172), shut_tone=BLUE)], "r": [win(-1.5, h1 + 0.75, 1.0, 1.3, tone=PALEW), win(1.5, h1 + 0.75, 1.0, 1.3, tone=PALEW)], "l": [win(-1.5, h1 + 0.75, 1.0, 1.3, tone=PALEW), win(1.5, h1 + 0.75, 1.0, 1.3, tone=PALEW)], "b": []}, cz=c, trim=PALEW, deep=0.28)
    alp(s, w + 0.5, d + 0.4, h2, 3.0, 1.1, z=c)
    with s.at(0, 0, d / 2 + c + 0.2):
        beams(s, w + 0.4, h1 - 0.1, -0.4, 0.5, 0.8)
        s.box(-1.3, h2 + 0.5, -0.1, 0.2, 0.24, 1.5, BEAM, b=0.02, n=n_(s))
        s.rod([(-1.2, h2 + 0.5, 1.2), (-1.2, h1 + 0.9, 1.2)], 0.025, ROPE, seg=3, caps=False)
        if s.q < 2:
            s.ball(-1.2, h1 + 0.5, 1.2, 0.42, Tone(0xe3d2ae, "weave", 0.95), seg=9, rings=6, sy=1.15)
    R, x = 2.7, w / 2 + 1.05
    n = (18, 12, 8)[s.q]
    with s.at(x, R + 0.15, 0.2, ry=math.pi / 2):  # the wheel, its axle along x
        for z in (-0.5, 0.5):
            s.torus(0, 0, z, R, 0.1, OLDLOG, seg=n * 2 if s.q == 0 else n, tube=5 if s.q == 0 else 4)
            for i in range(8 if s.q == 0 else 4):
                a = i * math.pi / (4 if s.q == 0 else 2)
                s.rod([(0, 0, z), (math.cos(a) * R, math.sin(a) * R, z)], 0.07, LOG, seg=4, caps=False)
        for i in range(n):
            a = i * 2 * math.pi / n
            p, q = (math.cos(a) * (R - 0.5), math.sin(a) * (R - 0.5)), (math.cos(a + 0.12) * (R + 0.08), math.sin(a + 0.12) * (R + 0.08))
            for f in (1, -1):
                P = [(p[0], p[1], -0.5), (p[0], p[1], 0.5), (q[0], q[1], 0.5), (q[0], q[1], -0.5)]
                s.quad(*(P if f > 0 else P[::-1]), LOG)
            if s.q == 0 and math.sin(a) > -0.75:
                for zz in (-0.36, 0.05, 0.38):
                    L = 0.35 + 0.5 * abs(math.sin(i * 1.9 + zz * 7))
                    s.cyl(q[0], q[1] - L, zz, 0.005, L, ICE, seg=5, n=0, b=0, top=0.075)
        s.rod([(0, 0, -1.2), (0, 0, 0.95)], 0.2, OLDLOG, seg=8)
    # The flume.
    s.box(x - 0.55, 5.75, -6.4, 1.1, 0.12, 6.9, LOG, n=0)
    for q in (-0.55, 0.47):
        s.box(x + q, 5.85, -6.4, 0.08, 0.5, 6.9, LOG, n=0)
    s.box(x - 0.47, 5.86, -6.4, 0.94, 0.3, 6.85, ICE, n=0)
    if s.q < 2:
        for z in (-6.0, -3.6):
            for q in (-1, 1):
                s.rod([(x + q * 1.0, 0, z), (x + q * 0.45, 5.75, z)], 0.12, OLDLOG, seg=5)
            s.rod([(x - 0.85, 1.6, z), (x + 0.62, 4.2, z)], 0.07, OLDLOG, seg=4)
        s.box(x + 0.9, 0, -0.6, 0.5, 2.3, 1.4, FIELD, b=0.05, n=n_(s))
        for i in range(3):  # millstones
            s.cyl(2.9 + i * 0.05, i * 0.24, d / 2 + 1.0, 0.62 - i * 0.05, 0.22, FIELD, seg=seg(s, 14, 8), n=1 if s.q == 0 else 0)
    s.lay(w + 4.4, d + 3, h2 + 4)


def sledgeWorks(s):
    """The sledge maker's: a wide open front with sledges half made inside and hung outside, a flat home over it."""
    w, d, h1, h2 = 9.6, 7.2, 3.7, 6.3
    storey(s, w, d, 0, h1, PPLANK, {"f": [shop(-2.3, 0.05, 4.0, 2.9, seed=191, sells="lamps", roll=False, tone=BEAM), win(1.5, 1.0, 1.3, 1.5, tone=PALEW), door(3.5, 0.05, 1.15, 2.3, tone=OCHRE, band=True)], "r": [win(-1.6, 1.1, 1.2, 1.3, tone=PALEW), win(1.6, 1.1, 1.2, 1.3, tone=PALEW)], "l": [win(0, 1.1, 1.2, 1.3, tone=PALEW)], "b": [win(0, 1.1, 1.2, 1.3)]}, trim=PALEW, deep=0.34)
    storey(s, w - 0.6, d - 0.4, h1, h2, PSTUCCO, {"f": [win(-3.2, h1 + 0.65, 1.1, 1.35, tone=PALEW, shut=(172, 172), shut_tone=OCHRE), door(-0.4, h1 + 0.1, 1.2, 2.1, tone=PALEW, plain=True), win(2.6, h1 + 0.65, 1.1, 1.35, tone=PALEW, shut=(172, 150), shut_tone=OCHRE)], "r": [win(0, h1 + 0.65, 1.1, 1.3, tone=PALEW, shut=(172, 172), shut_tone=OCHRE)], "l": [win(0, h1 + 0.65, 1.1, 1.3, tone=PALEW, shut=(172, 172), shut_tone=OCHRE)], "b": [win(0, h1 + 0.65, 1.1, 1.3)]}, cz=-0.2, trim=CREAM)
    alp(s, w - 0.6, d - 0.4, h2, 2.6, 1.1, wall=PPLANK, ridge="x", z=-0.2)
    with s.at(0, 0, d / 2):
        if s.q < 2:
            tiles(s, 0, h1 + 0.02, w + 0.3, 1.5, 0.55, SHAKE)
            for x in (-w / 2 + 0.2, -0.05, w / 2 - 0.2):
                bracket(s, x, h1 - 0.35, 1.2, 0.8, BEAM, 0.14)
        for i, (x, y, z) in enumerate(((1.0, 0.0, 1.0), (-4.35, 1.4, 0.12), (4.55, 0.0, 0.9))):  # sledges
            if s.q == 2 or i == 2:
                continue
            c = Tone([0xd0402e, 0x2f7fd0][i % 2], "planks", 0.5)
            with s.at(x, y, z):
                if i == 0:
                    for q in (-0.35, 0.35):
                        s.rod([(q, 0.05, -0.2), (q, 0.05, 1.2), (q, 0.25, 1.5), (q, 0.5, 1.55)], 0.045, IRONB, seg=4)
                        s.box(q - 0.04, 0.05, 0.0, 0.08, 0.3, 0.08, BEAM, n=0)
                        s.box(q - 0.04, 0.05, 1.0, 0.08, 0.3, 0.08, BEAM, n=0)
                    for k in range(4):
                        s.box(-0.42 + k * 0.215, 0.35, -0.2, 0.18, 0.05, 1.5, c, n=0)
                else:
                    for k in range(3):
                        s.box(-0.3 + k * 0.2, 0, 0, 0.17, 1.5, 0.05, c, n=0)
                    for q in (-0.34, 0.3):
                        s.box(q, -0.1, 0.05, 0.05, 1.75, 0.1, IRONB, n=0)
        sign(s, 2.5, 3.1, 1.6, 0xd9a24a, 1)
        wall_lamp(s, 2.6, 2.5, 0.45, 0)
        skis(s, 0.25, 0.05, 1)
    woodstack(s, -w / 2 - 0.0 + 4.6, -d / 2 - 0.6, 3.0, 1.4)
    s.chimney(-2.7, -1.0, h2 + 0.9, 2.5, tone=FIELD)
    s.lay(w + 1, d + 4, h2 + 3.6)


def turretHouse(s):
    """A stone house with a round stair turret on its corner under a copper cone, a timber top floor leaning out all round."""
    w, d = 8.2, 7.6
    ys = [0, 3.4, 6.2, 8.9]
    for i in (0, 1):
        a, b = ys[i], ys[i + 1]
        o = [door(-0.9, 0.15, 1.3, 2.4, "round", tone=OCHRE, band=True), win(-3.0, 1.2, 0.9, 1.2, "low", tone=PALEW)] if i == 0 else [win(x, a + 0.8, 1.0, 1.35, "low", tone=PALEW, trim=CREAM, shut=(172, 172), shut_tone=BERRY, pots=2) for x in (-2.9, -0.4)]
        sd = [win(x, a + 0.9, 0.95, 1.3, "low", tone=PALEW, trim=CREAM) for x in (-2, 1.6)]
        storey(s, w, d, a, b, PSTONE, {"f": o, "r": sd if i else [], "l": sd, "b": [win(0, a + 0.9, 1.0, 1.3)]}, trim=CREAM, deep=0.5)
    c = 0.0
    storey(s, w + 1.0, d + 1.0, ys[2], ys[3], PPLANK, {"f": [win(x, ys[2] + 0.75, 1.0, 1.3, tone=PALEW, shut=(172, 172), shut_tone=BERRY) for x in (-3.2, -0.9)], "r": [win(x, ys[2] + 0.75, 1.0, 1.3, tone=PALEW, shut=(172, 172), shut_tone=BERRY) for x in (-0.6, 2.2)], "l": [win(x, ys[2] + 0.75, 1.0, 1.3, tone=PALEW, shut=(172, 172), shut_tone=BERRY) for x in (-2.2, 1.0)], "b": [win(0, ys[2] + 0.75, 1.0, 1.3)]}, trim=PALEW, deep=0.28)
    for k in ("f", "r", "l"):
        at, W = s.face(k, w + 1.0, d + 1.0)
        with at:
            beams(s, W, ys[2] - 0.12, -0.55, 0.62, 0.9)
    s.hip(w + 1.0, d + 1.0, ys[3], 3.6, SHAKE, over=0.8, flat=0.3)
    x, z, R = w / 2 - 0.4, d / 2 - 0.1, 1.75
    n = seg(s, 20, 12, 8)
    H = 11.2
    s.cyl(x, 0, z, R + 0.12, 0.7, FIELD, seg=n, n=0, b=0)
    s.cyl(x, 0.6, z, R, H - 0.6, PSTONE, seg=n, n=0, b=0)
    for y in (3.3, 6.1, H - 0.3):
        s.cyl(x, y, z, R + 0.13, 0.22, CREAM, seg=n, n=0, b=0)
    s.cyl(x, H - 0.1, z, R + 0.55, 0.16, BEAM, seg=n, n=0, b=0)
    s.cyl(x, H + 0.04, z, R + 0.6, 3.6, VERDI, seg=n, top=0.04, n=0, b=0)
    s.rod([(x, H + 3.5, z), (x, H + 4.7, z)], 0.04, IRONB, seg=4)
    s.ball(x, H + 3.9, z, 0.15, BRASSY, seg=8, rings=5)
    for i, y in enumerate((1.9, 4.2, 6.9, 9.2)):  # slits, climbing round
        a = 0.15 + 0.35 * (i % 3)
        with s.at(x + math.sin(a) * (R - 0.02), 0, z + math.cos(a) * (R - 0.02), ry=a):
            s.box(-0.42, y - 0.12, -0.12, 0.84, 1.4, 0.2, CREAM, b=0.02, n=n_(s), skip="z")
            s.pane(0, y, 0.5, 1.1, 0.09)
            s.box(-0.03, y, 0.09, 0.06, 1.1, 0.03, PALEW, n=0) if s.q == 0 else None
    at, W = s.face("f", w, d)
    with at:
        s.box(-1.8, 0, 0, 1.8, 0.17, 0.8, FIELD, b=0.03, n=n_(s), skip="yz")
        wall_lamp(s, 0.15, 2.6, 0.45, 0)
    s.chimney(-2.4, -0.8, ys[3] + 1.4, 3.2, tone=FIELD)
    s.lay(w + 3, d + 3, 15)


def guestHouse(s):
    """The guest house: four floors under a gambrel, a glazed winter garden in front, balconies with quilts out to air."""
    w, d = 9.8, 8.8
    ys = [0, 3.5, 6.2, 8.9]
    storey(s, w, d, 0, ys[1], CREAM, {"f": [door(0, 0.1, 1.5, 2.5, "low", tone=BLUE, band=True)], "r": [win(x, 1.1, 1.1, 1.4, tone=PALEW, shut=(172, 172), shut_tone=BLUE) for x in (-2.4, 0.6)], "l": [win(x, 1.1, 1.1, 1.4, tone=PALEW, shut=(172, 172), shut_tone=BLUE) for x in (-2.4, 0.6)], "b": [win(0, 1.1, 1.1, 1.4)]}, trim=FIELD)
    for i in (1, 2):
        a, b = ys[i], ys[i + 1]
        o = [door(-3.2, a + 0.12, 1.1, 2.1, tone=PALEW, plain=True), win(-1.05, a + 0.7, 1.0, 1.35, tone=PALEW), win(1.05, a + 0.7, 1.0, 1.35, tone=PALEW), door(3.2, a + 0.12, 1.1, 2.1, tone=PALEW, plain=True)]
        sd = [win(x, a + 0.7, 1.0, 1.35, tone=PALEW, shut=(172, 172), shut_tone=BLUE) for x in (-2.7, 0, 2.7)]
        storey(s, w, d, a, b, PPLANK, {"f": o, "r": sd, "l": sd, "b": [win(-2, a + 0.7, 1.0, 1.35), win(2, a + 0.7, 1.0, 1.35)]}, trim=PALEW, deep=0.28)
        at, W = s.face("f", w, d)
        with at:
            for q in (-1, 1):
                with s.at(q * 3.2, 0, 0):
                    gallery(s, 2.8, a + 0.12, 1.15, posts=2, h=0, box=q * (i * 2 - 3) > 0)
                    if q * (i * 2 - 3) < 0 and s.q < 2:  # a quilt over the rail
                        Q = Tone([0xd0402e, 0x2f7fd0][i % 2], "weave", 0.95)
                        s.box(-0.8, a + 0.3, 1.16, 1.6, 0.84, 0.08, Q, b=0.03, n=n_(s))
                        s.box(-0.8, a + 1.08, 0.9, 1.6, 0.08, 0.34, Q, b=0.02, n=n_(s))
    alp(s, w, d, ys[3], 3.8, 1.3)
    at, W = s.face("f", w, d)
    with at:
        for x in (-1.0, 1.0):  # attic windows
            s.pane(x, ys[3] + 0.6, 1.1, 1.3, 0.06)
            if s.q < 2:
                for k in (-0.6, -0.04, 0.52):
                    s.box(x + k, ys[3] + 0.55, 0.0, 0.09, 1.4, 0.13, PALEW, n=0, skip="z")
                s.box(x - 0.65, ys[3] + 0.48, 0, 1.3, 0.12, 0.22, PALEW, n=0, skip="z")
        for q in (-1, 1):  # the winter garden, both sides of the door
            with s.at(q * 3.0, 0, 0):
                s.box(-1.8, 0, 0, 3.6, 0.7, 2.0, FIELD, b=0.03, n=n_(s), skip="yz", cut=1.2 if s.q == 0 else 0)
                s.pane(0, 0.7, 3.6, 1.8, 2.0)
                for r in (-1, 1):
                    with s.at(r * 1.8, 0, 1.0, ry=r * math.pi / 2):
                        s.pane(0, 0.7, 2.0, 1.8, 0.0)
                if s.q < 2:
                    for k in range(5 if s.q == 0 else 3):
                        s.box(-1.8 + k * 3.5 / (4 if s.q == 0 else 2), 0.7, 1.97, 0.1, 1.8, 0.1, PALEW, n=0, skip="yY")
                    s.box(-1.8, 1.75, 1.97, 3.6, 0.07, 0.08, PALEW, n=0)
                P = [(-1.95, 2.5, 2.15), (1.95, 2.5, 2.15), (1.95, 3.15, 0), (-1.95, 3.15, 0)]
                s.quad(*P, VERDI)
                s.box(-1.95, 2.38, 0.0, 3.9, 0.12, 2.15, PALEW, n=0, skip="z")
        hood(s, 0, 3.0, 2.0, 1.3, VERDI)
        wall_lamp(s, 0.98, 2.6, 0.4, 0)
        s.box(-1.1, 0, 0, 2.2, 0.16, 1.4, FIELD, b=0.03, n=n_(s), skip="yz")
        sign(s, -1.0, ys[1] - 0.2, 1.3, 0x2f5f8f, 0)
    s.chimney(2.6, -2.0, ys[3] + 1.4, 3.0, tone=FIELD)
    s.lay(w + 2.4, d + 5, ys[3] + 5)


NEAR = [greatChalet, logHut, hayStore, paintedHouse, frozenMill, sledgeWorks, turretHouse, guestHouse]


# ---------- Further off ----------

def larchFlats(s):
    """Flats of larch on a stone base: long galleries that shift from floor to floor, three gables at three heights."""
    d = 11.0
    for k, (x, w, n) in enumerate(((-5.3, 5.4, 5), (0.1, 5.4, 6), (5.5, 5.4, 4))):
        with s.at(x, 0, [0, 0.6, 0.2][k]):
            storey(s, w, d, 0, 3.6, FIELD, {"f": [shop(-1.0, 0.05, 2.4, 2.6, "low", seed=200 + k, roll=False, cloth=[0xa83a30, None, 0x2f6a4c][k], out=1.3), door(1.6, 0.05, 1.2, 2.4, "low", tone=[PINE, BERRY, BLUE][k], band=True)]}, trim=CREAM)
            for i in range(n - 1):
                y = 3.6 + i * 2.9
                q = s.q
                if i > 1:
                    s.q = max(1, q)
                a = 1 if (i + k) % 2 else -1
                storey(s, w, d, y, y + 2.9, PPLANK, {"f": [door(a * 1.1, y + 0.1, 1.5, 2.2, tone=PALEW, plain=True), win(-a * 1.4, y + 0.75, 1.1, 1.4, tone=PALEW, shut=(172, 172), shut_tone=[PINE, BERRY, BLUE][k])]}, sides="f", trim=PALEW, deep=0.26)
                s.q = max(1, q)
                storey(s, w, d, y, y + 2.9, PPLANK, {"b": [win(-1.2, y + 0.75, 1.0, 1.4), win(1.2, y + 0.75, 1.0, 1.4)], "r": [win(xx, y + 0.75, 1.0, 1.4) for xx in (-3, 0, 3)] if k == 2 or i >= 3 else [], "l": [win(xx, y + 0.75, 1.0, 1.4) for xx in (-3, 0, 3)] if k == 0 or i >= 4 else []}, sides="brl", trim=PALEW, deep=0.26)
                with s.at(a * 0.75, 0, d / 2):
                    gallery(s, 3.7, y + 0.1, 1.3, posts=2, h=0 if i % 2 else 2.7, box=(i + k) % 3 == 0)
                s.q = q
            alp(s, w, d, 3.6 + (n - 1) * 2.9, 2.4, 0.5, ice=False)
            s.chimney(1.4, -2.0, 3.6 + (n - 1) * 2.9 + 0.8, 2.4, tone=FIELD)
    s.lay(17, 13, 22)


def grandHotel(s):
    """The grand hotel: plaster with stone corners, two round towers of different heights, a steep copper roof full of dormers."""
    w, d, fh, n = 14.6, 10.4, 3.1, 5
    y = 0
    for i in range(n):
        h = 4.0 if i == 0 else fh
        q = s.q
        if i > 1:
            s.q = max(1, q)
        xs = (-3.9, -1.9, 0, 1.9, 3.9)
        o = [door(x, 0.1, 1.4, 3.0, "round", tone=PINE, band=True) if x == 0 else win(x, 0.9, 1.2, 2.3, "round", tone=PALEW) for x in xs] if i == 0 else [door(x, y + 0.1, 1.1, 2.3, tone=PALEW, trim=CREAM, plain=True) if k % 2 == i % 2 else win(x, y + 0.7, 1.05, 1.65, tone=PALEW, trim=CREAM, shut=(172, 172), shut_tone=PINE) for k, x in enumerate(xs)]
        storey(s, w, d, y, y + h, PSTUCCO, {"f": o}, sides="f", trim=CREAM)
        s.q = max(1, q)
        sd = [win(x, y + 0.8, 1.05, 1.6, tone=PALEW, trim=CREAM) for x in (-3, -1, 1, 3)]
        storey(s, w, d, y, y + h, PSTUCCO, {"b": [win(x, y + 0.8, 1.05, 1.6) for x in (-5, -2.5, 0, 2.5, 5)], "r": sd, "l": sd}, sides="brl", trim=CREAM)
        s.q = q
        if i:
            course(s, w, d, y - 0.12, 0.14, 0.22, CREAM, sides="f")
            for k, x in enumerate(xs):
                if k % 2 == i % 2 and s.q < 2:
                    with s.at(x, 0, d / 2):
                        s.box(-0.9, y - 0.05, 0, 1.8, 0.14, 0.85, CREAM, b=0.02, n=n_(s), skip="z")
                        rails(s, [(-0.86, 0.8), (0.86, 0.8)], y + 0.09, IRONB, "panel")
        y += h
    course(s, w, d, y - 0.2, 0.42, 0.34, CREAM, teeth=0.55 if s.q == 0 else 0)
    s.hip(w, d, y, 4.6, VERDI, over=0.35, flat=0.42)
    if s.q < 2:
        for x in (-2.8, 0, 2.8):
            with s.at(x, y + 0.5, d / 2 - 1.0):
                s.cbox(0, 0, 0, 1.4, 1.7, 1.9, PSTUCCO, n=0)
                s.pane(0, 0.35, 0.85, 1.1, 0.98)
                s.box(-0.55, 0.22, 0.95, 1.1, 0.12, 0.16, CREAM, n=0)
                s.gable(1.4, 1.9, 1.7, 0.8, VERDI, over=0.18, wall=PSTUCCO, ridge="z")
    for sg, H, R in ((-1, y + 1.6, 1.9), (1, y + 4.2, 1.7)):
        x, z = sg * (w / 2 - 0.7), d / 2 - 0.6
        m = seg(s, 18, 12, 8)
        s.cyl(x, 0, z, R, H, PSTUCCO, seg=m, n=0, b=0)
        for yy in (3.9, y - 0.2, H - 0.2):
            s.cyl(x, yy, z, R + 0.15, 0.26, CREAM, seg=m, n=0, b=0)
        s.cyl(x, H, z, R + 0.45, 4.4, VERDI, seg=m, top=0.04, n=0, b=0)
        s.ball(x, H + 4.5, z, 0.18, BRASSY, seg=7, rings=5) if s.q == 0 else None
        for i in range(int(H / 3.1)):
            for a in (0.0, sg * 0.95):
                with s.at(x + math.sin(a) * (R - 0.05), 0, z + math.cos(a) * (R - 0.05), ry=a):
                    yy = 1.2 + i * 3.1
                    s.box(-0.5, yy - 0.12, -0.1, 1.0, 1.9, 0.2, CREAM, n=0, skip="z")
                    s.pane(0, yy, 0.7, 1.65, 0.11)
                    if s.q == 0:
                        s.box(-0.03, yy, 0.11, 0.06, 1.65, 0.03, PALEW, n=0)
    with s.at(0, 0, d / 2):
        s.box(-1.7, 3.3, 0, 3.4, 0.2, 2.2, VERDI, b=0.03, n=n_(s), skip="z")
        for x in (-1.5, 1.5):
            s.cyl(x, 0, 2.0, 0.13, 3.3, IRONB, seg=seg(s, 8, 5), n=0, b=0)
    s.lay(w + 2, d + 3, y + 8)


BLOCKS = [larchFlats, grandHotel]
