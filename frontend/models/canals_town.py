"""
The canal city's houses (phase 41): tall, narrow, in rose and apricot plaster, their feet white with salt; arched windows with
pale stone round them, low tiled roofs, decks up on the roof for the evening. Steps go down from doors into the water.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from roofs import _dimmed
from places import crown, hull, stem  # noqa: F401
from arch import PBRICK, PPLANK  # noqa: F401
from depth import ROPE  # noqa: F401

PW = Tone(0xffffff, "concrete", 1.0)
MARBLE = Tone(0xf4ece0, "stone", 0.75)
SALT = Tone(0xe9dfd0, "stone", 0.85)
ROOFT = Tone(0xc9714a, "slate", 0.85)
RIDGET = Tone(0xa8563a, "slate", 0.85)
GREENW = Tone(0x2f6f5c, "planks", 0.7)
BLUEW = Tone(0x3a6f98, "planks", 0.7)
OAK = Tone(0x7a5236, "planks", 0.75)
POLEW = Tone(0x8a6242, "wood", 0.7)
ROSE = Tone(0xf0a0b0, "clean", 0.35, g=0.35)
FLOWERS = [0xe83f5c, 0xf5a7bd, 0xffffff, 0xf0b42e, 0x9a5ac0]


def top(s, w, d, y, h=1.5, over=0.55, ridge=0.45, **k):
    """A low roof of round tiles on a white cornice."""
    if "x" not in k and "z" not in k and not k.get("ry"):
        course(s, w, d, y - 0.32, 0.2, 0.3, MARBLE, teeth=0.42 if s.q == 0 else 0.0)
    roof(s, w, d, y, h, ROOFT, over, ridge, 0.0, 1.0, 0.36, under=MARBLE, cap=RIDGET, t=0.12, **k)


def sills(s, xs, y, w=1.0, z=0.0, seed=0):
    """Boxes of flowers under windows."""
    if s.q == 2:
        return
    for i, x in enumerate(xs):
        s.box(x - w / 2, y - 0.26, z + 0.12, w, 0.24, 0.3, OAK, b=0.02, n=n_(s))
        n = 5 if s.q == 0 else 3
        for j in range(n):
            s.ball(x - w / 2 + 0.1 + (w - 0.2) * j / (n - 1), y + 0.06 + 0.04 * (j % 2), z + 0.3, 0.13, Tone(FLOWERS[(i + j + seed) % 5] if j % 2 else 0x4f9a44, "turf", 0.9), seg=6 if s.q == 0 else 5, rings=4)


def balcony(s, x, y, w, out=0.75, z=0.0):
    """White stone: a slab on two scrolls, small round posts, a rail."""
    s.box(x - w / 2, y - 0.16, z, w, 0.16, out, MARBLE, b=0.03, n=n_(s), skip="z")
    if s.q == 2:
        s.box(x - w / 2, y, z, w, 0.75, out, MARBLE, n=0, skip="zyY")
        return
    for q in (-1, 1):
        s.box(x + q * (w / 2 - 0.2) - 0.1, y - 0.5, z, 0.2, 0.36, out * 0.6, MARBLE, b=0.04, n=n_(s), skip="z")
    s.box(x - w / 2, y + 0.74, z + out - 0.14, w, 0.1, 0.16, MARBLE, b=0.02, n=n_(s))
    n = max(3, int(w / (0.26 if s.q == 0 else 0.6)))
    for i in range(n + 1):
        s.cyl(x - w / 2 + 0.08 + i * (w - 0.16) / n, y, z + out - 0.06, 0.05, 0.75, MARBLE, seg=(7, 4)[s.q], n=0)
    for q in (-1, 1):
        s.box(x + q * (w / 2 - 0.06) - 0.05, y + 0.74, z, 0.1, 0.1, out, MARBLE, n=0)


def salted(s, w, d, h=0.9, t=0.14):
    """The foot of the walls: white stone, a step proud."""
    for sd in "fbrl":
        at, W = s.face(sd, w, d)
        with at:
            s.box(-W / 2 - t, 0, -0.02, W + 2 * t, 0.42, t, SALT, b=0.03, n=n_(s), skip="zy")
    for x in (-1, 1):
        for z in (-1, 1):
            if s.q < 2:
                for j in range(int(h * 4)):
                    s.box(x * w / 2 - (0.36 if x > 0 else -0.0) - 0.05, 0.42 + j * 0.52, z * d / 2 - (0.36 if z > 0 else 0.0) - 0.05, 0.46, 0.4, 0.46, MARBLE, b=0.03, n=n_(s))


def watersteps(s, x, z, w=2.0):
    """Steps from the door down to the water, green at the bottom (z: the wall)."""
    for i in range(5):
        s.box(x - w / 2, -0.9, z + 0.02 + i * 0.32, w, 0.96 - i * 0.24, 0.34, SALT if i < 3 else Tone(0x7f9a78, "stone", 0.8), b=0.02, n=n_(s), skip="y")


def sail(s, x, y, w, c, out=1.3):
    shade(s, x, y, w, out, c, 0.55)


def palace(s):
    """A small palace: a water hall below, a row of tall joined arches above it with a long white balcony, two pointed chimneys."""
    w, d = 10.4, 8.2
    storey(s, w, d, 0, 3.6, PW, {"f": [door(0, 0.1, 1.9, 3.0, "round", tone=GREENW, band=True), win(-3.4, 1.1, 1.0, 1.7, "round", tone=MARBLE), win(3.4, 1.1, 1.0, 1.7, "round", tone=MARBLE)], "r": [win(-2, 1.2, 1.0, 1.6, "round"), win(2, 1.2, 1.0, 1.6, "round")], "l": [win(-2, 1.2, 1.0, 1.6, "round"), win(2, 1.2, 1.0, 1.6, "round")], "b": [door(0, 0.1, 1.3, 2.5, "round", tone=GREENW)]}, trim=MARBLE)
    storey(s, w, d, 3.6, 7.6, PW, {"f": [win(x, 4.2, 1.02, 2.7, "foil", tone=MARBLE, sill=False) for x in (-1.8, -0.6, 0.6, 1.8)] + [win(-3.9, 4.5, 1.0, 2.2, "point", tone=MARBLE), win(3.9, 4.5, 1.0, 2.2, "point", tone=MARBLE)], "r": [win(x, 4.6, 1.0, 2.0, "point", tone=MARBLE) for x in (-2.3, 0, 2.3)], "l": [win(x, 4.6, 1.0, 2.0, "point", tone=MARBLE) for x in (-2.3, 0, 2.3)], "b": [win(x, 4.6, 1.0, 2.0, "point") for x in (-3, 0, 3)]}, trim=MARBLE)
    storey(s, w, d, 7.6, 10.4, PW, {"f": [win(x, 8.1, 0.95, 1.55, "round", tone=MARBLE) for x in (-3.9, -1.3, 1.3, 3.9)], "r": [win(x, 8.1, 0.95, 1.5, "round") for x in (-2.3, 2.3)], "l": [win(x, 8.1, 0.95, 1.5, "round") for x in (-2.3, 2.3)], "b": [win(x, 8.1, 0.95, 1.5, "round") for x in (-3, 0, 3)]}, trim=MARBLE)
    for y in (3.6, 7.6):
        course(s, w, d, y - 0.1, 0.14, 0.2, MARBLE)
    at, _ = s.face("f", w, d)
    with at:
        balcony(s, 0, 4.1, 5.2)
        if s.q < 2:
            for x in (-1.2, 0, 1.2):  # small round openings over the joined arches
                with s.at(x, 6.95, 0.04, rx=math.pi / 2):
                    s.torus(0, 0, 0, 0.26, 0.07, MARBLE, seg=14 if s.q == 0 else 8, tube=4)
        sills(s, (-3.9, 3.9), 4.5, 1.1)
        sills(s, (-3.9, -1.3, 1.3, 3.9), 8.1, 1.0, seed=2)
    salted(s, w, d)
    top(s, w, d, 10.7, 1.7)
    for x in (-3.6, 3.6):
        chimney(s, x, 11.0, -1.5)
    s.lay(11.8, 9.8, 14.2)


def chimney(s, x, y, z):
    """The town's own chimney: a stalk with an upside-down bell on it."""
    s.box(x - 0.3, y - 0.6, z - 0.3, 0.6, 2.2, 0.6, PW, n=0)
    with s.at(x, 0, z):
        s.lathe([(0.3, y + 1.5), (0.68, y + 2.4), (0.68, y + 2.6), (0.34, y + 2.9), (0, y + 2.9)], ROOFT, r=0.02, n=1 if s.q == 0 else 0, seg=(12, 8, 6)[s.q])


def tallHouse(s):
    """One room wide and five floors high, green shutters, washing across the top window."""
    w, d = 5.4, 7.2
    fl = [0, 3.2, 6.0, 8.8, 11.4]
    for i, (a, b) in enumerate(zip(fl, fl[1:])):
        ops = {"f": [door(-1.2, 0.1, 1.2, 2.5, "round", tone=GREENW, band=True), win(1.3, 1.0, 1.1, 1.5, "low", tone=MARBLE)] if i == 0 else [win(x, a + 0.7, 0.95, 1.6, "round" if i < 3 else "rect", tone=MARBLE, shut=(168, 160), shut_tone=GREENW) for x in (-1.3, 1.3)],
               "r": [win(x, a + 0.8, 0.9, 1.4, tone=MARBLE) for x in (-1.8, 1.8)], "l": [win(x, a + 0.8, 0.9, 1.4, tone=MARBLE) for x in (-1.8, 1.8)], "b": [win(0, a + 0.8, 0.9, 1.4)]}
        storey(s, w, d, a, b, PW, ops, trim=MARBLE, deep=0.32)
        if i:
            course(s, w, d, a - 0.08, 0.1, 0.14, MARBLE)
    at, _ = s.face("f", w, d)
    with at:
        sills(s, (-1.3, 1.3), 3.9, 1.0)
        sills(s, (-1.3, 1.3), 6.7, 1.0, seed=3)
    salted(s, w, d)
    top(s, w, d, 11.7, 1.4)
    chimney(s, 1.4, 12.0, -1.6)
    s.lay(6.8, 8.8, 15.2)


def deckHouse(s):
    """A rose house with a wooden deck built up on its roof, vines and chairs on it."""
    w, d = 7.8, 7.4
    for i, (a, b) in enumerate(((0, 3.4), (3.4, 6.5), (6.5, 9.3))):
        ops = {"f": [door(0, 0.1, 1.3, 2.6, "round", tone=BLUEW, band=True), win(-2.5, 1.0, 1.1, 1.6, "round", tone=MARBLE), win(2.5, 1.0, 1.1, 1.6, "round", tone=MARBLE)] if i == 0 else [win(x, a + 0.65, 1.0, 1.8, "round" if i == 1 else "low", tone=MARBLE, shut=(165, 165), shut_tone=BLUEW) for x in (-2.5, 0, 2.5)],
               "r": [win(x, a + 0.8, 1.0, 1.5, "low", tone=MARBLE) for x in (-1.8, 1.8)], "l": [win(x, a + 0.8, 1.0, 1.5, "low", tone=MARBLE) for x in (-1.8, 1.8)], "b": [win(x, a + 0.8, 1.0, 1.5, "low") for x in (-2, 2)]}
        storey(s, w, d, a, b, PW, ops, trim=MARBLE, deep=0.32)
        if i:
            course(s, w, d, a - 0.08, 0.12, 0.16, MARBLE)
    at, _ = s.face("f", w, d)
    with at:
        sills(s, (-2.5, 0, 2.5), 4.05, 1.05, seed=1)
    salted(s, w, d)
    top(s, w, d, 9.6, 1.4)
    for x in (-2.0, 2.0):
        for z in (-1.9, 1.9):
            s.box(x - 0.08, 9.9, z - 0.08, 0.16, 4.0, 0.16, OAK, n=0)
    deck(s, -2.3, -2.2, 2.3, 2.2, 11.6, OAK)
    rails(s, [(-2.2, -2.1), (-2.2, 2.1), (2.2, 2.1), (2.2, -2.1), (-2.2, -2.1)], 11.6, OAK, "turned", 0.8)
    for i in range(6 if s.q < 2 else 3):
        s.box(-2.3 + i * (4.5 / (5 if s.q < 2 else 2)) - 0.04, 13.9, -2.3, 0.08, 0.1, 4.6, OAK, n=0)
    if s.q < 2:
        crown(s.m, 1, [((-1.6 + i * 0.8, 13.95, -1.4 + 1.2 * (i % 3)), 0.6) for i in range(5)], (0x3f7a34, 0x68a844, 0xb8a0e8), 0.3, 0.8, 0.5)
        s.cyl(0.9, 11.62, 0.2, 0.5, 0.7, MARBLE, seg=9, n=0)
        pot_plant(s, -1.8, 11.65, 1.6, 0.2, 0)
        pot_plant(s, 1.8, 11.65, 1.6, 0.2, 2)
    s.lay(9.2, 8.9, 14.4)


def cafeHouse(s):
    """A cafe on the corner: three wide arches with striped blinds, small tables outside, rooms above."""
    w, d = 9.6, 7.2
    storey(s, w, d, 0, 3.7, PW, {"f": [shop(x, 0.05, 2.4, 3.0, "round", seed=30 + i, roll=False) for i, x in enumerate((-3.1, 0, 3.1))], "r": [shop(0, 0.05, 2.4, 3.0, "round", seed=36, roll=False)], "l": [win(-1.8, 1.0, 1.0, 1.7, "round"), win(1.8, 1.0, 1.0, 1.7, "round")], "b": [door(0, 0.1, 1.2, 2.4, tone=OAK)]}, trim=MARBLE)
    storey(s, w, d, 3.7, 6.9, PW, {"f": [win(x, 4.4, 1.0, 1.9, "round", tone=MARBLE, shut=(165, 165), shut_tone=GREENW) for x in (-3.1, 0, 3.1)], "r": [win(x, 4.5, 1.0, 1.7, "round", tone=MARBLE) for x in (-1.8, 1.8)], "l": [win(x, 4.5, 1.0, 1.7, "round", tone=MARBLE) for x in (-1.8, 1.8)], "b": [win(x, 4.5, 1.0, 1.7) for x in (-2.4, 2.4)]}, trim=MARBLE)
    course(s, w, d, 3.6, 0.14, 0.2, MARBLE)
    at, _ = s.face("f", w, d)
    with at:
        for i, x in enumerate((-3.1, 0, 3.1)):
            shade(s, x, 3.05, 2.6, 1.3, [0xd8432f, 0xf4ead6, 0xd8432f][i], 0.5)
        sills(s, (-3.1, 0, 3.1), 4.4, 1.1, seed=2)
        if s.q < 2:
            for x in (-3.6, -1.2, 1.4, 3.7):
                s.cyl(x, 0.68, 2.0, 0.42, 0.05, MARBLE, seg=12 if s.q == 0 else 7, n=0)
                s.rod([(x, 0, 2.0), (x, 0.7, 2.0)], 0.04, IRONB, seg=5)
                for q in (-0.62, 0.62):
                    s.cyl(x + q, 0.38, 2.05, 0.2, 0.06, OAK, seg=8, n=0)
                    s.rod([(x + q, 0, 2.05), (x + q, 0.4, 2.05)], 0.035, IRONB, seg=4)
    salted(s, w, d, 0.7)
    top(s, w, d, 7.2, 1.5)
    chimney(s, -3.0, 7.5, -1.2)
    s.lay(11, 11.8, 10.4)


def boatShed(s):
    """The boat builder's yard: a tarred wooden house with a gallery, a ramp, two boats bottom up."""
    with s.at(-2.4, 0, -1.0):
        w, d = 7.4, 7.0
        storey(s, w, d, 0, 3.4, Tone(0x5a4236, "planks", 0.85), {"f": [gap(0, 0.05, 4.4, 2.9, "low")], "r": [win(-1.6, 1.0, 1.0, 1.4), win(1.6, 1.0, 1.0, 1.4)], "l": [win(-1.6, 1.0, 1.0, 1.4), win(1.6, 1.0, 1.0, 1.4)], "b": [win(0, 1.0, 1.4, 1.4)]}, trim=OAK, deep=0.25, room=5.9)
        storey(s, w, d, 3.4, 6.2, PPLANK, {"f": [door(0, 3.5, 1.1, 2.2, tone=OAK), win(-2.2, 4.1, 1.0, 1.3), win(2.2, 4.1, 1.0, 1.3)], "r": [win(0, 4.1, 1.4, 1.3)], "l": [win(0, 4.1, 1.4, 1.3)], "b": [win(0, 4.1, 1.4, 1.3)]}, trim=OAK, deep=0.22)
        at, _ = s.face("f", w, d)
        with at:
            carved(s, 0, 3.45, w, 2.2, 1.2, 4, OAK, arch="low", rail="turned", roof=None, lamps=False)
        roof(s, w, d, 6.2, 2.2, ROOFT, 0.8, 1.0, rows=0.36, under=OAK, cap=RIDGET, t=0.12)
        for z in (0, math.pi):
            with s.at(0, 0, 0, ry=z + math.pi / 2):
                s.m.slab([(-d / 2, 6.15), (d / 2, 6.15), (0, 8.25)], w / 2 - 0.2, 0.18, PPLANK, b=0, r=0.0, n=1, bn=1)
    for i, z in enumerate((-2.0, 1.4)):
        with s.at(4.2, 1.35, z, rx=math.pi):
            hull(s, 5.0, 1.5, 0.5, [Tone(0x24262c, "clean", 0.35), Tone(0x2f7f78, "clean", 0.4)][i], OAK, OAK, 0.32, 0.5, 0.5, 2.0)
        for x in (2.6, 5.8):
            s.box(x - 0.08, 0, z - 0.8, 0.16, 0.95, 1.6, POLEW, n=0)
    s.lay(14, 11, 8.8)


def gardenHouse(s):
    """A low house round a walled garden; wisteria pours over the wall, a cypress stands behind it."""
    with s.at(0, 0, -2.2):
        w, d = 10.0, 5.4
        storey(s, w, d, 0, 3.4, PW, {"f": [gap(x, 0.05, 1.9, 2.8, "round") for x in (-3.4, -1.13, 1.13, 3.4)], "r": [win(0, 1, 1.0, 1.6, "round")], "l": [win(0, 1, 1.0, 1.6, "round")], "b": [win(-2.6, 1, 1.0, 1.6, "round"), win(2.6, 1, 1.0, 1.6, "round")]}, trim=MARBLE, room=3.0)
        storey(s, w, d, 3.4, 6.2, PW, {"f": [win(x, 4.0, 1.0, 1.6, "round", tone=MARBLE, shut=(165, 165), shut_tone=GREENW) for x in (-3.4, -1.13, 1.13, 3.4)], "r": [win(0, 4.0, 1.0, 1.6, "round")], "l": [win(0, 4.0, 1.0, 1.6, "round")], "b": [win(-2.6, 4.0, 1.0, 1.6, "round"), win(2.6, 4.0, 1.0, 1.6, "round")]}, trim=MARBLE)
        course(s, w, d, 3.3, 0.12, 0.18, MARBLE)
        top(s, w, d, 6.5, 1.5)
    zf = 5.0
    for x0, x1 in ((-5.4, -1.1), (1.1, 5.4)):
        s.box(x0, 0, zf - 0.2, x1 - x0, 2.2, 0.4, PBRICK.but(c=0xc98a68), b=0.03, n=n_(s), skip="y")
        s.box(x0 - 0.05, 2.2, zf - 0.28, x1 - x0 + 0.1, 0.18, 0.56, MARBLE, b=0.03, n=n_(s))
    for x in (-5.2, 5.2):
        s.box(x - 0.2, 0, 0.3, 0.4, 2.2, 4.7, PBRICK.but(c=0xc98a68), b=0.03, n=n_(s), skip="y")
    for x in (-1.1, 1.1):
        s.box(x - 0.26, 0, zf - 0.3, 0.52, 2.9, 0.6, MARBLE, b=0.04, n=n_(s))
        s.ball(x, 3.15, zf, 0.3, MARBLE, seg=(10, 7, 5)[s.q], rings=(7, 5, 3)[s.q])
    if s.q < 2:
        for i in range(8):
            s.rod([(-0.85 + i * 0.24, 0.1, zf), (-0.85 + i * 0.24, 2.0 + 0.2 * math.sin(i / 7 * math.pi), zf)], 0.03, IRONB, seg=4)
    crown(s.m, s.q, [((x, 2.5 - 0.2 * (i % 2), zf + 0.12), 0.62) for i, x in enumerate(np.linspace(-5.0, -1.7, (6, 5, 3)[s.q]))] + [((x, 2.4, zf + 0.1), 0.5) for x in (3.2, 4.4)], (0x7a5ac0, 0xa88ae8, 0xe0d0ff), (0.17, 0.3, 0.5)[s.q], 0.9, 0.9)
    s.box(-4.9, 0, 0.6, 9.8, 0.08, 4.1, LEAFY.but(c=0x7fb04a), n=0, skip="y")
    with s.at(3.4, 0, 2.6):
        crown(s.m, s.q, [((0, 0.9, 0), 0.9)], (0x3f7a34, 0x5f9a40, 0xf0a030), 0.2, 1.0)
    s.lay(11.4, 10.8, 8.2)


def glassShop(s):
    """The glass blower's: a brick furnace house with a round chimney, one wall of coloured glass."""
    w, d = 8.4, 7.4
    storey(s, w, d, 0, 4.0, PW, {"f": [shop(-1.9, 0.05, 3.2, 3.1, "round", seed=44, roll=False), door(2.4, 0.1, 1.3, 2.6, "round", tone=BLUEW, band=True)], "r": [win(-1.8, 1.0, 1.2, 1.9, "round", tone=MARBLE), win(1.8, 1.0, 1.2, 1.9, "round", tone=MARBLE)], "l": [win(-1.8, 1.0, 1.2, 1.9, "round", tone=MARBLE), win(1.8, 1.0, 1.2, 1.9, "round", tone=MARBLE)], "b": [win(0, 1.0, 1.2, 1.9, "round")]}, trim=MARBLE)
    storey(s, w, d, 4.0, 6.8, PW, {"f": [win(x, 4.5, 1.2, 1.7, "round", tone=MARBLE) for x in (-2.8, 0, 2.8)], "r": [win(x, 4.5, 1.1, 1.6, "round", tone=MARBLE) for x in (-1.8, 1.8)], "l": [win(x, 4.5, 1.1, 1.6, "round", tone=MARBLE) for x in (-1.8, 1.8)], "b": [win(x, 4.5, 1.1, 1.6, "round") for x in (-2, 2)]}, trim=MARBLE)
    course(s, w, d, 3.9, 0.16, 0.24, MARBLE)
    at, _ = s.face("f", w, d)
    with at:
        if s.q < 2:  # a string of blown glass over the window
            for i in range(7):
                c = [0x3fb8d0, 0xf06a4a, 0xf4c23a, 0x8fd06a, 0xd05a9a, 0x5a7ae0, 0xf4a08a][i]
                s.ball(-3.4 + i * 0.5, 3.35 - 0.1 * (i % 2), 0.35, 0.2, Tone(c, "clean", 0.06, 0.1, g=0.25), seg=10 if s.q == 0 else 6, rings=7 if s.q == 0 else 4)
            s.rod([(-3.7, 3.6, 0.35), (-0.1, 3.6, 0.35)], 0.03, IRONB, seg=4)
        sills(s, (-2.8, 0, 2.8), 4.5, 1.2, seed=4)
    salted(s, w, d)
    top(s, w, d, 7.1, 1.6)
    s.cyl(2.6, 5, -2.0, 0.85, 6.4, PBRICK.but(c=0xb8694c), top=0.62, seg=(14, 9, 6)[s.q], n=n_(s))
    s.cyl(2.6, 11.2, -2.0, 0.8, 0.4, MARBLE, seg=(14, 9, 6)[s.q], n=n_(s))
    s.lay(9.8, 9.4, 11.8)


def clockHouse(s):
    """A house with a slim clock turret at its corner, a small copper dome over the bells' place."""
    w, d = 8.6, 7.4
    for i, (a, b) in enumerate(((0, 3.5), (3.5, 6.7))):
        ops = {"f": [door(1.6, 0.1, 1.3, 2.6, "round", tone=OAK, band=True), win(-0.6, 1.0, 1.1, 1.7, "round", tone=MARBLE)] if i == 0 else [win(x, a + 0.65, 1.0, 1.8, "point", tone=MARBLE) for x in (-0.6, 1.4, 3.3)],
               "r": [win(x, a + 0.8, 1.0, 1.6, "round", tone=MARBLE) for x in (-1.8, 1.8)], "l": [win(1.0, a + 0.8, 1.0, 1.6, "round", tone=MARBLE)], "b": [win(x, a + 0.8, 1.0, 1.6, "round") for x in (-2, 2)]}
        storey(s, w, d, a, b, PW, ops, trim=MARBLE)
    course(s, w, d, 3.4, 0.14, 0.2, MARBLE)
    top(s, w, d, 7.0, 1.5)
    salted(s, w, d)
    with s.at(-3.1, 0, 2.7):
        storey(s, 3.0, 3.0, 0, 11.0, PW, {sd: [win(0, 2.0, 0.6, 1.2, "round"), win(0, 5.0, 0.6, 1.2, "round")] for sd in "fl"}, trim=MARBLE, deep=0.25)
        for sd in "fbrl":
            at, _ = s.face(sd, 3.0, 3.0)
            with at:
                with s.at(0, 9.4, 0.06, rx=math.pi / 2):
                    s.cyl(0, -0.04, 0, 0.95, 0.12, Tone(0x2f5f98, "clean", 0.4), seg=(22, 12, 8)[s.q], n=0)
                    s.torus(0, 0.06, 0, 0.98, 0.1, BRASSY, seg=(22, 12, 8)[s.q], tube=(5, 4, 3)[s.q])
                    if s.q < 2:
                        s.box(-0.05, 0.1, -0.7, 0.1, 0.04, 0.75, BRASSY, n=0)
                        s.box(-0.05, 0.1, -0.05, 0.5, 0.04, 0.1, BRASSY, n=0)
        course(s, 3.0, 3.0, 10.8, 0.22, 0.3, MARBLE)
        storey(s, 2.6, 2.6, 11.1, 13.6, PW, {sd: [gap(0, 11.3, 1.3, 1.9, "round")] for sd in "fbrl"}, trim=MARBLE, deep=0.25)
        course(s, 2.6, 2.6, 13.5, 0.2, 0.22, MARBLE)
        v = np.linspace(0, math.pi / 2, (7, 5, 3)[s.q])
        s.lathe(None, Tone(0x6fae9a, "clean", 0.55), smooth=np.stack([1.4 * np.cos(v), 13.7 + 1.7 * np.sin(v)], 1), seg=(18, 10, 7)[s.q])
        s.rod([(0, 15.2, 0), (0, 16.6, 0)], 0.05, BRASSY, seg=4)
        s.ball(0, 16.0, 0, 0.2, BRASSY, seg=8, rings=5)
    s.lay(10, 9.2, 16.8)


def hoistHouse(s):
    """An old store of brick, five arches wide at the water, a crane arm under its gable."""
    w, d = 8.0, 8.4
    for i, (a, b) in enumerate(((0, 3.4), (3.4, 6.4), (6.4, 9.2))):
        ops = {"f": [gap(0, 0.05, 2.6, 2.9, "round"), win(-2.8, 1.0, 1.0, 1.6, "round", tone=MARBLE), win(2.8, 1.0, 1.0, 1.6, "round", tone=MARBLE)] if i == 0 else [door(0, a + 0.1, 1.5, 2.2, "low", tone=GREENW), win(-2.6, a + 0.7, 1.1, 1.4, "low", tone=MARBLE, shut=(165, 165), shut_tone=GREENW), win(2.6, a + 0.7, 1.1, 1.4, "low", tone=MARBLE, shut=(165, 165), shut_tone=GREENW)],
               "r": [win(x, a + 0.8, 1.0, 1.4, "low", tone=MARBLE) for x in (-2.2, 2.2)], "l": [win(x, a + 0.8, 1.0, 1.4, "low", tone=MARBLE) for x in (-2.2, 2.2)], "b": [win(x, a + 0.8, 1.0, 1.4, "low") for x in (-2, 2)]}
        storey(s, w, d, a, b, PW, ops, trim=MARBLE, room=4.5)
        if i:
            course(s, w, d, a - 0.08, 0.1, 0.16, MARBLE)
    roof(s, d, w, 9.2, 2.6, ROOFT, 0.45, 1.0, rows=0.36, under=MARBLE, cap=RIDGET, ry=math.pi / 2, t=0.12)
    for z in (0, math.pi):
        with s.at(0, 0, 0, ry=z):
            s.m.slab([(-w / 2, 9.15), (w / 2, 9.15), (0, 11.65)], d / 2 - 0.25, 0.24, PW, b=0, r=0.0, n=1, bn=1)
    s.box(-0.12, 10.2, d / 2 - 0.4, 0.24, 0.26, 2.0, OAK, b=0.02, n=n_(s))
    if s.q < 2:
        s.rod([(0, 10.2, d / 2 + 1.4), (0, 5.4, d / 2 + 1.4)], 0.03, ROPE, seg=4)
        s.cbox(0, 4.5, d / 2 + 1.4, 0.95, 0.9, 0.95, OAK, b=0.03, n=n_(s))
        for i, (x, z) in enumerate(((-2.8, 1.0), (-1.9, 1.3), (2.6, 1.1))):
            s.cbox(x, 0, d / 2 + z, 0.8, 0.75, 0.8, [OAK, PALE_, OAK][i], b=0.03, n=n_(s))
    salted(s, w, d)
    s.lay(9.2, 11.4, 12)


PALE_ = Tone(0xc9a070, "planks", 0.8)


# ---------- The canal metropolis ----------

def arcadeFlats(s):
    """Five floors on a covered walk of arches, balconies of white stone, a roof with decks."""
    w, d = 14.2, 9.6
    q = s.q
    storey(s, w, d, 0, 3.9, PW, {"f": [gap(x, 0.05, 2.1, 3.2, "round") for x in (-5.4, -2.7, 0, 2.7, 5.4)], "b": [gap(x, 0.05, 2.1, 3.2, "round") for x in (-5.4, -2.7, 0, 2.7, 5.4)], "r": [shop(0, 0.05, 2.6, 3.0, "round", seed=70, roll=False)], "l": [shop(0, 0.05, 2.6, 3.0, "round", seed=71, roll=False)]}, trim=MARBLE, room=2.6)
    s.q = max(1, q)
    for i in range(4):
        a = 3.9 + i * 3.1
        ops = {sd: [win(x, a + 0.6, 1.15, 2.0, ("round", "round", "low", "low")[i], tone=MARBLE, **({"shut": (165, 165), "shut_tone": GREENW} if i % 2 else {})) for x in ((-5.4, -2.7, 0, 2.7, 5.4) if sd in "fb" else (-2.8, 0, 2.8))] for sd in "fbrl"}
        storey(s, w, d, a, a + 3.1, PW, ops, trim=MARBLE, deep=0.3)
        course(s, w, d, a - 0.1, 0.14, 0.2, MARBLE)
        for sd in "fb":
            at, _ = s.face(sd, w, d)
            with at:
                for x in ((-2.7, 2.7) if i % 2 else (0,)):
                    balcony(s, x, a + 0.45, 2.0 if i % 2 else 4.2)
                sills(s, (-5.4, 5.4), a + 0.6, 1.1, seed=i)
    s.q = q
    H = 3.9 + 4 * 3.1
    top(s, w, d, H + 0.3, 1.8, ridge=0.5)
    for x in (-4.4, 4.4):
        chimney(s, x, H + 0.8, 0)
    s.lay(16, 11.4, 20)


def bowFlats(s):
    """Newer flats, bent like a wave along the water: long white floors, deep curved balconies, round-headed doors."""
    n, fh = 5, 3.2
    k = (18, 10, 5)[s.q]

    def line(off, j):
        x = np.linspace(-8, 8, k + 1)
        zf = 1.5 * np.sin(x * 0.42 + 0.35 * j) + off
        f = np.stack([x, 3.0 + zf], 1)
        b = np.array([[8, -3.6], [-8, -3.6]])
        return np.concatenate([f[::-1][::-1], b])
    loft(s, lambda j: line(0, j * 0), 0.2, n, fh)
    for j in range(n + 1):
        plate(s, line(1.1 if 0 < j < n else 0.7, j), 0.2 + j * fh - 0.18, 0.36, [PW, MARBLE][j % 2], 0.1)
        if 0 < j < n and s.q < 2:
            p = line(1.05, j)[: k + 1]
            s.rod([(x, 0.2 + j * fh + 1.0, z) for x, z in p], 0.05, BRASSY, seg=4)
            for x, z in p[::1 if s.q == 0 else 2]:
                s.rod([(x, 0.2 + j * fh + 0.1, z), (x, 0.2 + j * fh + 1.0, z)], 0.03, BRASSY, seg=3)
            green_edge(s, [(x, z - 0.35) for x, z in p[1::3]], 0.2 + j * fh + 0.18, 0.42, (0x4f9a44, 0xf5a7bd, 0x6fb044))
    s.lay(17, 10, 18)


def operaHall(s):
    """The city's great hall: a front of tall arches in two rows, a broad copper dome over the round room, statues of nobody."""
    w, d = 22.0, 14.0
    s.box(-w / 2 - 1.2, 0, -d / 2 - 1.0, w + 2.4, 0.9, d + 2.6, SALT, b=0.06, n=n_(s), skip="y")
    X = (-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4)
    storey(s, w, d, 0.9, 6.2, PW, {"f": [gap(x, 0.95, 2.0, 4.4, "round") for x in X], "b": [win(x, 1.8, 1.6, 3.2, "round") for x in X], "r": [win(x, 1.8, 1.6, 3.2, "round", tone=MARBLE) for x in (-4.4, -1.5, 1.5, 4.4)], "l": [win(x, 1.8, 1.6, 3.2, "round", tone=MARBLE) for x in (-4.4, -1.5, 1.5, 4.4)]}, trim=MARBLE, room=3.0)
    storey(s, w, d, 6.2, 11.0, PW, {"f": [win(x, 6.9, 1.6, 3.2, "round", tone=MARBLE) for x in X], "b": [win(x, 6.9, 1.6, 3.2, "round") for x in X], "r": [win(x, 6.9, 1.6, 3.2, "round", tone=MARBLE) for x in (-4.4, -1.5, 1.5, 4.4)], "l": [win(x, 6.9, 1.6, 3.2, "round", tone=MARBLE) for x in (-4.4, -1.5, 1.5, 4.4)]}, trim=MARBLE)
    course(s, w, d, 6.05, 0.2, 0.32, MARBLE)
    course(s, w, d, 10.8, 0.4, 0.5, MARBLE, teeth=0.5 if s.q == 0 else 0.0)
    edge(s, w, d, 11.3, MARBLE, 0.9, cap=MARBLE, floor=SALT)
    at, _ = s.face("f", w, d)
    with at:
        for x in np.linspace(-9.8, 9.8, 8):
            s.cyl(x, 0.9, 0.55, 0.34, 9.6, MARBLE, seg=(12, 7, 5)[s.q], n=0)
        for i in range(4):
            s.box(-w / 2 - 0.8, 0, 1.4 + i * 0.4, w + 1.6, 0.9 - (i + 1) * 0.2, 0.42, SALT, n=0, skip="y")
    k = (32, 18, 10)[s.q]
    s.cyl(0, 11.2, -0.6, 5.8, 2.6, PW, seg=k, n=n_(s))
    for i in range(12 if s.q < 2 else 0):
        a = i / 12 * TAU
        with s.at(math.sin(a) * 5.78, 11.7, -0.6 + math.cos(a) * 5.78, ry=a):
            s.pane(0, 0, 1.2, 1.7, 0.04)
    s.torus(0, 13.8, -0.6, 5.9, 0.28, MARBLE, seg=k, tube=(5, 4, 3)[s.q])
    v = np.linspace(0, math.pi / 2, (10, 6, 4)[s.q])
    with s.at(0, 0, -0.6):
        s.lathe(None, Tone(0x6fae9a, "clean", 0.55), smooth=np.stack([5.7 * np.cos(v) ** 0.9, 13.9 + 5.0 * np.sin(v)], 1), seg=k)
        for i in range(12 if s.q < 2 else 6):
            a = i / (12 if s.q < 2 else 6) * TAU
            s.rod([(math.sin(a) * 5.75 * math.cos(b) ** 0.9, 13.9 + 5.05 * math.sin(b), math.cos(a) * 5.75 * math.cos(b) ** 0.9) for b in v[:-1]], 0.09, Tone(0x5a9884, "clean", 0.55), seg=4)
        s.cyl(0, 18.6, 0, 0.9, 1.8, MARBLE, seg=(12, 7, 5)[s.q], n=n_(s))
        s.ball(0, 20.6, 0, 0.8, BRASSY, seg=(12, 8, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.lay(25, 18, 21.4)


def vaseTower(s):
    """Blown glass: narrow at the foot, swelling, drawn in to a neck, opening again at the lip, bands of colour round it."""
    n, fh, k = 26, 3.2, (28, 18, 10)[s.q]
    u = lambda j: j / n
    R = lambda j: np.interp(u(j), [0, 0.12, 0.35, 0.6, 0.82, 0.93, 1.0], [4.6, 5.6, 7.2, 5.9, 3.7, 3.9, 5.2])
    foot(s, 10.4, 4.2, MARBLE, 4)
    at = lambda j: ring(k, float(R(j)), 1.0, 0.5 * u(j))
    loft(s, at, 4.2, n, fh, CURTAIN)
    ribs(s, at, 4.2, n, fh, range(0, k, 2), Tone(0xf0d8dc, "clean", 0.35, 0.2), 0.16, 0.08)
    for j in range(0, n + 1, (2, 3, 6)[s.q]):
        plate(s, at(j), 4.2 + j * fh - 0.12, 0.24, [Tone(0xe8627c, "clean", 0.25), Tone(0x3aa8b8, "clean", 0.25), Tone(0xf0b040, "clean", 0.25)][(j // 2) % 3], 0.16)
    H = 4.2 + n * fh
    s.torus(0, H + 0.2, 0, 5.3, 0.5, Tone(0xe8627c, "clean", 0.2), seg=k, tube=(8, 5, 4)[s.q])
    s.lay(15, 15, H + 1)


def archTower(s):
    """A square tower made only of arches, six tall ones on each face standing on each other's shoulders."""
    w, fh = 11.0, 12.6
    y = 0.4
    s.box(-w / 2 - 1, 0, -w / 2 - 1, w + 2, 0.4, w + 2, SALT, b=0.05, n=n_(s), skip="y")
    for i in range(6):
        W = w - i * 0.55
        for sd in "fbrl":
            at, _ = s.face(sd, W, W)
            with at:
                nb = 2
                bw = W / nb
                holes = [shape(-W / 2 + bw * (b + 0.5), y + 0.5, bw - 1.0, fh - 1.0, "round", s.q) for b in range(nb)]
                s.m.slab([(-W / 2, y), (W / 2, y), (W / 2, y + fh), (-W / 2, y + fh)], -0.7, 0.7, PW, holes=holes, b=0.05 if s.q == 0 else 0, r=0.0, n=1, bn=1, back=False)
                for b in range(nb):
                    for f in range(4):
                        yy = y + 0.5 + f * 3.0
                        hh = min(3.0, y + fh - 0.6 - yy)
                        s.pane(-W / 2 + bw * (b + 0.5), yy, bw - 0.9, hh, -0.66)
                        if f and s.q < 2:
                            s.box(-W / 2 + bw * b + 0.4, yy - 0.12, -0.62, bw - 0.8, 0.24, 0.4, [ROOFT, BRASSY][i % 2], n=0, skip="z")
        course(s, W, W, y + fh - 0.2, 0.25, 0.4, MARBLE)
        y += fh
    v = np.linspace(0, math.pi / 2, (9, 6, 4)[s.q])
    s.lathe(None, Tone(0x6fae9a, "clean", 0.55), smooth=np.stack([4.0 * np.cos(v), y + 0.2 + 4.6 * np.sin(v)], 1), seg=(26, 14, 8)[s.q])
    s.rod([(0, y + 4.6, 0), (0, y + 9.5, 0)], 0.16, BRASSY, seg=(6, 4, 3)[s.q], scale=[1, 0.3])
    s.lay(13.4, 13.4, y + 9.6)


def oarTower(s):
    """Two slim blades of glass leaning together like shipped oars, a bridge of rooms between them half way up."""
    n, fh, k = 25, 3.2, (16, 12, 8)[s.q]
    foot(s, 12, 4.2, OAK, 4, 6)
    for sg in (-1, 1):
        def at(j, sg=sg):
            u = j / n
            r = 3.0 * (0.72 + 0.42 * math.sin(min(1, u * 1.1) * math.pi)) * (1 - 0.35 * u ** 5)
            p = ring(k, r, 1.35, 0.0)
            return p * (1, 1) + (sg * (3.7 - 1.5 * math.sin(u * math.pi * 0.5)), sg * 0.8)
        loft(s, at, 4.2, n, fh)
        ribs(s, at, 4.2, n, fh, range(0, k, 2), MARBLE, 0.16, 0.06)
        for j in range(0, n + 1, (3, 5, 8)[s.q]):
            plate(s, at(j), 4.2 + j * fh - 0.12, 0.26, [Tone(0xc93f4a, "clean", 0.4), MARBLE][j % 2], 0.12)
        plate(s, at(n), 4.2 + n * fh, 0.7, BRASSY, 0.1)
    for j in (9, 17):
        s.box(-2.4, 4.2 + j * fh, -1.4, 4.8, 3.0, 2.8, PW, b=0.2 if s.q == 0 else 0, n=n_(s))
        for z in (0, math.pi):
            with s.at(0, 0, 0, ry=z):
                s.pane(0, 4.2 + j * fh + 0.4, 3.4, 2.1, 1.43)
    s.lay(15, 10, 4.2 + n * fh + 1)


def shopBridge(s):
    """The landmark: a bridge that is a street. One great arch, shops up both sides of it under a stepped roof, a high open arch in
    the middle. Along x, 46 long; y 0 is the quay, the water lies under it."""
    L, W = 46.0, 13.0
    k = (26, 14, 8)[s.q]
    deck_ = lambda x: 5.4 * np.cos(np.clip(np.asarray(x) / (L / 2), -1, 1) * math.pi / 2) ** 0.9 + 0.3
    # The body: from the deck down to the arch, both faces and the underside.
    R = 13.4
    under = lambda x: np.where(np.abs(x) < R, -2.2 + 6.0 * np.sqrt(np.maximum(0, 1 - (np.asarray(x) / R) ** 2)), -3.0)
    xs = np.unique(np.concatenate([np.linspace(-L / 2, L / 2, k + 1), np.linspace(-R, R, k + 1)]))
    for a, b in zip(xs, xs[1:]):
        m = (a + b) / 2
        ya, yb = (float(under(a + 1e-3)), float(under(b - 1e-3))) if abs(m) < R else (-3.0, -3.0)
        da, db = float(deck_(a)), float(deck_(b))
        s.quad((a, ya, W / 2), (b, yb, W / 2), (b, db, W / 2), (a, da, W / 2), MARBLE)
        s.quad((b, yb, -W / 2), (a, ya, -W / 2), (a, da, -W / 2), (b, db, -W / 2), MARBLE)
        s.quad((a, da, W / 2), (b, db, W / 2), (b, db, -W / 2), (a, da, -W / 2), SALT)
        if abs(m) < R:
            s.quad((a, ya, -W / 2), (b, yb, -W / 2), (b, yb, W / 2), (a, ya, W / 2), _dimmed(MARBLE, 0.6))
    if s.q < 2:
        a = np.linspace(0, math.pi, 25 if s.q == 0 else 13)
        for z in (-W / 2 - 0.05, W / 2 + 0.05):  # the arch's own stones
            s.rod([(math.cos(v) * (R + 0.4), -2.2 + 6.3 * math.sin(v), z) for v in a], 0.42, SALT, seg=5)
        for z in (-W / 2 - 0.1, W / 2 + 0.1):
            s.rod([(x, float(deck_(x)) + 0.05, z) for x in np.linspace(-L / 2, L / 2, 25)], 0.22, MARBLE, seg=5)
    # Shops up each side, each a step higher than the last.
    T = [0xf0a58c, 0xf4d08a, 0xe8877a, 0xf6e2c0, 0xd9a0a8, 0xf2b98a]
    n = 5
    for sx in (-1, 1):
        for i in range(n):
            x = sx * (L / 2 - 3.0 - i * 3.5)
            y = min(float(deck_(x - 1.7)), float(deck_(x + 1.7)))
            for z, r in ((W / 2 - 1.9, 0), (-W / 2 + 1.9, math.pi)):
                with s.at(x, y, z, ry=r):
                    c = PW.but(c=T[(i * 2 + (sx > 0) + (r > 0)) % 6])
                    s.box(-1.72, -0.4, -1.75, 3.44, 4.6, 3.5, c, n=0, skip="y")
                    for zz, rr in ((1.75, 0), (-1.75, math.pi)):
                        with s.at(0, 0, 0, ry=rr):
                            with s.at(0, 0, abs(zz)):
                                if s.q < 2:
                                    s.m.slab(shape(0, 0.7, 2.2, 2.7, "round", s.q), 0, 0.14, MARBLE, b=0, r=0.0, n=1, bn=1)
                                s.pane(0, 0.8, 1.7, 1.9, 0.16, "shop")
                    roof(s, 3.44, 3.5, 4.2, 1.2, ROOFT, 0.4, 1.0, rows=0.4, under=MARBLE, cap=RIDGET, t=0.1)
                    for q in (-1, 1):
                        with s.at(0, 0, 0, ry=q * math.pi / 2):
                            s.m.slab([(-1.75, 4.15), (1.75, 4.15), (0, 5.35)], 1.52, 0.2, c, b=0, r=0.0, n=1, bn=1)
                    if s.q < 2:
                        shade(s, 0, 3.3, 2.4, 0.7, AWN_[(i + (sx > 0) * 2) % 4], 0.4, z=1.86)
    # The high middle: open arches on both faces, a roof with a lantern.
    y = float(deck_(2.6))
    with s.at(0, y - 0.3, 0):
        for z, r in ((W / 2 - 0.2, 0), (-W / 2 + 0.2, math.pi)):
            with s.at(0, 0, z, ry=r):
                s.m.slab([(-3.6, 0), (3.6, 0), (3.6, 7.0), (0, 9.2), (-3.6, 7.0)], -0.5, 0.7, MARBLE, holes=[shape(0, 0.9, 4.0, 5.6, "round", s.q)], b=0.05 if s.q == 0 else 0, r=0.0, n=1, bn=1)
                rails(s, [(-2, 0), (2, 0)], 0.6, MARBLE, "turned", 0.8) if s.q < 2 else None
        for x in (-3.3, 3.3):
            for z in (-3.6, 0, 3.6):
                s.box(x - 0.3, 0, z - 0.3, 0.6, 7.0, 0.6, MARBLE, n=0)
        s.box(-3.6, 6.6, -W / 2 + 0.2, 7.2, 0.4, W - 0.4, MARBLE, n=0)
        roof(s, W - 0.4, 7.2, 7.0, 2.2, ROOFT, 0.5, 1.0, rows=0.4, under=MARBLE, cap=RIDGET, t=0.14, ry=math.pi / 2)
        s.cyl(0, 8.6, 0, 1.3, 2.2, PW, seg=(14, 9, 6)[s.q], n=n_(s))
        v = np.linspace(0, math.pi / 2, (6, 4, 3)[s.q])
        s.lathe(None, Tone(0x6fae9a, "clean", 0.55), smooth=np.stack([1.5 * np.cos(v), 10.8 + 1.7 * np.sin(v)], 1), seg=(16, 9, 6)[s.q])
        s.ball(0, 12.7, 0, 0.28, BRASSY, seg=8, rings=5)
        if s.q < 2:
            for z in (-3.0, 0, 3.0):
                s.ball(0, 5.4, z, 0.35, LAMPG, seg=8, rings=5)
    s.lay(47, 14, 19)


AWN_ = [0xd8432f, 0x2f8f7f, 0xf4ead6, 0xf0a52e]
NEAR = [palace, tallHouse, deckHouse, cafeHouse, boatShed, gardenHouse, glassShop, clockHouse, hoistHouse]
BLOCKS = [arcadeFlats, bowFlats, operaHall, vaseTower, archTower, oarTower, shopBridge]
