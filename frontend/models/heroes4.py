"""The mansion and its grounds (heroes.py builds it; the four cars are supercars.py)."""
import math

import numpy as np

import lamp
import props
import store as ST
from kit import TAU, Tone, d_limb, d_ball, rect, smin, spline
from parts import *  # noqa: F403
from plants import DEEP, FLOWERS, GREEN, LEAF, bush, clump, leaves
from green import pine
from heroes2 import CEIL, SLATE, side
from heroes3 import WATER, around, sofa, round_table
from props import TEAK

M = Tone(0xfdfcf9, "clean", 0.3)      # white marble
MB = Tone(0xf5f3ef, "stone", 0.42)    # marble in blocks
GOLD = Tone(0xe0ab3e, "clean", 0.24, 1.0)
LEAD = Tone(0x64798c, "slate", 0.5)
DOME = Tone(0x6f8ea6, "clean", 0.34, 0.45)
GRAVEL = Tone(0xdcc9a2, "gravel", 0.95)
HEDGE = Tone(0x3d7a35, "turf", 0.95)
TILE = Tone(0x49b7d0, "panel", 0.22)
DOOR = Tone(0x2358b8, "clean", 0.3, skin="coat")
F, P, D = 6.4, 1.6, 15.0
MW, LW, WW, WZ = 24.0, 8.0, 14.0, 6.0
X = MW / 2 + LW + WW
TOPY = P + F * 2


def lean(m):
    return getattr(m, "lean", False)


def rooms(m, x, y, w, h, z=-0.3):
    r = int(m.rng.integers(0, 30)) + 0.004
    Q = np.array([[x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]], float)
    with m.into("panes"):
        m.add(Q, np.tile([0, 0, 1.0], (4, 1)), np.array([[r, 7.004], [r + 0.992, 7.004], [r + 0.992, 7.996], [r, 7.996]], float), np.array([[0, 1, 2], [0, 2, 3]]), Tone(0xffffff, "room", 0.1, skin="room"))


def hole(cx, y, w, h):
    return rect(cx - w / 2, y, cx + w / 2, y + h)


def tall(m, cx, y, w, h, head="flat", rail=False):
    """A classical window in its hole: a moulded surround, tall sashes, a sill on brackets, a cornice or a small pediment."""
    x = cx - w / 2
    rooms(m, x + 0.05, y + 0.05, w - 0.1, h - 0.1, -0.34)
    t = 0.11
    m.slab(rect(x, y, x + w, y + h), -0.34, 0.14, M, holes=[rect(x + t, y + t, x + w - t, y + h - t)], b=0.02, r=0.01, n=1, back=False)
    m.box(cx - 0.05, y + t, -0.32, 0.1, h - 2 * t, 0.09, M, b=0.015)
    for q in ((1, 2) if h > 4 else (1,)):
        m.box(x + t, y + h * q / (3 if h > 4 else 2) - 0.03, -0.32, w - 2 * t, 0.06, 0.07, M, b=0.012)
    m.slab(rect(x - 0.32, y - 0.02, x + w + 0.32, y + h + 0.32), -0.02, 0.15, M, holes=[rect(x - 0.01, y - 0.01, x + w + 0.01, y + h + 0.01)], b=0.04, r=0.01, n=1, back=False)
    m.box(x - 0.42, y - 0.22, -0.02, w + 0.84, 0.2, 0.4, M, b=0.05)
    for s in (-1, 1):
        m.cbox(cx + s * (w / 2 + 0.06), y - 0.5, 0.1, 0.22, 0.3, 0.2, M, b=0.05)
    m.box(x - 0.5, y + h + 0.42, -0.02, w + 1.0, 0.16, 0.42, M, b=0.05)
    m.box(x - 0.6, y + h + 0.58, -0.02, w + 1.2, 0.12, 0.54, M, b=0.04)
    if head == "ped":
        m.slab([(x - 0.6, y + h + 0.7), (x + w + 0.6, y + h + 0.7), (cx, y + h + 1.45)], -0.02, 0.3, M, b=0.03, r=0.02, n=1, back=False)
        L = math.hypot(w / 2 + 0.6, 0.75)
        for s in (-1, 1):
            with m.at(cx + s * (w / 4 + 0.3), y + h + 1.12, 0, rz=-s * math.atan2(0.75, w / 2 + 0.6)):
                m.box(-L / 2, -0.06, -0.02, L, 0.17, 0.52, M, b=0.04)
    else:
        m.slab([(cx - 0.16, y + h - 0.04), (cx + 0.16, y + h - 0.04), (cx + 0.24, y + h + 0.5), (cx - 0.24, y + h + 0.5)], 0.0, 0.26, M, b=0.03, r=0.02, n=1, back=False)
    if rail:
        for q in np.linspace(x + 0.12, x + w - 0.12, 6):
            m.rod([(q, y, 0.24), (q, y + 0.85, 0.24)], 0.022, IRON, seg=4)
        m.rod([(x, y + 0.86, 0.24), (x + w, y + 0.86, 0.24)], 0.035, GOLD, seg=6)


def column(m, x, y, z, h, r, seg=40, flutes=20):
    """Fluted, with a ringed foot and a head of two scrolls."""
    with m.at(x, y, z):
        if flutes == 0:  # a small or distant one
            m.cbox(0, 0, 0, r * 2.9, r * 0.45, r * 2.9, M, b=0)
            m.lathe([(r * 1.3, r * 0.45), (r * 1.3, r * 0.9), (r, r * 1.2), (r * 0.98, h * 0.4), (r * 0.84, h - r * 1.6), (r * 1.18, h - r)], M, r=0, n=1, seg=20)
            m.cbox(0, h - r, 0, r * 2.7, r, r * 2.7, M, b=0.03)
            for q in (-1, 1):
                m.cbox(0, h - r * 1.45, q * r * 0.95, r * 2.9, r * 0.5, r * 0.3, M, b=r * 0.12)
            return
        m.cbox(0, 0, 0, r * 2.9, r * 0.45, r * 2.9, M, b=0.03)
        m.lathe([(r * 1.36, r * 0.45), (r * 1.36, r * 0.75), (r * 1.1, r * 0.82), (r * 1.12, r * 1.0), (r * 1.25, r * 1.06), (r * 1.2, r * 1.25), (r, r * 1.32)], M, r=r * 0.09, seg=26)
        hh = h - r * 1.6
        bump = None if flutes == 0 or lean(m) else (lambda q, a: -0.075 * r * np.maximum(0, np.cos(a * flutes)) ** 0.6 * ((q > r * 1.6) & (q < hh - r * 0.3)))
        m.lathe(None, M, smooth=[(r, r * 1.3), (r, r * 1.55), (r, r * 1.65), (r * 0.985, h * 0.35), (r * 0.9, h * 0.72), (r * 0.84, hh - r * 0.35), (r * 0.84, hh - r * 0.25), (r * 0.84, hh)], seg=flutes * 3 if bump else 16, bump=bump)
        m.lathe([(r * 0.84, hh - 0.02), (r * 0.98, hh + r * 0.1), (r * 0.86, hh + r * 0.2), (r * 1.18, hh + r * 0.6), (r * 1.18, hh + r * 0.75)], M, r=r * 0.07, seg=24)
        for s in (-1, 1):  # the scrolls, front and back
            for q in (-1, 1):
                with m.at(s * r * 1.12, hh + r * 0.42, q * r * 0.98, rx=math.pi / 2 * q):
                    m.lathe([(0, r * 0.12), (r * 0.12, r * 0.14), (r * 0.16, r * 0.06), (r * 0.24, r * 0.1), (r * 0.3, r * 0.02), (r * 0.42, r * 0.08), (r * 0.46, -r * 0.1), (0, -r * 0.1)], M, r=r * 0.03, n=1, seg=16)
        m.cbox(0, hh + r * 0.66, 0, r * 2.6, r * 0.3, r * 2.1, M, b=0.03)
        m.cbox(0, hh + r * 0.95, 0, r * 2.75, r * 0.65, r * 2.75, M, b=0.05)


def balustrade(m, x, y, z, L, ry=0.0):
    with m.at(x, y, z, ry=ry):
        k = max(1, round(L / 5))
        m.box(0, 0, -0.24, L, 0.2, 0.48, M, b=0.04)
        m.box(0, 1.1, -0.28, L, 0.2, 0.56, M, b=0.05)
        for i in range(k + 1):
            m.cbox(min(max(L * i / k, 0.3), L - 0.3), 0, 0, 0.6, 1.36, 0.6, M, b=0.05)
        n = round(L / 0.5)
        for i in range(1, n):
            if abs((L * i / n) % (L / k)) < 0.36 or (L / k) - (L * i / n) % (L / k) < 0.36:
                continue
            with m.at(L * i / n, 0.2, 0):
                m.lathe([(0.12, 0), (0.12, 0.08), (0.07, 0.14), (0.17, 0.34), (0.14, 0.48), (0.06, 0.68), (0.1, 0.78), (0.1, 0.9)], M, r=0, n=1, seg=12)


def hedge(m, x, z, w, d, h=0.95, y=0.0, dense=6):
    """A clipped hedge: a green block under a coat of small leaves."""
    m.box(x + 0.05, y, z + 0.05, w - 0.1, h - 0.06, d - 0.1, HEDGE, b=0.1, n=2)
    if lean(m):
        return
    r = m.rng
    for (a, b, n, at) in ((w, d, (0, 1, 0), lambda u, v: (x + u * w, y + h - 0.04, z + v * d)), (w, h, (0, 0, 1), lambda u, v: (x + u * w, y + v * h, z + d - 0.03)), (d, h, (1, 0, 0), lambda u, v: (x + w - 0.03, y + v * h, z + u * d)), (d, h, (-1, 0, 0), lambda u, v: (x + 0.03, y + v * h, z + u * d)), (w, h, (0, 0, -1), lambda u, v: (x + u * w, y + v * h, z + 0.03))):
        k = int(a * b * dense)
        if k < 1:
            continue
        u, v = r.random(k), r.random(k)
        Q = np.stack(np.broadcast_arrays(*at(u, v)), -1).astype(float)
        N = np.array(n, float) + r.normal(size=(k, 3)) * 0.55
        c = np.where(r.random((k, 1)) < 0.5, Tone(0x4f9440).rgb, Tone(0x37702f).rgb)
        leaves(m, Q, N, np.full(k, 0.3) * (0.8 + r.random(k) * 0.4), c)


def cone(m, x, z, h=2.5, r=0.9):
    with m.at(x, 0, z):
        m.lathe([(r * 0.95, 0.15), (r, 0.3), (0.12, h), (0, h + 0.03)], HEDGE, r=0.12, seg=16)
        k = 0 if lean(m) else 230
        if k:
            t, a = m.rng.random(k) ** 1.4, m.rng.random(k) * TAU
            R = r * (1 - t) + 0.1 * t
            Q = np.stack([np.cos(a) * R, 0.25 + t * (h - 0.25), np.sin(a) * R], -1)
            N = np.stack([np.cos(a), 0 * a + 0.4, np.sin(a)], -1) + m.rng.normal(size=(k, 3)) * 0.4
            leaves(m, Q, N, np.full(k, 0.27), np.where(m.rng.random((k, 1)) < 0.5, Tone(0x4f9440).rgb, Tone(0x37702f).rgb))


def statue(m, x, y, z, s=1.0, arm=1):
    """A figure in a long robe, one arm raised, on a stepped foot."""
    with m.at(x, y, z, k=s):
        m.cbox(0, 0, 0, 1.5, 0.28, 1.5, M, b=0.05)
        m.cbox(0, 0.28, 0, 1.2, 1.4, 1.2, M, b=0.05)
        m.slab(rect(-0.42, 0.5, 0.42, 1.46), 0.58, 0.05, M, b=0.03, r=0.02, n=1, back=False)
        m.cbox(0, 1.68, 0, 1.46, 0.2, 1.46, M, b=0.06)
        def f(px, py, pz):
            a = np.arctan2(pz, px)
            robe = np.hypot(px, pz * 1.15) - (0.46 - 0.17 * np.clip(py / 1.6, 0, 1) + 0.03 * np.sin(a * 9 + py * 2.5) * np.clip(1.5 - py, 0, 1))
            robe = np.maximum(np.maximum(robe, -py), py - 1.65)
            d = smin(robe * 0.85, d_ball(px, py, pz, (0, 1.75, 0), (0.33, 0.5, 0.24)), 0.12)
            d = smin(d, d_ball(px, py, pz, (0, 2.52, 0.03), (0.17, 0.22, 0.19)), 0.07)
            d = np.minimum(d, d_ball(px, py, pz, (0, 2.62, -0.08), (0.19, 0.18, 0.19)))
            d = smin(d, d_limb(px, py, pz, (0.28 * arm, 2.02, 0), (0.5 * arm, 2.45, 0.12), 0.1, 0.08), 0.08)
            d = smin(d, d_limb(px, py, pz, (0.5 * arm, 2.45, 0.12), (0.46 * arm, 2.95, 0.2), 0.08, 0.06), 0.04)
            d = smin(d, d_limb(px, py, pz, (-0.28 * arm, 2.02, 0), (-0.45 * arm, 1.5, 0.12), 0.1, 0.08), 0.08)
            return smin(d, d_limb(px, py, pz, (-0.45 * arm, 1.5, 0.12), (-0.12 * arm, 1.3, 0.36), 0.08, 0.06), 0.04)
        with m.at(0, 1.88, 0):
            m.carve(f, (-0.75, -0.02, -0.6), (0.75, 3.1, 0.6), 0.05, M, tris=500 if lean(m) else 1900)


def urn(m, x, y, z, s=1.0):
    with m.at(x, y, z, k=s):
        m.cbox(0, 0, 0, 0.8, 0.2, 0.8, M, b=0.04)
        m.lathe([(0.3, 0.2), (0.16, 0.34), (0.2, 0.46), (0.5, 0.72), (0.56, 1.0), (0.68, 1.1), (0.68, 1.2), (0.54, 1.2), (0.5, 1.06), (0, 1.02)], M, r=0.04, seg=24)
        bush(m, 0, 1.36, 0, 0.58, GREEN, 170, 0.22, [0xf2587a, 0xffffff], 12)


def flowers(m, x, z, w, d, colours, n):
    m.box(x, 0, z, w, 0.26, d, SOIL, b=0.05)
    for i in range(n):
        q, t = m.rng.random(2)
        bush(m, x + 0.25 + q * (w - 0.5), 0.36, z + 0.25 + t * (d - 0.5), 0.27, GREEN, 26, 0.18, [colours[i % len(colours)]], 2)


def house(m):
    """The main block, its two links and its two wings."""
    # ---------- The plinth, the terrace and the steps ----------
    m.box(-X - 0.4, 0, -D - 0.4, X * 2 + 0.8, P, D + 0.8, MB, b=0.08, cut=6)
    for s in (-1, 1):
        m.box(MW / 2 + LW - 0.4 if s > 0 else -X - 0.4, 0, 0.3, WW + 0.8, P, WZ + 0.1, MB, b=0.08, cut=6)
        m.box(MW / 2 + LW - 0.55 if s > 0 else -X - 0.55, P - 0.2, 0.2, WW + 1.1, 0.2, WZ + 0.35, M, b=0.05)
    m.box(-13.2, 0, 0.3, 26.4, P, 6.3, MB, b=0.08, cut=6)
    m.box(-13.35, P - 0.2, 0.3, 26.7, 0.2, 6.45, M, b=0.05)
    for i in range(6):
        m.box(-9.4, 0, 6.6, 18.8, P - (i + 1) * P / 6.6, 0.75 + i * 0.75, M, b=0.045)
    for s in (-1, 1):
        m.box(s * 10.4 - 0.9, 0, 6.4, 1.8, P + 0.35, 5.6, MB, b=0.06)
        m.box(s * 10.4 - 1.05, P + 0.35, 6.3, 2.1, 0.18, 5.85, M, b=0.05)
        urn(m, s * 10.4, P + 0.53, 11.0, 1.25)
    # ---------- Links and wings ----------
    for s in (-1, 1):
        l0 = MW / 2 if s > 0 else -MW / 2 - LW
        with m.at(0, 0, -2.0):
            hs = [hole(l0 + 2.1 + i * 3.8, P + 1.0, 2.1, 5.2) for i in range(2)]
            m.slab(rect(l0 - 0.3, P, l0 + LW + 0.3, P + F * 1.45), -0.5, 0.5, MB, holes=hs, b=0.02, r=0, n=1, back=False)
            for i in range(2):
                tall(m, l0 + 2.1 + i * 3.8, P + 1.0, 2.1, 5.2)
        for i in range(3):
            column(m, l0 + 0.8 + i * 3.2, P, 0.3, F * 1.2, 0.36, flutes=0)
        m.box(l0 - 0.1, P + F * 1.2, -2.1, LW + 0.2, 0.55, 3.0, M, b=0.05)
        m.box(l0 - 0.1, P + F * 1.2 + 0.55, -2.1, LW + 0.2, 0.3, 3.3, M, b=0.07)
        m.box(l0 - 0.1, P + F * 1.2 + 0.84, -D + 1.5, LW + 0.2, F * 0.25 - 0.84, D + 0.7 - 1.5, MB, b=0.03)
        m.box(l0 - 0.1, P, -D + 1.5, LW + 0.2, F * 1.2, 0.5, MB, b=0.03)
        balustrade(m, l0 + 0.2, P + F * 1.45, 0.45, LW - 0.4)
        w0 = MW / 2 + LW if s > 0 else -X
        w1 = w0 + WW
        dep = D - 0.5 + WZ
        cs = [w0 + WW * (0.167 + i * 0.333) for i in range(3)]
        with m.at(0, 0, WZ):
            m.slab(rect(w0, P, w1, TOPY), -0.6, 0.6, MB, holes=[hole(c, P + 1.1, 2.1, 3.9) for c in cs] + [hole(c, P + F + 1.1, 2.1, 3.3) for c in cs], b=0.02, r=0, n=1, back=False)
            for i, c in enumerate(cs):
                tall(m, c, P + 1.1, 2.1, 3.9, "ped" if i == 1 else "flat")
                tall(m, c, P + F + 1.1, 2.1, 3.3, rail=True)
            for px in (0.5, WW * 0.335, WW * 0.665, WW - 0.5):  # flat columns
                m.cbox(w0 + px, P, 0.12, 0.9, F * 2 - 1.5, 0.36, M, b=0.05)
                m.cbox(w0 + px, P, 0.18, 1.16, 0.6, 0.52, M, b=0.06)
                m.cbox(w0 + px, TOPY - 1.75, 0.16, 1.06, 0.16, 0.46, M, b=0.04)
                m.cbox(w0 + px, TOPY - 1.55, 0.18, 1.2, 0.6, 0.5, M, b=0.06)
                for q in (-1, 1):
                    with m.at(w0 + px + q * 0.46, TOPY - 1.3, 0.42, rx=math.pi / 2):
                        m.lathe([(0, 0.08), (0.08, 0.08), (0.12, 0.04), (0.2, 0.07), (0.24, -0.06), (0, -0.06)], M, r=0.02, n=1, seg=14)
        for sg in (1, -1):
            with m.at(w1 if sg > 0 else w0, 0, WZ if sg > 0 else -D + 0.5, ry=math.pi / 2 * sg):
                out = sg == s
                xs = [2.2 + i * (dep - 4.4) / 4 for i in range(5)] if out else [2.6] if sg < 0 else [2.6]
                if not out and sg < 0:
                    xs = [dep - 2.6]
                m.slab(rect(0.06, P, dep - 0.06, TOPY), -0.6, 0.6, MB, holes=[hole(c, P + 1.1, 2.0, 3.9) for c in xs] + [hole(c, P + F + 1.1, 2.0, 3.3) for c in xs], b=0.02, r=0, n=1, back=False)
                for c in xs:
                    tall(m, c, P + 1.1, 2.0, 3.9)
                    tall(m, c, P + F + 1.1, 2.0, 3.3)
        m.box(w0, P, -D + 0.5, WW, F * 2, 0.5, MB, b=0.03)
        band = lambda y, prof, t=M: ST.band(m, y, prof, t, w0, -D + 0.5, w1, WZ, r=0.04)
        band(P + F - 0.3, [(0, 0), (0.12, 0.04), (0.2, 0.2), (0.34, 0.28), (0.34, 0.46), (0, 0.54)])
        band(TOPY - 0.9, [(0, 0), (0.12, 0.02), (0.12, 0.2), (0, 0.22)], GOLD)
        band(TOPY - 0.66, [(0, 0), (0.18, 0.05), (0.26, 0.2), (0.5, 0.32), (0.7, 0.5), (0.7, 0.7), (0, 0.78)])
        for q in range(20):
            m.cbox(w0 + 0.4 + q * (WW - 0.8) / 19, TOPY - 0.5, WZ + 0.3, 0.26, 0.26, 0.36, M, b=0, skip='y')
        # A pediment with a gold sun, a hipped roof of slate behind it, chimneys.
        gy = TOPY + 0.12
        m.slab([(w0 + 0.3, gy), (w1 - 0.3, gy), (w0 + WW / 2, gy + 2.5)], WZ - 0.6, 0.6, MB, b=0.03, r=0.02, n=1)
        L = math.hypot(WW / 2 - 0.1, 2.55)
        for q in (-1, 1):
            with m.at(w0 + WW / 2 + q * (WW / 4 - 0.02), gy + 1.34, 0, rz=-q * math.atan2(2.55, WW / 2 - 0.1)):
                m.box(-L / 2 - 0.1, -0.02, WZ - 0.9, L + 0.2, 0.36, 1.45, M, b=0.07)
        with m.at(w0 + WW / 2, gy + 0.95, WZ + 0.02, rx=math.pi / 2):
            m.lathe([(0, 0.14), (0.5, 0.14), (0.62, 0.05), (0.74, 0.12), (0.8, 0)], GOLD, r=0.03, seg=30)
        for q in range(12):
            a = q / 12 * TAU
            m.rod([(w0 + WW / 2 + math.cos(a) * 0.86, gy + 0.95 + math.sin(a) * 0.86 * 0.6, WZ + 0.04), (w0 + WW / 2 + math.cos(a) * 1.35, gy + 0.95 + math.sin(a) * 1.35 * 0.5, WZ + 0.04)], 0.06, GOLD, seg=5)
        a0, a1, b0, b1, rh = w0 - 0.05, w1 + 0.05, -D + 0.45, WZ - 0.4, 3.6  # (its foot reaches the moulding all round)
        cx, in_ = (a0 + a1) / 2, 5.0
        rp = [(a0, gy, b1), (a1, gy, b1), (a1, gy, b0), (a0, gy, b0), (cx, gy + rh, b1 - in_ + 3.4), (cx, gy + rh, b0 + in_)]
        m.quad(rp[1], rp[2], rp[5], rp[4], LEAD, cut=5)
        m.quad(rp[3], rp[0], rp[4], rp[5], LEAD, cut=5)
        m.quad(rp[2], rp[3], rp[5], rp[5], LEAD, cut=3)
        m.quad(rp[0], rp[1], rp[4], rp[4], LEAD, cut=3)
        for a, b in ((0, 4), (1, 4), (2, 5), (3, 5), (4, 5)):
            m.rod([rp[a], rp[b]], 0.13, Tone(0x8a9aa8, "clean", 0.4, 0.6), seg=6)
        for cz in (-9.0, -1.0):
            with m.at(w0 + WW / 2 + (3.9 if s > 0 else -3.9), TOPY + 0.6, cz):
                m.cbox(0, 0, 0, 1.4, 4.0, 1.4, MB, b=0.05)
                m.cbox(0, 3.9, 0, 1.8, 0.24, 1.8, M, b=0.05)
                for q in (-0.35, 0.35):
                    m.cyl(q, 4.12, 0, 0.22, 0.6, CLAY, seg=14)
    # ---------- The main block ----------
    lo = [(c, P + 0.9, 2.2, 4.2) for c in (-9.4, -5.6, 5.6, 9.4)]
    hi = [(c, P + F + 1.0, 2.2, 3.6) for c in (-9.4, -5.6, 5.6, 9.4)] + [(-2.6, P + F + 1.0, 1.8, 3.8), (2.6, P + F + 1.0, 1.8, 3.8), (0, P + F + 0.9, 2.0, 4.1)]
    top = TOPY + 0.6
    m.slab(rect(-MW / 2, P, MW / 2, top), -0.6, 0.6, MB, holes=[hole(*q) for q in lo + hi] + [rect(-1.7, P + 0.01, 1.7, P + 5.4)], b=0.02, r=0, n=1, back=False)
    for q in lo:
        tall(m, *q, "ped")
    for i, q in enumerate(hi):
        tall(m, *q, "ped" if i == 6 else "flat", rail=i != 6)
    for sg in (1, -1):
        with side(m, sg, MW / 2 if sg > 0 else -MW / 2, 0, -D, D):
            m.slab(rect(0.06, P, D - 0.06, top), -0.6, 0.6, MB, b=0.02, r=0, n=1, back=False, holes=[hole(3.4 + i * 4, P + F * 1.45 + 0.6, 1.8, 2.7) for i in range(3)])
            for i in range(3):
                tall(m, 3.4 + i * 4, P + F * 1.45 + 0.6, 1.8, 2.7)
    m.box(-MW / 2, P, -D, MW, top - P, 0.5, MB, b=0.03)
    band = lambda y, prof, t=M: ST.band(m, y, prof, t, -MW / 2, -D, MW / 2, 0, r=0.04)
    band(P + F - 0.3, [(0, 0), (0.12, 0.04), (0.2, 0.2), (0.34, 0.28), (0.34, 0.46), (0, 0.54)])
    band(top - 0.95, [(0, 0), (0.12, 0.02), (0.12, 0.2), (0, 0.22)], GOLD)
    band(top - 0.7, [(0, 0), (0.18, 0.05), (0.26, 0.2), (0.5, 0.34), (0.72, 0.54), (0.72, 0.74), (0, 0.8)])
    for q in range(34):
        if abs(-MW / 2 + 0.4 + q * (MW - 0.8) / 33) > 9:
            m.cbox(-MW / 2 + 0.4 + q * (MW - 0.8) / 33, top - 0.52, 0.3, 0.26, 0.26, 0.36, M, b=0.03)
    for s in (-1, 1):  # corner stones
        for i in range(15):
            w = 1.05 if i % 2 else 0.72
            m.box(-MW / 2 - 0.06 if s < 0 else MW / 2 + 0.06 - w, P + 0.05 + i * 0.86, -0.6, w, 0.8, 0.68, M, b=0.05)
    m.box(-MW / 2 - 0.02, top, -D - 0.02, MW + 0.04, 0.12, D + 0.04, Tone(0xb9b3a4, "paving", 0.85), b=0.02)
    balustrade(m, -MW / 2, top + 0.1, 0.2, MW / 2 - 8.6)
    balustrade(m, 8.6, top + 0.1, 0.2, MW / 2 - 8.6)
    balustrade(m, MW / 2 + 0.2, top + 0.1, 0.2, D, math.pi / 2)
    balustrade(m, -MW / 2 - 0.2, top + 0.1, 0.2, D, math.pi / 2)
    for s in (-1, 1):
        statue(m, s * MW / 2, top + 0.1, 0.2, 0.85, s)
    # The hall behind the great door: marble floor, a stair, a chandelier.
    m.box(-4.0, P, -7.0, 8.0, 0.05, 6.5, Tone(0xf3eee2, "clean", 0.12), b=0.01)
    for i in range(4):
        for j in range(4):
            if (i + j) % 2:
                m.box(-2.0 + i * 1.0, P + 0.05, -4.6 + j * 1.0, 1.0, 0.012, 1.0, Tone(0x3b4654, "clean", 0.12), b=0, n=0)
    m.box(-4.0, P, -7.1, 8.0, 6.0, 0.1, Tone(0xf0ddb0, "paper", 0.8), b=0.01)
    for s in (-1, 1):
        m.box(s * 4.0 - 0.05, P, -7.0, 0.1, 6.0, 6.5, Tone(0xf0ddb0, "paper", 0.8), b=0.01)
    m.box(-4.0, P + 5.9, -7.0, 8.0, 0.1, 6.5, CEIL, b=0.01)
    for i in range(9):
        m.box(-1.6, P + i * 0.32, -4.4 - i * 0.28, 3.2, 0.32, 0.3, M, b=0.03)
        m.box(-0.9, P + i * 0.32 + 0.32, -4.4 - i * 0.28, 1.8, 0.02, 0.3, Tone(0xb8322a, "canvas", 0.9), b=0)
    m.bulb(0, P + 4.4, -2.6, 0.22, 1800)
    m.torus(0, P + 4.2, -2.6, 0.7, 0.05, GOLD, seg=24, tube=6)
    for i in range(8):
        m.ball(math.cos(i / 8 * TAU) * 0.7, P + 4.36, -2.6 + math.sin(i / 8 * TAU) * 0.7, 0.07, Tone(0xffe0a8, "clean", 0.4, g=1.0), seg=8, rings=5)
    m.slab(rect(-2.4, P, 2.4, P + 5.75), -0.02, 0.24, M, b=0.05, r=0.02, n=1, back=False, holes=[rect(-1.7, P + 0.005, 1.7, P + 5.4)])
    m.slab(rect(-1.7, P, 1.7, P + 5.4), -0.42, 0.2, GOLD, b=0.03, r=0.02, n=1, back=False, holes=[rect(-1.58, P + 0.01, 1.58, P + 4.25), rect(-1.58, P + 4.42, 1.58, P + 5.28)])
    m.box(-1.6, P + 4.4, -0.36, 3.2, 0.9, 0.03, GLASS, b=0.004)
    for i in range(1, 6):
        a = i / 6 * math.pi
        m.rod([(0, P + 4.42, -0.3), (math.cos(a) * 1.55, P + 4.42 + min(0.86, math.sin(a) * 1.55), -0.3)], 0.028, GOLD, seg=5)
    for s, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(s * 1.57, P + 0.04, -0.3):
            with m.into(nm):
                a, b = (0.02, 1.55) if s < 0 else (-1.55, -0.02)
                m.slab(rect(a, 0, b, 4.18), -0.08, 0.16, DOOR, b=0.03, r=0.02, n=2)
                for y0, y1 in ((0.2, 1.25), (1.45, 2.75), (2.95, 3.98)):
                    m.slab(rect(a + 0.2, y0, b - 0.2, y1), 0.06, 0.06, DOOR, b=0.04, r=0.03, n=2, back=False)
                    m.slab(rect(a + 0.17, y0 - 0.03, b - 0.17, y1 + 0.03), 0.07, 0.03, GOLD, b=0.01, r=0.03, n=1, back=False, holes=[rect(a + 0.22, y0 + 0.02, b - 0.22, y1 - 0.02)])
                hx = b - 0.12 if s < 0 else a + 0.12
                m.ball(hx, 1.95, 0.2, 0.1, GOLD, seg=16, rings=10)
    # ---------- The columned front ----------
    pz, ch = 4.6, F * 2 - 0.9
    for i in range(6):
        column(m, -7.5 + i * 3.0, P, pz, ch, 0.62, flutes=20)
    for x in (-7.5, 7.5):
        column(m, x, P, 1.4, ch, 0.62, flutes=20)
    dz = pz + 1.2
    m.box(-8.7, P + ch, -0.1, 17.4, 0.98, dz, M, b=0.06)
    m.box(-8.86, P + ch + 0.98, -0.1, 17.72, 0.24, dz + 0.24, GOLD, b=0.05)
    m.box(-9.1, P + ch + 1.22, -0.1, 18.2, 0.46, dz + 0.55, M, b=0.1)
    for q in range(26):
        m.cbox(-8.6 + q * 17.2 / 25, P + ch + 1.0, dz + 0.24, 0.3, 0.24, 0.36, M, b=0.03)
    m.box(-8.4, P + ch - 0.16, 0.2, 16.8, 0.18, pz + 0.2, M, b=0.03)
    gy = P + ch + 1.68
    m.slab([(-9.0, gy), (9.0, gy), (0, gy + 3.65)], dz - 0.6, 0.5, MB, b=0.03, r=0.02, n=1)
    # (It ends at the dome's base with a wall of its own, clear of the pillars.)
    m.quad((-9.0, gy, dz - 0.4), (0, gy + 3.65, dz - 0.4), (0, gy + 3.65, -1.1), (-9.0, gy, -1.1), LEAD, cut=4)
    m.quad((0, gy + 3.65, dz - 0.4), (9.0, gy, dz - 0.4), (9.0, gy, -1.1), (0, gy + 3.65, -1.1), LEAD, cut=4)
    m.slab([(-9.1, gy - 0.05), (9.1, gy - 0.05), (0, gy + 3.76)], -1.5, 0.45, MB, b=0.03, r=0.02, n=1)
    L = math.hypot(9.3, 3.77)
    for q in (-1, 1):
        with m.at(q * 4.62, gy + 1.98, 0, rz=-q * math.atan2(3.77, 9.3)):
            m.box(-L / 2 - 0.15, -0.05, dz - 0.7, L + 0.3, 0.3, 1.3, M, b=0.07)
            m.box(-L / 2 - 0.2, 0.25, dz - 0.75, L + 0.4, 0.2, 1.55, M, b=0.06)
    with m.at(0, gy + 1.4, dz - 0.1, rx=math.pi / 2):
        m.lathe([(0, 0.2), (0.66, 0.2), (0.7, 0.26), (0.88, 0.26), (0.98, 0.1), (0.98, 0)], GOLD, r=0.03, seg=36)
        m.lathe([(0, 0.24), (0.66, 0.24)][::-1], NAVY, r=0, n=1, seg=30)
    for s in (-1, 1):  # gold leaves each side of the crest
        m.rod(spline([(s * 1.05, gy + 0.65, dz), (s * 2.4, gy + 0.55, dz + 0.04), (s * 4.6, gy + 0.62, dz), (s * 5.9, gy + 0.5, dz)], 5), 0.06, GOLD, seg=6)
        for i in range(9):
            for v in (-1, 1):
                with m.at(s * (1.4 + i * 0.5), gy + 0.6, dz + 0.02, rz=s * (v * 0.9) if s > 0 else -(-v * 0.9) + math.pi):
                    m.ball(0.26, 0, 0, 0.3 - i * 0.014, GOLD, sy=0.34, sz=0.22, seg=10, rings=6)
    hanging_lantern(m, 0, P + ch - 0.16, 2.8, r=0.42, h=1.0, power=2600, node="sway", chain=1.4)
    for x in (-6, 6):
        m.light(x, P + 7.5, 3.0, 900, 0.3)
    for s in (-1, 1):
        for x in (3.6, 7.6, 11.4, 23.6, 30.4):  # lamps in the ground wash the walls at night
            z = 0.9 if x < 13 else WZ + 0.9
            m.light(s * x, P + 0.35 if x < 13 else 0.5, z, 330, 0.12)
    m.box(-5.9, P + ch - 0.02, dz - 0.05, 11.8, 1.06, 0.12, GOLD, b=0.03)
    m.mark("sign", 0, P + ch + 0.04, dz + 0.16, w=11.5, h=0.92)
    m.box(-5.77, P + ch + 0.02, dz + 0.02, 11.54, 0.96, 0.12, WHITE, b=0.02)
    # ---------- The dome ----------
    dz = -D / 2
    dy = top + 0.1
    with m.at(0, dy, dz):
        m.box(-6.4, 0, -6.4, 12.8, 1.3, 12.8, MB, b=0.06)
        m.box(-6.6, 1.3, -6.6, 13.2, 0.22, 13.2, M, b=0.06)
        m.lathe([(5.6, 1.5), (5.6, 2.0), (5.45, 2.1), (4.3, 2.1)], M, r=0.05, seg=48)
        m.lathe([(4.4, 2.0), (4.4, 6.5)], M, r=0, n=1, seg=48)
        for i in range(16):
            a = i / 16 * TAU + math.pi / 16
            column(m, math.cos(a) * 5.0, 2.08, math.sin(a) * 5.0, 4.22, 0.27, flutes=0)
            b = a + math.pi / 16
            with m.at(math.cos(b) * 4.4, 0, math.sin(b) * 4.4, ry=math.pi / 2 - b):
                rooms(m, -0.6, 2.85, 1.2, 2.8, 0.05)
                m.slab(rect(-0.75, 2.7, 0.75, 5.8), -0.05, 0.24, M, holes=[rect(-0.58, 2.86, 0.58, 5.62)], b=0.03, r=0.02, n=1, back=False)
                m.box(-0.04, 2.86, 0.04, 0.08, 2.76, 0.08, M, b=0.01)
                m.box(-0.58, 4.2, 0.04, 1.16, 0.07, 0.08, M, b=0.01)
        m.lathe([(5.3, 6.28), (5.5, 6.34), (5.5, 6.55), (5.72, 6.7), (5.72, 6.86), (5.3, 6.9)], M, r=0.05, seg=56)
        m.lathe([(5.4, 6.88), (5.46, 6.95), (5.4, 7.08), (4.9, 7.1)], GOLD, r=0.03, seg=56)
        t = np.linspace(0, math.pi / 2 * 0.93, 15)
        m.lathe(None, DOME, smooth=[(math.cos(q) * 4.92, 7.05 + math.sin(q) * 5.5) for q in t], seg=96)
        for i in range(24):
            a = i / 24 * TAU
            big = i % 2 == 0
            m.rod([(math.cos(a) * math.cos(q) * 4.95, 7.05 + math.sin(q) * 5.53, math.sin(a) * math.cos(q) * 4.95) for q in t[::2]], 0.11 if big else 0.05, GOLD if big else Tone(0x8aa6bc, "clean", 0.34, 0.5), seg=6 if big else 4)
        for q in t[3:12:3]:
            m.torus(0, 7.05 + math.sin(q) * 5.5, 0, math.cos(q) * 4.93, 0.045, Tone(0x8aa6bc, "clean", 0.34, 0.5), seg=48, tube=4)
        with m.at(0, 12.35, 0):
            m.lathe([(1.15, 0), (1.15, 0.2), (1.0, 0.36), (0, 0.4)], M, r=0.04, seg=28)
            for i in range(8):
                m.cyl(math.cos(i / 8 * TAU) * 0.74, 0.36, math.sin(i / 8 * TAU) * 0.74, 0.11, 1.5, M, seg=10)
            m.cyl(0, 0.4, 0, 0.36, 1.35, Tone(0xffe0a8, "clean", 0.4, g=0.9), seg=14)
            m.lathe([(0.9, 1.84), (1.0, 1.95), (1.0, 2.08), (0.8, 2.14), (0.5, 2.6), (0.12, 3.1), (0.07, 3.2), (0.07, 4.1), (0, 4.6)], GOLD, r=0.05, seg=26)
            m.ball(0, 3.5, 0, 0.24, GOLD, seg=16, rings=10)
    m.mark("lamp0", 0, P + 6, 4.4)


def grounds(m):
    fz, R, r0, gz = 27.0, 12.5, 6.6, 46.0
    with m.into("ground"):
        def ring(a, b, y, seg=72):
            def f(u, v):
                t = -v * TAU
                q = a + (b - a) * u
                return np.stack([np.cos(t) * q, 0 * u + y, fz + np.sin(t) * q], -1)
            m.sheet(f, 3, seg, GRAVEL)
        ring(r0, R, 0.07)
        slabs = lambda x0_, z0_, x1_, z1_, y: m.quad((x0_, y, z1_), (x1_, y, z1_), (x1_, y, z0_), (x0_, y, z0_), GRAVEL, cut=5)
        slabs(-10.2, 11.0, 10.2, fz - 8.6, 0.064)
        slabs(-3.4, fz + R - 0.8, 3.4, 47, 0.065)
        slabs(-34, 9.4, -13.4, 28.2, 0.06)
        slabs(-13.6, 13.5, -9, 25, 0.057)
        for x, z, w, d in ((-34.2, 9.2, 20.8, 0.32), (-34.2, 9.2, 0.32, 19), (-34.2, 28.1, 20.4, 0.32)):
            m.box(x, 0, z, w, 0.24, d, M, b=0.05)
        for rr in (r0, R):
            n = 72
            for i in range(n):
                a = i / n * TAU
                x, z = math.cos(a) * rr, math.sin(a) * rr
                if rr == R and ((x < -9.4 and -10 < z < 1) or (z < -9 and abs(x) < 10.4) or (z > 0 and abs(x) < 3.6)):
                    continue
                with m.at(x, 0, fz + z, ry=-a):
                    m.box(-0.15, 0, -rr * math.pi / n + 0.03, 0.3, 0.24, rr * TAU / n - 0.06, M, b=0.05)
    with m.into("fountain"):
        with m.at(0, 0, fz, k=1.3):
            props.fountain(m, 3.5)
        for i in range(30):
            a = i / 30 * TAU
            bush(m, math.cos(a) * 5.9, 0.36, fz + math.sin(a) * 5.9, 0.46, GREEN, 46, 0.24, [(0xf2587a, 0xffffff, 0xffc93c)[i % 3]], 4)
    # The clipped garden by the cars.
    with m.into("garden"):
        bx, g = -30.5, 15.4
        for hx, hz, w, d in ((0, 14, 15, 1.1), (0, 29, 15, 1.1), (0, 15.1, 1.1, 13.9), (13.9, 15.1, 1.1, 13.9), (3, 17, 4, 1), (3, 18, 1, 3), (8, 17, 4, 1), (11, 18, 1, 3), (3, 26, 4, 1), (3, 23, 1, 3), (8, 26, 4, 1), (11, 23, 1, 3)):
            hedge(m, bx + hx, hz + g, w, d * 0.94)
        statue(m, bx + 7.5, 0, 22 + g - 0.6, 1.05)
        for fx, z in ((4.3, 18.3), (8.2, 18.3), (4.3, 23.2), (8.2, 23.2)):
            flowers(m, bx + fx, z + g - 0.6, 2.4, 2.4, (0xff5c7a, 0xffffff, 0xffc93c), 10)
        for s in (-1, 1):
            for i in range(3):
                cone(m, s * 5.2, fz + R + 1.8 + i * 2.4)
            for i in range(2 if s < 0 else 0, 4):
                with m.at(s * (33.4 + (i % 2) * 0.6), 0, 12.5 + i * 8.2, k=0.9, ry=i * 1.7):
                    pine(m, 1)
        statue(m, 13.6, 0, 14.2, 1.15, -1)
        for x, z in ((13.4, fz + 9.5), (-13.4, fz + 9.5), (13.4, fz - 9.6)):
            with m.at(x, 0, z):
                lamp.build(m)
        with m.at(14.4, 0, fz, ry=-math.pi / 2):
            props.bench(m, 3.6)
        for i in range(9):
            hedge(m, 7.2 + i * 3.1, gz - 2.3, 2.9, 1.3, 1.15, dense=6)
    # The pool: blue tiles under the water, a stone edge, steps, loungers under parasols.
    with m.into("pool"):
        px = 16.1
        m.box(px, 0, 14, 16, 0.3, 3.0, PAVE, b=0.05, cut=1.6)
        m.box(px, 0, 25.6, 16, 0.3, 3.0, PAVE, b=0.05, cut=1.6)
        m.box(px, 0, 17.0, 2.2, 0.3, 8.6, PAVE, b=0.05, cut=1.6)
        m.box(px + 13.8, 0, 17.0, 2.2, 0.3, 8.6, PAVE, b=0.05, cut=1.6)
        x0, x1, z0, z1 = px + 2.7, px + 13.3, 17.5, 25.1
        for ex, ez, w, d in ((2.2, 17, 11.6, 0.5), (2.2, 25.1, 11.6, 0.5), (2.2, 17.5, 0.5, 7.6), (13.3, 17.5, 0.5, 7.6)):
            m.box(px + ex, 0.2, ez, w, 0.34, d, M, b=0.07)
        # (The ground is flat here, so the pool stands a little proud and its floor is close under the water.)
        m.quad((x0, 0.06, z1), (x1, 0.06, z1), (x1, 0.06, z0), (x0, 0.06, z0), TILE, cut=8)
        for a, b in (((x0, z0), (x1, z0)), ((x1, z0), (x1, z1)), ((x1, z1), (x0, z1)), ((x0, z1), (x0, z0))):
            m.quad((a[0], 0.06, a[1]), (b[0], 0.06, b[1]), (b[0], 0.22, b[1]), (a[0], 0.22, a[1]), Tone(0x2b7fa6, "panel", 0.2))
        for i in range(3):
            m.box(x0, 0.06, z0 + 0.4, 0.7 * (3 - i), 0.1 * (i + 1), 2.4, TILE, b=0.02)
        for q in range(2):
            m.box(x0 + 2.6, 0.062, z0 + 2.2 + q * 2.8, 6.4, 0.012, 0.3, Tone(0x1f5f8c, "panel", 0.2), b=0)
        m.mark("pool", (x0 + x1) / 2, 0.42, (z0 + z1) / 2, w=x1 - x0, d=z1 - z0)
        for q in (0, 0.8):  # a ladder's rails
            m.rod(spline([(px + 11.0 + q, 0.0, 24.7), (px + 11.0 + q, 0.9, 24.75), (px + 11.0 + q, 1.25, 25.1), (px + 11.0 + q, 0.95, 25.5), (px + 11.0 + q, 0.3, 25.6)], 5), 0.06, STEEL, seg=8)
        for i in range(3):
            with m.at(px + 3.5 + i * 4, 0.3, 14.5):
                m.box(-0.62, 0.36, 0, 1.24, 0.1, 2.3, TEAK, b=0.03)
                for q in range(8):
                    m.box(-0.6, 0.45, 0.08 + q * 0.28, 1.2, 0.05, 0.22, TEAK, b=0.015)
                for a in (-0.52, 0.52):
                    for b in (0.2, 2.1):
                        m.cbox(a, 0, b, 0.1, 0.38, 0.1, TEAK, b=0.015)
                m.box(-0.56, 0.5, 0.75, 1.12, 0.14, 1.5, WHITE, b=0.06, n=2)
                with m.at(0, 0.52, 0.75, rx=0.72):
                    m.box(-0.56, 0, -1.15, 1.12, 0.14, 1.15, WHITE, b=0.06, n=2)
                    m.box(-0.4, 0.13, -1.05, 0.8, 0.14, 0.36, BLUE, b=0.06, n=2)
                if i < 2:
                    with m.at(2.0, 0, 0.8):
                        m.cyl(0, 0, 0, 0.36, 0.1, M, seg=20)
                        m.rod([(0, 0, 0), (0, 3.7, 0)], 0.06, TEAK, seg=8)
                        n = 8
                        for k in range(n):
                            a, b = k / n * TAU, (k + 1) / n * TAU
                            c = Tone(0xfaf5e8 if (k + i) % 2 else 0x2f7fe6, "canvas", 0.85)
                            def gore(u, v, a=a, b=b):
                                t = a + (b - a) * v
                                q = 1.95 * u * (1 - 0.06 * np.sin(v * math.pi) * u)
                                return np.stack([np.cos(t) * q, 3.68 - 0.75 * u ** 1.35, np.sin(t) * q], -1)
                            m.sheet(gore, 6, 4, c, double=0.02, edges="b")
                            m.rod([(0, 3.62, 0), (math.cos(a) * 1.0, 3.36, math.sin(a) * 1.0), (math.cos(a) * 1.93, 2.92, math.sin(a) * 1.93)], 0.022, TEAK, seg=4)
                        m.ball(0, 3.74, 0, 0.09, GOLD, seg=10, rings=6)
        round_table(m, px + 13.9, 15.3, 0.6, 0.3)
        for a in (0.4, 2.6):
            m.cyl(px + 13.9 + math.cos(a) * 0.3, 0.96, 15.3 + math.sin(a) * 0.3, 0.1, 0.34, Tone([0xf2a62e, 0xd8503e][a > 1], "clean", 0.2), seg=12)
        m.torus(px + 6.4, 0.5, 22.6, 0.55, 0.2, Tone(0xf0684a, "clean", 0.35), seg=24, tube=10)  # a rubber ring
    # The wall and the gates.
    with m.into("gates"):
        for s in (-1, 1):
            with m.at(s * 5.0, 0, gz):
                m.cbox(0, 0, 0, 2.2, 0.5, 2.2, MB, b=0.06)
                m.cbox(0, 0.5, 0, 1.8, 5.2, 1.8, MB, b=0.05)
                for q in range(6):
                    m.cbox(0, 0.62 + q * 0.86, 0, 1.92, 0.76, 1.92, M, b=0.06)
                m.cbox(0, 5.7, 0, 2.0, 0.18, 2.0, GOLD, b=0.03)
                m.cbox(0, 5.88, 0, 2.4, 0.36, 2.4, M, b=0.09)
                m.lathe([(0.5, 6.24), (0.3, 6.4), (0.3, 6.5)], M, r=0.03, seg=20)
                m.ball(0, 7.1, 0, 0.66, GOLD, seg=24, rings=16)
                with m.at(0, 4.3, 0.98):
                    m.cbox(0, 0, 0.1, 0.4, 0.62, 0.26, IRON, b=0.04)
                    m.cbox(0, 0.08, 0.13, 0.28, 0.44, 0.26, Tone(0xffe0a8, "clean", 0.4, g=0.9), b=0.03)
            with m.at(s * 4.1, 0, gz, ry=math.pi / 2 + (0.5 if s > 0 else -0.5)):
                for i in range(12):
                    x = 0.06 + i * 0.335
                    h = 3.5 + math.sin(i / 11 * math.pi * 0.5) * 1.25
                    m.rod([(x, 0.2, 0), (x, 0.2 + h, 0)], 0.045, IRON, seg=6)
                    m.cyl(x, 0.2 + h, 0, 0.09, 0.36, GOLD, top=0.004, seg=6, n=1, b=0.01)
                for y in (0.4, 1.9, 3.3):
                    m.box(0, y, -0.05, 3.78, 0.12, 0.1, IRON, b=0.02)
                for q in range(5):
                    with m.at(0.42 + q * 0.72, 2.6, 0, rx=math.pi / 2):
                        m.torus(0, 0, 0, 0.3, 0.035, GOLD, seg=20, tube=5)
                with m.at(1.9, 1.15, 0, rx=math.pi / 2):
                    m.torus(0, 0, 0, 0.55, 0.05, GOLD, seg=28, tube=6)
                    m.cyl(0, -0.04, 0, 0.4, 0.08, GOLD, seg=24)
            a = 6.0 if s > 0 else -34.5
            m.box(a, 0, gz - 0.35, 28.5, 1.0, 0.7, MB, b=0.05)
            m.box(a, 1.0, gz - 0.43, 28.5, 0.14, 0.86, M, b=0.04)
            for i in range(44):
                q = a + 0.3 + i * 0.648
                m.rod([(q, 1.1, gz), (q, 3.25, gz)], 0.036, IRON, seg=4)
                m.cyl(q, 3.25, gz, 0.075, 0.3, GOLD, top=0.004, seg=5, n=1, b=0)
            for y in (1.4, 2.95):
                m.box(a, y, gz - 0.04, 28.5, 0.08, 0.08, IRON, b=0)
            for i in range(1, 4):
                with m.at(s * (5.0 + i * 9.7), 0, gz):
                    m.cbox(0, 0, 0, 1.2, 3.7, 1.2, MB, b=0.05)
                    m.cbox(0, 3.7, 0, 1.5, 0.24, 1.5, M, b=0.06)
                    m.ball(0, 4.28, 0, 0.4, GOLD, seg=18, rings=12)


PAVE = Tone(0xe6dcc6, "paving", 0.8)


def mansion(m):
    m.tiny = 0.31  # (seen from thirty paces)
    house(m)
    grounds(m)
    m.mark("door", 0, 0, 12.4)


MORE = {"mansion": (mansion, 97)}
