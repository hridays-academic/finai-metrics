"""Things that stand about in a town: a fountain, a bench. Each function builds one (models/movers.py -- <out> only=props.fountain)."""
import math

import numpy as np

from kit import TAU, Tone, rounded

STONE = Tone(0xe9dcc3, "stone", 0.72)
PALE = Tone(0xf4ecdc, "clean", 0.5)
TILE = Tone(0x3fa6b8, "panel", 0.22)
TILE2 = Tone(0x2b6f9e, "panel", 0.2)
BRASS = Tone(0xd3a144, "clean", 0.26, 1.0)
IRON = Tone(0x23282d, "clean", 0.4, 0.35)
TEAK = Tone(0xa8683a, "wood", 0.5)

RIM = 0.82  # the rim of the basin
WATER = 0.62


def fountain(m, R=3.5):
    # A step all round, the basin's wall with a rolled top, and tiles inside.
    m.lathe([(R + 0.62, 0), (R + 0.62, 0.16), (R + 0.1, 0.16)], STONE, r=0.05, seg=56)
    m.lathe([(R + 0.1, 0.12), (R + 0.1, 0.24), (R + 0.02, 0.28), (R + 0.02, RIM - 0.16), (R + 0.14, RIM - 0.12), (R + 0.14, RIM), (R - 0.3, RIM), (R - 0.3, RIM - 0.12)], PALE, r=0.045, seg=64, n=3)
    m.lathe([(R - 0.24, RIM - 0.13), (R - 0.24, 0.14), (0, 0.14)][::-1][::-1], TILE, r=0.05, seg=48)
    m.lathe([(R * 0.62, 0.146), (R * 0.42, 0.146)], TILE2, r=0.0, seg=40)
    # Panels round the outside.
    for i in range(16):
        with m.at(ry=i / 16 * TAU + 0.196):
            m.box(-0.045, 0.27, R - 0.02, 0.09, RIM - 0.42, 0.1, PALE, b=0.02)
    # The middle: a turned stem, two bowls, a brass bud.
    m.lathe([(0.66, 0.12), (0.66, 0.3), (0.5, 0.36), (0.34, 0.62), (0.3, 0.95), (0.36, 1.12), (0.46, 1.2)], PALE, r=0.07, seg=30, n=4)
    def bowl(y, r, h):
        out = [(0.3 * r, y), (0.62 * r, y + 0.1 * h), (0.9 * r, y + 0.52 * h), (r, y + h)]
        m.lathe(out + [(r + 0.05, y + h + 0.03), (r + 0.03, y + h + 0.09), (r - 0.07, y + h + 0.07), (r * 0.8, y + h * 0.6), (0, y + h * 0.42)], PALE, r=0.05, seg=44, n=3)
        for i in range(20):  # petals carved under the bowl
            with m.at(ry=i / 20 * TAU):
                m.rod([(0, y + 0.02, r * 0.34), (0, y + 0.12 * h, r * 0.66), (0, y + 0.52 * h, r * 0.915), (0, y + h * 0.93, r * 0.995)], 0.035, PALE, seg=6, scale=[0.5, 1, 1.15, 0.6])
    bowl(1.16, 1.55, 0.36)
    m.lathe([(0.3, 1.36), (0.24, 1.5), (0.17, 1.8), (0.2, 2.02), (0.3, 2.12)], PALE, r=0.05, seg=24, n=3)
    bowl(2.08, 0.86, 0.26)
    m.lathe([(0.13, 2.2), (0.1, 2.4), (0.16, 2.5), (0.19, 2.62), (0.12, 2.76), (0.03, 2.86), (0, 2.87)], BRASS, r=0.03, seg=20, n=3)
    for i in range(8):  # spouts on the wall
        a = i / 8 * TAU
        with m.at(math.sin(a) * (R - 0.32), RIM - 0.02, math.cos(a) * (R - 0.32), ry=a):
            m.cyl(0, 0, 0, 0.05, 0.07, BRASS, seg=12, b=0.015)
    # Coins people threw in.
    r = m.rng
    for _ in range(38):
        a, d = r.uniform(0, TAU), r.uniform(1.0, R - 0.5)
        with m.at(math.cos(a) * d, 0.15, math.sin(a) * d, rx=r.uniform(-0.15, 0.15), rz=r.uniform(-0.15, 0.15)):
            m.cyl(0, 0, 0, 0.065, 0.02, BRASS if r.random() < 0.6 else Tone(0xb9bec4, "clean", 0.3, 1.0), seg=10, b=0.006, n=1)
    for i, (r1, y) in enumerate(((R - 0.24, WATER), (1.46, 1.54), (0.78, 2.33))):
        m.mark(f"water{i}", 0, y, 0, r=float(r1))


SEAT = 0.92


def bench(m, W=3.6):
    """Teak slats on cast iron legs, with a small brass plate."""
    prof = [(-0.42, 0.86), (0.36, 0.92)]
    for s in (-1, 0, 1):
        x = s * (W / 2 - 0.22)
        w = [0.05, 0.035]
        sec, sn = rounded([(-w[0], -w[1]), (w[0], -w[1]), (w[0], w[1]), (-w[0], w[1])], 0.02, 2)
        a = lambda pts: m.sweep([(x, y, z) for z, y in pts], sec, IRON, sn=sn, up=(1, 0, 0))
        # One curl of iron: front foot, seat, back.
        a([(0.5, 0.0), (0.42, 0.06), (0.36, 0.3), (0.38, 0.6), (0.44, 0.8), (0.4, 0.88)])
        a([(0.42, 0.87), (0.1, 0.83), (-0.25, 0.8), (-0.4, 0.86), (-0.47, 1.1), (-0.56, 1.5), (-0.64, 1.86)])
        a([(-0.66, 0.0), (-0.56, 0.05), (-0.44, 0.35), (-0.38, 0.78)])
        m.rod([(x, 0.42, 0.36), (x, 0.5, 0), (x, 0.42, -0.44)], 0.03, IRON, seg=8)
        for z in (0.5, -0.66):
            m.cbox(x, 0, z, 0.16, 0.04, 0.2, IRON, b=0.014)
        if s:  # arm rests, curled at the front
            t = np.linspace(0, 1, 9)
            curl = [(0.34 + 0.09 * math.sin(k * 4.4), 1.16 - 0.1 * (1 - math.cos(k * 4.4))) for k in t]
            a([(-0.52, 1.34), (-0.2, 1.33), (0.1, 1.27), *curl])
            m.rod([(x, 0.88, 0.36), (x, 1.02, 0.3), (x, 1.2, 0.24)], 0.028, IRON, seg=8)
    for i in range(6):
        z = 0.36 - i * 0.145
        with m.at(0, 0.875 - 0.055 * math.sin(i / 5 * 2.6), z, rx=-0.05 + i * 0.03):
            m.box(-W / 2, 0, -0.058, W, 0.06, 0.116, TEAK.but(c=[0xa8683a, 0xb17142, 0x9d6035][i % 3]), b=0.018, n=2)
    for i in range(5):
        y = 1.02 + i * 0.175
        with m.at(0, y, -0.405 - (y - 0.86) * 0.235, rx=-0.23):
            m.box(-W / 2, -0.066, 0, W, 0.132, 0.055, TEAK.but(c=[0xb17142, 0xa8683a, 0x9d6035][i % 3]), b=0.018, n=2)
            for s in (-1, 0, 1):
                m.ball(s * (W / 2 - 0.22), 0, 0.055, 0.022, BRASS, seg=8, rings=5, sz=0.5)
    with m.at(0, 1.72, -0.55, rx=-0.23):
        m.box(-0.26, -0.05, 0, 0.52, 0.1, 0.02, BRASS, b=0.006)
