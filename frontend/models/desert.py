"""
The desert market town (phase 36): flat houses of mud brick with beams through their walls, wind towers that catch the
breeze, domes, tents, camels, a fort on its rock, palms round the water; later white arcades and towers of white and gold.
blender -b -P models/desert.py -- <raw out> [draft] [only=mudA,palm]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
import kit  # noqa: E402

MUD = Tone(0xc98f5c, "concrete", 0.95)
PMUD = Tone(0xffffff, "concrete", 1.0)  # (1.0: takes each copy's colour)
LIMEW = Tone(0xf6efe0, "concrete", 0.8)
GOLD = Tone(0xe0a93c, "clean", 0.3, 0.9)
TURQ = Tone(0x1f9a9a, "clean", 0.35)
DOORW = Tone(0x6a4022, "planks", 0.6)
STICK = Tone(0x6e4a2c, "wood", 0.75)
CLOTHS = [0xc8372d, 0x1f8a8a, 0xe89a2c, 0x7a2f6a, 0x2f5fa8]
RUG = Tone(0xb8322a, "weave", 0.9)
CURTAIN = Tone(0xffffff, "curtain", 1.0)
CAMEL = Tone(0xd1a066, "canvas", 0.9)


def beams(s, W, y, n, out=0.45, r=0.085):
    """The ends of the roof's poles, through the wall."""
    if s.q == 2:
        return
    with s.trim():
        for i in range(n):
            x = -W / 2 + (i + 0.5) * W / n
            s.rod([(x, y, -0.05), (x, y, out)], r, STICK, seg=6 if s.q == 0 else 3)


def rim(s, w, d, y, h=0.75, tone=PMUD, horns=True):
    """The edge of a flat mud roof: a thick soft parapet with raised corners."""
    s.parapet(w + 0.08, d + 0.08, y - 0.07, h + 0.07, t=0.4, tone=tone, roof=Tone(0xb98a5c, "concrete", 0.95))
    if horns and s.q < 2:
        for x in (-1, 1):
            for z in (-1, 1):
                s.cbox(x * (w / 2 - 0.36), y + h - 0.05, z * (d / 2 - 0.36), 0.72, 0.6, 0.72, tone, b=0.16, n=2 if s.q == 0 else 0)


def slit(s, x, y, w, h, frame=STICK, lattice=False):
    """A small deep window with a wooden lintel."""
    s.pane(x, y, w, h, 0.02)
    if s.q == 2:
        return
    with s.trim():
        s.box(x - w / 2 - 0.12, y + h, 0, w + 0.24, 0.16, 0.12, frame, b=0.02, n=n_(s), skip="z")
        s.box(x - w / 2 - 0.08, y - 0.1, 0, w + 0.16, 0.1, 0.14, frame, b=0.02, n=n_(s), skip="z")
        if lattice and s.q == 0:
            for i in range(1, 5):
                s.box(x - w / 2 + i * w / 5 - 0.02, y, 0.03, 0.04, h, 0.04, frame, n=0, skip="z")
            for i in range(1, 6):
                s.box(x - w / 2, y + i * h / 6 - 0.02, 0.03, w, 0.04, 0.04, frame, n=0, skip="z")


def plain(s, w, d, y0, y1, tone=PMUD, sides="fbrl"):
    for side in sides:
        at, W = s.face(side, w, d)
        with at:
            s.quad((-W / 2, y0, 0), (W / 2, y0, 0), (W / 2, y1, 0), (-W / 2, y1, 0), tone, cut=5 if s.q == 0 else 1)


def under(u, v, t=0.03):
    """How far a cloth's other side lies below it: nothing at its edges, so the two meet there."""
    k = t * np.clip(np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) * 12, 0, 1)
    return np.stack([k * 0, k, k * 0], -1)


def cloth(s, x, y, z, w, d, c, sag=0.35, stripes=True):
    """A piece of cloth stretched between four points, sagging in the middle; seen from both sides."""
    k = (8, 4, 2)[s.q]
    n = 6 if stripes and s.q < 2 else 1
    for i in range(n):
        a, b = i / n, (i + 1) / n
        f = lambda u, v, a=a, b=b: np.stack([x + (a + (b - a) * u - 0.5) * w, y - sag * np.sin(np.pi * np.clip(a + (b - a) * u, 0, 1)) * np.sin(np.pi * v), z + (0.5 - v) * d], -1)
        t = Tone(c if i % 2 == 0 else 0xf4e8d0, "canvas", 0.85)
        s.sheet(f, max(1, k // n) if n > 1 else k, k, t)
        s.sheet(lambda u, v, f=f, a=a, b=b: f(u, 1 - v) - under(a + (b - a) * u, v), max(1, k // n) if n > 1 else k, k, t.but(c=0xa8906c if i % 2 else c))


def pot(s, x, z, r=0.3, y=0.0, c=0xb5623a):
    with s.at(x, y, z):
        s.lathe([(r * 0.55, 0), (r, r), (r * 0.8, r * 1.75), (r * 0.5, r * 2.1), (r * 0.62, r * 2.35), (0, r * 2.35)], Tone(c, "concrete", 0.8), r=0.03, n=1, seg=(14, 7, 5)[s.q])


def mudA(s):
    """A family's house: two floors, the upper one smaller, a stair outside, a cloth over the roof terrace, a rug airing."""
    w, d, h1, h2 = 9.6, 8.0, 3.5, 3.0
    plain(s, w, d, 0, h1)
    rim(s, w, d, h1, 0.8)
    x2, w2, d2 = -w * 0.2, w * 0.58, d * 0.74
    with s.at(x2, 0, -d * 0.1):
        plain(s, w2, d2, h1 + 0.02, h1 + h2 + 0.1)
        rim(s, w2, d2, h1 + h2, 0.65)
        at, W = s.face("f", w2, d2)
        with at:
            beams(s, W, h1 + h2 - 0.3, 6)
            slit(s, W * 0.24, h1 + 1.2, 0.8, 1.1)
            s.door(-W * 0.2, h1 + 0.1, 1.0, 2.0, tone=TURQ, steps=0, light=False)
        at, W = s.face("r", w2, d2)
        with at:
            slit(s, 0, h1 + 1.3, 0.7, 1.0)
    at, W = s.face("f", w, d)
    with at:
        beams(s, W, h1 - 0.35, 10)
        arched(s, -W * 0.18, 0.02, 1.35, 2.35, STICK, point=0.35, z=0.04, layer=DOORW, pane=False)
        slit(s, W * 0.14, 1.3, 0.9, 1.1, lattice=True)
        slit(s, W * 0.36, 1.3, 0.9, 1.1, lattice=True)
        slit(s, -W * 0.4, 1.5, 0.6, 0.9)
        if s.q < 2:  # a rug over the edge of the roof
            s.box(W * 0.2, h1 - 0.75, 0.02, 1.5, 1.7, 0.06, RUG, b=0.02, n=n_(s))
            for k in (0.25, 0.75, 1.25):
                s.box(W * 0.2 - 0.005, h1 - 0.75 + k, 0.03, 1.51, 0.12, 0.06, Tone(0xf0c25a, "weave", 0.9), n=0)
    for side in "rlb":
        at, W = s.face(side, w, d)
        with at:
            beams(s, W, h1 - 0.35, 8)
            for x in (-W * 0.25, W * 0.2):
                slit(s, x, 1.4, 0.7, 1.0)
    # The stair, up the right side.
    n = 9
    with s.at(w / 2, 0, 0):
        for i in range(n if s.q < 2 else 3):
            m = n if s.q < 2 else 3
            s.box(0, 0, d / 2 - 0.4 - (i + 1) * 5.4 / m, 1.2, (i + 1) * h1 / m, 5.4 / m, PMUD, b=0.04, n=n_(s), skip="x")
    # The terrace: a cloth on poles, pots.
    if s.q < 2:
        cx, cz = w * 0.31, d * 0.05
        for a in (-1, 1):
            for b in (-1, 1):
                s.rod([(cx + a * 1.35, h1, cz + b * 2.3), (cx + a * 1.35, h1 + 2.4, cz + b * 2.3)], 0.05, STICK, seg=5 if s.q == 0 else 3)
        cloth(s, cx, h1 + 2.4, cz, 2.9, 4.8, CLOTHS[0])
        for x, z, r in ((-w * 0.42, d / 2 + 0.5, 0.36), (-w * 0.34, d / 2 + 0.4, 0.26), (w * 0.47, d / 2 + 0.45, 0.32)):
            pot(s, x, z, r)
    s.lay(w + 2.2, d + 1.2, h1 + h2 + 1.2)


def tent(s):
    """A wide tent of dark cloth with bright bands, open in front: rugs, cushions, a brass pot on a tray."""
    c = PCLOTH
    k = (12, 7, 4)[s.q]
    W, D = 7.6, 5.0

    def top(u, v):
        x = (u - 0.5) * W
        peak = 2.1 + 0.85 * np.abs(np.cos(u * math.pi * 2)) ** 1.5
        y = 1.15 + (peak - 1.15) * np.sin(np.clip(v, 0, 1) * math.pi) ** 0.8
        return np.stack([x, np.where(v > 0.99, 0.25, y), (0.5 - v) * D], -1)
    bands = 5 if s.q < 2 else 1
    for i in range(bands):
        a, b = i / bands, (i + 1) / bands
        f = lambda u, v, a=a, b=b: top(u, a + (b - a) * v)
        t = c if i % 2 == 0 else Tone(0xf0dcb0, "canvas", 0.9)
        s.sheet(f, k, 2 if s.q < 2 else 5, t)
        s.sheet(lambda u, v, f=f, a=a, b=b: f(1 - u, v) - under(u, a + (b - a) * v), k, 2 if s.q < 2 else 5, t.but(c=0x8a5a44) if i % 2 == 0 else t)
    for e in (0.0, 1.0):  # its ends, up to the cloth
        for sg in (-1, 1):
            def end(u, v, e=e, sg=sg):
                q = 0.36 + 0.63 * (u if sg > 0 else 1 - u)
                P = top(np.full_like(u, e), q)
                P[..., 1] = np.maximum(P[..., 1], 0.3) * v
                P[..., 0] += sg * 0.02
                return P
            s.sheet(end, (8, 5, 3)[s.q], 1, c if (sg > 0) == (e > 0.5) else c.but(c=0x8a5a44))
    if s.q < 2:
        for x in (-W / 2, -W / 4, 0, W / 4, W / 2):
            s.rod([(x, 0, D / 2), (x, 1.2, D / 2)], 0.05, STICK, seg=4)
            s.rod([(x, 1.15, D / 2), (x * 1.05, 0.02, D / 2 + 1.3)], 0.02, ROPE, seg=3)
        s.cbox(0, 0, -0.1, W - 0.6, 0.06, D - 1.0, RUG, b=0.02, n=0)
        for i in range(3):
            s.cbox((i - 1) * 2.2, 0.06, -0.1, 0.35, 0.025, D - 1.1, Tone(0xf0c25a, "weave", 0.9), n=0)
        for i, x in enumerate((-2.7, -1.5, 1.4, 2.6)):
            s.cbox(x, 0.07, -1.2, 0.95, 0.36, 0.7, Tone(CLOTHS[i], "weave", 0.9), b=0.14, n=n_(s))
        s.cyl(0, 0.07, 0.4, 0.5, 0.18, BRASS, seg=14 if s.q == 0 else 7, n=1)
        pot(s, 0.01, 0.4, 0.17, 0.24, 0xd3a144)
        s.ball(0, 1.75, 0.6, 0.15, LAMP, seg=8, rings=6)
    s.lay(W + 0.4, D + 2.4, 3)


def fort(s):
    """The landmark: a fort of red mud, four fat round towers, battlements like teeth, one great door, a flag."""
    F = Tone(0xb5673e, "concrete", 0.95)
    w, d, h = 24.0, 17.0, 9.5
    plain(s, w, d, -2, h, F)
    s.quad((-w / 2, h - 0.9, d / 2), (w / 2, h - 0.9, d / 2), (w / 2, h - 0.9, -d / 2), (-w / 2, h - 0.9, -d / 2), F)
    for side in "fbrl":
        at, W = s.face(side, w, d)
        with at:
            s.box(-W / 2, h - 0.9, -0.7, W, 0.95, 0.8 if s.q < 2 else 0.95, F, b=0.06, n=n_(s), skip="y")
            n = int(W / 1.7)
            for i in range(n if s.q < 2 else 0):
                x = -W / 2 + (i + 0.5) * W / n
                s.cbox(x, h, -0.35, 1.0, 0.6, 0.65, F, b=0.1, n=n_(s))
                s.cbox(x, h + 0.55, -0.35, 0.5, 0.45, 0.6, F, b=0.1, n=n_(s))
            for i in range(int(W / 3.4)):
                x = (i - (int(W / 3.4) - 1) / 2) * 3.2
                if side == "f" and abs(x) < 3.4:
                    continue
                s.quad((x - 0.14, h - 4.4, 0.03), (x + 0.14, h - 4.4, 0.03), (x + 0.14, h - 3.0, 0.03), (x - 0.14, h - 3.0, 0.03), Tone(0x3a2218, "clean", 0.9))
            beams(s, W, h - 1.6, int(W / 1.5), out=0.5, r=0.1)
    sg = (28, 14, 8)[s.q]
    for x in (-1, 1):
        for z in (-1, 1):
            with s.at(x * w / 2, 0, z * d / 2):
                s.lathe(None, F, smooth=[(4.0, -2), (3.7, 2), (3.35, 7), (3.2, 11.5), (3.45, 12.2), (3.45, 12.6)], seg=sg)
                s.cyl(0, 12.3, 0, 3.3, 0.02, F, seg=sg, n=1)
                n = 11
                for i in range(n if s.q < 2 else 0):
                    a = i / n * TAU
                    with s.at(math.cos(a) * 3.1, 12.55, math.sin(a) * 3.1, ry=-a):
                        s.cbox(0, 0, 0, 0.6, 0.62, 1.05, F, b=0.1, n=n_(s))
                        s.cbox(0, 0.55, 0, 0.55, 0.45, 0.5, F, b=0.1, n=n_(s))
                if s.q == 2:
                    s.cyl(0, 12.5, 0, 3.2, 0.9, F, seg=8, n=1)
                for a in (0.5, 1.4, 2.4, 3.8, 5.2):
                    with s.at(0, 0, 0, ry=a):
                        s.quad((-0.14, 8.0, 3.37), (0.14, 8.0, 3.37), (0.14, 9.4, 3.33), (-0.14, 9.4, 3.33), Tone(0x3a2218, "clean", 0.9))
    at, W = s.face("f", w, d)
    with at:
        s.box(-3.2, -2, 0, 6.4, h + 4.2, 1.3, F, b=0.12, n=n_(s), skip="z")
        arched(s, 0, 0.0, 3.4, 6.2, LIMEW, depth=0.3, z=1.36, layer=DOORW, pane=False)
        for i in range(4 if s.q < 2 else 0):
            s.cbox(-2.4 + i * 1.6, h + 2.2, 0.65, 0.9, 0.7, 1.1, F, b=0.1, n=n_(s))
        for x in (-1.6, 1.6):
            slit(s, x, 8.2, 0.7, 1.5)
    s.cbox(3.0, h - 0.95, -2.5, 7.0, 6.4, 6.4, F, b=0.12, n=n_(s))
    with s.at(3.0, 0, -2.5):
        for side in "fbrl":
            at, W = s.face(side, 7.0, 6.4)
            with at:
                for x in (-1.9, 0, 1.9):
                    arched(s, x, h + 1.9, 1.0, 1.9, LIMEW, depth=0.1)
                if s.q < 2:
                    for i in range(5):
                        s.cbox((i - 2) * 1.45, h + 5.4, -0.35, 0.8, 0.7, 0.6, F, b=0.1, n=n_(s))
    if s.q < 2:
        s.rod([(3.0, h + 5.4, -2.5), (3.0, h + 11, -2.5)], 0.08, STICK, seg=5)
        s.quad((3.05, h + 9.2, -2.5), (6.2, h + 9.0, -2.4), (6.2, h + 10.7, -2.4), (3.05, h + 10.9, -2.5), Tone(0x1f8a8a, "canvas", 0.8), under=Tone(0x1f8a8a, "canvas", 0.8))
    s.lay(w + 7, d + 7, h + 8)


# ---------- Animals, plants and small things ----------

def _camel(s, y):
    """Its body, head toward +x, its belly's middle at height y; the copy's colour is the saddle cloth's."""
    k = dict(seg=(16, 9, 6)[s.q], rings=(10, 6, 4)[s.q])
    s.ball(0, y, 0, 0.62, CAMEL, sx=1.75, sy=0.95, sz=0.85, **k)
    s.ball(-0.08, y + 0.62, 0, 0.5, CAMEL, sx=1.0, sy=1.05, sz=0.7, **k)
    neck = [(0.85, y + 0.05, 0), (1.3, y - 0.05, 0), (1.62, y + 0.35, 0), (1.72, y + 0.95, 0)]
    s.rod(neck, 0.21, CAMEL, seg=(9, 6, 4)[s.q], scale=[1.35, 1.15, 0.95, 0.85])
    s.ball(1.88, y + 1.05, 0, 0.23, CAMEL, sx=1.6, sy=0.9, sz=0.85, **k)
    if s.q < 2:
        s.ball(2.16, y + 0.97, 0, 0.15, CAMEL.but(c=0xb98650), sx=1.1, seg=8, rings=6)
        for z in (-0.13, 0.13):
            s.rod([(1.7, y + 1.2, z), (1.64, y + 1.38, z * 1.2)], 0.05, CAMEL, seg=4)
            s.ball(1.98, y + 1.13, z * 1.35, 0.035, DARK, seg=5, rings=4)
        s.rod([(-1.02, y + 0.15, 0), (-1.2, y - 0.4, 0)], 0.045, CAMEL.but(c=0x9a6c3e), seg=4)
        s.rod([(1.62, y + 0.88, 0.16), (1.0, y + 0.55, 0.3), (0.35, y + 0.6, 0.3)], 0.02, RUG, seg=3)
    # Its cloth, over the back, with a pack on each side.
    f = lambda u, v: np.stack([(0.5 - u) * -1.15 - 0.05, y + 0.32 + 0.9 * np.sin(v * math.pi) ** 0.55 - 0.32 * (1 - np.sin(v * math.pi)), (0.5 - v) * 1.36], -1)
    s.sheet(f, (6, 3, 2)[s.q], (12, 7, 5)[s.q], PCLOTH, double=0.0)
    s.sheet(lambda u, v: f(1 - u, v) - under(u, v), (6, 3, 2)[s.q], (12, 7, 5)[s.q], PCLOTH)
    for z in (-0.72, 0.72):
        s.cbox(-0.1, y - 0.35, z, 0.95, 0.6, 0.34, Tone(0x9c4a2c, "weave", 0.9), b=0.12 if s.q == 0 else 0, n=n_(s))


def camel(s):
    """A walking camel without its legs (they swing on their own: camelleg)."""
    _camel(s, 1.85)
    s.lay(3.6, 1.3, 3.2)


def camelleg(s):
    """One leg, hanging from the hip at 0."""
    s.rod([(0, 0.15, 0), (0.05, -0.65, 0), (-0.02, -1.38, 0)], 0.16, CAMEL, seg=(8, 5, 4)[s.q], scale=[1.25, 0.8, 0.6])
    s.ball(0.05, -1.42, 0, 0.15, CAMEL.but(c=0xa87a48), sx=1.2, sy=0.55, seg=(8, 5, 4)[s.q], rings=4)
    s.lay(0.5, 0.4, 1.5)


def camelrest(s):
    """A camel lying down, legs folded under it."""
    _camel(s, 0.68)
    for x in (-0.65, 0.62):
        for z in (-0.42, 0.42):
            s.rod([(x - 0.35, 0.14, z), (x + 0.4, 0.14, z * 1.1)], 0.15, CAMEL, seg=(7, 5, 3)[s.q])
    s.lay(3.6, 1.5, 2.1)


def _frond(L, a, lift, droop, n):
    t = np.linspace(0, 1, n + 1)
    r = L * (t - 0.12 * t ** 3)
    y = L * (lift * t - droop * t ** 2.2)
    return np.stack([np.cos(a) * r, y, np.sin(a) * r], 1)


def palm(s):
    """A date palm: a ringed trunk that leans, a crown of long feathers, bunches of dates under it."""
    s.rng = s.m.rng
    H, lean = 7.4, 0.9
    ys = np.linspace(0, 1, (15, 6, 3)[s.q])
    path = np.stack([lean * ys ** 1.7, H * ys, 0 * ys], 1)
    prof = 0.24 - 0.07 * ys + 0.12 * np.exp(-ys * 9)
    if s.q == 0:
        prof = prof * (1 + 0.1 * np.where(np.arange(len(ys)) % 2, 1, -1))
    s.rod(path, 1.0, Tone(0x8f6d48, "bark", 0.95), seg=(12, 6, 4)[s.q], scale=list(prof))
    tip = path[-1]
    dark, mid, light = (np.array(kit.lin(c)) for c in (0x2f5a2c, 0x5c8f3c, 0xa6c25a))
    tone = Tone(0x5c8f3c, "pine", 0.7, skin="leaf")
    n = (30, 17, 9)[s.q]
    for i in range(n):
        k = i / n
        a = i * 2.39996 + s.rng.random() * 0.3
        up = 1.15 - 1.35 * k + s.rng.random() * 0.12
        L = 3.0 * (0.82 + 0.28 * math.sin(k * math.pi))
        m = (9, 4, 2)[s.q]
        sp = _frond(L, a, up, 0.72 + 0.45 * k, m) + tip
        side = np.array([-math.sin(a), 0, math.cos(a)])
        t = np.linspace(0, 1, m + 1)
        wide = 0.62 * np.sin(np.clip(t * 0.93 + 0.07, 0, 1) * math.pi) ** 0.6 + 0.03
        for sg in (-1, 1):
            if s.q == 0:  # leaflets
                for j in range(18):
                    f = 0.12 + 0.86 * j / 18
                    p = np.array([np.interp(f, t, sp[:, c]) for c in range(3)])
                    q = np.array([np.interp(min(1, f + 0.12), t, sp[:, c]) for c in range(3)])
                    w = 0.75 * math.sin(min(1, f * 0.9 + 0.1) * math.pi) ** 0.6 + 0.12
                    e = q + sg * side * w + (0, -0.22 * w, 0)
                    b = (q - p) * 0.42
                    P_ = np.array([p, p + b, e])
                    C = np.stack([dark + (mid - dark) * 0.7, mid, light])
                    s.add(P_, np.tile([0.25 * math.cos(a), 1.0, 0.25 * math.sin(a)], (3, 1)), P_[:, [0, 2]], np.array([[0, 1, 2]] if sg < 0 else [[0, 2, 1]]), tone, C=C)
            else:
                P_ = np.concatenate([sp, sp + sg * side * wide[:, None] + np.stack([0 * t, -0.3 * wide, 0 * t], 1)])
                F = []
                for j in range(m):
                    q = [j, j + 1, m + 2 + j, m + 1 + j]
                    F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if sg < 0 else [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
                C = np.concatenate([np.tile(dark + (mid - dark) * 0.5, (m + 1, 1)), np.tile(mid + (light - mid) * 0.5, (m + 1, 1))])
                s.add(P_, np.tile([0.25 * math.cos(a), 1.0, 0.25 * math.sin(a)], (len(P_), 1)), P_[:, [0, 2]], np.array(F), tone, C=C)
    if s.q < 2:
        for i in range(5):
            a = i * 1.3 + 0.4
            s.ball(tip[0] + math.cos(a) * 0.4, tip[1] - 0.45, math.sin(a) * 0.4, 0.26, Tone(0xc8762c, "gravel", 0.7), sy=1.5, seg=8 if s.q == 0 else 5, rings=6 if s.q == 0 else 4)
    s.lay(4.4, 4.4, 8.4)


def scrub(s):
    """Dry grass and thorn, the colour of straw."""
    n = (70, 22, 8)[s.q]
    a = s.rng.random(n) * TAU
    r = np.sqrt(s.rng.random(n)) * 0.6
    at = np.stack([np.cos(a) * r, 0 * a, np.sin(a) * r], 1)
    d = np.stack([np.cos(a) * 0.9, 0 * a + 1.0, np.sin(a) * 0.9], 1) + s.rng.normal(size=(n, 3)) * 0.15
    u = s.rng.random((n, 1))
    lo, hi = np.array([0.34, 0.27, 0.08]), np.array([0.66, 0.5, 0.2])
    P.leaves(s.m, at, d, (0.8, 1.0, 1.3)[s.q], lo + (hi - lo) * u, long=(7, 4.5, 3)[s.q], fold=0.15, droop=0.35, soft=d)
    s.lay(1.4, 1.4, 0.8)


def reeds(s):
    """Green reeds at the water's edge."""
    n = (60, 20, 8)[s.q]
    a = s.rng.random(n) * TAU
    r = np.sqrt(s.rng.random(n)) * 0.7
    at = np.stack([np.cos(a) * r, 0 * a, np.sin(a) * r], 1)
    d = np.stack([np.cos(a) * 0.25, 0 * a + 1.4, np.sin(a) * 0.25], 1) + s.rng.normal(size=(n, 3)) * 0.1
    u = s.rng.random((n, 1))
    lo, hi = np.array([0.08, 0.24, 0.05]), np.array([0.4, 0.55, 0.14])
    P.leaves(s.m, at, d, (1.7, 1.9, 2.2)[s.q], lo + (hi - lo) * u, long=(9, 6, 4)[s.q], fold=0.15, droop=0.3, soft=d)
    s.lay(1.5, 1.5, 1.7)


def mudwall(s):
    """A low garden wall of mud, four units long, its top rounded by hands."""
    s.box(-2, -0.05, -0.2, 4, 1.05, 0.4, MUD, b=0.14 if s.q < 2 else 0, n=(3, 1, 0)[s.q])
    s.lay(4, 0.4, 1.0)


def rugs(s):
    """Rugs for sale, hung over two long poles."""
    for x in (-2.3, 0, 2.3):
        s.rod([(x, 0, -0.5), (x, 2.1, 0)], 0.055, STICK, seg=5 if s.q == 0 else 3)
        s.rod([(x, 0, 0.5), (x, 2.1, 0)], 0.055, STICK, seg=5 if s.q == 0 else 3)
    s.rod([(-2.5, 2.1, 0), (2.5, 2.1, 0)], 0.06, STICK, seg=5 if s.q == 0 else 3)
    for i, x in enumerate((-1.75, -0.6, 0.6, 1.75)):
        c = CLOTHS[(i * 2) % 5]
        with s.at(x, 0.45, 0.09):
            s.box(-0.5, 0, 0, 1.0, 1.7, 0.06, Tone(c, "weave", 0.9), b=0.02, n=n_(s))
            if s.q < 2:
                s.box(-0.36, 0.2, 0.02, 0.72, 1.3, 0.06, Tone(0xf0d49a, "weave", 0.9), n=0)
                s.box(-0.24, 0.36, 0.03, 0.48, 0.98, 0.07, Tone(CLOTHS[(i * 2 + 1) % 5], "weave", 0.9), n=0)
        s.box(x - 0.5, 0.95, -0.15, 1.0, 1.2, 0.05, Tone(c, "weave", 0.9), n=0)
    s.lay(5.2, 1.1, 2.2)


def pots(s):
    """Clay jars of three sizes."""
    for x, z, r, c in ((-0.6, 0, 0.42, 0xb5623a), (0.3, -0.25, 0.5, 0xc4774a), (0.95, 0.25, 0.3, 0xa8552f), (0.2, 0.5, 0.26, 0xd08a5a)):
        pot(s, x, z, r, 0, c)
    s.lay(2.4, 1.5, 1.2)


def well(s):
    """A round stone well with a wheel on a frame, a rope and a bucket."""
    sg = (22, 10, 7)[s.q]
    s.lathe([(1.15, 0), (1.1, 0.9), (0.85, 0.95), (0.8, 0.3), (0, 0.3)], Tone(0xd9b98c, "stone", 0.9), r=0.06, n=1, seg=sg)
    for x in (-1.0, 1.0):
        s.rod([(x, 0, 0), (x * 0.9, 2.5, 0)], 0.08, STICK, seg=5 if s.q == 0 else 3)
    s.rod([(-1.1, 2.4, 0), (1.1, 2.4, 0)], 0.08, STICK, seg=5 if s.q == 0 else 3)
    if s.q < 2:
        with s.at(0, 2.4, 0, rz=math.pi / 2):
            s.torus(0, 0, 0, 0.36, 0.06, STICK, seg=16 if s.q == 0 else 8, tube=5)
        s.rod([(0, 2.05, 0.36), (0, 1.35, 0.36)], 0.02, ROPE, seg=3)
        s.cyl(0, 1.0, 0.36, 0.2, 0.36, DOORW, top=0.24, seg=10 if s.q == 0 else 6, n=1)
    s.lay(2.4, 2.4, 2.6)


# ---------- The city ----------

from desert_town import BLOCKS, FAR, NEAR  # noqa: E402

THINGS = {f.__name__: (f, True) for f in (
    *NEAR, *FAR, tent, fort, camel, camelleg, camelrest, palm, scrub, reeds, mudwall, rugs, pots, well)}
for f in BLOCKS:
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("desert", THINGS)
