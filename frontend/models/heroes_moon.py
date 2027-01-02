"""
Your nine buildings as the moon base would build them (phase 48): white panels with real gaps between them, grey metal, gold foil,
orange trim, dark glass, dust on everything near the ground. A landing pod that never left at first, at last a launch tower.
Doors, signs, sizes, goods and what stands outside are where heroes.py has them, so everything else in the game fits as it is.
blender -b -P models/heroes.py -- <raw out> <name> style=moon [draft] [lean]
"""
import math

import numpy as np

import heroes3 as H3
import kit
from arch import Site
from kit import TAU, Tone, rect, spline
from moon_town import LEAFY, barrel as drumalong, dish
from parts import BLUE, GLASS, NAVY

around = H3.around
WHITEP = [Tone(c, "clean", 0.42) for c in (0xf3f2ed, 0xe9e8e3, 0xf7f6f2, 0xdfe0de, 0xefece4)]
SEAM = Tone(0x3b4049, "clean", 0.7, 0.2)
GREYM = Tone(0x9aa1aa, "clean", 0.42, 0.55)
SILVER = Tone(0xcfd5da, "clean", 0.28, 0.7)
DARKM = Tone(0x4d535d, "clean", 0.5, 0.45)
FOILS = [0xe7a63a, 0xf2bb4e, 0xd99328, 0xf7c965]
GOLDF = Tone(0xe9aa3e, "clean", 0.3, 0.55)
ORANGE = Tone(0xee6a26, "clean", 0.45)
DEEPOR = Tone(0xc94f18, "clean", 0.5)
DGLASS = Tone(0x1c2738, "clean", 0.12, 0.35)
DUSTC = (0xa9a7a8, 0x8f8e92)
ROCKC = [0x77767c, 0x94939a, 0xb0afb4, 0x66656c]
REGO = Tone(0x9a999e, "gravel", 0.98)
CONCM = Tone(0xa5a5aa, "concrete", 0.95)
RUBBERM = Tone(0x25282d, "rubber", 0.85)
TAPE = Tone(0xc9ced3, "clean", 0.35, 0.5)
ICE = Tone(0xbfeaff, "clean", 0.3, g=0.9)
AMBER = Tone(0xffb04a, "clean", 0.3, g=1.0)
REDL = Tone(0xff4a2c, "clean", 0.3, g=1.0)
FIRE = (1.0, 0.3, 0.06)  # the colour a furnace throws on the walls
MOLTEN = Tone(0xff6a14, "clean", 0.5, g=1.0)
INSIDE = Tone(0xefe3cb, "clean", 0.7)
FLOORM = Tone(0x8a8d93, "panel", 0.6)


def site(m, seed=5):
    return Site(m, 1 if getattr(m, "lean", False) else 0, seed)


# ---------- Parts ----------

def on(m, a, b, d):
    """The flat frame of a face: x from a to b, y towards d, z out of it. Returns it with the width and d's place in it."""
    a, b, d = (np.asarray(v, float) for v in (a, b, d))
    X = (b - a) / np.linalg.norm(b - a)
    Z = np.cross(X, d - a)
    Z /= np.linalg.norm(Z)
    A = np.eye(4)
    A[:3, 0], A[:3, 1], A[:3, 2], A[:3, 3] = X, np.cross(Z, X), Z, a
    return kit._At(m, A), lambda p: (float((np.asarray(p, float) - a) @ X), float((np.asarray(p, float) - a) @ A[:3, 1]))


def white(m):
    return WHITEP[int(m.rng.integers(0, len(WHITEP)))]


def rivets(m, pts, z, r=0.035, tone=GREYM):
    if getattr(m, "lean", False):
        return
    k = 6
    a = np.arange(k) / k * TAU
    N = np.vstack([np.stack([np.cos(a), np.sin(a), 0.5 + 0 * a], 1), [[0, 0, 1.0]]])
    F = np.array([[i, (i + 1) % k, k] for i in range(k)])
    for x, y in pts:
        P = np.vstack([np.stack([x + r * np.cos(a), y + r * np.sin(a), 0 * a + z - 0.004], 1), [[x, y, z + r * 0.62]]])
        m.add(P, N, P[:, :2], F, tone)


def flat(m, line, z, tone):
    """One flat face, seen from the front only."""
    import mathutils
    L = np.asarray(line, float)
    F = np.array(mathutils.geometry.tessellate_polygon([[mathutils.Vector((*v, 0)) for v in L]]), int)
    a, b, c = L[F[:, 0]], L[F[:, 1]], L[F[:, 2]]
    bad = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) < 0
    F[bad] = F[bad][:, ::-1]
    m.add(np.column_stack([L, np.full(len(L), z)]), np.tile([0, 0, 1.0], (len(L), 1)), L * 0.5, F, tone)


def reveal(m, line, z0, z1, tone):
    """The sides of an opening, seen from inside it."""
    L = np.asarray(line, float)
    n = len(L)
    d = np.roll(L, -1, 0) - np.roll(L, 1, 0)
    N = np.stack([-d[:, 1], d[:, 0]], 1) / np.linalg.norm(d, axis=1)[:, None]
    P = np.vstack([np.column_stack([L, np.full(n, z)]) for z in (z0, z1)])
    F = np.array([t for i in range(n) for j in [(i + 1) % n] for t in ([i, n + i, n + j], [i, n + j, j])])
    m.add(P, np.column_stack([np.vstack([N, N]), np.zeros(2 * n)]), P[:, :2] * 0.5, F, tone)


def plate(m, line, z=0.0, d=0.07, tone=None, holes=(), studs=True, r=0.07):
    """One panel of the skin: rounded corners, its own white, a rivet near each corner. line: corners anticlockwise."""
    m.slab(line, z, d, tone or white(m), holes=holes, b=0.028, r=r if not holes else 0.0, n=1, bn=1, back=False)
    if studs:
        c = np.mean(np.asarray(line, float), 0)
        P = [np.asarray(p, float) + (c - p) / np.linalg.norm(c - p) * 0.17 for p in line]
        rivets(m, P, z + d)


def facet(m, a, b, c, d, nx=1, ny=1, gap=0.028, t=0.07, tone=None, back=SEAM, studs=True, skip=(), r=0.06):
    """A flat (or nearly flat) face of panels with gaps between them on a dark back: a, b below (left to right from outside), c, d above."""
    at, to = on(m, a, b, d)
    a, b, c, d = (np.array(to(p)) for p in (a, b, c, d))
    g = lambda u, v: (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
    with at:
        if back is not None:
            m.quad((*a, 0), (*b, 0), (*c, 0), (*d, 0), back, cut=2)
        for i in range(nx):
            for j in range(ny):
                if (i, j) in skip:
                    continue
                q = [g(i / nx, j / ny), g((i + 1) / nx, j / ny), g((i + 1) / nx, (j + 1) / ny), g(i / nx, (j + 1) / ny)]
                k = np.mean(q, 0)
                q = [p + (k - p) * min(0.4, gap * 1.4 / max(np.linalg.norm(k - p), 1e-6)) for p in q]
                if np.linalg.norm(q[2] - q[3]) < 0.05:
                    q = q[:3]
                plate(m, [tuple(p) for p in q], 0, t, tone, studs=studs, r=r)
    return at


def foil(m, a, b, c, d, deep=0.1, seed=0.0, nu=14, nv=6, tone=GOLDF):
    """Gold foil over something soft: creased, pulled in where it is stitched."""
    at, to = on(m, a, b, d)
    a, b, c, d = (np.array(to(p)) for p in (a, b, c, d))
    L, H = np.linalg.norm(b - a), np.linalg.norm(d - a)
    if getattr(m, "lean", False):
        nu, nv = max(2, nu // 3), max(1, nv // 2)
    q = max(1, round(L / 1.1))

    def f(u, v):
        p = (a * (1 - u[..., None]) + b * u[..., None]) * (1 - v[..., None]) + (d * (1 - u[..., None]) + c * u[..., None]) * v[..., None]
        x, y = u * L, v * H
        puff = np.abs(np.sin(u * math.pi * q)) ** 0.45 * np.sin(np.clip(v, 0, 1) * math.pi) ** 0.4
        crease = np.sin(x * 5.1 + y * 7.3 + seed) + np.sin(x * 9.7 - y * 6.1 + seed * 2) + np.sin(y * 13 + x * 3 + seed)
        return np.concatenate([p, (0.015 + deep * puff + 0.028 * crease * puff)[..., None]], -1)

    def C(u, v):
        n = np.sin(u * L * 6.3 + seed) + np.sin(v * H * 8.1 + u * L * 3 + seed)
        w = np.array([kit.lin(k) for k in FOILS])
        i = np.clip(((n + 2) / 4 * 3.99).astype(int), 0, 3)
        return w[i]
    with at:
        m.sheet(f, nu, nv, tone, C=C)


def capsule(x0, y0, x1, y1, r, n=0):
    """A rectangle with very round corners, as an outline."""
    r = min(r, (x1 - x0) / 2, (y1 - y0) / 2)
    n = n or (6 if r > 0.9 else 5 if r > 0.5 else 3)
    out = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -math.pi / 2), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, math.pi / 2), (x0 + r, y0 + r, math.pi)):
        out += [(cx + r * math.cos(a0 + i / n * math.pi / 2), cy + r * math.sin(a0 + i / n * math.pi / 2)) for i in range(n + 1)]
    keep = [out[0]]
    for p in out[1:]:
        if math.dist(p, keep[-1]) > 1e-4:
            keep.append(p)
    return keep if math.dist(keep[0], keep[-1]) > 1e-4 else keep[:-1]


def circle(x, y, r, k=28):
    return kit.ngon(x, y, r, k)


def porthole(m, x0, y0, x1, y1, r, z=0.07, deep=0.3, tone=GREYM, t=0.13, glass=GLASS, bars=0, cols=0, inner=SEAM, bolts=True):
    """A window with round corners in a wall whose face is z: a thick ring outside, its reveal, real glass."""
    o = lambda k: capsule(x0 - k, y0 - k, x1 + k, y1 + k, r + k)
    m.slab(o(t), z - 0.02, 0.13, tone, holes=[o(-0.02)], b=0.035, r=0.0, n=1, bn=1, back=False)
    reveal(m, o(-0.02), z - deep, z + 0.06, inner)
    if glass is not None:
        flat(m, o(0.0), z - deep * 0.6, glass)
    for i in range(1, bars + 1):
        y = y0 + (y1 - y0) * i / (bars + 1)
        m.box(x0, y - 0.04, z - deep * 0.6 + 0.03, x1 - x0, 0.08, 0.07, tone, b=0.015, skip="z")
    for i in range(1, cols + 1):
        x = x0 + (x1 - x0) * i / (cols + 1)
        m.box(x - 0.035, y0, z - deep * 0.6 + 0.03, 0.07, y1 - y0, 0.06, tone, b=0.015, skip="z")
    if bolts:
        ring = o(t * 0.5)
        k = max(1, len(ring) // 10)
        rivets(m, ring[::k], z + 0.11, 0.03, DARKM)


def ringwin(m, x, y, r, **k):
    porthole(m, x - r, y - r, x + r, y + r, r, **k)


def strut(m, a, b, r=0.11, collar=ORANGE, tone=GREYM):
    """One member of a leg: a thick sleeve and a thinner rod that slides in it."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    c = a + (b - a) * 0.55
    m.rod([a, c], r, tone, seg=10)
    m.rod([c, b], r * 0.66, SILVER, seg=8)
    m.rod([c - (b - a) * 0.03, c + (b - a) * 0.02], r * 1.25, collar, seg=10)


def footpad(m, x, z, r=0.62, y=0.0):
    with m.at(x, y, z):
        m.lathe([(r * 0.8, 0), (r, 0.06), (r, 0.14), (r * 0.5, 0.26), (r * 0.25, 0.42), (0, 0.42)], GREYM, r=0.03, seg=22)
        m.torus(0, 0.13, 0, r, 0.045, DARKM, seg=22, tube=6)


def moonstone(m, x, y, z, r, s=0, sy=0.72):
    """One lump of grey rock, all facets."""
    n = 12
    i = np.arange(n) + 0.5
    ph = np.arccos(1 - 2 * i / n)
    th = math.pi * (1 + 5 ** 0.5) * i + s
    q = np.random.default_rng(int(abs(x * 91 + z * 57 + y * 13 + s * 7) * 10) + 1)
    V = np.stack([np.cos(th) * np.sin(ph), np.cos(ph) * sy, np.sin(th) * np.sin(ph)], 1) * (r * (0.78 + 0.34 * q.random(n)))[:, None]
    from mathutils import Vector
    from mathutils.geometry import convex_hull_2d  # noqa: F401 (only to be sure the module is here)
    import bmesh
    bm = bmesh.new()
    for v in V:
        bm.verts.new(Vector(v))
    bmesh.ops.convex_hull(bm, input=bm.verts)
    P, N, F, C = [], [], [], []
    col = kit.lin(ROCKC[int(q.integers(0, 4))])
    for f in bm.faces:
        p = np.array([v.co for v in f.verts])
        nn = np.cross(p[1] - p[0], p[2] - p[0])
        nn /= np.linalg.norm(nn)
        if nn @ p.mean(0) < 0:
            p, nn = p[::-1], -nn
        base = len(P)
        P += list(p)
        N += [nn] * len(p)
        C += [col * (0.82 + 0.3 * q.random())] * len(p)
        F += [[base, base + j, base + j + 1] for j in range(1, len(p) - 1)]
    bm.free()
    P, N = np.array(P), np.array(N)
    m.add(P + (x, y, z), N, (P[:, :2] + P[:, 2:]) * 0.5, np.array(F), Tone(0xffffff, "concrete", 0.98), C=np.array(C))


def heap(m, x, y, z, w, d, h, n=26, r=0.3, seed=1):
    """A heap of moon rock on a base of dust."""
    q = np.random.default_rng(seed)
    m.sheet(lambda u, v: np.stack([x + (v - 0.5) * w, y + h * 0.8 * np.sin(u * math.pi) ** 0.8 * np.sin(v * math.pi) ** 0.8, z + (u - 0.5) * d], -1), 6, 6, REGO)
    for _ in range(n if not getattr(m, "lean", False) else n // 3):
        u, v = q.random(2) * 0.84 + 0.08
        m_y = y + h * 0.8 * math.sin(u * math.pi) ** 0.8 * math.sin(v * math.pi) ** 0.8
        moonstone(m, x + (v - 0.5) * w, m_y + 0.02, z + (u - 0.5) * d, r * (0.6 + 0.6 * q.random()), float(q.random() * 6))


def mcrate(m, x, y, z, w, h, d, tone=None, rock=True, seed=2):
    """An open metal crate: pressed sides in a frame, full of moon rock."""
    t = tone or GREYM
    m.box(x, y, z, w, 0.1, d, DARKM, b=0.02)
    for sx, sz, ww, dd in ((0, 0, w, 0.09), (0, d - 0.09, w, 0.09), (0, 0.09, 0.09, d - 0.18), (w - 0.09, 0.09, 0.09, d - 0.18)):
        m.box(x + sx, y + 0.08, z + sz, ww, h - 0.12, dd, t, b=0.02)
    for cx in (x - 0.03, x + w - 0.11):
        for cz in (z - 0.03, z + d - 0.11):
            m.box(cx, y, cz, 0.14, h, 0.14, DARKM, b=0.025)
    for yy in (y + h - 0.1, y + 0.05):
        m.box(x - 0.02, yy, z - 0.03, w + 0.04, 0.1, 0.06, DARKM, b=0.02)
        m.box(x - 0.02, yy, z + d - 0.03, w + 0.04, 0.1, 0.06, DARKM, b=0.02)
    for i in range(3):  # ribs pressed into the front
        m.box(x + 0.16 + i * (w - 0.32) / 3 + 0.03, y + 0.2, z + d - 0.01, (w - 0.32) / 3 - 0.06, h - 0.36, 0.035, t, b=0.015, skip="z")
    m.box(x + w * 0.5 - 0.22, y + h * 0.42, z + d + 0.02, 0.44, 0.2, 0.025, ORANGE, b=0.01, skip="z")
    if rock:
        heap(m, x + w / 2, y + h - 0.32, z + d / 2, w - 0.2, d - 0.2, 0.5, 12, 0.25, seed)


def bottle(m, x, z, r=0.28, h=1.5, tone=GOLDF, y=0.0):
    with m.at(x, y, z):
        m.lathe([(r * 0.85, 0), (r, 0.08), (r, h * 0.8), (r * 0.6, h * 0.95), (r * 0.3, h), (0, h)], tone, r=0.06, n=3, seg=18)
        m.cyl(0, h - 0.02, 0, r * 0.28, 0.16, SILVER, seg=10)
        m.torus(0, h + 0.18, 0, r * 0.42, 0.03, DARKM, seg=12, tube=5)
        for q in (0.22, 0.66):
            m.torus(0, h * q, 0, r + 0.01, 0.035, DARKM, seg=18, tube=5)


def mosspot(m, x, z, r=0.62, y=0.0, h=0.7, hue=(0x4f9a3c, 0x8fcf4a, 0xe8577a), seed=0):
    """Something green on the moon: moss and a flower or two in a white drum under its own glass."""
    with m.at(x, y, z):
        m.lathe([(r * 0.86, 0), (r, 0.1), (r, h), (r * 0.9, h + 0.06), (0, h + 0.06)], WHITEP[0], r=0.05, seg=24)
        m.torus(0, h - 0.06, 0, r + 0.01, 0.06, ORANGE, seg=24, tube=6)
        m.cyl(0, h + 0.03, 0, r * 0.86, 0.06, Tone(0x6b4a34, "gravel", 0.95), seg=18)
        for i in range(9 if not getattr(m, "lean", False) else 4):
            a, q = i * 2.4 + seed, r * 0.66 * math.sqrt((i + 0.4) / 9)
            k = 0.16 + 0.12 * ((i * 0.618) % 1)
            m.ball(math.cos(a) * q, h + 0.1 + k * 0.9 + 0.1 * (i % 3), math.sin(a) * q, k * (r / 0.5), LEAFY.but(c=hue[i % 3 if i % 4 == 3 else i % 2]), seg=9, rings=6)
        v = np.linspace(0, math.pi / 2, 7)
        m.lathe(None, GLASS, smooth=np.stack([r * 0.9 * np.cos(v), h + 0.06 + r * 1.35 * np.sin(v)], 1), seg=20)
        for i in range(3):
            a = i / 3 * math.pi
            m.rod([(math.cos(a) * r * 0.92 * math.cos(w), h + 0.06 + r * 1.37 * math.sin(w), math.sin(a) * r * 0.92 * math.cos(w)) for w in np.linspace(0, math.pi, 13)], 0.024, SILVER, seg=5)
        m.ball(0, h + 0.1 + r * 1.37, 0, 0.07, ORANGE, seg=8, rings=5)


def bollard(m, x, z, h=0.9, power=0, mark=None, y=0.0):
    """A low lamp: a white post, a ring of cold light."""
    with m.at(x, y, z):
        m.lathe([(0.24, 0), (0.24, 0.1), (0.14, 0.18), (0.14, h), (0, h)], WHITEP[0], r=0.03, seg=14)
        m.cyl(0, h, 0, 0.15, 0.2, ICE, seg=14)
        m.lathe([(0.2, h + 0.2), (0.2, h + 0.27), (0, h + 0.32)], GREYM, r=0.02, seg=14)
        m.torus(0, 0.2, 0, 0.16, 0.03, ORANGE, seg=14, tube=5)
        if power:
            m.light(0, h + 0.1, 0.25, power, 0.15)
        if mark is not None:
            m.mark(f"lamp{mark}", 0, h + 0.1, 0)


def hazard(m, x0, x1, y, z, h=0.3, k=None):
    """A band of orange and dark slanted stripes along an edge."""
    n = k or max(2, int((x1 - x0) / 0.55))
    w = (x1 - x0) / n
    m.box(x0, y, z, x1 - x0, h, 0.03, DARKM, b=0.006, skip="z")
    for i in range(n):
        a = x0 + i * w
        m.slab([(a, y + 0.02), (a + w * 0.5, y + 0.02), (min(a + w, x1), y + h - 0.02), (a + w * 0.5, y + h - 0.02)], z + 0.02, 0.022, ORANGE, b=0.004, r=0.0, n=1, bn=1, back=False)


def tapes(m, pts, w=0.16, z=0.0):
    """Strips of silver tape, each a little crooked."""
    for (ax, ay), (bx, by) in pts:
        L, a = math.hypot(bx - ax, by - ay), math.atan2(by - ay, bx - ax)
        with m.at(ax, ay, z, rz=a):
            m.slab([(0, -w / 2), (L, -w / 2 + 0.01), (L + 0.05, w * 0.1), (L, w / 2), (0.02, w / 2), (-0.04, 0)], 0, 0.014, TAPE, b=0.004, r=0.0, n=1, bn=1, back=False)


def dusty(m, top=1.6, much=0.75, nodes=("body",), floor=0.0):
    """Moon dust on whatever is near the ground: the lower, the greyer, the duller."""
    a, b = (kit.lin(c) for c in DUSTC)
    for n in nodes:
        for p in m.nodes.get(n, ()):
            if p["skin"] != "solid" or p["M"][:, 3].max() > 0.4:
                continue
            P = p["P"]
            v = np.sin(P[:, 0] * 2.1 + P[:, 2] * 1.3) * 0.5 + np.sin(P[:, 0] * 5.3 - P[:, 2] * 4.1) * 0.3
            k = np.clip(1 - (P[:, 1] - floor) / (top * (1 + 0.35 * v)), 0, 1) ** 1.25 * much
            up = np.clip(p["N"][:, 1], 0, 1)
            k = np.clip(k * (0.75 + 0.6 * up), 0, 0.92)[:, None]
            g = a * (0.5 + 0.5 * v[:, None]) + b * (0.5 - 0.5 * v[:, None])
            p["C"][:, :3] = p["C"][:, :3] * (1 - k) + g * k
            p["M"][:, 1] = p["M"][:, 1] * (1 - k[:, 0]) + 0.95 * k[:, 0]
            p["M"][:, 2] *= 1 - k[:, 0]


def octo(x, z0, z1, c):
    """The plan of a hull: a box with its corners cut off, anticlockwise from the front left, seen from above."""
    return [(-x + c, z1), (x - c, z1), (x, z1 - c), (x, z0 + c), (x - c, z0), (-x + c, z0), (-x, z0 + c), (-x, z1 - c)]


# ---------- 0: the pod that never left ----------

def shed(m):
    s = site(m)
    W, D = 9.0, 6.6
    x1, z1 = W / 2, 1.6
    z0 = z1 - D
    zc = (z0 + z1) / 2
    y0, y1, y2 = 0.72, 4.25, 5.72
    R0, R1 = octo(x1, z0, z1, 0.95), octo(3.3, z0 + 1.35, z1 - 1.35, 0.75)
    with m.into("yard"):
        # Where it came down: a shallow ring of dust blown outward, with darker ground under it.
        def scour(u, v):
            a = -v * TAU
            R = 3.0 + 3.4 * u + (0.35 * np.sin(a * 3 + 1) + 0.25 * np.sin(a * 7)) * u
            return np.stack([0.2 + np.cos(a) * R * 1.02, 0.03 + 0.17 * np.sin(u * math.pi) ** 2 * (0.7 + 0.3 * np.sin(a * 5)), 0.2 + np.sin(a) * R * 0.52], -1)
        m.sheet(scour, 9, 44, Tone(0x8d8c90, "gravel", 1.0))
        m.quad((-3.2, 0.032, 1.9), (3.6, 0.032, 1.9), (3.6, 0.032, -2.6), (-3.2, 0.032, -2.6), Tone(0x5b5b60, "gravel", 1.0))
    # ---- The hull: a belly in gold foil, one broad storey, a sloping shoulder, a flat top.
    B = octo(x1 - 0.75, z0 + 0.7, z1 - 0.7, 0.8)
    for i in range(8):
        a, b, c, d = (*B[i],), (*B[(i + 1) % 8],), R0[(i + 1) % 8], R0[i]
        foil(m, (a[0], 0.42, a[1]), (b[0], 0.42, b[1]), (c[0], y0, c[1]), (d[0], y0, d[1]), 0.05, i * 1.7, 12 if i % 2 == 0 else 5, 3)
    m.slab([(p[0], -p[1]) for p in B], 0, 0.02, DARKM, b=0, r=0, n=1, bn=1) if False else None
    for i in range(1, 8):  # the seven closed sides
        a, b = R0[i], R0[(i + 1) % 8]
        L = math.dist(a, b)
        n = 1 if L < 1.5 else 3
        if n == 1:  # the cut corners wear foil below
            foil(m, (a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], 2.45, b[1]), (a[0], 2.45, a[1]), 0.09, i, 9, 8)
            facet(m, (a[0], 2.45, a[1]), (b[0], 2.45, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]))
            m.rod([(a[0], 2.45, a[1]), (b[0], 2.45, b[1])], 0.07, GREYM, seg=6)
            continue
        facet(m, (a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]), n, 2, skip={(2, 1)} if i == 2 else ())
        if i == 2:  # one panel came from something else
            at, L = on(m, (a[0], 0, a[1]), (b[0], 0, b[1]), (a[0], 5, a[1]))[0], math.dist(a, b)
            with at:
                plate(m, rect(L * 2 / 3 + 0.03, (y0 + y1) / 2 + 0.03, L - 0.03, y1 - 0.03), 0, 0.07, Tone(0xc8823f, "clean", 0.6))
    for i in range(8):
        a, b, c, d = R0[i], R0[(i + 1) % 8], R1[(i + 1) % 8], R1[i]
        L = math.dist(a, b)
        n = 1 if L < 1.5 else 3
        facet(m, (a[0], y1, a[1]), (b[0], y1, b[1]), (c[0], y2, c[1]), (d[0], y2, d[1]), n, 1, skip={(2, 0)} if i == 0 else ())
        # A round edge of metal along every fold.
        m.rod([(a[0], y1, a[1]), (b[0], y1, b[1])], 0.1, GREYM, seg=8)
        m.rod([(a[0], y1, a[1]), (d[0], y2, d[1])], 0.085, GREYM, seg=8)
        m.rod([(a[0], y0, a[1]), (b[0], y0, b[1])], 0.1, ORANGE, seg=8)
        m.rod([(a[0], y0, a[1]), (a[0], y1, a[1])], 0.085, GREYM, seg=8)
        m.rod([(d[0], y2, d[1]), (c[0], y2, c[1])], 0.11, ORANGE, seg=8)
    a, b = R1[7], R1[2]
    m.quad((-3.3, y2, z1 - 2.1), (3.3, y2, z1 - 2.1), (3.3, y2, z0 + 2.1), (-3.3, y2, z0 + 2.1), WHITEP[3], cut=4)
    for z_, q in ((z1 - 2.1, 1), (z0 + 2.1, -1)):
        p = [(-3.3, y2, z_), (-2.55, y2, z_ + q * 0.75), (2.55, y2, z_ + q * 0.75), (3.3, y2, z_)]
        m.quad(*(p if q > 0 else p[::-1]), WHITEP[3], cut=3)
    # The front: a big round hatch, a round window, a panel gone.
    hx, hy, hr = 0.0, 2.45, 1.6
    wx, wy, wr = 2.77, 2.9, 0.7
    fx = x1 - 0.95
    gone = rect(-3.35, 1.1, -2.2, 3.9)
    with m.at(0, 0, z1):
        m.slab(rect(-fx, y0, fx, y1), -0.32, 0.32, SEAM, holes=[circle(hx, hy, hr), circle(wx, wy, wr), gone], b=0.0, r=0.0, n=1, bn=1)
        g = 0.03
        plate(m, rect(-fx + g, y0 + g, -1.86 - g, y1 - g), holes=[rect(-3.37, 1.08, -2.18, 3.92)])
        plate(m, rect(-1.86 + g, y0 + g, 1.86 - g, y1 - g), holes=[circle(hx, hy, hr + 0.02, 36)], tone=WHITEP[0])
        plate(m, rect(1.86 + g, y0 + g, fx - g, 2.02 - g))
        plate(m, rect(1.86 + g, 2.02 + g, fx - g, y1 - g), holes=[circle(wx, wy, wr + 0.02)], tone=WHITEP[1])
        # The hatch's collar, with its bolts and two hinges; the window's ring.
        m.slab(circle(hx, hy, hr + 0.27, 40), 0.05, 0.2, GREYM, holes=[circle(hx, hy, hr - 0.02, 40)], b=0.05, r=0.0, n=1, bn=1, back=False)
        m.slab(circle(hx, hy, hr + 0.2, 40), 0.24, 0.05, ORANGE, holes=[circle(hx, hy, hr + 0.06, 40)], b=0.015, r=0.0, n=1, bn=1, back=False)
        rivets(m, kit.ngon(hx, hy, hr + 0.235, 20, 0.1), 0.24, 0.045, DARKM)
        m.slab(circle(wx, wy, wr + 0.2), 0.05, 0.16, GREYM, holes=[circle(wx, wy, wr - 0.02)], b=0.045, r=0.0, n=1, bn=1, back=False)
        rivets(m, kit.ngon(wx, wy, wr + 0.1, 12), 0.2, 0.04, DARKM)
        # A name nobody can read any more, and arrows by the hatch.
        for q in range(3):
            m.box(2.12 + q * 0.34, 1.62, 0.07, 0.24, 0.14, 0.012, [ORANGE, NAVY, ORANGE][q], b=0.003, skip="z")
        tapes(m, [((-3.45, 1.0), (-2.9, 0.85)), ((2.0, 1.0), (3.3, 1.28))], 0.15, 0.075)
    # Inside: lockers, a bunk, a panel of little lights, one warm lamp.
    m.box(-3.9, y0 - 0.02, z0 + 0.5, 7.8, 0.06, D - 0.8, FLOORM, b=0.01)
    m.box(-3.9, y0, z0 + 0.7, 7.8, 3.5, 0.06, INSIDE, b=0.01)
    for sg in (-1, 1):
        m.box(sg * 3.95 - 0.03, y0, z0 + 0.7, 0.06, 3.5, D - 1.1, INSIDE, b=0.01)
    m.box(-3.9, y1 - 0.1, z0 + 0.7, 7.8, 0.06, D - 1.1, INSIDE, b=0.01)
    for q in range(4):
        m.box(-1.5 + q * 0.86, y0 + 0.05, z0 + 0.8, 0.8, 2.3, 0.55, [GREYM, ORANGE, GREYM, WHITEP[1]][q], b=0.05)
        m.box(-1.5 + q * 0.86 + 0.58, y0 + 1.1, z0 + 1.36, 0.07, 0.34, 0.05, DARKM, b=0.015)
    m.box(1.9, y0 + 0.5, z0 + 1.0, 1.9, 0.25, 2.6, WHITEP[1], b=0.06)
    m.box(1.95, y0 + 0.72, z0 + 1.1, 1.8, 0.2, 2.4, BLUE, b=0.08)
    m.box(-1.4, 3.3, z0 + 0.78, 3.0, 0.5, 0.25, DARKM, b=0.03)
    for q in range(9):
        m.ball(-1.2 + q * 0.33, 3.55, z0 + 1.04, 0.05, [AMBER, ICE, REDL][q % 3], seg=6, rings=4)
    m.bulb(0.3, 3.75, -0.6, 0.15, 1700)
    # ---- On top: the neck and the upper hatch, a little dish, tape where it leaks.
    nx, nz = -1.85, zc
    with m.at(nx, y2, nz):
        m.lathe([(1.25, -0.02), (1.25, 0.14), (1.02, 0.2), (1.02, 0.95), (1.12, 1.02), (1.12, 1.16), (0, 1.16)], GREYM, r=0.04, seg=28)
        for q in range(8):
            with m.at(ry=q / 8 * TAU):
                m.box(-0.26, 0.3, 0.98, 0.52, 0.5, 0.09, WHITEP[q % 4] if q % 3 else GOLDF, b=0.03, skip="z")
        v = np.linspace(0, math.pi / 2, 6)
        m.lathe(None, WHITEP[0], smooth=np.stack([0.98 * np.cos(v), 1.15 + 0.42 * np.sin(v)], 1), seg=26)
        m.torus(0, 1.62, 0, 0.34, 0.05, ORANGE, seg=20, tube=6)
        for q in range(4):
            a = q / 4 * TAU
            m.rod([(0, 1.62, 0), (math.cos(a) * 0.34, 1.62, math.sin(a) * 0.34)], 0.035, ORANGE, seg=5)
        m.cyl(0, 1.5, 0, 0.08, 0.16, DARKM, seg=10)
    m.rod([(-3.0, y2, zc - 1.0), (-3.0, 7.55, zc - 1.0), (-2.86, 7.75, zc - 1.0)], 0.04, DARKM, seg=6)
    m.rod([(-3.3, 7.0, zc - 1.0), (-2.7, 7.12, zc - 1.0)], 0.03, DARKM, seg=5)
    # A flat grating for whatever a question puts up here.
    for q in range(9):
        m.box(0.1, y2 + 0.02, -2.95 + q * 0.3, 3.0, 0.14, 0.14, GREYM, b=0.02)
    for x in (0.06, 1.55, 3.0):
        m.box(x, y2 + 0.02, -2.97, 0.13, 0.17, 2.7, DARKM, b=0.02)
    # ---- Four legs, bent by the landing. The back one on the left has been propped up ever since.
    for sx, sz, fx_, fz_, knee in ((-1, 1, -5.55, 1.75, 0.0), (1, 1, 5.45, 2.0, 0.34), (-1, -1, -5.7, -4.9, 0.0), (1, -1, 5.9, -4.8, 0.0)):
        top = (sx * 4.05, 2.1, zc + sz * 2.95)
        low = (sx * 3.95, 0.8, zc + sz * 2.8)
        foot = (fx_, 0.38, fz_)
        m.cbox(top[0], top[1] - 0.25, top[2], 0.5, 0.55, 0.5, DARKM, b=0.08)
        if knee:  # it folded: a sleeve of orange tape and a splint hold it
            mid = (sx * 4.95, 1.5, zc + sz * 3.05)
            m.rod([top, mid], 0.13, GREYM, seg=10)
            m.rod([mid, foot], 0.09, SILVER, seg=8)
            m.ball(*mid, 0.2, DARKM, seg=12, rings=8)
            m.rod([(mid[0] - 0.2, mid[1] + 0.42, mid[2] + 0.16), (foot[0] + 0.02, 0.75, foot[2] + 0.1)], 0.05, ORANGE, seg=6)
            for q in (0.3, 0.6):
                p = np.array(mid) * (1 - q) + np.array(foot) * q
                m.rod([p - (0.02, 0.07, 0), p + (0.02, 0.07, 0)], 0.16, TAPE, seg=10)
        else:
            strut(m, top, foot, 0.13)
        for q in (-0.5, 0.5):
            m.rod([(low[0], low[1], low[2] + q * 0.5 * sz - 0.2 * sz), (foot[0] - 0.12 * sx, 0.55, foot[2])], 0.055, GREYM, seg=6)
        footpad(m, fx_, fz_, 0.56)
    # The engine bell it came down on, flat on one side.
    with m.at(0.2, 0.06, zc, rz=0.06):
        m.lathe([(1.25, 0), (1.28, 0.06), (0.8, 0.5), (0.5, 0.75), (0, 0.75)], DARKM, r=0.03, seg=26)
    # A step to the hatch.
    for q in range(2):
        m.box(-0.85, 0.1 + q * 0.3, z1 + 0.62 - q * 0.36, 1.7, 0.12, 0.42, GREYM, b=0.03)
        for x in (-0.72, 0.6):
            m.box(x, 0.0, z1 + 0.66 - q * 0.36, 0.12, 0.14 + q * 0.3, 0.34, DARKM, b=0.02)
    # ---- The right side: a dark panel for the sun, a hose, a box of rock, gas bottles.
    with m.at(x1, 0, 0, ry=math.pi / 2):  # (x runs to the back)
        eye(m, 1.7, 3.35, 0.5, 0.09)
        m.box(0.6, 1.1, 0.08, 2.2, 0.9, 0.16, GREYM, b=0.04, skip="z")
        for q in range(7):
            m.box(0.72 + q * 0.29, 1.2, 0.23, 0.2, 0.7, 0.03, DARKM, b=0.008, skip="z")
    m.rod(spline([(x1 + 0.1, 1.4, -3.0), (x1 + 0.7, 1.1, -3.1), (x1 + 0.9, 0.2, -2.6), (x1 + 1.5, 0.1, -2.9), (x1 + 1.7, 0.1, -3.8)], 6), 0.09, ORANGE, seg=8)
    mcrate(m, x1 + 0.5, 0.02, z1 - 1.8, 1.7, 1.15, 1.5, seed=4)
    bottle(m, -x1 - 0.75, z1 - 1.2, 0.34, 1.9, GOLDF)
    bottle(m, -x1 - 1.35, z1 - 1.75, 0.34, 1.6, BLUE)
    with m.at(x1 + 0.95, 0.02, -1.35, ry=0.35):
        m.cbox(0, 0, 0, 1.0, 0.72, 0.8, WHITEP[1], b=0.08)
        m.box(-0.52, 0.42, -0.42, 1.04, 0.12, 0.84, ORANGE, b=0.02)
    # A spanner left against the wall, a pole with a small ear that still turns.
    m.rod([(-3.9, 0.1, z1 + 0.62), (-3.62, 2.7, z1 + 0.2)], 0.05, SILVER, seg=8)
    m.torus(-3.58, 2.86, z1 + 0.16, 0.14, 0.05, SILVER, seg=12, tube=6)
    m.rod([(x1 + 2.2, 0, z1 - 1.0), (x1 + 2.25, 2.3, z1 - 1.0)], 0.06, GREYM, seg=8)
    footpad(m, x1 + 2.2, z1 - 1.0, 0.3)
    with m.at(x1 + 2.25, 2.3, z1 - 1.0):
        with m.into("spiny"):
            dish(s, 0, 0.1, 0, 0.5, 0.0, 0.9, WHITEP[0])
            m.cyl(0, -0.08, 0, 0.1, 0.24, ORANGE, seg=10)
    # The lamp that blinks, on its bent bracket.
    m.rod(spline([(1.72, y1 - 0.05, z1 + 0.05), (1.75, y1 + 0.1, z1 + 0.45), (1.8, y1 - 0.1, z1 + 0.68)], 5), 0.06, DARKM, seg=8)
    with m.at(1.8, y1 - 0.2, z1 + 0.68):
        with m.into("sway"):
            m.lathe([(0.3, -0.06), (0.3, 0.0), (0.16, 0.14), (0, 0.16)], GREYM, r=0.02, seg=18)
            m.cyl(0, -0.5, 0, 0.17, 0.44, GLASS, seg=14)
            m.torus(0, -0.5, 0, 0.18, 0.035, DARKM, seg=16, tube=5)
            m.ball(0, -0.28, 0, 0.1, Tone(0x6a4a30, "clean", 0.4), seg=10, rings=7)
            for q in range(4):
                a = q / 4 * TAU + 0.4
                m.rod([(math.cos(a) * 0.19, 0, math.sin(a) * 0.19), (math.cos(a) * 0.19, -0.5, math.sin(a) * 0.19)], 0.018, DARKM, seg=4)
        with m.into("blink", parent="sway"):
            m.ball(0, -0.28, 0, 0.135, AMBER, seg=12, rings=8)
        m.light(0, -0.3, 0.25, 110, 0.15)
        m.mark("lamp0", 0, -0.3, 0)
    # ---- The hatch.
    with m.at(hx - hr + 0.04, 0, z1 + 0.02):
        with m.into("door"):
            c = hr - 0.04
            pr = 0.56
            m.slab(circle(c, hy, hr - 0.07, 36), -0.1, 0.2, WHITEP[1], holes=[circle(c, hy + 0.5, pr, 24)], b=0.05, r=0.0, n=1, bn=2)
            m.slab(circle(c, hy + 0.5, pr + 0.13, 24), 0.08, 0.08, GREYM, holes=[circle(c, hy + 0.5, pr - 0.02, 24)], b=0.03, r=0.0, n=1, bn=1, back=False)
            m.slab(circle(c, hy + 0.5, pr, 24), -0.02, 0.025, GLASS, b=0.003, r=0.0, n=1, bn=1)
            with m.at(c, hy - 0.68, 0.2, rx=math.pi / 2):
                m.torus(0, 0, 0, 0.4, 0.055, ORANGE, seg=22, tube=7)
                for q in range(4):
                    a = q / 4 * TAU + 0.5
                    m.rod([(0, 0, 0), (math.cos(a) * 0.4, 0, math.sin(a) * 0.4)], 0.04, ORANGE, seg=6)
                m.cyl(0, -0.12, 0, 0.11, 0.2, DARKM, seg=12)
            for y in (hy - 0.55, hy + 0.55):
                m.cyl(0.07, y - 0.16, 0.16, 0.09, 0.32, DARKM, seg=10)
                m.box(0.1, y - 0.1, 0.1, 0.5, 0.2, 0.07, GREYM, b=0.02)
    # ---- The name board, crooked on its two cables (any answer to the first question straightens it).
    sx, sy, sz, sw, sh = -0.5, 4.55, z1 + 1.0, 4.6, 1.35
    with m.at(sx, sy, sz):
        with m.into("crooked"):
            m.slab(capsule(-sw / 2 - 0.16, -0.14, sw / 2 + 0.16, sh + 0.14, 0.2, 3), -0.22, 0.13, GREYM, b=0.04, r=0.0, n=1, bn=1)
            m.slab(rect(-sw / 2, 0, sw / 2, sh), -0.1, 0.08, Tone(0x7d848d, "clean", 0.5, 0.4), b=0.02, r=0.0, n=1, bn=1)
            rivets(m, [(q * (sw / 2 + 0.07), y) for q in (-1, 1) for y in (0.05, sh - 0.05)], -0.08, 0.045, DARKM)
            for q in (-1.7, 1.7):
                m.rod([(q, sh, -0.14), (q * 0.92, sh - 0.1, -1.5)], 0.035, DARKM, seg=5)
    m.mark("sign", sx, sy, sz, w=sw, h=sh)
    # ---- What each question mends: a shoulder panel, the hole in the wall, the cracked window, the dented hatch, the rubbish outside.
    u = lambda k: 2 / 3 + k / 3
    a, b, c, d = (np.array(v, float) for v in ((R0[0][0], y1, R0[0][1]), (R0[1][0], y1, R0[1][1]), (R1[1][0], y2, R1[1][1]), (R1[0][0], y2, R1[0][1])))
    P = [a + (b - a) * u(0), a + (b - a) * u(1), d + (c - d) * u(1), d + (c - d) * u(0)]
    at, to = on(m, P[0], P[1], P[3])
    Q = [to(p) for p in P]
    k = np.mean(Q, 0)
    Q = [tuple(np.array(p) + (k - p) * 0.05) for p in Q]
    with m.into("bad0"):
        with at:
            m.slab(Q, 0.01, 0.02, Tone(0x17191d, "clean", 0.9), b=0.0, r=0.0, n=1, bn=1, back=False)
            for q in range(4):
                m.rod(spline([(Q[0][0] + 0.25 + q * 0.3, 0.12, 0.05), (Q[0][0] + 0.35 + q * 0.26, 0.8, 0.14), (Q[0][0] + 0.5 + q * 0.2, 1.6, 0.05)], 4), 0.045, [ORANGE, BLUE, GREYM, GOLDF][q], seg=6)
            with m.at(0, 0, 0.09):
                tapes(m, [((Q[0][0] + 0.02, 0.3), (Q[2][0] + 0.1, Q[2][1] - 0.35)), ((Q[3][0] - 0.05, Q[3][1] - 0.3), (Q[1][0] - 0.05, 0.25)), ((Q[3][0], 0.95), (Q[1][0] - 0.1, 1.1))], 0.2, 0.06)
    with m.into("good0"):
        with at:
            plate(m, Q, 0.0, 0.08, WHITEP[2])
            k2 = [tuple(np.array(p) + (k - p) * 0.3) for p in Q]
            m.slab(k2, 0.08, 0.02, BLUE, b=0.008, r=0.04, n=1, bn=1, back=False)
    with m.into("bad1"):
        with m.at(0, 0, z1):
            m.box(-3.37, 1.08, -0.27, 1.2, 2.84, 0.04, Tone(0x23262c, "clean", 0.9), b=0.003)
            for q in range(4):
                m.rod([(-3.2 + q * 0.28, 1.1, -0.14), (-3.2 + q * 0.28, 2.3 + 0.1 * q, -0.14), (-3.1 + q * 0.28, 3.9, -0.14)], 0.06 + 0.02 * (q % 2), [GREYM, ORANGE, GOLDF, GREYM][q], seg=7)
            foil(m, (-3.37, 1.1, -0.1), (-2.2, 1.1, -0.1), (-2.2, 1.9, -0.12), (-3.37, 1.6, -0.12), 0.06, 3.0, 8, 4)
            tapes(m, [((-3.5, 3.7), (-2.05, 2.95)), ((-3.5, 2.5), (-2.05, 3.2))], 0.19, 0.09)
    with m.into("good1"):
        with m.at(0, 0, z1):
            plate(m, rect(-3.35, 1.1, -2.2, 2.48), 0.0, 0.07, WHITEP[2])
            plate(m, rect(-3.35, 2.53, -2.2, 3.9), 0.0, 0.07, WHITEP[0])
            m.box(-3.2, 2.7, 0.07, 0.85, 0.2, 0.02, BLUE, b=0.006, skip="z")
    with m.into("bad2"):
        with m.at(wx, wy, z1):
            m.slab(circle(0, 0, wr + 0.02), -0.16, 0.02, DGLASS, b=0.0, r=0.0, n=1, bn=1)
            for q, (p0, p1) in enumerate((((0.15, 0.1), (-0.6, 0.35)), ((0.15, 0.1), (0.1, 0.68)), ((0.15, 0.1), (0.66, -0.2)), ((0.15, 0.1), (-0.2, -0.65)), ((-0.2, 0.22), (-0.35, 0.58)))):
                m.rod([(*p0, -0.135), (*p1, -0.135)], 0.014, TAPE, seg=4)
            with m.at(0, 0, 0.215, rz=0.5):
                m.box(-1.05, -0.19, 0, 2.1, 0.38, 0.06, DARKM, b=0.02)
                rivets(m, [(-0.93, 0.0), (0.93, 0.0)], 0.06, 0.05, SILVER)
            tapes(m, [((-0.9, 0.5), (0.1, 0.92))], 0.17, 0.215)
    with m.into("good2"):
        with m.at(wx, wy, z1):
            m.slab(circle(0, 0, wr + 0.02), -0.12, 0.02, Tone(0xffd9a0, "clean", 0.2, g=0.55), b=0.0, r=0.0, n=1, bn=1)
            m.box(-wr, -0.035, -0.1, 2 * wr, 0.07, 0.05, GREYM, b=0.01)
            m.box(-0.035, -wr, -0.1, 0.07, 2 * wr, 0.05, GREYM, b=0.01)
            m.slab(circle(0, 0, wr + 0.17), 0.21, 0.03, ORANGE, holes=[circle(0, 0, wr + 0.05)], b=0.01, r=0.0, n=1, bn=1, back=False)
    with m.at(hx - hr + 0.04, 0, z1 + 0.02):
        with m.into("bad3", parent="door"):
            with m.at(hr - 0.04, hy, 0.1):
                tapes(m, [((-1.15, -0.1), (-0.35, -1.1)), ((0.5, -0.9), (1.2, 0.05)), ((-1.2, 0.35), (-0.6, 1.05))], 0.24, 0.02)
                m.slab([(0.55, -0.2), (1.15, -0.1), (1.2, 0.35), (0.8, 0.5)], 0.0, 0.03, DARKM, b=0.01, r=0.05, n=1, bn=1, back=False)
        with m.into("good3", parent="door"):
            with m.at(hr - 0.04, hy, 0.1):
                m.slab(circle(0, 0, hr - 0.17, 36), 0.0, 0.05, WHITEP[2], holes=[circle(0, 0.5, 0.72, 24), circle(0, -0.68, 0.5, 20)], b=0.02, r=0.0, n=1, bn=1, back=False)
                for q in (-1, 1):
                    m.slab([(q * 0.95, -0.55), (q * 1.25, -0.25), (q * 1.25, 0.1), (q * 0.95, -0.2)][::q], 0.05, 0.02, BLUE, b=0.005, r=0.0, n=1, bn=1, back=False)
    with m.into("bad4"):
        for q, (x, z, r_) in enumerate(((-4.6, 2.6, 0.5), (-2.9, 3.2, 0.34), (2.4, 2.9, 0.42), (4.0, 3.0, 0.3), (-5.9, -0.6, 0.55), (6.4, -1.6, 0.5), (-1.9, 5.0, 0.26), (3.3, 4.6, 0.3))):
            moonstone(m, x, r_ * 0.3, z, r_, q)
            moonstone(m, x + r_ * 1.2, r_ * 0.14, z + r_ * 0.5, r_ * 0.45, q + 3)
        with m.at(-3.6, 0.05, 4.1, ry=0.5, rx=0.16):
            m.slab(rect(-0.8, -0.6, 0.8, 0.6), 0, 0.06, WHITEP[3], b=0.02, r=0.1, n=2, bn=1) if False else m.box(-0.8, 0, -0.6, 1.6, 0.07, 1.2, WHITEP[3], b=0.03)
        with m.at(3.0, 0.14, 3.6, ry=-0.7):
            m.torus(0, 0, 0, 0.5, 0.17, RUBBERM, seg=20, tube=8)
        m.rod([(-2.4, 0.08, 2.9), (-1.2, 0.1, 3.5), (-0.9, 0.35, 3.6)], 0.05, GREYM, seg=6)
    with m.into("good4"):
        for q in range(3):
            m.box(-0.75, 0.02, z1 + 1.25 + q * 1.1, 1.5, 0.1, 0.95, GREYM, b=0.03)
            for j in range(4):
                m.box(-0.62, 0.11, z1 + 1.35 + q * 1.1 + j * 0.2, 1.24, 0.03, 0.08, DARKM, b=0.008)
            for g_ in (-0.7, 0.58):
                m.box(g_, 0.1, z1 + 1.25 + q * 1.1, 0.12, 0.05, 0.95, ORANGE, b=0.01)
        bollard(m, -1.35, z1 + 2.6, 0.8)
        mosspot(m, x1 - 1.3, z1 + 1.35, 0.52, 0.02, 0.6)
    m.mark("door", 0, 0, z1 + 0.6)
    dusty(m, 2.6, 0.85)
    dusty(m, 2.6, 0.6, ("door", "bad1", "bad3"))


# ---------- 4: the moon-dust works ----------

def clad(m, L, y0, y1, plates, holes, deep=0.4, tone=SEAM):
    """A wall of panels (x 0 to L, face at z 0): the real wall behind with its openings, then each panel round whatever is in it."""
    m.slab(rect(0, y0, L, y1), -deep, deep, tone, holes=holes, b=0.0, r=0.0, n=1, bn=1)
    g = 0.028
    for x, y, w, h, *t in plates:
        mine = [q for q in holes if x - 0.01 <= min(p[0] for p in q) and max(p[0] for p in q) <= x + w + 0.01 and y - 0.01 <= min(p[1] for p in q) and max(p[1] for p in q) <= y + h + 0.01]
        plate(m, rect(x + g, y + g, x + w - g, y + h - g), tone=t[0] if t else None, holes=mine)


def rib(m, x, y0, y1, w=0.34, out=0.34, tone=GREYM, bands=()):
    """An upright that carries the roof: a rounded box with collars."""
    m.box(x - w / 2, y0, -0.02, w, y1 - y0, out, tone, b=0.09, n=2, skip="z")
    for y in bands:
        m.box(x - w / 2 - 0.06, y, -0.02, w + 0.12, 0.26, out + 0.07, ORANGE, b=0.05, skip="z")


def pipe_run(m, pts, r=0.16, tone=GREYM, k=6, flanges=()):
    """A bent pipe; flanges: how far along it (0 to 1) each joint sits."""
    P = spline(pts, k)
    m.rod(P, r, tone, seg=12)
    P = np.asarray(P, float)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    for f in flanges:
        at = np.array([np.interp(f * L[-1], L, P[:, i]) for i in range(3)])
        to = np.array([np.interp(min(1, f + 0.01) * L[-1], L, P[:, i]) for i in range(3)]) - np.array([np.interp(max(0, f - 0.01) * L[-1], L, P[:, i]) for i in range(3)])
        to /= np.linalg.norm(to)
        m.rod([at - to * 0.07, at + to * 0.07], r * 1.5, ORANGE if tone is not ORANGE else GREYM, seg=12)


def lattice(m, a, b, w, d, n, r=0.06, tone=GREYM, up=(0, 1, 0)):
    """A square truss from a to b, w wide and d deep, n bays."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    T = (b - a) / np.linalg.norm(b - a)
    X = np.cross(T, up)
    X /= np.linalg.norm(X)
    Y = np.cross(X, T)
    c = [X * sx * w / 2 + Y * sy * d / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for q in c:
        m.rod([a + q, b + q], r, tone, seg=6)
    for i in range(n + 1):
        p = a + (b - a) * i / n
        for j in range(4):
            m.rod([p + c[j], p + c[(j + 1) % 4]], r * 0.7, tone, seg=5)
            if i < n and j % 2:
                e = a + (b - a) * (i + 1) / n
                m.rod([p + c[j], e + c[(j + 1) % 4]] if i % 2 else [p + c[(j + 1) % 4], e + c[j]], r * 0.6, tone, seg=5)
    return X, Y, T


def belt(m, a, b, w=1.35, seed=3):
    """A conveyor climbing from a to b: a truss, a dark belt with cleats, side rails, lumps of moon rock going up."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a)
    X, Y, T = lattice(m, a - (0, 0.45, 0), b - (0, 0.45, 0), w, 0.7, max(4, int(L / 1.5)), 0.075, GREYM)
    at = lambda s_, x, y: a + T * s_ + X * x + Y * y
    h = w / 2 - 0.08
    q = [at(0, -h, 0.02), at(0, h, 0.02), at(L, h, 0.02), at(L, -h, 0.02)]
    m.quad(*q, RUBBERM, cut=6)
    if m_up(q) < 0:
        m.quad(*q[::-1], RUBBERM, cut=6)
    for i in range(int(L / 0.7)):
        m.rod([at(0.3 + i * 0.7, -h, 0.05), at(0.3 + i * 0.7, h, 0.05)], 0.045, DARKM, seg=5)
    for sg in (-1, 1):
        m.rod([at(-0.2, sg * w / 2, 0.16), at(L + 0.2, sg * w / 2, 0.16)], 0.1, ORANGE, seg=8)
        for e in (0, L):
            m.rod([at(e, -w / 2 - 0.06, -0.05), at(e, w / 2 + 0.06, -0.05)], 0.26, DARKM, seg=14)
    r = np.random.default_rng(seed)
    for i in range(int(L / 0.62)):
        p = at(0.5 + i * 0.62, (r.random() - 0.5) * 0.6, 0.24)
        moonstone(m, *p, 0.3 + 0.14 * r.random(), float(r.random() * 6))


def m_up(q):
    a, b, _, d = (np.asarray(v, float) for v in q)
    return float(np.cross(b - a, d - a)[1])


def vent(m, h, r=1.0, k=3):
    """A tall vent for the dust: a foil foot, white drums with dark gaps, cooling fins, a flared mouth that glows a little."""
    m.cbox(0, 0, 0, 2.7, 3.1, 2.7, GREYM, b=0.12, n=2)
    for ry in range(4):
        with m.at(ry=ry * math.pi / 2):
            m.slab(capsule(-0.95, 0.45, 0.95, 2.65, 0.3), 1.33, 0.06, GOLDF, b=0.03, r=0.0, n=1, bn=1, back=False)
            for q in range(5):
                m.box(-0.75, 0.75 + q * 0.34, 1.38, 1.5, 0.12, 0.08, DARKM, b=0.02, skip="z")
    m.cbox(0, 3.1, 0, 3.0, 0.28, 3.0, ORANGE, b=0.08)
    top = h
    n = k
    step = (top - 3.4 - 2.2) / n
    for i in range(n):
        y = 3.4 + i * step
        m.lathe([(r * 0.86, y), (r, y + 0.08), (r, y + step - 0.3), (r * 0.86, y + step - 0.22)], WHITEP[i % 2], r=0.05, seg=30)
        m.lathe([(r * 0.84, y + step - 0.24), (r * 0.84, y + step + 0.02)], DARKM, r=0, n=1, seg=30)
        m.lathe([(r + 0.0, y + 0.5), (r + 0.06, y + 0.52), (r + 0.06, y + 0.92), (r + 0.0, y + 0.94)], ORANGE if i % 2 == 0 else GREYM, r=0.015, seg=30)
        for q in range(3):
            a = q / 3 * TAU + 0.5
            m.rod([(math.cos(a) * (r + 0.05), y + 1.0, math.sin(a) * (r + 0.05)), (math.cos(a) * (r + 0.05), y + step - 0.4, math.sin(a) * (r + 0.05))], 0.045, GREYM, seg=5)
    y = top - 2.2
    for q in range(6):
        m.lathe([(r * 0.8, y + q * 0.24), (r * 1.28, y + q * 0.24 + 0.03), (r * 1.28, y + q * 0.24 + 0.09), (r * 0.8, y + q * 0.24 + 0.12)], SILVER, r=0.02, seg=30)
    m.lathe([(r * 0.8, y), (r * 0.8, y + 1.5)], DARKM, r=0, n=1, seg=30)
    m.lathe([(r * 0.82, y + 1.44), (r * 1.1, y + 1.56), (r * 1.3, y + 2.0), (r * 1.3, y + 2.2), (r * 1.12, y + 2.2), (r * 0.84, y + 1.7), (0, y + 1.7)], WHITEP[0], r=0.05, seg=30)
    m.cyl(0, y + 1.7, 0, r * 0.8, 0.03, Tone(0xff9a3c, "clean", 0.5, g=0.8), seg=26)
    m.torus(0, y + 2.14, 0, r * 1.3, 0.07, ORANGE, seg=30, tube=6)
    for s_ in (-0.22, 0.22):
        m.rod([(s_, 3.4, r + 0.22), (s_, top - 2.3, r + 0.22)], 0.03, DARKM, seg=5)
    for q in range(int((top - 6) / 0.5)):
        m.rod([(-0.22, 3.7 + q * 0.5, r + 0.22), (0.22, 3.7 + q * 0.5, r + 0.22)], 0.02, DARKM, seg=4)


def factory(m):
    s = site(m)
    W, D, H = 27.0, 14.0, 8.6
    x0, x1, z1 = -W / 2, W / 2, 1.0
    z0 = z1 - D
    g, bays = 0.9, 8
    bw = W / bays
    with m.into("yard"):
        m.box(x0 - 5.6, 0, z0 - 1, W + 6.8, 0.12, D + 5.5, Tone(0x98989c, "concrete", 0.95), b=0.03, cut=1.6)
    m.box(x0 - 0.3, 0.1, z0 - 0.3, W + 0.6, g - 0.1, D + 0.6, Tone(0x8a8b91, "concrete", 0.95), b=0.07, cut=1.5)
    for (at, L) in around(m, x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3):
        with at:
            m.box(0.05, g - 0.26, 0, L - 0.1, 0.14, 0.05, ORANGE, b=0.02, skip="z")
    ox = x1 - 9.2
    wide = bw - 1.15
    bx = [i * bw + 0.575 for i in range(bays)]  # (from the left end)
    # ---- The front: three great doors, then tall windows with round ends.
    doors = [capsule(x, g + 0.1, x + wide, 5.45, 0.5) for x in bx[:3]]
    eyes = [circle(x + wide / 2, 6.95, 0.62, 24) for x in bx[:3]]
    tall = [capsule(x, 2.15, x + wide, 7.65, 1.0) for x in bx[3:]]
    y1 = H
    with m.at(x0, 0, z1):
        P = [(i * bw, g, bw, 4.9) for i in range(3)] + [(i * bw, 5.8, bw, y1 - 5.8) for i in range(3)]
        P += [(i * bw, 1.9, bw, y1 - 1.9) for i in range(3, 8)]
        clad(m, W, g, y1, P, doors + eyes + tall)
        foil(m, (3 * bw, g, 0.05), (W, g, 0.05), (W, 1.88, 0.05), (3 * bw, 1.88, 0.05), 0.1, 2.0, 60, 6)
        for h in eyes:
            c = np.mean(np.asarray(h), 0)
            ringwin(m, c[0], c[1], 0.62)
        for x in bx[3:]:
            porthole(m, x, 2.15, x + wide, 7.65, 1.0, bars=3, cols=1)
        for i in range(bays + 1):
            rib(m, min(max(i * bw, 0.2), W - 0.2), g, y1, bands=(2.0, 7.9) if i > 2 else (5.5, 7.9))
        for i, x in enumerate(bx[:3]):
            porthole(m, x, g + 0.1, x + wide, 5.45, 0.5, glass=None, deep=0.5, tone=ORANGE, t=0.17, bolts=False)
            up = (0.0, 3.7, 0.0)[i]
            for q in range(int((4.45 - up) / 0.37)):
                m.box(x + 0.02, g + 0.14 + up + q * 0.37, -0.3, wide - 0.04, 0.35, 0.1, [WHITEP[3], GREYM][q % 2], b=0.05)
            if not up:
                m.box(x + wide * 0.3, g + 0.75, -0.2, wide * 0.4, 0.16, 0.14, DARKM, b=0.04)
            m.box(x + wide / 2 - 0.3, 5.68, 0.1, 0.6, 0.2, 0.3, DARKM, b=0.05)
            m.box(x + wide / 2 - 0.22, 5.62, 0.16, 0.44, 0.08, 0.2, AMBER, b=0.02)
            m.light(x + wide / 2, 5.3, 0.7, 200, 0.2)
    # ---- The two ends and the back.
    for sg in (1, -1):
        with m.at(x1 if sg > 0 else x0, 0, z1 if sg > 0 else z0, ry=math.pi / 2 * sg):
            hs = [capsule(1.0 + i * 3.35, 2.15, 3.0 + i * 3.35, 7.65, 1.0) for i in range(4)]
            clad(m, D, g, y1, [(0.3 + i * 3.35, 1.9, 3.35, y1 - 1.9) for i in range(4)] + [(0, g, D, 1.0, GREYM)], hs)
            foil(m, (0.1, g, 0.1), (D - 0.1, g, 0.1), (D - 0.1, 1.88, 0.1), (0.1, 1.88, 0.1), 0.1, 5.0 + sg, 32, 6)
            for h in hs:
                X = [p[0] for p in h]
                porthole(m, min(X), 2.15, max(X), 7.65, 1.0, bars=3, cols=1)
            for q in range(5):
                rib(m, 0.3 + q * 3.35 if q else 0.2, g, y1, bands=(2.0, 7.9))
            rib(m, D - 0.2, g, y1)
    with m.at(x1, 0, z0, ry=math.pi):
        hs = [circle(bw * (i + 0.5), 5.9, 0.95, 26) for i in range(8) if i not in (3, 4)] + [capsule(bw * 3 + 0.8, g + 0.05, bw * 5 - 0.8, 5.2, 0.6)]
        clad(m, W, g, y1, [(i * bw, 4.0, bw, y1 - 4.0) for i in range(8) if i not in (3, 4)] + [(i * bw, 1.9, bw, 2.1) for i in range(8) if i not in (3, 4)] + [(3 * bw, g, 2 * bw, y1 - g)], hs)
        for a, b in ((0, 3 * bw), (5 * bw, W)):
            foil(m, (a, g, 0.05), (b, g, 0.05), (b, 1.88, 0.05), (a, 1.88, 0.05), 0.1, a, 26, 6)
        for h in hs[:-1]:
            c = np.mean(np.asarray(h), 0)
            ringwin(m, c[0], c[1], 0.95, cols=1, bars=1)
        porthole(m, bw * 3 + 0.8, g + 0.05, bw * 5 - 0.8, 5.2, 0.6, glass=None, tone=ORANGE, t=0.17, bolts=False)
        for q in range(11):
            m.box(bw * 3 + 0.82, g + 0.08 + q * 0.375, -0.28, 2 * bw - 1.64, 0.355, 0.1, [WHITEP[3], GREYM][q % 2], b=0.05)
        for i in range(bays + 1):
            if i != 4:
                rib(m, min(max(i * bw, 0.2), W - 0.2), g, y1, bands=(2.0, 7.9))
    # ---- Inside: the furnace with its crucible in the second door, bricks of pressed dust on rollers, two tanks, pipes, lamps.
    m.box(x0 + 0.4, g - 0.04, z0 + 0.4, W - 0.8, 0.06, D - 0.8, FLOORM, b=0.01, skip="y")
    fxx = x0 + bx[1] + wide / 2 - 2.0  # (to the left: you look in from the right)
    m.cbox(fxx, g, -5.2, 4.6, 5.4, 3.6, DARKM, b=0.15)
    m.slab(capsule(fxx - 1.5, g + 0.5, fxx + 1.5, 4.6, 1.3), -3.42, 0.06, MOLTEN, b=0.01, r=0.0, n=1, bn=1, back=False)
    m.slab(capsule(fxx - 1.8, g + 0.2, fxx + 1.8, 4.9, 1.6), -3.42, 0.3, GREYM, holes=[capsule(fxx - 1.4, g + 0.6, fxx + 1.4, 4.5, 1.2)], b=0.06, r=0.0, n=1, bn=1, back=False)
    with m.at(fxx, g, -1.7):
        m.lathe([(0.75, 0.5), (1.0, 0.6), (1.15, 2.1), (1.25, 2.2), (1.05, 2.25), (0.95, 2.0), (0, 2.0)], DARKM, r=0.04, seg=26)
        m.cyl(0, 2.0, 0, 0.94, 0.05, MOLTEN, seg=24)
        for sg in (-1, 1):
            m.box(sg * 1.35 - 0.12, 0, -0.3, 0.24, 1.7, 0.6, ORANGE, b=0.05)
    m.light(fxx, 3.6, -2.0, 1500, 0.5, FIRE)
    m.light(fxx, 2.4, 0.2, 700, 0.3, FIRE)
    for v in (-8.0, -2.6):  # its glow under the shells on either side
        m.light(v, H + 1.2, -3.4, 900, 0.5, FIRE)
    m.box(-5.0, g + 1.1, -4.7, 17.5, 0.14, 1.5, RUBBERM, b=0.04)
    for q in range(8):
        for zz in (-4.6, -3.4):
            m.rod([(-4.7 + q * 2.4, g, zz), (-4.7 + q * 2.4, g + 1.1, zz)], 0.07, GREYM, seg=8)
        for j in range(2):
            m.cbox(-4.2 + q * 2.2, g + 1.24 + j * 0.46, -3.95, 1.25, 0.42, 0.9, Tone([0xa9a8ad, 0x8f8e94][(q + j) % 2], "concrete", 0.9), b=0.04)
    for vx in (-1.0, 3.6, 8.2):
        with m.at(vx, g, -8.8):
            m.lathe([(0, 0), (1.5, 0), (1.5, 3.8), (1.1, 4.6), (0.3, 4.9), (0, 4.9)], [GOLDF, SILVER, GOLDF][int(vx > 0) + int(vx > 5)], r=0.06, seg=28)
            for y in (0.8, 2.6):
                m.torus(0, y, 0, 1.51, 0.06, DARKM, seg=28, tube=6)
            m.rod(spline([(0, 4.9, 0), (0, 5.7, 0), (0.6, 6.1, 0.2), (3.8, 6.1, 0.2)], 5), 0.15, ORANGE, seg=10)
    for lx in np.linspace(x0 + 2.6, x1 - 2.6, 6):
        for lz in (-1.9, -7.6):
            m.cbox(lx, 7.3, lz, 1.9, 0.14, 0.34, GREYM, b=0.04)
            m.cbox(lx, 7.22, lz, 1.7, 0.08, 0.22, Tone(0xffdca0, "clean", 0.3, g=1.0), b=0.02)
            m.light(lx, 6.9, lz, 1700, 0.3)
    # ---- The roof: five white shells, each open to the right through a wall of glass.
    teeth, rise = 5, 3.3
    tw = W / teeth
    yr = H + 0.34
    for (at, L) in around(m, x0, z0, x1, z1):  # the beam they stand on
        with at:
            m.box(-0.2, H - 0.06, -0.5, L + 0.4, 0.4, 0.76, GREYM, b=0.09, n=2)
            m.box(-0.12, H + 0.06, 0.24, L + 0.24, 0.14, 0.06, ORANGE, b=0.02, skip="z")
    cu = lambda t: (tw * t, rise * (1 - (1 - t) ** 2.1))
    T = np.linspace(0, 1, 6)
    for i in range(teeth):
        tx = x0 + i * tw
        C = [(tx + cu(t)[0], yr + cu(t)[1]) for t in T]
        C[-1] = (tx + tw + 0.25, C[-1][1])
        for (ax, ay), (bx_, by) in zip(C, C[1:]):
            facet(m, (ax, ay, z1 + 0.12), (bx_, by, z1 + 0.12), (bx_, by, z0 - 0.12), (ax, ay, z0 - 0.12), 1, 4, t=0.1, studs=False)
            m.quad((bx_, by - 0.1, z1), (ax, ay - 0.1, z1), (ax, ay - 0.1, z0), (bx_, by - 0.1, z0), INSIDE)
        fine = [(tx + cu(t)[0] + (0.25 if t == 1 else 0), yr + cu(t)[1]) for t in np.linspace(0, 1, 14)]
        for z, back in ((z1, False), (z0, True)):
            with m.at(0, 0, z):
                line = [(tx, yr - 0.02), (tx + tw, yr - 0.02), *[(min(x, tx + tw), y - 0.05) for x, y in fine[::-1]]]
                m.slab(line, -0.3 if not back else 0.0, 0.3, SEAM, holes=[circle(tx + tw * 0.68, yr + 1.35, 0.62, 22)], b=0.0, r=0.0, n=1, bn=1)
                k = np.array([tx + tw * 0.64, yr + 1.2])
                inner = [(tx + 0.5, yr + 0.1), (tx + tw - 0.12, yr + 0.1), *[(min(x, tx + tw - 0.12), y - 0.12) for x, y in fine[:2:-1]]]
                with (m.at(0, 0, 0) if not back else m.at(2 * k[0], 0, 0, ry=math.pi)):
                    f = (lambda L_: L_) if not back else (lambda L_: L_)
                    c = circle(k[0] + (tw * 0.04 if not back else -tw * 0.04), yr + 1.35, 0.62, 22)
                    if not back:
                        plate(m, inner, 0.0, 0.07, WHITEP[i % 3], holes=[c], studs=False, r=0.02)
                        ringwin(m, tx + tw * 0.68, yr + 1.35, 0.62)
                    else:
                        plate(m, [(2 * k[0] - x, y) for x, y in inner], 0.0, 0.07, WHITEP[i % 3], holes=[c], studs=False, r=0.02)
                        ringwin(m, 2 * k[0] - (tx + tw * 0.68), yr + 1.35, 0.62)
            e = z1 + 0.17 if not back else z0 - 0.17
            m.rod([(x, y + 0.03, e) for x, y in fine], 0.19, ORANGE, seg=8)
        m.rod([(C[-1][0], C[-1][1] + 0.03, z1 + 0.17), (C[-1][0], C[-1][1] + 0.03, z0 - 0.17)], 0.19, ORANGE, seg=8)
        gx = tx + tw
        for q in range(8):
            zz = z0 + 0.35 + q * (D - 0.7) / 7
            m.box(gx - 0.12, yr, zz - 0.07, 0.17, rise - 0.05, 0.14, GREYM, b=0.03)
        for y in (yr + 0.02, yr + rise * 0.5):
            m.box(gx - 0.1, y, z0 + 0.35, 0.13, 0.12, D - 0.7, GREYM, b=0.03)
        m.box(gx - 0.07, yr + 0.05, z0 + 0.35, 0.025, rise - 0.15, D - 0.7, GLASS, b=0.003)
    # A flat walkway of grating over the shells, for whatever a question puts on the roof.
    dx, dz, dw, dd, dy = -6.0, -7.6, 9.8, 3.1, yr + rise + 0.45
    for q in range(10):
        m.box(dx - dw / 2, dy - 0.1, dz - dd / 2 + q * dd / 10 + 0.02, dw, 0.1, dd / 10 - 0.05, GREYM, b=0.02)
    for px in np.linspace(dx - dw / 2 + 0.2, dx + dw / 2 - 0.2, 5):
        m.box(px - 0.08, dy - 0.3, dz - dd / 2, 0.16, 0.2, dd, DARKM, b=0.02)
        for pz in (dz - dd / 2 + 0.12, dz + dd / 2 - 0.12):
            u = ((px - x0) % tw) / tw
            m.box(px - 0.08, yr + cu(u)[1], pz - 0.08, 0.16, dy - 0.3 - yr - cu(u)[1], 0.16, DARKM, b=0.02)
    for e in (dz - dd / 2, dz + dd / 2):
        m.box(dx - dw / 2, dy - 0.14, e - 0.06, dw, 0.18, 0.12, ORANGE, b=0.03)
    for cx in (x1 - 5.2, x1 - 9.6):
        with m.at(cx, H + 0.3, z0 + 2.55):
            vent(m, 21.45 - H - 0.3)
    # ---- The dock and what waits on it.
    m.box(x0 - 0.15, 0.1, z1 + 0.14, 3 * bw + 0.1, 0.85, 2.05, GREYM, b=0.06)
    m.box(x0 - 0.05, 0.95, z1 + 0.24, 3 * bw - 0.1, 0.03, 1.85, FLOORM, b=0.01)
    with m.at(0, 0, 0):
        hazard(m, x0 - 0.1, x0 + 3 * bw - 0.1, 0.56, z1 + 2.19, 0.34)
    for q in range(3):
        m.box(x0 + 3 * bw - 0.05 + q * 0.42, 0.1, z1 + 0.3, 0.42, 0.85 - (q + 1) * 0.21, 1.5, GREYM, b=0.03)
    m.rod([(x0 + 3 * bw - 0.2, 0.95, z1 + 1.95), (x0 + 3 * bw - 0.2, 1.95, z1 + 1.95), (x0 + 3 * bw + 1.2, 1.15, z1 + 1.95), (x0 + 3 * bw + 1.2, 0.1, z1 + 1.95)], 0.05, ORANGE, seg=8)
    n = 0
    for i in range(3):
        cx = x0 + 0.45 + i * 2.2
        mcrate(m, cx, 0.95, z1 + 0.5, 1.7, 1.15, 1.4, rock=i == 2, seed=i + 3)
        if i < 2:
            m.box(cx + 0.06, 1.55, z1 + 0.56, 1.58, 0.2, 1.28, DARKM, b=0.02)
            m.mark(f"goods{n}", cx + 0.25, 1.75, z1 + 0.8, w=1.15, h=1.2, d=0.8)
            n += 1
    # ---- On the left: where the rock comes in. A tip, a belt climbing over a silver tank, a tall hopper on legs.
    hx_, hz_ = x0 - 2.9, z0 + 7.6
    for px in (-1.55, 1.55):
        for pz in (-1.55, 1.55):
            m.rod([(hx_ + px, 0.1, hz_ + pz), (hx_ + px, 10.6, hz_ + pz)], 0.15, GREYM, seg=10)
            m.cyl(hx_ + px, 0.1, hz_ + pz, 0.36, 0.22, DARKM, seg=12)
        for a, b in ((0.5, 4.0), (4.0, 7.5)):
            m.rod([(hx_ + px, a, hz_ - 1.55), (hx_ + px, b, hz_ + 1.55)], 0.07, ORANGE, seg=6)
            m.rod([(hx_ + px, b, hz_ - 1.55), (hx_ + px, a, hz_ + 1.55)], 0.07, ORANGE, seg=6)
    for pz in (-1.55, 1.55):
        for y in (4.0, 7.5):
            m.rod([(hx_ - 1.55, y, hz_ + pz), (hx_ + 1.55, y, hz_ + pz)], 0.09, GREYM, seg=6)
    with m.at(hx_, 0, hz_):
        m.lathe([(0.42, 6.6), (0.5, 7.3), (2.15, 9.8), (2.2, 10.0), (2.2, 13.6), (2.34, 13.7), (2.34, 13.96), (2.05, 13.96), (2.0, 13.3), (0, 13.3)], WHITEP[0], r=0.05, seg=36)
        for y in (10.0, 12.7):
            m.lathe([(2.2, y), (2.28, y + 0.03), (2.28, y + 0.36), (2.2, y + 0.4)], ORANGE, r=0.02, seg=36)
        for q in range(12):
            a = q / 12 * TAU
            m.rod([(math.cos(a) * 2.25, 10.4, math.sin(a) * 2.25), (math.cos(a) * 2.25, 12.7, math.sin(a) * 2.25)], 0.05, GREYM, seg=5)
        m.lathe([(0.55, 6.0), (0.55, 6.7), (0.42, 6.7)], DARKM, r=0.03, seg=20)
    heap(m, hx_, 13.15, hz_, 3.6, 3.6, 1.5, 34, 0.42, 9)
    pipe_run(m, [(hx_, 6.2, hz_), (hx_, 5.5, hz_), (hx_ + 0.7, 5.0, hz_), (x0 - 0.9, 5.0, hz_), (x0 + 0.1, 5.0, hz_)], 0.34, GREYM, 6, (0.18, 0.8))
    lo, hi = (x0 - 4.35, 1.95, z1 + 3.6), (hx_ - 0.1, 14.9, hz_ + 1.5)
    belt(m, lo, hi)
    for f in (0.36, 0.68):
        p = np.asarray(lo, float) * (1 - f) + np.asarray(hi, float) * f
        for sg in (-1, 1):
            m.rod([(p[0] + sg * 0.66, p[1] - 0.8, p[2]), (p[0] + sg * 1.0, 0.1, p[2] + 0.3)], 0.11, GREYM, seg=8)
            m.cyl(p[0] + sg * 1.0, 0.1, p[2] + 0.3, 0.28, 0.16, DARKM, seg=12)
        for q in (0.35, 0.7):
            y = p[1] * q
            m.rod([(p[0] - 0.95, y, p[2] + 0.2), (p[0] + 0.95, y, p[2] + 0.2)], 0.06, ORANGE, seg=6)
    with m.at(lo[0], 0.1, lo[2] + 0.1):  # the tip at its foot
        for q in range(4):
            a = q / 4 * TAU
            m.rod([(math.cos(a + 0.78) * 1.2, 0, math.sin(a + 0.78) * 1.2), (math.cos(a + 0.78) * 1.15, 1.4, math.sin(a + 0.78) * 1.15)], 0.1, DARKM, seg=8)
        with m.at(ry=math.pi / 4):
            m.lathe([(0.9, 0.8), (1.62, 1.75), (1.68, 2.1), (1.5, 2.1), (1.42, 1.8), (0, 1.7)], ORANGE, r=0.03, n=1, seg=4)
    heap(m, lo[0], 1.75, lo[2] + 0.1, 1.9, 1.9, 0.75, 16, 0.3, 21)
    with m.at(x0 - 2.6, 1.85, z1 - 1.0, ry=math.pi / 2):  # the silver tank under the belt
        silver(m, 2.4, 1.3)
    pipe_run(m, [(x0 - 2.6, 3.1, z1 - 1.0), (x0 - 2.6, 3.9, z1 - 1.0), (x0 - 2.1, 4.3, z1 - 1.0), (x0 + 0.1, 4.3, z1 - 1.0)], 0.15, ORANGE, 6, (0.5,))
    for i, sz in enumerate((z0 + 0.9, z0 + 2.5)):
        bottle(m, x0 - 1.6 - 0.9 * i, sz, 0.72, 4.4 - i * 0.7, [GOLDF, SILVER][i], 0.1)
    # ---- Pipes up the right wall, with a gold bottle at each end.
    for i, zz in enumerate((-2.62, -5.97, -9.32)):
        pipe_run(m, [(x1 + 0.62, 0.1, zz), (x1 + 0.62, 4, zz), (x1 + 0.62, 7.6, zz), (x1 + 0.5, 8.2, zz), (x1 + 0.1, 8.35, zz)], 0.15, [ORANGE, GREYM, ORANGE][i], 5, (0.2, 0.7))
    # ---- The office at the front: a pod of its own, with the lock, the board and something green.
    oz = z1 + 4.4
    oy = 5.2
    m.box(ox - 0.25, 0.1, z1, 8.7, 0.36, 4.75, Tone(0x8a8b91, "concrete", 0.95), b=0.08)
    R = [(ox + 1.1, oz), (ox + 7.1, oz), (ox + 8.2, oz - 1.1), (ox + 8.2, z1 + 0.1), (ox, z1 + 0.1), (ox, oz - 1.1)]
    with m.at(ox, 0, oz):
        hs = [capsule(1.3, 1.55, 2.85, 4.0, 0.55), capsule(5.35, 1.55, 6.9, 4.0, 0.55), capsule(3.16, 0.46, 5.04, 4.0, 0.5)]
        m.slab(rect(1.1, 0.46, 7.1, oy), -0.35, 0.35, SEAM, holes=hs, b=0.0, r=0.0, n=1, bn=1)
        for a, b, h in ((1.1, 2.98, hs[0]), (2.98, 5.22, hs[2]), (5.22, 7.1, hs[1])):
            plate(m, rect(a + 0.028, 0.5, b - 0.028, oy - 0.03), holes=[h], tone=WHITEP[0])
        for h in hs[:2]:
            X = [p[0] for p in h]
            porthole(m, min(X), 1.55, max(X), 4.0, 0.55, bars=1)
        porthole(m, 3.16, 0.46, 5.04, 4.0, 0.5, glass=None, tone=ORANGE, t=0.19, deep=0.35)
    for i in (1, 5):
        a, b = R[i], R[(i + 1) % 6]
        foil(m, (a[0], 0.46, a[1]), (b[0], 0.46, b[1]), (b[0], 1.5, b[1]), (a[0], 1.5, a[1]), 0.08, i, 9, 6)
        facet(m, (a[0], 1.5, a[1]), (b[0], 1.5, b[1]), (b[0], oy, b[1]), (a[0], oy, a[1]), 1, 2)
    for i in (2, 4):
        a, b = R[i], R[(i + 1) % 6]
        at, to = on(m, (a[0], 0, a[1]), (b[0], 0, b[1]), (a[0], 5, a[1]))
        L = math.dist(a, b)
        with at:
            h = capsule(0.8, 1.55, L - 0.7, 4.0, 0.55)
            m.slab(rect(0, 0.46, L, oy), -0.35, 0.35, SEAM, holes=[h], b=0.0, r=0.0, n=1, bn=1)
            plate(m, rect(0.03, 0.5, L - 0.03, oy - 0.03), holes=[h], tone=WHITEP[1])
            porthole(m, 0.8, 1.55, L - 0.7, 4.0, 0.55, bars=1, cols=1)
    for p in (R[0], R[1], R[2], R[5]):
        m.rod([(p[0], 0.46, p[1]), (p[0], oy, p[1])], 0.1, GREYM, seg=8)
    m.slab([(x, -z) for x, z in R[::-1]], 0, 0.02, GREYM, b=0, r=0, n=1, bn=1) if False else None
    with m.at(0, oy, 0, rx=-math.pi / 2):  # its roof: a grey rim, a white cap
        line = [(x, -z) for x, z in R]
        k = np.array([ox + 4.1, -(z1 + 2.2)])
        grow = lambda e: [tuple(np.array(p) + np.sign(np.array(p) - k) * e) for p in line]
        m.slab(grow(0.16), 0, 0.3, GREYM, b=0.07, r=0.0, n=1, bn=1)
        m.slab(grow(0.02), 0.28, 0.16, ORANGE, b=0.04, r=0.0, n=1, bn=1)
        m.slab(grow(-0.45), 0.42, 0.14, WHITEP[3], b=0.05, r=0.0, n=1, bn=1)
    m.box(ox + 0.3, 0.44, z1 + 0.1, 7.6, 0.06, 4.0, FLOORM, b=0.01)
    m.box(ox + 0.3, 0.44, z1 + 0.16, 7.6, 4.7, 0.08, INSIDE, b=0.01)
    m.box(ox + 0.9, 1.35, z1 + 1.7, 2.3, 0.14, 1.1, WHITEP[1], b=0.05)
    m.box(ox + 1.9, 0.5, z1 + 2.0, 0.3, 0.9, 0.5, GREYM, b=0.05)
    m.cbox(ox + 2.0, 1.5, z1 + 2.0, 0.95, 0.66, 0.08, DGLASS, b=0.03)
    for q in range(4):
        m.box(ox + 5.3 + q * 0.62, 0.5, z1 + 0.25, 0.58, 3.0, 0.5, [GREYM, BLUE, GREYM, WHITEP[1]][q], b=0.04)
    for lx in (ox + 2.0, ox + 6.2):
        m.bulb(lx, 4.7, z1 + 2.3, 0.14, 420)
    with m.at(ox + 3.28, 0.48, oz - 0.2):
        with m.into("door"):
            m.slab(capsule(-0.04, 0.02, 1.68, 3.44, 0.42), -0.08, 0.16, WHITEP[1], holes=[capsule(0.42, 1.75, 1.22, 2.95, 0.38)], b=0.04, r=0.0, n=1, bn=1)
            m.slab(capsule(0.42, 1.75, 1.22, 2.95, 0.38), -0.01, 0.025, GLASS, b=0.003, r=0.0, n=1, bn=1)
            m.slab(capsule(0.3, 1.63, 1.34, 3.07, 0.5), 0.07, 0.05, GREYM, holes=[capsule(0.42, 1.75, 1.22, 2.95, 0.38)], b=0.02, r=0.0, n=1, bn=1, back=False)
            m.slab(rect(0.16, 0.3, 1.48, 0.62), 0.08, 0.02, BLUE, b=0.006, r=0.06, n=1, bn=1, back=False)
            with m.at(0.82, 1.12, 0.17, rx=math.pi / 2):
                m.torus(0, 0, 0, 0.27, 0.045, ORANGE, seg=18, tube=6)
                for q in range(4):
                    a = q / 4 * TAU + 0.5
                    m.rod([(0, 0, 0), (math.cos(a) * 0.27, 0, math.sin(a) * 0.27)], 0.032, ORANGE, seg=5)
    m.box(ox + 2.7, 0.1, oz + 0.05, 2.8, 0.2, 1.1, GREYM, b=0.05)
    hazard(m, ox + 2.75, ox + 5.45, 0.13, oz + 1.16, 0.15, 7)
    # A hood over the lock, and the board on its frame.
    with m.at(ox + 4.1, 0, oz):
        v = np.linspace(0.12, math.pi - 0.12, 9)
        for q in range(8):
            a, b = v[q], v[q + 1]
            m.quad((math.cos(a) * 1.5, 3.95 + math.sin(a) * 0.62, 1.25), (math.cos(a) * 1.5, 3.95 + math.sin(a) * 0.62, 0), (math.cos(b) * 1.5, 3.95 + math.sin(b) * 0.62, 0), (math.cos(b) * 1.5, 3.95 + math.sin(b) * 0.62, 1.25), BLUE, under=WHITEP[1])
        m.rod([(math.cos(a) * 1.5, 3.95 + math.sin(a) * 0.62, 1.25) for a in np.linspace(0.05, math.pi - 0.05, 13)], 0.07, GREYM, seg=8)
        for sg in (-1, 1):
            m.rod([(sg * 1.49, 4.0, 1.22), (sg * 1.49, 3.5, 0.05)], 0.05, GREYM, seg=6)
    sx, sy, sz, sw, sh = ox + 4.1, 6.1, z1 + 4.35, 7.4, 1.6
    with m.at(sx, sy, sz):
        m.slab(capsule(-sw / 2 - 0.2, -0.2, sw / 2 + 0.2, sh + 0.2, 0.24, 3), -0.3, 0.2, GREYM, b=0.06, r=0.0, n=1, bn=1)
        m.slab(capsule(-sw / 2 - 0.12, -0.12, sw / 2 + 0.12, sh + 0.12, 0.16, 3), -0.11, 0.05, ORANGE, b=0.02, r=0.0, n=1, bn=1)
        m.slab(rect(-sw / 2, 0, sw / 2, sh), -0.07, 0.05, WHITEP[2], b=0.01, r=0.0, n=1, bn=1)
        for q in (-2.6, 2.6):
            m.box(q - 0.12, -0.75, -0.3, 0.24, 1.2, 0.2, DARKM, b=0.03)
            m.rod([(q, 1.0, -0.32), (q, -0.5, -1.5)], 0.07, DARKM, seg=6)
        for q in (-2.5, 0, 2.5):  # three lamps on arms over it
            m.rod(spline([(q, sh + 0.15, -0.2), (q, sh + 0.55, 0.0), (q, sh + 0.5, 0.45)], 4), 0.045, DARKM, seg=6)
            m.lathe([(0.0, 0.0)], DARKM) if False else m.cbox(q, sh + 0.36, 0.5, 0.7, 0.13, 0.24, GREYM, b=0.04)
            m.cbox(q, sh + 0.31, 0.5, 0.58, 0.05, 0.16, Tone(0xffe2ac, "clean", 0.3, g=1.0), b=0.01)
            m.light(q, sh + 0.15, 0.6, 120, 0.15)
    m.mark("sign", sx, sy, sz, w=sw, h=sh)
    for i, x in enumerate((ox + 2.5, ox + 5.7)):
        with m.at(x, 4.35, oz + 0.12):
            m.box(-0.1, -0.1, -0.06, 0.2, 0.3, 0.2, DARKM, b=0.03)
            m.ball(0, 0.02, 0.26, 0.19, Tone(0xffdca4, "clean", 0.3, g=1.0), seg=12, rings=8)
            m.light(0, 0, 0.5, 190, 0.2)
            m.mark(f"lamp{i}", 0, 0, 0.3)
    with m.at(ox - 1.4, 0.1, z1 + 5.0):
        ringlamp(m)
    mosspot(m, ox + 1.55, oz + 0.85, 0.62, 0.1, 0.75, seed=1)
    mosspot(m, ox + 6.7, oz + 0.85, 0.62, 0.1, 0.75, hue=(0x3f8a44, 0x9ad05a, 0xf2b93c), seed=4)
    dusty(m, 2.6, 0.8)


def silver(m, half, r):
    """A round tank on its side, along x, in two cradles."""
    t = np.linspace(0, math.pi / 2, 7)
    prof = [(r * math.sin(a), -half - 0.5 * r * math.cos(a)) for a in t] + [(r * math.sin(a), half + 0.5 * r * math.cos(a)) for a in t[::-1]]
    with m.at(rz=-math.pi / 2):
        m.lathe(None, SILVER, smooth=prof, seg=32)
        for q in np.linspace(-half, half, 4):
            m.lathe([(r, q - 0.07), (r + 0.06, q - 0.05), (r + 0.06, q + 0.05), (r, q + 0.07)], DARKM, r=0.01, n=1, seg=32)
        m.lathe([(r, 0.3), (r + 0.03, 0.32), (r + 0.03, 0.78), (r, 0.8)], ORANGE, r=0.01, n=1, seg=32)
    for q in (-half * 0.66, half * 0.66):
        m.slab([(-r * 0.8, -r - 0.5), (r * 0.8, -r - 0.5), (r * 0.95, -r * 0.1), (0, -r * 0.9), (-r * 0.95, -r * 0.1)], -0.16, 0.32, DARKM, b=0.03, r=0.0, n=1, bn=1) if False else None
        with m.at(q, 0, 0, ry=math.pi / 2):
            m.slab([(-r * 0.8, -r - 0.5), (r * 0.8, -r - 0.5), (r * 0.98, -r * 0.35), (r * 0.5, -r * 0.8), (-r * 0.5, -r * 0.8), (-r * 0.98, -r * 0.35)], -0.16, 0.32, DARKM, b=0.03, r=0.0, n=1, bn=1)


def ringlamp(m, h=6.6):
    """The street lamp of a place without air: a ring of light on a bent white arm. (Marked like lamp.py's, so the game lights it.)"""
    m.lathe([(0.62, 0), (0.62, 0.12), (0.3, 0.3), (0.22, 0.9), (0, 0.9)], GREYM, r=0.04, seg=22)
    m.rod(spline([(0, 0.5, 0), (0, h - 1.2, 0), (0, h - 0.4, 0.05), (0, h, 0.3), (0, h + 0.1, 0.7)], 6), 0.11, WHITEP[0], seg=10)
    for y in (1.3, h - 1.6):
        m.cyl(0, y, 0, 0.16, 0.22, ORANGE, seg=14)
    with m.at(0, h + 0.05, 1.15, rx=0.12):
        m.torus(0, 0, 0, 0.56, 0.13, GREYM, seg=28, tube=8)
        m.torus(0, -0.08, 0, 0.56, 0.1, Tone(0xffe6b8, "clean", 0.3, g=1.0), seg=28, tube=8)
    m.light(0, h - 0.3, 1.15, 2200, 0.5)
    m.mark("lamp", 0, h - 0.1, 1.15)


# ---------- Parts of the larger ones ----------

def plan(w, d, r, n=6, cx=0.0, cz=0.0):
    """The outline of a building with round corners, seen from above, anticlockwise from the front left: points for facets."""
    out = []
    hw, hd = w / 2, d / 2
    for sx, sz, a0 in ((-1, 1, math.pi), (1, 1, math.pi / 2), (1, -1, 0.0), (-1, -1, -math.pi / 2)):
        for i in range(n + 1):
            a = a0 - i / n * math.pi / 2
            out.append((cx + sx * (hw - r) + r * math.cos(a), cz + sz * (hd - r) + r * math.sin(a)))
    keep = [out[0]]
    for p in out[1:]:
        if math.dist(p, keep[-1]) > 1e-3:
            keep.append(p)
    return keep if math.dist(keep[0], keep[-1]) > 1e-3 else keep[:-1]


def rim3(m, pts, y, r, tone, seg=8, out=0.0):
    """A rail all round an outline at one height."""
    c = np.mean(np.asarray(pts), 0)
    P = [(p[0] + out * np.sign(p[0] - c[0]) * 0, y, p[1]) for p in pts]
    if out:
        Q = np.asarray(pts, float)
        d = np.roll(Q, -1, 0) - np.roll(Q, 1, 0)
        N = np.stack([-d[:, 1], d[:, 0]], 1) / np.linalg.norm(d, axis=1)[:, None]
        N *= np.sign(((Q - c) * N).sum(1))[:, None]
        P = [(q[0] + out * k[0], y, q[1] + out * k[1]) for q, k in zip(Q, N)]
    m.rod(P, r, tone, seg=seg, closed=True)


def side(m, a, b, y0, y1):
    """The frame of one facet of a wall: x from a to b (plan points), y from the ground, z out. With its length."""
    at, _ = on(m, (a[0], 0, a[1]), (b[0], 0, b[1]), (a[0], 5, a[1]))
    return at, math.dist(a, b)


def lookin(m, line, z, seed=0):
    """A pane with a room painted behind it (lux.ts ROOMS), any shape, in the frame of its wall."""
    import mathutils
    L = np.asarray(line, float)
    lo, hi = L.min(0), L.max(0)
    F = np.array(mathutils.geometry.tessellate_polygon([[mathutils.Vector((*v, 0)) for v in L]]), int)
    a, b, c = L[F[:, 0]], L[F[:, 1]], L[F[:, 2]]
    bad = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) < 0
    F[bad] = F[bad][:, ::-1]
    r = int(m.rng.integers(0, 30)) + 0.004
    UV = np.column_stack([r + 0.992 * (L[:, 0] - lo[0]) / (hi[0] - lo[0]), 7.004 + 0.992 * (L[:, 1] - lo[1]) / (hi[1] - lo[1])])
    with m.into("panes"):
        m.add(np.column_stack([L, np.full(len(L), z)]), np.tile([0, 0, 1.0], (len(L), 1)), UV, F, Tone(0xffffff, "room", 0.1, skin="room"))


def eye(m, x, y, r, z=0.07, tone=GREYM, t=0.13, bolts=True):
    """A round window you can't quite see into: a ring with a room behind it."""
    o = lambda k, n=18: circle(x, y, r + k, n)
    m.slab(o(t), z - 0.04, 0.15, tone, holes=[o(-0.02)], b=0.035, r=0.0, n=1, bn=1, back=False)
    lookin(m, o(0.0), z + 0.02)
    if bolts:
        rivets(m, kit.ngon(x, y, r + t * 0.5, 10), z + 0.11, 0.03, DARKM)


def slot(m, x0, y0, x1, y1, r, z=0.07, tone=GREYM, t=0.13, cols=0, bars=0):
    """A long window with round ends, a room behind it."""
    o = lambda k: capsule(x0 - k, y0 - k, x1 + k, y1 + k, r + k)
    m.slab(o(t), z - 0.04, 0.15, tone, holes=[o(-0.02)], b=0.035, r=0.0, n=1, bn=1, back=False)
    lookin(m, o(0.0), z + 0.02)
    for i in range(1, cols + 1):
        x = x0 + (x1 - x0) * i / (cols + 1)
        m.box(x - 0.035, y0, z + 0.03, 0.07, y1 - y0, 0.05, tone, b=0.012, skip="z")
    for i in range(1, bars + 1):
        y = y0 + (y1 - y0) * i / (bars + 1)
        m.box(x0, y - 0.035, z + 0.03, x1 - x0, 0.07, 0.05, tone, b=0.012, skip="z")


def cupola(m, P, y0, h, rows=5, stop=0.9, tone=None, skip=(), power=1.0, merge=1, studs=False, c=None):
    """A dome of panels over an outline: each ring of them a little smaller than the one below. Returns where its top ring is."""
    P = np.asarray(P, float)
    c = P.mean(0) if c is None else np.asarray(c, float)
    a = np.linspace(0, math.pi / 2 * stop, rows + 1)
    K = [(math.cos(v) ** power, y0 + h * math.sin(v)) for v in a]
    n = len(P)
    for j in range(rows):
        (k0, h0), (k1, h1) = K[j], K[j + 1]
        step = merge if j < rows * 0.6 else merge * 2
        for i in range(0, n, step):
            if (i, j) in skip:
                continue
            i2 = (i + step) % n
            q = [c + (P[i] - c) * k0, c + (P[i2] - c) * k0, c + (P[i2] - c) * k1, c + (P[i] - c) * k1]
            facet(m, (q[0][0], h0, q[0][1]), (q[1][0], h0, q[1][1]), (q[2][0], h1, q[2][1]), (q[3][0], h1, q[3][1]), t=0.07, tone=tone[(i // step + j) % len(tone)] if tone else None, studs=studs)
    k, y = K[-1]
    return [tuple(c + (p - c) * k) for p in P], y, c


def glassdome(m, P, y0, h, rows=4, ribs=12, stop=1.0, tone=SILVER, r=0.07, c=None, power=1.0):
    """A dome of glass over an outline, with thin ribs."""
    P = np.asarray(P, float)
    c = P.mean(0) if c is None else np.asarray(c, float)
    n = len(P)
    a = np.linspace(0, math.pi / 2 * stop, rows * 2 + 1)
    K = [(math.cos(v) ** power, y0 + h * math.sin(v)) for v in a]
    V = np.array([[[*(c + (p - c) * k)[:1], y, (c + (p - c) * k)[1]] for p in np.vstack([P, P[:1]])] for k, y in K])
    N = np.array([[[(p - c)[0] * h, 0, (p - c)[1] * h] for p in np.vstack([P, P[:1]])] for k, y in K]) * np.array([k for k, _ in K])[:, None, None]
    R = np.linalg.norm(P - c, axis=1).mean()
    for j, v in enumerate(a):
        N[j, :, 1] = R * R * math.sin(v)
    q = np.arange(len(K) * (n + 1)).reshape(len(K), n + 1)
    f = np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4)
    PP, NN = V.reshape(-1, 3), N.reshape(-1, 3)
    NN = NN / np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-9)
    F = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    F = F[np.linalg.norm(np.cross(PP[F[:, 1]] - PP[F[:, 0]], PP[F[:, 2]] - PP[F[:, 0]]), axis=1) > 1e-6]
    m.add(PP, NN, PP[:, :2] * 0.5, kit._face_out(PP, NN, F), GLASS)
    for i in range(0, n, max(1, n // ribs)):
        m.rod([(c[0] + (P[i][0] - c[0]) * k * 1.01, y + 0.02, c[1] + (P[i][1] - c[1]) * k * 1.01) for k, y in K], r, tone, seg=6)
    for j in range(2, rows * 2 - 1, 2):
        k, y = K[j]
        m.rod([(c[0] + (p[0] - c[0]) * k * 1.01, y, c[1] + (p[1] - c[1]) * k * 1.01) for p in P], r * 0.8, tone, seg=6, closed=True)


def tree_(m, x, y, z, h=3.2, r=1.2, hue=(0x2f7a34, 0x5fb044, 0xaee060), seed=0):
    """A real tree, for under glass."""
    from places import crown, stem
    with m.at(x, y, z, ry=seed * 1.7):
        q = 1 if getattr(m, "lean", False) else 0
        stem(m, q, h * 0.55, 0.06 * h, Tone(0x7a5638, "bark", 0.9), (0.1, 0), 1.5)
        ends = [((0.1, h * 0.8, 0), r * 0.8), ((r * 0.6, h * 0.64, 0.25 * r), r * 0.55), ((-r * 0.55, h * 0.62, 0.3 * r), r * 0.6), ((0.05, h * 0.62, -0.6 * r), r * 0.55)]
        crown(m, q, ends, hue, 0.3, 1.1)


def moss(m, x, z, w, d, y=0.0, n=10, seed=0, hue=(0x4f9a3c, 0x7fc04a, 0x3f8a44, 0x9ad05a)):
    """A bed of moss cushions on dark soil."""
    q = np.random.default_rng(seed + 5)
    m.box(x - w / 2, y, z - d / 2, w, 0.12, d, Tone(0x6b4a34, "gravel", 0.95), b=0.03)
    for i in range(n if not getattr(m, "lean", False) else max(2, n // 2)):
        k = 0.28 + 0.3 * q.random()
        m.ball(x + (q.random() - 0.5) * (w - k), y + 0.1 + k * 0.2, z + (q.random() - 0.5) * (d - k), k, LEAFY.but(c=hue[i % len(hue)]), sy=0.62, seg=9, rings=5)


def wheel6(m, x, z, r=1.0, w=0.75, y=None):
    """A wheel of woven metal with cleats, its axle along z."""
    with m.at(x, r if y is None else y, z, rx=math.pi / 2):
        m.lathe([(r * 0.62, -w / 2), (r * 0.94, -w / 2), (r, -w * 0.34), (r, w * 0.34), (r * 0.94, w / 2), (r * 0.62, w / 2)], DARKM, r=0.05, seg=28)
        k = 20
        for i in range(k if not getattr(m, "lean", False) else 0):
            with m.at(ry=i / k * TAU):
                m.box(r - 0.03, -w * 0.46, -0.07, 0.08, w * 0.92, 0.14, GREYM, n=0)
        for q in (-1, 1):
            m.lathe([(r * 0.64, q * w * 0.34), (r * 0.3, q * w * 0.42), (r * 0.3, q * w * 0.5), (0, q * w * 0.5)][::q], WHITEP[0], r=0.03, n=1, seg=22)
            m.lathe([(r * 0.24, q * w * 0.5), (r * 0.24, q * w * 0.58), (0, q * w * 0.58)][::q], ORANGE, r=0.02, n=1, seg=14)


def deck(m, x, z, w, d, y, low, feet=None):
    """A flat landing of grating on legs, with an orange edge. (Whatever a question puts on the roof stands on it.)"""
    k = max(4, int(d / 0.34))
    for q in range(k):
        m.box(x - w / 2, y - 0.1, z - d / 2 + q * d / k + 0.02, w, 0.1, d / k - 0.05, GREYM, b=0.02)
    for e in (z - d / 2, z + d / 2):
        m.box(x - w / 2 - 0.06, y - 0.16, e - 0.06, w + 0.12, 0.2, 0.12, ORANGE, b=0.03)
    for e in (x - w / 2, x + w / 2):
        m.box(e - 0.06, y - 0.16, z - d / 2, 0.12, 0.2, d, ORANGE, b=0.03)
    for px in np.linspace(x - w / 2 + 0.25, x + w / 2 - 0.25, max(2, int(w / 2.6) + 1)):
        m.box(px - 0.08, y - 0.34, z - d / 2, 0.16, 0.22, d, DARKM, b=0.02)
        for pz in (z - d / 2 + 0.2, z + d / 2 - 0.2):
            lo = low(px, pz) if callable(low) else low
            if lo is not None:
                m.rod([(px, lo, pz), (px, y - 0.2, pz)], 0.09, DARKM, seg=8)


def board_(m, x, y, z, w, h, legs=(), glow_=None, lamps=0):
    """The name board: a pressed frame, an orange line, a white face. glow_: a tube of light round it."""
    m.slab(capsule(x - w / 2 - 0.2, y - 0.2, x + w / 2 + 0.2, y + h + 0.2, 0.26, 3), z - 0.3, 0.2, GREYM, b=0.06, r=0.0, n=1, bn=1)
    m.slab(capsule(x - w / 2 - 0.12, y - 0.12, x + w / 2 + 0.12, y + h + 0.12, 0.16, 3), z - 0.11, 0.05, ORANGE, b=0.02, r=0.0, n=1, bn=1)
    m.slab(rect(x - w / 2, y, x + w / 2, y + h), z - 0.07, 0.05, WHITEP[2], b=0.01, r=0.0, n=1, bn=1)
    for q, lo, back in legs:
        m.rod([(x + q, y + h * 0.5, z - 0.3), (x + q, lo, z - 0.3 - back)], 0.1, DARKM, seg=8)
    if glow_ is not None:
        c, hue, pw = glow_
        line = capsule(x - w / 2 - 0.34, y - 0.34, x + w / 2 + 0.34, y + h + 0.34, 0.5, 5)
        m.rod([(a, b, z - 0.05) for a, b in line], 0.085, Tone(c, "clean", 0.3, g=1.0), seg=8, closed=True)
        for q in range(5):
            m.light(x - w * 0.5 + w * q / 4, y - 0.5, z + 0.35, pw, 0.3, hue)
    for q in range(lamps):
        lx = x - w * 0.36 + w * 0.72 * q / max(1, lamps - 1)
        m.rod(spline([(lx, y + h + 0.15, z - 0.2), (lx, y + h + 0.55, z), (lx, y + h + 0.5, z + 0.45)], 4), 0.05, DARKM, seg=6)
        m.cbox(lx, y + h + 0.36, z + 0.5, 0.75, 0.13, 0.26, GREYM, b=0.04)
        m.cbox(lx, y + h + 0.31, z + 0.5, 0.62, 0.05, 0.17, Tone(0xffe2ac, "clean", 0.3, g=1.0), b=0.01)
        m.light(lx, y + h + 0.15, z + 0.6, 130, 0.15)
    m.mark("sign", x, y, z, w=w, h=h)


def lockdoor(m, w, h, sg=1, tone=None):
    """A leaf of an airlock from its hinge (x 0 to w): round corners, a slit of glass, a stripe, a bar to pull."""
    a, b = (0.0, w) if sg > 0 else (-w, 0.0)
    g = capsule(a + w * 0.3, h * 0.48, b - w * 0.3, h * 0.84, w * 0.2)
    m.slab(capsule(a + 0.02, 0.02, b - 0.02, h, min(0.3, w * 0.2), 3), -0.08, 0.16, tone or WHITEP[1], holes=[g], b=0.04, r=0.0, n=1, bn=1)
    flat(m, g, 0.0, GLASS)
    o = capsule(a + w * 0.3 - 0.1, h * 0.48 - 0.1, b - w * 0.3 + 0.1, h * 0.84 + 0.1, w * 0.2 + 0.1)
    m.slab(o, 0.07, 0.05, GREYM, holes=[g], b=0.02, r=0.0, n=1, bn=1, back=False)
    m.slab(rect(a + 0.16, h * 0.1, b - 0.16, h * 0.2), 0.08, 0.02, BLUE, b=0.006, r=0.05, n=1, bn=1, back=False)
    for q in range(3):
        m.box(a + 0.16, h * 0.27 + q * 0.13, 0.08, w - 0.32, 0.06, 0.025, GREYM, b=0.01, skip="z")
    hx = b - w * 0.16 if sg > 0 else a + w * 0.16
    m.rod([(hx, h * 0.34, 0.1), (hx, h * 0.34, 0.2), (hx, h * 0.56, 0.2), (hx, h * 0.56, 0.1)], 0.04, ORANGE, seg=6)


def hood(m, x, z, w, y, out=1.3, h=0.6, tone=BLUE):
    """A bowed hood over a door, in the company's colour."""
    v = np.linspace(0.1, math.pi - 0.1, 10)
    p = lambda a, q: (x + math.cos(a) * w / 2, y + math.sin(a) * h, z + q)
    for a, b in zip(v, v[1:]):
        m.quad(p(a, out), p(a, 0), p(b, 0), p(b, out), tone, under=WHITEP[1])
    m.rod([p(a, out) for a in np.linspace(0.05, math.pi - 0.05, 13)], 0.07, GREYM, seg=8)
    for sg in (-1, 1):
        m.rod([(x + sg * w / 2, y + 0.06, z + out - 0.05), (x + sg * w / 2, y - 0.5, z + 0.05)], 0.05, GREYM, seg=6)


def spot(m, x, y, z, power=190, mark=None, r=0.19):
    """A small round lamp on a bracket."""
    m.box(x - 0.1, y - 0.1, z - 0.24, 0.2, 0.3, 0.2, DARKM, b=0.03)
    m.ball(x, y + 0.02, z + 0.06, r, Tone(0xffdca4, "clean", 0.3, g=1.0), seg=12, rings=8)
    m.light(x, y, z + 0.3, power, 0.2)
    if mark is not None:
        m.mark(f"lamp{mark}", x, y, z + 0.1)


def insides(m, x0, x1, y0, y1, zf, deep=3.2, lamps=3, power=380):
    """What you see through the glass: a clean floor, a warm wall, strips of light."""
    m.box(x0, y0, zf - deep, x1 - x0, 0.06, deep, FLOORM, b=0.01, skip="y")
    m.box(x0, y1 - 0.1, zf - deep, x1 - x0, 0.1, deep, INSIDE, b=0.01)
    m.box(x0, y0, zf - deep - 0.1, x1 - x0, y1 - y0, 0.1, INSIDE, b=0.01)
    for i in range(lamps):
        lx = x0 + (i + 0.5) * (x1 - x0) / lamps
        m.cbox(lx, y1 - 0.22, zf - deep * 0.45, min(1.6, (x1 - x0) / lamps * 0.7), 0.1, 0.3, Tone(0xffdca0, "clean", 0.3, g=1.0), b=0.02)
        m.light(lx, y1 - 0.6, zf - deep * 0.45, power, 0.3)


def racks(m, a, b, y0, z, n=4, step=1.1):
    """Shelves of tins, tubes and boxes."""
    q = np.random.default_rng(int(abs(a * 7 + z * 3)) + n)
    T = [ORANGE, WHITEP[0], BLUE, GOLDF, WHITEP[1], Tone(0x3f9a6a, "clean", 0.45), Tone(0xd8433a, "clean", 0.45)]
    for i in range(n):
        y = y0 + 0.45 + i * step
        m.box(a, y, z, b - a, 0.08, 0.7, GREYM, b=0.02)
        x = a + 0.3
        while x < b - 0.4:
            k = int(q.integers(0, 3))
            t = T[int(q.integers(0, len(T)))]
            if k == 0:
                m.cyl(x, y + 0.08, z + 0.35, 0.2, 0.55 + 0.2 * q.random(), t, seg=10, n=1)
            elif k == 1:
                m.cbox(x, y + 0.08, z + 0.35, 0.42, 0.4 + 0.3 * q.random(), 0.45, t, b=0.04)
            else:
                m.lathe([(0.17, 0), (0.17, 0.5), (0.08, 0.66), (0.08, 0.74), (0, 0.74)], t, n=1, seg=10) if False else m.cyl(x, y + 0.08, z + 0.35, 0.17, 0.6, t, top=0.08, seg=10, n=1)
            x += 0.5 + 0.12 * q.random()
    for x in (a, b - 0.1):
        m.box(x, y0, z, 0.1, n * step + 0.4, 0.74, DARKM, b=0.02)


# ---------- 1: the rover with its side let down ----------

def stall(m):
    s = site(m)
    W = 10.0
    x0, x1, tp = -W / 2, W / 2, 3.1
    b0, b1, bz0, bz1, ya, yb = -5.7, 5.2, -2.5, 1.55, 1.55, 7.5
    m.box(x0 - 1.0, 0, -2.6, W + 2, 0.1, 6.4, CONCM, b=0.03, cut=1.0)
    for x in (-4.0, 0.0, 4.0):
        for z, w in ((1.0, 0.8), (-2.0, 0.8)):
            wheel6(m, x, z, 1.05, w, 1.15)
            m.slab(capsule(x - 1.35, 1.25, x + 1.35, 2.45, 0.9), z + (0.42 if z > 0 else -0.5), 0.1, GREYM, b=0.03, r=0.0, n=1, bn=1) if False else None
    m.box(b0 + 0.1, 1.1, bz0 + 0.5, b1 - b0 - 0.2, 0.5, 3.1, DARKM, b=0.08)
    for x in (-5.2, 4.7):  # jacks that take the weight while it is open
        m.rod([(x, 1.4, 1.5), (x, 0.3, 1.9)], 0.11, SILVER, seg=8)
        footpad(m, x, 1.95, 0.34, 0.08)
        m.rod([(x, 1.5, 1.45), (x, 1.0, 1.65)], 0.17, ORANGE, seg=10)
    # The body: a long white cabin with round shoulders; its front side is open from end to end.
    line = [(bz1, ya), *[(bz1 - 1.1 + 1.1 * math.cos(a), yb - 1.1 + 1.1 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 5)], *[(bz0 + 1.1 + 1.1 * math.cos(a), yb - 1.1 + 1.1 * math.sin(a)) for a in np.linspace(math.pi / 2, math.pi, 5)], (bz0, ya)]
    cells = np.linspace(b0, b1, 6)
    for (za, y_a), (zb, y_b) in zip(line, line[1:]):
        front = za == bz1 and zb == bz1
        L = math.hypot(zb - za, y_b - y_a)
        if L < 1e-6:
            continue
        for i in range(5):
            if front:
                continue
            A, B = (cells[i], y_a, za), (cells[i + 1], y_a, za)
            C, E = (cells[i + 1], y_b, zb), (cells[i], y_b, zb)
            long = za == bz0 and zb == bz0
            facet(m, *((A, B, C, E)), 1, 2 if long else 1, studs=long)
        m.quad((b0, y_b, zb + 0.12 * (1 if zb < -0.5 else -1)), (b1, y_b, zb + 0.12 * (1 if zb < -0.5 else -1)), (b1, y_a, za + 0.12 * (1 if za < -0.5 else -1)), (b0, y_a, za + 0.12 * (1 if za < -0.5 else -1)), INSIDE) if not front else None
    with m.at(0, 0, bz1):
        plate(m, rect(b0, ya, b1, ya + 0.5), 0, 0.08, GOLDF, studs=False)
        m.slab(rect(b0, 2.05, b1, yb - 1.05), -0.2, 0.2, WHITEP[0], holes=[rect(-5.0, 2.3, 4.6, 6.2)], b=0.03, r=0.0, n=1, bn=1)
        m.slab(capsule(-5.16, 2.14, 4.76, 6.36, 0.3, 3), -0.02, 0.12, ORANGE, holes=[capsule(-5.0, 2.3, 4.6, 6.2, 0.16, 3)], b=0.03, r=0.0, n=1, bn=1, back=False)
        for q in range(9):
            m.box(-4.9 + q * 1.16, ya + 0.1, 0.08, 0.75, 0.28, 0.03, DARKM, b=0.01, skip="z")
    prof = [(z, y) for z, y in line]
    for x, sg in ((b0, -1), (b1, 1)):  # the two ends, and a cab like a bubble at the front
        with m.at(x, 0, 0, ry=math.pi / 2 * sg):
            f = [(-z * sg, y) for z, y in prof]
            f = f if sg > 0 else f
            m.slab(f, -0.1, 0.16, WHITEP[1], b=0.05, r=0.0, n=1, bn=1)
            c = np.mean(np.asarray(f), 0)
            m.slab([tuple(np.array(p) + (c - p) * 0.1) for p in f], 0.06, 0.05, WHITEP[0], b=0.02, r=0.0, n=1, bn=1, back=False)
        rr = [(x + 0.04 * sg, y, z) for z, y in prof]
        m.rod(rr, 0.13, GREYM, seg=8)
    with m.at(b1, 0, (bz0 + bz1) / 2):
        for y, r_, w, t in ((2.0, 1.15, 1.0, GREYM),):
            m.box(-0.1, 1.5, -1.9, 1.0, 1.3, 3.8, WHITEP[0], b=0.3, n=2)
        m.ball(0.0, 4.35, 0, 1.75, DGLASS, sx=0.72, sz=1.0, sy=0.95, seg=26, rings=16)
        for a in (-0.62, 0.0, 0.62):
            p = [(1.28 * math.cos(v) * math.cos(a), 4.35 + 1.69 * math.sin(v), 1.79 * math.cos(v) * math.sin(a)) for v in np.linspace(-1.25, 1.25, 11)]
            m.rod(p, 0.055, WHITEP[0], seg=6)
        m.rod([(1.28 * math.cos(a), 4.35, 1.79 * math.sin(a)) for a in np.linspace(-1.5, 1.5, 13)], 0.06, WHITEP[0], seg=6)
        for z in (-1.3, 1.3):
            m.cyl(0.98, 2.05, z, 0.24, 0.001, DARKM, seg=6) if False else None
            with m.at(0.88, 2.15, z, ry=math.pi / 2, rx=math.pi / 2):
                m.lathe([(0.3, 0), (0.3, 0.12), (0, 0.12)], GREYM, r=0.03, seg=18)
                m.cyl(0, 0.1, 0, 0.22, 0.06, Tone(0xffe9c0, "clean", 0.3, g=0.8), seg=16)
    with m.at(b0 - 0.12, 0, (bz0 + bz1) / 2, ry=-math.pi / 2):  # the back end: a round hatch, a ladder
        m.slab(circle(0, 4.4, 1.15, 26), 0.0, 0.12, GREYM, b=0.04, r=0.0, n=1, bn=1, back=False)
        m.slab(circle(0, 4.4, 0.95, 26), 0.1, 0.1, WHITEP[2], b=0.05, r=0.0, n=1, bn=1, back=False)
        eye(m, 0, 4.7, 0.32, 0.2)
        for q in (-0.4, 0.4):
            m.rod([(q, 0.3, 0.5), (q, 3.1, 0.2)], 0.05, ORANGE, seg=6)
        for q in range(6):
            m.rod([(-0.4, 0.55 + q * 0.45, 0.48 - q * 0.05), (0.4, 0.55 + q * 0.45, 0.48 - q * 0.05)], 0.035, GREYM, seg=5)
    # Inside: racks at the back, two strips of light.
    m.box(b0 + 0.2, ya + 0.1, bz0 + 0.3, b1 - b0 - 0.4, 0.1, 3.6, FLOORM, b=0.01)
    racks(m, b0 + 0.5, b1 - 0.5, tp - 0.1, bz0 + 0.25, 3, 1.05)
    for x in (-3.0, 0.4, 3.6):
        m.cbox(x, yb - 0.55, 0.2, 1.8, 0.1, 0.3, Tone(0xffdca0, "clean", 0.3, g=1.0), b=0.02)
        m.light(x, yb - 0.95, 0.4, 420, 0.3)
    # The side itself, folded out flat: the counter.
    m.slab(capsule(x0 - 0.2, -2.7, x1 + 0.0, 1.35, 0.2, 3), 0, 0.26, GREYM, b=0.05, r=0.0, n=1, bn=1) if False else None
    with m.at(0, tp, 0, rx=-math.pi / 2):  # (y runs to the back)
        m.slab(capsule(x0 + 0.02, -2.72, x1 - 0.42, 1.3, 0.22, 3), 0, 0.26, WHITEP[1], b=0.05, r=0.0, n=1, bn=1)
    m.box(x0, tp + 0.02, 2.66, W - 0.4, 0.22, 0.12, ORANGE, b=0.04)
    for x in (-4.6, -1.5, 1.5, 4.2):
        m.rod([(x, tp, 2.45), (x, 2.0, 1.62)], 0.07, GREYM, seg=8)
    hazard(m, x0 + 0.1, x1 - 0.5, tp - 0.28, 2.5, 0.26)
    # An awning of gold foil on two bent arms.
    def sail(u, v):
        x = x0 - 0.5 + (W + 0.7) * u
        q = np.abs(np.sin(u * math.pi * 6)) ** 0.6
        return np.stack([x, 7.35 - 0.95 * v ** 1.3 + 0.13 * q * np.sin(v * math.pi) + 0.03 * np.sin(x * 9 + v * 11), bz1 + 0.05 + 2.15 * v], -1)

    def gold(u, v):
        w = np.array([kit.lin(k) for k in FOILS])
        return w[np.clip(((np.sin(u * 70) + np.sin(v * 17 + u * 30) + 2) / 4 * 3.99).astype(int), 0, 3)]
    m.sheet(lambda u, v: sail(u, 1 - v), 48, 6, GOLDF, double=0.03, C=gold)
    m.rod([tuple(sail(np.array(u), np.array(1.0)) + (0, 0.0, 0.02)) for u in np.linspace(0, 1, 13)], 0.07, GREYM, seg=8)
    for u in np.linspace(0.0, 1.0, 7):
        m.rod([tuple(sail(np.array(u), np.array(v)) - (0, 0.07, 0)) for v in np.linspace(0, 1, 5)], 0.045, DARKM, seg=6)
    for x in (x0 - 0.3, x1 + 0.05):
        m.rod([(x, 6.4, 3.65), (x, 3.3, bz1 + 0.1)], 0.07, GREYM, seg=8)
    # What it sells. (The company's own packets are drawn by the game: heroes.ts.)
    t = tp + 0.26
    n = 0
    for sx, k in ((-4.5, 3), (-3.2, 3), (-1.9, 2)):
        for i in range(k):
            m.mark(f"goods{n}", sx + (i % 2) * 0.05, t + i * 1.36, -0.5 + (k - i) * 0.02, w=1.15, h=1.34, d=0.8)
            n += 1
    m.mark(f"goods{n}", -2.5, t, 0.9, w=1.15, h=1.34, d=0.75)
    with m.at(0.4, t, 1.3):
        mcrate(m, -1.0, 0, -0.8, 2.0, 0.75, 1.6, WHITEP[3], seed=5)
    with m.at(2.55, t, 1.3):  # lunch in tubes, standing in a rack
        m.box(-0.95, 0, -0.8, 1.9, 0.5, 1.6, WHITEP[1], b=0.06)
        m.box(-0.97, 0.18, -0.82, 1.94, 0.12, 1.64, ORANGE, b=0.03)
        for i in range(5):
            for j in range(4):
                with m.at(-0.74 + i * 0.37, 0.4, -0.6 + j * 0.4, rz=0.05 * (i - 2)):
                    c = [Tone(0xd8433a, "clean", 0.35), Tone(0x3f9a6a, "clean", 0.35), Tone(0xf2b93c, "clean", 0.35), BLUE, ORANGE][(i + j * 2) % 5]
                    m.lathe([(0.05, 0), (0.15, 0.12), (0.15, 0.62), (0.07, 0.72), (0.07, 0.84), (0, 0.84)], c, r=0.02, n=1, seg=9)
                    m.cyl(0, 0.72, 0, 0.08, 0.13, WHITEP[0], seg=8, n=1)
    for i in range(3):
        m.cyl(0.05 + i * 0.95, t, -0.55, 0.34, 0.95, [GOLDF, SILVER, ORANGE][i], seg=18)
        m.cyl(0.05 + i * 0.95, t + 0.95, -0.55, 0.3, 0.1, DARKM, seg=18)
    with m.at(4.05, t, 0.7):  # the scale
        m.cbox(0, 0, 0, 0.8, 0.42, 0.8, WHITEP[0], b=0.08)
        m.cyl(0, 0.42, 0, 0.1, 0.16, DARKM, seg=10)
        m.cyl(0, 0.56, 0, 0.46, 0.07, SILVER, seg=20)
        moonstone(m, 0, 0.82, 0, 0.28, 2)
        m.slab(rect(-0.28, 0.1, 0.28, 0.32), 0.4, 0.02, Tone(0x58e6ff, "clean", 0.3, g=0.9), b=0.005, r=0.03, n=1, bn=1, back=False)
    board_(m, 0, 8.85, -0.55, 7.4, 2.0, [(-3.0, 7.4, 0.3), (0, 7.4, 0.3), (3.0, 7.4, 0.3)], lamps=3)
    deck(m, 0, -1.6, 9.8, 1.3, 11.2, 7.45)
    for i, x in enumerate((-5.3, 5.05)):
        with m.at(x, 6.35, 3.7):
            with m.into(f"sway{i + 1}"):
                m.lathe([(0.3, -0.06), (0.3, 0.0), (0.12, 0.16), (0, 0.18)], GREYM, r=0.02, seg=16)
                m.ball(0, -0.2, 0, 0.24, Tone(0xffd596, "clean", 0.3, g=1.0), seg=14, rings=10)
            m.light(0, -0.4, 0.2, 380, 0.25)
            m.mark(f"lamp{i}", 0, -0.3, 0)
    # Beside it: gas, boxes of rock, a pot of moss under glass, the scooter.
    bottle(m, x1 + 1.3, 1.3, 0.4, 2.1, GOLDF, 0.05)
    bottle(m, x1 + 2.2, 0.9, 0.34, 1.7, ORANGE, 0.05)
    mcrate(m, x1 + 0.9, 0.05, -1.8, 1.9, 1.1, 1.6, seed=7)
    mcrate(m, x1 + 1.1, 1.18, -1.65, 1.5, 0.85, 1.3, WHITEP[3], seed=8)
    mosspot(m, x1 + 1.9, 3.2, 0.72, 0.0, 0.85)
    scooter(m, x0 - 6.6, 1.7, 0.12)
    m.mark("goodsb", x0 - 7.35, 3.4, 1.3, w=0.7, h=0.85, d=0.7)
    m.mark("goodsc", x0 - 6.6, 3.4, 1.25, w=0.7, h=0.85, d=0.7)
    dusty(m, 2.2, 0.8)


def scooter(m, x, z, ry=0.0):
    """A little moon buggy for deliveries, nose to +x: four woven wheels, one seat, a rack behind, a bell."""
    with m.at(x, 0, z, ry=ry):
        for wx in (-0.2, 4.4):
            for wz in (-0.95, 0.95):
                wheel6(m, wx, wz, 0.78, 0.5)
            m.rod([(wx, 0.78, -0.9), (wx, 0.78, 0.9)], 0.09, DARKM, seg=8)
        for wz in (-0.5, 0.5):
            m.rod(spline([(-0.9, 1.15, wz), (0.8, 1.05, wz), (3.2, 1.05, wz), (4.7, 1.45, wz)], 5), 0.1, WHITEP[0], seg=10)
        for wx in (-0.6, 1.2, 3.0, 4.5):
            m.rod([(wx, 1.12 + (0.25 if wx > 4 else 0), -0.5), (wx, 1.12 + (0.25 if wx > 4 else 0), 0.5)], 0.07, GREYM, seg=8)
        m.box(0.7, 1.12, -0.55, 2.6, 0.08, 1.1, GREYM, b=0.03)
        m.box(1.1, 1.5, -0.45, 0.85, 0.16, 0.9, ORANGE, b=0.06)
        with m.at(1.1, 1.6, 0, rz=0.16):
            m.box(-0.1, 0, -0.45, 0.14, 1.1, 0.9, ORANGE, b=0.06)
        for wz in (-0.4, 0.4):
            m.rod([(1.5, 1.15, wz), (1.5, 1.52, wz)], 0.05, DARKM, seg=6)
        m.rod([(3.3, 1.1, 0), (2.9, 2.3, 0)], 0.07, GREYM, seg=8)
        m.box(2.72, 2.2, -0.34, 0.14, 0.5, 0.68, DARKM, b=0.05)
        m.box(2.68, 2.28, -0.27, 0.05, 0.34, 0.54, ICE, b=0.01)
        with m.at(2.9, 2.72, 0.45):
            with m.into("bell"):
                m.ball(0, 0, 0, 0.17, GOLDF, seg=14, rings=9)
                m.cyl(0, -0.16, 0, 0.05, 0.1, DARKM, seg=8)
        m.rod([(2.9, 2.55, 0), (2.9, 2.58, 0.45)], 0.04, DARKM, seg=6)
        # The rack behind, where the game puts two packets: a tray on posts.
        m.box(-1.4, 3.26, -0.85, 2.1, 0.1, 1.15, GREYM, b=0.03)
        m.box(-1.42, 3.34, -0.87, 2.14, 0.12, 0.06, ORANGE, b=0.02)
        m.box(-1.42, 3.34, 0.27, 2.14, 0.12, 0.06, ORANGE, b=0.02)
        for a in (-1.2, 0.5):
            for b in (-0.7, 0.15):
                m.rod([(a, 1.15, b), (a, 3.28, b)], 0.06, GREYM, seg=8)
        m.box(-1.25, 1.2, -0.6, 1.5, 1.2, 0.95, WHITEP[1], b=0.08)
        m.box(-1.27, 1.7, -0.62, 1.54, 0.18, 0.99, BLUE, b=0.03)
        for wz in (-0.35, 0.35):
            m.ball(4.95, 1.5, wz, 0.15, Tone(0xffe9c0, "clean", 0.3, g=0.8), seg=10, rings=7)


# ---------- 2: the small dome, with its van ----------

def ground_ring(m, P, g, grow=0.35, tone=None):
    c = np.mean(np.asarray(P), 0)
    with m.at(0, 0.0, 0, rx=-math.pi / 2):
        line = [tuple((c + (np.array(p) - c) * (1 + grow / np.linalg.norm(np.array(p) - c))) * (1, -1)) for p in P]
        m.slab(line, 0.02, g - 0.02, tone or Tone(0x8a8b91, "concrete", 0.95), b=0.08, r=0.0, n=1, bn=1)


def showglass(m, a, b, y0, y1, z=0.0, cols=2):
    """One facet of a big bent window: real glass in a grey frame."""
    at, L = side(m, a, b, y0, y1)
    with at:
        flat(m, rect(0, y0, L, y1), -0.06, GLASS)
        for x in np.linspace(0, L, cols + 1):
            m.box(x - 0.05, y0, -0.1, 0.1, y1 - y0, 0.18, GREYM, b=0.02)
        m.box(-0.02, y0 - 0.06, -0.14, L + 0.04, 0.16, 0.3, GREYM, b=0.04)
        m.box(-0.02, y1 - 0.1, -0.14, L + 0.04, 0.16, 0.3, GREYM, b=0.04)
        m.box(-0.02, y0 + (y1 - y0) * 0.72, -0.1, L + 0.04, 0.07, 0.16, GREYM, b=0.02)


def shop(m):
    s = site(m)
    W, D = 14.0, 8.4
    x0, x1, z1 = -W / 2, W / 2, 2.0
    z0 = z1 - D
    zc = (z0 + z1) / 2
    g = 0.42
    P = plan(W, D, 3.5, 5, 0, zc)
    n = len(P)
    ground_ring(m, P, g)
    y1 = 5.35
    shows = [(x0 + 0.95, -2.15), (2.15, x1 - 0.95)]
    # The round wall: glass where the shop shows its goods, panels and round windows elsewhere.
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        L = math.dist(a, b)
        if mid[1] > zc + 1.2 and L < 2:  # the two bent windows
            facet(m, (a[0], g, a[1]), (b[0], g, b[1]), (b[0], 1.35, b[1]), (a[0], 1.35, a[1]), tone=GOLDF, studs=False)
            showglass(m, a, b, 1.4, 4.7, cols=1)
            facet(m, (a[0], 4.72, a[1]), (b[0], 4.72, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]))
        elif mid[1] > z1 - 0.1:  # the flat front, with the lock in the middle
            for c0, c1 in ((a[0], -1.75), (1.75, b[0])):
                facet(m, (c0, g, z1), (c1, g, z1), (c1, 1.35, z1), (c0, 1.35, z1), tone=GOLDF, studs=False)
                showglass(m, (c0, z1), (c1, z1), 1.4, 4.7, cols=1)
                facet(m, (c0, 4.72, z1), (c1, 4.72, z1), (c1, y1, z1), (c0, y1, z1))
            facet(m, (-1.75, 4.95, z1), (1.75, 4.95, z1), (1.75, y1, z1), (-1.75, y1, z1))
        else:
            k = 1 if L < 2.5 else 2 if L < 6 else 3
            facet(m, (a[0], g, a[1]), (b[0], g, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]), k, 2)
            at, L = side(m, a, b, 0, 5)
            with at:
                for q in range(k):
                    if L / k > 1.9:
                        eye(m, L * (q + 0.5) / k, 4.1, 0.72, 0.09)
    for y, r_, t in ((g + 0.08, 0.13, ORANGE), (y1, 0.17, GREYM)):
        rim3(m, P, y, r_, t, 10)
    rim3(m, P, y1 + 0.24, 0.1, ORANGE, 8)
    for i in range(n):
        if math.dist(P[i], P[(i + 1) % n]) > 2 or math.dist(P[i], P[i - 1]) > 2:
            m.rod([(P[i][0], g, P[i][1]), (P[i][0], y1, P[i][1])], 0.1, GREYM, seg=8)
    # Inside.
    zi = z1 - 0.35
    insides(m, x0 + 1.5, x1 - 1.5, g, 5.3, zi, 4.4, 3, 560)
    racks(m, x0 + 1.7, -1.0, g, zi - 4.3)
    racks(m, 1.0, x1 - 1.7, g, zi - 4.3)
    m.box(-2.2, g, zi - 2.7, 4.4, 1.3, 0.8, WHITEP[1], b=0.1)
    m.box(-2.35, g + 1.3, zi - 2.8, 4.7, 0.12, 1.0, ORANGE, b=0.03)
    k_ = 0
    for a, b in shows:
        w = b - a
        m.box(a + 0.3, 1.32, zi - 1.6, w - 0.34, 0.14, 1.3, WHITEP[1], b=0.03) if a > 0 else m.box(a + 0.04, 1.32, zi - 1.6, w - 0.34, 0.14, 1.3, WHITEP[1], b=0.03)
        px, k = a + 0.25, 0
        while px < b - 1.1:
            m.mark(f"goods{k_}", px, 1.46, zi - 1.45, w=1.0, h=1.2, d=0.6)
            k_ += 1
            if k % 2 == 0:
                m.mark(f"goods{k_}", px + 0.3, 2.66, zi - 1.5, w=1.0, h=1.2, d=0.6)
                k_ += 1
            px += 1.12
            k += 1
        for lx in (a + w * 0.25, a + w * 0.75):
            m.light(lx, 4.5, zi - 0.9, 150, 0.15)
    # The lock: a porch with round shoulders that stands out from the wall.
    with m.at(0, 0, z1):
        o = [(-1.72, g - 0.02), (1.72, g - 0.02), *[(1.72 * math.cos(a), 3.7 + 1.3 * math.sin(a)) for a in np.linspace(0, math.pi, 11)]]
        h = capsule(-1.2, g, 1.2, 4.35, 0.6)
        m.slab(o, -0.3, 0.62, WHITEP[0], holes=[h], b=0.07, r=0.0, n=1, bn=1)
        m.slab([(x * 1.06, y if y < 1 else y + 0.1) for x, y in o], 0.05, 0.12, ORANGE, holes=[[(x * 0.9, y) for x, y in o]], b=0.03, r=0.0, n=1, bn=1)
        oh = capsule(-1.36, g - 0.02, 1.36, 4.51, 0.76)
        m.slab(oh, 0.3, 0.1, GREYM, holes=[h], b=0.03, r=0.0, n=1, bn=1, back=False)
        rivets(m, [(1.55 * math.cos(a), 3.68 + 1.12 * math.sin(a)) for a in np.linspace(0.1, math.pi - 0.1, 9)], 0.32, 0.05, DARKM)
    with m.at(-1.16, g + 0.05, z1 - 0.1):
        with m.into("door"):
            lockdoor(m, 2.32, 3.86)
    m.box(-2.0, 0, z1 + 0.3, 4.0, 0.24, 1.35, GREYM, b=0.06)
    hazard(m, -1.95, 1.95, 0.05, z1 + 1.66, 0.16, 9)
    for i, x in enumerate((-2.15, 2.15)):
        spot(m, x, 4.95, z1 + 0.42, 180, i + 1)
    # The dome: five rings of panels, round windows in the second, a collar and a glass eye at the top.
    with m.into("body"):
        top, yt, c = cupola(m, P, y1 + 0.3, 6.6, 5, 0.86, studs=True, c=(0, zc))
    a = np.linspace(0, math.pi / 2 * 0.86, 6)
    k0, k1 = math.cos(a[1]), math.cos(a[2])
    h0, h1 = y1 + 0.3 + 6.6 * math.sin(a[1]), y1 + 0.3 + 6.6 * math.sin(a[2])
    Q = np.asarray(P)
    for i in range(n):
        p, q = Q[i], Q[(i + 1) % n]
        C = np.array([0, zc])
        v = [C + (p - C) * k0, C + (q - C) * k0, C + (q - C) * k1, C + (p - C) * k1]
        L = math.dist(v[0], v[1])
        if L < 1.25:
            continue
        at, to = on(m, (v[0][0], h0, v[0][1]), (v[1][0], h0, v[1][1]), (v[3][0], h1, v[3][1]))
        H_ = to((v[3][0], h1, v[3][1]))[1]
        with at:
            for j in range(3 if L > 4 else 1):
                u = L * (j + 0.5) / (3 if L > 4 else 1)
                if abs(u - L / 2) < 0.1 and p[1] > z1 - 0.1:
                    continue  # (behind the board)
                eye(m, u, H_ * 0.5, min(0.62, H_ * 0.3), 0.08)
    rim3(m, top, yt + 0.02, 0.16, GREYM, 8)
    ty = np.asarray(top)
    rr = [tuple(C + (p - C) * 0.96) for p in ty]
    with m.at(0, yt, 0, rx=-math.pi / 2):
        m.slab([(x, -z) for x, z in rr], -0.1, 0.2, WHITEP[3], b=0.03, r=0.0, n=1, bn=1)
    glassdome(m, [tuple(C + (p - C) * 0.72) for p in ty], yt + 0.1, 0.9, 2, 10, r=0.05)
    m.light(0, yt - 0.6, zc, 260, 0.3)
    board_(m, 0, 5.85, z1 + 0.42, 9.6, 1.7, [(-3.6, 5.5, 0.4), (3.6, 5.5, 0.4)], (0x4fe3ff, (0.2, 0.75, 1.0), 90))
    for x in (-3.9, 0, 3.9):
        m.rod([(x, 7.2, z1 + 0.12), (x, 7.5, z1 - 1.2)], 0.08, DARKM, seg=6)
    f_ = lambda x, z: y1 + 0.3 + 6.6 * math.sqrt(max(0.0, 1 - min(1, math.hypot((x) / (W / 2), (z - zc) / (D / 2)) ** 2))) - 0.15
    deck(m, 0, -2.2, 8.0, 3.2, 14.5, f_)
    # In front: a standing lamp, things grown under glass, a pot, a bench, the van.
    with m.at(x0 - 2.4, 0, z1 + 3.4):
        ringlamp(m)
    for i in range(2):
        cx = x1 - 3.5 + i * 2.05
        mcrate(m, cx - 0.92, 0, z1 + 1.35, 1.84, 0.95, 1.4, WHITEP[3] if i == 0 else GREYM, rock=i == 1, seed=11)
        if i == 0:
            for q in range(14 if not getattr(m, "lean", False) else 7):
                u, v = (q % 5) * 0.36 - 0.72, (q // 5) * 0.42 - 0.42
                m.ball(cx + u, 0.95 + 0.06 * ((q * 7) % 3), z1 + 2.05 + v, 0.24, LEAFY.but(c=[0x7dbb3c, 0xd8402c, 0x8cc84e, 0xe8a02c][q % 4]), seg=9, rings=6)
    mosspot(m, -2.5, z1 + 1.45, 0.72, 0, 0.85, seed=2)
    seat(m, -5.0, z1 + 1.1, 2.8)
    with m.into("van"):
        with m.at(x1 + 3.4, 0, z1 - 3.4, ry=-math.pi / 2):
            hauler(m)
    dusty(m, 2.4, 0.8)
    dusty(m, 1.8, 0.6, ("van",))


def seat(m, x, z, w=3.0):
    """A bench: a white slab on two round feet."""
    m.box(x - w / 2, 0.52, z - 0.38, w, 0.16, 0.76, WHITEP[0], b=0.07, n=2)
    m.box(x - w / 2 + 0.05, 0.5, z - 0.4, w - 0.1, 0.08, 0.8, ORANGE, b=0.03)
    for q in (-1, 1):
        m.cyl(x + q * (w / 2 - 0.5), 0, z, 0.24, 0.5, GREYM, top=0.16, seg=14)


def hauler(m, tone=BLUE):
    """A rover for goods, nose to +x, six and a half long: a round cab, a box with the company's colour, six wheels."""
    for x in (-2.3, 0.1, 2.3):
        for z in (-1.25, 1.25):
            wheel6(m, x, z, 0.62, 0.5)
    m.box(-3.2, 0.6, -1.15, 6.3, 0.35, 2.3, DARKM, b=0.08)
    m.box(-3.25, 0.98, -1.4, 4.1, 2.7, 2.8, tone, b=0.22, n=2)
    m.box(-3.3, 1.55, -1.44, 4.2, 0.3, 2.88, WHITEP[0], b=0.05)
    for z in (-1, 1):
        for q in range(3):
            m.slab(rect(-2.95 + q * 1.25, 2.05, -1.85 + q * 1.25, 3.4) if z > 0 else rect(-2.95 + q * 1.25, 2.05, -1.85 + q * 1.25, 3.4), 1.4 if z > 0 else -1.45, 0.05, tone, b=0.02, r=0.1, n=2, bn=1)
    m.box(0.95, 0.98, -1.3, 2.3, 2.3, 2.6, WHITEP[0], b=0.55, n=3)
    m.box(1.6, 1.9, -1.33, 1.4, 1.05, 2.66, DGLASS, b=0.3, n=2)
    m.box(2.2, 1.85, -1.05, 1.12, 1.1, 2.1, DGLASS, b=0.3, n=2)
    m.box(2.9, 0.85, -1.2, 0.5, 0.36, 2.4, ORANGE, b=0.1)
    for z in (-0.85, 0.85):
        m.ball(3.28, 1.45, z, 0.19, Tone(0xffe9c0, "clean", 0.3, g=0.8), seg=12, rings=8)
    m.rod([(1.1, 3.25, -0.9), (1.1, 4.3, -0.9)], 0.04, DARKM, seg=6)
    m.ball(1.1, 4.35, -0.9, 0.09, REDL, seg=8, rings=5)
    m.rod([(-3.0, 3.75, -1.1), (0.6, 3.75, -1.1), (0.6, 3.75, 1.1), (-3.0, 3.75, 1.1)], 0.05, GREYM, seg=6, closed=True)

# ---------- 3: two domes and the tower between them ----------

def suit(m, x, y, z, tone=ORANGE, ry=0.0, k=1.0):
    """A moon suit on its stand, for the window: a gold visor, a pack, bright cuffs."""
    with m.at(x, y, z, ry=ry, k=k):
        m.cyl(0, 0, 0, 0.5, 0.08, DARKM, seg=16)
        for q in (-0.2, 0.2):
            m.rod([(q, 0.1, 0.04), (q, 0.6, 0.02), (q * 0.9, 1.15, 0)], 0.17, WHITEP[0], seg=10)
            m.cbox(q, 0.06, 0.08, 0.3, 0.2, 0.46, GREYM, b=0.07)
            m.rod([(q * 2.1, 1.85, 0), (q * 2.7, 1.45, 0.06), (q * 2.5, 1.1, 0.22)], 0.13, WHITEP[0], seg=9)
            m.rod([(q * 2.6, 1.22, 0.17), (q * 2.5, 1.06, 0.24)], 0.15, tone, seg=9)
        m.cbox(0, 1.1, 0, 0.8, 0.9, 0.5, WHITEP[0], b=0.2, n=2)
        m.cbox(0, 1.25, -0.36, 0.66, 0.85, 0.3, GREYM, b=0.08)
        m.box(-0.41, 1.16, -0.26, 0.82, 0.12, 0.52, tone, b=0.04)
        m.cbox(0, 1.55, 0.25, 0.34, 0.22, 0.06, tone, b=0.02)
        m.ball(0, 2.3, 0, 0.36, WHITEP[0], seg=16, rings=11)
        m.ball(0, 2.3, 0.1, 0.31, Tone(0xe9a83a, "clean", 0.14, 0.75), seg=16, rings=10)


def ringwall(m, P, y0, y1, cols=1, rows=1, skip=None, tone=None, studs=False, back=SEAM):
    """Panels all round an outline between two heights."""
    n = len(P)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        if skip and skip(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)):
            continue
        facet(m, (a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]), cols, rows, tone=tone, studs=studs, back=back)


def round_(r, cx, cz, n=24, a0=0.0):
    """A circle seen from above, anticlockwise from the left."""
    return [(cx + r * math.cos(math.pi - a0 - i / n * TAU), cz + r * math.sin(math.pi - a0 - i / n * TAU)) for i in range(n)]


def store(m):
    s = site(m)
    z1, G = 2.0, 0.5
    zc, r, off = -3.6, 5.55, 5.25
    cyl = 6.1
    hall = lambda p: abs(p[0]) < 2.7
    for sg in (-1, 1):
        P = round_(r, sg * off, zc, 24)
        ground_ring(m, P, G, 0.4)
        n = len(P)
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if hall(mid):
                continue
            if mid[1] > zc + 1.3:  # one great bent window, from knee height to the floor above
                facet(m, (a[0], G, a[1]), (b[0], G, b[1]), (b[0], 1.35, b[1]), (a[0], 1.35, a[1]), tone=GOLDF, studs=False)
                showglass(m, a, b, 1.4, 5.3, cols=1)
                facet(m, (a[0], 5.32, a[1]), (b[0], 5.32, b[1]), (b[0], cyl, b[1]), (a[0], cyl, a[1]), studs=False)
            else:
                facet(m, (a[0], G, a[1]), (b[0], G, b[1]), (b[0], 1.35, b[1]), (a[0], 1.35, a[1]), tone=GOLDF, studs=False)
                facet(m, (a[0], 1.35, a[1]), (b[0], 1.35, b[1]), (b[0], cyl, b[1]), (a[0], cyl, a[1]), 1, 2)
                if i % 2:
                    at, L = side(m, a, b, 0, 5)
                    with at:
                        eye(m, L / 2, 4.85, 0.5, 0.08)
        for y, r_, t in ((G + 0.08, 0.13, ORANGE), (cyl, 0.2, GREYM), (cyl + 0.27, 0.11, ORANGE)):
            rim3(m, P, y, r_, t, 9)
        cx = sg * off
        # Inside: a floor, a warm wall bent like the window, racks, suits and boxes.
        m.cyl(cx, G - 0.02, zc, r - 0.25, 0.08, FLOORM, seg=26)
        m.cyl(cx, 5.45, zc, r - 0.25, 0.1, INSIDE, seg=26)
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]
            if (a[1] + b[1]) / 2 < zc + 1.3:
                k = 0.9
                A, B = [(cx + (p[0] - cx) * k, zc + (p[1] - zc) * k) for p in (a, b)]
                m.quad((B[0], G, B[1]), (A[0], G, A[1]), (A[0], 5.5, A[1]), (B[0], 5.5, B[1]), INSIDE)
        racks(m, cx - 3.2, cx + 3.2, G + 0.05, zc - 3.0, 4, 1.1)
        for q in range(3):
            lx = cx + (q - 1) * 2.7
            m.cbox(lx, 5.2, zc + 1.4, 1.5, 0.1, 0.3, Tone(0xffdca0, "clean", 0.3, g=1.0), b=0.02)
            m.light(lx, 4.7, zc + 1.8, 520, 0.3)
        m.cyl(cx, G + 0.05, zc + 2.6, 2.9, 0.55, WHITEP[1], seg=26)
        m.cyl(cx, G + 0.6, zc + 2.6, 2.95, 0.08, ORANGE, seg=26)
        for q in range(3):
            if sg < 0:
                suit(m, cx + (q - 1) * 1.75, G + 0.68, zc + 3.2 - 0.6 * abs(q - 1), [ORANGE, BLUE, Tone(0x3f9a6a, "clean", 0.45)][q], 0.25 * (q - 1) + 0.2, 1.05)
            else:
                for j in range(3 - abs(q - 1)):
                    m.cbox(cx + (q - 1) * 1.6, G + 0.68 + j * 0.82, zc + 3.0 - 0.5 * abs(q - 1), 1.1 - 0.12 * j, 0.8, 0.9, [BLUE, WHITEP[0], ORANGE, GOLDF][(j + q) % 4], b=0.1)
        # What is above: panels and round windows on the left, a garden under glass on the right.
        if sg < 0:
            top, yt, c = cupola(m, P, cyl + 0.3, 7.9, 6, 0.9, studs=False, c=(cx, zc))
            rim3(m, top, yt, 0.14, GREYM, 8)
            with m.at(cx, yt - 0.05, zc):
                m.lathe([(1.05, 0), (1.15, 0.12), (1.0, 0.5), (0.5, 0.78), (0, 0.84)], GREYM, r=0.05, seg=24)
                m.torus(0, 0.3, 0, 1.13, 0.07, ORANGE, seg=24, tube=6)
            v = np.linspace(0, math.pi / 2 * 0.9, 7)
            Q = np.asarray(P)
            C = np.array([cx, zc])
            for j, big in ((1, 0.62), (3, 0.5)):
                k0, k1, h0, h1 = math.cos(v[j]), math.cos(v[j + 1]), cyl + 0.3 + 7.9 * math.sin(v[j]), cyl + 0.3 + 7.9 * math.sin(v[j + 1])
                for i in range(0, n, 2):
                    p, q = C + (Q[i] - C) * k0, C + (Q[(i + 1) % n] - C) * k0
                    if hall((p + q) / 2):
                        continue
                    u = C + (Q[i] - C) * k1
                    at, to = on(m, (p[0], h0, p[1]), (q[0], h0, q[1]), (u[0], h1, u[1]))
                    with at:
                        eye(m, math.dist(p, q) / 2, to((u[0], h1, u[1]))[1] / 2, big * (0.9 if j == 1 else 0.72), 0.08)
        else:
            glassdome(m, P, cyl + 0.3, 7.9, 4, 12, r=0.09, tone=WHITEP[0], c=(cx, zc))
            m.cyl(cx, cyl - 0.1, zc, r - 0.15, 0.36, Tone(0x6b4a34, "gravel", 0.95), seg=26)
            for q in range(26 if not getattr(m, "lean", False) else 12):
                a, d = q * 2.4, (r - 1.0) * math.sqrt((q + 0.5) / 26)
                k = 0.45 + 0.35 * ((q * 0.618) % 1)
                m.ball(cx + math.cos(a) * d, cyl + 0.35 + k * 0.25, zc + math.sin(a) * d, k, LEAFY.but(c=[0x4f9a3c, 0x7fc04a, 0x3f8a44, 0x9ad05a, 0xe8577a][q % 5]), sy=0.7, seg=9, rings=6)
            for q, (tx, tz, h) in enumerate(((cx + 1.7, zc + 1.9, 4.4), (cx - 0.6, zc - 0.6, 5.8), (cx + 2.3, zc - 1.9, 4.2), (cx + 0.2, zc + 3.2, 3.2))):
                tree_(m, tx, cyl + 0.2, tz, h, 1.5, [(0x2f7a34, 0x5fb044, 0xaee060), (0x2c6e3a, 0x4f9f48, 0x93cf58), (0xc24f78, 0xf08cae, 0xffc4d6), (0x3a8040, 0x74b94c, 0xbfe070)][q], q)
            with m.at(cx, cyl + 0.3 + 7.9, zc):
                m.lathe([(0.7, -0.14), (0.7, 0.1), (0.3, 0.34), (0, 0.36)], ORANGE, r=0.04, seg=18)
            for q in (-1, 1):
                m.light(cx + q * 2.0, cyl + 2.6, zc + 1.4, 620, 0.4)
    # The tower between: the lock below, three long windows, the board at the top.
    w, t0, t1 = 3.05, z1, zc - 4.9
    T = plan(2 * w, t0 - t1, 0.9, 3, 0, (t0 + t1) / 2)
    th = 18.0
    ground_ring(m, T, G, 0.35)
    for i in range(len(T)):
        a, b = T[i], T[(i + 1) % len(T)]
        L = math.dist(a, b)
        if a[1] > t0 - 0.05 and b[1] > t0 - 0.05:
            facet(m, (a[0], 5.6, t0), (b[0], 5.6, t0), (b[0], th, t0), (a[0], th, t0), 1, 4)
            at, L = side(m, a, b, 0, 5)
            with at:
                for q in (0.22, 0.5, 0.78):
                    slot(m, L * q - 0.42, 6.5, L * q + 0.42, 14.2, 0.42, 0.09, bars=4)
        else:
            facet(m, (a[0], G, a[1]), (b[0], G, b[1]), (b[0], th, b[1]), (a[0], th, a[1]), 1 if L < 3 else 3, 6, studs=L > 3)
    for y, r_, t in ((5.6, 0.14, GREYM), (th, 0.2, GREYM), (th + 0.27, 0.11, ORANGE)):
        rim3(m, T, y, r_, t, 9)
    with m.at(0, th, 0, rx=-math.pi / 2):
        m.slab([(x, -z) for x, z in T], -0.1, 0.2, WHITEP[3], b=0.03, r=0.0, n=1, bn=1)
    with m.at(0, 0, t0):  # the portal
        o = [(-2.55, G - 0.02), (2.55, G - 0.02), *[(2.55 * math.cos(a), 4.0 + 1.75 * math.sin(a)) for a in np.linspace(0, math.pi, 13)]]
        h = capsule(-1.62, G, 1.62, 3.95, 0.7)
        m.slab(o, -0.5, 0.85, WHITEP[0], holes=[h], b=0.08, r=0.0, n=1, bn=1)
        m.slab([(x * 1.05, y if y < 1 else y + 0.12) for x, y in o], 0.1, 0.13, ORANGE, holes=[[(x * 0.93, y) for x, y in o]], b=0.03, r=0.0, n=1, bn=1)
        m.slab(capsule(-1.8, G - 0.02, 1.8, 4.13, 0.88), 0.33, 0.1, GREYM, holes=[h], b=0.03, r=0.0, n=1, bn=1, back=False)
        rivets(m, [(2.25 * math.cos(a), 3.98 + 1.5 * math.sin(a)) for a in np.linspace(0.08, math.pi - 0.08, 13)], 0.36, 0.055, DARKM)
        m.box(-1.0, 4.62, 0.3, 2.0, 0.28, 0.14, AMBER, b=0.05)
        m.light(0, 4.5, 0.9, 260, 0.3)
    m.box(-2.6, G, t0 - 4.6, 5.2, 4.9, 0.1, INSIDE, b=0.01)
    m.box(-2.6, G - 0.02, t0 - 4.6, 5.2, 0.06, 4.4, FLOORM, b=0.01)
    m.cbox(0, G + 0.05, t0 - 3.4, 3.0, 1.25, 0.85, WHITEP[1], b=0.1)
    m.cbox(0, G + 1.3, t0 - 3.4, 3.2, 0.12, 1.0, ORANGE, b=0.03)
    m.light(0, 4.4, t0 - 2.0, 700, 0.3)
    for sg, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(sg * 1.58, G + 0.05, z1 - 0.3):
            with m.into(nm):
                lockdoor(m, 1.55, 3.42, -sg)
    hood(m, 0, t0 + 0.35, 5.6, 4.7, 1.5, 1.25)
    m.box(-3.3, 0, z1 + 0.3, 6.6, 0.25, 2.15, GREYM, b=0.05)
    m.box(-3.0, 0.22, z1 + 0.3, 6.0, 0.26, 1.55, GREYM, b=0.05)
    hazard(m, -3.25, 3.25, 0.05, z1 + 2.46, 0.17, 15)
    for i, x in enumerate((-2.75, 2.75)):
        spot(m, x, 4.5, z1 + 0.5, 190, i + 2)
    m.mark("lamp0", 0, 4.4, z1 + 1.1)
    board_(m, 0, 15.54, z1 + 0.58, 7.2, 1.62, [(-2.6, 16.2, 0.35), (2.6, 16.2, 0.35)], None, 3)
    deck(m, 0, -3.75, 9.8, 3.2, 19.35, lambda x, z: th if abs(x) < w else None)
    for sg in (-1, 1):
        for z in (-5.1, -2.4):
            m.rod([(sg * 4.7, 19.1, z), (sg * w, 17.2, z)], 0.1, DARKM, seg=8)
    # Outside: two gold bottles at the back of each dome, pots, lamps, a bench.
    for sg in (-1, 1):
        bottle(m, sg * 11.6, -6.9, 0.62, 3.6, GOLDF)
        bottle(m, sg * 11.9, -5.4, 0.5, 2.9, SILVER)
        pipe_run(m, [(sg * 11.6, 3.7, -6.9), (sg * 11.6, 4.6, -6.9), (sg * 10.9, 5.0, -6.4), (sg * 9.6, 5.0, -5.8)], 0.12, ORANGE, 5)
        mosspot(m, sg * 4.0, z1 + 2.3, 0.85, 0, 1.0, seed=sg + 3)
        with m.at(sg * 12.2, 0, z1 + 2.8):
            ringlamp(m)
    seat(m, 7.9, z1 + 1.5, 3.2)
    dusty(m, 2.6, 0.8)


# ---------- 5: the stack of drums ----------

def podtree(m, x, z, r=1.5, h=4.4, y=0.0, hue=(0x2f7a34, 0x5fb044, 0xaee060), seed=0):
    """A real tree under its own glass, on a white drum of soil."""
    with m.at(x, y, z):
        m.lathe([(r * 0.92, 0), (r * 1.04, 0.12), (r * 1.04, 0.72), (r * 0.96, 0.8), (0, 0.8)], WHITEP[0], r=0.05, seg=26)
        m.torus(0, 0.6, 0, r * 1.05, 0.09, ORANGE, seg=26, tube=6)
        m.cyl(0, 0.74, 0, r * 0.94, 0.12, Tone(0x6b4a34, "gravel", 0.95), seg=20)
        for q in range(7):
            a = q * 2.4 + seed
            m.ball(math.cos(a) * r * 0.62, 0.92, math.sin(a) * r * 0.62, 0.26, LEAFY.but(c=[0x4f9a3c, 0x7fc04a, 0xe8577a][q % 3]), sy=0.7, seg=8, rings=5)
        tree_(m, 0, 0.8, 0, h - 1.5, r * 0.62, hue, seed)
        glassdome(m, round_(r * 0.97, 0, 0, 16), 0.8, h - 0.8, 3, 8, r=0.05, tone=WHITEP[0], power=0.72)
        m.ball(0, h + 0.05, 0, 0.14, ORANGE, seg=10, rings=6)


def moonbuggy(m, tone=ORANGE):
    """A small closed rover for people, nose to +x, six long."""
    for x in (-1.9, 1.9):
        for z in (-1.2, 1.2):
            wheel6(m, x, z, 0.66, 0.5)
    m.box(-2.9, 0.62, -1.0, 5.7, 0.34, 2.0, DARKM, b=0.1)
    m.box(-2.8, 0.9, -1.25, 5.5, 0.85, 2.5, tone, b=0.3, n=3)
    m.box(-2.2, 1.55, -1.1, 3.7, 1.2, 2.2, DGLASS, b=0.5, n=3)
    m.box(-2.1, 2.45, -1.02, 2.9, 0.36, 2.04, WHITEP[0], b=0.17, n=2)
    for x in (-2.0, -0.5, 1.0):
        m.rod([(x, 1.6, -1.12), (x + 0.06, 2.5, -1.06), (x + 0.06, 2.72, -0.7), (x + 0.06, 2.72, 0.7), (x + 0.06, 2.5, 1.06), (x, 1.6, 1.12)], 0.07, WHITEP[0], seg=6)
    for z in (-0.8, 0.8):
        m.ball(2.66, 1.3, z, 0.2, Tone(0xffe9c0, "clean", 0.3, g=0.8), seg=12, rings=8)
        m.box(-2.86, 1.2, z - 0.2, 0.1, 0.2, 0.4, REDL, b=0.03)
    m.box(-2.85, 1.05, -1.3, 5.6, 0.16, 2.6, WHITEP[1], b=0.05)


def tower(m):
    s = site(m)
    W, D = 15.0, 14.0
    x0, x1, z1 = -W / 2, W / 2, 3.0
    z0 = z1 - D
    zc = (z0 + z1) / 2
    g0, yy = 0.4, 6.6
    with m.into("yard"):
        m.box(x0 - 3.4, 0, z0 - 2, W + 6.8, g0, D + 6.6, CONCM, b=0.06, cut=1.7)
        for q in range(2):
            m.box(-5.4, 0, z1 + 4.58, 10.8, g0 - (q + 1) * 0.13, 0.4 * (q + 1), GREYM, b=0.03)
    with m.at(0, 0, 0):
        hazard(m, -5.3, 5.3, 0.05, z1 + 5.4, 0.1, 24) if False else None
    # The hall: glass all round between white legs, a gold core with the lifts in it.
    n = 24
    P = round_(6.75, 0, zc, n, math.pi / n)
    m.cyl(0, g0, zc, 7.2, 0.12, FLOORM, seg=36)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        if (a[1] + b[1]) / 2 > zc + 6.1:
            continue
        at, L = side(m, a, b, 0, 5)
        with at:
            flat(m, rect(0, g0, L, yy), 0, GLASS)
            for y in (g0 + 0.05, g0 + 3.0, yy - 0.2):
                m.box(0, y, -0.06, L, 0.13, 0.14, GREYM, b=0.02)
            m.box(-0.05, g0, -0.06, 0.1, yy - g0, 0.16, GREYM, b=0.02)
    for i in range(12):
        a = (i + 0.5) / 12 * TAU
        if abs(math.sin(a)) < 0.3 and math.cos(a) > 0:
            continue
        x, z = math.sin(a) * 7.0, zc + math.cos(a) * 7.0
        with m.at(x, g0, z):
            m.lathe([(0.52, 0), (0.52, 0.12), (0.26, 0.5), (0.24, 4.6), (0.62, yy - g0)], WHITEP[0], r=0.05, seg=16)
            m.torus(0, 0.62, 0, 0.27, 0.07, ORANGE, seg=16, tube=6)
    with m.at(0, g0, zc - 0.8):
        m.cyl(0, 0, 0, 3.2, yy - g0, GOLDF, seg=30)
        for q in range(-1, 2):
            with m.at(ry=q * 0.62):
                m.slab(capsule(-0.75, 0.1, 0.75, 3.5, 0.35), 3.16, 0.1, GREYM, b=0.03, r=0.0, n=1, bn=1)
                m.box(-0.02, 0.15, 3.24, 0.04, 3.2, 0.03, DARKM, n=0)
                m.box(-0.3, 3.75, 3.14, 0.6, 0.2, 0.12, ICE, b=0.03)
    m.cbox(0, g0 + 0.1, z1 - 2.5, 4.0, 1.25, 0.8, WHITEP[1], b=0.14)
    m.cbox(0, g0 + 1.35, z1 - 2.5, 4.2, 0.12, 1.0, ORANGE, b=0.04)
    m.cyl(0, yy - 0.25, zc, 6.7, 0.1, INSIDE, seg=36)
    for i in range(9):
        a = (i - 4) * 0.42
        x, z = math.sin(a) * 5.0, zc + math.cos(a) * 5.0
        m.cyl(x, yy - 0.42, z, 0.55, 0.12, Tone(0xffdca0, "clean", 0.3, g=1.0), seg=18)
        m.light(x, yy - 1.0, z, 520, 0.4)
    # The lock in front.
    with m.at(0, 0, z1):
        o = [(-3.0, g0 - 0.02), (3.0, g0 - 0.02), *[(3.0 * math.cos(a), 4.35 + 1.45 * math.sin(a)) for a in np.linspace(0, math.pi, 13)]]
        h = capsule(-1.94, g0, 1.94, 4.45, 0.8)
        m.slab(o, -1.5, 1.75, WHITEP[0], holes=[h], b=0.08, r=0.0, n=1, bn=1)
        m.slab([(x * 1.05, y if y < 1 else y + 0.12) for x, y in o], -0.1, 0.14, ORANGE, holes=[[(x * 0.93, y) for x, y in o]], b=0.03, r=0.0, n=1, bn=1)
        m.slab(capsule(-2.12, g0 - 0.02, 2.12, 4.63, 0.98), 0.23, 0.1, GREYM, holes=[h], b=0.03, r=0.0, n=1, bn=1, back=False)
        rivets(m, [(2.66 * math.cos(a), 4.33 + 1.2 * math.sin(a)) for a in np.linspace(0.08, math.pi - 0.08, 13)], 0.25, 0.055, DARKM)
    for sg, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(sg * 1.9, g0 + 0.05, z1 - 0.2):
            with m.into(nm):
                lockdoor(m, 1.87, 3.95, -sg)
    hood(m, 0, z1 + 0.25, 6.6, 5.0, 2.3, 1.1)
    for i, x in enumerate((-3.4, 3.4)):
        spot(m, x, 4.7, z1 + 0.45, 320, i, 0.26)
    board_(m, 0, 7.1, z1 + 0.95, 9.6, 1.9, [(-3.6, 7.6, 1.2), (3.6, 7.6, 1.2)], None, 3)
    # Six drums, each of two floors, each turned a little from the one below.
    y, tier = yy, 6.52
    R = [7.35, 6.95, 7.2, 6.6, 6.85, 6.1]
    for t in range(6):
        r = R[t]
        k = 24
        Q = round_(r, 0, zc, k, t * 0.13)
        N_ = round_(r * 0.93, 0, zc, k, t * 0.13)
        gold = t in (2, 5)
        ringwall(m, N_, y, y + 0.5, tone=DARKM, back=None) if False else m.lathe([(0, 0)], DARKM) if False else None
        with m.at(0, y, zc):
            m.lathe([(r * 0.92, 0), (r * 0.92, 0.55)], DARKM, r=0, n=1, seg=36)
            for q in range(12):  # short ties where the drums are bolted together
                a = (q + 0.5) / 12 * TAU
                m.cbox(math.cos(a) * r * 0.945, 0, math.sin(a) * r * 0.945, 0.34, 0.5, 0.34, GREYM, b=0.05)
        b0 = y + 0.5
        bands = [(0.0, 1.25, None), (1.25, 2.75, "win"), (2.75, 3.75, None), (3.75, 5.25, "win"), (5.25, tier - 0.5, None)]
        for lo, hi, kind in bands:
            for i in range(k):
                a, b = Q[i], Q[(i + 1) % k]
                mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                if kind is None:
                    if gold and lo == 2.75:
                        facet(m, (a[0], b0 + lo, a[1]), (b[0], b0 + lo, b[1]), (b[0], b0 + hi, b[1]), (a[0], b0 + hi, a[1]), tone=GOLDF, studs=False)
                    else:
                        facet(m, (a[0], b0 + lo, a[1]), (b[0], b0 + lo, b[1]), (b[0], b0 + hi, b[1]), (a[0], b0 + hi, a[1]), studs=False, tone=WHITEP[(i * 3 + t) % 5])
                else:
                    in_ = lambda p: ((p[0]) * 0.985, zc + (p[1] - zc) * 0.985)
                    A, B = in_(a), in_(b)
                    with m.into("panes"):
                        H3.glazing(m, (A[0], b0 + lo, A[1]), (B[0], b0 + lo, B[1]), (B[0], b0 + hi, B[1]), (A[0], b0 + hi, A[1]), 1, 1, 0xf3d9a8, kind="room", r0=int(m.rng.integers(0, 30)))
                    m.rod([(a[0], b0 + lo, a[1]), (a[0], b0 + hi, a[1])], 0.07, GREYM, seg=6)
        for v, t_, rr in ((b0 + 0.03, GREYM, 0.16), (b0 + tier - 0.55, GREYM, 0.16), (b0 + 1.25, GREYM, 0.07), (b0 + 2.75, GREYM, 0.07), (b0 + 3.75, GREYM, 0.07), (b0 + 5.25, GREYM, 0.07), (b0 + 0.55, ORANGE if t % 2 == 0 else GREYM, 0.09)):
            rim3(m, Q, v, rr, t_, 7, 0.02)
        y += tier
        m.cyl(0, y - 0.1, zc, r - 0.05, 0.12, WHITEP[3], seg=36)
    # Outside: a lift in a tube of glass, all the way up.
    a = 1.02
    lx, lz = math.sin(a) * 8.75, zc + math.cos(a) * 8.75
    with m.at(lx, 0, lz):
        m.lathe([(1.5, g0), (1.5, g0 + 0.3), (1.25, g0 + 0.5), (0, g0 + 0.5)], GREYM, r=0.04, seg=24)
        m.lathe([(1.12, g0 + 0.5), (1.12, y - 1.0)], GLASS, r=0, n=1, seg=18)
        for q in range(4):
            b = q / 4 * TAU + 0.5
            m.rod([(math.cos(b) * 1.14, g0 + 0.5, math.sin(b) * 1.14), (math.cos(b) * 1.14, y - 1.0, math.sin(b) * 1.14)], 0.07, GREYM, seg=6)
        for v in np.arange(3.6, y - 1.0, tier / 2):
            m.torus(0, v, 0, 1.16, 0.11, WHITEP[0], seg=20, tube=6)
        m.lathe([(1.24, y - 1.1), (1.34, y - 0.9), (1.2, y - 0.3), (0.5, y + 0.25), (0, y + 0.3)], WHITEP[0], r=0.05, seg=22)
        m.torus(0, y - 0.95, 0, 1.3, 0.1, ORANGE, seg=22, tube=6)
        with m.into("rise", pivot=(0, g0 + 0.7, 0)):
            m.cyl(0, g0 + 0.7, 0, 0.9, 0.16, ORANGE, seg=18)
            m.cyl(0, g0 + 0.86, 0, 0.84, 1.9, Tone(0xffe2b0, "clean", 0.4, g=0.5), seg=18)
            m.cyl(0, g0 + 2.76, 0, 0.9, 0.2, ORANGE, seg=18)
        for t in range(6):  # a bridge into every drum
            v = yy + tier * t + 1.0
            r = R[t]
            with m.at(0, v, 0, ry=a):
                m.box(-0.55, 0, -(8.75 - r) + 0.0, 1.1, 2.1, 8.75 - r - 0.9, WHITEP[1], b=0.12)
                m.box(-0.6, 0.9, -(8.75 - r) + 0.2, 1.2, 0.2, max(0.3, 8.75 - r - 1.2), ORANGE, b=0.04)
    # On top: a low crown, ears for the sky, a mast, the landing.
    with m.at(0, y, zc):
        m.lathe([(5.2, 0), (5.4, 0.2), (5.2, 0.9), (4.3, 1.3), (0, 1.3)], WHITEP[1], r=0.08, seg=34)
        m.torus(0, 0.5, 0, 5.38, 0.12, ORANGE, seg=34, tube=6)
    deck(m, 0, zc + 0.55, 9.8, 3.2, 50.5, lambda x, z: y + 1.2)
    for dx, dz, r_, tn, tl in ((-3.3, -3.6, 1.9, -0.5, 0.8), (2.9, -3.9, 1.5, 0.6, 0.75)):
        m.rod([(dx, y + 1.2, zc + dz), (dx, y + 3.2 + r_, zc + dz)], 0.18, GREYM, seg=10)
        dish(s, dx, y + 3.2 + r_, zc + dz + 0.2, r_, tn, tl, WHITEP[0])
    m.rod([(0.2, y + 1.2, zc - 3.6), (0.2, 52.4, zc - 3.6)], 0.12, GREYM, seg=8, scale=[1, 0.5])
    m.ball(0.2, 52.6, zc - 3.6, 0.24, REDL, seg=12, rings=8)
    # In front: trees under glass, low lamps, a bench, two rovers.
    for q, px in enumerate((x0 - 1.7, x1 + 1.7)):
        podtree(m, px, z1 + 2.2, 1.35, 4.3, g0, seed=q)
    for q, (x, z) in enumerate(((x0 - 1.9, z0 + 4), (x0 - 1.9, z0 + 10))):
        podtree(m, x, z, 1.35, 4.9, g0, (0xc24f78, 0xf08cae, 0xffc4d6) if q else (0x2c6e3a, 0x4f9f48, 0x93cf58), q + 4)
    with m.at(x1 + 1.9, g0, z0 + 3.4, ry=-math.pi / 2):
        seat(m, 0, 0, 3.2)
    for sg in (-1, 1):
        bollard(m, sg * (W / 2 - 1.2), z1 + 3.9, 1.0, 120, None, g0)
        bollard(m, sg * 4.4, z1 + 4.2, 1.0, 120, None, g0)
    with m.into("car"):
        with m.at(-12.8, 0, z1 - 2.5, ry=-math.pi / 2):
            moonbuggy(m, Tone(0xf4b52e, "clean", 0.3))
    with m.into("car2"):
        with m.at(x1 + 5.6, 0, z1 - 2.5, ry=-math.pi / 2):
            moonbuggy(m, ORANGE)
    dusty(m, 2.6, 0.7)
    dusty(m, 1.5, 0.7, ("car", "car2"))


WA = {"shed": (shed, 41), "stall": (stall, 12), "shop": (shop, 23), "store": (store, 53), "factory": (factory, 61), "tower": (tower, 71)}
