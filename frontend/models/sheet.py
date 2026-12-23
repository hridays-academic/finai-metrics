"""Phase 30: the pixel pictures every model wears, 64 x 64, 32 pixels to a unit.

Each has a colour part (128 leaves the model's own colour alone) and a height
part (128 is level), so mortar sits back and grain catches the light.
`python3 sheet.py <out.png>` draws them side by side: colour left, height right.
"""
import struct
import sys
import zlib

import numpy as np

N = 64
LAYERS = [
    "plain", "brick", "stone", "planks", "wood", "slate", "asphalt", "paving", "concrete", "turf", "canvas", "denim", "knit", "bark", "birch", "seam",
    "rubber", "plaid", "dots", "parquet", "paper", "cobble", "leather", "gravel", "label", "stripe", "ripple", "leafvein", "pine", "kerb", "panel", "weave", "book", "clean",
]


def noise(seed, cells=8):
    """Smooth noise that meets itself at the edges."""
    r = np.random.default_rng(seed).random((cells, cells))
    t = np.arange(N) / N * cells
    i = t.astype(int)
    f = t - i
    f = f * f * (3 - 2 * f)
    a = lambda p, q: r[np.ix_((i + p) % cells, (i + q) % cells)]
    fy, fx = f[:, None], f[None]
    return (a(0, 0) * (1 - fy) + a(1, 0) * fy) * (1 - fx) + (a(0, 1) * (1 - fy) + a(1, 1) * fy) * fx


def grain(seed):
    return np.random.default_rng(seed).random((N, N))


def steps(v, n):
    """Pixel art keeps to a few shades."""
    return np.round(v * n) / n


Y, X = np.mgrid[0:N, 0:N]


def grey(v):
    return np.repeat(np.asarray(v, float)[..., None], 3, 2)


def courses(w, h, shift, seed, joint=1, vary=0.16, edge=0.1, chip=0.05, tint=0.05, joint_c=0.74):
    """Bricks, stones, slabs: rows of blocks, each its own shade, lit top edge, shaded bottom edge."""
    row = Y // h
    xx = (X + (row % 2) * shift) % N
    col = xx // w
    lx, ly = xx % w, Y % h
    r = np.random.default_rng(seed)
    v = r.random((N // h + 1, N // w + 1))[row, col]
    hue = r.random((N // h + 1, N // w + 1))[row, col] - 0.5
    k = 1 + (steps(v, 4) - 0.5) * vary
    ht = 0.62 + (steps(v, 3) - 0.5) * 0.08
    jt = (lx < joint) | (ly < joint)
    k = np.where(ly == h - 1, k + edge, k)
    k = np.where(ly == joint, k - edge, k)
    k = np.where(lx == joint, k + edge * 0.4, k)
    k = k + (grain(seed + 1) > 0.86) * -chip + (grain(seed + 2) > 0.9) * chip
    k = np.where(jt, joint_c, k)
    ht = np.where(jt, 0.3, ht + (grain(seed + 1) > 0.86) * -0.015)
    c = grey(k)
    c[..., 0] += np.where(jt, 0, hue * tint)
    c[..., 2] -= np.where(jt, -0.02, hue * tint)
    return c, ht


def picture(name):
    c, h = np.ones((N, N, 3)), np.full((N, N), 0.5)
    if name == "plain":
        g = steps(noise(3, 8), 4)
        c = grey(0.98 + g * 0.045 + (grain(4) > 0.93) * 0.02)
    elif name == "brick":
        c, h = courses(16, 8, 8, 11)
    elif name == "stone":
        c, h = courses(32, 16, 16, 21, vary=0.09, edge=0.08, chip=0.035, tint=0.03, joint_c=0.8)
    elif name == "paving":
        c, h = courses(32, 32, 0, 31, vary=0.12, edge=0.06, chip=0.05, tint=0.03, joint_c=0.7)
        c *= grey(0.97 + steps(noise(32, 16), 3) * 0.06)
    elif name == "kerb":
        c, h = courses(32, 64, 0, 33, vary=0.06, edge=0.05, chip=0.05, tint=0.02)
    elif name == "slate":
        w, hh = 16, 16
        row = Y // hh
        lx, ly = (X + (row % 2) * 8) % w, Y % hh
        r = np.random.default_rng(41).random((8, 8))
        v = r[row, ((X + (row % 2) * 8) % N) // w]
        k = 0.92 + steps(v, 4) * 0.2 + (ly / hh) * -0.12
        k = np.where(ly <= 1, k - 0.3, k)
        k = np.where((lx == 0), k - 0.26, k)
        k = np.where(ly == 2, k + 0.12, k)
        c = grey(k + (grain(42) > 0.9) * 0.05)
        c[..., 2] += v * 0.04
        h = 0.72 - ly / hh * 0.34 - (lx == 0) * 0.2
    elif name == "planks":
        w = 13
        i = np.minimum(X // w, 4)
        lx = X - i * w
        r = np.random.default_rng(51)
        v = r.random(6)[i]
        off = (r.random(6) * N).astype(int)[i]
        g = noise(52, 32)[(Y // 5 + off) % N, (X * 1 + i * 7) % N]
        k = 0.92 + v * 0.16 + (steps(g, 3) - 0.5) * 0.16
        end = (Y + off) % N
        k = np.where(lx == 0, 0.55, k)
        k = np.where(end == 0, 0.6, k)
        k = np.where(lx == 1, k + 0.07, k)
        nail = ((end == 3) | (end == N - 4)) & ((lx == 3) | (lx == w - 3))
        k = np.where(nail, 0.6, k)
        c = grey(k)
        c[..., 2] -= 0.05 * steps(g, 3)
        h = np.where((lx == 0) | (end == 0), 0.2, 0.58 + (steps(g, 3) - 0.5) * 0.12)
    elif name == "wood":
        warp = (noise(61, 4) * 7).astype(int)
        g = np.random.default_rng(62).random(N)[(X + warp) % N]
        g = (g + np.roll(g, 1, 1)) / 2
        k = 0.92 + steps(g, 4) * 0.16
        c = grey(k)
        c[..., 2] -= 0.03 * g
        h = 0.5 + (steps(g, 4) - 0.5) * 0.16
    elif name == "asphalt":
        g = grain(71)
        k = 0.96 + (g > 0.8) * 0.12 - (g < 0.15) * 0.12 + (steps(noise(72, 8), 3) - 0.5) * 0.08
        c = grey(k)
        h = 0.5 + (g > 0.8) * 0.045 - (g < 0.15) * 0.035
    elif name == "concrete":
        g = grain(81)
        c = grey(0.985 + (steps(noise(82, 8), 4) - 0.5) * 0.06 + (g > 0.95) * 0.018 - (g < 0.04) * 0.018)
    elif name == "turf":
        g = grain(91)
        n = steps(noise(92, 16), 4)
        k = 0.86 + n * 0.22 + (g > 0.75) * 0.1 - (g < 0.2) * 0.12
        c = grey(k)
        c[..., 0] += (n - 0.5) * 0.14
        h = 0.4 + n * 0.2 + (g > 0.75) * 0.14
    elif name == "canvas":
        k = 1 + np.where((X + Y) % 2 == 0, 0.02, -0.02) + (steps(noise(101, 8), 3) - 0.5) * 0.04
        c = grey(k)
        h = 0.5 + np.where((X + Y) % 2 == 0, 0.018, -0.018)
    elif name == "denim":
        d = (X + Y) % 4
        k = np.where(d == 0, 1.07, np.where(d == 1, 1.0, 0.96)) + (steps(noise(111, 8), 3) - 0.5) * 0.1
        c = grey(k)
        h = 0.5 + np.where(d == 0, 0.022, -0.01)
    elif name == "knit":
        lx, ly = X % 4, (Y + np.where(X % 4 < 2, X % 2, 1 - X % 2)) % 4
        k = np.where((lx == 0), 0.9, 1.01) - (ly == 0) * 0.06 + (ly == 2) * 0.04
        c = grey(k)
        h = 0.5 + np.where(lx == 0, -0.05, 0.03) - (ly == 0) * 0.035
    elif name == "bark":
        warp = (noise(131, 4) * 9).astype(int)
        g = np.random.default_rng(132).random(N)[(X + warp) % N]
        g2 = np.random.default_rng(133).random((8, N))[(Y // 8 + (X * 5) % 3) % 8, (X + warp) % N]
        v = steps(np.maximum(g, g2 * 0.8), 3)
        c = grey(0.68 + v * 0.44)
        c[..., 1] += (noise(134, 8) > 0.68) * 0.07
        h = 0.2 + v * 0.55
    elif name == "birch":
        k = 1.0 + (steps(noise(141, 8), 3) - 0.5) * 0.08
        r = np.random.default_rng(142)
        for _ in range(26):
            x0, y0, L = r.integers(0, N), r.integers(0, N), r.integers(3, 13)
            k[y0, (np.arange(L) + x0) % N] = 0.22 + r.random() * 0.2
            if L > 8:
                k[(y0 + 1) % N, (np.arange(L - 4) + x0 + 2) % N] = 0.32
        c = grey(k)
        h = np.where(k < 0.6, 0.32, 0.55)
    elif name == "seam":
        lx = X % 32
        k = 1.0 + (steps(noise(151, 8), 3) - 0.5) * 0.05
        k = np.where(lx == 0, 1.16, np.where(lx == 1, 0.78, k))
        c = grey(k)
        h = np.where(lx == 0, 0.95, 0.5)
    elif name == "rubber":
        g = grain(161)
        c = grey(0.96 + (g > 0.85) * 0.1 + (steps(noise(162, 8), 3) - 0.5) * 0.1)
    elif name == "plaid":
        a = ((X % 32) < 10)
        b = ((Y % 32) < 10)
        k = np.where(a & b, 0.46, np.where(a | b, 0.74, 1.12))
        thin = ((X % 32) == 20) | ((Y % 32) == 20)
        c = grey(k)
        c[thin] = (1.7, 1.62, 1.3)
        c *= grey(1 + np.where((X + Y) % 2 == 0, 0.03, -0.03))
        h = 0.5 + np.where((X + Y) % 2 == 0, 0.012, -0.012)
    elif name == "dots":
        c = grey(1 + np.where((X + Y) % 2 == 0, 0.02, -0.02))
        for ox, oy in ((4, 4), (12, 12)):
            d = np.maximum(np.abs((X % 16) - ox), np.abs((Y % 16) - oy))
            e = np.abs((X % 16) - ox) + np.abs((Y % 16) - oy)
            c[(d <= 1) & (e <= 1)] = (1.9, 1.86, 1.7)
    elif name == "parquet":
        w = 8
        blk = ((X // 32) + (Y // 32)) % 2
        a, b = np.where(blk == 0, X, Y), np.where(blk == 0, Y, X)
        i = (a % 32) // w + (X // 32) * 4 + (Y // 32) * 8
        v = np.random.default_rng(191).random(32)[i]
        g = noise(192, 32)[(b // 4) % N, (a * 3) % N]
        k = 0.88 + v * 0.2 + (steps(g, 3) - 0.5) * 0.1
        k = np.where((a % w == 0) | (b % 32 == 0), 0.62, k)
        c = grey(k)
        h = np.where((a % w == 0) | (b % 32 == 0), 0.35, 0.55)
    elif name == "paper":
        c = grey(np.where((X % 16) < 8, 1.0, 0.94))
        d = np.abs((X % 16) - 4) + np.abs((Y % 16) - 8)
        c[d <= 1] = 0.84
    elif name == "cobble":
        c, h = courses(12, 10, 6, 211, vary=0.24, edge=0.14, chip=0.07, tint=0.06, joint_c=0.55)
    elif name == "leather":
        k = 0.98 + (steps(noise(221, 32), 3) - 0.5) * 0.08
        seam = (X % 16 == 0)
        k = np.where(seam, 0.74, k)
        c = grey(k)
        h = np.where(seam, 0.2, 0.5 + 0.18 * np.sin((X % 16) / 16 * np.pi))
    elif name == "gravel":
        v = steps(noise(231, 32), 4)
        c = grey(0.76 + v * 0.46)
        h = 0.2 + v * 0.6
    elif name == "label":
        c = grey(np.ones((N, N)))
        c[(Y % 32) < 6] = 0.62
        c[((Y % 32) > 14) & ((Y % 32) < 17) & ((X % 32) > 6) & ((X % 32) < 26)] = 0.5
        c[((Y % 32) > 19) & ((Y % 32) < 21) & ((X % 32) > 6) & ((X % 32) < 20)] = 0.66
        d = np.hypot((X % 32) - 16, (Y % 32) - 26)
        c[d < 3] = 0.55
    elif name == "stripe":
        c = grey(np.where((Y % 12) < 5, 1.72, 1.0))
        c *= grey(1 + np.where((X + Y) % 2 == 0, 0.025, -0.025))
    elif name == "ripple":
        v = np.sin((X + noise(261, 4) * 20) / N * np.pi * 8) * 0.5 + 0.5
        c = grey(0.95 + steps(v, 4) * 0.1)
        h = 0.3 + steps(v, 4) * 0.4
    elif name == "leafvein":
        k = 0.98 + (steps(noise(271, 16), 3) - 0.5) * 0.14
        c = grey(k)
    elif name == "pine":
        c = grey(0.9 + steps(grain(281), 3) * 0.22)
    elif name == "panel":
        lx, ly = X % 64, Y % 64
        e = np.minimum(np.minimum(lx, 63 - lx), np.minimum(ly, 63 - ly))
        c = grey(np.where(e < 1, 0.7, 1.0) + (steps(noise(301, 8), 3) - 0.5) * 0.03)
        h = np.where(e < 1, 0.25, 0.5)
    elif name == "weave":
        a, b = (X // 4) % 2, (Y // 4) % 2
        k = np.where(a == b, 1.08, 0.86) - ((X % 4 == 0) | (Y % 4 == 0)) * 0.12
        c = grey(k)
        h = np.where(a == b, 0.66, 0.42)
    elif name == "book":
        i = X // 5
        r = np.random.default_rng(321)
        cols = r.random((14, 3)) * 1.1 + 0.5
        c = cols[i % 14].copy()
        c[X % 5 == 0] *= 0.5
        c[(Y % 32 == 5) | (Y % 32 == 24)] *= 1.35
        c[(Y % 32) > 29] = 0.25
    # (Row 0 is the bottom of the picture, as on the model.)
    return np.clip(c / 2, 0, 1), np.clip(h, 0, 1)


def sheet():
    out = []
    for n in LAYERS:
        c, h = picture(n)
        out.append(np.concatenate([c, grey(h)], 1))
    return (np.concatenate(out) * 255 + 0.5).astype(np.uint8)


def png(path, a):
    h, w = a.shape[:2]
    raw = b"".join(b"\0" + a[y].tobytes() for y in range(h))
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw, 9)) + ch(b"IEND", b""))


if __name__ == "__main__":
    png(sys.argv[1], sheet())
    print(len(LAYERS), "pictures")
