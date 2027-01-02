"""
The moon base's houses (phase 41): domes of bricks baked from moon dust, barrels on legs, landers that stayed, glass vaults
full of leaves. Everything white, grey and gold with one bright stripe. Grown, it stacks into honeycombs, rings and needles.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from roofs import _dimmed

PANEL = Tone(0xf1f1ee, "panel", 0.5)
PPANEL = Tone(0xffffff, "panel", 1.0)
PCLEANW = Tone(0xffffff, "clean", 1.0)
DUST = Tone(0xa7a9b3, "concrete", 0.95)
DARKDUST = Tone(0x7b7e8a, "concrete", 0.95)
FOIL = Tone(0xe0a93c, "clean", 0.28, 0.95)
METAL = Tone(0xb9c0c8, "clean", 0.35, 0.8)
STRUT = Tone(0x5c626c, "clean", 0.45, 0.5)
ORANGE = Tone(0xf0702a, "clean", 0.45)
TEAL = Tone(0x22a7ae, "clean", 0.45)
BLACKG = Tone(0x1c2230, "clean", 0.15, 0.3)
GLOWB = Tone(0x9fe6ff, "clean", 0.3, g=1.0)
RIB = Tone(0xe8eef2, "clean", 0.35, 0.2)


def port(s, x, y, r, z=0.02, frame=METAL):
    """A round window: lit or dark behind a thick ring."""
    k = (16, 9, 6)[s.q]
    a = np.arange(k) / k * TAU
    P = np.concatenate([[[x, y, z]], np.stack([x + np.cos(a) * r, y + np.sin(a) * r, 0 * a + z], 1)])
    rr = int(s.rng.integers(0, 30)) + 0.004
    uv = np.stack([rr + 0.5 + (P[:, 0] - x) / r * 0.49, 3.5 + (P[:, 1] - y) / r * 0.48], 1)
    F = np.array([[0, 1 + i, 1 + (i + 1) % k] for i in range(k)])
    s.add(P, np.tile([0, 0, 1.0], (k + 1, 1)), uv, F, Tone(0xffffff, "room", 0.1))
    if s.q < 2:
        with s.at(x, y, z, rx=math.pi / 2):
            s.torus(0, 0, 0, r * 1.06, r * 0.17, frame, seg=20 if s.q == 0 else 10, tube=6 if s.q == 0 else 4)
            for i in range(8 if s.q == 0 else 0):
                b = i / 8 * TAU
                s.ball(math.cos(b) * r * 1.08, 0.12 * r + 0.02, math.sin(b) * r * 1.08, r * 0.07, STRUT, seg=5, rings=3)


def lock(s, x, y=0.0, w=1.5, h=2.3, out=1.6, tone=PANEL, stripe=ORANGE):
    """An airlock: a round-shouldered porch that sticks out, a thick door with a wheel, a lamp over it, a step."""
    q = s.q
    n = 10 if q == 0 else 5
    a = np.linspace(0, math.pi, n + 1)
    r = w / 2 + 0.35
    line = [(x - r, y), (x + r, y), *[(x + r * math.cos(v), y + h - 0.35 + r * 0.75 * math.sin(v)) for v in a]]
    s.m.slab(line, -0.6, out + 0.6, tone, b=0.05 if q == 0 else 0, r=0.0, n=1, bn=1)
    for b in ((0.3, 0.75) if q < 2 else ()):
        s.rod([(p[0], p[1], out * b) for p in line[1:]] + [(line[0][0], line[0][1], out * b)], 0.07, stripe, seg=5 if q == 0 else 3)
    s.box(x - w / 2, y + 0.06, out - 0.02, w, h - 0.2, 0.09, Tone(0xd7dbe0, "clean", 0.45, 0.3), b=0.06 if q == 0 else 0, n=n_(s), skip="z")
    if q < 2:
        s.box(x - w * 0.32, y + h * 0.52, out + 0.05, w * 0.64, h * 0.2, 0.05, BLACKG, b=0.03, n=n_(s), skip="z")
        with s.at(x, y + h * 0.3, out + 0.12, rx=math.pi / 2):
            s.torus(0, 0, 0, 0.2, 0.035, stripe, seg=12 if q == 0 else 7, tube=4)
        s.box(x - 0.3, y + h + 0.05, out - 0.05, 0.6, 0.14, 0.22, GLOWB, b=0.04, n=n_(s))
        s.box(x - w / 2 - 0.2, 0, out, w + 0.4, max(0.08, y), 0.8, STRUT, b=0.03, n=n_(s), skip="y")


def legs(s, pts, y, r=0.1, splay=0.5, tone=STRUT):
    """Jointed legs with round feet."""
    for x, z in pts:
        L = math.hypot(x, z) or 1
        fx, fz = x * (1 + splay / L), z * (1 + splay / L)
        s.rod([(x, y, z), (fx, 0.12, fz)], r, tone, seg=(7, 4, 3)[s.q])
        s.cyl(fx, 0, fz, r * 3.2, 0.14, METAL, seg=(12, 7, 5)[s.q], n=n_(s))


def hoops(s, x0, x1, n, r, y, tone, t=0.1, half=False):
    """Rings round a barrel lying along x."""
    a = np.linspace(0, math.pi if half else TAU, (19, 9, 7)[s.q])
    for i in range(n):
        x = x0 + (x1 - x0) * i / max(1, n - 1)
        s.rod([(x, y + math.sin(v) * r, math.cos(v) * r) for v in a], t, tone, seg=5 if s.q == 0 else 3)


def barrel(s, x0, x1, r, y, tone, cap=None, bulge=0.35):
    """A barrel lying along x with round ends."""
    k = (24, 12, 8)[s.q]
    e = np.linspace(0, 1, (6, 3, 2)[s.q])
    left = [(r * math.sqrt(max(0.0, 1 - (1 - v) ** 2)), -bulge * r * (1 - v)) for v in e]
    L = x1 - x0
    prof = [*left, *[(p, L - h) for p, h in left[::-1]]]
    with s.at(x0, y, 0, rz=-math.pi / 2):
        s.lathe(None, tone, smooth=prof, seg=k)
    if cap is not None and s.q < 2:
        hoops(s, x0 + 0.05, x1 - 0.05, 2, r + 0.02, y, cap, 0.13)


def dish(s, x, y, z, r, turn=0.0, tilt=0.7, tone=PANEL):
    """A small round ear for the sky."""
    with s.at(x, y, z, ry=turn, rx=tilt):
        v = np.linspace(0.02, 1, (6, 4, 3)[s.q])
        s.lathe(None, tone, smooth=np.stack([r * v, 0.36 * r * v ** 2 - 0.05], 1), seg=(20, 10, 7)[s.q], lining=True)
        s.lathe(None, tone, smooth=np.stack([r * v, 0.36 * r * v ** 2], 1)[::-1], seg=(20, 10, 7)[s.q], lining=True)
        if s.q < 2:
            for i in range(3):
                a = i / 3 * TAU
                s.rod([(math.cos(a) * r * 0.8, 0.22 * r, math.sin(a) * r * 0.8), (0, r * 0.72, 0)], 0.03, STRUT, seg=3)
            s.ball(0, r * 0.74, 0, r * 0.09, ORANGE, seg=6, rings=4)


def mast(s, x, z, y, h, lamp=True):
    s.rod([(x, y, z), (x, y + h, z)], 0.05, STRUT, seg=(5, 3, 3)[s.q])
    if s.q < 2:
        s.ball(x, y + h, z, 0.1, Tone(0xff5a3c, "clean", 0.3, g=1.0) if lamp else METAL, seg=6, rings=4)


def solar(s, x, y, z, w, d, tilt=0.5, ry=0.0):
    """A wing of dark blue cells on a post."""
    with s.at(x, y, z, ry=ry, rx=tilt):
        s.box(-w / 2, 0, -d / 2, w, 0.08, d, Tone(0x24407e, "clean", 0.2, 0.3), n=0)
        if s.q == 0:
            for i in range(int(w / 0.5) + 1):
                s.box(-w / 2 + i * w / int(w / 0.5) - 0.02, 0.05, -d / 2, 0.04, 0.05, d, METAL, n=0)
            for j in range(int(d / 0.5) + 1):
                s.box(-w / 2, 0.05, -d / 2 + j * d / int(d / 0.5) - 0.02, w, 0.045, 0.04, METAL, n=0)


def shellof(s, r, tone, y=0.0, tall=0.85, k=None, rows=None, seam=None):
    """A dome of blocks, each course standing a little proud of the next."""
    k = k or (28, 14, 9)[s.q]
    m = (9, 5, 3)[s.q]
    a = np.linspace(0, math.pi / 2, m + 1)
    pr = []
    for i in range(m):
        r0, y0, r1, y1 = r * math.cos(a[i]), y + r * tall * math.sin(a[i]), r * math.cos(a[i + 1]), y + r * tall * math.sin(a[i + 1])
        pr += [(r0, y0), (max(0.0, r1 + (0.07 if s.q == 0 else 0)), y1)] if i < m - 1 else [(r0, y0), (0.0, y1)]
    s.lathe(pr, tone, r=0.03 if s.q == 0 else 0, n=1, seg=k)
    if s.q == 0 and seam is not None:
        for i in range(m - 1):
            n = max(6, int(k * math.cos(a[i]) * 0.62))
            for j in range(n):
                b = (j + 0.5 * (i % 2)) / n * TAU
                e0, e1 = a[i] + 0.02, a[i + 1] - 0.02
                R = r + 0.035
                s.rod([(math.sin(b) * R * math.cos(e), y + R * tall * math.sin(e), math.cos(b) * R * math.cos(e)) for e in (e0, e1)], 0.025, seam, seg=3, caps=False)


def geodesic(s, r, y=0.0, tall=0.9, k=12, tone=RIB, t=0.07, rows=5):
    """Only the ribs of a glass dome: you look in between them."""
    k = (k, max(7, k * 2 // 3), 7)[s.q]
    rows = (rows, 4, 3)[s.q]
    p = lambda i, j: (math.sin((i + 0.5 * (j % 2)) / k * TAU) * r * math.cos(j / rows * math.pi / 2), y + r * tall * math.sin(j / rows * math.pi / 2), math.cos((i + 0.5 * (j % 2)) / k * TAU) * r * math.cos(j / rows * math.pi / 2))
    for j in range(rows):
        for i in range(k):
            A = p(i, j)
            up = [p(i, j + 1), p(i - 1 if j % 2 == 0 else i + 1, j + 1)] if j < rows - 1 else [(0, y + r * tall, 0)]
            for B in up:
                s.rod([A, B], t, tone, seg=(4, 3, 3)[s.q], caps=False)
            s.rod([A, p(i + 1, j)], t, tone, seg=(4, 3, 3)[s.q], caps=False)
    if s.q < 2:  # a few panes that catch the light
        for i, j in ((1, 1), (4, 2), (7, 0), (9, 1)):
            A, B, C = p(i, j), p(i + 1, j), p(i if j % 2 == 0 else i + 1, j + 1)
            q = np.array([A, B, C])
            nn = np.cross(q[1] - q[0], q[2] - q[0])
            s.add(q, np.tile(nn / np.linalg.norm(nn), (3, 1)), q[:, :2] * 0.5, np.array([[0, 1, 2]]), Tone(0xcfeaf4, "clean", 0.08, 0.1))


def leaves_in(s, r, y, n=9, seed=0):
    """A small garden on a round of soil."""
    s.cyl(0, y, 0, r, 0.3, Tone(0x6b4a34, "gravel", 0.95), seg=(18, 10, 7)[s.q], n=0)
    for i in range((n, n * 2 // 3, 4)[s.q]):
        a, q = i * 2.4 + seed, r * 0.8 * math.sqrt((i + 0.5) / n)
        h = 0.5 + 0.9 * ((i * 0.618) % 1)
        s.ball(math.cos(a) * q, y + 0.3 + h * 0.75, math.sin(a) * q, h * 0.75, LEAFY.but(c=[0x4f9a3c, 0x7fc04a, 0x3f8a44, 0xe8577a, 0x9ad05a][i % 5]), seg=(8, 6, 5)[s.q], rings=(6, 4, 3)[s.q])


def dustDome(s):
    """A round home of baked moon-dust blocks, two smaller ones grown on to it, an airlock with an orange stripe."""
    s.cyl(0, 0, 0, 5.0, 0.25, DARKDUST, seg=(28, 14, 9)[s.q], n=n_(s))
    shellof(s, 4.4, Tone(0xffffff, "concrete", 1.0), 0.2, 0.92, seam=DARKDUST)
    with s.at(-4.4, 0, -1.6):
        shellof(s, 2.6, Tone(0xffffff, "concrete", 1.0), 0.1, 0.95, k=(20, 11, 8)[s.q], seam=DARKDUST)
    with s.at(3.9, 0, -2.4):
        shellof(s, 2.3, Tone(0xffffff, "concrete", 1.0), 0.1, 1.0, k=(20, 11, 8)[s.q], seam=DARKDUST)
        mast(s, 0, 0, 2.3, 2.2)
    with s.at(0, 0, 3.4):
        lock(s, 0, 0.2, 1.4, 2.2, 1.6)
    for a in (0.85, -0.85, 2.0, -2.0):
        with s.at(math.sin(a) * 3.96, 0, math.cos(a) * 3.96, ry=a, rx=0.0):
            with s.at(0, 2.0, 0.06, rx=-0.36):
                port(s, 0, 0, 0.55, 0.1)
    s.cyl(0, 4.15, 0, 0.9, 0.35, METAL, seg=(14, 8, 6)[s.q], n=n_(s))
    s.ball(0, 4.5, 0, 0.7, BLACKG, sy=0.6, seg=(12, 8, 6)[s.q], rings=(7, 5, 3)[s.q])
    if s.q < 2:
        for i, x in enumerate((-2.2, 2.3)):
            s.cyl(x, 0, 4.4, 0.36, 0.9, [TEAL, ORANGE][i], seg=(12, 7)[s.q], n=1)
            s.ball(x, 0.95, 4.4, 0.34, METAL, sy=0.5, seg=(10, 6)[s.q], rings=4)
    s.lay(13.2, 10.6, 5.4)


def barrelHome(s):
    """A long white barrel up on legs, a row of round windows, a stripe, steps to its end, tanks slung beneath."""
    y = 3.0
    barrel(s, -5.4, 5.4, 1.9, y, PPANEL, ORANGE)
    hoops(s, -3.0, 3.0, 3, 1.92, y, METAL, 0.08)
    for sg in (1, -1):
        with s.at(0, 0, 0, ry=0 if sg > 0 else math.pi):
            for i in range(5):
                port(s, -4.2 + i * 2.1, y + 0.35, 0.52, 1.86)
            if s.q < 2:
                s.box(-5.2, y - 0.75, 1.72, 10.4, 0.34, 0.12, ORANGE, n=0, skip="z")
    legs(s, [(x, z) for x in (-3.8, 0, 3.8) for z in (-1.2, 1.2)], y - 1.2, 0.12, 0.8)
    for x in (-2.0, 2.0):
        with s.at(x, 1.15, 0):
            barrel(s, -1.3, 1.3, 0.5, 0, FOIL)
    with s.at(2.9, 0, 1.5):
        lock(s, 0, y - 1.15, 1.3, 2.1, 1.3, stripe=TEAL)
        if s.q < 2:
            for i in range(6):
                s.box(-0.7, 0.25 + i * 0.27, 2.0 + (5 - i) * 0.3, 1.4, 0.07, 0.3, METAL, n=0)
            for q in (-0.75, 0.75):
                s.rod([(q, 0.2, 3.9), (q, y - 1.15, 1.9)], 0.05, STRUT, seg=4)
                s.rod([(q, 1.1, 3.9), (q, y - 0.1, 1.9)], 0.035, ORANGE, seg=4)
        else:
            s.box(-0.7, 0, 1.6, 1.4, 1.2, 1.8, METAL, n=0)
    dish(s, -3.2, y + 2.1, 0, 1.1, 0.6, 0.8)
    solar(s, 1.4, y + 2.35, -0.2, 3.6, 1.8, 0.45)
    if s.q < 2:
        s.rod([(1.4, y + 1.7, -0.2), (1.4, y + 2.4, -0.2)], 0.09, STRUT, seg=5)
    s.lay(12.6, 9.4, 6.6)


def oldLander(s):
    """The first lander, stayed for good: eight sides in gold foil on splayed legs, a cabin above, a porch of net and poles."""
    k = 8
    legs(s, [(math.sin(a) * 2.9, math.cos(a) * 2.9) for a in np.arange(4) / 4 * TAU + math.pi / 4], 2.1, 0.15, 1.7)
    if s.q < 2:
        for a in np.arange(4) / 4 * TAU + math.pi / 4:
            for d in (-0.5, 0.5):
                s.rod([(math.sin(a + d) * 2.7, 1.5, math.cos(a + d) * 2.7), (math.sin(a) * 4.0, 0.9, math.cos(a) * 4.0)], 0.06, STRUT, seg=4)
    with s.at(0, 0, 0, ry=math.pi / 8):
        s.lathe([(2.2, 1.2), (3.2, 1.5), (3.2, 3.5), (2.7, 3.8), (0, 3.8)], FOIL, r=0.05, n=1 if s.q == 0 else 0, seg=k)
        s.lathe([(0.6, 0.6), (1.2, 0.65), (0.5, 1.3)], STRUT, r=0.02, n=1, seg=(14, 8, 6)[s.q])
        s.lathe([(2.3, 3.8), (2.5, 4.2), (2.4, 6.2), (1.5, 7.2), (0, 7.2)], PPANEL, r=0.08, n=1 if s.q == 0 else 0, seg=k)
    at, W = s.face("f", 6.0, 5.9)
    with at:
        lock(s, 0, 1.55, 1.2, 2.0, 0.8, FOIL)
        if s.q < 2:
            for i in range(5):
                s.box(-0.55, 0.2 + i * 0.27, 1.0 + (4 - i) * 0.24, 1.1, 0.07, 0.24, METAL, n=0)
            for q in (-0.6, 0.6):
                s.rod([(q, 0.1, 2.3), (q, 1.6, 0.9)], 0.05, ORANGE, seg=4)
    for a in (0.0, math.pi / 2, -math.pi / 2, math.pi):
        with s.at(math.sin(a) * 2.28, 5.2, math.cos(a) * 2.28, ry=a):
            port(s, 0, 0, 0.6, 0.02, ORANGE)
    for i in range(4 if s.q < 2 else 0):  # little rocket pots at the corners
        a = i / 4 * TAU + math.pi / 4
        with s.at(math.sin(a) * 2.7, 5.6, math.cos(a) * 2.7, ry=a):
            s.box(-0.25, -0.25, -0.35, 0.5, 0.5, 0.6, METAL, b=0.05, n=n_(s))
            for v in (-1, 1):
                s.cyl(0, v * 0.42 - 0.12, 0.05, 0.14, 0.24, STRUT, top=0.1, seg=8, n=0)
    dish(s, 0.9, 7.6, 0.2, 0.9, -0.7, 0.9)
    mast(s, -0.9, -0.3, 7.1, 1.9)
    if s.q < 2:  # shade on poles, two crates
        s.quad((-4.9, 2.2, 5.0), (-1.6, 2.2, 5.0), (-1.6, 2.9, 2.5), (-4.9, 2.9, 2.5), Tone(0xf0702a, "canvas", 0.85), under=Tone(0xd9d9d9, "canvas", 0.85))
        for x in (-4.8, -1.7):
            s.rod([(x, 0, 4.9), (x, 2.25, 4.9)], 0.05, METAL, seg=5)
        for i, (x, z) in enumerate(((-4.0, 3.9), (-2.9, 4.0), (-3.5, 3.9))):
            s.cbox(x, 0.85 if i == 2 else 0, z, 0.95, 0.82, 0.9, [PANEL, TEAL, ORANGE][i], b=0.08, n=n_(s))
    s.lay(11.4, 11.4, 9.4)


def growHouse(s):
    """A glass vault full of green: curved ribs, beds of leaves and fruit in rows, a white lock at each end."""
    w, L, r = 8.6, 12.0, 4.0
    s.box(-L / 2 - 0.4, 0, -w / 2, L + 0.8, 0.6, w, PPANEL, b=0.08, n=n_(s), skip="y")
    n = (9, 7, 5)[s.q]
    a = np.linspace(0, math.pi, (13, 8, 6)[s.q])
    for i in range(n):
        x = -L / 2 + i * L / (n - 1)
        s.rod([(x, 0.6 + math.sin(v) * r, math.cos(v) * r) for v in a], 0.12, RIB, seg=(6, 4, 3)[s.q])
    for v in np.linspace(0.12, math.pi - 0.12, (7, 5, 3)[s.q]):
        s.rod([(-L / 2, 0.6 + math.sin(v) * r, math.cos(v) * r), (L / 2, 0.6 + math.sin(v) * r, math.cos(v) * r)], 0.07, RIB, seg=(5, 3, 3)[s.q])
    for j, z in enumerate((-2.5, -0.85, 0.85, 2.5)):
        s.box(-L / 2 + 0.7, 0.6, z - 0.55, L - 1.4, 0.5, 1.1, Tone(0x7a5638, "gravel", 0.95), b=0.03, n=0, skip="y")
        m = (13, 7, 4)[s.q]
        for i in range(m):
            h = [0.42, 0.75, 0.6, 0.45][j]
            s.ball(-L / 2 + 1.2 + i * (L - 2.4) / (m - 1), 1.1 + h * 0.6, z, h * (1 if s.q == 0 else 1.5), LEAFY.but(c=[[0x7fd04a, 0xa8e060], [0x3f8a34, 0xd9432f], [0x4f9a3c, 0xf0a52e], [0x5fb04a, 0x8f5ac0]][j][1 if i % 4 == 2 else 0]), seg=(7, 5, 4)[s.q], rings=(5, 4, 3)[s.q])
    for sg in (-1, 1):
        with s.at(sg * L / 2, 0, 0, ry=sg * math.pi / 2):
            k = 10 if s.q == 0 else 5
            v = np.linspace(0, math.pi, k + 1)
            s.m.slab([(-r, 0.6), (r, 0.6), *[(math.cos(b) * r, 0.6 + math.sin(b) * r) for b in v]], -0.2, 0.4, PPANEL, b=0.05 if s.q == 0 else 0, r=0.0, n=1, bn=1)
            lock(s, 0, 0.3, 1.4, 2.2, 1.1, stripe=TEAL)
            for x in (-2.3, 2.3):
                port(s, x, 2.0, 0.6, 0.24)
    if s.q < 2:
        for i in range(4):
            s.ball(-4.2 + i * 2.8, 4.1, 0, 0.16, LAMPG, seg=6, rings=4)
        s.rod([(-L / 2, 4.3, 0), (L / 2, 4.3, 0)], 0.05, STRUT, seg=4)
    s.lay(L + 3.0, w + 0.6, 5.0)


def roverShed(s):
    """A half-barrel workshop, one end open: a rover on the ramp inside, tools, a gantry with a hook."""
    r, d = 4.2, 9.0
    k = (14, 8, 5)[s.q]
    a = np.linspace(0, math.pi, k + 1)
    for v0, v1 in zip(a, a[1:]):
        A, B = (math.cos(v0) * r, math.sin(v0) * r), (math.cos(v1) * r, math.sin(v1) * r)
        s.quad((A[0], A[1], d / 2), (A[0], A[1], -d / 2), (B[0], B[1], -d / 2), (B[0], B[1], d / 2), PPANEL)
        s.quad((B[0] * 0.95, B[1] * 0.95, d / 2), (B[0] * 0.95, B[1] * 0.95, -d / 2), (A[0] * 0.95, A[1] * 0.95, -d / 2), (A[0] * 0.95, A[1] * 0.95, d / 2), _dimmed(PANEL, 0.55))
    for z in np.linspace(-d / 2, d / 2, (5, 4, 2)[s.q]):
        s.rod([(math.cos(v) * r, math.sin(v) * r, z) for v in a], 0.16, TEAL if abs(z) > d / 2 - 0.1 else METAL, seg=(6, 4, 3)[s.q])
    with s.at(0, 0, -d / 2 + 0.3):
        s.quad((-r, 0, 0), (r, 0, 0), (r * 0.7, r * 0.7, 0), (-r * 0.7, r * 0.7, 0), _dimmed(PANEL, 0.6))
        s.quad((-r * 0.7, r * 0.7, 0), (r * 0.7, r * 0.7, 0), (r * 0.1, r, 0), (-r * 0.1, r, 0), _dimmed(PANEL, 0.6))
        with s.at(0, 0, 0, ry=math.pi):
            s.quad((-r, 0, 0.1), (r, 0, 0.1), (r * 0.7, r * 0.7, 0.1), (-r * 0.7, r * 0.7, 0.1), PPANEL)
            s.quad((-r * 0.7, r * 0.7, 0.1), (r * 0.7, r * 0.7, 0.1), (r * 0.1, r, 0.1), (-r * 0.1, r, 0.1), PPANEL)
    s.quad((-r, 0.05, d / 2), (r, 0.05, d / 2), (r, 0.05, -d / 2), (-r, 0.05, -d / 2), DARKDUST)
    with s.at(0.5, 0.35, 0.6, ry=-math.pi / 2 + 0.2):
        roverbody(s, ORANGE)
    for x in (-1.0, 1.0):
        s.box(x + 0.2, 0.05, -1.6, 0.6, 0.3, 4.6, STRUT, b=0.03, n=n_(s))
    if s.q < 2:
        s.box(-3.7, 0.05, -2.6, 0.7, 1.0, 4.0, METAL, b=0.04, n=n_(s))
        for i in range(5 if s.q == 0 else 2):
            s.cbox(-3.4, 1.05, -2.2 + i * 0.8, 0.5, 0.3 + 0.2 * (i % 3), 0.5, [ORANGE, TEAL, PANEL][i % 3], b=0.05, n=n_(s))
        s.rod([(-2.6, 3.6, 1.6), (2.6, 3.6, 1.6)], 0.09, ORANGE, seg=5)
        s.rod([(0.4, 3.6, 1.6), (0.4, 2.7, 1.6)], 0.03, STRUT, seg=3)
        s.box(-1.0, 3.35, -1.6, 2.0, 0.12, 0.5, LAMPG, n=0)
    with s.at(-r - 0.3, 0, -1.0):
        s.cyl(-0.8, 0, 0, 0.75, 2.6, FOIL, seg=(14, 8, 6)[s.q], n=n_(s))
        s.ball(-0.8, 2.6, 0, 0.74, FOIL, sy=0.5, seg=(14, 8, 6)[s.q], rings=4)
    dish(s, 1.2, r + 0.5, -2.2, 1.0, 2.4, 0.7)
    s.lay(11.2, 9.8, 5.6)


def wheel_(s, x, z, r=0.5, w=0.34):
    with s.at(x, r, z, rx=math.pi / 2):
        s.torus(0, 0, 0, r * 0.74, r * 0.27, STRUT, seg=(16, 9, 6)[s.q], tube=(6, 4, 3)[s.q], sq=1.0)
        s.cyl(0, -w * 0.3, 0, r * 0.55, w * 0.6, METAL, seg=(12, 7, 5)[s.q], n=0)


def roverbody(s, tone, wheels=True):
    """A moon rover, nose to +x."""
    if wheels:
        for x in (-1.5, 0, 1.5):
            for z in (-1.0, 1.0):
                wheel_(s, x, z)
    s.box(-2.0, 0.55, -0.85, 4.0, 0.3, 1.7, STRUT, b=0.05, n=n_(s))
    s.box(-0.5, 0.85, -0.85, 2.3, 1.35, 1.7, tone, b=0.3 if s.q < 2 else 0, n=(3, 1, 0)[s.q])
    s.box(1.0, 1.25, -0.7, 0.86, 0.75, 1.4, BLACKG, b=0.2 if s.q < 2 else 0, n=(2, 1, 0)[s.q])
    for z in (-1, 1):
        s.box(-0.2, 1.3, z * 0.83 - 0.05, 1.0, 0.6, 0.1, BLACKG, b=0.03 if s.q == 0 else 0, n=n_(s))
    s.box(-1.95, 0.85, -0.75, 1.3, 0.5, 1.5, METAL, b=0.05, n=n_(s))
    if s.q < 2:
        for i, c in enumerate((FOIL, TEAL)):
            s.cbox(-1.6 + i * 0.6, 1.35, 0.15 - i * 0.4, 0.5, 0.45, 0.6, c, b=0.05, n=n_(s))
        for z in (-0.55, 0.55):
            s.ball(1.88, 0.98, z, 0.13, LAMPG, seg=7, rings=5)
        mast(s, -0.3, -0.6, 2.2, 1.2)
        dish(s, -0.1, 2.35, 0.3, 0.42, 0.9, 0.7)


def drumStack(s):
    """Three round floors, one on another and each turned from the last, a ladder up the side, a glass bubble on top."""
    y = 0.6
    s.cyl(0, 0, 0, 4.0, 0.6, DARKDUST, seg=(24, 12, 8)[s.q], n=n_(s))
    for i, (r, h, dx, dz) in enumerate(((3.6, 2.9, 0, 0), (3.1, 2.7, 0.5, -0.4), (2.5, 2.5, -0.3, -0.2))):
        with s.at(dx, 0, dz):
            s.cyl(0, y, 0, r, h, PPANEL if i != 1 else PANEL, seg=(28, 14, 8)[s.q], n=2 if s.q == 0 else 0, b=0.25)
            if s.q < 2:
                for yy in (y + 0.45, y + h - 0.45):
                    s.torus(0, yy, 0, r + 0.02, 0.07, [ORANGE, METAL, TEAL][i], seg=28 if s.q == 0 else 14, tube=5 if s.q == 0 else 3)
            n = (6, 5, 4)[i]
            for k in range(n):
                a = (k + (0.5 if i == 0 else 0.2 * i)) / n * TAU
                with s.at(math.sin(a) * (r - 0.02), y + h * 0.52, math.cos(a) * (r - 0.02), ry=a):
                    port(s, 0, 0, 0.5, 0.08)
        y += h
    with s.at(0, 0, 3.2):
        lock(s, 0, 0.6, 1.4, 2.1, 1.3)
    with s.at(-0.3, 0, -0.2):
        geodesic(s, 2.0, y, 0.95, 10, rows=3)
        leaves_in(s, 1.6, y - 0.05, 6)
    if s.q < 2:
        for q in (-0.25, 0.25):
            s.rod([(3.75, 0.2, q), (3.75, 6.3, q)], 0.05, ORANGE, seg=4)
        for i in range(16 if s.q == 0 else 6):
            s.rod([(3.75, 0.5 + i * 5.6 / (16 if s.q == 0 else 6), -0.25), (3.75, 0.5 + i * 5.6 / (16 if s.q == 0 else 6), 0.25)], 0.035, METAL, seg=4)
        s.rod([(-3.6, 0, 1.0), (-3.7, 3.4, 0.9), (-2.7, 6.4, 0.6)], 0.11, FOIL, seg=6)
    s.lay(8.8, 9.4, 10.8)


def tankWorks(s):
    """Water works: great round tanks for melted ice in cradles, pipes between them, a control cabin with a wide window."""
    for i, (x, r, c) in enumerate(((-4.2, 2.3, PPANEL), (0.7, 1.9, FOIL))):
        s.ball(x, r + 0.9, -0.8, r, c, seg=(24, 12, 8)[s.q], rings=(14, 8, 5)[s.q])
        for a in np.arange(5) / 5 * TAU:
            s.rod([(x + math.sin(a) * r * 1.05, 0, -0.8 + math.cos(a) * r * 1.05), (x + math.sin(a) * r * 0.9, r + 0.7, -0.8 + math.cos(a) * r * 0.9)], 0.12, STRUT, seg=(6, 4, 3)[s.q])
        if s.q < 2:
            s.torus(x, r + 0.9, -0.8, r + 0.05, 0.12, [TEAL, METAL][i], seg=26 if s.q == 0 else 12, tube=5)
            s.torus(x, 0.25, -0.8, r * 1.05, 0.08, STRUT, seg=20 if s.q == 0 else 10, tube=4)
            s.cyl(x, 2 * r + 0.8, -0.8, 0.4, 0.4, METAL, seg=10, n=1)
    if s.q < 2:
        s.rod([(-4.2, 5.6, -0.8), (-4.2, 6.3, -0.8), (0.7, 6.3, -0.8), (0.7, 4.9, -0.8)], 0.14, TEAL, seg=7 if s.q == 0 else 4)
        s.rod([(-4.2, 0.9, 1.3), (-4.2, 0.35, 2.2), (4.6, 0.35, 2.2), (4.6, 1.0, 1.7)], 0.16, ORANGE, seg=7 if s.q == 0 else 4)
        for x in (-2.0, 1.4):
            s.cbox(x, 0, 2.2, 0.4, 0.4, 0.6, STRUT, b=0.04, n=n_(s))
    with s.at(5.0, 0, 0.2):
        s.cbox(0, 0.5, 0, 3.8, 3.1, 4.0, PANEL, b=0.35 if s.q < 2 else 0, n=(3, 1, 0)[s.q])
        legs(s, [(-1.4, -1.4), (1.4, -1.4), (-1.4, 1.4), (1.4, 1.4)], 0.6, 0.12, 0.3)
        with s.at(0, 0, 2.0):
            s.box(-1.55, 1.9, -0.05, 3.1, 1.0, 0.12, BLACKG, b=0.06, n=n_(s))
            s.pane(-0.75, 1.98, 1.3, 0.84, 0.09)
            s.pane(0.75, 1.98, 1.3, 0.84, 0.09)
            s.box(-1.9, 3.35, 0, 3.8, 0.12, 0.7, ORANGE, b=0.03, n=n_(s), skip="z")
            s.box(-0.5, 0.55, 0, 1.0, 1.2, 0.08, STRUT, b=0.03, n=n_(s)) if s.q < 2 else None
        dish(s, 0.7, 4.3, -0.6, 1.1, 0.4, 0.75)
        mast(s, -1.2, -1.2, 3.6, 2.4)
    s.lay(14.0, 7.6, 7.0)


def starRoom(s):
    """The star room: a white drum with a turning dome cut open for the glass eye that looks out of it."""
    s.cyl(0, 0, 0, 4.1, 0.4, DARKDUST, seg=(26, 13, 8)[s.q], n=n_(s))
    drum(s, 3.4, 0.4, 3.9, PPANEL, [(0.8, win(0, 1.6, 0.9, 1.2, "round", tone=METAL)), (-0.8, win(0, 1.6, 0.9, 1.2, "round", tone=METAL)), (2.2, win(0, 1.6, 0.9, 1.2, "round")), (-2.2, win(0, 1.6, 0.9, 1.2, "round"))], deep=0.3, trim=METAL)
    with s.at(0, 0, 3.0):
        lock(s, 0, 0.35, 1.3, 2.1, 1.2, stripe=TEAL)
    s.torus(0, 3.95, 0, 3.5, 0.22, ORANGE, seg=(28, 14, 9)[s.q], tube=(6, 4, 3)[s.q]) if s.q < 2 else None
    # The dome, with a gap from its foot to past its top.
    g = 0.24
    v = np.linspace(0, math.pi / 2, (8, 5, 4)[s.q])
    pr = np.stack([3.45 * np.cos(v), 4.0 + 3.3 * np.sin(v)], 1)
    turn = 0.55
    s.lathe(None, METAL.but(c=0xdfe5ea), smooth=pr, seg=(24, 12, 8)[s.q], a0=math.pi / 2 - turn + g, a1=math.pi / 2 - turn + TAU - g)
    s.lathe(None, BLACKG, smooth=np.stack([3.2 * np.cos(v), 4.0 + 3.05 * np.sin(v)], 1), seg=(14, 8, 6)[s.q])
    with s.at(0, 4.6, 0, ry=turn):
        with s.at(0, 0, 0, rx=0.75):
            s.cyl(0, 0.4, 0, 0.62, 4.4, PANEL, seg=(16, 9, 6)[s.q], n=n_(s))
            s.cyl(0, 4.1, 0, 0.74, 0.7, ORANGE, seg=(16, 9, 6)[s.q], n=n_(s))
            s.cyl(0, 4.8, 0, 0.55, 0.06, Tone(0x3f6fd0, "clean", 0.1, 0.4), seg=(16, 9, 6)[s.q], n=0)
    if s.q < 2:
        s.cyl(3.1, 0, 3.0, 0.5, 0.75, FOIL, seg=10, n=1)
        s.cyl(-3.3, 0, 2.7, 0.4, 1.0, TEAL, seg=10, n=1)
    s.lay(8.8, 9.4, 9.0)


def hopStation(s):
    """The hopper stop: a round glass waiting room on one leg, a landing ring of lamps on its roof, a lift in a tube."""
    s.cyl(0, 0, 0, 2.6, 0.4, DARKDUST, seg=(20, 11, 8)[s.q], n=n_(s))
    s.lathe([(1.5, 0.4), (0.9, 1.4), (0.9, 3.6), (2.0, 4.6)], PANEL, r=0.05, n=1 if s.q == 0 else 0, seg=(18, 10, 7)[s.q])
    k = (12, 9, 8)[s.q]
    p = 4.2 * math.cos(math.pi / k)
    W = 2 * 4.2 * math.sin(math.pi / k)
    s.cyl(0, 4.4, 0, 4.5, 0.5, PPANEL, seg=(28, 14, 8)[s.q], n=n_(s))
    for i in range(k):
        a = (i + 0.5) / k * TAU
        with s.at(math.sin(a) * p, 0, math.cos(a) * p, ry=a):
            s.pane(0, 4.9, W, 2.1, 0, "shop")
            if s.q < 2:
                s.box(-W / 2 - 0.06, 4.9, -0.06, 0.12, 2.1, 0.12, RIB, n=0)
    s.cyl(0, 7.0, 0, 5.0, 0.55, PANEL, seg=(28, 14, 8)[s.q], n=n_(s))
    if s.q < 2:
        s.torus(0, 7.3, 0, 5.0, 0.13, ORANGE, seg=30 if s.q == 0 else 14, tube=5)
        for i in range(12):
            a = i / 12 * TAU
            s.ball(math.sin(a) * 4.4, 7.62, math.cos(a) * 4.4, 0.13, GLOWB if i % 2 else LAMPG, seg=6, rings=4)
        s.torus(0, 7.57, 0, 2.6, 0.06, ORANGE, seg=24, tube=4)
    with s.at(3.4, 0, -3.4):  # the lift
        s.cyl(0, 0, 0, 0.9, 8.6, Tone(0xbcd4e0, "clean", 0.12), seg=(14, 8, 6)[s.q], n=0)
        for y in np.arange(0, 8.7, 2.15) if s.q < 2 else ():
            s.torus(0, y, 0, 0.95, 0.09, METAL, seg=14, tube=4)
        s.ball(0, 8.6, 0, 0.92, PANEL, sy=0.5, seg=(12, 7, 5)[s.q], rings=4)
    s.lay(10.4, 10.8, 9.2)


# ---------- The moon city ----------

def combFlats(s):
    """Homes like a honeycomb: six-sided rooms stacked in a wall, each with its own wide window, some of them gardens."""
    r = 2.1
    w = r * math.sqrt(3)
    cols, rows = 5, 5
    s.box(-8.6, 0, -3.8, 17.2, 0.7, 7.6, DARKDUST, b=0.06, n=n_(s), skip="y")
    for j in range(rows):
        n = cols - (j % 2)
        for i in range(n):
            x = (i - (n - 1) / 2) * w
            y = 0.7 + r + j * r * 1.5
            out = 0.5 * ((i * 3 + j * 2) % 4)
            a = np.arange(6) / 6 * TAU + math.pi / 6
            line = [(x + math.cos(v) * r, y + math.sin(v) * r) for v in a]
            inner = [(x + math.cos(v) * r * 0.78, y + math.sin(v) * r * 0.78) for v in a]
            garden = (i * 2 + j) % 5 == 3
            for ry in (0, math.pi):
                with s.at(0, 0, 0, ry=ry):
                    L = [(q[0] if ry == 0 else -q[0], q[1]) for q in line]
                    I = [(q[0] if ry == 0 else -q[0], q[1]) for q in inner]
                    if ry:
                        L, I = L[::-1], I[::-1]
                    if s.q == 2:
                        s.m.slab(L, 0, 3.0 + out * 0.6, PPANEL, b=0, r=0.0, n=1, bn=1, back=False)
                    else:
                        s.m.slab(L, 0, 3.0 + out, [PPANEL, PANEL][(i + j) % 2], holes=[I], b=0.06 if s.q == 0 else 0, r=0.0, n=1, bn=1, back=False)
                    xx = x if ry == 0 else -x
                    z = 3.0 + out * (0.6 if s.q == 2 else 1) + (0.03 if s.q == 2 else -0.7)
                    s.pane(xx, y - r * 0.8, r * 1.4 if s.q < 2 else r * 1.2, r * 1.6 if s.q < 2 else r * 1.3, z, "room" if not garden else "shop")
                    if s.q < 2:
                        s.box(xx - r * 0.66, y - r * 0.72, z, r * 1.32, 0.5, 0.75, [ORANGE, TEAL, METAL][(i + j * 2) % 3], n=0, skip="z")
                        if garden:
                            for k in range(3):
                                s.ball(xx - 0.7 + k * 0.7, y - r * 0.3, z + 0.5, 0.5, LEAFY.but(c=[0x4f9a3c, 0x7fc04a, 0xe8577a][k]), seg=6, rings=4)
    solar(s, -3.0, 0.7 + r + 4 * r * 1.5 + r + 0.6, 0, 4.2, 2.6, 0.4)
    dish(s, 3.0, 0.7 + r + 4 * r * 1.5 + r + 0.8, 0, 1.4, 0.4, 0.7)
    s.lay(18, 10.6, 19)


def ringFlats(s):
    """A great white tyre of homes standing on edge in a cradle, a garden hung in its middle."""
    R, r = 7.4, 2.3
    y = R + r + 0.3
    k = (24, 16, 10)[s.q]
    with s.at(0, y, 0, rx=math.pi / 2):
        s.torus(0, 0, 0, R, r, PPANEL, seg=(40, 22, 12)[s.q], tube=(12, 8, 5)[s.q])
        if s.q < 2:
            for q in (-1, 1):
                s.torus(0, q * r * 0.8, 0, R + r * 0.62, 0.13, ORANGE, seg=40 if s.q == 0 else 20, tube=4)
    for ry in (0, math.pi):
        with s.at(0, 0, 0, ry=ry):
            for i in range(k):
                a = i / k * TAU
                port(s, math.cos(a) * R, y + math.sin(a) * R, 0.72 if s.q < 2 else 1.0, r + 0.04, METAL)
    for sg in (-1, 1):
        s.m.slab([(sg * 3.0, 0), (sg * 9.4, 0), (sg * 8.0, 4.2), (sg * 5.6, 2.4)][:: 1 if sg > 0 else -1], -2.6, 5.2, DARKDUST, b=0.06 if s.q == 0 else 0, r=0.0, n=1, bn=1)
        for i in range(3 if s.q < 2 else 0):
            a = 0.5 + i * 0.55
            s.rod([(sg * math.cos(a) * 2.2, y + math.sin(a) * 1.4 - 1.0, 0), (sg * math.cos(a) * 5.2, y + math.sin(a) * 5.2, 0)], 0.09, METAL, seg=4)
    s.cyl(0, y - 2.2, 0, 3.0, 0.6, PANEL, seg=(20, 10, 7)[s.q], n=n_(s))
    with s.at(0, 0, 0):
        leaves_in(s, 2.6, y - 1.65, 9)
        geodesic(s, 2.9, y - 1.6, 0.9, 10, rows=3) if s.q < 2 else None
    s.lay(20, 6, 2 * (R + r) + 1)


def vaultHall(s):
    """The base's great hall: five glass vaults side by side, the middle one tallest, a wood growing under them."""
    d = 14.0
    s.box(-15, 0, -d / 2 - 0.6, 30, 0.6, d + 1.2, DARKDUST, b=0.06, n=n_(s), skip="y")
    for i, (x, r) in enumerate(((-11.4, 3.0), (-6.3, 3.9), (0, 5.4), (6.3, 3.9), (11.4, 3.0))):
        a = np.linspace(0, math.pi, (13, 8, 6)[s.q])
        for z in np.linspace(-d / 2, d / 2, (6, 4, 3)[s.q]):
            s.rod([(x + math.cos(v) * r, 0.6 + math.sin(v) * r * 1.45, z) for v in a], 0.17, RIB, seg=(6, 4, 3)[s.q])
        for v in np.linspace(0.35, math.pi - 0.35, (6, 4, 3)[s.q]):
            s.rod([(x + math.cos(v) * r, 0.6 + math.sin(v) * r * 1.45, -d / 2), (x + math.cos(v) * r, 0.6 + math.sin(v) * r * 1.45, d / 2)], 0.08, RIB, seg=(4, 3, 3)[s.q])
        for k in range((7, 5, 3)[s.q]):
            h = r * (0.62 + 0.3 * ((k * 0.618) % 1))
            zz = -d / 2 + 1.6 + k * (d - 3.2) / ((7, 5, 3)[s.q] - 1)
            xx = x + (-1) ** k * r * 0.3
            if s.q < 2:
                s.rod([(xx, 0.6, zz), (xx, h, zz)], 0.12, Tone(0x7a5638, "bark", 0.9), seg=5)
            s.ball(xx, 0.6 + h, zz, r * 0.36, LEAFY.but(c=[0x4f9a3c, 0x7fc04a, 0x3f8a44, 0xf4a7c0][(k + i) % 4]), seg=(9, 6, 5)[s.q], rings=(6, 4, 3)[s.q])
        s.quad((x - r, 0.62, d / 2), (x + r, 0.62, d / 2), (x + r, 0.62, -d / 2), (x - r, 0.62, -d / 2), Tone(0x6b8a44, "turf", 0.95))
    with s.at(0, 0, d / 2):
        lock(s, 0, 0.5, 2.6, 3.2, 1.6)
    s.lay(31, 17, 9.4)


def haloTower(s):
    """A thin white needle with three great rings of rooms round it, each tilted its own way, held by spokes."""
    n, fh, k = 25, 3.2, (12, 10, 8)[s.q]
    R = lambda j: 3.9 * (1 - 0.45 * (j / n) ** 1.6)
    foot(s, 9.6, 6.0, PANEL, 3)
    loft(s, lambda j: ring(k, R(j)), 6.0, n, fh)
    ribs(s, lambda j: ring(k, R(j)), 6.0, n, fh, range(0, k, 2), PANEL, 0.24, 0.08, top=3)
    H = 6.0 + n * fh
    for i, (j, big, rx, rz) in enumerate(((7, 8.6, 0.1, 0.05), (14, 7.4, -0.12, 0.1), (20, 5.8, 0.08, -0.14))):
        y = 6.0 + j * fh
        with s.at(0, y, 0, rx=rx, rz=rz):
            s.torus(0, 0, 0, big, 1.35, PANEL, seg=(40, 24, 14)[s.q], tube=(8, 6, 4)[s.q])
            s.torus(0, 0.1, 0, big + 1.0, 0.5, Tone(0xffe2a8, "clean", 0.3, g=0.55), seg=(40, 24, 14)[s.q], tube=(5, 4, 3)[s.q])
            s.torus(0, 1.1, 0, big + 0.2, 0.2, [ORANGE, TEAL, FOIL][i], seg=(40, 24, 14)[s.q], tube=3)
            for q in range(6 if s.q < 2 else 3):
                a = q / (6 if s.q < 2 else 3) * TAU
                s.rod([(math.sin(a) * R(j) * 0.9, 0, math.cos(a) * R(j) * 0.9), (math.sin(a) * (big - 1.2), 0, math.cos(a) * (big - 1.2))], 0.3, METAL, seg=(6, 4, 3)[s.q])
    s.cyl(0, H, 0, R(n), 3.0, PANEL, top=0.5, seg=k, n=0)
    s.rod([(0, H + 2.6, 0), (0, H + 11, 0)], 0.22, METAL, seg=(6, 4, 3)[s.q], scale=[1, 0.4])
    s.ball(0, H + 11, 0, 0.4, Tone(0xff5a3c, "clean", 0.3, g=1.0), seg=6, rings=4)
    s.lay(20, 20, H + 12)


def shardTower(s):
    """A crystal: flat faces of dark glass that lean in and are cut off slanting, white along every edge."""
    n, fh = 26, 3.2
    base = np.array([[-6.6, 3.4], [-2.2, 6.6], [4.6, 5.0], [7.0, -0.6], [3.4, -6.2], [-4.4, -5.2]])
    top = np.array([[-1.8, 1.6], [-0.4, 2.8], [2.0, 1.9], [2.6, -0.3], [1.2, -2.2], [-1.4, -1.8]])

    def at(j):
        u = j / n
        return base * (1 - u ** 1.25) + (top + (1.2 * u, -0.8 * u)) * u ** 1.25
    s.box(-7.6, 0, -7.2, 15.2, 0.6, 14.6, DARKDUST, b=0.06, n=n_(s), skip="y")
    loft(s, at, 0.6, n, fh, bays=2)
    ribs(s, at, 0.6, n, fh, range(6), PANEL, 0.34, 0.04)
    H = 0.6 + n * fh
    T = at(n)
    tip = np.array([T[3][0], H + 9.0, T[3][1]])
    for i in range(6):
        a, b = T[i], T[(i + 1) % 6]
        q = np.array([[a[0], H, a[1]], [b[0], H, b[1]], tip])
        nn = np.cross(q[1] - q[0], q[2] - q[0])
        if np.linalg.norm(nn) > 1e-3:
            s.add(q, np.tile(nn / np.linalg.norm(nn), (3, 1)), q[:, :2] * 0.5, np.array([[0, 1, 2]]), BLACKG)
            s.rod([q[0], tip], 0.2, PANEL, seg=(5, 3, 3)[s.q])
    for j in range(4, n, (4, 4, 8)[s.q]):
        plate(s, at(j), 0.6 + j * fh - 0.15, 0.3, PANEL, 0.12)
    s.lay(16, 15, H + 9)


def podTower(s):
    """A bare core with rooms plugged into it all the way up, each a round-cornered box with one great window; some still to come."""
    n = 17
    fh = 4.2
    s.box(-6.4, 0, -6.4, 12.8, 0.6, 12.8, DARKDUST, b=0.06, n=n_(s), skip="y")
    H = 0.6 + n * fh
    s.cbox(0, 0.6, 0, 4.4, H + 3.0, 4.4, METAL, b=0.2 if s.q == 0 else 0, n=n_(s))
    for q in (-1, 1):
        for p in (-1, 1):
            s.rod([(q * 2.5, 0.6, p * 2.5), (q * 2.5, H + 4, p * 2.5)], 0.26, STRUT, seg=(6, 4, 3)[s.q])
    for j in range(n):
        for i in range(4):
            if (j * 5 + i * 3) % 7 == 0 and j > 2:
                continue
            y = 0.8 + j * fh
            L = 3.6 + 1.0 * ((j * 3 + i * 5) % 3)
            with s.at(0, 0, 0, ry=i * math.pi / 2):
                c = [PPANEL, PANEL, PPANEL, ORANGE, PPANEL, TEAL][(j * 2 + i * 3) % 6]
                s.box(-2.3 + 0.5 * ((i + j) % 2), y, 2.0, 4.0, fh - 0.5, L, c, b=0.4 if s.q == 0 else 0, n=(2, 0, 0)[s.q], skip="z")
                x = -0.3 + 0.5 * ((i + j) % 2)
                s.pane(x, y + 0.6, 3.0, fh - 1.6, 2.0 + L + 0.02)
                if s.q < 2:
                    s.box(x - 1.65, y + 0.45, 2.0 + L - 0.02, 3.3, 0.16, 0.3, METAL, n=0, skip="z")
                    s.box(x - 1.65, y + fh - 1.0, 2.0 + L - 0.02, 3.3, 0.16, 0.3, METAL, n=0, skip="z")
    dish(s, 0, H + 5.2, 0, 2.6, 0.5, 0.6)
    s.lay(15, 15, H + 8)


def bigEar(s):
    """The landmark's foot: a ring of lattice legs and a turning table, for the great dish (it moves: eardish)."""
    s.cyl(0, -3, 0, 11.0, 3.6, DARKDUST, seg=(32, 16, 10)[s.q], n=n_(s))
    n = 8
    for i in range(n):
        a, b = i / n * TAU, (i + 1) / n * TAU
        p = lambda v, r, y: (math.sin(v) * r, y, math.cos(v) * r)
        s.rod([p(a, 9.0, 0.6), p(a, 5.4, 10.6)], 0.34, PANEL, seg=(7, 4, 3)[s.q])
        if s.q < 2:
            s.rod([p(a, 9.0, 0.6), p(b, 7.2, 5.6)], 0.16, METAL, seg=4)
            s.rod([p(b, 9.0, 0.6), p(a, 7.2, 5.6)], 0.16, METAL, seg=4)
            s.rod([p(a, 7.2, 5.6), p(b, 7.2, 5.6)], 0.2, METAL, seg=4)
            s.rod([p(a, 7.2, 5.6), p(b, 5.4, 10.6)], 0.16, METAL, seg=4)
    s.cyl(0, 10.5, 0, 6.2, 1.0, PANEL, seg=(28, 14, 9)[s.q], n=n_(s))
    s.torus(0, 11.0, 0, 6.2, 0.3, ORANGE, seg=(28, 14, 9)[s.q], tube=4)
    s.cbox(0, 0.6, 0, 4.0, 4.0, 4.0, PPANEL, b=0.4 if s.q == 0 else 0, n=n_(s))
    with s.at(0, 0, 2.0):
        lock(s, 0, 0.6, 1.4, 2.2, 1.2)
    s.lay(24, 24, 12)


def eardish(s):
    """The great dish and its arms, standing on the table (y 0), looking up and to +z."""
    for x in (-1, 1):
        s.m.slab([(x * 5.0 - 0.6, 0), (x * 5.0 + 0.6, 0), (x * 5.0 + 0.4, 9.0), (x * 5.0 - 0.4, 9.0)], -1.6, 3.2, PANEL, b=0.05 if s.q == 0 else 0, r=0.0, n=1, bn=1)
        s.ball(x * 5.0, 9.0, 0, 1.3, ORANGE, sx=0.8, seg=(12, 8, 5)[s.q], rings=(8, 5, 4)[s.q])
    with s.at(0, 9.6, 0, rx=0.72):
        R = 15.0
        v = np.linspace(0.0, 1, (11, 7, 4)[s.q])
        k = (44, 24, 14)[s.q]
        y = lambda q: 0.34 * R * q ** 2 - 1.0
        s.lathe(None, PANEL.but(c=0xf7f7f4), smooth=np.stack([np.maximum(R * v, 0.001), y(v)], 1)[::-1], seg=k, lining=True)
        s.lathe(None, Tone(0xaab2bc, "panel", 0.5), smooth=np.stack([np.maximum(R * v, 0.001), y(v) - 0.35], 1), seg=k, lining=True)
        s.torus(0, y(1.0) - 0.15, 0, R, 0.3, ORANGE, seg=k, tube=(6, 4, 3)[s.q])
        if s.q < 2:
            for i in range(16 if s.q == 0 else 8):
                a = i / (16 if s.q == 0 else 8) * TAU
                q = np.linspace(0.12, 1, 7)
                s.rod([(math.cos(a) * R * u, y(u) + 0.05, math.sin(a) * R * u) for u in q], 0.06, METAL, seg=3)
                s.rod([(math.cos(a) * R * u, y(u) - 0.8 * (1 - u) - 0.4, math.sin(a) * R * u) for u in q], 0.16, STRUT, seg=4)
        for i in range(3):
            a = i / 3 * TAU + 0.5
            s.rod([(math.cos(a) * R * 0.72, y(0.72), math.sin(a) * R * 0.72), (0, R * 0.72, 0)], 0.17, METAL, seg=(6, 4, 3)[s.q])
        s.cyl(0, R * 0.68, 0, 1.0, 1.6, ORANGE, top=0.7, seg=(14, 8, 6)[s.q], n=n_(s))
    s.lay(31, 31, 24)


NEAR = [dustDome, barrelHome, oldLander, growHouse, roverShed, drumStack, tankWorks, starRoom, hopStation]
BLOCKS = [combFlats, ringFlats, vaultHall, haloTower, shardTower, podTower, bigEar, eardish]
