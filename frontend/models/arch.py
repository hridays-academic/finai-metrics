"""
Parts every building in town is made from. A `Site` draws one building at one of three sizes:
q 0 (close): walls with real openings, frames, sills, panes set back.
q 1 (usual): the same outline with its ledges and balconies; windows are painted by the shader (lux.ts, "facade").
q 2 (far): a few boxes that keep the outline, the colours and the lit windows.
Windows stand in the same places at every size, so nothing jumps as you come closer.
"""
import math

import numpy as np

from kit import PX, TAU, Tone, rect, rounded
from sheet import LAYERS

PAINTED = ("room", "shop", "facade", "curtain")

PAINT = Tone(0xffffff, "plain", 1.0)  # takes each copy's own colour
PBRICK = Tone(0xffffff, "brick", 1.0)
PSTUCCO = Tone(0xffffff, "concrete", 1.0)
PPLANK = Tone(0xffffff, "planks", 1.0)
WHITE = Tone(0xf7f1e4, "clean", 0.5)
STONE = Tone(0xe6dac2, "stone", 0.75)
SLATE = Tone(0x5b6470, "slate", 0.7)
TILE = Tone(0xb5523a, "slate", 0.72)
DARK = Tone(0x2b3038, "clean", 0.45, 0.2)
IRON = Tone(0x23282d, "clean", 0.42, 0.35)
STEEL = Tone(0xaeb6bd, "clean", 0.35, 0.9)
WOOD = Tone(0x9a6238, "wood", 0.55)
GRAVEL = Tone(0x8d9096, "gravel", 0.95)
BRASS = Tone(0xd3a144, "clean", 0.28, 1.0)
LAMP = Tone(0xffdfa6, "clean", 0.3, g=1.0)
LEAFY = Tone(0x4f8a35, "turf", 0.9)
AWN = [0x2f73c9, 0xd9482f, 0x2f9a78, 0xf0a52e, 0x7b4fb8]

# Windows: how much of a cell is left at each side, where the window starts and ends, how it is divided, its frame.
# (lux.ts paints the same numbers on the plain walls further off: STYLES there.)
STYLES = [
    (0.27, 0.22, 0.82, "sash", WHITE),
    (0.16, 0.26, 0.84, "pair", DARK),
    (0.24, 0.03, 0.80, "pair", WHITE),
    (0.03, 0.32, 0.86, "pair", DARK),
]
SASH, PAIR, TALL, RIBBON = range(4)


class Site:
    def __init__(s, m, q, seed=1, fine=True):
        s.m, s.q, s.fine = m, q, fine
        s.rng = np.random.default_rng(seed)

    def __getattr__(s, k):
        return getattr(s.m, k)

    def trim(s):
        """Thin things stuck to a wall: they take the wall's shade and don't darken it (kit.shade_corners)."""
        return s.m.into("over")

    # ---------- Walls ----------

    def face(s, side, w, d):
        """The frame of one side: x runs along it, z out of it."""
        ry, off = {"f": (0, d / 2), "b": (math.pi, d / 2), "r": (math.pi / 2, w / 2), "l": (-math.pi / 2, w / 2)}[side]
        return s.m.at(math.sin(ry) * off, 0, math.cos(ry) * off, ry=ry), (w if side in "fb" else d)

    def cells(s, W, y0, floors, fh, bays, tone, kind="facade", z=0.0, x=0.0, style=0, skip=()):
        """A painted wall: one flat piece, bays x floors cells. Cells in `skip` are plain wall."""
        m = s.m
        x0, cw = x - W / 2, W / bays
        t = tone
        if kind == "facade":
            t = Tone(tone.c, "facade", tone.r, (LAYERS.index(tone.layer) + 0.5) / 64, (style + 0.5) / 8)
        elif kind != tone.layer:
            t = tone.but(layer=kind)
        r0 = int(s.rng.integers(0, 8))

        def patch(i0, j0, i1, j1, tone, cut=1):
            u = np.linspace(i0, i1, max(1, min(cut, i1 - i0)) + 1)
            v = np.linspace(j0, j1, max(1, min(cut, j1 - j0)) + 1)
            P = np.array([[x0 + cw * i, y0 + fh * j, z] for j in v for i in u])
            UV = P[:, :2] * PX if tone.layer not in PAINTED else np.array([[r0 + i, j] for j in v for i in u])
            q = np.arange(len(P)).reshape(len(v), len(u))
            f = np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4)
            m.add(P, np.tile([0, 0, 1.0], (len(P), 1)), UV, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), tone)

        if not skip:
            return patch(0, 0, bays, floors, t, getattr(s, "cut", 1) if s.q == 2 else 5)  # (`cut`: where piers stand over its corners, or their shade spreads over all of it)
        plain = {j for _, j in skip}
        for j in range(floors):
            if j not in plain:
                patch(0, j, bays, j + 1, t, 1 if s.q == 2 else 3)
                continue
            for i in range(bays):
                patch(i, j, i + 1, j + 1, tone if (i, j) in skip else t)

    def window(s, x, y, w, h, deep=0.22, frame=WHITE, sill=True, arch=False, kind="sash"):
        """The pane, set back, with its frame. (The opening is already cut.)"""
        m = s.m
        z = -deep
        r = int(s.rng.integers(0, 30)) + 0.004
        z += (0, 0.03, 0.1)[s.q]  # (far off, a pane this close to its wall would flicker with it)
        P = np.array([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], float)
        m.add(P, np.tile([0, 0, 1.0], (4, 1)), np.array([[r, 7.004], [r + 0.992, 7.004], [r + 0.992, 7.996], [r, 7.996]], float), np.array([[0, 1, 2], [0, 2, 3]]), Tone(0xffffff, "room", 0.1))
        t = 0.09
        b = dict(b=0.02, n=1, skip="z") if s.fine else dict(b=0, n=0, skip="z")
        for q in (-1, 1):
            m.box(x + q * (w / 2 - t / 2) - t / 2, y, z, t, h, 0.1, frame, **b)
        for q in (y, y + h - t):
            m.box(x - w / 2, q, z, w, t, 0.1, frame, **b)
        if kind == "sash":
            m.box(x - w / 2, y + h * 0.5 - 0.04, z, w, 0.08, 0.13, frame, **b)
            m.box(x - 0.028, y, z, 0.056, h, 0.07, frame, b=0, n=0, skip="zyY")
        elif kind == "pair":
            m.box(x - 0.05, y, z, 0.1, h, 0.11, frame, **b)
        if sill:
          with s.trim():
            m.box(x - w / 2 - 0.14, y - 0.14, -deep, w + 0.28, 0.14, deep + 0.16, STONE, b=0.03, n=1 if s.fine else 0, skip="z")

    def wall(s, W, y0, floors, fh, bays, tone, style=0, holes=(), deep=0.3, frame=None, sills=True, skip=(), heads=None):
        """One side with an opening in every cell. `skip` cells stay plain; `holes` are extra (x0, y0, x1, y1)."""
        if s.q:
            return s.cells(W, y0, floors, fh, bays, tone, style=style, skip=skip)
        wx, w0, w1, kind, fr = STYLES[style]
        cw = W / bays
        cut, wins = [], []
        for j in range(floors):
            for i in range(bays):
                if (i, j) in skip:
                    continue
                x = -W / 2 + (i + 0.5) * cw
                w, y, h = cw * (1 - 2 * wx), y0 + (j + w0) * fh, (w1 - w0) * fh
                cut.append(rect(x - w / 2, y, x + w / 2, y + h))
                wins.append((x, y, w, h))
        s.m.slab(rect(-W / 2, y0, W / 2, y0 + floors * fh), -deep, deep, tone, holes=cut + [rect(*h) for h in holes], b=0.03, r=0.0, n=1, bn=1, back=False)
        for x, y, w, h in wins:
            s.window(x, y, w, h, deep=0.2, frame=frame or fr, kind=kind, sill=sills and style != TALL)
            if heads is not None:
              with s.trim():
                s.m.box(x - w / 2 - 0.12, y + h, -0.02, w + 0.24, 0.24, 0.1, heads, b=0.025, n=1 if s.fine else 0, skip="z")

    def body(s, w, d, y0, floors, fh, bw, bd, tone, sides="fbrl", skip=None, **k):
        """Four walls of windows. skip: {side: cells}."""
        for side in sides:
            at, W = s.face(side, w, d)
            with at:
                s.wall(W, y0, floors, fh, bw if side in "fb" else bd, tone, skip=(skip or {}).get(side, ()), **k)

    def glass(s, w, d, y0, floors, fh, bw, bd, tone, sides="fbrl", fins=None, bands=None):
        """A curtain wall: glass from floor to floor in a thin grid."""
        for side in sides:
            at, W = s.face(side, w, d)
            n = bw if side in "fb" else bd
            with at:
                s.cells(W, y0, floors, fh, n, tone, kind="curtain")
                if s.q < 2 and fins is not None:
                    step = 1 if s.q == 0 else 2
                    for i in range(0, n + 1, step):
                        s.m.box(-W / 2 + i * W / n - 0.06, y0, 0, 0.12, floors * fh, 0.22, fins, b=0.02, n=1 if s.q == 0 else 0, skip="zyY")
                if s.q == 0 and bands is not None:
                    for j in range(1, floors):
                        s.m.box(-W / 2, y0 + j * fh - 0.08, 0, W, 0.16, 0.14, bands, b=0.02, n=0, skip="zxX")

    # ---------- Tops and ledges ----------

    def ledge(s, w, d, y, h=0.35, out=0.25, tone=WHITE, teeth=0):
        """A moulding all round: two steps close up, one further off."""
        if s.q == 2:
            return
        n = 1 if s.q == 0 else 0
        s.m.cbox(0, y, 0, w + out * 2, h, d + out * 2, tone, b=0.05, n=n + (s.q == 0))
        if s.q == 0:
            s.m.cbox(0, y - h * 0.45, 0, w + out, h * 0.5, d + out, tone, b=0.03)
            if teeth:
                for side in "fbrl":
                    at, W = s.face(side, w, d)
                    with at:
                        k = max(2, int(W / teeth))
                        for i in range(k):
                            s.m.box(-W / 2 + (i + 0.5) * W / k - 0.09, y - h * 0.95, 0, 0.18, h * 0.55, out * 0.85, tone, b=0.02, n=0, skip="zY")

    def parapet(s, w, d, y, h=0.7, t=0.28, tone=WHITE, cap=None, roof=GRAVEL):
        m = s.m
        if s.q == 2:
            m.cbox(0, y, 0, w, h, d, tone, n=0, skip="y")
            m.quad((-w / 2 + t, y + h + 0.01, d / 2 - t), (w / 2 - t, y + h + 0.01, d / 2 - t), (w / 2 - t, y + h + 0.01, -d / 2 + t), (-w / 2 + t, y + h + 0.01, -d / 2 + t), roof)
            return
        k = dict(b=0.05, n=1 if s.q == 0 else 0)
        for z in (-d / 2, d / 2 - t):
            m.box(-w / 2, y, z, w, h, t, tone, **k)
        for x in (-w / 2, w / 2 - t):
            m.box(x, y, -d / 2 + t, t, h, d - 2 * t, tone, **k)
        if cap is not None:
            for z in (-d / 2 - 0.06, d / 2 - t - 0.06):
                m.box(-w / 2 - 0.06, y + h, z, w + 0.12, 0.12, t + 0.12, cap, **k)
            for x in (-w / 2 - 0.06, w / 2 - t - 0.06):
                m.box(x, y + h, -d / 2 + t, t + 0.12, 0.12, d - 2 * t, cap, **k)
        m.quad((-w / 2, y + 0.06, d / 2), (w / 2, y + 0.06, d / 2), (w / 2, y + 0.06, -d / 2), (-w / 2, y + 0.06, -d / 2), roof, cut=4 if s.q == 0 else 2)

    def clutter(s, w, d, y, tank=True, vents=2, stair=True, plant=0):
        """What stands on a flat roof."""
        m, r = s.m, s.rng
        if s.q == 2:
            if stair and w > 9:
                m.cbox(-w * 0.2, y, -d * 0.15, 3, 2.3, 2.6, PSTUCCO, n=0, skip="y")
            return
        n = 1 if s.q == 0 else 0
        if stair:
            m.cbox(-w * 0.2, y, -d * 0.15, 3, 2.3, 2.6, PSTUCCO, b=0.06, n=n)
            m.cbox(-w * 0.2, y + 2.3, -d * 0.15, 3.3, 0.16, 2.9, WHITE, b=0.04, n=n)
            m.box(-w * 0.2 - 0.5, y, -d * 0.15 + 1.28, 1, 1.9, 0.08, DARK, n=0)
        if tank:
            x, z = w * 0.26, -d * 0.2
            for a in range(4):
                m.cbox(x + (a % 2 - 0.5) * 1.0, y, z + (a // 2 - 0.5) * 1.0, 0.12, 0.8, 0.12, IRON, n=0)
            m.cyl(x, y + 0.8, z, 0.85, 1.35, Tone(0x20242a, "clean", 0.55), seg=16 if s.q == 0 else 8, n=1, b=0.08)
            if s.q == 0:
                m.cyl(x, y + 2.15, z, 0.34, 0.16, DARK, seg=12, n=1)
                for k in range(3):
                    m.torus(x, y + 1.05 + k * 0.4, z, 0.86, 0.035, Tone(0x20242a, "clean", 0.55), seg=16, tube=5)
        for i in range(vents):
            x, z = (i - (vents - 1) / 2) * 2.4 + w * 0.05, d * 0.2
            m.cbox(x, y, z, 1.3, 0.85, 1.0, STEEL, b=0.05, n=n)
            if s.q == 0:
                m.cyl(x, y + 0.85, z, 0.38, 0.07, DARK, seg=14, n=1)
                for k in range(5):
                    m.box(x - 0.55, y + 0.14 + k * 0.13, z + 0.5, 1.1, 0.05, 0.03, DARK, n=0, skip="z")
        for i in range(plant):
            x = -w * 0.3 + i * w * 0.6 / max(1, plant - 1)
            m.cbox(x, y, d * 0.36, 1.5, 0.5, 0.7, WOOD, b=0.04, n=n)
            for k in range(3 if s.q == 0 else 1):
                m.ball(x + (k - 1) * 0.45 if s.q == 0 else x, y + 0.75, d * 0.36, 0.42 if s.q == 0 else 0.7, LEAFY, seg=8, rings=6, sy=0.8)

    def gable(s, w, d, y, h, tone=TILE, over=0.4, wall=None, ridge="x", t=0.16, rim=WHITE):
        """A pitched roof with thickness; its ends are walls."""
        m = s.m
        if ridge == "z":
            with m.at(ry=math.pi / 2):
                return s.gable(d, w, y, h, tone, over, wall, "x", t, rim)
        if s.q == 2:
            t = 0.0  # (no edges far off: the roof lies on its wall, or a slit shows between them)
        L, D = w / 2 + over, d / 2 + over
        k = D / (d / 2)
        lo = y - h * (k - 1)
        for z in (1, -1):
            a, b = np.array([-L, lo, z * D]), np.array([L, lo, z * D])
            c, e = np.array([L, y + h, 0]), np.array([-L, y + h, 0])
            nrm = np.array([0, d / 2, z * h]) / math.hypot(d / 2, h)
            up = nrm * t
            pts = [a, b, c, e] if z > 0 else [b, a, e, c]
            m.quad(*[p + up for p in pts], tone, cut=4 if s.q == 0 else 1)
            if s.q < 2:
                m.quad(*[p for p in pts[::-1]], rim)
                m.quad(pts[0], pts[1], pts[1] + up, pts[0] + up, rim)
                for (p, q_) in ((pts[1], pts[2]), (pts[3], pts[0])):
                    m.quad(p, q_, q_ + up, p + up, rim)
        if s.q < 2:
            if t > 0.18:  # (a thick roof leaves a wider gap along its top)
                m.rod([(-L - 0.01, y + h + t * 0.62, 0), (L + 0.01, y + h + t * 0.62, 0)], t * 0.74, tone, seg=8 if s.q == 0 else 6)
            else:
                m.rod([(-L, y + h + t * 0.9, 0), (L, y + h + t * 0.9, 0)], 0.13, tone, seg=6)
        if wall is not None:
            for x in (-1, 1):
                P = np.array([[x * w / 2, y, d / 2], [x * w / 2, y + h, 0], [x * w / 2, y, -d / 2]], float)
                m.add(P, np.tile([x, 0, 0], (3, 1)), P[:, [2, 1]] * PX, np.array([[0, 1, 2]] if x < 0 else [[0, 2, 1]]), wall)

    def hip(s, w, d, y, h, tone=TILE, over=0.4, flat=0.0):
        """A roof that slopes on all four sides (flat: how much of the top is level, for a mansard)."""
        m = s.m
        a, b = w / 2 + over, d / 2 + over
        i = min(w, d) / 2 * (1 - flat)
        c, e = w / 2 - i, d / 2 - i
        lo = np.array([[-a, y, b], [a, y, b], [a, y, -b], [-a, y, -b]], float)
        hi = np.array([[-c, y + h, e], [c, y + h, e], [c, y + h, -e], [-c, y + h, -e]], float)
        for k in range(4):
            j = (k + 1) % 4
            q = [lo[k], lo[j], hi[j], hi[k]]
            if np.linalg.norm(hi[j] - hi[k]) < 1e-3:
                n = np.cross(lo[j] - lo[k], hi[k] - lo[k])
                n /= np.linalg.norm(n)
                P = np.array([lo[k], lo[j], hi[k]])
                u = (lo[j] - lo[k]) / np.linalg.norm(lo[j] - lo[k])
                v = np.cross(n, u)
                m.add(P, np.tile(n, (3, 1)), np.stack([(P - lo[k]) @ u, (P - lo[k]) @ v], 1) * PX, np.array([[0, 1, 2]]), tone)
            else:
                m.quad(*q, tone, cut=3 if s.q == 0 else 1)
        if flat:
            m.quad(*hi, GRAVEL)
        if s.q < 2:
            m.cbox(0, y - 0.18, 0, a * 2, 0.18, b * 2, WHITE, b=0.03, n=1 if s.q == 0 else 0)

    def chimney(s, x, z, y, h, tone=PBRICK):
        n = 1 if s.q == 0 else 0
        s.m.cbox(x, y, z, 0.8, h, 0.8, tone, b=0.04, n=n)
        if s.q < 2:
            s.m.cbox(x, y + h, z, 0.98, 0.18, 0.98, STONE, b=0.03, n=n)
            for k in (-0.2, 0.2):
                s.m.cyl(x + k, y + h + 0.18, z, 0.13, 0.4, TILE, seg=8 if s.q == 0 else 5, n=1)

    # ---------- Fronts ----------

    def door(s, x, y, w=1.3, h=2.5, tone=DARK, light=True, steps=1, hood=None):
        m = s.m
        if s.q == 2:
            m.box(x - w / 2, y, 0, w, h, 0.06, tone, n=0, skip="z")
            return
        n = 1 if s.q == 0 else 0
        m.box(x - w / 2 - 0.16, y, 0, w + 0.32, h + 0.2, 0.1, WHITE, b=0.03, n=n, skip="z")
        m.box(x - w / 2, y, 0.02, w, h, 0.12, tone, b=0.03, n=n, skip="z")
        if s.q == 0:
            for a in (0, 1):
                for b in (0, 1):
                    m.box(x - w / 2 + 0.14 + a * (w / 2 - 0.05), y + 0.25 + b * h * 0.46, 0.1, w / 2 - 0.23, h * 0.36, 0.06, tone, b=0.025, n=1, skip="z")
            m.ball(x + w * 0.36, y + h * 0.45, 0.2, 0.055, BRASS, seg=8, rings=6)
        for i in range(steps):
            m.box(x - w / 2 - 0.4, 0, 0, w + 0.8, (steps - i) * y / max(steps, 1) if y > 0.05 else 0.12, 0.45 + i * 0.35, STONE, b=0.04, n=n, skip="z")
        if light and s.q == 0:
            m.ball(x + w / 2 + 0.42, y + h * 0.85, 0.16, 0.12, LAMP, seg=8, rings=6)
        if hood is not None:
            m.box(x - w / 2 - 0.45, y + h + 0.3, 0, w + 0.9, 0.14, 0.95, hood, b=0.04, n=n)

    def shopfront(s, W, y1, tone, awning=None, sign=0x23415f, door_x=0.0, name=True):
        """A ground floor of glass between painted posts, with its board and awning."""
        m, n = s.m, 1 if s.q == 0 else 0
        h = y1 - 0.75
        if s.q == 2:
            s.cells(W - 0.2, 0.3, 1, h - 0.3, 3, tone.but(r=0.1), kind="shop", z=0.02)
        else:
            m.box(-W / 2, 0, 0, W, 0.5, 0.16, tone, b=0.03, n=n, skip="z")
            k = 3
            for i in range(k + 1):
                x = -W / 2 + 0.16 + i * (W - 0.32) / k
                m.box(x - 0.13, 0, 0, 0.26, h, 0.22, tone, b=0.035, n=n, skip="z")
            for i in range(k):
                x = -W / 2 + 0.16 + (i + 0.5) * (W - 0.32) / k
                w = (W - 0.32) / k - 0.26
                r = int(s.rng.integers(0, 30)) + 0.004
                P = np.array([[x - w / 2, 0.3, 0.05], [x + w / 2, 0.3, 0.05], [x + w / 2, h, 0.05], [x - w / 2, h, 0.05]], float)
                m.add(P, np.tile([0, 0, 1.0], (4, 1)), np.array([[r, 3.004], [r + 0.992, 3.004], [r + 0.992, 3.996], [r, 3.996]], float), np.array([[0, 1, 2], [0, 2, 3]]), Tone(0xffffff, "shop", 0.1))
                if s.q == 0:
                    m.box(x - w / 2, h * 0.76, 0.05, w, 0.07, 0.07, tone, b=0.015, n=0, skip="z")
            x = -W / 2 + 0.16 + 1.5 * (W - 0.32) / k
            m.box(x - 0.62, 0, 0.06, 1.24, h * 0.74, 0.1, tone, b=0.03, n=n, skip="z")
            m.quad((x - 0.42, 0.7, 0.17), (x + 0.42, 0.7, 0.17), (x + 0.42, h * 0.68, 0.17), (x - 0.42, h * 0.68, 0.17), Tone(0x9fb6bf, "clean", 0.12))
        m.box(-W / 2, h, 0, W, 0.75, 0.24, Tone(sign, "clean", 0.45), b=0.04, n=n, skip="z")
        if s.q == 0 and name:  # letters stand for a name: small gold bars
            k = 5 + int(s.rng.integers(0, 4))
            for i in range(k):
                m.box((i - k / 2) * 0.34 + 0.05, h + 0.24, 0.23, 0.22, 0.28, 0.05, Tone(0xffe9b8, "clean", 0.4, g=0.35), b=0.02, n=1, skip="z")
        if awning is not None:
            s.awning(W - 0.3, h - 0.02, 1.35, awning)

    def awning(s, W, y, out, colour, drop=0.75, x=0.0, z=0.12):
        """Striped cloth on a slope, scalloped along its edge."""
        m = s.m
        n = max(4, int(W / 0.62)) if s.q < 2 else 1
        cols = [Tone(colour, "canvas", 0.8), Tone(0xf7efdf, "canvas", 0.8)]
        for i in range(n):
            a, b = x - W / 2 + i * W / n, x - W / 2 + (i + 1) * W / n
            t = cols[i % 2]
            m.quad((a, y - drop, z + out), (b, y - drop, z + out), (b, y, z), (a, y, z), t)
            if s.q == 2:
                continue
            m.quad((a, y - 0.03, z), (b, y - 0.03, z), (b, y - drop - 0.03, z + out), (a, y - drop - 0.03, z + out), t.but(c=[0x9c9484, colour][1 - i % 2]))
            if s.q == 0:
                k = 5
                q = np.linspace(0, math.pi, k)
                P = np.array([[a, y - drop, z + out], [b, y - drop, z + out]] + [[(a + b) / 2 + math.cos(v) * (b - a) / 2, y - drop - 0.12 - math.sin(v) * 0.18, z + out] for v in q])
                F = [[0, 3 + j, 2 + j] for j in range(k - 1)] + [[0, 2, 1]]
                for sg in (1, -1):
                    f = np.array(F) if sg < 0 else np.array(F)[:, ::-1]
                    nn = np.tile([0, 0, float(sg)], (len(P), 1))
                    e = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])[:, 2] * sg
                    f[e < 0] = f[e < 0][:, ::-1]
                    m.add(P, nn, P[:, :2] * PX, f, t)
            else:
                m.quad((a, y - drop - 0.22, z + out), (b, y - drop - 0.22, z + out), (b, y - drop, z + out), (a, y - drop, z + out), t)
        if s.q == 0:
            for q in (-W / 2 + 0.05, W / 2 - 0.05):
                m.rod([(x + q, y - drop, z + out - 0.04), (x + q, y - drop - 0.1, z)], 0.025, IRON, seg=5)

    def balcony(s, x, y, w, out=1.1, rail=IRON, slab=WHITE, solid=None, plants=True):
        """A floor that sticks out, with a railing; sometimes with plants or washing."""
        m = s.m
        if s.q == 2:
            m.box(x - w / 2, y - 0.1, 0, w, 0.95, out, solid or slab, n=0, skip="zY")
            return
        n = 1 if s.q == 0 else 0
        m.box(x - w / 2, y - 0.2, 0, w, 0.2, out, slab, b=0.04, n=n, skip="z")
        if solid is not None:
            m.box(x - w / 2, y, out - 0.12, w, 0.85, 0.12, solid, b=0.03, n=n)
            for q in (-w / 2, w / 2 - 0.12):
                m.box(x + q, y, 0, 0.12, 0.85, out - 0.12, solid, b=0.03, n=n, skip="z")
        elif s.q == 1:
            m.box(x - w / 2, y + 0.8, out - 0.08, w, 0.06, 0.06, rail, n=0)
            for i in range(5):
                m.box(x - w / 2 + 0.05 + i * (w - 0.16) / 4, y, out - 0.08, 0.05, 0.8, 0.05, rail, n=0, skip="yY")
        else:
            for yy in (0.1, 0.86):
                m.box(x - w / 2, y + yy, out - 0.08, w, 0.06, 0.06, rail, n=0)
                for q in (-w / 2, w / 2 - 0.06):
                    m.box(x + q, y + yy, 0, 0.06, 0.06, out, rail, n=0, skip="z")
            k = int(w / 0.24)
            for i in range(k + 1):
                m.box(x - w / 2 + 0.01 + i * (w - 0.06) / k, y + 0.1, out - 0.07, 0.035, 0.78, 0.035, rail, n=0, skip="yY")
        if s.q == 0 and plants:
            v = s.rng.random()
            if v < 0.45:
                m.box(x - w * 0.34, y + 0.02, out - 0.42, w * 0.5, 0.26, 0.28, TILE, b=0.03)
                for i in range(4):
                    m.ball(x - w * 0.28 + i * w * 0.125, y + 0.42, out - 0.28, 0.2, LEAFY.but(c=[0x4f8a35, 0x6aae3c, 0xd9486a, 0x4f8a35][i]), seg=7, rings=5)
            elif v < 0.7:  # washing on a line
                m.rod([(x - w / 2 + 0.1, y + 1.5, out - 0.3), (x + w / 2 - 0.1, y + 1.5, out - 0.3)], 0.015, WHITE, seg=4)
                for i in range(4):
                    c = [0xf3efe6, 0x3f7fd0, 0xe8b93a, 0xd9486a][i]
                    a = x - w * 0.36 + i * w * 0.2
                    m.box(a, y + 0.85, out - 0.31, w * 0.15, 0.65, 0.025, Tone(c, "canvas", 0.85), n=0)

    # ---------- Ground floors of offices and towers ----------

    def pane(s, x, y, w, h, z, layer="room"):
        r = int(s.rng.integers(0, 30)) + 0.004
        P = np.array([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], float)
        s.m.add(P, np.tile([0, 0, 1.0], (4, 1)), np.array([[r, 3.004], [r + 0.992, 3.004], [r + 0.992, 3.996], [r, 3.996]]), np.array([[0, 1, 2], [0, 2, 3]]), Tone(0xffffff, layer, 0.1))

    def arcade(s, W, y0, y1, n, tone, door=False):
        """Tall openings with round tops between stone piers."""
        m, q = s.m, s.q
        cw = W / n
        h = y1 - y0 - 0.5
        holes = []
        for i in range(n):
            x, r = -W / 2 + (i + 0.5) * cw, cw * 0.34
            k = 8 if q == 0 else 4
            a = [(x + math.cos(v) * r, y0 + h - r + math.sin(v) * r) for v in np.linspace(0, math.pi, k + 1)]
            holes.append([(x - r, y0 + 0.02), (x + r, y0 + 0.02), *a])
        m.slab(rect(-W / 2, y0, W / 2, y1), -0.3, 0.3, tone, holes=holes, b=0.03, r=0.0, n=1, bn=1, back=False)
        for i in range(n):
            x = -W / 2 + (i + 0.5) * cw
            s.pane(x, y0, cw * 0.7, h, -0.26, "shop")
            mid = door and i == n // 2
            if mid:
                s.box(x - cw * 0.3, y0, -0.24, cw * 0.6, 2.7, 0.12, WOOD, b=0.03, n=1 if q == 0 else 0, skip="z")
                s.box(x - cw * 0.5, 0, 0, cw, y0, 0.9, STONE, b=0.04, n=1 if q == 0 else 0, skip="z")
            if q == 0:
                s.box(x - 0.04, y0, -0.24, 0.08, h - 0.05, 0.08, DARK, n=0, skip="z")
                s.box(x - cw * 0.33, y0 + h * 0.62, -0.24, cw * 0.66, 0.08, 0.08, DARK, n=0, skip="z")
                s.box(x - 0.16, y0 + h - 0.12, -0.02, 0.32, 0.5, 0.14, STONE, b=0.03, skip="z")

    def lobby(s, w, d, h):
        """A tall glass hall set back behind columns."""
        m, q = s.m, s.q
        n = 1 if q == 0 else 0
        m.cbox(0, 0, 0, w + 0.6, 0.3, d + 0.6, STONE, b=0.05, n=n)
        for side in "fbrl":
            at, W = s.face(side, w - 2.2, d - 2.2)
            with at:
                s.cells(W, 0.3, 1, h - 0.3, 4, Tone(0xffffff, "shop", 0.1), kind="shop")
                if q == 0:
                    for i in range(5):
                        m.box(-W / 2 + i * W / 4 - 0.05, 0.3, 0, 0.1, h - 0.3, 0.12, DARK, n=0, skip="z")
        m.cbox(0, h - 0.5, 0, w + 0.1, 0.5, d + 0.1, WHITE, b=0.05, n=n)
        if q < 2:
            for a in (-1, 1):
                for i in range(4):
                    v = (i / 3 - 0.5) * (w - 0.9)
                    for x, z in ((v, a * (d / 2 - 0.45)),) + (((a * (w / 2 - 0.45), v),) if 0 < i < 3 else ()):
                        m.cyl(x, 0.3, z, 0.36, h - 0.8, STONE, seg=16 if q == 0 else 6, n=1)
            m.box(-1.9, 3.1, d / 2 - 1.2, 3.8, 0.16, 2.4, DARK, b=0.03, n=n)

    def wall_side(s, w, d, h, door=True):
        """The sides and back of a shop's ground floor: plain wall, a yard door, a vent, a pipe."""
        for side in "brl":
            at, W = s.face(side, w, d)
            with at:
                s.m.quad((-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, h, 0), (-W / 2, h, 0), PBRICK, cut=3 if s.q == 0 else 1)
                if s.q < 2 and side == "b":
                    s.door(-W * 0.2, 0.05, 1.1, 2.3, tone=Tone(0x5a4632, "planks", 0.7), light=True, steps=1)
                    s.m.box(W * 0.1, 1.2, 0, 1.5, 1.2, 0.08, WHITE, n=0, skip="z")
                    s.pane(W * 0.1 + 0.75, 1.3, 1.3, 1.0, 0.09)
                if s.q == 0 and side == "r":
                    s.m.rod([(W * 0.42, 0, 0.1), (W * 0.42, h, 0.1)], 0.07, IRON, seg=6)
                    s.m.box(-W * 0.3, 2.4, 0, 0.7, 0.5, 0.1, STEEL, b=0.02, n=1, skip="z")

    def lay(s, w, d, h):
        s.size = [round(v, 2) for v in (w, d, h)]
