"""
Phase 38: walls with real depth, for every place. A wall is a thick sheet with openings cut through it; each opening is
filled with something that has a front and a back: a window behind its frame, a shop you can look into, a screen you can
look through. Everything is drawn at three sizes (arch.py): 0 close, 1 usual (the same openings, plainer), 2 far (painted).

    storey(s, w, d, y0, y1, tone, {"f": [win(-2, 4, 1, 2), shop(2, 0.1, 3, 2.8, seed=3)], "r": [...]}, cz=0.3)

Walls carry where rain runs and where edges wear (kit.py's third and fourth numbers): lux.ts, AGED, does the ageing.
"""
import math

import numpy as np

from places import *  # noqa: F401,F403
from places import PSTUCCO, ROPE, TAU, Tone, n_, rect, rope

TEAK = Tone(0x6b3d24, "planks", 0.65)
DARKWOOD = Tone(0x4a2c1c, "planks", 0.7)
LIME = Tone(0xf3e6cd, "concrete", 0.85)
TERRA = Tone(0xb9603c, "slate", 0.8)
CLAY = Tone(0xb5623a, "concrete", 0.8)
FLOOR = Tone(0xb98a68, "cobble", 0.92)
SOOT = Tone(0x33251d, "planks", 0.9)
IRONB = Tone(0x2c2a2b, "clean", 0.5, 0.3)
LAMPG = Tone(0xffc56e, "clean", 0.3, g=1.0)
STICKW = Tone(0x6e4a2c, "wood", 0.75)
HEAPS = [0xd9482f, 0xf0b42e, 0xc8672c, 0x8a5a2c, 0x6f9a3c, 0xa82f2f, 0xe8d0a0, 0xf28a1e]
DYES = [0xd8346f, 0xe8842a, 0x1f9a8c, 0x73309a, 0xe6bb34, 0x2f66c0, 0xb8322a, 0xf0e2c4]


def seg(s, a=16, b=8, c=5):
    return (a, b, c)[s.q]


# ---------- Openings ----------

def shape(x, y, w, h, kind="rect", q=0):
    """The line round an opening, anticlockwise from its lower left corner."""
    r = w / 2
    if kind == "rect":
        return [(x - r, y), (x + r, y), (x + r, y + h), (x - r, y + h)]
    tall = {"round": 1.0, "low": 0.45, "point": 1.25, "foil": 1.2}[kind] * r
    sp = y + h - tall
    k = (6, 3, 3)[q]
    t = np.linspace(0, 1, k + 1)
    a = t * math.pi / 2
    if kind in ("round", "low"):
        px, py = r * np.cos(a), tall * np.sin(a)
    else:
        px, py = r * np.cos(a) ** 0.9, tall * (0.8 * np.sin(a) + 0.2 * t ** 3)
    if kind == "foil" and q < 2:  # small scoops along the arch
        n = 3 if w > 0.9 else 2
        k = n * (3 if q == 0 else 2)
        t = np.linspace(0, 1, k + 1)
        a = t * math.pi / 2
        b = 0.88 + 0.12 * np.abs(np.sin(t * n * math.pi)) ** 0.7
        b[0], b[-1] = 1.0, 1.0
        px, py = r * np.cos(a) ** 0.9 * b, tall * (0.8 * np.sin(a) + 0.2 * t ** 3) * b
    px[-1] = 0.0
    arc = [(x + p, sp + v) for p, v in zip(px, py)]
    return [(x - r, y), (x + r, y), *arc, *[(2 * x - p, v) for p, v in arc[::-1][1:]]]


def win(x, y, w, h, kind="rect", **k):
    return dict(x=x, y=y, w=w, h=h, kind=kind, what="win", **k)


def shop(x, y, w, h, kind="rect", **k):
    return dict(x=x, y=y, w=w, h=h, kind=kind, what="shop", **k)


def door(x, y, w, h, kind="rect", **k):
    return dict(x=x, y=y, w=w, h=h, kind=kind, what="door", **k)


def gap(x, y, w, h, kind="rect", **k):
    """Nothing in it: you see through."""
    return dict(x=x, y=y, w=w, h=h, kind=kind, what="gap", **k)


def off(s):
    """How far aside this model is built from the others (folk.py _Shift)."""
    return getattr(s.m, "_x", 0.0)


def aged(s, ops, y0, y1, worn=True):
    """Marks the wall just made: rain below sills and ledges, bare edges."""
    p = s.m.nodes[s.m.node][-1]
    A = np.linalg.inv(s.m.M[-1])
    P = (p["P"] - (off(s), 0, 0)) @ A[:3, :3].T + A[:3, 3]
    N = p["N"] @ A[:3, :3].T
    M = p["M"].copy()
    run = np.clip(1 - (y1 - P[:, 1]) / 1.3, 0, 1) * 0.7
    for o in ops:
        if o["what"] in ("win", "vent") and o.get("sill", True):
            dx = np.clip(1 - (np.abs(P[:, 0] - o["x"]) - o["w"] / 2) / 0.35, 0, 1)
            dy = o["y"] - P[:, 1]
            run = np.maximum(run, dx * np.where(dy > -0.05, np.clip(1 - dy / 1.9, 0, 1), 0))
    M[:, 2] = np.clip(run, 0, 1) * 0.49
    if worn:
        M[:, 3] = np.where((N[:, 2] < 0.97) & (N[:, 2] > 0.05), 0.012, 0.0)
    p["M"] = M


def wall(s, W, y0, y1, ops=(), tone=PSTUCCO, deep=0.38, x=0.0, trim=LIME, soft=True):
    """A thick wall along x, its outside at z 0, with its openings and what is in them."""
    if s.q == 2:
        s.quad((x - W / 2, y0, 0), (x + W / 2, y0, 0), (x + W / 2, y1, 0), (x - W / 2, y1, 0), tone)
        for o in ops:
            if o["what"] in ("win", "shop"):
                s.pane(o["x"], o["y"], o["w"] * 0.94, o["h"] * (1 if o["kind"] == "rect" else 0.9), 0.03, "shop" if o["what"] == "shop" else "room")
            elif o["what"] != "none":
                s.box(o["x"] - o["w"] / 2, o["y"], 0, o["w"], o["h"] * 0.92, 0.04, o.get("tone", DARKWOOD) if o["what"] == "door" else SOOT, n=0, skip="z")
            if o.get("cloth") is not None:
                s.awning(o["w"] + 0.5, o["y"] + o["h"] + 0.3, 1.35, o["cloth"], drop=0.6, x=o["x"], z=0.05)
        return
    holes = [shape(o["x"], o["y"], o["w"], o["h"], o["kind"], s.q) for o in ops]
    s.m.slab(rect(x - W / 2, y0, x + W / 2, y1), -deep, deep, tone, holes=holes, b=0.045 if s.q == 0 and s.fine and soft else 0.0, r=0.0, n=1, bn=1, back=False, cut=1.5 if s.q == 0 else 0)
    aged(s, ops, y0, y1)
    for o, line in zip(ops, holes):
        {"win": window, "shop": stall_in, "door": leaf, "gap": lambda *_: None}[o["what"]](s, o, line, deep)
        if o.get("band", o["what"] == "win"):
            band_round(s, o, line, o.get("trim") or trim)


def band_round(s, o, line, tone, t=0.13, out=0.07):
    """A raised frame of plaster or stone round an opening."""
    if s.q == 2:
        return
    x, y, w, h = o["x"], o["y"], o["w"], o["h"]
    big = shape(x, y - 0.01, w + 2 * t, h + t * (1.2 if o["kind"] != "rect" else 1), "point" if o["kind"] == "foil" else o["kind"], 1)
    if s.q == 1:
        return
    with s.trim():
        s.m.slab(big, 0.0, out, tone, holes=[line], b=0.0 if t < 0.15 else 0.025, r=0.0, n=1, bn=1, back=False)


def window(s, o, line, deep):
    x, y, w, h = o["x"], o["y"], o["w"], o["h"]
    tone = o.get("tone", TEAK)
    fine = s.q == 0
    z = -deep + 0.03
    s.pane(x, y - 0.03, w + 0.1, h + 0.06, z)
    r = 0.055
    if o.get("screen"):  # stone or wood lace
        lace(s, x, y, w, h, -0.16, o["screen"], line)
    else:
        if o["kind"] == "rect" and fine:
            for q in (-1, 1):
                s.box(x + q * (w / 2 - 0.045) - 0.045, y, z, 0.09, h, 0.12, tone, n=0, skip="z")
            s.box(x - w / 2, y + h - 0.09, z, w, 0.09, 0.12, tone, n=0, skip="z")
        elif fine:
            s.rod([(a, b, z + 0.08) for a, b in line[1::2]], r, tone, seg=4, caps=False)
            s.box(x - w / 2 + 0.02, y, z, 0.07, h * 0.5, 0.12, tone, n=0, skip="z")
            s.box(x + w / 2 - 0.09, y, z, 0.07, h * 0.5, 0.12, tone, n=0, skip="z")
        if fine:
            s.box(x - w / 2, y, z, w, 0.09, 0.14, tone, n=0, skip="z")
        s.box(x - 0.035, y, z, 0.07, h - (0.06 if o["kind"] == "rect" else w * 0.12), 0.1, tone, n=0, skip="z")
        if h > 1.3 and fine:
            s.box(x - w / 2, y + h * 0.62, z, w, 0.07, 0.1, tone, n=0, skip="z")
    bars = o.get("bars")
    if bars and fine:
        for i in range(1, int(w / 0.17)):
            s.rod([(x - w / 2 + i * 0.17, y, -0.1), (x - w / 2 + i * 0.17, y + h * 0.93, -0.1)], 0.018, IRONB, seg=4, caps=False)
        for k in (0.25, 0.7):
            s.box(x - w / 2, y + h * k, -0.115, w, 0.04, 0.03, IRONB, n=0)
    if o.get("sill", True):
        st = o.get("sill_tone", LIME)
        s.box(x - w / 2 - 0.2, y - 0.13, -0.04, w + 0.4, 0.13, 0.3, st, b=0.03, n=n_(s), skip="z")
        if fine:
            for q in (-1, 1):
                s.box(x + q * (w / 2) - 0.07, y - 0.3, 0, 0.14, 0.18, 0.17, st, n=0, skip="zY")
    if o.get("hood"):
        hood(s, x, y + h + (0.2 if o["kind"] == "rect" else 0.24), w + 0.7, o.get("hood_out", 0.5), o["hood"])
    sh = o.get("shut")
    if sh:
        c = o.get("shut_tone", tone)
        hh = h if o["kind"] == "rect" else h - w * 0.42
        for q, ang in ((-1, sh[0]), (1, sh[1])):
            if ang is None:
                continue
            with s.at(x + q * (w / 2 + 0.01), y + 0.02, 0.06, ry=-q * math.radians(ang)):
                shutter(s, -q, w / 2, hh - 0.05, c)
    if o.get("pots") and fine:
        for i in range(o["pots"]):
            px = x - w / 2 + (i + 0.5) * w / o["pots"]
            pot_plant(s, px, y, 0.1, 0.1 + 0.02 * (i % 2), i)


def shutter(s, q, w, h, tone):
    """One leaf, hinged at x 0 and reaching towards q: a frame with slats."""
    a = 0.0 if q > 0 else -w
    if s.q:
        s.box(a, 0, -0.03, w, h, 0.06, tone, n=0)
        return
    t = 0.075
    s.box(a, 0, -0.03, t, h, 0.06, tone, n=0)
    s.box(a + w - t, 0, -0.03, t, h, 0.06, tone, n=0)
    for v in (0.0, h * 0.5 - t / 2, h - t):
        s.box(a + t, v, -0.03, w - 2 * t, t, 0.06, tone, b=0.012, n=0, skip="xX")
    k = max(4, int(h / 0.2))
    for i in range(k):
        v = t + (h - 2 * t) * (i + 0.5) / k
        with s.at(a + w / 2, v, 0, rx=0.6):
            s.box(-w / 2 + t, -0.05, -0.012, w - 2 * t, 0.1, 0.024, tone, n=0, skip="xX")


def lace(s, x, y, w, h, z, tone, line=None, cell=0.3):
    """A pierced screen: bars both ways, a knot where they meet. Nothing far off."""
    if s.q == 2:
        return
    if s.q == 1:
        cell *= 1.7
    r = 0.028 if s.q == 0 else 0.035
    top = (lambda a: h) if line is None else (lambda a: float(np.interp(a, *_roof(line, x))) - y if abs(a - x) < w / 2 else 0)
    n = max(2, int(round(w / cell)))
    c = w / n
    m = int(h / c) + 1
    for d in (1, -1):
        for i in range(-m, n + 1):
            # One slanting bar, cut to the opening.
            p, on = [], False
            for u in np.linspace(0, m + 1, (m + 1) * 2 + 1):
                a, b = (x - w / 2 + (i + u) * c, y + u * c) if d > 0 else (x + w / 2 - (i + u) * c, y + u * c)
                if x - w / 2 - 1e-6 <= a <= x + w / 2 + 1e-6 and b <= y + top(a) + 1e-6:
                    p.append((a, b, z + d * 0.012))
            if len(p) >= 2:
                s.rod([p[0], p[-1]], r, tone, seg=4, caps=False)
    if s.q == 0:
        s.box(x - 0.04, y, z - 0.05, 0.08, top(x) * 0.98, 0.1, tone, n=0, skip="yY")
        s.box(x - w / 2, y + h * 0.45, z - 0.05, w, 0.09, 0.1, tone, n=0, skip="xX")


def _roof(line, x):
    pts = sorted((p for p in line[1:]), key=lambda p: p[0])
    return [p[0] for p in pts], [p[1] for p in pts]


def hood(s, x, y, w, out, tone, k=None):
    """A thin sloping shade over a window, on two brackets."""
    s.quad((x - w / 2, y - 0.16, out), (x + w / 2, y - 0.16, out), (x + w / 2, y + 0.06, 0), (x - w / 2, y + 0.06, 0), tone, under=tone)
    if s.q == 0:
        for q in (-1, 1):
            bracket(s, x + q * (w / 2 - 0.18), y - 0.06, out * 0.8, 0.34, tone, 0.09)


def bracket(s, x, y, out, drop, tone=TEAK, t=0.12):
    """A curved arm under something that sticks out: its top at y, its foot `drop` lower on the wall."""
    if s.q == 2:
        return
    k = 7 if s.q == 0 else 3
    a = np.linspace(0, math.pi / 2, k)
    curve = [(out - out * 0.86 * math.sin(v), -drop + drop * 0.82 * (1 - math.cos(v)) - 0.0) for v in a[::-1]]
    line = [(0.0, 0.0), (0.0, -drop), *[(p, q) for p, q in curve], (out, -0.0)]
    line = [(0.0, -drop), *[(out * (1 - math.cos(v)) * 0.94 + 0.05, -drop + (drop - 0.1) * math.sin(v)) for v in a], (out, -0.1), (out, 0.0), (0.0, 0.0)]
    with s.at(x + t / 2, y, 0, ry=-math.pi / 2):
        s.m.slab(line, 0.0, t, tone, b=0.018 if s.q == 0 else 0, r=0.0, n=1, bn=1)


def leaf(s, o, line, deep):
    """A double door of planks and panels, set back."""
    x, y, w, h = o["x"], o["y"], o["w"], o["h"]
    tone = o.get("tone", TEAK)
    z = -deep + 0.04
    if o.get("open"):
        s.pane(x, y, w, h, -deep - 0.6, "shop")
        for q in (-1, 1):
            with s.at(x + q * w / 2, y, -deep, ry=q * 1.35):
                s.box(-w / 2 if q > 0 else 0, 0, -0.04, w / 2, h * 0.8, 0.08, tone, b=0.02, n=n_(s))
        return
    s.box(x - w / 2 - 0.04, y, z - 0.1, w + 0.08, h + 0.04, 0.12, tone, n=0, skip="z")
    if s.q == 0:
        for q in (-1, 1) if not o.get("plain") else ():
            for j, (a, b) in enumerate(((0.08, 0.3), (0.42, 0.22), (0.68, 0.16))):
                s.box(x + q * w * 0.25 - w * 0.17, y + h * a, z, w * 0.34, h * b, 0.06, tone, b=0.03, n=1, skip="z")
            for j in range(4):
                for k in (-1, 1):
                    s.ball(x + q * w * 0.25 + k * w * 0.19, y + h * (0.05 + 0.27 * j), z + 0.03, 0.035, IRONB, seg=5, rings=3)
            s.torus(x + q * 0.12, y + h * 0.4, z + 0.07, 0.075, 0.018, IRONB, seg=8, tube=3)
        s.box(x - 0.035, y, z, 0.07, h * 0.95, 0.07, tone, n=0, skip="z")


# ---------- Shops you can look into ----------

def stall_in(s, o, line, deep):
    """An open shop: a room 1.7 deep with a counter, heaps, jars on shelves, things on hooks, a lamp; a cloth over it."""
    x, y, w, h = o["x"], o["y"], o["w"], o["h"]
    rng = np.random.default_rng(o.get("seed", 1) * 7 + 3)
    back = -deep - 1.45
    s.pane(x, y, w + 0.02, h, back + 0.02, "shop")
    wood = o.get("tone", SOOT)
    a, b = x - w / 2 - 0.02, x + w / 2 + 0.02
    s.quad((a, y, -deep), (a, y, back), (a, y + h, back), (a, y + h, -deep), wood)
    s.quad((b, y, back), (b, y, -deep), (b, y + h, -deep), (b, y + h, back), wood)
    s.quad((a, y + h, back), (b, y + h, back), (b, y + h, 0), (a, y + h, 0), wood)
    s.quad((a, y + 0.005, 0), (b, y + 0.005, 0), (b, y + 0.005, back), (a, y + 0.005, back), FLOOR)
    fine = s.q == 0 and s.fine
    kind = o.get("sells", ("spice", "cloth", "pots", "fruit", "lamps")[int(rng.integers(5))])
    ch = 0.72
    if s.q == 1:
        s.box(a + 0.1, y, -deep - 0.75, w - 0.16, ch + 0.2, 0.62, Tone(int(HEAPS[int(rng.integers(8))]), "gravel", 0.9), n=0, skip="yz")
        if o.get("cloth") is not None:
            shade(s, x, y + h + o.get("up", 0.28), w + o.get("wide", 0.5), o.get("out", 1.5), o["cloth"], o.get("drop", 0.62), plain=o.get("plain", False), tilt=o.get("tilt", 0.0))
        return
    s.box(a + 0.1, y, -deep - 0.75, w - 0.16, ch, 0.62, TEAK, b=0.025, n=n_(s), skip="yz")
    if fine:
        k = max(2, int(w / 0.8))
        for i in range(k):
            s.box(a + 0.18 + i * (w - 0.24) / k, y + 0.12, -deep - 0.14, (w - 0.24) / k - 0.12, ch - 0.26, 0.05, DARKWOOD, b=0.02, n=0, skip="z")
    top = y + ch
    k = max(2, int(w / 0.62))
    for i in range(k):
        gx, gz = a + 0.34 + i * (w - 0.6) / max(1, k - 1), -deep - 0.42
        goods(s, gx, top, gz, kind, i, rng)
    if fine:
        for j in range(2):  # shelves behind
            yy = y + 1.35 + j * 0.62
            if yy > y + h - 0.35:
                break
            s.box(a + 0.05, yy, back + 0.05, w - 0.06, 0.05, 0.34, TEAK, n=0, skip="z")
            m = int(w / 0.36)
            for i in range(m):
                c = Tone(int(HEAPS[int(rng.integers(8))] if kind != "cloth" else DYES[int(rng.integers(8))]), "clean", 0.45)
                gx = a + 0.2 + i * (w - 0.35) / max(1, m - 1)
                if kind == "cloth":
                    s.box(gx - 0.12, yy + 0.05, back + 0.08, 0.24, 0.2 + 0.12 * (i % 2), 0.26, c.but(layer="weave", r=0.9), b=0.03, n=1, skip="z")
                else:
                    s.cyl(gx, yy + 0.05, back + 0.22, 0.09, 0.24 + 0.05 * (i % 3), c, seg=6, n=0, b=0)
        for i in range(max(1, int(w / 0.75))):  # on hooks under the lintel
            hx, L = a + 0.4 + i * 0.75, 0.3 + 0.18 * float(rng.random())
            if hx > b - 0.2:
                break
            yy, zz = y + h, -0.2
            s.rod([(hx, yy, zz), (hx, yy - L, zz)], 0.012, ROPE, seg=3, caps=False)
            if kind == "cloth":
                s.box(hx - 0.17, yy - L - 0.75, zz - 0.02, 0.34, 0.75, 0.04, Tone(DYES[(i * 3 + 1) % 8], "canvas", 0.85), b=0.015, n=0)
            elif kind == "lamps":
                lantern(s, hx, yy - L, zz, 0.16, i)
            else:
                with s.at(hx, yy - L - 0.24, zz):
                    s.lathe([(0.04, 0), (0.13, 0.06), (0.14, 0.15), (0.05, 0.24), (0, 0.24)], [BRASSY, CLAY, COPPERY][i % 3], r=0.02, n=1, seg=9)
    lx = x + w * 0.18
    s.rod([(lx, y + h, -deep - 0.5), (lx, y + h - 0.45, -deep - 0.5)], 0.012, IRONB, seg=3, caps=False)
    s.ball(lx, y + h - 0.52, -deep - 0.5, 0.09, LAMPG, seg=8 if fine else 5, rings=6 if fine else 4)
    c = o.get("cloth")
    if c is not None:
        shade(s, x, y + h + o.get("up", 0.28), w + o.get("wide", 0.5), o.get("out", 1.5), c, o.get("drop", 0.62), plain=o.get("plain", False), tilt=o.get("tilt", 0.0))
    if o.get("roll", True) and fine:  # the rolled shutter's box
        s.box(x - w / 2 - 0.1, y + h - 0.02, 0.0, w + 0.2, 0.24, 0.2, o.get("roll_tone", TEAK), b=0.03, n=1, skip="z")


BRASSY = Tone(0xd3a144, "clean", 0.3, 0.95)
COPPERY = Tone(0xb8663a, "clean", 0.35, 0.9)


def goods(s, x, y, z, kind, i, rng):
    """One heap, bolt or bowl on a counter."""
    n = seg(s, 9 if s.fine else 6, 6, 4)
    if kind == "cloth":
        for j in range(3):
            s.box(x - 0.24, y + j * 0.11, z - 0.2, 0.48, 0.1, 0.42, Tone(DYES[(i * 3 + j * 2) % 8], "weave", 0.9), b=0.035, n=n_(s))
        return
    with s.at(x, y, z):
        if kind == "pots":
            r = 0.17 + 0.05 * (i % 2)
            s.lathe([(r * 0.6, 0), (r, r * 0.9), (r * 0.7, r * 1.7), (r * 0.45, r * 1.9), (r * 0.6, r * 2.2), (0, r * 2.2)], [BRASSY, CLAY, COPPERY][i % 3], r=0.03, n=1, seg=n)
            return
        s.lathe([(0.17, 0), (0.25, 0.14), (0, 0.14)], ROPE, r=0.02 if s.q == 0 else 0, n=1, seg=n)
        if kind == "fruit" and s.q == 0 and s.fine:
            c = Tone([0xf28a1e, 0xc8322a, 0x8fae3a, 0xf0c02e][i % 4], "clean", 0.45)
            for j, (r, m) in enumerate(((0.14, 6), (0.07, 3), (0.0, 1))):
                for k in range(m):
                    a = k / m * TAU + j
                    s.ball(math.cos(a) * r, 0.18 + j * 0.095, math.sin(a) * r, 0.075, c, seg=6, rings=4)
        else:
            s.lathe([(0.23, 0.14), (0.02, 0.42), (0, 0.42)], Tone(HEAPS[int(rng.integers(8))], "gravel", 0.9), r=0.02 if s.q == 0 else 0, n=1, seg=n)


def shade(s, x, y, w, out, colour, drop=0.6, plain=False, tilt=0.0, z=0.12):
    """Cloth on two poles over a shop front: it sags, one corner lower than the other, in worn stripes."""
    if s.q == 2:
        return s.awning(w, y, out, colour, drop=drop, x=x, z=z)
    nu = max(4, int(w / 0.5)) if s.q == 0 else max(2, int(w / 1.1))
    nv = 5 if s.q == 0 else 2
    f0 = lambda u, v: np.stack([x + (u - 0.5) * w, y - drop * v - tilt * (u - 0.5) * v - 0.13 * np.sin(np.pi * v) - 0.05 * v * np.abs(np.sin(u * w * 2.2)), z + out * v], -1)
    for i in range(nu):
        a, b = i / nu, (i + 1) / nu
        c = colour if plain or i % 2 == 0 else 0xf2e6cc
        t = Tone(c, "canvas", 0.88)
        f = lambda u, v, a=a, b=b: f0(a + (b - a) * u, 1 - v)
        s.sheet(f, 1, nv, t)
        s.sheet(lambda u, v, f=f: f(1 - u, v) - np.stack([0 * u, 0 * u + 0.025, 0 * u], -1), 1, nv, t.but(c=_dim(c)))
        # The hem hangs down, scooped.
        k = 4 if s.q == 0 else 2
        top = f0(np.linspace(a, b, k + 1), np.ones(k + 1))
        low = top - np.stack([0 * top[:, 0], 0.16 + 0.1 * np.sin(np.linspace(0, math.pi, k + 1)), 0 * top[:, 0]], -1)
        P = np.concatenate([low, top])
        F = np.array([[j, j + 1, k + 2 + j] for j in range(k)] + [[j, k + 2 + j, k + 1 + j] for j in range(k)])
        for sg in (1, -1):
            s.add(P + (0, 0, 0.004 * sg), np.tile([0, 0, float(sg)], (len(P), 1)), P[:, :2] * 0.5, F if sg > 0 else F[:, ::-1], t)
    e = [f0(np.array(q), np.array(1.0)) for q in (0.02, 0.98)]
    for p in e:
        s.rod([(p[0], 0.0, p[2] - 0.05), (p[0], p[1] - 0.02, p[2] - 0.05)], 0.04, STICKW, seg=5 if s.q == 0 else 3)
    s.rod([e[0] - (0, 0.03, 0.03), e[1] - (0, 0.03, 0.03)], 0.03, STICKW, seg=5 if s.q == 0 else 3)


def _dim(c, k=0.62):
    return sum(int(((c >> q) & 255) * k) << q for q in (16, 8, 0))


# ---------- Balconies ----------

def carved(s, x, y, w, h, out, bays=3, tone=TEAK, arch="foil", rail="turned", roof=TERRA, floor=True, drop=0.9, z=0.0, ends=True, lamps=False):
    """A wooden balcony: joists and curved arms below, a rail, posts, arches between them, a little tiled roof."""
    fine = s.q == 0
    if s.q == 2:
        s.box(x - w / 2, y - 0.2, z, w, 1.1, out, tone, n=0, skip="zY")
        s.quad((x - w / 2 - 0.2, y + h, z + out + 0.3), (x + w / 2 + 0.2, y + h, z + out + 0.3), (x + w / 2 + 0.2, y + h + 0.5, z), (x - w / 2 - 0.2, y + h + 0.5, z), roof or tone)
        return
    with s.at(0, 0, z):
        n = n_(s)
        s.box(x - w / 2 - 0.05, y - 0.1, 0, w + 0.1, 0.1, out + 0.06, tone, b=0.02, n=n, skip="z")
        k = int(w / 0.55) if fine else 0
        for i in range(k + 1 if fine else 0):
            s.box(x - w / 2 + 0.02 + i * (w - 0.16) / k, y - 0.26, 0, 0.12, 0.16, out + 0.16, DARKWOOD, b=0.015, n=0, skip="zY")
        cw = w / bays
        for i in range(bays + 1):
            px = x - w / 2 + min(max(i * cw, 0.07), w - 0.07)
            bracket(s, px, y - (0.26 if fine else 0.1), out * 0.92, drop, tone, 0.13)
            s.box(px - 0.065, y, out - 0.14, 0.13, h, 0.13, tone, b=0.02, n=n, skip="yY")
            if fine:
                s.box(px - 0.1, y + 0.92, out - 0.175, 0.2, 0.08, 0.2, tone, b=0.02, n=1)
                s.box(px - 0.1, y + h - 0.86, out - 0.175, 0.2, 0.1, 0.2, tone, b=0.02, n=1)
                s.box(px - 0.1, y, out - 0.175, 0.2, 0.14, 0.2, tone, b=0.02, n=1)
        for i in range(bays):  # arches between the posts
            a = x - w / 2 + i * cw
            if arch:
                line = shape(a + cw / 2, y + h - 1.0, cw - 0.2, 0.86, arch, s.q)
                _valance(s, a, a + cw, y + h - 0.95, y + h, line, out - 0.11, tone)
        rails(s, [(x - w / 2, 0.02), (x - w / 2, out - 0.08), (x + w / 2, out - 0.08), (x + w / 2, 0.02)] if ends else [(x - w / 2, out - 0.08), (x + w / 2, out - 0.08)], y, tone, rail)
        s.box(x - w / 2 - 0.02, y + h - 0.02, 0, w + 0.04, 0.12, out, tone, b=0.02, n=n, skip="z")
        if roof:
            tiles(s, x, y + h + 0.1, w + 0.44, out + 0.32, 0.5, roof)
        if lamps and fine:
            for i in range(bays):
                lantern(s, x - w / 2 + (i + 0.5) * cw, y + h - 0.35, out - 0.09, 0.15, i)


def _valance(s, a, b, y0, y1, line, z, tone):
    """The board above an opening: what is left of a box once the arch is cut out of its lower edge."""
    arc = [p for p in line[1:] if p[1] > y0]
    pts = [(b, y0), (b, y1), (a, y1), (a, y0)]
    inner = [p for p in line[2:]]
    lo = [(p[0], max(p[1], y0)) for p in inner][::-1]
    s.m.slab([(a, y0), *lo, (b, y0), (b, y1), (a, y1)], z, 0.07, tone, b=0.012 if s.q == 0 else 0, r=0.0, n=1, bn=1)


def rails(s, path, y, tone, kind="turned", h=0.86):
    """A rail along (x, z) points."""
    fine = s.q == 0
    for (ax, az), (bx, bz) in zip(path, path[1:]):
        L = math.hypot(bx - ax, bz - az)
        with s.at(ax, y, az, ry=-math.atan2(bz - az, bx - ax)):
            s.box(0, h - 0.04, -0.045, L, 0.08, 0.09, tone, b=0.02, n=n_(s))
            s.box(0, 0.1, -0.035, L, 0.07, 0.07, tone, n=0)
            if not fine:
                if kind == "panel":
                    s.box(0, 0.16, -0.02, L, h - 0.2, 0.04, tone, n=0)
                else:
                    for i in range(1, max(2, int(L / 0.45))):
                        s.box(i * 0.45 - 0.025, 0.16, -0.02, 0.05, h - 0.2, 0.04, tone, n=0, skip="yY")
                continue
            if kind == "turned":
                n = max(1, int(L / 0.21))
                for i in range(1, n):
                    with s.at(i * L / n, 0.16, 0):
                        s.lathe(None, tone, smooth=[(0.022, 0), (0.04, 0.1), (0.018, 0.24), (0.036, 0.42), (0.02, h - 0.2)], seg=5)
            elif kind == "panel":
                n = max(1, int(round(L / 0.62)))
                for i in range(n):
                    s.box(i * L / n + 0.03, 0.17, -0.02, L / n - 0.06, h - 0.22, 0.04, tone, n=0)
                    s.box(i * L / n + 0.12, 0.27, 0.0, L / n - 0.24, h - 0.42, 0.045, tone, b=0.02, n=1, skip="z")
            elif kind == "cross":
                n = max(1, int(round(L / 0.6)))
                for i in range(n):
                    for a, b in ((0, 1), (1, 0)):
                        s.rod([((i + a) * L / n, 0.16, 0), ((i + b) * L / n, h - 0.04, 0)], 0.022, tone, seg=4, caps=False)
                    s.box(i * L / n - 0.03, 0.16, -0.03, 0.06, h - 0.2, 0.06, tone, n=0, skip="yY")


def tiles(s, x, y, w, out, up, tone=TERRA, z=0.0):
    """A small sloping roof against a wall, in rows of round tiles."""
    a, b = (x - w / 2, y, z + out), (x + w / 2, y, z + out)
    c, d = (x + w / 2, y + up, z), (x - w / 2, y + up, z)
    s.quad(a, b, c, d, tone, under=DARKWOOD)
    if s.q == 0:
        n = max(3, int(w / 0.24))
        L = math.hypot(out, up)
        for i in range(n + 1):
            q = x - w / 2 + i * w / n
            s.rod([(q, y - 0.01, z + out + 0.05), (q, y + up + 0.01, z + 0.02)], 0.062, tone if i % 3 else tone.but(c=0xa9553a), seg=6)
        s.box(x - w / 2, y - 0.1, z + out - 0.05, w, 0.1, 0.05, DARKWOOD, n=0)


# ---------- Whole storeys and roofs ----------

def storey(s, w, d, y0, y1, tone=PSTUCCO, ops=None, cz=0.0, cx=0.0, deep=0.38, sides="fbrl", trim=LIME, room=0.0):
    """Four thick walls, each with its own openings; cz moves it towards the street. `room`: how deep it is behind an open arch."""
    with s.at(cx, 0, cz):
        for side in sides:
            at, W = s.face(side, w, d)
            q = s.q
            if side == "b" and q == 0:
                s.q = 1  # (nobody stands behind it)
            with at:
                mine = (ops or {}).get(side, ())
                wall(s, W, y0, y1, mine, tone, deep, trim=trim, soft=side == "f")
                if room and s.q < 2:
                    lined(s, W, y1, [o for o in mine if o["what"] == "gap"], tone, deep, room)
            s.q = q


def lined(s, W, y1, gaps, tone, deep, room):
    """What you see through an open arch: the walls and ceiling of the room behind it."""
    if not gaps:
        return
    a = max(-W / 2 + deep, min(o["x"] - o["w"] / 2 for o in gaps) - 0.5)
    b = min(W / 2 - deep, max(o["x"] + o["w"] / 2 for o in gaps) + 0.5)
    y0, h = min(o["y"] for o in gaps) - 0.05, min(y1 - 0.05, max(o["y"] + o["h"] for o in gaps) + 0.2)
    z0, z1 = -deep + 0.01, -deep - room
    t = tone.but(c=sum(int(((tone.c >> q) & 255) * 0.62) << q for q in (16, 8, 0)))
    for q in (((a, y0, z1), (b, y0, z1), (b, h, z1), (a, h, z1)), ((a, y0, z0), (a, y0, z1), (a, h, z1), (a, h, z0)), ((b, y0, z1), (b, y0, z0), (b, h, z0), (b, h, z1)), ((a, h, z1), (b, h, z1), (b, h, z0), (a, h, z0))):
        s.quad(*q, t, cut=4 if s.q == 0 else 1)


def lid(s, w, d, y, tone=FLOOR, cx=0.0, cz=0.0):
    a, b = w / 2, d / 2
    s.quad((cx - a, y, cz + b), (cx + a, y, cz + b), (cx + a, y, cz - b), (cx - a, y, cz - b), tone, cut=4 if s.q == 0 else 1)


def edge(s, w, d, y, tone=PSTUCCO, h=0.9, t=0.26, kind="solid", cx=0.0, cz=0.0, cap=LIME, floor=FLOOR):
    """The wall round a flat roof: solid, stepped, pierced, or a rail."""
    with s.at(cx, 0, cz):
        lid(s, w - 0.05, d - 0.05, y + 0.02, floor)
        for side in "fbrl":
            at, W = s.face(side, w, d)
            with at:
                if s.q == 2:
                    s.box(-W / 2, y, -t, W, h, t, tone, n=0, skip="y")
                    continue
                if side in "rl":
                    W -= 2 * t
                line, holes = rect(-W / 2, y - 0.02, W / 2, y + h), []
                if kind == "stepped":
                    n = max(2, int(round(W / 1.45)))
                    c = W / n
                    pts = [(W / 2, y - 0.02)]
                    for i in range(n)[::-1]:
                        m = -W / 2 + (i + 0.5) * c
                        pts += [(m + c * 0.5, y + h * 0.55), (m + c * 0.36, y + h * 0.55), (m + c * 0.36, y + h * 0.8), (m + c * 0.2, y + h * 0.8), (m + c * 0.2, y + h), (m - c * 0.2, y + h), (m - c * 0.2, y + h * 0.8), (m - c * 0.36, y + h * 0.8), (m - c * 0.36, y + h * 0.55)]
                    line = [(-W / 2, y - 0.02), *pts, (-W / 2, y + h * 0.55)]
                elif kind == "pierced":
                    n = max(2, int(W / (0.6 if s.fine else 0.95)))
                    holes = [shape(-W / 2 + (i + 0.5) * W / n, y + 0.24, 0.26, h - 0.44, "round", 2) for i in range(n)] if s.q == 0 else []
                s.m.slab(line, -t, t, tone, holes=holes, b=0.035 if s.q == 0 and s.fine and kind == "solid" and side in "fr" else 0, r=0.0, n=1, bn=1, cut=1.6 if s.q == 0 and kind != "stepped" else 0)
                aged(s, (), y - 0.4, y + h)
                if kind in ("solid", "pierced") and cap is not None:
                    s.box(-W / 2 - (0.05 if side in "fb" else 0), y + h, -t - 0.05, W + (0.1 if side in "fb" else 0), 0.1, t + 0.1, cap, b=0.03, n=n_(s))


def course(s, w, d, y, out=0.16, h=0.18, tone=LIME, teeth=0.0, cx=0.0, cz=0.0, sides="fbrl"):
    """A moulded line round the house, on small blocks if you like."""
    if s.q == 2:
        return
    with s.at(cx, 0, cz):
        for side in sides:
            at, W = s.face(side, w, d)
            e = out if side in "fb" else 0
            with at:
                s.box(-W / 2 - e, y, -0.02, W + 2 * e, h, out + 0.02, tone, b=0.03, n=n_(s), skip="z")
                if s.q == 0:
                    s.box(-W / 2 - e * 0.5, y - 0.08, -0.02, W + e, 0.08, out * 0.55 + 0.02, tone, n=0, skip="zY")
                    if teeth:
                        n = int(W / teeth)
                        for i in range(n):
                            s.box(-W / 2 + (i + 0.5) * W / n - 0.08, y - 0.24, 0, 0.16, 0.17, out * 0.8, tone, n=0, skip="zY")


def beams(s, w, y, z=0.0, out=0.35, step=0.62, tone=DARKWOOD):
    """The ends of the floor's beams, sticking out of a front."""
    if s.q == 2:
        return
    n = max(2, int(w / step)) if s.q == 0 else max(2, int(w / (step * 2)))
    for i in range(n):
        s.box(-w / 2 + (i + 0.5) * w / n - 0.08, y, z - 0.05, 0.16, 0.2, out + 0.05, tone, b=0.02, n=n_(s), skip="z")


# ---------- Small things ----------

def lantern(s, x, y, z, r=0.2, i=0, tone=None):
    """A lamp of coloured glass in an iron cage, hanging by its top at y."""
    c = [0xffc56e, 0xff9a5c, 0xffd98a][i % 3]
    h = r * 2.6
    s.cyl(x, y - h, z, r * 0.62, h * 0.68, Tone(c, "clean", 0.3, g=1.0), top=r * 0.86, seg=seg(s, 8, 5, 4), n=1, b=0.01)
    if s.q < 2:
        s.cyl(x, y - h * 0.32, z, r * 1.05, h * 0.3, tone or BRASSY, top=r * 0.12, seg=seg(s, 8, 5), n=1, b=0.01)
        s.cyl(x, y - h - 0.03, z, r * 0.72, 0.05, tone or BRASSY, seg=seg(s, 8, 5), n=0, b=0.0)


def wall_lamp(s, x, y, out=0.5, i=0):
    if s.q == 2:
        return
    s.rod([(x, y, 0), (x, y + 0.12, out * 0.6), (x, y + 0.04, out)], 0.022, IRONB, seg=5 if s.q == 0 else 3)
    lantern(s, x, y + 0.03, out, 0.17, i)


def pipe(s, x, y0, y1, tone=None, z=0.1):
    """Rain from the roof, down the wall and out over the street."""
    if s.q == 2:
        return
    t = tone or Tone(0x7d5a48, "clean", 0.6)
    s.rod([(x, y1, z), (x, y0 + 0.35, z), (x, y0 + 0.16, z + 0.22)], 0.055, t, seg=7 if s.q == 0 else 4)
    if s.q == 0:
        s.box(x - 0.14, y1 - 0.02, z - 0.12, 0.28, 0.24, 0.26, t, b=0.03, n=1)
        for k in np.arange(y0 + 1.0, y1, 1.7):
            s.box(x - 0.085, k, z - 0.12, 0.17, 0.06, 0.2, IRONB, n=0, skip="z")


def pot_plant(s, x, y, z, r=0.16, i=0):
    with s.at(x, y, z):
        s.lathe([(r * 0.62, 0), (r, r * 1.5), (0, r * 1.5)], CLAY, r=0.02, n=1, seg=seg(s, 9, 6, 4))
        c = [0x4f8a35, 0x6aae3c, 0x3f7a4a][i % 3]
        for k in range(3 if s.q == 0 else 1):
            a = k * 2.1 + i
            s.ball(math.cos(a) * r * 0.55, r * (2.1 + 0.4 * (k % 2)), math.sin(a) * r * 0.55, r * 0.85, Tone(c if k else [0xd8346f, 0xf0a52e, 0xe8e0d0][i % 3], "turf", 0.9), seg=6, rings=4, sy=0.85)


def jar(s, x, y, z, r=0.3, tone=CLAY):
    with s.at(x, y, z):
        s.lathe([(r * 0.55, 0), (r, r), (r * 0.8, r * 1.75), (r * 0.5, r * 2.1), (r * 0.62, r * 2.35), (0, r * 2.35)], tone, r=0.03, n=1, seg=seg(s, 13, 7, 4))


def tank(s, x, y, z, tone=None):
    """A water tank on legs."""
    t = tone or Tone(0x2b2f36, "clean", 0.55)
    if s.q < 2:
        for a in (-1, 1):
            for b in (-1, 1):
                s.box(x + a * 0.5 - 0.05, y, z + b * 0.5 - 0.05, 0.1, 0.75, 0.1, IRONB, n=0, skip="y")
    s.cyl(x, y + 0.75, z, 0.78, 1.2, t, seg=seg(s, 16, 8, 6), n=1, b=0.1)
    if s.q == 0:
        for k in range(3):
            s.torus(x, y + 0.98 + k * 0.36, z, 0.79, 0.03, t, seg=16, tube=4)
        s.cyl(x, y + 1.95, z, 0.3, 0.12, t, seg=10, n=1)
        s.rod([(x + 0.78, y + 0.95, z), (x + 1.0, y + 0.95, z), (x + 1.0, y, z)], 0.035, IRONB, seg=5)


def washing(s, x0, x1, y, z, seed=0, h=1.9):
    """Clothes on a line between two poles, each hanging its own way."""
    if s.q == 2:
        return
    for x in (x0, x1):
        s.rod([(x, y, z), (x, y + h, z)], 0.035, STICKW, seg=5 if s.q == 0 else 3)
    rope(s, (x0, y + h - 0.05, z), (x1, y + h - 0.05, z), 0.14, 0.012)
    L = x1 - x0
    n = max(2, int(L / 0.62))
    for i in range(n):
        u = (i + 0.5) / n
        x, top = x0 + u * L, y + h - 0.07 - 0.14 * math.sin(math.pi * u)
        w, hh = 0.4 + 0.1 * ((i + seed) % 2), 0.55 + 0.17 * ((i * 2 + seed) % 4)
        t = Tone(DYES[(i * 3 + seed) % 8], "canvas", 0.88)
        if s.q == 0:
            f = lambda a, b, x=x, w=w, hh=hh, i=i: np.stack([x + (a - 0.5) * w * (1 - 0.1 * (1 - b)), top - hh * (1 - b), z + 0.05 * np.sin(a * 5 + i * 2) * (1 - b)], -1)
            s.sheet(f, 3, 2, t)
            s.sheet(lambda a, b, f=f: f(1 - a, b) - (0, 0, 0.012), 3, 2, t.but(c=_dim(t.c, 0.8)))
        else:
            s.box(x - w / 2, top - hh, z - 0.015, w, hh, 0.03, t, n=0)


def bed(s, x, y, z, ry=0.0):
    """A string bed with a folded quilt."""
    with s.at(x, y, z, ry=ry):
        for a in (-0.85, 0.85):
            for b in (-0.42, 0.42):
                s.box(a - 0.05, 0, b - 0.05, 0.1, 0.55, 0.1, TEAK, b=0.02, n=n_(s))
        s.box(-0.9, 0.38, -0.45, 1.8, 0.08, 0.9, ROPE, b=0.02, n=0)
        s.box(-0.8, 0.46, -0.38, 0.6, 0.18, 0.76, Tone(DYES[int(abs(x * 7)) % 8], "weave", 0.9), b=0.05, n=n_(s))


def stairs(s, x, y0, y1, z, w, tone=LIME, side=1, run=0.27, tread=None):
    """Steps up along a wall, going to +x (side 1) or -x (side -1); solid below."""
    n = max(2, int(round((y1 - y0) / 0.24)))
    if s.q:
        n = max(2, n // (2 if s.q == 1 else 4))
    h, r = (y1 - y0) / n, run * (y1 - y0) / 0.24 / n
    for i in range(n):
        a = x + side * i * r
        s.box(min(a, a + side * r), y0, z, r, h * (i + 1), w, tone, b=0.02, n=n_(s), skip="y")
    return x + side * n * r


def cable(s, a, b, sag=0.5):
    if s.q == 0:
        rope(s, a, b, sag, 0.016, IRONB, k=9)


def sign(s, x, y, out, colour, i=0):
    """A painted board hanging over the street: a picture, no words."""
    if s.q == 2:
        return
    s.rod([(x, y, 0), (x, y, out + 0.1)], 0.025, IRONB, seg=4)
    s.box(x - 0.04, y - 0.72, out - 0.62, 0.08, 0.62, 0.66, Tone(colour, "planks", 0.6), b=0.02, n=n_(s))
    if s.q == 0:
        for f in (-1, 1):
            with s.at(x + f * 0.045, y - 0.41, out - 0.29, ry=f * math.pi / 2):
                if i % 3 == 0:
                    s.ball(0, 0, 0, 0.17, LIME, sz=0.15, seg=12, rings=6)
                elif i % 3 == 1:
                    s.box(-0.16, -0.14, 0, 0.32, 0.28, 0.03, LIME, b=0.02, n=1, skip="z")
                else:
                    s.torus(0, 0, 0, 0.13, 0.035, LIME, seg=14, tube=5)
