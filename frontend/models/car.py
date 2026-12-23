"""
The town car: a small, friendly hatchback of our own design. Forward is +x.

The body is carved: its outline from the side, from above and from the front
are blended into one shape, then the wheel arches, windows, door gaps and the
hollow inside are cut out of it, so every edge is naturally soft.
Nodes: body, glass is part of it, wheel_fl fr rl rr, steer.
"""
import math

import numpy as np

from kit import TAU, Model, Tone, curve, d_box, d_limb, d_poly, rect, rounded, smax, smin, spline
from store import letters

L0, L1 = -3.05, 3.1
WR = 0.64  # wheel radius
AX = (-1.92, 1.98)  # axles
HW = 1.36  # half width
CHROME = Tone(0xdfe3e8, "plain", 0.12, 1.0)
RUB = Tone(0x1c1d20, "rubber", 0.82)
TRIM = Tone(0x1b1d22, "plain", 0.5)
SEAT = Tone(0xc98b54, "leather", 0.55)
GLASS = Tone(0x9fb9c2, "plain", 0.03, skin="glass")
DASH = Tone(0x2a2d34, "plain", 0.6)
CARPET = Tone(0x3c3f47, "turf", 0.95)

# Seen from the side: the top of the bonnet, the roof and the tail; and the sill.
hood = curve([-3.1, -2.9, -2.4, -1.5, 0.0, 1.0, 1.6, 2.3, 2.75, 3.0, 3.15], [1.36, 1.5, 1.6, 1.64, 1.64, 1.62, 1.57, 1.42, 1.25, 1.06, 0.85])
roof = curve([-3.15, -3.0, -2.72, -2.35, -1.8, -0.8, 0.1, 0.55, 1.0, 1.5, 1.8], [0.9, 1.25, 1.78, 2.4, 2.68, 2.78, 2.72, 2.58, 2.15, 1.55, 1.05])
sill = curve([-3.1, -2.6, -1.0, 1.0, 2.6, 3.15], [0.68, 0.5, 0.42, 0.42, 0.48, 0.62])
# Seen from above: how wide it is along its length.
wide = curve([-3.1, -2.95, -2.5, -1.6, 0.0, 1.6, 2.5, 2.95, 3.15], [0.95, 1.13, 1.29, 1.36, 1.36, 1.34, 1.24, 1.02, 0.78])


def lower(x, y, z):
    z = np.abs(z)
    # Bulges at the waist, tucks in at the sill and shoulders.
    w = wide(x) - 0.10 * np.clip((y - 1.05) / 0.6, 0, 1.4) ** 2 - 0.10 * np.clip((0.95 - y) / 0.5, 0, 1.4) ** 2
    d = smax(z - w, (y - hood(x)) * 0.95, 0.16)
    d = smax(d, (sill(x) - y) * 0.98, 0.10)
    e = np.maximum(x - (L1 - 0.02 - 0.20 * (z / 1.2) ** 2 - 0.10 * np.clip(np.abs(y - 0.86) / 0.5, 0, 1.3) ** 2), (L0 + 0.03 + 0.14 * (z / 1.2) ** 2 + 0.07 * np.clip(np.abs(y - 0.95) / 0.5, 0, 1.3) ** 2) - x)
    return smax(d, e, 0.14)


def cabin(x, y, z):
    z = np.abs(z)
    w = 1.2 - 0.26 * np.clip((y - 1.55) / 1.1, -0.2, 1.2) - 0.07 * np.clip((x + 0.6) / 1.8, -1.2, 1.2) ** 2
    d = smax(z - w, (y - roof(x)) * 0.82, 0.2)
    return smax(np.maximum(d, np.maximum(x - 1.7, -3.02 - x)), 1.2 - y, 0.05)


def outer(x, y, z):
    return smin(lower(x, y, z), cabin(x, y, z), 0.07)


# The windows, from the side and from the front.
SIDE_F, _ = rounded([(-0.62, 1.74), (0.94, 1.74), (0.42, 2.4), (-0.62, 2.5)], [0.09, 0.12, 0.22, 0.09], 5)
SIDE_R, _ = rounded([(-2.2, 1.76), (-0.84, 1.74), (-0.84, 2.5), (-1.78, 2.42)], [0.12, 0.09, 0.09, 0.26], 5)
DOOR, _ = rounded([(-0.74, 0.56), (0.98, 0.56), (1.16, 1.0), (1.16, 1.66), (0.56, 2.46), (-0.74, 2.525)], [0.14, 0.12, 0.2, 0.12, 0.24, 0.1], 5)
DOOR2, _ = rounded([(-1.36, 1.26), (-0.74, 0.56), (-0.74, 2.525), (-1.86, 2.49), (-2.32, 1.76)], [0.4, 0.08, 0.1, 0.24, 0.16], 5)


def panes(x, y, z, grow=0.0):
    """Below zero inside any window opening."""
    az = np.abs(z)
    side = np.minimum(d_poly(x, y, SIDE_F), d_poly(x, y, SIDE_R))
    side = np.maximum(side, 0.62 - az)
    # The windscreen and the back window, cut from in front and behind.
    q = 1.02 - 0.24 * np.clip((y - 1.7) / 0.9, 0, 1)
    r = 0.14
    def pane(y0, y1):
        a, b = az - q + r, np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
        return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - r
    front = np.maximum(pane(1.74, 2.5), 0.3 - x)
    back = np.maximum(pane(1.82, 2.42), x + 2.0)
    return np.minimum(np.minimum(side, front), back) - grow


def arches(x, y, r):
    return np.minimum(np.hypot(x - AX[0], y - WR), np.hypot(x - AX[1], y - WR)) - r


def groove(d, w=0.017):
    return np.abs(d) - w


def skin(x, y, z):
    """The outside of the body with its wheel lips and lamp pods, before anything is cut out."""
    az = np.abs(z)
    d = outer(x, y, z)
    # Flared lips over the wheels.
    rr = np.minimum(np.hypot(x - AX[0], y - WR), np.hypot(x - AX[1], y - WR))
    lip = np.sqrt((rr - 0.83) ** 2 + ((az - wide(x) + 0.03) * 0.8) ** 2) - 0.065
    d = smin(d, np.where(y > 0.42, lip, 1.0), 0.06)
    # The headlamps sit in round pods with a hole for the bowl.
    px, py = x - 2.98, y - 1.1
    rad = np.hypot(py - px * 0.1, az - 0.84)
    return smin(d, smax(rad - 0.292, np.maximum(px, 2.2 - x), 0.03), 0.09)


def shell(x, y, z):
    az = np.abs(z)
    o = outer(x, y, z)
    d = smax(skin(x, y, z), -np.maximum(arches(x, y, 0.79), 0.72 - az), 0.03)
    rad = np.hypot(y - 1.1 - (x - 2.98) * 0.1, az - 0.84)
    d = smax(d, -np.maximum(rad - 0.262, 2.76 - x), 0.012)
    # Hollow: the cabin and everything under its floor stays closed.
    inner = np.maximum(np.maximum(o + 0.09, 0.62 - y), np.maximum(x - 1.42, -2.72 - x))
    inner = np.maximum(inner, -(np.maximum(arches(x, y, 0.88), 0.6 - az)))
    d = np.maximum(d, -inner)
    d = smax(d, -panes(x, y, z), 0.022)
    return d


# ---------- Clean lines on the body: gaps, rubbers, the gutter ----------

def onto(P, axis, sign, far=1.7, low=1.0):
    """Points set down on the body along one axis (0 x, 1 y, 2 z), coming from outside."""
    P = np.array(P, float)
    lo, hi = np.zeros(len(P)), np.full(len(P), far * 2.2)
    def d(t):
        Q = P.copy()
        Q[:, axis] = sign * t
        return skin(*Q.T)
    if axis == 1:
        lo[:] = low
    if axis == 0:
        lo[:] = 0.0
    for _ in range(40):
        mid = (lo + hi) / 2
        inside = d(mid) < 0
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    P[:, axis] = sign * (lo + hi) / 2
    return P


def dense(pts, step=0.04, closed=True):
    p = np.asarray(pts, float)
    if closed:
        p = np.vstack([p, p[:1]])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, L[-1], max(4, int(L[-1] / step)) + 1)[: -1 if closed else None]
    return np.stack([np.interp(t, L, p[:, k]) for k in range(p.shape[1])], 1)


def out_of(P):
    e = 0.004
    g = np.stack([skin(*(P + d).T) - skin(*(P - d).T) for d in np.eye(3) * e], -1)
    return g / np.linalg.norm(g, axis=1, keepdims=True)


def seam(m, P, tone, w=0.016, lip=0.014, closed=True, lift=0.006):
    """A gap between two panels: a dark line with a rounded lip of paint on either side."""
    n = out_of(P)
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    b = np.cross(t, n)
    if closed:
        P, n, b = (np.vstack([a, a[:1]]) for a in (P, n, b))
    k = len(P)
    def strip(rows, tone):
        A, N = [], []
        for off, up, tilt in rows:
            A.append(P + b * off + n * up)
            q = n + b * tilt
            N.append(q / np.linalg.norm(q, axis=1, keepdims=True))
        r = len(rows)
        i = np.arange(k * r).reshape(r, k)
        f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        F = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        A, N = np.concatenate(A), np.concatenate(N)
        from kit import _drop, _face_out
        m.add(A, N, np.zeros((len(A), 2)), _face_out(A, N, _drop(A, F)), tone)
    e = w + lip
    strip([(-e, lift * 0.4, 0.0), (-w - lip * 0.4, lift, 0.25), (-w, lift * 0.7, 1.4)], tone)
    strip([(-w, lift * 0.7, 0), (w, lift * 0.7, 0)], Tone(0x17090a, "clean", 0.9))
    strip([(w, lift * 0.7, -1.4), (w + lip * 0.4, lift, -0.25), (e, lift * 0.4, 0.0)], tone)


def lines(m, coat):
    side = lambda poly, s: onto(np.column_stack([dense(poly), np.zeros(len(dense(poly)))]), 2, s)
    arch = lambda P: P[np.minimum(np.hypot(P[:, 0] - AX[0], P[:, 1] - WR), np.hypot(P[:, 0] - AX[1], P[:, 1] - WR)) > 0.9]
    for s in (-1, 1):
        seam(m, side(DOOR, s), coat)
        # The back door meets the front one: only the rest of its edge is drawn.
        q = side(DOOR2, s)
        q = q[(q[:, 0] < -0.77)]
        i = int(np.argmax(np.linalg.norm(q - np.roll(q, 1, 0), axis=1)))
        q = np.roll(q, -i, 0)
        far = np.hypot(q[:, 0] - AX[0], q[:, 1] - WR) > 0.9
        run = [k for k in np.split(np.arange(len(q)), np.where(np.diff(far.astype(int)))[0] + 1) if far[k[0]] and len(k) > 3]
        for k in run:
            seam(m, q[k], coat, closed=False)
    a = np.linspace(0, TAU, 30, endpoint=False)
    seam(m, onto(np.column_stack([-2.7 + 0.12 * np.cos(a), 1.4 + 0.12 * np.sin(a), 0 * a]), 2, 1), coat, w=0.009)
    # The bonnet, seen from above: from the windscreen round the front and back again.
    front = 2.62
    z = lambda x: wide(np.asarray(x, float)) - 0.33
    xs = np.linspace(1.34, front - 0.22, 30)
    corner = [(front - 0.22 + 0.22 * math.sin(t), z(front - 0.22) - 0.22 + 0.22 * math.cos(t)) for t in np.linspace(0.15, math.pi / 2, 7)]
    half = [(x, float(z(x))) for x in xs] + corner
    plan = np.array(half + [(x, -q) for x, q in half[::-1]])
    plan = dense(plan, closed=False)
    seam(m, onto(np.column_stack([plan[:, 0], 0 * plan[:, 0], plan[:, 1]]), 1, 1, 1.4), coat, closed=False)
    # The tailgate, seen from behind.
    q, _ = rounded(rect(-0.94, 0.98, 0.94, 2.47), [0.14, 0.14, 0.26, 0.26], 6)
    q = dense(q)
    seam(m, onto(np.column_stack([0 * q[:, 0], q[:, 1], q[:, 0]]), 0, -1), coat)
    # Rubber round every window.
    sec = np.stack([np.cos(np.arange(10) / 10 * TAU), np.sin(np.arange(10) / 10 * TAU)], -1)
    def rubber(P, r=0.034):
        n = out_of(P)
        m.sweep(P - n * 0.004, sec * r, TRIM, sn=sec, closed=True)
    for s in (-1, 1):
        rubber(side(SIDE_F, s))
        rubber(side(SIDE_R, s))
    for (y0, y1), sg in (((1.74, 2.5), 1), ((1.82, 2.42), -1)):
        w = lambda y: 1.02 - 0.24 * np.clip((y - 1.7) / 0.9, 0, 1)
        q, _ = rounded([(-w(y0), y0), (w(y0), y0), (w(y1), y1), (-w(y1), y1)], 0.14, 6)
        q = dense(q)
        P = np.column_stack([0 * q[:, 0], q[:, 1], q[:, 0]])
        # (The slope is gentle here, so it is found going up and down as well as along.)
        rubber(onto(P, 0, sg))
    # A bright gutter where the roof's own colour begins.
    a = np.linspace(0, TAU, 150, endpoint=False)
    c = np.array([-0.95, 0.0])
    lo, hi = np.zeros(150), np.full(150, 3.0)
    for _ in range(40):
        r = (lo + hi) / 2
        inside = outer(c[0] + r * np.cos(a), np.full(150, 2.54), r * np.sin(a)) < 0
        lo, hi = np.where(inside, r, lo), np.where(inside, hi, r)
    r = (lo + hi) / 2
    m.sweep(np.column_stack([c[0] + r * np.cos(a), np.full(150, 2.54), r * np.sin(a)]), sec * 0.026, CHROME, sn=sec, closed=True)


def wheel(m, s):
    """Tyre, spoked rim, brake disc, bolts. Its axle is z; s says which side is outside."""
    with m.at(0, 0, 0, rx=math.pi / 2 * s):
        # The tyre: tread blocks stand between grooves; the sidewall bulges and carries a raised ring.
        def tread(y, a):
            row = np.where(np.abs(y) < 0.075, 0, 1)
            blk = np.sin(a * 34 + row * 1.6 + y * 9) > -0.55
            on = np.abs(y) < 0.165
            gap = (np.abs(np.abs(y) - 0.075) < 0.014)
            return np.where(on, np.where(gap | ~blk, -0.026, 0.0), 0.0)
        prof = [(0.40, -0.205), (0.47, -0.225), (0.55, -0.222), (0.60, -0.20), (0.628, -0.172), (0.638, -0.15), (0.64, -0.09), (0.64, -0.088), (0.64, -0.062), (0.64, -0.06), (0.641, 0.0), (0.64, 0.06), (0.64, 0.062), (0.64, 0.088), (0.64, 0.09), (0.638, 0.15), (0.628, 0.172), (0.60, 0.20), (0.55, 0.222), (0.47, 0.225), (0.40, 0.205)]
        m.lathe(None, RUB, smooth=prof, seg=136, bump=tread)
        for y in (0.224, -0.224):
            m.torus(0, y, 0, 0.535, 0.008, RUB, seg=48, tube=6)
        # The rim: a dish with a lip, five double spokes, a hub with a cap and bolts.
        m.lathe([(0.40, -0.2), (0.38, -0.16), (0.36, 0.06), (0.385, 0.15), (0.415, 0.2), (0.43, 0.215), (0.42, 0.226), (0.395, 0.215), (0.36, 0.14), (0.34, 0.06), (0.33, -0.18)], CHROME.but(r=0.2), r=0.012, n=2, seg=56)
        m.cyl(0, -0.1, 0, 0.27, 0.03, Tone(0x8a8f96, "plain", 0.35, 1.0), b=0.008, seg=36)
        for k in range(5):
            for e in (-0.085, 0.085):
                a = k / 5 * TAU
                with m.at(0, 0.12, 0, ry=-a):
                    p = [(0.06, 0.02, e * 0.5), (0.18, 0.035, e * 0.8), (0.29, 0.02, e * 1.1), (0.375, -0.01, e * 1.35)]
                    m.sweep(p, rounded(rect(-0.028, -0.035, 0.028, 0.03), 0.014, 3)[0], CHROME.but(r=0.18), sn=rounded(rect(-0.028, -0.035, 0.028, 0.03), 0.014, 3)[1], scale=[1.15, 1, 0.95, 1.1])
            with m.at(0, 0.145, 0, ry=-(k + 0.5) / 5 * TAU):
                m.cyl(0.075, 0, 0, 0.017, 0.028, CHROME, b=0.006, seg=6, n=1)
        m.lathe([(0.12, 0.05), (0.12, 0.15), (0.05, 0.17), (0, 0.172)], CHROME.but(r=0.2), r=0.02, seg=28)
        m.lathe([(0.052, 0.165), (0.052, 0.185), (0, 0.192)], Tone(0xd8362a, "plain", 0.3), r=0.008, seg=20)


def headlamp(m, x, y, z):
    """A chrome ring, a bowl that throws light back, a bulb, and a clear domed lens."""
    with m.at(x, y, z, rz=-math.pi / 2 + 0.1):
        m.lathe([(0.255, -0.16), (0.27, 0.02), (0.262, 0.06), (0.235, 0.075), (0.225, 0.05)], CHROME, r=0.014, n=3, seg=40)
        m.lathe(None, Tone(0xf2f5f8, "clean", 0.28, 0.85, g=0.04), smooth=[(0.232, 0.05), (0.225, 0.02), (0.18, -0.06), (0.12, -0.11), (0.05, -0.138), (0.0, -0.14)], seg=36)
        m.bulb(0, -0.07, 0, 0.045, 0, Tone(0xfff0cf, "plain", 0.3, g=1.0), seg=12, rings=8)
        m.lathe(None, Tone(0xf2f8fb, "plain", 0.03, skin="glass"), smooth=[(0.23, 0.05), (0.2, 0.085), (0.13, 0.112), (0.06, 0.122), (0, 0.124)], seg=36)


def build(m: Model, paint=0xe2492f, roof_c=0xfaf3e2):
    coat = Tone(paint, "clean", 0.38, 0.0, skin="coat")
    cream = np.array(Tone(roof_c).rgb)
    red = np.array(coat.rgb)

    def tint(P, N):
        # A cream roof above the drip line; dark inside.
        x, y, z = P.T
        o = outer(x, y, z)
        c = np.tile(red, (len(P), 1))
        c[o < -0.045] = (0.035, 0.036, 0.042)
        c[(arches(x, y, 0.83) < 0) & (np.abs(z) < wide(x) - 0.05) & (N[:, 1] < 0.4)] = (0.02, 0.02, 0.022)
        return c

    # The roof is a piece of its own, so its colour ends in a clean line under a bright gutter.
    fine = 0.0145
    line = 2.54
    m.carve(lambda x, y, z: np.maximum(shell(x, y, z), y - line), (L0 - 0.1, 0.3, -1.6), (L1 + 0.12, 2.62, 1.6), fine, coat, tris=40000, C=tint, even=0.24)
    cap = Tone(roof_c, "clean", 0.38, 0.0, skin="coat")
    def lid(P, N):
        c = np.tile(cream, (len(P), 1))
        c[outer(*P.T) < -0.045] = (0.55, 0.5, 0.42)
        return c
    m.carve(lambda x, y, z: np.maximum(shell(x, y, z), line - y), (-2.6, 2.4, -1.3), (1.2, 2.95, 1.3), fine * 1.2, cap, tris=5000, C=lid, even=0.24)
    with m.into("over"):
        lines(m, coat)
    # The windows themselves, set a little way in, and their black rubber edges.
    m.carve(lambda x, y, z: np.maximum(np.maximum(np.abs(outer(x, y, z) + 0.05) - 0.022, panes(x, y, z, 0.02)), 1.6 - y), (L0, 1.6, -1.5), (1.6, 2.75, 1.5), 0.02, GLASS, tris=6000)
    # The floor, tunnel and underside.
    m.box(-2.9, 0.4, -1.0, 5.75, 0.16, 2.0, TRIM, b=0.05)
    m.box(-2.45, 0.55, -1.12, 3.8, 0.1, 2.24, CARPET, b=0.03)
    m.rod([(-2.95, 0.42, 0.62), (-1.2, 0.36, 0.5), (0.6, 0.36, 0.45)], 0.05, Tone(0x8a8f96, "plain", 0.4, 1.0), seg=10)
    with m.at(-3.0, 0.42, 0.62, rz=math.pi / 2):
        m.lathe([(0.07, -0.1), (0.075, 0.12), (0.055, 0.12), (0.05, -0.05)], CHROME, r=0.008, seg=20)
    # Seats: cushions with rolled edges, headrests on posts; a bench behind.
    def seat(cx, cz, w):
        with m.at(cx, 0.62, cz):
            m.carve(lambda x, y, z: smin(d_box(x, y, z, (0.05, 0.3, 0), (0.42, 0.14, w), 0.12), d_box(x - (y - 0.7) * -0.22, y, z, (-0.42, 0.72, 0), (0.13, 0.52, w * 0.94), 0.12), 0.06) + 0.012 * np.cos(z * 21) * (np.abs(z) < w - 0.1), (-0.85, 0.05, -w - 0.1), (0.6, 1.35, w + 0.1), 0.03, SEAT, tris=2600)
            for e in ((0,) if w < 0.6 else (-0.5, 0.5)):
                m.rod([(-0.55, 1.2, e - 0.09), (-0.58, 1.36, e - 0.09)], 0.014, CHROME, seg=6)
                m.rod([(-0.55, 1.2, e + 0.09), (-0.58, 1.36, e + 0.09)], 0.014, CHROME, seg=6)
                m.carve(lambda x, y, z: d_box(x, y, z, (-0.6, 1.46, e), (0.075, 0.12, 0.2), 0.07), (-0.75, 1.3, e - 0.25), (-0.45, 1.62, e + 0.25), 0.024, SEAT, tris=600)
            m.box(-0.35, -0.02, -w + 0.05, 0.75, 0.2, 2 * w - 0.1, TRIM, b=0.03)
    seat(0.02, 0.52, 0.42)
    seat(0.02, -0.52, 0.42)
    seat(-1.42, 0.0, 0.95)
    m.box(-2.72, 1.5, -0.92, 0.72, 0.06, 1.84, DASH, b=0.02)
    # The dashboard: a padded top, dials with needles, a radio, a glovebox, vents.
    m.carve(lambda x, y, z: smax(d_box(x + (y - 1.4) * 0.35, y, z, (1.2, 1.36, 0), (0.24, 0.24, 1.02), 0.1), -d_box(x, y, z, (0.86, 1.2, 0), (0.18, 0.13, 0.9), 0.05), 0.04), (0.8, 1.0, -1.1), (1.6, 1.7, 1.1), 0.028, DASH, tris=3600)
    for dz, r in ((0.40, 0.12), (0.64, 0.12)):
        with m.at(0.955, 1.46, dz, rz=math.pi / 2 - 0.3):
            m.lathe([(r + 0.012, -0.02), (r + 0.012, 0.016), (r - 0.006, 0.016), (r - 0.012, 0.0), (0, 0)], CHROME, r=0.004, n=2, seg=26)
            m.cyl(0, -0.004, 0, r - 0.012, 0.008, Tone(0xf6efdc, "plain", 0.5, g=0.12), b=0.001, seg=24)
            for k in range(9):
                a = -0.75 * math.pi + k / 8 * 1.5 * math.pi
                m.cbox(math.cos(a) * r * 0.72, 0.004, math.sin(a) * r * 0.72, 0.012, 0.004, 0.012, TRIM, b=0.001)
            m.rod([(0, 0.01, 0), (r * 0.6, 0.01, r * 0.25)], 0.005, Tone(0xe2492f, "plain", 0.4), seg=5)
    m.box(0.93, 1.3, -0.16, 0.05, 0.16, 0.34, TRIM, b=0.012)
    for q in (-0.1, 0.12):
        with m.at(0.925, 1.38, q, rz=math.pi / 2):
            m.cyl(0, 0, 0, 0.026, 0.03, CHROME, b=0.006, seg=12)
    m.rod(spline([(0.45, 0.66, 0.0), (0.5, 0.95, 0.0), (0.42, 1.12, 0.0)], 4), 0.014, CHROME, seg=6)
    m.ball(0.42, 1.14, 0.0, 0.045, TRIM, seg=12, rings=8)
    with m.into("steer", (0.72, 1.44, 0.52)):
        with m.at(0.72, 1.44, 0.52, rz=math.pi / 2 - 0.42):
            m.torus(0, 0, 0, 0.27, 0.026, Tone(0x5c3a22, "leather", 0.5), seg=44, tube=12)
            for k in range(3):
                a = math.pi / 2 + k * TAU / 3
                m.rod([(0, -0.03, 0), (math.cos(a) * 0.26, 0, math.sin(a) * 0.26)], 0.017, CHROME, seg=8)
            m.lathe([(0.07, -0.05), (0.07, 0.0), (0, 0.02)], TRIM, r=0.015, seg=20)
    m.rod([(0.75, 1.4, 0.52), (1.15, 1.22, 0.52)], 0.03, TRIM, seg=8)
    with m.at(0.72, 2.36, 0, rz=0.15):
        m.box(-0.02, -0.06, -0.2, 0.04, 0.12, 0.4, TRIM, b=0.018)
        m.rod([(0.02, 0.02, 0), (0.0, 0.16, 0)], 0.012, TRIM, seg=6)
    # Lights.
    for s in (-1, 1):
        headlamp(m, 2.95, 1.1, s * 0.84)
        with m.at(2.98, 0.74, s * 0.8, rz=-math.pi / 2, ry=0):
            m.lathe([(0.085, -0.08), (0.085, 0.0), (0.07, 0.012)], CHROME, r=0.008, seg=20)
            m.lathe([(0.075, -0.02), (0.07, 0.025), (0, 0.035)], Tone(0xff9a2e, "plain", 0.15, g=0.1), r=0.015, seg=20)
        # Tail lamps: a chrome surround, a ribbed red lens with an amber and a white part.
        with m.at(-2.9, 1.12, s * 1.0, ry=-math.pi / 2 - s * 0.22):
            m.slab(rect(-0.13, -0.27, 0.13, 0.27), -0.08, 0.12, CHROME, b=0.02, r=0.08, n=4)
            for (y0, y1, c, g) in ((0.02, 0.23, 0xd8281c, 0.5), (-0.1, 0.0, 0xff9a2e, 0.1), (-0.23, -0.12, 0xf4f1ea, 0.1)):
                m.slab(rect(-0.095, y0, 0.095, y1), 0.0, 0.07, Tone(c, "plain", 0.12, g=g), b=0.018, r=0.03, n=3, back=False)
    # The grille: a chrome frame with slats and our own badge.
    with m.at(2.98, 0.93, 0, ry=math.pi / 2):
        m.slab(rect(-0.52, -0.15, 0.52, 0.15), -0.1, 0.15, CHROME, holes=[rect(-0.48, -0.11, 0.48, 0.11)], b=0.014, r=0.09, hr=0.07, n=4)
        m.slab(rect(-0.49, -0.12, 0.49, 0.12), -0.1, 0.05, Tone(0x0c0d10, "plain", 0.8), b=0.01, r=0.07, n=3, back=False)
        for k in range(5):
            m.box(-0.48, -0.092 + k * 0.042, -0.05, 0.96, 0.014, 0.07, CHROME, b=0.005)
        with m.at(0, 0.0, 0.055, rx=math.pi / 2):
            m.cyl(0, -0.02, 0, 0.085, 0.03, CHROME, b=0.01, seg=28)
            m.cyl(0, 0.004, 0, 0.068, 0.012, Tone(0x2f7fe6, "plain", 0.25), b=0.003, seg=28)
        for k in range(3):
            m.box(-0.032 + k * 0.022, -0.03, 0.07, 0.014, 0.02 + k * 0.018, 0.006, Tone(0xffffff, "plain", 0.4), b=0.002)
    # Bumpers wrap round the corners, on brackets, with rubber strips and end caps.
    def bumper(x0, sgn, y):
        zs = np.linspace(-1.2, 1.2, 25)
        p = np.stack([x0 - sgn * (0.30 * np.abs(zs / 1.2) ** 2.6 + 0.1 * (np.abs(zs) > 1.15)), np.full_like(zs, y), zs], -1)
        sec, sn = rounded([(-0.045, -0.1), (0.04, -0.1), (0.055, 0.0), (0.04, 0.1), (-0.045, 0.1)], 0.03, 3)
        m.sweep(p, sec * (1, 1), CHROME, sn=sn, fixed=True)
        q = p + np.array([sgn * 0.05, 0, 0])
        s2, n2 = rounded(rect(-0.02, -0.028, 0.02, 0.028), 0.014, 3)
        m.sweep(q[2:-2], s2, TRIM, sn=n2, fixed=True)
        for z in (-0.6, 0.6):
            m.cbox(x0 - sgn * 0.14, y - 0.05, z, 0.22, 0.1, 0.12, TRIM, b=0.02)
            m.cbox(x0 + sgn * 0.02, y - 0.12, z, 0.13, 0.26, 0.09, CHROME, b=0.035)
    bumper(3.17, 1, 0.56)
    bumper(-3.13, -1, 0.6)
    # Plates with our own marks.
    for x, y, t in ((3.26, 0.56, 1), (-3.02, 0.86, -1)):
        with m.at(x, y, 0, ry=math.pi / 2 * t):
            m.slab(rect(-0.36, -0.09, 0.36, 0.09), -0.02, 0.03, Tone(0xf6f4ee if t > 0 else 0xf7c531, "plain", 0.45), b=0.008, r=0.025, n=3)
            m.slab(rect(-0.345, -0.075, 0.345, 0.075), 0.002, 0.01, TRIM, holes=[rect(-0.335, -0.065, 0.335, 0.065)], b=0.002, r=0.018, n=2, back=False)
            letters(m, "STK 25", 0, 0.0, 0.008, 0.14, TRIM, depth=0.012, bevel=0.0, spread=1.1)
            for e in (-0.31, 0.31):
                with m.at(e, 0, 0.01, rx=math.pi / 2):
                    m.cyl(0, 0, 0, 0.012, 0.008, CHROME, b=0.003, seg=8, n=1)
    for s in (-1, 1):
        # Door handles, mirrors, and a bright strip along the waist.
        for x in (-0.5, -1.62):
            z = wide(np.array([x]))[0] - 0.05
            m.rod(spline([(x - 0.13, 1.44, s * (z - 0.02)), (x - 0.11, 1.45, s * (z + 0.055)), (x + 0.11, 1.45, s * (z + 0.055)), (x + 0.13, 1.44, s * (z - 0.02))], 4), 0.022, CHROME, seg=8)
        with m.at(0.86, 1.78, s * 1.2):
            m.rod(spline([(0.05, -0.12, -s * 0.06), (0.04, 0.0, s * 0.08), (0.02, 0.06, s * 0.2)], 4), 0.026, TRIM, seg=8)
            m.carve(lambda x, y, z: smax(np.sqrt(((x - 0.02) / 0.8) ** 2 + ((y - 0.12) / 1.0) ** 2 + ((z - s * 0.3) / 1.25) ** 2) - 0.13, -0.045 - x, 0.02), (-0.15, -0.05, s * 0.3 - 0.22), (0.2, 0.3, s * 0.3 + 0.22), 0.016, coat, tris=900)
            with m.at(-0.047, 0.12, s * 0.3, ry=-math.pi / 2):
                m.slab(ngon_oval(0.125, 0.095), -0.01, 0.014, Tone(0xdfe9f0, "plain", 0.02, 1.0), b=0.003, r=0.02, n=2, back=False)
        xs = np.linspace(-2.6, 2.5, 40)
        ok = [(x, 1.02, s * (wide(np.array([x]))[0] + 0.004)) for x in xs if min(abs(x - AX[0]), abs(x - AX[1])) > 0.96]
        for part in (ok[: sum(1 for p in ok if p[0] < AX[0])], [p for p in ok if AX[0] < p[0] < AX[1]], [p for p in ok if p[0] > AX[1]]):
            if len(part) > 1:
                m.rod(part, 0.022, CHROME, seg=8)
        # Wipers lie on the glass.
        on = lambda x, up=0.03: roof(np.array([x]))[0] + up
        m.rod(spline([(1.5, on(1.5, 0.05), s * 0.42 + 0.2), (1.3, on(1.3, 0.05), s * 0.4 + 0.08), (1.05, on(1.05, 0.045), s * 0.4 - 0.14)], 4), 0.014, TRIM, seg=6)
        m.rod(spline([(x, on(x), s * 0.4 + 0.1 - (1.3 - x) * 0.95) for x in (1.36, 1.2, 1.05, 0.9, 0.78)], 3), 0.014, TRIM, seg=6)
    m.rod(spline([(-1.9, 2.62, 0.55), (-2.1, 2.95, 0.55), (-2.5, 3.55, 0.55)], 4), 0.011, CHROME, seg=6)
    m.ball(-2.5, 3.56, 0.55, 0.02, CHROME, seg=8, rings=6)
    # Three studs on the roof, where a rack would bolt on.
    for x in (-1.3, -0.7, -0.1):
        for z in (-0.32, 0.32):
            y = roof(np.array([x]))[0]
            m.stud(x, y - 0.03, z, Tone(roof_c, "clean", 0.35, skin="coat"), r=0.17, h=0.09, seg=24)
    # Wheels, each its own part.
    for nm, x, s in (("wheel_fl", AX[1], -1), ("wheel_fr", AX[1], 1), ("wheel_rl", AX[0], -1), ("wheel_rr", AX[0], 1)):
        with m.at(x, WR, s * 1.1):
            with m.into(nm):
                wheel(m, s)


def ngon_oval(a, b, n=20):
    return [(a * math.cos(k / n * TAU), b * math.sin(k / n * TAU)) for k in range(n)]
