"""
The red canyon's houses (phase 41): split red stone and round timber, doors of turquoise and mustard, porches deep in
shade, rooms cut into boulders, a mill wheel on a mast, water tanks on legs. Grown: towers worn by the wind, layered like
the walls round them. Nothing here is a copy of a real building or of anyone's sacred house.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403

RED = [0xc27a62, 0xcf8f74, 0xdba98c, 0xb56b56, 0xe6c3a4, 0xc88468, 0xa8604e]  # (paler and pinker than brick: your building is the red one)
STONEW = Tone(0xffffff, "brick", 1.0)
ROCKR = Tone(0xc8603e, "stone", 0.95)
ROCKC = Tone(0xf0cfa4, "stone", 0.95)
ROCKD = Tone(0x9c3f2c, "stone", 0.95)
TIMBER = Tone(0x9a6a42, "wood", 0.85)
PALEW = Tone(0xc9a272, "planks", 0.85)
TURQ = Tone(0x22a39b, "planks", 0.6)
MUST = Tone(0xe8a92e, "planks", 0.6)
CREAMW = Tone(0xf7ead2, "planks", 0.7)
TINR = Tone(0x8f9aa0, "seam", 0.5, 0.35)
RUSTT = Tone(0xa85a38, "seam", 0.7, 0.2)
IRONB_ = Tone(0x3a3536, "clean", 0.6, 0.3)
SODR = Tone(0x9ea052, "turf", 0.95)


def beds(s, prof, seed=0, k=None, tones=None, wob=0.1, x=0.0, z=0.0, sq=1.0, turn=0.0):
    """Layered rock standing up: prof is [(radius, y), ...] from the ground, a colour for each bed; its outline is rough,
    the same wandering line all the way up, so the beds read as beds."""
    k = k or (26, 16, 9)[s.q]
    tones = tones or RED
    a = np.arange(k) / k * TAU
    R = 1 + wob * (np.sin(a * 2 + seed) + 0.7 * np.sin(a * 3 + seed * 2.3) + (0.6 * np.sin(a * 7 + seed * 1.7) + 0.4 * np.sin(a * 11 + seed) if s.q < 2 else 0)) / 1.6
    ct, st = math.cos(turn), math.sin(turn)
    line = lambda r: np.stack([x + (np.sin(a) * ct + np.cos(a) * sq * st) * R * r, z + (np.cos(a) * sq * ct - np.sin(a) * st) * R * r], 1)
    for i, ((r0, y0), (r1, y1)) in enumerate(zip(prof, prof[1:])):
        A, B = line(r0), line(r1)
        t = Tone(tones[i % len(tones)], "stone", 0.95)
        P, N, U, F = [], [], [], []
        for q in range(k):
            w = (q + 1) % k
            c = np.array([[A[q][0], y0, A[q][1]], [A[w][0], y0, A[w][1]], [B[w][0], y1, B[w][1]], [B[q][0], y1, B[q][1]]])
            n = np.cross(c[1] - c[0], c[2] - c[0])
            L = np.linalg.norm(n)
            if L < 1e-7:
                n = np.cross(c[2] - c[0], c[3] - c[0])
                L = np.linalg.norm(n)
                if L < 1e-7:
                    continue
            m = len(P) * 4
            P.append(c)
            N.append(np.tile(n / L, (4, 1)))
            U.append(np.stack([np.array([q, q + 1, q + 1, q]) / k * TAU * max(r0, r1) * 0.5, np.array([y0, y0, y1, y1]) * 0.5], 1))
            F.append(np.array([[m, m + 1, m + 2], [m, m + 2, m + 3]]))
        if P:
            s.add(np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(F), t)
    r, y = prof[-1]
    if r > 0.05:
        T = line(r)
        P = np.concatenate([[[x, y, z]], np.stack([T[:, 0], np.full(k, y), T[:, 1]], 1)])
        s.add(P, np.tile([0, 1.0, 0], (k + 1, 1)), P[:, [0, 2]] * 0.4, np.array([[0, 1 + i, 1 + (i + 1) % k] for i in range(k)]), Tone(tones[(len(prof) - 1) % len(tones)], "stone", 0.95))


def porch(s, x, y, z, w, out, tone=TINR, post=TIMBER, h=2.7, n=None):
    """A deep porch: round posts, a sloping roof, boards to walk on."""
    n = n or max(2, int(w / 2.6) + 1)
    for i in range(n):
        q = x - w / 2 + 0.15 + i * (w - 0.3) / (n - 1)
        s.rod([(q, y, z + out - 0.15), (q, y + h, z + out - 0.15)], 0.12, post, seg=(8, 5, 3)[s.q])
        if s.q == 0:
            for sg in (-1, 1):
                if 0 <= i + sg < n:
                    s.rod([(q, y + h - 0.6, z + out - 0.15), (q + sg * 0.5, y + h, z + out - 0.15)], 0.06, post, seg=5)
    s.box(x - w / 2, y + h, z + out - 0.25, w, 0.18, 0.2, post, n=0)
    a, b = np.array([x - w / 2 - 0.2, y + h + 0.95, z]), np.array([x - w / 2 - 0.2, y + h + 0.15, z + out + 0.25])
    d = np.array([w + 0.4, 0, 0])
    s.quad(b, b + d, a + d, a, tone, under=PALEW)
    s.box(b[0], b[1] - 0.1, b[2] - 0.02, w + 0.4, 0.12, 0.06, post, n=0)
    deck(s, x - w / 2, z, x + w / 2, z + out, y + 0.02, PALEW, 0.16)


def flatpoles(s, w, d, y, n=8, tone=TIMBER, cx=0.0, cz=0.0, out=0.55):
    """A flat roof of poles with their ends showing, earth and grass on top, a low stone edge."""
    if s.q < 2:
        for i in range(n):
            x = cx - w / 2 + (i + 0.5) * w / n
            s.rod([(x, y - 0.16, cz - d / 2 - out), (x, y - 0.16, cz + d / 2 + out)], 0.12, tone, seg=(8, 4)[s.q])
    s.box(cx - w / 2 - 0.2, y, cz - d / 2 - 0.2, w + 0.4, 0.24, d + 0.4, ROCKD, b=0.05, n=n_(s))
    s.box(cx - w / 2 + 0.1, y + 0.24, cz - d / 2 + 0.1, w - 0.2, 0.1, d - 0.2, SODR, n=0)


def boulderHome(s):
    """A house in a boulder: one great red rock with a front of glass and turquoise let into it, a chimney out of the top."""
    beds(s, [(4.7, 0), (4.95, 1.1), (4.9, 2.2), (4.95, 2.9), (4.6, 3.9), (4.1, 4.7), (3.2, 5.5), (1.9, 6.0)], 1.3, tones=[RED[3], RED[0], RED[1], RED[4], RED[0], RED[2], RED[1]], wob=0.06, sq=0.82)
    with s.at(0, 0, 3.3):
        s.m.slab(shape(0, 0, 6.4, 3.7, "low", s.q), 0.3, 0.95, ROCKC, b=0.08 if s.q == 0 else 0, r=0.0, n=1, bn=1)
        with s.at(0, 0, 1.27):
            s.pane(-1.75, 0.75, 1.9, 1.9, 0.0, "shop")
            s.pane(1.95, 0.75, 1.5, 1.9, 0.0, "room")
            s.box(0.0, 0, -0.02, 1.15, 2.4, 0.1, TURQ, b=0.03, n=n_(s))
            for x, w in ((-1.75, 1.9), (1.95, 1.5)):
                for q in (-0.5, 0, 0.5):
                    s.box(x + q * w - 0.06, 0.7, -0.02, 0.12, 2.0, 0.12, TURQ, n=0)
                s.box(x - w / 2 - 0.08, 0.62, -0.02, w + 0.16, 0.14, 0.24, TIMBER, n=0)
                s.box(x - w / 2 - 0.08, 2.65, -0.02, w + 0.16, 0.12, 0.14, TURQ, n=0)
    for i in range(4 if s.q < 2 else 0):
        s.box(-1.4 + 0.2 * i, 0, 4.6 + i * 0.36, 3.6 - 0.3 * i, 0.3 - i * 0.07, 0.4, ROCKC, b=0.03, n=n_(s))
    s.lathe([(0.55, 5.3), (0.5, 7.2), (0.62, 7.2), (0.62, 7.5), (0.34, 7.5)], ROCKD, r=0.02, n=1, seg=(12, 7, 5)[s.q])
    for x, z, r in ((-4.6, 2.7, 0.8), (4.7, 2.4, 0.65), (4.0, 3.5, 0.4)):
        beds(s, [(r, 0), (r * 1.05, r * 0.5), (r * 0.7, r * 1.1)], x, k=(11, 7, 5)[s.q], x=x, z=z)
    s.lay(10.4, 10.6, 7.6)


def porchHouse(s):
    """Red stone, one floor and a loft, a deep porch the whole way across under a tin roof, two chairs in the shade."""
    w, d = 10.4, 6.6
    storey(s, w, d, 0.3, 3.7, STONEW.but(c=0xc9684a), {"f": [door(0.4, 0.35, 1.2, 2.4, tone=TURQ), win(-3.0, 1.1, 1.5, 1.5, tone=TURQ, trim=ROCKC), win(3.4, 1.1, 1.5, 1.5, tone=TURQ, trim=ROCKC)], "r": [win(0, 1.2, 1.2, 1.4, tone=TURQ, trim=ROCKC)], "l": [win(0, 1.2, 1.2, 1.4, tone=TURQ, trim=ROCKC)], "b": [win(0, 1.2, 1.2, 1.4, tone=TURQ, trim=ROCKC)]}, cz=-1.0, trim=ROCKC)
    s.box(-w / 2 - 0.15, 0, -1.0 - d / 2 - 0.15, w + 0.3, 0.32, d + 0.3, ROCKD, b=0.05, n=n_(s), skip="y")
    roof(s, w, d, 3.7, 2.5, RUSTT, over=0.55, ridge=1, z=-1.0, under=TIMBER)
    for q in (-1, 1):
        gable(s, q * (w / 2 - 0.02), 3.7, -1.0, d, 2.4, CREAMW, q)
    porch(s, 0, 0.3, d / 2 - 1.0, w + 0.4, 2.3, TINR)
    s.box(-4.0, 0, -1.6, 1.0, 7.6, 1.0, ROCKR, b=0.06, n=n_(s), skip="y")
    s.box(-4.12, 7.6, -1.72, 1.24, 0.28, 1.24, ROCKC, b=0.04, n=n_(s))
    if s.q < 2:
        for x in (-2.0, -3.6):
            s.box(x - 0.35, 0.75, 3.0, 0.7, 0.08, 0.6, MUST, n=0)
            s.box(x - 0.35, 0.8, 2.95, 0.7, 0.75, 0.08, MUST, n=0)
            for a in (-0.3, 0.3):
                s.box(x + a - 0.04, 0.3, 3.0, 0.08, 0.5, 0.6, MUST, n=0)
        for x in (-4.9, 1.9, 4.9):
            pot_plant(s, x, 0.32, 4.1, 0.26, int(x * 2) % 3)
    s.lay(11.2, 10.4, 7.9)


def gable(s, x, y, z, d, h, tone, q):
    """A three-cornered wall end at x, looking to q's side."""
    a, b, c = np.array([x, y, z + d / 2 + 0.02]), np.array([x, y, z - d / 2 - 0.02]), np.array([x, y + h, z])
    P = np.array([a, b, c] if q > 0 else [b, a, c], float)
    for v, n in ((P, q), (P[::-1], -q)):
        s.add(v, np.tile([float(n), 0, 0], (3, 1)), v[:, [2, 1]] * 0.5, np.array([[0, 1, 2]]), tone)


def tradePost(s):
    """The store: a tall painted front with a round sign board, crates and rope under the porch, a balcony over it."""
    w, d = 9.4, 7.4
    storey(s, w, d, 0.3, 3.8, STONEW.but(c=0xb8523a), {"f": [shop(-2.6, 0.5, 2.9, 2.5, seed=31, roll=False), door(0.5, 0.35, 1.3, 2.5, tone=MUST), shop(3.0, 0.5, 2.2, 2.5, seed=33, roll=False)], "r": [win(0, 1.2, 1.2, 1.5, tone=MUST)], "l": [win(0, 1.2, 1.2, 1.5, tone=MUST)], "b": []}, cz=-1.0, trim=ROCKC)
    storey(s, w, d, 3.8, 7.0, CREAMW, {"f": [win(x, 4.6, 1.15, 1.6, tone=MUST) for x in (-3.2, -1.05, 1.05, 3.2)], "r": [win(0, 4.6, 1.1, 1.5, tone=MUST)], "l": [win(0, 4.6, 1.1, 1.5, tone=MUST)], "b": []}, cz=-1.0, deep=0.24, trim=TIMBER)
    zf = d / 2 - 1.0
    s.m.slab([(-w / 2 - 0.25, 7.0), (w / 2 + 0.25, 7.0), (w / 2 + 0.25, 8.3), (w / 4, 8.3), (w / 4, 9.3), (-w / 4, 9.3), (-w / 4, 8.3), (-w / 2 - 0.25, 8.3)], zf - 0.2, 0.3, CREAMW, b=0, r=0.0, n=1, bn=1)
    s.box(-w / 2 - 0.4, 8.25, zf - 0.28, w / 4 + 0.4, 0.2, 0.5, MUST, n=0)
    s.box(w / 4, 8.25, zf - 0.28, w / 4 + 0.4, 0.2, 0.5, MUST, n=0)
    s.box(-w / 4 - 0.15, 9.3, zf - 0.28, w / 2 + 0.3, 0.22, 0.5, MUST, n=0)
    with s.at(0, 8.1, zf + 0.12, rx=math.pi / 2):
        s.cyl(0, 0, 0, 0.85, 0.12, TURQ, seg=(24, 12, 7)[s.q], n=n_(s))
        s.cyl(0, 0.1, 0, 0.55, 0.06, CREAMW, seg=(20, 10, 6)[s.q], n=0)
    lid(s, w - 0.1, d - 0.3, 7.0, TINR, cz=-1.1)
    porch(s, 0, 0.3, zf, w + 0.5, 2.2, Tone(0x22a39b, "seam", 0.6), h=2.9)
    if s.q < 2:
        for i, (x, y, q) in enumerate(((-4.1, 0.34, 0.75), (-3.3, 0.34, 0.65), (-3.8, 1.09, 0.6), (4.1, 0.34, 0.7))):
            s.cbox(x, y, zf + 1.1, q, q, q, PALEW, b=0.03, n=n_(s))
        s.cyl(3.2, 0.34, zf + 1.0, 0.42, 0.95, TIMBER, seg=(14, 8)[s.q], n=n_(s))
    s.box(-w / 2, 0, -1.0 - d / 2, w, 0.32, d, ROCKD, n=0, skip="y")
    s.lay(10.6, 10.4, 9.6)


def millHouse_(s):
    """A stone house beside a tall timber mast with a wind wheel on it, pumping the town's water (the wheel turns: windrose)."""
    w, d = 7.6, 6.8
    storey(s, w, d, 0.2, 3.5, STONEW.but(c=0xe0a070), {"f": [door(-1.8, 0.25, 1.2, 2.4, "round", tone=TURQ), win(1.4, 1.0, 2.0, 1.6, tone=TURQ, trim=ROCKD)], "r": [win(0, 1.1, 1.2, 1.5, tone=TURQ, trim=ROCKD)], "l": [win(0, 1.1, 1.2, 1.5, tone=TURQ, trim=ROCKD)], "b": []}, cx=-2.0, trim=ROCKD)
    flatpoles(s, w, d, 3.6, 8, cx=-2.0)
    storey(s, 4.0, 4.2, 3.9, 6.4, STONEW.but(c=0xe0a070), {"f": [win(0, 4.6, 1.2, 1.3, tone=TURQ, trim=ROCKD)], "r": [win(0, 4.6, 1.0, 1.3, tone=TURQ, trim=ROCKD)], "l": [], "b": []}, cx=-3.4, cz=-1.0, trim=ROCKD)
    flatpoles(s, 4.0, 4.2, 6.5, 5, cx=-3.4, cz=-1.0)
    mx, H = 4.2, 11.4
    for a in (-1, 1):
        for b in (-1, 1):
            s.rod([(mx + a * 1.35, 0, b * 1.35), (mx + a * 0.32, H, b * 0.32)], 0.13, TIMBER, seg=(7, 4, 3)[s.q])
    for j in range(5 if s.q < 2 else 2):
        y = 1.6 + j * (2.1 if s.q < 2 else 4.6)
        r = 1.35 - (1.35 - 0.32) * y / H
        for a in range(4):
            t = a * math.pi / 2
            p, q = (math.cos(t + math.pi / 4) * r * 1.414, y, math.sin(t + math.pi / 4) * r * 1.414), (math.cos(t + 3 * math.pi / 4) * r * 1.414, y, math.sin(t + 3 * math.pi / 4) * r * 1.414)
            s.rod([(mx + p[0], y, p[2]), (mx + q[0], y, q[2])], 0.07, TIMBER, seg=(5, 3, 3)[s.q])
            if s.q == 0 and j < 4:
                r2 = 1.35 - (1.35 - 0.32) * (y + 2.1) / H
                s.rod([(mx + p[0], y, p[2]), (mx + math.cos(t + 3 * math.pi / 4) * r2 * 1.414, y + 2.1, math.sin(t + 3 * math.pi / 4) * r2 * 1.414)], 0.045, TIMBER, seg=4)
    s.cyl(mx, H - 0.1, 0, 0.42, 0.3, IRONB_, seg=(10, 7, 5)[s.q], n=n_(s))
    s.rod([(mx, H + 0.35, 0.75), (mx, H + 0.35, -1.5)], 0.1, IRONB_, seg=(6, 4, 3)[s.q])
    s.box(mx - 0.04, H - 0.15, -2.6, 0.08, 1.0, 1.2, MUST, n=0)
    s.cyl(mx, 0, 0, 1.0, 0.9, ROCKR, seg=(16, 9, 6)[s.q], n=n_(s))
    s.cyl(mx, 0.86, 0, 0.8, 0.06, Tone(0x2fb0b8, "clean", 0.12), seg=(16, 9, 6)[s.q], n=0)
    s.lay(11.4, 8.4, 12.6)


def windrose(s):
    """The mill's wheel, facing +z, its middle at 0."""
    n = (18, 12, 8)[s.q]
    for i in range(n):
        a = i / n * TAU
        with s.at(0, 0, 0, rz=a):
            s.quad((-0.09, 0.45, 0.04), (0.09, 0.45, -0.04), (0.27, 1.95, -0.1), (-0.27, 1.95, 0.1), Tone([0xf7ead2, 0xe8a92e, 0x22a39b][i % 3], "clean", 0.5), under=CREAMW)
    for r in (1.1, 1.95):
        with s.at(0, 0, 0, rx=math.pi / 2):
            s.torus(0, 0, 0, r, 0.045, IRONB_, seg=(26, 14, 8)[s.q], tube=3)
    with s.at(0, 0, -0.1, rx=math.pi / 2):
        s.cyl(0, 0, 0, 0.28, 0.3, IRONB_, seg=(10, 6, 5)[s.q], n=0)
    s.lay(4, 0.4, 4)


def tankHouse(s):
    """A house under its water tank: a wide hooped barrel on thick posts, a room of planks between the legs, a ladder up."""
    r = 3.0
    for i in range(6):
        a = (i + 0.5) / 6 * TAU
        s.rod([(math.sin(a) * 3.5, 0, math.cos(a) * 3.5), (math.sin(a) * 2.7, 5.4, math.cos(a) * 2.7)], 0.22, TIMBER, seg=(9, 5, 3)[s.q])
        if s.q < 2:
            b = (i + 1.5) / 6 * TAU
            s.rod([(math.sin(a) * 2.85, 4.4, math.cos(a) * 2.85), (math.sin(b) * 2.85, 4.4, math.cos(b) * 2.85)], 0.1, TIMBER, seg=(6, 3)[s.q])
    storey(s, 4.4, 4.2, 0.2, 3.5, PALEW.but(c=0xe0b888), {"f": [door(-0.9, 0.25, 1.1, 2.3, tone=TURQ), win(1.0, 1.1, 1.2, 1.4, tone=TURQ)], "r": [win(0, 1.1, 1.4, 1.4, tone=TURQ)], "l": [win(0, 1.1, 1.4, 1.4, tone=TURQ)], "b": []}, deep=0.2, trim=TIMBER)
    s.box(-2.4, 3.5, -2.3, 4.8, 0.2, 4.6, TIMBER, n=0)
    s.cyl(0, 5.3, 0, r + 0.35, 0.3, TIMBER, seg=(24, 12, 8)[s.q], n=n_(s))
    s.cyl(0, 5.6, 0, r, 3.4, Tone(0xc07a4a, "planks", 0.8), seg=(28, 14, 8)[s.q], n=0)
    for y in (6.0, 7.2, 8.5):
        s.torus(0, y, 0, r + 0.02, 0.09, IRONB_, seg=(28, 14, 8)[s.q], tube=(5, 4, 3)[s.q])
    s.lathe([(r + 0.35, 8.95), (0.3, 10.9), (0, 10.95)], RUSTT, r=0.02, n=1, seg=(24, 12, 8)[s.q])
    s.ball(0, 11.05, 0, 0.25, MUST, seg=(9, 6, 4)[s.q], rings=5)
    if s.q < 2:
        for x in (-0.3, 0.3):
            s.rod([(x + 2.6, 0, 3.3), (x + 1.6, 9.0, 2.8)], 0.05, IRONB_, seg=4)
        for i in range((22, 10)[s.q]):
            k = (i + 0.5) / (22, 10)[s.q]
            s.rod([(2.3 - k, 9 * k, 3.3 - 0.5 * k), (2.9 - k, 9 * k, 3.3 - 0.5 * k)], 0.035, IRONB_, seg=3)
    s.rod([(-3.0, 5.4, 0.8), (-3.4, 3.0, 1.2), (-3.4, 0.0, 1.2)], 0.12, TURQ, seg=(7, 4, 3)[s.q])
    s.lay(7.8, 8.0, 11.3)


def ledgeHome(s):
    """Three rooms climbing a shelf of rock, each one's roof the next one's yard, ladders between, a striped blind."""
    beds(s, [(5.6, 0), (5.7, 0.9), (5.4, 1.5), (4.9, 2.6), (4.7, 3.4), (4.2, 5.0), (3.7, 6.2), (2.4, 7.2)], 4.1, tones=[RED[3], RED[1], RED[4], RED[0], RED[5], RED[2], RED[0]], wob=0.05, sq=0.62, z=-2.0)
    for x, z, w, d, y, h, c, t in ((-2.1, 2.2, 5.2, 4.2, 0, 3.1, 0xe8ab78, TURQ), (2.6, 1.4, 4.4, 4.0, 0, 4.2, 0xd07a50, MUST), (-1.0, -0.4, 5.4, 3.6, 3.3, 3.0, 0xf0c498, TURQ)):
        storey(s, w, d, y, y + h, PSTUCCO.but(c=c), {"f": [door(-w / 4, y + 0.08, 1.05, 2.1, tone=t, plain=True), win(w / 4 - 0.1, y + 1.0, 1.0, 1.2, tone=t, trim=ROCKC)] + ([win(0, 3.2 - 0.2, 1.4, 0.7, tone=t, trim=ROCKC)] if h > 4 else []), "r": [win(0, y + 1.0, 1.0, 1.2, tone=t, trim=ROCKC)], "l": [win(0, y + 1.0, 1.0, 1.2, tone=t, trim=ROCKC)], "b": []}, cx=x, cz=z, trim=ROCKC)
        flatpoles(s, w, d, y + h, 6, cx=x, cz=z, out=0.4)
    for x, z, y0, y1 in ((0.0, 4.6, 0, 3.5), (2.2, 0.4, 4.6, 6.6)):
        if s.q < 2:
            for q in (-0.28, 0.28):
                s.rod([(x + q, y0, z), (x + q, y1 + 0.9, z - 0.9)], 0.06, TIMBER, seg=(6, 3)[s.q])
            for i in range((9, 5)[s.q]):
                k = (i + 0.7) / (9, 5)[s.q]
                s.rod([(x - 0.34, y0 + (y1 - y0) * k, z - 0.9 * k), (x + 0.34, y0 + (y1 - y0) * k, z - 0.9 * k)], 0.045, TIMBER, seg=(5, 3)[s.q])
    a = np.array([-4.6, 2.9, 4.3])
    s.quad(a + (0, -0.6, 1.5), a + (4.9, -0.6, 1.5), a + (4.9, 0, 0), a, Tone(0xf7ead2, "stripe", 0.9), under=Tone(0xf0c498, "canvas", 0.9))
    for x in (-4.5, 0.2):
        s.rod([(x, 0, 5.7), (x, 2.3, 5.7)], 0.08, TIMBER, seg=(6, 4, 3)[s.q])
    s.lay(11.4, 9.8, 7.3)


def smithShed(s):
    """An open workshop: heavy posts, a curved tin roof, a stone forge that glows, wheels against the wall."""
    w, d = 11.0, 6.8
    k = (14, 8, 5)[s.q]
    a = np.linspace(0.12, math.pi - 0.12, k)
    f = lambda u, v: np.stack([-w / 2 - 0.4 + (w + 0.8) * u, 3.2 + 2.5 * np.sin(0.12 + (math.pi - 0.24) * v) - 0.3, (d / 2 + 0.5) * np.cos(0.12 + (math.pi - 0.24) * v)], -1)
    s.sheet(lambda u, v: f(u, v), 2, k, TINR)
    s.sheet(lambda u, v: f(1 - u, v) - np.array([0, 0.1, 0]), 2, k, PALEW)
    for i in range((5, 3, 2)[s.q]):
        x = -w / 2 + i * w / ((5, 3, 2)[s.q] - 1)
        s.rod([(x, 3.0 + 2.4 * math.sin(v), d / 2 * math.cos(v)) for v in a], 0.12, TIMBER, seg=(6, 4, 3)[s.q])
        for z in (-d / 2, d / 2):
            s.rod([(x, 0, z), (x, 3.3, z)], 0.18, TIMBER, seg=(8, 5, 3)[s.q])
    s.box(-w / 2, 0, -d / 2 - 0.2, w, 3.3, 0.4, STONEW.but(c=0xb8523a), n=0)
    s.box(-w / 2 - 0.1, 0, -d / 2, 0.35, 3.3, d * 0.55, STONEW.but(c=0xb8523a), n=0)
    s.cbox(-2.6, 0, -1.6, 2.4, 1.1, 1.8, ROCKR, b=0.08, n=n_(s))
    s.ball(-2.6, 1.05, -1.4, 0.55, Tone(0xff7a2a, "clean", 0.5, g=1.0), sy=0.35, seg=(9, 6, 4)[s.q], rings=5)
    s.box(-3.2, 1.9, -2.6, 1.2, 5.2, 1.0, ROCKR, b=0.06, n=n_(s))
    if s.q < 2:
        for i, (x, r) in enumerate(((1.2, 0.85), (2.6, 0.7), (4.0, 0.95))):
            with s.at(x, r, -d / 2 + 0.5, rx=math.pi / 2 - 0.12):
                s.torus(0, 0, 0, r - 0.08, 0.08, [TIMBER, MUST, TURQ][i], seg=(20, 10)[s.q], tube=4)
                for q in range(6):
                    s.rod([(0, 0, 0), (math.sin(q * TAU / 6) * (r - 0.1), 0, math.cos(q * TAU / 6) * (r - 0.1))], 0.04, TIMBER, seg=3)
        s.cbox(0.6, 0, 0.7, 0.7, 0.7, 0.5, TIMBER, b=0.04, n=n_(s))
        s.cbox(0.6, 0.7, 0.7, 0.9, 0.3, 0.34, IRONB_, b=0.05, n=n_(s))
    s.lay(12.0, 8.2, 7.2)


def capHouse(s):
    """A round room at the foot of a balancing rock: a slim red stem beside it carries a great flat stone for its shade."""
    drum(s, 3.0, 0, 3.6, PSTUCCO.but(c=0xf0c498), [door(0, 0.05, 1.2, 2.3, "round", tone=TURQ), win(1.9, 1.1, 0.9, 1.3, "round", tone=TURQ), win(-1.9, 1.1, 0.9, 1.3, "round", tone=TURQ), win(4.4, 1.1, 0.9, 1.3, "round", tone=TURQ), win(-4.4, 1.1, 0.9, 1.3, "round", tone=TURQ)], z=0.8)
    cone(s, 3.6, 3.55, 1.3, THATCH.but(c=0xc9a272), courses=3, z=0.8, tip=False)
    beds(s, [(2.2, 0), (1.9, 1.4), (1.5, 3.0), (1.25, 5.2), (1.35, 6.6), (1.9, 7.4), (4.3, 7.9), (4.7, 8.6), (4.5, 9.3), (3.4, 9.9), (1.6, 10.2)], 2.2, tones=[RED[3], RED[0], RED[1], RED[2], RED[0], RED[3], RED[6], RED[0], RED[4], RED[1]], wob=0.07, z=-2.9, x=0.4)
    for x, z in ((-2.9, 3.8), (3.1, 3.5)):
        pot_plant(s, x, 0, z, 0.32, int(z) % 3)
    s.lay(9.4, 9.6, 10.3)


def halt(s):
    """A stop on the little rock railway: a stone platform, a waiting room of planks, an ore cart full of blue stones."""
    s.box(-6.2, 0, -3.0, 12.4, 0.7, 4.6, ROCKR, b=0.06, n=n_(s), skip="y")
    s.box(-6.3, 0.7, -3.1, 12.6, 0.14, 4.8, ROCKC, b=0.03, n=n_(s))
    storey(s, 7.0, 3.4, 0.84, 3.9, CREAMW, {"f": [door(0, 0.9, 1.2, 2.3, tone=TURQ), win(-2.2, 1.6, 1.3, 1.4, tone=TURQ), win(2.2, 1.6, 1.3, 1.4, tone=TURQ)], "r": [win(0, 1.6, 1.1, 1.4, tone=TURQ)], "l": [win(0, 1.6, 1.1, 1.4, tone=TURQ)], "b": []}, cz=-1.2, deep=0.2, trim=TIMBER)
    roof(s, 9.4, 4.6, 3.9, 1.7, RUSTT, over=0.7, ridge=1, z=-0.8, under=TIMBER)
    for q in (-1, 1):
        s.rod([(q * 4.5, 0.84, 1.1), (q * 4.5, 3.95, 1.1)], 0.13, TIMBER, seg=(7, 4, 3)[s.q])
        gable(s, q * 4.7, 3.9, -0.8, 4.6, 1.62, CREAMW, q)
    for z in (2.3, 3.4):
        s.rod([(-6.6, 0.2, z), (6.6, 0.2, z)], 0.07, IRONB_, seg=(5, 3, 3)[s.q])
    for i in range((14, 8, 4)[s.q]):
        s.box(-6.4 + i * 12.6 / ((14, 8, 4)[s.q] - 1) - 0.14, 0, 1.9, 0.28, 0.14, 1.9, TIMBER, n=0)
    with s.at(3.2, 0.3, 2.85):
        cart(s)
    s.lay(13.2, 7.4, 5.8)


def cart(s):
    s.box(-1.1, 0.35, -0.65, 2.2, 0.85, 1.3, RUSTT, b=0.05, n=n_(s))
    for i in range((14, 8, 5)[s.q]):
        s.ball(-0.8 + 1.6 * ((i * 0.618) % 1), 1.2 + 0.1 * (i % 2), -0.4 + 0.8 * ((i * 0.37) % 1), 0.26, Tone([0x2fb0a8, 0x5fd0c4, 0x1f8a8a][i % 3], "stone", 0.7), seg=(6, 5, 4)[s.q], rings=4)
    for x in (-0.7, 0.7):
        for z in (-0.55, 0.55):
            with s.at(x, 0.2, z, rx=math.pi / 2):
                s.cyl(0, -0.06, 0, 0.26, 0.12, IRONB_, seg=(12, 7, 5)[s.q], n=0)


# ---------- The grown city ----------

def caveFlats(s):
    """Homes in a cliff of their own: a block of layered rock with round-shouldered rooms let into it, ledges in front."""
    w, d, n, fh = 14.6, 8.4, 5, 3.2
    s.box(-w / 2 - 0.3, 0, -d / 2 - 0.3, w + 0.6, 0.4, d + 0.6, ROCKD, b=0.05, n=n_(s), skip="y")
    for j in range(n):
        o = 0.35 * math.sin(j * 1.9)
        y = 0.4 + j * fh
        c = [RED[0], RED[1], RED[2], RED[5], RED[4]][j]
        ops = [shape(x, y + 0.35, 2.1, 2.35, "low", s.q) for x in (-5.2, -1.75, 1.75, 5.2)]
        for ry in (0, math.pi):
            with s.at(0, 0, 0, ry=ry):
                s.m.slab([(-w / 2 - o, y), (w / 2 + o, y), (w / 2 + o, y + fh), (-w / 2 - o, y + fh)], d / 2 - 0.9 + o, 0.9, Tone(c, "stone", 0.95), holes=ops, b=0.0, r=0.0, n=1, bn=1)
                for x in (-5.2, -1.75, 1.75, 5.2):
                    s.pane(x, y + 0.3, 2.2, 2.5, d / 2 - 0.85 + o, "room")
                s.box(-w / 2 - o - 0.3, y - 0.14, d / 2 - 0.4 + o, w + 2 * o + 0.6, 0.22, 1.3, ROCKC, b=0.04, n=n_(s))
                if s.q < 2 and j:
                    for i in range(4):
                        s.box(-5.2 + i * 3.47 - 1.2, y + 0.08, d / 2 + 0.72 + o, 2.4, 0.75, 0.07, TURQ if (i + j) % 3 else MUST, n=0)
        for q in (-1, 1):
            s.box(q * (w / 2 + o) - 0.45, y, -d / 2 + 0.1 - o, 0.9, fh, d - 0.2 + 2 * o, Tone(c, "stone", 0.95), n=0)
    y = 0.4 + n * fh
    beds(s, [(5.2, y), (5.4, y + 0.6), (4.4, y + 1.3), (2.6, y + 1.8)], 1.0, tones=[RED[0], RED[4], RED[1]], sq=0.62, k=(18, 11, 7)[s.q])
    s.lay(16, 11, 19)


def ledgeFlats(s):
    """Flats stepped back like the canyon's own shelves: red bands and cream ones, junipers along every ledge."""
    y, n = 0.0, 5
    for j in range(n):
        w, d = 15.0 - j * 1.9, 9.0 - j * 0.9
        cx = (-1) ** j * 0.35 * j
        c = [0xc4573a, 0xe8a070, 0xcf6a42, 0xf0c498, 0xb84a34][j]
        with s.at(cx, 0, -0.3 * j):
            s.box(-w / 2, y, -d / 2, w, 3.4, d, Tone(c, "stone", 0.95), n=0, skip="yY")
            for ry, W, D in ((0, w, d), (math.pi, w, d), (math.pi / 2, d, w), (-math.pi / 2, d, w)):
                with s.at(0, 0, 0, ry=ry):
                    m = max(2, int(W / 2.7))
                    for i in range(m):
                        s.pane(-W / 2 + (i + 0.5) * W / m, y + 0.6, 1.7, 2.0, D / 2 + 0.03, "room" if j else "shop")
                        if s.q < 2:
                            s.box(-W / 2 + (i + 0.5) * W / m - 1.0, y + 2.6, D / 2, 2.0, 0.16, 0.5, TURQ if j % 2 else TIMBER, n=0)
            s.box(-w / 2 - 0.3, y + 3.3, -d / 2 - 0.3, w + 0.6, 0.3, d + 0.6, ROCKC, b=0.05, n=n_(s))
            if j < n and s.q < 2:
                for i in range(5 - j // 2):
                    s.ball(-w / 2 + 0.5 + i * (w - 1) / (4 - j // 2 or 1), y + 3.95, d / 2 - 0.25, 0.5, LEAFY.but(c=[0x5f7a4a, 0x7a8f52, 0x4a6a48][i % 3]), seg=7, rings=5)
        y += 3.4
    s.lay(15.8, 10, 18)


def trestleHall(s):
    """The hall of the canyon: a long hull of glass hung in a trestle of great timbers, red stone at both ends."""
    w, d = 25.0, 13.0
    s.box(-w / 2, 0, -d / 2, w, 0.8, d, ROCKD, b=0.08, n=n_(s), skip="y")
    for i in range(3):
        s.box(-5.5, 0, d / 2 + 0.0 + i * 0.7, 11, 0.6 - i * 0.2, 0.7, ROCKC, b=0.03, n=n_(s))
    n = (8, 6, 4)[s.q]
    for i in range(n):
        x = -w / 2 + 2.0 + i * (w - 4.0) / (n - 1)
        for q in (-1, 1):
            s.rod([(x, 0.8, q * (d / 2 - 0.4)), (x, 11.6, q * 2.4)], 0.34, TIMBER, seg=(9, 5, 3)[s.q])
            s.rod([(x, 0.8, q * 2.6), (x, 12.2, q * (d / 2 - 1.9))], 0.26, TIMBER, seg=(9, 5, 3)[s.q])
        s.rod([(x, 7.4, -d / 2 + 1.4), (x, 7.4, d / 2 - 1.4)], 0.24, TIMBER, seg=(7, 4, 3)[s.q])
    for q in (-1, 1):
        for y, z in ((7.4, d / 2 - 1.7), (11.5, 2.4)):
            s.rod([(-w / 2 + 1, y, q * z), (w / 2 - 1, y, q * z)], 0.24, TIMBER, seg=(7, 4, 3)[s.q])
    # (Glass under a folded roof.)
    for ry in (0, math.pi):
        with s.at(0, 0, 0, ry=ry):
            m = 9
            for i in range(m):
                x = -w / 2 + 3.0 + (i + 0.5) * (w - 6) / m
                s.pane(x, 0.9, (w - 6) / m - 0.24, 5.8, d / 2 - 3.2, "shop")
                s.box(x - (w - 6) / m / 2 - 0.12, 0.8, d / 2 - 3.3, 0.24, 6.2, 0.24, TURQ, n=0)
            s.box(-w / 2 + 3, 6.7, d / 2 - 3.4, w - 6, 0.5, 0.4, TURQ, n=0)
    roof(s, w - 1.6, d - 4.4, 7.1, 6.2, RUSTT, over=0.9, ridge=1, under=PALEW)
    for q in (-1, 1):
        gable(s, q * (w / 2 - 1.0), 7.1, 0, d - 4.4, 6.0, CREAMW, q)
        beds(s, [(3.4, 0), (3.5, 2.2), (3.2, 4.4), (3.3, 6.0), (2.9, 8.4), (2.6, 9.6)], q * 2.0, tones=[RED[3], RED[0], RED[4], RED[1], RED[0]], x=q * (w / 2 - 0.8), sq=1.3, wob=0.05, k=(20, 12, 8)[s.q])
    s.lay(30, 15.4, 14)


def strataTower(s):
    """Worn by the wind: floors swell and shrink like beds of hard and soft rock, a line of glass in every soft one."""
    n, k = 26, (30, 18, 10)[s.q]
    foot(s, 13, 4.0, ROCKR, 4)
    rng = np.random.default_rng(11)
    wide = 5.7 + np.cumsum(rng.uniform(-0.5, 0.42, n + 1)) * 0.8
    wide = np.clip(wide, 4.2, 6.6) * np.linspace(1.0, 0.78, n + 1)

    def at(j, o=0.0):
        a = np.arange(k) / k * TAU
        r = 1 + 0.07 * np.sin(a * 3 + j * 0.13) + 0.04 * np.sin(a * 5 - j * 0.1)
        return np.stack([np.sin(a) * (wide[j] + o) * r, np.cos(a) * (wide[j] + o) * r], 1)
    loft(s, lambda j: at(min(j, n), -0.35), 4.0, n, 3.0)
    for j in range(0, n, (1, 2, 4)[s.q]):
        plate(s, at(j, 0.3), 4.0 + j * 3.0 - 0.2, (0.95, 1.2, 1.8)[s.q], Tone(RED[(j * 3) % 7], "stone", 0.95))
    y = 4.0 + n * 3.0
    beds(s, [(wide[n] + 0.4, y - 0.2), (wide[n] + 0.9, y + 1.2), (wide[n] * 0.8, y + 2.4), (wide[n] * 0.45, y + 4.4)], 2.0, tones=[RED[0], RED[4], RED[1]], k=k)
    s.lay(15, 15, y + 5)


def slotTower(s):
    """Two red halves that never quite meet: a crack of light twists up between them, as in a slot canyon."""
    n, fh = 25, 3.1
    foot(s, 14, 4.0, ROCKC, 4, d=11)
    m = (11, 7, 4)[s.q]

    def half(j, sg):
        t = j / n
        g = 0.75 + 0.45 * math.sin(t * 7.0)
        lean = 1.5 * math.sin(t * 4.4 + 0.6)
        z = np.linspace(1, -1, m)
        inner = np.stack([sg * g + lean * 0.6 + 0.8 * np.sin(z * 2.2 + t * 5.5), z * 4.6 * (1 - 0.12 * t)], 1)
        a = np.linspace(-math.pi / 2, math.pi / 2, m + 2)[1:-1]
        r = 5.8 * (1 - 0.18 * t)
        outer = np.stack([sg * (0.8 + r * np.cos(a) ** 0.6), np.sin(a) * 4.6 * (1 - 0.12 * t)], 1)
        p = np.concatenate([inner, outer])
        return p[::-1] if sg > 0 else np.concatenate([inner[::-1], outer[::-1]])[::-1]
    for sg in (-1, 1):
        nn = n if sg > 0 else n - 4
        loft(s, lambda j: half(j, sg), 4.0, nn, fh)
        for j in range(0, nn + 1, (1, 2, 5)[s.q]):
            plate(s, half(j, sg), 4.0 + j * fh - 0.2, (0.6, 0.8, 1.3)[s.q], Tone([RED[0], RED[1], RED[0], RED[2]][j % 4], "stone", 0.95), 0.25)
        y = 4.0 + nn * fh
        plate(s, half(nn, sg), y, 1.6, ROCKC, 0.1)
    s.rod([(1.5 * math.sin(t * 4.4 + 0.6) * 0.6, 4 + t * (n - 4) * fh, 0.0) for t in np.linspace(0, 1, (22, 12, 7)[s.q])], 0.5, Tone(0xffb45a, "clean", 0.4, g=1.0), seg=(6, 4, 3)[s.q])
    s.lay(16, 12, 4 + n * fh + 2)


def balanceTower(s):
    """Round drums of rooms stacked a little off centre, one wide flat stone over all of them, gardens where they shift."""
    y = 0.0
    k = (28, 16, 9)[s.q]
    foot(s, 12, 4.0, ROCKR, 4)
    y = 4.0
    for i, (r, n, x, z) in enumerate(((5.4, 6, 0, 0), (4.6, 6, 0.9, -0.3), (5.0, 5, -0.6, 0.4), (4.0, 5, 0.5, 0.2))):
        at = lambda j, r=r, x=x, z=z: ring(k, r - 0.5 * math.sin(j / n * math.pi)) + (x, z)
        loft(s, at, y, n, 3.1)
        ribs(s, lambda j: ring(k, r - 0.5 * math.sin(j / n * math.pi)), y, n, 3.1, range(0, k, 2), Tone(RED[i], "stone", 0.95), 0.2, 0.08) if x == 0 and z == 0 else None
        for j in range(0, n, (1, 2, 3)[s.q]):
            plate(s, at(j), y + j * 3.1 - 0.12, 0.42, Tone([RED[0], RED[2], RED[1], RED[4]][i], "stone", 0.95), 0.22)
        y += n * 3.1
        plate(s, ring(k, max(5.4, r + 0.5)) + (x * 0.6, z * 0.6), y - 0.1, 0.8, ROCKC, 0.2)
        if s.q < 2:
            green_edge(s, [(x * 0.6 + math.sin(a) * 5.0, z * 0.6 + math.cos(a) * 5.0) for a in np.arange(11) / 11 * TAU], y + 0.6, 0.6, (0x5f7a4a, 0x7a8f52, 0x4a6a48))
        y += 0.7
    beds(s, [(3.0, y), (6.6, y + 0.9), (7.4, y + 1.9), (7.0, y + 3.0), (4.6, y + 4.0), (2.2, y + 4.5)], 5.0, tones=[RED[6], RED[0], RED[4], RED[1], RED[2]], wob=0.06, k=k)
    s.lay(16, 16, y + 5)


def rockArch(s):
    """The landmark: one long arch of red rock right across the sky, thin in the middle, with a small village hung under it
    on ropes and a lift going up to it (archlift). Its feet are 88 apart; y 0 the ground."""
    k = (34, 20, 12)[s.q]
    m = (14, 9, 6)[s.q]
    t = np.linspace(0, 1, k)
    x = -44 * np.cos(t * math.pi) * (1 + 0.04 * np.sin(t * 9))
    y = 52 * np.sin(t * math.pi) ** 0.72 - 3.0 + 1.2 * np.sin(t * 13)
    thick = 5.0 + 9.5 * np.abs(2 * t - 1) ** 2.2
    deep = 6.0 + 7.0 * np.abs(2 * t - 1) ** 2
    P = np.stack([x, y, 0 * x], 1)
    D = np.gradient(P, axis=0)
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    U = np.stack([-D[:, 1], D[:, 0], 0 * x], 1)
    a = np.arange(m) / m * TAU
    R = 1 + 0.13 * np.sin(a[None] * 3 + t[:, None] * 17) + 0.08 * np.sin(a[None] * 5 - t[:, None] * 31)
    V = P[:, None] + (U[:, None] * np.sin(a)[None, :, None] * thick[:, None, None] * 0.5 + np.array([0, 0, 1.0]) * np.cos(a)[None, :, None] * deep[:, None, None] * 0.5) * R[..., None]
    for i in range(k - 1):
        for j in range(m):
            q = [V[i, j], V[i + 1, j], V[i + 1, (j + 1) % m], V[i, (j + 1) % m]]
            h = float(np.mean([v[1] for v in q]))
            band = int((h + 60 + 1.5 * math.sin(i * 0.9)) / 3.6)
            s.quad(*q, Tone(RED[(band * 3) % 7], "stone", 0.95))
    for sg in (-1, 1):  # what has fallen at its feet
        beds(s, [(13, -1), (12.4, 2.2), (9.6, 4.0), (8.6, 7.5), (6.4, 9.0)], sg * 3.0, tones=[RED[3], RED[0], RED[4], RED[1]], x=sg * 46, sq=0.8, wob=0.09)
    # The hanging village: three decks at different heights, round huts on them, ropes up to the rock, bridges between.
    for i, (hx, hy, r) in enumerate(((-13, 23, 4.4), (0.5, 27, 5.0), (13.5, 21.5, 4.2))):
        with s.at(hx, hy, 0):
            s.cyl(0, -0.5, 0, r, 0.5, PALEW, seg=(24, 13, 8)[s.q], n=n_(s))
            s.torus(0, 1.0, 0, r - 0.1, 0.07, TIMBER, seg=(24, 13, 8)[s.q], tube=3)
            for q in range((12, 8, 5)[s.q]):
                b = q / (12, 8, 5)[s.q] * TAU
                s.rod([(math.sin(b) * (r - 0.1), 0, math.cos(b) * (r - 0.1)), (math.sin(b) * (r - 0.1), 1.0, math.cos(b) * (r - 0.1))], 0.07, TIMBER, seg=3)
            drum(s, r * 0.55, 0, 3.0, PSTUCCO.but(c=[0xf0c498, 0xe8ab78, 0xf7ead2][i]), [door(0, 0.05, 1.1, 2.1, "round", tone=TURQ), win(1.7, 1.0, 0.9, 1.2, "round", tone=TURQ), win(-1.7, 1.0, 0.9, 1.2, "round", tone=TURQ)])
            cone(s, r * 0.72, 2.9, 2.4, THATCH.but(c=[0x22a39b, 0xe8a92e, 0x22a39b][i], layer="slate"), courses=3)
            for q in range(5):
                b = q / 5 * TAU + 0.3
                xx = hx + math.sin(b) * r * 0.4
                top = 49.5 - hy - 0.0016 * abs(xx) ** 2.6 * 1.0
                s.rod([(math.sin(b) * (r - 0.2), 0, math.cos(b) * (r - 0.2)), (math.sin(b) * r * 0.4, top - 2.5, math.cos(b) * 1.6)], 0.11, TIMBER.but(c=0xcaa06a), seg=(5, 3, 3)[s.q])
            s.ball(0, -1.0, 0, 0.5, LAMP_, seg=(8, 6, 4)[s.q], rings=5)
    for (ax, ay), (bx, by) in (((-8.7, 23), (-4.4, 27)), ((5.4, 27), (9.4, 21.5))):
        for z in (-0.7, 0.7):
            s.rod([(ax + (bx - ax) * q, ay + (by - ay) * q - 0.8 * math.sin(q * math.pi) + 1.0, z) for q in np.linspace(0, 1, 7)], 0.06, TIMBER, seg=3)
        for q in np.linspace(0, 1, (12, 8, 5)[s.q]):
            s.box(ax + (bx - ax) * q - 0.2, ay + (by - ay) * q - 0.8 * math.sin(q * math.pi) - 0.08, -0.8, 0.4, 0.1, 1.6, PALEW, n=0)
    # The lift's two ropes, from the ground to the middle deck.
    for z in (-0.9, 0.9):
        s.rod([(7.2, 0, z), (7.2, 45, z)], 0.07, IRONB_, seg=3)
    s.cbox(7.2, 0, 0, 5, 0.8, 5, ROCKC, b=0.06, n=n_(s))
    s.lay(118, 24, 52)


LAMP_ = Tone(0xffd58a, "clean", 0.3, g=1.0)


def archlift(s):
    """The lift: an open cage of timber with a turquoise roof; y 0 its floor."""
    s.cbox(0, 0, 0, 2.4, 0.2, 2.4, PALEW, b=0.03, n=n_(s))
    for x in (-1.1, 1.1):
        for z in (-1.1, 1.1):
            s.rod([(x, 0.2, z), (x, 2.7, z)], 0.09, TIMBER, seg=(6, 4, 3)[s.q])
        s.box(x - 0.05, 0.9, -1.1, 0.1, 0.12, 2.2, TIMBER, n=0)
    s.box(-1.1, 0.9, -1.15, 2.2, 0.12, 0.1, TIMBER, n=0)
    s.lathe([(1.9, 2.7), (0.2, 3.7), (0, 3.7)], TURQ, r=0.02, n=1, seg=4)
    s.ball(0, 2.5, 0, 0.22, LAMP_, seg=7, rings=4)
    s.lay(2.8, 2.8, 3.8)


NEAR = [boulderHome, porchHouse, tradePost, millHouse_, tankHouse, ledgeHome, smithShed, capHouse, halt]
BLOCKS = [caveFlats, ledgeFlats, trestleHall, strataTower, slotTower, balanceTower, rockArch, archlift]
