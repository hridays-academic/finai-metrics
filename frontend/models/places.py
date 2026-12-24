"""
What every place shares (phase 36): parts a place's own file (harbour.py, snow.py, ...) builds with, and the way out.
A place brings its own houses, plants, boats and landmark; they are fetched instead of the village's buildings.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import plants as P  # noqa: E402
from arch import *  # noqa: E402,F403
from fronts import COPPER, CREAM, GREEN, NAVY, PLANK, RED, bay, n_  # noqa: E402,F401
from green import crown, lump, stem  # noqa: E402,F401
from kit import TAU, Tone, rect  # noqa: E402,F401

PCLEAN = Tone(0xffffff, "clean", 1.0)  # takes each copy's colour, without a picture
PCLOTH = Tone(0xffffff, "canvas", 1.0)
BOARD = Tone(0xb07a48, "wood", 0.6)
OLD = Tone(0x7a5a3c, "wood", 0.7)
DECK = Tone(0x9a7a58, "planks", 0.75)
CANVAS = Tone(0xf7efdf, "canvas", 0.85)
ROPE = Tone(0xd8c49a, "weave", 0.8)
GLASSP = Tone(0x9fc0cb, "clean", 0.12)
RUBBER = Tone(0x24272c, "rubber", 0.9)
GLOW = Tone(0xffdc9a, "clean", 0.3, g=1.0)
ROCK = (0x5d5f63, 0x85868a, 0xb4b3ae)


def corners(s, w, d, y0, y1, tone=WHITE, t=0.24):
    """Boards up the four corners of a house."""
    if s.q == 2:
        return
    with s.trim():
        for x in (-1, 1):
            for z in (-1, 1):
                s.cbox(x * (w / 2 - t / 2 + 0.05), y0, z * (d / 2 - t / 2 + 0.05), t, y1 - y0, t, tone, b=0.03, n=n_(s))


def hull(s, L, W, H, tone, deck=DECK, rail=WHITE, low=0.45, sheer=0.35, stern=0.72, blunt=2.4, band=None):
    """A boat's body along x, bow at +x, floating at y 0, open to its deck. Returns the height and half width at any x."""
    k = (16, 8, 4)[s.q]
    x = np.linspace(-L / 2, L / 2, k + 1)
    f = lambda v: W / 2 * np.clip(1 - np.clip((np.asarray(v, float) + L * 0.08) / (L * 0.58), 0, 1) ** blunt, 0.0, 1) * np.clip(stern + (np.asarray(v, float) + L / 2) / (L * 0.3), 0, 1)
    top = lambda v: H + sheer * H * np.clip((np.asarray(v, float) + L * 0.1) / (L * 0.6), 0, 1) ** 2 + 0.1 * H * np.clip((-np.asarray(v, float) - L * 0.25) / (L * 0.25), 0, 1)
    hw, tp = f(x), top(x)
    keel = np.where(x > L * 0.36, L * 0.36 + (x - L * 0.36) * 0.35, x)
    for sg in (-1, 1):
        for i in range(k):
            rows = [(tp, hw, x), (tp * 0.55, hw * 0.96, x), (0 * tp, hw * 0.82, (x + keel) / 2), (0 * tp - low, hw * 0.55, keel)]
            for r in range(3):
                (a, b, c), (d_, e, g) = rows[r], rows[r + 1]
                q = [(c[i], a[i], sg * b[i]), (c[i + 1], a[i + 1], sg * b[i + 1]), (g[i + 1], d_[i + 1], sg * e[i + 1]), (g[i], d_[i], sg * e[i])]
                if min(np.linalg.norm(np.subtract(q[1], q[0])), np.linalg.norm(np.subtract(q[3], q[0]))) < 1e-4:
                    continue
                t = tone if r < 2 or band is None else band
                if s.q == 2 and r == 1:
                    pass
                if np.linalg.norm(np.cross(np.subtract(q[1], q[0]), np.subtract(q[3], q[0]))) > 1e-6:
                    s.quad(*(q if sg < 0 else q[::-1]), t)
        if s.q < 2:
            s.rod(np.stack([x, tp + 0.02, sg * hw], -1), 0.07 * max(1, W / 2.6), rail, seg=6 if s.q == 0 else 3)
    s.quad((-L / 2, -low, -hw[0] * 0.55), (-L / 2, -low, hw[0] * 0.55), (-L / 2, tp[0], hw[0]), (-L / 2, tp[0], -hw[0]), tone)
    y = H * 0.62
    for i in range(k):
        s.quad((x[i], y, hw[i] * 0.97), (x[i + 1], y, hw[i + 1] * 0.97), (x[i + 1], y, -hw[i + 1] * 0.97), (x[i], y, -hw[i] * 0.97), deck)
    # The inside of the sides.
    for sg in (-1, 1):
        for i in range(k):
            a = [(x[i], y, sg * hw[i] * 0.95), (x[i + 1], y, sg * hw[i + 1] * 0.95), (x[i + 1], tp[i + 1], sg * hw[i + 1] * 0.95), (x[i], tp[i], sg * hw[i] * 0.95)]
            s.quad(*(a if sg < 0 else a[::-1]), deck)
    s.quad((-L / 2 + 0.06, y, hw[0] * 0.95), (-L / 2 + 0.06, y, -hw[0] * 0.95), (-L / 2 + 0.06, tp[0], -hw[0] * 0.95), (-L / 2 + 0.06, tp[0], hw[0] * 0.95), deck)
    return y, f, top


def rock(s, x, y, z, r, sy=0.7, tone=None, hue=ROCK):
    """A boulder: a lump with flat sides."""
    with s.at(x, y, z, ry=float(s.rng.random() * 6)):
        lump(s, (0, 0, 0), r, hue, sy, *((9, 6) if s.q == 0 else (7, 4) if s.q == 1 else (5, 3)), tone=tone or Tone(0x85868a, "concrete", 0.9))


def rope(s, a, b, sag=0.4, r=0.03, tone=ROPE, k=8):
    """A line that hangs a little between two points."""
    if s.q == 2:
        return
    t = np.linspace(0, 1, k if s.q == 0 else 4)
    a, b = np.asarray(a, float), np.asarray(b, float)
    p = a + (b - a) * t[:, None]
    p[:, 1] -= np.sin(t * math.pi) * sag
    s.rod(p, r, tone, seg=5 if s.q == 0 else 3)
    return p


def dome(s, x, y, z, r, tone, tall=1.0, point=0.0, drum=0.0, band=None, seg=None, finial=None):
    """A dome on a drum; `point` pulls its top up like an onion's."""
    seg = seg or (28, 12, 8)[s.q]
    if drum:
        s.cyl(x, y, z, r * 0.96, drum, band or tone, seg=seg, n=1)
    k = (12, 6, 4)[s.q]
    a = np.linspace(0, math.pi / 2, k + 1)
    bulge = 1 + 0.09 * np.sin(a * 2) * (point > 0)
    pr = np.stack([r * np.cos(a) * bulge, y + drum + r * tall * np.sin(a) + point * r * (a / (math.pi / 2)) ** 4], 1)
    pr[-1, 0] = 0.0
    with s.at(x, 0, z):
        s.lathe(None, tone, smooth=pr, seg=seg)
    top = pr[-1, 1]
    if finial is not None and s.q < 2:
        s.ball(x, top + r * 0.05, z, r * 0.09, finial, seg=8, rings=6)
        s.cyl(x, top + r * 0.08, z, r * 0.035, r * 0.42, finial, top=0.01, seg=6, n=1)
    return top


def arched(s, x, y, w, h, tone, depth=0.12, point=0.35, z=0.0, layer=None, pane=True, frame=None):
    """A window or a doorway with a pointed (or round) top, set on a wall: its frame stands out, its glass is dark or lit."""
    k = (6, 3, 2)[s.q]
    r = w / 2
    arc = []
    for v in np.linspace(0, math.pi / 2, k + 1):
        arc.append((r * math.cos(v), h - r + r * math.sin(v) * (1 + point * math.sin(v))))
    out = [(-r, 0), (r, 0), *arc, *[(-a, b) for a, b in arc[::-1][1:]]]
    P_ = np.array([(x + a, y + b, z + 0.02) for a, b in out], float)
    n = len(P_)
    c = np.array([[x, y + (h - r) * 0.5, z + 0.02]])
    F = np.array([[0, 1 + i, 1 + (i + 1) % n] for i in range(n)])
    if pane:
        rr = int(s.rng.integers(0, 30)) + 0.004
        uv = np.stack([rr + 0.5 + (np.concatenate([c, P_])[:, 0] - x) / w * 0.98, 3.02 + (np.concatenate([c, P_])[:, 1] - y) / (h + r * point) * 0.96], 1)
        s.add(np.concatenate([c, P_]), np.tile([0, 0, 1.0], (n + 1, 1)), uv, F, Tone(0xffffff, layer or "room", 0.1))
    else:
        s.add(np.concatenate([c, P_]), np.tile([0, 0, 1.0], (n + 1, 1)), np.concatenate([c, P_])[:, :2] * 0.5, F, layer)
    if s.q < 2 and tone is not None:
        path = np.array([(x + a, y + b, z + 0.03) for a, b in [out[1], *out[2:], out[0]]], float)
        s.rod(path, depth * 0.6, frame or tone, seg=5 if s.q == 0 else 3)


def export_place(name, things):
    """blender -b -P models/<name>.py -- <raw out> [draft] [only=a,b]"""
    from town import export
    a = sys.argv[sys.argv.index("--") + 1:]
    export(a[0], "draft" in a, next((v[5:].split(",") for v in a if v.startswith("only=")), None), name, things)
