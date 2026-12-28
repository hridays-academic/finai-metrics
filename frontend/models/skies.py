"""
The sky islands (phase 41): round-headed trees and pink ones, kites, windwheels, small floating islands, airships, birds.
blender -b -P models/skies.py -- <raw out> [draft] [only=puffpink,airship]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place  # noqa: E402
from skies_town import *  # noqa: E402,F401,F403
from skies_town import BLOCKS, CANV, GOLD, HATC, LIMEW, NEAR, PALEB, ROCKS, WALNUT, airship_, islet  # noqa: E402
from flora import rush  # noqa: E402

BARKS = Tone(0x8a6a50, "bark", 0.95)


def puff(s, hue, H=5.2):
    """A slim bent trunk with two or three round clouds of leaves, one above another."""
    s.rod([(0, 0, 0), (0.35, H * 0.35, 0), (-0.15, H * 0.65, 0.05), (0.1, H * 0.95, 0)], 0.2, BARKS, seg=(9, 5, 4)[s.q], scale=[1.3, 0.95, 0.75, 0.4])
    s.rod([(0.25, H * 0.42, 0), (1.0, H * 0.58, 0.2)], 0.11, BARKS, seg=(6, 4, 3)[s.q])
    crown(s.m, s.q, [((0.1, H, 0), 1.35), ((1.15, H * 0.66, 0.2), 0.85), ((-0.75, H * 0.72, -0.1), 0.8)], hue, 0.25, (3.0, 3.4, 1.2)[s.q], 0.82)
    s.lay(3.8, 3.0, H + 1.2)


def pufftree(s):
    puff(s, (0x3f8a44, 0x74b84a, 0xc0e07c))


def puffpink(s):
    puff(s, (0xd86a92, 0xf59ab8, 0xffdce6), 4.6)


def puffgold(s):
    puff(s, (0xc8881c, 0xf0b83a, 0xfae08a), 4.9)


def cloudbush(s):
    """A low round bush with white flowers."""
    s.cyl(0, 0, 0, 0.14, 0.35, BARKS, seg=5, n=0)
    crown(s.m, s.q, [((0, 0.42, 0), 0.66), ((0.55, 0.32, 0.15), 0.42)], (0x3f8a44, 0x6fb04a, 0xb0d870), 0.19, (3.2, 2.8, 1.0)[s.q], 0.8)
    for i in range((22, 10, 0)[s.q]):
        u, a = 0.95 - 0.9 * i / (22, 10, 1)[s.q], i * 2.4
        q = math.sqrt(1 - u * u)
        s.ball(math.cos(a) * q * 0.7, 0.42 + u * 0.56, math.sin(a) * q * 0.7, 0.075, Tone(0xffffff, "clean", 0.7), seg=5, rings=3)
    s.lay(1.9, 1.5, 1.0)


def skygrass(s):
    """Tall feather grass that leans with the wind."""
    rush(s, 44, 0.5, 1.3, (0.12, 0.3, 0.08), (0.5, 0.62, 0.22), 0.5, 7, 0.45)
    s.lay(1.6, 1.6, 1.3)


def windwheel(s):
    """A child's windmill as tall as a man, four petals of canvas."""
    s.rod([(0, 0, 0), (0, 2.6, 0)], 0.07, WALNUT, seg=(7, 4, 3)[s.q])
    for i in range(6):
        with s.at(0, 2.6, 0.12, rz=i / 6 * TAU):
            f = lambda u, v: np.stack([0.55 * u * v ** 0.5, 0.12 + 0.75 * v, 0.24 * np.sin(u * math.pi * 0.9)], -1)
            t = Tone([0xf0735a, 0xfdf4e0, 0x3f7fd0][i % 3], "canvas", 0.9)
            s.sheet(f, (4, 2, 1)[s.q], 2, t)
            s.sheet(lambda u, v: f(1 - u, v), (4, 2, 1)[s.q], 2, t)
    s.ball(0, 2.6, 0.2, 0.12, GOLD, seg=6, rings=4)
    s.lay(1.9, 0.6, 3.6)


def skylamp(s):
    """The islands' lamp: a white stem, a glowing moon of glass in a gold ring."""
    s.lathe([(0.3, 0), (0.24, 0.2), (0.1, 0.5), (0.07, 2.9)], LIMEW, r=0.02, n=1, seg=(12, 7, 5)[s.q])
    with s.at(0, 3.35, 0, rx=math.pi / 2):
        s.torus(0, 0, 0, 0.42, 0.055, GOLD, seg=(20, 11, 7)[s.q], tube=(5, 4, 3)[s.q])
    s.ball(0, 3.35, 0, 0.29, Tone(0xffe2a4, "clean", 0.3, g=1.0), seg=(11, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    s.lay(1.0, 0.7, 3.9)


def swing(s):
    """A bench hung in a round frame."""
    with s.at(0, 1.35, 0, rx=math.pi / 2):
        s.torus(0, 0, 0, 1.35, 0.09, LIMEW, seg=(28, 14, 9)[s.q], tube=(6, 4, 3)[s.q])
    for x in (-0.9, 0.9):
        s.box(x - 0.1, 0, -0.55, 0.2, 0.14, 1.1, WALNUT, b=0.03, n=n_(s))
    s.box(-0.85, 0.62, -0.3, 1.7, 0.1, 0.6, PALEB, b=0.03, n=n_(s))
    s.box(-0.85, 0.72, -0.34, 1.7, 0.5, 0.07, Tone(0xf0735a, "canvas", 0.9), b=0.02, n=n_(s))
    for x in (-0.75, 0.75):
        s.rod([(x, 0.7, 0), (x * 0.85, 2.42, 0)], 0.03, ROPE, seg=3)
    s.lay(2.9, 1.1, 2.8)


def whiterail(s):
    """Four metres of white rail with round tops."""
    for x in (-1.9, -0.63, 0.63, 1.9):
        s.cyl(x, 0, 0, 0.075, 0.95, LIMEW, seg=(8, 5, 4)[s.q], n=0)
        s.ball(x, 1.0, 0, 0.12, GOLD, seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    for y in (0.4, 0.75):
        s.rod([(-2, y, 0), (2, y, 0)], 0.035, WALNUT, seg=(5, 3, 3)[s.q])
    s.lay(4, 0.3, 1.15)


def kitepole(s):
    """A pole with three kites on strings, all one way."""
    s.rod([(0, 0, 0), (0.1, 3.4, 0)], 0.09, WALNUT, seg=(7, 4, 3)[s.q])
    for i, (x, y, z, c) in enumerate(((2.2, 5.6, 0.4, 0xf0735a), (3.1, 4.6, -0.3, 0xf2bf4a), (1.6, 6.8, -0.2, 0x3f7fd0))):
        s.rod([(0.1, 3.3, 0), (x, y, z)], 0.02, ROPE, seg=3)
        with s.at(x, y, z, rz=-0.6, rx=0.3):
            t = Tone(c, "canvas", 0.9)
            s.quad((0, -0.9, 0), (0.6, 0.15, 0), (0, 0.7, 0), (-0.6, 0.15, 0), t, under=t)
            s.rod([(0, -0.9, 0), (0.25, -1.4, 0.1), (0, -1.9, 0), (0.3, -2.4, 0.1)], 0.04, CANV, seg=3)
    s.lay(4.4, 1.6, 7.6)


def baskets(s):
    """Balloon baskets, coils of rope, a barrel."""
    for x, z, w, h in ((-0.6, 0, 1.0, 0.75), (0.55, 0.15, 0.75, 0.55)):
        s.cbox(x, 0, z, w, h, w * 0.85, Tone(0xc09a62, "weave", 0.95), b=0.07, n=n_(s))
        s.cbox(x, h, z, w + 0.08, 0.08, w * 0.85 + 0.08, WALNUT, b=0.03, n=n_(s))
    for i in range(3):
        s.torus(1.35, 0.08 + i * 0.13, -0.1, 0.32, 0.07, ROPE, seg=(12, 8, 5)[s.q], tube=4)
    s.lay(2.8, 1.2, 0.9)


def ropespan(s):
    """The way over the gap to the town: 22 across, two white posts at each end, boards on ropes, pennants (along z)."""
    L, k = 22.0, (44, 24, 11)[s.q]
    y = lambda q: 0.35 - 0.6 * math.sin(q * math.pi)
    for i in range(k):
        q = (i + 0.5) / k
        s.box(-1.15, y(q) - 0.1, -L / 2 + q * L - L / k * 0.43, 2.3, 0.11, L / k * 0.86, PALEB, n=0)
    for x in (-1.2, 1.2):
        s.rod([(x, y(q) - 0.05, -L / 2 + q * L) for q in np.linspace(0, 1, (14, 8, 5)[s.q])], 0.07, ROPE, seg=(5, 4, 3)[s.q])
        s.rod([(x, 2.9 - 1.75 * math.sin(q * math.pi), -L / 2 + q * L) for q in np.linspace(0, 1, (16, 9, 5)[s.q])], 0.06, ROPE, seg=(5, 4, 3)[s.q])
        for i in range((22, 11, 0)[s.q]):
            q = (i + 0.5) / (22, 11, 1)[s.q]
            s.rod([(x, y(q), -L / 2 + q * L), (x, 2.9 - 1.75 * math.sin(q * math.pi), -L / 2 + q * L)], 0.022, ROPE, seg=3)
        for z in (-L / 2, L / 2):
            s.cyl(x * 1.15, -0.6, z, 0.3, 3.7, LIMEW, top=0.22, seg=(12, 7, 5)[s.q], n=0)
            s.cyl(x * 1.15, 3.1, z, 0.42, 0.75, HAT, top=0.02, seg=(12, 7, 5)[s.q], n=0)
            s.ball(x * 1.15, 3.9, z, 0.1, GOLD, seg=6, rings=4)
    for z in (-L / 2, L / 2):
        s.box(-1.7, -0.8, z - 1.0, 3.4, 1.0, 2.0, ROCKS, b=0.06, n=n_(s))
        s.rod([(-1.3, 2.75, z), (1.3, 2.75, z)], 0.07, WALNUT, seg=(6, 4, 3)[s.q])
    s.lay(3.6, 24, 4)


def isleS(s):
    """A small floating island: two trees and a bush."""
    islet(s, 6.5, 7.5, 2.0)
    for x, z, h, c in ((-1.4, 0.5, 4.4, (0x3f8a44, 0x74b84a, 0xc0e07c)), (2.0, -0.8, 3.4, (0xd86a92, 0xf59ab8, 0xffdce6))):
        s.rod([(x, 0.4, z), (x + 0.3, h * 0.5, z), (x, h, z)], 0.2, BARKS, seg=(7, 4, 3)[s.q], scale=[1.3, 0.9, 0.5])
        crown(s.m, max(1, s.q), [((x, h + 0.5, z), 1.7), ((x + 1.0, h - 0.4, z + 0.3), 1.0)], c, 0.3, (1.2, 1.2, 0.9)[s.q], 0.8)
    s.lay(14, 14, 14)


def isleM(s):
    """A larger one, with a house on it, a rope down, trees."""
    islet(s, 12, 12, 4.4)
    with s.at(1.5, 0.45, 1.0):
        s.cyl(0, 0, 0, 2.2, 4.2, LIMEW, seg=(22, 12, 8)[s.q], n=0)
        s.m.slab(shape(0, 0.05, 1.3, 2.4, "round", s.q), 2.0, 0.3, BLUEW, b=0, r=0.0, n=1, bn=1)
        for a in (-0.9, 0.9, 2.2):
            with s.at(math.sin(a) * 2.18, 1.9, math.cos(a) * 2.18, ry=a):
                s.pane(0, 0, 0.8, 1.2, 0.04, "room")
        hat(s, 2.9, 4.2, 4.6, HATS[0])
    for i in range(7):
        a, q = i * 2.4 + 2, 4.5 + 4.4 * ((i * 0.618) % 1)
        x, z, h = math.sin(a) * q, math.cos(a) * q, 3.6 + 1.4 * (i % 3) / 2
        if math.hypot(x - 1.5, z - 1) < 4:
            continue
        s.rod([(x, 0.4, z), (x + 0.2, h, z)], 0.2, BARKS, seg=(6, 4, 3)[s.q], scale=[1.2, 0.6])
        crown(s.m, max(1, s.q), [((x + 0.2, h + 0.6, z), 1.8)], ((0x3f8a44, 0x74b84a, 0xc0e07c), (0xd86a92, 0xf59ab8, 0xffdce6), (0x3f8a44, 0x74b84a, 0xc0e07c))[i % 3], 0.3, (1.2, 1.2, 0.9)[s.q], 0.8)
    s.lay(26, 26, 20)


def airship(s):
    """An airship crossing the sky, the copy's colour with cream lines; nose to +x, y 0 the bag's middle."""
    airship_(s, 20, 3.6, PAINT.but(layer="canvas"), CANV)
    s.box(-3.4, -5.6, -1.1, 6.8, 1.7, 2.2, WALNUT, b=0.2, n=n_(s))
    s.box(-3.0, -5.1, -1.14, 6.0, 0.7, 2.28, Tone(0xffe2a4, "clean", 0.2, g=0.5), n=0)
    for x in (-2.7, 2.7):
        for z in (-0.8, 0.8):
            s.rod([(x, -3.9, z), (x * 1.4, -2.4, z * 2.0)], 0.07, WALNUT, seg=3)
    for z in (-1.7, 1.7):
        s.rod([(-2.9, -4.7, z * 0.6), (-2.9, -4.7, z)], 0.09, GOLD, seg=4)
        for q in range(3):
            with s.at(-3.1, -4.7, z, rx=q / 3 * TAU):
                s.box(-0.05, 0, -0.14, 0.1, 0.9, 0.28, GOLD, n=0)
    s.lay(21, 8, 10)


def skybirds(s):
    """Nine white birds in a line that bends, wings up; heading +x."""
    for i in range(9):
        k = abs(i - 4)
        x, z, y = -k * 1.5, (i - 4) * 1.4, 0.25 * math.sin(i * 1.7)
        for sg in (-1, 1):
            t = Tone(0xffffff, "clean", 0.7)
            s.quad((x + 0.25, y, z), (x - 0.25, y, z), (x - 0.35, y + 0.42, z + sg * 0.85), (x + 0.05, y + 0.42, z + sg * 0.85), t, under=t)
        s.rod([(x + 0.5, y, z), (x - 0.4, y, z)], 0.09, Tone(0xffffff, "clean", 0.7), seg=(5, 3, 3)[s.q], scale=[0.4, 1])
    s.lay(8, 13, 1)


THINGS = {f.__name__: (f, True) for f in (*NEAR, pufftree, puffpink, puffgold, cloudbush, skygrass, windwheel, skylamp, swing, whiterail, kitepole, baskets, ropespan, isleS, isleM, airship, skybirds)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("skies", THINGS)
