"""
The tropical island (phase 41): coconut palms, bananas, boats with an arm out on the water, turtles, hammocks.
blender -b -P models/island.py -- <raw out> [draft] [only=coco,turtle]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
import flora  # noqa: E402
from island_town import *  # noqa: E402,F401,F403
from island_town import BLOCKS, NEAR, hammock as sling, surfboards  # noqa: E402


def coco(s):
    flora.coco(s, 9.2, 2.7)


def cocolow(s):
    """A younger one, for close to your building and round the houses."""
    flora.coco(s, 5.6, 1.2, 3.1, 14)


def banana(s):
    flora.banana(s)


def hibiscus(s):
    flora.hibiscus(s)


def dunegrass(s):
    flora.rush(s, 70, 0.75, 1.0, (0.2, 0.3, 0.08), (0.6, 0.62, 0.26), 0.6, 11, 0.5)


def jettyi(s):
    """A length of boardwalk over the lagoon, eight long, y 0 its top; crooked posts."""
    deck(s, -1.2, -4.0, 1.2, 4.0, 0.0, BOARDS)
    for z in (-3.4, 0.4):
        for x in (-1.15, 1.15):
            s.rod([(x, -5, z), (x * 1.04, 0.55 + 0.25 * (z > 0), z)], 0.12, GREY, seg=(7, 4, 3)[s.q])
    if s.q < 2:
        for x in (-1.15, 1.15):
            rope(s, (x, 0.5, -3.4), (x, 0.75, 0.4), 0.18, 0.03)
    s.lay(2.6, 8, 1)


def proa(s):
    """A sailing canoe: a thin hull, an arm out to a float, one curved sail in the copy's colour. Bow at +x."""
    hull(s, 6.4, 0.9, 0.62, WHITEW, deck=CANE, rail=DARKCANE, low=0.2, sheer=0.8, stern=0.35, blunt=1.7)
    for x in (-1.3, 1.1):
        s.rod([(x, 0.7, -0.4), (x, 0.8, 1.4), (x, 0.2, 2.5)], 0.06, DARKCANE, seg=(6, 4, 3)[s.q])
    s.ball(0, 0.1, 2.5, 0.2, SUNNY, sx=11, seg=(8, 6, 5)[s.q], rings=(8, 6, 5)[s.q])
    s.rod([(0.5, 0.5, 0), (0.35, 5.0, 0)], 0.07, DARKCANE, seg=(6, 4, 3)[s.q])
    # A claw of a sail between two bent spars.
    k = (8, 5, 3)[s.q]
    a = lambda t: np.stack([1.9 - 1.5 * t - 1.2 * t * (1 - t), 0.9 + 5.2 * t, 0 * t], -1)
    b = lambda t: np.stack([1.9 - 4.4 * t, 0.9 + 2.4 * t ** 1.4, 0 * t + 0.55 * t], -1)
    f = lambda u, v: a(v) * (1 - u[..., None]) + b(v) * u[..., None] + np.stack([0 * u, 0 * u, 0.55 * np.sin(u * np.pi) * v], -1)
    s.sheet(f, k, k, PCLOTH)
    s.sheet(lambda u, v: f(1 - u, v) - (0, 0, 0.03), k, k, PCLOTH)
    t = np.linspace(0, 1, k + 1)
    s.rod(a(t), 0.06, CANE, seg=(5, 4, 3)[s.q])
    s.rod(b(t), 0.06, CANE, seg=(5, 4, 3)[s.q])
    s.lay(6.6, 3.4, 6.4)


def turtle(s):
    """A sea turtle, seen through the water (its flippers move on their own: turtlefin). Head to +x."""
    k = dict(seg=(14, 8, 6)[s.q], rings=(9, 6, 4)[s.q])
    s.ball(0, 0, 0, 0.62, Tone(0x5f7a3c, "cobble", 0.5), sx=1.25, sy=0.42, **k)
    s.ball(0, -0.08, 0, 0.6, Tone(0xe6d9a0, "clean", 0.6), sx=1.2, sy=0.3, **k)
    s.ball(0.95, 0.05, 0, 0.2, Tone(0x86a05a, "clean", 0.5), sx=1.4, sy=0.85, **k)
    for z in (-0.4, 0.4):
        s.ball(-0.72, -0.05, z, 0.2, Tone(0x7a9450, "clean", 0.5), sx=1.5, sy=0.25, sz=0.7, seg=6, rings=4)
    s.lay(2.2, 1.4, 0.6)


def turtlefin(s):
    """One long flipper, from the shoulder at 0 out along +z, swept back."""
    f = lambda u, v: np.stack([0.25 - 0.75 * v ** 1.5 - (u - 0.5) * 0.36 * (1 - 0.75 * v), 0 * u, 1.05 * v], -1)
    t = Tone(0x7a9450, "clean", 0.5)
    s.sheet(f, 2, (5, 3, 2)[s.q], t)
    s.sheet(lambda u, v: f(1 - u, v) - (0, 0.05, 0), 2, (5, 3, 2)[s.q], t)
    s.lay(1.0, 1.2, 0.1)


def hammocks(s):
    """Two posts and a striped hammock, a jug beside it."""
    for x in (-1.9, 1.9):
        s.rod([(x, 0, 0), (x * 0.94, 1.7, 0)], 0.09, GREY, seg=(6, 4, 3)[s.q])
    sling(s, (-1.8, 1.55, 0), (1.8, 1.55, 0), 0xf4b73a)
    if s.q == 2:
        s.box(-1.4, 0.8, -0.4, 2.8, 0.12, 0.8, Tone(0xf4b73a, "stripe", 0.9), n=0)
    jar(s, 0.9, 0, 0.9, 0.24)
    s.lay(4.0, 1.4, 1.8)


def boardrack(s):
    surfboards(s, -1.3, 0, 5)
    s.lay(3.4, 0.8, 2.5)


def nuts(s):
    """A basket and a heap of coconuts."""
    s.lathe([(0.42, 0), (0.58, 0.5), (0.5, 0.52), (0.36, 0.12), (0, 0.12)], WOVEN, r=0.02, n=1, seg=(14, 8, 5)[s.q])
    for i in range((22, 9, 4)[s.q]):
        a, q = i * 2.4, (0.34 if i < 8 else 0.85) * math.sqrt((i % 14 + 1) / 14)
        x, y = (0, 0.5) if i < 8 else (1.0, 0.14)
        s.ball(x + math.cos(a) * q, y + (0.3 if i < 8 else 0.42) * (1 - q), math.sin(a) * q * 0.8, (0.18, 0.24, 0.36)[s.q], Tone([0x8a5a32, 0x7a9a3c, 0x9c6a3a][i % 3], "clean", 0.6), seg=6, rings=4)
    s.lay(2.6, 1.6, 0.9)


def torch(s):
    """A cane torch, lit."""
    s.rod([(0, 0, 0), (0.05, 2.1, 0)], 0.055, DARKCANE, seg=(6, 4, 3)[s.q])
    s.cyl(0.05, 2.0, 0, 0.1, 0.34, WOVEN, top=0.17, seg=(8, 5, 4)[s.q], n=0)
    s.ball(0.05, 2.44, 0, 0.13, LAMPG, sy=1.5, seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(0.4, 0.4, 2.6)


def sunshade(s):
    """A round shade of leaf on one post, with two low chairs."""
    s.rod([(0, 0, 0), (0, 2.5, 0)], 0.09, GREY, seg=(6, 4, 3)[s.q])
    cone(s, 1.8, 2.0, 1.1, courses=3, segs=(14, 9, 6)[s.q])
    for x, c in ((-1.1, 0xf6f1e6), (1.1, 0x1fa6a0)):
        with s.at(x, 0.32, 0.5):
            s.box(-0.35, 0, -0.5, 0.7, 0.08, 1.4, BOARDS, n=0)
            with s.at(0, 0.05, -0.5, rx=-0.7):
                s.box(-0.35, 0, -0.04, 0.7, 0.85, 0.08, Tone(c, "canvas", 0.8), n=0)
            s.box(-0.33, 0.08, -0.45, 0.66, 0.06, 1.3, Tone(c, "canvas", 0.8), n=0)
            if s.q < 2:
                for a in (-0.3, 0.3):
                    for b in (-0.4, 0.8):
                        s.box(a - 0.03, -0.32, b - 0.03, 0.06, 0.32, 0.06, BOARDS, n=0)
    s.lay(3.6, 3.2, 3.2)


THINGS = {f.__name__: (f, True) for f in (*NEAR, coco, cocolow, banana, hibiscus, dunegrass, jettyi, proa, turtle, turtlefin, hammocks, boardrack, nuts, torch, sunshade)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("island", THINGS)
