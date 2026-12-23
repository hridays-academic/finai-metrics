"""
The four cars on the mansion's drive: our own designs, no maker's name, badge or shape. Each faces +x, about
8 units long. Nodes: car0-3, each with two doors (hinged at the front, they lift) and lamps that flash.
"""
import math

import numpy as np

import car as C
import kit
from kit import TAU, Tone, curve, d_poly, rounded, rect, smax, smin, spline

CARBON = Tone(0x1a1c21, "weave", 0.34)
BLACKT = Tone(0x0b0c0f, "clean", 0.8)
GLASS = Tone(0x101a24, "clean", 0.04, skin="coat")
CHROME = Tone(0xdfe3e8, "clean", 0.14, 1.0)
DARKM = Tone(0x4a4e57, "clean", 0.3, 0.9)
RUB = Tone(0x1c1d20, "rubber", 0.84)
HEAD = Tone(0xf4f8ff, "clean", 0.1, g=0.75)
TAIL = Tone(0xe0241c, "clean", 0.15, g=0.7)
HOT = Tone(0xffffff, "clean", 0.2, g=1.0)
HOTR = Tone(0xff4030, "clean", 0.2, g=1.0)
X0, X1, SILL = -4.0, 4.0, 0.3


def line_(keys):
    k = np.array(keys, float)
    return lambda x: np.interp(x, k[:, 0], k[:, 1])


class Super:
    def __init__(s, body, deck, edge, half, tuck, axles, wheel, cab, base, top, roof, door, sharp=False, spokes=5, rims=DARKM, calliper=0xf5c21a, second=None, seat=0xb8482a):
        f = line_ if sharp else (lambda k: curve(*np.array(k, float).T))
        s.body, s.second, s.rims, s.spokes, s.calliper, s.seat = body, second or CARBON, rims, spokes, calliper, seat
        s.deck, s.edge, s.half = f(deck), f(edge), f(half)
        s.tuck, s.ax, s.wr, s.sharp = tuck, axles, wheel, sharp
        s.c0, s.c1, s.base = cab[0], cab[1], base
        s.roof, s.topw = curve(*np.array(roof, float).T), curve(*np.array(top, float).T)
        s.d0, s.d1 = door
        s.k = 0.045 if sharp else 0.13

    def top(s, x, z):
        w = s.half(x)
        t = np.clip((np.abs(z) - w * 0.24) / np.maximum(w * 0.46, 0.05), 0, 1)
        t = t if s.sharp else t * t * (3 - 2 * t)
        return s.deck(x) + (s.edge(x) - s.deck(x)) * t

    def low(s, x, y, z):
        az = np.abs(z)
        w = s.half(x)
        e, d = s.edge(x), s.deck(x)
        a, b = w * 0.24, w * 0.7
        t = np.clip((az - a) / np.maximum(b - a, 0.05), 0, 1)
        t = t if s.sharp else t * t * (3 - 2 * t)
        top = d + (e - d) * t
        mid = 0.42 + (e - 0.42) * 0.42
        side = w * (1 - 0.055 * np.clip((y - mid) / np.maximum(e - mid, 0.1), 0, 1.6) ** 2 - 0.05 * np.clip((mid - y) / 0.35, 0, 1.3) ** 2)
        q = smax(az - side, (y - top) * 0.9, s.k)
        nose = x - (X1 - 0.02 - 0.34 * (az / np.maximum(s.half(np.full_like(x, 3.4)), 0.3)) ** 2.4 - 0.12 * np.clip((y - 0.5) / 0.4, 0, 1.5))
        tail = (X0 + 0.02 + 0.2 * (az / 1.6) ** 2.6 + 0.16 * np.clip((0.75 - y) / 0.4, 0, 1.2)) - x
        q = smax(q, np.maximum(nose, tail), s.k * 0.8)
        return smax(q, SILL - y - 0.0, 0.05)

    def cabin(s, x, y, z):
        az = np.abs(z)
        b = np.minimum(s.edge(x), s.roof(x)) - 0.05
        r = np.maximum(s.roof(x), b + 0.02)
        t = np.clip((y - b) / np.maximum(r - b, 0.05), -0.3, 1.1)
        wb = np.minimum(s.base, s.half(x) * 0.9)
        w = wb + (np.minimum(s.topw(x), wb) - wb) * t
        q = smax((az - w) * 0.93, (y - r) * 0.86, 0.15)
        return smax(np.maximum(q, np.maximum(x - s.c1, s.c0 - x)), 0.8 - y, 0.04)

    def outer(s, x, y, z):
        d = smin(s.low(x, y, z), s.cabin(x, y, z), 0.045)
        rr = np.minimum(np.hypot(x - s.ax[0], y - s.wr[0]) - s.wr[0], np.hypot(x - s.ax[1], y - s.wr[1]) - s.wr[1])
        lip = np.sqrt((rr - 0.16) ** 2 + ((np.abs(z) - s.half(x) + 0.05) * 0.8) ** 2) - 0.055
        return smin(d, np.where(y > 0.42, lip, 1.0), 0.05)

    def arches(s, x, y, grow):
        return np.minimum(np.hypot(x - s.ax[0], y - s.wr[0]) - s.wr[0], np.hypot(x - s.ax[1], y - s.wr[1]) - s.wr[1]) - grow

    def shapes(s):
        """The outlines cut into the body, from the side and from above."""
        rail = lambda x: float(s.roof(x)) - 0.13
        waist = lambda x: float(min(s.edge(x), s.roof(x))) + 0.07
        xs = np.linspace(s.c0 + 0.35, s.c1 - 0.42, 26)
        ok = [x for x in xs if rail(x) - waist(x) > 0.05]
        s.side = np.array([(x, waist(x)) for x in ok] + [(x, rail(x)) for x in ok[::-1]])
        d0, d1 = s.d0, s.d1
        top = [x for x in np.linspace(d0, d1, 14) if rail(x) > float(s.edge(x)) + 0.14]
        s.door = np.array([(d0 + 0.1, 0.46), (d1 - 0.16, 0.46), (d1, 0.72), (d1, float(s.edge(d1)) - 0.04)] + [(x, rail(x) + 0.05) for x in top[::-1]] + [(d0, 0.7)])

    def pane(s, x, y, z, grow=0.0):
        az = np.abs(z)
        b = np.minimum(s.edge(x), s.roof(x))
        wb = np.minimum(s.base, s.half(x) * 0.9)
        t = np.clip((y - b) / np.maximum(s.roof(x) - b, 0.05), 0, 1)
        w = wb + (np.minimum(s.topw(x), wb) - wb) * t
        side = np.maximum(d_poly(x, y, s.side), w * 0.72 - az)
        pillar = np.minimum(np.abs(x - s.d0 + 0.05) - 0.05, 9)
        side = np.maximum(side, -pillar)
        peak = s.r1
        front = np.maximum(np.maximum(az - w + 0.13, np.maximum(peak - x, x - s.c1 + 0.14)), b + 0.06 - y)
        back = np.maximum(np.maximum(az - w + 0.2, np.maximum(x - s.r0, s.c0 + 0.3 - x)), b + 0.05 - y)
        return np.minimum(np.minimum(side, front), back) - grow

    def in_door(s, x, y, z, grow=0.0):
        return np.maximum(d_poly(x, y, s.door) - grow, 0.62 - np.abs(z))

    def onto(s, P, axis, sign, up=0.0):
        C.skin = s.outer
        P = C.onto(np.array(P, float), axis, sign, 2.4, 0.36)
        return P + C.out_of(P) * up if up else P

    def build(s, m, i, trim):
        s.shapes()
        name = f"car{i}"
        with m.into(name):
            def hollow(x, y, z):
                o = s.outer(x, y, z)
                return np.maximum(np.maximum(o + 0.13, 0.4 - y), np.maximum(x - s.d1 - 0.5, s.d0 - 0.5 - x))
            def solid(x, y, z):
                d = smax(s.outer(x, y, z), -np.maximum(np.maximum(s.arches(x, y, 0.09), 0.86 - np.abs(z)), y - s.top(x, z) + 0.075), 0.02)
                d = smax(d, -np.maximum(np.abs(s.outer(x, y, z)) - 0.06, s.pane(x, y, z)), 0.012)
                d = np.maximum(d, -np.maximum(s.in_door(x, y, z, 0.014), -s.outer(x, y, z) - 0.14))
                return np.maximum(d, -hollow(x, y, z))
            paint = np.array(s.body.rgb)
            def tint(P, N):
                x, y, z = P.T
                c = np.tile(paint, (len(P), 1))
                o = s.outer(x, y, z)
                c[o < -0.05] = (0.012, 0.012, 0.014)
                return c
            m.carve(solid, (X0 - 0.1, 0.25, -2.0), (X1 + 0.1, 2.35, 2.0), 0.042, s.body, tris=6800, C=tint, even=0.5)
            m.carve(lambda x, y, z: np.maximum(np.maximum(np.abs(s.outer(x, y, z) + 0.055) - 0.025, s.pane(x, y, z, 0.03)), -s.in_door(x, y, z, 0.0)), (s.c0, 0.9, -1.4), (s.c1, 2.3, 1.4), 0.045, GLASS, tris=1100)
            # Inside: two seats, a dashboard, a wheel.
            for q in (-1, 1):
                L = Tone(s.seat, "leather", 0.55)
                cx = (s.d0 + s.d1) / 2 - 0.35
                m.box(cx - 0.3, 0.42, q * 0.5 - 0.28, 0.85, 0.24, 0.56, L, b=0.09, n=2)
                with m.at(cx - 0.3, 0.55, q * 0.5, rz=0.32):
                    m.box(-0.1, 0, -0.27, 0.2, 0.86, 0.54, L, b=0.09, n=2)
            m.box(s.d1 - 0.35, 0.75, -1.0, 0.4, 0.26, 2.0, BLACKT, b=0.06)
            with m.at(s.d1 - 0.5, 0.98, 0.5, rz=-1.15):
                m.torus(0, 0, 0, 0.17, 0.025, BLACKT, seg=20, tube=6)
            # A flat floor, sills, the wheels.
            m.box(X0 + 0.3, 0.14, -s.half(0.0) + 0.16, X1 - X0 - 0.55, 0.2, s.half(0.0) * 2 - 0.32, BLACKT, b=0)
            a, b = s.ax[0] + s.wr[0] + 0.15, s.ax[1] - s.wr[1] - 0.15
            for q in (-1, 1):
                m.box(a, 0.17, q * (s.half(0.0) - 0.07) - 0.14, b - a, 0.16, 0.28, s.second, b=0.05, n=2)
            for q, r in zip(s.ax, s.wr):
                for sg in (-1, 1):
                    s.wheel(m, q, r, sg * (float(s.half(q)) - 0.24), sg)
            s.seams(m)
            s.seals(m)
            trim(m, s)
            for q in (-0.5, 0.22):  # wipers at rest
                x = s.c1 - 0.2
                m.rod(s.onto([(x, 0, q), (x - 0.22, 0, q + 0.28), (x - 0.4, 0, q + 0.55)], 1, 1, 0.03), 0.014, BLACKT, seg=4)
            # A plain number plate each end.
        for sg, nm in ((1, "l"), (-1, "r")):
            hinge = (s.d1 - 0.05, float(s.edge(s.d1)) - 0.1, sg * float(s.half(s.d1)) * 0.9)
            with m.into(f"{name}door{nm}", pivot=hinge, parent=name):
                half = lambda x, y, z, sg=sg: np.maximum(np.maximum(s.outer(x, y, z), -s.outer(x, y, z) - 0.1), np.maximum(s.in_door(x, y, z), -sg * z))
                def leaf(x, y, z):
                    return smax(half(x, y, z), -np.maximum(np.abs(s.outer(x, y, z)) - 0.06, s.pane(x, y, z)), 0.012)
                def tint2(P, N):
                    c = np.tile(paint, (len(P), 1))
                    o = s.outer(*P.T)
                    c[o < -0.05] = (0.012, 0.012, 0.014)
                    return c
                lo, hi = (s.d0 - 0.15, 0.35, 0.5 if sg > 0 else -2.0), (s.d1 + 0.15, 2.3, 2.0 if sg > 0 else -0.5)
                m.carve(leaf, lo, hi, 0.036, s.body, tris=1500, C=tint2, even=0.5)
                m.carve(lambda x, y, z: np.maximum(np.maximum(np.abs(s.outer(x, y, z) + 0.055) - 0.025, s.pane(x, y, z, 0.03)), np.maximum(s.in_door(x, y, z), -sg * z)), lo, hi, 0.04, GLASS, tris=300)
                mx = s.d1 - 0.1
                p = s.onto([(mx, float(s.edge(mx)) - 0.1, 0)], 2, sg)[0]
                q = p + (-0.12, 0.27, sg * 0.24)
                m.rod(spline([p + (0, 0, -sg * 0.03), p + (-0.02, 0.12, sg * 0.1), q], 4), 0.032, CARBON, seg=6)
                m.ball(*(q + (0, 0.03, sg * 0.08)), 0.13, s.second if s.second.skin == "coat" else s.body, sx=1.1, sy=0.72, sz=1.35, seg=14, rings=9)
                m.box(q[0] - 0.15, q[1] - 0.04, q[2] + sg * 0.08 - 0.14, 0.02, 0.13, 0.28, CHROME, b=0.006)
                h = s.onto([(x, float(s.edge(s.d0)) - 0.24, 0) for x in np.linspace(s.d0 + 0.14, s.d0 + 0.5, 4)], 2, sg, 0.012)
                m.rod(h, 0.022, s.second, seg=6)
        with m.into(f"{name}flash", parent=name):
            for sg in (-1, 1):
                p = s.onto([(3.35, 0, sg * float(s.half(3.35)) * 0.8)], 1, 1, 0.02)[0]
                m.ball(*p, 0.26, HOT, sy=0.4, sz=0.8, seg=10, rings=6)
                p = s.onto([(0, float(s.edge(-3.9)) - 0.2, sg * float(s.half(-3.9)) * 0.72)], 0, -1, 0.02)[0]
                m.ball(*p, 0.2, HOTR, sx=0.3, sy=0.5, sz=1.6, seg=10, rings=6)

    def seals(s, m):
        """Rubber round every window, and a roof of its own colour between the front and back glass."""
        n = len(s.side) // 2
        low, high = s.side[:n], s.side[n:][::-1]
        for part in (low[:, 0] > s.d0 + 0.02, low[:, 0] < s.d0 - 0.1):
            if part.sum() < 3:
                continue
            q = np.vstack([low[part], high[part][::-1]])
            q = np.vstack([np.linspace(a, b, 3)[:-1] for a, b in zip(q, np.roll(q, -1, 0))])
            for g in (-1, 1):
                m.rod(s.onto(np.column_stack([q, 0 * q[:, 0]]), 2, g, 0.004), 0.026, BLACKT, seg=5, closed=True)
        wide = lambda x, k: float(min(s.topw(x), s.base)) - k
        def ring(x0, x1, k0, k1, n=7):
            xs = np.linspace(x0, x1, n)
            z = [wide(x, k0 + (k1 - k0) * i / (n - 1)) for i, x in enumerate(xs)]
            q = np.array([(x, 0, w) for x, w in zip(xs, z)] + [(x, 0, -w) for x, w in list(zip(xs, z))[::-1]])
            return np.vstack([np.linspace(a, b, 5)[:-1] if abs(a[2] - b[2]) > 0.6 else a[None] for a, b in zip(q, np.roll(q, -1, 0))])
        for q in (ring(s.r1 + 0.02, s.c1 - 0.16, 0.13, 0.16), ring(s.c0 + 0.32, s.r0 - 0.02, 0.2, 0.2)):
            m.rod(s.onto(q, 1, 1, 0.004), 0.026, BLACKT, seg=5, closed=True)
        for g in (-1, 1):  # the posts beside the front and back glass
            for x0, x1, k, r in ((s.r1 - 0.05, s.c1 - 0.02, 0.06, 0.062), (s.c0 + 0.2, s.r0 + 0.05, 0.12, 0.058)):
                xs = np.linspace(x0, x1, 10)
                m.rod(s.onto([(x, 0, g * wide(x, k)) for x in xs], 1, 1, -0.02), r, s.body, seg=8)
        if s.second is not s.body:
            q = ring(s.r0 + 0.07, s.r1 - 0.06, 0.08, 0.06)
            s.patch(m, q, 1, 1, s.second, 0.014, 5)
            m.rod(s.onto(q, 1, 1, 0.01), 0.012, BLACKT, seg=4, closed=True)

    def seams(s, m):
        C.skin = s.outer
        tone = s.body
        far = lambda P: P[s.arches(P[:, 0], P[:, 1], 0.2) > 0] if False else P
        for sg in (-1, 1):  # bonnet edges and the tail lid
            for x0, x1, k in ((s.c1 + 0.12, 3.35, 0.5), (s.c0 - 0.7, s.c0 + 0.25, 0.55)):
                if x1 - x0 < 0.3:
                    continue
                xs = np.linspace(x0, x1, 12)
                P = s.onto([(x, 0, sg * float(s.half(x)) * k) for x in xs], 1, 1)
                C.seam(m, P, tone, w=0.011, lip=0.01, closed=False)
            P = s.onto([(3.35, 0, sg * u * float(s.half(3.35)) * 0.5) for u in np.linspace(0.02, 1, 8)], 1, 1)
            C.seam(m, P, tone, w=0.011, lip=0.01, closed=False)
        a = np.linspace(0, TAU, 20, endpoint=False)
        C.seam(m, s.onto(np.column_stack([s.ax[0] + 0.95 + 0.1 * np.cos(a) - 0.6 + 0.6, float(s.edge(s.ax[0] + 0.95)) - 0.2 + 0.1 * np.sin(a), 0 * a]), 2, 1), tone, w=0.008, lip=0.008)

    def wheel(s, m, x, r, z, sg):
        w = 0.5
        with m.at(x, r, z, rx=math.pi / 2 * sg):
            m.lathe(None, RUB, smooth=[(r * 0.76, -w * 0.5), (r * 0.9, -w * 0.52), (r * 0.98, -w * 0.44), (r, -w * 0.34), (r, -w * 0.12), (r * 0.985, -w * 0.1), (r * 0.985, -w * 0.06), (r, -w * 0.04), (r, w * 0.04), (r * 0.985, w * 0.06), (r * 0.985, w * 0.1), (r, w * 0.12), (r, w * 0.34), (r * 0.98, w * 0.44), (r * 0.9, w * 0.52), (r * 0.76, w * 0.5)], seg=32)
            m.lathe([(r * 0.78, w * 0.5), (r * 0.8, w * 0.54), (r * 0.74, w * 0.52), (r * 0.72, w * 0.1), (0, w * 0.04)], s.rims, r=0.012, n=1, seg=28)
            m.lathe([(r * 0.56, w * 0.08), (r * 0.56, w * 0.17), (r * 0.3, w * 0.17)], Tone(0xaab0b8, "clean", 0.34, 1.0), r=0.006, n=1, seg=26)
            m.box(r * 0.2, w * 0.05, -r * 0.27, r * 0.38, w * 0.24, r * 0.5, Tone(s.calliper, "clean", 0.35), b=0.03)
            n = s.spokes
            for i in range(n):
                for e in ((-1, 1) if n < 9 else (0,)):
                    a = i / n * TAU + e * (0.13 if n < 7 else 0.09)
                    b = i / n * TAU + e * (0.2 if n < 7 else 0.13)
                    P = [(math.cos(a) * r * 0.1, w * 0.42, math.sin(a) * r * 0.1), (math.cos(a) * r * 0.4, w * 0.44, math.sin(a) * r * 0.4), (math.cos(b) * r * 0.76, w * 0.5, math.sin(b) * r * 0.76)]
                    m.sweep(P, rect(-0.026, -0.03, 0.026, 0.02), s.rims, caps=False)
            m.lathe([(r * 0.17, w * 0.36), (r * 0.17, w * 0.47), (r * 0.08, w * 0.5), (0, w * 0.5)], s.rims, r=0.012, n=1, seg=16)
            m.cyl(0, w * 0.5, 0, r * 0.07, 0.03, Tone(s.calliper, "clean", 0.35), seg=6, n=1, b=0.008)

    # ---------- Things laid on the body ----------

    def patch(s, m, ring, axis, sign, tone, up=0.01, fine=3):
        """A flat shape pressed on to the body: ring is its outline (points with any height along the axis)."""
        ring = np.array(ring, float)
        c = ring.mean(0)
        rows = [c + (ring - c) * k for k in np.linspace(1, 0, fine + 1)[:-1]] + [c[None]]
        P = s.onto(np.vstack(rows), axis, sign, up)
        N = C.out_of(P - 0)
        n = len(ring)
        F = []
        for r in range(fine - 1):
            for i in range(n):
                j = (i + 1) % n
                F += [[r * n + i, r * n + j, (r + 1) * n + j], [r * n + i, (r + 1) * n + j, (r + 1) * n + i]]
        F += [[(fine - 1) * n + i, (fine - 1) * n + (i + 1) % n, fine * n] for i in range(n)]
        m.add(P, N, P[:, :2] * 0.5, kit._face_out(P, N, np.array(F)), tone)

    def strip(s, m, x0, x1, z, w, tone, up=0.012, n=16):
        """A stripe along the car, seen from above."""
        xs = np.linspace(x0, x1, n)
        A = s.onto([(x, 0, z - w / 2) for x in xs], 1, 1, up)
        B = s.onto([(x, 0, z + w / 2) for x in xs], 1, 1, up)
        P = np.vstack([A, B])
        N = C.out_of(P)
        F = np.array([[i, i + 1, n + i + 1] for i in range(n - 1)] + [[i, n + i + 1, n + i] for i in range(n - 1)])
        with m.into(m.node + "-over", parent=m.node):  # (so it throws no shade on the paint under it)
            m.add(P, N, P[:, [0, 2]] * 0.5, kit._face_out(P, N, F), tone)

    def line(s, m, pts, axis, sign, tone, r=0.022, up=0.012, seg=6, n=4):
        m.rod(s.onto(spline(pts, n) if len(pts) > 2 else pts, axis, sign, up), r, tone, seg=seg)

    def mouth(s, m, z, y, w, h, bars=4, tone=BLACKT, sign=1):
        """An opening in the nose or tail with thin blades across it."""
        q, _ = rounded(rect(z - w / 2, y - h / 2, z + w / 2, y + h / 2), min(w, h) * 0.3, 3)
        q = np.vstack([np.linspace(a, b, 4)[:-1] for a, b in zip(q, np.roll(q, -1, 0))])
        s.patch(m, np.column_stack([0 * q[:, 0], q[:, 1], q[:, 0]]), 0, sign, tone, 0.008)
        for i in range(bars):
            yy = y - h / 2 + (i + 0.5) * h / bars
            k = w * (0.46 if 0 < i < bars - 1 else 0.4)
            s.line(m, [(0, yy, z - k), (0, yy, z), (0, yy, z + k)], 0, sign, DARKM, 0.012, 0.018, 4, 3)
        P = s.onto(np.column_stack([0 * q[:, 0], q[:, 1], q[:, 0]])[::2], 0, sign, 0.012)
        m.rod(P, 0.02, s.second, seg=5, closed=True)

    def splitter(s, m, x, w, tone=CARBON):
        q = [(x - 0.95, -w), (x - 0.25, -w), (x, -w * 0.72), (x + 0.07, 0), (x, w * 0.72), (x - 0.25, w), (x - 0.95, w)]
        with m.at(0, 0.1, 0, rx=math.pi / 2):
            m.slab(q, -0.06, 0.06, tone, b=0.015, r=0.05, n=1)

    def diffuser(s, m, w, n):
        m.box(X0 - 0.02, 0.15, -w, 0.8, 0.05, w * 2, CARBON, b=0.01)
        for i in range(n + 1):
            m.slab([(X0 - 0.12, 0.14), (X0 + 0.8, 0.14), (X0 + 0.8, 0.24), (X0 - 0.06, 0.5)], -w + i * w * 2 / n - 0.018, 0.036, CARBON, b=0.006, r=0, n=1)

    def pipes(s, m, y, zs, r=0.1):
        for z in zs:
            with m.at(X0 + 0.12, y, z, rz=math.pi / 2):
                m.lathe([(r * 0.8, 0.0), (r, 0.02), (r * 1.06, 0.24), (r * 0.84, 0.25), (r * 0.8, 0.05), (0, 0.05)], DARKM, r=0.01, n=1, seg=18)

    def vent(s, m, side_ring, sg, bars=0):
        """A dark opening in the side with a rim (points are x, y)."""
        q = np.array(side_ring, float)
        q = rounded(q, 0.05, 2)[0]
        s.patch(m, np.column_stack([q, 0 * q[:, 0]]), 2, sg, BLACKT, 0.01)
        m.rod(s.onto(np.column_stack([q, 0 * q[:, 0]]), 2, sg, 0.014), 0.022, s.second, seg=5, closed=True)

    def louvres(s, m, x0, z, w, n, step=0.15, tone=BLACKT):
        for i in range(n):
            x = x0 + i * step
            s.patch(m, [(x, 0, z - w / 2), (x + step * 0.5, 0, z - w / 2), (x + step * 0.5, 0, z + w / 2), (x, 0, z + w / 2)], 1, 1, tone, 0.012, 2)
            s.line(m, [(x + step * 0.52, 0, z - w / 2), (x + step * 0.52, 0, z + w / 2)], 1, 1, s.body, 0.014, 0.012, 4)

    def lamp_bed(s, m, sg, pts):
        s.patch(m, [(x, 0, sg * z) for x, z in pts], 1, 1, GLASS, 0.012)


# ---------- The four ----------

def red(m, i):
    """A hybrid with a teardrop cabin, deep channels in its sides, doors that rise and lean out."""
    s = Super(Tone(0xd81c08, "clean", 0.2, skin="coat"),
              [[-4, 1.16], [-3.4, 1.3], [-2.4, 1.36], [-1.2, 1.34], [0.4, 1.26], [1.5, 1.1], [2.4, 1.0], [3.3, 0.8], [4, 0.52]],
              [[-4, 1.06], [-3.3, 1.36], [-2.5, 1.5], [-1.6, 1.28], [-0.5, 1.02], [0.8, 1.0], [1.6, 1.22], [2.4, 1.4], [3.1, 1.2], [3.7, 0.82], [4, 0.6]],
              [[-4, 1.42], [-3.3, 1.72], [-2.5, 1.8], [-1.4, 1.62], [-0.2, 1.5], [1.1, 1.58], [2.4, 1.75], [3.2, 1.62], [3.7, 1.34], [4, 1.05]],
              0.26, (-2.45, 2.4), (0.63, 0.6), (-2.5, 1.75), 1.28, [[-2.5, 0.42], [-1.2, 0.66], [0, 0.82], [0.8, 0.86], [1.75, 1.0]],
              [[-2.5, 1.3], [-1.6, 1.72], [-0.6, 1.98], [0.1, 2.0], [0.8, 1.72], [1.75, 1.06]], (-0.95, 1.1), seat=0x3a3e47)
    s.r0, s.r1 = -1.5, 0.42

    def trim(m, s):
        for g in (-1, 1):
            s.vent(m, [(-1.78, 0.74), (-1.4, 0.56), (-1.06, 0.72), (-1.02, 0.94), (-1.4, 1.02)], g)
            s.line(m, [(-1.8, 0.6, 0), (-1.4, 0.72, 0), (-0.99, 0.98, 0)], 2, g, CARBON, 0.035, 0.03)
            s.lamp_bed(m, g, [(2.95, 1.42), (3.35, 1.02), (3.72, 0.86), (3.7, 1.04), (3.35, 1.34)])
            for q in range(3):
                s.line(m, [(3.02 + q * 0.04, 0, g * (1.39 - q * 0.1)), (3.36, 0, g * (1.2 - q * 0.08)), (3.66, 0, g * (0.99 - q * 0.05))], 1, 1, HEAD, 0.02, 0.025)
            s.mouth(m, g * 0.72, 0.5, 0.62, 0.2, 3)
            for q in (0.6, 1.08):
                p = s.onto([(0, 0.98, g * q)], 0, -1, 0.01)[0]
                with m.at(*p, rz=math.pi / 2):
                    m.lathe([(0.2, -0.02), (0.2, 0.05), (0.15, 0.05), (0.14, 0.0), (0, 0.0)], TAIL, r=0.012, n=1, seg=22)
                    m.cyl(0, 0, 0, 0.09, 0.04, Tone(0x5a0c0a, "clean", 0.1), seg=16)
            s.louvres(m, 2.35, g * 0.5, 0.42, 3, 0.18)
            m.box(3.25, 0.34, g * 1.5 - 0.02, 0.5, 0.03, 0.04, CARBON, b=0.005)
        s.mouth(m, 0, 0.46, 0.66, 0.16, 2)
        s.splitter(m, 4.05, 1.32)
        for q in range(6):  # slats over the engine
            x = -2.62 - q * 0.17
            s.line(m, [(x, 0, -0.62 + q * 0.03), (x, 0, 0), (x, 0, 0.62 - q * 0.03)], 1, 1, CARBON, 0.034, 0.02, 4)
        with m.at(-3.92, 1.36, 0, rz=0.1):
            m.box(-0.28, 0, -1.34, 0.46, 0.05, 2.68, CARBON, b=0.02)
        for g in (-0.8, 0.8):
            m.box(-3.95, 1.16, g - 0.03, 0.22, 0.24, 0.06, CARBON, b=0.015)
        s.mouth(m, 0, 0.62, 1.7, 0.24, 4, sign=-1)
        s.pipes(m, 0.42, (-0.3, 0.3))
        s.diffuser(m, 1.2, 6)

        with m.at(-0.42, 1.95, 0):  # a roof intake
            m.slab([(-0.95, -0.14), (0.1, 0.0), (0.14, 0.17), (-0.12, 0.18)], -0.24, 0.48, CARBON, b=0.03, r=0.04, n=2)
            m.box(0.1, 0.03, -0.19, 0.05, 0.11, 0.38, BLACKT, b=0.01)
    s.build(m, i, trim)


def orange(m, i):
    """A twelve-cylinder wedge, all flat planes and hard edges. Its doors stand straight up."""
    s = Super(Tone(0xf56a08, "clean", 0.22, skin="coat"),
              [[-4, 1.22], [-3.3, 1.4], [-1.9, 1.44], [0.6, 1.26], [2.2, 0.98], [4, 0.5]],
              [[-4, 1.2], [-3.2, 1.5], [-1.8, 1.42], [-0.7, 1.04], [1.0, 1.02], [1.9, 1.34], [2.9, 1.3], [3.5, 0.88], [4, 0.52]],
              [[-4, 1.6], [-3.0, 1.8], [-1.6, 1.76], [-0.5, 1.56], [1.2, 1.58], [2.5, 1.76], [3.3, 1.62], [4, 1.16]],
              0.2, (-2.5, 2.45), (0.64, 0.6), (-2.7, 2.0), 1.26, [[-2.7, 0.72], [-0.5, 0.78], [0.2, 0.8], [2.0, 1.02]],
              [[-2.7, 1.38], [-1.5, 1.72], [-0.5, 1.92], [0.0, 1.92], [0.9, 1.55], [2.0, 1.04]], (-0.8, 1.25), sharp=True, spokes=6, rims=Tone(0x2b2f37, "clean", 0.3, 0.8), calliper=0xff7a14, seat=0x24262c)
    s.r0, s.r1 = -1.35, 0.2

    def trim(m, s):
        for g in (-1, 1):
            s.vent(m, [(-1.75, 0.62), (-1.2, 0.5), (-0.9, 0.72), (-0.98, 1.02), (-1.45, 1.16), (-1.78, 0.98)], g)
            for q in range(3):
                s.line(m, [(-1.68, 0.7 + q * 0.13, 0), (-0.98, 0.64 + q * 0.15, 0)], 2, g, DARKM, 0.016, 0.03, 4)
            s.lamp_bed(m, g, [(2.95, 1.42), (3.35, 0.95), (3.78, 0.7), (3.72, 1.02), (3.4, 1.38)])
            s.line(m, [(3.74, 0, g * 0.76), (3.36, 0, g * 1.08), (3.03, 0, g * 1.36)], 1, 1, HEAD, 0.024, 0.025, 4, 1)
            s.line(m, [(3.36, 0, g * 1.08), (3.6, 0, g * 1.18)], 1, 1, HEAD, 0.024, 0.025, 4)
            s.mouth(m, g * 0.66, 0.46, 0.8, 0.2, 2)
            m.slab([(3.5, 0.16), (4.1, 0.16), (4.08, 0.24), (3.72, 0.62)], g * 1.3 - 0.02, 0.04, CARBON, b=0.008, r=0, n=1)
            for q in range(3):
                z = 0.5 + q * 0.34
                s.line(m, [(0, 1.1, g * z), (0, 0.95, g * (z + 0.17)), (0, 0.8, g * z)], 0, -1, TAIL, 0.03, 0.02, 4, 1)
            m.slab([(-3.95, 1.3), (-3.2, 1.42), (-3.62, 1.78), (-3.95, 1.8)], g * 1.36 - 0.03, 0.06, CARBON, b=0.012, r=0, n=1)
            s.line(m, [(1.95, 0, g * 0.62), (3.85, 0, g * 0.32)], 1, 1, Tone(0xb34300, "clean", 0.3), 0.014, 0.004, 4)
        s.splitter(m, 4.08, 1.42)
        m.box(-4.1, 1.78, -1.52, 0.44, 0.05, 3.04, CARBON, b=0.02)
        for q in range(4):  # stepped slats over the engine
            x = -2.75 - q * 0.23
            y = float(s.onto([(x, 0, 0)], 1, 1)[0][1])
            with m.at(x, y + 0.02, 0, rz=0.2):
                m.box(-0.03, 0, -0.72, 0.2, 0.05, 1.44, CARBON if q % 2 == 0 else GLASS, b=0.012)
        s.mouth(m, 0, 0.62, 2.2, 0.26, 4, sign=-1)
        s.pipes(m, 0.4, (-0.19, 0.19), 0.13)
        s.diffuser(m, 1.36, 7)
    s.build(m, i, trim)


def black(m, i):
    """A long grand tourer: calm and rounded, with bright metal trim."""
    paint = Tone(0x14171e, "clean", 0.14, skin="coat")
    s = Super(paint,
              [[-4, 1.08], [-3.4, 1.34], [-2.4, 1.44], [-1.2, 1.44], [0.4, 1.44], [1.6, 1.4], [2.8, 1.28], [3.5, 1.06], [4, 0.8]],
              [[-4, 1.0], [-3.3, 1.34], [-2.45, 1.5], [-1.3, 1.28], [0.4, 1.18], [1.6, 1.32], [2.5, 1.44], [3.2, 1.28], [3.7, 1.0], [4, 0.78]],
              [[-4, 1.36], [-3.3, 1.64], [-2.4, 1.74], [-1, 1.6], [0.6, 1.57], [2.4, 1.7], [3.2, 1.58], [3.7, 1.36], [4, 1.1]],
              0.2, (-2.45, 2.5), (0.64, 0.64), (-3.3, 0.95), 1.26, [[-3.3, 0.8], [-1.5, 0.88], [0, 0.92], [0.95, 1.02]],
              [[-3.3, 1.3], [-2.3, 1.86], [-1.5, 2.12], [-0.8, 2.14], [-0.1, 1.96], [0.95, 1.42]], (-1.45, 0.75), spokes=10, rims=CHROME, calliper=0xd8b04a, second=paint, seat=0xc08a54)
    s.r0, s.r1 = -2.3, -0.38

    def trim(m, s):
        a = np.linspace(0, TAU, 29)[:-1]
        ring = np.column_stack([0 * a, 0.68 + np.sin(a) * 0.27, np.cos(a) * 0.82])
        s.patch(m, ring, 0, 1, BLACKT, 0.006)
        m.rod(s.onto(ring, 0, 1, 0.02), 0.03, CHROME, seg=7, closed=True)
        for q in range(-7, 8):
            h = 0.25 * math.sqrt(1 - (q / 8.2) ** 2)
            s.line(m, [(0, 0.68 - h, q * 0.1), (0, 0.68, q * 0.1), (0, 0.68 + h, q * 0.1)], 0, 1, CHROME, 0.014, 0.02, 4, 2)
        for g in (-1, 1):
            for x, r in ((3.5, 0.17), (3.2, 0.135)):
                p = s.onto([(x, 0, g * float(s.half(x)) * 0.74)], 1, 1, 0.0)[0]
                n = np.array([0.78, 0.62, 0.05 * g])
                with m.at(*p, rz=-0.95):
                    m.lathe([(r + 0.05, -0.12), (r + 0.05, 0.05), (r, 0.06)], CHROME, r=0.012, n=1, seg=22)
                    m.lathe([(r, 0.02), (r * 0.7, 0.07), (0, 0.09)], HEAD, r=0.02, n=1, seg=20)
            s.vent(m, [(1.3, 0.78), (1.66, 0.78), (1.72, 1.1), (1.36, 1.1)], g)
            s.line(m, [(1.2, 0.94, 0), (1.5, 0.94, 0), (1.82, 0.95, 0)], 2, g, CHROME, 0.024, 0.02)
            s.line(m, [(-1.55, 0.44, 0), (0, 0.44, 0), (1.6, 0.44, 0)], 2, g, CHROME, 0.018, 0.012)
            P = [(x, float(min(s.edge(x), s.roof(x))) + 0.05, 0) for x in np.linspace(-2.8, 0.5, 9)]
            s.line(m, P, 2, g, CHROME, 0.017, 0.01, 5, 1)
            s.line(m, [(0, 0.98, g * 0.3), (0, 1.0, g * 0.75), (0, 1.04, g * 1.2)], 0, -1, TAIL, 0.034, 0.02)
            s.louvres(m, 2.1, g * 0.6, 0.3, 3, 0.2)
        s.line(m, [(1.2, 0, 0), (2.4, 0, 0), (3.6, 0, 0)], 1, 1, CHROME, 0.012, 0.006, 4)
        s.line(m, [(-3.82, 0, -1.1), (-3.88, 0, 0), (-3.82, 0, 1.1)], 1, 1, paint, 0.05, 0.03)
        s.mouth(m, 0, 0.56, 0.9, 0.18, 2, sign=-1)
        s.pipes(m, 0.42, (-0.92, -0.64, 0.64, 0.92), 0.095)
        s.splitter(m, 3.98, 1.24, CHROME)
        s.diffuser(m, 0.56, 3)
    s.build(m, i, trim)


def white(m, i):
    """A track car with two stripes, a deep splitter, a roof scoop and a tall wing."""
    blue = Tone(0x1f5fe0, "clean", 0.24, skin="coat")
    s = Super(Tone(0xf3f3ee, "clean", 0.2, skin="coat"),
              [[-4, 1.42], [-3.3, 1.56], [-2.2, 1.54], [-0.9, 1.42], [0.8, 1.24], [2.0, 1.08], [3.1, 0.92], [4, 0.62]],
              [[-4, 1.34], [-3.2, 1.56], [-2.4, 1.6], [-1.4, 1.26], [-0.2, 1.06], [0.9, 1.06], [1.6, 1.3], [2.4, 1.5], [3.1, 1.28], [3.7, 0.86], [4, 0.62]],
              [[-4, 1.66], [-3.2, 1.86], [-2.4, 1.88], [-1.4, 1.68], [0, 1.56], [1.5, 1.68], [2.4, 1.86], [3.2, 1.74], [3.7, 1.46], [4, 1.16]],
              0.24, (-2.4, 2.4), (0.66, 0.62), (-2.4, 1.6), 1.3, [[-2.4, 0.66], [-0.6, 0.86], [0.2, 0.88], [1.6, 1.02]],
              [[-2.4, 1.5], [-1.5, 1.88], [-0.6, 2.1], [0.1, 2.1], [0.8, 1.78], [1.6, 1.16]], (-0.9, 1.15), spokes=7, rims=Tone(0x1f5fe0, "clean", 0.26, 0.4), calliper=0xe33a22, seat=0x2a3c78)
    s.r0, s.r1 = -1.6, 0.36

    def trim(m, s):
        for g in (-1, 1):
            for a, b in ((1.72, 3.85), (-3.85, -2.5), (-1.5, 0.3)):
                s.strip(m, a, b, g * 0.27, 0.26, blue)
            for q in range(4):
                x = 3.62 - q * 0.16
                p = s.onto([(x, 0, g * float(s.half(x)) * 0.76)], 1, 1, 0.0)[0]
                with m.at(*p, rz=-0.5):
                    m.lathe([(0.12, -0.06), (0.12, 0.03), (0.085, 0.035)], BLACKT, r=0.01, n=1, seg=14)
                    m.lathe([(0.085, 0.0), (0.05, 0.05), (0, 0.06)], HEAD, r=0.01, n=1, seg=12)
            s.mouth(m, g * 0.66, 0.46, 0.7, 0.24, 3)
            for y in (0.5, 0.68):
                with m.at(3.4, y, g * 1.72, rz=0.22):
                    m.box(-0.26, 0, -0.17, 0.5, 0.028, 0.34, CARBON, b=0.008)
            s.louvres(m, 2.02, g * 1.36, 0.4, 5, 0.16)
            s.vent(m, [(-1.64, 0.6), (-1.12, 0.66), (-1.06, 0.98), (-1.5, 1.1)], g)
            s.line(m, [(0, 1.16, g * 0.5), (0, 1.17, g * 1.1), (0, 1.12, g * 1.45), (0, 0.9, g * 1.5)], 0, -1, TAIL, 0.03, 0.02)
            m.slab([(-3.4, 1.48), (-3.05, 1.48), (-3.34, 2.24), (-3.72, 2.66), (-4.0, 2.66), (-4.0, 2.56), (-3.78, 2.52), (-3.58, 2.2)], g * 0.78 - 0.03, 0.06, CARBON, b=0.012, r=0.03, n=1)
            m.slab([(-4.44, 2.2), (-3.72, 2.2), (-3.72, 2.68), (-4.3, 2.68)], g * 1.82 - 0.025, 0.05, CARBON, b=0.012, r=0.06, n=2)
        with m.at(0, 0, -1.8):
            m.slab([(-4.3, 2.46), (-3.75, 2.49), (-3.73, 2.53), (-4.0, 2.57), (-4.3, 2.52)], 0, 3.6, CARBON, b=0.008, r=0.02, n=1)
        with m.at(-4.34, 2.6, 0, rz=-0.4):
            m.box(-0.1, 0, -1.79, 0.22, 0.035, 3.58, blue, b=0.01)
        s.splitter(m, 4.2, 1.66)
        for g in (-0.62, 0.62):
            m.rod([(4.12, 0.12, g), (3.9, 0.52, g * 0.94)], 0.016, CHROME, seg=5)
        with m.at(-0.5, 2.05, 0):
            m.slab([(-1.35, -0.2), (0.1, 0.0), (0.16, 0.26), (-0.2, 0.28)], -0.3, 0.6, CARBON, b=0.03, r=0.05, n=2)
            m.box(0.12, 0.05, -0.24, 0.05, 0.17, 0.48, BLACKT, b=0.01)
        for q in range(5):
            x = -2.7 - q * 0.17
            s.line(m, [(x, 0, -0.56), (x, 0, 0), (x, 0, 0.56)], 1, 1, CARBON, 0.032, 0.02, 4)
        s.mouth(m, 0, 0.7, 2.0, 0.3, 5, sign=-1)
        s.pipes(m, 0.42, (-0.32, 0, 0.32), 0.1)
        s.diffuser(m, 1.44, 8)
    s.build(m, i, trim)


def cars(m):
    m.tiny = 0.13
    for i, (fn, x) in enumerate(((red, 0), (orange, 1), (black, 2), (white, 3))):
        fn(m, i)


MORE = {"supercars": (cars, 31)}
