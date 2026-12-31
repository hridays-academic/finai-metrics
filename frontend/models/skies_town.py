"""
The sky islands' houses (phase 46): grey stone below, timber above, steep roofs of blue slate, balconies that hang over
the drop, a dock with an airship tied up. Few colours: stone, wood, slate, cream, and a little brass.
Nothing here is a copy of a real building or of anything in a film or a game.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from places import crown
from snow_town import gallery

LIMEW = Tone(0xf4ecdc, "concrete", 0.85)
PLIME = Tone(0xffffff, "concrete", 1.0)
SLATEB = Tone(0x4f6f96, "slate", 0.7)
SLATED = Tone(0x41597c, "slate", 0.7)
PSTONES = Tone(0xffffff, "stone", 0.95)  # (takes the copy's own grey)
ROCKS = Tone(0x9a96a2, "stone", 0.95)
FOOTST = Tone(0x857f8c, "stone", 0.95)
WALNUT = Tone(0x7a5034, "wood", 0.7)
FRAME = Tone(0x5a3b28, "wood", 0.75)
PALEB = Tone(0xb08a5e, "planks", 0.8)
GOLD = Tone(0xd8a848, "clean", 0.3, 0.7)
CANV = Tone(0xf3ead6, "canvas", 0.9)
HATC = Tone(0x56789e, "canvas", 0.8)
BLUEW = Tone(0x37587e, "planks", 0.65)
MOSSW = Tone(0x5f7c5a, "planks", 0.65)
SKYG = Tone(0xbfe6f6, "clean", 0.06, 0.1)
SHUT = (172, 172)


def ends(s, w, d, y, h, tone, z=1.0, fill=CANV):
    """A gable end: cream between dark timbers, a small window near the top."""
    for k in (0, math.pi):
        with s.at(0, 0, 0, ry=k):
            if s.q < 2:
                for a, b in (((-w / 2 + 0.1, y, d / 2 + 0.05), (0, y + h, d / 2 + 0.05)), ((w / 2 - 0.1, y, d / 2 + 0.05), (0, y + h, d / 2 + 0.05)), ((0, y, d / 2 + 0.05), (0, y + h * 0.96, d / 2 + 0.05))):
                    s.rod([a, b], 0.1, FRAME, seg=4)
                s.box(-w / 2, y - 0.1, d / 2 - 0.02, w, 0.2, 0.12, FRAME, n=0)


def timbers(s, W, y0, y1, xs, z=0.0):
    """Dark posts and beams over a cream wall."""
    if s.q == 2:
        return
    t = 0.17
    for y in (y0, y1 - t):
        s.box(-W / 2, y, z, W, t, 0.09, FRAME, n=0, skip="z")
    for x in xs:
        s.box(x - t / 2, y0 + t, z, t, y1 - y0 - 2 * t, 0.09, FRAME, n=0, skip="zyY")


def peak(s, w, d, y, h, tone=SLATEB, over=0.8, wall=PLIME, ridge="z", x=0.0, z=0.0):
    """A steep slate roof, thick at its edge, its ends timbered."""
    with s.at(x, 0, z, ry=0 if ridge == "z" else math.pi / 2):
        W, D = (w, d) if ridge == "z" else (d, w)
        s.gable(W, D, y, h, tone, wall=wall, ridge="z", over=over, t=0.26, rim=WALNUT)
        ends(s, W, D, y, h, tone)
        for k in (0, math.pi):
            with s.at(0, 0, 0, ry=k):
                s.pane(0, y + h * 0.22, 0.9, 1.1, D / 2 + 0.07)
                if s.q < 2:
                    s.box(-0.55, y + h * 0.22 - 0.1, D / 2, 1.1, 0.1, 0.2, FRAME, n=0, skip="z")


def dormer(s, x, y, z, w=1.7, h=1.5, tone=SLATEB, ry=0.0):
    """A window that stands out of the roof under its own small gable."""
    with s.at(x, y, z, ry=ry):
        s.box(-w / 2, 0, -1.6, w, h, 1.6, PLIME, n=0, skip="zy")
        s.pane(0, 0.25, w * 0.6, h * 0.7, 0.03)
        if s.q < 2:
            for q in (-1, 1):
                s.box(q * (w / 2 - 0.08) - 0.08, 0, 0, 0.16, h, 0.08, FRAME, n=0, skip="z")
        with s.at(0, 0, -0.75):
            s.gable(w, 1.9, h, 0.95, tone, wall=PLIME, ridge="z", over=0.22, t=0.14, rim=WALNUT)


def climb(s, x, z, h, seed=0):
    """Ivy up a corner, thick at its foot."""
    n = (5, 4, 3)[s.q]
    crown(s.m, s.q, [((x + 0.22 * math.sin(i * 2.1 + seed), 0.3 + i / n * h, z), 0.62 - 0.3 * i / n) for i in range(n)], (0x3f7a34, 0x5f9a42, 0x86b858), 0.15, (2.6, 2.6, 1.0)[s.q], 1.0)


def stoneHouse(s):
    """Stone below, timber above, one steep roof with its end to the street and a balcony under it."""
    w, d = 7.8, 7.6
    storey(s, w, d, 0, 3.4, PSTONES, {"f": [door(-1.9, 0.15, 1.35, 2.5, "round", tone=BLUEW, band=True), win(1.4, 1.1, 1.2, 1.45, "low", tone=FRAME, trim=LIMEW)], "r": [win(x, 1.1, 1.0, 1.4, "low", tone=FRAME, trim=LIMEW) for x in (-1.9, 1.7)], "l": [win(0, 1.1, 1.0, 1.4, "low", tone=FRAME, trim=LIMEW)], "b": [win(0, 1.1, 1.0, 1.4, tone=FRAME)]}, trim=LIMEW, deep=0.45)
    W, D = w + 0.7, d + 0.7
    storey(s, W, D, 3.4, 6.3, PLIME, {"f": [door(0, 3.55, 1.2, 2.2, tone=FRAME, plain=True), win(-2.6, 4.2, 1.0, 1.35, tone=FRAME, shut=SHUT, shut_tone=BLUEW), win(2.6, 4.2, 1.0, 1.35, tone=FRAME, shut=SHUT, shut_tone=BLUEW)], "r": [win(x, 4.2, 1.0, 1.35, tone=FRAME, shut=SHUT, shut_tone=BLUEW) for x in (-2, 2)], "l": [win(x, 4.2, 1.0, 1.35, tone=FRAME) for x in (-2, 2)], "b": [win(0, 4.2, 1.0, 1.35, tone=FRAME)]}, trim=FRAME, deep=0.25)
    for k in "frl":
        at, L = s.face(k, W, D)
        with at:
            beams(s, L, 3.28, -0.45, 0.5, 0.95)
            timbers(s, L, 3.4, 6.3, (-L / 2 + 0.1, -L * 0.17, L * 0.17, L / 2 - 0.1) if k == "f" else (-L / 2 + 0.1, 0, L / 2 - 0.1))
    at, L = s.face("f", W, D)
    with at:
        gallery(s, 5.0, 3.52, 1.2, WALNUT, posts=2, h=0, box=True)
        wall_lamp(s, -0.9, 2.7, 0.7, 0)
    peak(s, W, D, 6.3, 4.3)
    s.chimney(2.2, -1.6, 7.6, 3.3, tone=FOOTST)
    climb(s, w / 2 - 0.3, d / 2, 2.6)
    s.lay(W + 1.6, D + 1.8, 11)


def cliffHouse(s):
    """Tall and narrow, three floors of stone under a hipped roof, a balcony on each: every room looks down into the clouds."""
    w, d = 6.4, 7.2
    ys = [0, 3.3, 6.2, 9.1]
    for i in range(3):
        a, b = ys[i], ys[i + 1]
        f = [door(-1.3, 0.15, 1.25, 2.4, "round", tone=MOSSW, band=True), win(1.4, 1.1, 1.0, 1.4, "low", tone=FRAME, trim=LIMEW)] if i == 0 else [door(0, a + 0.15, 1.3, 2.2, tone=FRAME, plain=True), win(-2.1, a + 0.8, 0.8, 1.3, tone=FRAME, trim=LIMEW), win(2.1, a + 0.8, 0.8, 1.3, tone=FRAME, trim=LIMEW)]
        storey(s, w, d, a, b, PSTONES if i < 2 else PLIME, {"f": f, "r": [win(x, a + 0.9, 0.95, 1.35, tone=FRAME, trim=LIMEW, shut=SHUT, shut_tone=MOSSW) for x in (-1.8, 1.8)], "l": [win(0, a + 0.9, 0.95, 1.35, tone=FRAME, trim=LIMEW)], "b": [win(0, a + 0.9, 0.95, 1.35, tone=FRAME)]}, trim=LIMEW, deep=0.4)
        course(s, w, d, b - 0.12, 0.14, 0.2, LIMEW)
    at, W = s.face("f", w, d)
    with at:
        gallery(s, 5.6, ys[1] + 0.12, 1.25, WALNUT, posts=2, h=0)
        gallery(s, 3.4, ys[2] + 0.12, 1.1, WALNUT, posts=2, h=0)
    at, W = s.face("f", w, d)
    with at:
        timbers(s, W, ys[2], ys[3], (-W / 2 + 0.1, -1.3, 1.3, W / 2 - 0.1))
    s.hip(w, d, ys[3], 3.9, SLATED, over=0.8, flat=0.22)
    dormer(s, 0, ys[3] + 0.5, d / 2 - 0.9, tone=SLATED)
    s.chimney(-1.9, -1.4, ys[3] + 1.2, 3.2, tone=FOOTST)
    s.lay(w + 1.9, d + 2.2, 13.5)


def turretHome(s):
    """A house with a round stone turret on its corner under a pointed slate roof, a weathervane on top."""
    w, d = 7.4, 7.0
    storey(s, w, d, 0, 3.3, PSTONES, {"f": [door(-1.3, 0.15, 1.35, 2.5, "round", tone=BLUEW, band=True), win(-3.0 + 0.1, 1.2, 0.7, 1.2, "low", tone=FRAME, trim=LIMEW)], "l": [win(x, 1.1, 1.0, 1.4, "low", tone=FRAME, trim=LIMEW) for x in (-1.7, 1.7)], "r": [win(-1.4, 1.1, 1.0, 1.4, "low", tone=FRAME, trim=LIMEW)], "b": [win(0, 1.1, 1.0, 1.4, tone=FRAME)]}, trim=LIMEW, deep=0.45)
    storey(s, w, d, 3.3, 6.2, PLIME, {"f": [win(x, 4.1, 1.0, 1.35, tone=FRAME, shut=SHUT, shut_tone=BLUEW) for x in (-2.4, -0.2)], "l": [win(x, 4.1, 1.0, 1.35, tone=FRAME) for x in (-1.7, 1.7)], "r": [win(-1.4, 4.1, 1.0, 1.35, tone=FRAME)], "b": [win(0, 4.1, 1.0, 1.35, tone=FRAME)]}, trim=FRAME, deep=0.25)
    for k in "fl":
        at, L = s.face(k, w, d)
        with at:
            timbers(s, L, 3.3, 6.2, (-L / 2 + 0.1, -L * 0.18, L * 0.2))
    peak(s, w, d, 6.2, 3.9, ridge="x")
    x, z, R, H = w / 2 - 0.3, d / 2 - 0.3, 1.9, 9.4
    n = seg(s, 22, 12, 8)
    s.cyl(x, 0, z, R + 0.16, 0.6, FOOTST, seg=n, n=0, b=0)
    s.cyl(x, 0.55, z, R, H - 0.55, PSTONES, seg=n, n=0, b=0)
    for y in (3.2, 6.1, H - 0.26):
        s.cyl(x, y, z, R + 0.12, 0.22, LIMEW, seg=n, n=0, b=0)
    for i, y in enumerate((1.6, 4.2, 7.0)):
        for a in (0.1, 1.5) if i else (0.8,):
            with s.at(x + math.sin(a) * (R - 0.02), 0, z + math.cos(a) * (R - 0.02), ry=a):
                s.box(-0.46, y - 0.12, -0.12, 0.92, 1.55, 0.2, LIMEW, b=0.02, n=n_(s), skip="z")
                s.pane(0, y, 0.62, 1.25, 0.09)
    s.cyl(x, H, z, R + 0.5, 0.18, FRAME, seg=n, n=0, b=0)
    s.cyl(x, H + 0.16, z, R + 0.55, 4.6, SLATEB, seg=n, top=0.05, n=0, b=0)
    s.rod([(x, H + 4.6, z), (x, H + 6.0, z)], 0.045, IRONB, seg=4)
    s.box(x - 0.6, H + 5.4, z - 0.02, 1.2, 0.3, 0.05, GOLD, n=0)
    s.lay(w + 2.6, d + 2.6, 15)


def airship_(s, L, R, tone, stripe):
    """A small airship's bag, nose to +x, its middle at y 0: eight long seams, a slate-blue belly band, plain fins."""
    n = (20, 12, 8)[s.q]
    x = np.linspace(-1, 1, n)
    r = R * np.maximum(0.03, (1 - np.abs(x + 0.06) ** 2.4 * 0.88)) ** 0.6
    r[0], r[-1] = 0.1, 0.06
    s.rod(np.stack([x * L / 2, 0 * x, 0 * x], 1), 1.0, tone, seg=(26, 14, 9)[s.q], scale=list(r))
    for i in range((8, 6, 0)[s.q]):
        a = (i + 0.5) / (8, 6, 1)[s.q] * TAU
        s.rod([(q * L / 2, math.sin(a) * w * 1.004, math.cos(a) * w * 1.004) for q, w in zip(x[1:-1], r[1:-1])], 0.06, WALNUT, seg=3)
    for q in (0.32, -0.3):
        w = float(np.interp(q, x, r))
        with s.at(q * L / 2, 0, 0, rz=math.pi / 2):
            s.torus(0, 0, 0, w + 0.01, 0.13, stripe, seg=(26, 14, 9)[s.q], tube=4)
    for a in (0, math.pi / 2, math.pi, -math.pi / 2):
        with s.at(-L * 0.42, 0, 0, rx=a):
            for q in (1, -1):
                p = [(1.5, 0.3, 0.05 * q), (-0.9, 0.2, 0.05 * q), (-1.5, R * 0.92, 0.05 * q), (0.0, R * 0.92, 0.05 * q)]
                s.quad(*(p if q > 0 else p[::-1]), stripe)


def gondola(s, y, k=1.0):
    """What hangs below the bag: a wooden boat with lit windows, on four ropes."""
    s.box(-2.0 * k, y, -0.75 * k, 4.0 * k, 1.05 * k, 1.5 * k, WALNUT, b=0.16 * k, n=(3, 1, 0)[s.q])
    s.box(-1.7 * k, y + 0.42 * k, -0.78 * k, 3.4 * k, 0.36 * k, 1.56 * k, Tone(0xffe2a4, "clean", 0.2, g=0.5), n=0)
    for x in (-1.6, 1.6):
        for z in (-0.55, 0.55):
            s.rod([(x * k, y + 1.0 * k, z * k), (x * k * 1.2, y + 2.2 * k, z * k * 1.7)], 0.045 * k, ROPE, seg=3)


def airDock(s):
    """The dock: a long stone house whose flat roof is a landing, an airship tied up over it, crates, a winch."""
    w, d, h = 10.4, 7.2, 3.8
    storey(s, w, d, 0, h, PSTONES, {"f": [door(-3.2, 0.15, 1.35, 2.5, "round", tone=BLUEW, band=True), door(0.4, 0.1, 3.0, 2.9, "low", tone=WALNUT, plain=True), win(3.7, 1.1, 1.2, 1.5, "low", tone=FRAME, trim=LIMEW)], "r": [win(x, 1.1, 1.1, 1.5, "low", tone=FRAME, trim=LIMEW) for x in (-1.7, 1.7)], "l": [win(0, 1.1, 1.1, 1.5, "low", tone=FRAME, trim=LIMEW)], "b": [win(x, 1.1, 1.1, 1.5, "low", tone=FRAME) for x in (-3, 0, 3)]}, trim=LIMEW, deep=0.45)
    s.box(-w / 2 - 0.8, h, -d / 2 - 0.6, w + 1.6, 0.34, d + 1.9, WALNUT, b=0.04, n=n_(s))
    at, L = s.face("f", w, d)
    with at:
        beams(s, L, h, 0.0, 1.2, 1.1)
    rails(s, [(-w / 2 - 0.65, d / 2 + 1.15), (-w / 2 - 0.65, -d / 2 - 0.45), (w / 2 + 0.65, -d / 2 - 0.45), (w / 2 + 0.65, d / 2 + 1.15), (-w / 2 - 0.65, d / 2 + 1.15)], h + 0.34, WALNUT, "plain")
    s.rod([(4.0, h + 0.3, -1.6), (4.0, h + 5.6, -1.6)], 0.2, FRAME, seg=(8, 5, 4)[s.q])
    with s.at(-0.7, h + 6.0, -0.3):
        airship_(s, 11.5, 2.1, CANV, HATC)
        gondola(s, -4.3)
    for a, b in (((-4.6, h + 1.2, 3.2), (-3.9, h + 4.6, 0.7)), ((4.0, h + 5.4, -1.6), (4.6, h + 6.0, -0.4)), ((3.6, h + 1.2, 3.4), (2.4, h + 4.3, 0.9))):
        s.rod([a, b], 0.035, ROPE, seg=3)
    for i, (x, z, k) in enumerate(((-4.4, 2.6, 0.8), (-3.5, 2.8, 0.6), (4.4, 2.2, 0.75))):
        s.cbox(x, h + 0.34, z, k, k * 0.85, k, [PALEB, WALNUT, PALEB][i], b=0.03, n=n_(s))
    s.lay(w + 2, d + 3, 13)


def bellHouse(s):
    """The bell house: a small hall and a square tower with an open top, the bell in it, a clock below."""
    w, d = 7.0, 8.0
    with s.at(1.6, 0, 0):
        storey(s, w - 1, d, 0, 4.0, PSTONES, {"f": [win(0.6, 1.2, 2.0, 2.3, "round", tone=FRAME, trim=LIMEW)], "r": [win(x, 1.2, 1.1, 2.0, "round", tone=FRAME, trim=LIMEW) for x in (-2.3, 0, 2.3)], "l": [], "b": [win(0, 1.2, 1.3, 2.0, "round", tone=FRAME)]}, trim=LIMEW, deep=0.45)
        peak(s, w - 1, d, 4.0, 3.8, wall=PSTONES)
    t, H = 3.4, 10.2
    with s.at(-2.6, 0, 1.4):
        s.box(-t / 2 - 0.15, 0, -t / 2 - 0.15, t + 0.3, 0.7, t + 0.3, FOOTST, b=0.05, n=n_(s), skip="y")
        storey(s, t, t, 0, 7.4, PSTONES, {"f": [door(0, 0.15, 1.4, 2.6, "round", tone=BLUEW, band=True)], "l": [win(0, 3.2, 0.8, 1.5, "round", tone=FRAME, trim=LIMEW)], "r": [win(0, 5.0, 0.8, 1.5, "round", tone=FRAME, trim=LIMEW)], "b": []}, trim=LIMEW, deep=0.45)
        with s.at(0, 5.6, t / 2 + 0.02, rx=math.pi / 2):
            s.cyl(0, 0, 0, 1.05, 0.14, FRAME, seg=(24, 14, 9)[s.q], n=0)
            s.cyl(0, 0.1, 0, 0.9, 0.08, LIMEW, seg=(24, 14, 9)[s.q], n=0)
        if s.q < 2:
            for a, L in ((0.6, 0.72), (2.4, 0.5)):
                with s.at(0, 5.6, t / 2 + 0.22, rz=a):
                    s.box(-0.05, 0, 0, 0.1, L, 0.03, IRONB, n=0)
        course(s, t, t, 7.3, 0.2, 0.26, LIMEW)
        for x in (-1, 1):
            for z in (-1, 1):
                s.cbox(x * (t / 2 - 0.28), 7.5, z * (t / 2 - 0.28), 0.55, H - 7.5, 0.55, PSTONES, b=0.03, n=n_(s))
        s.lathe([(0.05, 9.7), (0.35, 9.6), (0.45, 9.0), (0.75, 8.5), (0.72, 8.4)], BRASSY, seg=(14, 9, 6)[s.q])
        s.box(-t / 2 - 0.1, H, -t / 2 - 0.1, t + 0.2, 0.25, t + 0.2, LIMEW, b=0.03, n=n_(s))
        s.hip(t, t, H + 0.25, 4.2, SLATEB, over=0.5, flat=0.0)
        s.ball(0, H + 4.6, 0, 0.18, GOLD, seg=8, rings=5)
    s.lay(w + 2.2, d + 1.6, 15.5)


def longHouse(s):
    """A long low house, stone all through, two dormers in its roof and a stair up the side to the loft."""
    w, d = 11.2, 6.8
    storey(s, w, d, 0, 3.5, PSTONES, {"f": [door(-0.2, 0.15, 1.4, 2.5, "round", tone=MOSSW, band=True)] + [win(x, 1.1, 1.0, 1.45, "low", tone=FRAME, trim=LIMEW) for x in (-4.1, -2.0, 2.0, 4.1)], "r": [win(0, 1.1, 1.1, 1.45, "low", tone=FRAME, trim=LIMEW)], "l": [win(0, 1.1, 1.1, 1.45, "low", tone=FRAME, trim=LIMEW)], "b": [win(x, 1.1, 1.1, 1.45, "low", tone=FRAME) for x in (-3.6, 0, 3.6)]}, trim=LIMEW, deep=0.45)
    peak(s, w, d, 3.5, 4.4, tone=SLATED, ridge="x", wall=PSTONES)
    for x in (-2.8, 2.8):
        dormer(s, x, 4.0, d / 2 - 0.35, 1.9, 1.5, SLATED)
    for x in (-w / 2 + 0.9, w / 2 - 0.9):
        s.chimney(x, 0, 6.6, 2.9, tone=FOOTST)
    climb(s, -w / 2 + 0.6, d / 2 + 0.05, 2.4, 2)
    at, L = s.face("f", w, d)
    with at:
        s.box(-1.4, 0, 0, 2.4, 0.16, 1.0, FOOTST, b=0.03, n=n_(s), skip="yz")
        wall_lamp(s, 0.95, 2.6, 0.45, 0)
        s.box(1.4, 0.45, 0.35, 1.9, 0.1, 0.5, WALNUT, b=0.02, n=n_(s))
        for x in (1.6, 3.1):
            s.box(x - 0.06, 0, 0.4, 0.12, 0.45, 0.4, WALNUT, n=0)
    s.lay(w + 1.8, d + 2, 9.5)


def shopHouse(s):
    """A shop: a wide window under a plain blue awning, rooms above, its gable to the street."""
    w, d = 8.4, 7.4
    storey(s, w, d, 0, 3.7, PSTONES, {"f": [shop(-1.4, 0.7, 4.0, 2.2, tone=FRAME, trim=LIMEW), door(2.6, 0.15, 1.35, 2.6, tone=BLUEW)], "r": [win(x, 1.1, 1.1, 1.5, tone=FRAME, trim=LIMEW) for x in (-1.8, 1.8)], "l": [win(0, 1.1, 1.1, 1.5, tone=FRAME, trim=LIMEW)], "b": [win(0, 1.1, 1.1, 1.5, tone=FRAME)]}, trim=LIMEW, deep=0.45)
    storey(s, w, d, 3.7, 6.6, PLIME, {"f": [win(x, 4.5, 1.1, 1.4, tone=FRAME, shut=SHUT, shut_tone=BLUEW, pots=True) for x in (-2.7, 0, 2.7)], "r": [win(x, 4.5, 1.1, 1.4, tone=FRAME) for x in (-1.8, 1.8)], "l": [win(x, 4.5, 1.1, 1.4, tone=FRAME) for x in (-1.8, 1.8)], "b": [win(0, 4.5, 1.1, 1.4, tone=FRAME)]}, trim=FRAME, deep=0.25)
    for k in "frl":
        at, L = s.face(k, w, d)
        with at:
            timbers(s, L, 3.7, 6.6, (-L / 2 + 0.1, -L * 0.16, L * 0.16, L / 2 - 0.1) if k == "f" else (-L / 2 + 0.1, 0, L / 2 - 0.1))
            if k == "f":
                shade(s, -1.4, 3.35, 4.6, 1.5, 0x4a6c94, 0.7, plain=True)
                sign(s, 3.6, 3.5, 1.2, 0x37587e, 1)
    peak(s, w, d, 6.6, 4.2)
    s.chimney(-2.4, -1.8, 8.0, 3.2, tone=FOOTST)
    s.lay(w + 1.7, d + 2.6, 11.4)


# ---------- When the town has grown ----------

def slateFlats(s):
    """Two tall stone houses grown together, five floors and four, balconies out over the street, slate on top."""
    s.box(-7.4, 0, -4.4, 14.8, 0.4, 8.8, FOOTST, b=0.05, n=n_(s), skip="y")
    fh = 3.1
    for x, w, d, n, tone, ridge in ((-3.4, 7.0, 8.0, 5, PSTONES, "z"), (3.6, 7.0, 7.4, 4, PLIME, "x")):
        with s.at(x, 0, 0):
            for i in range(n):
                y = 0.4 + i * fh
                xs = (-2.2, 0, 2.2)
                f = [door(xs[1], y + 0.12, 1.2, 2.2, tone=FRAME, plain=True) if q == 1 and i else win(xs[q], y + 0.8, 1.05, 1.5, tone=FRAME, trim=LIMEW) for q in range(3)] if i else [door(0, y, 1.5, 2.5, "round", tone=BLUEW, band=True), win(-2.2, y + 0.8, 1.1, 1.5, "low", tone=FRAME, trim=LIMEW), win(2.2, y + 0.8, 1.1, 1.5, "low", tone=FRAME, trim=LIMEW)]
                sd = [win(q, y + 0.8, 1.0, 1.5, tone=FRAME, trim=LIMEW) for q in (-2.3, 0, 2.3)]
                storey(s, w, d, y, y + fh, tone, {"f": f, "r": sd, "l": sd, "b": [win(q, y + 0.8, 1.0, 1.5, tone=FRAME) for q in (-2, 2)]}, trim=LIMEW, deep=0.35)
                if i and s.q < 2 or i in (2, 4):
                    at, L = s.face("f", w, d)
                    with at:
                        gallery(s, 3.0 if i % 2 else 6.0, y + 0.1, 1.05, WALNUT, posts=2, h=0, box=i % 2 == 0)
            y = 0.4 + n * fh
            course(s, w, d, y - 0.1, 0.2, 0.24, LIMEW)
            peak(s, w, d, y, 3.6, SLATEB if n == 5 else SLATED, 0.6, PSTONES if n == 5 else PLIME, ridge)
            s.chimney(-1.8, -1.5, y + 1.4, 2.9, tone=FOOTST)
    s.lay(15.6, 11, 21)


def terraceFlats(s):
    """A stepped house: each floor stands back from the one below and has the roof before it for a garden."""
    fh, w = 3.2, 14.0
    for i in range(5):
        y, d, W = i * fh, 9.2 - i * 1.35, w - i * 1.5
        n = 5 if i < 2 else 4 if i < 4 else 3
        xs = [(q - (n - 1) / 2) * (W - 1.6) / n for q in range(n)]
        z = -(9.2 - d) / 2 + 0.2
        f = [win(q, y + 0.8, 1.35, 1.6, "low" if i == 0 else "rect", tone=FRAME, trim=LIMEW) if not (i == 0 and k == n // 2) else door(q, 0.1, 1.6, 2.6, "round", tone=BLUEW, band=True) for k, q in enumerate(xs)]
        sd = [win(q, y + 0.8, 1.1, 1.6, tone=FRAME, trim=LIMEW) for q in ((-d / 4, d / 4) if d > 5 else (0,))]
        storey(s, W, d, y, y + fh, PSTONES if i < 2 else PLIME, {"f": f, "r": sd, "l": sd, "b": [win(q, y + 0.8, 1.1, 1.6, tone=FRAME) for q in xs[::2]]}, cz=z, trim=LIMEW, deep=0.35)
        if i < 4:
            edge(s, W + 0.1, d + 0.1, y + fh, PSTONES, h=0.8, t=0.22, floor=PALEB, cap=LIMEW, cz=z)
            for q in range((7, 5, 3)[s.q]):
                x = (q + 0.5 - (7, 5, 3)[s.q] / 2) * (W - 1.2) / (7, 5, 3)[s.q]
                s.ball(x, y + fh + 0.75, z + d / 2 - 0.55, 0.5, LEAFY.but(c=[0x4f8a3a, 0x6aa348, 0x86b858][(q + i) % 3]), sy=0.85, seg=(8, 6, 4)[s.q], rings=(5, 4, 3)[s.q])
        else:
            s.hip(W, d, y + fh, 2.9, SLATEB, over=0.6, flat=0.5)
            for x in (-2.6, 2.6):
                s.chimney(x, z, y + fh + 0.8, 2.6, tone=FOOTST)
    s.lay(15.4, 11, 20)


def guildHall(s):
    """The hall of the islands: one long stone roof, three gables to the square, a slim tower with a lantern in the middle."""
    w, d, h = 25.0, 13.0, 7.2
    s.box(-w / 2 - 0.6, 0, -d / 2 - 0.6, w + 1.2, 0.5, d + 1.2, FOOTST, b=0.06, n=n_(s), skip="y")
    xs = [(-8.4), 0.0, 8.4]
    f = [win(x + q, 1.5, 1.5, 4.2, "round", tone=FRAME, trim=LIMEW) for x in (xs[0], xs[2]) for q in (-2.4, 0, 2.4)] + [door(0, 0.5, 2.6, 4.2, "round", tone=BLUEW, band=True), win(-3.0, 1.5, 1.4, 3.8, "round", tone=FRAME, trim=LIMEW), win(3.0, 1.5, 1.4, 3.8, "round", tone=FRAME, trim=LIMEW)]
    sd = [win(q, 1.5, 1.5, 4.2, "round", tone=FRAME, trim=LIMEW) for q in (-4, 0, 4)]
    storey(s, w, d, 0.5, h, PSTONES, {"f": f, "r": sd, "l": sd, "b": [win(q, 1.5, 1.5, 4.2, "round", tone=FRAME) for q in (-9, -4.5, 0, 4.5, 9)]}, trim=LIMEW, deep=0.6)
    course(s, w, d, h - 0.15, 0.25, 0.3, LIMEW)
    s.gable(w, d, h, 6.4, SLATEB, 0.8, PSTONES, "x", 0.3, WALNUT)
    for x in xs:
        with s.at(x, 0, d / 2 - 2.6):
            s.gable(6.6, 6.0, h, 5.0, SLATED, 0.5, PSTONES, "z", 0.26, WALNUT)
            with s.at(0, 0, 3.02):
                if s.q < 2:
                    s.m.slab(shape(0, h + 1.0, 1.6, 2.1, "round", s.q), -0.2, 0.12, LIMEW, b=0, r=0.0, n=1, bn=1)
                s.pane(0, h + 1.15, 1.1, 1.6, 0.14)
    for x in range(-4, 5, 2):
        if x and s.q < 2:
            s.box(x * 2.9 - 0.35, 0, d / 2, 0.7, h - 0.6, 0.7, PSTONES, b=0.06, n=n_(s), skip="z")
    t, H = 3.6, 21.0
    with s.at(0, 0, -1.4):
        s.box(-t / 2, h + 3, -t / 2, t, H - h - 3, t, PSTONES, b=0.05, n=n_(s))
        for k in range(4):
            with s.at(0, 0, 0, ry=k * math.pi / 2):
                s.pane(0, H - 3.6, 1.7, 2.6, t / 2 + 0.03)
                if s.q < 2:
                    s.box(-0.06, H - 3.6, t / 2 + 0.03, 0.12, 2.6, 0.08, LIMEW, n=0)
        course(s, t, t, H - 0.2, 0.3, 0.35, LIMEW)
        s.hip(t, t, H + 0.15, 6.8, SLATEB, over=0.5, flat=0.0)
        s.ball(0, H + 7.3, 0, 0.28, GOLD, seg=8, rings=5)
    s.lay(27, 15.5, 28)


def _tower(s, w, d, n, corner, glass=CURTAIN, back=()):
    """Tall and quiet: stone piers at its corners, glass in bays between, a band of stone every few floors."""
    fh, s.cut = 3.0, 4
    foot(s, w + 1.2, 4.0, PSTONES, 3, d + 1.2)
    y = 4.0
    parts = back or ((n, 1.0),)
    for m, k in parts:
        W, D = w * k, d * k
        s.glass(W, D, y, m, fh, max(3, round(W / 1.5)), max(3, round(D / 1.5)), glass)
        for x in (-1, 1):
            for z in (-1, 1):
                s.cbox(x * (W / 2 - 0.35), y, z * (D / 2 - 0.35), 1.25, m * fh, 1.25, PSTONES, b=0.05, n=n_(s))
        for i in range(0, m + 1, (4, 4, 8)[s.q]):
            s.box(-W / 2 - 0.22, y + i * fh - 0.2, -D / 2 - 0.22, W + 0.44, 0.42, D + 0.44, LIMEW, b=0.04, n=n_(s))
        y += m * fh
        if (m, k) != parts[-1] and s.q < 2:
            for i in range(10):
                a = i / 10 * TAU
                s.ball(max(-W / 2, min(W / 2, math.cos(a) * W * 0.7)) * 0.94, y + 0.5, max(-D / 2, min(D / 2, math.sin(a) * D * 0.7)) * 0.94, 0.75, LEAFY.but(c=[0x4f8a3a, 0x6aa348, 0x86b858][i % 3]), sy=0.8, seg=(8, 6)[s.q], rings=(5, 4)[s.q])
        if (m, k) != parts[-1]:
            s.box(-W / 2, y - 0.02, -D / 2, W, 0.3, D, PALEB, n=0)
    return y, w * parts[-1][1], d * parts[-1][1]


def keepTower(s):
    """A square tower under one steep slate roof with a lantern on it."""
    y, w, d = _tower(s, 11.0, 11.0, 19, 1)
    s.hip(w, d, y + 0.2, 9.0, SLATEB, over=0.8, flat=0.12)
    s.box(-0.9, y + 9.0, -0.9, 1.8, 2.2, 1.8, Tone(0xffe2a4, "clean", 0.3, g=0.6), n=0)
    s.hip(1.8, 1.8, y + 11.2, 2.4, SLATED, over=0.3, flat=0.0)
    s.lay(13, 13, y + 14)


def stepTower(s):
    """One that stands back twice on its way up, a garden on each step."""
    y, w, d = _tower(s, 12.0, 10.5, 20, 1, back=((8, 1.0), (7, 0.78), (6, 0.56)))
    s.hip(w, d, y + 0.2, 5.4, SLATED, over=0.6, flat=0.3)
    s.rod([(0, y + 5, 0), (0, y + 11, 0)], 0.12, IRONB, seg=(6, 4, 3)[s.q])
    s.lay(14, 12.5, y + 11)


def mastTower(s):
    """The tall one airships tie up at: a glass shaft, an open deck near the top, a mast with a ring."""
    y, w, d = _tower(s, 9.6, 9.6, 22, 1)
    s.box(-w / 2 - 2.2, y + 0.1, -d / 2 - 2.2, w + 4.4, 0.4, d + 4.4, WALNUT, b=0.05, n=n_(s))
    r = w / 2 + 2.0
    rails(s, [(-r, -r), (r, -r), (r, r), (-r, r), (-r, -r)], y + 0.5, WALNUT, "plain", 1.0)
    s.box(-2.6, y + 0.5, -2.6, 5.2, 3.6, 5.2, PSTONES, b=0.05, n=n_(s), skip="y")
    s.hip(5.2, 5.2, y + 4.1, 3.6, SLATEB, over=0.6, flat=0.0)
    s.rod([(0, y + 7, 0), (0, y + 15, 0)], 0.2, IRONB, seg=(7, 5, 3)[s.q], scale=[1, 0.4])
    s.torus(0, y + 12.5, 0, 0.9, 0.1, GOLD, seg=(16, 10, 6)[s.q], tube=3)
    s.lay(14.4, 14.4, y + 15)


NEAR = [stoneHouse, cliffHouse, turretHome, airDock, bellHouse, longHouse, shopHouse]
BLOCKS = [slateFlats, terraceFlats, guildHall, keepTower, stepTower, mastTower]
