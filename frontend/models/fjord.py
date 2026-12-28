"""
The northern fjord (phase 41): birch and spruce and rowan, purple heather, racks to dry fish on, a red ferry, a cliff.
blender -b -P models/fjord.py -- <raw out> [draft] [only=birch,ferry]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place  # noqa: E402
from fjord_town import *  # noqa: E402,F401,F403
from fjord_town import BLOCKS, BOARD, CHALK, FIELDST, LOG, NEAR, OXRED, PINEW, SLATEB, TRIMW, TURF, clinker  # noqa: E402
from canyon_town import beds  # noqa: E402
from flora import rush  # noqa: E402

BIRCHB = Tone(0xf0ece2, "bark", 0.9)


def birch(s):
    """Two white stems leaning apart, small bright leaves that hang."""
    for x, lean, h in ((-0.12, -0.5, 6.4), (0.15, 0.7, 5.6)):
        P_ = [(x, 0, 0), (x + lean * 0.25, h * 0.4, 0.1), (x + lean, h, 0)]
        s.rod(P_, 0.15, BIRCHB, seg=(9, 5, 4)[s.q], scale=[1.15, 0.85, 0.35])
        if s.q == 0:
            for i in range(9):
                k = (i + 0.5) / 9
                with s.at(x + lean * k * k, h * k * 0.9, 0.05, ry=i * 2.1):
                    s.box(-0.07, 0, 0.1, 0.14, 0.035, 0.05, Tone(0x3a3634, "bark", 0.9), n=0)
    ends = [((-0.6, 6.0, 0), 1.2), ((0.9, 5.3, 0.1), 1.15), ((-0.9, 4.5, 0.3), 1.0), ((0.4, 4.2, -0.5), 1.0), ((1.4, 4.0, 0.2), 0.8), ((-0.2, 3.3, 0.5), 0.75)]
    crown(s.m, s.q, ends, (0x4f7f28, 0x7fae3a, 0xbcd668), 0.22, (3.0, 3.6, 1.2)[s.q], 1.15)
    s.lay(4.2, 3.2, 7.2)


def birchgold(s):
    """A birch already turning: the same tree in gold."""
    s.rod([(0, 0, 0), (0.15, 2.6, 0.05), (0.1, 6.2, 0)], 0.16, BIRCHB, seg=(9, 5, 4)[s.q], scale=[1.15, 0.85, 0.35])
    crown(s.m, s.q, [((0.1, 5.8, 0), 1.2), ((-0.7, 4.7, 0.2), 1.0), ((0.8, 4.6, -0.1), 1.0), ((0.1, 3.7, 0.5), 0.85)], (0xb07818, 0xe0a828, 0xf6d85e), 0.22, (3.0, 3.6, 1.2)[s.q], 1.1)
    s.lay(3.6, 3.0, 7.0)


def sprucen(s):
    """A slim dark spruce: skirts of needles, each a ring of drooping boughs."""
    s.rod([(0, 0, 0), (0, 8.4, 0)], 0.17, Tone(0x5c4638, "bark", 0.95), seg=(7, 4, 3)[s.q], scale=[1.2, 0.15])
    n = (11, 8, 4)[s.q]
    for i in range(n):
        k = i / n
        y, r = 0.9 + 7.4 * k, 1.75 * (1 - k) ** 0.9 + 0.12
        m = (15, 9, 6)[s.q]
        for j in range(m):
            a = j / m * TAU + i * 0.7
            d, l = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
            w = r * TAU / m * (0.62 if s.q < 2 else 0.75)
            b, t = np.array([0, y + 0.75 + 0.3 * (1 - k), 0]), d * r + np.array([0, y - 0.12, 0])
            mid = d * r * 0.55 + np.array([0, y + 0.5, 0])
            c = Tone([0x1f4a34, 0x2c5f3e, 0x3a7448][(i + j) % 3], "turf", 0.95, skin="leaf")
            s.quad(b + l * 0.03, b - l * 0.03, mid - l * w, mid + l * w, c, under=c)
            s.quad(mid + l * w, mid - l * w, t - l * w * 0.3, t + l * w * 0.3, c, under=c)
    s.lay(3.6, 3.6, 8.6)


def rowan(s):
    """A small round tree heavy with red berries."""
    s.rod([(0, 0, 0), (0.1, 1.3, 0), (0, 2.4, 0)], 0.13, Tone(0x8a7a6c, "bark", 0.95), seg=(8, 5, 4)[s.q], scale=[1.2, 0.9, 0.6])
    crown(s.m, s.q, [((0, 3.1, 0), 1.2), ((0.7, 2.6, 0.3), 0.85), ((-0.7, 2.7, -0.2), 0.85)], (0x3f6a2c, 0x5f8f3a, 0x9cbc58), 0.19, (1.3, 2.2, 1.2)[s.q])
    for i in range((26, 14, 6)[s.q]):
        u, a = 1 - 2 * (i + 0.5) / (26, 14, 6)[s.q], i * 2.4
        q = math.sqrt(1 - u * u)
        s.ball(math.cos(a) * q * 1.28, 3.0 + u * 1.05, math.sin(a) * q * 1.28, 0.13, Tone([0xd8321f, 0xf05a2a][i % 2], "clean", 0.45), seg=5, rings=3)
    s.lay(3.2, 2.8, 4.3)


def heather(s):
    """A cushion of heather, purple over green."""
    crown(s.m, s.q, [((0, 0.24, 0), 0.62), ((0.55, 0.18, 0.2), 0.42)], (0x3f5a34, 0x5a7a40, 0x7a9a50), 0.13, (1.2, 1.6, 1.0)[s.q], 0.62)
    if s.q < 2:
        crown(s.m, s.q, [((0.02, 0.34, 0.03), 0.56), ((0.55, 0.27, 0.22), 0.38)], (0x8a3f9a, 0xb868c8, 0xe0a0e0), 0.11, (1.5, 1.8)[s.q], 0.6)
    s.lay(1.7, 1.3, 0.7)


def fernbank(s):
    """Ferns round a mossy stone."""
    rock(s, 0, 0.2, 0, 0.6, 0.75, Tone(0x8a9098, "stone", 0.95), (0x5a7a44, 0x7f8a88, 0xa4acac))
    rush(s, 34, 0.75, 0.8, (0.08, 0.26, 0.06), (0.38, 0.6, 0.18), 0.7, 6, 0.5)
    s.lay(1.9, 1.9, 0.85)


def dryrack(s):
    """A tall rack of poles with rows of fish hung to dry."""
    L = 5.0
    for x in (-L / 2, 0, L / 2):
        for z in (-1, 1):
            s.rod([(x, 0, z * 1.5), (x, 3.7, -z * 0.12)], 0.085, GREYP, seg=(7, 4, 3)[s.q])
    for y, z in ((3.4, 0.0), (2.4, 0.5), (2.4, -0.5), (1.5, 0.88), (1.5, -0.88)):
        s.rod([(-L / 2 - 0.4, y, z), (L / 2 + 0.4, y, z)], 0.06, GREYP, seg=(6, 4, 3)[s.q])
        for i in range((17, 8, 0)[s.q]):
            x = -L / 2 + 0.3 + i * (L - 0.6) / (16 if s.q == 0 else 7)
            if abs(x) < 0.12:
                continue
            with s.at(x, y - 0.42, z, ry=0.4 * math.sin(i * 2)):
                s.ball(0, 0, 0, 0.34, Tone([0xd8cdb8, 0xc4b89c, 0xe4dccc][i % 3], "clean", 0.5), sx=0.3, sz=0.16, seg=(6, 4)[s.q], rings=(5, 3)[s.q])
    s.lay(6, 3.4, 3.9)


GREYP = Tone(0xa89c8c, "wood", 0.9)


def lampn(s):
    """The fjord's lamp: a white post with a small roofed lantern."""
    s.box(-0.09, 0, -0.09, 0.18, 2.9, 0.18, TRIMW, b=0.02, n=n_(s), skip="y")
    s.box(-0.2, 0, -0.2, 0.4, 0.3, 0.4, FIELDST, b=0.04, n=n_(s), skip="y")
    s.box(-0.2, 2.9, -0.2, 0.4, 0.06, 0.4, SLATEB, n=0)
    s.box(-0.15, 2.96, -0.15, 0.3, 0.42, 0.3, Tone(0xffdca0, "clean", 0.3, g=1.0), n=0)
    for x in (-0.17, 0.17):
        for z in (-0.17, 0.17):
            s.box(x - 0.02, 2.96, z - 0.02, 0.04, 0.42, 0.04, SLATEB, n=0)
    s.cyl(0, 3.38, 0, 0.38, 0.3, SLATEB, top=0.03, seg=4, n=0)
    s.lay(0.8, 0.8, 3.7)


def bucketseat(s):
    """A bench of split pine with a sheepskin, a lantern on the end."""
    s.box(-1.0, 0.42, -0.25, 2.0, 0.11, 0.5, PINEW, b=0.03, n=n_(s))
    for x in (-0.8, 0.8):
        s.box(x - 0.1, 0, -0.2, 0.2, 0.42, 0.4, LOG, b=0.03, n=n_(s))
    s.box(-1.0, 0.75, -0.32, 2.0, 0.4, 0.09, PINEW, b=0.03, n=n_(s))
    for x in (-0.85, 0.85):
        s.box(x - 0.05, 0.42, -0.32, 0.1, 0.5, 0.08, LOG, n=0)
    s.box(-0.6, 0.52, -0.24, 0.9, 0.09, 0.56, Tone(0xf6f0e4, "weave", 0.98), b=0.04, n=n_(s))
    s.lay(2.1, 0.8, 1.2)


def woodstack(s):
    """Birch logs stacked under a little roof."""
    for x in (-1.2, 1.2):
        for z in (-0.4, 0.4):
            s.box(x - 0.06, 0, z - 0.06, 0.12, 1.7 if z > 0 else 1.45, 0.12, LOG, n=0)
    for r in range((5, 4, 2)[s.q]):
        m = (9, 6, 3)[s.q]
        for c in range(m):
            q = 2.2 / m
            with s.at(-1.1 + (c + 0.5) * q, 0.14 + r * (1.3 / (5, 4, 2)[s.q]), 0, rx=math.pi / 2):
                s.cyl(0, -0.42, 0, min(q, 1.3 / (5, 4, 2)[s.q]) * 0.49, 0.84, BIRCHB if (r + c) % 3 else Tone(0xc89a68, "wood", 0.9), seg=(8, 5, 4)[s.q], n=0)
    s.quad((-1.45, 1.42, -0.65), (-1.45, 1.75, 0.7), (1.45, 1.75, 0.7), (1.45, 1.42, -0.65), Tone(0x6f9a44, "turf", 0.95), under=PINEW)
    s.lay(2.9, 1.4, 1.8)


def slatfence(s):
    """Four metres of slanted-stake fence."""
    for x in (-1.8, 0, 1.8):
        s.rod([(x, 0, 0.06), (x, 1.15, 0.06)], 0.06, GREYP, seg=(6, 4, 3)[s.q])
    for i in range((13, 8, 4)[s.q]):
        x = -2.0 + i * 3.6 / ((13, 8, 4)[s.q] - 1)
        s.rod([(x, 0.05, -0.05), (x + 0.5, 1.05, -0.05)], 0.045, GREYP, seg=(5, 3, 3)[s.q])
    for y in (0.35, 0.8):
        s.rod([(-2.0, y, 0.0), (2.0, y, 0.0)], 0.04, GREYP, seg=(5, 3, 3)[s.q])
    s.lay(4.2, 0.3, 1.2)


def pierwood(s):
    """Eight metres of timber pier, two ways wide, on tarred posts (runs along z, y 0 its boards)."""
    deck(s, -1.6, -4, 1.6, 4, 0.02, PINEW)
    for x in (-1.5, 1.5):
        for z in (-3.4, 0, 3.4):
            s.rod([(x, -3.4, z), (x, 0.55, z)], 0.16, Tone(0x4a3a34, "wood", 0.9), seg=(9, 5, 4)[s.q])
            s.cyl(x, 0.55, z, 0.19, 0.06, TRIMW, seg=(9, 5, 4)[s.q], n=0)
        s.box(x - 0.1, -0.42, -4, 0.2, 0.28, 8, LOG, n=0)
    s.lay(3.5, 8, 0.7)


def rowboat(s):
    """An open boat with a pointed end at each end, in the copy's colour; y 0 the water."""
    with s.at(0, -0.32, 0):
        clinker(s, 5.4, 0.85, 0xffffff)
        for sg in (-1, 1):
            s.rod([(-1.1, 0.72, sg * 0.2), (0.9, 0.95, sg * 1.7)], 0.035, PINEW, seg=(5, 3, 3)[s.q])
    s.lay(5.8, 3.6, 1.5)


def ferry(s):
    """The fjord's ferry: black hull with a red line, white house, one tall red funnel; nose to +x, y 0 the water."""
    from places import hull
    hull(s, 21.0, 5.6, 1.9, Tone(0x26303c, "clean", 0.45), PINEW, TRIMW, 0.6, 0.35, 0.8, 2.8, Tone(0xc8302a, "clean", 0.5))
    W_ = Tone(0xf8f4ea, "clean", 0.5)
    s.box(-7.6, 1.0, -2.1, 12.6, 2.9, 4.2, W_, b=0.12, n=n_(s))
    s.box(-6.8, 3.9, -1.8, 9.2, 2.1, 3.6, W_, b=0.12, n=n_(s))
    s.box(-7.8, 3.85, -2.35, 13.0, 0.14, 4.7, PINEW, n=0)
    s.box(-7.0, 6.0, -2.0, 9.6, 0.14, 4.0, W_, n=0)
    for ry in (0, math.pi):
        with s.at(0, 0, 0, ry=ry):
            for i in range(8):
                x = (-6.9 + i * 1.5 + 0.2) * (1 if ry == 0 else 1) + (0 if ry == 0 else 2.6)
                s.pane(x, 2.3, 1.0, 1.0, 2.12, "room")
            for i in range(6):
                s.pane((-6.1 + i * 1.5) + (0 if ry == 0 else 4.4), 4.5, 1.05, 1.1, 1.82, "room")
    s.box(1.2, 6.1, -1.5, 2.6, 1.9, 3.0, W_, b=0.1, n=n_(s))
    with s.at(3.82, 0, 0, ry=math.pi / 2):
        for x in (-0.9, 0, 0.9):
            s.pane(x, 6.7, 0.8, 0.95, 0.0, "room")
    s.cyl(-2.4, 6.0, 0, 0.95, 3.6, Tone(0xc8302a, "clean", 0.45), top=0.85, seg=(20, 11, 7)[s.q], n=n_(s))
    s.cyl(-2.4, 9.0, 0, 0.93, 0.55, W_, seg=(20, 11, 7)[s.q], n=0)
    s.cyl(-2.4, 9.55, 0, 0.9, 0.5, Tone(0x26303c, "clean", 0.45), seg=(20, 11, 7)[s.q], n=0)
    s.rod([(7.4, 1.8, 0), (7.4, 7.4, 0)], 0.09, W_, seg=(6, 4, 3)[s.q])
    for i in range(4):
        s.rod([(-9.4 + i * 0.7, 1.7, -1.9 + 0 * i), (-9.4 + i * 0.7, 2.6, -1.9)], 0.04, W_, seg=3)
    for x, z in ((-5.6, 2.2), (-3.8, 2.2), (-5.6, -2.2), (-3.8, -2.2)):
        s.ball(x, 4.75, z, 0.75, Tone(0xf07a2a, "clean", 0.5), sy=0.5, sz=0.45, seg=(9, 6, 4)[s.q], rings=(6, 4, 3)[s.q])
    s.lay(21, 5.8, 10.2)


def ropemast(s):
    """What the cable car's rope runs over: a red frame on a stone foot, two wheels; its rope 9 up, running along z."""
    s.box(-1.4, -0.6, -1.4, 2.8, 1.2, 2.8, GRANITE_, b=0.06, n=n_(s))
    for x in (-0.9, 0.9):
        for z in (-0.9, 0.9):
            s.rod([(x, 0.5, z), (x * 0.45, 9.3, z * 0.35)], 0.13, REDP_, seg=(6, 4, 3)[s.q])
    for y in (3.4, 6.4):
        k = 1 - 0.55 * y / 9.3
        for a, b in (((-0.9, -0.9), (0.9, -0.9)), ((0.9, -0.9), (0.9, 0.9)), ((0.9, 0.9), (-0.9, 0.9)), ((-0.9, 0.9), (-0.9, -0.9))):
            s.rod([(a[0] * k, y, a[1] * k), (b[0] * k, y, b[1] * k)], 0.07, REDP_, seg=3)
    s.box(-0.7, 9.2, -1.3, 1.4, 0.24, 2.6, REDP_, b=0.03, n=n_(s))
    s.lay(3.2, 3.2, 9.6)


def carrope(s):
    """One unit of rope along x."""
    s.rod([(0, 0, 0), (1, 0, 0)], 0.07, Tone(0x3a3e44, "clean", 0.5, m=0.4), seg=4, caps=False)
    s.lay(1, 0.2, 0.2)


GRANITE_ = Tone(0xaab0b0, "stone", 0.9)
REDP_ = Tone(0xc23a2c, "clean", 0.5)


THINGS = {f.__name__: (f, True) for f in (*NEAR, birch, birchgold, sprucen, rowan, heather, fernbank, dryrack, lampn, bucketseat, woodstack, slatfence, pierwood, rowboat, ferry, ropemast, carrope)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("fjord", THINGS)
