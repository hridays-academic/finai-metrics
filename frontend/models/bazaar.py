"""
The bazaar town (phase 36): tall painted houses wall to wall, with carved bays, domed look-outs on their roofs and shops
below; cloth over the lanes, spice stalls, lamps on strings, kites; a clock gate; later towers behind stone lace.
blender -b -P models/bazaar.py -- <raw out> [draft] [only=havA,gate]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from places import *  # noqa: E402,F403
from places import export_place  # noqa: E402
from desert import cloth, plain  # noqa: E402
import kit  # noqa: E402

LIMEW = Tone(0xfaf1df, "concrete", 0.8)
SAND = Tone(0xd98f62, "concrete", 0.85)
ROSE = Tone(0xd9775e, "concrete", 0.85)
GOLD = Tone(0xe0a93c, "clean", 0.3, 0.9)
TEAK = Tone(0x74432a, "planks", 0.6)
INDIGO = Tone(0x2f4fa0, "planks", 0.6)
STICK = Tone(0x6e4a2c, "wood", 0.75)
CURTAIN = Tone(0xffffff, "curtain", 1.0)
DECKT = Tone(0xc98a62, "cobble", 0.9)
CLOTHS = [0xe8357a, 0xf28a1e, 0x1fa89a, 0x7b2f9c, 0xf4c52e, 0x2f6fd0]
SPICES = [0xd9482f, 0xf0b42e, 0xc8672c, 0x8a5a2c, 0x6f9a3c, 0xa82f2f, 0xe8d0a0, 0xf28a1e]


def sg(s, a=16, b=8, c=6):
    return (a, b, c)[s.q]


def eave(s, w, d, y, out=0.55, drop=0.3, tone=LIMEW):
    """A thin sloping shade of stone all round (nothing far off)."""
    if s.q == 2:
        return
    a, b = (w / 2, d / 2), (w / 2 + out, d / 2 + out)
    P_ = lambda k, y_: [(-k[0], y_, k[1]), (k[0], y_, k[1]), (k[0], y_, -k[1]), (-k[0], y_, -k[1])]
    I, O = P_(a, y), P_(b, y - drop)
    U, V = P_(a, y - 0.12), P_(b, y - drop - 0.1)
    for i in range(4):
        j = (i + 1) % 4
        s.quad(O[i], O[j], I[j], I[i], tone)
        s.quad(V[i], V[j], O[j], O[i], tone)
        s.quad(U[i], U[j], V[j], V[i], tone)


def lookout(s, x, y, z, w=2.2, h=2.0, tone=LIMEW, top=ROSE):
    """A little pavilion: four posts, a shade, a dome."""
    with s.at(x, y, z):
        if s.q == 2:
            s.cbox(0, 0, 0, w * 0.72, h, w * 0.72, Tone(0x8a5a44, "clean", 0.9), n=0, skip="y")
        else:
            s.cbox(0, 0, 0, w, 0.18, w, tone, b=0.03, n=n_(s))
            for a in (-1, 1):
                for b in (-1, 1):
                    s.cyl(a * w * 0.4, 0.18, b * w * 0.4, 0.11 * w / 2.2, h - 0.18, tone, seg=sg(s, 8, 4), n=1)
        s.cbox(0, h, 0, w * 1.02, 0.22, w * 1.02, tone, b=0.03, n=n_(s))
        eave(s, w, w, h + 0.16, w * 0.17, w * 0.09, tone)
        s.cyl(0, h + 0.2, 0, w * 0.49, 0.13, tone, seg=sg(s, 18, 9), n=1)
        dome(s, 0, h + 0.32, 0, w * 0.47, top, tall=0.95, point=0.25, seg=sg(s, 18, 9), finial=GOLD)


def bay(s, x, y, w, h, out=1.0, tone=LIMEW, top=ROSE, roof=True):
    """A carved window that hangs out over the street, on a stem that grows out of the wall."""
    n = n_(s)
    s.box(x - w / 2, y, 0, w, 0.75, out, tone, b=0.05, n=n, skip="z")
    s.box(x - w / 2, y + h - 0.35, 0, w, 0.35, out, tone, b=0.04, n=n, skip="z")
    k = max(2, int(w / 0.85))
    with s.at(x, 0, 0):
        s.cells(w - 0.1, y + 0.75, 1, h - 1.1, k, tone, kind="room", z=out - 0.08)
        for sd in (-1, 1):
            with s.at(sd * (w / 2 - 0.05), 0, (out - 0.08) / 2, ry=sd * math.pi / 2):
                s.cells(out - 0.08, y + 0.75, 1, h - 1.1, 1, tone, kind="room")
        if s.q < 2:
            for i in range(k + 1):
                s.cyl((i / k - 0.5) * (w - 0.14), y + 0.75, out - 0.07, 0.07, h - 1.1, tone, seg=sg(s, 7, 4), n=1)
            for i in range(3):  # its stem
                q = 1 - (i + 1) * 0.27
                s.box(-w / 2 * q, y - 0.24 * (i + 1), 0, w * q, 0.24, out * q, tone, b=0.03, n=n, skip="z")
            if s.q == 0:  # carved squares under the window
                for i in range(k):
                    s.box((i / k - 0.5) * w + 0.12, y + 0.16, out - 0.02, w / k - 0.24, 0.42, 0.07, top, b=0.02, n=0, skip="z")
        if roof:
            s.quad((-w / 2 - 0.25, y + h - 0.12, out + 0.3), (w / 2 + 0.25, y + h - 0.12, out + 0.3), (w / 2, y + h + 0.16, out - 0.05), (-w / 2, y + h + 0.16, out - 0.05), tone, under=tone if s.q < 2 else None)
            with s.at(0, 0, out * 0.42):
                dome(s, 0, y + h, 0, min(w, out * 2) * 0.46, top, tall=0.9, point=0.25, seg=sg(s, 16, 8), finial=GOLD)


def shops(s, W, g, n, awn, wall, x0=0.0):
    """Open shops side by side: shutters rolled up, a painted board, cloth in front, goods in heaps."""
    cw = W / n
    s.cells(W - 0.2, 0.05, 1, g - 1.0, n, LIMEW, kind="shop", z=0.03)
    s.box(-W / 2, g - 0.95, 0, W, 0.95, 0.14, wall, b=0.02, n=n_(s), skip="z")
    for i in range(n + 1):
        x = -W / 2 + i * cw
        s.box(min(max(x - 0.2, -W / 2), W / 2 - 0.4), 0, 0, 0.4, g - 0.9, 0.32, wall, b=0.04, n=n_(s), skip="z")
    for i in range(n):
        x = -W / 2 + (i + 0.5) * cw
        c = CLOTHS[(awn + i * 2) % 6]
        s.box(x - cw * 0.4, g - 0.86, 0.12, cw * 0.8, 0.66, 0.1, Tone(CLOTHS[(awn + i * 2 + 3) % 6], "clean", 0.6), b=0.03, n=n_(s), skip="z")
        if s.q == 0:
            for j in range(5):  # letters nobody can read
                s.box(x - cw * 0.3 + j * cw * 0.125, g - 0.7, 0.2, cw * 0.075, 0.3 - 0.08 * (j % 2), 0.05, LIMEW, n=0, skip="z")
        s.awning(cw * 0.94, g - 0.95, 1.5, c, drop=0.6, x=x, z=0.16)
        if s.q < 2:
            for k in range(3):
                with s.at(x - cw * 0.28 + k * cw * 0.28, 0, 0.72):
                    s.lathe([(0.3, 0), (0.37, 0.46), (0, 0.46)], ROPE, r=0.03 if s.q == 0 else 0, n=1, seg=sg(s, 10, 5))
                    s.lathe([(0.33, 0.46), (0.02, 0.86), (0, 0.86)], Tone(SPICES[(awn + i * 3 + k) % 8], "gravel", 0.9), r=0.02 if s.q == 0 else 0, n=1, seg=sg(s, 10, 5))


def band(s, w, d, y, tone=LIMEW, h=0.26, out=0.12):
    """A painted course round the house."""
    if s.q == 2:
        return
    for side in "fbrl":
        at, W = s.face(side, w, d)
        with at:
            s.box(-W / 2 - (out if side in "fb" else 0), y, 0, W + (2 * out if side in "fb" else 0), h, out, tone, b=0.02, n=n_(s), skip="z")


def rooftop(s, w, d, h, tone, seed=0):
    """A flat roof people live on: a parapet, water jars, washing."""
    s.parapet(w + 0.08, d + 0.08, h - 0.07, 1.0, t=0.3, tone=tone, roof=DECKT)
    if s.q == 2:
        return
    c = [CLOTHS[(seed + i) % 6] for i in range(5)]
    z = -d * 0.12
    for x in (-w * 0.4, w * 0.12):
        s.rod([(x, h, z), (x, h + 2.1, z)], 0.04, STICK, seg=4)
    s.rod([(-w * 0.4, h + 2.05, z), (-w * 0.14, h + 1.92, z), (w * 0.12, h + 2.05, z)], 0.015, ROPE, seg=3)
    for i in range(4):
        s.box(-w * 0.36 + i * w * 0.115, h + 0.95 + 0.1 * (i % 2), z - 0.02, w * 0.095, 1.0 - 0.1 * (i % 2), 0.04, Tone(c[i], "canvas", 0.85), n=0)


def havA(s):
    """A merchant's house of three floors: shops below, a carved bay with a dome over the door, a look-out on the roof."""
    w, d, g, fh = 8.9, 8.4, 3.9, 3.2
    h = g + 2 * fh
    plain(s, w, d, 0, h, PSTUCCO, sides="brl")
    at, W = s.face("f", w, d)
    with at:
        s.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, h, 0), (-W / 2, h, 0), PSTUCCO, cut=5 if s.q == 0 else 1)
        shops(s, W, g, 2, 0, PSTUCCO)
        bay(s, 0, g + 0.9, 3.0, 3.2, 1.1)
        for j in range(2):
            for x in (-3.1, 3.1) if j == 0 else (-3.1, 0, 3.1):
                arched(s, x, g + j * fh + 0.75, 1.15, 1.95, LIMEW, depth=0.13)
                if s.q < 2:
                    s.box(x - 0.8, g + j * fh + 0.55, 0, 1.6, 0.16, 0.3, LIMEW, b=0.03, n=n_(s), skip="z")
    for side in "rlb":
        at, W = s.face(side, w, d)
        with at:
            for j in range(2):
                for x in (-2.2, 2.2):
                    arched(s, x, g + j * fh + 0.75, 1.0, 1.8, LIMEW, depth=0.1)
    band(s, w, d, g - 0.06)
    band(s, w, d, g + fh - 0.1, h=0.18)
    band(s, w, d, h - 0.42, h=0.2)
    rooftop(s, w, d, h, PSTUCCO, 0)
    lookout(s, w / 2 - 1.5, h + (0.0 if s.q == 2 else 0.05), d / 2 - 1.5, 2.3, 2.3)
    s.lay(w, d + 1.4, h + 3)


def havB(s):
    """A tall narrow-floored house of four floors: a wooden gallery at each, blue shutters."""
    w, d, g, fh = 8.9, 8.4, 3.7, 2.9
    h = g + 3 * fh
    plain(s, w, d, 0, h, PSTUCCO, sides="brl")
    at, W = s.face("f", w, d)
    with at:
        s.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, h, 0), (-W / 2, h, 0), PSTUCCO, cut=5 if s.q == 0 else 1)
        shops(s, W, g, 3, 1, PSTUCCO)
        for j in range(3):
            y = g + j * fh
            s.balcony(0, y + 0.16, W * 0.96, 1.05, slab=LIMEW, rail=INDIGO, solid=INDIGO if j % 2 == 0 else TEAK, plants=j == 1)
            for i in range(3):
                x = (i - 1) * W / 3.2
                arched(s, x, y + 0.18, 1.2, 2.2, LIMEW, depth=0.1, point=0.15)
                if s.q < 2:
                    for q in (-1, 1):
                        s.box(x + q * 0.95 - 0.28, y + 0.35, 0, 0.56, 1.75, 0.09, INDIGO, b=0.02, n=0, skip="z")
            if s.q < 2:
                for i in range(4):
                    s.cyl(-W * 0.46 + i * W * 0.92 / 3, y + 0.16, 0.95, 0.07, fh - 0.2, TEAK, seg=sg(s, 7, 4), n=1)
                if s.q == 0:  # a carpet airing over the rail
                    s.box(-W * 0.3 + j * 2.1, y + 0.3, 1.04, 1.0, 0.86, 0.06, Tone(CLOTHS[(j * 2 + 1) % 6], "weave", 0.9), b=0.02, n=1)
        if s.q < 2:
            s.quad((-W / 2, h - 0.12, 1.35), (W / 2, h - 0.12, 1.35), (W / 2, h + 0.2, 0), (-W / 2, h + 0.2, 0), TEAK, under=TEAK)
    for side in "rlb":
        at, W = s.face(side, w, d)
        with at:
            for j in range(3):
                for x in (-2.2, 2.2):
                    s.pane(x, g + j * fh + 0.7, 1.0, 1.5, 0.03)
                    if s.q < 2:
                        s.box(x - 0.62, g + j * fh + 0.55, 0, 1.24, 0.14, 0.12, LIMEW, n=0, skip="z")
    band(s, w, d, g - 0.06)
    rooftop(s, w, d, h, PSTUCCO, 2)
    s.lay(w, d + 1.6, h + 2)


def havC(s):
    """A low house: one wide floor over its shop, painted flowers, a cloth shade over the roof."""
    w, d, g, fh = 8.9, 8.4, 3.8, 3.3
    h = g + fh
    plain(s, w, d, 0, h, PSTUCCO, sides="brl")
    at, W = s.face("f", w, d)
    with at:
        s.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, h, 0), (-W / 2, h, 0), PSTUCCO, cut=5 if s.q == 0 else 1)
        shops(s, W, g, 2, 3, PSTUCCO)
        for x in (-2.4, 2.4):
            bay(s, x, g + 0.75, 2.5, 2.4, 0.85, roof=False)
        arched(s, 0, g + 0.5, 1.2, 2.2, LIMEW, depth=0.13)
        if s.q == 0:
            for x in (-0.95, 0.95):  # a painted flower on each side
                for i in range(6):
                    a = i / 6 * TAU
                    s.ball(x + math.cos(a) * 0.17, g + 1.7 + math.sin(a) * 0.17, 0.0, 0.1, ROSE, sz=0.4, seg=7, rings=4)
                s.ball(x, g + 1.7, 0.0, 0.1, GOLD, sz=0.6, seg=7, rings=4)
    for side in "rlb":
        at, W = s.face(side, w, d)
        with at:
            for x in (-2.2, 2.2):
                arched(s, x, g + 0.8, 1.0, 1.7, LIMEW, depth=0.1)
    band(s, w, d, g - 0.06)
    band(s, w, d, h - 0.4, h=0.2)
    s.parapet(w + 0.08, d + 0.08, h - 0.07, 0.9, t=0.3, tone=PSTUCCO, roof=DECKT)
    if s.q < 2:
        for x in (-2.9, 2.9):
            for z in (-2.6, 1.8):
                s.rod([(x, h, z), (x, h + 2.5, z)], 0.055, STICK, seg=5 if s.q == 0 else 3)
    with s.at(0, h + 2.45, -0.4):
        cloth(s, 0, 0, 0, 6.2, 4.6, CLOTHS[1], sag=0.4)
    s.lay(w, d + 1.4, h + 3)


def chowk(s):
    """A long market hall: six pointed arches, a gallery above behind stone lace, a look-out at each end."""
    w, d, g, h = 17.6, 8.6, 5.0, 8.6
    plain(s, w, d, 0, h, PSTUCCO, sides="brl")
    at, W = s.face("f", w, d)
    n = 6
    cw = W / n
    with at:
        if s.q < 2:
            holes = []
            for i in range(n):
                x, r = -W / 2 + (i + 0.5) * cw, 1.0
                a = np.linspace(0, math.pi / 2, 7 if s.q == 0 else 4)
                R = [(x + r * math.cos(v), 2.5 + r * 1.2 * math.sin(v) * (1 + 0.25 * math.sin(v))) for v in a]
                holes.append([(x - r, 0.05), (x + r, 0.05), *R, *[(2 * x - p, q) for p, q in R[::-1][1:]]])
            s.slab(rect(-W / 2 - 0.08, 0, W / 2 + 0.08, h), -0.6, 0.6, PSTUCCO, holes=holes, b=0.05, r=0.0, n=1, bn=1, back=False)
        else:
            s.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, h, 0), (-W / 2, h, 0), PSTUCCO)
        for i in range(n):
            x = -W / 2 + (i + 0.5) * cw
            s.pane(x, 0, 2.2, 3.9, -0.56 if s.q < 2 else 0.03, "shop")
            s.awning(cw * 0.8, 3.0, 1.4, CLOTHS[(i * 2) % 6], drop=0.55, x=x, z=0.04)
            for k in (-0.62, 0.62):
                arched(s, x + k, g + 1.0, 0.85, 1.9, LIMEW, depth=0.1)
            if s.q == 0:
                for k in range(3):
                    with s.at(x - 0.75 + k * 0.75, 0, 0.75):
                        s.lathe([(0.27, 0), (0.33, 0.42), (0, 0.42)], ROPE, r=0.03, n=1, seg=10)
                        s.lathe([(0.3, 0.42), (0.02, 0.8), (0, 0.8)], Tone(SPICES[(i * 3 + k) % 8], "gravel", 0.9), r=0.02, n=1, seg=10)
        s.box(-W / 2 - 0.1, g - 0.05, 0, W + 0.2, 0.75, 0.35, LIMEW, b=0.04, n=n_(s), skip="z")
        if s.q == 0:
            for i in range(24):
                s.box(-W / 2 + 0.12 + i * W / 24, g + 0.1, 0.33, W / 24 - 0.22, 0.42, 0.06, ROSE, n=0, skip="z")
    corners(s, w + 0.22, d + 0.06, 0, h - 0.1, LIMEW, t=0.34)
    band(s, w, d, h - 0.4, h=0.22)
    s.parapet(w + 0.24, d + 0.24, h - 0.07, 0.95, t=0.3, tone=PSTUCCO, roof=DECKT)
    for x in (-1, 1):
        lookout(s, x * (w / 2 - 1.5), h, d / 2 - 1.5, 2.5, 2.4)
    dome(s, 0, h, 0.6, 2.3, LIMEW, tall=0.9, point=0.25, drum=1.0, band=LIMEW, finial=GOLD)
    s.lay(w, d + 1.6, h + 4)


def gate(s):
    """The landmark: the Clock Gate. Three arches you can walk through, two galleries, a clock, a crowd of domes."""
    w, d, h = 19.0, 8.0, 11.0
    k = (9, 5, 3)[s.q]

    def arch(x, r, y):
        a = np.linspace(0, math.pi / 2, k)
        R = [(x + r * math.cos(v), y + r * 1.15 * math.sin(v) * (1 + 0.3 * math.sin(v))) for v in a]
        return [(x - r, 0.02), (x + r, 0.02), *R, *[(2 * x - p, q) for p, q in R[::-1][1:]]]
    s.slab(rect(-w / 2, 0, w / 2, h), -d / 2, d, ROSE, holes=[arch(0, 2.6, 4.4), arch(-6.3, 1.5, 3.2), arch(6.3, 1.5, 3.2)], b=0.06, r=0.0, n=1, bn=1)
    for side in "fb":
        at, W = s.face(side, w, d)
        with at:
            for x, r, y in ((0, 2.6, 4.4), (-6.3, 1.5, 3.2), (6.3, 1.5, 3.2)):  # white frames
                if s.q < 2:
                    s.rod([(p, q, 0.05) for p, q in arch(x, r + 0.28, y)[1:]] + [(x - r - 0.28, 0.02, 0.05)], 0.16, LIMEW, seg=5 if s.q == 0 else 3)
                    s.box(x - r - 0.9, y + r * 1.5 + 0.55, 0, 2 * r + 1.8, 0.24, 0.24, LIMEW, b=0.03, n=n_(s), skip="z")
            for x in (-8.6, -6.3, -4.0, 4.0, 6.3, 8.6):
                arched(s, x, 7.4, 1.1, 2.2, LIMEW, depth=0.12)
            for x in (-3.9, 3.9):
                arched(s, x, 3.2, 1.0, 2.0, LIMEW, depth=0.12)
    corners(s, w + 0.06, d + 0.06, 0, h - 0.4, LIMEW, t=0.6)
    band(s, w, d, h - 0.5, h=0.4, out=0.25)
    eave(s, w, d, h + 0.1, 0.9, 0.4)
    # The gallery above, and the clock's own tower.
    s.parapet(w, d, h, 0.9, tone=ROSE, roof=DECKT)
    W2, D2, h2 = 10.4, 6.0, 4.6
    plain(s, W2, D2, h, h + h2, ROSE)
    for side in "fbrl":
        at, W = s.face(side, W2, D2)
        with at:
            n = 5 if side in "fb" else 3
            for i in range(n):
                arched(s, (i - (n - 1) / 2) * W / n, h + 1.0, W / n * 0.62, 2.8, LIMEW, depth=0.13)
    eave(s, W2, D2, h + h2, 0.8, 0.36)
    s.parapet(W2, D2, h + h2, 0.7, tone=ROSE, roof=DECKT)
    t, y0, h3 = 4.6, h + h2, 6.4
    plain(s, t, t, y0, y0 + h3, LIMEW)
    for side in "fbrl":
        at, W = s.face(side, t, t)
        with at:
            with s.at(0, y0 + 3.9, 0.04 if s.q < 2 else 0.1, rx=math.pi / 2):
                s.cyl(0, 0, 0, 1.55, 0.14, Tone(0xfff6df, "clean", 0.4, g=0.6), seg=sg(s, 26, 12, 8), n=1)
                if s.q < 2:
                    s.torus(0, 0.12, 0, 1.6, 0.15, GOLD, seg=sg(s, 26, 12), tube=5)
            if s.q < 2:
                for a, L, r in ((0.9, 1.15, 0.07), (-1.0, 0.8, 0.1)):
                    s.rod([(0, y0 + 3.9, 0.24), (math.sin(a) * L, y0 + 3.9 + math.cos(a) * L, 0.24)], r, DARK, seg=4)
                for i in range(12 if s.q == 0 else 0):
                    a = i / 12 * TAU
                    s.ball(math.sin(a) * 1.3, y0 + 3.9 + math.cos(a) * 1.3, 0.2, 0.08 if i % 3 else 0.13, DARK, sz=0.5, seg=6, rings=4)
            arched(s, 0, y0 + 0.75, 1.0, 1.4, ROSE, depth=0.1)
    eave(s, t, t, y0 + h3 + 0.05, 0.8, 0.35)
    s.cbox(0, y0 + h3 - 0.05, 0, t + 0.12, 0.4, t + 0.12, LIMEW, b=0.03, n=n_(s))
    dome(s, 0, y0 + h3 + 0.3, 0, 2.35, Tone(0x1fa89a, "clean", 0.35), tall=1.0, point=0.35, drum=0.7, band=LIMEW, finial=GOLD)
    for x in (-1, 1):
        for z in (-1, 1):
            lookout(s, x * (w / 2 - 1.7), h, z * (d / 2 - 1.7), 2.7, 2.7, top=LIMEW)
        lookout(s, x * (W2 / 2 - 1.2), y0, 0.6, 2.0, 2.1, top=LIMEW)
    if s.q < 2:  # long banners
        at, W = s.face("f", w, d)
        with at:
            for x, c in ((-8.6, 0), (-4.0, 1), (4.0, 1), (8.6, 0)):
                s.box(x - 0.5, 3.0, 0.1, 1.0, 4.0, 0.06, Tone(CLOTHS[c], "canvas", 0.85), b=0.02, n=n_(s))
                s.box(x - 0.5, 3.0, 0.12, 1.0, 0.35, 0.06, GOLD, n=0)
    s.lay(w + 1, d + 1, 26)


def hillhome(s):
    """One of the painted houses that climb the hill."""
    w, d, h = 7.4, 6.4, 6.2
    plain(s, w, d, -4.5, h, PSTUCCO)
    s.parapet(w + 0.08, d + 0.08, h - 0.07, 0.8, t=0.3, tone=PSTUCCO, roof=DECKT)
    for side in "frl":
        at, W = s.face(side, w, d)
        with at:
            for x in (-W * 0.27, W * 0.27):
                arched(s, x, 3.7, 1.1, 1.7, LIMEW, depth=0.1, z=(0.0, 0.0, 0.12)[s.q])
            if side == "f":
                arched(s, -W * 0.27, 0.0, 1.4, 2.6, LIMEW, depth=0.12, layer=INDIGO, pane=False)
                s.pane(W * 0.2, 0.9, 1.6, 1.3, (0.03, 0.04, 0.12)[s.q])
            else:
                s.pane(0, 0.9, 1.2, 1.3, (0.03, 0.04, 0.12)[s.q])
    band(s, w, d, 3.1, h=0.2)
    if s.q < 2:
        s.cbox(w * 0.24, h, -d * 0.2, 2.4, 2.2, 2.2, PSTUCCO, b=0.04, n=n_(s))
        s.cbox(w * 0.24, h + 2.2, -d * 0.2, 2.7, 0.2, 2.5, LIMEW, b=0.03, n=n_(s))
    s.lay(w, d, h + 1)


# ---------- In the lanes ----------

def canopy(s):
    """Cloth stretched over the lane between four poles, a lamp under it."""
    for x in (-3.9, 3.9):
        for z in (-2.2, 2.2):
            s.rod([(x, 0, z), (x, 4.7 if z < 0 else 4.2, z)], 0.07, STICK, seg=sg(s, 6, 4, 3))
    with s.at(0, 4.4, 0, rx=0.11):
        k = (9, 5, 2)[s.q]
        f = lambda u, v: np.stack([(u - 0.5) * 7.9, -0.55 * np.sin(np.pi * u) * np.sin(np.pi * v), (0.5 - v) * 4.5], -1)
        s.sheet(f, k, k, PCLOTH)
        s.sheet(lambda u, v: f(u, 1 - v), k, k, PCLOTH)
        if s.q < 2:
            for z in (-2.25, 2.25):  # a gold hem
                s.rod([((i / 8 - 0.5) * 7.9, 0.0, z) for i in range(9)], 0.06, GOLD.but(m=0.0, r=0.6), seg=4)
    if s.q < 2:
        s.rod([(0, 3.85, 0), (0, 3.3, 0)], 0.015, IRON, seg=3)
        s.lathe([(0.05, 3.3), (0.24, 3.05), (0.2, 2.75), (0.05, 2.62)], LAMP, r=0.02, n=1, seg=sg(s, 10, 6))
    s.lay(8.0, 4.6, 5)


def garland(s):
    """Two tall posts with strings between them: little flags, and lamps that glow at night."""
    L, H = 9.0, 6.4
    for x in (-L / 2, L / 2):
        s.rod([(x, 0, 0), (x, H + 0.3, 0)], 0.08, TEAK, seg=sg(s, 7, 4, 3))
        s.ball(x, H + 0.36, 0, 0.14, GOLD, seg=sg(s, 8, 5, 4), rings=sg(s, 6, 4, 3))
    n = (13, 9, 5)[s.q]
    for r, (y, sag) in enumerate(((H, 1.1), (H - 0.9, 0.9))):
        t = np.linspace(0, 1, n + 1)
        p = np.stack([(t - 0.5) * L, y - np.sin(t * math.pi) * sag, 0 * t], 1)
        if s.q < 2:
            s.rod(p, 0.018, IRON, seg=3)
        for i in range(n):
            m = (p[i] + p[i + 1]) / 2
            if (i + r) % 2 == 0:
                c = Tone(CLOTHS[(i + r * 2) % 6], "canvas", 0.85)
                b = 0.22 if s.q < 2 else 0.4
                for z, f in ((0.012, 1), (-0.012, -1)):
                    P_ = np.array([[m[0] - b, m[1], z], [m[0] + b, m[1], z], [m[0], m[1] - 0.52, z]])
                    s.add(P_, np.tile([0, 0, float(f)], (3, 1)), P_[:, :2], np.array([[0, 2, 1]] if f > 0 else [[0, 1, 2]]), c)
            else:
                s.ball(m[0], m[1] - 0.16, 0, 0.13 if s.q < 2 else 0.2, LAMP, sy=1.25, seg=sg(s, 8, 5, 4), rings=sg(s, 6, 4, 3))
    s.lay(L + 0.4, 0.6, H + 0.6)


def spicestall(s):
    """Spice in steep coloured heaps on three steps, brass scales, a shade of cloth."""
    for x in (-1.6, 1.6):
        s.rod([(x, 0, -0.8), (x, 3.0, -0.8)], 0.05, STICK, seg=sg(s, 5, 3, 3))
        s.rod([(x, 0, 0.95), (x, 2.55, 0.95)], 0.05, STICK, seg=sg(s, 5, 3, 3))
    k = (8, 4, 2)[s.q]
    f = lambda u, v: np.stack([(u - 0.5) * 3.7, 2.58 + 0.45 * v - 0.16 * np.sin(np.pi * u) * np.sin(np.pi * v), 1.15 - 2.15 * v], -1)
    s.sheet(f, k, k, PCLOTH)
    s.sheet(lambda u, v: f(1 - u, v), k, k, PCLOTH)
    if s.q == 0:
        for i in range(9):
            s.ball(-1.7 + i * 0.425, 2.5, 1.16, 0.09, GOLD.but(m=0), seg=6, rings=4)
    for j in range(3):
        s.cbox(0, 0, 0.55 - j * 0.55, 3.0, 0.45 + j * 0.32, 0.56, STICK if j % 2 else BOARD, b=0.02, n=0)
        if s.q == 2:
            s.cbox(0, 0.45 + j * 0.32, 0.55 - j * 0.55, 2.8, 0.25, 0.4, Tone(SPICES[j], "gravel", 0.9), n=0, skip="y")
            continue
        for i in range(5):
            with s.at(-1.2 + i * 0.6, 0.45 + j * 0.32, 0.55 - j * 0.55):
                s.lathe([(0.24, 0), (0.27, 0.12), (0, 0.12)], BRASS if (i + j) % 2 else ROPE, r=0.01, n=1, seg=sg(s, 10, 5))
                s.lathe([(0.25, 0.12), (0.015, 0.5), (0, 0.5)], Tone(SPICES[(i + j * 3) % 8], "gravel", 0.9), r=0.01, n=1, seg=sg(s, 10, 5))
    s.lay(3.8, 2.4, 3.1)


def dyed(s):
    """New cloth, just dyed, drying in long lengths over a high frame."""
    for x in (-2.7, 2.7):
        s.rod([(x, 0, 0), (x, 3.5, 0)], 0.07, STICK, seg=sg(s, 6, 4, 3))
        s.rod([(x, 0, 0.9), (x, 1.7, 0)], 0.05, STICK, seg=sg(s, 5, 3, 3))
    s.rod([(-2.9, 3.45, 0), (2.9, 3.45, 0)], 0.06, STICK, seg=sg(s, 6, 4, 3))
    for i in range(6):
        x, L = -2.2 + i * 0.88, 2.6 + 0.35 * ((i * 5) % 3)
        c = Tone(CLOTHS[i], "canvas", 0.85)
        k = (7, 3, 1)[s.q]
        f = lambda u, v, x=x, L=L, i=i: np.stack([x + (u - 0.5) * 0.78, 3.5 - L + L * v, 0.09 + 0.09 * np.sin(v * 5 + i) * (1 - v) + 0 * u], -1)
        s.sheet(f, 1, k, c)
        s.sheet(lambda u, v, f=f: f(1 - u, v) - (0, 0, 0.02), 1, k, c)
        s.box(x - 0.39, 2.2, -0.16, 0.78, 1.32, 0.05, c, n=0)
    s.lay(6, 1.4, 3.6)


def handcart(s):
    """A cart with two big wheels, heaped with oranges and green bananas."""
    s.cbox(0, 0.85, 0, 2.3, 0.14, 1.2, BOARD, b=0.03, n=n_(s))
    for z in (-0.6, 0.6):
        s.box(-1.15, 0.95, z - 0.04, 2.3, 0.22, 0.08, INDIGO, b=0.02, n=0)
        with s.at(0.1, 0.55, z * 1.13, rx=math.pi / 2):
            s.torus(0, 0, 0, 0.5, 0.055, TEAK, seg=sg(s, 20, 10, 6), tube=sg(s, 6, 4, 3))
            for i in range((5, 3, 0)[s.q]):
                a = i * math.pi / (5 if s.q == 0 else 3)
                s.rod([(math.cos(a) * 0.5, 0, math.sin(a) * 0.5), (-math.cos(a) * 0.5, 0, -math.sin(a) * 0.5)], 0.025, TEAK, seg=3)
        s.rod([(1.1, 0.95, z * 0.7), (2.0, 1.05, z * 0.7)], 0.04, STICK, seg=sg(s, 5, 3, 3))
        s.rod([(-0.95, 0, z * 0.7), (-0.95, 0.87, z * 0.7)], 0.045, STICK, seg=sg(s, 5, 3, 3))
    s.rod([(2.0, 1.05, -0.45), (2.0, 1.05, 0.45)], 0.04, STICK, seg=sg(s, 5, 3, 3))
    if s.q == 2:
        s.cbox(0, 0.97, 0, 1.9, 0.5, 0.9, Tone(0xf28a1e, "clean", 0.6), n=0, skip="y")
    else:
        for j, (n, m) in enumerate(((5, 4), (4, 3), (3, 2))):
            for a in range(n):
                for b in range(m):
                    s.ball(-0.6 + (a - (n - 1) / 2) * 0.24, 1.1 + j * 0.17, (b - (m - 1) / 2) * 0.24, 0.13, Tone(0xf28a1e if (a + b) % 4 else 0xf4b52e, "clean", 0.5), seg=sg(s, 8, 5), rings=sg(s, 6, 4))
        for i in range(9):
            a = 0.5 + i * 0.26
            s.rod([(0.45 + 0.05 * (i % 3), 1.05 + 0.1 * (i // 3), -0.4 + i * 0.1), (0.72, 1.22 + 0.1 * (i // 3), -0.42 + i * 0.1), (0.95, 1.12 + 0.1 * (i // 3), -0.4 + i * 0.1)], 0.06, Tone(0x9ab83c if i % 2 else 0xd8c43c, "clean", 0.5), seg=5 if s.q == 0 else 3)
    s.lay(3.3, 1.6, 1.7)


def brass(s):
    """Pots, trays and jugs of polished brass on a red cloth."""
    s.cbox(0, 0, 0, 2.6, 0.08, 1.6, Tone(0xb8322a, "weave", 0.9), b=0.02, n=0)
    for i, (x, z, r) in enumerate(((-0.8, -0.35, 0.36), (0.05, -0.4, 0.44), (0.85, -0.3, 0.33), (-0.45, 0.35, 0.24), (0.45, 0.35, 0.27))):
        with s.at(x, 0.08, z):
            t = BRASS if i % 3 else COPPER.but(c=0xc8733c)
            s.lathe(None, t, smooth=[(r * 0.6, 0), (r, r * 0.8), (r * 0.8, r * 1.5), (r * 0.42, r * 1.85), (r * 0.6, r * 2.1), (r * 0.5, r * 2.05), (0, r * 1.9)], seg=sg(s, 16, 8, 5))
    s.lay(2.7, 1.7, 1.1)


def jali(s):
    """A low wall of stone lace, four long."""
    s.box(-2, 0, -0.16, 4, 0.22, 0.32, LIMEW, b=0.03, n=n_(s))
    s.box(-2, 0.86, -0.16, 4, 0.16, 0.32, LIMEW, b=0.03, n=n_(s))
    for x in (-1.98, -0.68, 0.62):
        if s.q < 2:
            s.box(x, 0.2, -0.13, 0.2 if x > -1.9 else 0.2, 0.7, 0.26, SAND, b=0.02, n=0, skip="yY")
    s.box(1.78, 0.2, -0.13, 0.2, 0.7, 0.26, SAND, b=0.02, n=0, skip="yY")
    if s.q == 0:
        for i in range(12):
            a = -1.95 + i * 0.325
            for q in (0, 1):
                s.rod([(a + 0.325 * q, 0.2, 0), (a + 0.325 * (1 - q), 0.88, 0)], 0.045, SAND, seg=4)
    else:
        s.box(-1.9, 0.2, -0.05, 3.8, 0.68, 0.1, SAND, n=0, skip="yY")
    s.lay(4, 0.4, 1)


def kiosk(s):
    """A stone pavilion by the water: four posts on a step, a deep shade, a white dome."""
    s.cbox(0, 0, 0, 4.4, 0.3, 4.4, SAND, b=0.04, n=n_(s))
    lookout(s, 0, 0.3, 0, 3.5, 3.3, tone=SAND, top=LIMEW)
    s.lay(4.4, 4.4, 6)


def shikara(s):
    """A long flat boat with a striped cloth roof."""
    y, f, top = hull(s, 6.4, 1.5, 0.5, Tone(0x2f8a7a, "clean", 0.5), rail=GOLD.but(m=0), sheer=0.7, stern=0.45)
    for x in (-1.6, 0.7):
        for z in (-0.55, 0.55):
            s.rod([(x, y, z), (x, 2.0, z)], 0.035, STICK, seg=sg(s, 5, 3, 3))
    k = (8, 4, 2)[s.q]
    g = lambda u, v: np.stack([-1.8 + 2.7 * u, 1.95 + 0.35 * np.sin(np.pi * v), (0.5 - v) * 1.5], -1)
    s.sheet(g, 1, k, PCLOTH)
    s.sheet(lambda u, v: g(1 - u, v) - (0, 0.02, 0), 1, k, PCLOTH)
    if s.q < 2:
        s.cbox(-0.4, y, 0, 1.7, 0.3, 1.0, Tone(0xe8357a, "canvas", 0.9), b=0.08, n=n_(s))
    s.lay(6.4, 1.6, 2.4)


def flametree(s):
    """A wide flat tree in scarlet flower."""
    s.rng = s.m.rng
    top = stem(s, s.q, 2.9, 0.3, P.BARK, (0.3, 0.1))
    hue = (0xb82418, 0xf0452a, 0xff8a5c)
    ends = [(top + (0.0, 1.35, 0.0), 1.25), (top + (0.3, 0.9, 0.5), 1.1)]
    n = (7, 6, 4)[s.q]
    for i in range(n):
        a = i / n * TAU + 0.3
        e = top + np.array([math.cos(a) * 1.75, 0.8 + 0.35 * (i % 2), math.sin(a) * 1.75])
        if s.q < 2:
            P.branches(s, top - (0, 0.2, 0), e, 0.12, 0.05, P.BARK, k=4 if s.q == 0 else 2, seg=6 if s.q == 0 else 3)
        ends.append((e, 1.0))
    if s.q == 0:
        for i, (c, r) in enumerate(ends):
            P.clump(s, c, r, 84, 0.46, hue if i % 4 else (0x4a7a24, 0x86a838, 0xf0682a), sy=0.7, core=0.7)
    elif s.q == 1:
        for i, (c, r) in enumerate(ends):
            lump(s, c, r * 0.7, (hue[0], hue[0], hue[1]), 0.7, 7, 4)
            P.clump(s, c, r * 1.05, 26, 0.86, hue if i % 4 else (0x4a7a24, 0x86a838, 0xf0682a), sy=0.7, inner=0.55)
    else:
        for i, (c, r) in enumerate(ends):
            lump(s, c, r * 1.3, hue, 0.72, 6, 3)
    s.lay(6, 6, 5.4)


def kite(s):
    """A paper kite, leaning into the wind, with a tail; the copy's colour, and white."""
    q = [(0, 0.95, 0), (0.8, 0.0, 0), (0, -0.95, 0), (-0.8, 0.0, 0)]
    a = Tone(0xffffff, "clean", 1.0)
    w = Tone(0xfff3d8, "clean", 0.8)
    for f in (1, -1):
        for i in range(4):
            tri = np.array([(0, 0, 0.01 * f), q[i], q[(i + 1) % 4]], float)
            tri[:, 2] = 0.01 * f
            s.add(tri, np.tile([0, 0, float(f)], (3, 1)), tri[:, :2], np.array([[0, 2, 1]] if f > 0 else [[0, 1, 2]]), a if i % 2 else w)
    s.rod([(0, 0.95, 0), (0, -0.95, 0)], 0.018, STICK, seg=3)
    s.rod([(-0.8, 0, 0), (0, 0.2, 0), (0.8, 0, 0)], 0.018, STICK, seg=3)
    t = np.linspace(0, 1, (14, 8, 4)[s.q])
    s.rod(np.stack([0.16 * np.sin(t * 9), -0.95 - 2.1 * t, 0.1 * np.sin(t * 7)], 1), 0.03, w, seg=3)
    for i in range((5, 5, 0)[s.q]):
        k = 0.18 + i * 0.19
        s.cbox(0.16 * math.sin(k * 9), -0.98 - 2.1 * k, 0, 0.34, 0.1, 0.05, a, n=0)
    s.lay(1.6, 0.4, 1)


# ---------- The city ----------

def mahal(s):
    """The palace: rose stone in three steps, arches in rows, a turquoise dome among many small white ones."""
    s.cbox(0, 0, 0, 18.4, 0.7, 13.4, LIMEW, b=0.08, n=n_(s))
    y = 0.7
    for w, d, h, n in ((17.0, 12.0, 6.4, 7), (12.6, 9.4, 4.8, 5), (7.6, 6.8, 4.4, 3)):
        plain(s, w, d, y, y + h, ROSE)
        for side in "fbrl":
            at, W = s.face(side, w, d)
            with at:
                k = n if side in "fb" else max(3, n - 2)
                for i in range(k):
                    big = side == "f" and i == k // 2 and y < 1
                    arched(s, (i - (k - 1) / 2) * W / k, y + 0.4, W / k * 0.66, h - (0.9 if big else 1.9), LIMEW, depth=0.16, layer="shop" if y < 1 else "room")
        eave(s, w, d, y + h, 0.7, 0.32)
        s.parapet(w, d, y + h, 0.7, tone=LIMEW, roof=DECKT)
        for x in (-1, 1):
            lookout(s, x * (w / 2 - 1.35), y + h, d / 2 - 1.35, 2.2, 2.0, top=LIMEW)
            if s.q < 2:
                lookout(s, x * (w / 2 - 1.35), y + h, -d / 2 + 1.35, 2.2, 2.0, top=LIMEW)
        y += h
    dome(s, 0, y, 0, 2.9, Tone(0x1fa89a, "clean", 0.35), tall=1.0, point=0.4, drum=1.6, band=LIMEW, finial=GOLD)
    s.lay(18.4, 13.4, 23)


def chawl(s):
    """Flats round open galleries: five floors of arches and coloured rails, cloth over the rails, look-outs on top."""
    w, d, g, fh, n = 15.6, 9.4, 4.0, 3.0, 5
    h = g + n * fh
    plain(s, w, d, 0, h, PSTUCCO)
    at, W = s.face("f", w, d)
    with at:
        shops(s, W, g, 5, 2, PSTUCCO)
    for side in "fbrl":
        at, W = s.face(side, w, d)
        with at:
            k = 6 if side in "fb" else 3
            for j in range(n):
                y = g + j * fh
                for i in range(k):
                    arched(s, (i - (k - 1) / 2) * W / k, y + 0.2, 1.25, 2.3, None if s.q else LIMEW, depth=0.09, point=0.15, z=0.0 if s.q < 2 else 0.08)
                if side == "f":
                    s.balcony(0, y + 0.14, W * 0.98, 1.1, slab=LIMEW, solid=Tone(CLOTHS[(j * 2 + 2) % 6], "planks", 0.7), plants=False)
                    if s.q < 2:
                        for i in range(5):
                            s.cyl(-W * 0.48 + i * W * 0.96 / 4, y + 0.14, 1.0, 0.09, fh - 0.2, LIMEW, seg=sg(s, 7, 4), n=1)
    band(s, w, d, h - 0.35, h=0.25)
    s.parapet(w + 0.08, d + 0.08, h - 0.07, 1.0, t=0.3, tone=PSTUCCO, roof=DECKT)
    for x in (-1, 1):
        lookout(s, x * (w / 2 - 1.6), h, d / 2 - 1.6, 2.6, 2.4)
    s.lay(w, d + 1.6, h + 4)


def towerLace(s):
    """A square tower wearing stone lace over its glass, a gallery every seven floors, a great look-out for its crown."""
    g, fh, n = 5.0, 3.2, 28
    s.cbox(0, 0, 0, 15.6, 0.6, 15.6, LIMEW, b=0.06, n=n_(s))
    plain(s, 14.4, 14.4, 0.6, g + 1.2, ROSE)
    for side in "fbrl":
        at, W = s.face(side, 14.4, 14.4)
        with at:
            for i in range(5):
                arched(s, (i - 2) * W / 5, 0.65, W / 5 * 0.7, 4.4, LIMEW, depth=0.16, layer="shop")
    s.cbox(0, g + 1.2, 0, 15.0, 0.5, 15.0, LIMEW, b=0.05, n=n_(s))
    y, w = g + 1.7, 12.4
    for t in range(4):
        H = 7 * fh
        s.glass(w, w, y, 7, fh, 6, 6, CURTAIN)
        for side in "fbrl":
            at, W = s.face(side, w, w)
            with at:
                if s.q < 2:  # the lace: crossing ribs
                    k = 4
                    cw, rise = W / k, H / 6
                    for j in range(6):
                        for i in range(k):
                            for a, b in ((0, 1), (1, 0)):
                                s.rod([(-W / 2 + (i + a) * cw, y + j * rise, 0.16), (-W / 2 + (i + b) * cw, y + (j + 1) * rise, 0.16)], 0.13 if s.q == 0 else 0.17, SAND, seg=4 if s.q == 0 else 3)
                else:
                    for j in range(3):
                        for i in range(2):
                            for q in (-1, 1):
                                xa, xb = -W / 2 + (i + (0 if q > 0 else 1)) * W / 2, -W / 2 + (i + (1 if q > 0 else 0)) * W / 2
                                ya, yb = y + j * H / 3, y + (j + 1) * H / 3
                                s.quad((xa - 0.3, ya, 0.25 + q * 0.06), (xa + 0.3, ya, 0.25 + q * 0.06), (xb + 0.3, yb, 0.25 + q * 0.06), (xb - 0.3, yb, 0.25 + q * 0.06), SAND)
                for x in (-W / 2, W / 2):
                    s.box(x - 0.35, y, -0.35, 0.7, H, 0.75, ROSE, b=0.04, n=0, skip="yY")
        y += H
        s.cbox(0, y, 0, w + 1.7, 0.5, w + 1.7, LIMEW, b=0.05, n=n_(s))
        if t < 3:
            s.parapet(w + 1.5, w + 1.5, y + 0.5, 0.8, t=0.2, tone=SAND, roof=DECKT)
            if s.q < 2:
                for x in (-1, 1):
                    for z in (-1, 1):
                        lookout(s, x * w * 0.49, y + 0.5, z * w * 0.49, 1.7, 1.9, top=LIMEW)
            y += 0.5
            w -= 1.1
    y += 0.5
    lookout(s, 0, y, 0, 7.2, 6.4, tone=ROSE, top=Tone(0xe0a93c, "clean", 0.3, 0.9))
    for x in (-1, 1):
        for z in (-1, 1):
            lookout(s, x * w * 0.46, y, z * w * 0.46, 2.0, 2.4, tone=ROSE, top=LIMEW)
    s.lay(15.6, 15.6, y + 13)


def towerBloom(s):
    """A round tower that opens like a flower at three heights, with a bud of gold on top."""
    seg = (24, 14, 9)[s.q]
    s.lathe([(8.6, 0), (8.6, 0.6), (0, 0.6)], LIMEW, r=0.05, n=1, seg=seg)
    y = 0.6
    for r, floors in ((6.6, 9), (5.6, 9), (4.5, 8)):
        H = floors * 3.2
        for i in range(12):
            a = i / 12 * TAU
            with s.at(math.sin(a) * r * math.cos(math.pi / 12), 0, math.cos(a) * r * math.cos(math.pi / 12), ry=a):
                W = 2 * r * math.sin(math.pi / 12)
                s.cells(W, y, floors, 3.2, 2, CURTAIN, kind="curtain")
            if s.q < 2:
                with s.at(math.sin(a + math.pi / 12) * r, 0, math.cos(a + math.pi / 12) * r, ry=a + math.pi / 12):
                    s.box(-0.17, y, -0.2, 0.34, H, 0.36, LIMEW, n=0, skip="yY")
        y += H
        s.cyl(0, y - 0.1, 0, r + 0.25, 0.7, LIMEW, seg=seg, n=1)
        # Its petals.
        n = 12 if s.q < 2 else 6
        for i in range(n):
            a = (i + 0.5) / n * TAU
            with s.at(math.sin(a) * (r + 0.1), y - 0.3, math.cos(a) * (r + 0.1), ry=a):
                b = (r * 0.3) * (1 if s.q < 2 else 1.8)
                c = ROSE if i % 2 else SAND
                L = r * 0.52
                tri = [(-b, 0, 0), (b, 0, 0), (b * 0.85, L * 0.6, L * 0.42), (0, L * 1.12, L * 0.66), (-b * 0.85, L * 0.6, L * 0.42)]
                P_ = np.array(tri, float)
                nn = np.cross(P_[1] - P_[0], P_[3] - P_[0])
                nn /= np.linalg.norm(nn)
                F = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4]])
                s.add(P_, np.tile(nn, (5, 1)), P_[:, :2] * 0.3, F, c)
                s.add(P_ - nn * 0.12, np.tile(-nn, (5, 1)), P_[:, :2] * 0.3, F[:, ::-1], c)
                if s.q < 2:
                    s.rod([tuple(P_[k] - nn * 0.06) for k in (1, 2, 3, 4, 0)], 0.1, GOLD, seg=4 if s.q == 0 else 3)
        y += 0.6
    dome(s, 0, y, 0, 3.6, GOLD, tall=1.35, point=0.6, drum=1.2, band=LIMEW, finial=GOLD)
    s.lay(17, 17, y + 10)


THINGS = {f.__name__: (f, True) for f in (
    havA, havB, havC, chowk, gate, hillhome, canopy, garland, spicestall, dyed, handcart, brass, jali, kiosk, shikara, flametree, kite)}
for f in (mahal, chawl, towerLace, towerBloom):
    THINGS[f.__name__] = (f, False)

if __name__ == "__main__":
    export_place("bazaar", THINGS)
