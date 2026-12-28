"""
The desert town, built again for phase 38 (depth.py): thick earth walls that lean in as they rise, small deep windows,
beams through the walls, shade everywhere it can be made. Nine that stand near you, five further off, three towers.
None is a copy of a real building, and none is a place of worship.
"""
import math
from contextlib import contextmanager

from arch import LEAFY
from depth import *  # noqa: F401,F403
from depth import _dim

EARTH = PSTUCCO


def painted(s, w, d, y, floors, bw, bd):
    """Windows drawn by the shader, set back in its own way: high up and always far off."""
    q, s.q = s.q, max(1, s.q)
    s.body(w, d, y, floors, 3.2, bw, bd, PSTUCCO, style=1)
    s.q = q
WASH = Tone(0xf0e0c2, "concrete", 0.9)
POLE = Tone(0x7a5434, "wood", 0.85)
PALMW = Tone(0x8a6238, "planks", 0.85)
TURQW = Tone(0x1f8a8a, "planks", 0.6)
INDIW = Tone(0x2f4f86, "planks", 0.6)
GREENW = Tone(0x4a7a4a, "planks", 0.65)
RUSTW = Tone(0x8f3f28, "planks", 0.65)
REED = Tone(0xc9a262, "weave", 0.95)
ROOFM = Tone(0xb98a5c, "concrete", 0.95)
# (Towers are new: their walls keep their plaster.)
SMOOTH = Tone(0xffffff, "stone", 1.0)
SANDS = Tone(0xe0c294, "stone", 0.9)
CURTAIN = Tone(0xffffff, "curtain", 1.0)


@contextmanager
def leaning(s, k=0.02, cx=0.0, cz=0.0):
    """Everything made inside leans in towards the middle, k for each metre up."""
    parts = s.m.nodes[s.m.node]
    n = len(parts)
    M = s.m.M[-1].copy()
    A = np.linalg.inv(M)
    yield
    for p in parts[n:]:
        P = (p["P"] - (off(s), 0, 0)) @ A[:3, :3].T + A[:3, 3]
        f = 1 - k * np.maximum(P[:, 1], 0)
        P[:, 0] = cx + (P[:, 0] - cx) * f
        P[:, 2] = cz + (P[:, 2] - cz) * f
        p["P"] = P @ M[:3, :3].T + M[:3, 3] + (off(s), 0, 0)


def poles(s, W, y, n, out=0.5, r=0.08):
    """The ends of the roof's poles, through the wall."""
    if s.q == 2:
        return
    for i in range(n if s.q == 0 else n // 2):
        x = -W / 2 + (i + 0.5) * W / (n if s.q == 0 else n // 2)
        s.rod([(x, y, -0.05), (x, y + 0.02, out * (0.8 + 0.3 * ((i * 7) % 3) / 2))], r, POLE, seg=6 if s.q == 0 else 3)


def mudrim(s, w, d, y, h=0.7, horns=1, cx=0.0, cz=0.0, tone=EARTH):
    """The thick soft edge of a mud roof, higher at its corners."""
    with s.at(cx, 0, cz):
        s.quad((-w / 2 + 0.1, y + 0.04, d / 2 - 0.1), (w / 2 - 0.1, y + 0.04, d / 2 - 0.1), (w / 2 - 0.1, y + 0.04, -d / 2 + 0.1), (-w / 2 + 0.1, y + 0.04, -d / 2 + 0.1), ROOFM, cut=3 if s.q == 0 else 1)
        t = 0.42
        k = dict(b=0.13, n=2, cut=1.5) if s.q == 0 and s.fine else dict(b=0.0, n=0)
        for z in (-d / 2, d / 2 - t):
            s.box(-w / 2, y - 0.05, z, w, h, t, tone, skip="y", **k)
        for x in (-w / 2, w / 2 - t):
            s.box(x, y - 0.05, -d / 2 + t * 0.6, t, h - 0.02, d - 1.2 * t, tone, skip="yzZ", **k)
        if horns and s.q < 2:
            for x in (-1, 1):
                for z in (-1, 1):
                    for i in range(3 if horns > 1 else 1):
                        q = 0.8 - i * 0.22
                        s.cbox(x * (w / 2 - 0.38), y + h - 0.1 + i * 0.42, z * (d / 2 - 0.38), q, 0.5, q, tone, b=0.12 if s.q == 0 else 0, n=1 if s.q == 0 else 0)


def niches(s, W, y, n, tone=EARTH, h=0.9):
    """A row of small steps and points pressed into the wall near its top."""
    if s.q:
        return
    c = W / n
    for i in range(n):
        x = -W / 2 + (i + 0.5) * c
        for j, r in enumerate((0.34, 0.22, 0.1)):
            s.box(x - c * r, y + j * h / 3, 0, 2 * c * r, h / 3, 0.09, tone, n=0, skip="z")


def reedshade(s, x, y, w, out, drop=0.35, z=0.05, n=3):
    """A roof of split palm on crooked poles, its light falling through in stripes."""
    if s.q == 2:
        s.quad((x - w / 2, y - drop, z + out), (x + w / 2, y - drop, z + out), (x + w / 2, y, z), (x - w / 2, y, z), REED)
        return
    for i in range(n):
        px = x - w / 2 + 0.15 + i * (w - 0.3) / max(1, n - 1)
        s.rod([(px, 0, z + out - 0.2), (px + 0.05 * (i % 2), (y - drop) * 0.6, z + out - 0.16), (px, y - drop + 0.05, z + out - 0.2)], 0.07, POLE, seg=6 if s.q == 0 else 3)
        s.rod([(px, y + 0.02, z - 0.05), (px, y - drop, z + out + 0.12)], 0.05, POLE, seg=5 if s.q == 0 else 3)
    k = int(w / 0.3) if s.q == 0 else int(w / 0.9)
    for i in range(k):
        a = x - w / 2 + i * w / k
        g = 0.72 if s.q == 0 else 0.94
        sl = 0.05 * ((i * 5) % 3 - 1) if s.q == 0 else 0
        s.quad((a, y - drop + 0.1 + sl, z + out + 0.2 * ((i * 3) % 4) / 3), (a + w / k * g, y - drop + 0.1 + sl, z + out + 0.2 * ((i * 3) % 4) / 3), (a + w / k * g, y + 0.1, z), (a, y + 0.1, z), REED)
        s.quad((a, y + 0.07, z), (a + w / k * g, y + 0.07, z), (a + w / k * g, y - drop + 0.07 + sl, z + out + 0.2 * ((i * 3) % 4) / 3), (a, y - drop + 0.07 + sl, z + out + 0.2 * ((i * 3) % 4) / 3), REED.but(c=_dim(REED.c, 0.6)))


def rug(s, x, y, z, w, h, c, bands=(0xf0c25a, 0x2f5fa8)):
    """A rug hung over an edge."""
    s.box(x - w / 2, y - h, z, w, h, 0.06, Tone(c, "weave", 0.92), n=0)
    if s.q == 0:
        for i, v in enumerate((0.12, 0.3, 0.62, 0.8)):
            s.box(x - w / 2 - 0.005, y - h + h * v, z + 0.01, w + 0.01, 0.1, 0.06, Tone(bands[i % 2], "weave", 0.92), n=0)
        for i in range(3):
            s.box(x - w * 0.3 + i * w * 0.3 - 0.08, y - h * 0.58, z + 0.02, 0.16, 0.16, 0.06, Tone(bands[0], "weave", 0.92), n=0)


def ladder(s, x, y0, y1, z, out=0.7):
    if s.q == 2:
        return
    for q in (-0.22, 0.22):
        s.rod([(x + q, y0, z + out), (x + q * 0.8, y1 + 0.5, z + 0.12)], 0.045, POLE, seg=5 if s.q == 0 else 3)
    n = int((y1 - y0) / 0.36)
    for i in range(n if s.q == 0 else 0):
        u = (i + 0.5) / n
        s.rod([(x - 0.25, y0 + u * (y1 - y0), z + out * (1 - u) + 0.1 * u), (x + 0.25, y0 + u * (y1 - y0), z + out * (1 - u) + 0.1 * u)], 0.03, POLE, seg=4)


def slot(x, y, w=0.55, h=0.9, tone=PALMW, **k):
    return win(x, y, w, h, tone=tone, band=False, sill_tone=PALMW, **k)


# ---------- Near ----------

def towerHouse(s):
    """A strong old family house: four corner towers that lean in, patterns pressed into the earth, a cut arch between them."""
    w, d, h = 11.0, 9.4, 7.2
    for x in (-1, 1):
        for z in (-1, 1):
            with s.at(x * (w / 2 - 1.1), 0, z * (d / 2 - 1.1)):
                with leaning(s, 0.018):
                    y = 0
                    for i, f in enumerate((3.4, 3.2, 3.2)):
                        o = {"f": [slot(0, y + 1.5, 0.45, 0.9)] if z > 0 else [], "r": [slot(0, y + 1.5, 0.45, 0.9)] if x > 0 else [], "l": [slot(0, y + 1.5, 0.45, 0.9)] if x < 0 else [], "b": []}
                        storey(s, 2.9, 2.9, y, y + f, EARTH, o, deep=0.3)
                        y += f
                    for side in "fbrl":
                        at, W = s.face(side, 2.9, 2.9)
                        with at:
                            niches(s, W * 0.86, 7.6, 3, h=1.3)
                            poles(s, W, 7.1, 4, 0.42)
                    mudrim(s, 2.9, 2.9, y, 0.5, horns=2)
    storey(s, w - 1.6, d - 1.6, 0, 3.6, EARTH, {"f": [door(-0.4, 0.05, 2.0, 2.9, "point", tone=TURQW, band=True, trim=WASH), slot(-2.4, 1.6, tone=PALMW, bars=True), slot(2.1, 1.6, bars=True)], "r": [slot(0, 1.5, bars=True)], "l": [slot(0, 1.5, bars=True)], "b": [slot(0, 1.5)]}, deep=0.45)
    storey(s, w - 1.6, d - 1.6, 3.6, h, EARTH, {"f": [win(-2.0, 4.5, 0.8, 1.4, "round", tone=TURQW, trim=WASH, shut=(150, 100), shut_tone=TURQW), win(0, 4.5, 0.8, 1.4, "round", tone=TURQW, trim=WASH), win(2.0, 4.5, 0.8, 1.4, "round", tone=TURQW, trim=WASH, shut=(95, 160), shut_tone=TURQW)], "r": [slot(-0.9, 4.7), slot(0.9, 4.7)], "l": [slot(0, 4.7)], "b": [slot(0, 4.7)]}, deep=0.4)
    at, W = s.face("f", w - 1.6, d - 1.6)
    with at:
        poles(s, W - 2.4, 3.4, 9, 0.6)
        niches(s, W - 3.2, 6.3, 6, h=0.6)
        wall_lamp(s, 1.05, 2.5, 0.5, 0)
        rug(s, 1.9, h + 0.55, 0.5, 1.5, 2.0, 0xb8322a)
        s.box(-2.0, 0, 0.0, 3.2, 0.2, 1.7, SANDS, b=0.05, n=n_(s), skip="yz")
    mudrim(s, w - 1.6, d - 1.6, h, 0.7, 0)
    for i in range(4 if s.q == 0 else 0):
        jar(s, -1.5 + i * 0.75, h + 0.06, 1.0 - 0.3 * (i % 2), 0.28 + 0.05 * (i % 2))
    s.lay(w, d + 1, 11.6)


def terraceHome(s):
    """A family's house: stair outside, a shaded terrace, a smaller floor above, bread oven by the door."""
    w, d, h1, h2 = 9.6, 8.0, 3.5, 6.5
    with leaning(s, 0.016):
        storey(s, w, d, 0, h1, EARTH, {"f": [door(-1.7, 0.05, 1.2, 2.3, "point", tone=INDIW, band=True, trim=WASH), win(0.7, 1.3, 0.85, 1.1, tone=PALMW, band=False, bars=True), win(2.9, 1.3, 0.85, 1.1, tone=PALMW, band=False, shut=(110, 165), shut_tone=INDIW)], "r": [slot(-1.8, 1.4), slot(1.2, 1.4)], "l": [slot(-1.6, 1.4), slot(1.6, 1.4)], "b": [slot(-2, 1.4), slot(2, 1.4)]}, deep=0.42)
        at, W = s.face("f", w, d)
        with at:
            poles(s, W, h1 - 0.35, 11)
            rug(s, 2.0, h1 + 0.6, 0.3, 1.5, 1.7, 0xc8372d)
            wall_lamp(s, -0.75, 2.4, 0.4, 0)
        at, W = s.face("r", w, d)
        with at:
            poles(s, W, h1 - 0.35, 8, 0.4)
        mudrim(s, w, d, h1, 0.75)
        cx, w2, d2 = -1.8, 5.6, 5.6
        storey(s, w2, d2, h1, h2, EARTH, {"f": [door(-1.2, h1 + 0.08, 0.95, 2.0, tone=TURQW, plain=True), win(1.0, h1 + 1.1, 0.8, 1.1, "round", tone=PALMW, trim=WASH)], "r": [door(0.8, h1 + 0.08, 0.95, 2.0, "round", tone=TURQW, band=True, trim=WASH), slot(-1.2, h1 + 1.2)], "l": [slot(0, h1 + 1.2)], "b": [slot(0, h1 + 1.2)]}, cx=cx, cz=-0.8, deep=0.38)
        with s.at(cx, 0, -0.8):
            at, W = s.face("f", w2, d2)
            with at:
                poles(s, W, h2 - 0.3, 7)
        mudrim(s, w2, d2, h2, 0.6, cx=cx, cz=-0.8)
    with s.at(3.0, h1 - 0.0, 1.9):
        reedshade(s, 0, 2.5, 3.0, 3.2, 0.1, z=-2.6, n=2)
    bed(s, 3.0, h1 + 0.06, 0.4, 1.57)
    with s.at(w / 2 - 0.16, 0, 0, ry=math.pi / 2):
        stairs(s, -d / 2 + 0.3, 0, h1, 0.0, 1.15, EARTH, 1, 0.33)
    with s.at(-w / 2 + 1.0, 0, d / 2 + 1.1):  # the oven
        s.lathe([(0.8, 0), (0.78, 0.5), (0.6, 0.95), (0.3, 1.2), (0.16, 1.24), (0, 1.24)], EARTH, r=0.06, n=1, seg=seg(s, 14, 7))
        s.box(-0.25, 0.22, 0.62, 0.5, 0.42, 0.2, SOOT, n=0, skip="z")
    for x, z, r in ((0.2, d / 2 + 0.6, 0.36), (0.9, d / 2 + 0.5, 0.27)):
        jar(s, x, 0, z, r)
    s.lay(w + 2.2, d + 1.6, h2 + 1)


def windHouse(s):
    """A tall wind tower over a cool house: slots open to every side, poles through it like a ladder."""
    w, d, h = 9.4, 8.6, 6.4
    with leaning(s, 0.012):
        storey(s, w, d, 0, 3.4, EARTH, {"f": [door(1.8, 0.05, 1.4, 2.5, "round", tone=GREENW, band=True, trim=WASH), win(-2.6, 1.2, 0.95, 1.4, "round", trim=WASH, screen=PALMW), win(-0.6, 1.2, 0.95, 1.4, "round", trim=WASH, screen=PALMW)], "r": [slot(-1.6, 1.4), slot(1.6, 1.4)], "l": [slot(0, 1.4)], "b": [slot(0, 1.4)]}, deep=0.45)
        storey(s, w, d, 3.4, h, EARTH, {"f": [win(x, 4.1, 0.9, 1.5, "round", tone=GREENW, trim=WASH, shut=v, shut_tone=GREENW) for x, v in ((-3.0, (160, 90)), (-1.2, None), (0.6, (170, 170)))], "r": [slot(-1.6, 4.5), slot(1.6, 4.5)], "l": [slot(0, 4.5)], "b": [slot(0, 4.5)]}, deep=0.4)
        at, W = s.face("f", w, d)
        with at:
            poles(s, W, 3.2, 10, 0.45)
            niches(s, 4.6, 5.75, 5, h=0.4)
            wall_lamp(s, 0.85, 2.6, 0.45, 1)
            carved(s, -1.2, 3.5, 5.0, 2.5, 1.0, 3, PALMW, None, "cross", None, drop=0.7)
        mudrim(s, w, d, h, 0.8)
    tx, tz = 2.5, -1.2
    with s.at(tx, 0, tz):
        with leaning(s, 0.01):
            y0, y1 = h, 13.4
            storey(s, 3.4, 3.4, y0, 9.4, EARTH, {"f": [], "r": [], "l": [], "b": []}, deep=0.3)
            storey(s, 3.4, 3.4, 9.4, y1, EARTH, {side: [gap(x, 9.7, 0.42, 3.0, "round") for x in (-1.08, -0.36, 0.36, 1.08)] for side in "fbrl"}, deep=0.45)
            if s.q < 2:
                s.box(-1.25, 9.5, -1.25, 2.5, 3.6, 2.5, SOOT, n=0, skip="y")
                for y in (7.2, 9.2, 12.9):
                    for side in "fr":
                        at, W = s.face(side, 3.4, 3.4)
                        with at:
                            poles(s, W, y, 3, 0.8, 0.07)
            else:
                for side in "fr":
                    at, W = s.face(side, 3.4, 3.4)
                    with at:
                        s.quad((-1.3, 9.7, 0.03), (1.3, 9.7, 0.03), (1.3, 12.6, 0.03), (-1.3, 12.6, 0.03), SOOT)
            course(s, 3.4, 3.4, 9.3, 0.14, 0.2, WASH)
            mudrim(s, 3.7, 3.7, y1, 0.5, 1)
    washing(s, -4.0, -0.6, h + 0.06, 1.8, 3)
    pot_plant(s, 3.4, 0, d / 2 + 0.6, 0.38, 1)
    s.lay(w, d + 1.4, 14.2)


def soukRow(s):
    """Five deep shops in one long earth wall, reed shades leaning over them, rugs and brass between, steps to the roof."""
    w, d, h = 16.4, 7.6, 4.2
    n = 5
    cw = (w - 1.0) / n
    xs = [-w / 2 + 0.5 + (i + 0.5) * cw for i in range(n)]
    with leaning(s, 0.012):
        storey(s, w, d, 0, h, EARTH, {"f": [shop(x, 0.05, 2.35, 2.7, ("round", "point")[i % 2], seed=90 + i, sells=("cloth", "pots", "spice", "lamps", "fruit")[i], roll=False, tone=SOOT) for i, x in enumerate(xs)], "r": [slot(0, 1.8)], "l": [slot(0, 1.8)], "b": [slot(-4, 1.8), slot(4, 1.8)]}, deep=0.55)
        at, W = s.face("f", w, d)
        with at:
            poles(s, W, h - 0.4, 17, 0.5)
            for i, x in enumerate(xs):
                band_round(s, dict(x=x, y=0.05, w=2.35, h=2.7, kind=("round", "point")[i % 2]), shape(x, 0.05, 2.35, 2.7, ("round", "point")[i % 2], s.q), WASH, 0.2, 0.08)
        mudrim(s, w, d, h, 0.8, 1)
        storey(s, 5.0, 4.6, h, 7.0, EARTH, {"f": [door(-1.1, h + 0.08, 0.95, 2.0, tone=RUSTW, plain=True), win(1.0, h + 1.0, 0.85, 1.2, "round", tone=RUSTW, trim=WASH, shut=(160, 120), shut_tone=RUSTW)], "r": [slot(0, h + 1.2)], "l": [slot(0, h + 1.2)], "b": []}, cx=-4.6, cz=-1.2, deep=0.36)
        mudrim(s, 5.0, 4.6, 7.0, 0.55, 1, cx=-4.6, cz=-1.2)
    with s.at(0, 0, d / 2 - 0.1):
        reedshade(s, xs[0] + 0.6, 3.35, 4.6, 2.3, 0.4, n=3)
        shade(s, xs[2] + 0.2, 3.35, 2.9, 1.9, 0xe89a2c, 0.6, tilt=0.15)
        reedshade(s, xs[4] - 0.7, 3.3, 5.0, 2.0, 0.5, n=3)
        for i, (x, c) in enumerate(((xs[1] + 1.6, 0xb8322a), (xs[2] + 1.55, 0x2f5fa8))):
            rug(s, x, 2.9, 0.1, 0.62, 2.0, c)
        if s.q == 0:
            for i in range(6):
                jar(s, xs[1] - 1.0 + i * 0.5 + (i // 3) * 2.2, 0, 0.55 + 0.3 * (i % 2), 0.22 + 0.06 * (i % 3), [CLAY, BRASSY, CLAY][i % 3])
    washing(s, 0.4, 5.4, h + 0.06, 0.6, 5)
    s.lay(w, d + 3.6, 7.8)


def potterHouse(s):
    """The potter's: a low house with a yard in front, a tall kiln that smokes, rows of pots drying on planks."""
    w, d, h = 8.4, 6.4, 3.6
    with leaning(s, 0.018, cz=-1.2):
        storey(s, w, d, 0, h, EARTH, {"f": [shop(-1.7, 0.05, 2.8, 2.5, "low", seed=101, sells="pots", roll=False, tone=SOOT), door(1.9, 0.05, 1.1, 2.2, tone=RUSTW, band=True, trim=WASH)], "r": [slot(0, 1.5)], "l": [slot(-1, 1.5), slot(1, 1.5)], "b": [slot(0, 1.5)]}, cz=-1.2, deep=0.45)
        with s.at(0, 0, -1.2):
            at, W = s.face("f", w, d)
            with at:
                poles(s, W, h - 0.35, 10)
        mudrim(s, w, d, h, 0.7, 1, cz=-1.2)
    with s.at(3.0, 0, 3.6):  # the kiln
        s.lathe([(1.35, 0), (1.4, 0.6), (1.2, 1.6), (0.8, 2.5), (0.5, 3.1), (0.42, 3.5), (0.3, 3.5), (0.28, 3.2)], EARTH, r=0.08, n=1, seg=seg(s, 16, 8, 6))
        s.box(-0.36, 0.1, 1.1, 0.72, 0.7, 0.34, SOOT, n=0, skip="z")
        s.ball(0, 0.3, 1.36, 0.2, LAMPG, seg=6, rings=4, sy=0.6)
    if s.q < 2:
        for j in range(2):  # planks of pots
            for q in (-1, 1):
                s.box(-1.6 + q * 1.1 - 0.12, 0, 3.0 + j * 1.0, 0.24, 0.45 + 0.4 * (1 - j), 0.3, EARTH, n=0, skip="y")
            s.box(-3.3, 0.45 + 0.4 * (1 - j), 2.96 + j * 1.0, 3.6, 0.08, 0.42, PALMW, n=0)
            for i in range(7 if s.q == 0 else 3):
                jar(s, -3.0 + i * (0.5 if s.q == 0 else 1.2), 0.53 + 0.4 * (1 - j), 3.17 + j * 1.0, 0.15 + 0.03 * ((i + j) % 3), [CLAY, Tone(0xd9a06a, "concrete", 0.9), Tone(0x8a4a30, "concrete", 0.85)][(i + j) % 3])
        ladder(s, 3.4, 0, h, 2.0)
    s.box(-4.4, 0, 4.9, 5.4, 0.7, 0.34, EARTH, b=0.1, n=n_(s), skip="y")
    s.box(-4.4, 0, 2.2, 0.34, 0.7, 2.7, EARTH, b=0.1, n=n_(s), skip="y")
    s.lay(9.2, 10.2, 4.8)


def weaverHouse(s):
    """The weavers': tall and narrow, an open loft where wool hangs to dry in every colour, a loom you can see below."""
    w, d = 7.2, 7.0
    with leaning(s, 0.014):
        storey(s, w, d, 0, 3.5, EARTH, {"f": [shop(-1.0, 0.05, 3.2, 2.7, "point", seed=111, sells="cloth", roll=False, tone=SOOT), door(2.1, 0.05, 1.1, 2.2, "round", tone=TURQW, band=True, trim=WASH)], "r": [slot(-1.2, 1.5), slot(1.4, 1.5)], "l": [slot(0, 1.5)], "b": [slot(0, 1.5)]}, deep=0.5)
        storey(s, w, d, 3.5, 6.4, EARTH, {"f": [win(-2.0, 4.4, 0.85, 1.3, "round", tone=TURQW, trim=WASH, shut=(170, 80), shut_tone=TURQW), win(0, 4.4, 0.85, 1.3, "round", tone=TURQW, trim=WASH), win(2.0, 4.4, 0.85, 1.3, "round", tone=TURQW, trim=WASH, shut=(120, 165), shut_tone=TURQW)], "r": [slot(0, 4.6)], "l": [slot(0, 4.6)], "b": [slot(0, 4.6)]}, deep=0.42)
        at, W = s.face("f", w, d)
        with at:
            poles(s, W, 3.3, 8)
            poles(s, W, 6.2, 8)
            rug(s, 2.35, 6.9, 0.5, 1.2, 2.2, 0x7a2f6a, (0xe89a2c, 0xf0e2c4))
            band_round(s, dict(x=-1.0, y=0.05, w=3.2, h=2.7, kind="point"), shape(-1.0, 0.05, 3.2, 2.7, "point", s.q), WASH, 0.22, 0.08)
    a, b = w / 2 - 0.65, d / 2 - 0.6
    y = 6.4
    mudrim(s, w - 0.9, d - 0.9, y, 0.5, 0)
    for x in (-a, 0, a):  # the loft: posts, a roof of reed, skeins on rails
        for z in (-b, b):
            s.rod([(x, y, z), (x, y + 2.9, z)], 0.1, POLE, seg=seg(s, 7, 4, 3))
    s.box(-a - 0.5, y + 2.9, -b - 0.5, 2 * a + 1.0, 0.2, 2 * b + 1.0, REED, b=0.05, n=n_(s))
    s.box(-a - 0.35, y + 3.1, -b - 0.35, 2 * a + 0.7, 0.2, 2 * b + 0.7, REED.but(c=0xb58f52), b=0.05, n=n_(s))
    for z in (-b + 0.5, 0.2, b) if s.q < 2 else (b,):
        s.rod([(-a, y + 2.4, z), (a, y + 2.4, z)], 0.05, POLE, seg=5 if s.q == 0 else 3)
        n = 9 if s.q == 0 else 4
        for i in range(n):
            x = -a + 0.35 + i * (2 * a - 0.7) / (n - 1)
            L = 1.3 + 0.35 * ((i * 5 + int(z)) % 3)
            c = Tone([0xc8372d, 0xe89a2c, 0x1f8a8a, 0x7a2f6a, 0xf0c25a, 0x2f5fa8, 0xf0e2c4][(i * 3 + int(z * 2)) % 7], "weave", 0.95)
            s.box(x - 0.17, y + 2.45 - L, z - 0.09, 0.34, L, 0.18, c, b=0.07 if s.q == 0 else 0, n=1 if s.q == 0 else 0)
    s.lay(w, d + 1, y + 3.5)


def granary(s):
    """The grain store: fat round bins of earth, small doors high up, ladders, a shaded yard with sacks."""
    k = (18, 10, 7)
    for i, (x, z, r, h) in enumerate(((-2.7, -0.6, 2.3, 7.4), (1.7, -1.5, 2.0, 9.0), (3.9, 1.2, 1.7, 5.8), (0.2, 1.7, 1.5, 4.4))):
        with s.at(x, 0, z):
            s.lathe(None, EARTH, smooth=[(r * 1.04, 0), (r * 1.02, h * 0.3), (r * 0.96, h * 0.62), (r * 0.8, h * 0.86), (r * 0.55, h * 0.97), (r * 0.3, h), (0, h * 1.0)], seg=k[s.q])
            s.cyl(0, h - 0.06, 0, r * 0.34, 0.32, EARTH, seg=seg(s, 12, 7, 5), n=1, b=0.08)
            if s.q < 2:
                for j in range(3 if h > 5 else 2):
                    a = 0.35 - i * 0.2 + (j % 2) * 0.5
                    yy = 1.0 + j * h * 0.27
                    R = r * (1.02 - 0.1 * (yy / h) ** 2) - 0.1
                    with s.at(math.sin(a) * R, 0, math.cos(a) * R, ry=a):
                        s.box(-0.42, yy - 0.1, -0.1, 0.84, 1.1, 0.24, PALMW, b=0.03, n=n_(s), skip="z")
                        s.box(-0.3, yy, 0.02, 0.6, 0.86, 0.14, [TURQW, RUSTW, INDIW][j % 3], n=0, skip="z")
                        s.rod([(-0.7, yy - 0.3, 0.1), (0.7, yy - 0.3, 0.1)], 0.06, POLE, seg=5 if s.q == 0 else 3)
                for j in range(int(h * 1.2) if s.q == 0 else 0):  # poles in rings, to climb by
                    a = j * 2.4 + i
                    yy = 1.0 + j * 0.72
                    if yy > h * 0.8:
                        break
                    R = r * (1.0 - 0.12 * (yy / h) ** 2)
                    s.rod([(math.sin(a) * (R - 0.1), yy, math.cos(a) * (R - 0.1)), (math.sin(a) * (R + 0.36), yy, math.cos(a) * (R + 0.36))], 0.06, POLE, seg=5)
    with s.at(-2.7, 0, 1.7):
        ladder(s, 0.2, 0, 3.4, 0.2, 0.9)
    if s.q < 2:
        for i in range(5 if s.q == 0 else 2):
            with s.at(1.6 + i * 0.66, 0, 3.7 - 0.35 * (i % 2)):
                s.lathe([(0.3, 0), (0.37, 0.24), (0.34, 0.54), (0.2, 0.6), (0, 0.52)], ROPE, r=0.05, n=1, seg=seg(s, 10, 6))
                s.ball(0, 0.52, 0, 0.22, Tone([0xe8c878, 0xd9a85c][i % 2], "gravel", 0.95), sy=0.5, seg=8, rings=4)
    s.lay(11.4, 8.6, 9.4)


def teaHouse(s):
    """A tea house: a deep porch on carved posts with benches and lamps, a screened room over it, a tree in a tub."""
    w, d, f = 11.0, 8.6, 2.8
    zb = -f / 2
    with leaning(s, 0.01, cz=zb):
        storey(s, w, d - f, 0, 3.7, EARTH, {"f": [door(0, 0.05, 1.6, 2.5, "point", tone=GREENW, band=True, trim=WASH), win(-3.2, 0.9, 1.5, 1.6, "round", trim=WASH, screen=PALMW), win(3.2, 0.9, 1.5, 1.6, "round", trim=WASH, screen=PALMW)], "r": [slot(0, 1.5)], "l": [slot(0, 1.5)], "b": [slot(-3, 1.5), slot(3, 1.5)]}, cz=zb, deep=0.42)
    s.box(-w / 2, 0, d / 2 - f, w, 0.35, f, SANDS, b=0.05, n=n_(s), skip="yz")
    y = 3.7
    zf = d / 2 - 0.3
    for i in range(5):
        x = -w / 2 + 0.35 + i * (w - 0.7) / 4
        s.box(x - 0.14, 0.35, zf - 0.14, 0.28, y - 0.35, 0.28, PALMW, b=0.03, n=n_(s), skip="yY")
        if s.q == 0:
            s.box(x - 0.24, 0.35, zf - 0.24, 0.48, 0.4, 0.48, PALMW, b=0.04, n=1, skip="y")
            s.box(x - 0.5, y - 0.42, zf - 0.13, 1.0, 0.2, 0.26, PALMW, b=0.05, n=1)
            s.box(x - 0.8, y - 0.24, zf - 0.13, 1.6, 0.2, 0.26, PALMW, b=0.05, n=1)
    s.box(-w / 2 - 0.1, y - 0.04, d / 2 - f, w + 0.2, 0.24, f + 0.1, PALMW, b=0.04, n=n_(s), skip="z")
    for i in range(12 if s.q == 0 else 0):
        x = -w / 2 + 0.5 + i * (w - 1.0) / 11
        s.box(x - 0.08, y - 0.2, d / 2 - f, 0.16, 0.16, f + 0.35, POLE, n=0, skip="zY")
    storey(s, w - 0.6, d - 0.9, y + 0.2, 6.7, EARTH, {"f": [win(x, y + 0.9, 1.35, 1.5, "low", trim=WASH, screen=PALMW if i % 2 == 0 else None, tone=GREENW, shut=(160, 100) if i == 1 else None, shut_tone=GREENW) for i, x in enumerate((-3.9, -1.3, 1.3, 3.9))], "r": [win(-1.6, y + 0.9, 1.1, 1.5, "low", trim=WASH, screen=PALMW), slot(1.8, y + 1.1)], "l": [slot(0, y + 1.1)], "b": [slot(0, y + 1.1)]}, cz=-0.1, deep=0.36)
    with s.at(0, 0, d / 2 - 0.55):
        poles(s, w - 0.8, 6.45, 12, 0.45)
    mudrim(s, w - 0.6, d - 0.9, 6.7, 0.7, 1, cz=-0.1)
    if s.q < 2:
        for q in (-1, 1):
            s.box(q * 3.1 - 1.5, 0.35, d / 2 - f + 0.1, 3.0, 0.45, 0.8, PALMW, b=0.03, n=n_(s))
            for i in range(3 if s.q == 0 else 1):
                s.box(q * 3.1 - 1.4 + i * 0.97, 0.8, d / 2 - f + 0.15, 0.86, 0.2, 0.7, Tone([0xc8372d, 0x1f8a8a, 0xe89a2c][i], "weave", 0.95), b=0.07, n=1)
            s.cyl(q * 3.1, 0.35, d / 2 - f + 1.7, 0.42, 0.42, Tone(0xd3a144, "clean", 0.35, 0.9), seg=seg(s, 12, 7), n=1)
        for i in range(4):
            x = -w / 2 + 0.35 + (i + 0.5) * (w - 0.7) / 4
            lantern(s, x, y - 1.05, zf - 0.6 * (i % 2), 0.2, i)
            s.rod([(x, y - 0.1, zf - 0.6 * (i % 2)), (x, y - 1.05, zf - 0.6 * (i % 2))], 0.014, IRONB, seg=3, caps=False)
    bed(s, -2.8, 6.76, 0.4, 0.2)
    pot_plant(s, w / 2 + 0.5, 0, d / 2 - 0.4, 0.42, 1)
    s.lay(w + 1, d + 0.4, 7.6)


def caravanInn(s):
    """The inn of the caravans: a great arch between buttresses, and through it a court with two floors of arches."""
    w, d, f, h = 15.0, 14.0, 3.4, 8.6
    zf = d / 2 - f / 2
    ow, oh = 4.2, 5.6
    storey(s, w, f, 0, h, EARTH, {"f": [gap(0, 0.02, ow, oh, "point")] + [slot(x, 5.6, 0.6, 1.0) for x in (-5.8, -3.9, 3.9, 5.8)] + [win(x, 1.3, 1.2, 1.7, "point", trim=WASH, screen=PALMW) for x in (-4.9, 4.9)], "b": [gap(0, 0.02, ow, oh, "point")] + [win(x, y, 1.1, 1.8, "point", trim=WASH, sill=False) for x in (-5, 5) for y in (0.9, 5.0)], "r": [slot(0, 4.6)], "l": [slot(0, 4.6)]}, cz=zf, deep=0.5)
    line = shape(0, 0.02, ow, oh, "point", s.q)
    if s.q < 2:
        n = len(line)
        for i in range(n):
            (x0, y0), (x1, y1) = line[i], line[(i + 1) % n]
            if max(y0, y1) > 0.1:
                s.quad((x1, y1, zf - f / 2 + 0.4), (x1, y1, zf + f / 2 - 0.4), (x0, y0, zf + f / 2 - 0.4), (x0, y0, zf - f / 2 + 0.4), EARTH)
    with s.at(0, 0, d / 2):
        band_round(s, dict(x=0, y=0.02, w=ow, h=oh, kind="point"), line, WASH, 0.34, 0.14)
        # The gate's own frame, taller than the wall.
        for q in (-1, 1):
            s.box(q * 3.05 - 0.5, 0, 0, 1.0, h + 1.6, 0.7, EARTH, b=0.1, n=n_(s), skip="yz", cut=1.6 if s.q == 0 else 0)
            s.box(q * (w / 2 - 0.6) - 0.6, 0, 0, 1.2, h + 0.4, 0.8, EARTH, b=0.12, n=n_(s), skip="yz", cut=1.6 if s.q == 0 else 0)
        s.box(-2.55, 6.6, 0, 5.1, h - 5.0, 0.35, EARTH, b=0.06, n=n_(s), skip="z", cut=1.6 if s.q == 0 else 0)
        if s.q == 0:
            with s.at(0, 0, 0.35):
                niches(s, 4.6, 7.1, 5, h=1.3)
        poles(s, w - 2.6, 4.5, 14, 0.5)
        for q in (-1, 1):
            wall_lamp(s, q * 2.4 - 0.3, 3.0, 0.9, 0)
            rug(s, q * 5.0, h + 0.75, 0.3, 1.5, 2.2, 0xc8372d if q < 0 else 0x1f8a8a)
    mudrim(s, w, f, h, 0.8, 2, cz=zf)
    # The court: arches above arches at the far end, walls down the sides.
    zb = -d / 2 + 1.4
    storey(s, w, 2.8, 0, 6.4, EARTH, {"f": [gap(x, 0.05, 2.0, 2.6, "point") for x in (-5.4, -2.7, 0, 2.7, 5.4)] + [gap(x, 3.6, 2.0, 2.2, "round") for x in (-5.4, -2.7, 0, 2.7, 5.4)], "b": [slot(-4, 1.6), slot(4, 1.6)]}, cz=zb, deep=0.4)
    if s.q < 2:
        s.box(-w / 2 + 0.4, 3.0, zb - 1.0, w - 0.8, 0.2, 2.0, PALMW, n=0, skip="xXz")
        with s.at(0, 0, zb - 0.9):
            for x in (-5.4, -2.7, 0, 2.7, 5.4):
                s.pane(x, 0.05, 1.9, 2.6, 0, "shop")
                s.pane(x, 3.5, 1.9, 2.4, 0, "room")
    mudrim(s, w, 2.8, 6.4, 0.6, 1, cz=zb)
    for q in (-1, 1):
        s.box(q * (w / 2 - 0.25) - 0.25, 0, -d / 2 + 2.6, 0.5, 5.0, d - f - 2.6, EARTH, b=0.06, n=n_(s), skip="yz", cut=1.8 if s.q == 0 else 0)
    if s.q < 2:
        s.quad((-w / 2 + 0.4, 0.03, d / 2 - f), (w / 2 - 0.4, 0.03, d / 2 - f), (w / 2 - 0.4, 0.03, -d / 2 + 2.7), (-w / 2 + 0.4, 0.03, -d / 2 + 2.7), SANDS)
        with s.at(0, 0, -0.6):  # a trough
            s.box(-1.4, 0, -0.5, 2.8, 0.6, 1.0, SANDS, b=0.06, n=n_(s), skip="y")
            s.box(-1.25, 0.5, -0.36, 2.5, 0.12, 0.72, Tone(0x3f8f8a, "clean", 0.08), n=0, skip="y")
        lantern(s, 0, 4.4, zf, 0.34, 0)
        s.rod([(0, oh, zf), (0, 4.4, zf)], 0.02, IRONB, seg=3, caps=False)
    s.lay(w, d + 1, h + 2)


NEAR = [towerHouse, terraceHome, windHouse, soukRow, potterHouse, weaverHouse, granary, teaHouse, caravanInn]


# ---------- Further off ----------

def cubeHome(s):
    """Three rooms piled up, each at its own height."""
    with leaning(s, 0.012):
        for x, z, w, d, h, c in ((-1.6, 0, 5.0, 6.0, 3.4, 0), (2.4, 0.6, 3.4, 4.6, 2.8, 1), (-2.0, -0.8, 3.6, 3.8, 6.2, 2)):
            y0 = 3.4 if c == 2 else -1.5
            ops = [[door(0.9, 0.05, 1.0, 2.1, tone=TURQW, plain=True), slot(-1.2, 1.3)], [slot(0, 1.2)], [slot(-0.7, 4.3), slot(0.8, 4.3)]][c]
            storey(s, w, d, y0, h, EARTH, {"f": ops, "r": [slot(0, h - 1.8)], "l": [slot(0, h - 1.8)], "b": []}, cx=x, cz=z, deep=0.32)
            with s.at(x, 0, z):
                at, W = s.face("f", w, d)
                with at:
                    poles(s, W, h - 0.3, 5, 0.4)
            mudrim(s, w, d, h, 0.55, 1, cx=x, cz=z)
    s.lay(8.4, 7, 7)


def strongHome(s):
    """One fat leaning tower with a low wing."""
    with leaning(s, 0.02):
        y = -1.5
        for i, f in enumerate((4.6, 3.0, 2.8)):
            storey(s, 5.6, 5.6, y, y + f, EARTH, {"f": [door(0, 0.05, 1.1, 2.2, "point", tone=RUSTW, band=True, trim=WASH)] if i == 0 else [slot(-1.2, y + 1.1), slot(1.2, y + 1.1)], "r": [slot(0, y + f - 1.7)], "l": [slot(0, y + f - 1.7)], "b": []}, deep=0.34)
            y += f
        at, W = s.face("f", 5.6, 5.6)
        with at:
            niches(s, W, 7.6, 6, h=1.0)
            poles(s, W, 6.0, 6, 0.4)
        mudrim(s, 5.6, 5.6, y, 0.6, 2)
        storey(s, 4.0, 4.4, -1.5, 2.8, EARTH, {"f": [win(0, 1.0, 1.0, 1.2, "round", trim=WASH)], "r": [slot(0, 1.2)], "l": [], "b": []}, cx=4.4, cz=0.4, deep=0.32)
        mudrim(s, 4.0, 4.4, 2.8, 0.55, 1, cx=4.4, cz=0.4)
    s.lay(9.5, 6, 10.4)


def shadeFlats(s):
    """Flats that keep the sun out: each floor further out than the last, tall fins, cloth let down over balconies."""
    w, d, fh = 15.4, 9.6, 3.1
    storey(s, w, d - 1.2, 0, 4.0, SANDS, {"f": [shop(x, 0.05, 2.7, 3.0, "point", seed=120 + i, roll=False, cloth=[0xc8372d, None, 0x1f8a8a, None, 0xe89a2c][i], out=1.4) for i, x in enumerate((-6.0, -3.0, 0, 3.0, 6.0))], "r": [slot(0, 1.6)], "l": [slot(0, 1.6)], "b": [slot(-4, 1.6), slot(4, 1.6)]}, cz=-0.4)
    y = 4.0
    for i in range(5):
        q = s.q
        if i > 1:
            s.q = max(1, q)
        cz = -0.4 + 0.22 * i
        storey(s, w, d - 1.2, y, y + fh, EARTH, {"f": [door(x, y + 0.1, 1.2, 2.3, "round" if (i + k) % 3 == 0 else "rect", tone=[TURQW, PALMW, GREENW][(i + k) % 3], plain=True) if (i + k) % 2 else win(x, y + 0.8, 1.3, 1.5, "round" if (i + k) % 3 == 0 else "rect", tone=PALMW, trim=WASH) for k, x in enumerate((-6.2, -3.7, -1.2, 1.3, 3.8, 6.3))]}, cz=cz, sides="f", deep=0.3)
        s.q = max(1, q)
        storey(s, w, d - 1.2, y, y + fh, EARTH, {"r": [slot(-1.8, y + 1, 0.8, 1.3), slot(1.8, y + 1, 0.8, 1.3)], "l": [slot(-1.8, y + 1, 0.8, 1.3), slot(1.8, y + 1, 0.8, 1.3)], "b": [slot(-4, y + 1, 0.8, 1.3), slot(0, y + 1, 0.8, 1.3), slot(4, y + 1, 0.8, 1.3)]}, cz=cz, sides="brl", deep=0.3)
        s.q = q
        with s.at(0, 0, (d - 1.2) / 2 + cz):
            for k in range(3):
                x = -5.0 + k * 5.0 + (0.7 if i % 2 else -0.7)
                s.box(x - 1.9, y - 0.1, 0, 3.8, 0.2, 1.3, WASH, n=0, skip="z")
                s.box(x - 1.9, y + 0.1, 1.16, 3.8, 0.85, 0.14, EARTH, n=0, skip="y")
                for v in (-1.9, 1.76):
                    s.box(x + v, y + 0.1, 0, 0.14, 0.85, 1.2, EARTH, n=0, skip="yz")
                if (i * 2 + k) % 3 == 0 and s.q < 2:
                    c = [0xc8372d, 0xe89a2c, 0x1f8a8a, 0xf0e2c4, 0x2f5fa8][(i + k) % 5]
                    s.quad((x - 1.8, y + 1.3, 1.32), (x + 1.8, y + 1.3, 1.32), (x + 1.8, y + 2.7, 0.1), (x - 1.8, y + 2.7, 0.1), Tone(c, "canvas", 0.9))
                    s.quad((x - 1.8, y + 2.67, 0.1), (x + 1.8, y + 2.67, 0.1), (x + 1.8, y + 1.27, 1.32), (x - 1.8, y + 1.27, 1.32), Tone(_dim(c), "canvas", 0.9))
        y += fh
    mudrim(s, w, d - 1.2, y, 0.8, 1, cz=0.7)
    tank(s, -4.8, y + 0.05, -1.6)
    washing(s, -1.5, 4.5, y + 0.05, 1.0, 2)
    s.lay(w, d + 1.6, y + 2.4)


def archFlats(s):
    """A long block round a tall archway, with a wind tower at one end and gardens on its roof."""
    w, d, h = 16.0, 9.0, 13.2
    ow, oh = 3.6, 9.4
    line = shape(0, 0.02, ow, oh, "point", s.q)
    for q, x in ((-1, -(w + ow) / 4), (1, (w + ow) / 4)):
        W = (w - ow) / 2
        with s.at(x, 0, 0):
            y = 0
            for i, f in enumerate((3.8, 3.1, 3.1, 3.2)):
                k = s.q
                if i > 1:
                    s.q = max(1, k)
                o = [shop(-1.4, 0.05, 2.4, 2.8, "round", seed=130 + q, cloth=0xe89a2c if q > 0 else 0x2f5fa8, out=1.3), shop(1.5, 0.05, 2.4, 2.8, "round", seed=133 + q, cloth=None)] if i == 0 else [win(v, y + 0.8, 1.05, 1.5, ("round", "rect", "low")[(i + n_i) % 3], tone=[TURQW, PALMW][(i + n_i) % 2], trim=WASH, shut=((165, 100), None, (90, 160))[(i * 2 + n_i) % 3] if s.q == 0 else None, shut_tone=[TURQW, PALMW][(i + n_i) % 2]) for n_i, v in enumerate((-1.9, 0, 1.9))]
                storey(s, W, d, y, y + f, EARTH, {"f": o}, sides="f", deep=0.34)
                s.q = max(1, k)
                storey(s, W, d, y, y + f, EARTH, {"b": [slot(-1.5, y + 1.1, 0.9, 1.3), slot(1.5, y + 1.1, 0.9, 1.3)], "r": [slot(z, y + 1.1, 0.9, 1.3) for z in (-2.4, 0, 2.4)] if q > 0 else [], "l": [slot(z, y + 1.1, 0.9, 1.3) for z in (-2.4, 0, 2.4)] if q < 0 else []}, sides="brl", deep=0.34)
                s.q = k
                if i and s.q < 2:
                    with s.at(0, 0, d / 2):
                        x0 = (-1.6, 1.5, -0.6)[i - 1] * q
                        carved(s, x0, y + 0.05, 2.7, 2.35, 1.0, 2, PALMW, None, "panel", None, drop=0.6)
                y += f
    # The wall over the archway.
    if s.q < 2:
        for ry in (0, math.pi):
            with s.at(0, 0, 0, ry=ry):
                with s.at(0, 0, d / 2 - 0.5):
                    wall(s, ow + 0.1, 0, h, [gap(0, 0.02, ow - 0.1, oh, "point")], EARTH, 0.3)
                    band_round(s, dict(x=0, y=0.02, w=ow - 0.1, h=oh, kind="point"), shape(0, 0.02, ow - 0.1, oh, "point", s.q), WASH, 0.24, 0.1)
        s.box(-ow / 2, oh, -d / 2 + 0.8, ow, h - oh, d - 1.6, EARTH, n=0, skip="xX")
    else:
        s.box(-ow / 2, oh * 0.8, -d / 2 + 0.6, ow, h - oh * 0.8, d - 1.2, EARTH, n=0, skip="xX")
    mudrim(s, w, d, h, 0.8, 1)
    with s.at(w / 2 - 2.2, 0, -1.0):
        storey(s, 3.0, 3.0, h, h + 5.0, EARTH, {side: [gap(v, h + 2.2, 0.4, 2.2, "round") for v in (-0.7, 0, 0.7)] for side in "fbrl"}, deep=0.35)
        s.box(-1.1, h, -1.1, 2.2, 4.8, 2.2, SOOT, n=0, skip="y")
        mudrim(s, 3.2, 3.2, h + 5.0, 0.45, 1)
    for i in range((6, 4, 2)[s.q]):
        s.ball(-6.6 + i * 1.7, h + 0.9, 2.2 - (i % 2), 0.75, LEAFY.but(c=[0x4f8a35, 0x7aa04a, 0x3f7a3a][i % 3]), seg=(8, 6, 5)[s.q], rings=(5, 4, 3)[s.q], sy=0.8)
    s.lay(w, d + 2, h + 5.6)


def waterPalace(s):
    """The great house by the square: pools of shade, a gate as tall as the house, open pavilions on its corners."""
    w, d = 26.0, 16.0
    s.box(-w / 2 - 1, 0, -d / 2 - 1, w + 2, 0.7, d + 2, SANDS, b=0.06, n=n_(s), skip="y")
    y0, h1, h2 = 0.7, 5.6, 10.0
    xs = [-10.6, -7.9, -5.2, 5.2, 7.9, 10.6]
    storey(s, w, d, y0, h1, WASH, {"f": [gap(x, y0 + 0.02, 2.0, 3.8, "point") for x in xs], "r": [win(z, y0 + 0.9, 1.2, 2.3, "point", trim=SANDS, screen=PALMW) for z in (-5, -1.7, 1.7, 5)], "l": [win(z, y0 + 0.9, 1.2, 2.3, "point", trim=SANDS) for z in (-5, 0, 5)], "b": [win(x, y0 + 0.9, 1.2, 2.3, "point", trim=SANDS) for x in (-8, -3, 3, 8)]}, deep=0.5)
    with s.at(0, 0, d / 2 - 2.4):
        for x in xs if s.q < 2 else ():
            s.pane(x, y0, 2.2, 3.8, 0, "shop")
        s.quad((-w / 2 + 0.5, y0 + 0.01, 2.0), (w / 2 - 0.5, y0 + 0.01, 2.0), (w / 2 - 0.5, y0 + 0.01, 0), (-w / 2 + 0.5, y0 + 0.01, 0), SANDS)
    if s.q == 2:
        with s.at(0, 0, d / 2):
            for x in xs:
                s.pane(x, y0, 2.0, 3.6, 0.04, "shop")
    storey(s, w - 2, d - 3, h1, h2, EARTH, {"f": [win(x, h1 + 1.0, 1.1, 2.2, "round", trim=WASH, tone=TURQW, screen=PALMW if i % 2 else None) for i, x in enumerate((-9.6, -7.4, -5.2, 5.2, 7.4, 9.6))], "r": [win(z, h1 + 1.0, 1.1, 2.2, "round", trim=WASH, tone=TURQW) for z in (-4, 0, 4)], "l": [win(z, h1 + 1.0, 1.1, 2.2, "round", trim=WASH, tone=TURQW) for z in (-4, 0, 4)], "b": [win(x, h1 + 1.0, 1.1, 2.2, "round", trim=WASH) for x in (-7, 0, 7)]}, cz=-1.5, deep=0.42)
    edge(s, w, d, h1, WASH, 0.9, kind="pierced", cap=SANDS)
    edge(s, w - 2, d - 3, h2, EARTH, 1.1, kind="stepped", cz=-1.5)
    # The gate.
    with s.at(0, 0, d / 2 - 1.6):
        wall_h = 13.4
        big = shape(0, y0, 5.2, 10.2, "point", s.q)
        storey(s, 8.4, 4.0, 0, wall_h, EARTH, {"f": [gap(0, y0, 5.2, 10.2, "point")]}, deep=0.8)
        with s.at(0, 0, 2.0):
            band_round(s, dict(x=0, y=y0, w=5.2, h=10.2, kind="point"), big, Tone(0x1f8a8a, "clean", 0.4), 0.3, 0.12)
            for q in (-1, 1):
                s.box(q * 3.6 - 0.34, y0, 0, 0.68, wall_h - y0, 0.3, WASH, b=0.06, n=n_(s), skip="yz")
        if s.q < 2:
            with s.at(0, 0, 0.2):
                s.quad((-2.7, y0, 0), (2.7, y0, 0), (2.7, 11.2, 0), (-2.7, 11.2, 0), WASH)
                s.pane(0, 7.0, 1.6, 2.4, 0.04)
                s.box(-1.3, y0, 0, 2.6, 4.6, 0.16, TURQW, b=0.04, n=n_(s), skip="z")
                if s.q == 0:
                    for a in range(4):
                        for b in range(6):
                            s.ball(-0.98 + a * 0.65, y0 + 0.5 + b * 0.72, 0.18, 0.075, BRASSY, seg=6, rings=4)
            lantern(s, 0, 6.6, 1.0, 0.42, 0)
        mudrim(s, 8.4, 4.0, wall_h, 0.9, 2)
    for x in (-1, 1):  # pavilions: square, open, under low tiled roofs
        with s.at(x * (w / 2 - 2.6), h2, -1.4):
            for a in (-1, 1):
                for b in (-1, 1):
                    s.box(a * 1.4 - 0.16, 0, b * 1.4 - 0.16, 0.32, 3.0, 0.32, WASH, n=0, skip="yY")
            s.hip(3.0, 3.0, 3.0, 1.2, Tone(0x1f8a8a, "slate", 0.5), over=0.6)
    s.box(-2.0, 0.0, d / 2 + 1.0, 4.0, 0.35, 1.0, SANDS, b=0.05, n=n_(s), skip="yz")
    s.lay(w + 2, d + 3, 15)


def windTower(s):
    """A tower that breathes: earth-coloured, leaning in, tall slots from its foot to a crown of open vents."""
    w, n, fh = 14.0, 19, 3.2
    with leaning(s, 0.0042):
        s.box(-w / 2 - 0.5, 0, -w / 2 - 0.5, w + 1, 0.6, w + 1, SANDS, b=0.05, n=n_(s), skip="y")
        for side in "fbrl":
            at, W = s.face(side, w, w)
            with at:
                s.arcade(W, 0.6, 6.0, 4, SANDS, door=side == "f")
        H = 6.0 + n * fh
        for side in "fbrl":
            at, W = s.face(side, w, w)
            with at:
                with s.at(0, 0, -0.7):
                    s.cells(W - 1.4, 6.0, n, fh, 6, CURTAIN, kind="curtain")
                for i in range(7):  # ribs of earth, thick then thin
                    x = -W / 2 + i * W / 6
                    ww = 1.5 if i in (0, 6) else (0.9 if i % 2 == 0 else 0.5)
                    if i in (0, 6):
                        x += 0.75 if i == 0 else -0.75
                    s.box(x - ww / 2, 6.0, -0.7, ww, H - 6.0, 0.7 + (0.0 if i in (0, 6) else 0.35), SMOOTH, n=0, skip="yYz")
                for j in range(0, n + 1, (3, 3, 6)[s.q]):
                    y = 6.0 + j * fh
                    s.box(-W / 2, y - 0.3, -0.7, W, 0.7, 0.75, SMOOTH, n=0, skip="xXz")
                    if s.q < 2 and 0 < j < n:
                        k = (j // 3) % 3 * 2 + 0
                        x = -W / 2 + (k + 1) * W / 6
                        s.box(x - W / 6 + 0.3, y + 0.4, -0.6, W / 3 - 0.6, 0.3, 1.6, SANDS, n=0, skip="z")
                        for g in range(3 if s.q == 0 else 2):
                            s.ball(x - 1.4 + g * 1.4, y + 1.2, 0.35, 0.75, LEAFY.but(c=[0x4f8a35, 0x7aa04a, 0x3f7a3a][g]), seg=7 if s.q == 0 else 5, rings=5 if s.q == 0 else 3, sy=0.8)
        for side in "fbrl":  # the crown
            at, W = s.face(side, w, w)
            with at:
                for i in range(9):
                    x = -W / 2 + 0.4 + i * (W - 0.8) / 8
                    s.box(x - 0.35, H, -0.8, 0.7, 6.0, 0.8, SMOOTH, n=0, skip="yY")
                    if s.q < 2 and i % 2 == 0:
                        s.rod([(x, H + 2.0, -0.1), (x, H + 2.0, 0.9)], 0.13, POLE, seg=5 if s.q == 0 else 3)
        s.box(-w / 2 + 1.4, H, -w / 2 + 1.4, w - 2.8, 5.8, w - 2.8, SOOT, n=0, skip="y")
        s.box(-w / 2 - 0.2, H + 6.0, -w / 2 - 0.2, w + 0.4, 0.9, w + 0.4, SANDS, b=0.08, n=n_(s))
    s.lay(w + 1, w + 1, H + 7)


def sailTower(s):
    """Two thin leaves of glass and stone back to back, one taller, great cloth shades between their floors."""
    fh = 3.3
    s.box(-10, 0, -6, 20, 0.6, 12, SANDS, b=0.05, n=n_(s), skip="y")
    for q, n, x in ((-1, 22, -3.6), (1, 16, 4.2)):
        w, d = 8.6, 9.6
        with s.at(x, 0, q * 0.8):
            with leaning(s, 0.0015 * 1.5):
                for side in "fbrl":
                    at, W = s.face(side, w, d)
                    with at:
                        s.arcade(W, 0.6, 5.8, 3, SANDS)
                s.glass(w, d, 5.8, n, fh, 4, 4, CURTAIN)
                H = 5.8 + n * fh
                for side in "fr" if q > 0 else "fl":
                    at, W = s.face(side, w, d)
                    with at:
                        for j in range(n):  # shades, further out as they climb round
                            if s.q == 2 and j % 2:
                                continue
                            y = 5.8 + j * fh
                            o = 0.5 + 1.1 * (0.5 + 0.5 * math.sin(j * 0.55 + (0 if side == "f" else 1.6)))
                            s.quad((-W / 2, y + 1.9, o), (W / 2, y + 1.9, o), (W / 2, y + fh, 0.04), (-W / 2, y + fh, 0.04), WASH if j % 4 else Tone(0xd98a4a, "canvas", 0.9))
                            s.quad((-W / 2, y + fh - 0.06, 0.04), (W / 2, y + fh - 0.06, 0.04), (W / 2, y + 1.84, o), (-W / 2, y + 1.84, o), Tone(0xb59a74, "canvas", 0.9))
                s.box(-w / 2 - 0.2, H, -d / 2 - 0.2, w + 0.4, 0.8, d + 0.4, SANDS, b=0.05, n=n_(s))
                for i in range((5, 3, 2)[s.q]):
                    s.ball(-3 + i * 1.5, H + 1.6, 1.4 * (i % 2), 1.0, LEAFY.but(c=[0x4f8a35, 0x7aa04a, 0x3f7a3a][i % 3]), seg=(8, 6, 5)[s.q], rings=(5, 4, 3)[s.q])
    s.lay(20, 13, 5.8 + 22 * fh + 3)


def ringTower(s):
    """A slender round tower inside rings of pale stone that open and close as they rise."""
    fh, n, r = 3.3, 24, 5.0
    k = (14, 9, 7)[s.q]
    s.cyl(0, 0, 0, r + 3.6, 0.6, SANDS, seg=k, n=n_(s))
    p = r * math.cos(math.pi / k)
    W = 2 * r * math.sin(math.pi / k)
    for i in range(k):
        a = (i + 0.5) / k * TAU
        with s.at(math.sin(a) * p, 0, math.cos(a) * p, ry=a):
            s.cells(W + 0.02, 0.6, 1, 5.4, 1, SANDS.but(r=0.1), kind="shop")
            s.cells(W + 0.02, 6.0, n, fh, 1, CURTAIN, kind="curtain")
    H = 6.0 + n * fh
    step = (1, 2, 3)[s.q]
    for j in range(0, n + 1, step):
        y = 6.0 + j * fh
        R = r + 0.7 + 1.1 * (0.5 + 0.5 * math.cos(j * 0.52)) + (0.8 if j == 0 else 0)
        s.cyl(0, y - 0.2, 0, R, 0.42, WASH if j % 6 else Tone(0xd98a4a, "concrete", 0.85), seg=k, n=0, b=0)
        if s.q == 0 and j % 6 == 3:
            for i in range(6):
                a = i / 6 * TAU
                s.ball(math.sin(a) * (r + 0.45), y + 0.6, math.cos(a) * (r + 0.45), 0.5, LEAFY.but(c=[0x4f8a35, 0x7aa04a][i % 2]), seg=6, rings=4)
    s.cyl(0, H, 0, 3.4, 3.6, SOOT, seg=k, n=0, b=0)
    for i in range((10, 6, 5)[s.q]):
        a = i / (10, 6, 5)[s.q] * TAU
        with s.at(math.sin(a) * 4.0, 0, math.cos(a) * 4.0, ry=a):
            s.box(-0.3, H, -0.3, 0.6, 5.4, 0.6, WASH, n=0, skip="y")
    s.cyl(0, H + 3.6, 0, 4.6, 0.4, WASH, seg=k, n=n_(s))
    s.lay(17, 17, H + 5.6)


FAR = [cubeHome, strongHome]
BLOCKS = [shadeFlats, archFlats, waterPalace, windTower, sailTower, ringTower]
