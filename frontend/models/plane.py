"""
The little plane: built like a toy from rounded bricks and studded wings, with
real parts where it matters: a radial engine, a cockpit, wires, wheels.
Forward is +x. Nodes: body, prop, wheel_l, wheel_r, elevator, rudder, ail_l, ail_r.
"""
import math

import numpy as np

from car import CHROME, RUB, ngon_oval
from kit import TAU, Model, Tone, curve, d_ball, d_box, d_limb, d_poly, rect, rounded, smax, smin, spline
from store import letters

RED = Tone(0xe2492f, "clean", 0.34, skin="coat")
CREAM = Tone(0xfaf3e2, "clean", 0.36, skin="coat")
BLUE = Tone(0x2f7fe6, "clean", 0.34, skin="coat")
YEL = Tone(0xf6b92f, "clean", 0.34, skin="coat")
DARK = Tone(0x23262d, "plain", 0.55)
STEEL = Tone(0xb9c0c8, "plain", 0.28, 1.0)
WOOD = Tone(0xa8683a, "wood", 0.35, turn=True)
HIDE = Tone(0x9a5c32, "leather", 0.55)
GLASS = Tone(0xcfe3ea, "plain", 0.03, skin="glass")
CLOTH = Tone(0xf0b22e, "canvas", 0.85)

Y = 1.62  # the middle of the body
# The body's height and width along its length: a round nose tapering to the tail.
top = curve([-3.3, -2.6, -1.4, -0.3, 0.6, 1.5, 2.0], [0.26, 0.34, 0.5, 0.62, 0.68, 0.7, 0.68])
bot = curve([-3.3, -2.6, -1.4, -0.3, 0.6, 1.5, 2.0], [-0.02, -0.2, -0.45, -0.6, -0.66, -0.68, -0.66])
wid = curve([-3.3, -2.6, -1.4, -0.3, 0.6, 1.5, 2.0], [0.1, 0.22, 0.44, 0.58, 0.64, 0.68, 0.67])


def hull(x, y, z):
    """A soft-cornered box that narrows: like bricks sanded round."""
    y = y - Y
    c, h, w = (top(x) + bot(x)) / 2, (top(x) - bot(x)) / 2, wid(x)
    r = np.minimum(0.34, np.minimum(h, w) * 0.8)
    a, b = np.abs(z) - w + r, np.abs(y - c) - h + r
    d = np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - r
    return smax(d * 0.97, np.maximum(-3.32 - x, x - 1.86), 0.05)


def aerofoil(c, t=0.12, n=16):
    """The outline of a wing, front at +x."""
    u = (1 - np.cos(np.linspace(0, math.pi, n))) / 2
    th = t / 0.2 * (0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1036 * u ** 4) * c
    cam = 0.035 * c * np.sin(u * math.pi)
    up = np.column_stack([c * (0.5 - u), cam + th])
    dn = np.column_stack([c * (0.5 - u), cam - th])
    p = np.vstack([up[::-1], dn[1:-1]])
    return p


def wing(m, half, c, y, x, tone, tip=YEL, sweep=0.0, dih=0.04, gap=None, t=0.12):
    """Both halves of a wing: ribs show as fine lines, tips are rounded, the front edge is a bright strip."""
    for s in (-1, 1):
        zs = np.array([0.0, 0.3, *np.linspace(0.6, half - 0.5, 9), half - 0.3, half - 0.15, half - 0.05, half])
        k = np.where(zs > half - 0.55, np.sqrt(np.clip(1 - ((zs - half + 0.55) / 0.56) ** 2, 0.02, 1)), 1.0)
        prof = aerofoil(c, t)
        n = len(prof)
        P = np.array([[(x - sweep * z + q[0] * (0.35 + 0.65 * kk) + 0.0, y + dih * z + q[1] * (0.25 + 0.75 * kk), s * z) for q in prof] for z, kk in zip(zs, k)])
        G = np.concatenate([P, P[:, :1]], 1)
        du = np.gradient(G, axis=0)
        dv = np.roll(P, -1, 1) - np.roll(P, 1, 1)
        dv = np.concatenate([dv, dv[:, :1]], 1)
        N = np.cross(du, dv)
        N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
        mid = G.mean(1, keepdims=True)
        N = np.where(((G - mid) * N).sum(-1, keepdims=True) < 0, -N, N)
        for a, b, tn in ((0, len(zs) - 4, tone), (len(zs) - 5, len(zs), tip)):
            g, nn = G[a:b], N[a:b]
            r = len(g)
            idx = np.arange(r * (n + 1)).reshape(r, n + 1)
            f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
            F = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
            from kit import PX, _drop, _face_out
            pp, qq = g.reshape(-1, 3), nn.reshape(-1, 3)
            m.add(pp, qq, pp[:, [2, 0]] * PX, _face_out(pp, qq, _drop(pp, F)), tn)
        # The very end is closed by a small rounded cap.
        e = G[-1]
        from mathutils import Vector
        m.ball(*(e.mean(0) - np.array([0, 0, s * 0.02])), 0.05, tip, sx=c * 0.18 / 0.05 * 0.35, sy=0.7, seg=12, rings=8)


def studs(m, x0, x1, z0, z1, f, tone, r=0.15, step=0.5):
    nx, nz = int(round((x1 - x0) / step)) + 1, int(round((z1 - z0) / step)) + 1
    for i in range(nx):
        for j in range(nz):
            x, z = x0 + (x1 - x0) * i / max(nx - 1, 1), z0 + (z1 - z0) * j / max(nz - 1, 1)
            m.stud(x, f(x, z), z, tone, r=r, h=0.085, seg=22)


def wheel(m, r=0.36):
    with m.at(0, 0, 0, rx=math.pi / 2):
        tr = lambda y, a: np.where((np.abs(y) < 0.085) & (np.sin(a * 26 + np.sign(y) * 1.5) < -0.5), -0.016, 0.0)
        m.lathe(None, RUB, smooth=[(0.2, -0.12), (0.26, -0.135), (0.32, -0.115), (0.35, -0.08), (0.36, -0.04), (0.361, 0), (0.36, 0.04), (0.35, 0.08), (0.32, 0.115), (0.26, 0.135), (0.2, 0.12)], seg=104, bump=tr)
        for s in (-1, 1):
            m.lathe([(0.215, s * 0.09), (0.21, s * 0.122), (0.17, s * 0.115), (0.09, s * 0.1), (0.08, s * 0.14), (0, s * 0.15)][:: 1 if s > 0 else -1], YEL, r=0.01, n=2, seg=36)
            for k in range(6):
                m.cyl(0.14 * math.cos(k * TAU / 6), 0.1 if s > 0 else -0.125, 0.14 * math.sin(k * TAU / 6), 0.014, 0.024, STEEL, b=0.005, seg=6, n=1)


def build(m: Model, pilot=True):
    # ---------- The body: a red hull with a cream belly, in brick-long pieces ----------
    seams = (-2.42, -1.55, 1.06)
    def shell(x, y, z):
        d = hull(x, y, z)
        o = d
        hole = smax(d_box(x, y, z, (-0.35, Y + 0.75, 0), (0.62, 0.6, 0.4), 0.22), -(y - Y + 0.32), 0.05)
        d = smax(d, -hole, 0.05)
        cut = np.full_like(d, 9.0)
        for s in seams:
            cut = np.minimum(cut, np.abs(x - s) - 0.012)
        cut = np.minimum(cut, np.abs(y - Y + 0.24) - 0.012)
        return smax(d, -np.maximum(cut, np.abs(o) - 0.022), 0.012)
    sp = Y - 0.24
    m.carve(lambda x, y, z: np.maximum(shell(x, y, z), sp - y), (-3.4, Y - 0.4, -0.8), (1.95, Y + 0.85, 0.8), 0.0165, RED, tris=17000, even=0.2, C=lambda P, N: np.where((hull(*P.T) < -0.06)[:, None], np.array([[0.05, 0.035, 0.025]]), RED.rgb[None]))
    m.carve(lambda x, y, z: np.maximum(shell(x, y, z), y - sp), (-3.4, Y - 0.85, -0.8), (1.95, Y - 0.1, 0.8), 0.0165, CREAM, tris=10000, even=0.2)
    # A blue stripe set into each side, and our mark.
    for s in (-1, 1):
        xs = np.linspace(-2.9, 0.9, 26)
        def band(u, v, s=s):
            x = -2.95 + 3.85 * u
            w = wid(x)
            return np.stack([x, Y - 0.06 + (0.11 + 0.05 * u) * (v * 2 - 1) + 0.1 * (1 - u), s * (w + 0.006)], -1)
        m.sheet(band if s > 0 else (lambda u, v: band(1 - u, v, -1)), 40, 2, BLUE)
    # Round the cockpit: a padded leather edge. A windscreen in a metal frame.
    a = np.linspace(0, TAU, 40, endpoint=False)
    rim = np.stack([-0.35 + 0.63 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.6, 0 * a, 0.41 * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.6], -1)
    rim[:, 1] = Y + top(rim[:, 0]) + 0.0 - 0.02 * np.abs(rim[:, 2] / 0.4) ** 2 * 1.5
    m.rod(rim, 0.05, HIDE, seg=12, closed=True)
    def scr(u, v):
        t = (u - 0.5) * 2.3
        return np.stack([0.38 + 0.16 * np.cos(t) - 0.2 * v - 0.1 * (1 - np.cos(t)) * 2, Y + 0.64 + 0.42 * v * (1 - 0.18 * t ** 2 / 1.3), 0.42 * np.sin(t) * (1 - 0.12 * v)], -1)
    m.sheet(scr, 18, 6, GLASS, double=0.012)
    u = np.linspace(0, 1, 24)
    for edge in (scr(u, 1 + 0 * u), scr(u, 0 * u)):
        m.rod(edge, 0.016, STEEL, seg=8)
    for q in (0.0, 0.5, 1.0):
        m.rod(scr(q + 0 * u[:8], np.linspace(0, 1, 8)), 0.014, STEEL, seg=8)
    # Inside: a seat, a panel with dials, a stick.
    m.box(-0.9, Y - 0.4, -0.36, 1.2, 0.06, 0.72, DARK, b=0.02)
    m.carve(lambda x, y, z: d_box(x + (y - Y) * 0.2, y, z, (-0.8, Y + 0.1, 0), (0.07, 0.48, 0.31), 0.06) + 0.008 * np.cos(z * 40), (-1.2, Y - 0.5, -0.4), (-0.5, Y + 0.7, 0.4), 0.02, HIDE, tris=1400)
    m.box(-0.8, Y - 0.22, -0.3, 0.55, 0.14, 0.6, HIDE, b=0.06, n=2)
    m.box(0.2, Y + 0.12, -0.42, 0.05, 0.42, 0.84, WOOD, b=0.015)
    for dz, r in ((-0.22, 0.075), (0, 0.1), (0.22, 0.075)):
        with m.at(0.195, Y + 0.34, dz, rz=math.pi / 2):
            m.lathe([(r + 0.012, -0.01), (r + 0.012, 0.014), (r - 0.006, 0.014), (r - 0.012, 0.0), (0, 0)], STEEL, r=0.004, n=2, seg=26)
            m.cyl(0, -0.002, 0, r - 0.012, 0.006, Tone(0xf6efdc, "plain", 0.5, g=0.12), b=0.001, seg=22)
            m.rod([(0, 0.008, 0), (r * 0.6, 0.008, r * 0.3)], 0.005, Tone(0xe2492f, "plain", 0.4), seg=5)
    m.rod(spline([(-0.1, Y - 0.36, 0), (-0.08, Y - 0.1, 0), (-0.16, Y + 0.12, 0)], 4), 0.018, STEEL, seg=8)
    m.ball(-0.165, Y + 0.15, 0, 0.035, DARK, seg=12, rings=8)
    # ---------- The engine: a ring cowl round seven finned cylinders, exhausts, the hub ----------
    with m.at(0, Y + 0.01, 0, rz=-math.pi / 2):
        # (the axis now points forward along +y)
        m.lathe([(0.60, 1.62), (0.74, 1.66), (0.80, 1.8), (0.80, 2.1), (0.73, 2.27), (0.64, 2.31), (0.60, 2.27), (0.62, 2.1), (0.62, 1.7)], YEL, r=0.05, n=4, seg=56)
        m.lathe([(0.805, 1.93), (0.82, 1.94), (0.82, 1.99), (0.805, 2.0)], STEEL, r=0.006, n=1, seg=56)
        m.cyl(0, 1.7, 0, 0.62, 0.1, DARK, b=0.02, seg=36)
        m.lathe([(0.24, 1.76), (0.26, 2.06), (0.2, 2.18), (0.1, 2.22), (0.09, 2.3)], STEEL.but(r=0.4), r=0.03, n=3, seg=30)
        for k in range(7):
            t = k / 7 * TAU
            with m.at(0, 1.96, 0, ry=t):
                with m.at(0.22, 0, 0, rz=-math.pi / 2):
                    for j in range(7):
                        m.cyl(0, 0.05 + j * 0.036, 0, 0.115 - 0.004 * j, 0.014, STEEL.but(c=0x8f969e, r=0.45), b=0.003, seg=18, n=1)
                    m.cyl(0, 0.03, 0, 0.082, 0.28, DARK, b=0.01, seg=16)
                    m.cyl(0, 0.29, 0, 0.1, 0.06, DARK, b=0.02, seg=16)
                m.rod([(0.23, 0.1, 0.03), (0.52, 0.09, 0.03)], 0.012, STEEL, seg=6)
                m.rod([(0.23, 0.1, -0.03), (0.52, 0.09, -0.03)], 0.012, STEEL, seg=6)
        for k in range(8):
            t = (k + 0.5) / 8 * TAU
            m.cyl(0.215 * math.cos(t), 2.1, 0.215 * math.sin(t), 0.016, 0.05, STEEL, b=0.005, seg=6, n=1)
    for s in (-1, 1):
        m.rod(spline([(1.75, Y - 0.4, s * 0.52), (1.45, Y - 0.52, s * 0.66), (0.9, Y - 0.56, s * 0.72), (0.5, Y - 0.57, s * 0.73)], 5), 0.062, STEEL.but(r=0.35, c=0xa79a8c), seg=12)
    # The propeller: laminated wood with brass-tipped, twisted blades and a pointed spinner.
    with m.at(2.42, Y + 0.01, 0):
        with m.into("prop"):
            for k in range(3):
                with m.at(0, 0, 0, rx=k * TAU / 3):
                    n = 15
                    R = np.linspace(0.07, 1.02, n)
                    ch = 0.105 * np.interp(R, [0.07, 0.2, 0.55, 0.85, 0.97, 1.02], [0.5, 0.75, 1.15, 1.0, 0.66, 0.16])
                    tw = np.interp(R, [0.07, 0.3, 1.02], [1.05, 0.8, 0.26])
                    sec, sn = rounded(ngon_oval(1, 0.2, 14), 0.02, 1)
                    from kit import PX, _drop, _face_out
                    for (i0, i1, tn) in ((0, 12, WOOD), (11, 15, Tone(0xd9a441, "plain", 0.25, 1.0))):
                        G, NN = [], []
                        for r, c, w in zip(R[i0:i1], ch[i0:i1], tw[i0:i1]):
                            a_ = np.array([math.sin(w), 0, math.cos(w)])
                            b_ = np.array([math.cos(w), 0, -math.sin(w)])
                            G.append(np.array([0, r, 0]) + a_ * sec[:, :1] * c + b_ * sec[:, 1:] * c * (1.5 - 0.6 * r))
                            q = a_ * sn[:, :1] + b_ * sn[:, 1:]
                            NN.append(q)
                        G, NN = np.array(G), np.array(NN)
                        G, NN = np.concatenate([G, G[:, :1]], 1), np.concatenate([NN, NN[:, :1]], 1)
                        r_, c_ = G.shape[:2]
                        idx = np.arange(r_ * c_).reshape(r_, c_)
                        f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
                        P, Q = G.reshape(-1, 3), NN.reshape(-1, 3)
                        m.add(P, Q, P[:, [2, 1]] * PX, _face_out(P, Q, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])), tn)
            with m.at(0, 0, 0, rz=-math.pi / 2):
                m.lathe([(0.15, -0.1), (0.17, 0.02), (0.15, 0.12), (0.09, 0.25), (0.03, 0.31), (0, 0.315)], RED, r=0.05, n=4, seg=36)
                m.lathe([(0.172, -0.02), (0.18, -0.01), (0.18, 0.02), (0.17, 0.03)], STEEL, r=0.004, n=1, seg=36)
    # ---------- Wings: two, studded, held by struts and wires ----------
    uy, ly, hw = 3.18, 1.2, 3.75
    ux, lx = 0.62, 0.42
    wing(m, hw, 1.42, uy, ux, CREAM, YEL)
    wing(m, hw - 0.35, 1.3, ly, lx, RED, YEL, dih=0.05)
    up = lambda x, z: uy + 0.04 * abs(z) + 0.115 - 0.12 * ((x - ux - 0.1) / 0.7) ** 2
    dn = lambda x, z: ly + 0.05 * abs(z) + 0.105 - 0.12 * ((x - lx - 0.1) / 0.65) ** 2
    studs(m, ux - 0.25, ux + 0.3, -3.0, 3.0, up, CREAM, r=0.165, step=0.55)
    for s in (-1, 1):
        studs(m, lx - 0.22, lx + 0.28, s * 1.05, s * 2.75, dn, RED, r=0.16, step=0.55)
        # Struts between the wings, and short ones over the body.
        for x in (0.05, 0.98):
            for (z, y0, y1, dz) in ((2.55, ly + 0.2, uy + 0.03, 0.06), (0.52, Y + 0.55, uy - 0.03, 0.12)):
                p = [(x - 0.05, y0, s * z), (x + 0.02, (y0 + y1) / 2, s * (z + dz / 2)), (x + 0.08, y1, s * (z + dz))]
                sec, sn = rounded(ngon_oval(0.055, 0.024, 12), 0.01, 1)
                m.sweep(spline(p, 4), sec[:, ::-1] * (1, 1), WOOD, sn=sn[:, ::-1])
                for yy in (y0 + 0.02, y1 - 0.05):
                    m.cbox(p[0][0] + (0.02 if yy < 2.4 else 0.13), yy, s * (z + (0.0 if yy < 2.4 else dz)), 0.17, 0.05, 0.1, STEEL, b=0.014)
        for (p, q) in (((0.5, ly + 0.2, s * 2.55), (0.5, uy - 0.05, s * 0.62)), ((0.5, uy + 0.0, s * 2.6), (0.5, ly + 0.1, s * 0.7))):
            m.rod([p, q], 0.008, STEEL, seg=5)
        # Movable parts at the back of the upper wing.
        nm = "ail_r" if s > 0 else "ail_l"
        with m.at(ux - 0.66, uy + 0.04 * 2.4 + 0.035, s * 2.45):
            with m.into(nm):
                m.box(-0.26, -0.022, -0.72, 0.28, 0.05, 1.44, YEL, b=0.02, n=2)
                for e in (-0.5, 0, 0.5):
                    m.cyl(0.02, -0.03, e, 0.022, 0.06, STEEL, b=0.006, seg=10)
    # Roundels: our three rising bars in a disc, on the top wing.
    for s in (-1, 1):
        z = s * 2.05
    # ---------- The tail ----------
    for s in (-1, 1):
        o, _ = rounded([(-2.35, 0.12), (-2.55, 1.35), (-2.85, 1.45), (-3.12, 1.38), (-3.12, 0.12)], [0.04, 0.26, 0.2, 0.14, 0.02], 5)
        with m.at(0, Y + 0.2, 0, rx=math.pi / 2 * 1):
            m.slab([(x, z * s) for x, z in (o if s > 0 else o[::-1])], -0.045, 0.09, CREAM if False else RED, b=0.035, r=0.01, n=1, bn=3)
    with m.at(-3.13, Y + 0.2, 0):
        with m.into("elevator"):
            for s in (-1, 1):
                m.box(-0.36, -0.036, 0.1 if s > 0 else -1.34, 0.36, 0.072, 1.24, YEL, b=0.034, n=3)
            m.rod([(-0.02, 0, -1.3), (-0.02, 0, 1.3)], 0.022, STEEL, seg=8)
    fin, _ = rounded([(-3.14, 0.1), (-2.2, 0.1), (-2.62, 0.95), (-2.9, 1.2), (-3.14, 1.24)], [0.02, 0.05, 0.3, 0.14, 0.05], 5)
    with m.at(0, Y + 0.14, 0):
        m.slab(fin, -0.045, 0.09, RED, b=0.036, r=0.01, n=1, bn=3)
    with m.at(-3.15, Y + 0.24, 0):
        with m.into("rudder"):
            rd, _ = rounded([(-0.42, -0.16), (0, -0.16), (0, 1.12), (-0.24, 1.08), (-0.46, 0.7)], [0.1, 0.02, 0.05, 0.14, 0.2], 5)
            m.slab(rd, -0.036, 0.072, YEL, b=0.032, r=0.01, n=1, bn=3)
            for e in (0.05, 0.5, 0.95):
                m.cyl(0, e, 0, 0.034, 0.09, STEEL, b=0.01, seg=12)
            for s in (-1, 1):
                with m.at(-0.21, 0.52, s * 0.037, rx=math.pi / 2 * s):
                    m.cyl(0, 0, 0, 0.15, 0.008, BLUE, b=0.002, seg=30)
                for k in range(3):
                    m.cbox(-0.21 + s * (k - 1) * 0.055, 0.44, s * 0.045, 0.034, 0.06 + k * 0.045, 0.012, Tone(0xffffff, "clean", 0.4), b=0.003)
    # ---------- Wheels and skid ----------
    for s in (-1, 1):
        ax = (0.95, 0.36, s * 0.78)
        for x in (0.45, 1.3):
            sec, sn = rounded(ngon_oval(0.05, 0.024, 12), 0.01, 1)
            m.sweep([(x, Y - 0.6, s * 0.42), (0.95 + (x - 0.95) * 0.25, 0.42, s * 0.72)], sec[:, ::-1], DARK, sn=sn[:, ::-1])
        m.cbox(0.95, 0.31, s * 0.68, 0.3, 0.12, 0.12, STEEL, b=0.035)
        with m.at(*ax[:2], s * 0.9):
            with m.into("wheel_r" if s > 0 else "wheel_l"):
                wheel(m)
    m.rod([(0.95, 0.36, -0.95), (0.95, 0.36, 0.95)], 0.032, STEEL, seg=10)
    m.rod(spline([(-2.75, Y - 0.1, 0), (-2.95, 1.12, 0), (-3.18, 1.0, 0), (-3.3, 1.02, 0)], 4), 0.035, STEEL, seg=8)
    m.ball(-3.3, 1.0, 0, 0.075, RUB, sx=1.3, seg=14, rings=8)
    # A lamp under each wing tip, one white in the nose of the top wing.
    for s, c in ((-1, 0xff4a36), (1, 0x46d96b)):
        m.ball(ux + 0.05, uy + 0.04 * hw, s * (hw + 0.02), 0.05, Tone(c, "plain", 0.2, g=0.8), seg=12, rings=8)
    if pilot:
        figure(m)


def figure(m):
    """The pilot: a leather cap and goggles, a scarf in the wind."""
    skin = Tone(0xc98d63, "clean", 0.6)
    with m.at(-0.52, Y + 0.02, 0):
        m.carve(lambda x, y, z: smin(smin(d_limb(x, y, z * 0.8, (0, 0.0, 0), (0.02, 0.42, 0), 0.2, 0.17), d_limb(x, y, np.abs(z), (0.0, 0.42, 0.16), (0.12, 0.14, 0.3), 0.1, 0.075), 0.06), d_limb(x, y, np.abs(z), (0.12, 0.14, 0.3), (0.36, 0.1, 0.09), 0.075, 0.06), 0.05), (-0.35, -0.3, -0.45), (0.5, 0.7, 0.45), 0.022, Tone(0x7a4a2a, "leather", 0.6), tris=2600)
        m.ball(0.37, 0.12, 0.07, 0.07, Tone(0x4a2f1f, "leather", 0.6), seg=12, rings=8)
        m.ball(0.37, 0.12, -0.07, 0.07, Tone(0x4a2f1f, "leather", 0.6), seg=12, rings=8)
        head = lambda x, y, z: smin(d_ball(x, y, z, (0.03, 0.83, 0), (0.235, 0.26, 0.225)), d_ball(x, y, z, (0.06, 0.73, 0), (0.17, 0.15, 0.165)), 0.05)
        m.carve(lambda x, y, z: smin(smin(head(x, y, z), d_ball(x, y, z, (0.265, 0.79, 0), (0.045, 0.045, 0.04)), 0.025), d_limb(x, y, z, (0, 0.45, 0), (0.02, 0.65, 0), 0.09, 0.08), 0.03), (-0.3, 0.4, -0.3), (0.38, 1.15, 0.3), 0.02, skin, tris=2400)
        m.carve(lambda x, y, z: smax(np.abs(head(x, y, z) - 0.022) - 0.02, np.maximum(x + (y - 0.83) * 0.55 - 0.13, 0.56 - y), 0.02), (-0.3, 0.5, -0.32), (0.32, 1.18, 0.32), 0.0165, Tone(0x7a4526, "leather", 0.55), tris=3000)
        for s in (-1, 1):
            m.ball(-0.0, 0.8, s * 0.24, 0.07, Tone(0x5c3420, "leather", 0.55), sz=0.45, seg=14, rings=8)
            with m.at(0.225, 0.95, s * 0.09, rz=-math.pi / 2 + 0.35, ry=0):
                m.lathe([(0.075, -0.02), (0.08, 0.02), (0.064, 0.026), (0.06, 0.012)], STEEL, r=0.006, n=2, seg=22)
                m.cyl(0, 0.004, 0, 0.062, 0.01, Tone(0x9fc4d8, "clean", 0.05, 0.3), b=0.002, seg=20)
            m.ball(0.245, 0.835, s * 0.085, 0.024, Tone(0x1d1712, "clean", 0.15), sx=0.5, sy=1.25, seg=10, rings=8)
        a = np.linspace(-1.0, 1.0, 9)
        m.rod([(0.235 * math.cos(t * 1.9), 0.95 - 0.02 * abs(t), 0.235 * math.sin(t * 1.9)) for t in np.linspace(0.75, 2.55, 9) - 0.0] if False else [(-0.21 * math.cos(t), 0.955, 0.245 * math.sin(t)) for t in np.linspace(-1.75, 1.75, 17)], 0.02, DARK, seg=6)
        m.rod([(0.262 - 0.03 * (t / 0.06) ** 2 * 0.3, 0.7 + 0.018 * (t / 0.06) ** 2, t) for t in np.linspace(-0.06, 0.06, 7)] if False else [(0.232, 0.7 + 0.02 * (t / 0.07) ** 2, t) for t in np.linspace(-0.07, 0.07, 7)], 0.012, Tone(0x8c3f34, "clean", 0.5), seg=6)
        m.torus(0.02, 0.56, 0, 0.12, 0.06, CLOTH, seg=22, tube=9, sq=0.9)
        with m.into("scarf", (-0.1, 0.56, 0.02)):
            def tail(u, v):
                return np.stack([-0.1 - 1.0 * u, 0.57 + 0.1 * np.sin(u * 5.5) * u + 0.1 * u, 0.02 + (v - 0.5) * (0.17 + 0.05 * u) + 0.05 * np.sin(u * 7)], -1)
            m.sheet(tail, 20, 3, CLOTH, double=0.02)
