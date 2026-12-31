"""
The sky islands (phase 46): pines and round trees, a rope bridge, a stone bridge, rails of wood, crystals under the rock,
roots, brick clouds to look down on, airships and birds.
blender -b -P models/skies.py -- <raw out> [draft] [only=skypine,airship]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place, rock  # noqa: E402
from skies_town import *  # noqa: E402,F401,F403
from skies_town import BLOCKS, CANV, FOOTST, FRAME, GOLD, LIMEW, NEAR, PALEB, SLATEB, WALNUT, airship_, gondola  # noqa: E402
from flora import rush  # noqa: E402

BARKS = Tone(0x6d5342, "bark", 0.95)
LEAF1 = (0x35702f, 0x5f9a3e, 0x9cc65a)
LEAF2 = (0x3f7a3a, 0x74a848, 0xb0d068)
SKYROCK = Tone(0x9088a0, "concrete", 0.95)


def skytree(s):
    """An oak that has stood in the wind for a hundred years: a short thick trunk, a broad crown."""
    H = 5.2
    top = stem(s.m, s.q, H * 0.5, 0.32, BARKS, (0.35, 0.1), 1.7)
    ends = [((top[0] + 0.1, H * 0.86, top[2]), 1.55), ((1.5, H * 0.68, 0.4), 1.15), ((-1.1, H * 0.7, 0.5), 1.2), ((0.3, H * 0.66, -1.2), 1.15), ((0.2, H * 0.62, 1.3), 1.0)]
    if s.q < 2:
        for p, r in ends[1:]:
            P.branches(s.m, top - np.array([0, 0.3, 0]), np.array(p) - (0, 0.2, 0), 0.16, 0.05, BARKS, 0.25, 5 - s.q, 5 - s.q)
    crown(s.m, s.q, [(np.array(p), r) for p, r in ends], LEAF1, 0.26, (1.5, 1.6, 1.0)[s.q], 0.86)
    s.lay(4.6, 4.2, H + 1.2)


def skypine(s):
    """A slim dark pine, its boughs in steps."""
    H = 7.4
    s.cyl(0, -0.3, 0, 0.2, 1.8, BARKS, seg=(8, 5, 4)[s.q], n=0)
    n = (6, 5, 3)[s.q]
    for i in range(n):
        k = i / n
        r, y = 1.75 * (1 - k) ** 0.85 + 0.25, 1.1 + k * (H - 1.6)
        m = (18, 9, 6)[s.q]
        a = np.linspace(TAU, 0, m + 1) + i * 0.7
        j = (1 + 0.14 * np.cos(a * 7 + i)) if s.q == 0 else np.ones(m + 1)
        rows = [np.stack([np.cos(a) * r * j * f, np.full(m + 1, y + h) - (0.16 * r * (j - 1) * 4 if f > 0.5 else 0), np.sin(a) * r * j * f], 1) for f, h in ((1.0, -0.28), (0.5, 0.42), (0.02, (H - 1.6) / n * 1.5 + 0.5))]
        g = np.stack(rows, 1)
        c = Tone([0x2f5f38, 0x3b7040, 0x4a8248][i % 3], "pine", 0.95)
        s.sheet(lambda u, v, g=g: g, m, 2, c)
        if s.q < 2:
            und = np.stack([rows[0], rows[0] * (0.05, 1, 0.05) + (0, 0.25, 0)], 1)[::-1]
            s.sheet(lambda u, v, g=und: g, m, 1, Tone(0x24452c, "pine", 0.95))
    s.lay(3.6, 3.6, H + 0.4)


def skyblossom(s):
    """One small tree in white flower: they plant one by every door."""
    s.rod([(0, 0, 0), (0.25, 1.4, 0), (0.0, 2.6, 0.1)], 0.15, BARKS, seg=(8, 5, 4)[s.q], scale=[1.4, 0.9, 0.6])
    crown(s.m, s.q, [((0, 3.1, 0.1), 1.05), ((0.85, 2.6, 0.3), 0.7), ((-0.7, 2.7, -0.2), 0.75)], (0xd8b6c0, 0xf6e6ea, 0xffffff), 0.22, (2.2, 2.4, 1.0)[s.q], 0.82)
    s.lay(2.9, 2.4, 4.2)


def cloudbush(s):
    """A low round bush."""
    s.cyl(0, 0, 0, 0.14, 0.35, BARKS, seg=5, n=0)
    crown(s.m, s.q, [((0, 0.42, 0), 0.66), ((0.55, 0.32, 0.15), 0.42)], LEAF2, 0.19, (3.2, 2.8, 1.0)[s.q], 0.8)
    s.lay(1.9, 1.5, 1.0)


def skygrass(s):
    """Tall grass that leans with the wind."""
    rush(s, 44, 0.5, 1.2, (0.12, 0.3, 0.08), (0.5, 0.62, 0.22), 0.5, 7, 0.45)
    s.lay(1.6, 1.6, 1.3)


def skyrock(s):
    """Two grey-violet boulders with moss on top."""
    for x, z, r in ((0, 0, 0.8), (0.95, 0.35, 0.5)):
        rock(s, x, r * 0.35, z, r, 0.75, SKYROCK, (0x5f586c, 0x8a8498, 0xb8b2c2))
    if s.q < 2:
        s.ball(0, 0.78, 0, 0.5, Tone(0x7aa850, "turf", 0.95), sy=0.3, seg=(9, 6)[s.q], rings=(5, 3)[s.q])
    s.lay(2.6, 1.8, 1.2)


def skypebble(s):
    """A small island on its own: grass on top, blocks of rock that narrow below, a bush (y 0 is the grass)."""
    def block(x, z, r, y0, y1, lx, lz, c, n=6, foot=0.62, turn=0.0):
        a = np.arange(n) / n * TAU + turn
        T = [(x + math.cos(q) * r, y0, z + math.sin(q) * r) for q in a]
        M = [(x + lx + math.cos(q) * r * foot, y1 + 0.18 * math.sin(q * 3 + turn), z + lz + math.sin(q) * r * foot) for q in a]
        for q in range(n):
            w = (q + 1) % n
            s.quad(T[q], T[w], M[w], M[q], Tone(c, "clean", 0.95))
        for q in range(1, n - 1):  # (its foot)
            s.add(np.array([M[0], M[q], M[q + 1]]), np.tile([0, -1.0, 0], (3, 1)), np.array([(0, 0), (0.3, 0), (0.15, 0.3)]), np.array([[0, 1, 2]]), Tone(c, "clean", 0.95))
    BROWN, GREY = (0x7a563c, 0x8a6446, 0x6a4a36), (0x857a86, 0x6f6676, 0x978c94)
    block(0, 0, 2.05, -0.1, -1.3, 0, 0, BROWN[0], 9, 0.96)
    for i in range(7):
        q = i / 7 * TAU + 0.3
        r = 1.35 + 0.12 * (i % 3)
        block(math.sin(q) * r, math.cos(q) * r, 0.86, -0.55 - 0.2 * (i % 2), -2.3 - 0.75 * ((i * 0.618) % 1), -math.sin(q) * 0.42, -math.cos(q) * 0.42, (BROWN + GREY)[(i * 2) % 6], 5 + i % 2, 0.7, i)
    for i in range(3):
        q = i / 3 * TAU + 0.9
        block(math.sin(q) * 0.55, math.cos(q) * 0.55, 0.8, -1.9, -3.7 - 0.6 * i, -math.sin(q) * 0.25, -math.cos(q) * 0.25, GREY[i], 6, 0.5, i)
    n = (18, 12, 8)[s.q]
    rim = [(math.cos(k / n * TAU) * (2.2 + 0.18 * math.sin(k * 2.4)), math.sin(k / n * TAU) * (2.2 + 0.18 * math.cos(k * 1.7))) for k in range(n)]
    G = Tone(0x86bc58, "turf", 0.95)
    for k in range(n):
        (x0, z0), (x1, z1) = rim[k], rim[(k + 1) % n]
        s.quad((x0, 0.02, z0), (x1, 0.02, z1), (x1 * 0.97, -0.34, z1 * 0.97), (x0 * 0.97, -0.34, z0 * 0.97), Tone(0x6aa24a, "turf", 0.95))
        s.add(np.array([(0, 0.16, 0), (x1, 0.02, z1), (x0, 0.02, z0)]), np.tile([0, 1.0, 0], (3, 1)), np.array([(0, 0), (x1 / 4, z1 / 4), (x0 / 4, z0 / 4)]), np.array([[0, 1, 2]]), G)
    crown(s.m, s.q, [((-0.9, 0.72, -0.3), 0.66), ((-0.35, 0.55, 0.1), 0.44), ((1.1, 0.42, 0.5), 0.36)], LEAF2, 0.19, (3.0, 2.6, 1.0)[s.q], 0.8)
    s.lay(5, 4, 1.5)


def skylamp(s):
    """An iron lamp on a stone foot, its lantern hung from an arm."""
    s.box(-0.24, 0, -0.24, 0.48, 0.42, 0.48, FOOTST, b=0.05, n=n_(s), skip="y")
    s.rod([(0, 0.4, 0), (0, 3.1, 0), (0.12, 3.4, 0), (0.55, 3.45, 0)], 0.06, IRONB, seg=(7, 5, 3)[s.q])
    s.rod([(0.55, 3.45, 0), (0.55, 3.25, 0)], 0.025, IRONB, seg=3)
    s.box(0.37, 2.72, -0.18, 0.36, 0.48, 0.36, Tone(0xffd890, "clean", 0.3, g=1.0), n=0)
    if s.q < 2:
        s.box(0.31, 3.2, -0.24, 0.48, 0.07, 0.48, IRONB, b=0.02, n=n_(s))
        s.box(0.33, 2.66, -0.22, 0.44, 0.06, 0.44, IRONB, n=0)
    s.lay(1.2, 0.7, 3.6)


def skybench(s):
    """A bench of thick planks on two stones, looking out."""
    for x in (-0.65, 0.65):
        s.box(x - 0.16, 0, -0.24, 0.32, 0.4, 0.5, FOOTST, b=0.04, n=n_(s), skip="y")
    s.box(-1.05, 0.4, -0.3, 2.1, 0.1, 0.6, PALEB, b=0.03, n=n_(s))
    for y in (0.7, 0.94):
        s.box(-1.05, y, -0.34, 2.1, 0.17, 0.07, PALEB, b=0.02, n=n_(s))
    for x in (-0.8, 0.8):
        s.box(x - 0.05, 0.45, -0.38, 0.1, 0.68, 0.06, WALNUT, n=0)
    s.lay(2.2, 0.9, 1.2)


def whiterail(s):
    """Four metres of rail: thick posts, two bars, tied with rope."""
    for x in (-1.9, 0.0, 1.9):
        s.box(x - 0.11, -0.25, -0.11, 0.22, 1.3, 0.22, WALNUT, b=0.03, n=n_(s), skip="y")
    for y in (0.45, 0.86):
        s.box(-2, y, -0.05, 4, 0.13, 0.1, PALEB, b=0.02, n=n_(s))
    s.lay(4, 0.3, 1.1)


def baskets(s):
    """Crates off the last airship, a coil of rope, a barrel."""
    for x, z, w, h in ((-0.6, 0, 0.95, 0.75), (0.5, 0.15, 0.75, 0.6)):
        s.cbox(x, 0, z, w, h, w * 0.9, PALEB, b=0.03, n=n_(s))
        for q in (-1, 1):
            s.box(x - w / 2 - 0.02, h / 2 + q * h * 0.32 - 0.05, z + w * 0.43, w + 0.04, 0.1, 0.05, WALNUT, n=0)
    s.cbox(-0.55, 0.75, 0.0, 0.6, 0.5, 0.55, WALNUT, b=0.03, n=n_(s))
    for i in range(3):
        s.torus(1.35, 0.08 + i * 0.13, -0.1, 0.32, 0.07, ROPE, seg=(12, 8, 5)[s.q], tube=4)
    s.lay(2.8, 1.2, 1.3)


def skycrystal(s):
    """A cluster of crystals growing down from the rock, glowing a little: pale blue and violet."""
    for i, (x, z, r, L, lx, lz) in enumerate(((0, 0, 0.8, 5.2, 0.2, 0.1), (1.0, 0.3, 0.5, 3.4, 0.9, 0.2), (-0.9, 0.5, 0.55, 3.9, -0.8, 0.5), (0.2, -0.9, 0.45, 2.8, 0.1, -0.9), (-0.5, -0.5, 0.35, 2.2, -0.9, -0.6))):
        c = Tone([0x7fd8f0, 0xa89cf0, 0x9ce8f4, 0xb8a8f8, 0x84c8f4][i], "clean", 0.12, g=0.42)
        n = 6
        a = np.arange(n) / n * TAU + i
        T, M = [], []
        for q in a:
            T.append((x + math.cos(q) * r, 0.6, z + math.sin(q) * r))
            M.append((x + lx * 0.7 + math.cos(q) * r * 0.86, -L * 0.72, z + lz * 0.7 + math.sin(q) * r * 0.86))
        tip = (x + lx, -L, z + lz)
        for q in range(n):
            w = (q + 1) % n
            s.quad(T[q], T[w], M[w], M[q], c.but(c=[c.c, 0xd8f4ff, c.c][q % 3]))
            s.add(np.array([M[q], M[w], tip]), np.tile(np.cross(np.subtract(M[w], M[q]), np.subtract(tip, M[q])) / max(1e-6, np.linalg.norm(np.cross(np.subtract(M[w], M[q]), np.subtract(tip, M[q])))), (3, 1)), np.array([(0, 0), (0.1, 0), (0.05, 0.2)]), np.array([[0, 1, 2]]), c)
    s.lay(3.4, 3.4, 5)


def skyroots(s):
    """What hangs over the edge: one thick root, thinner ones, ivy with them (y 0 just under the turf, +z out)."""
    for i, (x, L, r) in enumerate(((0, 4.6, 0.17), (0.8, 2.9, 0.1), (-0.8, 3.4, 0.11), (1.5, 1.9, 0.07), (-1.6, 2.1, 0.07))):
        if s.q == 2 and i > 1:
            break
        p = [(x + 0.35 * math.sin(k * 5 + i * 2) * k, 0.3 - L * k, 0.3 + 0.3 * math.sin(k * 4 + i)) for k in np.linspace(0, 1, (8, 5, 3)[s.q])]
        s.rod(p, r, BARKS, seg=(6, 4, 3)[s.q], scale=[1.2, 0.25])
    n = (7, 6, 4)[s.q]
    crown(s.m, s.q, [((-1.5 + 3.0 * i / (n - 1), 0.25 - 1.15 * ((i * 0.618) % 1), 0.35), 0.62 - 0.12 * (i % 3)) for i in range(n)], LEAF2, 0.17, (2.2, 2.2, 1.0)[s.q], 0.95)
    s.lay(3.4, 1.2, 1)


def _cloud(s, seed, W, D, heaps):
    """A cloud of white bricks: heaps in steps with round shoulders and studs on top, flat below (y 0 its foot)."""
    U = 3.0
    nx, nz = int(W / U), int(D / U)
    white = Tone(0xffffff, "clean", 0.95)
    top = np.zeros((nx, nz), int)
    for i in range(nx):
        for j in range(nz):
            x, z = (i + 0.5) / nx, (j + 0.5) / nz
            h = 0.0
            for cx, cz, r, high in heaps:
                h = max(h, high * math.sqrt(max(0.0, 1 - ((x - cx) / r) ** 2 - ((z - cz) / (r * 1.25)) ** 2)))
            top[i, j] = int(round(h))
    for y in range(top.max()):
        for j in range(nz):
            i = 0
            while i < nx:
                if top[i, j] <= y:
                    i += 1
                    continue
                a = i
                while i < nx and top[i, j] > y:
                    i += 1
                c = a
                while c < i:  # (bricks of two and three, never one long slab)
                    e = i if s.q == 2 else min(i, c + 2 + (c + y * 2 + j) % 2)
                    e = i if i - e == 1 else e
                    s.box((c - nx / 2) * U, y * U * 0.9, (j - nz / 2) * U, (e - c) * U, U * 0.9, U, white, b=0.36 if s.q < 2 else 0, n=(2, 1, 0)[s.q])
                    c = e
                if s.q < 2:
                    for q in range(a, i):
                        if top[q, j] == y + 1:
                            s.stud((q + 0.5 - nx / 2) * U, (y + 1) * U * 0.9, (j + 0.5 - nz / 2) * U, white, r=0.85, h=0.5, seg=(12, 7)[s.q])
    s.lay(W, D, 8)


def banka(s):
    """A long bank of cloud."""
    _cloud(s, 1, 48, 21, ((0.3, 0.5, 0.3, 3.4), (0.62, 0.45, 0.3, 2.4), (0.82, 0.6, 0.2, 1.6), (0.12, 0.6, 0.16, 1.4)))


def bankb(s):
    """A round one, higher."""
    _cloud(s, 2, 33, 24, ((0.45, 0.5, 0.36, 4.3), (0.75, 0.55, 0.26, 2.5), (0.18, 0.45, 0.2, 1.7)))


def bankc(s):
    """A thin one, two bricks high."""
    _cloud(s, 3, 39, 15, ((0.35, 0.5, 0.36, 1.6), (0.7, 0.5, 0.3, 2.2)))


def drift(s):
    """One that moves with the wind."""
    _cloud(s, 4, 36, 18, ((0.32, 0.5, 0.32, 2.6), (0.68, 0.5, 0.3, 3.4)))


def airship(s):
    """An airship crossing the sky; nose to +x, y 0 the bag's middle."""
    airship_(s, 20, 3.5, PAINT.but(layer="canvas"), SLATEB.but(layer="canvas"))
    gondola(s, -7.0, 1.7)
    for z in (-1, 1):
        s.rod([(-2.6, -6.2, z * 1.2), (-2.6, -6.2, z * 2.2)], 0.09, IRONB, seg=4)
    s.lay(21, 8, 11)


def skybirds(s):
    """Seven white birds in a line that bends, wings up; heading +x."""
    for i in range(7):
        k = abs(i - 3)
        x, z, y = -k * 1.7, (i - 3) * 1.7, 0.25 * math.sin(i * 1.7)
        t = Tone(0xffffff, "clean", 0.7)
        for sg in (-1, 1):
            s.quad((x + 0.28, y, z), (x - 0.28, y, z), (x - 0.4, y + 0.45, z + sg * 1.0), (x + 0.05, y + 0.45, z + sg * 1.0), t, under=t)
        s.rod([(x + 0.55, y, z), (x - 0.45, y, z)], 0.1, t, seg=(5, 3, 3)[s.q], scale=[0.4, 1])
    s.lay(8, 13, 1)


THINGS = {f.__name__: (f, True) for f in (*NEAR, skytree, skypine, skyblossom, cloudbush, skygrass, skyrock, skypebble, skylamp, skybench, whiterail, baskets, skycrystal, skyroots, airship, skybirds)}
for f in (*BLOCKS, banka, bankb, bankc, drift):
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("skies", THINGS)
