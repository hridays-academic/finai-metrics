"""Small things the nine buildings share: crates, barrels, pots, boards, lanterns. Front is +z, sizes in the game's units."""
import math

import numpy as np

from kit import PX, TAU, Tone, lin, rect, spline
from plants import DEEP, FLOWERS, GREEN, bush, clump, flower

OAK = Tone(0x9a6c42, "wood", 0.62)
OAKH = OAK.but(turn=True)
PINE = Tone(0xc99a5e, "wood", 0.6)
PINEH = PINE.but(turn=True)
DARKW = Tone(0x5f4128, "wood", 0.62)
DARKH = DARKW.but(turn=True)
OLDS = [0xa07c55, 0xb79a73, 0x7f6148, 0x9d907c, 0x8e6c4a]
IRON = Tone(0x262b32, "clean", 0.45, 0.5)
STEEL = Tone(0xaab2bb, "clean", 0.35, 0.9)
BRASS = Tone(0xd9a441, "clean", 0.26, 1.0)
WHITE = Tone(0xfbf7ec, "clean", 0.5)
CREAM = Tone(0xf3e8cf, "clean", 0.55)
STONE = Tone(0xe9dcc3, "stone", 0.78)
CLAY = Tone(0xc0673f, "concrete", 0.85)
SOIL = Tone(0x4a3322, "gravel", 1.0)
RUBBER = Tone(0x24262a, "rubber", 0.85)
GLASS = Tone(0xbfd6e2, "plain", 0.04, skin="glass")
BLUE = Tone(0x2f7fe6, "clean", 0.38)  # these two become the day's company's colours (world/heroes.ts)
NAVY = Tone(0x2358b8, "clean", 0.4)
CARD = Tone(0xfff3cf, "clean", 0.8)


def wob(x, y, s=0):
    """Slow, smooth unevenness, -1 to 1."""
    return (np.sin(x * 1.7 + s) + np.sin(y * 2.3 + s * 1.7) + np.sin((x + y) * 3.1 + s * 0.6) + np.sin((x - y) * 4.7 + s * 2.1)) / 4


def nail(m, x, y, z, r=0.035, tone=STEEL):
    m.ball(x, y, z, r, tone, seg=6, rings=4, sz=0.6)


def board(m, x, y, z, w, h, d, tone, lean=0.0, ragged=0.0, b=0.03):
    """An upright plank with its own lean and a sawn, uneven top."""
    r = m.rng
    with m.at(x + w / 2, y, z, rz=lean):
        a, c, e = r.random(3) * ragged
        m.slab([(-w / 2 + 0.012, 0), (w / 2 - 0.012, 0), (w / 2 - 0.012, h - a), (w * (0.1 + 0.2 * r.random()), h - c), (-w / 2 + 0.012, h - e)], -d, d, tone, b=b, r=0.012, n=1, bn=1)


def barrel(m, x, z, s=1.0, y=0.0, water=False):
    prof = lambda t: 0.62 + 0.15 * math.sin(t * math.pi)
    n = 14
    for k in range(n):
        a0, a1 = (k + 0.04) / n * TAU, (k + 0.96) / n * TAU
        def f(u, v, a0=a0, a1=a1):
            a = a1 + (a0 - a1) * u
            r = (0.62 + 0.15 * np.sin(v * math.pi)) * s
            return np.stack([x + np.cos(a) * r, y + 1.8 * s * v, z + np.sin(a) * r], -1)
        m.sheet(f, 2, 7, OAK.but(c=[0x9a6c42, 0x8a5c38, 0xa87848][k % 3]), double=0.06, edges="abcd")
    for t in (0.1, 0.3, 0.7, 0.9):
        with m.at(x, y + 1.8 * s * t - 0.05, z):
            m.lathe([(prof(t) * s, 0), (prof(t) * s + 0.035, 0.01), (prof(t) * s + 0.035, 0.1), (prof(t) * s, 0.11)], IRON, r=0.012, n=1, seg=28)
    m.cyl(x, y + (1.45 if water else 1.68) * s, z, 0.64 * s, 0.03, Tone(0x2f5866, "plain", 0.04, 0.2) if water else OAKH, b=0.005, seg=24, n=1)


def crate(m, x, y, z, w, h, d, tone=PINE, slats=3, floor=True):
    """Open slatted box; x, y, z is its low back left corner."""
    t = 0.07
    side = tone.but(turn=True)
    sh = (h - 0.06 * (slats - 1)) / slats
    for k in range(slats):
        yy = y + k * (sh + 0.06)
        c = tone.c if isinstance(tone.c, int) else 0xc99a5e
        for zz in (z, z + d - t):
            m.box(x, yy, zz, w, sh, t, side, b=0.018)
        for xx in (x, x + w - t):
            m.box(xx, yy, z + t, t, sh, d - 2 * t, side, b=0.018)
    for xx in (x + t, x + w - 2.4 * t):
        for zz in (z + t, z + d - 2.4 * t):
            m.box(xx, y, zz, 1.4 * t, h, 1.4 * t, tone, b=0.015)
    for xx in (x + 1.6 * t, x + w - 1.6 * t):
        for k in range(slats):
            nail(m, xx, y + k * (sh + 0.06) + sh / 2, z + d + 0.005, 0.026)
    if floor:
        m.box(x + t, y + 0.04, z + t, w - 2 * t, 0.06, d - 2 * t, side, b=0.01)


def fruit(m, x, y, z, w, d, colours, r=0.2, kind="apple"):
    """A heap in a crate: each a little different, with a stalk."""
    nx, nz = max(1, int(w / (r * 1.95))), max(1, int(d / (r * 1.95)))
    for layer in range(2):
        for i in range(nx - layer):
            for j in range(nz - layer):
                px = x + (i + 0.5 + layer * 0.5) * w / nx + (m.rng.random() - 0.5) * r * 0.3
                pz = z + (j + 0.5 + layer * 0.5) * d / nz + (m.rng.random() - 0.5) * r * 0.3
                py = y + layer * r * 1.25 + m.rng.random() * r * 0.35
                rr = r * (0.9 + m.rng.random() * 0.2)
                c = colours[int(m.rng.integers(len(colours)))]
                m.ball(px, py, pz, rr, Tone(c, "plain", 0.32), sy=0.92, seg=14, rings=9)
                if kind == "apple" and (layer or m.rng.random() < 0.4):
                    m.rod([(px, py + rr * 0.8, pz), (px + 0.03, py + rr * 1.18, pz + 0.01)], 0.016, DARKW, seg=5)


def jar(m, x, y, z, r, h, c, lid=WHITE):
    with m.at(x, y, z):
        m.lathe([(0, 0.02), (r * 0.94, 0.02), (r * 0.94, h * 0.78), (0, h * 0.8)], Tone(c, "plain", 0.3), r=0.04, seg=18)
        m.lathe([(r, 0), (r, h * 0.86), (r * 0.72, h)], GLASS, r=0.05, seg=18)
        m.lathe([(r * 0.8, h * 0.98), (r * 0.8, h * 1.16), (0, h * 1.18)], lid, r=0.03, seg=18)
        m.lathe([(r * 1.01, h * 0.3), (r * 1.01, h * 0.62)], CREAM, r=0.004, n=1, seg=18, a0=0.4, a1=2.7)


def bucket(m, x, z, s=1.0, tone=STEEL, y=0.0):
    with m.at(x, y, z, k=s):
        m.lathe([(0, 0.05), (0.36, 0.05), (0.38, 0), (0.42, 0.02), (0.53, 0.76), (0.56, 0.8), (0.53, 0.82), (0.5, 0.77), (0.38, 0.1), (0, 0.1)], tone, r=0.012, n=1, seg=26)
        for h in (0.22, 0.6):
            m.torus(0, h, 0, 0.42 + h * 0.14, 0.016, tone, seg=26, tube=6)
        a = np.linspace(0.25, math.pi - 0.25, 14)
        m.rod(np.stack([np.cos(a) * 0.55, 0.62 + np.sin(a) * 0.62, 0 * a + 0.05], 1), 0.018, IRON, seg=6)


def log(m, a, b, r):
    """A split-ready log: bark outside, pale rings at the ends."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, 4)[:, None]
    m.rod(a + (b - a) * t, r, Tone(0x7a5638, "bark", 0.92), seg=11)
    d = (b - a) / np.linalg.norm(b - a)
    m.rod([b - d * 0.01, b + d * 0.012], r * 0.88, Tone(0xdcb988, "wood", 0.8), seg=11)
    m.rod([b, b + d * 0.018], r * 0.5, Tone(0xc89c66, "wood", 0.8), seg=9)


def sack(m, x, z, s=1.0, y=0.0, c=0xcdb489):
    t = Tone(c, "weave", 0.95)
    pl = lambda h, a: 0.018 * np.sin(a * 5 + h * 6) + 0.05 * np.sin(a * 2 + 1)
    with m.at(x, y, z, k=s):
        m.lathe(None, t, smooth=[(0.02, 0.0), (0.46, 0.0), (0.58, 0.12), (0.62, 0.42), (0.55, 0.78), (0.34, 1.05), (0.17, 1.15), (0.24, 1.3), (0.3, 1.36), (0.2, 1.34), (0.05, 1.2)], seg=26, bump=pl)
        m.torus(0, 1.15, 0, 0.18, 0.028, Tone(0x8a6a3c, "plain", 0.9), seg=18, tube=6)


def pot(m, x, y, z, r, h, tone=CLAY):
    with m.at(x, y, z):
        m.lathe([(0, 0), (r * 0.68, 0), (r * 0.92, h * 0.78), (r * 1.06, h * 0.78), (r * 1.08, h), (r * 0.92, h), (r * 0.88, h * 0.86), (0, h * 0.84)], tone, r=0.025, seg=26)
        m.cyl(0, h * 0.82, 0, r * 0.88, 0.05, SOIL, b=0.01, seg=20, n=1)


def topiary(m, x, z, y=0.0, s=1.0, balls=2, tub=NAVY):
    """Clipped balls on a stem, in a tub."""
    with m.at(x, y, z, k=s):
        m.lathe([(0.4, 0), (0.44, 0.06), (0.52, 0.72), (0.6, 0.76), (0.6, 0.92), (0.5, 0.92), (0.47, 0.8), (0, 0.78)], tub, r=0.03, seg=26)
        m.cyl(0, 0.76, 0, 0.46, 0.05, SOIL, b=0.02, seg=20)
        m.rod([(0, 0.7, 0), (0.03, 1.6, 0.02), (0, 2.0, 0)], 0.06, DARKW, seg=8)
        clump(m, (0, 1.65, 0), 0.66, 900, 0.15, DEEP, sy=0.95, inner=0.88, under=1.1, core=0.88)
        if balls > 1:
            clump(m, (0, 2.82, 0), 0.47, 520, 0.14, DEEP, sy=0.95, inner=0.88, under=1.1, core=0.88)


def planter(m, x, z, w, d=0.75, h=0.6, tone=NAVY, y=0.0, pick=0):
    """A box of flowers; x is its left end, z its back."""
    m.box(x, y, z, w, h, d, tone, b=0.045)
    m.box(x - 0.05, y + h - 0.05, z - 0.05, w + 0.1, 0.11, d + 0.1, WHITE, b=0.03)
    m.box(x + 0.06, y + h, z + 0.06, w - 0.12, 0.07, d - 0.12, SOIL, b=0.01)
    k = max(2, int(round(w / 0.4)))
    for q in range(k):
        bush(m, x + (q + 0.5) * w / k, y + h + 0.24, z + d / 2, min(0.34, d * 0.45), GREEN, 80, 0.15, [FLOWERS[(q * 2 + pick) % 5], FLOWERS[(q + 1 + pick) % 5]], 5)


def windowbox(m, x, y, z, w, tone=NAVY, pick=0):
    m.box(x, y, z, w, 0.36, 0.46, tone, b=0.04)
    for q in range(max(2, int(w / 0.36))):
        n = max(2, int(w / 0.36))
        bush(m, x + (q + 0.5) * w / n, y + 0.5, z + 0.24, 0.25, GREEN, 52, 0.14, [FLOWERS[(q + pick) % 5]], 4)


def signboard(m, x, y, z, w, h, frame=NAVY, face=None, lamps=2, legs=0.0):
    """The board every name goes on: a moulded frame, a white face whose front is at z. The cloth hangs over it."""
    m.slab(rect(x - w / 2 - 0.2, y - 0.2, x + w / 2 + 0.2, y + h + 0.2), z - 0.34, 0.26, frame, b=0.05, r=0.05, n=2)
    m.slab(rect(x - w / 2 - 0.1, y - 0.1, x + w / 2 + 0.1, y + h + 0.1), z - 0.1, 0.12, BRASS, b=0.03, r=0.03, n=2, back=False, holes=[rect(x - w / 2, y, x + w / 2, y + h)])
    m.box(x - w / 2 - 0.02, y - 0.02, z - 0.1, w + 0.04, h + 0.04, 0.1, face or WHITE, b=0.01)
    m.mark("sign", x, y, z, w=w, h=h)
    from store import sign_lamp
    for i in range(lamps):
        sign_lamp(m, x - w / 2 + (i + 0.5) * w / lamps, y + h + 0.12, z - 0.12, out=0.85)


def hanging_lantern(m, x, y, z, r=0.26, h=0.62, power=150, node=None, chain=0.5):
    """A square storm lantern on a chain; it can sway from its hook (y is the hook)."""
    def make():
        m.rod([(0, 0, 0), (0, -chain, 0)], 0.018, IRON, seg=6)
        t = -chain
        m.torus(0, t, 0, 0.05, 0.014, IRON, seg=12, tube=6)
        m.lathe([(0.03, t - 0.02), (0.08, t - 0.08), (r * 1.25, t - 0.26), (r * 1.25, t - 0.31), (0, t - 0.31)], IRON, r=0.012, n=1, seg=4, a0=math.pi / 4, a1=TAU + math.pi / 4)
        y0 = t - 0.31 - h
        for a in range(4):
            b = a * TAU / 4 + math.pi / 4
            m.rod([(math.cos(b) * r, y0, math.sin(b) * r), (math.cos(b) * r, t - 0.3, math.sin(b) * r)], 0.022, IRON, seg=6)
        for k in (y0, y0 + h * 0.5):
            for a in range(4):
                b, c = a * TAU / 4 + math.pi / 4, (a + 1) * TAU / 4 + math.pi / 4
                m.rod([(math.cos(b) * r, k, math.sin(b) * r), (math.cos(c) * r, k, math.sin(c) * r)], 0.016, IRON, seg=5)
        m.cbox(0, y0 - 0.06, 0, r * 1.7, 0.07, r * 1.7, IRON, b=0.02)
        m.ball(0, y0 + h * 0.42, 0, r * 0.42, Tone(0xffd9a0, "plain", 0.4, g=1.0), sy=1.4, seg=14, rings=9)
        return y0 + h * 0.42
    with m.at(x, y, z):
        if node:
            with m.into(node):
                k = make()
        else:
            k = make()
        m.light(0, k, 0, power, r * 0.7)
        m.mark(f"lamp{len(m.marks)}", 0, k, 0)


def corrugated(m, x, w, z1, long, height, tone=None, tin=0x9fa9b2, rust=0x9a4f2c, much=0.35, dy=0.0, lean=0.0, wave=0.3, seed=0.0, bend=0.05):
    """A sheet of wavy tin lying on a slope, front edge at z1; height(z) gives the slope. Rust gathers at the edges."""
    a, b = lin(tin), lin(rust)
    def f(u, v):
        xx = x + w * u + lean * long * v
        zz = z1 - long * v
        ridge = np.sin(u * round(w / wave) * TAU) * 0.055
        return np.stack([xx, height(zz) + dy + ridge + bend * wob(u * 2, v * 2.4, seed), zz], -1)
    def col(u, v):
        e = np.maximum(np.exp(-v * 9), np.exp(-(1 - v) * 11)) * 0.8
        k = np.clip((e + wob(u * w * 1.1, v * long * 0.9, seed + 3) * 0.9 - (1 - much)) * 2.4, 0, 1)[..., None]
        return (a + (b - a) * k) * (0.92 + 0.1 * wob(u * w * 2.7, v * 3, seed))[..., None]
    m.sheet(f, int(round(w / wave)) * 5, 10, tone or Tone(0xffffff, "clean", 0.45, 0.35), double=0.03, C=col)


def paper(m, x, y, z, w, h, k=0):
    """A pasted notice, one corner lifting."""
    def f(u, v):
        lift = np.clip(u - 0.6, 0, 1) * np.clip(0.4 - v, 0, 1) * (0.9 if k % 2 else 0.3)
        return np.stack([x + w * u, y + h * v, z + 0.012 + lift], -1)
    m.sheet(f, 6, 6, Tone(0xf3ead2, "clean", 0.85), double=0.006)
    ink = [Tone(c, "clean", 0.85) for c in (0xc8402e, 0x2c3440, 0x2c3440, 0x2f7fe6)]
    m.box(x + w * 0.12, y + h * 0.76, z + 0.012, w * 0.76, h * 0.1, 0.012, ink[0], b=0.002, n=0, skip="z")
    for q in range(3):
        m.box(x + w * 0.12, y + h * (0.62 - q * 0.1), z + 0.012, w * (0.7 - 0.14 * ((q + k) % 3)), h * 0.035, 0.01, ink[1], b=0.002, n=0, skip="z")


def flag(m, x, y, z, h, a=BLUE, b=CREAM, w=2.4, node="flag"):
    """A pole with a flag that the game waves (its pole is where it turns)."""
    m.cyl(x, y, z, 0.15, 0.28, IRON, b=0.03, seg=14)
    m.cyl(x, y + 0.2, z, 0.055, h, WHITE, top=0.04, b=0.01, seg=12)
    m.ball(x, y + h + 0.25, z, 0.11, BRASS, seg=14, rings=9)
    with m.at(x, y + h - 1.6, z):
        with m.into(node):
            for k, t in enumerate((a, b)):
                def f(u, v, k=k):
                    return np.stack([0.05 + w * u, k * 0.75 + 0.75 * v - 0.12 * u, 0.2 * np.sin(u * 7) * u ** 0.6], -1)
                m.sheet(f, 20, 4, Tone(t.c, "canvas", 0.85), double=0.014)


def canopy(m, x, y, z, w, a, b, out, drop, stripes=9, sag=0.09, ribs=3, frame=IRON):
    """A big striped cloth on poles: from (y, z) at the back it falls `drop` over `out`, sagging between its ribs."""
    sw = w / stripes
    k = math.hypot(out, drop)
    for i in range(stripes):
        c = Tone(a.c if i % 2 == 0 else b.c, "canvas", 0.88)
        u0 = i * sw
        def top(u, v, u0=u0):
            xx = u0 + u * sw
            s = sag * np.sin(v * math.pi) * (0.55 - 0.45 * np.cos(xx / w * ribs * TAU))
            return np.stack([x + xx, y - drop * v - s, z + out * v], -1)
        m.sheet(top, 3, 12, c, double=-0.03, edges="cd" + ("a" if i == 0 else "") + ("b" if i == stripes - 1 else ""))
        def edge(u, v, u0=u0):
            xx = u0 + u * sw
            r = 0.34 + 0.2 * np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1))
            return np.stack([x + xx, y - drop - r * v, z + out + 0.03 * np.sin(v * 3) + 0.02 * np.sin(xx * 4) * v], -1)
        m.sheet(edge, 8, 3, c, double=-0.03, edges="cd")
    m.rod([(x + 0.02, y - drop - 0.05, z + out - 0.03), (x + w - 0.02, y - drop - 0.05, z + out - 0.03)], 0.05, frame, seg=10)
    m.rod([(x + 0.02, y - 0.05, z), (x + w - 0.02, y - 0.05, z)], 0.05, frame, seg=10)
    for q in range(ribs + 1):
        sx = x + 0.04 + (w - 0.08) * q / ribs
        m.rod([(sx, y - 0.06, z), (sx, y - drop - 0.06, z + out)], 0.034, frame, seg=8)
    return k


def scale(m, x, y, z, s=1.0):
    """A brass balance with two pans on chains."""
    with m.at(x, y, z, k=s):
        m.box(-0.55, 0, -0.35, 1.1, 0.16, 0.7, DARKH, b=0.04)
        m.lathe([(0.26, 0.16), (0.26, 0.2), (0.1, 0.26), (0.07, 0.4), (0.09, 0.46), (0.055, 0.6), (0.05, 1.3), (0.09, 1.36), (0, 1.46)], BRASS, r=0.02, seg=20)
        with m.at(0, 1.38, 0):
            with m.into("swayscale"):
                m.sweep([(-0.72, 0.03, 0), (-0.35, 0.0, 0), (0, 0.05, 0), (0.35, 0.0, 0), (0.72, 0.03, 0)], [(-0.02, -0.045), (0.02, -0.045), (0.02, 0.045), (-0.02, 0.045)], BRASS)
                for px in (-0.7, 0.7):
                    for a in (0.5, 2.6, 4.7):
                        m.rod([(px, 0.03, 0), (px + math.cos(a) * 0.34, -0.72, math.sin(a) * 0.34)], 0.011, BRASS, seg=4)
                    with m.at(px, -0.8, 0):
                        m.lathe([(0, 0.0), (0.22, 0.01), (0.37, 0.09), (0.39, 0.1), (0.36, 0.1), (0.2, 0.03), (0, 0.025)], BRASS, r=0.008, n=1, seg=24)


def bicycle(m, x, z, ry=0.0):
    """A delivery bicycle, front wheel to +x: spokes, chain, basket in front, crate behind."""
    r = 1.5
    frame = Tone(0x17408f, "clean", 0.26, skin="coat")
    with m.at(x, 0, z, ry=ry):
        for wx in (0, 4.5):
            with m.at(wx, r, 0, rx=math.pi / 2):
                m.torus(0, 0, 0, r - 0.1, 0.105, RUBBER, seg=44, tube=9)
                m.lathe([(r - 0.26, -0.05), (r - 0.18, -0.07), (r - 0.18, 0.07), (r - 0.26, 0.05), (r - 0.262, -0.049)], STEEL, r=0.015, n=1, seg=44)
                m.cyl(0, -0.14, 0, 0.1, 0.28, STEEL, b=0.02, seg=14)
            for q in range(18):
                a = q / 18 * TAU
                s = 1 if q % 2 else -1
                m.rod([(wx + math.cos(a + 0.5 * s) * 0.09, r + math.sin(a + 0.5 * s) * 0.09, s * 0.09), (wx + math.cos(a) * (r - 0.22), r + math.sin(a) * (r - 0.22), 0)], 0.0095, STEEL, seg=4)
            a = np.linspace(-0.15, math.pi * 0.72, 16) + (0.45 if wx else 0.55)
            m.sweep(np.stack([wx + np.cos(a) * (r + 0.12), r + np.sin(a) * (r + 0.12), 0 * a], 1), [(-0.12, -0.012), (0.12, -0.012), (0.09, 0.03), (-0.09, 0.03)], frame, up=(0, 0, 1)) if False else m.rod(np.stack([wx + np.cos(a) * (r + 0.13), r + np.sin(a) * (r + 0.13), 0 * a], 1), 0.05, frame, seg=8)
        crank, seat, head = np.array([1.9, r - 0.1, 0]), np.array([1.45, r + 2.1, 0]), np.array([3.85, r + 2.1, 0])
        for a, b, t in ((crank, seat, 0.075), (crank, head - (0, 0.35, 0), 0.085), (seat - (0, 0.15, 0), head - (0, 0.06, 0), 0.075), (head - (0, 0.45, 0), head + (-0.07, 0.45, 0), 0.09)):
            m.rod([a, b], t, frame, seg=12)
        for s in (-1, 1):
            m.rod([crank + (0, 0, s * 0.07), (0, r, s * 0.17)], 0.04, frame, seg=8)
            m.rod([seat - (0.0, 0.2, 0) + (0, 0, s * 0.07), (0, r, s * 0.17)], 0.035, frame, seg=8)
            m.rod(spline([head + (0, -0.4, s * 0.08), (4.05, r + 1.2, s * 0.15), (4.5, r, s * 0.17)], 5), 0.045, frame, seg=8)
        # Pedals, chain, stand.
        with m.at(*crank, rx=math.pi / 2):
            m.cyl(0, 0.13, 0, 0.36, 0.035, STEEL, b=0.01, seg=26)
        t = np.linspace(0, TAU, 25)[:-1]
        m.rod([(1.9 + 0.37 * math.cos(v) if math.cos(v) > 0 else 0.13 * math.cos(v), (r - 0.1 if math.cos(v) > 0 else r) + (0.37 if math.cos(v) > 0 else 0.13) * math.sin(v), 0.15) for v in t], 0.022, IRON, seg=5, closed=True)
        for s in (-1, 1):
            e = crank + (s * 0.26, -s * 0.42, s * 0.25)
            m.rod([crank + (0, 0, s * 0.2), e], 0.035, STEEL, seg=8)
            m.box(e[0] - 0.17, e[1] - 0.04, e[2] + (0 if s > 0 else -0.24), 0.34, 0.08, 0.24, RUBBER, b=0.02)
        m.rod([(1.0, r - 0.15, 0.12), (0.5, 0.02, 0.62)], 0.035, STEEL, seg=8)
        # Saddle and handlebar, with a brass bell.
        m.rod([seat, seat + (-0.06, 0.32, 0)], 0.045, STEEL, seg=8)
        m.carve(lambda X, Y, Z: _saddle(X, Y, Z, seat), (0.7, r + 2.2, -0.4), (2.2, r + 2.8, 0.4), 0.05, Tone(0x6b3f24, "clean", 0.4), tris=900)
        hb = head + (-0.07, 0.5, 0)
        m.rod(spline([hb + (-0.55, -0.02, -0.72), hb + (-0.2, 0.08, -0.6), hb + (0.1, 0.12, -0.25), hb + (0.1, 0.12, 0.25), hb + (-0.2, 0.08, 0.6), hb + (-0.55, -0.02, 0.72)], 5), 0.045, STEEL, seg=9)
        for s in (-1, 1):
            m.rod([hb + (-0.34, 0.04, s * 0.655), hb + (-0.62, -0.04, s * 0.745)], 0.075, Tone(0x6b3f24, "clean", 0.6), seg=10)
        with m.at(*(hb + (0.02, 0.18, 0.36))):
            with m.into("bell"):
                m.lathe([(0.13, 0), (0.14, 0.02), (0.12, 0.09), (0.05, 0.13), (0, 0.135)], BRASS, r=0.015, seg=18)
                m.ball(0, 0.145, 0, 0.022, BRASS, seg=8, rings=5)
        # A wicker basket in front and a rack with a crate behind.
        with m.at(4.72, r + 1.72, 0):
            for k in range(5):
                yy = k * 0.17
                g = 0.03 * k
                m.rod([(-0.42 - g, yy, -0.44 - g), (0.42 + g, yy, -0.44 - g), (0.42 + g, yy, 0.44 + g), (-0.42 - g, yy, 0.44 + g)], 0.05, Tone([0xc99a5e, 0xb98a4e][k % 2], "weave", 0.85), seg=7, closed=True)
            for k in range(20):
                s = k / 20 * 4
                p = [(-1 + 2 * (s % 1), -1), (1, -1 + 2 * (s % 1)), (1 - 2 * (s % 1), 1), (-1, 1 - 2 * (s % 1))][int(s)]
                m.rod([(p[0] * 0.43, -0.03, p[1] * 0.45), (p[0] * 0.55, 0.76, p[1] * 0.57)], 0.028, Tone(0xb98a4e, "weave", 0.85), seg=5)
            m.box(-0.42, -0.02, -0.44, 0.84, 0.04, 0.88, PINEH, b=0.01)
        m.box(-0.95, r + 1.76, -0.44, 1.9, 0.06, 0.88, IRON, b=0.02)
        for s in (-1, 1):
            m.rod([(-0.5, r + 1.76, s * 0.3), (0, r + 0.02, s * 0.2)], 0.025, IRON, seg=6)
        crate(m, -0.9, r + 1.82, -0.62, 1.8, 0.72, 1.24)


def _saddle(X, Y, Z, at):
    from kit import d_limb, smin
    x, y, z = X - at[0], Y - at[1] - 0.42, Z
    a = d_limb(x, y, z * 0.92, (-0.42, 0.02, 0), (0.05, 0.0, 0), 0.27, 0.16)
    b = d_limb(x, y, z, (0.0, 0.0, 0), (0.48, -0.03, 0), 0.13, 0.07)
    return np.maximum(smin(a, b, 0.12), -(y + 0.1))


def bunch(m, x, y, z, c, kind="onion"):
    """Onions or chillies tied on a string, hanging from y."""
    m.rod([(x, y, z), (x, y - 0.55, z)], 0.014, PINE, seg=5)
    if kind == "onion":
        for j in range(8):
            a = j * 2.4
            m.ball(x + math.cos(a) * 0.12, y - 0.45 - j * 0.12, z + math.sin(a) * 0.12, 0.13, Tone(c, "plain", 0.35), sy=0.95, seg=12, rings=8)
            m.rod([(x + math.cos(a) * 0.1, y - 0.34 - j * 0.12, z + math.sin(a) * 0.1), (x, y - 0.28 - j * 0.12, z)], 0.02, PINE, seg=4)
    else:
        for j in range(26):
            a, h = j * 2.4, 0.35 + (j // 3) * 0.1
            d = np.array([math.cos(a), 0, math.sin(a)])
            p = np.array([x, y - h, z])
            m.rod(spline([p, p + d * 0.13 + (0, -0.07, 0), p + d * 0.15 + (0, -0.27, 0)], 3), 1.0, Tone([0xd23a24, 0xb92c1c, 0x5f9a35][j % 3 if j % 9 == 2 else j % 2], "plain", 0.25), seg=6, scale=np.linspace(0.05, 0.012, 7))


def pricecard(m, x, y, z, w=0.62, h=0.46):
    m.rod([(x, y - 0.35, z - 0.03), (x, y + 0.05, z - 0.02)], 0.014, STEEL, seg=5)
    m.box(x - w / 2, y, z - 0.02, w, h, 0.03, CARD, b=0.008)
    m.box(x - w * 0.34, y + h * 0.54, z + 0.01, w * 0.68, h * 0.17, 0.008, Tone(0xc7332a, "clean", 0.8), b=0.002, n=0, skip="z")
    m.box(x - w * 0.34, y + h * 0.22, z + 0.01, w * 0.44, h * 0.13, 0.008, IRON, b=0.002, n=0, skip="z")
