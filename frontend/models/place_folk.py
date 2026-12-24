"""
Phase 36: three people of each place's own, made of the same parts as the town's (folk.py).
blender -b -P models/place_folk.py -- <raw out> <harbour|snow|desert|bazaar> [draft]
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


# ---------- The bazaar town ----------

def spicer(p):
    s = SKIN["d"]
    p.shoes(0xd8432f, 0x7a3a20)
    p.legs(0xfaf6ea, "canvas", wide=1.06, hips=False)
    p.skirt(0xfaf0da, length=0.6, flare=0.07, k=0.85, top=1.18)
    p.top(0xfaf0da, "canvas", "long", s, hem=1.12, collar="band", trim=0xe3ac3a)
    p.m.bind = BODY
    for x in (-1, 1):
        p.box(x * 0.285, 1.16, 0.0, 0.44, 1.0, 0.655, Tone(0x7a2a5c, "canvas", 0.8), b=0.1)
        p.box(x * 0.085, 1.18, 0.318, 0.04, 0.94, 0.03, Tone(0xe3ac3a, "canvas", 0.5), b=0.012)
    p.head(s, moustache=0x1a110d)
    p.hair("turban", 0xe8357a)


def weaver(p):
    s = SKIN["c"]
    c, gold = 0xf0872e, 0xf4d23c
    p.shoes(0xb98a3a, 0x8a5a34, bare=s)
    p.top(0x7b2f9c, "dots", "half", s, hem=1.2, collar="round", trim=gold, cuff=gold)
    p.skirt(c, "canvas", length=0.98, flare=0.24, border=gold, k=0.6, pleats=11, top=1.22)
    p.skirt(0xd8357a, "canvas", length=0.36, flare=0.12, k=0.7, pleats=11, top=1.24)
    p.head(s, lashes=True)
    with on_head(p):
        u = Tone(0x1fa89a, "canvas", 0.85)
        p.box(0, 0.5, -0.04, 0.8, 0.27, 0.72, u, b=0.14)
        p.box(0, -0.62, -0.31, 0.84, 1.24, 0.17, u, b=0.07)
        for x in (-1, 1):
            p.box(x * 0.38, -0.02, -0.12, 0.08, 0.68, 0.3, u, b=0.035)
        p.ring(0, 0.5, -0.03, 0.83, 0.07, 0.75, 0.04, Tone(gold, "canvas", 0.5), r=0.15)
        p.box(0, 0.46, 0.2, 0.72, 0.1, 0.22, Tone(0x1a110d, "knit", 0.7), b=0.04)


def porter(p):
    s = SKIN["e"]
    p.shoes(0x8a5a34, 0x5a3420, bare=s)
    p.legs(0xf4efe2, "canvas", length=0.9, wide=1.14, skin=s, hips=False)
    p.skirt(0x2f7fd0, "plaid", length=0.56, flare=0.05, k=0.86, top=1.18)
    p.top(0xf4efe2, "canvas", "short", s, hem=1.12, collar="round")
    p.m.bind = BODY
    p.box(0.3, 1.3, 0.0, 0.24, 0.94, 0.66, Tone(0xd8432f, "plaid", 0.85), b=0.05)
    p.head(s, moustache=0x1a110d)
    with on_head(p):  # a basket of oranges on a ring of cloth
        back(p, 0x120c09)
        p.box(0, 0.5, -0.01, 0.74, 0.2, 0.68, Tone(0x120c09, "knit", 0.7), b=0.1)
        p.box(0, 0.68, 0, 0.5, 0.13, 0.48, Tone(0xd8432f, "plaid", 0.85), b=0.055)
        p.m.lathe([(0.0, 0.8), (0.44, 0.8), (0.58, 1.06), (0.52, 1.06), (0.44, 0.96), (0.0, 0.96)], Tone(0xc79a5a, "weave", 0.85), r=0.02, n=1, seg=(22, 10, 6)[p.q])
        for i, (x, z) in enumerate(((0, 0), (0.25, 0.08), (-0.24, 0.1), (0.06, 0.27), (-0.08, -0.26), (0.24, -0.2), (-0.27, -0.16)) if p.q < 2 else ((0, 0),)):
            p.m.ball(x, 1.06 + 0.05 * (i == 0), z, 0.14 if p.q < 2 else 0.36, Tone(0xf28a1e if i % 3 else 0xf0b52e, "clean", 0.5), seg=(12, 7, 6)[p.q], rings=(8, 5, 4)[p.q])


ALL = {
    "harbour": [(fisher, 1.03), (sailor, 1.0), (netter, 0.94)],
    "snow": [(parka, 1.0), (skier, 0.95), (woolcoat, 0.96)],
    "desert": [(robe, 1.02), (rider, 1.03), (waterer, 0.94)],
    "bazaar": [(spicer, 1.0), (weaver, 0.95), (porter, 1.0)],
}

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    F.export(a[0], "draft" in a, file=f"{a[1]}-folk", looks=ALL[a[1]])
