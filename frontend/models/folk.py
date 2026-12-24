"""
Phase 31: the town's people. Phase 28's figure, kept to its measurements (square
body, round-cornered head, a solid block of hair, short arms and legs) and
made properly: separate clothes with thickness, soles, belts, pockets, bags.

They face +z and stand 3 units tall. Every corner follows at most two bones;
elbows and knees have a bone of their own that turns half as far, so a limb
bends in a curve and keeps its thickness (world/folk.ts moves them).
Our own design: no toy brand's figure.
"""
import math

import numpy as np

import kit
from kit import TAU, Model, Tone, rect, spline

HIP, KNEE, ANK = 1.02, 0.6, 0.2
SHO, ELB, WRI = 2.02, 1.68, 1.42
LX, AX = 0.235, 0.6

BONES = {
    "hips": (0, 1.06, 0), "spine": (0, 1.22, 0), "chest": (0, 1.62, 0), "neck": (0, 2.16, 0), "head": (0, 2.24, 0), "eyes": (0, 2.61, 0.3),
    **{f"arm_{n}": (s * 0.53, SHO, 0) for s, n in ((1, "l"), (-1, "r"))},
    **{f"elb_{n}": (s * AX, ELB, 0) for s, n in ((1, "l"), (-1, "r"))},
    **{f"fore_{n}": (s * AX, ELB, 0) for s, n in ((1, "l"), (-1, "r"))},
    **{f"hand_{n}": (s * AX, WRI, 0) for s, n in ((1, "l"), (-1, "r"))},
    **{f"leg_{n}": (s * LX, HIP, 0) for s, n in ((1, "l"), (-1, "r"))},
    **{f"knee_{n}": (s * LX, KNEE, 0) for s, n in ((1, "l"), (-1, "r"))},
    **{f"shin_{n}": (s * LX, KNEE, 0) for s, n in ((1, "l"), (-1, "r"))},
    **{f"foot_{n}": (s * LX, ANK, 0) for s, n in ((1, "l"), (-1, "r"))},
}
NAMES = list(BONES)
ix = lambda b: (NAMES.index(b) + 0.5) / 32


def ladder(stops):
    """Bones by height: between two rungs a corner is shared out between their bones."""
    ys = np.array([y for y, _ in stops], float)
    b = np.array([ix(n) for _, n in stops])

    def f(P):
        y = P[:, 1]
        i = np.clip(np.searchsorted(ys, y) - 1, 0, len(ys) - 2)
        t = np.clip((y - ys[i]) / (ys[i + 1] - ys[i]), 0, 1)
        t = t * t * (3 - 2 * t)
        return np.stack([b[i], b[i + 1], t, 0 * t], 1)

    return f


def only(b):
    return lambda P: np.tile([ix(b), ix(b), 0, 0], (len(P), 1))


LEG = lambda n: ladder([(ANK - 0.03, f"foot_{n}"), (ANK + 0.05, f"shin_{n}"), (KNEE - 0.13, f"shin_{n}"), (KNEE, f"knee_{n}"), (KNEE + 0.13, f"leg_{n}"), (HIP + 0.3, f"leg_{n}")])
ARM = lambda n: ladder([(WRI - 0.04, f"hand_{n}"), (WRI + 0.03, f"fore_{n}"), (ELB - 0.11, f"fore_{n}"), (ELB, f"elb_{n}"), (ELB + 0.11, f"arm_{n}"), (SHO + 0.3, f"arm_{n}")])
BODY = ladder([(1.08, "hips"), (1.32, "spine"), (1.5, "spine"), (1.78, "chest"), (2.4, "chest")])
SIDES = ((1, "l"), (-1, "r"))


def drape(P, k=0.8, top=1.1, bottom=0.3):
    """Skirts, kurtas, coats: they hang from the hips and go along with the nearer leg."""
    s = np.where(P[:, 0] >= 0, ix("leg_l"), ix("leg_r"))
    w = k * np.clip((top - P[:, 1]) / (top - bottom), 0, 1) ** 0.8 * np.clip(np.abs(P[:, 0]) / 0.26, 0, 1)
    up = P[:, 1] > top + 0.05
    a = np.stack([np.full(len(P), ix("hips")), s, w, 0 * w], 1)
    a[up] = BODY(P[up])
    return a


class Maker:
    """One person's parts. q: 0 for close by, 1 for the game's usual distance, 2 for far off."""

    def __init__(s, m, q=0):
        s.m, s.q = m, q

    def box(s, cx, y, cz, w, h, d, tone, b=0.08, cut=None, bend=None, keep=False, **k):
        """bend: the height of a joint, where the box needs lines to fold along."""
        if s.q == 2 and not keep and max(w, h, d) < 0.17:
            return
        rows = () if bend is None else [bend + v for v in ((-0.14, -0.1, -0.06, -0.02, 0.02, 0.06, 0.1, 0.14), (-0.12, 0, 0.12), (-0.1, 0.1))[s.q]]
        s.m.cbox(cx, y, cz, w, h, d, tone, b=b, n=(3 if b > 0.03 else 1, 1, 0)[s.q], rows=rows, **k)

    def small(s, *a, **k):
        """Buttons, buckles, stitches: only worth having close by."""
        if s.q == 0:
            s.box(*a, **{"cut": 0, "b": 0.012, **k})

    def ring(s, cx, y, cz, w, h, d, t, tone, r=0.09):
        """A band with thickness, open in the middle: cuffs, hems, belts, collars."""
        if s.q == 2:
            return
        with s.m.at(cx, y, cz, rx=-math.pi / 2):
            s.m.slab(rect(-w / 2, -d / 2, w / 2, d / 2), 0, h, tone, holes=[rect(-w / 2 + t, -d / 2 + t, w / 2 - t, d / 2 - t)], b=min(t * 0.45, h * 0.4), r=r, hr=max(r - t, 0.02), n=(3, 1)[s.q], bn=(2, 1)[s.q])

    # ---------- Clothes ----------

    def shoes(s, c, sole=0xf4efe2, high=False, bare=False):
        for x, n in SIDES:
            s.m.bind = only(f"foot_{n}")
            t = Tone(c, "leather" if high else "canvas", 0.5)
            s.box(x * LX, 0.0, 0.1, 0.42, 0.075, 0.64, Tone(sole, "rubber", 0.8), b=0.035)
            if bare:  # sandals: a strap over the foot
                s.box(x * LX, 0.06, 0.09, 0.33, 0.11, 0.54, Tone(bare, "clean", 0.55), b=0.05)
                s.box(x * LX, 0.07, 0.16, 0.37, 0.13, 0.13, t, b=0.03)
                continue
            s.box(x * LX, 0.06, 0.09, 0.39, 0.17, 0.6, t, b=0.075)
            s.box(x * LX, 0.12, -0.03, 0.37, 0.3 if high else 0.17, 0.36, t, b=0.06)
            s.small(x * LX, 0.05, 0.385, 0.3, 0.09, 0.03, Tone(sole, "rubber", 0.7))
            for k in range(3):
                s.small(x * LX, 0.232 - k * 0.012, 0.15 + k * 0.075, 0.2, 0.022, 0.03, Tone(0xffffff, "clean", 0.7))

    def legs(s, c, layer="denim", length=1.0, wide=1.0, skin=None, socks=None, seam=None, hips=True):
        end = ANK - 0.03 + (1 - length) * 0.72
        t = Tone(c, layer, 0.86)
        w, d = 0.41 * wide, 0.43 * wide
        for x, n in SIDES:
            s.m.bind = LEG(n)
            s.box(x * LX, end + 0.02, 0, w, HIP + 0.09 - end - 0.02, d, t, b=0.085, skip="Y", bend=KNEE)
            s.ring(x * LX, end - 0.015, 0, w + 0.035, 0.085, d + 0.035, 0.075, t.but(c=seam or c))
            if length < 0.97:
                s.box(x * LX, 0.1, -0.005, 0.27, end + 0.12 - 0.1, 0.29, Tone(skin, "clean", 0.55), b=0.07, bend=KNEE)
            if socks:
                s.box(x * LX, 0.12, -0.005, 0.3, 0.3, 0.32, Tone(socks, "knit", 0.95), b=0.07)
                s.ring(x * LX, 0.38, -0.005, 0.325, 0.06, 0.345, 0.05, Tone(socks, "knit", 0.95))
        if not hips:
            return
        s.m.bind = only("hips")
        s.box(0, 0.93, 0, 0.92, 0.3, 0.54, t, b=0.1)
        if s.q == 0:
            for x in (-1, 1):  # pockets: a stitched edge, a flap behind
                s.small(x * 0.33, 1.06, 0.268, 0.16, 0.02, 0.02, t.but(c=_dark(c)), b=0.008)
                s.small(x * 0.22, 0.98, -0.275, 0.24, 0.2, 0.025, t.but(c=_dark(c, 0.88)), b=0.01)
            s.small(0, 0.97, 0.27, 0.025, 0.2, 0.015, t.but(c=_dark(c)), b=0.006)

    def belt(s, c=0x4a2f1f, buckle=0xd9b36a):
        s.m.bind = only("hips")
        s.ring(0, 1.135, 0, 0.965, 0.095, 0.6, 0.06, Tone(c, "leather", 0.45), r=0.12)
        s.small(0, 1.13, 0.3, 0.15, 0.105, 0.035, Tone(buckle, "plain", 0.25, 1.0), b=0.015)
        s.small(0, 1.16, 0.315, 0.075, 0.045, 0.03, Tone(_dark(c), "leather", 0.5), b=0.008)

    def top(s, c, layer="canvas", sleeve="long", skin=0xc98d63, hem=1.1, puff=1.0, cuff=None, collar=None, trim=None):
        """The body and its sleeves: each sleeve is a tube with an edge, and the arm comes out of it."""
        t = Tone(c, layer, 0.88)
        edge = t.but(c=cuff or c)
        w, d = 0.96 * puff, 0.58 * puff
        s.m.bind = BODY
        s.box(0, hem, 0, w, 2.19 - hem, d, t, b=0.13, bend=1.42)
        s.ring(0, hem - 0.012, 0, w + 0.03, 0.09, d + 0.03, 0.09, edge, r=0.13)
        for x, n in SIDES:
            s.m.bind = ARM(n)
            end = {"long": WRI + 0.02, "half": ELB + 0.02, "short": ELB + 0.12, "none": 1.96}[sleeve]
            sw, sd = 0.29 * puff, 0.335 * puff
            if sleeve != "none":
                s.box(x * AX, end + 0.015, 0, sw, 2.17 - end - 0.015, sd, t, b=0.08, bend=ELB)
                s.ring(x * AX, end - 0.01, 0, sw + 0.028, 0.075, sd + 0.028, 0.055, edge, r=0.08)
            if sleeve != "long":
                s.box(x * AX, WRI - 0.06, 0, 0.225, end + 0.1 - WRI + 0.06, 0.255, Tone(skin, "clean", 0.55), b=0.065, bend=ELB)
        s.hands(skin)
        s.m.bind = only("chest")
        if collar == "shirt":
            s.shirt_collar(t.but(c=trim or c))
        elif collar == "band":
            s.ring(0, 2.15, 0, 0.42, 0.075, 0.4, 0.05, t.but(c=trim or c), r=0.1)
        elif collar == "hood":
            s.box(0, 2.02, -0.3, 0.64, 0.3, 0.24, t, b=0.1)
            s.ring(0, 2.1, -0.02, 0.62, 0.12, 0.56, 0.11, t, r=0.16)
            for x in (-0.09, 0.09):
                s.m.bind = BODY
                if s.q == 0:
                    s.m.rod(spline([(x, 2.12, 0.27), (x * 1.1, 2.0, 0.315), (x * 1.15, 1.84, 0.31)], 4), 0.014, Tone(0xf7f3e8, "clean", 0.8), seg=7)
        elif collar == "round":
            s.ring(0, 2.145, 0, 0.44, 0.065, 0.42, 0.055, t.but(c=trim or _dark(c, 0.85)), r=0.12)

    def shirt_collar(s, t):
        s.ring(0, 2.14, -0.01, 0.42, 0.1, 0.4, 0.045, t, r=0.1)
        if s.q < 2:
            for x in (-1, 1):
                with s.m.at(x * 0.1, 2.115, 0.215, rz=x * 0.5, rx=-0.2):
                    s.m.slab([(-0.085, -0.06), (0.085, -0.06), (0.07, 0.06), (-0.07, 0.06)], 0, 0.035, t, b=0.012, r=0.02, n=2, bn=1)

    def hands(s, skin):
        for x, n in SIDES:
            s.m.bind = only(f"hand_{n}")
            t = Tone(skin, "clean", 0.55)
            s.box(x * AX, 1.13, 0.005, 0.225, 0.3, 0.27, t, b=0.08)
            s.box(x * (AX - 0.045), 1.25, 0.14, 0.13, 0.15, 0.1, t, b=0.045)  # a thumb, so front and back differ

    def buttons(s, c=0xfaf6ea, n=5, y0=2.0, y1=1.22, z=0.292, placket=None):
        s.m.bind = BODY
        if placket:
            s.small(0, y1 - 0.06, z, 0.13, y0 - y1 + 0.14, 0.02, Tone(placket, "canvas", 0.88), cut=0.06, b=0.008)
        for k in range(n):
            s.small(0, y0 - (y0 - y1) * k / (n - 1), z + 0.012, 0.045, 0.045, 0.025, Tone(c, "clean", 0.35))

    def pocket(s, x, y, c, w=0.24, h=0.24, z=0.292, flap=True, layer="canvas"):
        s.m.bind = BODY
        t = Tone(c, layer, 0.88)
        s.small(x, y, z, w, h, 0.028, t, b=0.012)
        if flap:
            s.small(x, y + h - 0.06, z + 0.012, w + 0.02, 0.08, 0.028, t.but(c=_dark(c, 0.88)), b=0.012)

    def skirt(s, c, layer="canvas", length=0.6, flare=0.12, border=None, k=0.8, pleats=0, top=1.14):
        """A flared block with thickness: straight sides, soft corners, pleats cut into it."""
        y0 = top - length
        y1 = top
        t = Tone(c, layer, 0.88)
        nx, ny = ((56, 8), (24, 4), (10, 2))[s.q]

        def f(u, v, e=0.0):
            a = u * TAU + 0.0001
            z = 1 - v
            hw, hd = 0.47 + flare * z + e, 0.29 + flare * 0.9 * z + e
            # A square with round corners, all the way round.
            ca, sa = np.cos(a), np.sin(a)
            p = 5.0
            r = (np.abs(ca / hw) ** p + np.abs(sa / hd) ** p) ** (-1 / p)
            if pleats:
                r = r * (1 + 0.035 * (0.3 + z) * np.sign(np.sin(a * pleats)) * np.abs(np.sin(a * pleats)) ** 0.4)
            return np.stack([ca * r, y0 + (y1 - y0) * v, -sa * r], -1)

        s.m.bind = lambda P: drape(P, k, top - 0.05, max(y0, 0.15))
        s.m.sheet(f, nx, ny, t, double=0.03 if s.q < 2 else 0)
        if border and s.q < 2:
            h = 0.12 if length > 0.7 else 0.07
            s.m.sheet(lambda u, v: f(u, v * h / length + 0.004, 0.013), nx, 2, Tone(border, "canvas", 0.5), double=0.012)

    # ---------- The head ----------

    def head(s, skin, brow=0x2a1c14, eye=0x1c1a20, beard=None, lashes=False, k=1.0, cheeks=True, glasses=None, moustache=None, old=False):
        m = s.m
        t = Tone(skin, "clean", 0.52)
        m.bind = only("neck")
        s.box(0, 2.1, -0.01, 0.27, 0.2, 0.26, t, b=0.05)
        s.hk = k
        m.bind = only("head")
        with m.at(0, 2.24, 0, k=k):
            s.box(0, 0, 0, 0.68, 0.68, 0.61, t, b=0.17)
            m.bind = only("eyes")  # they blink
            for x in (-1, 1):
                s.box(x * 0.145, 0.285, 0.302, 0.092, 0.135, 0.028, Tone(eye, "clean", 0.18), b=0.013, keep=True)
                s.small(x * 0.145 + 0.018, 0.368, 0.318, 0.026, 0.028, 0.018, Tone(0xffffff, "clean", 0.3), b=0.006)
            m.bind = only("head")
            for x in (-1, 1):
                s.box(x * 0.345, 0.24, -0.01, 0.07, 0.15, 0.13, t.but(c=_dark(skin, 0.94)), b=0.03)
                if s.q < 2:
                    s.small(x * 0.148, 0.475, 0.3, 0.135, 0.032, 0.026, Tone(brow, "clean", 0.8), b=0.01)
                if lashes:
                    s.small(x * 0.205, 0.405, 0.303, 0.05, 0.022, 0.024, Tone(0x17120f, "clean", 0.5), b=0.008)
                if cheeks and not beard:
                    s.small(x * 0.235, 0.205, 0.297, 0.1, 0.06, 0.014, Tone(_blush(skin), "clean", 0.6), b=0.006)
                if old:
                    s.small(x * 0.145, 0.262, 0.301, 0.1, 0.012, 0.012, Tone(_dark(skin, 0.8), "clean", 0.6), b=0.005)
            if s.q < 2 and not (beard and moustache is None and False):
                lip = Tone(0x8c3f34 if beard is None else 0x7a3a30, "clean", 0.5)
                s.box(0, 0.128, 0.3, 0.17, 0.034, 0.026, lip, b=0.01, cut=0)
                for x in (-1, 1):
                    s.box(x * 0.098, 0.146, 0.299, 0.04, 0.034, 0.026, lip, b=0.01)
            if beard:
                b = Tone(beard, "knit", 0.9)
                s.box(0, -0.05, 0.03, 0.72, 0.17, 0.65, b, b=0.075)
                for x in (-1, 1):
                    s.box(x * 0.3, 0.05, 0.07, 0.13, 0.27, 0.53, b, b=0.05)
                if s.q < 2:
                    s.box(0, 0.195, 0.31, 0.3, 0.06, 0.05, b, b=0.022, cut=0)
            elif moustache and s.q < 2:
                for x in (-1, 1):
                    with m.at(x * 0.075, 0.2, 0.315, rz=-x * 0.16):
                        s.box(0, -0.03, 0, 0.16, 0.06, 0.05, Tone(moustache, "knit", 0.9), b=0.022, cut=0)
            if glasses:
                g = Tone(glasses, "clean", 0.3)
                for x in (-1, 1):
                    if s.q == 0:
                        m.slab(rect(x * 0.148 - 0.115, 0.25, x * 0.148 + 0.115, 0.455), 0.335, 0.022, g, holes=[rect(x * 0.148 - 0.09, 0.275, x * 0.148 + 0.09, 0.43)], b=0.007, r=0.045, hr=0.03, n=3, bn=1)
                        s.small(x * 0.33, 0.375, 0.17, 0.02, 0.025, 0.35, g, b=0.006)
                s.small(0, 0.365, 0.345, 0.075, 0.025, 0.02, g, b=0.006)

    def hair(s, style, c):
        """Solid blocks, a little uneven where locks meet, never single strands."""
        m = s.m
        t = Tone(c, "knit", 0.62)
        hi = t.but(c=_light(c))
        rng = np.random.default_rng(len(style) * 7 + c % 97)
        m.bind = only("head")
        with m.at(0, 2.24, 0, k=s.hk):
            def cap(front=0.44, back=0.12, top=0.74):
                s.box(0, front + 0.02, -0.015, 0.745, top - front - 0.02, 0.69, t, b=0.13)
                s.box(0, back, -0.235, 0.745, 0.6 - back, 0.25, t, b=0.09)
                for x in (-1, 1):
                    s.box(x * 0.335, 0.33, -0.05, 0.085, 0.25, 0.4, t, b=0.03)

            def locks(n, y, z, w, h, d, lift=0.03):
                if s.q:
                    s.box(0, y - 0.02, z + lift / 2, w * n * 0.92, h, d, t, b=min(h, d) * 0.35)
                    return
                for i in range(n):
                    x = (i + 0.5) / n - 0.5
                    s.box(x * 0.7, y - rng.random() * 0.05, z + rng.random() * lift, w, h, d, hi if i % 2 else t, b=min(w, h, d) * 0.35, cut=0)

            if style == "short":
                cap(0.5)
                locks(4, 0.52, 0.29, 0.185, 0.17, 0.12)
                locks(3, 0.69, 0.0, 0.24, 0.1, 0.56, 0.05)
            elif style == "side":
                cap(0.5)
                with m.at(0.06, 0.66, 0.24, rz=-0.16):
                    s.box(0, -0.06, 0, 0.66, 0.17, 0.2, hi, b=0.06)
                s.box(-0.27, 0.5, 0.27, 0.16, 0.18, 0.12, t, b=0.045)
            elif style == "crop":
                s.box(0, 0.5, -0.02, 0.72, 0.21, 0.66, t, b=0.12)
                s.box(0, 0.2, -0.22, 0.715, 0.4, 0.22, t, b=0.08)
            elif style == "bun":
                cap(0.5)
                s.box(0, 0.66, -0.26, 0.36, 0.3, 0.32, hi, b=0.12)
                s.ring(0, 0.67, -0.26, 0.33, 0.06, 0.3, 0.06, Tone(0xe8b93a, "clean", 0.4), r=0.12)
                for x in (-1, 1):
                    with m.at(x * 0.17, 0.545, 0.3, rz=-x * 0.25):
                        s.box(0, 0, 0, 0.33, 0.12, 0.09, t, b=0.04)
            elif style == "lowbun":
                cap(0.5)
                s.box(0, 0.06, -0.42, 0.34, 0.3, 0.24, hi, b=0.11)
                for x in (-1, 1):
                    with m.at(x * 0.18, 0.535, 0.3, rz=-x * 0.3):
                        s.box(0, 0, 0, 0.34, 0.12, 0.09, t, b=0.04)
            elif style == "bob":
                cap(0.5, -0.05)
                for x in (-1, 1):
                    s.box(x * 0.35, 0.0, -0.03, 0.13, 0.62, 0.5, t, b=0.055)
                locks(4, 0.5, 0.295, 0.18, 0.15, 0.1, 0.01)
            elif style == "long":
                cap(0.5, -0.1)
                s.box(0, -0.42, -0.31, 0.7, 0.62, 0.18, t, b=0.075)
                for x in (-1, 1):
                    s.box(x * 0.35, -0.14, -0.06, 0.12, 0.72, 0.42, t, b=0.05)
                    with m.at(x * 0.18, 0.55, 0.3, rz=-x * 0.22):
                        s.box(0, 0, 0, 0.34, 0.12, 0.09, hi, b=0.04)
            elif style == "pony":
                cap(0.5)
                locks(4, 0.52, 0.29, 0.18, 0.14, 0.1, 0.01)
                s.box(0, 0.4, -0.42, 0.18, 0.16, 0.14, Tone(0xf2b134, "clean", 0.5), b=0.045)
                with m.at(0, 0.44, -0.5, rx=0.22):
                    s.box(0, -0.52, 0, 0.26, 0.56, 0.22, hi, b=0.1)
            elif style == "plaits":
                cap(0.5)
                locks(4, 0.52, 0.29, 0.18, 0.14, 0.1, 0.01)
                for x in (-1, 1):
                    for i in range(3 if s.q < 2 else 1):
                        s.box(x * (0.41 + 0.02 * (i % 2)), 0.1 - i * 0.17, -0.06, 0.17 - i * 0.02, 0.2, 0.18 - i * 0.02, hi if i % 2 else t, b=0.06, cut=0)
                    s.box(x * 0.41, -0.34, -0.06, 0.15, 0.07, 0.15, Tone(0xd8432f, "clean", 0.5), b=0.028, cut=0)
            elif style in ("curly", "afro"):
                big = style == "afro"
                cap(0.5, 0.05 if big else 0.12)
                g = (5, 3, 1)[s.q]
                e = 0.9 / g * (1.25 if big else 1.05)
                for i in range(g):
                    for j in range(g):
                        for side in range(4):
                            u, v = (i + 0.5) / g - 0.5, (j + 0.5) / g - 0.5
                            if side == 0:
                                p = (u * 0.72, 0.72 + (0.07 if big else 0.02) - 0.16 * (u * u + v * v), v * 0.66)
                            elif side == 1:
                                p = (u * 0.72, 0.42 + v * 0.55 if v > -0.6 else 0, -0.36 - (0.07 if big else 0.01))
                            else:
                                if v > 0.18 and u < 0.1:
                                    continue
                                p = ((0.37 + (0.07 if big else 0.01)) * (1 if side == 2 else -1), 0.5 + u * 0.46, v * 0.62 - 0.05)
                            z = e * (0.85 + rng.random() * 0.35)
                            s.box(p[0] + rng.normal() * 0.01, p[1] - z / 2, p[2], z, z, z, hi if rng.random() > 0.6 else t, b=z * 0.34, cut=0)
                locks(5, 0.53, 0.29, 0.17, 0.17, 0.14)
            elif style == "elder":
                s.box(0, 0.16, -0.24, 0.73, 0.36, 0.22, t, b=0.08)
                for x in (-1, 1):
                    s.box(x * 0.345, 0.24, -0.09, 0.09, 0.24, 0.34, t, b=0.035)
            elif style == "turban":
                u = Tone(c, "canvas", 0.85)
                v = u.but(c=_light(c, 1.12))
                s.box(0, 0.5, -0.02, 0.8, 0.36, 0.76, u, b=0.16)
                s.box(0, 0.3, -0.2, 0.76, 0.34, 0.36, u, b=0.12)
                if s.q < 2:
                    for i in range(4):
                        for x in (-1, 1):
                            with m.at(x * 0.2, 0.56 + i * 0.075, 0.345 - i * 0.022, rz=-x * 0.42, rx=-0.1):
                                s.box(0, -0.045, 0, 0.5 - i * 0.06, 0.095, 0.1, v if (i + (x > 0)) % 2 else u, b=0.038, cut=0)
                    s.box(0, 0.83, -0.03, 0.34, 0.09, 0.32, v, b=0.04)
            elif style == "scarf":
                u = Tone(c, "canvas", 0.88)
                s.box(0, 0.47, -0.02, 0.79, 0.32, 0.72, u, b=0.16)
                s.box(0, -0.06, -0.2, 0.79, 0.74, 0.36, u, b=0.13)
                for x in (-1, 1):
                    s.box(x * 0.345, -0.05, 0.06, 0.11, 0.74, 0.5, u, b=0.05)
                s.box(0, -0.09, 0.08, 0.76, 0.17, 0.54, u, b=0.075)
                m.bind = only("chest")
                s.box(0, -0.2, 0.0, 0.84, 0.2, 0.7, u, b=0.09)
                with m.at(0.1, -0.2, 0.33, rz=0.22):
                    s.box(0, -0.3, 0, 0.3, 0.38, 0.06, u.but(c=_light(c, 1.1)), b=0.028)
            elif style == "topi":
                s.box(0, 0.16, -0.24, 0.73, 0.36, 0.22, Tone(0xe9e6e0, "knit", 0.7), b=0.08)
                with m.at(0, 0.52, -0.01, rx=-0.08):
                    s.box(0, 0, 0, 0.7, 0.28, 0.68, t.but(layer="canvas", r=0.9), b=0.09)
                    s.small(0, 0.02, 0.0, 0.725, 0.06, 0.705, t.but(c=_dark(c, 0.9), layer="canvas"), b=0.022)
            elif style == "cap":
                s.box(0, 0.16, -0.22, 0.72, 0.38, 0.24, Tone(0x3a2517, "knit", 0.7), b=0.08)
                u = Tone(c, "canvas", 0.8)
                s.box(0, 0.5, -0.01, 0.77, 0.28, 0.7, u, b=0.13)
                with m.at(0, 0.52, 0.3, rx=0.1):
                    s.box(0, 0, 0.14, 0.6, 0.05, 0.36, u.but(c=_dark(c, 0.8)), b=0.022)
                s.small(0, 0.77, -0.01, 0.09, 0.035, 0.09, u, b=0.015)
                s.small(0, 0.56, 0.345, 0.2, 0.13, 0.02, Tone(0xffffff, "clean", 0.6), b=0.008)
            elif style == "helmet":
                s.box(0, 0.16, -0.22, 0.72, 0.34, 0.24, Tone(0x20160f, "knit", 0.7), b=0.08)
                u = Tone(c, "clean", 0.3)
                s.box(0, 0.5, 0.0, 0.82, 0.3, 0.76, u, b=0.15)
                s.box(0, 0.49, 0.02, 0.9, 0.05, 0.88, u, b=0.022)
                for x in (-0.18, 0, 0.18):
                    s.box(x, 0.72, 0.0, 0.07, 0.1, 0.62, u, b=0.03, cut=0)
            elif style == "sunhat":
                s.box(0, -0.2, -0.27, 0.72, 0.78, 0.2, Tone(0x5a3420, "knit", 0.65), b=0.08)
                for x in (-1, 1):
                    s.box(x * 0.35, -0.06, -0.06, 0.1, 0.6, 0.4, Tone(0x5a3420, "knit", 0.65), b=0.04)
                u = Tone(c, "weave", 0.85)
                s.box(0, 0.5, 0.0, 0.76, 0.32, 0.72, u, b=0.14)
                s.box(0, 0.5, 0.0, 1.16, 0.055, 1.12, u, b=0.025)
                s.ring(0, 0.545, 0.0, 0.8, 0.09, 0.76, 0.03, Tone(0xd8432f, "canvas", 0.8), r=0.14)

    # ---------- Things they carry ----------

    def strap(s, c, side=1):
        """Across the chest, over one shoulder and down the back."""
        s.m.bind = BODY
        if s.q == 2:
            return
        sec, sn = kit.rounded(rect(-0.02, -0.045, 0.02, 0.045), 0.012, 2)
        x = side
        p = [(-x * 0.3, 2.2, 0.0), (-x * 0.27, 2.19, 0.24), (-x * 0.1, 1.9, 0.318), (x * 0.2, 1.45, 0.318), (x * 0.46, 1.12, 0.28), (x * 0.51, 1.04, 0.0), (x * 0.46, 1.12, -0.28), (x * 0.2, 1.45, -0.318), (-x * 0.1, 1.9, -0.318), (-x * 0.27, 2.19, -0.24)]
        s.m.sweep(spline(p, 3 if s.q == 0 else 1, closed=True), sec, Tone(c, "leather", 0.5), sn=sn, closed=True, up=(x * 1.0, 1.0, 0))

    def satchel(s, c=0x9a5c32, side=1):
        s.strap(c, side)
        s.m.bind = only("hips")
        t = Tone(c, "leather", 0.45)
        with s.m.at(side * 0.565, 0.76, 0.0, ry=side * math.pi / 2):
            s.box(0, 0, 0, 0.44, 0.36, 0.13, t, b=0.045)
            s.box(0, 0.14, 0.055, 0.46, 0.24, 0.05, t.but(c=_dark(c, 0.85)), b=0.02)
            s.small(0, 0.13, 0.09, 0.07, 0.09, 0.03, Tone(0xd9b36a, "plain", 0.25, 1.0))

    def backpack(s, c, c2):
        s.m.bind = BODY
        t = Tone(c, "canvas", 0.8)
        s.box(0, 1.3, -0.43, 0.66, 0.78, 0.3, t, b=0.1)
        s.box(0, 1.34, -0.6, 0.5, 0.36, 0.13, t.but(c=c2), b=0.05)
        s.box(0, 1.92, -0.44, 0.6, 0.12, 0.33, t.but(c=c2), b=0.05)
        for x in (-1, 1):
            s.box(x * 0.29, 1.34, 0.295, 0.11, 0.82, 0.045, t.but(c=c2), b=0.018)
            s.box(x * 0.29, 2.15, 0.0, 0.11, 0.05, 0.6, t.but(c=c2), b=0.02)
            s.small(x * 0.29, 1.62, 0.32, 0.075, 0.07, 0.03, Tone(0xe9eef2, "plain", 0.3, 0.8))

    def tote(s, c, side=-1):
        s.m.bind = only("hand_l" if side > 0 else "hand_r")
        t = Tone(c, "canvas", 0.85)
        x = side * AX
        s.box(x, 0.62, 0.02, 0.15, 0.4, 0.46, t, b=0.03)
        if s.q < 2:
            for z in (-0.045, 0.045):
                s.m.rod(spline([(x + z, 1.0, -0.13), (x + z, 1.16, -0.07), (x + z, 1.2, 0.02), (x + z, 1.16, 0.11), (x + z, 1.0, 0.17)], 3), 0.018, t.but(c=_dark(c, 0.8)), seg=6)
            s.small(x + side * 0.075, 0.72, 0.02, 0.02, 0.2, 0.24, t.but(c=_light(c, 1.3)))

    def stick(s, side=-1):
        s.m.bind = only("hand_r" if side < 0 else "hand_l")
        s.box(side * AX, 0.02, 0.16, 0.055, 1.22, 0.055, Tone(0x7a4a2c, "wood", 0.5), b=0.018)
        s.box(side * AX, 1.2, 0.12, 0.07, 0.07, 0.24, Tone(0x5c3620, "wood", 0.45), b=0.028)

    def apron(s, c):
        s.m.bind = lambda P: drape(P, 0.7, 1.06, 0.5)
        t = Tone(c, "canvas", 0.86)
        s.box(0, 0.62, 0.315, 0.74, 0.62, 0.035, t, b=0.014)
        s.m.bind = BODY
        s.box(0, 1.2, 0.312, 0.56, 0.62, 0.035, t, b=0.014)
        s.ring(0, 1.16, 0, 1.0, 0.07, 0.64, 0.025, t.but(c=_dark(c, 0.85)), r=0.13)
        s.pocket(0, 1.26, _dark(c, 0.88), 0.36, 0.2, z=0.335, flap=False)
        for x in (-1, 1):
            s.box(x * 0.2, 1.8, 0.31, 0.055, 0.4, 0.035, t, b=0.014)


def _mix(c, k):
    r = [(c >> 16) & 255, (c >> 8) & 255, c & 255]
    r = [int(max(0, min(255, f(v)))) for f, v in zip(k, r)]
    return (r[0] << 16) | (r[1] << 8) | r[2]


def _dark(c, k=0.72):
    return _mix(c, [lambda v: v * k] * 3)


def _light(c, k=1.22):
    return _mix(c, [lambda v: v * k + 6] * 3)


def _blush(c):
    return _mix(c, [lambda v: v * 1.0 + 5, lambda v: v * 0.89, lambda v: v * 0.89])


SKIN = dict(a=0xf0c39c, b=0xdfa97c, c=0xc68a5e, d=0xa86b45, e=0x87563a, f=0x643f2b)


# ---------- The eighteen ----------

def plaid(p):
    s = SKIN["b"]
    p.shoes(0x6d4228, 0x3a2a20, high=True)
    p.legs(0x35548c)
    p.belt()
    p.top(0xc9402f, "plaid", "long", s, hem=1.17, collar="shirt")
    p.buttons()
    p.pocket(0.24, 1.66, 0xb8382a)
    p.head(s, moustache=0x3a2517)
    p.hair("side", 0x3a2517)


def saree(p):
    s = SKIN["c"]
    c, gold = 0x12857e, 0xe3ac3a
    p.shoes(0xb98a3a, 0x8a5a34, bare=s)
    p.top(0xb8336a, "canvas", "short", s, hem=1.2, collar="round", trim=gold)
    p.skirt(c, length=1.02, flare=0.1, border=gold, k=0.62, top=1.2)
    p.m.bind = BODY
    # The pallu: over the left shoulder, down the back.
    t = Tone(c, "canvas", 0.8)
    e = Tone(gold, "canvas", 0.45)
    if p.q < 2:
        for w, off, tone, up in ((0.44, 0.0, t, 0.0), (0.055, 0.225, e, 0.008), (0.055, -0.225, e, 0.008)):
            sec, sn = kit.rounded(rect(-w / 2, -0.02, w / 2, 0.02 + up), 0.012, 2)
            q = [(-0.43, 1.13 + off * 0.3, 0.3), (-0.28, 1.21 + off * 0.4, 0.325), (0.04, 1.56 + off * 0.5, 0.33), (0.26 + off * 0.2, 1.98 + off * 0.25, 0.32), (0.3 + off * 0.4, 2.2, 0.16), (0.31 + off * 0.5, 2.22, -0.12), (0.3 + off * 0.6, 2.05, -0.33), (0.28 + off * 0.7, 1.5, -0.35), (0.26 + off * 0.7, 1.0, -0.4)]
            p.m.sweep(spline(q, 4 if p.q == 0 else 2), sec, tone, sn=sn, up=(-0.6, 0.6, 1.0))
    else:
        p.box(0.24, 1.2, 0, 0.42, 1.0, 0.66, t, b=0.05)
    p.head(s, lashes=True)
    p.hair("lowbun", 0x1c1310)
    p.m.bind = only("head")
    p.small(0, 2.24 + 0.5, 0.3, 0.05, 0.05, 0.02, Tone(0xb3202a, "clean", 0.4), b=0.012)
    for x in (-1, 1):
        p.small(x * 0.36, 2.24 + 0.17, 0.0, 0.05, 0.08, 0.06, Tone(gold, "plain", 0.22, 1.0), b=0.016)


def kurta(p):
    s = SKIN["d"]
    c = 0xf3ead6
    p.shoes(0x7a4a2c, 0x5a3420)
    p.legs(0xfaf6ea, "canvas", wide=0.92, hips=False)
    p.skirt(c, length=0.56, flare=0.05, k=0.86, top=1.18)
    p.top(c, "canvas", "long", s, hem=1.12, collar="band", trim=0xe0d2b0)
    p.buttons(0xb98a3a, 4, 2.02, 1.62, placket=0xe6d9bc)
    p.pocket(0.26, 1.62, 0xeadfc6, flap=False)
    p.head(s, beard=0x241812, glasses=None)
    p.hair("short", 0x241812)


def kameez(p):
    s = SKIN["c"]
    c, d = 0xe8508a, 0xf6c23c
    p.shoes(0xd9a441, 0x8a5a34, bare=s)
    p.legs(d, "canvas", wide=1.0, hips=False)
    p.skirt(c, "dots", length=0.6, flare=0.12, border=d, k=0.84, top=1.2)
    p.top(c, "dots", "half", s, hem=1.14, collar="round", trim=d)
    p.m.bind = BODY
    t = Tone(d, "canvas", 0.75)
    if p.q < 2:  # the dupatta: a loop over the chest, both ends down the back
        sec, sn = kit.rounded(rect(-0.075, -0.018, 0.075, 0.018), 0.01, 2)
        half = [(0.0, 1.78, 0.322), (0.17, 1.86, 0.322), (0.29, 2.06, 0.31), (0.33, 2.2, 0.17), (0.34, 2.215, -0.08), (0.33, 2.08, -0.32), (0.31, 1.6, -0.335), (0.31, 1.0, -0.42)]
        q = [(-x, y, z) for x, y, z in half[:0:-1]] + half
        p.m.sweep(spline(q, 4 if p.q == 0 else 2), sec, t, sn=sn, up=(0, 0.3, -1.0))
    p.head(s, lashes=True)
    p.hair("long", 0x1a110d)


def sikh(p):
    s = SKIN["b"]
    p.shoes(0x2c2018, 0x1c1612)
    p.legs(0x3b4152, "canvas")
    p.belt(0x2c2018)
    p.top(0x9cc7e6, "stripe", "half", s, hem=1.17, collar="shirt", trim=0xf4f6f8)
    p.buttons()
    p.pocket(0.24, 1.66, 0x8ab6d6)
    p.head(s, beard=0x2b1d15)
    p.hair("turban", 0xef7d2c)
    p.m.bind = only("fore_r")
    p.ring(-AX, 1.46, 0, 0.27, 0.05, 0.3, 0.03, Tone(0xdfe3e8, "plain", 0.15, 1.0), r=0.08)


def hoodie(p):
    s = SKIN["e"]
    p.shoes(0xf4efe2, 0xffffff)
    p.legs(0x3b3f4c, "canvas", wide=1.04)
    p.top(0x2fa184, "canvas", "long", s, hem=1.06, puff=1.07, collar="hood", cuff=0x288a72)
    p.m.bind = BODY
    p.box(0, 1.18, 0.315, 0.56, 0.28, 0.05, Tone(0x288a72, "canvas", 0.88), b=0.022)
    p.head(s)
    p.hair("curly", 0x1d1410)
    p.backpack(0x2b3a67, 0xf2a62e)


def schoolboy(p):
    s = SKIN["c"]
    p.shoes(0x1d1a1c, 0x141214)
    p.legs(0x27365e, "canvas", length=0.62, wide=1.04, skin=s, socks=0xf4f1ea)
    p.belt(0x27365e, 0xdfe3e8)
    p.top(0xf8f7f2, "canvas", "short", s, hem=1.16, collar="shirt")
    p.buttons(0xdedad0)
    p.m.bind = BODY
    p.box(0, 1.98, 0.318, 0.11, 0.1, 0.05, Tone(0xb3202a, "stripe", 0.7), b=0.02)
    p.box(0, 1.46, 0.312, 0.13, 0.54, 0.035, Tone(0xb3202a, "stripe", 0.7), b=0.014)
    p.head(s, k=1.16)
    p.hair("short", 0x18100c)
    p.backpack(0xd8432f, 0x2358b8)


def schoolgirl(p):
    s = SKIN["d"]
    c = 0x27365e
    p.shoes(0x1d1a1c, 0x141214)
    p.legs(0xf4f1ea, "canvas", length=0.3, wide=0.8, skin=s, socks=0xf4f1ea, hips=False)
    p.top(0xf8f7f2, "canvas", "short", s, hem=1.2, collar="shirt")
    p.skirt(c, length=0.6, flare=0.16, pleats=9, k=0.8, top=1.24)
    p.m.bind = BODY
    p.box(0, 1.22, 0, 0.99, 0.5, 0.61, Tone(c, "canvas", 0.88), b=0.1)
    for x in (-1, 1):
        p.box(x * 0.27, 1.6, 0.0, 0.13, 0.62, 0.645, Tone(c, "canvas", 0.88), b=0.03)
    p.head(s, k=1.16, lashes=True)
    p.hair("plaits", 0x17100d)


def hijab(p):
    s = SKIN["b"]
    c = 0x3a4f86
    p.shoes(0xe3d6bd, 0xffffff)
    p.legs(0x2a3350, "canvas", wide=0.95, hips=False)
    p.top(c, "canvas", "long", s, hem=1.12, collar=None)
    p.skirt(c, length=0.86, flare=0.13, k=0.75, top=1.2)
    p.buttons(0xd9b36a, 4, 1.7, 1.24)
    p.head(s, lashes=True)
    p.hair("scarf", 0x6fbecb)
    p.tote(0xe9b949)


def elder(p):
    s = SKIN["d"]
    p.shoes(0x7a4a2c, 0x5a3420, bare=s)
    p.legs(0xf6f1e4, "canvas", length=0.94, wide=1.08, skin=s, hips=False)
    p.skirt(0xc9a86a, length=0.5, flare=0.06, k=0.85, top=1.18)
    p.top(0xc9a86a, "canvas", "long", s, hem=1.12, collar="band")
    p.m.bind = BODY
    t = Tone(0x5b3b2a, "canvas", 0.85)  # a waistcoat over the kurta
    for x in (-1, 1):
        p.box(x * 0.275, 1.2, 0.0, 0.46, 0.96, 0.65, t, b=0.1)
    p.buttons(0xd9b36a, 4, 1.92, 1.34, z=0.31)
    p.head(s, moustache=0xe9e6e0, brow=0xe9e6e0, glasses=0x5a4630, old=True)
    p.hair("topi", 0xf7f4ec)
    p.stick()


def baker(p):
    s = SKIN["b"]
    p.shoes(0x2c2c32, 0x18181c)
    p.legs(0x4a4f5c, "canvas")
    p.top(0xfaf6ea, "canvas", "half", s, hem=1.12, collar="shirt")
    p.apron(0x2468e0)
    p.head(s, moustache=0x6b6660)
    p.hair("cap", 0xfaf6ea)


def builder(p):
    s = SKIN["e"]
    p.shoes(0xb98648, 0x3a2a20, high=True)
    p.legs(0x4b5a78)
    p.top(0x5a6270, "canvas", "long", s, hem=1.12, collar="round")
    p.m.bind = BODY
    v = Tone(0xf28a1e, "canvas", 0.7)
    for x in (-1, 1):
        p.box(x * 0.265, 1.14, 0.0, 0.47, 1.05, 0.66, v, b=0.1)
        for y in (1.36, 1.6):
            p.box(x * 0.265, y, 0.0, 0.485, 0.085, 0.675, Tone(0xe6edf0, "clean", 0.25, 0.3), b=0.03)
    p.head(s, beard=None, moustache=0x1a110d)
    p.hair("helmet", 0xf7c531)


def office(p):
    s = SKIN["a"]
    c = 0x33415f
    p.shoes(0x2a2430, 0x1c181f)
    p.legs(c, "canvas", wide=0.94)
    p.top(c, "canvas", "long", s, hem=1.04, cuff=0x2b3752)
    p.m.bind = BODY
    p.box(0, 1.5, 0.28, 0.24, 0.66, 0.04, Tone(0xfaf6ea, "canvas", 0.85), b=0.016)
    for x in (-1, 1):  # lapels
        with p.m.at(x * 0.15, 1.8, 0.3, rz=x * 0.24):
            p.box(0, -0.26, 0, 0.13, 0.56, 0.04, Tone(0x2b3752, "canvas", 0.8), b=0.016)
    p.buttons(0xd9b36a, 2, 1.42, 1.26)
    p.pocket(-0.29, 1.16, 0x2b3752, 0.26, 0.07, flap=False)
    p.pocket(0.29, 1.16, 0x2b3752, 0.26, 0.07, flap=False)
    p.head(s, lashes=True, glasses=0x22252c)
    p.hair("bob", 0x4a2a1a)
    p.satchel(0x8a4b2a)


def sundress(p):
    s = SKIN["e"]
    c = 0xf6cf45
    p.shoes(0xf4efe2, 0xffffff)
    p.legs(0xffffff, "canvas", length=0.2, wide=0.7, skin=s, hips=False)
    p.top(c, "dots", "none", s, hem=1.14, collar="round", trim=0xffffff)
    p.skirt(c, "dots", length=0.66, flare=0.2, border=0xffffff, k=0.72, pleats=7, top=1.2)
    p.ring_belt(0xd8432f)
    p.head(s, lashes=True)
    p.hair("sunhat", 0xe6c98a)


def runner(p):
    s = SKIN["f"]
    p.shoes(0x2f7fe6, 0xffffff)
    p.legs(0x23304e, "canvas", length=0.6, wide=1.06, skin=s, socks=0xffffff, seam=0xf4f6f8)
    p.top(0xf0603e, "canvas", "short", s, hem=1.1, collar="round", trim=0xffffff, cuff=0xffffff)
    p.m.bind = BODY
    p.small(0, 1.5, 0.29, 0.3, 0.3, 0.014, Tone(0xffffff, "clean", 0.7), b=0.006)
    p.small(0, 1.56, 0.3, 0.08, 0.18, 0.014, Tone(0x23304e, "clean", 0.7), b=0.006)
    p.head(s)
    p.hair("crop", 0x120c09)


def denim(p):
    s = SKIN["f"]
    p.shoes(0xd8432f, 0xffffff, high=True)
    p.legs(0x1f1f27, "canvas", length=0.3, wide=0.86, skin=s, hips=False)
    p.skirt(0xf2b134, "canvas", length=0.55, flare=0.13, k=0.8, top=1.2)
    p.top(0xffffff, "stripe", "long", s, hem=1.18, collar="round")
    p.m.bind = BODY
    j = 0x3f6fb0
    for x, n in SIDES:
        p.m.bind = BODY
        p.box(x * 0.3, 1.24, 0.0, 0.42, 0.97, 0.66, Tone(j, "denim", 0.85), b=0.11)
        p.box(x * 0.13, 1.5, 0.335, 0.09, 0.62, 0.035, Tone(_light(j, 1.1), "denim", 0.85), b=0.014)
        p.pocket(x * 0.33, 1.66, _dark(j, 0.85), 0.22, 0.2, z=0.325, layer="denim")
        p.m.bind = ARM(n)
        p.box(x * AX, 1.5, 0, 0.325, 0.68, 0.37, Tone(j, "denim", 0.85), b=0.09, bend=ELB)
        p.ring(x * AX, 1.47, 0, 0.35, 0.09, 0.395, 0.06, Tone(_light(j, 1.2), "denim", 0.85), r=0.09)
    p.head(s, lashes=True)
    p.hair("afro", 0x1a110d)


def granny(p):
    s = SKIN["c"]
    c, e = 0x7d57b8, 0xf0d9a0
    p.shoes(0x8a5a34, 0x5a3420, bare=s)
    p.skirt(c, length=1.02, flare=0.1, border=e, k=0.62, top=1.2)
    p.top(0xd9d4e6, "knit", "long", s, hem=1.12, collar="round", trim=0xb9b0d0)
    p.buttons(0x7d57b8, 5, 1.98, 1.24)
    p.m.bind = BODY
    if p.q < 2:
        sec, sn = kit.rounded(rect(-0.17, -0.02, 0.17, 0.02), 0.012, 2)
        for x in (-1, 1):  # a shawl over both shoulders
            p.m.sweep(spline([(x * 0.3, 1.36, 0.34), (x * 0.31, 1.9, 0.335), (x * 0.32, 2.2, 0.2), (x * 0.3, 2.23, -0.1), (x * 0.2, 2.05, -0.33), (x * 0.17, 1.5, -0.345)], 4 if p.q == 0 else 2), sec, Tone(c, "canvas", 0.8), sn=sn, up=(0, 0.6, 1.0))
    p.head(s, brow=0xd8d4d0, glasses=0x8a5a34, old=True)
    p.hair("lowbun", 0xd6d3d0)


def tee(p):
    s = SKIN["a"]
    p.shoes(0x3aa88f, 0xffffff)
    p.legs(0xc9a56e, "canvas", length=0.62, wide=1.08, skin=s, socks=0xf6efe0)
    p.top(0x4a9a3e, "stripe", "short", s, hem=1.08, collar="round")
    p.head(s, k=1.14, brow=0x8a4b1e)
    p.hair("cap", 0x2468e0)


def ring_belt(s, c):
    s.m.bind = only("hips")
    s.ring(0, 1.15, 0, 1.02, 0.09, 0.66, 0.05, Tone(c, "leather", 0.45), r=0.13)


Maker.ring_belt = ring_belt

# Each with how tall they stand (1 is a grown-up of the usual height).
LOOKS = [
    (plaid, 1.0), (saree, 0.95), (kurta, 1.03), (kameez, 0.92), (sikh, 1.04), (hoodie, 0.98), (schoolboy, 0.7), (schoolgirl, 0.68), (hijab, 0.94),
    (elder, 0.95), (baker, 1.0), (builder, 1.03), (office, 0.96), (sundress, 0.93), (runner, 1.02), (denim, 0.97), (granny, 0.9), (tee, 0.74),
]


def export(out, draft, which=None, file="folk", looks=LOOKS):
    import json

    import bpy

    for q in (0, 1, 2):
        kit.fresh()
        obs = []
        for i, (fn, _) in enumerate(looks):
            if which and fn.__name__ not in which:
                continue
            m = Model(i + 1)
            m.bones = BONES
            m.pivots["body"] = np.array([i * 6.0, 0, 0])  # each stands well apart while the shade is baked
            fn(Maker(_Shift(m, i * 6.0), q))
            ob = m.objects(f"{fn.__name__}")["body"]
            obs.append(ob)
        bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
        kit.shade_corners(obs, 24 if draft else (128, 96, 96)[q])
        kit.save(obs, f"{out}/{file}{q}.glb")
    json.dump({"looks": [[f.__name__, h] for f, h in looks if not which or f.__name__ in which], "bones": [[k, list(v)] for k, v in BONES.items()]}, open(f"{out}/{file}.json", "w"))


class _Shift:
    """Everybody is drawn at the middle and set down in a row; bones are worked out before they move."""

    def __init__(s, m, x):
        object.__setattr__(s, "_m", m)
        object.__setattr__(s, "_x", x)
        add = m.add

        def shifted(P, N, UV, F, tone, C=None, Mt=None):
            add(P, N, UV, F, tone, C, Mt)
            m.nodes[m.node][-1]["P"] = m.nodes[m.node][-1]["P"] + np.array([x, 0, 0])

        m.add = shifted

    def __getattr__(s, k):
        return getattr(s._m, k)

    def __setattr__(s, k, v):
        setattr(s._m, k, v)
