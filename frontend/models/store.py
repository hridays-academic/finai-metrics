"""The three-floor store. Front at z = 2, the same size and plan as in phase 28."""
import math

import bpy
import numpy as np

from kit import PX, TAU, Model, Tone, _face_out, rect, rounded, spline
from plants import DEEP, FLOWERS, GREEN, bush, clump, dots

WHITE = Tone(0xfbf7ec, "concrete", 0.62)
STONE = Tone(0xf0e2c2, "stone", 0.78)
BRICK = Tone(0xcf7a5a, "brick", 0.85)
BASE = Tone(0xa9a496, "stone", 0.85)
BLUE = Tone(0x2f7fe6, "wood", 0.38)
NAVY = Tone(0x2358b8, "plain", 0.4)
BRASS = Tone(0xd9a441, "plain", 0.26, 1.0)
IRON = Tone(0x2b2f38, "plain", 0.45, 0.6)
STEEL = Tone(0xaab2bb, "plain", 0.35, 0.9)
ZINC = Tone(0x8d99a6, "seam", 0.42, 0.75)
ROOM_LIGHT = 190  # (brighter in the game, where you see it from further off: heroes2.py)
GLASS = Tone(0xbfd6e2, "plain", 0.04, skin="glass")
WOOD = Tone(0xb27a48, "wood", 0.5)
DARKWOOD = Tone(0x6b4228, "wood", 0.5)
FLOOR = Tone(0xb98452, "parquet", 0.4)
CEIL = Tone(0xf2ead8, "plain", 0.9)
BULB = Tone(0xffd9a0, "plain", 0.4, g=1.0)
W, D, G0, FH = 21.0, 11.5, 0.5, 4.5
X0, X1, Z1, Z0 = -W / 2, W / 2, 2.0, 2.0 - D
TOP = G0 + 5 + 2 * FH


def band(m, y, prof, tone, x0=X0, z0=Z0, x1=X1, z1=Z1, r=0.03, n=2, front=False):
    """A moulding all the way round the building with true mitred corners. prof: (out, up) from the bottom."""
    P2, N2 = rounded(prof, r, n, closed=False)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P2, axis=0), axis=1))]) * PX
    sides = [((x0, z1), (x1, z1), (0, 1)), ((x1, z1), (x1, z0), (1, 0)), ((x1, z0), (x0, z0), (0, -1)), ((x0, z0), (x0, z1), (-1, 0))]
    for (a, b, o) in sides[: 1 if front else 4]:
        a, b, o = np.array(a, float), np.array(b, float), np.array(o, float)
        d = (b - a) / np.linalg.norm(b - a)
        P, N, U = [], [], []
        for e, sg in ((a, -1), (b, 1)):
            q = e + o * P2[:, :1] + (0 if front else d * sg * P2[:, :1])
            P.append(np.column_stack([q[:, 0], y + P2[:, 1], q[:, 1]]))
            N.append(np.column_stack([o[0] * N2[:, 0], N2[:, 1], o[1] * N2[:, 0]]))
            U.append(np.column_stack([np.abs(q @ np.abs(d)) * PX if False else (q @ d) * PX, L]))
        k = len(P2)
        F = np.array([[i, i + 1, k + i + 1] for i in range(k - 1)] + [[i, k + i + 1, k + i] for i in range(k - 1)])
        P, N, U = np.concatenate(P), np.concatenate(N), np.concatenate(U)
        m.add(P, N, U, _face_out(P, N, F), tone)
        if front:
            from mathutils import Vector
            from mathutils.geometry import tessellate_polygon
            ring = np.vstack([P2, [[0, P2[-1, 1]], [0, P2[0, 1]]]])
            tri = np.array(tessellate_polygon([[Vector((*v, 0)) for v in ring]]), int)
            for e, sg in ((a, -1), (b, 1)):
                q = np.column_stack([np.full(len(ring), e[0]), y + ring[:, 1], e[1] + ring[:, 0]])
                nn = np.tile([sg, 0, 0], (len(q), 1))
                m.add(q, nn, ring * PX, _face_out(q, nn, tri), tone)


def letters(m, text, x, y, z, size, tone, depth=0.08, bevel=0.012, spread=1.0):
    """Raised lettering, centred on x; y is the middle of the capitals."""
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.align_x = text, size, depth / 2, bevel, 1, "CENTER"
    cu.space_character = spread
    cu.offset = 0.012 * size
    ob = bpy.data.objects.new("t", cu)
    bpy.context.scene.collection.objects.link(ob)
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    me.calc_loop_triangles()
    P = np.array([v.co for v in me.vertices])
    T = np.array([t.vertices for t in me.loop_triangles])
    Nn = np.array([t.normal for t in me.loop_triangles])
    bpy.data.objects.remove(ob)
    P[:, 1] += y - size * 0.35
    P[:, 0] += x
    P[:, 2] += z + depth / 2
    V = P[T].reshape(-1, 3)
    m.add(V, np.repeat(Nn, 3, 0), V[:, :2] * PX, np.arange(len(V)).reshape(-1, 3), tone)


def window(m, x, y, w, h, frame=WHITE, bars=1, rows=1, deep=0.3, sill=True, head="key", arch=0.0):
    """In a hole of a wall whose face is z = 0: a frame, two sashes, bars, glass, a sill on brackets, a head."""
    t = 0.13
    m.slab(rect(x, y, x + w, y + h), -deep - 0.14, 0.2, frame, holes=[rect(x + t, y + t, x + w - t, y + h - t)], b=0.025, r=0.01, n=1, back=False)
    half = h * 0.52
    for (a, b, z) in ((y + t, y + half + 0.05, -deep - 0.02), (y + half - 0.05, y + h - t, -deep - 0.12)):
        m.slab(rect(x + t, a, x + w - t, b), z - 0.08, 0.1, frame, holes=[rect(x + t + 0.1, a + 0.1, x + w - t - 0.1, b - 0.1)], b=0.02, r=0.01, n=1, back=False)
        gx0, gx1 = x + t + 0.1, x + w - t - 0.1
        for i in range(bars):
            cx = gx0 + (gx1 - gx0) * (i + 1) / (bars + 1)
            m.box(cx - 0.03, a + 0.08, z - 0.06, 0.06, b - a - 0.16, 0.07, frame, b=0.015)
        m.box(gx0 - 0.02, a + 0.08, z - 0.05, gx1 - gx0 + 0.04, b - a - 0.16, 0.025, GLASS, b=0.004)
    # A brass catch where the sashes meet.
    m.cbox(x + w / 2, y + half + 0.05, -deep + 0.0, 0.16, 0.05, 0.08, BRASS, b=0.015)
    if sill:
        m.box(x - 0.16, y - 0.16, -deep - 0.02, w + 0.32, 0.17, deep + 0.22, WHITE, b=0.04)
        m.box(x - 0.08, y - 0.24, -0.02, w + 0.16, 0.1, 0.12, WHITE, b=0.03)
        for sx in (x + 0.04, x + w - 0.2):
            m.slab([(0, 0), (0.12, 0.16), (0.12, 0.24), (-0.02, 0.24)], 0, 0.16, WHITE, b=0.015, r=0.02, n=1) if False else m.box(sx, y - 0.42, -0.02, 0.16, 0.2, 0.13, WHITE, b=0.035)
    if head == "key":
        m.slab([(x - 0.14, y + h - 0.01), (x + w + 0.14, y + h - 0.01), (x + w + 0.24, y + h + 0.36), (x - 0.24, y + h + 0.36)], -0.05, 0.13, WHITE, b=0.025, r=0.015, n=1, back=False)
        c = x + w / 2
        m.slab([(c - 0.13, y + h - 0.06), (c + 0.13, y + h - 0.06), (c + 0.2, y + h + 0.46), (c - 0.2, y + h + 0.46)], -0.05, 0.2, WHITE, b=0.03, r=0.015, n=1, back=False)
        m.box(x - 0.3, y + h + 0.36, -0.03, w + 0.6, 0.1, 0.2, WHITE, b=0.03)


def curtain(m, x, y, w, h, z, c, tuck=0.55):
    """Hanging folds, drawn to one side and tied."""
    few = getattr(m, "thrift", False)
    folds = 4.5
    def f(u, v):
        gather = 1 - (1 - tuck) * np.exp(-((v - 0.38) / 0.2) ** 2) - (v < 0.38) * (0.25 * (1 - tuck))
        return np.stack([x + w * u * gather, y + h * v, z + 0.05 * np.sin(u * folds * TAU)], -1)
    m.sheet(f, 22 if few else 32, 7 if few else 10, Tone(c, "canvas", 0.9), double=0.012, edges="" if few else "abcd")


def room(m, x0, x1, y, kind, lit=True, zf=Z1 - 0.62, deep=3.2):
    """A furnished room behind two windows."""
    h = FH - 0.35
    papers = [0xe9d7b4, 0xb9d0c8, 0xe6bfae, 0xc7cfe6, 0xe8dfa8, 0xd9c4dd]
    wall = Tone(papers[kind % 6], "paper", 0.9)
    zb = zf - deep
    m.box(x0, y, zb - 0.1, x1 - x0, h, 0.1, wall, b=0.01, skip="xXzyY")
    m.box(x0 - 0.06, y, zb, 0.08, h, deep - 0.05, wall, b=0.01)
    m.box(x1 - 0.02, y, zb, 0.08, h, deep - 0.05, wall, b=0.01)
    m.box(x0, y, zb, x1 - x0, 0.16, 0.05, WHITE, b=0.02)
    c = (x0 + x1) / 2
    if kind % 3 == 0:  # an office: a desk with a screen, shelves of files
        m.cbox(c - 0.9, y + 1.18, zb + 1.6, 2.2, 0.1, 1.1, WOOD, b=0.03)
        for sx in (-1.9, 0.1):
            m.cbox(c + sx, y, zb + 1.6, 0.1, 1.18, 0.95, DARKWOOD, b=0.02)
        m.cbox(c - 0.9, y + 1.45, zb + 1.35, 0.95, 0.62, 0.07, IRON, b=0.03)
        m.cbox(c - 0.9, y + 1.28, zb + 1.35, 0.12, 0.25, 0.08, IRON, b=0.02)
        m.box(c + 0.9, y, zb + 0.02, 1.7, 3.2, 0.5, WOOD, b=0.03)
        for i in range(4):
            m.box(c + 1.0, y + 0.2 + i * 0.76, zb + 0.1, 1.5, 0.58, 0.5, Tone(0xc9b48c, "book", 0.8), b=0.015)
    elif kind % 3 == 1:  # a sitting room: a sofa, a picture, a plant
        so = Tone([0x3f7f79, 0xc2573f, 0x4a63a8][kind % 3 if kind < 3 else (kind // 3) % 3], "weave", 0.9)
        m.cbox(c, y + 0.15, zb + 0.75, 2.7, 0.55, 1.1, so, b=0.12, n=3)
        m.cbox(c, y + 0.5, zb + 0.32, 2.7, 1.0, 0.36, so, b=0.13, n=3)
        for sx in (-1.3, 1.3):
            m.cbox(c + sx, y + 0.3, zb + 0.75, 0.36, 0.75, 1.1, so, b=0.13, n=3)
        m.slab(rect(c - 0.8, y + 2.0, c + 0.8, y + 3.1), zb, 0.08, BRASS, b=0.025, r=0.02, n=1, back=False)
        m.cbox(c, y + 2.1, zb + 0.06, 1.4, 0.9, 0.05, Tone(0x5f9fc4, "plain", 0.7), b=0.01)
        m.cbox(c, y + 2.1, zb + 0.08, 1.4, 0.38, 0.05, Tone(0x7fae5a, "leafvein", 0.8), b=0.01)
    else:  # stock: shelves with boxes
        for i in range(3):
            m.box(x0 + 0.3, y + 0.5 + i * 1.1, zb + 0.05, x1 - x0 - 0.6, 0.09, 0.9, WOOD, b=0.02)
            q = x0 + 0.45
            while q < x1 - 1.3:
                bw, bh = 0.55 + m.rng.random() * 0.45, 0.45 + m.rng.random() * 0.4
                m.box(q, y + 0.59 + i * 1.1, zb + 0.15, bw, bh, 0.6, Tone([0xc99a5e, 0xd8b27a, 0x5f8fc0, 0xd0604a][int(m.rng.integers(4))], "label", 0.8), b=0.03)
                q += bw + 0.08
        for sx in (x0 + 0.3, x1 - 0.42):
            m.box(sx, y, zb + 0.05, 0.12, 3.5, 0.9, DARKWOOD, b=0.02)
    if kind % 2:
        px = x1 - 0.55
        m.cyl(px, y, zf - 0.7, 0.24, 0.45, Tone(0xc56a42, "plain", 0.8), top=0.3, seg=14)
        clump(m, (px, y + 1.0, zf - 0.7), 0.48, 60, 0.36, DEEP, sy=1.25, inner=0.1)
    # A lamp on a cord.
    lx, lz = c, zf - deep * 0.45
    m.rod([(lx, y + h, lz), (lx, y + h - 0.7, lz)], 0.02, IRON, seg=6)
    with m.at(lx, y + h - 1.15, lz):
        m.lathe([(0.36, 0), (0.36, 0.03), (0.13, 0.36), (0.05, 0.46)], Tone([0xe8e2d2, 0x2f6b5c, 0xc85a3c][kind % 3], "plain", 0.5), r=0.02, seg=18)
        if lit:
            m.bulb(0, 0.08, 0, 0.13, ROOM_LIGHT)


def awning(m, x, y, w, a, b, out=1.75, drop=0.8, stripes=8):
    """Canvas on an iron frame: it sags between the ribs, with a scalloped edge that hangs."""
    sw = w / stripes
    for i in range(stripes):
        c = Tone(a if i % 2 else b, "canvas", 0.88)
        x0 = x + i * sw
        def top(u, v, x0=x0):
            sag = 0.05 * np.sin(v * math.pi) * (0.6 + 0.4 * np.cos(((x0 + u * sw - x) / w - 0.5) * TAU))
            return np.stack([x0 + u * sw, y - drop * v - sag, 0.05 + out * v], -1)
        m.sheet(top, 2, 8, c, double=-0.022, edges="cd" + ("a" if i == 0 else "") + ("b" if i == stripes - 1 else ""))
        def edge(u, v, x0=x0):
            r = 0.3 + 0.13 * np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1))
            return np.stack([x0 + u * sw, y - drop - r * v, 0.05 + out + 0.02 * np.sin(v * 3) + 0.012 * np.sin((x0 + u * sw) * 5) * v], -1)
        m.sheet(edge, 8, 3, c, double=-0.022, edges="cd")
    m.rod([(x + 0.02, y - drop - 0.03, out + 0.02), (x + w - 0.02, y - drop - 0.03, out + 0.02)], 0.035, IRON, seg=8)
    for sx in (x + 0.05, x + w / 2, x + w - 0.05):
        m.rod([(sx, y - 0.05, 0.04), (sx, y - drop - 0.05, out)], 0.026, IRON, seg=8)
    for sx in (x + 0.05, x + w - 0.05):
        m.rod([(sx, y - drop - 0.55, 0.04), (sx, y - drop - 0.05, out * 0.75)], 0.026, IRON, seg=8)
        m.cbox(sx, y - drop - 0.7, 0.03, 0.12, 0.3, 0.06, IRON, b=0.02)
    m.box(x - 0.05, y - 0.1, 0.0, w + 0.1, 0.24, 0.2, WHITE, b=0.05)


def sign_lamp(m, x, y, z, out=0.95):
    """A gooseneck lamp over the sign: a plate with bolts, a bent pipe, an enamel shade, a bulb."""
    with m.at(x, y, z, rx=math.pi / 2):
        m.cyl(0, 0, 0, 0.13, 0.05, IRON, b=0.015, seg=16)
        for a in range(4):
            m.cyl(0.085 * math.cos(a * TAU / 4 + 0.8), 0.04, 0.085 * math.sin(a * TAU / 4 + 0.8), 0.018, 0.025, BRASS, b=0.006, seg=6, n=1)
    p = spline([(x, y, z), (x, y + 0.18, z + 0.18), (x, y + 0.36, z + 0.45), (x, y + 0.34, z + out - 0.15), (x, y + 0.12, z + out)], 5)
    m.rod(p, 0.032, IRON, seg=8)
    with m.at(x, y + 0.13, z + out, rx=0.35):
        m.lathe([(0.24, -0.26), (0.255, -0.255), (0.235, -0.2), (0.12, -0.08), (0.06, 0.0), (0.05, 0.06), (0, 0.07)], Tone(0x2f7fe6, "plain", 0.25), r=0.01, n=1, seg=20)
        m.lathe([(0, -0.07), (0.11, -0.09), (0.225, -0.2), (0.24, -0.26)], Tone(0xf6f3ea, "plain", 0.4), r=0.01, n=1, seg=20)
        m.bulb(0, -0.17, 0, 0.08, 26)
    q = np.array([x, y - 0.1, z + out + 0.08])
    m.mark(f"lamp{round(x * 10)}", *q)


def mannequin(m, x, y, z, c, dress=True):
    m.cyl(x, y, z, 0.34, 0.06, BRASS, b=0.02, seg=20)
    m.cyl(x, y + 0.05, z, 0.035, 0.75, BRASS, b=0.01, seg=10)
    t = Tone(c, "dots" if dress else "knit", 0.85)
    with m.at(x, y + 0.6, z, k=1):
        if dress:
            pl = lambda h, a: 0.05 * np.cos(a * 9) * np.clip(0.8 - h, 0, 0.8)
            m.lathe(None, t, smooth=[(0.56, 0.0), (0.5, 0.2), (0.4, 0.45), (0.26, 0.72), (0.23, 0.85), (0.29, 1.05), (0.36, 1.28), (0.34, 1.42), (0.18, 1.52), (0.1, 1.56)], seg=54, bump=pl)
        else:
            m.lathe(None, t, smooth=[(0.3, 0.3), (0.32, 0.5), (0.3, 0.8), (0.33, 1.1), (0.4, 1.32), (0.33, 1.47), (0.16, 1.55), (0.1, 1.58)], seg=28)
        m.cyl(0, 1.54, 0, 0.09, 0.12, WOOD, b=0.02, seg=14)
        m.ball(0, 1.7, 0, 0.09, WOOD, seg=12, rings=8)


def goods(m, x, y, z, w, d, k=0):
    """A small stack of boxed goods with lids and ribbons, no two rows the same."""
    cs = [0xd8583f, 0x2f6fc4, 0xf0b93a, 0x3f9a74, 0xf4efe2, 0x7d5bb0]
    n = max(1, int(w / 0.72))
    bw = w / n
    for row in range(2):
        for i in range(n - row):
            c = cs[(i * 2 + row + k) % 6]
            bh = 0.5 + 0.12 * ((i + row + k) % 3)
            bx = x + (i + row * 0.5) * bw + 0.03
            by = y + row * 0.62 * 1.0
            if row and ((i + k) % 3 == 2):
                continue
            m.box(bx, by, z, bw - 0.08, bh if not row else bh * 0.8, d, Tone(c, "label" if (i + k) % 2 else "plain", 0.6), b=0.025)


def build(m: Model):
    # ---------- The ground floor ----------
    band(m, 0, [(0.55, 0), (0.55, 0.3), (0.36, 0.42), (0.36, 0.5), (0, 0.5)], BASE, r=0.05)
    m.box(X0, 0.32, Z0, W, 0.2, D, BASE, b=0.02, skip="y")
    shows = [X0 + 0.95, X0 + 4.75, X1 - 8.25, X1 - 4.45]
    sw, s0, s1 = 3.5, G0 + 0.75, G0 + 3.95
    hole = [rect(x, s0, x + sw, s1) for x in shows] + [rect(-1.85, G0 + 0.02, 1.85, G0 + 4.1)]
    with m.at(0, 0, Z1):
        m.slab(rect(X0, G0, X1, G0 + 5.0), -0.62, 0.62, STONE, holes=hole, b=0.035, r=0.012, n=1, bn=2, back=False)
    # Pilasters with bases and caps.
    for px in (X0 + 0.42, X0 + 4.6, X1 - 4.6, X1 - 0.42):
        m.cbox(px, G0, Z1 + 0.06, 0.62, 4.75, 0.2, WHITE, b=0.04)
        m.cbox(px, G0, Z1 + 0.09, 0.78, 0.42, 0.3, WHITE, b=0.05)
        m.cbox(px, G0 + 0.42, Z1 + 0.08, 0.7, 0.1, 0.26, WHITE, b=0.04)
        m.cbox(px, G0 + 4.42, Z1 + 0.09, 0.74, 0.12, 0.28, WHITE, b=0.04)
        m.cbox(px, G0 + 4.6, Z1 + 0.11, 0.86, 0.26, 0.36, WHITE, b=0.06)
    # Side and back walls.
    side_holes = [rect(1.2 + i * 3.45, G0 + 1.0, 3.5 + i * 3.45, G0 + 3.7) for i in range(3)]
    for sgn in (1, -1):
        with m.at(X1 if sgn > 0 else X0, 0, Z1 if sgn > 0 else Z0, ry=math.pi / 2 * sgn):
            m.slab(rect(0.05, G0, D - 0.05, G0 + 5.0), -0.62, 0.62, STONE, holes=side_holes if sgn > 0 else side_holes[:0], b=0.035, r=0.012, n=1, back=False)
            if sgn > 0:
                for i in range(3):
                    window(m, 1.2 + i * 3.45, G0 + 1.0, 2.3, 2.7, NAVY, bars=1, head="key")
    with m.at(0, 0, Z0, ry=math.pi):
        m.slab(rect(X0, G0, X1, TOP), -0.6, 0.6, BRICK, b=0.035, r=0.012, n=1, back=False, holes=[rect(-6, G0, -4, G0 + 3.4)])
        m.box(-6, G0, -0.5, 2, 3.4, 0.12, NAVY, b=0.03)
        m.ball(-4.3, G0 + 1.7, -0.3, 0.08, BRASS)
    # Inside: a wooden floor, shelves along the back, a counter, lamps.
    zi = Z1 - 0.62
    m.box(X0 + 0.6, G0 + 0.0, Z0 + 0.6, W - 1.2, 0.06, D - 1.2, FLOOR, b=0.01, skip="y")
    m.box(X0 + 0.6, G0 + 4.75, Z0 + 0.6, W - 1.2, 0.1, D - 1.2, CEIL, b=0.01)
    m.box(X0 + 0.6, G0, zi - 4.6, W - 1.2, 4.8, 0.12, Tone(0xefdcb4, "paper", 0.9), b=0.01)
    for sx in (-6.3, 6.3):
        for i in range(4):
            m.box(sx - 3.4, G0 + 0.45 + i * 1.02, zi - 4.48, 6.8, 0.1, 0.8, WOOD, b=0.025)
            q = sx - 3.25
            j = 0
            while q < sx + 2.7:
                ww = 0.9 + m.rng.random() * 0.7
                goods(m, q, G0 + 0.55 + i * 1.02, zi - 4.35, ww, 0.5, i + j)
                q += ww + 0.16
                j += 1
        for ex in (-3.45, -0.05, 3.35):
            m.box(sx + ex, G0, zi - 4.48, 0.1, 4.2, 0.85, DARKWOOD, b=0.02)
    m.cbox(0, G0 + 0.05, zi - 3.0, 3.2, 1.25, 0.85, NAVY, b=0.05)
    m.cbox(0, G0 + 1.3, zi - 3.0, 3.4, 0.12, 1.0, Tone(0xf0eadc, "plain", 0.25), b=0.03)
    m.cbox(0.7, G0 + 1.42, zi - 3.0, 0.7, 0.42, 0.55, BRASS, b=0.08)
    for lx in (-8.6, -5.6, -2.6, 0, 2.6, 5.6, 8.6):
        for lz in (zi - 1.0, zi - 3.1):
            m.cyl(lx, G0 + 4.52, lz, 0.05, 0.25, IRON, seg=8)
            m.bulb(lx, G0 + 4.42, lz, 0.15, 95)
    # The show windows: goods on stands, dressed figures.
    for i, x in enumerate(shows):
        m.box(x + 0.05, G0 + 0.05, zi - 1.45, sw - 0.1, 0.62, 1.4, WOOD, b=0.04)
        m.box(x + 0.02, G0 + 0.64, zi - 1.48, sw - 0.04, 0.08, 1.46, WHITE, b=0.03)
        if i % 2 == 0:
            for q in range(3):
                h = [0.35, 0.8, 0.5][q]
                m.cbox(x + 0.65 + q * 1.1, G0 + 0.72, zi - 0.8, 0.9, h, 0.8, Tone(0xf4efe2, "plain", 0.5), b=0.03)
                m.cbox(x + 0.65 + q * 1.1, G0 + 0.72 + h, zi - 0.8, 0.62, 0.72 - 0.16 * q, 0.5, Tone([0xd8583f, 0x2f6fc4, 0xf0b93a][(q + i) % 3], "label", 0.55), b=0.03)
                if q != 1:
                    m.cbox(x + 0.65 + q * 1.1, G0 + 1.44 + h - 0.16 * q, zi - 0.8, 0.45, 0.34, 0.38, Tone([0x3f9a74, 0xf0b93a, 0xd8583f][(q + i) % 3], "plain", 0.5), b=0.03)
        else:
            mannequin(m, x + 0.95, G0 + 0.72, zi - 0.75, 0xd8583f if i == 1 else 0x3f9a74)
            mannequin(m, x + 2.5, G0 + 0.72, zi - 0.8, 0x2f6fc4 if i == 1 else 0xf0b93a, dress=False)
        with m.at(0, 0, Z1):
            t = 0.12
            m.slab(rect(x, s0, x + sw, s1), -0.42, 0.2, NAVY, holes=[rect(x + t, s0 + t, x + sw - t, s1 - 0.75), rect(x + t, s1 - 0.65, x + sw - t, s1 - t)], b=0.03, r=0.02, n=1, back=False)
            m.box(x + t - 0.03, s0 + t - 0.03, -0.34, sw - 2 * t + 0.06, s1 - s0 - 2 * t + 0.06, 0.03, GLASS, b=0.004)
            for q in range(1, 4):
                m.cbox(x + sw * q / 4, s1 - 0.66, -0.32, 0.05, 0.56, 0.08, NAVY, b=0.015)
            m.box(x - 0.12, s0 - 0.18, -0.3, sw + 0.24, 0.2, 0.46, WHITE, b=0.05)
            m.slab(rect(x + 0.05, G0 + 0.1, x + sw - 0.05, s0 - 0.24), -0.02, 0.07, NAVY, b=0.03, r=0.03, n=2, back=False)
            m.slab(rect(x + 0.22, G0 + 0.2, x + sw - 0.22, s0 - 0.34), 0.0, 0.08, NAVY, b=0.03, r=0.03, n=2, back=False)
            awning(m, x - 0.1, G0 + 4.42, sw + 0.2, 0xf6f1e4, 0x3a8bee if i in (0, 3) else 0xf0684a)
    # ---------- The entrance ----------
    m.box(-3.3, 0, Z1 + 0.5, 6.6, 0.25, 1.95, WHITE, b=0.05)
    m.box(-3.0, 0.22, Z1 + 0.4, 6.0, 0.26, 1.45, WHITE, b=0.05)
    m.cbox(0, 0.47, Z1 + 0.95, 2.5, 0.03, 0.85, Tone(0x6b4a2c, "weave", 0.95), b=0.01)
    with m.at(0, 0, Z1):
        m.slab(rect(-1.85, G0 + 0.02, 1.85, G0 + 4.1), -0.55, 0.3, NAVY, holes=[rect(-1.6, G0 + 0.03, 1.6, G0 + 3.2), rect(-1.6, G0 + 3.36, 1.6, G0 + 3.9)], b=0.035, r=0.02, n=1, back=False)
        m.box(-1.65, G0 + 3.3, -0.42, 3.3, 0.65, 0.03, GLASS, b=0.004)
        for q in (-0.8, 0, 0.8):
            m.cbox(q, G0 + 3.33, -0.4, 0.05, 0.6, 0.08, NAVY, b=0.015)
    for sgn, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(sgn * 1.58, G0 + 0.05, Z1 - 0.42, flip=False):
            with m.into(nm):
                a, b = (0.02, 1.56) if sgn < 0 else (-1.56, -0.02)
                m.slab(rect(a, 0, b, 3.12), -0.08, 0.16, BLUE, holes=[rect(a + 0.24, 1.05, b - 0.24, 2.86)], b=0.03, r=0.02, n=2)
                m.box(a + 0.2, 1.0, -0.015, b - a - 0.4, 1.9, 0.03, GLASS, b=0.004)
                m.cbox((a + b) / 2, 1.02, 0, 0.05, 1.86, 0.1, BLUE, b=0.015)
                m.cbox((a + b) / 2, 1.92, 0, b - a - 0.44, 0.05, 0.1, BLUE, b=0.015)
                m.slab(rect(a + 0.24, 0.42, b - 0.24, 0.86), 0.05, 0.07, BLUE, b=0.035, r=0.03, n=2, back=False)
                m.box(a + 0.08, 0.06, 0.07, b - a - 0.16, 0.24, 0.025, BRASS, b=0.01)
                hx = b - 0.13 if sgn < 0 else a + 0.13
                m.rod([(hx, 1.15, 0.09), (hx, 1.15, 0.24), (hx, 1.18, 0.26), (hx, 1.92, 0.26), (hx, 1.95, 0.24), (hx, 1.95, 0.09)], 0.034, BRASS, seg=10)
                for hy in (1.15, 1.95):
                    with m.at(hx, hy, 0.075, rx=math.pi / 2):
                        m.cyl(0, 0, 0, 0.07, 0.03, BRASS, b=0.01, seg=14)
                for hy in (0.35, 1.5, 2.7):
                    m.cyl(0.0 * sgn, hy, 0.1, 0.04, 0.24, BRASS, b=0.01, seg=10)
                    m.ball(0, hy + 0.26, 0.1, 0.045, BRASS, seg=10, rings=6)
    for cx in (-2.72, 2.72):
        with m.at(cx, 0.24, Z1 + 1.75):
            m.box(-0.5, 0, -0.5, 1.0, 0.16, 1.0, WHITE, b=0.04)
            fl = lambda h, a: -0.022 * np.maximum(0, np.cos(a * 14)) ** 0.5 * ((h > 0.55) & (h < 4.05))
            m.lathe([(0.44, 0.14), (0.44, 0.26), (0.36, 0.32), (0.38, 0.42), (0.31, 0.48)], WHITE, r=0.04, seg=28)
            m.lathe(None, WHITE, smooth=[(0.3, 0.46), (0.3, 0.6), (0.298, 1.2), (0.29, 2.2), (0.275, 3.2), (0.26, 3.95), (0.26, 4.1)], seg=84, bump=fl)
            m.lathe([(0.29, 4.05), (0.31, 4.12), (0.29, 4.18), (0.3, 4.24), (0.44, 4.42), (0.44, 4.5)], WHITE, r=0.03, seg=28)
            m.box(-0.5, 4.48, -0.5, 1.0, 0.14, 1.0, WHITE, b=0.03)
    y = 4.86
    m.box(-3.4, y, Z1 - 0.05, 6.8, 0.14, 2.5, BRASS, b=0.035)
    m.box(-3.48, y + 0.13, Z1 - 0.05, 6.96, 0.42, 2.6, WHITE, b=0.06)
    m.box(-3.6, y + 0.54, Z1 - 0.05, 7.2, 0.13, 2.74, WHITE, b=0.04)
    for i in range(11):
        for j in range(3):
            m.stud(-3.0 + i * 0.6, y + 0.67, Z1 + 0.62 + j * 0.62, WHITE, r=0.2, h=0.12)
    m.cyl(0, y - 0.12, Z1 + 1.15, 0.24, 0.13, BRASS, b=0.03, seg=20)
    m.bulb(0, y - 0.2, Z1 + 1.15, 0.18, 150, sy=0.6)
    m.mark("lamp0", 0, y - 0.35, Z1 + 1.15)
    # ---------- The two floors above ----------
    n = 6
    ws = [X0 + 1.0 + i * ((W - 1.9) / n) + 0.32 for i in range(n)]
    ups = [[rect(x, G0 + 5 + f * FH + 0.95, x + 2.4, G0 + 5 + f * FH + 3.8) for x in ws] for f in range(2)]
    with m.at(0, 0, Z1):
        m.slab(rect(X0, G0 + 5, X1, TOP), -0.6, 0.6, BRICK, holes=ups[0] + ups[1], b=0.035, r=0.012, n=1, back=False)
    sup = [[rect(1.2 + i * 3.45, G0 + 5 + f * FH + 0.95, 3.5 + i * 3.45, G0 + 5 + f * FH + 3.8) for i in range(3)] for f in range(2)]
    for sgn in (1, -1):
        with m.at(X1 if sgn > 0 else X0, 0, Z1 if sgn > 0 else Z0, ry=math.pi / 2 * sgn):
            hs = sup[0] + sup[1] if sgn > 0 else [sup[0][1], sup[1][1]]
            m.slab(rect(0.05, G0 + 5, D - 0.05, TOP), -0.6, 0.6, BRICK, holes=hs, b=0.035, r=0.012, n=1, back=False)
            for h in hs:
                window(m, h[0][0], h[0][1], 2.3, 2.85)
                m.box(h[0][0] - 0.1, h[0][1] - 0.1, -0.75, 2.5, 3.05, 0.02, Tone(0x3a3f4a, "canvas", 0.9), b=0.004)
                curtain(m, h[0][0] + 0.08, h[0][1] + 0.05, 1.0, 2.75, -0.62, 0xe9dcc0)
    band(m, G0 + 4.92, [(0, 0), (0.12, 0.02), (0.2, 0.12), (0.2, 0.2), (0.34, 0.3), (0.34, 0.44), (0, 0.5)], WHITE)
    band(m, G0 + 5 + FH - 0.02, [(0, 0), (0.1, 0.03), (0.16, 0.12), (0.22, 0.16), (0.22, 0.28), (0, 0.32)], WHITE)
    for f in range(2):
        y = G0 + 5 + f * FH
        m.box(X0 + 0.6, y - 0.1, Z0 + 0.6, W - 1.2, 0.14, D - 1.2, FLOOR, b=0.01)
        m.box(X0 + 0.6, y + FH - 0.32, Z0 + 0.6, W - 1.2, 0.1, D - 1.2, CEIL, b=0.01)
        for i in range(3):
            room(m, X0 + 0.66 + i * (W - 1.32) / 3, X0 + 0.66 + (i + 1) * (W - 1.32) / 3, y + 0.04, i + f * 4 + (1 if f else 0), lit=not (f == 1 and i == 2))
        for i, x in enumerate(ws):
            with m.at(0, 0, Z1):
                window(m, x, y + 0.95, 2.4, 2.85)
            c = [0xf4e7cd, 0xd9705a, 0x7fa7cf, 0xf0d58a][(i // 2 + f) % 4]
            curtain(m, x + 0.05, y + 0.98, 0.95, 2.8, Z1 - 0.72, c)
            with m.at(2 * x + 2.4, 0, 0, flip=False):
                with m.at(0, 0, Z1 - 0.72, ry=math.pi):
                    curtain(m, x + 0.05, y + 0.98, 0.95, 2.8, 0, c)
    # Balconies on the first floor.
    for i in (0, 2, 3, 5):
        x = ws[i]
        y = G0 + 5 + 0.42
        m.box(x - 0.35, y, Z1 - 0.02, 3.1, 0.2, 1.12, WHITE, b=0.05)
        for bx in (x + 0.05, x + 2.1):
            with m.at(bx, 0, Z1, ry=math.pi / 2):
                pass
            p, _ = rounded([(0, 0), (0.75, 0.48), (0.75, 0.54), (0, 0.54)], 0.06, 2)
            with m.at(bx + 0.13, y - 0.54, Z1, ry=-math.pi / 2):
                m.slab([(0, 0), (0.78, 0.46), (0.78, 0.55), (0, 0.55)], 0, 0.24, WHITE, b=0.03, r=0.06, n=2)
        r0, r1, z = x - 0.24, x + 2.64, Z1 + 0.98
        for ry_ in (y + 0.3, y + 1.12):
            m.rod([(r0, ry_, Z1 + 0.02), (r0, ry_, z), (r1, ry_, z), (r1, ry_, Z1 + 0.02)], 0.032, IRON, seg=8)
        for q in range(12):
            bx = r0 + (r1 - r0) * q / 11
            m.rod([(bx, y + 0.18, z), (bx, y + 0.55, z), (bx + 0.05, y + 0.68, z), (bx, y + 0.8, z), (bx, y + 1.12, z)], 0.017, IRON, seg=6)
        for q in range(1, 4):
            for bx in (r0, r1):
                m.rod([(bx, y + 0.18, Z1 + q * 0.25), (bx, y + 1.12, Z1 + q * 0.25)], 0.017, IRON, seg=6)
        for bx in (r0, r1):
            m.cyl(bx, y + 0.18, z, 0.045, 1.02, IRON, b=0.01, seg=10)
            m.ball(bx, y + 1.25, z, 0.065, BRASS, seg=12, rings=8)
        m.box(x + 0.15, y + 0.2, z - 0.42, 2.1, 0.32, 0.36, Tone(0xc56a42, "plain", 0.85), b=0.04)
        for q in range(6):
            bush(m, x + 0.3 + q * 0.36, y + 0.62, z - 0.24, 0.24, GREEN, 46, 0.14, [FLOWERS[(i + q) % 5]], 3)
    # Corner stones up the front.
    for i in range(11):
        w = 0.98 if i % 2 else 0.66
        y = G0 + 5.42 + i * 0.77
        if abs(y - (G0 + 5 + FH)) < 0.42 and False:
            continue
        for sx in (-1, 1):
            x = X0 - 0.07 if sx < 0 else X1 + 0.07 - w
            m.box(x, y, Z1 - (0.66 if i % 2 else 0.98) + 0.07, w, 0.7, (0.66 if i % 2 else 0.98), WHITE, b=0.05)
    # Two banners between the middle windows, on brass rods.
    for sx in (-3.42, 3.42):
        y1 = G0 + 5 + 2 * FH - 0.75
        m.rod([(sx - 0.46, y1, Z1 + 0.42), (sx + 0.46, y1, Z1 + 0.42)], 0.035, BRASS, seg=8)
        m.rod([(sx, y1, Z1), (sx, y1, Z1 + 0.42)], 0.03, BRASS, seg=8)
        for e in (-0.47, 0.47):
            m.ball(sx + e, y1, Z1 + 0.42, 0.055, BRASS, seg=10, rings=6)
        def cloth(u, v, sx=sx, y1=y1):
            tail = 0.3 * np.abs(2 * u - 1) * (1 - v)
            return np.stack([sx - 0.38 + 0.76 * u, y1 - 2.9 * (1 - v) - tail, Z1 + 0.42 + 0.05 * np.sin(u * 6 + v * 4) * (1 - v)], -1)
        m.sheet(cloth, 10, 14, Tone(0x2f7fe6, "canvas", 0.85), double=0.015)
        with m.at(sx, y1 - 1.25, Z1 + 0.47, rz=math.pi / 4):
            m.slab(rect(-0.17, -0.17, 0.17, 0.17), 0, 0.03, Tone(0xf6c445, "canvas", 0.7), b=0.008, r=0.01, n=1, back=False)
    # ---------- The top ----------
    band(m, TOP - 0.12, [(0, 0), (0.14, 0.03), (0.2, 0.14), (0.32, 0.2), (0.32, 0.3), (0.55, 0.52), (0.66, 0.56), (0.66, 0.72), (0, 0.78)], WHITE, r=0.03)
    for i in range(30):
        m.cbox(X0 + 0.35 + i * (W - 0.7) / 29, TOP - 0.18, Z1 + 0.16, 0.3, 0.26, 0.34, WHITE, b=0.035)
    for i in range(16):
        m.cbox(X1 + 0.16, TOP - 0.18, Z1 - 0.35 - i * (D - 0.7) / 15, 0.34, 0.26, 0.3, WHITE, b=0.035)
    ty = TOP + 0.62
    m.box(X0, TOP, Z0, W, 0.5, D, Tone(0x8b8f96, "gravel", 0.95), b=0.03)
    # The balustrade: turned posts between piers, and a rail with studs.
    piers = [X0 + 0.1, X0 + 3.1, -4.6, 4.6, X1 - 3.1, X1 - 0.1]
    for px in piers:
        m.cbox(px, ty, Z1 + 0.12, 0.6, 1.05, 0.6, WHITE, b=0.05)
        m.cbox(px, ty + 1.05, Z1 + 0.12, 0.76, 0.16, 0.76, WHITE, b=0.05)
    turn = [(0.13, 0), (0.13, 0.08), (0.08, 0.13), (0.15, 0.3), (0.13, 0.42), (0.06, 0.6), (0.09, 0.66), (0.09, 0.72)]
    for a, b in ((piers[0], piers[1]), (piers[1], piers[2]), (piers[3], piers[4]), (piers[4], piers[5])):
        k = int(round((b - a - 0.6) / 0.36))
        for i in range(k):
            with m.at(a + 0.3 + (b - a - 0.6) * (i + 0.5) / k, ty, Z1 + 0.12):
                m.lathe(turn, WHITE, r=0.03, n=2, seg=12)
        m.box(a + 0.28, ty + 0.72, Z1 - 0.1, b - a - 0.56, 0.2, 0.44, WHITE, b=0.05)
        for i in range(int((b - a - 0.8) / 0.5)):
            m.stud(a + 0.65 + i * 0.5, ty + 0.92, Z1 + 0.12, WHITE, r=0.15, h=0.1, seg=14)
    m.box(X1 - 0.35, ty - 0.1, Z0 - 0.1, 0.5, 1.0, D, WHITE, b=0.05)
    m.box(X0 - 0.15, ty - 0.1, Z0 - 0.1, 0.5, 1.0, D, WHITE, b=0.05)
    m.box(X0 - 0.15, ty - 0.1, Z0 - 0.1, W + 0.3, 1.0, 0.5, WHITE, b=0.05)
    for px in (piers[0], piers[-1]):
        with m.at(px, ty + 1.2, Z1 + 0.12):
            m.lathe([(0.22, 0), (0.22, 0.06), (0.1, 0.12), (0.12, 0.2), (0.3, 0.36), (0.34, 0.5), (0.4, 0.56), (0.4, 0.62), (0.3, 0.62), (0.28, 0.55), (0, 0.52)], WHITE, r=0.025, seg=24)
        bush(m, px, ty + 1.95, Z1 + 0.12, 0.42, GREEN, 170, 0.17, [0xf2587a, 0xffffff], 7)
    # The middle: a raised front with the sign and a pediment over it.
    m.box(-4.3, ty, Z1 - 0.45, 8.6, 2.5, 0.85, BRICK, b=0.04)
    for sx in (-4.3, 3.75):
        m.box(sx, ty, Z1 - 0.5, 0.55, 2.5, 1.02, WHITE, b=0.05)
    m.box(-4.55, ty + 2.45, Z1 - 0.55, 9.1, 0.2, 1.2, WHITE, b=0.05)
    m.slab([(-4.6, 0), (4.6, 0), (4.6, 0.12), (0, 1.35), (-4.6, 0.12)], Z1 - 0.5, 1.1, WHITE, b=0.05, r=0.03, n=1) if False else None
    with m.at(0, ty + 2.64, 0):
        m.slab([(-4.35, 0), (4.35, 0), (0, 1.12)], Z1 - 0.4, 0.86, BRICK, b=0.02, r=0.02, n=1)
        for sgn in (-1, 1):
            L = math.hypot(4.75, 1.24)
            with m.at(sgn * -4.75 / 2, 0.68, 0, rz=sgn * math.atan2(1.24, 4.75)):
                m.box(-L / 2 - (0.0 if sgn > 0 else 0.02), -0.1, Z1 - 0.55, L, 0.22, 1.2, WHITE, b=0.045)
        with m.at(0, 0.48, Z1 + 0.44, rx=math.pi / 2):
            m.cyl(0, 0, 0, 0.36, 0.07, WHITE, b=0.03, seg=28)
            m.cyl(0, 0.05, 0, 0.27, 0.05, BRASS, b=0.02, seg=28)
    sg = dict(x=0.0, y=ty + 0.42, z=Z1 + 0.5, w=7.2, h=1.62)
    m.slab(rect(-3.72, sg["y"] - 0.12, 3.72, sg["y"] + 1.74), Z1 + 0.38, 0.16, BRASS, b=0.04, r=0.08, n=3, back=False)
    m.slab(rect(-3.6, sg["y"], 3.6, sg["y"] + 1.62), Z1 + 0.44, 0.13, NAVY, b=0.03, r=0.05, n=3, back=False)
    with m.into("letters"):
        letters(m, "STORE", 0, sg["y"] + 0.81, Z1 + 0.565, 1.3, Tone(0xfff6df, "plain", 0.4, g=0.12), depth=0.1, bevel=0.018, spread=1.12)
    m.mark("sign", 0, sg["y"], Z1 + 0.58, w=7.2, h=1.62)
    for lx in (-2.4, 0, 2.4):
        sign_lamp(m, lx, ty + 2.3, Z1 + 0.42)
    # On the roof: a stair house, a water tank, machines, a skylight, pipes, an aerial.
    ry = TOP + 0.5
    with m.at(X1 - 5.9, ry, Z0 + 2.7):
        m.cbox(0, 0, 0, 3.4, 2.6, 3.0, BRICK, b=0.04)
        m.cbox(0, 2.55, 0, 3.9, 0.2, 3.5, WHITE, b=0.05)
        for i in range(5):
            for j in range(4):
                m.stud(-1.45 + i * 0.72, 2.75, -1.1 + j * 0.72, WHITE, r=0.21, h=0.12)
        m.slab(rect(-0.65, 0, 0.65, 2.1), 1.46, 0.12, WHITE, holes=[rect(-0.52, 0.02, 0.52, 1.98)], b=0.025, r=0.01, n=1)
        m.box(-0.52, 0.02, 1.42, 1.04, 1.96, 0.1, BLUE, b=0.02)
        m.ball(0.36, 1.0, 1.58, 0.05, BRASS)
    with m.at(X1 - 2.3, ry, Z0 + 2.4):
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            m.rod([(a * 0.85, 0, b * 0.85), (a * 0.72, 1.5, b * 0.72)], 0.07, IRON, seg=8)
        for k in range(4):
            a = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            p, q = a[k], a[(k + 1) % 4]
            m.rod([(p[0] * 0.84, 0.15, p[1] * 0.84), (q[0] * 0.73, 1.4, q[1] * 0.73)], 0.03, IRON, seg=6)
        m.cyl(0, 1.45, 0, 1.12, 0.12, IRON, b=0.03, seg=28)
        for k in range(22):
            a = k / 22 * TAU
            with m.at(math.cos(a) * 1.0, 1.56, math.sin(a) * 1.0, ry=-a + math.pi / 2):
                m.box(-0.14, 0, -0.05, 0.27, 1.75, 0.1, Tone([0xa8703f, 0x9a6438, 0xb47b49][k % 3], "wood", 0.7, turn=False), b=0.025)
        for hy in (1.72, 2.4, 3.05):
            m.torus(0, hy, 0, 1.07, 0.035, STEEL, seg=36, tube=8)
        m.lathe([(1.2, 3.26), (1.22, 3.3), (0.12, 4.1), (0, 4.12)], ZINC, r=0.02, seg=28)
        m.ball(0, 4.15, 0, 0.1, BRASS)
        m.rod([(1.0, 1.7, 0), (1.35, 1.6, 0), (1.4, 0.1, 0)], 0.06, STEEL, seg=8)
    for (ax, az) in ((X0 + 6.6, Z0 + 2.4), (X0 + 9.4, Z0 + 2.2)):
        with m.at(ax, ry, az):
            for fx in (-0.8, 0.8):
                m.cbox(fx, 0, 0, 0.16, 0.18, 1.5, IRON, b=0.03)
            m.cbox(0, 0.17, 0, 2.1, 1.15, 1.7, Tone(0xdfe2e2, "plain", 0.5, 0.2), b=0.06)
            with m.at(0, 1.32, 0):
                m.lathe([(0.66, 0), (0.66, 0.1), (0.6, 0.12), (0.58, 0.02)], IRON, r=0.02, seg=32)
                m.cyl(0, 0.0, 0, 0.12, 0.1, IRON, seg=14)
                for k in range(5):
                    with m.at(0, 0.05, 0, ry=k * TAU / 5, rx=0.35):
                        m.box(0.1, -0.01, -0.12, 0.44, 0.02, 0.24, STEEL, b=0.008)
                for rr in (0.2, 0.34, 0.48, 0.62):
                    m.torus(0, 0.13, 0, rr, 0.012, IRON, seg=30, tube=6)
                for k in range(8):
                    m.rod([(0, 0.13, 0), (0.62 * math.cos(k * TAU / 8), 0.13, 0.62 * math.sin(k * TAU / 8))], 0.012, IRON, seg=5)
            for k in range(8):
                m.box(-0.9, 0.32 + k * 0.11, 0.83, 1.8, 0.05, 0.05, STEEL, b=0.015)
    with m.at(X0 + 3.2, ry, Z0 + 7.3):
        m.cbox(0, 0, 0, 4.0, 0.4, 2.2, WHITE, b=0.05)
        for sgn in (-1, 1):
            with m.at(0, 0.36, sgn * 0.55, rx=sgn * 0.42):
                for q in range(5):
                    m.cbox(-1.8 + q * 0.9, 0.0, 0, 0.08, 0.09, 1.25, IRON, b=0.02)
                m.cbox(0, 0.03, 0, 3.7, 0.03, 1.2, GLASS, b=0.004)
        m.rod([(-1.85, 0.66, 0), (1.85, 0.66, 0)], 0.05, IRON, seg=8)
        m.cbox(0, 0.2, 0, 3.6, 0.06, 1.8, Tone(0xffd9a0, "plain", 0.8, g=0.1), b=0.01)
    m.rod(spline([(X0 + 5.4, ry + 0.4, Z0 + 2.4), (X0 + 4.4, ry + 0.4, Z0 + 2.4), (X0 + 3.9, ry + 0.25, Z0 + 2.5), (X0 + 3.8, ry - 0.05, Z0 + 2.6)], 5), 0.1, STEEL, seg=10)
    with m.at(X0 + 1.7, ry, Z0 + 2.2):
        m.cbox(0, 0, 0, 1.5, 2.4, 1.1, BRICK, b=0.04)
        m.cbox(0, 2.36, 0, 1.8, 0.2, 1.4, WHITE, b=0.05)
        for q in (-0.36, 0.36):
            with m.at(q, 2.54, 0):
                m.lathe([(0.22, 0), (0.19, 0.55), (0.24, 0.6), (0.24, 0.7), (0.17, 0.7), (0.15, 0.1), (0, 0.1)], Tone(0xc56a42, "plain", 0.85), r=0.025, seg=18)
    # A flag on a pole.
    fx, fz = -3.3, Z0 + 5.4
    m.cyl(fx, ry, fz, 0.16, 0.3, IRON, b=0.03, seg=14)
    m.cyl(fx, ry + 0.2, fz, 0.06, 5.8, WHITE, top=0.045, b=0.01, seg=12)
    m.ball(fx, ry + 6.05, fz, 0.11, BRASS)
    for k, c in enumerate((0x2f7fe6, 0xfdf9ee)):
        def flag(u, v, k=k):
            return np.stack([fx + 0.06 + 2.7 * u, ry + 4.3 + k * 0.82 + 0.82 * v - 0.12 * u, fz + 0.24 * np.sin(u * 7) * u ** 0.6], -1)
        m.sheet(flag, 26, 4, Tone(c, "canvas", 0.85), double=0.012)
    # The rainwater pipe down the right side, with brackets and a hopper.
    px, pz = X1 + 0.2, Z0 + 0.7
    m.cbox(px + 0.02, TOP - 0.85, pz, 0.4, 0.42, 0.42, ZINC, b=0.05)
    m.rod([(px, 0.75, pz), (px, TOP - 0.6, pz)], 0.1, ZINC, seg=12)
    m.rod(spline([(px, 0.78, pz), (px, 0.62, pz), (px + 0.1, 0.5, pz), (px + 0.3, 0.42, pz)], 4), 0.1, ZINC, seg=12)
    for q in range(5):
        m.cyl(px, 1.5 + q * 2.7, pz, 0.135, 0.12, ZINC, b=0.03, seg=14)
        m.cbox(px - 0.13, 1.5 + q * 2.7, pz, 0.2, 0.12, 0.3, IRON, b=0.02)
    # By the door: two wall lamps, clipped trees in pots, planters under the windows.
    for sx in (-2.18, 2.18):
        with m.at(sx, G0 + 2.9, Z1 + 0.0):
            m.slab(rect(-0.1, -0.22, 0.1, 0.22), 0, 0.05, IRON, b=0.015, r=0.06, n=3, back=False)
            m.rod(spline([(0, 0.05, 0.03), (0, 0.16, 0.2), (0, 0.12, 0.36), (0, 0.0, 0.36)], 5), 0.024, IRON, seg=8)
            m.cyl(0, -0.06, 0.36, 0.13, 0.06, IRON, top=0.05, b=0.015, seg=6)
            m.cyl(0, -0.42, 0.36, 0.09, 0.36, Tone(0xffdca8, "plain", 0.3, g=0.7), top=0.12, b=0.01, seg=6)
            m.cyl(0, -0.47, 0.36, 0.07, 0.06, IRON, b=0.015, seg=6)
            m.light(0, -0.25, 0.36, 42, 0.16)
        m.mark(f"wall{1 if sx > 0 else 0}", sx, G0 + 2.68, Z1 + 0.42)
    for sx in (-4.05, 4.05):
        with m.at(sx, 0, Z1 + 2.15):
            m.lathe([(0.4, 0), (0.44, 0.06), (0.52, 0.72), (0.6, 0.76), (0.6, 0.92), (0.5, 0.92), (0.47, 0.8), (0, 0.78)], NAVY, r=0.03, seg=28)
            m.cyl(0, 0.76, 0, 0.46, 0.05, Tone(0x4a3322, "gravel", 1.0), b=0.02, seg=20)
            m.rod([(0, 0.7, 0), (0.03, 1.6, 0.02), (0, 2.0, 0)], 0.06, DARKWOOD, seg=8)
            clump(m, (0, 1.6, 0), 0.62, 1000, 0.14, DEEP, sy=0.95, inner=0.88, under=1.1, core=0.86)
            clump(m, (0, 2.78, 0), 0.45, 560, 0.13, DEEP, sy=0.95, inner=0.88, under=1.1, core=0.86)
    for x in (X0 + 0.7, X1 - 4.3):
        m.box(x, 0, Z1 + 0.62, 3.6, 0.6, 0.75, NAVY, b=0.05)
        m.box(x - 0.06, 0.55, Z1 + 0.56, 3.72, 0.12, 0.87, WHITE, b=0.035)
        for q in range(9):
            bush(m, x + 0.28 + q * 0.38, 0.86, Z1 + 1.0, 0.3, GREEN, 90, 0.14, [FLOWERS[(q * 2) % 5], FLOWERS[(q + 1) % 5]], 5)
    m.mark("door", 0, 0, Z1 + 2.8)
    m.mark("roof", 3.4, ry, Z0 + 4)
