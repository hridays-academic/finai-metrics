"""The ground round the store: paving, kerbs, a road, lawns, tree pits, a drain and the plane's own little apron."""
import math

import numpy as np

from kit import TAU, Model, Tone, rect, rounded
from plants import FLOWERS, flower, tuft

PAVE = Tone(0xc9bfae, "paving", 0.82)
KERB = Tone(0xd6d0c2, "kerb", 0.8)
ROAD = Tone(0x5a5d64, "asphalt", 0.9)
LAWN = Tone(0x76a344, "turf", 0.95)
SOIL = Tone(0x5b4029, "gravel", 1.0)
IRON = Tone(0x33373f, "plain", 0.5, 0.7)
PAINT = Tone(0xf2efe6, "asphalt", 0.7)
CONC = Tone(0xb9b6ad, "concrete", 0.85)
YELLOW = Tone(0xf0b52c, "concrete", 0.7)

XL, XR = -24.0, 34.0
TREES = {"round": (14.3, 5.5), "birch": (16.6, -3.2), "pine": (-15.6, -2.6)}
LAMP = (-12.4, 5.9)
APRON = (24.5, 0.2)


def flat(m, x0, z0, x1, z1, y, tone, holes=()):
    """Level ground with square holes left in it."""
    m.at_ = None
    with m.at(0, y, 0, rx=-math.pi / 2):
        m.slab(rect(x0, -z1, x1, -z0), -0.3, 0.3, tone, holes=[rect(a, -d, c, -b) for a, b, c, d in holes], b=0.03, r=0.02, n=1, back=False)


def build(m: Model):
    tx, tz = TREES["round"]
    pit = (tx - 1.1, tz - 1.1, tx + 1.1, tz + 1.1)
    # Paving in front, with the store standing on it.
    flat(m, XL, 1.2, XR, 7.3, 0.0, PAVE, holes=[pit])
    flat(m, -11.8, -10.4, 11.8, 1.2, -0.004, PAVE)
    x = XL
    i = 0
    while x < XR - 0.1:
        m.box(x + 0.012, -0.34, 7.3, 1.976, 0.36, 0.42, KERB, b=0.045)
        m.box(x + 0.012, -0.34, 16.1, 1.976, 0.36, 0.42, KERB, b=0.045)
        x += 2.0
        i += 1
    flat(m, XL, 7.7, XR, 16.12, -0.22, ROAD)
    flat(m, XL, 16.5, XR, 22, 0.0, PAVE)
    for k in range(10):
        m.box(XL + 1.2 + k * 6, -0.225, 11.82, 3.0, 0.012, 0.2, PAINT, b=0.004)
    for z in (8.05, 15.6):
        m.box(XL, -0.225, z, XR - XL, 0.012, 0.12, PAINT, b=0.004)
    # A drain by the kerb and a round cover in the road.
    with m.at(-7.5, -0.215, 8.0):
        m.slab(rect(-0.75, -0.42, 0.75, 0.42), 0, 0.05, IRON, b=0.01, r=0.03) if False else None
        m.box(-0.8, 0, -0.32, 1.6, 0.02, 0.09, IRON, b=0.01)
        m.box(-0.8, 0, 0.3, 1.6, 0.02, 0.09, IRON, b=0.01)
        m.box(-0.75, 0.0, -0.3, 1.5, 0.004, 0.68, Tone(0x101216, "plain", 1.0), b=0.001)
        for q in range(11):
            m.box(-0.78 + q * 0.148, 0, -0.3, 0.07, 0.018, 0.68, IRON, b=0.008)
    with m.at(5.5, -0.22, 10.2):
        m.lathe([(0.72, 0), (0.72, 0.015), (0.64, 0.02), (0.63, 0.008), (0, 0.008)], IRON, r=0.004, n=1, seg=40)
        for a in range(-4, 5):
            for b in range(-4, 5):
                if math.hypot(a, b) < 4.3 and (a + b) % 2 == 0:
                    m.cbox(a * 0.13, 0.004, b * 0.13, 0.09, 0.016, 0.09, IRON, b=0.01)
    # The country beyond.
    with m.into("far"):
        for a, b, c, d in ((-420, -420, 420, -14), (-420, 22, 420, 420), (-420, -14, XL, 1.2), (XR, -14, 420, 1.2)):
            m.quad((a, -0.05, d), (c, -0.05, d), (c, -0.05, b), (a, -0.05, b), LAWN)
        for a, b in ((-250, XL), (XR, 250)):
            for z0, z1, y, t in ((1.2, 7.72, 0.0, PAVE), (7.72, 16.12, -0.22, ROAD), (16.1, 22, 0.0, PAVE)):
                m.quad((a, y, z1), (b, y, z1), (b, y, z0), (a, y, z0), t)
            m.quad((a, -0.3, 7.72), (b, -0.3, 7.72), (b, 0.0, 7.72), (a, 0.0, 7.72), KERB)
    # Lawns on both sides, set a touch below the paving, with a stone edge.
    for a, b in ((XL, -11.8), (11.8, XR)):
        holes = []
        flat(m, a, -14, b, 1.2, -0.03, LAWN)
    flat(m, -11.8, -14, 11.8, -10.4, -0.03, LAWN)
    for k in range(12):
        m.box(-11.95, -0.3, -10.4 + k * 0.97 + 0.01, 0.16, 0.36, 0.95, KERB, b=0.03)
        m.box(11.79, -0.3, -10.4 + k * 0.97 + 0.01, 0.16, 0.36, 0.95, KERB, b=0.03)
    # The street tree's pit: soil under an iron grate with a round opening.
    flat(m, *pit, -0.1, SOIL)
    m.box(pit[0] - 0.09, -0.12, pit[1] - 0.09, 2.38, 0.14, 0.12, KERB, b=0.03)
    m.box(pit[0] - 0.09, -0.12, pit[3] - 0.03, 2.38, 0.14, 0.12, KERB, b=0.03)
    m.box(pit[0] - 0.09, -0.12, pit[1], 0.12, 0.14, 2.2, KERB, b=0.03)
    m.box(pit[2] - 0.03, -0.12, pit[1], 0.12, 0.14, 2.2, KERB, b=0.03)
    with m.at(tx, 0.0, tz):
        for r in (0.56, 0.98):
            m.torus(0, 0.0, 0, r, 0.032, IRON, seg=40, tube=8, sq=0.6)
        for q in range(28):
            a = q / 28 * TAU
            e = min(1.02 / max(abs(math.cos(a)), abs(math.sin(a))), 1.34)
            m.rod([(0.56 * math.cos(a), 0, 0.56 * math.sin(a)), (e * math.cos(a), 0, e * math.sin(a))], 0.022, IRON, seg=6)
        for s in (-1.02, 1.02):
            m.rod([(-1.03, 0, s), (1.03, 0, s)], 0.03, IRON, seg=6)
            m.rod([(s, 0, -1.03), (s, 0, 1.03)], 0.03, IRON, seg=6)
    # Stepping stones across the lawn to the plane, and its apron.
    ax, az = APRON
    m.box(ax - 5.4, -0.3, az - 5.0, 10.8, 0.34, 9.9, CONC, b=0.05) if False else None
    flat(m, ax - 5.6, az - 5.2, ax + 5.6, 1.2, 0.02, CONC)
    ring, _ = [], None
    with m.at(ax, 0.02, az - 0.6):
        for r0, r1 in ((4.0, 4.16),):
            m.lathe([(r1, 0), (r1, 0.008), (r0, 0.008), (r0, 0)], YELLOW, r=0.002, n=1, seg=72)
    for q in range(5):
        m.box(ax - 0.1, 0.018, 1.5 + q * 1.15, 0.2, 0.01, 0.7, YELLOW, b=0.003)
    rng = m.rng
    for q in range(5):
        x0 = 12.6 + q * 1.24
        p = [(x0 + 0.44 * math.cos(a) * (0.9 + 0.2 * rng.random()), -4.4 + 0.42 * math.sin(a) * (0.9 + 0.2 * rng.random())) for a in np.arange(7) / 7 * TAU]
        with m.at(0, 0.0, 0, rx=-math.pi / 2):
            m.slab([(a, -b) for a, b in p][::-1], -0.1, 0.13, CONC, b=0.035, r=0.12, n=3, back=False)


def grass(m: Model):
    """Blades and small flowers where the lawns meet something, and scattered further out."""
    rng = m.rng
    ax, az = APRON
    spots = []
    def clear(x, z):
        if ax - 5.7 < x < ax + 5.7 and z > az - 5.3:
            return False
        if 12 < x < 18.4 and -5.1 < z < -3.7:
            return False
        return True
    for _ in range(620):
        left = rng.random() < 0.4
        x = rng.uniform(XL + 5, -12.1) if left else rng.uniform(12.1, 19 if rng.random() < 0.8 else 31)
        z = rng.uniform(-9, 1.05)
        if clear(x, z):
            spots.append((x, z, 0.7 + rng.random() * 0.6))
    for _ in range(240):  # along the edges
        z = rng.uniform(-9.5, 1.1)
        spots.append((-12.03 if rng.random() < 0.5 else 12.03, z, 0.7 + rng.random() * 0.4))
    for _ in range(170):
        x = rng.uniform(12.1, 18.6) if rng.random() < 0.5 else rng.uniform(XL + 5, -12.1)
        spots.append((x, 1.08, 0.7 + rng.random() * 0.4))
    for k in ("birch", "pine"):
        for _ in range(46):
            a = rng.random() * TAU
            r = 0.38 + rng.random() * 0.45
            spots.append((TREES[k][0] + math.cos(a) * r, TREES[k][1] + math.sin(a) * r, 0.8 + rng.random() * 0.6))
    for x, z, s in spots:
        tuft(m, x, z, s, n=int(6 + rng.random() * 7), y=-0.05)
    for _ in range(90):
        x = rng.uniform(12.6, 18.6) if rng.random() < 0.6 else rng.uniform(-22, -12.6)
        z = rng.uniform(-8, 0.8)
        if clear(x, z):
            h = 0.28 + rng.random() * 0.2
            m.rod([(x, -0.05, z), (x + 0.03, h, z)], 0.014, Tone(0x5b8f35, "plain", 0.8), seg=5)
            flower(m, np.array([x + 0.03, h, z]), np.array([0.1, 0.95, 0.25]), 0.09, FLOWERS[int(rng.integers(5))])
