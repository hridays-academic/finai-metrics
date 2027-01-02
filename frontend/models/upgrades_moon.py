"""
The 20 upgrades as the moon base has them (phase 48), and four moon buggies in place of the supercars. What each upgrade is stays the
same; what needs air, soil, brick or timber has its moon version: gardens and water under glass, a tram for the steam train, a small
ship for the airship. Same spots, sizes and node names as upgrades.py, so features.ts moves them as it is.
blender -b -P models/heroes.py -- <raw out> upgrades|supercars style=moon
"""
import contextlib
import math

import numpy as np

import heroes_moon as W
import kit
import props
import upgrades as U
from heroes_moon import (AMBER, CONCM, DARKM, DGLASS, FLOORM, GOLDF, GREYM, ICE, INSIDE, ORANGE, REDL, SILVER, WHITEP, board_, bollard, bottle, capsule, circle, facet, flat, footpad,
                         glassdome, hauler, heap, lattice, mcrate, moonstone, mosspot, plan, podtree, rim3, ringlamp, round_, seat, strut, tiles, tree_, vault, wheel6)
from kit import TAU, Tone, rect, spline
from parts import BLUE, GLASS, NAVY
from plants import LEAF  # noqa: F401 (upgrades.py's own beds use it)

LEAFY = W.LEAFY
SOILM = Tone(0x6b4a34, "gravel", 0.95)
PANELW = Tone(0xf0eee8, "panel", 0.45)
WARM = Tone(0xffdca0, "clean", 0.35, g=0.85)
HUES = [0x4f9a3c, 0xe8577a, 0x7fc04a, 0xffc93c, 0x3f8a44, 0xfdf7ee, 0x9ad05a]


def blocks(m, x, y, z, w, h, d, slats=3, tone=None):
    """A closed supply box with a band, in the place of a wooden crate."""
    t = tone or [WHITEP[1], ORANGE, WHITEP[3], BLUE][int(abs(x * 7 + z * 3 + y * 5)) % 4]
    m.box(x, y, z, w, h, d, t, b=0.1, n=2)
    m.box(x - 0.02, y + h * 0.4, z - 0.02, w + 0.04, h * 0.16, d + 0.04, GREYM, b=0.02)
    for cx in (x + w * 0.2, x + w * 0.7):
        m.box(cx, y + h * 0.72, z + d - 0.01, w * 0.12, h * 0.12, 0.04, DARKM, b=0.01)


@contextlib.contextmanager
def other(**k):
    """upgrades.py with some of its parts and colours changed, for as long as one is being made."""
    was = {n: getattr(U, n) for n in k}
    for n, v in k.items():
        setattr(U, n, v)
    try:
        yield
    finally:
        for n, v in was.items():
            setattr(U, n, v)


def rover_for(m, x, z, ry, colour, kind=None, q=1):
    with m.at(x, 0, z, ry=ry):
        hauler(m, Tone(colour, "clean", 0.3))


# ---------- 1: the front ----------

def f13(m):
    with m.at(2.7, 0, 0.5, k=0.55):
        ringlamp(m)


def f12(m):
    """A table and three stools under a round white shade with a lamp in it, a mat, two trees in glass."""
    m.box(-1.35, 0, 0.2, 2.7, 0.07, 1.5, Tone(0x2358b8, "weave", 0.95), b=0.03)
    for q in (0.12, 1.32):
        m.box(-1.25, 0.065, 0.2 + q, 2.5, 0.012, 0.07, Tone(0xf6ecd4, "weave", 0.95), n=0)
    with m.at(-4.4, 0, 2.2):
        m.lathe([(0.7, 0), (0.7, 0.08), (0.3, 0.24), (0.1, 0.5), (0.085, 4.3)], WHITEP[0], r=0.03, seg=22)
        m.torus(0, 0.3, 0, 0.27, 0.06, ORANGE, seg=20, tube=6)
        m.lathe([(0.9, 1.3), (1.0, 1.34), (1.0, 1.42), (0, 1.42)], WHITEP[2], r=0.03, seg=30)
        m.lathe([(0.3, 1.0), (0.85, 1.3)], GREYM, r=0, n=1, seg=20)
        m.lathe([(1.0, 4.18), (2.05, 4.1), (2.15, 4.18), (1.9, 4.4), (0.5, 4.7), (0, 4.72)], WHITEP[0], r=0.05, n=2, seg=36)
        m.torus(0, 4.16, 0, 2.12, 0.09, ORANGE, seg=36, tube=6)
        m.lathe([(0, 4.12), (1.9, 4.08)], WHITEP[1], r=0, n=1, seg=30)
        m.torus(0, 4.06, 0, 1.2, 0.09, WARM, seg=28, tube=6)
        for a in (0.4, 2.5, 4.6):
            with m.at(math.cos(a) * 1.75, 0, math.sin(a) * 1.75):
                m.lathe([(0.36, 0), (0.36, 0.1), (0.16, 0.24), (0.14, 0.7), (0.44, 0.84), (0.44, 0.94), (0, 0.97)], ORANGE if a > 1 and a < 4 else BLUE, r=0.04, seg=20)
        for q in (-0.35, 0.4):  # two closed cups with straws
            with m.at(q, 1.42, 0.35 * (1 if q > 0 else -1)):
                m.cyl(0, 0, 0, 0.13, 0.3, WHITEP[0], seg=14)
                m.cyl(0, 0.3, 0, 0.14, 0.06, BLUE, seg=14)
                m.rod([(0.03, 0.34, 0), (0.08, 0.52, 0)], 0.018, ORANGE, seg=5)
    for q, x in enumerate((2.5, -2.3)):
        podtree(m, x, 0.5, 0.72, 3.0, seed=q)


def f11(m):
    U.f11(m)


def f10(m):
    with other(big_pot=lambda m_, x, z, y=0.0, s=1.0, tone=None: podtree(m_, x, z, 0.8, 3.1, 0, W_PINK, x), M=WHITEP[0]):
        U.f10(m)


W_PINK = (0xc24f78, 0xf08cae, 0xffc4d6)


# ---------- 2: the left, deliveries ----------

def f23(m):
    U.f23(m)


def f22(m):
    with other(car=rover_for, crate=blocks, sack=lambda m_, x, z, h: bottle(m_, x, z, 0.32, 1.5, GOLDF)):
        U.f22(m)


def f21(m):
    with other(car=rover_for, crate=blocks, BRICK=PANELW, CONC=CONCM):
        U.f21(m)


def _track(m, z0, long):
    """One white beam in cradles, with a strip of light: what the tram holds on to."""
    k = max(1, round(long / 2.4))
    for i in range(k):
        z = z0 + (i + 0.5) * long / k
        m.slab([(-1.5, 0), (1.5, 0), (1.1, 0.3), (-1.1, 0.3)], z - 0.35, 0.7, CONCM, b=0.04, r=0.02, n=1)
    m.box(-0.72, 0.26, z0, 1.44, 0.24, long, WHITEP[0], b=0.05)
    for x in (-0.95, 0.95):
        m.box(x - 0.12, 0.3, z0, 0.24, 0.24, long, GREYM, b=0.03)
    for x in (-0.55, 0.5):
        m.box(x, 0.5, z0, 0.05, 0.012, long, ICE, n=0)


def _tram(m):
    """The pod in front: a round white nose, a dark visor, a door each side. Runs towards -z."""
    prof = [(0.02, -3.6), (0.5, -3.54), (0.95, -3.3), (1.24, -2.8), (1.34, -2.1), (1.34, 2.6), (1.24, 2.95), (0.9, 3.1), (0.02, 3.12)]
    with m.at(0, 2.05, 0, rx=math.pi / 2):
        m.lathe(None, WHITEP[0], smooth=[(r, z) for r, z in prof], seg=34)
        for z in (-2.0, 0.3, 2.5):
            m.torus(0, z, 0, 1.35, 0.06, GREYM, seg=34, tube=6)
        m.lathe([(1.345, -1.75), (1.37, -1.73), (1.37, -1.3), (1.345, -1.28)], ORANGE, r=0.01, n=1, seg=34)
    with m.at(0, 2.05, -2.0):  # the visor wraps the nose
        m.sheet(lambda u, v: np.stack([np.sin((u - 0.5) * 2.5) * (1.36 - 0.52 * (1 - v) ** 1.5 * 0 - 0.0) * 1.0, 0.12 + 0.62 * v, -np.cos((u - 0.5) * 2.5) * 1.36 * (1 - 0.12 * v) + 0.12 - 0.02], -1)[:, ::-1], 14, 4, DGLASS)
    for s in (-1, 1):
        with m.at(s * 1.3, 0, 0, ry=s * math.pi / 2):
            for z in (-1.9, -0.95, 1.9):
                m.slab(circle(z, 2.35, 0.36, 18), -0.02, 0.1, GREYM, holes=[circle(z, 2.35, 0.27, 18)], b=0.03, r=0.0, n=1, bn=1)
                m.slab(circle(z, 2.35, 0.28, 18), -0.02, 0.07, WARM, b=0.0, r=0.0, n=1, bn=1)
            m.slab(capsule(0.1, 1.15, 1.25, 3.0, 0.4), 0.0, 0.08, BLUE, b=0.03, r=0.0, n=1, bn=1)
            m.slab(capsule(0.42, 2.1, 0.93, 2.72, 0.22), 0.07, 0.04, DGLASS, b=0.01, r=0.0, n=1, bn=1)
        m.box(s * 1.06 - 0.3, 0.42, -2.6, 0.6, 0.7, 5.3, DARKM, b=0.14, n=2)
        m.ball(s * 0.62, 1.5, -3.36, 0.17, Tone(0xfff0c8, "clean", 0.2, g=0.9), seg=12, rings=8)
    m.cbox(0, 3.36, 0.6, 1.1, 0.24, 2.2, GREYM, b=0.07)
    m.ball(0, 3.58, -0.7, 0.14, REDL, seg=10, rings=6)


def f20(m):
    for name, z0, long in (("", -9, 18), ("f20r1", -19, 10), ("f20r2", -31, 12)):
        with m.into(name, parent="f20") if name else contextlib.nullcontext():
            _track(m, z0, long)
    m.box(2.0, 0, -4, 2.3, 0.86, 13, CONCM, b=0.04, cut=3)
    tiles(m, 1.9, -4.08, 4.38, 9.08, 1.24, 0.86, 0.12, 0.02)
    m.box(1.9, 0.9, -4.1, 0.14, 0.1, 13.2, ORANGE, b=0.02)
    with m.at(3.7, 0.97, 4.6, k=0.72):
        ringlamp(m)
    with m.at(3.5, 0.97, 1.3, ry=-math.pi / 2, k=0.85):
        seat(m, 0, 0, 3.2)
    mosspot(m, 3.6, -2.7, 0.52, 0.97, 0.55)
    for q, z in enumerate((-0.9, -0.2)):
        m.box(3.4, 0.97, z, 0.42, 0.66 - 0.14 * q, 0.5, [BLUE, ORANGE][q], b=0.08, n=2)
    with m.into("f20train", parent="f20"):
        with m.at(0, 0.24, 0):
            _tram(m)
            for i in range(3):
                with m.at(0, 0, 4.5 + i * 4.9), m.into(f"f20w{i}", parent="f20train") if i else contextlib.nullcontext():
                    m.box(-1.1, 0.5, -2.1, 2.2, 0.5, 4.2, DARKM, b=0.1)
                    m.box(-1.18, 0.9, -2.15, 2.36, 0.16, 4.3, ORANGE, b=0.04)
                    m.rod([(0, 0.8, -2.8), (0, 0.8, -2.05)], 0.09, GREYM, seg=8)
                    if i == 0:
                        for q in range(3):
                            blocks(m, -0.95, 1.06, -1.95 + q * 1.35, 1.9, 1.4, 1.2, tone=[BLUE, WHITEP[0], BLUE][q])
                    elif i == 1:
                        for s in (-1, 1):
                            m.box(s * 1.08 - 0.06, 1.04, -2.05, 0.12, 0.95, 4.1, WHITEP[0], b=0.03)
                            m.box(-1.08, 1.04, s * 2.0 - 0.06, 2.16, 0.95, 0.12, WHITEP[0], b=0.03)
                            m.box(s * 1.08 - 0.1, 1.92, -2.1, 0.2, 0.12, 4.2, GREYM, b=0.03)
                        heap(m, 0, 1.3, 0, 2.0, 3.9, 1.0, 22, 0.36, 3)
                    else:
                        with m.at(0, 2.05, 0, rx=math.pi / 2):
                            m.lathe(None, SILVER, smooth=[(0.02, -2.0), (0.5, -1.95), (0.88, -1.7), (1.0, -1.3), (1.0, 1.3), (0.88, 1.7), (0.5, 1.95), (0.02, 2.0)], seg=28)
                            for z in (-1.2, 0, 1.2):
                                m.torus(0, z, 0, 1.01, 0.06, DARKM if z else ORANGE, seg=28, tube=6)


# ---------- 3: the right, making ----------

def f33(m):
    """A bench of white metal: a rover's wheel being mended, a tray of tools, a lamp on an arm."""
    m.box(-1.6, 1.3, -0.66, 3.2, 0.14, 1.3, WHITEP[0], b=0.05, n=2)
    m.box(-1.64, 1.27, -0.7, 3.28, 0.08, 1.38, ORANGE, b=0.03)
    for x in (-1.35, 1.35):
        for z in (-0.5, 0.48):
            m.rod([(x, 1.28, z), (x * 1.06, 0.05, z * 1.1)], 0.07, GREYM, seg=8)
            m.cyl(x * 1.06, 0, z * 1.1, 0.16, 0.07, DARKM, seg=12)
        m.rod([(x * 1.03, 0.5, -0.52), (x * 1.03, 0.5, 0.5)], 0.045, GREYM, seg=6)
    m.box(-1.36, 0.46, -0.5, 2.72, 0.07, 0.98, GREYM, b=0.02)
    blocks(m, -1.05, 0.53, -0.4, 0.95, 0.5, 0.75)
    m.cyl(0.6, 0.53, 0.05, 0.25, 0.5, GOLDF, seg=16)
    with m.at(0.55, 1.44, -0.05, rx=math.pi / 2):  # the wheel, flat on the bench
        wheel6(m, 0, 0, 0.55, 0.36, -0.2)
    m.box(-1.3, 1.44, -0.2, 0.9, 0.08, 0.6, DARKM, b=0.03)
    for q in range(4):
        m.rod([(-1.18 + q * 0.2, 1.55, -0.1), (-1.18 + q * 0.2, 1.55, 0.3)], 0.03, [SILVER, ORANGE, SILVER, BLUE][q], seg=6)
    m.rod(spline([(-1.3, 1.44, -0.5), (-1.3, 2.3, -0.5), (-0.9, 2.75, -0.35), (-0.35, 2.6, -0.1)], 5), 0.04, GREYM, seg=7)
    with m.at(-0.3, 2.55, -0.06, rx=0.3):
        m.lathe([(0.26, -0.16), (0.27, -0.14), (0.1, 0.06), (0, 0.08)], WHITEP[0], r=0.01, n=1, seg=18)
        m.cyl(0, -0.15, 0, 0.2, 0.04, WARM, seg=14)
    wheel6(m, 2.15, 0.1, 0.55, 0.36)


def f32(m):
    """A small garage: half a tunnel of white panels, its shutter up, a rover inside, tools on the wall."""
    m.box(-3.05, 0, -2.65, 6.1, 0.3, 5.3, CONCM, b=0.05)
    w, h, z0, z1 = 5.6, 5.0, -2.5, 2.3
    v = np.linspace(0, math.pi, 11)
    p = lambda a, z, k=1.0: (math.cos(a) * w / 2 * k, 0.3 + max(0.0, math.sin(a)) ** 0.8 * h * k, z)
    for i, (a, b) in enumerate(zip(v, v[1:])):
        facet(m, p(a, z1), p(a, z0), p(b, z0), p(b, z1), 3, 1, studs=False, back=W.SEAM)
        m.quad(p(b, z1, 0.97), p(b, z0, 0.97), p(a, z0, 0.97), p(a, z1, 0.97), INSIDE)
    for z, t, r in ((z1, WHITEP[0], 0.2), (z1 + 0.14, ORANGE, 0.08), (z0, WHITEP[0], 0.2), ((z0 + z1) / 2, ORANGE, 0.08)):
        m.rod([p(a, z, 1.01) for a in v], r, t, seg=8)
    back = [p(a, 0)[:2] for a in v]
    m.slab([(x * 0.98, y) for x, y in back], z0 - 0.06, 0.12, WHITEP[1], b=0.03, r=0.0, n=1, bn=1)
    for q in range(4):  # the shutter, rolled most of the way up
        y = 4.72 - q * 0.3
        half = 2.7 * math.cos(math.asin(min(0.98, ((y - 0.3) / h) ** 1.25)))
        m.box(-half, y - 0.27, z1 - 0.3, half * 2, 0.26, 0.1, GREYM, b=0.03)
    m.box(-2.0, 0.3, z0 + 0.25, 4.0, 0.95, 0.55, GREYM, b=0.06)
    for q in range(6):
        m.rod([(-1.6 + q * 0.6, 1.7, z0 + 0.2), (-1.6 + q * 0.6, 2.5, z0 + 0.2)], 0.05, [ORANGE, SILVER, BLUE, SILVER, GOLDF, DARKM][q], seg=6)
    for x in (-0.9, 0.9):
        m.box(x - 0.55, 4.4, -1.2, 1.1, 0.1, 0.3, WARM, b=0.02)
    with m.at(-0.1, 0.3, 0.35, ry=-math.pi / 2 - 0.12, k=0.62):
        W.moonbuggy(m, BLUE)
    with m.at(1.87, 4.4, -1.17):  # the vent
        m.lathe([(0.5, 0), (0.5, 0.3), (0.34, 0.5), (0.34, 1.5), (0.5, 1.66), (0.5, 1.86), (0.3, 1.86), (0.28, 1.5), (0, 1.5)], WHITEP[0], r=0.03, n=1, seg=20)
        m.torus(0, 0.95, 0, 0.35, 0.06, ORANGE, seg=20, tube=6)
    bottle(m, 3.45, 1.6, 0.3, 1.5)
    bottle(m, 3.5, 0.85, 0.26, 1.2, ORANGE)
    mcrate(m, 3.1, 0, -1.4, 1.4, 0.9, 1.2)
    wheel6(m, -3.55, 1.0, 0.62, 0.4)


def f31(m):
    """The wing: white piers, tall windows, the saw-tooth roof, two vents with orange bands."""
    with other(BRICK=PANELW, BRICKH=GREYM, STONE=WHITEP[0], WHITE=ORANGE, crate=blocks):
        U.f31(m)
    for z in (-4.06, 4.06):
        m.box(-5.0, 1.0, z - 0.34 if z > 0 else z + 0.04, 10.0, 0.5, 0.3, GOLDF, b=0.05)
        m.box(-5.24, 6.78, z * 1.04 - 0.08, 10.48, 0.16, 0.16, ORANGE, b=0.04)
    for i in range(3):  # bright ridges on the saw-teeth
        x = -4.8 + i * 3.2
        m.rod([(x + 3.08, 9.04, -3.9), (x + 3.08, 9.04, 3.9)], 0.13, ORANGE, seg=8)
        for z in (-3.86, 3.86):
            m.rod([(x, 7.1, z), (x + 3.08, 9.04, z)], 0.1, WHITEP[0], seg=7)


def f30(m):
    U.f30(m)


# ---------- 4: the roof ----------

def f43(m):
    U.f43(m)
    m.rod([(0, 2.5, 0), (1.6, 2.44, 0)], 0.03, GREYM, seg=6)  # (nothing blows here: a wire holds the flag out)


def f42(m):
    U.f42(m)


def f41(m):
    U.f41(m)


def f40(m):
    """A small ship that circles: a white hull, a gold belly, four engines on stubs, two searchlights. Its clamp stays on the roof."""
    m.cyl(0, 0, 0, 0.3, 0.2, DARKM, b=0.04, seg=16)
    m.cyl(0, 0.2, 0, 0.1, 2.0, WHITEP[0], top=0.07, b=0.01, seg=12)
    with m.at(0, 2.3, 0, rx=math.pi / 2):
        m.rod([(math.cos(a) * 0.42, math.sin(a) * 0.42, 0) for a in np.linspace(-0.6, math.pi + 0.6, 12)], 0.09, ORANGE, seg=7)
    with m.at(0, 40, 0):
        with m.into("f40ship", parent="f40"):
            rad = lambda u: 2.05 * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 3.4, 0, 1)) * (1 - 0.16 * u) + 0.02
            def hull(u0, u1, out=0.0):
                def f(u, v):
                    q = u0 + (u1 - u0) * u
                    a = v * TAU
                    r = rad(q) + out
                    return np.stack([6.0 - q * 12.0, np.cos(a) * r, np.sin(a) * r], -1)
                return f
            m.sheet(hull(0, 1), 34, 36, WHITEP[0])
            for u0, u1, c in ((0.34, 0.44, BLUE), (0.46, 0.475, ORANGE), (0.72, 0.735, GREYM), (0.2, 0.21, GREYM)):
                m.sheet(hull(u0, u1, 0.03), 4, 36, c)
            def visor(u, v):
                q = 0.045 + 0.13 * u
                a = (v - 0.5) * 2.3
                r = rad(q) + 0.03
                return np.stack([6.0 - q * 12.0, np.cos(a) * r, np.sin(a) * r], -1)
            m.sheet(visor, 6, 16, DGLASS)
            for s in (-1, 1):
                for k in range(5):
                    x = 1.0 - k * 1.05
                    with m.at(x, 0.35, s * 0.0, ry=0 if s > 0 else math.pi):
                        r = float(rad((6.0 - x) / 12.0)) * math.cos(0.17)
                        m.slab(circle(0, 0, 0.36, 16), r - 0.06, 0.12, GREYM, holes=[circle(0, 0, 0.27, 16)], b=0.02, r=0.0, n=1, bn=1)
                        m.slab(circle(0, 0, 0.28, 16), r - 0.06, 0.09, WARM, b=0.0, r=0.0, n=1, bn=1)
            # The belly: gold tanks in a frame, two lamps looking down.
            for s in (-1, 1):
                with m.at(-0.3, -2.1, s * 0.75, rz=math.pi / 2):
                    m.lathe(None, GOLDF, smooth=[(0.02, -2.3), (0.4, -2.2), (0.62, -1.8), (0.66, -1.3), (0.66, 1.3), (0.62, 1.8), (0.4, 2.2), (0.02, 2.3)], seg=20)
            m.box(-2.6, -2.95, -1.3, 4.6, 0.3, 2.6, DARKM, b=0.1)
            for x in (-2.4, -0.3, 1.8):
                m.box(x - 0.08, -2.8, -1.4, 0.16, 1.5, 2.8, GREYM, b=0.04)
            for x in (-1.2, 1.2):
                m.cyl(x, -3.45, 0, 0.3, 0.5, GREYM, top=0.2, seg=16)
                m.cyl(x, -3.5, 0, 0.25, 0.06, WARM, seg=14, n=1)
            # Two engines on each side and one upright fin.
            for s in (-1, 1):
                for x in (-3.6, 2.2):
                    m.box(x - 0.35, -0.35, min(s * 1.5, s * 2.6), 0.7, 0.26, 1.1, WHITEP[1], b=0.08)
                    with m.at(x, 0, s * 2.75):
                        m.lathe([(0.3, -0.95), (0.5, -1.15), (0.42, -1.15), (0.3, -0.9)], DARKM, r=0.01, n=1, seg=18)
                        m.lathe([(0.3, -0.95), (0.44, -0.6), (0.46, 0.3), (0.3, 0.7), (0, 0.78)], WHITEP[0], r=0.05, seg=20)
                        m.torus(0, -0.1, 0, 0.47, 0.06, ORANGE, seg=20, tube=6)
                with m.at(-3.6, 0.95, s * 2.75):
                    with m.into(f"f40prop{int(s > 0)}", parent="f40ship"):  # (a small ring that turns: it keeps the ship steady)
                        with m.at(rz=math.pi / 2):
                            m.torus(0, 0, 0, 0.34, 0.06, GREYM, seg=18, tube=6)
                        for q in range(3):
                            a = q / 3 * TAU
                            m.rod([(0, 0, 0), (0, math.cos(a) * 0.32, math.sin(a) * 0.32)], 0.035, ORANGE, seg=5)
            m.slab([(-3.0, 1.6), (-5.3, 1.1), (-6.1, 3.5), (-5.0, 3.6)], -0.1, 0.2, ORANGE, b=0.06, r=0.2, n=3)


# ---------- 5: the grounds ----------

def bed(m, x0, z0, x1, z1, y, step=0.52, seed=0, hues=HUES, k0=0.3):
    """Rows of round plants and flowers."""
    q = np.random.default_rng(seed + 3)
    nx, nz = max(1, int((x1 - x0) / step)), max(1, int((z1 - z0) / step))
    for i in range(nx):
        for j in range(nz):
            k = k0 * (0.75 + 0.5 * q.random())
            m.ball(x0 + (i + 0.5) * (x1 - x0) / nx + (q.random() - 0.5) * 0.12, y + k * 0.45, z0 + (j + 0.5) * (z1 - z0) / nz + (q.random() - 0.5) * 0.12, k, LEAFY.but(c=hues[(i * 2 + j + int(q.integers(0, 2))) % len(hues)]), sy=0.85, seg=9, rings=6)


def f53(m):
    """One small bed of flowers under its own glass."""
    m.box(-1.65, 0, -0.55, 3.3, 0.4, 1.3, WHITEP[0], b=0.1, n=2)
    m.box(-1.67, 0.26, -0.57, 3.34, 0.1, 1.34, ORANGE, b=0.03)
    m.box(-1.5, 0.36, -0.4, 3.0, 0.07, 1.0, SOILM, b=0.02)
    bed(m, -1.45, -0.36, 1.45, 0.56, 0.42, 0.42, 1, k0=0.24)
    with m.at(1.55, 0, 0.1, ry=math.pi / 2):
        vault(m, 1.1, 3.1, 0.4, 1.0, 4, 0.2, r=0.035, purl=3)


def f52(m):
    """The fountain in a dome, four drums of moss round it."""
    m.lathe([(4.6, 0), (4.6, 0.06), (0, 0.06)], CONCM, r=0.02, n=1, seg=48)
    with m.at(0, 0.05, 0):
        props.fountain(m, 2.5)
        m.lathe([(3.55, 0), (3.55, 0.5), (3.2, 0.62), (3.14, 0.62), (3.14, 0)], WHITEP[0], r=0.05, seg=44)
        m.torus(0, 0.36, 0, 3.57, 0.07, ORANGE, seg=44, tube=6)
        glassdome(m, round_(3.3, 0, 0, 24), 0.6, 4.3, 4, 12, r=0.06, tone=WHITEP[0], power=0.8)
        m.ball(0, 4.95, 0, 0.16, ORANGE, seg=10, rings=6)
    for i in range(4):
        a = i / 4 * TAU + 0.78
        mosspot(m, math.cos(a) * 4.05, math.sin(a) * 4.05, 0.42, 0.06, 0.5, seed=i)


def f51(m):
    """A garden in one long dome: four beds, a path, trees, two benches."""
    P = plan(12.6, 10.4, 4.2, 5, 0, 0.1)
    with m.at(0, 0, 0, rx=-math.pi / 2):
        m.slab([(x, -z) for x, z in P], 0, 0.06, FLOORM, b=0.02, r=0.0, n=1, bn=1)
    n = len(P)
    for i in range(n):  # a low wall, open at the front
        a, b = P[i], P[(i + 1) % n]
        if (a[1] + b[1]) / 2 > 5.2:
            for x0, x1 in ((a[0], -1.1), (1.1, b[0])):
                m.box(x0, 0, 5.12, x1 - x0, 0.7, 0.36, WHITEP[0], b=0.06)
            continue
        facet(m, (a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], 0.7, b[1]), (a[0], 0.7, a[1]), max(1, round(math.dist(a, b) / 2)), 1, studs=False)
        facet(m, (b[0] * 0.97, 0, b[1] * 0.97), (a[0] * 0.97, 0, a[1] * 0.97), (a[0] * 0.97, 0.7, a[1] * 0.97), (b[0] * 0.97, 0.7, b[1] * 0.97), 1, 1, studs=False, tone=WHITEP[3])
    rim = [(p[0], 0.72, p[1]) for p in P]
    k = next(i for i in range(n) if (P[i][1] + P[(i + 1) % n][1]) / 2 > 5.2)
    m.rod([(1.1, 0.72, 5.3), *[rim[(k + 1 + i) % n] for i in range(n)], (-1.1, 0.72, 5.3)], 0.13, ORANGE, seg=7)
    glassdome(m, P, 0.75, 5.2, 4, 10, r=0.085, tone=WHITEP[0], power=0.75)
    for ix, x in enumerate((-5.3, 1.2)):
        for iz, z in enumerate((-4.0, 1.2)):
            m.box(x, 0.05, z, 4.1, 0.42, 3.0, WHITEP[0], b=0.09, n=2)
            m.box(x - 0.02, 0.28, z - 0.02, 4.14, 0.08, 3.04, GREYM, b=0.02)
            m.box(x + 0.12, 0.44, z + 0.12, 3.86, 0.07, 2.76, SOILM, b=0.02)
            bed(m, x + 0.2, z + 0.2, x + 3.9, z + 2.8, 0.5, 0.56, ix * 2 + iz, [[0xe8577a, 0x4f9a3c, 0xffd0dc], [0xffc93c, 0x7fc04a, 0xfdf7ee], [0x9a6cff, 0x4f9a3c, 0xffd0dc], [0xe8577a, 0xffc93c, 0x3f8a44]][ix * 2 + iz], 0.32)
            with m.at(x + (1.3 if ix == 0 else 2.8), 0.5, z + 1.5):
                tree_(m, 0, 0, 0, 3.3, 1.1, [W_PINK, (0x2f7a34, 0x5fb044, 0xaee060)][(ix + iz) % 2], ix * 2 + iz)
    for s in (-1, 1):
        with m.at(s * 1.0, 0.05, -2.6, ry=-s * math.pi / 2, k=0.5):
            seat(m, 0, 0, 3.0)
    m.cyl(0, 0.05, -0.05, 0.9, 0.5, WHITEP[0], seg=24)
    m.ball(0, 1.15, -0.05, 0.62, SILVER, seg=18, rings=12)


def f50(m):
    """White horns lean over the way in, trees in glass, two long beds of flowers under barrels of glass."""
    tiles(m, -2.7, -4.6, 2.7, 6.6, 1.35, 0.0, 0.06, 0.03)
    for s in (-1, 1):
        pts = spline([(s * 4.3, 0.2, 5), (s * 4.6, 2.4, 5), (s * 3.9, 4.5, 5), (s * 2.4, 5.9, 5)], 7)
        m.cbox(s * 4.3, 0, 5, 2.1, 0.45, 2.1, GREYM, b=0.08)
        m.cbox(s * 4.3, 0.45, 5, 1.55, 0.28, 1.55, ORANGE, b=0.06)
        m.rod(pts, 0.56, WHITEP[0], seg=14, scale=list(np.linspace(1.0, 0.42, len(pts))))
        for q in (0.22, 0.48, 0.74):
            i = int(q * (len(pts) - 1))
            p, d = np.array(pts[i]), np.array(pts[i + 1]) - np.array(pts[i])
            d = d / np.linalg.norm(d) * 0.1
            m.rod([p - d, p + d], 0.58 * (1 - 0.58 * q) + 0.05, GOLDF, seg=14)
        m.ball(s * 2.25, 5.95, 5, 0.32, AMBER, seg=12, rings=8)
        x0 = 5.2 if s > 0 else -9.6
        m.box(x0, 0, -4.4, 4.4, 0.44, 7.6, WHITEP[0], b=0.1, n=2, cut=2)
        m.box(x0 - 0.03, 0.26, -4.43, 4.46, 0.09, 7.66, ORANGE, b=0.03)
        m.box(x0 + 0.2, 0.4, -4.2, 4.0, 0.08, 7.2, SOILM, b=0.02)
        cs = [0xe8577a, 0xfdf7ee, 0xffc93c] if s > 0 else [0x9a6cff, 0xfdf7ee, 0xffc93c]
        for i in range(7):
            for k in range(12):
                c = cs[0] if i in (0, 6) or k in (0, 11) else cs[2] if abs(i - 3) + abs(k - 5.5) < 2.2 else cs[1]
                x, z = x0 + 0.62 + i * 0.53, -3.75 + k * 0.6
                m.ball(x, 0.56, z, 0.27, LEAFY.but(c=[0x4f9a3c, 0x3f8a44][(i + k) % 2]), sy=0.8, seg=7, rings=4)
                m.ball(x, 0.8, z, 0.17, LEAFY.but(c=c), sy=0.7, seg=7, rings=5)
        with m.at(x0 + 2.2, 0, 3.05):
            vault(m, 4.1, 7.3, 0.44, 2.9, 5, 0.5, r=0.075, purl=5)
        for i in range(3):
            podtree(m, s * 3.6, -4 + i * 3.4, 0.78, 3.3, 0, W_PINK if (i + (s > 0)) % 2 else (0x2f7a34, 0x5fb044, 0xaee060), i + s)


ALL = [f13, f12, f11, f10, f23, f22, f21, f20, f33, f32, f31, f30, f43, f42, f41, f40, f53, f52, f51, f50]


def upgrades(m):
    m.tiny = 0.1
    marks = {}
    for i, fn in enumerate(ALL):
        m.marks = {}
        m.lights.clear()
        with m.at((i % 5) * 80, 0, (i // 5) * 80):
            with m.into(fn.__name__):
                fn(m)
        marks.update({fn.__name__ + k: v for k, v in m.marks.items()})
    m.marks = marks
    m.lights.clear()


# ---------- The four buggies on the mansion's pad ----------

def buggy(m, i, paint, second, kind):
    """One buggy, nose to +x, seven long: woven wheels on long arms, a low hull, a canopy, a gate on each side that lifts."""
    name = f"car{i}"
    with m.into(name):
        six = kind == 2
        xs = (-2.5, 0.0, 2.5) if six else (-2.35, 2.35)
        r = 0.86 if not six else 0.78
        for x in xs:
            for s in (-1, 1):
                wheel6(m, x, s * 1.42, r, 0.66)
                m.rod([(x * 0.86, 0.95, s * 0.5), (x, r, s * 1.05)], 0.1, SILVER, seg=8)
                m.rod([(x * 0.8, 1.35, s * 0.55), (x * 0.97, r + 0.12, s * 1.02)], 0.075, [ORANGE, DARKM, GOLDF, BLUE][i], seg=8)
                with m.at(x, r, s * 1.42, rx=math.pi / 2):  # a mudguard over each wheel
                    a = np.linspace(math.pi * 0.14, math.pi * 0.86, 9)
                    for a0, a1 in zip(a, a[1:]):
                        q = lambda v, z: (math.cos(v) * (r + 0.16), z, -math.sin(v) * (r + 0.16))
                        m.quad(q(a0, 0.4), q(a1, 0.4), q(a1, -0.4), q(a0, -0.4), paint, under=DARKM)
        m.box(-3.0, 0.62, -0.95, 6.0, 0.36, 1.9, DARKM, b=0.12, n=2)
        nose = {0: [(-3.0, 0.9), (3.15, 0.9), (3.3, 1.15), (2.9, 1.42), (1.1, 1.62), (-3.0, 1.55)], 1: [(-3.1, 0.9), (3.5, 0.85), (3.6, 1.0), (1.3, 1.6), (-2.9, 1.75), (-3.2, 1.3)],
                2: [(-3.2, 0.9), (3.1, 0.9), (3.3, 1.3), (3.0, 1.75), (1.4, 1.85), (-3.2, 1.8)], 3: [(-3.3, 0.9), (3.4, 0.85), (3.55, 1.0), (2.2, 1.38), (0.9, 1.55), (-2.4, 1.6), (-3.5, 1.75)]}[kind]
        m.slab(nose, -0.92, 1.84, paint, b=0.16, r=0.2, n=3, bn=2)
        m.slab([(x * 1.004, y + 0.02) for x, y in nose], -0.2, 0.4, second, b=0.03, r=0.2, n=3, bn=1)
        # Behind the seats: bottles, a radio dish, a box.
        for s in (-1, 1):
            with m.at(-2.35, 1.95, s * 0.46, rz=math.pi / 2):
                m.lathe([(0.1, -0.62), (0.26, -0.5), (0.26, 0.4), (0.1, 0.56), (0, 0.56)], GOLDF if kind != 2 else SILVER, r=0.05, seg=16)
        m.rod([(-2.9, 1.6, -0.7), (-2.9, 3.3, -0.7)], 0.03, GREYM, seg=5)
        m.ball(-2.9, 3.35, -0.7, 0.09, REDL, seg=8, rings=5)
        for s in (-1, 1):
            m.ball(3.2 if kind != 1 else 3.3, 1.2 if kind in (0, 2) else 1.06, s * 0.6, 0.18, Tone(0xf4f8ff, "clean", 0.1, g=0.75), seg=12, rings=8)
            m.box(-3.3 if kind != 3 else -3.5, 1.28, s * 0.62 - 0.2, 0.12, 0.16, 0.4, Tone(0xe0241c, "clean", 0.15, g=0.7), b=0.03)
        # The seats and the cage, or a canopy of glass.
        for s in (-1, 1):
            m.box(-1.0, 1.5, s * 0.46 - 0.32, 0.85, 0.24, 0.64, second, b=0.08, n=2)
            with m.at(-1.0, 1.6, s * 0.46, rz=0.2):
                m.box(-0.14, 0, -0.32, 0.24, 1.0, 0.64, second, b=0.09, n=2)
        m.rod([(0.5, 1.5, 0.45), (0.15, 2.0, 0.45)], 0.05, DARKM, seg=6)
        with m.at(0.15, 2.0, 0.45, rz=0.6):
            m.torus(0, 0, 0, 0.2, 0.04, DARKM, seg=16, tube=5)
        if kind in (0, 2):
            T = 2.95 if kind == 0 else 3.15
            for s in (-1, 1):
                m.rod(spline([(1.25, 1.5, s * 0.86), (0.75, T - 0.25, s * 0.8), (0.3, T, s * 0.76), (-1.2, T, s * 0.76), (-1.7, T - 0.4, s * 0.8), (-2.0, 1.6, s * 0.86)], 5), 0.075, WHITEP[0], seg=8)
                m.rod([(-0.5, T, s * 0.76), (-1.75, 1.65, s * 0.84)], 0.05, WHITEP[0], seg=6)
            for x in (0.3, -1.2):
                m.rod([(x, T, -0.76), (x, T, 0.76)], 0.075, WHITEP[0], seg=8)
            m.box(-1.15, T + 0.02, -0.7, 1.4, 0.07, 1.4, paint if kind == 0 else WHITEP[0], b=0.03)
            for q in range(4):
                m.ball(0.42, T + 0.05, -0.5 + q * 0.333, 0.1, Tone(0xfff2c8, "clean", 0.2, g=0.8), seg=9, rings=6)
        else:
            T = 2.85 if kind == 1 else 2.6
            a = np.linspace(0, 1, 13)
            top = lambda u: 1.5 + (T - 1.5) * np.sin(np.clip(u, 0, 1) * math.pi) ** 0.7
            def canopy(u, v):
                x = 1.5 - 3.5 * u
                h = top(u * 0.93 + 0.035) - 1.45
                b = (v - 0.5) * math.pi
                return np.stack([x, 1.45 + np.cos(b) * h, np.sin(b) * 0.86 * np.sin(np.clip(u * 0.93 + 0.035, 0, 1) * math.pi) ** 0.35], -1)
            m.sheet(lambda u, v: canopy(u, 1 - v), 16, 14, GLASS)
            for u0 in (0.3, 0.72):
                m.rod(list(canopy(np.full(11, u0), np.linspace(0.02, 0.98, 11))), 0.06, WHITEP[0], seg=7)
            m.rod(list(canopy(np.linspace(0, 1, 13), np.full(13, 0.5)) + (0, 0.01, 0)), 0.05, paint, seg=6)
        if kind == 3:  # a wing of solar cells
            m.box(-3.5, 2.5, -1.3, 1.0, 0.08, 2.6, DGLASS, b=0.03)
            m.box(-3.55, 2.47, -1.36, 1.1, 0.06, 2.72, WHITEP[0], b=0.02)
            for s in (-1, 1):
                m.rod([(-2.9, 1.6, s * 0.7), (-3.0, 2.5, s * 0.8)], 0.06, GREYM, seg=6)
        if kind == 1:
            m.box(-2.9, 1.7, -0.3, 1.2, 0.35, 0.6, second, b=0.1, n=2)
        if kind == 2:
            m.box(-3.1, 1.76, -0.85, 1.0, 0.5, 1.7, GREYM, b=0.07)
            m.rod([(3.2, 1.0, -0.8), (3.55, 1.0, -0.8), (3.55, 1.0, 0.8), (3.2, 1.0, 0.8)], 0.09, WHITEP[0], seg=7)
        # The gates.
        for nm, s in (("l", 1), ("r", -1)):
            hinge = (0.95, 1.2, s * 0.95)
            with m.into(f"{name}door{nm}", pivot=hinge, parent=name):
                m.slab([(0.95, 1.0), (0.95, 1.6), (0.5, 1.95), (-0.95, 1.95), (-1.05, 1.0)], s * 0.98 - 0.05, 0.1, paint, holes=[[(0.6, 1.55), (0.38, 1.8), (-0.75, 1.8), (-0.8, 1.55)][::-1]], b=0.03, r=0.06, n=2, bn=1)
                m.box(-0.8, 1.2, s * 1.0 - 0.06, 1.5, 0.12, 0.12, second, b=0.03)
        with m.into(f"{name}flash", parent=name):
            for s in (-1, 1):
                m.ball(3.34 if kind != 1 else 3.44, 1.2 if kind in (0, 2) else 1.06, s * 0.6, 0.2, Tone(0xffffff, "clean", 0.2, g=1.0), seg=10, rings=7)
                m.box(-3.38 if kind != 3 else -3.58, 1.26, s * 0.62 - 0.22, 0.1, 0.2, 0.44, Tone(0xff4030, "clean", 0.2, g=1.0), b=0.03)


def cars(m):
    buggy(m, 0, Tone(0xc8281e, "clean", 0.3), WHITEP[0], 0)
    buggy(m, 1, Tone(0xf07a24, "clean", 0.3), DARKM, 1)
    buggy(m, 2, Tone(0x3a4049, "clean", 0.35), GOLDF, 2)
    buggy(m, 3, WHITEP[0], BLUE, 3)
    W.dusty(m, 1.5, 0.6, tuple(f"car{i}" for i in range(4)))


MORE = {"upgrades": (upgrades, 91), "supercars": (cars, 31)}
