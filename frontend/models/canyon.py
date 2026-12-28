"""
The red canyon (phase 41): cactus and juniper and yellow flowers, mesas in layers, balloons, a rope bridge.
blender -b -P models/canyon.py -- <raw out> [draft] [only=balloon]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import crown, export_place  # noqa: E402
from canyon_town import *  # noqa: E402,F401,F403
from canyon_town import BLOCKS, CREAMW, IRONB_, LAMP_, MUST, NEAR, PALEW, RED, ROCKC, ROCKD, ROCKR, RUSTT, TIMBER, TINR, TURQ, beds, cart, windrose  # noqa: E402
from flora import rush  # noqa: E402

CACT = Tone(0x4f8a4a, "turf", 0.8)
CACTL = Tone(0x86b858, "turf", 0.8)


def arm(s, pts, r, tone=CACT):
    """A ribbed green arm with a round end."""
    p = np.array(pts, float)
    s.rod(p, r, tone, seg=(12, 7, 5)[s.q])
    s.ball(*p[-1], r * 0.99, tone, seg=(12, 7, 5)[s.q], rings=(6, 4, 3)[s.q])
    if s.q == 0:
        for i in range(8):  # pale ribs
            a = i / 8 * TAU
            d = np.gradient(p, axis=0)
            d /= np.linalg.norm(d, axis=1, keepdims=True)
            u = np.cross(d, [0, 0, 1.0])
            u /= np.maximum(1e-6, np.linalg.norm(u, axis=1, keepdims=True))
            v = np.cross(d, u)
            s.rod(p + (u * math.cos(a) + v * math.sin(a)) * r * 0.97, 0.03, CACTL, seg=3, caps=False)


def cactus(s):
    """A tall one with three arms, a pink flower on top."""
    arm(s, [(0, 0, 0), (0, 2.2, 0), (0.03, 4.6, 0)], 0.42)
    arm(s, [(0.2, 1.7, 0), (0.95, 1.75, 0.1), (1.2, 2.2, 0.12), (1.22, 3.5, 0.12)], 0.27)
    arm(s, [(-0.2, 2.3, 0), (-0.9, 2.35, -0.1), (-1.1, 2.8, -0.1), (-1.12, 3.8, -0.1)], 0.25)
    if s.q < 2:
        arm(s, [(0, 2.0, 0.2), (0.1, 2.0, 0.75), (0.1, 2.4, 0.95), (0.1, 3.0, 0.95)], 0.2)
    for x, y, z in ((0.03, 5.02, 0), (1.22, 3.78, 0.12), (-1.12, 4.06, -0.1)):
        for i in range((6, 4, 3)[s.q]):
            a = i / (6, 4, 3)[s.q] * TAU
            s.ball(x + math.cos(a) * 0.12, y, z + math.sin(a) * 0.12, 0.1, Tone(0xf0508a, "clean", 0.7), seg=5, rings=3)
    s.lay(3.0, 1.8, 5.2)


def pads(s):
    """A cactus of flat round pads with yellow flowers."""
    P = [(0, 0.45, 0, 0.5, 0), (0.5, 1.05, 0.1, 0.45, 0.5), (-0.5, 1.1, 0, 0.45, -0.5), (0.1, 1.35, -0.05, 0.42, 0.1), (0.85, 1.75, 0.15, 0.36, 0.3), (-0.8, 1.8, 0.1, 0.36, -0.2), (-0.2, 2.0, 0, 0.34, -0.1), (0.9, 0.5, 0.5, 0.4, 0.6), (-0.9, 0.5, 0.4, 0.4, -0.6)]
    for i, (x, y, z, r, a) in enumerate(P if s.q < 2 else P[:6]):
        with s.at(x, y, z, rz=-a, ry=0.4 * math.sin(i * 2)):
            s.ball(0, 0, 0, r, CACT if i % 3 else CACTL, sy=1.2, sz=0.28, seg=(12, 8, 5)[s.q], rings=(8, 5, 4)[s.q])
            if i > 2:
                for q in (-0.4, 0.2):
                    s.ball(q * r, r * 1.15, 0, 0.1, Tone([0xf4c23a, 0xf0803a][i % 2], "clean", 0.7), seg=5, rings=3)
    s.lay(2.6, 1.4, 2.4)


def juniper(s):
    """An old twisted juniper: grey trunk, dense blue-green pads."""
    B = Tone(0x8a7264, "bark", 0.95)
    s.rod([(0, 0, 0), (0.25, 0.8, 0.1), (-0.1, 1.6, 0), (0.3, 2.5, -0.1)], 0.3, B, seg=(9, 6, 4)[s.q], scale=[1.2, 0.95, 0.75, 0.5])
    s.rod([(0.05, 1.1, 0), (0.9, 1.7, 0.2), (1.4, 2.3, 0.2)], 0.16, B, seg=(7, 4, 3)[s.q], scale=[1, 0.8, 0.5])
    s.rod([(-0.05, 1.5, 0), (-0.9, 2.0, -0.2), (-1.3, 2.5, -0.2)], 0.15, B, seg=(7, 4, 3)[s.q], scale=[1, 0.8, 0.5])
    for i, (x, y, z, r) in enumerate(((0.35, 3.2, -0.1, 1.25), (1.5, 2.6, 0.2, 0.95), (-1.4, 2.8, -0.2, 0.95), (0.1, 2.5, 0.9, 0.8), (0.0, 2.6, -1.0, 0.8))):
        pad(s, x, y, z, r, i)
    s.lay(4.8, 3.8, 4.4)


def pad(s, x, y, z, r, i=0, hues=((0.05, 0.13, 0.09), (0.14, 0.26, 0.14), (0.32, 0.46, 0.24)), size=0.24, dense=None):
    from places import crown as cr
    srgb = lambda v: round(255 * (12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055))
    hues = [sum(srgb(v) << q for v, q in zip(h, (16, 8, 0))) for h in hues]  # (given as light)
    cr(s.m, s.q, [((x, y, z), r)], hues, size, dense or (2.6, 3.0, 1.4)[s.q], 0.72)


def aspen(s):
    """A slim white tree with gold leaves."""
    B = Tone(0xefe8da, "bark", 0.9)
    s.rod([(0, 0, 0), (0.12, 2.5, 0), (0, 5.6, 0.1)], 0.17, B, seg=(9, 5, 4)[s.q], scale=[1.15, 0.85, 0.4])
    for x, y, z, r in ((0.1, 5.4, 0.1, 1.15), (0.6, 4.2, 0.2, 0.95), (-0.6, 4.4, -0.1, 0.95), (0.1, 3.5, -0.5, 0.8)):
        pad(s, x, y, z, r, hues=((0.5, 0.3, 0.05), (0.75, 0.5, 0.07), (0.95, 0.78, 0.2)), size=0.25, dense=(3.0, 3.4, 1.3)[s.q])
    s.lay(3.4, 3.2, 6.6)


def sage(s):
    """Grey-green brush with yellow heads."""
    rush(s, 46, 0.42, 0.75, (0.2, 0.26, 0.17), (0.55, 0.6, 0.42), 0.5, 7, 0.25)
    for i in range((12, 8, 4)[s.q]):
        a, q = i * 2.4, 0.5 * math.sqrt((i + 0.5) / 12)
        s.ball(math.cos(a) * q, 0.62 + 0.12 * (i % 3), math.sin(a) * q, 0.09, Tone([0xf4c23a, 0xf0a83a][i % 2], "turf", 0.9), seg=5, rings=3)
    s.lay(1.5, 1.5, 0.85)


def agave(s):
    """A blue rosette of thick leaves, one with its tall flower."""
    n = (18, 11, 7)[s.q]
    for i in range(n):
        a, k = i * 2.39996, (i + 0.5) / n
        d = np.array([math.cos(a), 0, math.sin(a)])
        l = np.array([-math.sin(a), 0, math.cos(a)])
        L, up = 1.0, 0.25 + 0.95 * k
        b, m, t = d * 0.12, d * 0.55 * (1.1 - 0.5 * k) + (0, 0.32 * up + 0.1, 0), d * L * (1.1 - 0.55 * k) + (0, up, 0)
        c = Tone([0x7fb0a4, 0x95c2b0, 0x6a9c96][i % 3], "turf", 0.75)
        s.quad(b - l * 0.08, m - l * 0.13, m + l * 0.13, b + l * 0.08, c, under=c)
        s.quad(m - l * 0.13, t - l * 0.01, t + l * 0.01, m + l * 0.13, c, under=c)
    s.lay(2.1, 2.1, 1.3)


def agaveflower(s):
    agave(s)
    s.rod([(0, 0.2, 0), (0.05, 4.2, 0)], 0.09, Tone(0x9aa05a, "turf", 0.9), seg=(6, 4, 3)[s.q], scale=[1, 0.6])
    for i in range((9, 6, 4)[s.q]):
        y, a = 2.4 + i * 1.9 / (9, 6, 4)[s.q], i * 2.4
        L = 0.75 * (1 - (y - 2.4) / 2.6)
        s.rod([(0.03, y, 0), (math.cos(a) * L, y + 0.15, math.sin(a) * L)], 0.035, Tone(0x9aa05a, "turf", 0.9), seg=3)
        s.ball(math.cos(a) * L, y + 0.24, math.sin(a) * L, 0.2, Tone(0xf4c23a, "turf", 0.9), sy=0.6, seg=(7, 5, 4)[s.q], rings=4)
    s.lay(2.1, 2.1, 4.5)


def redrock(s):
    """Layered boulders."""
    for i, (x, z, r) in enumerate(((0, 0, 1.3), (1.6, 0.4, 0.75), (-1.3, 0.7, 0.6))):
        beds(s, [(r, 0), (r * 1.06, r * 0.3), (r * 0.96, r * 0.62), (r * 0.72, r * 0.95), (r * 0.4, r * 1.12)], i * 2.0 + 1, k=(14, 9, 6)[s.q], x=x, z=z, wob=0.12, tones=[RED[3], RED[0], RED[1], RED[4], RED[2]])
    s.lay(4.8, 3.2, 1.5)


def ropewalk(s):
    """A rope bridge for people, 18 across: planks that sag between two gates of timber (along z)."""
    L, k = 18.0, (40, 22, 10)[s.q]
    y = lambda q: 0.55 - 0.42 * math.sin(q * math.pi)
    for i in range(k):
        q = (i + 0.5) / k
        s.box(-1.05, y(q) - 0.09, -L / 2 + q * L - L / k * 0.42, 2.1, 0.1, L / k * 0.84, PALEW, n=0)
    for x in (-1.1, 1.1):
        for h in (0.0, 1.05):
            s.rod([(x, y(q) + h, -L / 2 + q * L) for q in np.linspace(0, 1, (14, 8, 5)[s.q])], 0.05, Tone(0xcaa06a, "weave", 0.95), seg=(5, 3, 3)[s.q])
        for i in range((19, 10, 0)[s.q]):
            q = (i + 0.5) / (19, 10, 1)[s.q]
            s.rod([(x, y(q), -L / 2 + q * L), (x, y(q) + 1.05, -L / 2 + q * L)], 0.025, Tone(0xcaa06a, "weave", 0.95), seg=3)
        for z in (-L / 2, L / 2):
            s.rod([(x * 1.12, -0.2, z), (x * 1.12, 2.5, z)], 0.16, TIMBER, seg=(9, 5, 4)[s.q])
            s.ball(x * 1.12, 2.62, z, 0.19, TURQ, seg=(8, 5, 4)[s.q], rings=5)
    for z in (-L / 2, L / 2):
        s.rod([(-1.5, 2.25, z), (1.5, 2.25, z)], 0.12, TIMBER, seg=(8, 5, 4)[s.q])
        s.box(-1.5, -0.1, z - 0.9, 3.0, 0.55, 1.8, ROCKR, b=0.05, n=n_(s), skip="y")
    s.lay(3.2, 20, 2.8)


def oillamp(s):
    """The canyon's lamp: a peeled post with a crook, a lantern in turquoise."""
    s.rod([(0, 0, 0), (0.03, 3.4, 0), (0.25, 3.8, 0), (0.75, 3.85, 0)], 0.1, TIMBER, seg=(8, 5, 3)[s.q])
    s.cyl(0, 0, 0, 0.3, 0.3, ROCKR, top=0.22, seg=(9, 6, 5)[s.q], n=n_(s))
    s.rod([(0.7, 3.8, 0), (0.7, 3.5, 0)], 0.025, IRONB_, seg=3)
    s.cyl(0.7, 3.0, 0, 0.17, 0.42, LAMP_, seg=(9, 6, 4)[s.q], n=0)
    s.cyl(0.7, 3.42, 0, 0.3, 0.2, TURQ, top=0.05, seg=(9, 6, 4)[s.q], n=0)
    s.cyl(0.7, 2.92, 0, 0.2, 0.08, TURQ, seg=(9, 6, 4)[s.q], n=0)
    s.lay(1.4, 0.7, 4.0)


def firering(s):
    """Stones round a fire, two logs to sit on."""
    for i in range((10, 7, 5)[s.q]):
        a = i / (10, 7, 5)[s.q] * TAU
        s.ball(math.cos(a) * 0.62, 0.12, math.sin(a) * 0.62, 0.19, Tone(RED[i % 5], "stone", 0.95), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    for i in range(4):
        a = i * 1.57
        s.rod([(math.cos(a) * 0.42, 0.06, math.sin(a) * 0.42), (0, 0.48, 0)], 0.07, TIMBER, seg=(6, 4, 3)[s.q])
    s.ball(0, 0.3, 0, 0.22, Tone(0xff8a2a, "clean", 0.5, g=1.0), sy=1.5, seg=(7, 5, 4)[s.q], rings=5)
    for sg in (-1, 1):
        s.rod([(-0.9, 0.26, sg * 1.5), (0.9, 0.26, sg * 1.55)], 0.24, TIMBER, seg=(10, 6, 4)[s.q])
    s.lay(2.1, 3.6, 0.8)


def seat(s):
    """A bench of split logs under a lattice of poles."""
    s.box(-1.0, 0.42, -0.28, 2.0, 0.12, 0.56, PALEW, b=0.03, n=n_(s))
    for x in (-0.75, 0.75):
        s.box(x - 0.12, 0, -0.24, 0.24, 0.42, 0.48, ROCKR, b=0.03, n=n_(s))
    for x in (-1.3, 1.3):
        for z in (-0.85, 0.85):
            s.rod([(x, 0, z), (x, 2.6, z)], 0.09, TIMBER, seg=(7, 4, 3)[s.q])
    for z in (-0.85, 0.85):
        s.rod([(-1.7, 2.62, z), (1.7, 2.62, z)], 0.09, TIMBER, seg=(7, 4, 3)[s.q])
    for i in range((12, 7, 4)[s.q]):
        x = -1.6 + i * 3.2 / ((12, 7, 4)[s.q] - 1)
        s.rod([(x, 2.76, -1.2), (x, 2.76, 1.2)], 0.055, PALEW, seg=(5, 3, 3)[s.q])
    s.lay(3.4, 2.5, 2.9)


def polerail(s):
    """Four metres of rail made of poles."""
    for x in (-1.9, 0.0, 1.9):
        s.rod([(x, 0, 0), (x, 0.95, 0)], 0.085, TIMBER, seg=(7, 4, 3)[s.q])
    for y in (0.42, 0.8):
        s.rod([(-2.0, y, 0.03), (2.0, y + 0.02, 0.03)], 0.06, TIMBER, seg=(6, 4, 3)[s.q])
    s.lay(4, 0.3, 1.0)


def orecart(s):
    for z in (-0.55, 0.55):
        s.rod([(-2.2, 0.08, z), (2.2, 0.08, z)], 0.05, IRONB_, seg=(4, 3, 3)[s.q])
    for x in (-1.6, -0.5, 0.5, 1.6):
        s.box(x - 0.11, 0, -0.9, 0.22, 0.09, 1.8, TIMBER, n=0)
    with s.at(0, 0.12, 0):
        cart(s)
    s.lay(4.4, 1.8, 1.7)


def balloon(s):
    """A hot-air balloon in bands of the copy's colour, cream and red; y 0 its basket's floor."""
    k = (28, 16, 10)[s.q]
    v = np.linspace(-1.05, math.pi / 2, (15, 9, 6)[s.q])
    r, y = 5.2 * np.cos(v) ** 0.95, 11.6 + 5.8 * np.sin(v)
    r[-1] = 0.01
    for i in range(k):
        a, b = i / k * TAU, (i + 1) / k * TAU
        t = [PAINT, Tone(0xfaf0dc, "canvas", 0.9), PAINT, Tone(0xd8482f, "canvas", 0.9)][(i // (2 if s.q == 0 else 1)) % 4].but(layer="canvas")
        P, N, U, F = [], [], [], []
        for j in range(len(v)):
            for w, ang in ((0, a), (1, b)):
                P.append((math.sin(ang) * r[j], y[j], math.cos(ang) * r[j]))
                n = np.array([math.sin(ang) * math.cos(v[j]), math.sin(v[j]), math.cos(ang) * math.cos(v[j])])
                N.append(n)
                U.append((i + w, j))
        for j in range(len(v) - 1):
            F += [[j * 2, j * 2 + 1, j * 2 + 3], [j * 2, j * 2 + 3, j * 2 + 2]]
        s.add(np.array(P), np.array(N), np.array(U, float), np.array(F), t)
    r0, y0 = float(r[0]), float(y[0])
    s.cyl(0, y0 - 1.0, 0, r0 * 0.6, 1.1, Tone(0xd8482f, "canvas", 0.9), top=r0 * 1.0, seg=k, n=0)
    for x in (-0.8, 0.8):
        for z in (-0.8, 0.8):
            s.rod([(x, 1.2, z), (x * 1.5, y0 - 0.9, z * 1.5)], 0.035, IRONB_, seg=3)
    s.cbox(0, 0, 0, 2.0, 1.2, 2.0, Tone(0xb8834a, "weave", 0.95), b=0.1, n=n_(s))
    s.torus(0, 1.22, 0, 1.05, 0.09, TIMBER, seg=(12, 8, 6)[s.q], tube=4)
    s.ball(0, 2.6, 0, 0.3, Tone(0xffb03a, "clean", 0.4, g=1.0), sy=1.5, seg=6, rings=4)
    s.lay(10.6, 10.6, 17.5)


def pot(s):
    """Three great clay pots with a zigzag."""
    for x, z, r, c in ((0, 0, 0.5, 0xd8764a), (0.95, 0.3, 0.38, 0xf0c498), (-0.75, 0.45, 0.32, 0x22a39b)):
        with s.at(x, 0, z):
            s.lathe([(r * 0.55, 0), (r, r), (r * 0.95, r * 1.6), (r * 0.5, r * 2.2), (r * 0.62, r * 2.45), (r * 0.45, r * 2.45), (r * 0.4, r * 2.0)], Tone(c, "concrete", 0.9), r=0.03 if s.q == 0 else 0, n=1, seg=(18, 10, 6)[s.q])
            if s.q == 0:
                n = 16
                s.rod([(math.sin(i / n * TAU) * r * 1.02, r * (1.2 + 0.16 * (i % 2)), math.cos(i / n * TAU) * r * 1.02) for i in range(n + 1)], 0.025, Tone(0x7a2f22, "clean", 0.8), seg=3)
    s.lay(2.3, 1.4, 1.3)


THINGS = {f.__name__: (f, True) for f in (*NEAR, windrose, cactus, pads, juniper, aspen, sage, agave, agaveflower, redrock, ropewalk, oillamp, firering, seat, polerail, orecart, balloon, pot)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("canyon", THINGS)
