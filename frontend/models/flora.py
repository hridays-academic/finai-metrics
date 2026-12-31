"""
Phase 41: plants for the newer places. Every one is made of real leaves close up and of a few large ones further off.
"""
import math

import numpy as np

import kit
import plants as P
from green import crown, lump, stem  # noqa: F401
from kit import TAU, Tone


def _lin(*c):
    return [np.array(kit.lin(v)) for v in c]


def frond(s, tip, a, up, L, droop, hue=(0x2f6a34, 0x5fa044, 0xa8d060), wide=0.75, n=20, torn=0.0):
    """One long feathered leaf from `tip`, going off at angle a."""
    m = (9, 4, 2)[s.q]
    t = np.linspace(0, 1, m + 1)
    r = L * (t - 0.14 * t ** 3)
    y = L * (up * t - droop * t ** 2.1)
    sp = np.stack([np.cos(a) * r, y, np.sin(a) * r], 1) + tip
    side = np.array([-math.sin(a), 0, math.cos(a)])
    dark, mid, light = _lin(*hue)
    tone = Tone(hue[1], "pine", 0.6, skin="leaf")
    soft = np.array([0.25 * math.cos(a), 1.0, 0.25 * math.sin(a)])
    if s.q == 0:
        V, C, F = [], [], []
        for sg in (-1, 1):
            for j in range(n):
                f = 0.1 + 0.88 * j / n
                p = np.array([np.interp(f, t, sp[:, c]) for c in range(3)])
                q = np.array([np.interp(min(1, f + 0.11), t, sp[:, c]) for c in range(3)])
                w = wide * math.sin(min(1, f * 0.88 + 0.12) * math.pi) ** 0.6 + 0.1
                e = q + sg * side * w + (0, -(0.28 + torn * s.rng.random()) * w, 0)
                b = (q - p) * 0.55
                i = len(V) * 3
                V.append([p, p + b, e])
                C.append([dark + (mid - dark) * 0.7, mid, light])
                F.append([i, i + 1, i + 2] if sg < 0 else [i, i + 2, i + 1])
        V = np.array(V).reshape(-1, 3)
        s.add(V, np.tile(soft, (len(V), 1)), V[:, [0, 2]], np.array(F), tone, C=np.array(C).reshape(-1, 3))
        s.rod(sp + (0, 0.015, 0), 0.03, Tone(0x9aa84c, "clean", 0.6), seg=3, caps=False)
        return
    w = wide * np.sin(np.clip(t * 0.93 + 0.07, 0, 1) * math.pi) ** 0.6 + 0.03
    for sg in (-1, 1):
        Q = np.concatenate([sp, sp + sg * side * w[:, None] + np.stack([0 * t, -0.35 * w, 0 * t], 1)])
        F = []
        for j in range(m):
            q = [j, j + 1, m + 2 + j, m + 1 + j]
            F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if sg < 0 else [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
        C = np.concatenate([np.tile(dark + (mid - dark) * 0.6, (m + 1, 1)), np.tile(mid + (light - mid) * 0.5, (m + 1, 1))])
        s.add(Q, np.tile(soft, (len(Q), 1)), Q[:, [0, 2]], np.array(F), tone, C=C)


def coco(s, H=9.0, lean=2.6, L=3.9, n=17, hue=(0x2f7034, 0x5fa844, 0xb4d860)):
    """A coconut palm: a thin grey trunk in one long curve, wide drooping leaves, a bunch of green nuts."""
    k = np.linspace(0, 1, (13, 6, 3)[s.q])
    path = np.stack([lean * (1 - (1 - k) ** 1.6) * k ** 0.4, H * k ** 1.05, 0.25 * np.sin(k * 3)], 1)
    path[0] = (0, -0.1, 0)
    r = 0.2 - 0.07 * k + 0.16 * np.exp(-k * 14)
    if s.q == 0:
        r = r * (1 + 0.05 * np.where(np.arange(len(k)) % 2, 1, -1))
    s.rod(path, 1.0, Tone(0x9a8a74, "bark", 0.95), seg=(10, 5, 3)[s.q], scale=list(r))
    tip = path[-1]
    m = (n, 11, 7)[s.q]
    for i in range(m):
        u = i / m
        frond(s, tip, i * 2.39996 + s.rng.random() * 0.3, 0.95 - 1.15 * u + s.rng.random() * 0.1, L * (0.86 + 0.24 * math.sin(u * math.pi)), 0.68 + 0.35 * u, hue, 0.8, 17)
    if s.q < 2:
        for i in range(6):
            a = i * 1.05
            s.ball(tip[0] + math.cos(a) * 0.32, tip[1] - 0.3 - 0.12 * (i % 2), tip[2] + math.sin(a) * 0.32, 0.2, Tone([0x7a9a3c, 0xb08a3c, 0x8f6a3a][i % 3], "clean", 0.55), sy=1.15, seg=(8, 5)[s.q], rings=(6, 4)[s.q])
    s.lay(5.4, 5.4, H + 1.2)


def blade(s, base, a, up, L, W, hue, tear=0.0, bend=0.75):
    """One broad leaf (banana, taro): folded along its middle, bent over."""
    m = (7, 3, 2)[s.q]
    t = np.linspace(0, 1, m + 1)
    out = np.array([math.cos(a), 0, math.sin(a)])
    side = np.array([-math.sin(a), 0, math.cos(a)])
    sp = base + out * (L * t * 0.8)[:, None] + np.stack([0 * t, L * (up * t - bend * t ** 2.2), 0 * t], 1)
    w = W * np.sin(np.clip(t * 0.94 + 0.06, 0, 1) * math.pi) ** 0.55
    dark, mid, light = _lin(*hue)
    tone = Tone(hue[1], "leafvein", 0.5, skin="leaf")
    for sg in (-1, 1):
        j = 1 - tear * s.rng.random(m + 1)
        Q = np.concatenate([sp, sp + sg * side * (w * j)[:, None] + np.stack([0 * t, 0.16 * w, 0 * t], 1)])
        F = []
        for i in range(m):
            q = [i, i + 1, m + 2 + i, m + 1 + i]
            F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if sg < 0 else [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
        C = np.concatenate([np.tile(light, (m + 1, 1)), np.tile(mid + (dark - mid) * 0.3, (m + 1, 1))])
        s.add(Q, np.tile(0.4 * out + (0, 1, 0), (len(Q), 1)), Q[:, [0, 2]] * 0.6, np.array(F), tone, C=C)


def banana(s):
    """A clump of banana plants: soft trunks, huge torn leaves, one purple bud."""
    hue = (0x3f8a34, 0x6fb844, 0xb6e06c)
    for k, (x, z, h) in enumerate(((0, 0, 2.6), (0.8, 0.5, 1.9), (-0.7, 0.55, 1.5))):
        if k and s.q == 2:
            continue
        s.rod([(x, 0, z), (x + 0.05, h, z)], 0.17 - 0.02 * k, Tone(0x8fa85a, "bark", 0.8), seg=(9, 5, 3)[s.q], scale=[1.25, 0.7])
        for i in range((8, 6, 5)[s.q]):
            blade(s, np.array([x, h - 0.1, z]), i * 2.4 + k, 0.95 - 0.09 * i, 2.5 - 0.25 * k, 0.42, hue, 0.3)
    if s.q == 0:
        s.rod([(0, 2.5, 0), (0.5, 2.5, 0.2), (0.6, 1.8, 0.24)], 0.05, Tone(0x7a9a3c, "clean", 0.6), seg=5)
        s.ball(0.6, 1.6, 0.24, 0.16, Tone(0x7a2f5a, "clean", 0.5), sy=1.6, seg=8, rings=6)
        for i in range(10):
            a = i * 0.63
            s.rod([(0.58 + math.cos(a) * 0.12, 2.05 + (i % 2) * 0.16, 0.23 + math.sin(a) * 0.12), (0.58 + math.cos(a) * 0.24, 2.25 + (i % 2) * 0.16, 0.23 + math.sin(a) * 0.24)], 0.045, Tone(0xc8c83c, "clean", 0.5), seg=4)
    s.lay(3.6, 3.6, 4.2)


def hibiscus(s, hue=(0x2c6a34, 0x4a9440, 0x86c058), petals=(0xe8344f, 0xff8fb0, 0xffc83c), r=0.95):
    """A round flowering bush."""
    c = (0, r * 0.75, 0)
    if s.q == 0:
        P.clump(s.m, c, r, 230, 0.3, hue, sy=0.85, core=0.6)
    else:
        lump(s.m, c, r * 0.95, hue, 0.85, *((8, 5) if s.q == 1 else (6, 4)))
    n = (26, 12, 5)[s.q]
    u = P.shell(s.rng, n, 0.98) if hasattr(P, "shell") else None
    for i in range(n):
        a, e = i * 2.4, 0.15 + 1.2 * ((i * 0.618) % 1)
        d = np.array([math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e)])
        p = np.array(c) + d * r * np.array([1.02, 0.88, 1.02])
        t = Tone(petals[i % len(petals)], "clean", 0.6)
        if s.q == 0:
            P.flower(s.m, p, d, 0.15, petals[i % len(petals)])
        else:
            s.ball(*p, 0.12 if s.q == 1 else 0.17, t, seg=5, rings=3)
    s.lay(2 * r, 2 * r, 1.7 * r)


def rush(s, n=60, r=0.7, long=1.7, lo=(0.08, 0.24, 0.05), hi=(0.4, 0.55, 0.14), lean=0.25, slim=9, droop=0.3):
    """Grass that stands up in a tuft."""
    n = (n, n // 3, n // 8)[s.q]
    a = s.rng.random(n) * TAU
    q = np.sqrt(s.rng.random(n)) * r
    at = np.stack([np.cos(a) * q, 0 * a, np.sin(a) * q], 1)
    d = np.stack([np.cos(a) * lean, 0 * a + 1.3, np.sin(a) * lean], 1) + s.rng.normal(size=(n, 3)) * 0.12
    u = s.rng.random((n, 1))
    lo, hi = np.array(lo), np.array(hi)
    P.leaves(s.m, at, d, long * (1.0, 1.1, 1.3)[s.q], lo + (hi - lo) * u, long=(slim, slim * 0.65, slim * 0.4)[s.q], fold=0.15, droop=droop, soft=d)
    s.lay(r * 2.2, r * 2.2, long)


def cloudtree(s, hue, H=5.0, R=2.6, bark=Tone(0x5a4034, "bark", 0.95), size=0.3, dense=1.0, lean=(0.5, 0.1), k=9, flat=0.62, pads=True, r=0.24):
    """A garden tree: a bent trunk, long arms, the leaves or blossom lying on them in flat clouds."""
    top = stem(s.m, s.q, H * 0.52, r, bark, lean, 1.7)
    ends = []
    for i in range((k, k, 5)[s.q]):
        a = i * 2.39996 + 0.4
        u = i / k
        q = R * (0.35 + 0.65 * ((i * 0.618) % 1)) if pads else R * math.sqrt((i + 0.5) / k)
        p = np.array([top[0] + math.cos(a) * q, H * (0.58 + 0.36 * (1 - (q / R) ** 1.6)) + 0.25 * math.sin(i * 1.7), top[2] + math.sin(a) * q])
        ends.append((p, (0.3 + 0.13 * math.sin(i * 2.1)) * R * (1.15 if s.q == 2 else 1)))
        if s.q < 2:
            P.branches(s.m, top - np.array([0, 0.3 * (1 - u), 0]), p - np.array([0, 0.15, 0]), r * 0.5, r * 0.14, bark, 0.3, 6 if s.q == 0 else 3, 6 if s.q == 0 else 3)
    crown(s.m, s.q, ends, hue, size, dense, flat)
    s.lay(2 * R + 1, 2 * R + 1, H * 1.05)


def copse(s, hues, L=28.0, D=9.0, H=8.0, k=9, bark=Tone(0x5a4034, "bark", 0.95), flat=0.8, seed=0, leaf=0.55, dense=0.26):
    """A piece of a wood, long along x, for standing in rows far off (phase 46): crowns that overlap, tall and low, each with a lit top
    and a dark foot, on short trunks, with low bushes at its edge. Three colours at least, so no two crowns beside each other are one."""
    rnd = np.random.default_rng(seed + 11).random((k * 2, 6))
    for i in range(k):
        a = rnd[i]
        x = (i - (k - 1) / 2) * L / k + (a[0] - 0.5) * 1.6
        z = (a[1] - 0.5) * D * (1 if i % 2 else 0.6)
        h = H * (0.7 + 0.3 * a[2])
        r = 0.34 * H * (0.8 + 0.4 * a[3])
        hue = hues[int(a[4] * 97) % len(hues)]
        s.rod([(x, -0.3, z), (x + 0.2, h - r * 0.9, z)], (0.24, 0.24, 0.34)[s.q], bark, seg=(7, 4, 3)[s.q], caps=False)
        ends = [(np.array([x, h - r * flat, z]), r)]
        if s.q < 2:
            for j in range(3):
                b = a[5] * 6 + j * 2.1
                ends.append((np.array([x + math.cos(b) * r * 0.75, h - r * (1.15 + 0.2 * (j % 2)), z + math.sin(b) * r * 0.75]), r * 0.62))
            crown(s.m, s.q, ends, hue, leaf, dense, flat)
        else:
            lump(s.m, *ends[0], hue, flat, 6, 4)
            lump(s.m, (x + r * 0.75 * (1 if i % 2 else -1), h - r * 1.45, z + r * (0.5 if i % 3 else -0.5)), r * 0.72, hue, flat, 5, 3)
    for i in range((k, k, k // 2)[s.q]):  # what grows at its foot
        a = rnd[k + i]
        x, z = (i + 0.5 - (k, k, k // 2)[s.q] / 2) * L / (k, k, k // 2)[s.q], (1 if i % 2 else -1) * D * (0.3 + 0.2 * a[0])
        lump(s.m, (x, 0.35, z), 1.3 + a[1] * 0.9, (0x3f6f2e, 0x6ea33e, 0xa4cc62), 0.8, *((8, 5), (6, 4), (5, 3))[s.q])
    s.lay(L + 2, D + 4, H * 0.8)
