"""
The bazaar's houses, built again for phase 38 (depth.py): eight that stand near you, no two alike. Party walls: they are
made to stand shoulder to shoulder, fronts towards +z, some leaning out over the lane.
"""
import math

from depth import *  # noqa: F401,F403
from depth import _dim
from arch import GRAVEL, IRON, PBRICK

PSTONE = Tone(0xffffff, "stone", 1.0)
ROSEST = Tone(0xc9806a, "stone", 0.85)
SANDST = Tone(0xd9b48a, "stone", 0.85)
BLUEW = Tone(0x3f6f8f, "planks", 0.7)
GREENW = Tone(0x3f6b52, "planks", 0.7)
REDW = Tone(0x8a3a2c, "planks", 0.7)
OLDW = Tone(0x8a6a4c, "planks", 0.8)


def roofroom(s, x, z, w, d, y, h, tone=PSTUCCO, roof="flat", ry=0.0):
    """A small room on a flat roof, with a door and a window."""
    with s.at(x, 0, z, ry=ry):
        storey(s, w, d, y, y + h, tone, {"f": [door(-w * 0.2, y + 0.02, 0.8, 1.9)] + ([win(w * 0.27, y + 0.9, 0.7, 0.9, tone=BLUEW)] if w > 2.6 else []), "r": [win(0, y + 0.9, 0.8, 0.95)]}, deep=0.26)
        if roof == "flat":
            s.box(-w / 2 - 0.2, y + h, -d / 2 - 0.2, w + 0.4, 0.16, d + 0.4, LIME, b=0.04, n=n_(s))
        else:
            s.hip(w, d, y + h, roof, TERRA, over=0.35)


def step(s, x, w, n=2, tone=SANDST, out=0.34):
    for i in range(n):
        s.box(x - w / 2 - 0.12 * (n - 1 - i), 0, 0, w + 0.24 * (n - 1 - i), 0.17 * (i + 1), out * (n - i), tone, b=0.03, n=n_(s), skip="yz")


def carvedHouse(s):
    """A merchant's house: a shop below, a long carved balcony, shutters open at all angles, a room and washing on the roof."""
    w, d, y1, y2, h = 8.6, 8.2, 3.8, 7.2, 10.2
    storey(s, w, d, 0, y1, PSTUCCO, {
        "f": [shop(-1.75, 0.05, 4.1, 2.7, seed=1, sells="cloth", cloth=0xb8322a, out=1.7, tilt=0.12), door(2.55, 0.34, 1.35, 2.5, "foil", tone=BLUEW, band=True)],
        "r": [win(-2.0, 1.3, 0.9, 1.2, bars=True), win(1.6, 1.3, 0.9, 1.2, bars=True)], "l": [win(0, 1.3, 0.9, 1.2, bars=True)], "b": [door(0, 0.05, 1.2, 2.3), win(-2.8, 1.2, 1.0, 1.2)]})
    at, W = s.face("f", w, d)
    with at:
        step(s, 2.55, 1.6)
        beams(s, W, y1 - 0.2, 0, 0.5)
        wall_lamp(s, 1.45, 2.75, 0.5, 1)
        sign(s, 3.75, 3.35, 1.05, 0x2f66c0, 0)
    c = 0.42  # the upper floors stand out over the lane
    storey(s, w, d, y1, y2, PSTUCCO, {
        "f": [win(-2.9, y1 + 0.35, 1.05, 2.25, "foil", sill=False), win(-1.0, y1 + 0.35, 1.05, 2.25, "foil", sill=False), door(1.0, y1 + 0.15, 1.05, 2.4, "foil", band=True, tone=GREENW), win(2.9, y1 + 0.35, 1.05, 2.25, "foil", sill=False)],
        "r": [win(-2.0, y1 + 0.9, 0.95, 1.5, "low", shut=(160, 95), hood=TERRA), win(1.6, y1 + 0.9, 0.95, 1.5, "low", hood=TERRA)],
        "l": [win(-1.6, y1 + 0.9, 0.95, 1.5, "low"), win(1.8, y1 + 0.9, 0.95, 1.5, "low", shut=(120, 170))], "b": [win(-2.2, y1 + 0.9, 1, 1.5), win(1.8, y1 + 0.9, 1, 1.5)]}, cz=c)
    storey(s, w, d, y2, h, PSTUCCO, {
        "f": [win(-2.75, y2 + 0.85, 1.15, 1.45, shut=(165, 110), tone=GREENW, hood=TERRA, pots=3), win(0, y2 + 0.85, 1.15, 1.45, shut=(100, 172), tone=GREENW, hood=TERRA), win(2.75, y2 + 0.85, 1.15, 1.45, shut=(40, 160), tone=GREENW, hood=TERRA)],
        "r": [win(0, y2 + 0.85, 1.0, 1.35, shut=(150, 160), tone=GREENW)], "l": [win(0, y2 + 0.85, 1.0, 1.35, tone=GREENW)], "b": [win(0, y2 + 0.85, 1.0, 1.35)]}, cz=c)
    with s.at(0, 0, d / 2 + c):
        carved(s, 0, y1 + 0.12, w - 0.5, 2.75, 1.25, 4, TEAK, "foil", "turned", TERRA, lamps=True, drop=0.95)
        pipe(s, w / 2 - 0.22, y1, h + 0.3)
        if s.q == 0:  # a rug airing over the rail
            s.box(-3.0, y1 + 0.55, 1.2, 1.15, 0.55, 0.07, Tone(0xb8322a, "weave", 0.9), b=0.03, n=1)
            s.box(-2.85, y1 + 0.66, 1.26, 0.85, 0.32, 0.03, Tone(0xe6bb34, "weave", 0.9), n=0)
    course(s, w, d, y2 - 0.1, 0.12, 0.16, cz=c)
    course(s, w, d, h - 0.12, 0.26, 0.2, teeth=0.42, cz=c)
    edge(s, w, d, h + 0.08, PSTUCCO, 0.95, kind="pierced", cz=c)
    roofroom(s, -2.3, -1.7, 3.4, 3.4, h + 0.08, 2.4, LIME, 1.1)
    washing(s, -0.2, 3.7, h + 0.1, 0.4 + c, 1)
    tank(s, 2.6, h + 0.1, -2.4)
    for i in range(3 if s.q == 0 else 0):
        jar(s, -3.7 + i * 0.75, h + 0.1, 2.9 + 0.1 * (i % 2), 0.26 + 0.05 * (i % 2))
    s.lay(w, d + 2.6, h + 3.6)


def screenHouse(s):
    """A house of cut stone: two deep arches below, a bay of stone lace two floors high, a stepped top."""
    w, d, y1, y2, h = 7.8, 8.6, 4.0, 7.2, 10.4
    st = PSTONE
    storey(s, w, d, 0, y1, st, {
        "f": [shop(-1.9, 0.05, 2.7, 3.15, "foil", seed=4, sells="lamps", roll=False), shop(1.9, 0.05, 2.7, 3.15, "foil", seed=9, sells="pots", roll=False)],
        "r": [win(-1.8, 1.5, 0.8, 1.3, "point", screen=SANDST), win(1.8, 1.5, 0.8, 1.3, "point", screen=SANDST)], "l": [win(0, 1.5, 0.8, 1.3, "point", screen=SANDST)], "b": [door(0, 0.05, 1.3, 2.4, "round")]}, trim=SANDST)
    for y, yy in ((y1, y2), (y2, h)):
        storey(s, w, d, y, yy, st, {
            "f": [win(-2.95, y + 0.8, 0.95, 1.8, "foil", screen=SANDST if y == y1 else None, hood=SANDST), win(2.95, y + 0.8, 0.95, 1.8, "foil", hood=SANDST, screen=None if y == y1 else SANDST)],
            "r": [win(x, y + 0.8, 0.9, 1.7, "point") for x in (-2.4, 0, 2.4)], "l": [win(x, y + 0.8, 0.9, 1.7, "point") for x in (-1.6, 1.6)], "b": [win(-1.6, y + 0.8, 1, 1.5), win(1.6, y + 0.8, 1, 1.5)]}, trim=SANDST)
    at, W = s.face("f", w, d)
    with at:
        for x in (-3.72, 0, 3.72):  # half columns between the arches
            if s.q < 2:
                with s.at(x, 0, 0.02):
                    s.lathe([(0.3, 0), (0.3, 0.3), (0.2, 0.42), (0.17, 1.9), (0.27, 2.1), (0.3, 2.3), (0.3, 2.42)], SANDST, r=0.03, n=1, seg=seg(s, 12, 6))
                s.box(x - 0.3, 2.42, 0, 0.6, 0.22, 0.34, SANDST, b=0.03, n=n_(s), skip="z")
        # The bay: five sides of lace on a stem of stone.
        bw, out = 3.6, 1.15
        for y, yy in ((y1 + 0.35, y2 - 0.1), (y2 + 0.25, h - 0.35)):
            s.box(-bw / 2 - 0.12, y - 0.2, 0, bw + 0.24, 0.24, out + 0.12, SANDST, b=0.04, n=n_(s), skip="z")
            hh = yy - y
            with s.at(0, 0, out):
                wall(s, bw, y, yy, [win(x, y + 0.75, 0.86, hh - 1.05, "foil", screen=SANDST, sill=False, band=False) for x in (-1.15, 0, 1.15)], st, 0.24)
                if s.q == 0:
                    for x in (-1.15, 0, 1.15):
                        s.box(x - 0.42, y + 0.14, -0.01, 0.84, 0.44, 0.06, SANDST, b=0.02, n=1, skip="z")
            for q in (-1, 1):
                with s.at(q * bw / 2, 0, out / 2, ry=q * math.pi / 2):
                    wall(s, out, y, yy, [win(0, y + 0.75, 0.66, hh - 1.05, "foil", screen=SANDST, sill=False, band=False)], st, 0.24)
            hood(s, 0, yy + 0.12, bw + 0.9, 0.0001 + out + 0.45, SANDST)
        if s.q < 2:
            for i in range(4):
                k = 1 - (i + 1) * 0.21
                s.box(-bw / 2 * k, y1 + 0.15 - 0.22 * (i + 1), 0, bw * k, 0.22, out * k, SANDST, b=0.04, n=n_(s), skip="z")
    course(s, w, d, y1 - 0.12, 0.2, 0.22, SANDST, teeth=0.5)
    course(s, w, d, y2 - 0.08, 0.1, 0.14, SANDST)
    course(s, w, d, h - 0.1, 0.34, 0.22, SANDST, teeth=0.4)
    edge(s, w, d, h + 0.1, st, 1.25, kind="stepped")
    roofroom(s, 1.7, -2.0, 3.4, 3.2, h + 0.1, 2.5, PSTONE)
    if s.q == 0:
        for i in range(3):
            jar(s, -2.9 + i * 0.7, h + 0.12, 3.2, 0.24 + 0.05 * i, BRASSY if i == 1 else CLAY)
    bed(s, -1.8, h + 0.12, -0.6, 0.3)
    s.lay(w, d + 2.4, h + 2.7)


def leaningHouse(s):
    """A thin old house: each floor stands further out than the one below, on beams; a tiled roof; odd windows."""
    w, d = 6.2, 7.6
    ys = [0, 3.4, 6.2, 8.8, 11.2]
    tones = [PSTUCCO, PSTUCCO, PSTUCCO, OLDW]
    fronts = [
        [shop(-1.0, 0.05, 3.4, 2.5, seed=6, sells="spice", cloth=0xe6bb34, out=1.5, tilt=-0.14, tone=SOOT), door(1.95, 0.2, 1.05, 2.3, "round", tone=REDW, band=True)],
        [win(-1.9, 4.2, 1.0, 1.35, shut=(170, 60), shut_tone=BLUEW, tone=BLUEW), win(0.1, 4.0, 1.25, 1.6, shut=(120, 172), shut_tone=BLUEW, tone=BLUEW, pots=3), win(2.1, 4.35, 0.7, 1.0, tone=BLUEW, bars=True)],
        [win(-1.4, 7.0, 1.2, 1.25, shut=(172, 172), shut_tone=BLUEW, tone=BLUEW, pots=2), win(1.5, 6.95, 1.0, 1.3, shut=(20, 150), shut_tone=BLUEW, tone=BLUEW)],
        [win(x, 9.3, 0.95, 1.35, tone=TEAK, sill=False, band=False) for x in (-2.2, -1.1, 0, 1.1, 2.2)],
    ]
    for i, (a, b) in enumerate(zip(ys, ys[1:])):
        cz = i * 0.42
        storey(s, w + 0.12 * i, d, a, b, tones[i], {
            "f": fronts[i], "r": [win(-1.5 + i * 0.4, a + 1.0, 0.85, 1.2, shut=(150, 165) if i % 2 else None, shut_tone=BLUEW, tone=BLUEW), win(1.9, a + 1.0, 0.7, 1.0, tone=BLUEW)],
            "l": [win(0.6 - i * 0.5, a + 1.0, 0.85, 1.2, tone=BLUEW)], "b": [win(0, a + 1.0, 0.9, 1.2)]}, cz=cz)
        if i:
            with s.at(0, 0, d / 2 + cz):
                beams(s, w, a - 0.12, -0.42, 0.56, 0.55)
                s.box(-w / 2 - 0.1, a - 0.02, -0.03, w + 0.2, 0.16, 0.12, DARKWOOD, b=0.03, n=n_(s), skip="z")
                if i == 1:
                    for x in (-2.6, 0.9, 2.7):
                        bracket(s, x, a - 0.12, 0.4, 0.7, DARKWOOD, 0.16)
    with s.at(0, 0, d / 2 + 0.42):
        s.box(-3.0, 6.02, 0, 0.12, 0.1, 0.5, DARKWOOD, n=0, skip="z")
    at, W = s.face("f", w, d)
    with at:
        step(s, 1.95, 1.3, 1)
        wall_lamp(s, 1.2, 2.55, 0.4, 2)
        sign(s, -2.85, 3.1, 1.0, 0x1f9a8c, 1)
    with s.at(0, 0, 3 * 0.42):
        if s.q < 2:
            for x in (-w / 2 - 0.12, w / 2 + 0.02):
                s.box(x, ys[3], d / 2 - 0.12, 0.14, ys[4] - ys[3], 0.2, DARKWOOD, b=0.03, n=n_(s))
        s.gable(w + 0.4, d, ys[4], 2.2, TERRA, over=0.5, wall=OLDW)
        pipe(s, w / 2 + 0.05, ys[3], ys[4], z=d / 2 + 0.12)
        if s.q == 0:
            for i in range(9):  # round tiles along the ridge
                s.rod([(-w / 2 - 0.5 + i * 0.84, ys[4] + 2.27, 0), (-w / 2 + 0.3 + i * 0.84, ys[4] + 2.27, 0)], 0.13, TERRA, seg=7)
        s.chimney(w * 0.26, -1.4, ys[4] + 0.6, 2.4, PSTUCCO)
    s.lay(w, d + 3, ys[4] + 2.4)


def courtHouse(s):
    """A great arch into a courtyard: you look through it at a fountain, a tree and lamps under a far arcade."""
    w, d, f, h1, h = 10.4, 12.0, 3.2, 5.6, 8.4
    big = shape(0, 0.02, 3.4, 4.7, "foil", s.q)
    zf = d / 2 - f / 2
    storey(s, w, f, 0, h1, PSTUCCO, {
        "f": [gap(0, 0.02, 3.4, 4.7, "foil"), shop(-3.65, 0.05, 2.3, 2.6, seed=12, sells="fruit", cloth=0x1f9a8c, out=1.4, plain=True), shop(3.65, 0.05, 2.3, 2.6, seed=15, sells="spice", cloth=0xe8842a, out=1.4, plain=True, tilt=0.12), win(-3.65, 3.75, 0.9, 1.25, "foil", screen=LIME, sill=False), win(3.65, 3.75, 0.9, 1.25, "foil", screen=LIME, sill=False)],
        "b": [gap(0, 0.02, 3.4, 4.7, "foil"), win(-3.6, 1.2, 1, 1.5, "round"), win(3.6, 1.2, 1, 1.5, "round")]}, cz=zf)
    at, W = s.face("f", w, d)
    with at:
        if s.q < 2:  # the passage: its walls and its ceiling of beams
            n = len(big)
            for i in range(n):
                (x0, y0), (x1, y1) = big[i], big[(i + 1) % n]
                if max(y0, y1) > 0.1:
                    s.quad((x1, y1, -f + 0.3), (x1, y1, -0.3), (x0, y0, -0.3), (x0, y0, -f + 0.3), PSTUCCO, cut=2 if s.q == 0 and abs(y0 - y1) > 2 else 1)
            for q in (-1, 1):
                s.box(q * 1.72 - 0.25, 0, -f * 0.75, 0.5, 0.5, f * 0.5, SANDST, b=0.04, n=n_(s), skip="y")
            for i in range(5 if s.q == 0 else 0):
                s.box(-1.5, 3.7, -0.5 - i * 0.52, 3.0, 0.16, 0.14, DARKWOOD, n=0)
            o = dict(x=0, y=0.02, w=3.4, h=4.7, kind="foil")
            band_round(s, o, big, SANDST, 0.3, 0.16)
            for q in (-1, 1):  # its doors, thrown open
                with s.at(q * 1.66, 0.05, -0.42, ry=-q * 1.45):
                    s.box(0 if q < 0 else -1.6, 0, -0.06, 1.6, 3.2, 0.12, REDW, b=0.03, n=n_(s))
                    if s.q == 0:
                        for a in range(3):
                            for b in range(5):
                                s.ball((0.35 + a * 0.45) * (1 if q < 0 else -1), 0.35 + b * 0.62, 0.07, 0.05, BRASSY, seg=6, rings=4)
            lantern(s, 0, 3.35, -f * 0.5, 0.3, 0)
            s.box(-2.35, 0, 0.0, 0.42, 2.3, 0.34, SANDST, b=0.05, n=n_(s), skip="z")
            s.box(1.93, 0, 0.0, 0.42, 2.3, 0.34, SANDST, b=0.05, n=n_(s), skip="z")
        else:
            s.quad((-1.7, 0, 0.05), (1.7, 0, 0.05), (1.7, 4.4, 0.05), (-1.7, 4.4, 0.05), SOOT)
    # The upper floor over the arch, and its long balcony.
    storey(s, w, f, h1, h, PSTUCCO, {"f": [win(x, h1 + 0.35, 1.0, 1.9, "foil", sill=False, tone=GREENW) for x in (-4.1, -2.3, 0, 2.3, 4.1)], "b": [win(x, h1 + 0.5, 1.0, 1.6, "round") for x in (-3, 0, 3)], "r": [win(0, h1 + 0.7, 0.9, 1.3)], "l": [win(0, h1 + 0.7, 0.9, 1.3)]}, cz=zf)
    with s.at(0, 0, d / 2):
        carved(s, 0, h1 + 0.1, 6.4, 2.35, 1.0, 4, GREENW, "foil", "panel", TERRA, drop=0.75)
        sign(s, 4.9, 4.6, 0.9, 0xb8322a, 2)
    # The court.
    for q in (-1, 1):
        x = q * (w / 2 - 0.2)
        s.box(x - 0.2, 0, -d / 2, 0.4, 4.2, d - f, PSTUCCO, b=0.04, n=n_(s), cut=1.4 if s.q == 0 else 0, skip="yz")
    if s.q < 2:
        s.quad((-w / 2 + 0.3, 0.03, d / 2 - f), (w / 2 - 0.3, 0.03, d / 2 - f), (w / 2 - 0.3, 0.03, -d / 2 + 2.2), (-w / 2 + 0.3, 0.03, -d / 2 + 2.2), FLOOR)
        with s.at(0, 0, -0.2):
            s.lathe([(0.95, 0), (0.95, 0.5), (0.8, 0.56), (0.72, 0.34), (0, 0.34)], SANDST, r=0.03, n=1, seg=seg(s, 16, 8))
            s.lathe([(0.12, 0.3), (0.1, 1.0), (0.42, 1.16), (0.42, 1.24), (0, 1.2)], SANDST, r=0.02, n=1, seg=seg(s, 12, 6))
        for q in (-1, 1):
            pot_plant(s, q * 2.2, 0.03, 0.6, 0.4, 1 + q)
    zb = -d / 2 + 1.3
    storey(s, w, 2.4, 0, 4.6, PSTUCCO, {"f": [shop(x, 0.05, 2.2, 3.3, "foil", seed=20 + i, sells=("cloth", "lamps", "pots")[i], roll=False) for i, x in enumerate((-3.1, 0, 3.1))], "b": [win(-2.5, 1.4, 1, 1.4), win(2.5, 1.4, 1, 1.4)]}, cz=zb, sides="fb")
    edge(s, w, 2.4, 4.6, PSTUCCO, 0.7, cz=zb)
    course(s, w, f, h1 - 0.1, 0.12, 0.18, cz=zf, sides="f")
    course(s, w, f, h - 0.1, 0.28, 0.2, teeth=0.42, cz=zf)
    edge(s, w, f, h + 0.1, PSTUCCO, 0.8, kind="solid", cz=zf)
    for i in range(6 if s.q == 0 else 0):
        pot_plant(s, 0.4 + i * 0.75, h + 0.12, d / 2 - 0.75, 0.17, i)
    washing(s, -4.4, -1.0, h + 0.12, zf - 0.2, 4)
    s.lay(w, d + 2, h + 1.6)


def brickTower(s):
    """A thin house of five floors in old brick, with bands of plaster, a wooden turret on its corner and a pointed roof."""
    w, d = 5.6, 6.6
    fh = [3.6, 2.9, 2.9, 2.9, 2.6]
    y = 0
    for i, f in enumerate(fh):
        tone = PSTUCCO if i in (0, 4) else PBRICK
        front = [[shop(-0.95, 0.05, 2.7, 2.6, "low", seed=31, sells="pots", cloth=0x73309a, out=1.3), door(1.75, 0.2, 1.0, 2.3, tone=GREENW, band=True)],
                 [win(-1.6, y + 0.75, 0.95, 1.6, "round", shut=(165, 120), shut_tone=REDW, tone=REDW), win(0.2, y + 0.75, 0.95, 1.6, "round", tone=REDW, pots=2)],
                 [win(-1.6, y + 0.75, 0.95, 1.6, "round", tone=REDW, pots=2), win(0.2, y + 0.75, 0.95, 1.6, "round", shut=(90, 168), shut_tone=REDW, tone=REDW)],
                 [win(-1.6, y + 0.75, 0.95, 1.6, "round", shut=(170, 30), shut_tone=REDW, tone=REDW), win(0.2, y + 0.75, 0.95, 1.6, "round", tone=REDW)],
                 [win(x, y + 0.6, 0.62, 1.35, "round", sill=False, tone=REDW) for x in (-2.0, -1.0, 0.0, 1.0, 2.0)]][i]
        # (Its right side stands at the mouth of the street, so that is a front too.)
        right = [[shop(1.0, 0.05, 2.7, 2.5, "low", seed=35, sells="fruit", cloth=0xe6bb34, out=1.5, tilt=0.1), win(-1.8, 1.25, 0.85, 1.25, "round", bars=True, hood=TERRA)],
                 [win(-1.5, y + 0.75, 0.9, 1.5, "round", tone=REDW, shut=(170, 95), shut_tone=REDW, pots=3), win(1.2, y + 0.75, 0.9, 1.5, "round", tone=REDW, hood=TERRA)],
                 [door(-1.35, y + 0.12, 0.95, 2.15, "round", tone=REDW, band=True), win(1.5, y + 0.95, 0.75, 1.1, "round", tone=REDW, shut=(150, 165), shut_tone=REDW)],
                 [win(-1.5, y + 0.75, 0.9, 1.5, "round", tone=REDW, shut=(100, 172), shut_tone=REDW), win(1.2, y + 0.75, 0.9, 1.5, "round", tone=REDW, pots=2)],
                 [win(x, y + 0.6, 0.62, 1.35, "round", sill=False, tone=REDW) for x in (-2.0, -0.7, 0.7, 2.0)]][i]
        storey(s, w, d, y, y + f, tone, {"f": front, "r": right, "l": [win(x, y + 0.8, 0.85, 1.4, "round", tone=REDW) for x in (-1.4, 1.4)] if i else [], "b": [win(0, y + 0.8, 0.9, 1.4)]}, trim=LIME)
        y += f
        course(s, w, d, y - 0.12, 0.14 if i < 4 else 0.3, 0.2, LIME, teeth=0.42 if i in (0, 4) else 0)
    # The turret: eight sides of wood over the street corner, two floors high.
    ty, r = fh[0] + fh[1] - 0.2, 1.05
    with s.at(w / 2 - 0.35, 0, d / 2 - 0.1):
        n = 8
        for k in range(2):
            y0 = ty + k * 2.75
            s.cyl(0, y0 - 0.16, 0, r + 0.16, 0.2, DARKWOOD, seg=8, n=1)
            s.cyl(0, y0, 0, r, 0.95, REDW, seg=8, n=0, b=0, open_="bt")
            s.cyl(0, y0 + 2.2, 0, r, 0.4, REDW, seg=8, n=0, b=0, open_="bt")
            for i in range(n):
                a = (i + 0.5) / n * TAU
                p = r * math.cos(math.pi / n)
                with s.at(math.sin(a) * p, 0, math.cos(a) * p, ry=a):
                    W = 2 * r * math.sin(math.pi / n)
                    s.pane(0, y0 + 0.95, W, 1.27, -0.1)
                    if s.q < 2:
                        for x in (-W / 2, 0) if s.q == 0 else (-W / 2,):
                            s.box(x - 0.045, y0 + 0.9, -0.07, 0.09, 1.35, 0.12, DARKWOOD, n=0, skip="yY")
                        if s.q == 0:
                            s.box(-W / 2 + 0.08, y0 + 0.2, 0.0, W - 0.16, 0.55, 0.05, DARKWOOD, b=0.02, n=1, skip="z")
                            s.box(-W / 2, y0 + 1.72, -0.05, W, 0.06, 0.07, DARKWOOD, n=0)
        for i in range(4 if s.q < 2 else 0):  # its stem
            q = 1 - (i + 1) * 0.23
            s.cyl(0, ty - 0.16 - 0.26 * (i + 1), 0, r * q, 0.26, LIME, seg=8, n=1)
        s.cyl(0, ty + 5.35, 0, r + 0.45, 1.7, TERRA, top=0.03, seg=8, n=1)
        s.cyl(0, ty + 5.25, 0, r + 0.42, 0.12, DARKWOOD, seg=8, n=0, b=0)
        if s.q < 2:
            s.cyl(0, ty + 7.0, 0, 0.05, 0.6, BRASSY, top=0.01, seg=5, n=0, b=0)
    at, W = s.face("r", w, d)
    with at:
        carved(s, -1.35, fh[0] + fh[1] + 0.05, 2.5, 2.35, 0.95, 2, REDW, "low", "cross", TERRA, drop=0.7)
        wall_lamp(s, -0.75, 2.7, 0.45, 2)
        sign(s, 2.75, 3.0, 0.9, 0x1f9a8c, 1)
        if s.q == 0:  # a line of washing under the third floor's sills
            s.rod([(-0.1, 9.05, 0.3), (2.9, 9.0, 0.3)], 0.014, IRONB, seg=3, caps=False)
            for i in range(4):
                s.box(0.15 + i * 0.68, 8.25 - 0.1 * (i % 2), 0.285, 0.5, 0.8 + 0.1 * (i % 2), 0.03, Tone(DYES[(i * 3 + 1) % 8], "canvas", 0.9), n=0)
    s.hip(w, d, y + 0.08, 2.6, TERRA, over=0.55)
    at, W = s.face("f", w, d)
    with at:
        step(s, 1.75, 1.2, 1)
        pipe(s, -w / 2 + 0.2, 0, y - 0.1)
        wall_lamp(s, 0.95, 2.7, 0.45, 0)
    s.lay(w + 1, d + 2, y + 2.7)


def timberShop(s):
    """A low wooden shop: its whole front open, a loft of louvres above, a deep tiled roof, pigeons' boxes in the gable."""
    w, d, g, h = 7.4, 7.4, 3.2, 5.3
    s.box(-w / 2 - 0.15, 0, -d / 2, w + 0.3, 0.22, d + 0.55, SANDST, b=0.04, n=n_(s), skip="y")
    storey(s, w, d, 0.2, g, OLDW, {
        "f": [shop(-1.85, 0.24, 3.3, 2.55, seed=41, sells="fruit", roll=False, tone=SOOT), shop(1.85, 0.24, 3.3, 2.55, seed=46, sells="pots", roll=False, tone=SOOT)],
        "r": [win(-1.6, 1.2, 1.1, 1.2, shut=(160, 100), tone=TEAK), win(1.4, 1.2, 1.1, 1.2, tone=TEAK)], "l": [win(0, 1.2, 1.1, 1.2, tone=TEAK)], "b": [door(0, 0.24, 1.2, 2.2)]}, deep=0.24)
    storey(s, w, d, g, h, PSTUCCO, {
        "f": [win(x, g + 0.5, 1.15, 1.2, tone=GREENW, shut=v, sill=False) for x, v in ((-2.5, (170, 80)), (-0.85, (60, 25)), (0.85, (None, None)), (2.5, (110, 172)))],
        "r": [win(0, g + 0.5, 1.0, 1.1, tone=GREENW)], "l": [win(0, g + 0.5, 1.0, 1.1, tone=GREENW)], "b": [win(0, g + 0.5, 1.0, 1.1)]}, cz=0.0)
    at, W = s.face("f", w, d)
    with at:
        for x in (-w / 2 + 0.12, 0, w / 2 - 0.12):
            s.box(x - 0.11, 0.2, 0.0, 0.22, g - 0.2, 0.2, DARKWOOD, b=0.03, n=n_(s), skip="yz")
            bracket(s, x, g - 0.02, 1.15, 0.85, DARKWOOD, 0.14)
        shade(s, 0, g + 0.28, w + 0.5, 1.9, 0xd8346f, 0.75, z=0.1)
        for i in range(3 if s.q == 0 else 0):  # sacks on the step
            with s.at(-2.9 + i * 0.72, 0.22, 0.32):
                s.lathe([(0.26, 0), (0.33, 0.2), (0.3, 0.46), (0.2, 0.5), (0, 0.44)], ROPE, r=0.05, n=1, seg=10)
                s.ball(0, 0.44, 0, 0.21, Tone(HEAPS[(i * 3 + 1) % 8], "gravel", 0.9), sy=0.5, seg=9, rings=5)
    s.gable(w, d, h, 2.7, TERRA, over=0.6, wall=OLDW, ridge="z")
    with s.at(0, 0, d / 2 + 0.02):  # the pigeons' boxes
        if s.q < 2:
            for i in range(3):
                for j in range(2 - (i != 1)):
                    x, y = (i - 1) * 0.72, h + 0.55 + j * 0.62
                    s.box(x - 0.24, y, 0, 0.48, 0.46, 0.06, SOOT, n=0, skip="z")
                    s.box(x - 0.3, y - 0.07, 0, 0.6, 0.08, 0.28, TEAK, b=0.02, n=n_(s), skip="z")
    s.lay(w + 1, d + 2.4, h + 2.8)


def dyerHouse(s):
    """The dyers': an arcade below, stairs up the side to a terrace, long wet cloths over a high frame on the roof."""
    w, d, g, h = 9.2, 8.4, 3.7, 6.9
    up = 5.6  # how wide the upper house is; the rest is terrace
    storey(s, w, d, 0, g, PSTUCCO, {
        "f": [shop(x, 0.05, 2.2, 2.9, "round", seed=51 + i, sells=("cloth", "pots", "cloth")[i], roll=False, tone=SOOT) for i, x in enumerate((-3.0, -0.35, 2.3))],
        "r": [win(1.8, 1.2, 1, 1.4, "round")], "l": [win(-1.5, 1.2, 1, 1.4, "round"), win(1.5, 1.2, 1, 1.4, "round")], "b": [win(0, 1.2, 1, 1.4)]})
    x2 = -w / 2 + up / 2
    storey(s, up, d - 1.2, g, h, PSTUCCO, {
        "f": [win(-1.7, g + 0.8, 1.05, 1.7, "round", shut=(168, 130), shut_tone=TEAK, hood=TERRA), win(0.35, g + 0.8, 1.05, 1.7, "round", shut=(95, 170), shut_tone=TEAK, hood=TERRA, pots=3), win(2.05, g + 1.2, 0.6, 0.8, "round", bars=True)],
        "r": [door(0.6, g + 0.05, 1.0, 2.2, "round", tone=REDW, band=True), win(-1.6, g + 0.9, 0.8, 1.2, "round")], "l": [win(0, g + 0.9, 1, 1.5, "round")], "b": [win(0, g + 0.9, 1, 1.5, "round")]}, cx=x2, cz=-0.6)
    edge(s, w, d, g + 0.02, PSTUCCO, 0.85, kind="solid")
    course(s, w, d, g - 0.14, 0.14, 0.18)
    edge(s, up, d - 1.2, h, PSTUCCO, 0.8, kind="stepped", cx=x2, cz=-0.6)
    course(s, up, d - 1.2, h - 0.14, 0.2, 0.18, cx=x2, cz=-0.6)
    # Stairs up the right side.
    with s.at(w / 2, 0, 0, ry=math.pi / 2):
        e = stairs(s, -d / 2 + 0.2, 0, g, 0.0, 1.05, PSTUCCO, 1, 0.31)
    if s.q == 0:
        for i in range(4):
            pot_plant(s, w / 2 + 0.85, 0.5 + i * 0.95, d / 2 - 0.8 - i * 1.25, 0.15, i)
    # The frame and its cloths.
    y = h + 0.02
    xs = (x2 - 2.3, x2 + 2.3)
    for x in xs:
        for z in (-2.6, 1.2):
            s.rod([(x, y, z), (x, y + 3.3, z)], 0.055, STICKW, seg=seg(s, 6, 4, 3))
    for z in (-2.6, 1.2):
        s.rod([(xs[0] - 0.2, y + 3.25, z), (xs[1] + 0.2, y + 3.25, z)], 0.05, STICKW, seg=seg(s, 6, 4, 3))
    for i in range(5):
        x, c = xs[0] + 0.45 + i * 0.93, DYES[(0, 4, 2, 5, 1)[i]]
        L = 2.5 + 0.3 * ((i * 2) % 3)
        t = Tone(c, "canvas", 0.85)
        f = lambda u, v, x=x, L=L, i=i: np.stack([x + (u - 0.5) * 0.84, y + 3.3 - L * (1 - v), 1.27 + 0.12 * np.sin(v * 6 + i * 1.3) * (1 - v)], -1)
        s.sheet(f, (3, 1, 1)[s.q], (7, 3, 1)[s.q], t)
        s.sheet(lambda u, v, f=f: f(1 - u, v) - (0, 0, 0.02), (3, 1, 1)[s.q], (7, 3, 1)[s.q], t.but(c=_dim(c, 0.75)))
    for i in range(4 if s.q < 2 else 0):  # tubs of dye on the terrace
        with s.at(1.6 + (i % 2) * 1.5, g + 0.05, 2.6 - (i // 2) * 1.7):
            s.lathe([(0.52, 0), (0.6, 0.62), (0.5, 0.62), (0.46, 0.45), (0, 0.45)], CLAY, r=0.03, n=1, seg=seg(s, 14, 7))
            s.cyl(0, 0.46, 0, 0.47, 0.04, Tone(DYES[i * 2 % 8], "clean", 0.15), seg=seg(s, 12, 6), n=0, b=0)
    at, W = s.face("f", w, d)
    with at:
        for x in (-4.3, -1.68, 0.98, 3.62):
            if s.q < 2:
                s.box(x - 0.2, 0, 0, 0.4, 2.0, 0.2, LIME, b=0.04, n=n_(s), skip="yz")
                s.box(x - 0.27, 1.95, 0, 0.54, 0.2, 0.28, LIME, b=0.04, n=n_(s), skip="z")
        shade(s, -3.0, 3.35, 2.6, 1.3, 0x2f66c0, 0.5, plain=True)
        wall_lamp(s, 3.62, 2.6, 0.45, 1)
        pipe(s, 4.35, 0, g + 0.4)
    s.lay(w + 1, d + 1.6, h + 3.5)


def galleryHall(s):
    """The merchants' hall: tall arches you can walk behind, a gallery with a rail over them, lamps all along."""
    w, d, g, h = 13.2, 9.6, 4.6, 8.4
    n, back = 5, 1.7
    cw = (w - 0.6) / n
    xs = [(i - (n - 1) / 2) * cw for i in range(n)]
    storey(s, w, d, 0, h, PSTONE, {
        "f": [gap(x, 0.05, cw - 0.75, 3.7, "foil") for x in xs] + [gap(x, g + 0.95, cw - 0.75, 2.2, "low") for x in xs],
        "r": [win(-2.5, 1.3, 1, 1.9, "round"), win(1.2, 1.3, 1, 1.9, "round"), win(-2.5, g + 0.9, 1, 1.7, "round"), win(1.2, g + 0.9, 1, 1.7, "round")],
        "l": [win(-1.2, 1.3, 1, 1.9, "round"), win(2.5, 1.3, 1, 1.9, "round"), win(-1.2, g + 0.9, 1, 1.7, "round"), win(2.5, g + 0.9, 1, 1.7, "round")],
        "b": [win(x, 1.3, 1.1, 1.8, "round") for x in (-4.6, 0, 4.6)] + [win(x, g + 0.9, 1.1, 1.6, "round") for x in (-4.6, 0, 4.6)]}, trim=SANDST, deep=0.5)
    at, W = s.face("f", w, d)
    with at:
        for x in xs:
            for y, hh, k in ((0.05, 3.7, "foil"), (g + 0.95, 2.2, "low")):
                band_round(s, dict(x=x, y=y, w=cw - 0.75, h=hh, kind=k), shape(x, y, cw - 0.75, hh, k, s.q), SANDST, 0.16, 0.08)
        if s.q < 2:
            with s.at(0, 0, -0.5 - back):  # the wall behind the arches
                wall(s, w - 0.9, 0, g, [shop(x, 0.05, cw - 1.0, 2.6, seed=61 + i, roll=False) for i, x in enumerate(xs)], PSTUCCO, 0.25)
                wall(s, w - 0.9, g, h, [door(x, g + 0.1, 1.0, 2.2, "round", tone=GREENW) if i % 2 else win(x, g + 0.8, 1.1, 1.6, "round", sill=False) for i, x in enumerate(xs)], PSTUCCO, 0.25)
            for y in (0.04, g):
                s.quad((-W / 2 + 0.4, y, -0.4), (W / 2 - 0.4, y, -0.4), (W / 2 - 0.4, y, -0.6 - back), (-W / 2 + 0.4, y, -0.6 - back), FLOOR)
            for y in (g - 0.12, h - 0.05):
                s.quad((-W / 2 + 0.4, y, -0.6 - back), (W / 2 - 0.4, y, -0.6 - back), (W / 2 - 0.4, y, -0.4), (-W / 2 + 0.4, y, -0.4), SOOT)
            for q in (-1, 1):
                x = q * (W / 2 - 0.42)
                pts = [(x, 0.04, -0.4), (x, 0.04, -0.6 - back), (x, h, -0.6 - back), (x, h, -0.4)]
                s.quad(*(pts if q < 0 else pts[::-1]), PSTUCCO, cut=2)
            for x in xs:
                lantern(s, x, 3.5, -0.5 - back * 0.5, 0.24, int(x))
                if s.q == 0:
                    s.rod([(x, g - 0.1, -0.5 - back * 0.5), (x, 3.5, -0.5 - back * 0.5)], 0.015, IRONB, seg=3, caps=False)
        else:
            for x in xs:
                s.pane(x, 0.05, cw - 0.9, 3.2, 0.04, "shop")
                s.pane(x, g + 0.95, cw - 0.9, 2.0, 0.04, "room")
        for i, x in enumerate([-W / 2 + 0.3, *[(a + b) / 2 for a, b in zip(xs, xs[1:])], W / 2 - 0.3]):
            if s.q == 2:
                continue
            with s.at(x, 0, 0.0):  # columns of two sizes, one over the other
                s.lathe([(0.34, 0), (0.34, 0.34), (0.22, 0.46), (0.19, 2.2), (0.3, 2.42), (0.34, 2.6), (0.34, 2.7)], SANDST, r=0.03, n=1, seg=seg(s, 12, 6))
                s.lathe([(0.26, g + 0.3), (0.26, g + 0.5), (0.16, g + 0.6), (0.14, g + 2.2), (0.24, g + 2.4), (0.24, g + 2.5)], SANDST, r=0.03, n=1, seg=seg(s, 10, 5))
        for i, x in enumerate(xs):
            if i in (0, 2, 3):
                shade(s, x, 3.3, cw - 0.3, 1.5, DYES[(i * 2 + 1) % 8], 0.55, tilt=0.1 * (i - 1))
    course(s, w, d, g - 0.05, 0.28, 0.3, SANDST, teeth=0.5)
    course(s, w, d, h - 0.1, 0.4, 0.26, SANDST, teeth=0.45)
    edge(s, w, d, h + 0.14, PSTONE, 1.0, kind="pierced")
    roofroom(s, -4.0, -2.4, 3.6, 3.4, h + 0.14, 2.6, PSTUCCO, 1.2)
    washing(s, 0.6, 5.4, h + 0.16, -1.0, 6)
    tank(s, 4.6, h + 0.16, -3.2)
    s.lay(w, d + 2, h + 4)


def laneArch(s):
    """Built right across the lane, 5 wide between the houses: an arch to walk under and two small rooms over it."""
    w, d, a, h = 13.0, 3.4, 5.2, 8.3
    ow, oh = 4.2, 4.3
    line = shape(0, 0.02, ow, oh, "point", s.q)
    side = lambda q: [win(q * 4.4, 1.4, 0.9, 1.3, "round", bars=True, hood=TERRA), win(q * 4.4, a + 0.7, 0.95, 1.5, "round", shut=(165, 110), shut_tone=GREENW, tone=GREENW)]
    up = [win(x, a + 0.55, 0.95, 1.75, "foil", screen=SANDST if i != 1 else None, sill=False) for i, x in enumerate((-1.4, 0, 1.4))]
    storey(s, w, d, 0, a, PSTUCCO, {"f": [gap(0, 0.02, ow, oh, "point"), side(-1)[0], side(1)[0]], "b": [gap(0, 0.02, ow, oh, "point"), side(-1)[0], side(1)[0]]})
    storey(s, w, d, a, h, PSTUCCO, {"f": up + [side(-1)[1], side(1)[1]], "b": up + [side(-1)[1], side(1)[1]], "r": [win(0, a + 0.7, 0.9, 1.3)], "l": [win(0, a + 0.7, 0.9, 1.3)]})
    if s.q < 2:  # the way through
        n = len(line)
        for i in range(n):
            (x0, y0), (x1, y1) = line[i], line[(i + 1) % n]
            if max(y0, y1) < 0.1:
                continue
            s.quad((x1, y1, -d / 2 + 0.3), (x1, y1, d / 2 - 0.3), (x0, y0, d / 2 - 0.3), (x0, y0, -d / 2 + 0.3), PSTUCCO)
        for ry in (0, math.pi):
            with s.at(0, 0, 0, ry=ry):
                with s.at(0, 0, d / 2):
                    band_round(s, dict(x=0, y=0.02, w=ow, h=oh, kind="point"), line, SANDST, 0.34, 0.14)
                    s.box(-w / 2 + 0.3, a - 0.1, 0, w - 0.6, 0.2, 0.2, SANDST, b=0.04, n=n_(s), skip="z")
                    beams(s, 5.0, a - 0.12, 0, 0.42)
                    for q in (-1, 1):
                        s.box(q * 2.5 - 0.22, 0, 0, 0.44, 1.5, 0.32, SANDST, b=0.05, n=n_(s), skip="yz")
        lantern(s, 0, 3.7, 0, 0.27, 1)
        s.rod([(0, oh, 0), (0, 3.7, 0)], 0.02, IRONB, seg=3, caps=False)
    course(s, w, d, h - 0.1, 0.28, 0.2, teeth=0.42)
    edge(s, w, d, h + 0.1, PSTUCCO, 0.9, kind="pierced")
    for i in range(4 if s.q == 0 else 0):
        pot_plant(s, -4.8 + i * 0.7, h + 0.12, 0.8, 0.18, i)
    s.lay(w, d + 1, h + 1)


NEAR = [laneArch, carvedHouse, screenHouse, leaningHouse, courtHouse, brickTower, timberShop, dyerHouse, galleryHall]
