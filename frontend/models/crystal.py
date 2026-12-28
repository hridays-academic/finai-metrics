"""
The crystal cave town (phase 41): glowing mushrooms as tall as trees, a tree whose leaves are crystals, ferns that shine,
clusters of crystal in five colours, standing stones; lamps, seats, sacks, mine carts on rails.
blender -b -P models/crystal.py -- <raw out> [draft] [only=glowcap,minecart]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place, rock  # noqa: E402
from crystal_town import *  # noqa: E402,F401,F403
from crystal_town import AME, AQUA, BLOCKS, BRASSC, CAVE, IRONC, LEMON, LIMEV, MINT, NEAR, ROSEQ, STONEV, TIMB, TIMBL, _mix, bunch, cart, gem, lampc, shard, toad  # noqa: E402
from flora import frond  # noqa: E402

VEIL = (0x3a2f6a, 0x6a5a9e, 0x9a8cc4)


def glowcap(s, H=6.4, c=AQUA, R=2.7):
    """A mushroom as tall as a tree: a bent pale stem, a ring under the cap, the cap lit from below, two small ones at its foot."""
    k = (26, 14, 8)[s.q]
    s.rod([(0, -0.1, 0), (0.3, H * 0.3, 0.05), (0.12, H * 0.62, 0), (0, H * 0.9, 0)], 0.36, Tone(0xf2e8fa, "clean", 0.65, g=0.08), seg=(12, 7, 4)[s.q], scale=[1.35, 0.85, 0.75, 0.9])
    s.lathe([(0.3, H * 0.66), (0.78, H * 0.6), (0.3, H * 0.7)], Tone(_mix(c, 0xffffff, 0.7), "clean", 0.6, g=0.2), r=0.0, n=0, seg=k)
    prof = np.array([(R, H * 0.8), (R * 1.04, H * 0.85), (R * 0.9, H * 0.95), (R * 0.58, H * 1.06), (R * 0.22, H * 1.12), (0.003, H * 1.13)])
    s.lathe(None, Tone(c, "clean", 0.35, g=0.3), smooth=prof, seg=k, bump=(lambda y, a: 0.07 * np.sin(a * 5 + 1)) if s.q < 2 else None)
    s.lathe([(0.12, H * 0.9), (R * 0.5, H * 0.875), (R * 1.0, H * 0.8)], Tone(_mix(c, 0xffffff, 0.55), "seam", 0.6, g=0.75), r=0.0, n=0, seg=k, lining=True)
    if s.q < 2:
        for i in range((13, 7)[s.q]):  # pale spots
            a, r = i * 2.39996, R * 0.86 * math.sqrt((i + 0.6) / 13)
            y = float(np.interp(r, prof[::-1, 0], prof[::-1, 1]))
            s.ball(math.cos(a) * r, y, math.sin(a) * r, 0.17 + 0.07 * (i % 3), Tone(0xffffff, "clean", 0.5, g=0.4), sy=0.4, seg=(8, 5)[s.q], rings=(5, 3)[s.q])
    toad(s, 0.95, 0, 0.5, 1.5, c)
    toad(s, -0.7, 0, 0.75, 1.0, _mix(c, 0xffffff, 0.2), -0.1)
    s.lay(R * 2.1, R * 2.1, H * 1.15)


def glowcapa(s):
    glowcap(s)


def glowcapb(s):
    glowcap(s, 4.8, ROSEQ, 2.2)


def glowcapc(s):
    glowcap(s, 7.6, 0xb08cff, 2.4)


def gemtree(s):
    """A dark bent tree with crystals for leaves."""
    bark = Tone(0x4a4068, "bark", 0.95)
    s.rod([(0, -0.1, 0), (0.3, 1.4, 0.1), (-0.05, 2.7, 0)], 0.27, bark, seg=(9, 5, 4)[s.q], scale=[1.4, 0.9, 0.75])
    n = (9, 8, 5)[s.q]
    for i in range(n):
        a, u = i * 2.39996, (i + 0.4) / n
        r = 2.1 * math.sqrt(u)
        p = np.array([math.cos(a) * r, 5.0 - 1.5 * u, math.sin(a) * r])
        s.rod([(-0.05, 2.6, 0), p * (0.45, 0.82, 0.45), tuple(p)], 0.13, bark, seg=(6, 4, 3)[s.q], scale=[1, 0.6, 0.3])
        bunch(s, *p, 1.05, 7, [AQUA, MINT, AQUA][i % 3], 1.5, i, g=0.35)
        if s.q == 0:
            bunch(s, *(p * (0.6, 0.85, 0.6)), 0.7, 4, MINT, 1.6, i + 2, g=0.35)
    s.lay(5.6, 5.6, 6)


def glowfern(s):
    """Ferns that shine a little at their tips."""
    n = (11, 8, 5)[s.q]
    for i in range(n):
        frond(s, np.array([0, 0.05, 0]), i * 2.39996, 1.15 - 0.5 * i / n, 1.2, 0.78, (0x2a5a9a, 0x3fb8c0, 0xa8ffe8), 0.26, 13)
    for i in range((3, 2, 0)[s.q]):
        toad(s, 0.35 * math.cos(i * 2.1), 0, 0.35 * math.sin(i * 2.1), 0.42 + 0.12 * i, ROSEQ)
    s.lay(2.1, 2.1, 0.9)


def gems(s, c):
    bunch(s, 0, 0, 0, 1.7, 9, c, 0.75, 0.4, g=0.35)
    rock(s, 0.1, 0.0, 0, 0.62, 0.5, CAVE, VEIL)
    s.lay(2.2, 2.2, 1.7)


def gemsa(s):
    gems(s, AME)


def gemsb(s):
    gems(s, AQUA)


def gemsc(s):
    gems(s, ROSEQ)


def bigshard(s):
    """Crystals as tall as houses, for the valley's sides."""
    bunch(s, 0, 0, 0, 9.0, 9, AME, 0.75, 0.9, g=0.3)
    bunch(s, 3.2, 0, 1.4, 4.5, 6, ROSEQ, 0.7, 2.0, g=0.3)
    s.lay(9, 8, 9)


def bigshardb(s):
    bunch(s, 0, 0, 0, 10.0, 8, AQUA, 0.6, 2.2, g=0.3)
    bunch(s, -3.0, 0, 1.6, 4.8, 6, MINT, 0.7, 0.5, g=0.3)
    s.lay(9, 8, 10)


def standstone(s):
    """A standing stone, thin as a candle at the top, a smaller one beside it."""
    for x, z, h, r in ((0, 0, 9.5, 1.7), (1.9, 0.6, 4.6, 1.0), (-1.4, 0.9, 3.0, 0.9)):
        prof = np.array([(r * 1.25, -0.3), (r * 0.9, h * 0.1), (r * 0.72, h * 0.3), (r * 0.5, h * 0.55), (r * 0.3, h * 0.78), (0.03, h)])
        with s.at(x, 0, z):
            s.lathe(None, CAVE.but(c=0x8f82b0), smooth=prof, seg=(16, 9, 6)[s.q], bump=(lambda y, a, h=h, r=r: 0.09 * r * np.sin(a * 5 + y * 1.6) + 0.06 * r * np.sin(y * 7 / h * 3)) if s.q < 2 else None)
    s.lay(6, 4.4, 9.5)


def crystallamp(s):
    """A brass post with a lit crystal in a cage."""
    s.cyl(0, 0, 0, 0.22, 0.25, IRONC, top=0.13, seg=(10, 6, 5)[s.q], n=0)
    s.rod([(0, 0.2, 0), (0, 2.6, 0)], 0.065, IRONC, seg=(7, 4, 3)[s.q])
    s.cyl(0, 2.55, 0, 0.24, 0.1, BRASSC, seg=(10, 6, 5)[s.q], n=0)
    shard(s, 0, 2.6, 0, 0.72, 0.17, AQUA, g=1.0)
    for i in range(4 if s.q < 2 else 0):
        a = i / 4 * TAU
        s.rod([(math.cos(a) * 0.21, 2.6, math.sin(a) * 0.21), (math.cos(a) * 0.25, 3.05, math.sin(a) * 0.25), (0, 3.45, 0)], 0.022, BRASSC, seg=(4, 3)[s.q], caps=False)
    s.lay(0.6, 0.6, 3.5)


def stoneseat(s):
    """A seat cut from one stone, a cushion on it."""
    s.box(-1.05, 0, -0.32, 2.1, 0.42, 0.64, STONEV, b=0.08, n=n_(s))
    s.box(-0.9, 0.42, -0.28, 0.85, 0.09, 0.56, Tone(0xd85a9a, "canvas", 0.95), b=0.03, n=n_(s))
    s.box(0.05, 0.42, -0.28, 0.85, 0.09, 0.56, Tone(0x3a8ad0, "canvas", 0.95), b=0.03, n=n_(s))
    s.lay(2.3, 0.8, 0.6)


def gemsack(s):
    """Two sacks and a crate of crystals."""
    for x, z, r in ((-0.55, 0.1, 0.42), (-0.1, -0.5, 0.38)):
        s.lathe(None, Tone(0xd8c49a, "canvas", 0.95), smooth=np.array([(r * 0.9, 0), (r * 1.1, 0.25), (r * 0.95, 0.55), (r * 0.55, 0.78), (r * 0.7, 0.9), (0.02, 0.8)]), seg=(12, 7, 5)[s.q])
    s.box(0.15, 0, -0.1, 0.95, 0.5, 0.75, TIMBL, b=0.02, n=n_(s))
    for i, c in enumerate((AME, AQUA, ROSEQ)):
        bunch(s, 0.36 + i * 0.27, 0.46, 0.25 + 0.1 * (i % 2), 0.5, 4, c, 0.6, i, g=0.4)
    s.lay(2.2, 1.6, 1.0)


def brassrail(s):
    """Four metres of rail: iron posts, two brass bars."""
    for x in (-1.9, 0, 1.9):
        s.rod([(x, 0, 0), (x, 0.95, 0)], 0.06, IRONC, seg=(6, 4, 3)[s.q])
        s.ball(x, 1.0, 0, 0.09, BRASSC, seg=(7, 4, 3)[s.q], rings=(5, 3, 3)[s.q])
    for y in (0.45, 0.85):
        s.rod([(-2.02, y, 0), (2.02, y, 0)], 0.04, BRASSC, seg=(5, 3, 3)[s.q])
    s.lay(4.1, 0.25, 1.1)


def slabbridge(s):
    """A bridge of one long arched stone, twelve metres (along x), crystals at its four corners."""
    n = (18, 10, 5)[s.q]
    f = lambda k: (-6.2 + 12.4 * k, 0.1 + 0.95 * math.sin(k * math.pi))
    for i in range(n):
        (x0, y0), (x1, y1) = f(i / n), f((i + 1) / n)
        s.quad((x0, y0, 1.2), (x1, y1, 1.2), (x1, y1, -1.2), (x0, y0, -1.2), STONEV)
        s.quad((x0, y0 - 0.45, -1.2), (x1, y1 - 0.45, -1.2), (x1, y1 - 0.45, 1.2), (x0, y0 - 0.45, 1.2), CAVE)
        for z, sg in ((1.2, 1), (-1.2, -1)):
            q = [(x0, y0 - 0.45, z), (x1, y1 - 0.45, z), (x1, y1, z), (x0, y0, z)]
            s.quad(*(q if sg > 0 else q[::-1]), CAVE)
            q = [(x0, y0, z), (x1, y1, z), (x1, y1 + 0.42, z), (x0, y0 + 0.42, z)]
            s.quad(*q, STONEV, under=STONEV)
    for x in (-5.7, 5.7):
        for z in (-1.45, 1.45):
            s.cyl(x, -0.6, z, 0.34, 1.3, CAVE, seg=(8, 6, 5)[s.q], n=0)
            shard(s, x, 0.65, z, 1.1, 0.24, LEMON, g=0.9)
    s.lay(12.6, 3.4, 1.9)


def minecart(s):
    """A mine cart rolling along +x, a lamp on its nose."""
    cart(s, [AME, ROSEQ][0])
    s.box(1.0, 0.72, -0.14, 0.2, 0.26, 0.28, BRASSC, n=0)
    s.ball(1.24, 0.85, 0, 0.12, Tone(0xffe9a0, "clean", 0.3, g=1.0), seg=(8, 5, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(2.3, 1.3, 1.8)


def track(s):
    """Four metres of track on short trestles (along x), its rails 1.0 up."""
    for z in (-0.45, 0.45):
        s.box(-2.02, 0.92, z - 0.05, 4.04, 0.1, 0.1, IRONC, n=0)
    for i in range((6, 4, 2)[s.q]):
        s.box(-1.75 + i * 3.5 / ((6, 4, 2)[s.q] - 1) - 0.11, 0.8, -0.8, 0.22, 0.12, 1.6, TIMB, n=0)
    for z in (-0.62, 0.62):
        s.box(-2.02, 0.62, z - 0.09, 4.04, 0.18, 0.18, TIMBL, n=0)
        for x in (-1.3, 1.3):
            s.rod([(x, -0.6, z * 1.35), (x, 0.66, z)], 0.1, TIMB, seg=(5, 4, 3)[s.q])
    s.lay(4.05, 1.9, 1.05)


def moth(s):
    """A pale moth that shines, wings up; nose to +x."""
    c = Tone(0xb8fff0, "clean", 0.5, g=0.8)
    s.ball(0, 0, 0, 0.09, Tone(0xf0e6fa, "clean", 0.8), sx=2.2, seg=(7, 5, 4)[s.q], rings=(5, 3, 3)[s.q])
    for sg in (-1, 1):
        for q, t in ((((0.16, 0.03, sg * 0.06), (0.36, 0.3, sg * 0.58), (-0.02, 0.32, sg * 0.66), (-0.05, 0.03, sg * 0.06)), c), (((-0.03, 0.03, sg * 0.06), (-0.08, 0.26, sg * 0.5), (-0.36, 0.2, sg * 0.38), (-0.2, 0.03, sg * 0.06)), Tone(0xe0c8ff, "clean", 0.5, g=0.7))):
            s.quad(*(q if sg < 0 else q[::-1]), t, under=t)
    s.lay(0.8, 1.4, 0.4)


THINGS = {f.__name__: (f, True) for f in (*NEAR, glowcapa, glowcapb, glowcapc, gemtree, glowfern, gemsa, gemsb, gemsc, bigshard, bigshardb, standstone, crystallamp, stoneseat, gemsack, brassrail, slabbridge, minecart, track, moth)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("crystal", THINGS)
