"""
Twelve people. Each is carved from soft shapes and dressed in real layers:
shoes with soles, trousers or a skirt with folds, a top with a hem and cuffs,
hands with fingers, a face, hair. They face +z and stand 3 units tall.
Each corner follows two bones; the game moves the bones (world/person.ts).
"""
import math

import numpy as np

import kit
from kit import TAU, Model, Tone, d_ball, d_box, d_limb, lin, smax, smin, spline

HIP, KNEE, ANK = 1.42, 0.79, 0.17
SHO, ELB, WRI = 2.05, 1.63, 1.24
LX = 0.165


def side(s, x, y, z=0.0):
    return (s * x, y, z)


def skeleton():
    b = {
        "hips": ((0, HIP + 0.02, 0), (0, 1.56, 0), 1.0),
        "spine": ((0, 1.6, 0), (0, 1.84, 0), 1.0),
        "chest": ((0, 1.92, 0), (0, 2.14, 0), 1.15),
        "neck": ((0, 2.2, 0), (0, 2.3, 0), 1.0),
        "head": ((0, 2.36, 0), (0, 2.95, 0), 1.0),
        "eyes": ((0, 2.6, 0.3), (0, 2.6, 0.3), 1.0),
    }
    for s, n in ((1, "l"), (-1, "r")):
        b[f"arm_{n}"] = (side(s, 0.36, SHO), side(s, 0.455, ELB), 0.62)
        b[f"fore_{n}"] = (side(s, 0.46, ELB), side(s, 0.515, WRI), 0.6)
        b[f"hand_{n}"] = (side(s, 0.52, WRI), side(s, 0.545, WRI - 0.22), 0.6)
        b[f"leg_{n}"] = (side(s, LX, HIP), side(s, LX, KNEE), 0.8)
        b[f"shin_{n}"] = (side(s, LX, KNEE), side(s, LX, ANK), 0.8)
        b[f"foot_{n}"] = (side(s, LX, ANK - 0.03), side(s, LX, 0.05, 0.2), 0.8)
    return b


# How cloth's pictures lie: round each arm, each leg and the body.
ARMX = lambda s: lambda y: s * np.interp(y, [WRI, ELB, SHO], [0.515, 0.455, 0.33])
AWAY = lambda s: lambda P: (s * P[:, 0] > np.interp(P[:, 1], [1.2, 1.6, 1.98, 2.2], [0.36, 0.345, 0.335, 0.31]))
TOPWRAP = [(0.0, 0.0, 0.3, lambda P: np.ones(len(P), bool)), (ARMX(1), 0.0, 0.1, AWAY(1)), (ARMX(-1), 0.0, 0.1, AWAY(-1))]
LEGWRAP = [(0.0, 0.0, 0.29, lambda P: np.ones(len(P), bool)), (LX, 0.0, 0.127, lambda P: (P[:, 1] < 1.33) & (P[:, 0] > 0)), (-LX, 0.0, 0.127, lambda P: (P[:, 1] < 1.33) & (P[:, 0] <= 0))]
LEGS = ["hips", "leg_l", "leg_r", "shin_l", "shin_r"]
TOP = ["spine", "hips", "chest", "arm_l", "arm_r", "fore_l", "fore_r"]


def folds(x, y, z, k=1.0):
    """Cloth creases: soft waves that change direction."""
    return k * 0.0065 * (np.sin(y * 17 + np.sin(x * 9 + z * 5) * 1.6) + 0.6 * np.sin(y * 31 + x * 14 - z * 9))


def trousers(m, c, layer="denim", length=1.0, wide=1.0, belted=False):
    end = ANK + 0.03 + (1 - length) * 0.7
    def f(x, y, z):
        ax = np.abs(x)
        th = d_limb(ax, y, z, (LX - 0.005, HIP - 0.02, -0.005), (LX, KNEE, 0.012), 0.178 * wide, 0.128 * wide)
        sh = d_limb(ax, y, z, (LX, KNEE, 0.012), (LX, end + 0.06, -0.01), 0.128 * wide, 0.118 * wide)
        d = smin(th, sh, 0.05)
        pel = d_box(x, y, z, (0, HIP + 0.1, -0.012), (0.305, 0.17, 0.2), 0.16)
        d = smin(d, pel, 0.09)
        kn = np.exp(-((y - KNEE) / 0.1) ** 2) + 0.8 * np.exp(-((y - end - 0.12) / 0.12) ** 2) + 0.6 * np.exp(-((y - HIP + 0.05) / 0.1) ** 2)
        d = d + folds(x, y, z, 1.3) * kn
        d = smax(d, end - y, 0.018)
        # A turn-up at the bottom, a seam down the side.
        d = np.where(y < end + 0.075, d - 0.011, d)
        return smax(d, y - 1.6, 0.03)
    m.bind = LEGS
    m.carve(f, (-0.5, end - 0.05, -0.4), (0.5, 1.68, 0.4), 0.019, Tone(c, layer, 0.88), tris=5200, wrap=LEGWRAP)
    if not belted:
        return
    m.bind = ["hips"]
    belt = lambda x, y, z: smax(np.abs(d_box(x, y, z, (0, 1.55, -0.01), (0.315, 0.3, 0.212), 0.165)) - 0.014, np.abs(y - 1.545) - 0.034, 0.01)
    m.carve(belt, (-0.4, 1.48, -0.3), (0.4, 1.62, 0.3), 0.014, Tone(0x4a2f1f, "leather", 0.5), tris=900)
    m.cbox(0, 1.51, 0.215, 0.09, 0.07, 0.02, Tone(0xd9b36a, "plain", 0.3, 1.0), b=0.012)


def skirt(m, c, layer="dots", length=0.62, flare=0.17):
    y1 = 1.6
    y0 = y1 - length
    n = 40
    def f(u, v):
        a = u * TAU
        t = 1 - v
        r = 0.205 + 0.09 * np.minimum(t * 2.6, 1) ** 1.6 + flare * t ** 1.2
        r = r + 0.028 * t * np.cos(a * 11) + 0.01 * t * np.cos(a * 5 + 1)
        return np.stack([np.cos(a) * r * 1.22, y0 + length * v - 0.012 * np.cos(a * 11) * t, -np.sin(a) * r * 0.92 - 0.01], -1)
    m.bind = LEGS[:3]
    m.sheet(f, n * 2, 12, Tone(c, layer, 0.85), double=0.018)


def shoes(m, c, sole=0xf4efe2, boot=False):
    for s, n in ((1, "l"), (-1, "r")):
        m.bind = [f"foot_{n}", f"shin_{n}"] if boot else [f"foot_{n}"]
        plan = lambda x, z: np.hypot(np.maximum(np.abs(x - s * (LX + 0.012 * (z > 0.1))) - 0.035 - 0.02 * np.clip(z * 3, 0, 1), 0), np.maximum(np.abs(z - 0.075) - 0.17, 0)) - 0.088
        m.carve(lambda x, y, z: smax(plan(x, z), np.abs(y - 0.035) - 0.034, 0.016), (s * LX - 0.2, -0.02, -0.25), (s * LX + 0.2, 0.09, 0.4), 0.014, Tone(sole, "rubber", 0.8), tris=700)
        def up(x, y, z):
            d = smin(d_ball(x, y, z, (s * LX, 0.095, 0.19), (0.11, 0.088, 0.15)), d_limb(x, y, z, (s * LX, 0.12, -0.03), (s * LX, 0.2 + 0.18 * boot, -0.008), 0.115 - 0.015 * boot, 0.11 - 0.03 * boot), 0.09)
            return smax(smax(d, 0.05 - y, 0.012), y - (0.42 if boot else 0.235), 0.015)
        m.carve(up, (s * LX - 0.2, 0.02, -0.25), (s * LX + 0.2, 0.5, 0.42), 0.0165, Tone(c, "leather" if boot else "canvas", 0.55), tris=1300)
        for k in range(3):  # laces
            z = 0.1 + k * 0.045
            y = 0.196 - k * 0.012
            m.rod([(s * LX - 0.05, y - 0.012, z), (s * LX, y + 0.008, z + 0.006), (s * LX + 0.05, y - 0.012, z)], 0.009, Tone(0xffffff, "clean", 0.7), seg=6)


def socks(m, c):
    for s, n in ((1, "l"), (-1, "r")):
        m.bind = [f"shin_{n}", f"foot_{n}"]
        m.carve(lambda x, y, z: smax(d_limb(x, y, z, (s * LX, 0.12, 0), (s * LX, 0.46, 0), 0.082, 0.098), y - 0.45, 0.01), (s * LX - 0.15, 0.1, -0.15), (s * LX + 0.15, 0.5, 0.15), 0.018, Tone(c, "knit", 0.95), tris=500, wrap=LEGWRAP)


def calves(m, skin):
    for s, n in ((1, "l"), (-1, "r")):
        m.bind = [f"leg_{n}", f"shin_{n}", f"foot_{n}"]
        m.carve(lambda x, y, z: smin(d_limb(x, y, z, (s * LX, 1.2, 0), (s * LX, KNEE, 0.012), 0.125, 0.092), smin(d_limb(x, y, z, (s * LX, KNEE, 0.01), (s * LX, ANK, -0.01), 0.09, 0.068), d_ball(x, y, z, (s * LX, 0.6, -0.022), (0.088, 0.17, 0.088)), 0.04), 0.03), (s * LX - 0.2, 0.1, -0.2), (s * LX + 0.2, 1.35, 0.2), 0.019, Tone(skin, "clean", 0.62), tris=1300)


def body(m, c, layer="knit", sleeve="long", hem=1.44, puff=1.0, collar=None, zip_=None):
    """The top half's clothes, sleeves and all."""
    cut = {"long": WRI + 0.035, "half": ELB + 0.03, "short": ELB + 0.13}[sleeve]
    def f(x, y, z):
        ax = np.abs(x)
        k = np.clip((y - hem) / (2.12 - hem), 0, 1)
        over = 0.028 * (hem < 1.48) * np.clip(1 - k * 1.6, 0, 1)  # worn over the waistband
        w = 0.292 + 0.045 * k + 0.012 * np.exp(-((y - hem) / 0.06) ** 2) + over
        w = np.where(y > 1.98, w - (np.maximum(y - 1.98, 0) * 1.9) ** 2 * 0.9, w)
        dp = 0.205 + 0.022 * np.sin(k * 2.6) + over
        r = 0.16
        a, b = ax - w * puff + r, np.abs(z + 0.004) - dp * puff + r
        t = np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - r
        t = smax(t, y - 2.2, 0.09)
        ar = smin(d_limb(ax, y, z, (0.3, SHO - 0.035, 0), (0.455, ELB, 0), 0.128 * puff, 0.1 * puff), d_limb(ax, y, z, (0.455, ELB, 0), (0.515, WRI, 0.012), 0.1 * puff, 0.082 * puff), 0.03)
        el = np.exp(-((y - ELB) / 0.09) ** 2) + 0.7 * np.exp(-((y - cut - 0.07) / 0.07) ** 2)
        ar = ar + folds(x * 1.4, y, z, 1.25) * el
        # Sleeves end square to the arm.
        ax2 = np.array([0.515 - 0.455, WRI - ELB]) if sleeve == "long" else np.array([0.455 - 0.33, ELB - SHO])
        ax2 = ax2 / np.linalg.norm(ax2)
        far = (ax - np.interp(cut, [WRI, ELB, SHO], [0.515, 0.455, 0.33])) * ax2[0] + (y - cut) * ax2[1]
        ar = np.where(far > -0.055, ar - 0.008, ar)
        ar = smax(ar, far, 0.012)
        d = smin(t, ar, 0.055 + 0.07 * np.clip((y - 1.88) / 0.1, 0, 1))
        d = d + folds(x, y, z, 0.8) * (np.exp(-((y - 1.62) / 0.12) ** 2) + 0.5 * np.exp(-((ax - 0.28) / 0.08) ** 2) * (y > 1.8))
        d = np.where((y < hem + 0.055) & (ax < 0.4), d - 0.007, d)
        return smax(d, np.where(ax < 0.4, hem - y, -1.0), 0.014)
    m.bind = TOP
    m.carve(f, (-0.72, min(hem, 1.15) - 0.05, -0.36), (0.72, 2.26, 0.36), 0.019, Tone(c, layer, 0.9), tris=7600, wrap=TOPWRAP)
    m.bind = ["chest", "neck"]
    if collar == "shirt":
        for s in (-1, 1):
            m.slab([(0.0, 0.0), (0.135, 0.075), (0.15, -0.02), (0.075, -0.115)][:: 1] if s > 0 else [(0.0, 0.0), (-0.075, -0.115), (-0.15, -0.02), (-0.135, 0.075)], 0, 0.02, Tone(c, layer, 0.85), b=0.008, r=0.012, n=2) if False else None
        ring = [(0.142 * math.sin(t), 2.205 + 0.03 * math.cos(t) * -1 + 0.03, 0.02 + 0.128 * math.cos(t)) for t in np.linspace(0.32, TAU - 0.32, 26)]
        sec, sn = kit.rounded(kit.rect(-0.012, -0.055, 0.012, 0.05), 0.011, 3)
        m.sweep(ring, sec, Tone(c, layer, 0.85), sn=sn, fixed=True)
        for s in (-1, 1):
            with m.at(s * 0.058, 2.2, 0.17, rz=s * 0.55, rx=-0.42):
                m.slab([(-0.055, -0.075), (0.055, -0.075), (0.045, 0.05), (-0.045, 0.05)], -0.01, 0.022, Tone(c, layer, 0.85), b=0.008, r=0.014, n=2)
        m.bind = ["chest", "spine", "hips"]
        for k in range(5):
            y = 2.05 - k * 0.125
            with m.at(0, y, 0.226 - 0.012 * abs(k - 1.5) * 0.4, rx=math.pi / 2):
                m.cyl(0, 0, 0, 0.018, 0.012, Tone(0xfaf6ea, "clean", 0.35), b=0.004, seg=12)
    else:
        m.torus(0, 2.2, 0.008, 0.142, 0.032, Tone(c, "knit" if layer == "knit" else layer, 0.92).but(c=c), seg=28, tube=9, sq=1.15)
    if zip_:
        m.bind = ["chest", "spine", "hips"]
        m.rod(spline([(0, 2.14, 0.196), (0, 2.0, 0.236), (0, 1.75, 0.232), (0, hem + 0.03, 0.222)], 5), 0.011, Tone(0xd9dde2, "plain", 0.3, 1.0), seg=6)


def hands(m, skin, bare=None):
    for s, n in ((1, "l"), (-1, "r")):
        m.bind = [f"hand_{n}", f"fore_{n}"]
        with m.at(0, 0, 0):
            w = np.array([s * 0.521, WRI - 0.02, 0.012])
            def f(x, y, z):
                x = (x - w[0]) * s
                y, z = y - w[1], z - w[2]
                d = d_limb(x, y, z, (-0.004, 0.1, 0), (0, 0.0, 0), 0.056, 0.05)
                d = smin(d, d_box(x, y, z, (0.006, -0.075, 0.0), (0.034, 0.075, 0.062), 0.03), 0.035)
                for k in range(4):
                    fz = 0.047 - k * 0.031
                    L = [0.105, 0.122, 0.114, 0.088][k]
                    d = smin(d, smin(d_limb(x, y, z, (0.006, -0.14, fz), (0.0, -0.14 - L * 0.5, fz * 1.05), 0.0185, 0.0175), d_limb(x, y, z, (0.0, -0.14 - L * 0.5, fz * 1.05), (-0.026, -0.14 - L, fz * 1.02), 0.0175, 0.0155), 0.006), 0.011)
                d = smin(d, smin(d_limb(x, y, z, (-0.004, -0.045, 0.05), (-0.022, -0.1, 0.09), 0.023, 0.02), d_limb(x, y, z, (-0.022, -0.1, 0.09), (-0.03, -0.15, 0.094), 0.02, 0.017), 0.008), 0.02)
                return d
            m.carve(f, (min(w[0] - 0.12, w[0] + 0.12), WRI - 0.36, -0.12), (w[0] + 0.12, WRI + 0.12, 0.17), 0.0095, Tone(skin, "clean", 0.6), tris=2400)
        if bare:
            m.bind = [f"fore_{n}", f"arm_{n}"]
            m.carve(lambda x, y, z: smin(d_limb(x, y, z, (s * 0.38, ELB + 0.3, 0), (s * 0.455, ELB, 0), 0.085, 0.075), d_limb(x, y, z, (s * 0.455, ELB, 0), (s * 0.515, WRI, 0.012), 0.075, 0.056), 0.03), (min(s * 0.25, s * 0.65), WRI - 0.05, -0.15), (max(s * 0.25, s * 0.65), ELB + 0.4, 0.15), 0.018, Tone(skin, "clean", 0.62), tris=1000)


HEAD = lambda x, y, z: smin(smin(d_ball(x, y, z, (0, 2.665, -0.01), (0.315, 0.325, 0.315)), d_ball(x, y, z, (0, 2.53, 0.045), (0.245, 0.2, 0.235)), 0.09), d_ball(np.abs(x), y, z, (0.12, 2.52, 0.13), (0.12, 0.105, 0.115)), 0.07)


def face(m, skin, brow=0x3a2517, lip=0xb8574a, eye=0x2a1c14, lashes=False, smile=1.0, freckles=False):
    m.bind = ["head"]
    sk = lin(skin)
    def tint(P, N):
        c = np.tile(sk, (len(P), 1))
        ch = np.exp(-(((np.abs(P[:, 0]) - 0.17) / 0.07) ** 2 + ((P[:, 1] - 2.515) / 0.05) ** 2)) * (P[:, 2] > 0.1)
        warm = np.array([1.12, 0.72, 0.68])
        c = c * (1 - ch[:, None] * 0.75) + np.clip(c * warm, 0, 1) * ch[:, None] * 0.75
        return c
    def f(x, y, z):
        d = HEAD(x, y, z)
        d = smin(d, d_ball(x, y, z, (0, 2.565, 0.3), (0.042, 0.04, 0.05)), 0.03)
        ear = smax(d_ball(np.abs(x), y, z, (0.318, 2.585, -0.01), (0.04, 0.085, 0.06)), -d_ball(np.abs(x), y, z, (0.35, 2.59, 0.012), (0.024, 0.052, 0.034)), 0.015)
        d = smin(d, ear, 0.02)
        d = smin(d, d_limb(x, y, z, (0, 2.14, 0), (0, 2.4, 0.01), 0.124, 0.12), 0.05)
        # Shallow sockets under the brow.
        return smax(d, -d_ball(np.abs(x), y, z, (0.112, 2.625, 0.36), (0.075, 0.075, 0.07)), 0.035)
    m.bind = ["head", "neck"]
    m.carve(f, (-0.42, 2.1, -0.4), (0.42, 3.06, 0.42), 0.0165, Tone(skin, "clean", 0.58), tris=7000, C=tint)
    m.bind = ["eyes"]
    for s in (-1, 1):
        p = np.array([s * 0.108, 2.622, 0.0])
        z = 0.283
        with m.at(p[0], p[1], z, ry=s * 0.24):
            m.ball(0, 0, 0, 0.05, Tone(0xfffaf2, "clean", 0.3), sy=1.18, sz=0.42, seg=18, rings=12)
            m.ball(-s * 0.004, -0.002, 0.0125, 0.031, Tone(eye, "clean", 0.12), sy=1.18, sz=0.42, seg=16, rings=10)
            m.ball(-s * 0.004 + 0.011, 0.016, 0.0235, 0.0085, Tone(0xffffff, "clean", 0.2, g=0.05), sz=0.4, seg=8, rings=6)
            m.rod([(-0.05 * math.cos(t) * 1.02, 0.057 * math.sin(t) + 0.002, 0.012) for t in np.linspace(0.35, math.pi - 0.35, 9)], 0.0085 if lashes else 0.006, Tone(0x1c130e, "clean", 0.5), seg=6)
            if lashes:
                m.rod([(s * 0.045, 0.03, 0.01), (s * 0.068, 0.048, 0.0)], 0.007, Tone(0x1c130e, "clean", 0.5), seg=5)
    m.bind = ["head"]
    for s in (-1, 1):
        q = [(s * (0.056 + 0.034 * k), 2.735 + 0.017 * math.sin(k / 3 * math.pi) - 0.012 * k, 0.309 - 0.012 * k - 0.006 * k * k) for k in range(4)]
        m.rod(spline(q, 4), 1.0, Tone(brow, "clean", 0.85), seg=8, scale=np.interp(np.linspace(0, 1, 13), [0, 0.3, 1], [0.009, 0.0135, 0.006]))
    # A smile, with corners, and a lower lip under it.
    t = np.linspace(-1, 1, 15)
    mx = t * 0.078
    my = 2.472 + 0.03 * smile * t ** 2
    mz = 0.291 - 0.028 * t ** 2 + 0.002
    m.rod(np.stack([mx, my, mz], -1), 1.0, Tone(lip, "clean", 0.45), seg=8, scale=0.0135 * (1 - 0.55 * np.abs(t) ** 3))
    if freckles:
        for x, y in ((0.13, 2.555), (0.16, 2.54), (0.185, 2.56), (0.15, 2.572)):
            for s in (-1, 1):
                m.ball(s * x, y, 0.262 - (x - 0.13) * 0.5, 0.007, Tone(0xb87850, "clean", 0.6), sz=0.4, seg=6, rings=4)


def strands(x, y, z, k=1.0, f=26):
    a = np.arctan2(x, z + 0.02)
    return k * 0.008 * np.sin(a * f + y * 6 + np.sin(y * 9) * 1.2)


def hair(m, style, c):
    if style == "bald":
        return
    m.bind = ["head"]
    t = Tone(c, "clean", 0.55)
    cap = lambda x, y, z, k=0.045: HEAD(x, y, z) - k
    line = lambda x, y, z, y0=2.79, s=0.55: y0 + 0.0 * x + s * np.minimum(0.16 - z, 0) * -0.0
    def fringe(x, y, z, y0, back):
        """Above the forehead in front, down to the nape behind. (y0 and back may vary from lock to lock.)"""
        Z, L = [-0.3, -0.02, 0.08, 0.2, 0.33], (back, back + 0.08, 2.63, y0 - 0.04, y0)
        return sum(np.interp(z, Z, np.eye(5)[k]) * v for k, v in enumerate(L)) - y
    box = ((-0.6, 2.0, -0.62), (0.6, 3.4, 0.55))
    if style == "short":
        def f(x, y, z):
            # Locks fall from a crown at the back; the ends are uneven; the front is brushed up and across.
            a = np.arctan2(x - 0.06, z + 0.14)
            r = np.hypot(x - 0.06, z + 0.14)
            lock = np.abs(np.sin(a * 5.5 + r * 5 + y * 2.2))
            fine = np.sin(a * 23 + r * 16 + y * 6)
            up = np.clip((y - 2.72) * 4, 0, 1)
            d = cap(x, y, z, 0.03 + 0.045 * up) - 0.022 * up * lock - 0.004 * fine
            d = smax(d, fringe(x, y, z, 2.875 - 0.035 * lock, 2.44 - 0.03 * lock), 0.022)
            s = (x + 0.1) * 0.86 + (z - 0.2) * 0.2
            q = d_limb(x, y, z, (-0.17, 2.93, 0.23), (0.16, 2.985, 0.16), 0.07, 0.105) - 0.014 * np.abs(np.sin(s * 26 + y * 9)) - 0.003 * fine
            return smin(d, q, 0.045)
    elif style == "bun":
        def f(x, y, z):
            d = smax(cap(x, y, z, 0.04) + strands(x, y, z, 0.8), fringe(x, y, z, 2.83, 2.38), 0.03)
            b = d_ball(x, y, z, (0, 3.02, -0.2), (0.155, 0.14, 0.155)) + 0.012 * np.sin(np.arctan2(x, y - 3.0) * 3 + np.hypot(x, y - 3.0) * 60)
            return smin(d, b, 0.025)
    elif style == "bob":
        def f(x, y, z):
            shell = smax(smin(cap(x, y, z, 0.065), d_box(x, y, z, (0, 2.5, -0.06), (0.36, 0.24, 0.27), 0.18), 0.06), 2.3 + 0.03 * np.cos(x * 7) - y, 0.03)
            open_ = d_box(x, y, z, (0.0, 2.5, 0.36), (0.225, 0.275, 0.26), 0.12)
            d = smax(shell, -open_, 0.04)
            fr = smax(cap(x, y, z, 0.06), np.maximum(2.735 + 0.22 * np.abs(x + 0.14) - y, -0.05 - z), 0.03)
            return smin(d, fr, 0.03) + strands(x, y, z, 1.0, 30)
    elif style == "long":
        def f(x, y, z):
            back = d_box(x, y, z + 0.03 * np.sin(y * 7), (0, 2.38, -0.2), (0.33 - 0.05 * np.clip(2.4 - y, 0, 1), 0.46, 0.15), 0.13)
            d = smin(cap(x, y, z, 0.055), back, 0.07)
            open_ = d_box(x, y, z, (0.0, 2.44, 0.33), (0.235, 0.35, 0.29), 0.12)
            d = smax(d, -open_, 0.04)
            return smax(d, np.where(z > 0.0, 2.1 - y, -9.0), 0.03) + strands(x, y, z, 1.3, 24)
    elif style in ("curly", "afro"):
        rng = np.random.default_rng(5)
        P, k, big = [], 120 if style == "curly" else 170, style == "afro"
        i = 0
        while len(P) < k and i < 6000:
            i += 1
            d = rng.normal(size=3)
            d /= np.linalg.norm(d)
            q = np.array([0, 2.69, -0.03]) + d * np.array([0.35, 0.36, 0.35]) * (1.16 if big else 1.03)
            if q[2] > 0.05 and q[1] < 2.83 or q[1] < 2.44 + (0.12 if q[2] > -0.05 else 0):
                continue
            if all(np.linalg.norm(q - v) > (0.078 if big else 0.092) for v in P):
                P.append(q)
        P = np.array(P)
        def f(x, y, z):
            d = smax(HEAD(x, y, z) - (0.1 if big else 0.05), fringe(x, y, z, 2.83, 2.45), 0.03)
            for q in P:
                s = np.sqrt((x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2) - (0.066 if big else 0.075)
                d = smin(d, s, 0.018)
            return d
    elif style == "ponytail":
        def f(x, y, z):
            d = smax(cap(x, y, z, 0.042) + strands(x, y, z, 0.9), fringe(x, y, z, 2.82, 2.42), 0.03)
            tail = smin(d_limb(x, y, z, (0, 2.86, -0.32), (0, 2.72, -0.5), 0.06, 0.1), d_limb(x, y, z, (0, 2.72, -0.5), (0.02, 2.3, -0.47), 0.1, 0.035), 0.05)
            return smin(d, tail + 0.008 * np.sin(np.arctan2(x, z + 0.46) * 9 + y * 8), 0.02)
    elif style == "turban":
        t = Tone(c, "canvas", 0.9)
        def f(x, y, z):
            d = smax(HEAD(x, y, z) - 0.05, np.interp(z, [-0.3, 0.33], [2.56, 2.76]) - y, 0.03)
            r = d_ball(x, y, z, (0, 2.87, -0.03), (0.385, 0.225, 0.375))
            v = np.arctan2(y - 2.8, np.abs(x) + 0.02) * 9 + z * 5
            return smin(d, r + 0.013 * np.sin(v), 0.03)
    elif style == "scarf":
        t = Tone(c, "canvas", 0.9)
        def f(x, y, z):
            d = smin(HEAD(x, y, z) - 0.04, d_limb(x, y, z, (0, 2.3, -0.02), (0, 2.16, 0.0), 0.2, 0.27), 0.09)
            open_ = d_ball(x, y, z, (0, 2.6, 0.36), (0.232, 0.262, 0.3))
            d = smax(d, -open_, 0.02)
            return smax(d, 2.08 - y, 0.03) + folds(x * 1.3, y * 1.1 + x * 0.5, z, 1.4)
        m.bind = ["head", "neck", "chest"]
    elif style == "cap":
        def f(x, y, z):
            return smax(cap(x, y, z, 0.03) + strands(x, y, z, 0.7), np.maximum(fringe(x, y, z, 2.72, 2.42), y - 2.78), 0.03)
        cc = Tone(0x2f7fe6, "canvas", 0.85)
        m.carve(lambda x, y, z: smin(smax(HEAD(x, y, z) - 0.062, 2.735 - y, 0.02), smax(smax(np.hypot(x / 1.05, (z - 0.24) / 1.3) - 0.225, np.abs(y - 2.745 + (z - 0.24) * 0.16 + x * x * 0.5) - 0.014, 0.012), 0.2 - z, 0.02), 0.015), (-0.45, 2.6, -0.45), (0.45, 3.12, 0.62), 0.0165, cc, tris=2600)
        m.ball(0, 3.055, -0.01, 0.026, cc, sy=0.6, seg=12, rings=6)
    n = {"curly": 6500, "afro": 8500}.get(style, 4200)
    m.carve(f, *box, 0.0175 if style in ("curly", "afro") else 0.018, t, tris=n)


def beard(m, c, full=True):
    m.bind = ["head"]
    def f(x, y, z):
        d = HEAD(x, y, z) - 0.03 + strands(x, y, z, 0.8, 34)
        top = np.interp(np.abs(x), [0, 0.07, 0.12, 0.24, 0.33], [2.435, 2.45, 2.475, 2.56, 2.66])
        d = smax(d, y - top, 0.025)
        return smax(d, np.maximum(-0.02 - z, 2.3 - y), 0.03)
    m.carve(f, (-0.42, 2.25, -0.1), (0.42, 2.72, 0.45), 0.016, Tone(c, "clean", 0.75), tris=2000)
    t = np.linspace(-1, 1, 13)
    m.rod(np.stack([t * 0.105, 2.512 - 0.03 * np.abs(t) ** 1.6, 0.312 - 0.045 * t ** 2], -1), 1.0, Tone(c, "clean", 0.75), seg=8, scale=0.024 * (1 - 0.6 * np.abs(t) ** 2.5))


def glasses(m, c=0x22252c):
    m.bind = ["head"]
    t = Tone(c, "clean", 0.3)
    for s in (-1, 1):
        a = np.linspace(0, TAU, 24, endpoint=False)
        m.rod(np.stack([s * 0.11 + 0.077 * np.cos(a), 2.62 + 0.07 * np.sin(a), 0.335 - 0.02 * np.abs(s * 0.11 + 0.077 * np.cos(a)) * 1.5], -1), 0.0105, t, seg=8, closed=True)
        m.rod(spline([(s * 0.187, 2.635, 0.325), (s * 0.29, 2.64, 0.23), (s * 0.335, 2.635, 0.02), (s * 0.34, 2.6, -0.06)], 5), 0.0095, t, seg=6)
    m.rod([(-0.034, 2.63, 0.335), (0, 2.638, 0.342), (0.034, 2.63, 0.335)], 0.0095, t, seg=6)


def satchel(m, c=0x9a5c32):
    m.bind = ["chest", "spine", "hips"]
    t = Tone(c, "leather", 0.5)
    sec, sn = kit.rounded(kit.rect(-0.008, -0.032, 0.008, 0.032), 0.007, 2)
    p = spline([(-0.2, 2.17, 0.0), (-0.12, 2.09, 0.2), (0.06, 1.85, 0.246), (0.26, 1.58, 0.21), (0.36, 1.42, 0.06), (0.36, 1.42, -0.06), (0.25, 1.6, -0.21), (0.02, 1.9, -0.235), (-0.16, 2.12, -0.15)], 5, closed=True)
    m.sweep(p, sec, t, sn=sn, closed=True, up=(1, 1, 0))
    m.bind = ["hips"]
    with m.at(0.395, 1.24, 0.0, ry=math.pi / 2):
        m.box(-0.2, -0.14, -0.05, 0.4, 0.3, 0.11, t, b=0.035, n=2)
        m.slab([(-0.21, -0.02), (0.21, -0.02), (0.21, 0.175), (-0.21, 0.175)], 0.045, 0.03, t.but(c=0x85502c), b=0.012, r=0.05, n=3)
        m.cbox(0, -0.05, 0.075, 0.05, 0.075, 0.02, Tone(0xd9b36a, "plain", 0.3, 1.0), b=0.01)


def apron(m, c):
    m.bind = ["chest", "spine", "hips"]
    m.sheet(lambda u, v: np.stack([(u - 0.5) * (0.5 - 0.14 * v), 1.05 + 0.92 * v, 0.262 - 0.55 * ((u - 0.5) * (0.5 - 0.14 * v)) ** 2 * 2.2 + 0.012 * np.sin(u * 15) * (1 - v)], -1), 16, 14, Tone(c, "canvas", 0.9), double=0.014)


SKINS = dict(a=0xf1c7a3, b=0xe0aa80, c=0xc98d63, d=0xa96f48, e=0x835236, f=0x5f3b28)
LOOKS = [
    dict(name="satchel", skin="d", hair=("bun", 0x2a1a12), top=(0xf2b134, "knit", "long"), skirt=(0x2f6fc4, "dots", 0.66), shoes=(0xd8583f, 0xffffff), socks=0xf6efe0, lashes=True, bag=True),
    dict(name="plaid", skin="b", hair=("short", 0x5a3420), top=(0xc9483a, "plaid", "long"), collar="shirt", trousers=(0x35548c, "denim"), shoes=(0x7a4a2c, 0xe9dcc0), boot=True, beard=0x5a3420, glasses=True),
    dict(name="hoodie", skin="e", hair=("curly", 0x1d1410), top=(0x3aa88f, "canvas", "long"), zip_=True, puff=1.08, trousers=(0x3b3f4c, "canvas"), shoes=(0xf4efe2, 0xffffff)),
    dict(name="grey", skin="a", hair=("bob", 0xc9c8cc), top=(0x8d63c4, "knit", "long"), trousers=(0xc9b994, "canvas"), shoes=(0x5a3a2a, 0x3a2a20), glasses=True, lashes=True),
    dict(name="turban", skin="c", hair=("turban", 0xf07f3c), top=(0xf7f3e8, "stripe", "half"), collar="shirt", trousers=(0x33415f, "canvas"), shoes=(0x3a2a20, 0x2a2018), beard=0x2a1c14),
    dict(name="scarf", skin="c", hair=("scarf", 0x54b0c8), top=(0x2f4d8c, "canvas", "long"), hem=1.3, skirt=(0x2f4d8c, "canvas", 1.08), shoes=(0xe9dcc0, 0xffffff), lashes=True),
    dict(name="runner", skin="f", hair=("ponytail", 0x18100c), top=(0xf0684a, "canvas", "short"), trousers=(0x1f3350, "canvas"), length=0.6, wide=0.9, shoes=(0x3a8bee, 0xffffff), socks=0xffffff, lashes=True),
    dict(name="cap", skin="a", hair=("cap", 0xb0622c), top=(0x5aa646, "stripe", "short"), trousers=(0x4a6aa8, "denim"), length=0.55, wide=1.12, shoes=(0xd8583f, 0xffffff), socks=0xf6efe0, freckles=True),
    dict(name="afro", skin="e", hair=("afro", 0x20140e), top=(0xe86a9a, "dots", "half"), trousers=(0xf0ead8, "canvas"), wide=1.12, shoes=(0xf2b134, 0xffffff), lashes=True),
    dict(name="baker", skin="b", hair=("bald", 0), top=(0xfaf6ea, "canvas", "half"), collar="shirt", trousers=(0x4a4f5c, "canvas"), shoes=(0x24262e, 0x18191e), apron=0x2f7fe6, beard=0x8a8a8a),
    dict(name="long", skin="d", hair=("long", 0x1f130d), top=(0xd8483f, "knit", "long"), trousers=(0x2c4270, "denim"), shoes=(0xf4efe2, 0xffffff), lashes=True, bag=True),
    dict(name="blond", skin="a", hair=("short", 0xe0b45a), top=(0x35548c, "canvas", "long"), zip_=True, trousers=(0xa8703f, "canvas"), shoes=(0xf4efe2, 0xffffff), smile=1.3),
]


def person(m, L):
    m.bones = skeleton()
    skin = SKINS[L["skin"]]
    shoes(m, *L["shoes"], boot=L.get("boot", False))
    if "trousers" in L:
        ln = L.get("length", 1.0)
        trousers(m, *L["trousers"], length=ln, wide=L.get("wide", 1.0), belted=bool(L.get("collar")))
        if ln < 1:
            calves(m, skin)
    else:
        calves(m, skin)
        skirt(m, *L["skirt"])
    if "socks" in L:
        socks(m, L["socks"])
    c, layer, sl = L["top"]
    body(m, c, layer, sl, hem=L.get("hem", 1.5 if "skirt" in L else 1.555 if L.get("collar") else 1.42), puff=L.get("puff", 1.0), collar=L.get("collar"), zip_=L.get("zip_"))
    hands(m, skin, bare=sl != "long")
    st, hc = L["hair"]
    dark = 0x2a1a12 if st in ("turban", "scarf", "bald") else hc
    face(m, skin, brow=int(dark) if st != "bald" else 0x7a7a7a, lashes=L.get("lashes", False), smile=L.get("smile", 1.0), freckles=L.get("freckles", False), lip=0xb8574a if skin in (0xf1c7a3, 0xe0aa80, 0xc98d63) else 0x8c3f38)
    hair(m, st, hc)
    if "beard" in L:
        beard(m, L["beard"])
    if L.get("glasses"):
        glasses(m)
    if L.get("bag"):
        satchel(m)
    if "apron" in L:
        apron(m, L["apron"])


def export(out, draft, which=None):
    import bpy
    import json
    for i, L in enumerate(LOOKS):
        if which and L["name"] not in which:
            continue
        kit.fresh()
        m = Model(i + 1)
        person(m, L)
        obs = m.objects(f"person-{L['name']}")
        bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
        kit.shade_corners(list(obs.values()), 24 if draft else 96)
        kit.save(list(obs.values()), f"{out}/person-{L['name']}.glb")
    b = skeleton()
    json.dump({"looks": [L["name"] for L in LOOKS], "bones": [[k, [float(v) for v in p[0]]] for k, p in b.items()]}, open(f"{out}/people.json", "w"))
