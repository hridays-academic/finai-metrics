"""The glass office tower and the skyscraper (heroes.py builds them)."""
import math

import numpy as np

import lamp
import props
import store as ST
import traffic
from green import birch
from kit import TAU, Tone, rect, spline
from parts import *  # noqa: F403
from plants import DEEP, FLOWERS, GREEN, bush, clump
from heroes2 import CEIL, CONC, FRAME, PAVE, side

MARBLE = Tone(0xf3eee2, "clean", 0.14)
MARBLED = Tone(0x4a5563, "clean", 0.16)
ALU = Tone(0xf4f2ec, "clean", 0.42)
SILVER = Tone(0xc9d0d6, "clean", 0.28, 0.9)
WALNUT = Tone(0x7b4f30, "wood", 0.42)
LIT = Tone(0xffe2b0, "clean", 0.5, g=0.55)
WATER = Tone(0x3f97b8, "ripple", 0.06)


def glazing(m, a, b, c, d, bays, floors, tone, kind="curtain", r0=0):
    """Painted glass between four corners (low left, low right, high right, high left): bays x floors rooms behind it."""
    a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d))
    n = np.cross(b - a, d - a)
    n /= np.linalg.norm(n)
    v = np.linspace(0, 1, floors + 1)
    P = np.array([(a + (b - a) * u) * (1 - t) + (d + (c - d) * u) * t for t in v for u in (0, 0.5, 1)])
    UV = np.array([[r0 + bays * u, t * floors] for t in v for u in (0, 0.5, 1)])
    q = np.arange(len(P)).reshape(floors + 1, 3)
    f = np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4)
    t = Tone(tone, kind, 0.1, skin="room") if isinstance(tone, int) else tone
    m.add(P, np.tile(n, (len(P), 1)), UV, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), t)


def around(m, x0, z0, x1, z1):
    """The four walls of a block, each as (frame, length): x runs along the wall, z out of it."""
    w, d = x1 - x0, z1 - z0
    yield m.at(x0, 0, z1), w
    yield m.at(x1, 0, z1, ry=math.pi / 2), d
    yield m.at(x1, 0, z0, ry=math.pi), w
    yield m.at(x0, 0, z0, ry=-math.pi / 2), d


def clear_wall(m, x0, x1, y0, h, step=2.4, rail=(0.45,), post=SILVER):
    """Clear glass between slim posts, in a wall frame."""
    n = max(1, round((x1 - x0) / step))
    m.box(x0, y0, -0.03, x1 - x0, h, 0.03, GLASS, b=0.004)
    for i in range(n + 1):
        m.cbox(x0 + (x1 - x0) * i / n, y0, 0, 0.13, h, 0.2, post, b=0.02)
    for q in (0.0, *rail, 1.0):
        m.box(x0, y0 + (h - 0.12) * q, -0.07, x1 - x0, 0.12, 0.16, post, b=0.02)


def sofa(m, x, z, ry, tone=NAVY, w=2.4):
    with m.at(x, 0, z, ry=ry):
        m.box(-w / 2, 0.18, -0.5, w, 0.36, 1.0, tone, b=0.1, n=2)
        m.box(-w / 2, 0.5, -0.56, w, 0.62, 0.28, tone, b=0.1, n=2)
        for s in (-1, 1):
            m.cbox(s * (w / 2 - 0.12), 0.45, -0.02, 0.26, 0.38, 0.98, tone, b=0.09, n=2)
            m.cbox(s * w * 0.22, 0.52, 0.06, w * 0.4, 0.14, 0.76, tone, b=0.06, n=2)


def round_table(m, x, z, r=0.7, y=0.0):
    m.cyl(x, y, z, 0.32, 0.05, BRASS, seg=18)
    m.cyl(x, y, z, 0.05, 0.62, BRASS, seg=10)
    m.cyl(x, y + 0.6, z, r, 0.06, MARBLE, seg=26)


def big_pot(m, x, z, y=0.0, s=1.0, tone=ALU):
    """A tall pot with a leafy plant, for lobbies and terraces."""
    with m.at(x, y, z, k=s):
        m.lathe([(0, 0), (0.42, 0), (0.6, 1.1), (0.54, 1.1), (0.5, 0.98), (0, 0.96)], tone, r=0.05, seg=22)
        clump(m, (0, 1.9, 0), 0.85, 260, 0.36, GREEN, sy=1.1, inner=0.4, core=0.3)


def car(m, x, z, ry, colour, kind=traffic.hatch, q=1):
    was = traffic.COAT
    traffic.COAT = Tone(colour, "clean", 0.3, skin="coat")
    with m.at(x, 0, z, ry=ry):
        kind(m, q)
        for hx, hz in m.wheels["at"]:
            traffic.wheel(m, q, m.wheels["r"], 0.42, hx, hz)
    traffic.COAT = was


def lift_doors(m, x, y, w=1.7, h=3.4):
    m.slab(rect(x - w / 2 - 0.16, y, x + w / 2 + 0.16, y + h + 0.16), 0, 0.1, BRASS, b=0.02, r=0.02, n=1, back=False, holes=[rect(x - w / 2, y + 0.01, x + w / 2, y + h)])
    for s in (-1, 1):
        m.box(x + (0.012 if s > 0 else -w / 2), y + 0.02, 0.02, w / 2 - 0.012, h - 0.02, 0.04, SILVER, b=0.012)
    m.cbox(x, y + h + 0.3, 0.05, 0.7, 0.2, 0.06, LIT, b=0.02)


# ---------- 5: the glass office tower ----------

def tower(m):
    W, D = 15.0, 14.0
    x0, x1, z1 = -W / 2, W / 2, 3.0
    z0 = z1 - D
    zc = (z0 + z1) / 2
    g0, lob = 0.4, 6.2
    with m.into("yard"):
        m.box(x0 - 3.4, 0, z0 - 2, W + 6.8, g0, D + 6.6, PAVE, b=0.06, cut=1.7)
        for s in range(2):  # two broad steps at the front
            m.box(-5.4, 0, z1 + 4.58, 10.8, g0 - (s + 1) * 0.13, 0.4 * (s + 1), CONC, b=0.03)
    # The lobby: a polished floor, a walnut wall with lifts, a desk, lamps on wires, sofas.
    yy = g0 + lob
    m.box(x0 + 0.3, g0, z0 + 0.3, W - 0.6, 0.06, D - 0.6, MARBLE, b=0.01, skip="y")
    m.box(x0 + 0.2, yy - 0.16, z0 + 0.2, W - 0.4, 0.14, D - 0.4, CEIL, b=0.01)
    m.box(x0 + 1.2, g0, z0 + 1, W - 2.4, lob - 0.1, D - 6.4, WALNUT, b=0.03)
    zb = z0 + 1 + D - 6.4
    for i in range(13):
        m.box(x0 + 1.3 + i * 0.96, g0, zb, 0.09, lob - 0.2, 0.12, Tone(0x9b6a42, "wood", 0.42), b=0.02)
    with m.at(0, 0, zb + 0.1):
        for lx in (-4.6, -2.3, 2.3, 4.6):
            lift_doors(m, lx, g0 + 0.05)
    m.cbox(0, g0, z1 - 3.7, 4.2, 1.3, 0.85, NAVY, b=0.05)
    m.cbox(0, g0 + 1.3, z1 - 3.7, 4.5, 0.12, 1.15, MARBLE, b=0.03)
    m.cbox(0, g0 + 0.2, z1 - 3.25, 3.9, 0.09, 0.06, LIT, b=0.02)
    for q in (-1.2, 1.1):
        m.cbox(q, g0 + 1.42, z1 - 3.8, 0.7, 0.5, 0.07, IRON, b=0.02)
    for s in (-1, 1):
        sofa(m, s * 5.2, z1 - 2.6, 0, BLUE)
        round_table(m, s * 5.2, z1 - 1.3, 0.55, g0)
        big_pot(m, s * 3.1, z1 - 1.3, g0, 0.9)
    for i in range(7):
        lx, ly = -5.4 + i * 1.8, yy - 1.6 - (i % 2) * 0.7
        m.rod([(lx, yy - 0.1, z1 - 2.6), (lx, ly, z1 - 2.6)], 0.016, IRON, seg=5)
        m.bulb(lx, ly - 0.16, z1 - 2.6, 0.2, 620)
    for k, (frame, L) in enumerate(around(m, x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2)):
        with frame:
            if k == 0:
                clear_wall(m, 0, L / 2 - 2.0, g0, lob, 2.0)
                clear_wall(m, L / 2 + 2.0, L, g0, lob, 2.0)
                clear_wall(m, L / 2 - 2.0, L / 2 + 2.0, g0 + 4.1, lob - 4.1, 2.0, rail=())
            else:
                clear_wall(m, 0, L, g0, lob, 2.3)
    for cx in (x0 + 0.55, -2.9, 2.9, x1 - 0.55):
        for cz in (z1 - 0.55, z0 + 0.55):
            with m.at(cx, 0, cz):
                m.lathe([(0.5, g0), (0.5, g0 + 0.16), (0.36, g0 + 0.24), (0.36, yy - 0.3), (0.48, yy - 0.16)], ALU, r=0.03, seg=24)
    # Two glass doors under a steel canopy.
    for s, nm in ((-1, "door_l"), (1, "door_r")):
        with m.at(s * 1.9, g0 + 0.05, z1 - 0.2):
            with m.into(nm):
                a, b = (0.03, 1.88) if s < 0 else (-1.88, -0.03)
                m.slab(rect(a, 0, b, 3.95), -0.06, 0.12, SILVER, holes=[rect(a + 0.13, 0.3, b - 0.13, 3.8)], b=0.02, r=0.02, n=1)
                m.box(a + 0.1, 0.26, -0.012, b - a - 0.2, 3.58, 0.024, GLASS, b=0.003)
                hx = b - 0.25 if s < 0 else a + 0.25
                m.rod([(hx, 1.0, 0.06), (hx, 1.0, 0.2), (hx, 2.5, 0.2), (hx, 2.5, 0.06)], 0.04, BRASS, seg=8)
    m.box(-4.3, g0 + 4.3, z1 - 0.12, 8.6, 0.32, 3.0, SILVER, b=0.06)
    m.box(-4.0, g0 + 4.26, z1 + 0.1, 8.0, 0.05, 2.5, LIT, b=0.01)
    for q in (-2.4, 0, 2.4):
        m.light(q, g0 + 4.1, z1 + 1.4, 240, 0.4)
    for s in (-1, 1):
        m.rod([(s * 3.9, g0 + 4.6, z1 + 2.6), (s * 3.4, yy + 0.3, z1)], 0.035, SILVER, seg=6)
        m.mark(f"lamp{s + 1}", s * 2.2, g0 + 3.9, z1 + 1.8)
    # A white belt over the lobby, with the sign standing on the canopy's line.
    m.box(x0 - 0.2, yy, z0 - 0.2, W + 0.4, 0.9, D + 0.4, ALU, b=0.07)
    signboard(m, 0, yy + 0.8 - 0.3, z1 + 0.95, 9.6, 1.9, lamps=0)
    for px in (-3.6, 3.6):
        m.box(px - 0.12, yy + 0.2, z1 + 0.1, 0.24, 1.6, 0.6, IRON, b=0.03)
    for q in range(4):
        m.light(-3.6 + q * 2.4, yy + 2.9, z1 + 1.9, 110, 0.15)
    # The glass, in three lifts of four floors: panes, deep white fins, a ledge at each floor.
    y = yy + 0.9
    lift = 12.8
    body = 0x86bfe2
    for s in range(3):
        inset = 1.6 if s == 2 else 0
        a0, b0, a1, b1 = x0 + inset, z0 + inset, x1 - inset, z1 - inset
        for k, (frame, L) in enumerate(around(m, a0, b0, a1, b1)):
            bays = round(L / 1.5)
            with frame:
                with m.into("panes"):
                    glazing(m, (0, y, 0), (L, y, 0), (L, y + lift, 0), (0, y + lift, 0), bays, 4, body, r0=s * 13 + k * 5)
                for i in range(bays + 1):
                    deep = 0.52 if i % 2 == 0 else 0.26
                    x = min(max(L * i / bays, 0.08), L - 0.08)
                    m.box(x - 0.075, y, -0.05, 0.15, lift, deep + 0.05, ALU, b=0.03, n=1)
                for j in range(1, 4):
                    m.box(0, y + j * 3.2 - 0.24, -0.02, L, 0.2, 0.2, ALU, b=0.03, n=1)
        y += lift
        m.box(a0 - 0.3, y, b0 - 0.3, a1 - a0 + 0.6, 0.5, b1 - b0 + 0.6, ALU, b=0.08)
        if s == 1:  # a roof garden where it steps back
            gy = y + 0.5
            m.box(x0 + 0.1, gy - 0.02, z1 - 1.55, W - 0.2, 0.06, 1.4, Tone(0xb07a4a, "planks", 0.6), b=0.01)
            m.box(x1 - 1.55, gy - 0.02, z0 + 0.1, 1.4, 0.06, D - 1.8, Tone(0xb07a4a, "planks", 0.6), b=0.01)
            for frame, L in list(around(m, x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1)):
                with frame:
                    m.box(0, gy, -0.05, L, 0.9, 0.035, GLASS, b=0.003)
                    m.box(0, gy + 0.9, -0.1, L, 0.08, 0.12, SILVER, b=0.02)
                    for i in range(8):
                        m.box(L * i / 7 - 0.03 if 0 < i < 7 else (0 if i == 0 else L - 0.06), gy, -0.08, 0.06, 0.9, 0.08, SILVER, b=0.015)
            for i in range(5):
                planter(m, x0 + 0.5 + i * 2.9, z1 - 0.95, 1.9, 0.6, 0.45, ALU, gy, i)
            for i in range(3):
                big_pot(m, x1 - 0.8, z0 + 2 + i * 3.6, gy, 0.75, NAVY)
        y += 0.5
    top = y
    # The roof: a plant house of grey blades, fans, a mast with a red light, tanks.
    with m.at(0, top, 0):
        m.box(-4.6, 0, z0 + 3, 9.2, 2.6, 7.4, SILVER, b=0.06)
        for frame, L in around(m, -4.6, z0 + 3, 4.6, z0 + 10.4):
            with frame:
                for i in range(int(L / 0.42)):
                    m.box(0.12 + i * 0.42, 0.25, 0, 0.22, 2.1, 0.13, FRAME, b=0.02)
        for q in (-2.6, 0.4):
            with m.at(q, 2.6, z0 + 6.5):
                m.lathe([(1.12, 0), (1.12, 0.5), (0.98, 0.5), (0.94, 0.1), (0, 0.1)], ALU, r=0.03, seg=30)
                with m.at(0, 0.3, 0):
                    with m.into("spiny" + str(int(q > 0))):
                        m.cyl(0, 0, 0, 0.2, 0.14, IRON, seg=14)
                        for k in range(6):
                            with m.at(0, 0.06, 0, ry=k / 6 * TAU, rx=0.4):
                                m.box(0.14, -0.01, -0.16, 0.74, 0.025, 0.32, FRAME, b=0.008)
                for k in range(4):
                    a = k / 4 * TAU
                    m.rod([(0, 0.5, 0), (math.cos(a) * 1.05, 0.5, math.sin(a) * 1.05)], 0.02, STEEL, seg=5)
        m.cyl(3.6, 2.6, z0 + 5, 0.16, 5.6, ALU, top=0.06, seg=12)
        for i in range(4):
            m.box(3.3, 3.6 + i * 1.1, z0 + 4.96, 0.6, 0.07, 0.08, SILVER, b=0.01)
        m.ball(3.6, 8.3, z0 + 5, 0.26, Tone(0xff4a36, "clean", 0.3, g=1.0), seg=14, rings=9)
        with m.at(-4.2, 0, z1 - 4.0, ry=0.4):
            m.cyl(0, 0, 0, 0.12, 0.9, STEEL, seg=10)
            with m.at(0, 1.3, 0, rx=0.7):
                m.lathe([(0, 0), (0.5, 0.08), (0.95, 0.36), (0.98, 0.36), (0.52, 0.02), (0, -0.05)], ALU, r=0.02, seg=26)
                m.rod([(0, 0, 0), (0, 0.6, 0)], 0.03, STEEL, seg=6)
    # A window cleaner's cradle on two wires, which goes slowly up and down the front.
    m.box(x0 + 2.0, y - 0.3, z1 - 1.9, 0.16, 0.5, 2.7, STEEL, b=0.03)
    m.box(x0 + 5.0, y - 0.3, z1 - 1.9, 0.16, 0.5, 2.7, STEEL, b=0.03)
    with m.at(x0 + 3.55, yy + 6.0, z1 + 0.95):
        with m.into("rise"):
            m.box(-1.7, 0, -0.34, 3.4, 0.09, 0.68, STEEL, b=0.02)
            for yq in (0.45, 0.95):
                m.rod([(-1.7, yq, -0.32), (1.7, yq, -0.32), (1.7, yq, 0.32), (-1.7, yq, 0.32)], 0.032, Tone(0xf2b632, "clean", 0.45), seg=6, closed=True)
            for px in (-1.7, -0.56, 0.56, 1.7):
                for pz in (-0.32, 0.32):
                    m.rod([(px, 0.05, pz), (px, 0.95, pz)], 0.026, Tone(0xf2b632, "clean", 0.45), seg=5)
            m.box(-1.7, 0.08, 0.3, 3.4, 0.34, 0.03, Tone(0xf2b632, "clean", 0.5), b=0.006)
            for px in (-0.6, 0.5):  # two buckets and a mop
                bucket(m, px, 0.0, 0.42, BLUE, 0.09)
            m.rod([(1.1, 0.1, 0), (1.35, 1.5, -0.2)], 0.022, PINE, seg=6)
    # In front: planters, benches, lamps, birches, two parked cars.
    for px in (x0 - 2.6, x1 + 0.4):
        planter(m, px, z1 + 1.6, 2.2, 1.4, 0.75, FRAME, g0, 1)
    for x, z, s in ((x0 - 2, z0 + 4, 0.85), (x1 + 2, z0 + 3, 0.85), (x0 - 2, z0 + 10, 0.8)):
        with m.at(x, g0, z, k=s, ry=x + z):
            m.cbox(0, 0, 0, 1.7, 0.08, 1.7, IRON, b=0.02)
            birch(m, 1 if getattr(m, "lean", False) else 0)
    with m.at(x1 + 1.8, g0, z1 - 2.6, ry=-math.pi / 2):
        props.bench(m, 3.2)
    for s in (-1, 1):
        with m.at(s * (W / 2 + 2.2), 0.0, z1 + 3.8):
            with m.at(0, g0, 0):
                lamp.build(m)
    with m.into("car"):
        car(m, -12.8, z1 - 2.5, math.pi / 2, 0xf4b52e)
    with m.into("car2"):
        car(m, x1 + 5.6, z1 - 2.5, math.pi / 2, 0xd8443a, traffic.saloon)


# ---------- 7: the skyscraper ----------

def helicopter(m):
    """A glass-nosed cabin carved in one piece, a tail boom, skids, two rotors that turn. Forward is +x."""
    from kit import d_ball, d_limb, smin, smax
    RED = Tone(0xd8352a, "clean", 0.28, skin="coat")
    DARKG = Tone(0x14202c, "clean", 0.05, skin="coat")
    panes = lambda x, y, z: np.minimum(
        np.maximum(np.maximum(1.0 - x + (1.75 - y) * 0.55, y - 2.62), 1.02 - y - (x - 1.0) * 0.05),
        np.maximum(np.maximum(np.abs(x - 0.05) - 0.62, np.abs(y - 1.98) - 0.42), 0.6 - np.abs(z)))
    def hull(x, y, z):
        d = d_ball(x, y, z, (0.55, 1.72, 0), (2.05, 1.16, 1.12))
        d = smin(d, d_limb(x, y, z, (-0.6, 2.1, 0), (-6.1, 2.5, 0), 0.62, 0.17), 0.5)
        d = smin(d, d_limb(x, y, z, (0.4, 2.85, 0), (-1.3, 2.75, 0), 0.4, 0.3), 0.25)
        fin = np.maximum(np.maximum(np.abs(z) - 0.06, np.abs(y - 3.1) - 0.95), np.abs(x + 6.3 + (y - 3.1) * 0.36) - 0.36)
        return smin(smax(d, 0.62 - y, 0.15), fin, 0.08)
    def tint(P, N):
        x, y, z = P.T
        c = np.where((panes(x, y, z) < 0)[:, None], DARKG.rgb, RED.rgb)
        band = (np.abs(y - 1.28 - np.clip(-x - 1.4, 0, 6) * 0.17) < 0.1) & (panes(x, y, z) > 0.05)
        return np.where(band[:, None], Tone(0xf6f2e8).rgb, c)
    def shine(P, N):
        n = len(P)
        k = panes(*P.T) < 0
        return np.stack([np.zeros(n) + kit_layer("clean"), np.where(k, 0.05, 0.28), np.zeros(n), np.zeros(n)], -1)
    m.carve(hull, (-7.0, 0.5, -1.3), (2.8, 4.2, 1.3), 0.075, RED, tris=5200, C=tint, Mt=shine)
    for s in (-1, 1):
        m.rod(spline([(2.2, 0.42, s * 1.05), (1.9, 0.14, s * 1.05), (1.4, 0.1, s * 1.05), (-1.6, 0.1, s * 1.05)], 4), 0.07, IRON, seg=8)
        for x in (-0.9, 1.1):
            m.rod(spline([(x, 0.12, s * 1.05), (x, 0.55, s * 0.92), (x, 0.9, s * 0.55)], 4), 0.055, IRON, seg=8)
        m.box(-5.7, 2.36, s * 0.55 - 0.45, 0.62, 0.07, 0.9, CREAM, b=0.02)
        m.box(-0.05, 1.42, s * 1.06 - 0.02, 0.24, 0.05, 0.05, SILVER, b=0.01)
    m.cyl(-0.3, 3.1, 0, 0.11, 0.62, IRON, seg=12)
    m.ball(-6.62, 4.05, 0, 0.09, Tone(0xff4a36, "clean", 0.3, g=1.0), seg=8, rings=5)
    m.ball(2.0, 0.92, 0, 0.17, Tone(0xffeec8, "clean", 0.2, g=0.9), seg=12, rings=8)
    with m.at(-0.3, 3.74, 0):
        with m.into("rotor", parent="heli"):
            m.cyl(0, -0.08, 0, 0.24, 0.2, SILVER, seg=14)
            for k in range(4):
                with m.at(0, 0, 0, ry=k * TAU / 4, rx=0.08):
                    m.box(0.15, 0, -0.17, 4.2, 0.045, 0.34, FRAME, b=0.012)
                    m.box(3.9, 0.002, -0.172, 0.35, 0.047, 0.344, Tone(0xf2b632, "clean", 0.5), b=0.012)
    with m.at(-6.35, 3.1, 0.2):
        with m.into("tailrotor", parent="heli"):
            m.cyl(0, 0, 0, 0.001, 0.001, IRON, seg=6)
            for k in range(3):
                with m.at(0, 0, 0, rz=k * TAU / 3):
                    m.box(0.02, -0.07, -0.015, 0.78, 0.14, 0.03, FRAME, b=0.008)


def kit_layer(name):
    from sheet import LAYERS
    return (LAYERS.index(name) + 0.5) / 64


H = 74.0
W7 = 21.0


def _half(y):
    t = y / H
    return (W7 / 2) * (1 - 0.2 * t - 0.26 * t ** 3)


def _ring(y, out=0.0):
    h = _half(y) + out
    c = (h - out) * (1 - 0.2 * (0.55 + 0.9 * (y / H))) + out * 0.41
    return [(-c, h), (c, h), (h, c), (h, -c), (c, -h), (-c, -h), (-h, -c), (-h, c)]


def spire(m):
    g0, lob = 0.45, 8.4
    x0, x1, z0, z1 = -W7 / 2, W7 / 2, -W7 / 2, W7 / 2
    with m.into("yard"):
        m.box(-17, 0, -15, 34, g0, 34, PAVE, b=0.06, cut=2.0)
    e = 1.1
    yy = g0 + lob
    # The lobby, three storeys high.
    m.box(x0 + 0.4, g0, z0 + 0.4, W7 - 0.8, 0.06, W7 - 0.8, MARBLE, b=0.01, skip="y")
    m.box(x0 + 0.3, yy - 0.2, z0 + 0.3, W7 - 0.6, 0.2, W7 - 0.6, CEIL, b=0.01)
    m.box(-6, g0, z0 + 3, 12, lob - 0.1, 9, Tone(0xe6d3ae, "clean", 0.3), b=0.04)
    for i in range(7):
        m.box(-6 + i * 1.94, g0, z0 + 12, 0.36, lob - 0.2, 0.2, WALNUT, b=0.03)
    with m.at(0, 0, z0 + 12.05):
        for i in range(4):
            lift_doors(m, -4.1 + i * 2.72, g0 + 0.05, 1.5, 3.6)
    m.cbox(0, g0, z1 - 5.6, 7.2, 1.4, 0.95, NAVY, b=0.06)
    m.cbox(0, g0 + 1.4, z1 - 5.6, 7.6, 0.14, 1.35, MARBLE, b=0.04)
    m.cbox(0, g0 + 0.2, z1 - 5.1, 6.9, 0.1, 0.06, LIT, b=0.02)
    for s in (-1, 1):
        for q in range(2):
            sofa(m, s * (6.2 + q * 0.0), z1 - 3.2 - q * 4.2, 0 if q == 0 else math.pi, BLUE, 2.8)
        round_table(m, s * 6.2, z1 - 5.3, 0.8, g0)
        big_pot(m, s * 8.4, z1 - 2.6, g0, 1.3)
        big_pot(m, s * 3.9, z1 - 2.4, g0, 1.1)
    for i in range(9):  # a stair of hanging lamps
        lx, ly = -6.4 + i * 1.6, yy - 1.5 - abs(i - 4) * 0.42 - (i % 2) * 0.5
        m.rod([(lx, yy - 0.1, z1 - 3.4), (lx, ly, z1 - 3.4)], 0.018, BRASS, seg=5)
        m.bulb(lx, ly - 0.22, z1 - 3.4, 0.27, 900)
    for k, (frame, L) in enumerate(around(m, x0 + e, z0 + e, x1 - e, z1 - e)):
        with frame:
            if k == 0:
                clear_wall(m, 0, L / 2 - 2.6, g0, lob, 2.2, (0.36, 0.7))
                clear_wall(m, L / 2 + 2.6, L, g0, lob, 2.2, (0.36, 0.7))
                clear_wall(m, L / 2 - 2.6, L / 2 + 2.6, g0 + 4.6, lob - 4.6, 2.6, ())
            else:
                clear_wall(m, 0, L, g0, lob, 2.6, (0.36, 0.7))
    # A turning door in a brass drum, two leaves beside it, a wide canopy with lights.
    with m.at(0, g0, z1 - e):
        m.lathe([(1.6, 4.15), (1.68, 4.2), (1.68, 4.5), (0, 4.6)], BRASS, r=0.04, seg=40)
        m.lathe([(1.68, 0.02), (1.68, 0.1), (1.5, 0.1)], BRASS, r=0.02, seg=40)
        for a in range(4):
            b = a / 4 * TAU + 0.5
            m.lathe([(1.6, 0.05), (1.6, 4.2)], GLASS, r=0, n=1, seg=8, a0=b, a1=b + 0.55)
        with m.into("spinydoor"):
            m.cyl(0, 0.05, 0, 0.07, 4.1, BRASS, seg=12)
            for a in range(4):
                with m.at(0, 0, 0, ry=a / 4 * TAU):
                    m.slab(rect(0.07, 0.08, 1.46, 4.1), -0.035, 0.07, BRASS, holes=[rect(0.16, 0.34, 1.38, 4.0)], b=0.012, r=0.01, n=1)
                    m.box(0.14, 0.3, -0.01, 1.26, 3.74, 0.02, GLASS, b=0.003)
        for s in (-1, 1):
            m.slab(rect(s * 2.15 - 0.45, 0.02, s * 2.15 + 0.45, 4.6), -0.07, 0.14, BRASS, holes=[rect(s * 2.15 - 0.36, 0.25, s * 2.15 + 0.36, 4.45)], b=0.02, r=0.01, n=1)
            m.box(s * 2.15 - 0.38, 0.22, -0.012, 0.76, 4.26, 0.024, GLASS, b=0.003)
    m.box(-6.2, g0 + 4.95, z1 - e, 12.4, 0.34, 5.4, ALU, b=0.09)
    m.box(-5.9, g0 + 4.9, z1 - e + 0.3, 11.8, 0.06, 4.8, LIT, b=0.02)
    for q in range(4):
        m.light(-4.5 + q * 3, g0 + 4.7, z1 + 1.8, 420, 0.5)
    for s in (-1, 1):
        with m.at(s * 5.4, g0, z1 + 3.6):
            m.lathe([(0.4, 0), (0.4, 0.14), (0.22, 0.22), (0.2, 4.7), (0.34, 4.92)], ALU, r=0.03, seg=22)
        m.mark(f"lamp{s + 1}", s * 2.8, g0 + 4.4, z1 + 2.4)
    signboard(m, 0, g0 + 5.4, z1 + 4.6, 10.4, 1.7, lamps=0)
    for q in range(4):
        m.light(-3.9 + q * 2.6, g0 + 7.6, z1 + 5.6, 110, 0.15)
    # White legs carry the tower over its lobby.
    for s in (-1, 1):
        for q in (-1, 1):
            for d in (0, 1):
                cx, cz = s * (W7 / 2 - 0.4), q * (W7 / 2 - 0.4)
                m.rod([(cx, g0, cz), (cx - s * 5 if d else cx, yy + 0.1, cz if d else cz - q * 5)], 0.4, ALU, seg=16)
            m.cbox(s * (W7 / 2 - 0.4), g0, q * (W7 / 2 - 0.4), 1.3, 0.3, 1.3, ALU, b=0.06)
    m.box(x0 - 0.3, yy, z0 - 0.3, W7 + 0.6, 0.8, W7 + 0.6, ALU, b=0.1)
    # The glass body: eight faces, narrowing; floors every 2.6; ribs up every edge.
    y0 = yy + 0.8
    lifts = [0, 20.8, 41.6, 60.8, H]
    tint = 0x84bdea
    for s in range(4):
        n = 3
        ys = np.linspace(lifts[s], lifts[s + 1], n + 1)
        for i in range(n):
            A, B = _ring(ys[i]), _ring(ys[i + 1])
            fl = max(1, round((ys[i + 1] - ys[i]) / 2.6))
            for c in range(8):
                d = (c + 1) % 8
                w = math.dist(A[c], A[d])
                with m.into("panes"):
                    glazing(m, (A[c][0], y0 + ys[i], A[c][1]), (A[d][0], y0 + ys[i], A[d][1]), (B[d][0], y0 + ys[i + 1], B[d][1]), (B[c][0], y0 + ys[i + 1], B[c][1]), max(1, round(w / 1.7)), fl, tint, r0=c * 11 + s * 5)
        # Ribs, and thin fins between them.
        yk = np.linspace(lifts[s], lifts[s + 1], 5)
        R = [_ring(v, 0.06) for v in yk]
        for c in range(8):
            m.rod([(R[k][c][0], y0 + yk[k], R[k][c][1]) for k in range(5)], 0.24, ALU, seg=8)
            if c % 2 == 0:
                d = (c + 1) % 8
                for q in (1 / 6, 1 / 3, 0.5, 2 / 3, 5 / 6):
                    big = q in (1 / 3, 2 / 3)
                    m.rod([(R[k][c][0] + (R[k][d][0] - R[k][c][0]) * q, y0 + yk[k], R[k][c][1] + (R[k][d][1] - R[k][c][1]) * q) for k in range(5)], 0.16 if big else 0.075, ALU, seg=6 if big else 4)
        # Every second floor, a slim ledge all round.
        for v in np.arange(lifts[s] + 5.2, lifts[s + 1] - 1, 5.2):
            r = _ring(v, 0.1)
            for c in range(8):
                d = (c + 1) % 8
                m.rod([(r[c][0], y0 + v, r[c][1]), (r[d][0], y0 + v, r[d][1])], 0.1, ALU, seg=4)
        if s < 3:  # a sky garden behind a rail where two lifts meet
            v = y0 + lifts[s + 1]
            r, r2 = _ring(lifts[s + 1], 0.85), _ring(lifts[s + 1], 0.6)
            out = [(p[0], -p[1]) for p in r][::-1]
            with m.at(0, v - 0.35, 0, rx=-math.pi / 2):
                m.slab([(p[0], -p[1]) for p in r], 0, 0.6, ALU, b=0.08, r=0.05, n=1)
            for c in range(8):
                d = (c + 1) % 8
                a, b = r[c], r[d]
                m.rod([(a[0], v + 1.05, a[1]), (b[0], v + 1.05, b[1])], 0.05, SILVER, seg=6)
                L = math.dist(a, b)
                for i in range(max(1, int(L / 1.2))):
                    u = i / max(1, int(L / 1.2))
                    p = (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
                    m.rod([(p[0], v + 0.2, p[1]), (p[0], v + 1.05, p[1])], 0.03, SILVER, seg=4)
                a, b = r2[c], r2[d]
                m.rod([(a[0], v + 0.5, a[1]), (b[0], v + 0.5, b[1])], 0.36, Tone(GREEN[0], "turf", 0.95), seg=7)
                for i in range(int(L / 0.95)):
                    u = (i + 0.5) / int(L / 0.95)
                    clump(m, (a[0] + (b[0] - a[0]) * u, v + 0.55, a[1] + (b[1] - a[1]) * u), 0.44, 22, 0.36, GREEN, inner=0.8)
                m.rod([(r[c][0] * 1.002, v - 0.05, r[c][1] * 1.002), (r[d][0] * 1.002, v - 0.05, r[d][1] * 1.002)], 0.09, LIT, seg=4)
    # The crown: fins of different heights, lit between, open in the middle for the pad.
    top = y0 + H
    th = _half(H)
    m.box(-th - 0.3, top, -th - 0.3, th * 2 + 0.6, 0.7, th * 2 + 0.6, ALU, b=0.1)
    fins = 11
    for f in range(4):
        with m.at(0, top + 0.7, 0, ry=f * math.pi / 2):
            for i in range(fins):
                u = i / (fins - 1) * 2 - 1
                h = 2.2 + 3.4 * abs(u) ** 1.5
                m.box(u * th - 0.11, 0, th - 0.2, 0.22, h, 0.55, ALU, b=0.04)
                if i < fins - 1:
                    m.box(u * th + 0.17, 0.05, th - 0.02, th * 2 / (fins - 1) - 0.34, h * 0.6, 0.1, LIT, b=0.02)
                    m.light(u * th + 0.5, h * 0.5, th + 0.7, 60, 0.3)
    m.cyl(0, top + 0.7, 0, 1.6, 4.2, SILVER, seg=30)
    pad = top + 5.3
    with m.at(0, pad, 0):
        m.lathe([(1.6, -1.5), (2.1, -0.9), (5.0, -0.12), (5.25, 0.0), (5.25, 0.26), (5.1, 0.3), (0, 0.3)], Tone(0x4a5058, "asphalt", 0.85), r=0.04, seg=56)
        m.lathe([(4.25, 0.312), (3.85, 0.312)][::1], Tone(0xf5c93a, "clean", 0.6), r=0, n=1, seg=56)
        for hx in (-1.3, 0.75):
            m.box(hx, 0.29, -1.7, 0.55, 0.03, 3.4, Tone(0xf5c93a, "clean", 0.6), b=0.005)
        m.box(-0.9, 0.29, -0.28, 1.8, 0.03, 0.56, Tone(0xf5c93a, "clean", 0.6), b=0.005)
        for i in range(16):
            a = i / 16 * TAU
            m.ball(math.cos(a) * 5.0, 0.34, math.sin(a) * 5.0, 0.13, Tone(0xffd890, "clean", 0.3, g=1.0), seg=8, rings=5)
        for i in range(24):  # a net round the edge
            a = i / 24 * TAU
            m.rod([(math.cos(a) * 5.2, 0.05, math.sin(a) * 5.2), (math.cos(a) * 6.1, 0.3, math.sin(a) * 6.1)], 0.03, SILVER, seg=4)
        m.torus(0, 0.3, 0, 6.1, 0.035, SILVER, seg=48, tube=5)
        m.torus(0, 0.17, 0, 5.65, 0.02, SILVER, seg=48, tube=4)
    m.mark("pad", 0, pad + 0.3, 0)
    with m.at(0, pad + 0.3, 0):
        with m.into("heli"):
            helicopter(m)
    m.cyl(-th + 0.6, top + 0.7, -th + 0.6, 0.2, 13, ALU, top=0.05, seg=12)
    m.ball(-th + 0.6, top + 13.9, -th + 0.6, 0.28, Tone(0xff4a36, "clean", 0.3, g=1.0), seg=14, rings=9)
    # The plaza: two long pools with jets, birches, benches, lamps.
    for s in (-1, 1):
        a = 8.6 if s > 0 else -14.6
        with m.at(0, g0, 0):
            for (bx, bz, w, d) in ((a, z1 + 3.2, 6, 0.42), (a, z1 + 5.2, 6, 0.42), (a, z1 + 3.62, 0.42, 1.58), (a + 5.58, z1 + 3.62, 0.42, 1.58)):
                m.box(bx, 0, bz, w, 0.8, d, MARBLE, b=0.06)
            m.box(a + 0.42, 0.05, z1 + 3.62, 5.16, 0.05, 1.58, Tone(0x2f86a8, "panel", 0.2), b=0.0, n=0)
            m.box(a + 0.42, 0.62, z1 + 3.62, 5.16, 0.02, 1.58, WATER, b=0.0, n=0)
            for i in range(4):
                m.cyl(a + 1.2 + i * 1.2, 0.6, z1 + 4.4, 0.09, 0.12, BRASS, seg=12)
                m.mark(f"jet{'ab'[s > 0]}{i}", a + 1.2 + i * 1.2, 0.7, z1 + 4.4)
            for z in (z1 - 3, z1 - 11):
                with m.at(s * 14.8, 0, z, k=0.95, ry=z):
                    m.cbox(0, 0, 0, 1.7, 0.08, 1.7, IRON, b=0.02)
                    birch(m, 1 if getattr(m, "lean", False) else 0)
            with m.at(s * 13.0, 0, z1 - 7, ry=-s * math.pi / 2):
                props.bench(m, 3.4)
            with m.at(s * 7.2, 0, z1 + 7):
                lamp.build(m)


MORE = {"tower": (tower, 71), "spire": (spire, 83)}
