"""
The tropical island's houses (phase 41): leaf roofs that nearly touch the ground, floors up on posts, painted boards and
tin with lace along the edge, a hall for canoes, huts out over the lagoon. Later terraces and towers of cane and shell.
Nothing here is a copy of a real building, and nothing is a place of worship.
"""
from arch import LEAFY
from roofs import *  # noqa: F401,F403
from roofs import _dimmed

CANE = Tone(0xd8b06a, "wood", 0.7)
DARKCANE = Tone(0x8a6236, "wood", 0.75)
WOVEN = Tone(0xd9b87c, "weave", 0.9)
PWOVEN = Tone(0xffffff, "weave", 1.0)
CORAL = Tone(0xf4ecdc, "stone", 0.9)
TIN = Tone(0xb8c4c6, "seam", 0.45, 0.35)
PTIN = Tone(0xffffff, "seam", 1.0)
WHITEW = Tone(0xfaf6ea, "planks", 0.6)
AQUA = Tone(0x1fa6a0, "planks", 0.6)
SUNNY = Tone(0xf4b73a, "planks", 0.6)
PINK = Tone(0xe8577a, "planks", 0.6)
SEAW = Tone(0x2f6fb0, "planks", 0.6)
BOARDS = Tone(0xb98a5a, "planks", 0.8)
SHELL = Tone(0xf7e6d8, "clean", 0.35)
GREY = Tone(0x8f7a62, "wood", 0.85)


def steps(s, x, z, y, w=1.4, tone=BOARDS):
    """A few open steps up to a floor at y."""
    n = max(2, int(y / 0.27))
    for i in range(n if s.q < 2 else 1):
        if s.q == 2:
            s.box(x - w / 2, 0, z, w, y * 0.6, n * 0.3, tone, n=0)
            break
        s.box(x - w / 2, (i + 1) * y / (n + 1) - 0.07, z + (n - i - 1) * 0.3, w, 0.08, 0.32, tone, n=0)
    if s.q < 2:
        for q in (-1, 1):
            s.rod([(x + q * w / 2, 0, z + n * 0.3), (x + q * w / 2, y, z)], 0.06, DARKCANE, seg=5 if s.q == 0 else 3)


def floats_(s, x, y, z, n=5):
    """Glass floats and shells on a string."""
    if s.q:
        return
    s.rod([(x, y, z), (x, y - n * 0.24, z)], 0.012, ROPE, seg=3, caps=False)
    for i in range(n):
        s.ball(x, y - 0.12 - i * 0.24, z, 0.08 + 0.02 * (i % 2), Tone([0x3fb0b0, 0xf7e6d8, 0xf0a03c, 0x3f8fd0][i % 4], "clean", 0.25), seg=7, rings=5)


def surfboards(s, x, z, n=4, ry=0.0):
    c = [0xf6f1e6, 0xf0a52e, 0x1fa6a0, 0xe8577a, 0x2f7fd0]
    with s.at(x, 0, z, ry=ry):
        if s.q < 2:
            s.rod([(-0.5, 0.9, -0.05), (n * 0.62, 0.9, -0.05)], 0.05, DARKCANE, seg=5)
        for i in range(n):
            with s.at(i * 0.6, 1.2, 0.05, rx=-0.16, rz=0.04 * (i % 3 - 1)):
                s.ball(0, 0, 0, 1.2, Tone(c[i % 5], "clean", 0.35), sx=0.23, sz=0.045, seg=(12, 7, 5)[s.q], rings=(10, 6, 4)[s.q])
                if s.q == 0:
                    s.box(-0.03, -1.0, 0.02, 0.06, 2.0, 0.045, Tone(c[(i + 2) % 5], "clean", 0.4), n=0)


def hammock(s, a, b, c=0xe8577a):
    """Cloth slung between two posts."""
    if s.q == 2:
        return
    a, b = np.array(a, float), np.array(b, float)
    f = lambda u, v: np.stack([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.75 * np.sin(np.pi * u) + 0.22 * (2 * v - 1) ** 2 * np.sin(np.pi * u), a[2] + (b[2] - a[2]) * u + (0.5 - v) * 0.95 * np.sin(np.pi * u) ** 0.6], -1)
    s.sheet(f, 8 if s.q == 0 else 4, 4, Tone(c, "stripe", 0.9))
    s.sheet(lambda u, v: f(1 - u, v) - (0, 0.03, 0), 8 if s.q == 0 else 4, 4, Tone(0xf4e4c4, "canvas", 0.9))


def screen(s, x0, x1, y0, y1, z, tone=WOVEN, step=0.9):
    """A wall of woven leaf between cane posts (its outside at z)."""
    s.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), tone, cut=2 if s.q == 0 else 1)
    if s.q < 2:
        n = max(1, int((x1 - x0) / step))
        for i in range(n + 1):
            x = x0 + i * (x1 - x0) / n
            s.rod([(x, y0, z + 0.03), (x, y1, z + 0.03)], 0.055, DARKCANE, seg=5 if s.q == 0 else 3, caps=False)
        for y in (y0 + 0.08, y1 - 0.08) + (((y0 + y1) / 2,) if s.q == 0 else ()):
            s.rod([(x0, y, z + 0.05), (x1, y, z + 0.05)], 0.045, DARKCANE, seg=5 if s.q == 0 else 3, caps=False)


def roundHut(s):
    """A round house: coral-stone foot, painted wall, a deep porch all round under one great cone of thatch."""
    r = 3.5
    s.cyl(0, 0, 0, r + 1.15, 0.34, CORAL, seg=(24, 12, 8)[s.q], n=n_(s))
    ops = [(0, door(0, 0.36, 1.15, 2.05, "low", tone=AQUA)), (0.9, win(0, 1.2, 0.85, 1.1, tone=WHITEW, shut=(160, 160), shut_tone=AQUA)), (-0.9, win(0, 1.2, 0.85, 1.1, tone=WHITEW, shut=(160, 160), shut_tone=AQUA)),
           (2.0, win(0, 1.2, 0.85, 1.1, tone=WHITEW)), (-2.0, win(0, 1.2, 0.85, 1.1, tone=WHITEW)), (math.pi, win(0, 1.2, 0.85, 1.1))]
    drum(s, r, 0.34, 2.9, PSTUCCO, ops, deep=0.3, trim=CORAL)
    n = (12, 8, 6)[s.q]
    for i in range(n):
        a = (i + 0.5) / n * TAU
        s.rod([(math.sin(a) * (r + 0.95), 0.3, math.cos(a) * (r + 0.95)), (math.sin(a) * (r + 1.0), 2.55, math.cos(a) * (r + 1.0))], 0.11, GREY, seg=(7, 4, 3)[s.q])
    cone(s, r + 1.75, 2.35, 4.9, courses=6)
    if s.q < 2:
        cone(s, 0.85, 6.75, 1.05, OLDTHATCH, 2, tip=True)
        s.box(-0.8, 0, r + 1.0, 1.6, 0.18, 0.7, CORAL, b=0.04, n=n_(s), skip="y")
        jar(s, 2.3, 0.34, r + 0.35, 0.3)
        jar(s, 2.85, 0.34, r - 0.1, 0.2, Tone(0x3f8f94, "clean", 0.4))
        for a in (0.45, -0.55, 1.4):
            floats_(s, math.sin(a) * (r + 1.0), 2.45, math.cos(a) * (r + 1.0))
        wall_lamp(s, 0.95, 2.1, 0.4) if False else None
        with s.at(0.95, 0, r):
            wall_lamp(s, 0, 2.2, 0.45)
    s.lay(10.4, 10.4, 8.0)


def stiltLodge(s):
    """A lodge up on posts, its ridge climbing to both ends; you can see the sea under it. A swinging bed below."""
    w, d, y0, y1 = 6.8, 6.6, 2.5, 5.2
    stilts(s, [(x, z) for x in (-3.4, 0, 3.4) for z in (-3.1, 0.2, 3.1)] + [(x, 4.9) for x in (-3.4, 0, 3.4)], 0, y0, 0.16, GREY)
    if s.q < 2:
        for x in (-3.4, 3.4):
            s.rod([(x, 0.3, -3.1), (x, y0 - 0.2, 0.2)], 0.07, GREY, seg=4)
    deck(s, -4.0, -3.7, 4.0, 5.3, y0, BOARDS)
    with s.at(0, 0, 0.2):
        storey(s, w, d - 0.8, y0, y1, PWOVEN, {"f": [door(-1.2, y0 + 0.05, 1.3, 2.1, tone=SUNNY), win(1.5, y0 + 0.8, 1.6, 1.2, tone=DARKCANE, sill_tone=BOARDS, hood=OLDTHATCH, hood_out=0.6)],
               "r": [win(-1.2, y0 + 0.8, 1.2, 1.2, tone=DARKCANE, sill_tone=BOARDS), win(1.2, y0 + 0.8, 1.2, 1.2, tone=DARKCANE, sill_tone=BOARDS)], "l": [win(0, y0 + 0.8, 1.6, 1.2, tone=DARKCANE, sill_tone=BOARDS)], "b": [win(0, y0 + 0.8, 1.4, 1.2)]}, deep=0.26, trim=BOARDS)
    for x in (-3.8, -1.3, 1.3, 3.8):
        s.rod([(x, y0, 5.1), (x, y1 + 0.1, 5.1)], 0.09, DARKCANE, seg=(6, 4, 3)[s.q])
    rails(s, [(-3.9, 2.9), (-3.9, 5.15), (3.9, 5.15), (3.9, 2.9)], y0, CANE, "cross", 0.8)
    saddle(s, 8.2, 9.0, y1 - 0.2, 3.6, 1.7, 1.5, 0.55, gable=WOVEN, z=0.8, courses=5)
    steps(s, 2.6, 5.3, y0, 1.4)
    hammock(s, (-3.4, 1.9, 3.1), (0, 1.9, 0.2), 0x1fa6a0)
    for x in (-2.55, 0.0, 2.55):
        lantern(s, x, y1 + 0.1, 5.1, 0.16, int(x))
    if s.q < 2:
        jar(s, 1.5, 0, 1.6, 0.36)
        jar(s, 2.3, 0, 1.2, 0.26, Tone(0xd98a4a, "concrete", 0.8))
    s.lay(9.2, 12.6, 11.2)


def lacework(s, x0, x1, y, z, tone=WHITEW, h=0.42):
    """Cut wooden lace hanging from an edge."""
    if s.q == 2:
        return
    s.box(x0, y - 0.12, z - 0.03, x1 - x0, 0.14, 0.07, tone, n=0)
    n = int((x1 - x0) / 0.3)
    for i in range(n if s.q == 0 else 0):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        s.box(x - 0.09, y - h * (0.75 + 0.25 * (i % 2)), z - 0.02, 0.18, h * 0.7, 0.045, tone, n=0)
        s.ball(x, y - h * (0.78 + 0.25 * (i % 2)), z, 0.07, tone, seg=5, rings=4, sz=0.4)


def paintHouse(s):
    """A bright board house: a porch with wooden lace, tall shutters, a steep tin roof with two little gables."""
    w, d, y0, h = 9.2, 7.2, 0.7, 3.9
    stilts(s, [(x, z) for x in (-4.2, 0, 4.2) for z in (-3.0, 3.2, 5.0)], 0, y0, 0.2, CORAL)
    deck(s, -w / 2 - 0.2, -d / 2, w / 2 + 0.2, d / 2 + 2.0, y0, BOARDS)
    storey(s, w, d, y0, h, PPLANK, {"f": [door(0, y0 + 0.05, 1.3, 2.35, tone=WHITEW, band=True), win(-3.1, y0 + 0.45, 1.1, 1.95, tone=WHITEW, shut=(168, 168), shut_tone=WHITEW), win(3.1, y0 + 0.45, 1.1, 1.95, tone=WHITEW, shut=(168, 150), shut_tone=WHITEW)],
           "r": [win(x, y0 + 0.7, 1.1, 1.6, tone=WHITEW, shut=(165, 165), shut_tone=WHITEW) for x in (-1.9, 1.7)], "l": [win(x, y0 + 0.7, 1.1, 1.6, tone=WHITEW, shut=(165, 165), shut_tone=WHITEW) for x in (-1.7, 1.9)], "b": [win(-2, y0 + 0.7, 1.1, 1.5), win(2, y0 + 0.7, 1.1, 1.5)]}, trim=WHITEW, deep=0.28)
    zf = d / 2 + 1.75
    for x in (-4.4, -1.5, 1.5, 4.4):
        s.box(x - 0.09, y0, zf - 0.09, 0.18, h - y0 - 0.35, 0.18, WHITEW, b=0.02, n=n_(s))
        if s.q == 0:
            for q in (-1, 1):
                s.rod([(x + q * 0.1, h - 1.05, zf), (x + q * 0.55, h - 0.45, zf)], 0.045, WHITEW, seg=4)
    rails(s, [(-4.45, d / 2), (-4.45, zf), (-1.5, zf)], y0, WHITEW, "turned", 0.8)
    rails(s, [(1.5, zf), (4.45, zf), (4.45, d / 2)], y0, WHITEW, "turned", 0.8)
    s.quad((-w / 2 - 0.45, h - 0.3, zf + 0.45), (w / 2 + 0.45, h - 0.3, zf + 0.45), (w / 2 + 0.45, h + 0.45, d / 2 - 0.1), (-w / 2 - 0.45, h + 0.45, d / 2 - 0.1), PTIN, under=WHITEW)
    lacework(s, -w / 2 - 0.4, w / 2 + 0.4, h - 0.3, zf + 0.4)
    roof(s, w, d, h + 0.35, 2.7, PTIN, 0.45, 0.62, rows=0.0, under=WHITEW, cap=WHITEW)
    storey(s, w - 0.02, d - 0.02, h - 0.02, h + 0.4, WHITEW, sides="fbrl", deep=0.2)
    for x in (-2.3, 2.3):
        with s.at(x, 0, 1.35):
            storey(s, 1.5, 1.9, h + 1.0, h + 2.2, PPLANK, {"f": [win(0, h + 1.25, 0.8, 0.85, tone=WHITEW, sill=False)]}, sides="frl", deep=0.2, trim=WHITEW)
            s.gable(1.6, 2.6, h + 2.2, 0.75, PTIN, over=0.22, wall=PPLANK, ridge="z", t=0.1)
    steps(s, 0, zf + 0.25, y0, 2.2, CORAL)
    if s.q < 2:
        for x in (-3.0, 3.0):
            s.box(x - 0.7, h - 1.2, zf - 0.6, 1.4, 0.02, 0.5, ROPE, n=0)
        for x, i in ((-3.9, 0), (3.9, 1), (-0.95, 2), (0.95, 0)):
            pot_plant(s, x, y0, d / 2 + 0.45, 0.22, i)
        lantern(s, 0, h - 0.35, zf - 0.8, 0.17)
    s.lay(10.4, 11.8, 7.2)


def boardShop(s):
    """The beach shop: one side quite open under a flap of thatch, boards against the wall, a painted fish on the roof."""
    w, d, h = 8.6, 5.6, 3.2
    s.box(-w / 2 - 0.4, 0, -d / 2 - 0.4, w + 0.8, 0.24, d + 1.6, CORAL, b=0.04, n=n_(s), skip="y")
    storey(s, w, d, 0.24, h, PPLANK, {"f": [shop(-1.4, 0.3, 4.6, 2.5, sells="cloth", seed=31, tone=AQUA, cloth=0xf4b73a, out=1.9, up=0.1, roll=False), door(2.9, 0.3, 1.1, 2.2, tone=PINK)], "r": [win(0, 1.2, 1.6, 1.2, tone=WHITEW, hood=OLDTHATCH)], "l": [], "b": [win(1, 1.2, 1.2, 1.1)]}, trim=WHITEW, deep=0.26)
    thatch(s, w, d, h, 2.9, 0.95, 0.72, 1.0, courses=5)
    with s.at(-w / 2 - 0.12, 0, 0.9, ry=-math.pi / 2):
        surfboards(s, -1.6, 0.1, 5)
    if s.q < 2:  # the fish: cut from board, up on the ridge
        with s.at(-1.6, h + 3.45, 0.1):
            s.rod([(0, -0.6, 0), (0, 0.5, 0)], 0.06, GREY, seg=5)
            s.ball(0, 0.75, 0, 0.62, Tone(0xf0a03c, "clean", 0.4), sx=1.7, sz=0.2, seg=14 if s.q == 0 else 7, rings=9 if s.q == 0 else 5)
            for q in (0.35, -0.35):
                s.quad((0.85, 0.75, 0.05), (1.6, 0.75 + q * 1.8 if q > 0 else 0.75 + q * 1.8, 0.05), (1.45, 0.75, 0.05), (0.95, 0.78, 0.05), Tone(0x1fa6a0, "clean", 0.4)) if False else None
            s.ball(1.15, 0.75, 0, 0.42, Tone(0x1fa6a0, "clean", 0.4), sx=0.7, sz=0.2, seg=8, rings=5)
            for i in range(3 if s.q == 0 else 0):
                s.box(-0.3 + i * 0.34, 0.35, -0.13, 0.12, 0.8, 0.26, SHELL, n=0)
            s.ball(-0.72, 0.88, 0.1, 0.075, SOOT, seg=6, rings=4)
        for i, x in enumerate((1.9, 3.5)):  # buckets, a stool, a stack of rings
            s.torus(x + 0.3, 0.42 + i * 0.05, d / 2 + 0.75, 0.42, 0.13, Tone([0xe8577a, 0xf6f1e6][i], "clean", 0.35), seg=14 if s.q == 0 else 8, tube=6 if s.q == 0 else 4)
        s.torus(2.2, 0.68, d / 2 + 0.75, 0.42, 0.13, Tone(0x1fa6a0, "clean", 0.35), seg=14 if s.q == 0 else 8, tube=6 if s.q == 0 else 4)
        lantern(s, 2.9, h - 0.1, d / 2 + 0.7, 0.17)
    s.lay(10.6, 8.6, 7.4)


def canoe_(s, L=6.0, tone=SUNNY, y=0.0):
    """A long narrow boat."""
    hull(s, L, 0.85, 0.5, tone, deck=CANE, rail=DARKCANE, low=0.12, sheer=0.7, stern=0.35, blunt=1.8)


def canoeHall(s):
    """A long hall whose roof comes right down to the sand, open at the front, a racing canoe on its rollers inside."""
    w, d = 8.2, 13.0
    n = (6, 4, 3)[s.q]
    for i in range(n):  # bent ribs
        z = -d / 2 + 0.5 + i * (d - 1.0) / (n - 1)
        a = np.linspace(-1, 1, (11, 7, 5)[s.q])
        s.rod([(q * 3.95, 6.5 * (1 - abs(q) ** 1.7), z) for q in a], 0.15, DARKCANE, seg=(6, 4, 3)[s.q])
    saddle(s, w, d, 0.35, 6.6, 1.5, 1.7, 0.45, pw=0.78, courses=7)
    with s.at(0, 0, -d / 2 + 0.9):
        with s.at(0, 0, 0, ry=math.pi):
            s.quad((-3.4, 0, 0), (3.4, 0, 0), (0.4, 5.9, 0), (-0.4, 5.9, 0), WOVEN)
        s.quad((-3.4, 0, 0.05), (3.4, 0, 0.05), (0.4, 5.9, 0.05), (-0.4, 5.9, 0.05), _dimmed(WOVEN, 0.45))
    s.quad((-3.9, 0.03, d / 2), (3.9, 0.03, d / 2), (3.9, 0.03, -d / 2 + 0.6), (-3.9, 0.03, -d / 2 + 0.6), FLOOR)
    for x, c, z in ((-1.3, SUNNY, 1.6), (1.4, AQUA, 0.4)):
        for q in (-1.8, 1.8):
            s.rod([(x - 0.8, 0.42, z + q), (x + 0.8, 0.42, z + q)], 0.14, GREY, seg=(7, 4, 3)[s.q])
        with s.at(x, 0.7, z, ry=-math.pi / 2):
            canoe_(s, 6.6, c)
    if s.q < 2:
        for i in range(6 if s.q == 0 else 3):  # paddles along the wall
            z = 4.8 - i * 0.55
            s.rod([(-3.3, 0.1, z), (-2.5, 2.1, z)], 0.035, CANE, seg=4)
            s.ball(-2.42, 2.35, z, 0.3, Tone([0xe8577a, 0x1fa6a0, 0xf4b73a][i % 3], "clean", 0.5), sx=0.25, sz=0.55, seg=7, rings=5)
        for x in (-1.6, 0, 1.6):
            lantern(s, x, 4.4 + (x == 0) * 1.0, d / 2 - 0.4, 0.19, int(x))
        jar(s, 2.8, 0, d / 2 - 0.9, 0.34)
        s.box(1.9, 0, d / 2 + 0.2, 1.5, 0.45, 0.5, GREY, b=0.05, n=n_(s))
    s.lay(10.0, 17.0, 9.0)


def coralHouse(s):
    """White coral stone below, a wide wooden gallery above, arches, a hipped roof of thatch with a small one on top."""
    w, d, g, h = 10.0, 8.2, 3.4, 6.5
    storey(s, w, d, 0, g, CORAL, {"f": [gap(-3.3, 0.05, 2.1, 2.7, "round"), door(0, 0.05, 1.5, 2.5, "round", tone=SEAW, band=True), shop(3.3, 0.05, 2.1, 2.7, "round", sells="fruit", seed=41, cloth=None, roll=False)],
                                  "r": [win(-2, 1.2, 1.0, 1.3, "round", tone=SEAW), win(2, 1.2, 1.0, 1.3, "round", tone=SEAW)], "l": [win(-2, 1.2, 1.0, 1.3, "round", tone=SEAW), win(2, 1.2, 1.0, 1.3, "round", tone=SEAW)], "b": [win(0, 1.2, 1.0, 1.3)]}, deep=0.5, trim=LIME)
    s.quad((-w / 2 + 0.5, 0.06, d / 2), (w / 2 - 0.5, 0.06, d / 2), (w / 2 - 0.5, 0.06, 0), (-w / 2 + 0.5, 0.06, 0), FLOOR) if s.q < 2 else None
    if s.q < 2:
        s.box(-4.6, 0.05, d / 2 - 2.6, 3.0, 3.1, 0.1, _dimmed(CORAL, 0.5), n=0)
        s.box(-4.1, 0.05, d / 2 - 1.7, 1.6, 0.5, 0.6, GREY, b=0.05, n=n_(s))
    storey(s, w - 0.6, d - 0.6, g, h, PPLANK, {"f": [door(-1.4, g + 0.15, 1.2, 2.2, tone=SEAW, plain=True), door(1.4, g + 0.15, 1.2, 2.2, tone=SEAW, plain=True), win(-3.6, g + 0.8, 1.1, 1.5, tone=WHITEW, shut=(165, 165), shut_tone=SEAW), win(3.6, g + 0.8, 1.1, 1.5, tone=WHITEW, shut=(165, 165), shut_tone=SEAW)],
           "r": [win(x, g + 0.8, 1.1, 1.5, tone=WHITEW, shut=(160, 160), shut_tone=SEAW) for x in (-1.8, 1.8)], "l": [win(x, g + 0.8, 1.1, 1.5, tone=WHITEW, shut=(160, 160), shut_tone=SEAW) for x in (-1.8, 1.8)], "b": [win(0, g + 0.8, 1.1, 1.5)]}, trim=WHITEW, deep=0.28)
    with s.at(0, 0, d / 2 - 0.3):
        carved(s, 0, g + 0.1, w + 0.2, 2.9, 1.7, 5, WHITEW, None, "cross", None, drop=0.8)
    thatch(s, w + 0.2, d + 2.0, h - 0.1, 2.5, 0.7, 0.45, 0.95, courses=4, z=0.6)
    if s.q < 2:
        with s.at(0, 0, 0.6):
            storey(s, 3.6, 1.7, h + 1.5, h + 2.7, WHITEW, {"f": [win(x, h + 1.8, 0.7, 0.6, tone=SEAW, sill=False) for x in (-1.1, 0, 1.1)]}, deep=0.15)
        thatch(s, 3.8, 1.9, h + 2.6, 1.1, 0.5, 0.5, 1.0, courses=2, z=0.6)
    with s.at(0, 0, d / 2):
        for i, x in enumerate((-2.0, 2.0)):
            pot_plant(s, x * 0.6, 0.05, 0.5, 0.26, i)
        lantern(s, 0, g + 0.02, 1.0, 0.2)
        washing(s, 0.6, 4.4, g + 0.1, 1.1, 3, 1.7)
    s.lay(11.8, 11.8, 10.2)


def caneHouse(s):
    """Two floors of cane and woven leaf, one turned across the other, blinds half let down, a ladder up to a loft."""
    screen_ = dict(tone=DARKCANE, sill_tone=BOARDS, band=False)
    s.box(-4.0, 0, -3.8, 8.0, 0.4, 7.6, CORAL, b=0.05, n=n_(s), skip="y")
    storey(s, 7.4, 6.8, 0.4, 3.1, PWOVEN, {"f": [door(1.8, 0.45, 1.2, 2.1, tone=PINK), win(-1.5, 1.2, 2.4, 1.3, screen=CANE, **screen_)], "r": [win(0, 1.2, 1.8, 1.3, **screen_)], "l": [win(0, 1.2, 1.8, 1.3, **screen_)], "b": [win(0, 1.2, 1.4, 1.2)]}, deep=0.24)
    for x in (-3.7, 3.7):
        for z in (-3.4, 3.4):
            s.rod([(x, 0.3, z), (x, 3.3, z)], 0.13, DARKCANE, seg=(7, 4, 3)[s.q])
    # The porch's own small roof, then the upper room across it, further out.
    s.quad((-4.5, 2.65, 5.3), (4.5, 2.65, 5.3), (4.5, 3.4, 3.3), (-4.5, 3.4, 3.3), OLDTHATCH, under=_dimmed(OLDTHATCH, 0.5))
    fringe(s, lambda u: np.stack([-4.5 + 9 * u, 0 * u + 2.68, 0 * u + 5.3], -1), 9, OLDTHATCH, 0.3)
    for x in (-4.0, 0.4, 4.0):
        s.rod([(x, 0, 5.0), (x, 2.75, 5.0)], 0.1, DARKCANE, seg=(6, 4, 3)[s.q])
    with s.at(0, 0, 0.2):
        storey(s, 5.6, 7.4, 3.4, 6.0, PWOVEN, {"f": [win(0, 4.0, 3.4, 1.4, shut=None, **screen_)], "r": [win(-1.8, 4.1, 1.5, 1.2, **screen_), win(1.8, 4.1, 1.5, 1.2, **screen_)], "l": [win(-1.8, 4.1, 1.5, 1.2, **screen_), win(1.8, 4.1, 1.5, 1.2, **screen_)], "b": [win(0, 4.1, 1.5, 1.2)]}, deep=0.24)
        for x in (-2.8, 2.8):
            for z in (-3.7, 3.7):
                s.rod([(x, 3.3, z), (x, 6.2, z)], 0.12, DARKCANE, seg=(7, 4, 3)[s.q])
        if s.q < 2:
            with s.at(0, 0, 3.7):  # a blind on its roller
                s.quad((-1.7, 4.75, 0.28), (1.7, 4.75, 0.28), (1.7, 5.45, 0.08), (-1.7, 5.45, 0.08), CANE, under=CANE)
                s.box(-1.9, 3.75, 0.02, 3.8, 0.24, 0.36, BOARDS, b=0.03, n=n_(s))
                for i in range(6 if s.q == 0 else 0):
                    s.ball(-1.5 + i * 0.6, 4.1, 0.2, 0.2, LEAFY.but(c=[0x4f9a3c, 0xe8577a, 0x6fb044][i % 3]), seg=6, rings=4)
    saddle(s, 6.8, 8.6, 5.9, 2.9, 1.1, 1.3, 0.75, gable=WOVEN, z=0.2, courses=4)
    for x in (-3.2, -1.8, 3.2):
        lantern(s, x, 2.7, 5.0, 0.15, int(x))
    jar(s, -3.1, 0, 5.7, 0.3)
    s.lay(9.4, 11.4, 10.6)


def lookout(s):
    """The lookout: one little painted room high on splayed legs, a rail all round, a ladder, a flag of cloth."""
    h = 6.4
    for a in (-1, 1):
        for b in (-1, 1):
            s.rod([(a * 2.9, 0, b * 2.9), (a * 1.75, h, b * 1.75)], 0.17, GREY, seg=(7, 4, 3)[s.q])
    if s.q < 2:
        for y0, y1 in ((0.4, 3.2), (3.2, 6.1)):
            r0, r1 = 2.9 - 1.15 * y0 / h, 2.9 - 1.15 * y1 / h
            for i in range(4):
                with s.at(0, 0, 0, ry=i * math.pi / 2):
                    s.rod([(-r0, y0, r0), (r1, y1, r1)], 0.06, GREY, seg=4)
                    s.rod([(r0, y0, r0), (-r1, y1, r1)], 0.06, GREY, seg=4)
                    s.rod([(-r1, y1, r1), (r1, y1, r1)], 0.08, GREY, seg=4)
    deck(s, -2.7, -2.7, 2.7, 2.7, h, BOARDS)
    rails(s, [(-2.6, 2.6), (2.6, 2.6), (2.6, -2.6), (-2.6, -2.6), (-2.6, 2.6)], h, WHITEW, "cross", 0.85)
    storey(s, 3.4, 3.4, h, h + 2.3, PPLANK, {side: [win(0, h + 0.85, 1.7, 0.95, tone=WHITEW)] if side != "l" else [door(0, h + 0.05, 1.0, 1.9, tone=WHITEW)] for side in "frbl"}, deep=0.2, trim=WHITEW)
    cone(s, 3.5, h + 2.15, 2.9, courses=4, segs=(16, 10, 8)[s.q])
    if s.q < 2:
        s.rod([(0, h + 5.0, 0), (0, h + 7.4, 0)], 0.05, GREY, seg=5)
        s.quad((0.05, h + 6.2, 0), (1.7, h + 6.1, 0.15), (1.7, h + 7.1, 0.15), (0.05, h + 7.2, 0), Tone(0xe8577a, "canvas", 0.8), under=Tone(0xe8577a, "canvas", 0.8))
        for q in (-0.3, 0.3):
            s.rod([(q, 0, 3.9), (q, h + 0.3, 2.7)], 0.05, CANE, seg=5)
        for i in range(17 if s.q == 0 else 6):
            u = (i + 0.6) / (17 if s.q == 0 else 6)
            s.rod([(-0.32, h * u, 3.9 - 1.2 * u), (0.32, h * u, 3.9 - 1.2 * u)], 0.035, CANE, seg=4)
        s.box(-1.1, 0, -1.1, 2.2, 1.2, 2.2, Tone(0x1fa6a0, "planks", 0.7), b=0.05, n=n_(s))
        s.torus(1.75, 0.6, 1.9, 0.5, 0.12, Tone(0xf6f1e6, "clean", 0.5), seg=14 if s.q == 0 else 8, tube=5)
    s.lay(6.4, 7.6, 13.8)


def nutBarn(s):
    """Where coconuts are dried: a barn on low stone feet, its floors pulled out on rails into the sun, heaps of husks."""
    w, d, y0, h = 7.6, 6.6, 0.8, 4.0
    for x in (-3.4, 0, 3.4):
        for z in (-2.8, 2.8):
            s.cyl(x, 0, z, 0.42, y0, CORAL, top=0.3, seg=(9, 6, 4)[s.q], n=n_(s))
    storey(s, w, d, y0, h, PPLANK, {"f": [door(-1.6, y0 + 0.05, 2.2, 2.6, tone=DARKCANE), win(2.0, y0 + 1.0, 1.4, 1.1, tone=DARKCANE)], "r": [gap(0, y0 + 0.15, 5.4, 1.5)], "l": [win(-1.5, y0 + 1, 1, 1), win(1.5, y0 + 1, 1, 1)], "b": [win(0, y0 + 1, 1.2, 1.1)]}, deep=0.24, trim=BOARDS)
    s.box(-w / 2 + 0.3, y0, -d / 2 + 0.3, w - 0.6, 0.1, d - 0.6, SOOT, n=0)
    for i, (y, out, c) in enumerate(((y0 + 0.2, 3.6, 0xe9dcc2), (y0 + 0.85, 2.1, 0x8a5a32))):  # the sliding floors
        x0 = w / 2 - 0.6
        s.box(x0, y, -2.4, out + 0.6, 0.14, 4.8, BOARDS, n=0)
        for z in (-2.4, 2.26):
            s.box(x0, y + 0.14, z, out + 0.6, 0.16, 0.14, GREY, n=0)
            s.rod([(x0 + out + 0.4, 0, z + 0.07), (x0 + out + 0.4, y, z + 0.07)], 0.08, GREY, seg=(5, 4, 3)[s.q])
        nx, nz = ((7, 9), (4, 5), (2, 2))[s.q]
        for a in range(int(nx * out / 3.6)):
            for b in range(nz):
                if s.q == 2:
                    continue
                s.ball(x0 + 1.0 + a * 0.46, y + 0.2, -2.05 + b * 4.1 / max(1, nz - 1), 0.19 if s.q == 0 else 0.3, Tone(c if (a + b) % 4 else 0xf6eeda, "clean", 0.7), sy=0.6, seg=6 if s.q == 0 else 4, rings=4 if s.q == 0 else 3)
    s.gable(w, d, h, 2.4, PTIN, over=0.7, wall=PPLANK, ridge="x", t=0.12)
    if s.q < 2:
        for i in range(34 if s.q == 0 else 9):  # a heap of nuts by the door
            a, q = i * 2.4, 1.0 * math.sqrt(i / 34) if s.q == 0 else 0.9 * math.sqrt(i / 9)
            s.ball(2.2 + math.cos(a) * q, 0.18 + 0.75 * (1 - q), d / 2 + 1.4 + math.sin(a) * q * 0.8, 0.22 if s.q == 0 else 0.34, Tone([0x8a5a32, 0x7a9a3c, 0x9c6a3a][i % 3], "clean", 0.6), seg=6, rings=4)
        s.box(-3.0, 0, d / 2 + 0.05, 2.8, 0.5, 0.9, BOARDS, b=0.03, n=n_(s))
        lantern(s, 0.1, h - 0.2, d / 2 + 0.4, 0.17)
    s.lay(13.4, 9.6, 6.6)


def waterHut(s):
    """A hut out over the lagoon on its own deck, y 0 the deck's top: a bed's-breadth of porch, steps down into the water."""
    stilts(s, [(x, z) for x in (-3.0, 0, 3.0) for z in (-3.0, 0, 3.4)], -5.0, 0, 0.17, GREY)
    deck(s, -3.6, -3.5, 3.6, 4.3, 0.02, BOARDS)
    drum(s, 2.7, 0, 2.5, PWOVEN, [(0, door(0, 0.05, 1.1, 2.0, tone=AQUA)), (0.85, win(0, 0.9, 0.9, 1.0, tone=DARKCANE)), (-0.85, win(0, 0.9, 0.9, 1.0, tone=DARKCANE)), (2.4, win(0, 0.9, 0.9, 1.0)), (-2.4, win(0, 0.9, 0.9, 1.0))], k=(14, 10, 8)[s.q], deep=0.2, trim=BOARDS)
    cone(s, 3.9, 2.2, 3.7, courses=5)
    rails(s, [(-3.5, 1.2), (-3.5, 4.2), (0.9, 4.2)], 0, CANE, "cross", 0.75)
    if s.q < 2:
        for i in range(4):
            s.box(1.4, -0.32 - i * 0.3, 4.3 + i * 0.32, 1.6, 0.08, 0.34, BOARDS, n=0)
        for x in (-3.5, 3.5):
            lantern(s, x, 1.55, 4.1, 0.15, int(x > 0))
            s.rod([(x, 0, 4.1), (x, 1.6, 4.1)], 0.05, DARKCANE, seg=4)
        s.box(1.5, 0.02, 2.4, 1.6, 0.34, 0.7, WHITEW, b=0.05, n=n_(s))
    s.lay(7.6, 8.8, 6.6)


def shellHall(s):
    """The landmark: the island's great hall on its own round of coral, a roof like two crossed shells, open all round."""
    s.cyl(0, -4.5, 0, 14.5, 5.0, CORAL, seg=(40, 20, 12)[s.q], n=n_(s))
    s.cyl(0, 0.5, 0, 12.6, 0.4, CORAL, seg=(40, 20, 12)[s.q], n=n_(s))
    n = (16, 12, 8)[s.q]
    for i in range(n):
        a = (i + 0.5) / n * TAU
        p = (math.sin(a) * 9.6, math.cos(a) * 9.6)
        s.rod([(p[0], 0.9, p[1]), (p[0] * 1.06, 4.0, p[1] * 1.06), (p[0] * 1.12, 6.4, p[1] * 1.12)], 0.32, DARKCANE, seg=(9, 5, 3)[s.q])
        if s.q == 0:
            for y in (1.6, 2.0, 2.4):
                s.torus(p[0] * 1.02, y, p[1] * 1.02, 0.34, 0.06, Tone([0xe8577a, 0xf4b73a, 0x1fa6a0][i % 3], "weave", 0.8), seg=10, tube=4)
    # Two shells back to back: each a fan of great leaves of thatch, high at the sea's side.
    for turn in (0, math.pi):
        with s.at(0, 0, 0, ry=turn):
            m = (9, 9, 5)[s.q]
            for i in range(m):
                a0, a1 = [(-0.56 + 1.12 * (i + e) / m) * math.pi for e in (0, 1)]
                f = lambda u, v, a0=a0, a1=a1: _shell(a0 + (a1 - a0) * u, v, u)
                s.sheet(f, (4, 2, 1)[s.q], (9, 6, 4)[s.q], THATCH if i % 2 else THATCH.but(c=0xb8924f))
                s.sheet(lambda u, v, f=f: f(1 - u, v) - np.stack([0 * u, 0 * u + 0.3, 0 * u], -1), (4, 2, 1)[s.q], (9, 6, 4)[s.q], _dimmed(THATCH, 0.55))
                e = lambda u, f=f: f(u, 0 * u)
                fringe(s, e, 4.6, THATCH, 0.6, 0.3)
                if s.q < 2:
                    v = np.linspace(0, 1, 10 if s.q == 0 else 6)
                    s.rod(f(0 * v, v) + (0, 0.12, 0), 0.17, OLDTHATCH, seg=5 if s.q == 0 else 3)
    for i in range((14, 8, 0)[s.q]):
        a = i / (14, 8, 1)[s.q] * TAU
        lantern(s, math.sin(a) * 9.4, 5.0, math.cos(a) * 9.4, 0.32, i)
    s.cyl(0, 0.9, 0, 3.2, 0.5, BOARDS, seg=(20, 10, 6)[s.q], n=n_(s))
    s.ball(0, 5.2, 0, 0.9, LAMPG, seg=(12, 7, 5)[s.q], rings=(8, 5, 4)[s.q])
    if s.q < 2:
        for i in range(8):
            a = i / 8 * TAU + 0.2
            s.box(math.sin(a) * 5.6 - 0.8, 0.9, math.cos(a) * 5.6 - 0.3, 1.6, 0.45, 0.6, GREY, b=0.05, n=n_(s))
        s.box(-2.2, 0, 12.4, 4.4, 0.5, 2.6, CORAL, b=0.05, n=n_(s), skip="y")
    s.lay(30, 30, 17)


def _shell(a, v, u):
    """One shell: from its rim (v 0) up to where the two meet (v 1)."""
    rim = 12.4 + 0.5 * np.sin(np.pi * u)
    k = np.cos(a * 0.8)
    high = 5.9 + 3.4 * np.clip(k, 0, 1) ** 2
    r = rim * (1 - v) + 0.4 * v
    y = high * (1 - v) + 15.6 * v + 1.6 * np.sin(np.pi * v) - 3.2 * np.sin(np.pi * v) * np.clip(k, 0, 1) ** 2
    return np.stack([np.sin(a) * r, y, np.cos(a) * r + 1.4 * v], -1)


# ---------- The island city ----------

def terraceFlats(s):
    """Flats in steps like rice terraces, each roof the garden of the one above; cane screens, deep shade."""
    w, fh = 15.0, 3.2
    for i, (d, z) in enumerate(((10.0, 0.0), (8.2, -0.9), (6.4, -1.8), (4.8, -2.6))):
        y = i * fh
        q = s.q
        if i > 1:
            s.q = max(1, q)
        ops = [shop(x, 0.05, 2.6, 2.6, "round", seed=60 + int(x), roll=False, cloth=[0x1fa6a0, None, 0xf4b73a, 0xe8577a][k]) for k, x in enumerate((-5.4, -1.8, 1.8, 5.4))] if i == 0 else [win(x, y + 0.4, 2.2, 2.2, tone=DARKCANE, sill=False, band=False) if (k + i) % 2 else door(x, y + 0.1, 2.2, 2.4, tone=CANE, plain=True) for k, x in enumerate((-5.4, -1.8, 1.8, 5.4))]
        storey(s, w - i * 1.4, d, y, y + fh, PSTUCCO, {"f": [o for o in ops if abs(o["x"]) + 1.3 < (w - i * 1.4) / 2 - 0.2], "r": [win(0, y + 0.9, 1.3, 1.4)], "l": [win(0, y + 0.9, 1.3, 1.4)], "b": [win(-3, y + 0.9, 1.3, 1.4), win(3, y + 0.9, 1.3, 1.4)]}, cz=z, deep=0.32, trim=CORAL)
        s.q = q
        W = w - i * 1.4
        s.box(-W / 2 - 0.35, y + fh, z - d / 2 - 0.3, W + 0.7, 0.24, d + 1.1, CORAL, b=0.05, n=n_(s))
        if i < 3:
            green_edge(s, [(-W / 2 + 0.8 + k * 1.5, z + d / 2 + 0.2) for k in range(int((W - 1) / 1.5) + 1)], y + fh + 0.24, 0.62, (0x4f9a3c, 0x6fb044, 0xe8577a, 0x3f8a3a))
    thatch(s, 9.4, 4.6, 4 * fh + 0.2, 2.4, 0.9, 0.6, 1.0, courses=3, z=-2.6)
    s.lay(w + 1, 11.4, 16.4)


def breezeFlats(s):
    """A slim block of open galleries: floors like decks, cane blinds, a big leaf roof over all of it on tall posts."""
    w, d, fh, n = 14.0, 7.6, 3.1, 4
    with s.at(0, 0, -0.7):
        q = s.q
        for i in range(n):
            s.q = max(1, q) if i > 1 else q
            y = i * fh
            ops = [door(x, y + 0.12, 1.3, 2.3, tone=[AQUA, PINK, SUNNY, SEAW][(i + k) % 4], plain=True) if k % 2 else win(x, y + 0.7, 1.9, 1.6, tone=WHITEW, sill=False) for k, x in enumerate((-5.6, -3.2, -0.8, 1.6, 4.4))]
            storey(s, w, d, y, y + fh, PPLANK, {"f": ops, "r": [win(0, y + 0.8, 1.6, 1.4)], "l": [win(0, y + 0.8, 1.6, 1.4)], "b": [win(x, y + 0.8, 1.3, 1.4) for x in (-4, 0, 4)]}, deep=0.26, trim=WHITEW)
        s.q = q
        for i in range(1, n):
            with s.at(0, 0, d / 2):
                s.box(-w / 2 - 0.2, i * fh - 0.1, 0, w + 0.4, 0.18, 1.9, BOARDS, n=0, skip="z")
                rails(s, [(-w / 2 - 0.1, 1.82), (w / 2 + 0.1, 1.82)], i * fh + 0.08, WHITEW, "cross" if i % 2 else "turned", 0.85)
                if s.q < 2:
                    for k in range(2):
                        x = -4.6 + k * 5.6 + (i % 2) * 2.4
                        s.quad((x, i * fh + 1.5, 1.86), (x + 2.2, i * fh + 1.5, 1.86), (x + 2.2, i * fh + fh - 0.1, 1.8), (x, i * fh + fh - 0.1, 1.8), CANE, under=CANE)
    for x in (-7.0, -2.4, 2.4, 7.0):
        s.rod([(x, 0, 5.0), (x, n * fh + 0.9, 5.0)], 0.17, DARKCANE, seg=(8, 5, 3)[s.q])
    saddle(s, 9.6, 15.0, n * fh + 0.35, 3.6, 1.6, 1.6, 0.9, ry=math.pi / 2, courses=4, gable=WOVEN)
    s.lay(17.6, 12, 18)


def lagoonHotel(s):
    """The hotel on the water: a long curve of rooms stepping up to one end, sails of white cloth, a pool on its roof."""
    n = (9, 9, 5)[s.q]
    for i in range(n):
        a = (i / (n - 1) - 0.5) * 1.25
        R = 21.0
        k = int(3 + round(6 * (i / (n - 1)) ** 1.3))
        with s.at(math.sin(a) * R, 0, R - math.cos(a) * R - 4, ry=-a):
            W = 2 * R * math.sin(0.625 / (n - 1)) + (0.9 if s.q < 2 else 1.6)
            with s.at(0, 0, 0):
                at, _ = s.face("f", W, 8)
                with at:
                    s.cells(W, 0.4, 1, 4.0, 2, CORAL.but(r=0.1), kind="shop")
                    s.cells(W, 4.4, k, 3.1, 2, CURTAIN, kind="curtain")
                s.box(-W / 2, 0, -4.2, W, 4.4 + k * 3.1, 8.0, SMOOTH, n=0, skip="yY" if False else "y")
                for j in range(k + 1):
                    if s.q == 2 and j % 2:
                        continue
                    y = 4.4 + j * 3.1
                    s.box(-W / 2, y - 0.25, 3.8, W, 0.3, 2.2, SHELL, n=0, skip="z")
                    if s.q < 2 and j < k:
                        s.box(-W / 2, y + 0.05, 5.85, W, 0.75, 0.1, GLASSP, n=0)
                        if (i * 2 + j) % 5 == 0:
                            s.quad((-W / 2 + 0.3, y + 1.4, 6.6), (W / 2 - 0.3, y + 1.4, 6.6), (W / 2 - 0.3, y + 2.7, 5.4), (-W / 2 + 0.3, y + 2.7, 5.4), Tone([0xfaf6ea, 0x1fa6a0, 0xf4b73a][(i + j) % 3], "canvas", 0.9), under=Tone(0xe9dcc2, "canvas", 0.9))
                green_edge(s, [(-W * 0.25, 4.6), (W * 0.25, 5.0)], 4.4 + k * 3.1, 0.8)
    s.lay(28, 18, 34)


def caneTower(s):
    """A slender tower in a basket: a round skin of glass, two sets of great canes winding round it against each other."""
    n, fh, k = 22, 3.3, (18, 14, 10)[s.q]
    R = lambda j: 6.6 * (1 - 0.16 * math.sin(j / n * math.pi)) * (1.0 if j < n * 0.7 else 1 - 0.22 * ((j / n - 0.7) / 0.3) ** 2)
    at = lambda j: ring(k, R(j))
    foot(s, 12.6, 6.0, CORAL, 4)
    loft(s, at, 6.0, n, fh)
    H = 6.0 + n * fh
    for j in range(0, n + 1, (3, 3, 6)[s.q]):
        plate(s, ring(k, R(j) + 0.35), 6.0 + j * fh - 0.2, 0.4, SHELL)
    m = (10, 8, 6)[s.q]
    for sg in (-1, 1):
        for i in range(m):
            js = np.linspace(0, n + 2.2, (20, 11, 6)[s.q])
            p = [(math.sin(i / m * TAU + sg * j * 0.115) * (R(min(j, n)) + 0.62), 5.4 + j * fh, math.cos(i / m * TAU + sg * j * 0.115) * (R(min(j, n)) + 0.62)) for j in js]
            s.rod(p, 0.26, CANE if sg > 0 else DARKCANE, seg=(6, 4, 3)[s.q])
    if s.q < 2:
        cone(s, R(n) + 1.6, H + 0.3, 5.4, courses=4)
    else:
        s.cyl(0, H + 0.3, 0, R(n) + 1.4, 5.2, THATCH, top=0.2, seg=8, n=0)
    s.lay(15, 15, H + 6)


def shellTower(s):
    """White balconies like the ribs of a shell, each turned a little from the last, wide in the middle and closing at the top."""
    n, fh, k = 25, 3.2, (20, 14, 10)[s.q]
    foot(s, 13.0, 6.0, CORAL, 4)
    R = lambda j: 5.2 + 0.7 * math.sin(j / n * math.pi)
    loft(s, lambda j: ring(k, R(j)), 6.0, n, fh)
    for j in range(0, n + 1, (1, 1, 2)[s.q]):
        big = 2.7 * math.sin((j + 2) / (n + 4) * math.pi) ** 0.7 + 0.4
        a = np.arange(k) / k * TAU
        r = R(j) + 0.3 + big * (0.5 + 0.5 * np.cos(3 * (a - j * 0.09)))
        pts = np.stack([np.sin(a) * r, np.cos(a) * r], 1)
        plate(s, pts, 6.0 + j * fh - 0.25, 0.5 if s.q < 2 else 0.8, SHELL if j % 5 else Tone(0xf2b8a4, "clean", 0.4))
    H = 6.0 + n * fh
    for i in range((5, 5, 3)[s.q]):  # a curl at the top
        t = np.linspace(0, 1, (9, 5, 3)[s.q])
        a = i / (5, 5, 3)[s.q] * TAU
        s.rod([(math.sin(a + 1.6 * v) * 5.2 * (1 - v), H + 7.5 * v ** 0.8, math.cos(a + 1.6 * v) * 5.2 * (1 - v)) for v in t], 0.4, SHELL, seg=(7, 5, 3)[s.q], scale=list(1.3 - 0.9 * t))
    s.lay(17, 17, H + 8)


def leafTower(s):
    """Two tall leaves of glass leaning together, a green vein of gardens climbing up between them."""
    n, fh = 21, 3.3
    s.box(-9.4, 0, -6.6, 18.8, 0.6, 13.2, CORAL, b=0.05, n=n_(s), skip="y")
    k = (16, 12, 10)[s.q]
    H = 6.0 + n * fh
    for sg, m in ((-1, n), (1, n - 5)):
        def at(j, sg=sg, m=m):
            u = j / m
            wide = 4.0 * (math.sin((0.2 + 0.74 * u) * math.pi) ** 0.75)
            p = ring(k, 1.0, 1.0, 0, 2.6) * (max(0.5, wide), 5.4 * (1 - 0.55 * u ** 2))
            return p + (sg * (4.4 - 1.2 * u), 0)
        base = at(0)
        plate(s, base, 0.6, 5.4, CORAL, 0.1)
        loft(s, at, 6.0, m, fh)
        for j in range(0, m + 1, (2, 2, 4)[s.q]):
            plate(s, at(j), 6.0 + j * fh - 0.18, 0.36, SHELL, 0.3)
        q = np.linspace(0, m, (12, 7, 4)[s.q])
        s.rod([(sg * (4.4 - 1.2 * j / m) + sg * max(0.5, 4.0 * math.sin((0.2 + 0.74 * j / m) * math.pi) ** 0.75), 6.0 + j * fh, 0) for j in q] + [(sg * 3.0, 6.0 + m * fh + 5, 0)], 0.3, Tone(0x3f9a6a, "clean", 0.4), seg=(6, 4, 3)[s.q])
    for j in range(1, n - 5, (2, 2, 4)[s.q]):
        y = 6.0 + j * fh
        s.box(-1.6, y - 0.2, -3.4, 3.2, 0.3, 6.8, SHELL, n=0)
        green_edge(s, [(0.6 * (-1) ** (j // 2), 2.9), (-0.5, 1.6)], y + 0.1, 1.2, (0x4f9a3c, 0x6fb044, 0x3f8a3a))
    s.lay(19, 14, H + 6)


NEAR = [roundHut, stiltLodge, paintHouse, boardShop, canoeHall, coralHouse, caneHouse, lookout, nutBarn, waterHut]
BLOCKS = [terraceFlats, breezeFlats, lagoonHotel, shellHall, caneTower, shellTower, leafTower]
