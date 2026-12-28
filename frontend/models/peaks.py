"""
Mountains with a real shape (after phase 38): summits with ridges running down from them, saddles between, gullies worn by
water, scree at the foot. Worked out once on a fine grid, then kept only as many corners as the eye can use.
What each corner carries for the shader (lux.ts, "crag"): red = how much of the key light reaches it past the other ridges,
green = how much snow gathers there, blue = how far off it stands (0 near, 1 the faint last range), alpha = open sky above it.

  python peaks.py            draws the height map and the light on it as a picture, to look at the shape alone
"""
import math

import numpy as np

# Where the key light comes from in the game, by day and by night: from your left, a little in front, not high (sky.ts).
SUN = np.array([-0.80, 0.70, 0.50]) / np.linalg.norm([0.80, 0.70, 0.50])


def noise(x, y, seed):
    """Smooth noise, -1 to 1, a feature about 1 across; the same every time."""
    i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = x - i, y - j

    def grad(a, b, dx, dy):
        h = (a * 374761393 + b * 668265263 + seed * 974634777) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        t = (h ^ (h >> 16)) / 4294967296.0 * 2 * math.pi
        return np.cos(t) * dx + np.sin(t) * dy

    s = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    u, v = s(fx), s(fy)
    a = grad(i, j, fx, fy) * (1 - u) + grad(i + 1, j, fx - 1, fy) * u
    b = grad(i, j + 1, fx, fy - 1) * (1 - u) + grad(i + 1, j + 1, fx - 1, fy - 1) * u
    return (a * (1 - v) + b * v) * 1.5


def ridged(x, y, seed, octaves=5, rough=0.5):
    """Noise folded so that it has sharp crests: each finer one is strongest on the crests of the one before."""
    out, amp, w, total = 0.0, 1.0, 1.0, 0.0
    for o in range(octaves):
        n = (1 - np.abs(noise(x * 2 ** o + o * 13.7, y * 2 ** o - o * 7.3, seed + o))) ** 2
        out = out + n * w * amp
        total += amp
        w = np.clip(n * 1.6, 0, 1)
        amp *= rough
    return out / total


def summit(x, z, px, pz, h, wide, seed, arms=4, lean=0.0):
    """One mountain: straight faces between ridges that run down from its top, steeper high up."""
    dx = x - px + noise(x / 60, z / 60, seed + 5) * 9
    dz = (z - pz) * 1.05 + noise(x / 60, z / 60, seed + 6) * 9
    r = np.hypot(dx, dz) + 1e-6
    a = np.arctan2(dz, dx) + lean + noise(r / 75, r * 0 + seed, seed + 7) * 0.5
    # (Between two ridges a face falls away faster than along either.)
    face = 1 - np.abs(np.sin(a * arms / 2)) ** 0.8
    k = r / (wide * (0.62 + 0.72 * face))
    return h * (1 - k) / (1 + 0.35 * k)


def wear(H, step, drops, seed, life=70):
    """Rain: drops run down, take rock where they are fast and leave it where they slow. Gullies and fans come out of it."""
    rng = np.random.default_rng(seed)
    nz, nx = H.shape
    H = H.copy()
    batch = 6000
    for _ in range(drops // batch):
        x, z = rng.uniform(1, nx - 2.01, batch), rng.uniform(1, nz - 2.01, batch)
        vx = vz = np.zeros(batch)
        speed, water, load = np.ones(batch), np.ones(batch), np.zeros(batch)
        on = np.ones(batch, bool)
        for _ in range(life):
            i, j = x.astype(int), z.astype(int)
            u, v = x - i, z - j
            a, b, c, d = H[j, i], H[j, i + 1], H[j + 1, i], H[j + 1, i + 1]
            gx, gz = (b - a) * (1 - v) + (d - c) * v, (c - a) * (1 - u) + (d - b) * u
            here = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
            vx, vz = vx * 0.15 - gx * 0.85, vz * 0.15 - gz * 0.85
            n = np.hypot(vx, vz) + 1e-9
            vx, vz = vx / n, vz / n
            x2, z2 = x + vx, z + vz
            on &= (x2 > 1) & (x2 < nx - 2.01) & (z2 > 1) & (z2 < nz - 2.01)
            x2, z2 = np.where(on, x2, x), np.where(on, z2, z)
            i2, j2 = x2.astype(int), z2.astype(int)
            u2, v2 = x2 - i2, z2 - j2
            there = H[j2, i2] * (1 - u2) * (1 - v2) + H[j2, i2 + 1] * u2 * (1 - v2) + H[j2 + 1, i2] * (1 - u2) * v2 + H[j2 + 1, i2 + 1] * u2 * v2
            fall = here - there
            can = np.maximum(fall / step, 0.02) * speed * water * 2.6
            give = np.where(fall < 0, np.minimum(-fall, load), np.maximum(load - can, 0) * 0.25)
            take = np.where(fall > 0, np.minimum((can - load).clip(0) * 0.22, fall * 0.8), 0)
            q = np.where(on, give - take, 0)
            for jj, ii, w in ((j, i, (1 - u) * (1 - v)), (j, i + 1, u * (1 - v)), (j + 1, i, (1 - u) * v), (j + 1, i + 1, u * v)):
                np.add.at(H, (jj, ii), q * w * 0.5)
            load = load - np.where(on, q, 0)
            speed = np.sqrt(np.maximum(speed ** 2 + fall * 0.35, 0.01)).clip(0, 4)
            water *= 0.975
            x, z = x2, z2
    return H


def look(H, step, x, z):
    """How high the map is between its squares."""
    nz, nx = H.shape
    x, z = np.clip(x, 0, nx - 1.001), np.clip(z, 0, nz - 1.001)
    i, j = x.astype(int), z.astype(int)
    u, v = x - i, z - j
    return H[j, i] * (1 - u) * (1 - v) + H[j, i + 1] * u * (1 - v) + H[j + 1, i] * (1 - u) * v + H[j + 1, i + 1] * u * v


def light(H, step):
    """For each square: how much of the key light gets past the other ridges (a soft edge), and how much sky it sees."""
    nz, nx = H.shape
    Z, X = np.mgrid[0:nz, 0:nx].astype(float)
    flat = math.hypot(SUN[0], SUN[2])
    up = SUN[1] / flat

    def over(dx, dz, far, n):
        best = np.full(H.shape, -9.0)
        for k in range(1, n + 1):
            d = far * (k / n) ** 1.6
            best = np.maximum(best, (look(H, step, X + dx * d / step, Z + dz * d / step) - H) / d)
        return best

    b = over(SUN[0] / flat, SUN[2] / flat, 260.0, 26)
    sun = np.clip((up - b) / 0.16 + 0.5, 0, 1)
    sky = 0
    for k in range(12):
        a = k / 12 * 2 * math.pi
        sky = sky + 1 / np.sqrt(1 + np.maximum(over(math.cos(a), math.sin(a), 70.0, 7), 0) ** 2)
    return sun * sun * (3 - 2 * sun), sky / 12


def soften(A, n=1):
    for _ in range(n):
        B = np.pad(A, 1, mode="edge")
        A = (B[:-2, 1:-1] + B[2:, 1:-1] + B[1:-1, :-2] + B[1:-1, 2:] + 4 * B[1:-1, 1:-1]) / 8
    return A


class Range:
    """A stretch of mountains from x0 to x1, z0 (behind) to z1 (towards you)."""

    def __init__(s, x0, x1, z0, z1, step, tops, seed, crags=26.0, drops=0, saddle=0.5, floor=-14.0, arms=(3, 4, 5, 4), shape=None, rough=1.0, life=70):
        s.x0, s.z0, s.step = x0, z0, step
        nx, nz = int((x1 - x0) / step) + 1, int((z1 - z0) / step) + 1
        Z, X = np.mgrid[0:nz, 0:nx].astype(float)
        X, Z = x0 + X * step, z0 + Z * step
        H = np.full(X.shape, -1e3) if shape is None else shape(X, Z)
        for i, (px, pz, h, w) in enumerate(tops):
            H = np.maximum(H, summit(X, Z, px, pz, h, w, seed + i * 11, arms[i % len(arms)], i * 1.3))
        # The crest that joins them, lower between two tops.
        for (ax, az, ah, aw), (bx, bz, bh, bw) in zip(tops, tops[1:]):
            L = math.hypot(bx - ax, bz - az)
            t = np.clip(((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / L ** 2, 0, 1)
            d = np.hypot(X - ax - t * (bx - ax), Z - az - t * (bz - az)) + noise(X / 45, Z / 45, seed + 40) * 8
            crest = (ah + (bh - ah) * t) * (1 - (1 - saddle) * np.sin(math.pi * t) ** 0.8)
            H = np.maximum(H, crest - np.abs(d) * 1.05)
        tall = np.clip(H / max([t[2] for t in tops] or [H.max()]), 0, 1)
        r = ridged(X / 120, Z / 120, seed + 60, 4, 0.42)
        H = H + (r - 0.42) * crags * 2.1 * (0.25 + tall) * rough + noise(X / 21, Z / 21, seed + 70) * crags * 0.06 * (0.3 + tall)
        if drops:
            H = wear(H, step, drops, seed, life)
        # Nothing ends in the air: the edges lie under the ground.
        edge = np.minimum.reduce([(X - x0) / 60, (x1 - X) / 60, (Z - z0) / 40, (z1 - Z) / 26]).clip(0, 1)
        s.H = np.maximum(H, floor) * edge + floor * (1 - edge)
        s.X, s.Z = X, Z
        s.sun, s.sky = light(s.H, step)
        # Snow gathers in hollows and slides off what sticks out.
        hollow = soften(s.H, 10) - s.H
        s.snow = np.clip(0.5 + hollow / (step * 1.7), 0, 1)

    def at(s, F, x, z):
        return look(F, s.step, (np.asarray(x, float) - s.x0) / s.step, (np.asarray(z, float) - s.z0) / s.step)


def alps():
    """The snowy town's: the big peaks. (px, pz, height, half width)"""
    return Range(-1170, 1170, -960, -546, 3.0, [
        (-1090, -800, 150, 170), (-930, -790, 215, 190), (-770, -815, 172, 150), (-600, -785, 262, 200), (-450, -815, 196, 150), (-318, -775, 236, 165),
        (-170, -805, 150, 130), (-40, -780, 206, 150), (95, -815, 158, 130), (232, -780, 228, 165), (372, -812, 182, 140), (520, -775, 286, 205), (690, -812, 190, 160), (860, -785, 240, 185), (1040, -810, 170, 170),
    ], 3, crags=30, drops=180000)


def faint():
    """The last range: only its outline and its big faces are seen."""
    return Range(-1500, 1500, -1400, -900, 9.0, [
        (-1380, -1180, 184, 230), (-1130, -1160, 264, 250), (-880, -1190, 208, 210), (-660, -1160, 282, 250), (-420, -1180, 240, 210), (-210, -1165, 214, 200), (-20, -1180, 264, 230),
        (190, -1165, 226, 210), (400, -1185, 272, 230), (640, -1165, 240, 220), (860, -1180, 298, 260), (1120, -1165, 232, 230), (1370, -1180, 256, 240),
    ], 90, crags=44, drops=24000, saddle=0.62)


def woods():
    """Lower shoulders in front of the peaks, for the pine woods to stand on."""
    tops = [(-1080, -640, 118, 190), (-900, -610, 150, 200), (-700, -640, 112, 170), (-500, -612, 146, 190), (-300, -640, 104, 160), (-120, -625, 122, 160), (60, -645, 98, 150), (240, -615, 134, 180), (440, -640, 108, 160), (640, -610, 152, 200), (840, -635, 124, 180), (1040, -620, 140, 190)]
    return Range(-1170, 1170, -790, -450, 6.0, tops, 200, crags=13, saddle=0.7, arms=(2, 3, 2))


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tables():
    """The desert's: red table rocks with a foot of broken stone, standing in the last dunes. (x, z, height, how wide, how long)"""
    rocks = [(-760, -640, 96, 88, 1.5), (-470, -760, 124, 78, 1.0), (-340, -800, 84, 30, 1.0), (-60, -900, 92, 70, 1.8), (150, -780, 128, 72, 1.2), (262, -720, 82, 24, 1.0), (560, -700, 112, 84, 1.7), (720, -800, 134, 60, 1.0), (960, -720, 96, 96, 1.6), (-1010, -800, 118, 74, 1.2)]

    def shape(X, Z):
        H = np.full(X.shape, -6.0)
        for i, (px, pz, h, r, long) in enumerate(rocks):
            a = np.arctan2(Z - pz, X - px)
            d = np.hypot((X - px) / long, (Z - pz) * 1.1) + noise(X / 34, Z / 34, 500 + i) * r * 0.22 + noise(X / 13, Z / 13, 520 + i) * r * 0.08 + np.sin(a * 3 + i) * r * 0.08
            k = r - d
            top = h * (1 + 0.05 * noise(X / 40, Z / 40, 540 + i)) - smooth(r * 0.5, 0, k) * h * 0.06
            # A foot of broken stone, a cliff, a shelf, a second cliff.
            H = np.maximum(H, top * (0.36 * smooth(-r * 0.75, r * 0.02, k) ** 1.4 + 0.34 * smooth(0, r * 0.08, k) + 0.30 * smooth(r * 0.2, r * 0.28, k)) - 5)
        return H

    return Range(-1170, 1170, -990, -520, 3.6, [], 310, crags=3, drops=60000, shape=shape, life=40)


def dunes():
    """Great dunes to the horizon: a long side the wind climbs and a short steep one, crests that wander."""
    def shape(X, Z):
        far = smooth(-500, -1000, Z)
        u = X / 210 + Z / 95 + noise(X / 260, Z / 180, 601) * 1.5
        f = u - np.floor(u)
        a = np.where(f < 0.72, f / 0.72, (1 - f) / 0.28)
        size = 0.45 + 0.55 * (noise(X / 190, Z / 120, 602) + 0.5)
        return -4 + (22 + 40 * far) * a ** 1.5 * size.clip(0.2, 1.2) + far * 16 + noise(X / 300, Z / 200, 603) * 14

    return Range(-1300, 1300, -1100, -470, 7.0, [], 600, crags=0, shape=shape)


def hills():
    """Behind the bazaar: dry hills, one after the other, with rock showing through on their steep sides."""
    return Range(-1170, 1170, -900, -500, 3.6, [
        (-1060, -720, 118, 260), (-840, -690, 150, 280), (-600, -730, 104, 240), (-390, -680, 164, 300), (-150, -730, 112, 240), (60, -690, 138, 270), (300, -735, 100, 240), (520, -680, 172, 310), (770, -725, 116, 250), (1000, -690, 150, 280),
    ], 700, crags=17, drops=70000, saddle=0.66)


def hills_far():
    return Range(-1500, 1500, -1400, -900, 10.0, [
        (-1330, -1160, 200, 330), (-1010, -1130, 262, 340), (-700, -1170, 190, 300), (-420, -1130, 250, 330), (-90, -1170, 214, 310), (220, -1130, 276, 350), (560, -1170, 200, 300), (860, -1130, 258, 340), (1240, -1160, 220, 330),
    ], 760, crags=30, drops=20000, saddle=0.7)


def isles():
    """The harbour's islands: a shore of rock, cliffs to the sea, a green back with woods on it."""
    land = [(-330, -700, 100, 34, 1.0), (-205, -800, 58, 24, 1.0), (130, -870, 128, 40, 1.2), (440, -720, 160, 58, 1.2), (690, -590, 170, 72, 1.1), (-610, -680, 156, 66, 1.2), (-900, -620, 170, 84, 1.0), (930, -760, 200, 96, 1.1)]

    def shape(X, Z):
        H = np.full(X.shape, -9.0)
        for i, (px, pz, r, h, long) in enumerate(land):
            d = np.hypot((X - px) / long, (Z - pz) * 1.9) + noise(X / 46, Z / 46, 820 + i) * r * 0.3 + noise(X / 17, Z / 17, 840 + i) * r * 0.08
            k = r - d
            hump = (0.42 + 0.58 * smooth(0, r * 0.9, k)) * (1 + 0.35 * noise(X / 60, Z / 40, 860 + i))
            H = np.maximum(H, -9 + (9 + h * hump) * smooth(-r * 0.03, r * 0.1, k) + 3 * smooth(-r * 0.12, 0, k))
        return H

    return Range(-1170, 1170, -1010, -440, 3.6, [], 800, crags=6, drops=30000, shape=shape, floor=-9.0, life=40)


def green():
    """Behind the village: wooded hills, and mountains of rock with a little snow on top."""
    return Range(-1170, 1170, -800, -440, 6.0, [
        (-1060, -640, 66, 240), (-820, -600, 84, 260), (-560, -640, 58, 220), (-330, -600, 76, 250), (-90, -640, 60, 230), (150, -605, 80, 260), (400, -640, 62, 230), (640, -600, 88, 270), (900, -640, 64, 240),
    ], 900, crags=7, saddle=0.68, arms=(2, 3, 2))


def green_far():
    return Range(-1300, 1300, -1160, -760, 4.4, [
        (-1150, -950, 150, 210), (-930, -930, 210, 230), (-720, -960, 160, 190), (-520, -930, 236, 240), (-300, -955, 172, 190), (-90, -935, 206, 220), (130, -960, 158, 190), (350, -930, 244, 240), (580, -955, 178, 200), (800, -935, 224, 230), (1050, -950, 170, 210),
    ], 960, crags=27, drops=110000, saddle=0.56)


# What stands round each place: (its name for the game, how it is made, how many triangles for most devices and for plain ones).
# "faint" gets more air than "near" (range.ts). `woods`: where trees grow (which range, how many tries, how thick, from how high to how high).
PLACES = {
    "snow": dict(ranges=[("near-peaks", alps, 34000, 9000), ("faint-peaks", faint, 5000, 2200), ("near-woods", woods, 7000, 2600)], woods=("near-woods", 9000, 0.36, 6, 130, 1.0)),
    "desert": dict(ranges=[("near-tables", tables, 22000, 6000), ("near-dunes", dunes, 16000, 5000)], woods=None),
    "bazaar": dict(ranges=[("near-hills", hills, 26000, 7000), ("faint-hills", hills_far, 6000, 2400)], woods=("near-hills", 7000, 0.3, 8, 120, 0.62)),
    "harbour": dict(ranges=[("near-isles", isles, 24000, 7000)], woods=("near-isles", 26000, 0.42, 9, 70, 0.6)),
    "village": dict(ranges=[("near-hills", green, 9000, 3000), ("faint-peaks", green_far, 26000, 7000)], woods=("near-hills", 9000, 0.42, 4, 90, 0.85)),
}


def export(out, place):
    """<out>/<place>-far1.glb and, for plain devices, -far2.glb: what stands beyond the last slope; and where its trees stand (-far.json)."""
    import json
    import os
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import bpy
    import kit

    what = PLACES[place]
    ranges = {name: (make(), many, few) for name, make, many, few in what["ranges"]}
    clean = kit.Tone(0xffffff, "clean", 0.9)
    for q in (1, 2):
        kit.fresh()
        obs = []
        for name, (r, *most) in ranges.items():
            nz, nx = r.H.shape
            P = np.stack([r.X, r.H, r.Z], -1).reshape(-1, 3)
            a = (np.arange(nz - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
            F = np.concatenate([np.stack([a, a + nx, a + nx + 1], 1), np.stack([a, a + nx + 1, a + 1], 1)])
            F = F[P[F, 1].max(1) > (-3 if place == "harbour" else -9)]
            me = bpy.data.meshes.new(name)
            me.from_pydata(P.tolist(), [], F.tolist())
            ob = bpy.data.objects.new(name, me)
            bpy.context.scene.collection.objects.link(ob)
            d = ob.modifiers.new("d", "DECIMATE")
            d.ratio = min(1, most[q - 1] / len(F))
            ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
            n = len(ev.vertices)
            P = np.empty(n * 3)
            ev.vertices.foreach_get("co", P)
            P = P.reshape(-1, 3)
            F = np.empty(len(ev.polygons) * 3, np.int32)
            ev.loops.foreach_get("vertex_index", F)
            F = F.reshape(-1, 3)
            used = np.unique(F)
            to = np.zeros(n, int)
            to[used] = np.arange(len(used))
            P, F, n = P[used], to[F], len(used)
            bpy.data.objects.remove(ob)
            e = r.step
            gx, gz = ((r.at(r.H, P[:, 0] + a_, P[:, 2] + b_) - r.at(r.H, P[:, 0] - a_, P[:, 2] - b_)) / (2 * e) for a_, b_ in ((e, 0), (0, e)))
            N = np.stack([-gx, np.ones(n), -gz], 1)
            N /= np.linalg.norm(N, axis=1, keepdims=True)
            get = lambda A: r.at(A, P[:, 0], P[:, 2])
            C = np.stack([get(r.sun), get(r.snow), np.full(n, float(name.startswith("faint"))), get(r.sky)], 1)
            # (An eighth is "crag", the shader's rock and snow: ground.ts SOFT.)
            M = np.tile([clean.mat[0], 0.9, 0.0, 8 / 32], (n, 1))
            obs.append(kit.make_mesh(name, P, N, np.stack([P[:, 0] / 3200 + 0.5, -P[:, 2] / 1600], 1), C, M, F, np.zeros(len(F)), ["solid"]))
            print("==", name, q, len(F), flush=True)
        kit.save(obs, f"{out}/{place}-far{q}.glb")
    # Trees, thick in some places and thin in others (range.ts builds them): x, y, z, size in hundredths.
    trees = []
    if what["woods"]:
        which, tries, thick, low, high, size = what["woods"]
        w, rng = ranges[which][0], np.random.default_rng(8)
        x0, x1, z0, z1 = w.X.min() + 30, w.X.max() - 30, w.Z.min() + 60, w.Z.max() - 14
        for x, z in rng.uniform((x0, z0), (x1, z1), (tries, 2)):
            y = float(w.at(w.H, x, z))
            here = 0.62 + 0.9 * noise(np.array(x / 120), np.array(z / 70), 77) - max(0, y - 84) / 90
            k, luck = rng.uniform(0.75, 1.4) * size, rng.random()
            steep = abs(float(w.at(w.H, x, z + 6)) - float(w.at(w.H, x, z - 6))) / 12
            if low <= y <= high and luck < here * thick and (steep < 0.8 or place == "snow"):
                trees += [round(x), round(y * 2) / 2, round(z), round(k * 100)]
    json.dump(trees, open(f"{out}/{place}-far.json", "w"), separators=(",", ":"))
    print("== trees", len(trees) // 4, flush=True)


if __name__ == "__main__" and "--" in __import__("sys").argv:
    import sys
    export(*sys.argv[sys.argv.index("--") + 1:][:2])
elif __name__ == "__main__":
    import sys
    import time
    import zlib
    import struct
    for name, f in [(f"{p}-{n}", f) for p in (sys.argv[2:] or PLACES) for n, f, *_ in PLACES[p]["ranges"]]:
        t = time.time()
        r = f()
        # Seen from the front: for each column, the nearest thing at every height.
        nz, nx = r.H.shape
        gx, gz = np.gradient(r.H, r.step)[::-1]
        n = np.stack([-gx, np.ones_like(gx), -gz], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        lit = np.clip(n @ SUN, 0, 1) * r.sun * 0.8 + 0.3 * r.sky
        hi = int(r.H.max()) + 8
        k = 1
        pic = np.full((hi * k, nx), 0.62)
        for j in range(nz):  # from behind to the front
            top = np.clip((r.H[j] * k), 0, hi * k - 1).astype(int)
            for x in range(nx):
                pic[: top[x], x] = lit[j, x] if top[x] else 0.62
        pic = np.repeat(pic[::-1], round(r.step), 1)
        img = (np.clip(pic, 0, 1) ** 0.7 * 255).astype(np.uint8)
        raw = b"".join(b"\0" + row.tobytes() for row in img)
        chunk = lambda c, d: struct.pack(">I", len(d)) + c + d + struct.pack(">I", zlib.crc32(c + d))
        open(f"{sys.argv[1]}/{name}.png", "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", img.shape[1], img.shape[0], 8, 0, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))
        print(name, r.H.shape, "highest", r.H.max().round(), f"{time.time() - t:.1f} s")
