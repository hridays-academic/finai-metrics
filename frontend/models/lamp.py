"""The street lamp: cast iron, with a glazed lantern."""
import math

import numpy as np

from kit import TAU, Model, Tone, spline

IRON = Tone(0x233245, "plain", 0.42, 0.55)
BRASS = Tone(0xd9a441, "plain", 0.26, 1.0)
GLASS = Tone(0xffe9c4, "plain", 0.05, skin="glass")
BULB = Tone(0xffd9a0, "plain", 0.4, g=1.0)
STONE = Tone(0xc9c2b2, "concrete", 0.85)


def build(m: Model, h=7.2):
    m.lathe([(0.66, -0.02), (0.66, 0.1), (0.58, 0.14), (0, 0.14)], STONE, r=0.035, seg=32)
    for k in range(6):
        a = k / 6 * TAU
        m.cyl(0.5 * math.cos(a), 0.13, 0.5 * math.sin(a), 0.05, 0.06, BRASS, b=0.015, seg=6, n=1)
    m.lathe([(0.42, 0.13), (0.42, 0.24), (0.34, 0.3), (0.36, 0.36), (0.36, 0.44), (0.27, 0.56), (0.27, 1.32), (0.33, 1.4), (0.33, 1.48), (0.2, 1.6), (0.16, 1.72)], IRON, r=0.03, n=3, seg=8 * 4)
    for k in range(8):  # raised panels round the foot
        a = (k + 0.5) / 8 * TAU
        with m.at(math.cos(a) * 0.255, 0.62, math.sin(a) * 0.255, ry=-a + math.pi / 2):
            m.slab([(-0.065, 0), (0.065, 0), (0.065, 0.5), (0, 0.6), (-0.065, 0.5)], 0, 0.035, IRON, b=0.012, r=0.015, n=2, back=False)
    fl = lambda y, a: -0.014 * np.maximum(0, np.cos(a * 10)) ** 0.6 * ((y > 1.95) & (y < h - 1.75))
    ys = np.concatenate([[1.7, 1.9, 2.0], np.linspace(2.3, h - 2.0, 6), [h - 1.76, h - 1.6]])
    m.lathe(None, IRON, smooth=[(0.135 - 0.04 * (y - 1.7) / (h - 3.3), y) for y in ys], seg=60, bump=fl)
    for y, r in ((1.72, 0.19), (h - 1.62, 0.15), (h - 0.72, 0.14)):
        m.lathe([(r - 0.05, y - 0.06), (r, y - 0.03), (r, y + 0.03), (r - 0.05, y + 0.06)], IRON, r=0.02, n=3, seg=24)
    m.cyl(0, h - 1.6, 0, 0.09, 1.5, IRON, top=0.085, b=0.01, seg=20)
    # The ladder bar with ball ends, and two scrolls holding it.
    m.rod([(-0.72, h - 1.05, 0), (0.72, h - 1.05, 0)], 0.04, IRON, seg=10)
    for s in (-1, 1):
        m.ball(s * 0.76, h - 1.05, 0, 0.075, BRASS, seg=14, rings=9)
        t = np.linspace(0, 1, 26)
        a = -math.pi / 2 + t * TAU * 1.15
        r = 0.2 * (1 - t * 0.72)
        curl = np.stack([s * (0.36 + np.cos(a) * r), h - 1.32 + np.sin(a) * r + 0.02, 0 * t], -1)
        m.rod(np.vstack([[s * 0.08, h - 1.58, 0], [s * 0.2, h - 1.53, 0], curl]), 0.024, IRON, seg=8)
    # The lantern: a six-sided frame that widens upward, glass between, a vented roof.
    y0, y1, r0, r1 = h - 0.05, h + 1.12, 0.3, 0.5
    m.lathe([(0.09, y0 - 0.25), (0.13, y0 - 0.16), (0.3, y0 - 0.1), (0.33, y0 - 0.04), (0.33, y0 + 0.03), (0, y0 + 0.03)], IRON, r=0.02, n=2, seg=6)
    for k in range(6):
        a, b = k / 6 * TAU, (k + 1) / 6 * TAU
        p = lambda t, r: np.array([math.cos(t) * r, 0, math.sin(t) * r])
        m.rod([p(a, r0) + (0, y0, 0), p(a, r1) + (0, y1, 0)], 0.03, IRON, seg=6)
        for y, r in ((y0 + 0.02, r0), (y1, r1), (y0 + (y1 - y0) * 0.62, r0 + (r1 - r0) * 0.62)):
            m.rod([p(a, r) + (0, y, 0), p(b, r) + (0, y, 0)], 0.024 if y != y1 else 0.034, IRON, seg=6)
        A, B, C, D = p(b, r0 * 0.98) + (0, y0, 0), p(a, r0 * 0.98) + (0, y0, 0), p(a, r1 * 0.98) + (0, y1, 0), p(b, r1 * 0.98) + (0, y1, 0)
        m.quad(A, B, C, D, GLASS)
        m.quad(B * 0.985 + A * 0.0 + (0, B[1] * 0.015, 0), A * 0.985 + (0, A[1] * 0.015, 0), D * 0.985 + (0, D[1] * 0.015, 0), C * 0.985 + (0, C[1] * 0.015, 0), GLASS)
        m.ball(*(p(a, r1 + 0.03) + (0, y1 + 0.08, 0)), 0.045, BRASS, seg=10, rings=7)
    m.lathe([(0.56, y1 - 0.01), (0.6, y1 + 0.05), (0.42, y1 + 0.26), (0.26, y1 + 0.36), (0.22, y1 + 0.4), (0.24, y1 + 0.5), (0.13, y1 + 0.62), (0.05, y1 + 0.66), (0, y1 + 0.67)], IRON, r=0.02, n=2, seg=6)
    m.lathe([(0, y1 - 0.02), (0.55, y1 - 0.02)], Tone(0xf4efe2, "plain", 0.5), r=0.005, seg=6)
    m.ball(0, y1 + 0.75, 0, 0.09, BRASS, seg=14, rings=10)
    m.cyl(0, y0 + 0.03, 0, 0.05, 0.3, IRON, b=0.01, seg=10)
    m.bulb(0, y0 + 0.5, 0, 0.13, 2600, sy=1.35, seg=18, rings=12)
    m.mark("lamp", 0, y0 + 0.5, 0)
