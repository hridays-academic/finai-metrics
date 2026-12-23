"""Leaves, branches and trunks. Every leaf is a small folded shape of its own, so there is depth and there are gaps."""
import math

import numpy as np

from kit import TAU, Tone, lin

LEAF = Tone(0x5f9e3a, "leafvein", 0.62, skin="leaf")
FLOWERS = [0xf2587a, 0xffc93c, 0xfdf7ee, 0x9a6cff, 0xff8a3c]


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def leaves(m, P, D, size, cols, fold=0.35, long=1.6, soft=None, tone=LEAF, droop=0.25, split=1):
    """
    One leaf at each P pointing along D. Four triangles: a folded kite with a bent tip.
    soft: directions the light should treat them as facing (round a cluster), which keeps a crown gentle.
    """
    n = len(P)
    rng = m.rng
    D = unit(D)
    ref = unit(rng.normal(size=(n, 3)) * 0.5 + np.array([0, 1.0, 0]))
    S = unit(np.cross(D, ref))
    U = np.cross(S, D)
    size = np.broadcast_to(size, (n,))[:, None] * (0.75 + rng.random((n, 1)) * 0.5)
    w = size * 0.5 / long * 1.6
    a = P
    tip = P + D * size - U * size * droop
    mid = P + D * size * 0.5
    l, r = mid + S * w + U * w * fold, mid - S * w + U * w * fold
    V = np.stack([a, l, mid, r, tip], 1).reshape(-1, 3)
    if soft is None:
        nl = unit(U - S * 0.35)
        nr = unit(U + S * 0.35)
        N = np.stack([U, nl, U, nr, unit(U + D * 0.3)], 1).reshape(-1, 3)
    else:
        so = unit(soft)
        base = unit(so * 1.0 + U * np.sign((U * so).sum(1, keepdims=True) + 1e-6) * 0.55)
        N = np.stack([base, unit(base + S * 0.25), base, unit(base - S * 0.25), unit(base + D * 0.2)], 1).reshape(-1, 3)
    k = np.array([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]).reshape(-1, 3)
    F = (np.arange(n)[:, None, None] * 5 + k[None]).reshape(-1, 3)
    s = size
    uv = np.stack([np.concatenate([0 * s, 0 * s], 1), np.concatenate([w, s * 0.5], 1), np.concatenate([0 * s, s * 0.5], 1), np.concatenate([-w, s * 0.5], 1), np.concatenate([0 * s, s], 1)], 1).reshape(-1, 2) * 0.5
    uv += np.repeat(rng.random((n, 2)), 5, 0)
    cols = np.asarray(cols)
    c = cols if cols.ndim == 2 else np.tile(cols, (n, 1))
    # Darker at the stalk, lighter at the edges and tip.
    shade = np.array([0.72, 1.04, 0.9, 1.04, 1.14])
    C = (np.repeat(c[:, None], 5, 1) * shade[None, :, None]).reshape(-1, 3)
    m.add(V, N, uv, F, tone, C=np.clip(C, 0, 1))


def shell(rng, n, inner=0.55):
    """Points in a ball, most of them near its surface."""
    d = unit(rng.normal(size=(n, 3)))
    r = inner + (1 - inner) * rng.random((n, 1)) ** 0.55
    return d, r


def clump(m, c, r, n, size, hue, sy=0.85, inner=0.5, long=1.5, under=0.55, tone=LEAF, core=0.0):
    """A cluster of leaves round a point. hue: (dark, mid, light) colours. core: a dark heart, so thick plants aren't see-through."""
    rng = m.rng
    if getattr(m, "lean", False):  # (heroes.py: the plain version, for slow machines)
        n, size = max(7, n // 7), size * 2.1
        core = max(core, 0.7)
    elif getattr(m, "thrift", False):
        n, size = int(n * 0.7), size * 1.16
    if core:
        few = getattr(m, "thrift", False) and r < 0.6
        m.ball(*c, r * core, Tone(hue[0], "turf", 0.95), sy=sy, seg=10 if few else 12, rings=6 if few else 8)
    d, k = shell(rng, n, inner)
    d[:, 1] = np.where(d[:, 1] < -under, -d[:, 1], d[:, 1])
    d = unit(d)
    P = np.asarray(c) + d * k * r * np.array([1, sy, 1])
    D = unit(d * 0.75 + rng.normal(size=(n, 3)) * 0.55 + np.array([0, -0.12, 0]))
    dark, mid, light = (lin(h) for h in hue)
    t = np.clip(0.5 + d[:, 1:2] * 0.45 + (k - 0.75) * 0.7 + rng.normal(size=(n, 1)) * 0.16, 0, 1)
    col = np.where(t < 0.5, dark + (mid - dark) * t * 2, mid + (light - mid) * (t * 2 - 1))
    leaves(m, P, D, size, col, long=long, soft=d + np.array([0, 0.25, 0]), tone=tone)


GREEN = (0x3b7228, 0x6aae3c, 0xb2dc5c)
DEEP = (0x2a5c30, 0x468a42, 0x84c058)
LIME = (0x4d8526, 0x86b83a, 0xc6dd62)
PINK = (0xb85a7c, 0xf09dbb, 0xffdbe6)


def branches(m, a, b, r0, r1, tone, bend=0.3, k=7, seg=10):
    """A branch from a to b that wanders a little."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, k)[:, None]
    off = m.rng.normal(size=3) * bend * np.linalg.norm(b - a) * 0.35
    off2 = m.rng.normal(size=3) * bend * np.linalg.norm(b - a) * 0.15
    p = a + (b - a) * t + off * np.sin(t * math.pi) + off2 * np.sin(t * TAU)
    m.rod(p, 1.0, tone, seg=seg, scale=(r0 + (r1 - r0) * t[:, 0] ** 0.8))
    return p


def trunk(m, path, radii, tone, seg=16, roots=5, flare=1.6, rough=0.1):
    """A trunk with a flared, rooted foot and an uneven surface."""
    P = np.asarray(path, float)
    n = len(P)
    a = np.linspace(0, TAU, seg + 1)
    ph = m.rng.random(4) * TAU
    rows, L = [], np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    for i in range(n):
        h = L[i]
        foot = math.exp(-h * 2.2)
        r = radii[i] * (1 + (flare - 1) * foot * (0.75 + 0.5 * np.maximum(0, np.cos(a * roots + ph[0]))) + rough * (np.sin(a * 3 + ph[1] + h * 0.8) * 0.5 + np.sin(a * 5 + ph[2] - h * 1.3) * 0.35))
        rows.append(np.stack([P[i][0] + np.cos(a) * r, np.full_like(a, P[i][1]), P[i][2] + np.sin(a) * r], -1))
    G = np.array(rows)
    du, dv = np.gradient(G, axis=1), np.gradient(G, axis=0)
    du[:, 0] = du[:, -1] = (G[:, 1] - G[:, -2]) / 2
    N = np.cross(dv, du)
    k = max(1, round(TAU * radii[n // 3] * 0.5))
    UV = np.stack([np.repeat((a / TAU * k)[None], n, 0), np.repeat(L[:, None] * 0.5, seg + 1, 1)], -1)
    idx = np.arange(n * (seg + 1)).reshape(n, seg + 1)
    f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    m.add(G.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2), np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), tone)


BARK = Tone(0x7a5638, "bark", 0.92)
BIRCH = Tone(0xece7dc, "birch", 0.75)
PBARK = Tone(0x6b4630, "bark", 0.95)


def broadleaf(m, s=1.0, hue=GREEN, dense=1.0, size=0.46):
    """A round street tree: a forked trunk, real branches, a crown of many clusters with sky between them."""
    rng = m.rng
    y = np.array([0, 0.12, 0.35, 0.7, 1.3, 2.0, 2.7, 3.3])
    lean = np.cumsum(rng.normal(size=(len(y), 2)) * 0.035, 0)
    P = np.stack([lean[:, 0], y, lean[:, 1]], 1) * s
    trunk(m, P, np.array([0.36, 0.35, 0.33, 0.31, 0.29, 0.27, 0.25, 0.22]) * s, BARK)
    top = P[-1]
    ends = []
    n = 6
    for i in range(n):
        a = i / n * TAU + rng.random() * 0.5
        out, up = 1.35 + rng.random() * 0.55, 1.1 + rng.random() * 1.2
        e = top + np.array([math.cos(a) * out, up, math.sin(a) * out]) * s
        p = branches(m, top - np.array([0, 0.25 + 0.12 * (i % 3), 0]) * s, e, 0.15 * s, 0.05 * s, BARK)
        ends.append((e, 1.12))
        for j in range(2):
            q = p[3 + j]
            e2 = q + np.array([math.cos(a + (j * 2 - 1) * 0.9) * 0.95, 0.5 + rng.random() * 0.5, math.sin(a + (j * 2 - 1) * 0.9) * 0.95]) * s
            branches(m, q, e2, 0.07 * s, 0.03 * s, BARK, k=5, seg=7)
            ends.append((e2, 0.85))
    e = top + np.array([0.1, 2.75, -0.1]) * s
    branches(m, top - np.array([0, 0.2, 0]) * s, e, 0.17 * s, 0.05 * s, BARK)
    ends.append((e, 1.15))
    ends.append((top + np.array([0.4, 1.7, 0.5]) * s, 1.05))
    ends.append((top + np.array([-0.5, 1.8, -0.4]) * s, 1.05))
    for c, r in ends:
        clump(m, c, r * s, int(330 * r * r * dense), size * 0.66 * s, hue)


def birch(m, s=1.0, dense=1.0):
    """Thin and white with hanging, airy leaves."""
    rng = m.rng
    y = np.array([0, 0.1, 0.3, 0.8, 1.8, 3.0, 4.2, 5.4, 6.4, 7.2])
    lean = np.cumsum(rng.normal(size=(len(y), 2)) * 0.05, 0)
    P = np.stack([lean[:, 0], y, lean[:, 1]], 1) * s
    R = np.array([0.2, 0.2, 0.19, 0.18, 0.17, 0.15, 0.125, 0.1, 0.07, 0.03]) * s
    trunk(m, P, R, BIRCH, flare=1.35, rough=0.05)
    for i in range(15):
        h = 2.6 + i * 0.32
        k = np.searchsorted(y, h) - 1
        f = (h - y[k]) / (y[k + 1] - y[k])
        at = P[k] * (1 - f) + P[k + 1] * f
        a = i * 2.4 + rng.random() * 0.4
        L = (1.5 - abs(i - 5) * 0.09) * (0.8 + rng.random() * 0.4)
        e = at + np.array([math.cos(a) * L, 0.75 + rng.random() * 0.3, math.sin(a) * L]) * s
        branches(m, at, e, 0.055 * s, 0.018 * s, BIRCH if i < 6 else Tone(0x9a8a78, "bark", 0.9), k=6, seg=7)
        for q, r in ((0.5, 0.5), (0.8, 0.6), (1.02, 0.55)):
            c = at + (e - at) * q + np.array([0, -0.12, 0]) * s
            clump(m, c, r * s, int(105 * dense), 0.2 * s, LIME, sy=1.15, inner=0.2, long=1.3)
    clump(m, P[-1], 0.6 * s, int(150 * dense), 0.2 * s, LIME, inner=0.2)


def pine(m, s=1.0, dense=1.0):
    """A fir: tiers of drooping boughs, each bough a stem with needles down both sides."""
    rng = m.rng
    y = np.array([0, 0.1, 0.3, 0.8, 2.0, 4.0, 6.0, 7.6, 8.4])
    P = np.stack([0 * y, y, 0 * y], 1) * s
    trunk(m, P, np.array([0.3, 0.3, 0.28, 0.26, 0.23, 0.17, 0.1, 0.05, 0.015]) * s, PBARK, roots=4)
    tone = Tone(0x2f6b3c, "pine", 0.7, skin="leaf")
    dark, mid, light = (lin(h) for h in (0x235539, 0x3c824c, 0x86bd68))
    Ps, Ds, Cs, Ss = [], [], [], []
    tiers = 15
    for i in range(tiers):
        h = 1.05 + i * 0.49
        R = (2.4 - i * 0.148) * (0.92 + rng.random() * 0.16)
        nb = max(6, 13 - i // 2)
        for j in range(nb):
            a = (j + (i % 2) * 0.5 + rng.random() * 0.25) / nb * TAU
            L = R * (0.85 + rng.random() * 0.25)
            d = np.array([math.cos(a), 0, math.sin(a)])
            t = np.linspace(0, 1, 6)[:, None]
            path = np.array([0, h + rng.random() * 0.12, 0]) + d * L * t + np.array([0, 1, 0]) * (0.12 * t - 0.62 * t ** 2) * (L * 0.62)
            m.rod(path * s, 1.0, PBARK, seg=5, scale=np.linspace(0.05, 0.012, 6) * s)
            nn = int(L * 62 * dense)
            u = np.sort(0.12 + 0.88 * rng.random(nn) ** 0.8)
            at = np.stack([np.interp(u, t[:, 0], path[:, k]) for k in range(3)], 1)
            side = np.cross(d, [0, 1, 0])
            sg = np.where(rng.random(nn) < 0.5, -1, 1)[:, None]
            roll = rng.random((nn, 1)) * 0.7
            D = unit(d * 0.75 + side * sg * (0.95 - roll * 0.6) + np.array([0, 1, 0]) * (roll * 0.5 - 0.22))
            top = np.clip(0.35 + u[:, None] * 0.4 + roll * 0.35 + rng.normal(size=(nn, 1)) * 0.12, 0, 1)
            Ps.append(at)
            Ds.append(D)
            Cs.append(np.where(top < 0.5, dark + (mid - dark) * top * 2, mid + (light - mid) * (top * 2 - 1)))
            Ss.append(d * 0.8 + np.array([0, 0.75, 0]) + D * 0.2)
    P, D, C, S = (np.concatenate(v) for v in (Ps, Ds, Cs, Ss))
    leaves(m, P * s, D, 0.44 * s, C, long=2.5, fold=0.2, soft=S, tone=tone, droop=0.12)
    clump(m, (0, 8.3 * s, 0), 0.28 * s, 40, 0.3 * s, (0x1d4a30, 0x2f7040, 0x74a85a), sy=1.6, inner=0.1, long=3, tone=tone)


def bush(m, x, y, z, r, hue=GREEN, n=110, size=0.3, flowers=None, k=6):
    clump(m, (x, y, z), r, n, size, hue, sy=0.85, core=0.72)
    if flowers:
        dots(m, (x, y, z), r, flowers, k)


def dots(m, c, r, colours, k=6, sy=0.85, size=0.13):
    """Flowers: five petals round a yellow middle."""
    rng = m.rng
    for i in range(k // 2 if getattr(m, "lean", False) else k):
        d = unit(rng.normal(size=3) + np.array([0, 0.9, 0.5]))
        p = np.asarray(c) + d * r * np.array([1, sy, 1]) * 1.04
        flower(m, p, d, size * (0.8 + rng.random() * 0.5), colours[int(rng.integers(len(colours)))])


def flower(m, p, d, r, colour):
    """Five round, cupped petals and a yellow middle."""
    d = unit(np.asarray(d, float))
    a = unit(np.cross(d, [0.3, 0.9, 0.2]))
    b = np.cross(d, a)
    a0 = m.rng.random() * TAU
    # One petal, from its root outwards: half width and height at each step.
    out, half, up = (0.12, 0.55, 0.95, 1.2), (0.1, 0.4, 0.42, 0.18), (0.0, 0.16, 0.3, 0.26)
    c = lin(colour)
    steps = 4
    if getattr(m, "thrift", False):
        out, half, up, steps = (0.12, 0.72, 1.2), (0.12, 0.45, 0.18), (0.0, 0.22, 0.26), 3
    for k in range(5):
        t = a0 + k / 5 * TAU
        o, s = a * math.cos(t) + b * math.sin(t), b * math.cos(t) - a * math.sin(t)
        V, N, C, F = [], [], [], []
        for i in range(steps):
            for q in (-1, 0, 1):
                V.append(p + (o * out[i] + s * half[i] * q + d * (up[i] + 0.07 * abs(q))) * r)
                N.append(unit(d - o * 0.35 - s * 0.3 * q))
                C.append(c * (0.72 + 0.3 * i / (steps - 1)) + (0.03 * i if q else 0))
        for i in range(steps - 1):
            for q in (0, 1):
                j = i * 3 + q
                F += [(j, j + 3, j + 1), (j + 1, j + 3, j + 4)]
        m.add(np.array(V), np.array(N), np.zeros((3 * steps, 2)) + 0.5, np.array(F), LEAF, C=np.clip(np.array(C), 0, 1))
    m.ball(*(p + d * r * 0.16), r * 0.26, Tone(0xf5b82e, "plain", 0.7), seg=8, rings=5)


def tuft(m, x, z, s=1.0, n=12, y=0.0, hue=(0x4d8a2c, 0x7db542, 0xb8d766)):
    """Grass blades: thin, curved, pointed."""
    rng = m.rng
    a = rng.random(n) * TAU
    base = np.stack([x + np.cos(a) * 0.1 * s * rng.random(n), np.full(n, y), z + np.sin(a) * 0.1 * s * rng.random(n)], 1)
    out = np.stack([np.cos(a), 0 * a, np.sin(a)], 1)
    h = (0.32 + rng.random((n, 1)) * 0.38) * s
    lean = (0.1 + rng.random((n, 1)) * 0.35) * s
    side = np.cross(out, [0, 1, 0]) * 0.035 * s
    t = [0, 0.45, 0.8, 1.0]
    dark, mid, light = (lin(v) for v in hue)
    V, N, C = [], [], []
    for q in t:
        c = base + np.array([0, 1, 0]) * h * q + out * lean * q * q
        w = side * (1 - q ** 1.6)
        V += [c - w, c + w]
        nn = unit(out * 0.5 + np.array([0, 0.9, 0]))
        N += [nn, nn]
        cc = np.tile(dark + (mid - dark) * min(q * 1.6, 1) + (light - mid) * max(0, q - 0.6), (n, 1))
        C += [cc, cc]
    k = len(t) * 2
    V, N, C = (np.stack(v, 1).reshape(-1, 3) for v in (V, N, C))
    f = np.array([[0, 1, 3], [0, 3, 2], [2, 3, 5], [2, 5, 4], [4, 5, 7], [4, 7, 6]])
    F = (np.arange(n)[:, None, None] * k + f[None]).reshape(-1, 3)
    m.add(V, N, V[:, [0, 1]] * 0.5, F, LEAF, C=np.clip(C, 0, 1))
