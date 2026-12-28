"""
The rest of the bazaar (phase 38): three homes for the hillside, two kinds of flats, three towers and the Lantern Gate.
None of them is a copy of a real building, and none is a place of worship.
"""
import math

from bazaar_town import BLUEW, GREENW, OLDW, PSTONE, REDW, ROSEST, SANDST, roofroom
from depth import *  # noqa: F401,F403
from arch import LEAFY, PBRICK

CURTAIN = Tone(0xffffff, "curtain", 1.0)
ROCK = Tone(0xb08a66, "stone", 0.95)


def footing(s, w, d, cx=0.0, cz=0.0, deep=4.6):
    """What a house on a slope stands on."""
    s.box(cx - w / 2 - 0.12, -deep, cz - d / 2 - 0.12, w + 0.24, deep, d + 0.24, ROCK, b=0.0, n=0, skip="y")


def pergola(s, x, z, w, d, y, h=2.2):
    for a in (-w / 2, w / 2):
        for b in (-d / 2, d / 2):
            s.box(x + a - 0.07, y, z + b - 0.07, 0.14, h, 0.14, TEAK, n=0, skip="yY")
    if s.q == 2:
        return
    for b in (-d / 2, d / 2):
        s.box(x - w / 2 - 0.3, y + h, z + b - 0.07, w + 0.6, 0.14, 0.14, TEAK, n=0)
    k = 7 if s.q == 0 else 3
    for i in range(k):
        s.box(x - w / 2 + i * w / (k - 1) - 0.05, y + h + 0.12, z - d / 2 - 0.3, 0.1, 0.1, d + 0.6, TEAK, n=0)
    for i in range(9 if s.q == 0 else 3):
        s.ball(x + math.sin(i * 2.4) * w * 0.42, y + h + 0.24, z + math.cos(i * 1.7) * d * 0.42, 0.42 + 0.12 * (i % 3), LEAFY.but(c=[0x4f7a33, 0x6a9440, 0xd8346f][i % 3]), sy=0.5, seg=7 if s.q == 0 else 5, rings=5 if s.q == 0 else 3)


def hillA(s):
    """Two white-edged boxes stepped up the slope: a terrace with a vine over it, stairs up the front."""
    footing(s, 7.6, 6.6)
    storey(s, 7.6, 6.6, 0, 3.1, PSTUCCO, {"f": [door(-2.4, 0.05, 1.1, 2.2, "round", tone=BLUEW, band=True), win(-0.4, 1.0, 0.95, 1.2, tone=BLUEW, shut=(165, 120), shut_tone=BLUEW)], "r": [win(-1.4, 1.0, 0.9, 1.2, tone=BLUEW), win(1.4, 1.0, 0.9, 1.2, tone=BLUEW)], "l": [win(0, 1.0, 0.9, 1.2, tone=BLUEW)]}, deep=0.28)
    edge(s, 7.6, 6.6, 3.1, PSTUCCO, 0.75, kind="solid")
    storey(s, 4.2, 4.2, 3.1, 6.1, PSTUCCO, {"f": [door(-0.9, 3.2, 1.0, 2.1, "round", tone=BLUEW, band=True), win(0.95, 4.0, 0.9, 1.1, "round", tone=BLUEW)], "r": [win(0, 4.0, 0.9, 1.2, tone=BLUEW, shut=(140, 170), shut_tone=BLUEW)], "l": [win(0, 4.0, 0.9, 1.2, tone=BLUEW)]}, cx=-1.7, cz=-1.2, deep=0.28)
    edge(s, 4.2, 4.2, 6.1, PSTUCCO, 0.7, kind="solid", cx=-1.7, cz=-1.2)
    pergola(s, 2.1, 1.0, 2.6, 3.4, 3.15)
    if s.q < 2:
        with s.at(0, 0, 3.3):
            stairs(s, 0.7, 0, 3.1, 0.0, 1.0, PSTUCCO, 1, 0.28)
    tank(s, 2.6, 3.15, -2.0)
    washing(s, -3.6, 0.2, 6.15, 0.2, 2)
    s.lay(7.6, 6.6, 7)


def hillB(s):
    """A thin tall one under a tiled roof, a wooden balcony hanging off its second floor."""
    w, d = 5.4, 5.6
    footing(s, w, d)
    ys = (0, 2.9, 5.6, 8.0)
    for i, (a, b) in enumerate(zip(ys, ys[1:])):
        storey(s, w, d, a, b, PSTUCCO if i < 2 else OLDW, {
            "f": [[door(1.2, 0.05, 1.05, 2.15, tone=REDW, band=True), win(-1.1, 1.0, 0.95, 1.1, tone=REDW, bars=True)], [door(-1.1, a + 0.1, 0.95, 2.1, tone=REDW), win(1.2, a + 0.85, 0.95, 1.2, tone=REDW, shut=(160, 95), shut_tone=REDW)], [win(x, a + 0.75, 0.8, 1.15, tone=REDW, sill=False) for x in (-1.6, 0, 1.6)]][i],
            "r": [win(0, a + 0.85, 0.9, 1.15, tone=REDW, shut=(170, 130) if i == 1 else None, shut_tone=REDW)], "l": [win(0.6, a + 0.85, 0.9, 1.15, tone=REDW)]}, cz=0.12 * i, deep=0.28)
    with s.at(0, 0, d / 2 + 0.12):
        carved(s, 0, 2.95, w - 0.4, 2.2, 1.05, 3, TEAK, None, "cross", None, drop=0.7)
        if s.q < 2:
            beams(s, w, 5.5, 0, 0.3, 0.7)
    with s.at(0, 0, 0.24):
        s.gable(w + 0.2, d, 8.0, 1.9, TERRA, over=0.55, wall=OLDW)
    s.chimney(1.4, -1.2, 8.6, 1.9, PSTUCCO)
    s.lay(w, d + 1, 10)


def hillC(s):
    """A long low house with a porch of three arches, a room on one end, a court with a tree beside it."""
    footing(s, 9.0, 6.0)
    storey(s, 9.0, 4.0, 0, 3.0, PSTUCCO, {"f": [door(0.4, 0.05, 1.1, 2.2, "round", tone=GREENW), win(-2.0, 1.0, 0.95, 1.2, tone=GREENW), win(2.6, 1.0, 0.95, 1.2, tone=GREENW)], "r": [win(0, 1.0, 0.95, 1.2, tone=GREENW, shut=(160, 160), shut_tone=GREENW)], "l": [win(0, 1.0, 0.95, 1.2, tone=GREENW)]}, cz=-1.0, deep=0.28)
    with s.at(0, 0, 2.95):
        wall(s, 6.4, 0, 2.7, [gap(x, 0.05, 1.5, 2.2, "round") for x in (-2.0, 0, 2.0)], PSTUCCO, 0.3, x=-1.3)
        if s.q < 2:
            tiles(s, -1.3, 2.62, 6.9, 0.35, 0.55, TERRA, z=-1.6)
            s.quad((-4.6, 2.75, 0.25), (2.0, 2.75, 0.25), (2.0, 3.1, -2.0), (-4.6, 3.1, -2.0), TERRA)
            s.quad((-4.5, 0.04, 0.0), (1.9, 0.04, 0.0), (1.9, 0.04, -2.0), (-4.5, 0.04, -2.0), FLOOR)
    edge(s, 9.0, 4.0, 3.0, PSTUCCO, 0.7, kind="stepped", cz=-1.0)
    storey(s, 3.6, 3.4, 3.0, 5.7, PSTUCCO, {"f": [win(0, 3.7, 1.1, 1.4, "round", tone=GREENW, shut=(170, 100), shut_tone=GREENW)], "r": [win(0, 3.8, 0.9, 1.1, tone=GREENW)], "l": [door(0.4, 3.1, 0.9, 2.0, tone=GREENW)]}, cx=2.6, cz=-1.1, deep=0.28)
    with s.at(2.6, 0, -1.1):
        s.hip(3.6, 3.4, 5.7, 1.3, TERRA, over=0.45)
    if s.q < 2:
        jar(s, 2.7, 0.05, 1.7, 0.36)
        jar(s, 3.4, 0.05, 1.9, 0.27)
        pot_plant(s, 4.0, 0.05, 1.4, 0.34, 2)
    washing(s, -4.0, -0.2, 3.05, -0.6, 5)
    s.lay(9, 6, 6.5)


def flat_floor(s, w, d, y, fh, i, tone, wood, n=5):
    """One floor of flats: windows at odd widths, some shutters open, some rooms walled in with wood."""
    r = lambda k: (i * 7 + k * 5) % 11
    def side(W, n, q):
        out = []
        for k in range(n):
            x = -W / 2 + (k + 0.5) * W / n
            m = r(k + q)
            if m % 4 == 1 and q == 0:
                out.append(door(x, y + 0.1, 1.05, 2.25, tone=wood, plain=True))
            else:
                out.append(win(x, y + 0.85, 1.15 if m % 3 else 0.9, 1.35, "low" if m % 5 == 0 else "rect", tone=wood, shut=((165, 110), (90, 170), None, (172, 172))[m % 4] if s.q == 0 else None, shut_tone=wood, hood=TERRA if m % 6 == 2 else None))
        return out
    q = s.q
    if y > 11:  # (up there nobody sees a frame)
        s.q = max(1, q)
    storey(s, w, d, y, y + fh, tone, {"f": side(w, n, 0)}, deep=0.26, sides="f")
    s.q = max(1, q)
    storey(s, w, d, y, y + fh, tone, {"b": side(w, max(2, n - 3), 3), "r": side(d, 2, 1), "l": side(d, 2, 2)}, deep=0.26, sides="brl")
    s.q = q


def stepFlats(s):
    """Five floors that step back twice: gardens on the steps, balconies of three kinds, water tanks, a stair tower."""
    w, d = 16.0, 11.0
    storey(s, w, d, 0, 4.0, PSTUCCO, {"f": [shop(x, 0.05, 2.9, 2.9, "low", seed=70 + i, cloth=DYES[(i * 3) % 8], out=1.5, tilt=0.08 * (i % 3 - 1)) for i, x in enumerate((-5.9, -2.4, 2.4, 5.9))] + [door(0, 0.1, 1.4, 2.6, "round", tone=GREENW, band=True)], "r": [win(-2.5, 1.2, 1.1, 1.5, bars=True), win(2.5, 1.2, 1.1, 1.5, bars=True)], "l": [win(0, 1.2, 1.1, 1.5, bars=True)], "b": [win(x, 1.2, 1.2, 1.5) for x in (-5, 0, 5)]})
    y = 4.0
    for i, (ww, cx) in enumerate(((16.0, 0), (16.0, 0), (12.4, -1.8), (8.6, -3.7))):
        fine = s.q
        if i > 1:  # (high up, nobody sees the bevels)
            s.q = max(1, fine)
        with s.at(cx, 0, 0):
            flat_floor(s, ww, d - (1.6 if i > 1 else 0), y, 3.0, i, PSTUCCO, (GREENW, BLUEW, REDW, GREENW)[i], (6, 6, 4, 3)[i])
            with s.at(0, 0, (d - (1.6 if i > 1 else 0)) / 2):
                for k in range((3, 3, 2, 1)[i]):
                    x = -ww / 2 + (k + 0.5) * ww / (3, 3, 2, 1)[i] + (0.6 if i % 2 else -0.6)
                    if (i + k) % 3 == 0:
                        carved(s, x, y + 0.05, 3.2, 2.3, 1.05, 2, TEAK, None, "cross", TERRA, drop=0.6)
                    else:
                        s.balcony(x, y + 0.1, 3.0, 1.1, rail=IRONB, slab=LIME, solid=None if (i + k) % 3 == 1 else PSTUCCO)
        s.q = fine
        y += 3.0
        if i == 1:
            edge(s, 16.0, d, y, PSTUCCO, 0.8, kind="pierced")
            pergola(s, 6.3, 0.5, 2.6, 5.0, y + 0.05)
        if i == 2:
            edge(s, 12.4, d - 1.6, y, PSTUCCO, 0.8, kind="solid", cx=-1.8)
            for k in range(4 if s.q < 2 else 0):
                s.ball(2.9, y + 0.6, -3 + k * 2, 0.6, LEAFY.but(c=[0x4f8a35, 0x6aae3c, 0xd9486a, 0x4f8a35][k]), seg=8, rings=5, sy=0.8)
    edge(s, 8.6, d - 1.6, y, PSTUCCO, 0.8, kind="stepped", cx=-3.7)
    tank(s, -6.0, y + 0.1, -2.0)
    roofroom(s, -2.2, -1.8, 3.2, 3.0, y + 0.1, 2.4, PSTUCCO, 1.0)
    washing(s, -7.2, -3.8, y + 0.1, 2.0, 3)
    course(s, w, d, 3.86, 0.2, 0.2)
    s.lay(w, d + 2, y + 3)


def galleryFlats(s):
    """Open galleries across the whole front on slim piers, doors behind them, stairs in a round tower at the end."""
    w, d, fh, n = 15.0, 9.4, 3.1, 5
    storey(s, w, d, 0, 3.8, PBRICK, {"f": [shop(x, 0.05, 2.7, 2.8, "round", seed=80 + i, cloth=DYES[(i * 5 + 2) % 8] if i != 2 else None, out=1.3) for i, x in enumerate((-5.7, -2.0, 1.7, 5.4))], "r": [win(0, 1.2, 1.2, 1.5, "round")], "l": [win(-2, 1.2, 1.2, 1.5, "round"), win(2, 1.2, 1.2, 1.5, "round")], "b": [win(x, 1.2, 1.1, 1.5) for x in (-5, 0, 5)]})
    y = 3.8
    for i in range(n):
        fine = s.q
        if i > 1:
            s.q = max(1, fine)
        flat_floor(s, w, d, y, fh, i + 3, PSTUCCO, (BLUEW, GREENW)[i % 2], 6)
        with s.at(0, 0, d / 2):
            s.box(-w / 2, y - 0.16, 0, w, 0.18, 1.6, LIME, b=0.03, n=n_(s), skip="z")
            if s.q < 2:
                rails(s, [(-w / 2 + 0.1, 1.5), (w / 2 - 0.1, 1.5)], y, TEAK if i % 2 else REDW, "panel")
                for k in range(5):  # blinds, let down here and there
                    m = (i * 3 + k * 4) % 7
                    if m < 3:
                        cw = (w - 0.5) / 5
                        L = (1.0, 1.5, 0.7)[m]
                        s.box(-w / 2 + 0.6 + k * cw, y + fh - 0.2 - L, 1.3, cw - 0.75, L, 0.05, Tone([0xe8d9b0, 0x3f8f86, 0xd8763a, 0xc23f4a, 0x4a78b8][(i + k) % 5], "canvas", 0.85), n=0)
                if s.q == 0 and i in (1, 3):
                    for k in range(5):
                        s.box(-6 + k * 1.05 + i, y + 0.35, 1.56, 0.8, 0.75, 0.04, Tone(DYES[(k * 3 + i) % 8], "canvas", 0.9), n=0)
            else:
                s.box(-w / 2, y, 1.4, w, 0.85, 0.1, LIME, n=0, skip="y")
        s.q = fine
        y += fh
    with s.at(0, 0, d / 2):
        for k in range(6):
            x = -w / 2 + 0.25 + k * (w - 0.5) / 5
            s.box(x - 0.24, 0, 1.12, 0.48, y, 0.48, PSTUCCO, b=0.03, n=n_(s), skip="yY")
        tiles(s, 0, y - 0.1, w + 0.8, 1.9, 0.75, TERRA) if s.q < 2 else None
    edge(s, w, d, y, PSTUCCO, 0.9, kind="solid")
    with s.at(w / 2 + 0.6, 0, d * 0.12):  # the stair tower
        k = 12 if s.q == 0 else 7
        s.cyl(0, 0, 0, 2.0, y + 2.6, PSTUCCO, seg=k, n=0, b=0)
        for i in range(n * 2 if s.q < 2 else 0):
            a = 0.5 + i * 0.9
            with s.at(math.sin(a) * 1.96, 0, math.cos(a) * 1.96, ry=a):
                s.pane(0, 3.0 + i * 1.6, 0.55, 1.0, 0.03)
                s.box(-0.36, 2.86 + i * 1.6, 0, 0.72, 0.14, 0.16, LIME, n=0, skip="z")
        s.cyl(0, y + 2.6, 0, 2.5, 1.9, TERRA, top=0.05, seg=k, n=1)
    tank(s, -5.0, y + 0.1, -2.4)
    washing(s, -2.8, 3.6, y + 0.1, -0.4, 7)
    s.lay(w + 3, d + 3, y + 4)


def painted(s, w, d, y, floors, bw, bd):
    """Windows drawn by the shader, set back in its own way: high up and always far off."""
    q, s.q = s.q, max(1, s.q)
    s.body(w, d, y, floors, 3.2, bw, bd, PSTUCCO, style=1)
    s.q = q


def terraceTower(s):
    """A tower like a hillside: five blocks, each turned back from the one below, trees and vines on every step."""
    y, w, d = 0.0, 20.0, 17.0
    s.box(-w / 2 - 0.4, 0, -d / 2 - 0.4, w + 0.8, 0.5, d + 0.8, SANDST, b=0.05, n=n_(s), skip="y")
    cx = 0.0
    for t, fl in enumerate((5, 5, 5, 4, 4)):
        H = fl * 3.2
        with s.at(cx, 0, 0):
            if t == 0:
                for side in "fbrl":
                    at, W = s.face(side, w, d)
                    with at:
                        s.arcade(W, 0.5, 5.6, 6 if side in "fb" else 5, PSTONE, door=side == "f")
                painted(s, w, d, 5.6, fl - 1, 8, 7)
                H = 5.6 + (fl - 1) * 3.2
            else:
                painted(s, w, d, y, fl, int(w / 2.4), int(d / 2.4))
            if s.q < 2:
                for side in "fr":  # deep balconies up one part of each side
                    at, W = s.face(side, w, d)
                    with at:
                        for f in range(1 if t == 0 else 0, fl):
                            yy = (5.6 + (f - 1) * 3.2 if t == 0 else y + f * 3.2) + 0.05
                            x = W * (0.24 if t % 2 else -0.24)
                            s.box(x - W * 0.2, yy, 0, W * 0.4, 0.2, 1.5, LIME, n=0, skip="z")
                            s.box(x - W * 0.2, yy + 0.2, 1.38, W * 0.4, 0.8, 0.12, ROSEST, n=0, skip="y")
                            for q in (-1, 1):
                                s.box(x + q * W * 0.2 - (0.12 if q > 0 else 0), yy + 0.2, 0, 0.12, 0.8, 1.4, ROSEST, n=0, skip="yz")
            y += H
            s.ledge(w, d, y - 0.1, 0.4, 0.35, LIME)
            s.parapet(w + 0.4, d + 0.4, y + 0.3, 0.9, tone=PSTUCCO, roof=FLOOR)
        nw, nd = w - 3.4, d - 2.8
        ncx = cx + (1.4 if t % 2 else -1.4)
        if t < 4:
            for i in range((10, 6, 4)[s.q]):  # gardens on the step
                a = i / (10, 6, 4)[s.q] * TAU + t
                px, pz = max(-1, min(1, math.cos(a) * 1.5)) * (w / 2 - 0.8), max(-1, min(1, math.sin(a) * 1.5)) * (d / 2 - 0.7)
                s.ball(cx + px, y + 1.2, pz, 1.0 + 0.3 * (i % 3), LEAFY.but(c=[0x4f8a35, 0x6aae3c, 0x3f7a3a, 0xd9486a][i % 4]), seg=(8, 6, 5)[s.q], rings=(6, 4, 3)[s.q], sy=0.8)
        w, d, cx = nw, nd, ncx
        y += 0.3 if t < 4 else 0
    with s.at(cx * 0.0, 0, 0):
        pergola(s, -1.4, 0.5, 5.0, 5.0, y + 0.4, 3.0)
    s.lay(20.8, 17.8, y + 4)


def finTower(s):
    """A slim slab: glass between deep stone fins, a tall opening two thirds up with a garden in it."""
    w, d, fh = 19.0, 9.0, 3.3
    s.lobby(w, d, 5.4)
    parts = ((5.4, 14), (0, 3), (0, 6))
    y = 5.4
    s.glass(w, d, y, 14, fh, 8, 4, CURTAIN, bands=ROSEST)
    y1 = y + 14 * fh
    s.cbox(0, y1, 0, w + 0.3, 0.5, d + 0.3, SANDST, b=0.05, n=n_(s))
    for x in (-w / 2 + 2.0, w / 2 - 2.0):  # the opening: two legs and a garden
        with s.at(x, 0, 0):
            s.glass(4.0, d, y1 + 0.5, 3, fh, 2, 4, CURTAIN)
    for i in range((7, 4, 2)[s.q]):
        s.ball(-4 + i * 8 / max(1, (7, 4, 2)[s.q] - 1), y1 + 1.8 + 0.5 * (i % 2), (i % 3 - 1) * 1.8, 1.5, LEAFY.but(c=[0x4f8a35, 0x6aae3c, 0x3f7a3a][i % 3]), seg=(9, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
    y2 = y1 + 0.5 + 3 * fh
    s.cbox(0, y2, 0, w + 0.3, 0.5, d + 0.3, SANDST, b=0.05, n=n_(s))
    s.glass(w, d, y2 + 0.5, 6, fh, 8, 4, CURTAIN, bands=ROSEST)
    y3 = y2 + 0.5 + 6 * fh
    for side in "fb":
        at, W = s.face(side, w, d)
        with at:
            for i in range(9 if s.q < 2 else 5):
                x = -W / 2 + i * W / ((9 if s.q < 2 else 5) - 1)
                top = y3 + 2.4 - abs(i / (8 if s.q < 2 else 4) - 0.4) * 5
                if s.q == 2 or i in (0, 1, 7, 8):
                    s.box(x - 0.16, 5.4, 0, 0.32, top - 5.4, 1.3, SANDST, n=0, skip="zy")
                else:
                    s.box(x - 0.16, 5.4, 0, 0.32, y1 - 5.4, 1.3, SANDST, n=0, skip="zy")
                    s.box(x - 0.16, y2, 0, 0.32, top - y2, 1.3, SANDST, n=0, skip="z")
    s.parapet(w, d, y3, 1.0, tone=SANDST, roof=FLOOR)
    s.clutter(w, d, y3 + 0.05, tank=False)
    s.lay(w, d + 2.6, y3 + 2)


def drumTower(s):
    """An eight-sided tower whose balconies climb round it like a stair, a garden and a glass room on top."""
    fh, n, r = 3.3, 20, 6.6
    k = 8
    s.cyl(0, 0, 0, r + 3.0, 0.5, SANDST, seg=k, n=n_(s))
    p = r * math.cos(math.pi / k)
    W = 2 * r * math.sin(math.pi / k)
    def ring(y, floors, kind="curtain", tone=CURTAIN):
        for i in range(k):
            a = (i + 0.5) / k * TAU
            with s.at(math.sin(a) * p, 0, math.cos(a) * p, ry=a):
                s.cells(W + 0.02, y, floors, fh, 2, tone, kind=kind)
    with s.at(0, 0, 0):
        for i in range(k):
            a = (i + 0.5) / k * TAU
            with s.at(math.sin(a) * p, 0, math.cos(a) * p, ry=a):
                s.arcade(W, 0.5, 5.6, 2, PSTONE) if s.q < 2 else s.cells(W, 0.5, 1, 5.1, 2, PSTONE.but(r=0.1), kind="shop")
    ring(5.6, n)
    top = 5.6 + n * fh
    for j in range(n + 1):
        y = 5.6 + j * fh
        a = j * 0.42
        ox, oz = math.sin(a) * 0.95, math.cos(a) * 0.95
        if s.q == 2 and j % 2:
            continue
        s.cyl(ox, y - 0.18, oz, r + 0.95, 0.3, LIME, seg=(16, 10, 8)[s.q], n=0, b=0)
        if s.q < 2 and j < n:  # the rail, only where the floor sticks out
            m = 9 if s.q == 0 else 5
            for i in range(m):
                b = a + (i / (m - 1) - 0.5) * 2.2
                R = r + 0.86
                b2 = a + ((i + 1) / (m - 1) - 0.5) * 2.2
                if i < m - 1:
                    c = (b + b2) / 2
                    L = 2 * R * math.sin((b2 - b) / 2)
                    with s.at(ox + math.sin(c) * R * 0.995, 0, oz + math.cos(c) * R * 0.995, ry=c):
                        s.box(-L / 2, y + 0.12, -0.05, L, 0.85, 0.08, ROSEST if j % 5 else GREENW, n=0, skip="y")
            if s.q == 0 and j % 3 == 0:
                for i in range(3):
                    b = a + (i - 1) * 0.5
                    s.ball(ox + math.sin(b) * (r + 0.35), y + 0.75, oz + math.cos(b) * (r + 0.35), 0.5, LEAFY.but(c=[0x4f8a35, 0x6aae3c, 0xd9486a][i]), seg=7, rings=5)
    s.cyl(0, top + 0.1, 0, 4.2, 3.4, Tone(0x9fb6bf, "clean", 0.12), seg=(12, 8, 6)[s.q], n=0, b=0)
    s.cyl(0, top + 3.5, 0, 5.0, 0.4, SANDST, seg=(16, 10, 6)[s.q], n=n_(s))
    for i in range((8, 5, 0)[s.q]):
        a = i / (8, 5, 1)[s.q] * TAU
        s.ball(math.sin(a) * 5.8, top + 0.9, math.cos(a) * 5.8, 0.9, LEAFY.but(c=[0x4f8a35, 0x6aae3c][i % 2]), seg=7, rings=5)
    s.lay(19, 19, top + 4)


def lanternGate(s):
    """The old town gate: a deep vault between two round towers, a lit gallery over it, stairs up both sides, great open doors."""
    w, d, h = 11.0, 7.0, 10.4
    ow, oh = 5.4, 7.0
    line = shape(0, 0.02, ow, oh, "point", s.q)
    storey(s, w, d, 0, 7.8, PSTONE, {"f": [gap(0, 0.02, ow, oh, "point")], "b": [gap(0, 0.02, ow, oh, "point")]}, sides="fb", trim=SANDST)
    if s.q < 2:
        n = len(line)
        for i in range(n):
            (x0, y0), (x1, y1) = line[i], line[(i + 1) % n]
            if max(y0, y1) > 0.1:
                s.quad((x1, y1, -d / 2 + 0.3), (x1, y1, d / 2 - 0.3), (x0, y0, d / 2 - 0.3), (x0, y0, -d / 2 + 0.3), PSTONE)
    else:
        s.quad((-ow / 2, 0, d / 2 + 0.05), (ow / 2, 0, d / 2 + 0.05), (ow / 2, 6, d / 2 + 0.05), (-ow / 2, 6, d / 2 + 0.05), SOOT)
    gal = lambda: [win(x, 8.5, 1.15, 2.1, "foil", screen=SANDST if i % 2 else None, sill=False) for i, x in enumerate((-3.6, -1.8, 0, 1.8, 3.6))]
    storey(s, w, d, 7.8, 11.4, PSTONE, {"f": gal(), "b": gal()}, sides="fb", trim=SANDST)
    for ry in (0, math.pi):
        with s.at(0, 0, 0, ry=ry):
            with s.at(0, 0, d / 2):
                band_round(s, dict(x=0, y=0.02, w=ow, h=oh, kind="point"), line, SANDST, 0.42, 0.18)
                s.box(-w / 2, 7.6, 0, w, 0.24, 0.5, SANDST, b=0.05, n=n_(s), skip="z")
                if s.q < 2:
                    beams(s, w - 0.4, 7.5, 0, 0.42, 0.9, SANDST)
                    hood(s, 0, 11.1, w, 0.9, TERRA)
                for q in (-1, 1):
                    if ry == 0:  # the doors, thrown open
                        with s.at(q * (ow / 2 - 0.05), 0.05, -0.5, ry=-q * 1.2):
                            a = 0 if q < 0 else -2.6
                            s.box(a, 0, -0.1, 2.6, 5.4, 0.2, TEAK, b=0.03, n=n_(s))
                            if s.q == 0:
                                for i in range(4):
                                    s.box(a, 0.4 + i * 1.35, 0.08, 2.6, 0.22, 0.06, IRONB, n=0)
                                    for j in range(5):
                                        s.ball(a + 0.26 + j * 0.52, 0.51 + i * 1.35, 0.16, 0.07, BRASSY, seg=6, rings=4)
    edge(s, w, d, 11.4, PSTONE, 1.3, kind="stepped")
    for i, x in enumerate((-1.7, 0, 1.7)):
        if s.q < 2:
            lantern(s, x, 5.2 - 0.7 * (i % 2), 0.6 * (i - 1), 0.36, i)
            s.rod([(x, 6.9, 0.6 * (i - 1)), (x, 5.2 - 0.7 * (i % 2), 0.6 * (i - 1))], 0.02, IRONB, seg=3, caps=False)
    for q in (-1, 1):  # the round towers, leaning in as they rise
        with s.at(q * (w / 2 + 1.7), 0, 0.6):
            k = (18, 10, 7)[s.q]
            s.cyl(0, 0, 0, 3.5, 3.0, PSTONE, top=3.05, seg=k, n=0, b=0)
            s.cyl(0, 3.0, 0, 3.05, 8.6, PSTONE, top=2.7, seg=k, n=0, b=0)
            for y, r in ((3.0, 3.2), (7.6, 3.0), (11.5, 3.25)):
                s.cyl(0, y - 0.12, 0, r, 0.3, SANDST, seg=k, n=n_(s))
            if s.q < 2:
                for j in range(4):
                    a = q * 0.35 + (j - 1.5) * 0.62
                    y = 4.4 + (j % 2) * 4.0
                    R = 3.05 - (y - 3) / 8.6 * 0.35
                    with s.at(math.sin(a) * (R - 0.06), 0, math.cos(a) * (R - 0.06), ry=a):
                        s.pane(0, y, 0.55, 1.5, 0.06)
                        s.box(-0.42, y - 0.12, 0, 0.84, 0.14, 0.3, SANDST, n=0, skip="z")
                        s.box(-0.42, y + 1.5, 0, 0.84, 0.18, 0.3, SANDST, n=0, skip="z")
                        for g in (-0.42, 0.28):
                            s.box(g, y, 0, 0.14, 1.5, 0.24, SANDST, n=0, skip="zyY")
                # The room on top: open arches all round, lit.
                s.cyl(0, 11.7, 0, 1.7, 2.3, LAMPG, seg=8, n=0, b=0)
                for j in range(8):
                    a = (j + 0.5) / 8 * TAU
                    s.box(math.sin(a) * 2.6 - 0.16, 11.8, math.cos(a) * 2.6 - 0.16, 0.32, 2.3, 0.32, SANDST, n=0, skip="yY")
                    c = j / 8 * TAU
                    with s.at(math.sin(c) * 2.42, 0, math.cos(c) * 2.42, ry=c):
                        s.box(-0.95, 11.8, -0.06, 1.9, 0.75, 0.12, SANDST, n=0, skip="y")
            else:
                s.cyl(0, 11.7, 0, 2.6, 2.3, SOOT, seg=k, n=0, b=0)
            s.cyl(0, 14.1, 0, 3.5, 0.24, SANDST, seg=k, n=n_(s))
            s.cyl(0, 14.3, 0, 3.4, 1.7, TERRA, top=0.9, seg=k, n=0, b=0)
            s.cyl(0, 16.0, 0, 0.9, 0.5, SANDST, top=0.5, seg=8, n=0, b=0)
            if s.q == 0:
                s.rod([(0, 16.4, 0), (0, 18.4, 0)], 0.04, IRONB, seg=4)
                s.quad((0.02, 17.4, 0), (1.5, 17.6, 0), (1.5, 18.2, 0), (0.02, 18.35, 0), Tone(DYES[0 if q < 0 else 2], "canvas", 0.9))
                s.quad((0.02, 18.35, 0), (1.5, 18.2, 0), (1.5, 17.6, 0), (0.02, 17.4, 0), Tone(DYES[0 if q < 0 else 2], "canvas", 0.9))
        # Stairs up to the wall walk, on low side wings.
        x = q * (w / 2 + 6.7)
        s.box(x - 2.6, 0, -1.8, 5.2, 4.2, 3.4, PSTONE, b=0.05, n=n_(s), skip="y", cut=1.8 if s.q == 0 else 0)
        s.box(x - 2.7, 4.2, -1.9, 5.4, 0.2, 3.6, SANDST, b=0.04, n=n_(s))
        with s.at(0, 0, 1.6):
            stairs(s, x + q * 2.4, 0, 4.2, 0.0, 1.3, SANDST, -q, 0.27)
        if s.q == 0:
            pot_plant(s, x, 4.4, -0.6, 0.45, 1 + q)
            pot_plant(s, x + 1.3, 4.4, -0.9, 0.36, 0)
    s.lay(24.0, 8.5, 17)


FAR = [hillA, hillB, hillC, stepFlats, galleryFlats, lanternGate]
TOWERS = [terraceTower, finTower, drumTower]
