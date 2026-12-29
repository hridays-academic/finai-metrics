"""
Phase 43: the small islands far behind Home's block. Each is a tiny piece of another place, and some have
somebody on them: one fishes off the edge, one sits with their legs over it, one waves, and a cat sleeps.
blender -b -P models/isles.py -- <raw out> [draft] [only=light,palm]   (models/make.sh isles)

One size only: they are never seen close. What moves (an arm, a line, legs, the cat) is a node of its own,
turned by world/isles.ts. The people are the game's own (folk.py, place_folk.py), posed here once and for all.
"""
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import canyon  # noqa: E402
import crystal  # noqa: E402
import flora  # noqa: E402
import folk  # noqa: E402
import harbour  # noqa: E402
import kit  # noqa: E402
import moon  # noqa: E402
import place_folk as pf  # noqa: E402
import snow  # noqa: E402
from places import *  # noqa: E402,F403
from places import rock  # noqa: E402

EARTH, STONE_ = 0x8A6242, 0x8F8A86
PARENT = {"spine": "hips", "chest": "spine", "neck": "chest", "head": "neck", "eyes": "head"}
for n in "lr":
    PARENT |= {f"arm_{n}": "chest", f"elb_{n}": f"arm_{n}", f"fore_{n}": f"arm_{n}", f"hand_{n}": f"fore_{n}", f"leg_{n}": "hips", f"knee_{n}": f"leg_{n}", f"shin_{n}": f"leg_{n}", f"foot_{n}": f"shin_{n}"}


def turn(x=0.0, y=0.0, z=0.0):
    (cx, sx), (cy, sy), (cz, sz) = [(math.cos(a), math.sin(a)) for a in (x, y, z)]
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])


def posed(pose):
    """Where every bone is once these are turned: (turning, step) for each."""
    out = {}

    def of(b):
        if b in out:
            return out[b]
        R0, t0 = of(PARENT[b]) if b in PARENT else (np.eye(3), np.zeros(3))
        # (a knee and an elbow have a bone that turns half as far)
        half = {"elb": "fore", "knee": "shin"}.get(b[:-2])
        a = np.array(pose.get(f"{half}{b[-2:]}" if half else b, (0, 0, 0)), float) * (0.5 if half else 1)
        p = np.array(folk.BONES[b], float)
        R = R0 @ turn(*a)
        out[b] = (R, R0 @ p + t0 - R @ p)
        return out[b]

    for b in folk.NAMES:
        of(b)
    return out


def person(s, fn, at, pose, k=1.35, parts=()):
    """Somebody, once and for all: at = (x, y, z, which way). parts: (node, the bones it takes, the bone it turns about)."""
    from kit import Model
    m = Model(7)
    m.bones = folk.BONES
    fn(folk.Maker(m, 1))
    J = posed(pose)
    x, y, z, ry = at
    with s.at(x, y, z, ry=ry, k=k):
        A = s.M[-1]
        spot = lambda b, p=None: (A @ np.array([*(J[b][0] @ np.array(folk.BONES[b] if p is None else p, float) + J[b][1]), 1.0]))[:3]
        for p in [q for n in m.nodes.values() for q in n]:
            i0, i1 = (np.clip((p["B"][:, c] * 32).astype(int), 0, len(folk.NAMES) - 1) for c in (0, 1))
            t = p["B"][:, 2:3]
            R = np.array([J[b][0] for b in folk.NAMES])
            T = np.array([J[b][1] for b in folk.NAMES])
            put = lambda i: np.einsum("nij,nj->ni", R[i], p["P"]) + T[i]
            P_ = put(i0) * (1 - t) + put(i1) * t
            N_ = np.einsum("nij,nj->ni", R[i0], p["N"]) * (1 - t) + np.einsum("nij,nj->ni", R[i1], p["N"]) * t
            main = folk.NAMES[np.bincount(i0).argmax()]
            node = next(((n, about) for n, bones, about in parts if any(main.startswith(b[:-1]) if b.endswith("*") else main == b for b in bones)), None)
            tone = Tone(0xffffff, "clean", 0.5, skin=p["skin"])
            if node:
                with s.into(node[0], J[node[1]][0] @ np.array(folk.BONES[node[1]], float) + J[node[1]][1]):
                    s.add(P_, N_, p["UV"], p["F"], tone, p["C"][:, :3], p["M"])
            else:
                s.add(P_, N_, p["UV"], p["F"], tone, p["C"][:, :3], p["M"])
    return spot


SIT = {f"leg_{n}": (-1.5, 0, 0) for n in "lr"} | {f"shin_{n}": (1.35, 0, 0) for n in "lr"}


def isle(s, R, top, soil=EARTH, stone=STONE_, squash=0.84, seed=3, deep=1.0, layer="turf", rim=None):
    """The land: square blocks in a rough circle, its top level, earth under it and rock hanging lower towards the middle."""
    rng = np.random.default_rng(seed)
    u = 1.3
    n = int(R / u) + 1
    inside = lambda i, j: (i * u) ** 2 + (j * u / squash) ** 2 < (R - 0.25) ** 2 + 2.0 * math.sin(i * 1.7 + j * 2.3 + seed)
    cells = [(i, j) for i in range(-n, n + 1) for j in range(-n, n + 1) if inside(i, j)]
    have = set(cells)
    shade = lambda c, f: [min(1.0, v * f) for v in kit.lin(c)]
    for i, j in cells:
        d = min(math.hypot(i - a, (j - b)) for a in range(-n - 1, n + 2) for b in range(-n - 1, n + 2) if (a, b) not in have)
        x, z = i * u - u / 2, j * u - u / 2
        open_ = "".join(f for f, q in (("x", (i - 1, j)), ("X", (i + 1, j)), ("z", (i, j - 1)), ("Z", (i, j + 1))) if q in have)
        t = Tone(rim if rim and d <= 1 else top, layer, 0.9)
        s.box(x, -0.5, z, u, 0.5, u, t.but(c=_near(t.c, 1 + (rng.random() - 0.5) * 0.09)), n=0, skip=open_ + "y")
        a = 0.9 + 0.35 * int(rng.random() * 3)
        s.box(x, -0.5 - a, z, u, a, u, Tone(_near(soil, 0.88 + rng.random() * 0.22), "gravel", 0.95), n=0, skip="Y")
        low = (0.4 * int(rng.random() * 3) if d <= 1 else 0.7 + (min(d, 4) - 1) * 1.15 + 0.5 * int(rng.random() * 3)) * deep
        if low > 0.1:
            s.box(x + 0.06, -0.5 - a - low, z + 0.06, u - 0.12, low, u - 0.12, Tone(_near(stone, 0.86 + rng.random() * 0.26), "concrete", 0.95), n=0, skip="Y")


def _near(c, f):
    return sum(min(255, int(((c >> k) & 255) * f)) << k for k in (16, 8, 0))


# ---------- The islands ----------

def light(s):
    """A lighthouse on a rock, and somebody fishing off the edge."""
    isle(s, 5.4, 0x9a9b98, 0x7c7d7c, 0x6c6e72, seed=4, layer="concrete", rim=0x86b25a)
    with s.at(-1.0, 0, -0.9, k=0.42):
        harbour.lighthouse(s)
    for x, z, r in ((-4.0, 1.6, 0.7), (3.6, -2.6, 0.55), (-3.3, -2.5, 0.5)):
        rock(s, x, 0.15, z, r)
    pose = SIT | {"spine": (0.12, 0, 0), "head": (0.18, 0, 0), "arm_r": (-0.75, 0, 0), "fore_r": (-0.75, 0, 0), "arm_l": (-0.7, -0.35, 0), "fore_l": (-0.8, 0, 0)}
    spot = person(s, pf.fisher, (0.7, -1.18, 3.25, 0.25), pose)
    a, b = spot("hand_r", (-0.6, 1.3, 0.0)), spot("hand_r", (-0.6, 1.3 - 2.0, 3.0))
    path = a + (b - a) * np.linspace(0, 1, 6)[:, None]
    path[:, 1] -= 0.35 * np.linspace(0, 1, 6) ** 3
    s.rod(path, 0.06, OLD, seg=4, scale=list(np.linspace(1, 0.4, 6)))
    tip = path[-1]
    with s.into("line", tip):
        s.rod([tuple(tip), tuple(tip - (0, 5.4, 0))], 0.035, Tone(0xf4f1e8, "clean", 0.6), seg=3)
        s.ball(tip[0], tip[1] - 5.5, tip[2], 0.24, RED, seg=8, rings=6)
        s.ball(tip[0], tip[1] - 5.62, tip[2], 0.235, WHITE, seg=8, rings=4)
    with s.at(2.7, 0, 2.6):  # a bucket for the catch
        s.cyl(0, 0, 0, 0.34, 0.6, Tone(0x3f7fc0, "clean", 0.5), top=0.42, seg=10, n=1)


def palm(s):
    """A palm, a beach hut and somebody with their legs over the edge."""
    isle(s, 5.0, 0xf0dcab, 0xe0c48c, 0xb09a78, seed=9, layer="gravel")
    with s.at(-2.3, 0, 0.2, ry=2.6, k=0.95):
        flora.coco(s, 7.4, 1.7, 3.2, 12)
    with s.at(1.3, 0, -1.1, ry=-0.25):
        w, d, h = 3.0, 2.6, 2.5
        s.box(-w / 2 - 0.15, 0, -d / 2 - 0.15, w + 0.3, 0.3, d + 0.9, DECK, b=0.04)
        n = 8
        for i in range(n):  # boards, blue and white in turn
            s.box(-w / 2 + i * w / n, 0.3, -d / 2, w / n, h, d, Tone(0x2f93c8 if i % 2 else 0xfaf6ea, "wood", 0.6), n=0, skip="xXyY" if 0 < i < n - 1 else "yY")
        s.gable(w, d, 0.3 + h, 1.15, Tone(0xf2b53a, "planks", 0.6), wall=Tone(0xfaf6ea, "wood", 0.6), ridge="z", over=0.35, t=0.18)
        s.box(-0.5, 0.3, d / 2, 1.0, 1.9, 0.1, RED, b=0.03)
        s.ball(0.32, 1.2, d / 2 + 0.14, 0.07, BRASS, seg=6, rings=4)
    with s.at(3.3, 0, 0.9, rz=-0.14, ry=0.5):  # a board stood in the sand
        s.ball(0, 1.5, 0, 0.5, Tone(0xf0643c, "clean", 0.35), sy=3.2, sz=0.22, seg=12, rings=10)
    pose = SIT | {"spine": (-0.1, 0, 0), "head": (-0.12, 0.35, 0), "arm_r": (0.5, 0, -0.25), "arm_l": (0.5, 0, 0.25)}
    person(s, pf.beachshirt, (-0.6, -1.18, 3.05, -0.1), pose, parts=[("legl", ("leg_l", "knee_l", "shin_l", "foot_l"), "knee_l"), ("legr", ("leg_r", "knee_r", "shin_r", "foot_r"), "knee_r")])


def fir(s):
    """A chalet between snowy firs."""
    isle(s, 5.2, 0xf4f8fc, 0x8a6a50, 0x868a92, seed=12, layer="concrete")
    for x, z, h, r in ((-3.1, -0.9, 7.0, 1.75), (-1.4, -2.7, 5.4, 1.4), (3.7, 1.2, 3.6, 1.0)):
        snow._fir(s, h, r, 5, x, z, turn=x, q=1)
    with s.at(1.2, 0, -0.6, ry=-0.3):
        w, d = 4.2, 3.6
        s.box(-w / 2 - 0.1, 0, -d / 2 - 0.1, w + 0.2, 0.7, d + 0.2, STONE, b=0.05)
        s.box(-w / 2, 0.7, -d / 2, w, 2.3, d, Tone(0x9a5f36, "planks", 0.7), n=0, skip="yY")
        s.gable(w, d, 3.0, 1.7, Tone(0xf6f9fd, "concrete", 0.85), wall=Tone(0x8a5230, "planks", 0.7), ridge="z", over=0.75, t=0.3)
        s.box(-w / 2 - 0.2, 2.5, d / 2, w + 0.4, 0.14, 0.7, BOARD, b=0.03)
        for i in range(9):
            s.box(-w / 2 - 0.12 + i * (w + 0.1) / 8.4, 2.64, d / 2 + 0.56, 0.12, 0.5, 0.1, BOARD, n=0)
        s.box(-w / 2 - 0.2, 3.1, d / 2 + 0.54, w + 0.4, 0.12, 0.16, BOARD, b=0.03)
        for x in (-1.35, 1.35):
            s.box(x - 0.42, 1.15, d / 2, 0.84, 0.9, 0.06, GLOW, n=0)
            s.box(x - 0.47, 1.05, d / 2, 0.94, 0.1, 0.16, WHITE, n=0)
            s.box(x - 0.04, 1.15, d / 2 + 0.04, 0.08, 0.9, 0.06, WHITE, n=0)
        s.box(-0.45, 0.4, d / 2, 0.9, 1.75, 0.12, Tone(0x2f7a4a, "wood", 0.6), b=0.03)
        s.box(-0.7, 0, d / 2, 1.4, 0.4, 0.5, STONE, b=0.04)
        s.box(0.9, 3.7, -1.0, 0.7, 2.0, 0.7, STONE, b=0.04)
        s.box(0.82, 5.7, -1.08, 0.86, 0.2, 0.86, Tone(0xf6f9fd, "concrete", 0.85), b=0.05)
    with s.at(-1.6, 0, 2.4, k=0.62):
        snow.snowman(s)


def dune(s):
    """A cactus, red rock, and a cat asleep on the warmest stone."""
    isle(s, 4.7, 0xe2a766, 0xc47a44, 0xa45c3c, seed=17, layer="gravel")
    with s.at(-1.3, 0, -1.2, k=1.25):
        canyon.cactus(s)
    with s.at(2.0, 0, -1.8, k=1.0):
        canyon.pads(s)
    red = Tone(0xc4683c, "concrete", 0.9)
    s.box(0.2, 0, 0.7, 3.0, 0.75, 2.2, red, b=0.16, n=2)
    s.box(-3.0, 0, 0.9, 1.4, 0.5, 1.3, red.but(c=0xb05a34), b=0.12, n=2)
    s.box(2.4, 0, -0.4, 1.3, 1.5, 1.2, red.but(c=0xb05a34), b=0.16, n=2)
    fur, pale = Tone(0xe08a3a, "knit", 0.9), Tone(0xfbf1df, "knit", 0.9)
    with s.into("cat", (1.6, 0.75, 1.9)):
        with s.at(1.6, 0.75, 1.9, ry=0.35, k=1.5):
            s.box(-0.75, 0, -0.42, 1.35, 0.6, 0.86, fur, b=0.24, n=3)
            for x in (-0.45, -0.1, 0.25):
                s.box(x, 0.12, -0.44, 0.14, 0.5, 0.9, fur.but(c=0xb8622a), b=0.06)
            s.box(0.34, 0.06, 0.0, 0.62, 0.5, 0.56, fur, b=0.16, n=3)
            s.box(0.5, 0.05, 0.44, 0.32, 0.2, 0.18, pale, b=0.07, n=2)
            for x in (0.4, 0.74):
                s.lathe([(0.11, 0), (0, 0.24)], fur, r=0.01, n=1, seg=4) if False else s.box(x, 0.5, 0.2, 0.17, 0.2, 0.12, fur, b=0.04)
            for x in (0.44, 0.7):  # shut eyes
                s.box(x, 0.31, 0.552, 0.15, 0.035, 0.03, Tone(0x3a2418, "clean", 0.6), n=0)
            t = np.linspace(-2.6, 0.9, 9)
            s.rod(np.stack([-0.2 + 0.95 * np.sin(t) * 0.92, np.full(9, 0.14), 0.02 + 0.66 * np.cos(t)], -1), 0.13, fur.but(c=0xb8622a), seg=6)


def glow(s):
    """Crystals that shine, and a small bent tree of them."""
    isle(s, 4.6, 0x5a4e86, 0x4a4274, 0x3c3866, seed=23, layer="concrete", deep=1.2)
    with s.at(0.5, 0, -0.6, k=0.62):
        crystal.bigshardb(s)
    with s.at(-2.4, 0, 1.1, k=0.55):
        crystal.gemtree(s)
    with s.at(2.7, 0, 1.6, k=0.9):
        crystal.gemsa(s)
    with s.at(-1.0, 0, 2.8, k=0.6):
        crystal.gemsc(s)


def moonrock(s):
    """Grey moon ground with a crater, a flag, and somebody in a space suit who waves."""
    isle(s, 4.9, 0xb9bcc6, 0x8d909c, 0x6f727e, seed=31, layer="concrete", deep=1.1)
    with s.at(-1.7, 0, -1.2, k=0.52):
        moon.crater(s)
    with s.at(2.6, 0, 1.9, k=0.8):
        moon.moonrock(s)
    s.rod([(0.9, 0, -1.6), (0.9, 5.4, -1.6)], 0.09, Tone(0xe8ebf0, "clean", 0.4), seg=6)
    f = lambda u, v: np.stack([0.95 + 2.6 * u, 3.7 + 1.6 * v, -1.6 + 0.1 * np.sin(u * 9) * (1.2 - v)], -1)
    c = Tone(0xf0643c, "canvas", 0.8)
    s.sheet(f, 6, 2, c)
    s.sheet(lambda u, v: f(1 - u, v) - (0, 0, 0.03), 6, 2, c)
    pose = {"arm_r": (0, 0, -2.6), "fore_r": (0, 0, -0.25), "arm_l": (0, 0, 0.14), "head": (-0.08, 0, 0.06)}
    person(s, pf.spacewhite, (0.2, 0, 1.6, 0.1), pose, parts=[("arm", ("arm_r", "elb_r", "fore_r", "hand_r"), "arm_r")])


ISLES = [light, palm, fir, dune, glow, moonrock]


def export_isles(out, draft=False, only=None):
    t0 = time.time()
    kit.fresh()
    every = []
    for i, fn in enumerate(f for f in ISLES if not only or f.__name__ in only):
        m = kit.Model(60 + i)
        m.pivots["body"] = np.array([i * 60.0, 0, 0])
        s = Site(folk._Shift(m, i * 60.0), 1, 60 + i, True)
        fn(s)
        for n, p in m.pivots.items():
            if n != "body":
                m.pivots[n] = p + np.array([i * 60.0, 0, 0])
        made = m.objects(fn.__name__)
        print("==", fn.__name__, {k: len(o.data.polygons) for k, o in made.items()}, flush=True)
        every.append(made)
    kit.shade_corners([o for d in every for o in d.values()], 24 if draft else 128)
    for d in every:
        if "over" in d:
            kit.pick([d["over"], d["body"]])
            bpy.context.view_layer.objects.active = d["body"]
            bpy.ops.object.join()
            del d["over"]
    kit.save([o for d in every for o in d.values()], f"{out}/isles.glb")
    print("==", f"{time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    export_isles(a[0], "draft" in a, next((v[5:].split(",") for v in a if v.startswith("only=")), None))
