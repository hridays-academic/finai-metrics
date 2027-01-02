"""Phase 30: the modelling kit. Runs inside Blender, in the background.

Everything is written in the game's own space (y up, one unit is about 60 cm)
and turned to Blender's when the objects are made. A model is a set of named
nodes (so a wheel can turn); each node has up to four skins:

  solid   everything ordinary
  coat    car paint: a clear layer over the colour
  glass   see-through
  leaf    leaves: thin, lit from behind as well

Every corner carries its colour (Col), and _MAT: which pixel picture it wears,
roughness, metal and glow. Pixel pictures are laid on at 32 pixels a unit from
the object's own measurements, so no pixel is ever stretched.
"""
import math
import os
import sys

import bpy
import mathutils
import mathutils.kdtree
import numpy as np
import openvdb

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sheet import LAYERS  # noqa: E402

PX = 32.0 / 64.0  # one picture (64 pixels) covers two units
TAU = math.pi * 2


def lin(c):
    """0xRRGGBB to linear light."""
    s = np.array([(c >> 16) & 255, (c >> 8) & 255, c & 255], float) / 255
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


class Tone:
    def __init__(s, c, layer="plain", r=0.6, m=0.0, g=0.0, skin="solid", turn=False):
        s.c, s.layer, s.r, s.m, s.g, s.skin, s.turn = c, layer, r, m, g, skin, turn
        s.rgb = lin(c)

    def but(s, **k):
        d = dict(c=s.c, layer=s.layer, r=s.r, m=s.m, g=s.g, skin=s.skin, turn=s.turn)
        d.update(k)
        return Tone(**d)

    @property
    def mat(s):
        # (Four more are not pictures at all: the shader works them out. See lux.ts, ROOMS.)
        i = LAYERS.index(s.layer) if s.layer in LAYERS else {"room": 60, "shop": 61, "facade": 62, "curtain": 63}[s.layer]
        return np.array([(i + 0.5) / 64, s.r, s.m, s.g])


# ---------- Paths with rounded corners ----------

def rounded(pts, r=0.05, n=3, closed=True):
    """A 2D path with every corner turned into an arc. Returns points and outward normals (for anticlockwise paths)."""
    pts = [np.asarray(p, float) for p in pts]
    rs = r if isinstance(r, (list, tuple)) else [r] * len(pts)
    P, N = [], []
    m = len(pts)
    left = lambda d: np.array([d[1], -d[0]])
    for i in range(m):
        p = pts[i]
        if not closed and i in (0, m - 1):
            d = pts[1] - pts[0] if i == 0 else pts[-1] - pts[-2]
            P.append(p)
            N.append(left(d / np.linalg.norm(d)))
            continue
        a, b = pts[i - 1], pts[(i + 1) % m]
        da, db = p - a, b - p
        la, lb = np.linalg.norm(da), np.linalg.norm(db)
        da, db = da / la, db / lb
        cr = da[0] * db[1] - da[1] * db[0]
        dot = float(np.clip(da @ db, -1, 1))
        th = math.acos(dot)
        if th < 0.02:
            P.append(p)
            N.append(left(da))
            continue
        t = min(rs[i] * math.tan(th / 2), la * 0.49, lb * 0.49)
        rad = t / math.tan(th / 2)
        s = 1 if cr > 0 else -1
        c = p - da * t - left(da) * rad * s
        k = max(1, int(round(n * th / (math.pi / 2)))) if n > 1 else 1
        for j in range(k + 1):
            f = th * j / k * s
            na = left(da)
            q = np.array([na[0] * math.cos(f) - na[1] * math.sin(f), na[0] * math.sin(f) + na[1] * math.cos(f)])
            P.append(c + q * rad * s)
            N.append(q)
    return np.array(P), np.array(N)


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def ngon(cx, cy, r, n, a0=0.0):
    return [(cx + r * math.cos(a0 + TAU * i / n), cy + r * math.sin(a0 + TAU * i / n)) for i in range(n)]


def spline(pts, n=8, closed=False):
    """A smooth curve through points (Catmull-Rom)."""
    p = np.asarray(pts, float)
    out = []
    m = len(p)
    for i in range(m if closed else m - 1):
        a, b, c, d = (p[(i + k) % m] if closed else p[min(max(i + k, 0), m - 1)] for k in (-1, 0, 1, 2))
        for j in range(n):
            t = j / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return np.array(out)


# ---------- The model ----------

class Model:
    def __init__(s, seed=1):
        s.nodes = {"body": []}
        s.pivots = {"body": np.zeros(3)}
        s.parents = {}
        s.node = "body"
        s.M = [np.eye(4)]
        s.apart = np.random.default_rng(99)
        s.bind = None  # the bones the next parts follow (people.py)
        s.bones = {}
        s.lights = []  # bulbs: where, how strong, how big
        s.marks = {}  # named places: a door, a lamp, the sign
        s.rng = np.random.default_rng(seed)

    # Where things go.
    def at(s, x=0, y=0, z=0, ry=0, rx=0, rz=0, k=1.0, flip=False):
        c = lambda a: (math.cos(a), math.sin(a))
        cy, sy = c(ry)
        cx, sx = c(rx)
        cz, sz = c(rz)
        R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
        A = np.eye(4)
        A[:3, :3] = R * k
        if flip:
            A[:3, 2] *= -1
        A[:3, 3] = (x, y, z)
        return _At(s, A)

    def into(s, name, pivot=(0, 0, 0), parent=None):
        """Parts made inside belong to a node of their own that can turn about its pivot."""
        return _Into(s, name, np.asarray(pivot, float), parent)

    def mark(s, name, *p, **extra):
        s.marks[name] = ((s.M[-1] @ np.array([*p, 1.0]))[:3], extra)

    def add(s, P, N, UV, F, tone, C=None, Mt=None):
        A = s.M[-1]
        P = np.asarray(P, float) @ A[:3, :3].T + A[:3, 3]
        # Parts that touch stay apart by a hair, so joining corners for the light map never mixes their colours.
        P = P + s.apart.normal(size=3) * 1e-4
        N = np.asarray(N, float) @ A[:3, :3].T
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        F = np.asarray(F, int)
        if np.linalg.det(A[:3, :3]) < 0:
            F = F[:, ::-1]
        n = len(P)
        col = np.ones((n, 4))
        col[:, :3] = tone.rgb if C is None else C
        mat = np.tile(tone.mat, (n, 1)) if Mt is None else Mt
        UV = np.asarray(UV, float)
        if tone.turn:
            UV = UV[:, ::-1]
        s.nodes[s.node].append(dict(P=P, N=N, UV=UV, F=F, C=col, M=mat, skin=tone.skin, B=s._weights(P) if s.bind else np.zeros((n, 4))))

    def _weights(s, P):
        """Each corner follows its two nearest bones, blended where they meet (or as the part itself says)."""
        if callable(s.bind):
            return s.bind(P)
        names = list(s.bones)
        D = []
        for b in s.bind:
            a, e, r = s.bones[b]
            a, e = np.asarray(a, float), np.asarray(e, float)
            d = e - a
            t = np.clip(((P - a) @ d) / max(d @ d, 1e-9), 0, 1)
            D.append(np.linalg.norm(P - a - t[:, None] * d, axis=1) / r + 0.02)
        D = np.array(D).T
        W = D ** -5.0
        o = np.argsort(-W, axis=1)
        idx = np.array([names.index(b) for b in s.bind])
        i0 = o[:, 0]
        i1 = o[:, 1] if len(s.bind) > 1 else i0
        r = np.arange(len(P))
        w1 = np.where(i0 == i1, 0, W[r, i1] / (W[r, i0] + W[r, i1]))
        return np.stack([(idx[i0] + 0.5) / 32, (idx[i1] + 0.5) / 32, w1, 0 * w1], 1)

    # ---------- Solids ----------

    def box(s, x, y, z, w, h, d, tone, b=0.045, n=1, cut=0.0, skip="", rows=()):
        """A box with rounded edges (n=0: sharp ones). `cut` adds lines across big faces, `rows` at given heights; skip leaves out faces: x X y Y z Z."""
        size = np.array([w, h, d], float)
        o = np.array([x, y, z], float)
        b = max(min(b, size.min() * 0.49), 1e-4)
        t = [b * (1 - math.tan(math.pi / 4 * (1 - i / (n + 0.0)))) if n > 1 else b * i for i in range(n + 1)] if n else [0.0]
        lines = []
        for k_, L in enumerate(size):
            mid = [v - y for v in rows if b * 1.2 < v - y < L - b * 1.2] if k_ == 1 else []
            if not mid and cut and L - 2 * b > cut * 1.5:
                q = int(round((L - 2 * b) / cut))
                mid = [b + (L - 2 * b) * i / q for i in range(1, q)]
            lines.append(np.array(t + mid + [L - v for v in reversed(t)]))
        Ps, Ns, Us, Fs, base = [], [], [], [], 0
        for ax in range(3):
            for side in (0, 1):
                if "xyz"[ax] in skip and not side or "XYZ"[ax] in skip and side:
                    continue
                u, v = [(2, 1), (0, 2), (0, 1)][ax]
                gu, gv = np.meshgrid(lines[u], lines[v], indexing="ij")
                p = np.zeros(gu.shape + (3,))
                p[..., u], p[..., v], p[..., ax] = gu, gv, side * size[ax]
                inner = np.clip(p, b, size - b)
                nn = p - inner
                if n:
                    nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
                    q = inner + nn * b + o
                else:
                    nn = np.zeros_like(p)
                    nn[..., ax] = side * 2 - 1
                    q = p + o
                a, c = gu.shape
                idx = np.arange(a * c).reshape(a, c) + base
                f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
                flipit = (ax == 0) == bool(side) if ax != 2 else not side
                if ax == 1:
                    flipit = bool(side)
                if flipit:
                    f = f[:, ::-1]
                Ps.append(q.reshape(-1, 3))
                Ns.append(nn.reshape(-1, 3))
                Us.append(np.stack([q[..., u], q[..., v]], -1).reshape(-1, 2) * PX)
                Fs.append(np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]))
                base += a * c
        s.add(np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Fs), tone)

    def cbox(s, cx, y, cz, w, h, d, tone, **k):
        s.box(cx - w / 2, y, cz - d / 2, w, h, d, tone, **k)

    def lathe(s, prof, tone, r=0.04, n=2, seg=24, smooth=None, a0=0.0, a1=TAU, bump=None, lining=False):
        """Turned on a lathe: prof is (radius, height) from the bottom up the outside. Corners are rounded by r."""
        if smooth is None:
            # A button or a cap written from its middle down to its rim is the same solid: turned round, so it faces outwards.
            # (A lining is the inside of something: it stays as it is.)
            if not lining and prof[0][0] < 0.4 * max(p[0] for p in prof) and prof[0][1] > prof[-1][1] - 1e-9 and prof[0][1] > min(p[1] for p in prof) + 1e-6:
                prof = prof[::-1]
            P2, N2 = rounded(prof, r, n, closed=False)
        else:
            P2 = np.asarray(smooth, float)
            d = np.gradient(P2, axis=0)
            d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
            N2 = np.stack([d[:, 1], -d[:, 0]], 1)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P2, axis=0), axis=1))])
        a = np.linspace(a0, a1, seg + 1)
        rr = max(P2[:, 0].max(), 0.02)
        k = TAU * rr * PX * (a1 - a0) / TAU
        if abs(a1 - a0 - TAU) < 1e-6 and k > 0.4:
            k = max(1, round(k))  # the picture meets itself round the back
        ca, sa = np.cos(a), np.sin(a)
        R = P2[:, 0][:, None] * np.ones_like(a)[None]
        if bump is not None:
            R = R + bump(P2[:, 1][:, None], a[None]) * (R > 1e-4)
        P = np.stack([R * ca, np.repeat(P2[:, 1][:, None], len(a), 1), R * sa], -1)
        N = np.stack([N2[:, 0][:, None] * ca, np.repeat(N2[:, 1][:, None], len(a), 1), N2[:, 0][:, None] * sa], -1)
        UV = np.stack([np.repeat((a - a0)[None] / (a1 - a0) * k, len(L), 0), np.repeat(L[:, None] * PX, len(a), 1)], -1)
        m, q = len(P2), len(a)
        idx = np.arange(m * q).reshape(m, q)
        f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
        F = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        P, N = P.reshape(-1, 3), N.reshape(-1, 3)
        if bump is not None:
            N = _smooth_normals(P, F, N)
        F = _drop(P, F)
        s.add(P, N, UV.reshape(-1, 2), F, tone)

    def cyl(s, cx, y, cz, r, h, tone, top=None, b=0.04, seg=20, n=2, open_=""):
        top = r if top is None else top
        prof = [(0, 0), (r, 0), (top, h), (0, h)]
        if "b" in open_:
            prof = prof[1:]
        if "t" in open_:
            prof = prof[:-1]
        with s.at(cx, y, cz):
            s.lathe(prof, tone, r=min(b, h * 0.45, max(r, top) * 0.45), n=n, seg=seg)

    def ball(s, cx, cy, cz, r, tone, sy=1.0, sz=1.0, sx=1.0, seg=20, rings=12):
        t = np.linspace(-math.pi / 2, math.pi / 2, rings + 1)
        a = np.linspace(0, TAU, seg + 1)
        n = np.stack([np.cos(t)[:, None] * np.cos(a), np.sin(t)[:, None] * np.ones_like(a), np.cos(t)[:, None] * np.sin(a)], -1)
        k = np.array([sx, sy, sz])
        P = n * r * k + (cx, cy, cz)
        N = n / k
        UV = np.stack([np.repeat(a[None] * r * PX, len(t), 0), np.repeat(t[:, None] * r * PX, len(a), 1)], -1)
        idx = np.arange(len(t) * len(a)).reshape(len(t), len(a))
        f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
        P, N = P.reshape(-1, 3), N.reshape(-1, 3)
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        s.add(P, N, UV.reshape(-1, 2), _drop(P, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])), tone)

    def bulb(s, x, y, z, r, power, tone=None, **k):
        """A bulb that really lights the night bake."""
        s.ball(x, y, z, r, tone or Tone(0xffd9a0, "plain", 0.4, g=1.0), **{"seg": 16, "rings": 10, **k})
        s.light(x, y, z, power, r * max(k.get("sy", 1), 1) * 1.15)

    def light(s, x, y, z, power, r=0.1, hue=(1.0, 0.66, 0.34)):
        s.lights.append(((s.M[-1] @ np.array([x, y, z, 1.0]))[:3], power, r, hue))

    def torus(s, cx, cy, cz, R, r, tone, seg=32, tube=10, sq=1.0):
        """A ring lying flat (its hole looks up)."""
        a = np.linspace(0, TAU, tube + 1)
        prof = np.stack([R + np.cos(a) * r, np.sin(a) * r * sq], -1)[::1]
        with s.at(cx, cy, cz):
            s.lathe(None, tone, smooth=prof, seg=seg)

    def slab(s, outline, z0, depth, tone, holes=(), b=0.04, r=0.05, n=3, bn=2, back=True, cut=0.0, hr=None):
        """A flat shape (x, y) with thickness along z, every edge rounded: walls with openings, brackets, plates."""
        # (An outline listed clockwise would have its edges facing in.)
        area = lambda pts: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, [*pts[1:], pts[0]]))
        if area(list(outline)) < 0:
            outline, r = list(outline)[::-1], r[::-1] if isinstance(r, (list, tuple)) else r
        holes = [list(h) if area(list(h)) > 0 else list(h)[::-1] for h in holes]
        if cut:
            outline, holes = _dots(outline, cut), [_dots(h, cut) for h in holes]
        loops = [rounded(outline, r, n)]
        for h in holes:
            p, q = rounded(h, r if hr is None else hr, n)
            loops.append((p[::-1], -q[::-1]))
        # On the holes the rounding opens outward into the wall.
        rings = [(0.0, b)] if b <= 0 else [(b * (1 - math.sin(j / bn * math.pi / 2)), b * (1 - math.cos(j / bn * math.pi / 2))) for j in range(bn + 1)]
        Ps, Ns, Us, Fs, base = [], [], [], [], 0
        fronts = []
        for li, (p, q) in enumerate(loops):
            m = len(p)
            L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([p, p[:1]]), axis=0), axis=1))])
            lay = []
            for j, (ins, dz) in enumerate(rings):  # front cap edge outwards to the side
                e = math.sin(j / max(bn, 1) * math.pi / 2)
                nz = math.cos(j / max(bn, 1) * math.pi / 2)
                lay.append((p - q * ins, z0 + depth - (b - b * nz), q * e, nz))
            # (rings above: inset shrinks as the edge turns from the face to the side)
            lay2 = [(pp, z0 + (z0 + depth - z), qq, -nz) for pp, z, qq, nz in reversed(lay)] if back else [(p, z0, q, 0.0)]
            allr = lay + lay2
            # Straight runs keep flat normals: every point is doubled where the direction turns sharply.
            for (pp, z, qq, nz) in allr:
                Ps.append(np.column_stack([np.vstack([pp, pp[:1]]), np.full(m + 1, z)]))
                Ns.append(np.column_stack([np.vstack([qq, qq[:1]]), np.full(m + 1, nz)]))
            d = np.concatenate([[0], np.cumsum([math.dist((0, allr[i][1]), (0, allr[i + 1][1])) or 0.01 for i in range(len(allr) - 1)])])
            nrm = np.vstack([q, q[:1]])
            horiz = np.abs(nrm[:, 1]) > np.abs(nrm[:, 0])
            for i in range(len(allr)):
                z = allr[i][1]
                along = np.where(horiz, np.vstack([p, p[:1]])[:, 0], z)
                up = np.where(horiz, z, np.vstack([p, p[:1]])[:, 1])
                Us.append(np.column_stack([along, up]) * PX)
            k = len(allr)
            idx = np.arange(k * (m + 1)).reshape(k, m + 1) + base
            f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
            Fs.append(np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]))
            base += k * (m + 1)
            fronts.append((lay[0][0], z0 + depth, z0))
        polys = [[mathutils.Vector((*v, 0)) for v in fr[0]] for fr in fronts]
        tri = np.array(mathutils.geometry.tessellate_polygon(polys), int)
        flat = np.concatenate([fr[0] for fr in fronts])
        a, bb, c = flat[tri[:, 0]], flat[tri[:, 1]], flat[tri[:, 2]]
        area = (bb[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (bb[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
        tri[area < 0] = tri[area < 0][:, ::-1]
        if cut:
            flat, tri = _split(flat, tri, cut)
        for z, nz in ((z0 + depth, 1.0), (z0, -1.0))[: 2 if back else 1]:
            Ps.append(np.column_stack([flat, np.full(len(flat), z)]))
            Ns.append(np.tile([0, 0, nz], (len(flat), 1)))
            Us.append(flat * PX)
            Fs.append((tri if nz > 0 else tri[:, ::-1]) + base)
            base += len(flat)
        P, N, U, F = np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Fs)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        s.add(P, N, U, _face_out(P, N, _drop(P, F)), tone)

    def sweep(s, path, section, tone, closed=False, up=(0, 1, 0), smooth=True, sn=None, caps=True, scale=None, fixed=False):
        """A section drawn along a path: pipes, gutters, rails, cables. The section is (across, up)."""
        P3 = np.asarray(path, float)
        if sn is None:
            sec, sn = rounded(section, 0.02, 2)
        else:
            sec = np.asarray(section, float)
        n = len(P3)
        if closed:
            T = np.roll(P3, -1, 0) - np.roll(P3, 1, 0)
        else:
            T = np.gradient(P3, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        up = np.asarray(up, float)
        U0 = up - (up @ T[0]) * T[0]
        if np.linalg.norm(U0) < 1e-3:
            U0 = np.array([1.0, 0, 0]) - T[0][0] * T[0]
        U = [U0 / np.linalg.norm(U0)]
        for i in range(1, n):
            v = up if fixed else U[-1]
            v = v - (v @ T[i]) * T[i]
            U.append(v / np.linalg.norm(v))
        U = np.array(U)
        X = np.cross(U, T)
        if closed:
            P3, T, U, X = (np.vstack([a, a[:1]]) for a in (P3, T, U, X))
            n += 1
        k = np.ones(n) if scale is None else np.asarray(scale, float)
        m = len(sec)
        S2, S2n = np.vstack([sec, sec[:1]]), np.vstack([sn, sn[:1]])
        P = P3[:, None] + (X[:, None] * S2[None, :, :1] + U[:, None] * S2[None, :, 1:]) * k[:, None, None]
        N = X[:, None] * S2n[None, :, :1] + U[:, None] * S2n[None, :, 1:]
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P3, axis=0), axis=1))])
        W = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(S2, axis=0), axis=1))])
        UV = np.stack([np.repeat(W[None], n, 0), np.repeat(L[:, None], m + 1, 1)], -1) * PX
        idx = np.arange(n * (m + 1)).reshape(n, m + 1)
        f = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
        F = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        P, N, UV = P.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2)
        s.add(P, N, UV, _face_out(P, N, _drop(P, F)), tone)
        if caps and not closed:
            tri = np.array(mathutils.geometry.tessellate_polygon([[mathutils.Vector((*v, 0)) for v in sec]]), int)
            for i, sgn in ((0, -1), (n - 1, 1)):
                q = P3[i] + (X[i] * sec[:, :1] + U[i] * sec[:, 1:]) * k[i]
                nn = np.tile(T[i] * sgn, (m, 1))
                s.add(q, nn, sec * PX, _face_out(q, nn, tri), tone)

    def rod(s, path, r, tone, seg=8, scale=None, closed=False, caps=True):
        """A round pipe through points, straight or bent."""
        a = np.arange(seg) / seg * TAU
        c = np.stack([np.cos(a), np.sin(a)], -1)
        path = np.asarray(path, float)
        if scale is not None and len(scale) != len(path):  # (widths at its ends and between, spread along it)
            scale = np.interp(np.linspace(0, 1, len(path)), np.linspace(0, 1, len(scale)), scale)
        s.sweep(path, c * r, tone, sn=c, closed=closed, scale=scale, caps=caps)

    def stud(s, x, y, z, tone, r=0.3, h=0.17, seg=16):
        with s.at(x, y, z):
            s.lathe([(r, -0.02), (r, h), (0, h)], tone, r=0.045, n=3, seg=seg)

    def quad(s, a, b, c, d, tone, cut=1, under=None):
        """A flat, one-sided patch, corners anticlockwise from the front. under: a thin one's other side, in this colour."""
        a, b, c, d = (np.asarray(v, float) for v in (a, b, c, d))
        n = np.cross(b - a, d - a)
        n /= np.linalg.norm(n)
        t = np.linspace(0, 1, cut + 1)
        P = np.array([[(a * (1 - i) + b * i) * (1 - j) + (d * (1 - i) + c * i) * j for i in t] for j in t]).reshape(-1, 3)
        U = np.array([[(np.linalg.norm(b - a) * i, np.linalg.norm(d - a) * j) for i in t] for j in t]).reshape(-1, 2) * PX
        idx = np.arange((cut + 1) ** 2).reshape(cut + 1, cut + 1)
        f = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
        s.add(P, np.tile(n, (len(P), 1)), U, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), tone)
        if under is not None:
            q = [p - n * 0.03 for p in (a, b, c, d)]
            s.quad(q[1], q[0], q[3], q[2], under)
            for i, p in enumerate((a, b, c, d)):  # and its edges
                o = (b, c, d, a)[i]
                if np.linalg.norm(o - p) > 1e-6:
                    s.quad(q[i], q[(i + 1) % 4], o, p, under)

    def sheet(s, fn, nu, nv, tone, double=0.0, C=None, edges="abcd"):
        """A soft surface: fn(u, v) gives points for u, v in 0..1 (arrays). `double` gives it a thickness."""
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing="ij")
        P = np.asarray(fn(u, v), float)
        du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1)
        N = np.cross(du, dv)
        N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
        if double < 0:  # (thickness on the other side: the outside is still the outside)
            double = -double
            P = P + N * double
        lu = np.concatenate([np.zeros((1, nv + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1), 0)])
        lv = np.concatenate([np.zeros((nu + 1, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=-1), 1)], 1)
        UV = np.stack([lu.mean(1, keepdims=True).repeat(nv + 1, 1), lv.mean(0, keepdims=True).repeat(nu + 1, 0)], -1).reshape(-1, 2) * PX
        idx = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1)
        f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
        F = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        c = None if C is None else np.asarray(C(u, v)).reshape(-1, 3)
        s.add(P.reshape(-1, 3), N.reshape(-1, 3), UV, F, tone, C=c)
        if double:
            s.add((P - N * double).reshape(-1, 3), -N.reshape(-1, 3), UV, F[:, ::-1], tone, C=c)
            inner = dict(zip("abcd", (idx[1], idx[-2][::-1], idx[:, 1][::-1], idx[:, -2])))
            for k_, e in [(k, v) for k, v in zip("abcd", (idx[0], idx[-1][::-1], idx[:, 0][::-1], idx[:, -1])) if k in edges]:
                p = P.reshape(-1, 3)[e]
                q = (P - N * double).reshape(-1, 3)[e]
                t = np.gradient(p, axis=0)
                nn = np.cross(t, N.reshape(-1, 3)[e])
                if (nn * (p - P.reshape(-1, 3)[inner[k_]])).sum() < 0:
                    nn = -nn
                k = len(e)
                Fe = np.array([[i, i + 1, k + i + 1] for i in range(k - 1)] + [[i, k + i + 1, k + i] for i in range(k - 1)])
                PP, NN = np.vstack([p, q]), np.vstack([nn, nn])
                s.add(PP, NN, np.vstack([p, q])[:, :2] * PX, _face_out(PP, NN, Fe), tone, C=None if c is None else np.vstack([c[e], c[e]]))

    # ---------- Carved shapes ----------

    def carve(s, fn, lo, hi, h, tone, tris=6000, C=None, Mt=None, wrap=None, even=0.0):
        """
        A solid given by its distance: fn(x, y, z) below zero inside. Meshed finely,
        thinned, set back exactly on the surface; normals come from the shape itself.
        wrap: [(cx, cz, r, where)] lays the picture round upright axes (cx may lean with
        height; where picks each part's triangles), so cloth has no broken lines.
        even: no edge longer than this. Thinning leaves long slivers on gentle curves, and
        a shiny surface shows them as streaks in what it reflects.
        """
        P, F = _mesh_sdf(fn, np.asarray(lo, float), np.asarray(hi, float), h)
        P, F = _thin(P, F, tris)
        if even:
            was = len(F)
            P, F = _even(P, F, even)
            print("   evened", was, "to", len(F))
        e = h * 0.6
        for _ in range(3):
            d, g = _grad(fn, P, e)
            step = np.clip(d / np.maximum((g * g).sum(1), 0.05), -h * 1.5, h * 1.5)
            P = P - g * step[:, None]
        _, g = _grad(fn, P, e)
        N = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        F = _drop(P, F)
        fn_ = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        flip = (fn_ * (N[F[:, 0]] + N[F[:, 1]] + N[F[:, 2]])).sum(1) < 0
        F[flip] = F[flip][:, ::-1]
        if wrap is not None:
            PF, NF = P[F].reshape(-1, 3), N[F].reshape(-1, 3)
            UV = np.zeros((len(PF), 2))
            mid = P[F].mean(1)
            for cx, cz, r, where in wrap:
                c = cx(PF[:, 1]) if callable(cx) else cx
                dx, dz = PF[:, 0] - c, PF[:, 2] - cz
                af = (np.arctan2(dx, dz) / TAU + 0.5).reshape(-1, 3)
                af = np.where(af.max(1, keepdims=True) - af > 0.5, af + 1, af)
                k = TAU * r * PX * 64  # pixels round it, a whole number of repeats
                k = (round(k / 32) * 32 if k > 48 else round(k / 4) * 4) / 64
                q = np.repeat(where(mid), 3)
                # Where the shape closes in, the picture runs on across the top.
                v = PF[:, 1] * PX + np.maximum(0, r * 0.8 - np.hypot(dx, dz)) * PX
                UV[q] = np.stack([af.reshape(-1) * k, v], -1)[q]
            F = np.arange(len(PF)).reshape(-1, 3)
            P, N = PF, NF
        else:
            fn_ = np.abs(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]))
            ax = fn_.argmax(1)
            Ps, Ns, Us, Fs, base = [], [], [], [], 0
            for k, (u, v) in enumerate([(2, 1), (0, 2), (0, 1)]):
                f = F[ax == k]
                if not len(f):
                    continue
                uq, inv = np.unique(f, return_inverse=True)
                Ps.append(P[uq])
                Ns.append(N[uq])
                Us.append(P[uq][:, [u, v]] * PX)
                Fs.append(inv.reshape(-1, 3) + base)
                base += len(uq)
            P, N, UV, F = (np.concatenate(a) for a in (Ps, Ns, Us, Fs))
        s.add(P, N, UV, F, tone, C=None if C is None else C(P, N), Mt=None if Mt is None else Mt(P, N))

    # ---------- Out to Blender ----------

    def objects(s, name):
        """One Blender object for each node, with a material slot for each skin."""
        if not s.bones:
            settle([p for parts in s.nodes.values() for p in parts], name)
        out = {}
        for node, parts in s.nodes.items():
            if not parts:
                continue
            piv = s.pivots[node]
            skins = [k for k in ("solid", "coat", "glass", "leaf", "room") if any(p["skin"] == k for p in parts)]
            order = [p for k in skins for p in parts if p["skin"] == k]
            P = np.concatenate([p["P"] for p in order]) - piv
            N = np.concatenate([p["N"] for p in order])
            UV = np.concatenate([p["UV"] for p in order]) / 64 + 0.5
            C = np.concatenate([p["C"] for p in order])
            M = np.clip(np.concatenate([p["M"] for p in order]), 0, 0.99999)
            base, Fs, Ks = 0, [], []
            for p in order:
                Fs.append(p["F"] + base)
                Ks.append(np.full(len(p["F"]), skins.index(p["skin"])))
                base += len(p["P"])
            ob = make_mesh(f"{name}-{node}-mesh", P, N, UV, C, M, np.concatenate(Fs), np.concatenate(Ks), skins, np.concatenate([p["B"] for p in order]) if s.bones else None)
            # The mesh hangs from a point of its own, so packing its numbers never moves the place it turns about.
            e = bpy.data.objects.new(f"{name}-{node}" if node != "body" else f"{name}-body", None)
            e.location = to_b(piv)
            bpy.context.scene.collection.objects.link(e)
            ob.parent = e
            out[node] = ob
        root = (out.get("body") or next(iter(out.values()))).parent
        root_at = s.pivots["body"] if "body" in out else s.pivots[next(iter(out))]
        for k, (p, extra) in s.marks.items():
            e = bpy.data.objects.new(f"@{k}", None)
            e.location = to_b(p - root_at)
            for a, b in extra.items():
                e[a] = b
            bpy.context.scene.collection.objects.link(e)
            e.parent = root
        return out


GAP = 0.02  # about a centimetre: closer than this, two faces fight for the same place and flicker


def facets(parts):
    """The flat faces of every part: which part, which triangles, the way it faces, how far out it lies, its size."""
    out = []
    for i, p in enumerate(parts):
        if p["skin"] == "leaf" or not len(p["F"]):
            continue
        P, F = p["P"], p["F"]
        a = P[F[:, 0]]
        c = np.cross(P[F[:, 1]] - a, P[F[:, 2]] - a)
        L = np.linalg.norm(c, axis=1)
        ok = L > 1e-7
        if not ok.any():
            continue
        n = c / np.maximum(L, 1e-12)[:, None]
        d = (n * a).sum(1)
        key = np.column_stack([np.round(n * 100), np.round(d * 400)]).astype(np.int64)
        u, inv = np.unique(key[ok], axis=0, return_inverse=True)
        idx = np.flatnonzero(ok)
        inv = inv.reshape(-1)
        area = np.bincount(inv, L[ok] / 2)
        for k in np.flatnonzero(area > 0.012):
            t = idx[inv == k]
            m = t[np.argmax(L[t])]
            out.append((i, t, n[m], float(np.median(d[t])), float(area[k])))
    return out


def _flat(n):
    """Two directions across a face."""
    k = int(np.argmin(np.abs(n)))
    u = np.cross(n, np.eye(3)[k])
    u /= np.linalg.norm(u)
    return np.stack([u, np.cross(n, u)])


_W = np.array([[1 / 3, 1 / 3, 1 / 3], [0.94, 0.03, 0.03], [0.03, 0.94, 0.03], [0.03, 0.03, 0.94], [0.485, 0.485, 0.03], [0.485, 0.03, 0.485], [0.03, 0.485, 0.485], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]])


def _covers(A, B):
    """How much of the flat triangles A lies on the flat triangles B (an estimate, from points spread over A)."""
    lo, hi = B.reshape(-1, 2).min(0), B.reshape(-1, 2).max(0)
    area = np.abs((A[:, 1, 0] - A[:, 0, 0]) * (A[:, 2, 1] - A[:, 0, 1]) - (A[:, 1, 1] - A[:, 0, 1]) * (A[:, 2, 0] - A[:, 0, 0])) / 2
    W = _W
    if area.max() > 1.0:
        k = 14
        W = np.array([[i, j, k - i - j] for i in range(k + 1) for j in range(k + 1 - i)], float) * 0.97 / k + 0.01
    Q = np.einsum("wk,tkc->twc", W, A)
    w = np.repeat(area / len(W), len(W))
    Q = Q.reshape(-1, 2)
    ok = ((Q > lo) & (Q < hi)).all(1)
    Q, w = Q[ok], w[ok]
    if not len(Q):
        return 0.0
    hit = np.zeros(len(Q), bool)
    for b in B:
        e = b[1] - b[0], b[2] - b[0]
        det = e[0][0] * e[1][1] - e[0][1] * e[1][0]
        if abs(det) < 1e-9:
            continue
        q = Q - b[0]
        s_ = (q[:, 0] * e[1][1] - q[:, 1] * e[1][0]) / det
        t_ = (q[:, 1] * e[0][0] - q[:, 0] * e[0][1]) / det
        hit |= (s_ > 1e-3) & (t_ > 1e-3) & (s_ + t_ < 1 - 1e-3)
    return float(w[hit].sum())


def clashes(parts, reach):
    """Pairs of faces of different parts that look the same way, lie over one another and are nearer than `reach`."""
    fs = facets(parts)
    by = {}
    for k, f in enumerate(fs):
        by.setdefault(tuple(np.round(f[2] * 50).astype(int)), []).append(k)
    pairs = []
    for ks in by.values():
        if len(ks) < 2:
            continue
        ks = sorted(ks, key=lambda k: fs[k][3])
        ax = _flat(fs[ks[0]][2])
        T = [parts[fs[k][0]]["P"][parts[fs[k][0]]["F"][fs[k][1]]] @ ax.T for k in ks]
        lo = np.array([t.reshape(-1, 2).min(0) for t in T])
        hi = np.array([t.reshape(-1, 2).max(0) for t in T])
        d = np.array([fs[k][3] for k in ks])
        for i in range(len(ks)):
            j1 = np.searchsorted(d, d[i] + reach)
            if j1 <= i + 1:
                continue
            q = slice(i + 1, j1)
            wide = np.minimum(hi[i], hi[q]) - np.maximum(lo[i], lo[q])
            for j in np.flatnonzero((wide > 0.012).all(1)) + i + 1:
                if fs[ks[i]][0] == fs[ks[j]][0]:
                    continue
                a, b = (i, j) if fs[ks[i]][4] < fs[ks[j]][4] else (j, i)
                over = _covers(T[a], T[b]) or _covers(T[b], T[a])
                if over > 0.002:
                    pairs.append((ks[i], ks[j], over))
    return fs, pairs


def settle(parts, name=""):
    """
    Two faces in the same place flicker: which one is drawn changes with every step you take. So wherever two parts have
    faces that lie over one another nearer than GAP, the outer one (or the smaller, if they are level) is moved out until
    there is a real gap. Only that face of the part moves, with the edges that meet it.
    """
    for go in range(5):
        if not _apart(parts, name):
            break


def _apart(parts, name):
    fs, pairs = clashes(parts, 0.12)
    order = sorted(range(len(fs)), key=lambda k: (round(fs[k][3] / 6e-4), -fs[k][4], k))
    rank = {k: i for i, k in enumerate(order)}
    under = {}
    for a, b, _ in pairs:
        lo, hi = (a, b) if rank[a] < rank[b] else (b, a)
        under.setdefault(hi, []).append(lo)
    off = np.zeros(len(fs))
    for k in order:
        for u in under.get(k, ()):
            off[k] = max(off[k], fs[u][3] + off[u] + GAP - fs[k][3])
    off[off < 1e-6] = 0
    moved = np.flatnonzero(off)
    for k in moved:
        i, t, n, _, _ = fs[k]
        p = parts[i]
        P0 = p.setdefault("P0", p["P"].copy())
        q = np.round(P0 * 5000).astype(np.int64)
        mine = {tuple(v) for v in q[np.unique(p["F"][t])]}
        w = np.fromiter((tuple(v) in mine for v in q), bool, len(q))
        p["P"][w] += n * off[k]
    near = sum(1 for a, b, _ in pairs if abs(fs[a][3] - fs[b][3]) < GAP - 1e-6)
    if len(moved):
        print(f"== {name}: {near} pairs of faces were in one place; {len(moved)} moved out, at most {off.max():.3f}", flush=True)
    return len(moved)


class _At:
    def __init__(s, m, A):
        s.m, s.A = m, A

    def __enter__(s):
        s.m.M.append(s.m.M[-1] @ s.A)
        return s.m

    def __exit__(s, *a):
        s.m.M.pop()


class _Into:
    def __init__(s, m, name, pivot, parent):
        s.m, s.name, s.pivot, s.parent = m, name, pivot, parent

    def __enter__(s):
        s.was = s.m.node
        s.m.nodes.setdefault(s.name, [])
        A = s.m.M[-1]
        s.m.pivots[s.name] = A[:3, :3] @ s.pivot + A[:3, 3]
        if s.parent:
            s.m.parents[s.name] = s.parent
        s.m.node = s.name
        return s.m

    def __exit__(s, *a):
        s.m.node = s.was


def to_b(p):
    return (float(p[0]), float(-p[2]), float(p[1]))


def _dots(pts, most):
    """More points along the straight sides of an outline, none further apart than `most`."""
    pts = [np.asarray(p, float) for p in pts]
    return [a + (b - a) * i / k for a, b in zip(pts, [*pts[1:], pts[0]]) for k in [max(1, math.ceil(np.linalg.norm(b - a) / most))] for i in range(k)]


def _split(P, F, most):
    """Cuts a flat shape's inside edges until none is longer than `most`. (Shade is kept in corners, so a wall needs some
    away from its rim, where timber and roofs cover it. The rim has its own points already: _dots.)"""
    P, F = [tuple(p) for p in P], [tuple(int(i) for i in f) for f in F]
    while len(P) < 1200:
        at = {}
        for k, f in enumerate(F):
            for i in range(3):
                at.setdefault(tuple(sorted((f[i], f[(i + 1) % 3]))), []).append(k)
        long = sorted(((math.dist(P[a], P[b]), a, b) for (a, b), t in at.items() if len(t) == 2), reverse=True)
        cut, used = 0, set()
        for far, a, b in long:  # (as many as don't share a triangle, longest first)
            two = at[(a, b)]
            if far <= most * 1.3 or used & set(two):
                continue
            used |= set(two)
            cut += 1
            P.append(tuple((x + y) / 2 for x, y in zip(P[a], P[b])))
            for k in two:
                f = F[k]
                i = next(i for i in range(3) if {f[i], f[(i + 1) % 3]} == {a, b})
                p, q, r = f[i], f[(i + 1) % 3], f[(i + 2) % 3]
                F[k] = (p, len(P) - 1, r)
                F.append((len(P) - 1, q, r))
        if not cut:
            break
    return np.array(P), np.array(F, int)


def _drop(P, F):
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    return F[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10]


def _face_out(P, N, F):
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    flip = (fn * (N[F[:, 0]] + N[F[:, 1]] + N[F[:, 2]])).sum(1) < 0
    F = F.copy()
    F[flip] = F[flip][:, ::-1]
    return F


def _smooth_normals(P, F, like):
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    key = np.round(P, 5)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    acc = np.zeros((inv.max() + 1, 3))
    for k in range(3):
        np.add.at(acc, inv[F[:, k]], fn)
    n = acc[inv]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return np.where((n * like).sum(1, keepdims=True) < 0, -n, n)


def _grad(fn, P, e):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    d = fn(x, y, z)
    g = np.stack([fn(x + e, y, z) - fn(x - e, y, z), fn(x, y + e, z) - fn(x, y - e, z), fn(x, y, z + e) - fn(x, y, z - e)], -1) / (2 * e)
    return d, g


def _mesh_sdf(fn, lo, hi, h, B=24):
    n = np.maximum(np.ceil((hi - lo) / h / B).astype(int), 1)
    c = [lo[k] + (np.arange(n[k]) + 0.5) * B * h for k in range(3)]
    X, Y, Z = np.meshgrid(*c, indexing="ij")
    D = fn(X.ravel(), Y.ravel(), Z.ravel()).reshape(X.shape)
    reach = B * h * 0.87 * 1.7 + 3 * h
    bg = 3 * h
    g = openvdb.FloatGrid(bg)
    r = np.arange(B) * h
    for i, j, k in np.ndindex(*n):
        o = lo + np.array([i, j, k]) * B * h
        if abs(D[i, j, k]) > reach:
            if D[i, j, k] < 0:
                g.fill((i * B, j * B, k * B), (i * B + B - 1, j * B + B - 1, k * B + B - 1), -bg, True)
            continue
        x, y, z = np.meshgrid(o[0] + r, o[1] + r, o[2] + r, indexing="ij")
        v = fn(x.ravel(), y.ravel(), z.ravel()).reshape(B, B, B)
        g.copyFromArray(np.clip(v, -bg, bg).astype(np.float32), ijk=(int(i * B), int(j * B), int(k * B)))
    P, T, Q = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    F = np.concatenate([np.asarray(T, int).reshape(-1, 3), np.asarray(Q, int).reshape(-1, 4)[:, [0, 1, 2]], np.asarray(Q, int).reshape(-1, 4)[:, [0, 2, 3]]])
    return np.asarray(P, float) * h + lo, F


def _thin(P, F, tris):
    if len(F) <= tris:
        return P, F
    me = bpy.data.meshes.new("t")
    me.from_pydata(P.tolist(), [], F.tolist())
    ob = bpy.data.objects.new("t", me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new("d", "DECIMATE")
    m.ratio = tris / len(F)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg).to_mesh()
    ev.calc_loop_triangles()
    V = np.empty(len(ev.vertices) * 3)
    ev.vertices.foreach_get("co", V)
    T = np.empty(len(ev.loop_triangles) * 3, np.int32)
    ev.loop_triangles.foreach_get("vertices", T)
    V, T = V.reshape(-1, 3), T.reshape(-1, 3).astype(int)
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return V, T


def _even(P, F, most, rounds=9):
    """Splits every edge longer than `most` in the middle, again and again, neighbours together, so nothing opens up."""
    for _ in range(rounds):
        E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
        U, inv = np.unique(E, axis=0, return_inverse=True)
        inv = inv.reshape(-1).reshape(3, -1).T
        L = np.linalg.norm(P[U[:, 0]] - P[U[:, 1]], axis=1)
        # Only the longest edge of a triangle is split each time, which keeps them well shaped.
        big = L > most
        if not big.any():
            break
        best = inv[np.arange(len(F)), L[inv].argmax(1)]
        want = np.zeros(len(U), bool)
        want[best[big[best]]] = True
        mid = np.full(len(U), -1)
        mid[want] = len(P) + np.arange(want.sum())
        P = np.concatenate([P, (P[U[want, 0]] + P[U[want, 1]]) / 2])
        out = []
        m = mid[inv]  # the new corner on edges ab, bc, ca
        a, b, c = F.T
        k = (m >= 0).sum(1)
        out.append(F[k == 0])
        for r in range(3):  # turn each triangle so its split edge comes first
            A, B, C = (F[:, (r + j) % 3] for j in range(3))
            ab, bc, ca = (m[:, (r + j) % 3] for j in range(3))
            q = (k == 1) & (ab >= 0)
            out += [np.stack([A, ab, C], 1)[q], np.stack([ab, B, C], 1)[q]]
            q = (k == 2) & (ab >= 0) & (bc >= 0)
            out += [np.stack([ab, B, bc], 1)[q], np.stack([A, ab, bc], 1)[q], np.stack([A, bc, C], 1)[q]]
        q = k == 3
        out += [np.stack(t, 1)[q] for t in ((a, m[:, 0], m[:, 2]), (m[:, 0], b, m[:, 1]), (m[:, 2], m[:, 1], c), (m[:, 0], m[:, 1], m[:, 2]))]
        F = np.concatenate(out)
    return P, F


# ---------- Distances, for carving ----------

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def d_ball(x, y, z, c, r):
    r = np.broadcast_to(np.asarray(r, float), (3,))
    p = np.stack([(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]], -1)
    k = np.linalg.norm(p, axis=-1)
    g = np.linalg.norm(p / r, axis=-1)
    return np.where(g > 1e-9, k * (k - 1) / np.maximum(g, 1e-9), -r.min())


def d_limb(x, y, z, a, b, ra, rb):
    """A rounded limb from a to b, thicker at one end."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2) - (ra + (rb - ra) * t)


def d_box(x, y, z, c, half, r=0.05):
    q = [np.abs(v - c[i]) - half[i] + r for i, v in enumerate((x, y, z))]
    out = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q))
    return out + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r


def d_poly(x, y, pts):
    """Signed distance to a closed 2D outline."""
    pts = np.asarray(pts, float)
    d = np.full(x.shape, 1e18)
    s = np.ones(x.shape)
    m = len(pts)
    for i in range(m):
        a, b = pts[i], pts[i - 1]
        e = b - a
        wx, wy = x - a[0], y - a[1]
        t = np.clip((wx * e[0] + wy * e[1]) / max(e @ e, 1e-12), 0, 1)
        d = np.minimum(d, (wx - e[0] * t) ** 2 + (wy - e[1] * t) ** 2)
        c1, c2, c3 = y >= a[1], y < b[1], e[0] * wy > e[1] * wx
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)


def curve(xs, ys):
    """A smooth function through points (monotone cubic)."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    h = np.diff(xs)
    dl = np.diff(ys) / h
    m = np.zeros(len(xs))
    m[1:-1] = np.where(dl[:-1] * dl[1:] > 0, 2 * dl[:-1] * dl[1:] / np.where(np.abs(dl[:-1] + dl[1:]) < 1e-12, 1, dl[:-1] + dl[1:]), 0)
    m[0], m[-1] = dl[0], dl[-1]

    def f(x):
        i = np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1)
        t = np.clip((x - xs[i]) / h[i], 0, 1)
        t2, t3 = t * t, t ** 3
        return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]

    return f


# ---------- Blender objects, baking, saving ----------

_MATS = {}


def skin_material(skin):
    """What Blender sees while it bakes: the corner's colour, and light from what glows (night only)."""
    if skin in _MATS:
        return _MATS[skin]
    m = bpy.data.materials.new(skin)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    col = nt.nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    if skin == "glass":
        sh = nt.nodes.new("ShaderNodeBsdfTransparent")
        sh.inputs[0].default_value = (0.92, 0.95, 0.97, 1)
        nt.links.new(sh.outputs[0], out.inputs[0])
    else:
        dif = nt.nodes.new("ShaderNodeBsdfDiffuse")
        nt.links.new(col.outputs[0], dif.inputs[0])
        em = nt.nodes.new("ShaderNodeEmission")
        nt.links.new(col.outputs[0], em.inputs[0])
        at = nt.nodes.new("ShaderNodeAttribute")
        at.attribute_name = "_MAT"
        k = nt.nodes.new("ShaderNodeMath")
        k.operation = "MULTIPLY"
        k.name = "glow"
        k.inputs[1].default_value = 0.0
        nt.links.new(at.outputs["Alpha"], k.inputs[0])
        nt.links.new(k.outputs[0], em.inputs[1])
        add = nt.nodes.new("ShaderNodeAddShader")
        nt.links.new(dif.outputs[0], add.inputs[0])
        nt.links.new(em.outputs[0], add.inputs[1])
        nt.links.new(add.outputs[0], out.inputs[0])
    img = nt.nodes.new("ShaderNodeTexImage")
    img.name = "bake"
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "Light"
    nt.links.new(uv.outputs[0], img.inputs[0])
    nt.nodes.active = img
    if skin == "glass":
        m.surface_render_method = "BLENDED"
    _MATS[skin] = m
    return m


def make_mesh(name, P, N, UV, C, M, F, K, skins, W=None):
    me = bpy.data.meshes.new(name)
    n, t = len(P), len(F)
    B = np.stack([P[:, 0], -P[:, 2], P[:, 1]], -1)
    BN = np.stack([N[:, 0], -N[:, 2], N[:, 1]], -1)
    me.vertices.add(n)
    me.vertices.foreach_set("co", B.ravel())
    me.loops.add(t * 3)
    me.loops.foreach_set("vertex_index", F.ravel().astype(np.int32))
    me.polygons.add(t)
    me.polygons.foreach_set("loop_start", np.arange(0, t * 3, 3, dtype=np.int32))
    me.polygons.foreach_set("material_index", K.astype(np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(t, bool))
    uv = me.uv_layers.new(name="UV")
    uv.data.foreach_set("uv", UV[F.ravel()].astype(np.float32).ravel())
    a = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", C.astype(np.float32).ravel())
    b = me.color_attributes.new("_MAT", "FLOAT_COLOR", "POINT")
    b.data.foreach_set("color", M.astype(np.float32).ravel())
    if W is not None:
        w = me.color_attributes.new("_BONE", "FLOAT_COLOR", "POINT")
        w.data.foreach_set("color", W.astype(np.float32).ravel())
    me.color_attributes.active_color = a
    me.color_attributes.render_color_index = me.color_attributes.find("Col")
    me.update(calc_edges=True)
    me.normals_split_custom_set_from_vertices(BN.tolist())
    for k in skins:
        me.materials.append(skin_material(k))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()
    sc = bpy.context.scene
    sc.world = bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    sc.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "METAL"
    p.get_devices()
    for d in p.devices:
        d.use = d.type == "METAL"
    sc.cycles.device = "GPU"
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 6
    return sc


def world(rgb, k):
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*rgb, 1)
    bg.inputs[1].default_value = k


def lights(m):
    """The model's bulbs as lamps, for the night bake."""
    for p, w, r, hue in m.lights:
        d = bpy.data.lights.new("bulb", "POINT")
        d.energy, d.shadow_soft_size, d.color = w, r, hue
        o = bpy.data.objects.new("bulb", d)
        o.location = to_b(p)
        bpy.context.scene.collection.objects.link(o)


def pick(obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def glowing(k):
    for m in _MATS.values():
        n = m.node_tree.nodes.get("glow")
        if n:
            n.inputs[1].default_value = k


PANES = (60, 61)  # the rooms behind windows: their corners sit inside the frame, where it is black


def shade_corners(obs, samples=96, cast=None):
    """
    Baked shade kept in each corner's colour (alpha): for things that move and for leaves.
    Everything is baked as one mesh, which is many times quicker than one by one.
    Thin strips lying on a surface (a node called "over") would shade what is under
    them: they stay out of it, and take the shade of the surface they lie on.
    """
    every, obs = obs, [o for o in obs if "-over" not in o.name]
    for o in every:
        o.hide_render = o not in obs
    sc = bpy.context.scene
    sc.cycles.samples = samples
    world((1, 1, 1), 1)
    glowing(0)
    for o in sc.objects:
        if o.type == "LIGHT":
            o.hide_render = True
    bpy.context.view_layer.update()
    Vs, Fs, Cs, Ks, Ls, base = [], [], [], [], [], 0
    skins = ["solid", "coat", "glass", "leaf", "room"]
    for ob in obs:
        me = ob.data
        n, t = len(me.vertices), len(me.polygons)
        v = np.empty(n * 3, np.float32)
        me.vertices.foreach_get("co", v)
        M = np.array(ob.matrix_world)
        Vs.append(v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
        f = np.empty(t * 3, np.int32)
        me.loops.foreach_get("vertex_index", f)
        Fs.append(f.reshape(-1, 3) + base)
        c = np.empty(n * 4, np.float32)
        me.color_attributes["Col"].data.foreach_get("color", c)
        Cs.append(c.reshape(-1, 4))
        q = np.empty(n * 4, np.float32)
        me.color_attributes["_MAT"].data.foreach_get("color", q)
        Ls.append(np.floor(q[::4] * 64))
        k = np.empty(t, np.int32)
        me.polygons.foreach_get("material_index", k)
        Ks.append(np.array([skins.index(m.name.split(".")[0]) for m in me.materials])[k])
        base += n
    V, F, C, K = (np.concatenate(a) for a in (Vs, Fs, Cs, Ks))
    P = np.stack([V[:, 0], V[:, 2], -V[:, 1]], -1)
    N = np.tile([0.0, 1, 0], (len(P), 1))
    one = make_mesh("one", P, N, np.zeros((len(P), 2)), C, np.zeros((len(P), 4)), F, K, skins)
    one.data.normals_split_custom_set_from_vertices(np.zeros((len(P), 3)).tolist())
    for ob in obs:
        ob.hide_render = True
    a = one.data.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
    one.data.color_attributes.active_color = a
    pick([one])
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
    v = np.empty(len(P) * 4, np.float32)
    one.data.color_attributes["shade"].data.foreach_get("color", v)
    v = v.reshape(-1, 4)[:, :3].mean(1)
    # A corner buried inside something else sees nothing at all, and would drag a dark patch across
    # the wall it belongs to: it takes the shade of its neighbours instead.
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    E = np.concatenate([E, E[:, ::-1]])
    for _ in range(3):
        lost = v < 0.07
        ok = lost[E[:, 0]] & ~lost[E[:, 1]]
        if not ok.any():
            break
        s_, n_ = np.zeros(len(v)), np.zeros(len(v))
        np.add.at(s_, E[ok, 0], v[E[ok, 1]])
        np.add.at(n_, E[ok, 0], 1)
        v = np.where(n_ > 0, s_ / np.maximum(n_, 1), v)
    v = np.where(np.isin(np.concatenate(Ls), PANES), np.maximum(v, 0.62), v)
    bpy.data.objects.remove(one)
    base = 0
    for ob, c in zip(obs, Cs):
        ob.hide_render = False
        c[:, 3] = np.clip(v[base:base + len(c)], 0.03, 1)
        ob.data.color_attributes["Col"].data.foreach_set("color", c.ravel())
        base += len(c)
    over = [o for o in every if o not in obs]
    if not over:
        return
    tree = mathutils.kdtree.KDTree(len(V))
    for i, p in enumerate(V):
        tree.insert(p, i)
    tree.balance()
    for ob in over:
        ob.hide_render = False
        me = ob.data
        c = np.empty(len(me.vertices) * 4, np.float32)
        me.color_attributes["Col"].data.foreach_get("color", c)
        c = c.reshape(-1, 4)
        for i, q in enumerate(me.vertices):
            near = tree.find_n(ob.matrix_world @ q.co, 4)
            c[i, 3] = np.clip(sum(v[j] for _, j, _ in near) / 4, 0.03, 1)
        me.color_attributes["Col"].data.foreach_set("color", c.ravel())


from clean import clean  # noqa: E402


def light_map(ob, path, size=2048, samples=256, night=None, angle=66, sharp=False):
    """
    Two baked pictures for a thing that never moves: sky light with bounces, and lamp and room light at night.
    `sharp` keeps the edges of square boxes square: without it their joined corners share one direction, and a big pale
    panel (a paper window) goes smoky towards them.
    """
    me = ob.data
    uv = me.uv_layers.new(name="Light")
    me.uv_layers.active = uv
    pick([ob])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.00002, use_sharp_edge_from_normals=sharp)
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=3.0 / size, margin_method="FRACTION", area_weight=0.2, rotate_method="AXIS_ALIGNED")
    bpy.ops.object.mode_set(mode="OBJECT")
    sc = bpy.context.scene
    sc.cycles.samples = samples
    out = []
    for kind in ("day", "night") if night else ("day",):
        # (Night has dozens of small lamps and is far slower; the denoiser makes up for fewer samples.)
        sc.cycles.samples = samples if kind == "day" else max(16, samples // 3)
        img = bpy.data.images.new(f"{ob.name}-{kind}", size, size, float_buffer=True)
        for m in _MATS.values():
            m.node_tree.nodes["bake"].image = img
        world((1, 1, 1), 1 if kind == "day" else 0)
        for o in bpy.context.scene.objects:
            if o.type == "LIGHT":
                o.hide_render = kind == "day"
        glowing(night if kind == "night" else 0)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
        a = np.empty(size * size * 4, np.float32)
        img.pixels.foreach_get(a)
        f = f"{path}-{kind}.npy"
        np.save(f, a.reshape(size, size, 4)[::-1, :, :3].astype(np.float16))
        clean(f)
        print("==", ob.name, kind, "baked", flush=True)
        out.append(f)
    me.uv_layers.active = me.uv_layers["UV"]
    return out


def save(objs, path):
    keep = set()
    for o in objs:
        o = o.parent or o
        keep |= {o, *o.children_recursive}
    pick(list(keep))
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=False, export_attributes=True, export_vertex_color="NAME", export_vertex_color_name="Col",
        export_materials="PLACEHOLDER" if False else "EXPORT", export_image_format="NONE", export_extras=True, export_animations=False, export_yup=True, export_tangents=False,
    )
    tris = sum(len(o.data.polygons) for o in keep if o.type == "MESH")
    print("SAVED", os.path.basename(path), tris, "triangles")


def webp(npy, path, quality=90):
    """A baked picture as a small file: square roots keep the dark end smooth; a trace of noise hides the steps. Returns its brightest value."""
    a = np.load(npy).astype(np.float32)
    top = max(1.0, float(np.quantile(a, 0.9995))) if "night" in npy else 1.0
    n = a.shape[0]
    v = np.sqrt(np.clip(a / top, 0, 1))
    v = np.clip(v + (np.random.default_rng(1).random(v.shape) - 0.5) / 255, 0, 1)
    img = bpy.data.images.new("out", n, n, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    px = np.ones((n, n, 4), np.float32)
    px[..., :3] = v[::-1]
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = path
    img.file_format = "WEBP"
    img.save(quality=quality)
    return top
