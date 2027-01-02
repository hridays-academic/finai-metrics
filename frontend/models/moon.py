"""
The moon base (phase 41): rovers, pods on a rail, trees under glass, craters, rocks, a rocket on its pad.
blender -b -P models/moon.py -- <raw out> [draft] [only=rover,podtree]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
from moon_town import *  # noqa: E402,F401,F403
from moon_town import BLOCKS, NEAR, geodesic, leaves_in, port, roverbody  # noqa: E402
from arch import LEAFY  # noqa: E402


def rover(s):
    """A rover driving, nose to +x, in the copy's colour."""
    roverbody(s, PCLEANW)
    s.lay(4.2, 2.6, 3.4)


def podtree(s):
    """A real tree under its own glass bubble, on a white drum of soil."""
    s.cyl(0, 0, 0, 1.75, 0.7, PANEL, seg=(22, 12, 8)[s.q], n=n_(s))
    if s.q < 2:
        s.torus(0, 0.62, 0, 1.78, 0.1, ORANGE, seg=22 if s.q == 0 else 12, tube=5)
    s.cyl(0, 0.68, 0, 1.6, 0.1, Tone(0x6b4a34, "gravel", 0.95), seg=(18, 10, 7)[s.q], n=0)
    top = stem(s.m, s.q, 1.9, 0.15, Tone(0x7a5638, "bark", 0.9), (0.1, 0), 1.5)
    ends = [((0.1, 2.75, 0), 0.8), ((0.55, 2.35, 0.3), 0.5), ((-0.45, 2.3, 0.3), 0.55), ((0.05, 2.3, -0.5), 0.55)]
    crown(s.m, s.q, ends[: (4, 4, 1)[s.q]], (0x2f7a34, 0x5fb044, 0xaee060), 0.3, 1.1)
    geodesic(s, 1.68, 0.75, 1.75, 9, t=0.05, rows=4)
    s.lay(3.6, 3.6, 3.8)


def growbed(s):
    """A low planter under a rib or two of glass: salad, on the moon."""
    s.box(-0.95, 0, -0.55, 1.9, 0.42, 1.1, PANEL, b=0.08, n=n_(s))
    for i in range((8, 5, 3)[s.q]):
        s.ball(-0.72 + 1.44 * i / ((8, 5, 3)[s.q] - 1), 0.52, 0.2 * (-1) ** i, 0.24, LEAFY.but(c=[0x7fd04a, 0x4f9a3c, 0xe8577a, 0xa8e060][i % 4]), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    if s.q < 2:
        a = np.linspace(0, math.pi, 8 if s.q == 0 else 5)
        for x in (-0.85, 0, 0.85):
            s.rod([(x, 0.4 + math.sin(v) * 0.62, math.cos(v) * 0.5) for v in a], 0.03, RIB, seg=4)
    s.lay(1.9, 1.1, 1.0)


def barrier(s):
    """A low line of lamps along an edge, four long."""
    for x in (-1.5, 0.5):
        s.cyl(x, 0, 0, 0.13, 0.55, PANEL, seg=(9, 6, 4)[s.q], n=n_(s))
        s.cyl(x, 0.55, 0, 0.14, 0.14, GLOWB, seg=(9, 6, 4)[s.q], n=0)
    s.box(-2.0, 0.24, -0.035, 4.0, 0.07, 0.07, ORANGE, n=0)
    s.lay(4.0, 0.3, 0.7)


def lightmast(s):
    """A tall lamp for a place without air: a ring of light on a bent arm."""
    s.cyl(0, 0, 0, 0.3, 0.3, STRUT, seg=(10, 6, 4)[s.q], n=n_(s))
    s.rod([(0, 0.2, 0), (0, 5.2, 0), (0.25, 6.0, 0.1), (0.9, 6.3, 0.2)], 0.09, PANEL, seg=(7, 4, 3)[s.q])
    s.torus(1.1, 6.2, 0.2, 0.5, 0.1, GLOWB, seg=(18, 10, 6)[s.q], tube=(5, 4, 3)[s.q])
    s.lay(1.6, 1.0, 6.4)


def crater(s):
    """A small crater: a raised lip, a shadowed bowl (all of it above the ground)."""
    k = (30, 16, 9)[s.q]
    w = lambda y, a: 0.16 * np.sin(a * 3 + 1) + 0.1 * np.sin(a * 7)
    v = np.array([4.6, 4.0, 3.3, 2.9, 2.3, 1.4, 0.001])
    h = np.array([-0.06, 0.18, 0.72, 0.68, 0.3, 0.1, 0.05])
    s.lathe(None, DUST, smooth=np.stack([v, h], 1), seg=k, bump=w if s.q < 2 else None)
    s.cyl(0, 0.02, 0, 1.6, 0.1, DARKDUST, seg=k, n=0)
    if s.q == 0:
        for i in range(9):
            a = i * 2.4
            rock(s, math.sin(a) * (3.6 + 0.8 * (i % 3)), 0.1, math.cos(a) * (3.6 + 0.8 * (i % 3)), 0.16 + 0.14 * (i % 3), 0.7, DUST, (0x6a6d78, 0x9a9da8, 0xc4c6ce))
    s.lay(9.2, 9.2, 0.8)


def moonrock(s):
    for x, y, z, r in ((0, 0.4, 0, 0.95), (1.1, 0.2, 0.4, 0.5), (-0.7, 0.15, 0.8, 0.36)):
        rock(s, x, y, z, r, 0.78, DUST, (0x5c5f6a, 0x90939e, 0xc0c2ca))
    s.lay(3.0, 2.4, 1.3)


def railspan(s):
    """Twelve metres of the pod's rail on one tall white leg, y 0 the ground; the rail's top at 7."""
    s.box(-6.0, 6.5, -0.3, 12.0, 0.5, 0.6, PANEL, n=0)
    s.box(-6.0, 6.62, -0.36, 12.0, 0.14, 0.72, ORANGE, n=0)
    s.lathe([(1.0, 0), (0.42, 1.0), (0.34, 5.4), (0.8, 6.5)], PANEL, r=0.05, n=1 if s.q == 0 else 0, seg=(12, 7, 5)[s.q])
    s.lay(12, 2, 7.2)


def pod(s):
    """A glass-nosed pod that hangs over the rail, along x; y 0 the rail's top."""
    with s.at(0, 1.3, 0):
        barrel(s, -2.6, 2.6, 1.15, 0, PANEL, TEAL, 0.8)
        for z in (0, math.pi):
            with s.at(0, 0, 0, ry=z):
                for i in range(4):
                    port(s, -1.8 + i * 1.2, 0.15, 0.4, 1.12)
    for z in (-0.42, 0.42):
        s.box(-1.8, -0.4, z - 0.08, 3.6, 0.7, 0.16, STRUT, n=0)
    for x in (-1, 1):
        s.ball(x * 3.15, 1.35, 0, 0.42, LAMPG if x > 0 else Tone(0xff5a3c, "clean", 0.3, g=1.0), sx=0.5, seg=(8, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(7.2, 2.4, 2.6)


def rocketpad(s):
    """A small rocket standing ready: a round pad, a red and white hull on three fins, a tower with an arm."""
    s.cyl(0, 0, 0, 6.6, 0.5, DARKDUST, seg=(32, 16, 10)[s.q], n=n_(s))
    s.torus(0, 0.52, 0, 5.4, 0.12, ORANGE, seg=(32, 16, 10)[s.q], tube=4)
    if s.q < 2:
        for i in range(10):
            a = i / 10 * TAU
            s.ball(math.sin(a) * 6.1, 0.6, math.cos(a) * 6.1, 0.15, GLOWB, seg=6, rings=4)
    y = np.array([2.2, 3.4, 6.0, 9.0, 12.0, 14.4, 16.2, 17.4])
    r = np.array([1.0, 1.5, 1.95, 2.0, 1.75, 1.2, 0.6, 0.02])
    s.lathe(None, PANEL, smooth=np.stack([r, y], 1)[:6], seg=(26, 14, 9)[s.q])
    s.lathe(None, ORANGE, smooth=np.stack([r, y], 1)[5:], seg=(26, 14, 9)[s.q])
    s.cyl(0, 1.3, 0, 0.8, 1.0, STRUT, top=0.5, seg=(14, 8, 6)[s.q], n=0)
    s.torus(0, 4.2, 0, 1.72, 0.16, ORANGE, seg=(26, 14, 9)[s.q], tube=4)
    for i in range(3):
        a = i / 3 * TAU + 0.5
        with s.at(0, 0, 0, ry=a):
            s.m.slab([(1.2, 3.0), (3.6, 0.5), (4.2, 0.5), (3.7, 3.6), (1.8, 6.4)], -0.16, 0.32, ORANGE, b=0.05 if s.q == 0 else 0, r=0.0, n=1, bn=1)
    for yy in (8.0, 11.0):
        with s.at(0, yy, 1.92 if yy < 9 else 1.82):
            port(s, 0, 0, 0.6, 0.04)
    for q in (-0.7, 0.7):
        for p in (-0.7, 0.7):
            s.rod([(-5.0 + q, 0.5, p), (-5.0 + q, 13.5, p)], 0.12, METAL, seg=(5, 3, 3)[s.q])
    for i in range(7 if s.q < 2 else 0):
        s.box(-5.8, 0.6 + i * 1.95, -0.8, 1.6, 0.12, 1.6, METAL, n=0)
        for z in (-0.7, 0.7):
            s.rod([(-5.7, 0.6 + i * 1.8, z), (-4.3, 2.4 + i * 1.8, z)], 0.06, STRUT, seg=3)
    s.box(-4.4, 10.4, -0.45, 2.7, 0.3, 0.9, ORANGE, b=0.04, n=n_(s))
    s.lay(13.4, 13.4, 17.4)


def gantry(s):
    """A walkway over the gully, along z: white lattice, twelve long."""
    s.box(-1.5, 0.0, -6.4, 3.0, 0.26, 12.8, METAL, b=0.03, n=n_(s))
    for x in (-1.5, 1.5):
        s.rod([(x, 1.2, -6.2), (x, 1.2, 6.2)], 0.09, ORANGE, seg=(6, 4, 3)[s.q])
        m = (12, 6, 3)[s.q]
        for i in range(m + 1):
            z = -6.2 + i * 12.4 / m
            s.rod([(x, 0.1, z), (x, 1.2, z)], 0.06, PANEL, seg=(5, 3, 3)[s.q])
            if i < m and s.q < 2:
                s.rod([(x, 0.15, z), (x, 1.2, z + 12.4 / m)], 0.04, PANEL, seg=3)
    s.lay(3.2, 12.8, 1.4)


def cratesM(s):
    """Supply boxes and a gas bottle."""
    for i, (x, y, z, k) in enumerate(((-0.6, 0, 0, 1.0), (0.55, 0, 0.1, 0.85), (-0.35, 1.0, 0, 0.75))):
        s.cbox(x, y, z, k, k, k, [PANEL, ORANGE, TEAL][i], b=0.09 if s.q < 2 else 0, n=(2, 1, 0)[s.q])
        if s.q == 0:
            s.box(x - k * 0.5 - 0.01, y + k * 0.42, z - k * 0.5 - 0.01, k + 0.02, k * 0.12, k + 0.02, STRUT, n=0)
    s.cyl(1.35, 0, -0.1, 0.26, 1.1, FOIL, seg=(12, 7, 5)[s.q], n=n_(s))
    s.lay(2.8, 1.2, 1.8)


def flagpost(s):
    """A flag that never moves: a wire holds it out."""
    s.rod([(0, 0, 0), (0, 3.4, 0)], 0.05, METAL, seg=(6, 4, 3)[s.q])
    s.rod([(0, 3.35, 0), (1.7, 3.35, 0)], 0.03, METAL, seg=(5, 3, 3)[s.q])
    f = lambda u, v: np.stack([1.65 * u, 2.3 + 1.0 * v, 0.07 * np.sin(u * 9) * (1.2 - v)], -1)
    s.sheet(f, (8, 4, 2)[s.q], 2, PCLOTH)
    s.sheet(lambda u, v: f(1 - u, v) - (0, 0, 0.02), (8, 4, 2)[s.q], 2, PCLOTH)
    s.lay(1.8, 0.4, 3.5)


def cafeM(s):
    """A table and three stools under a round shade in the copy's colour, a ring of light beneath it."""
    sg = (28, 12, 7)[s.q]
    s.cyl(0, 0, 0, 0.55, 0.12, STRUT, seg=sg, n=n_(s))
    s.cyl(0, 0.1, 0, 0.07, 3.3, PANEL, seg=max(4, sg // 3), n=0)
    s.cyl(0, 1.25, 0, 0.95, 0.1, PANEL, seg=sg, n=n_(s))
    s.m.lathe([(0.4, 3.2), (1.85, 3.12), (1.95, 3.2), (1.7, 3.36), (0.5, 3.56), (0, 3.6)], PCLEANW, r=0.04 if s.q == 0 else 0, n=1, seg=sg)
    s.m.lathe([(0, 3.14), (1.8, 3.1)], PANEL, r=0, n=1, seg=sg)
    if s.q < 2:
        s.torus(0, 3.18, 0, 1.94, 0.07, PANEL, seg=sg, tube=5)
        s.torus(0, 3.06, 0, 1.0, 0.07, GLOWB, seg=sg, tube=5)
        for i in range(3):
            a = i * 2.1 + 0.4
            x, z = math.cos(a) * 1.5, math.sin(a) * 1.5
            s.cyl(x, 0, z, 0.3, 0.72, PANEL, seg=14 if s.q == 0 else 7, n=n_(s))
            s.cyl(x, 0.7, z, 0.4, 0.12, ORANGE, seg=14 if s.q == 0 else 7, n=n_(s))
    if s.q == 0:
        for x, z, t in ((0.3, 0.2, PANEL), (-0.35, -0.1, TEAL), (-0.1, 0.45, PANEL)):
            s.cyl(x, 1.34, z, 0.1, 0.24, t, seg=12, n=1)
    s.lay(3.9, 3.9, 3.6)


def seatM(s):
    """A white bench on two drums."""
    s.box(-1.6, 0.5, -0.4, 3.2, 0.18, 0.8, PANEL, b=0.07 if s.q < 2 else 0, n=(2, 1, 0)[s.q])
    if s.q < 2:
        s.box(-1.55, 0.46, -0.43, 3.1, 0.08, 0.86, ORANGE, b=0.02, n=1 if s.q == 0 else 0)
    for x in (-1.1, 1.1):
        s.cyl(x, 0, 0, 0.26, 0.48, STRUT, seg=(16, 8, 5)[s.q], n=n_(s))
    s.lay(3.2, 0.9, 0.8)


THINGS = {f.__name__: (f, True) for f in (*NEAR, rover, podtree, growbed, barrier, lightmast, crater, moonrock, railspan, pod, rocketpad, gantry, cratesM, flagpost, cafeM, seatM)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("moon", THINGS)
