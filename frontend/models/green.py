"""
Trees, bushes and hedges in three sizes, for copying many times.
q 0: every leaf a leaf. q 1: large leaves round soft hearts. q 2: a few leafy lumps.
blender -b -P models/green.py -- <raw out> [draft] [only=round,pine]
"""
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import kit  # noqa: E402
import plants as P  # noqa: E402
from folk import _Shift  # noqa: E402
from kit import TAU, Tone, lin  # noqa: E402

BLOSSOM = (0xd9728f, 0xf4a7c0, 0xffe0ea)
HEDGE = (0x2f6a2c, 0x4f9438, 0x86bd52)


def lump(m, c, r, hue, sy=0.9, seg=8, rings=5, tone=P.LEAF):
    """A leafy lump: uneven, darker below, lighter on top."""
    t = np.linspace(-math.pi / 2, math.pi / 2, rings + 1)
    a = np.linspace(0, TAU, seg + 1)
    n = np.stack([np.cos(t)[:, None] * np.cos(a), np.sin(t)[:, None] * np.ones_like(a), np.cos(t)[:, None] * np.sin(a)], -1)
    k = m.rng.random((rings + 1, seg + 1))
    k[:, -1] = k[:, 0]
    k[0], k[-1] = k[0, 0], k[-1, 0]
    Q = n * (r * (0.86 + 0.28 * k))[..., None] * (1, sy, 1) + np.asarray(c)
    dark, mid, light = (lin(h) for h in hue)
    u = np.clip(0.42 + n[..., 1:2] * 0.42 + (k[..., None] - 0.5) * 0.3, 0, 1)
    C = np.where(u < 0.5, dark + (mid - dark) * u * 2, mid + (light - mid) * (u * 2 - 1))
    i = np.arange((rings + 1) * (seg + 1)).reshape(rings + 1, seg + 1)
    f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    PP, N = Q.reshape(-1, 3), n.reshape(-1, 3)
    UV = np.stack([np.repeat(a[None] * r * 0.5, rings + 1, 0), np.repeat(t[:, None] * r * 0.5, seg + 1, 1)], -1).reshape(-1, 2)
    m.add(PP, N, UV, kit._drop(PP, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])), tone, C=C.reshape(-1, 3))


def crown(m, q, ends, hue, size, dense=1.0, sy=0.9):
    """Clusters at each end: thousands of leaves, or lumps with a coat of large ones."""
    for c, r in ends:
        if q == 0:
            P.clump(m, c, r, int(150 * r * r * dense), size, hue, sy=sy, core=0.55)
        else:
            # (The heart is dark and small, so it reads as the shade between leaves, never as a ball.)
            lump(m, c, r * (0.6 if q == 1 else 1.0), (hue[0], hue[0], hue[1]) if q == 1 else hue, sy, *((7, 4) if q == 1 else (6, 4)))
            if q == 1:
                P.clump(m, c, r * 1.05, int(44 * r * r * dense) + 8, size * 1.62, hue, sy=sy, inner=0.55)


def stem(m, q, top, r, tone, lean=(0, 0), flare=1.5):
    y = np.array([0, 0.12, 0.4, 1.0, 2.0, 3.0]) / 3.0 * top if q == 0 else np.array([0, 0.15, 1.0]) * top
    k = np.linspace(0, 1, len(y))
    path = np.stack([lean[0] * k ** 2, y, lean[1] * k ** 2], 1)
    P.trunk(m, path, r * (1 - 0.35 * k), tone, seg=(14, 7, 5)[q], roots=5, flare=flare if q < 2 else 1.1, rough=0.1 if q == 0 else 0)
    return path[-1]


def round_(m, q):
    top = stem(m, q, 3.1, 0.34, P.BARK, (0.12, -0.08))
    ends = [(top + (0.1, 2.3, -0.1), 1.35), (top + (0.3, 1.0, 0.4), 1.3)]
    n = 6 if q < 2 else 3
    for i in range(n):
        a = i / n * TAU + 0.4
        e = top + np.array([math.cos(a) * 1.5, 0.75 + 0.75 * (i % 2), math.sin(a) * 1.5])
        if q < 2:
            P.branches(m, top - (0, 0.2, 0), e, 0.14, 0.05, P.BARK, k=5 if q == 0 else 3, seg=7 if q == 0 else 4)
        ends.append((e + (0, 0.15, 0), (1.12 if q < 2 else 1.6)))
    crown(m, q, ends, P.GREEN, 0.4)


def blossom(m, q):
    top = stem(m, q, 2.2, 0.26, Tone(0x5d4336, "bark", 0.9), (-0.2, 0.1))
    ends = [(top + (0, 1.9, 0), 1.15)]
    n = 6 if q < 2 else 3
    for i in range(n):
        a = i / n * TAU
        e = top + np.array([math.cos(a) * 1.55, 0.7 + 0.5 * (i % 2), math.sin(a) * 1.55])
        if q < 2:
            P.branches(m, top - (0, 0.3, 0), e, 0.12, 0.04, Tone(0x5d4336, "bark", 0.9), k=5 if q == 0 else 3, seg=6 if q == 0 else 4)
        ends.append((e, 1.0 if q < 2 else 1.4))
    crown(m, q, ends, BLOSSOM, 0.34, 1.15)


def birch(m, q):
    top = stem(m, q, 6.6, 0.2, P.BIRCH, (0.3, 0.15), 1.3)
    ends = []
    n = (13, 9, 4)[q]
    for i in range(n):
        h = 2.6 + i * (4.4 / n)
        k = h / 6.6
        at = np.array([0.3 * k * k, h, 0.15 * k * k])
        a = i * 2.4
        L = (1.35 - abs(i / n - 0.35) * 1.0)
        e = at + np.array([math.cos(a) * L, 0.55, math.sin(a) * L])
        if q == 0:
            P.branches(m, at, e, 0.05, 0.02, P.BIRCH, k=4, seg=5)
        ends.append((at + (e - at) * 0.75, (0.72, 0.8, 1.25)[q]))
    ends.append((top + (0, 0.5, 0), (0.62, 0.7, 0.8)[q]))
    crown(m, q, ends, P.LIME, 0.26, 1.7, sy=1.1)


def pine(m, q):
    P.trunk(m, np.array([[0, y, 0] for y in ((0, 0.12, 0.6, 4, 8.2) if q == 0 else (0, 4, 8.2))], float), np.array((0.3, 0.29, 0.26, 0.15, 0.02) if q == 0 else (0.3, 0.15, 0.02)), P.PBARK, seg=(12, 6, 4)[q], roots=4)
    tone = Tone(0x2f6b3c, "pine", 0.7, skin="leaf")
    dark, mid, light = (lin(h) for h in (0x235539, 0x3c824c, 0x86bd68))
    tiers = (12, 8, 5)[q]
    for i in range(tiers):  # skirts of needles, each hanging over the one below
        k = i / tiers
        h, R = 1.0 + k * 7.0, 2.35 * (1 - k) ** 0.9 + 0.25
        seg = (22, 11, 7)[q]
        H = 7.0 / tiers * 1.9
        a = np.linspace(0, TAU, seg + 1) + i * 0.7
        out = R * (1 + 0.16 * np.where(np.arange(seg + 1) % 2, 1, -1) * (q < 2))
        out[-1] = out[0]
        rows = [(0.0, H, 1.0), (0.55, H * 0.45, 0.62), (1.0, 0.0, 0.3)]
        Q, N, C = [], [], []
        for r, y, s in rows:
            jag = (np.where(np.arange(seg + 1) % 2, -0.16, 0.1) if r == 1.0 and q < 2 else 0) * np.ones(seg + 1)
            Q.append(np.stack([np.cos(a) * out * r, h + y + jag, np.sin(a) * out * r], -1))
            N.append(np.stack([np.cos(a), np.full(seg + 1, 0.8), np.sin(a)], -1))
            t = np.where(np.arange(seg + 1) % 2, 0.75, 0.35)[:, None] + 0.3 * (1 - s) - 0.15
            C.append(np.where(t < 0.5, dark + (mid - dark) * np.clip(t, 0, 1) * 2, mid + (light - mid) * np.clip(t * 2 - 1, 0, 1)))
        Q, N, C = np.array(Q), np.array(N), np.array(C)
        idx = np.arange(3 * (seg + 1)).reshape(3, seg + 1)
        f = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
        PP = Q.reshape(-1, 3)
        m.add(PP, N.reshape(-1, 3), PP[:, :2] * 0.5, kit._drop(PP, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])), tone, C=C.reshape(-1, 3))
        if q == 0:  # sprays of needles over the skirt
            n = int(46 * R)
            b = m.rng.random(n) * TAU
            r = R * (0.35 + 0.68 * m.rng.random(n) ** 0.7)
            at = np.stack([np.cos(b) * r, h + H * (1 - r / (R * 1.05)) * 0.95 + 0.04, np.sin(b) * r], 1)
            d = np.stack([np.cos(b), np.full(n, -0.35), np.sin(b)], 1)
            u = np.clip(m.rng.random((n, 1)) * 0.6 + 0.4, 0, 1)
            P.leaves(m, at, d, 0.5, mid + (light - mid) * (u - 0.3), long=2.6, fold=0.2, soft=d + (0, 1.1, 0), tone=tone, droop=0.15)


def bush(m, q):
    ends = [((0, 0.55, 0), 0.8), ((0.55, 0.45, 0.2), 0.6), ((-0.5, 0.42, -0.1), 0.62)][: 3 if q < 2 else 1]
    crown(m, q, ends, P.GREEN, 0.26, 1.6)
    if q == 0:
        for c, r in ends:
            P.dots(m, c, r, P.FLOWERS, 5)


def hedge(m, q):
    """A clipped run four units long; copies stand end to end."""
    tone = Tone(0xffffff, "turf", 0.95)
    dark, mid = lin(HEDGE[0]), lin(HEDGE[1])
    m.box(-2, 0, -0.42, 4, 1.02, 0.84, Tone(HEDGE[1], "turf", 0.95), b=0.12, n=1 if q < 2 else 0, cut=0.6 if q == 0 else 0)
    if q == 2:
        return
    n = 520 if q == 0 else 60
    side = m.rng.integers(0, 3, n)
    u, v = m.rng.random(n), m.rng.random(n)
    at = np.where((side == 2)[:, None], np.stack([u * 4 - 2, 1.02 + 0 * u, v * 0.84 - 0.42], 1), np.stack([u * 4 - 2, v * 1.0 + 0.02, np.where(side == 0, 0.42, -0.42)], 1))
    d = np.where((side == 2)[:, None], [0, 1.0, 0], np.stack([0 * u, 0.25 + 0 * u, np.where(side == 0, 1.0, -1.0)], 1)) + m.rng.normal(size=(n, 3)) * 0.6
    t = np.clip(at[:, 1:2] * 0.7 + m.rng.random((n, 1)) * 0.5, 0, 1)
    P.leaves(m, at, d, 0.2 if q == 0 else 0.42, np.where(t < 0.6, dark + (mid - dark) * t / 0.6, mid + (lin(HEDGE[2]) - mid) * (t - 0.6) / 0.4), long=1.5, soft=d + (0, 0.5, 0))


KINDS = {"round": round_, "birch": birch, "pine": pine, "blossom": blossom, "bush": bush, "hedge": hedge}


def export(out, draft=False, only=None):
    t0 = time.time()
    names = [k for k in KINDS if not only or k in only]
    for q in (0, 1, 2):
        kit.fresh()
        obs = []
        for i, name in enumerate(names):
            m = kit.Model(70 + i)
            m.pivots["body"] = np.array([i * 30.0, 0, 0])
            KINDS[name](_Shift(m, i * 30.0), q)
            ob = m.objects(name)["body"]
            print(f"   {name}{q}", len(ob.data.polygons), flush=True)
            obs.append(ob)
        bpy.ops.mesh.primitive_plane_add(size=3000, location=(0, 0, 0))
        kit.shade_corners(obs, 24 if draft else 96)
        kit.save(obs, f"{out}/green{q}.glb")
        print("== green", q, f"{time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    export(a[0], "draft" in a, next((v[5:].split(",") for v in a if v.startswith("only=")), None))
