"""
Phase 36: three people of each place's own, made of the same parts as the town's (folk.py).
blender -b -P models/place_folk.py -- <raw out> <harbour|snow|desert> [draft]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import folk as F  # noqa: E402
from folk import AX, BODY, SIDES, SKIN, _dark, _light, only  # noqa: E402
from kit import Tone  # noqa: E402


def back(p, c=0x2a1c14):
    p.box(0, 0.16, -0.22, 0.72, 0.38, 0.24, Tone(c, "knit", 0.7), b=0.08)


def on_head(p):
    p.m.bind = only("head")
    return p.m.at(0, 2.24, 0, k=p.hk)


def scarf(p, c, d):
    """Wool wound round the neck, one end down the front."""
    p.m.bind = only("chest")
    t = Tone(c, "knit", 0.95)
    p.box(0, 2.03, 0.0, 0.66, 0.2, 0.62, t, b=0.085)
    p.box(0, 2.12, 0.01, 0.6, 0.14, 0.58, t.but(c=_light(c, 1.12)), b=0.06)
    p.box(0.16, 1.52, 0.325, 0.2, 0.58, 0.07, t, b=0.03)
    for i in range(3):
        p.small(0.16, 1.58 + i * 0.16, 0.36, 0.205, 0.05, 0.02, Tone(d, "knit", 0.95), b=0.008)


def bobble(p, c, d):
    back(p)
    p.box(0, 0.5, -0.01, 0.78, 0.36, 0.71, Tone(c, "knit", 0.95), b=0.17)
    p.box(0, 0.44, -0.01, 0.8, 0.17, 0.74, Tone(d, "knit", 0.95), b=0.07)
    p.box(0, 0.8, -0.01, 0.25, 0.24, 0.25, Tone(d, "knit", 0.95), b=0.1)


def headcloth(p, c, cord=None):
    """A square of cloth over the head and shoulders, held by a cord or wound."""
    u = Tone(c, "canvas", 0.88)
    p.box(0, 0.5, -0.02, 0.79, 0.28, 0.73, u, b=0.14)
    p.box(0, -0.1, -0.22, 0.82, 0.74, 0.34, u, b=0.12)
    for x in (-1, 1):
        p.box(x * 0.365, -0.12, 0.04, 0.09, 0.78, 0.44, u, b=0.04)
    if cord:
        for i in (0, 1):
            p.ring(0, 0.535 + i * 0.07, -0.02, 0.83, 0.06, 0.77, 0.05, Tone(cord, "knit", 0.8), r=0.16)
    p.m.bind = only("chest")
    p.box(0, -0.24, -0.12, 0.94, 0.2, 0.58, u, b=0.08)


# ---------- The fishing harbour ----------

def fisher(p):
    s = SKIN["b"]
    y = 0xf4c21f
    p.shoes(0x2c5a3c, 0x1d2a22, high=True)
    p.legs(y, "clean", wide=1.08)
    p.skirt(y, "clean", length=0.5, flare=0.09, k=0.84, top=1.2)
    p.top(y, "clean", "long", s, hem=1.12, puff=1.06, collar="shirt", cuff=0xdca714)
    p.buttons(0x2b2b30, 4, 2.0, 1.25, z=0.31)
    p.head(s, beard=0xd9d4cc)
    with on_head(p):  # a sou'wester: a round crown, its brim long at the back
        back(p, 0xd9d4cc)
        u = Tone(y, "clean", 0.45)
        p.box(0, 0.5, -0.01, 0.78, 0.32, 0.72, u, b=0.16)
        with p.m.at(0, 0.5, -0.06, rx=-0.12):
            p.box(0, 0, 0, 1.0, 0.05, 1.12, u.but(c=0xdca714), b=0.022)


def sailor(p):
    s = SKIN["f"]
    p.shoes(0x1d2a4a, 0xf4efe2)
    p.legs(0xf4f1e6, "canvas", wide=1.06)
    p.belt(0x1d2a4a)
    p.top(0x2f5fa8, "stripe", "long", s, hem=1.15, collar="round", trim=0xf4f1e6)
    p.m.bind = only("chest")
    p.box(0, 2.0, 0.3, 0.2, 0.13, 0.08, Tone(0xd8402c, "canvas", 0.8), b=0.035)
    p.head(s)
    with on_head(p):
        back(p, 0x120c09)
        p.box(0, 0.52, -0.01, 0.76, 0.2, 0.7, Tone(0x1d2a4a, "knit", 0.9), b=0.09)
        p.box(0, 0.45, -0.01, 0.785, 0.14, 0.725, Tone(0x2b3d68, "knit", 0.95), b=0.055)
    p.satchel(0x8a6a3c)


def netter(p):
    s = SKIN["a"]
    c = 0x2f7f78
    p.shoes(0xd8432f, 0x7a2a20, high=True)
    p.legs(0x33415f, length=0.5, wide=0.9, skin=s, hips=False)
    p.skirt(0x4a5f8c, "canvas", length=0.74, flare=0.12, k=0.76, top=1.2)
    p.top(0xf1e6cf, "knit", "long", s, hem=1.14, collar="round", trim=0xd9c9a6)
    p.apron(c)
    p.head(s, lashes=True)
    p.hair("scarf", 0xe2553f)
    p.m.bind = only("hand_r")
    p.box(-AX, 0.62, 0.05, 0.36, 0.34, 0.46, Tone(0xc79a5a, "weave", 0.85), b=0.05)
    p.box(-AX, 0.9, 0.05, 0.28, 0.1, 0.36, Tone(0xaebdc8, "clean", 0.25, 0.4), b=0.04)


# ---------- The snowy mountain town ----------

def _coat(p, s, c, trim, length=0.5, fur=True, layer="canvas", puff=1.12):
    p.skirt(c, layer, length=length, flare=0.08, k=0.84, top=1.2, border=trim if fur else None)
    p.top(c, layer, "long", s, hem=1.1, puff=puff, cuff=trim if fur else None)
    for x, n in SIDES:  # mittens
        p.m.bind = only(f"hand_{n}")
        p.box(x * AX, 1.1, 0.005, 0.27, 0.33, 0.31, Tone(trim if not fur else _dark(c, 0.7), "knit", 0.95), b=0.1)


def parka(p):
    s = SKIN["e"]
    p.shoes(0x6d4228, 0x2a2018, high=True)
    p.legs(0x2f3a55, "canvas", wide=1.08)
    _coat(p, s, 0xd8432f, 0xf4ede0)
    p.buttons(0xf4ede0, 4, 1.96, 1.26, z=0.325)
    scarf(p, 0xf4c542, 0x2f6fae)
    p.head(s)
    with on_head(p):
        bobble(p, 0x2f6fae, 0xf4ede0)


def skier(p):
    s = SKIN["a"]
    p.shoes(0xe9eef2, 0x33415f, high=True)
    p.legs(0x1f5f8c, "canvas", wide=1.12)
    _coat(p, s, 0x2fa8a0, 0xf6d23c, length=0.3, fur=False)
    p.m.bind = BODY
    p.box(0, 1.56, 0.0, 1.095, 0.2, 0.665, Tone(0xf6d23c, "canvas", 0.85), b=0.06)
    p.head(s, lashes=True)
    with on_head(p):
        bobble(p, 0xe8508a, 0xf4ede0)
        p.box(0, 0.5, 0.33, 0.56, 0.17, 0.13, Tone(0x2b2f3a, "clean", 0.3), b=0.05)
        p.box(0, 0.525, 0.4, 0.47, 0.115, 0.05, Tone(0xf0a03c, "clean", 0.1, 0.4), b=0.02)
    p.m.bind = BODY  # skis over a shoulder
    for i, c in ((0, 0xd8432f), (1, 0xf4ede0)):
        with p.m.at(-0.36 + i * 0.12, 1.1, -0.42, rz=0.16, rx=-0.06):
            p.box(0, -0.9, 0, 0.11, 3.0, 0.04, Tone(c, "clean", 0.35), b=0.015)


def woolcoat(p):
    s = SKIN["c"]
    p.shoes(0x5a3a26, 0x2a2018, high=True)
    p.legs(0x3a3340, "canvas", wide=0.9, hips=False)
    _coat(p, s, 0x7a4a8c, 0xf4ede0, length=0.84, layer="knit", puff=1.08)
    p.buttons(0xe3ac3a, 4, 1.9, 1.24, z=0.32)
    p.head(s, lashes=True)
    p.hair("long", 0x2a1810)
    with on_head(p):
        u = Tone(0xf4ede0, "knit", 0.95)
        p.box(0, 0.48, -0.01, 0.86, 0.26, 0.8, u, b=0.11)
        p.box(0, 0.62, -0.01, 0.72, 0.22, 0.66, Tone(0x7a4a8c, "canvas", 0.85), b=0.1)
    p.m.bind = only("chest")
    p.box(0, 2.02, 0.0, 0.8, 0.2, 0.68, Tone(0xf4ede0, "knit", 0.95), b=0.09)


# ---------- The desert market town ----------

def robe(p):
    s = SKIN["d"]
    c = 0xfaf5e8
    p.shoes(0x8a5a34, 0x5a3420, bare=s)
    p.skirt(c, length=1.0, flare=0.09, k=0.62, top=1.2)
    p.top(c, "canvas", "long", s, hem=1.12, puff=1.05, collar="band", trim=0xd9c690)
    p.buttons(0xd9b36a, 3, 2.0, 1.66, z=0.31, placket=0xf0e6cc)
    p.head(s, beard=0x1c1310)
    with on_head(p):
        headcloth(p, 0xfaf5e8, 0x2b2320)


def rider(p):
    s = SKIN["e"]
    c = 0x24519c
    p.shoes(0x8a5a34, 0x5a3420, bare=s)
    p.legs(0x1d3a70, "canvas", wide=1.05, hips=False)
    p.skirt(c, length=0.86, flare=0.12, border=0xe3ac3a, k=0.72, top=1.2)
    p.top(c, "canvas", "long", s, hem=1.12, puff=1.08, cuff=0xe3ac3a)
    p.strap(0x8a4b2a)
    p.head(s)
    with on_head(p):  # yards of blue wound round, over the chin too
        u = Tone(0x2f6fc4, "canvas", 0.86)
        v = u.but(c=0x4a8adc)
        p.box(0, 0.5, -0.02, 0.84, 0.34, 0.78, u, b=0.15)
        for i in range(3):
            with p.m.at(0, 0.5 + i * 0.1, 0.0, rz=(-1) ** i * 0.13):
                p.box(0, -0.05, 0, 0.88 - i * 0.05, 0.115, 0.82 - i * 0.05, v if i % 2 else u, b=0.045)
        p.box(0, 0.16, -0.24, 0.8, 0.42, 0.26, u, b=0.1)
        p.box(0, -0.12, 0.02, 0.8, 0.24, 0.72, v, b=0.1)
        p.m.bind = BODY
        p.box(0.2, -1.0, 0.33, 0.24, 0.9, 0.05, u, b=0.02)


def waterer(p):
    s = SKIN["c"]
    c, gold = 0xc2402f, 0xe3ac3a
    p.shoes(0xb98a3a, 0x8a5a34, bare=s)
    p.skirt(c, "dots", length=1.0, flare=0.15, border=gold, k=0.62, top=1.2)
    p.top(c, "canvas", "long", s, hem=1.12, collar="round", trim=gold, cuff=gold)
    p.m.bind = BODY
    p.box(0, 1.5, 0.29, 0.42, 0.46, 0.03, Tone(gold, "weave", 0.6), b=0.012)
    p.head(s, lashes=True)
    with on_head(p):
        headcloth(p, 0xf0a53c)
        p.m.bind = only("head")
        p.m.lathe([(0.0, 0.8), (0.12, 0.8), (0.27, 0.95), (0.27, 1.12), (0.12, 1.3), (0.16, 1.38), (0.0, 1.38)], Tone(0xb5653a, "clean", 0.75), r=0.03, n=1, seg=(20, 10, 6)[p.q])


# ---------- The tropical island ----------

def straw(p, c=0xe3c078, band=0xd8432f, wide=1.12):
    """A straw hat."""
    u = Tone(c, "weave", 0.85)
    p.box(0, 0.55, -0.01, 0.76, 0.28, 0.7, u, b=0.13)
    p.box(0, 0.5, -0.01, wide, 0.06, wide, u.but(c=_dark(c, 0.92)), b=0.028)
    p.box(0, 0.545, -0.01, 0.79, 0.1, 0.73, Tone(band, "canvas", 0.8), b=0.04)


def beachshirt(p):
    s = SKIN["b"]
    p.shoes(0x8a5a34, 0x5a3420, bare=s)
    p.legs(0xf2e6cc, "canvas", length=0.5, wide=1.05, skin=s)
    p.top(0x1fa6a0, "dots", "short", s, hem=1.1, puff=1.08, collar="shirt")
    p.buttons(0xf6f1e6, 4, 1.98, 1.24, z=0.31)
    p.head(s)
    with on_head(p):
        back(p, 0x3a2517)
        straw(p)


def paddler(p):
    s = SKIN["d"]
    p.shoes(0x8a5a34, 0x5a3420, bare=s)
    p.legs(0xe8577a, "canvas", length=0.5, wide=1.0, skin=s)
    p.top(0xf4b73a, "stripe", "short", s, hem=1.14, collar="round", trim=0xf6f1e6)
    p.head(s)
    with on_head(p):
        back(p, 0x120c09)
        p.box(0, 0.46, -0.01, 0.78, 0.13, 0.72, Tone(0xf6f1e6, "canvas", 0.85), b=0.05)
        p.box(0, 0.56, -0.02, 0.74, 0.2, 0.68, Tone(0x120c09, "knit", 0.9), b=0.1)
    p.m.bind = only("hand_r")
    with p.m.at(-AX, 1.0, 0.14, rz=0.0):
        p.box(0, -0.9, 0, 0.08, 2.5, 0.08, Tone(0xb98a5a, "wood", 0.6), b=0.03)
        p.box(0, 1.5, 0, 0.3, 0.62, 0.06, Tone(0x1fa6a0, "clean", 0.5), b=0.1)


def sundress(p):
    s = SKIN["c"]
    p.shoes(0xb98a3a, 0x8a5a34, bare=s)
    p.skirt(0xf6785a, "dots", length=0.86, flare=0.2, border=0xf6f1e6, k=0.66, top=1.2)
    p.top(0xf6785a, "dots", "short", s, hem=1.12, collar="round", trim=0xf6f1e6)
    p.head(s, lashes=True)
    p.hair("long", 0x2a1810)
    with on_head(p):
        straw(p, 0xf0dcae, 0x1fa6a0, 1.28)


# ---------- The moon base ----------

def _suit(p, s, c, trim, visor=0xe0a93c):
    """A space suit: thick limbs, a pack on the back, a round helmet with a gold visor."""
    p.shoes(0x5c626c, 0x2b2f36, high=True)
    p.legs(c, "canvas", wide=1.16)
    p.top(c, "canvas", "long", s, hem=1.1, puff=1.2, cuff=trim)
    p.belt(trim)
    for x, n in SIDES:
        p.m.bind = only(f"hand_{n}")
        p.box(x * AX, 1.1, 0.005, 0.29, 0.34, 0.33, Tone(0x5c626c, "clean", 0.6), b=0.1)
    p.m.bind = only("chest")
    p.box(0, 1.35, -0.42, 0.8, 0.86, 0.3, Tone(_dark(c, 0.9), "clean", 0.5), b=0.09)
    p.box(0, 1.55, 0.335, 0.42, 0.26, 0.09, Tone(0x3a404a, "clean", 0.4), b=0.03)
    p.small(-0.1, 1.68, 0.385, 0.08, 0.08, 0.03, Tone(0x4fe08a, "clean", 0.3, g=1.0), b=0.01)
    p.small(0.08, 1.68, 0.385, 0.08, 0.08, 0.03, Tone(trim, "clean", 0.3), b=0.01)
    p.box(0, 2.06, 0.0, 0.8, 0.14, 0.74, Tone(trim, "clean", 0.4), b=0.06)
    p.head(s)
    with on_head(p):
        u = Tone(c, "clean", 0.35)
        p.box(0, -0.1, -0.02, 1.0, 1.02, 0.94, u, b=0.26)
        p.box(0, 0.12, 0.3, 0.8, 0.6, 0.36, Tone(visor, "clean", 0.1, 0.85), b=0.17)
        for x in (-1, 1):
            p.box(x * 0.5, 0.18, 0.0, 0.12, 0.3, 0.3, Tone(trim, "clean", 0.4), b=0.045)


def spacewhite(p):
    _suit(p, SKIN["b"], 0xf4f3ee, 0xf0702a)


def spaceorange(p):
    _suit(p, SKIN["e"], 0xf0803a, 0xf4f3ee, 0x2f4a86)


def spaceteal(p):
    _suit(p, SKIN["c"], 0xe3eef0, 0x22a7ae)


# ---------- The blossom town ----------

def _wrap(p, c, layer, s, sash, edge_):
    """A wrapped robe with a wide sash and deep sleeves."""
    p.skirt(c, layer, length=1.02, flare=0.05, border=edge_, k=0.62, top=1.2)
    p.top(c, layer, "long", s, hem=1.12, puff=1.45, cuff=edge_)
    p.m.bind = only("chest")
    p.box(0, 1.36, 0, 0.94, 0.36, 0.66, Tone(sash, "canvas", 0.85), b=0.05)
    for x in (-1, 1):
        p.small(x * 0.1, 1.82, 0.31, 0.1, 0.42, 0.05, Tone(edge_, "canvas", 0.9), b=0.015)


def blossomrobe(p):
    s = SKIN["a"]
    p.shoes(0xb0533a, 0x8a5a34, bare=s)
    _wrap(p, 0xf28ab0, "dots", s, 0x2f8f86, 0xfff4ec)
    p.m.bind = only("chest")
    p.box(0, 1.42, -0.4, 0.5, 0.4, 0.2, Tone(0x2f8f86, "canvas", 0.85), b=0.07)
    p.head(s, lashes=True)
    p.hair("bun", 0x1c1418)
    with on_head(p):
        for i, (x, y) in enumerate(((0.44, 0.42), (0.5, 0.3), (0.42, 0.26))):
            p.box(x, y, 0.12, 0.13, 0.13, 0.13, Tone([0xffd0de, 0xffffff, 0xf0648f][i], "canvas", 0.9), b=0.05)


def teamaster(p):
    s = SKIN["b"]
    p.shoes(0x5a3a28, 0x3a2418)
    p.legs(0x3d4a66, "canvas", wide=1.24)
    p.top(0x4f6f9a, "canvas", "long", s, hem=1.02, puff=1.35, cuff=0xf4ead6)
    p.m.bind = only("chest")
    p.box(0, 1.3, 0, 0.93, 0.2, 0.65, Tone(0x26304a, "canvas", 0.85), b=0.04)
    for x in (-1, 1):
        p.small(x * 0.1, 1.82, 0.31, 0.1, 0.42, 0.05, Tone(0xf4ead6, "canvas", 0.9), b=0.015)
    p.head(s, brow=0x8a8a88, old=True)
    p.hair("short", 0xb9b6b0)


def shopcoat(p):
    s = SKIN["c"]
    p.shoes(0x2b2f36, 0xf4efe2)
    p.legs(0x2b2f3a, "canvas")
    p.top(0xc8382e, "canvas", "long", s, hem=0.98, puff=1.2, cuff=0xfff4e4)
    p.belt(0xf4ead6, 0xf4ead6)
    for x in (-1, 1):
        p.small(x * 0.13, 1.6, 0.31, 0.11, 0.84, 0.05, Tone(0x26304a, "canvas", 0.9), b=0.015)
    p.head(s)
    p.hair("short", 0x1c1418)
    with on_head(p):
        p.box(0, 0.3, 0, 1.06, 0.13, 1.0, Tone(0xfaf4e8, "canvas", 0.9), b=0.04)
        p.box(0.2, 0.4, 0.5, 0.2, 0.1, 0.1, Tone(0xfaf4e8, "canvas", 0.9), b=0.03)


# ---------- The canal city ----------

def boatman(p):
    s = SKIN["b"]
    p.shoes(0x1f2126, 0xf4efe2)
    p.legs(0x22283a, "canvas")
    p.top(0xfaf4ea, "canvas", "long", s, hem=1.08, cuff=0x2f5f98)
    p.m.bind = only("chest")
    for i in range(4):
        p.box(0, 1.24 + i * 0.22, 0, 0.93, 0.09, 0.65, Tone(0x2f5f98, "canvas", 0.9), b=0.02)
    p.belt(0xc8382e, 0xc8382e)
    p.head(s)
    p.hair("short", 0x2a1a12)
    with on_head(p):
        straw(p, 0xf0dcae, 0xc8382e, 1.22)


def fruitseller(p):
    s = SKIN["c"]
    p.shoes(0x7a4a34, 0x3a2418)
    p.skirt(0x2f7f78, "canvas", length=0.9, flare=0.16, border=0xf4ead6, k=0.66, top=1.18)
    p.top(0xfaf0dc, "canvas", "short", s, hem=1.12, collar="round", trim=0xf0a0b0)
    p.apron(0xd8432f)
    p.head(s, lashes=True)
    p.hair("scarf", 0xf0b42e)


def painter(p):
    s = SKIN["e"]
    p.shoes(0x5a3a28, 0x2a1a12)
    p.legs(0x8a7a62, "canvas")
    p.top(0x7a5ac0, "canvas", "long", s, hem=0.96, puff=1.15, cuff=0xf4ead6)
    p.small(-0.2, 1.3, 0.31, 0.1, 0.1, 0.04, Tone(0xf0b42e, "canvas", 0.9), b=0.02)
    p.small(0.18, 1.5, 0.31, 0.12, 0.09, 0.04, Tone(0x3fb8d0, "canvas", 0.9), b=0.02)
    p.small(0.05, 1.18, 0.31, 0.09, 0.12, 0.04, Tone(0xe83f5c, "canvas", 0.9), b=0.02)
    p.head(s, moustache=0x1c1418)
    p.hair("short", 0x1c1418)
    with on_head(p):
        p.box(0.06, 0.52, -0.02, 1.12, 0.2, 1.06, Tone(0xc8382e, "canvas", 0.95), b=0.09)
        p.box(0.06, 0.66, -0.02, 0.1, 0.12, 0.1, Tone(0xc8382e, "canvas", 0.95), b=0.03)


# ---------- The city under the sea ----------

def diver(p):
    s = SKIN["c"]
    p.shoes(0x8a5a34, 0x5a3a24, high=True)
    p.legs(0x1f7f8a, "canvas", wide=1.14)
    p.top(0x1f7f8a, "canvas", "long", s, hem=1.1, puff=1.16, cuff=0xf0a03c)
    p.belt(0x6a4a30, 0xd3a144)
    p.m.bind = only("chest")
    p.box(0, 2.04, 0.0, 0.92, 0.16, 0.8, Tone(0xc27a4a, "clean", 0.35, 0.7), b=0.06)
    p.box(0, 1.4, -0.42, 0.5, 0.8, 0.28, Tone(0xf0a03c, "clean", 0.4), b=0.11)
    p.head(s)
    with on_head(p):  # a copper helmet pushed open: a round shell with a window
        c = Tone(0xc27a4a, "clean", 0.35, 0.7)
        p.box(0, 0.52, -0.06, 0.92, 0.44, 0.84, c, b=0.18)
        p.box(0, 0.12, -0.32, 0.92, 0.72, 0.3, c, b=0.12)
        for x in (-1, 1):
            p.box(x * 0.44, 0.2, -0.05, 0.1, 0.36, 0.36, Tone(0xd3a144, "clean", 0.3, 0.8), b=0.04)


def reefkeeper(p):
    s = SKIN["f"]
    p.shoes(0xf4f1e6, 0x2f7f78, high=True)
    p.legs(0xf0736a, "canvas", wide=1.06)
    p.top(0xfaf4ea, "stripe", "short", s, hem=1.1, collar="round", trim=0xf0736a)
    p.apron(0xf0736a)
    p.head(s, lashes=True)
    p.hair("bun", 0x1c1210)


def seascholar(p):
    s = SKIN["a"]
    p.shoes(0x22304a, 0xf4efe2)
    p.legs(0x22304a, "canvas")
    p.skirt(0xf6f4ee, "canvas", length=0.72, flare=0.06, k=0.82, top=1.2)
    p.top(0xf6f4ee, "canvas", "long", s, hem=1.12, collar="shirt")
    p.buttons(0x22a7ae, 4, 1.96, 1.26, z=0.31)
    p.head(s, glasses=0x22304a)
    p.hair("short", 0x8a5a34)


# ---------- The red canyon ----------

def ranger(p):
    s = SKIN["b"]
    p.shoes(0x7a4a2c, 0x3a2418, high=True)
    p.legs(0x4a5f8c, "denim")
    p.belt(0x5a3420, 0xd9b36a)
    p.top(0xe0a02c, "plaid", "long", s, hem=1.12, collar="shirt")
    p.buttons(0xfaf0dc, 4, 2.0, 1.26, z=0.31)
    p.m.bind = only("chest")
    p.box(0, 2.02, 0.05, 0.72, 0.17, 0.62, Tone(0xc8382e, "dots", 0.9), b=0.06)
    p.head(s, moustache=0x3a2418)
    with on_head(p):
        back(p, 0x3a2418)
        straw(p, 0xc9a06a, 0x22a39b, 1.24)


def balloonist(p):
    s = SKIN["d"]
    p.shoes(0x5a3a28, 0x2a1a12, high=True)
    p.legs(0xd9c49a, "canvas", wide=1.08)
    p.top(0x9a5a34, "clean", "long", s, hem=1.12, puff=1.12, cuff=0xf4ead6)
    scarf(p, 0x22a39b, 0xfaf0dc)
    p.head(s, lashes=True)
    p.hair("long", 0x1c1210)
    with on_head(p):
        c = Tone(0x7a4628, "clean", 0.6)
        p.box(0, 0.52, -0.02, 0.8, 0.3, 0.74, c, b=0.14)
        p.box(0, 0.52, 0.34, 0.6, 0.18, 0.12, Tone(0xd3a144, "clean", 0.3, 0.7), b=0.05)
        for x in (-0.14, 0.14):
            p.box(x, 0.52, 0.405, 0.2, 0.12, 0.04, Tone(0x9fdce8, "clean", 0.08, 0.2), b=0.02)


def clayworker(p):
    s = SKIN["e"]
    p.shoes(0xb0623a, 0x6a3a24, bare=s)
    p.skirt(0xc9583a, "canvas", length=0.96, flare=0.15, border=0x22a39b, k=0.66, top=1.18)
    p.top(0xf6e6cc, "canvas", "short", s, hem=1.12, collar="round", trim=0x22a39b)
    p.apron(0xe8c08a)
    p.head(s, lashes=True)
    p.hair("scarf", 0x22a39b)


# ---------- The northern fjord ----------

def knitjumper(p):
    s = SKIN["a"]
    p.shoes(0x6a4630, 0x2a2018, high=True)
    p.legs(0x3a4458, "canvas")
    p.top(0xa8322a, "knit", "long", s, hem=1.1, puff=1.08, cuff=0xf6f0e2)
    p.m.bind = only("chest")
    for y, c in ((1.86, 0xf6f0e2), (1.76, 0x2f4f6a), (1.66, 0xf6f0e2)):
        p.box(0, y, 0, 0.93, 0.055, 0.645, Tone(c, "knit", 0.95), b=0.015)
    for i in range(7):
        p.small(-0.36 + i * 0.12, 1.94, 0.31, 0.055, 0.055, 0.03, Tone(0xf6f0e2, "knit", 0.95), b=0.01)
    p.head(s, beard=0xb0703a)
    with on_head(p):
        bobble(p, 0x2f4f6a, 0xf6f0e2)


def ferryhand(p):
    s = SKIN["b"]
    p.shoes(0x1d2230, 0x101420)
    p.legs(0x22304a, "canvas")
    _coat(p, s, 0x22304a, 0x1a2438, length=0.42, fur=False)
    p.buttons(0xe3ac3a, 4, 1.96, 1.26, z=0.325)
    p.head(s, beard=0xe4e0d8)
    with on_head(p):
        back(p, 0xe4e0d8)
        p.box(0, 0.55, -0.02, 0.86, 0.2, 0.8, Tone(0xfaf7f0, "canvas", 0.8), b=0.07)
        p.box(0, 0.45, 0.0, 0.79, 0.11, 0.75, Tone(0x22304a, "canvas", 0.8), b=0.03)
        p.box(0, 0.42, 0.38, 0.56, 0.05, 0.26, Tone(0x14181e, "clean", 0.3), b=0.02)


def meadowdress(p):
    s = SKIN["a"]
    p.shoes(0x3a2a24, 0x2a1a14)
    p.skirt(0x2f5a4a, "canvas", length=0.94, flare=0.18, border=0xd8432f, k=0.66, top=1.2)
    p.top(0xfaf6ea, "canvas", "long", s, hem=1.14, puff=1.14, cuff=0xfaf6ea)
    p.m.bind = only("chest")
    p.box(0, 1.5, 0, 0.92, 0.52, 0.64, Tone(0xa8322a, "canvas", 0.9), b=0.05)
    p.apron(0xf6f0e2)
    p.head(s, lashes=True)
    p.hair("scarf", 0xfaf6ea)


# ---------- The sky islands ----------

def airpilot(p):
    s = SKIN["e"]
    p.shoes(0x7a4a2c, 0x3a2418, high=True)
    p.legs(0xf4e8cc, "canvas", wide=1.1)
    p.belt(0x7a4a2c, 0xf2bf4a)
    p.top(0xf4e8cc, "canvas", "long", s, hem=1.1, puff=1.12, cuff=0x3f7fd0)
    scarf(p, 0xf0735a, 0xfdf4e0)
    p.head(s)
    with on_head(p):
        c = Tone(0x3f7fd0, "canvas", 0.85)
        p.box(0, 0.5, -0.02, 0.82, 0.36, 0.76, c, b=0.15)
        p.box(0, 0.2, -0.3, 0.8, 0.5, 0.18, c, b=0.08)
        p.box(0, 0.55, 0.34, 0.6, 0.18, 0.12, Tone(0xf2bf4a, "clean", 0.3, 0.7), b=0.05)
        for x in (-0.14, 0.14):
            p.box(x, 0.55, 0.405, 0.2, 0.12, 0.04, Tone(0xbfe6f6, "clean", 0.08, 0.2), b=0.02)


def kitemaker(p):
    s = SKIN["c"]
    p.shoes(0xf2bf4a, 0x8a5a34)
    p.legs(0x2f6fc0, "canvas", wide=1.12)
    p.skirt(0x5fa8e8, "dots", length=0.5, flare=0.14, k=0.82, top=1.2, border=0xf2bf4a)
    p.top(0x5fa8e8, "dots", "long", s, hem=1.12, puff=1.2, cuff=0xf2bf4a)
    p.belt(0xf0735a, 0xf2bf4a)
    p.head(s, lashes=True)
    p.hair("long", 0x4a2a1a)


def windkeeper(p):
    s = SKIN["f"]
    p.shoes(0xf4efe2, 0xc9b48c)
    p.skirt(0xfdf8ec, "canvas", length=0.98, flare=0.13, border=0x3f7fd0, k=0.64, top=1.2)
    p.top(0xfdf8ec, "canvas", "long", s, hem=1.12, puff=1.3, cuff=0x3f7fd0)
    p.belt(0xf2bf4a, 0xf2bf4a)
    p.m.bind = only("chest")
    p.box(0, 2.0, 0.0, 0.8, 0.14, 0.7, Tone(0xf0735a, "canvas", 0.9), b=0.05)
    p.head(s)
    with on_head(p):
        back(p, 0x120c09)
        p.box(0, 0.54, -0.01, 0.8, 0.26, 0.74, Tone(0xf0735a, "canvas", 0.9), b=0.11)
        p.box(0, 0.45, -0.01, 0.84, 0.1, 0.78, Tone(0xf2bf4a, "canvas", 0.8), b=0.035)


# ---------- The jungle treehouse town ----------

def leafcape(p):
    s = SKIN["d"]
    p.shoes(0x8a5a34, 0x5a3420, bare=s)
    p.legs(0xd98a3a, "canvas", length=0.6, wide=1.06, skin=s)
    p.top(0xf6e6c0, "canvas", "short", s, hem=1.12, collar="round", trim=0xf0704a)
    p.m.bind = only("chest")
    for i, c in enumerate((0x2f7f38, 0x4f9f40, 0x7fc04c)):  # a cape of leaves, in three rows
        p.box(0, 1.46 + i * 0.22, -0.02, 1.02 - 0.05 * i, 0.26, 0.74 - 0.03 * i, Tone(c, "leafvein", 0.85), b=0.06)
    p.head(s)
    p.hair("lowbun", 0x1a1210)
    with on_head(p):
        p.box(0, 0.52, 0.0, 0.84, 0.1, 0.78, Tone(0xf0704a, "canvas", 0.85), b=0.03)


def climber(p):
    s = SKIN["b"]
    p.shoes(0x5a4a3a, 0x2a2018, high=True)
    p.legs(0x4a6a4a, "canvas", length=0.72, wide=1.04, skin=s)
    p.top(0xf0704a, "canvas", "short", s, hem=1.08, puff=1.06, collar="shirt")
    p.belt(0x6a4630, 0xd9b36a)
    p.strap(0xd9bf8a)
    p.m.bind = only("chest")
    for i in range(3):  # a coil of rope across the back
        p.ring(0, 1.42 + i * 0.09, -0.42, 0.62 - 0.05 * i, 0.09, 0.2, 0.07, Tone(0xd9bf8a, "knit", 0.95), r=0.05)
    p.head(s)
    with on_head(p):
        back(p, 0x2a1a12)
        p.box(0, 0.5, -0.01, 0.8, 0.3, 0.74, Tone(0xf6c23a, "clean", 0.45), b=0.16)
        p.box(0, 0.44, 0.0, 0.88, 0.08, 0.82, Tone(0xf6c23a, "clean", 0.45), b=0.03)


def fruitpicker(p):
    s = SKIN["e"]
    p.shoes(0xb98a3a, 0x8a5a34, bare=s)
    p.skirt(0x1f9a8c, "dots", length=0.92, flare=0.18, border=0xf6c23a, k=0.66, top=1.2)
    p.top(0xf6c23a, "canvas", "short", s, hem=1.12, collar="round", trim=0x1f9a8c)
    p.satchel(0xd8b468)
    p.head(s, lashes=True)
    p.hair("plaits", 0x14100e)
    with on_head(p):
        for i, c in enumerate((0xe8402c, 0xffb42c, 0xf08ab0, 0xffb42c, 0xe8402c)):
            p.box(-0.28 + i * 0.14, 0.6 + 0.03 * (2 - abs(i - 2)), 0.3, 0.14, 0.14, 0.12, Tone(c, "clean", 0.6), b=0.05)


# ---------- The white cliff town ----------

def potter(p):
    s = SKIN["b"]
    p.shoes(0x8a5a34, 0x4a3020)
    p.legs(0x3a4a68, "canvas")
    p.top(0xfaf6ec, "canvas", "long", s, hem=1.12, puff=1.12, cuff=0xfaf6ec, collar="shirt")
    p.apron(0x2458c4)
    p.head(s, beard=0x3a2a20)
    p.hair("short", 0x3a2a20)


def vinekeeper(p):
    s = SKIN["c"]
    p.shoes(0xb98a5a, 0x7a5234)
    p.skirt(0xfaf6ec, "canvas", length=0.98, flare=0.17, border=0xe0447c, k=0.65, top=1.2)
    p.top(0xe0447c, "canvas", "short", s, hem=1.14, collar="round", trim=0xfaf6ec)
    p.belt(0xf2a62c, 0xf2a62c)
    p.head(s, lashes=True)
    p.hair("bun", 0x2a1810)


def boatkeeper(p):
    s = SKIN["a"]
    p.shoes(0xfaf6ec, 0xc9b48c)
    p.legs(0xe8dcc4, "canvas", length=0.74, wide=1.04, skin=s)
    p.top(0x1f98b8, "stripe", "long", s, hem=1.1, cuff=0xfaf6ec, collar="round", trim=0xfaf6ec)
    p.head(s, moustache=0x8a8078, old=True)
    with on_head(p):
        back(p, 0xd8d2c8)
        p.box(0, 0.52, -0.03, 0.82, 0.2, 0.8, Tone(0x24406a, "canvas", 0.9), b=0.08)
        p.box(0, 0.45, 0.36, 0.58, 0.06, 0.28, Tone(0x1a3050, "canvas", 0.85), b=0.02)


# ---------- The monsoon rice valley ----------

def _cone(p, c=0xe2c27c, band=0x9a6a3a):
    """A wide pointed hat of straw."""
    u = Tone(c, "weave", 0.95)
    for i, w in enumerate((1.36, 1.1, 0.84, 0.58, 0.32)):
        p.box(0, 0.44 + i * 0.085, 0.0, w, 0.1, w, u, b=0.045)
    p.box(0, 0.42, 0.0, 0.8, 0.08, 0.76, Tone(band, "canvas", 0.9), b=0.03)


def ricefarmer(p):
    s = SKIN["c"]
    p.shoes(0x5a4030, 0x3a2820, bare=s)
    p.legs(0x4a5a7a, "canvas", length=0.52, wide=1.06, skin=s)
    p.top(0xf2ead6, "canvas", "short", s, hem=1.14, puff=1.08, collar="round", trim=0xc8a060)
    p.m.bind = only("chest")
    p.box(0, 1.24, 0, 0.94, 0.12, 0.66, Tone(0xd8402f, "canvas", 0.9), b=0.03)
    p.head(s)
    with on_head(p):
        back(p, 0x17110e)
        _cone(p)


def raincoat(p):
    s = SKIN["b"]
    p.shoes(0xd8402f, 0x8a2a20, high=True)
    p.legs(0x3a4458, "canvas")
    p.skirt(0xf4c21f, "clean", length=0.62, flare=0.16, k=0.86, top=1.2)
    p.top(0xf4c21f, "clean", "long", s, hem=1.12, puff=1.18, cuff=0xd9a812)
    p.buttons(0xfaf6ea, 4, 1.94, 1.24, z=0.33)
    p.head(s, lashes=True)
    with on_head(p):
        back(p, 0x2a1a12)
        p.box(0, 0.5, -0.03, 0.86, 0.34, 0.8, Tone(0xf4c21f, "clean", 0.45), b=0.17)
        p.box(0, 0.1, -0.3, 0.82, 0.6, 0.3, Tone(0xf4c21f, "clean", 0.45), b=0.1)


def seedbasket(p):
    s = SKIN["d"]
    p.shoes(0xb98a3a, 0x8a5a34, bare=s)
    p.skirt(0xb8405a, "stripe", length=0.96, flare=0.12, border=0xf2c04a, k=0.66, top=1.2)
    p.top(0x2f8a78, "canvas", "short", s, hem=1.12, collar="round", trim=0xf2c04a)
    p.tote(0xe2c27c)
    p.head(s, lashes=True)
    p.hair("lowbun", 0x17110e)
    with on_head(p):
        _cone(p, 0xeed49a, 0xb8405a)


# ---------- The crystal cave town ----------

def _lamphat(p, c, glow=0x9ff4ff):
    p.box(0, 0.48, -0.01, 0.82, 0.32, 0.76, Tone(c, "clean", 0.45), b=0.17)
    p.box(0, 0.42, 0.02, 0.9, 0.08, 0.86, Tone(c, "clean", 0.45), b=0.03)
    p.box(0, 0.56, 0.4, 0.26, 0.24, 0.1, Tone(0x3a3448, "clean", 0.4), b=0.03)
    p.box(0, 0.58, 0.45, 0.18, 0.18, 0.08, Tone(glow, "clean", 0.3, g=1.0), b=0.03)


def crystalminer(p):
    s = SKIN["b"]
    p.shoes(0x4a3a4a, 0x1e1824, high=True)
    p.legs(0x3f4a78, "denim")
    p.top(0xe8e0f0, "canvas", "long", s, hem=1.08, puff=1.06, cuff=0x9a6ad8)
    p.m.bind = only("chest")
    p.box(0, 1.42, 0.0, 0.94, 0.5, 0.66, Tone(0x3f4a78, "denim", 0.9), b=0.05)
    p.head(s, beard=0x6a3a24)
    with on_head(p):
        back(p, 0x6a3a24)
        _lamphat(p, 0xf2a02c)


def glowgardener(p):
    s = SKIN["e"]
    p.shoes(0x2f7a8a, 0x1c4a58)
    p.skirt(0x6a4ab8, "dots", length=0.9, flare=0.18, border=0x8ff0e4, k=0.66, top=1.2)
    p.top(0x2f8a98, "knit", "long", s, hem=1.12, puff=1.12, cuff=0x8ff0e4)
    p.apron(0xf0e6fa)
    p.head(s, lashes=True, glasses=0x8ff0e4)
    p.hair("bob", 0x3a2a5a)


def lampbearer(p):
    s = SKIN["f"]
    p.shoes(0x3a3448, 0x1a1622)
    p.legs(0x2f2a48, "canvas")
    p.skirt(0xd85a9a, "canvas", length=0.72, flare=0.13, k=0.82, top=1.2, border=0xffd878)
    p.top(0xd85a9a, "canvas", "long", s, hem=1.12, puff=1.16, cuff=0xffd878)
    p.head(s)
    with on_head(p):
        back(p, 0x14100e)
        p.box(0, 0.5, -0.04, 0.84, 0.36, 0.8, Tone(0xd85a9a, "canvas", 0.9), b=0.17)
        p.box(0, 0.05, -0.32, 0.84, 0.66, 0.26, Tone(0xc04a88, "canvas", 0.9), b=0.09)
    p.m.bind = only("hand_r")
    with p.m.at(-AX, 0.62, 0.2):
        p.box(0, -0.1, 0, 0.3, 0.38, 0.3, Tone(0xffe0a0, "clean", 0.3, g=1.0), b=0.05)
        for y in (-0.14, 0.27):
            p.box(0, y, 0, 0.36, 0.06, 0.36, Tone(0x5a4a2c, "clean", 0.4, 0.6), b=0.02)


# ---------- The savannah town ----------

def clothseller(p):
    s = SKIN["f"]
    p.shoes(0x8a5230, 0x4a2c1c, bare=s)
    p.skirt(0x2a9a8a, "stripe", length=1.0, flare=0.13, border=0xf0b030, k=0.66, top=1.2)
    p.top(0xf0b030, "dots", "short", s, hem=1.12, collar="round", trim=0xc8452c)
    p.head(s, lashes=True)
    with on_head(p):
        back(p, 0x14100e)
        for i, (w, h, c) in enumerate(((0.84, 0.26, 0xc8452c), (0.78, 0.2, 0xf0b030), (0.6, 0.18, 0xc8452c))):
            p.box(0, 0.46 + i * 0.17, -0.04 - 0.05 * i, w, h, w - 0.04, Tone(c, "canvas", 0.92), b=0.1)


def herder(p):
    s = SKIN["f"]
    p.shoes(0x6a4028, 0x3a2418, bare=s)
    p.legs(0x4a3a30, "canvas", length=0.6, wide=1.02, skin=s)
    p.top(0xc8452c, "plaid", "short", s, hem=1.2, puff=1.16)
    p.skirt(0xc8452c, "plaid", length=0.5, flare=0.08, k=0.82, top=1.2)
    p.m.bind = only("chest")
    p.box(0.1, 1.6, 0.31, 0.9, 0.2, 0.06, Tone(0xf0b030, "stripe", 0.95), b=0.02)
    p.head(s)
    p.hair("short", 0x14100e)
    p.stick()


def bushguide(p):
    s = SKIN["d"]
    p.shoes(0x7a4a2c, 0x3a2418, high=True)
    p.legs(0xb8a070, "canvas", length=0.62, wide=1.08, skin=s, socks=0xe8dcc0)
    p.top(0xd8c48c, "canvas", "short", s, hem=1.1, puff=1.08, collar="shirt")
    p.belt(0x7a4a2c, 0xd9b36a)
    p.strap(0x5a3a24)
    p.head(s, lashes=True)
    with on_head(p):
        back(p, 0x1a120e)
        p.box(0, 0.44, 0, 1.2, 0.07, 1.14, Tone(0xc8a868, "canvas", 0.92), b=0.03)
        p.box(0, 0.56, -0.01, 0.76, 0.28, 0.7, Tone(0xc8a868, "canvas", 0.92), b=0.13)
        p.box(0, 0.48, -0.01, 0.79, 0.09, 0.73, Tone(0x2a9a8a, "canvas", 0.92), b=0.03)


# ---------- The autumn hills ----------

def scarfcoat(p):
    s = SKIN["a"]
    p.shoes(0x7a4a2c, 0x3a2418, high=True)
    p.legs(0x3a4258, "denim")
    p.skirt(0xc8702c, "knit", length=0.6, flare=0.12, k=0.84, top=1.2)
    p.top(0xc8702c, "knit", "long", s, hem=1.12, puff=1.18, cuff=0x8a3a24)
    p.buttons(0xf6e6c0, 4, 1.92, 1.24, z=0.33)
    p.head(s, lashes=True)
    p.hair("long", 0x8a3a1c)
    scarf(p, 0x2f7a6a, 0xf0c04a)


def trainguard(p):
    s = SKIN["d"]
    p.shoes(0x2a2420, 0x14100e)
    p.legs(0x24344e, "canvas")
    p.top(0x24344e, "canvas", "long", s, hem=1.08, puff=1.1, cuff=0xd9b36a, collar="shirt")
    p.buttons(0xd9b36a, 5)
    p.head(s, moustache=0x3a3430)
    with on_head(p):
        back(p, 0x2a2420)
        p.box(0, 0.54, -0.02, 0.84, 0.24, 0.8, Tone(0x24344e, "canvas", 0.9), b=0.09)
        p.box(0, 0.46, 0.0, 0.8, 0.09, 0.74, Tone(0xc8452c, "canvas", 0.9), b=0.03)
        p.box(0, 0.43, 0.38, 0.6, 0.06, 0.24, Tone(0x14181e, "clean", 0.35), b=0.02)


def applepicker(p):
    s = SKIN["c"]
    p.shoes(0x5a4a34, 0x2a2018, high=True)
    p.legs(0x5a6a3a, "denim", length=1.0)
    p.top(0xf0dcb0, "plaid", "long", s, hem=1.1, puff=1.08, cuff=0xc8452c, collar="shirt")
    p.apron(0x5a6a3a)
    p.satchel(0xc8a060)
    p.head(s)
    with on_head(p):
        back(p, 0x3a2418)
        p.box(0, 0.44, 0, 1.06, 0.07, 1.02, Tone(0xe0b868, "weave", 0.95), b=0.03)
        p.box(0, 0.55, -0.01, 0.76, 0.24, 0.7, Tone(0xe0b868, "weave", 0.95), b=0.11)


# ---------- The hill city by the bay ----------

def tramdriver(p):
    s = SKIN["e"]
    p.shoes(0x2a2420, 0x14100e)
    p.legs(0x2a3a5c, "canvas")
    p.top(0xfaf6ec, "canvas", "long", s, hem=1.1, cuff=0xfaf6ec, collar="shirt")
    p.m.bind = only("chest")
    p.box(0, 1.42, 0.0, 0.96, 0.86, 0.62, Tone(0x7a2f3a, "canvas", 0.9), b=0.05, cut=None)
    p.buttons(0xe0b45a, 4, 1.8, 1.24, z=0.33)
    p.head(s, glasses=0x2a2420)
    with on_head(p):
        back(p, 0x14100e)
        p.box(0, 0.54, -0.03, 0.82, 0.22, 0.78, Tone(0x7a2f3a, "canvas", 0.9), b=0.09)
        p.box(0, 0.44, 0.38, 0.6, 0.06, 0.26, Tone(0x5a1f2a, "canvas", 0.9), b=0.02)


def baywindbreaker(p):
    s = SKIN["b"]
    p.shoes(0xf4efe2, 0xe0447c)
    p.legs(0x4a5a7a, "denim")
    p.top(0x5fc0b8, "canvas", "long", s, hem=1.1, puff=1.16, cuff=0xf6c8d4, collar="shirt")
    p.backpack(0xf6a08a, 0xc8705a)
    p.head(s, lashes=True)
    p.hair("pony", 0x5a2a18)


def cakebaker(p):
    s = SKIN["d"]
    p.shoes(0x7a5a4a, 0x3a2a20)
    p.legs(0xb8c4d8, "canvas")
    p.top(0xf8d0dc, "stripe", "short", s, hem=1.1, puff=1.06, collar="round", trim=0xfaf6ec)
    p.apron(0xfaf6ec)
    p.head(s, beard=0x1a1410)
    with on_head(p):
        back(p, 0x1a1410)
        p.box(0, 0.5, -0.01, 0.78, 0.2, 0.72, Tone(0xfaf6ec, "canvas", 0.95), b=0.06)
        p.box(0, 0.72, -0.01, 0.86, 0.32, 0.8, Tone(0xfaf6ec, "canvas", 0.95), b=0.14)


# ---------- The backwaters ----------

def boatpoler(p):
    s = SKIN["d"]
    p.shoes(0x8a5a34, 0x4a3020, bare=s)
    p.skirt(0xfaf6ec, "canvas", length=0.98, flare=0.07, border=0xd9a83a, k=0.72, top=1.2)
    p.top(0x3f9a7a, "canvas", "short", s, hem=1.12, puff=1.06, collar="shirt")
    p.head(s, moustache=0x14100e)
    p.hair("short", 0x14100e)


def lotusseller(p):
    s = SKIN["e"]
    p.shoes(0xb98a3a, 0x8a5a34, bare=s)
    p.skirt(0xfaf0d8, "canvas", length=1.0, flare=0.12, border=0xd9a83a, k=0.64, top=1.2)
    p.top(0xc03a5c, "canvas", "short", s, hem=1.12, collar="round", trim=0xd9a83a)
    p.m.bind = only("chest")
    p.box(0.22, 1.5, 0.31, 0.3, 0.75, 0.06, Tone(0xfaf0d8, "canvas", 0.92), b=0.02)
    p.tote(0xd8b468)
    p.head(s, lashes=True)
    p.hair("lowbun", 0x14100e)
    with on_head(p):
        for i in range(4):
            p.box(-0.18 + i * 0.12, 0.16, -0.46, 0.12, 0.12, 0.1, Tone(0xfffaf0, "clean", 0.7), b=0.04)


def netfisher(p):
    s = SKIN["f"]
    p.shoes(0x8a5a34, 0x4a3020, bare=s)
    p.legs(0x2f5f9a, "plaid", length=0.62, wide=1.12, skin=s)
    p.top(0xf2c04a, "canvas", "short", s, hem=1.08, puff=1.04, collar="round", trim=0xfaf6ec)
    p.head(s)
    with on_head(p):
        back(p, 0x14100e)
        p.box(0, 0.5, -0.01, 0.8, 0.22, 0.74, Tone(0xe0503a, "plaid", 0.92), b=0.09)
        p.box(0.3, 0.36, -0.34, 0.18, 0.34, 0.1, Tone(0xe0503a, "plaid", 0.92), b=0.03)


ALL = {
    "savannah": [(clothseller, 0.98), (herder, 1.04), (bushguide, 0.97)],
    "autumn": [(scarfcoat, 0.97), (trainguard, 1.02), (applepicker, 1.0)],
    "bay": [(tramdriver, 1.02), (baywindbreaker, 0.96), (cakebaker, 1.02)],
    "backwaters": [(boatpoler, 1.02), (lotusseller, 0.96), (netfisher, 1.0)],
    "jungle": [(leafcape, 1.0), (climber, 1.02), (fruitpicker, 0.95)],
    "cliffs": [(potter, 1.02), (vinekeeper, 0.96), (boatkeeper, 1.0)],
    "rice": [(ricefarmer, 1.0), (raincoat, 0.94), (seedbasket, 0.96)],
    "crystal": [(crystalminer, 1.02), (glowgardener, 0.95), (lampbearer, 1.0)],
    "domes": [(diver, 1.02), (reefkeeper, 0.97), (seascholar, 1.0)],
    "canyon": [(ranger, 1.03), (balloonist, 0.98), (clayworker, 0.95)],
    "fjord": [(knitjumper, 1.02), (ferryhand, 1.0), (meadowdress, 0.96)],
    "skies": [(airpilot, 1.0), (kitemaker, 0.95), (windkeeper, 1.02)],
    "canals": [(boatman, 1.02), (fruitseller, 0.98), (painter, 1.0)],
    "blossom": [(blossomrobe, 0.97), (teamaster, 1.0), (shopcoat, 1.02)],
    "moon": [(spacewhite, 1.03), (spaceorange, 1.0), (spaceteal, 0.95)],
    "island": [(beachshirt, 1.02), (paddler, 1.0), (sundress, 0.95)],
    "harbour": [(fisher, 1.03), (sailor, 1.0), (netter, 0.94)],
    "snow": [(parka, 1.0), (skier, 0.95), (woolcoat, 0.96)],
    "desert": [(robe, 1.02), (rider, 1.03), (waterer, 0.94)],
}

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    F.export(a[0], "draft" in a, file=f"{a[1]}-folk", looks=ALL[a[1]])
