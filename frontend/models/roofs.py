"""
Phase 41: what the sixteen newer places share. Roofs of thatch and of swept tiles, round houses, and towers of any
outline (loft: a ring for every floor, so they may turn, swell or lean). Three sizes each, as everywhere (arch.py).
"""
import math

import numpy as np

from depth import *  # noqa: F401,F403
from depth import DARKWOOD, STICKW, TAU, Tone, n_, seg

THATCH = Tone(0xdfbd7c, "weave", 0.95)
OLDTHATCH = Tone(0xbd9c66, "weave", 0.95)
CURTAIN = Tone(0xffffff, "curtain", 1.0)
SMOOTH = Tone(0xffffff, "stone", 1.0)


def _dimmed(t, k=0.55):
    return t.but(c=sum(int(((t.c >> q) & 255) * k) << q for q in (16, 8, 0)))


def _side(a, b, c, y, h, pw, lift, long):
    """One slope: a, b half the eaves' size, c half the ridge. long: the slope over the long side, else the end."""
    def f(u, v):
        U = 2 * u - 1
        if long:
            half, out = a + (c - a) * v, b * (1 - v)
        else:
            half, out = b * (1 - v), c + (a - c) * (1 - v)
        return np.stack([U * half, y + h * v ** pw + lift * np.abs(U) ** 3 * (1 - v) ** 2, out], -1)
    return f


def roof(s, w, d, y, h, tone, over=0.8, ridge=0.5, lift=0.0, pw=1.0, rows=0.0, under=DARKWOOD, t=0.2, cap=None, x=0.0, z=0.0, sides="fbrl", ry=0.0):
    """A roof over a house w by d from y up: `ridge` is how much of the length its top runs (1: gable ends stay open),
    `pw` over 1 sweeps it (flat eaves, steep top), `lift` turns its corners up. rows: tiles in rows this far apart."""
    with s.at(x, 0, z, ry=ry):
        a, b, c = w / 2 + over, d / 2 + over, max(0.02, ridge * (w / 2 + (over if ridge >= 1 else 0)))
        if ridge >= 1:
            c = a
        nv = (6, 3, 2)[s.q] if pw != 1 else (2, 1, 1)[s.q]
        for side in sides:
            if ridge >= 1 and side in "rl":
                continue
            long = side in "fb"
            f = _side(a, b, c, y, h, pw, lift, long)
            nu = ((8, 4, 2) if lift else (4, 1, 1))[s.q]
            with s.at(0, 0, 0, ry={"f": 0, "b": math.pi, "r": math.pi / 2, "l": -math.pi / 2}[side]):
                g = lambda u, v, f=f: f(u, v * 0.999)
                s.sheet(g, nu, nv, tone)
                if s.q < 2:
                    low = lambda u, v, f=f: f(1 - u, v * 0.96) - np.stack([0 * u, 0 * u + t, 0 * u], -1)
                    s.sheet(low, nu, nv, under)  # (as finely as the top, or a swept roof's underside comes through it)
                    s.sheet(lambda u, v, f=f: f(u, 0 * v) - np.stack([0 * u, t * (1 - v), 0 * u], -1), nu, 1, cap or under)
                    if ridge >= 1:  # (the cut ends of the slope, over the gables)
                        for e in (0, 1):
                            s.sheet(lambda u, v, f=f, e=e: f(0 * u + e, (u if e == 0 else 1 - u) * 0.98) - np.stack([0 * u, t * (v if e == 0 else v) , 0 * u], -1), nv, 1, cap or under)
                if rows and s.q == 0:
                    half = a if long else b
                    n = int(2 * half / rows)
                    for i in range(1, n):
                        X = -half + i * 2 * half / n
                        # (Straight up the slope, until it meets the corner's edge.)
                        top = 1.0 if long and abs(X) <= c else (a - abs(X)) / max(1e-6, a - c) if long else 1 - abs(X) / b
                        if top < 0.06:
                            continue
                        vv = np.linspace(0, top, max(2, int(5 * top) + 1))
                        uu = (X / np.maximum(1e-6, (a + (c - a) * vv) if long else b * (1 - vv)) + 1) / 2
                        s.rod(f(np.clip(uu, 0, 1), vv) + (0, 0.02, 0), 0.055, tone, seg=4, caps=False)
        if s.q < 2:
            r = 0.13 if rows or lift else 0.16
            hip = cap or tone
            if c > 0.05:
                s.rod([(-c - 0.1, y + h + 0.04, 0), (c + 0.1, y + h + 0.04, 0)], r * 1.25, hip, seg=6 if s.q == 0 else 4)
            if ridge < 1 and (rows or lift):
                vv = np.linspace(0, 1, 7 if s.q == 0 else 4)
                for sx in (-1, 1):
                    for sz in (-1, 1):
                        p = np.stack([sx * (a + (c - a) * vv), y + h * vv ** pw + lift * (1 - vv) ** 2 + 0.05, sz * b * (1 - vv)], -1)
                        s.rod(p, r, hip, seg=6 if s.q == 0 else 4)


def fringe(s, fn, L, tone, drop=0.3, step=0.2):
    """The ragged lower edge of a course of thatch: fn(u) gives the edge's points, L its length."""
    if s.q:
        return
    n = max(3, int(L / step))
    u = np.linspace(0, 1, n + 1)
    p = fn(u)
    k = drop * (0.55 + 0.75 * s.rng.random(n))
    for i in range(n):
        a, b = p[i], p[i + 1]
        m = (a + b) / 2 - (0, k[i], 0)
        q = np.array([a, m, b])
        nn = np.cross(m - a, b - a)
        nn /= max(1e-9, np.linalg.norm(nn))
        s.add(q, np.tile(nn, (3, 1)), q[:, :2] * 0.5, np.array([[0, 1, 2]]), tone)
        s.add(q, np.tile(-nn, (3, 1)), q[:, :2] * 0.5, np.array([[0, 2, 1]]), tone)


def thatch(s, w, d, y, h, over=0.9, ridge=0.5, pw=0.9, lift=0.0, tone=THATCH, courses=4, x=0.0, z=0.0, ry=0.0, comb=True, under=None):
    """A thick roof of leaves or straw, in courses, each with its ragged edge over the one below."""
    with s.at(x, 0, z, ry=ry):
        a, b = w / 2 + over, d / 2 + over
        c = a if ridge >= 1 else max(0.02, ridge * w / 2)
        n = (courses, 2, 1)[s.q]
        dark = under or _dimmed(tone, 0.5)
        for side in "fbrl":
            if ridge >= 1 and side in "rl":
                continue
            long = side in "fb"
            f = _side(a, b, c, y, h, pw, lift, long)
            L = 2 * (a if long else b)
            with s.at(0, 0, 0, ry={"f": 0, "b": math.pi, "r": math.pi / 2, "l": -math.pi / 2}[side]):
                for i in range(n):
                    v0, v1 = i / n, (i + 1) / n
                    thick = 0.17 if s.q < 2 else 0.0
                    # (Each course stands off the slope at its foot and lies flat at its top.)
                    g = lambda u, v, f=f, v0=v0, v1=v1: f(u, (v0 + (v1 - v0) * v) * 0.999) + np.stack([0 * u, thick * (1 - v), thick * 0.6 * (1 - v)], -1)
                    t = tone if i % 2 == 0 else tone.but(c=_mix(tone.c, 0x6e5a38, 0.12))
                    s.sheet(g, (6, 3, 2)[s.q], (2, 1, 2)[s.q], t)
                    if i and s.q < 2:  # (what you see looking up under the lip of a course)
                        s.sheet(lambda u, v, f=f, v0=v0: f(u, 0 * v + v0) + np.stack([0 * u, thick * v, thick * 0.6 * v], -1), (6, 3, 2)[s.q], 1, _dimmed(t, 0.7))
                    if i or s.q:
                        fringe(s, lambda u, g=g: g(u, 0 * u), L * (1 - v0 * 0.7), t, 0.2)
                    else:
                        fringe(s, lambda u, g=g: g(u, 0 * u), L, t, 0.42)
                if s.q < 2:
                    s.sheet(lambda u, v, f=f: f(1 - u, v * 0.95) - np.stack([0 * u, 0 * u + 0.12, 0 * u], -1), 2 if lift == 0 else 6, 2, dark)
                    s.sheet(lambda u, v, f=f: f(u, 0 * v) + np.stack([0 * u, 0.17 - 0.29 * (1 - v), 0 * u + 0.1], -1), 2 if lift == 0 else 6, 1, dark)
        if ridge < 1:  # a roll of straw down each corner: the courses of two sides never quite meet
            vv = np.linspace(0, 1, (6, 4, 3)[s.q])
            for sx in (-1, 1):
                for sz in (-1, 1):
                    p = np.stack([sx * (a + (c - a) * vv), y + h * vv ** pw + lift * (1 - vv) ** 2 + 0.06, sz * b * (1 - vv)], -1)
                    s.rod(p, 0.2, tone.but(c=_mix(tone.c, 0x6e5a38, 0.08)), seg=(7, 5, 3)[s.q])
        if comb and s.q < 2:
            r = max(c, 0.25)
            s.rod([(-r - 0.15, y + h + 0.06, 0), (r + 0.15, y + h + 0.06, 0)], 0.24, _dimmed(tone, 0.8), seg=7 if s.q == 0 else 4)
            for i in range(int(2 * r / 0.7) if s.q == 0 else 0):  # poles crossed over the ridge
                q = -r + 0.35 + i * 0.7
                for sg in (-1, 1):
                    s.rod([(q, y + h + 0.42, -0.22 * sg), (q + 0.05, y + h - 0.32, 0.55 * sg)], 0.04, STICKW, seg=4)


def _mix(a, b, k):
    return sum(int(((a >> q) & 255) * (1 - k) + ((b >> q) & 255) * k) << q for q in (16, 8, 0))


def cone(s, r, y, h, tone=THATCH, courses=5, pw=0.85, x=0.0, z=0.0, tip=True, segs=None):
    """A round roof of thatch, r its eaves, in courses."""
    k = segs or (24, 12, 8)[s.q]
    n = (courses, 2, 1)[s.q]
    with s.at(x, 0, z):
        R = lambda v: r * (1 - v) + 0.05
        Y = lambda v: y + h * v ** pw
        for i in range(n):
            v0, v1 = i / n, (i + 1) / n
            vv = np.linspace(v0, v1, 3 if s.q < 2 else 4)
            up = 0.16 * (1 - (vv - v0) / (v1 - v0)) if s.q < 2 else 0 * vv
            t = tone if i % 2 == 0 else tone.but(c=_mix(tone.c, 0x6e5a38, 0.12))
            s.lathe(None, t, smooth=np.stack([R(vv) + up * 0.6, Y(vv) + up], 1), seg=k)
            e = lambda u, v0=v0: np.stack([np.sin(u * TAU) * (R(v0) + 0.1), 0 * u + Y(v0) + 0.16, np.cos(u * TAU) * (R(v0) + 0.1)], -1)
            fringe(s, e, TAU * R(v0), t, 0.42 if i == 0 else 0.2)
        if s.q < 2:
            s.lathe([(r * 0.12, Y(0.86)), (r + 0.02, y - 0.12), (r + 0.17, y + 0.17)][::-1], _dimmed(tone, 0.5), r=0.0, n=0, seg=k, lining=True)
            if tip:
                s.cyl(0, y + h - 0.12, 0, 0.26, 0.5, _dimmed(tone, 0.8), top=0.1, seg=7 if s.q == 0 else 5, n=1)


def drum(s, r, y0, y1, tone, ops=(), k=None, deep=0.3, trim=None, x=0.0, z=0.0):
    """A round wall. ops: (angle, a dict from win/door/shop), each cut into one flat piece of it."""
    if ops and isinstance(ops[0], dict):  # (openings with x measured round the wall from its front)
        most = max(o["w"] for o in ops) + 0.24
        k = k or max(6, min((16, 12, 8)[s.q], int(TAU * r / most)))
        ops = [(o["x"] / r, {**o, "x": 0}) for o in ops]
    k = k or (16, 12, 8)[s.q]
    if ops:  # (a window wider than its piece of wall lies in the next one too, and the two flicker)
        k = min(k, max(5, int(TAU * r / (max(o["w"] for _, o in ops) + 0.2))))
    p, W = r * math.cos(math.pi / k), 2 * r * math.tan(math.pi / k) * math.cos(math.pi / k)
    for i in range(k):
        a = i / k * TAU
        mine = [o for at, o in ops if round(at / TAU * k) % k == i]
        with s.at(x + math.sin(a) * p, 0, z + math.cos(a) * p, ry=a):
            wall(s, W + 0.02, y0, y1, mine, tone, deep, trim=trim or LIME, soft=False)
    return k


def stilts(s, pts, y0, y1, r=0.13, tone=STICKW):
    for x, z in pts:
        s.rod([(x, y0, z), (x, y1, z)], r, tone, seg=(7, 4, 3)[s.q], caps=False)


def deck(s, x0, z0, x1, z1, y, tone, t=0.16):
    """A floor of boards, with gaps between them close up."""
    if s.q:
        s.box(x0, y - t, z0, x1 - x0, t, z1 - z0, tone, n=0)
        return
    n = max(1, int(round((z1 - z0) / 0.34)))
    k = (z1 - z0) / n
    for i in range(n):
        s.box(x0 + 0.03 * ((i * 7) % 3), y - t * 0.45, z0 + i * k, x1 - x0 - 0.03 * ((i * 5) % 3), t * 0.45, k - 0.035, tone, n=0)
    for x in np.arange(x0 + 0.3, x1, 1.6):
        s.box(x - 0.07, y - t - 0.06, z0 + 0.05, 0.14, t * 0.55 + 0.06, z1 - z0 - 0.1, DARKWOOD, n=0)


# ---------- Towers of any outline ----------

def ring(k, r, squash=1.0, turn=0.0, soft=2.0):
    """k points round a middle, r out; soft over 2 squares it off."""
    a = np.arange(k) / k * TAU + turn
    c, q = np.sin(a - turn), np.cos(a - turn)
    m = (np.abs(c) ** soft + np.abs(q) ** soft) ** (-1 / soft)
    x, z = r * m * c, r * m * q * squash
    ct, st = math.cos(turn), math.sin(turn)
    return np.stack([x * ct + z * st, z * ct - x * st], 1)


def _facing(at):
    """The same rings, turned to run the way that puts their skin on the outside."""
    p = np.asarray(at(0), float)
    q = np.roll(p, -1, 0)
    return at if (p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum() <= 0 else lambda j: np.asarray(at(j))[::-1]


def loft(s, at, y0, n, fh, tone=CURTAIN, bays=1, step=None, kind=None, r0=None):
    """A skin round rings: at(j) is the ring of floor j (0 to n). Windows are drawn by the shader, one storey to a floor."""
    step = step or (1, 1, 3)[s.q]
    js = list(range(0, n, step)) + [n]
    at = _facing(at)
    r0 = int(s.rng.integers(0, 8)) if r0 is None else r0
    k = len(at(0))
    P, N, U, F = [], [], [], []
    for a, b in zip(js, js[1:]):
        A, B = at(a), at(b)
        for i in range(k):
            j = (i + 1) % k
            q = np.array([[A[i][0], y0 + a * fh, A[i][1]], [A[j][0], y0 + a * fh, A[j][1]], [B[j][0], y0 + b * fh, B[j][1]], [B[i][0], y0 + b * fh, B[i][1]]])
            nn = np.cross(q[1] - q[0], q[3] - q[0])
            L = np.linalg.norm(nn)
            if L < 1e-6:
                continue
            m = len(P) * 4
            P.append(q)
            N.append(np.tile(nn / L, (4, 1)))
            U.append(np.array([[r0 + i * bays, a], [r0 + (i + 1) * bays, a], [r0 + (i + 1) * bays, b], [r0 + i * bays, b]], float))
            F.append(np.array([[m, m + 1, m + 2], [m, m + 2, m + 3]]))
    s.add(np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(F), tone.but(layer=kind) if kind else tone)


def plate(s, pts, y, h, tone, out=0.0, under=True):
    """A floor of any outline, h thick, standing `out` beyond it."""
    p = np.asarray(_facing(lambda _: pts)(0), float)
    if out:
        c = p.mean(0)
        L = np.linalg.norm(p - c, axis=1, keepdims=True)
        p = c + (p - c) * (L + out) / np.maximum(L, 1e-6)
    k = len(p)
    q = np.roll(p, -1, 0)
    for i in range(k):
        if np.linalg.norm(q[i] - p[i]) > 1e-6:
            s.quad((p[i][0], y, p[i][1]), (q[i][0], y, q[i][1]), (q[i][0], y + h, q[i][1]), (p[i][0], y + h, p[i][1]), tone)
    for yy, up in ((y + h, True), (y, False)) if under else ((y + h, True),):
        P = np.concatenate([[[*p.mean(0)]], p])
        V = np.stack([P[:, 0], np.full(k + 1, yy), P[:, 1]], 1)
        F = np.array([[0, 1 + i, 1 + (i + 1) % k] for i in range(k)])
        s.add(V, np.tile([0, 1.0 if up else -1.0, 0], (k + 1, 1)), P * 0.5, F if up else F[:, ::-1], tone)


def ribs(s, at, y0, n, fh, idx, tone, r=0.22, out=0.12, top=0.0, step=None):
    """Lines that climb the corners `idx` of a loft."""
    js = list(range(0, n, step or (2, 3, 6)[s.q])) + [n]
    for i in idx:
        p = []
        for j in js:
            v = np.asarray(at(j)[i], float)
            L = max(1e-6, np.linalg.norm(v))
            p.append((v[0] * (1 + out / L), y0 + j * fh, v[1] * (1 + out / L)))
        if top:
            d = np.array(p[-1]) - np.array(p[-2])
            p.append(tuple(np.array(p[-1]) + d / max(1e-6, d[1]) * top))
        s.rod(p, r, tone, seg=(6, 4, 3)[s.q])


def foot(s, w, h, tone, piers=4, d=None, base=0.6):
    """A tower's tall ground floor: open arches all round, on a step."""
    d = d or w
    s.box(-w / 2 - 0.6, 0, -d / 2 - 0.6, w + 1.2, base, d + 1.2, tone, b=0.05, n=n_(s), skip="y")
    for side in "fbrl":
        at, W = s.face(side, w, d)
        with at:
            s.arcade(W, base, h, max(2, int(round(piers * W / w))), tone, door=side == "f")


def green_edge(s, pts, y, r=0.7, colours=(0x4f8a35, 0x7aa04a, 0x3f7a3a), tone=None):
    """Bushes along a terrace."""
    from arch import LEAFY
    for i, (x, z) in enumerate(pts):
        if s.q == 2 and i % 2:
            continue
        s.ball(x, y + r * 0.55, z, r * (0.85 + 0.3 * ((i * 7) % 3) / 2), (tone or LEAFY).but(c=colours[i % len(colours)]), seg=(8, 6, 5)[s.q], rings=(5, 4, 3)[s.q], sy=0.8)


def saddle(s, w, d, y, h, rise=1.0, jut=1.2, over=0.8, tone=THATCH, courses=4, pw=1.15, gable=None, x=0.0, z=0.0, ry=0.0, eave_rise=0.25, inset=0.3):
    """A roof like an upturned boat: its ridge runs front to back, climbs to both ends and leans out over them.
    gable: what closes its ends (a tone), standing back under the overhang."""
    with s.at(x, 0, z, ry=ry):
        a, b = w / 2 + over, d / 2 + over * 0.6
        n = (courses, 2, 1)[s.q]
        nu = (10, 5, 3)[s.q]
        dark = _dimmed(tone, 0.5)

        def f(u, v, sg):
            t = 2 * u - 1
            half = b + jut * v ** 1.5
            return np.stack([sg * a * (1 - v), y + h * v ** pw + rise * (eave_rise + (1 - eave_rise) * v) * t ** 2, -sg * t * half], -1)
        for sg in (-1, 1):
            for i in range(n):
                v0, v1 = i / n, (i + 1) / n
                th = 0.16 if s.q < 2 else 0.0
                g = lambda u, v, v0=v0, v1=v1, sg=sg: f(u, (v0 + (v1 - v0) * v) * 0.999, sg) + np.stack([sg * th * 0.5 * (1 - v), th * (1 - v), 0 * u], -1)
                t = tone if i % 2 == 0 else tone.but(c=_mix(tone.c, 0x6e5a38, 0.12))
                s.sheet(g, nu, (2, 1, 2)[s.q], t)
                if s.q < 2:  # (what you see looking up under the lip of a course)
                    s.sheet(lambda u, v, v0=v0, sg=sg, i=i: f(u, 0 * v + v0 * 0.999, sg) + np.stack([sg * th * 0.5 * v, (th + 0.13 * (i == 0)) * v - 0.13 * (i == 0), 0 * u], -1), nu, 1, _dimmed(t, 0.7))
                if tone.layer == "weave":
                    fringe(s, lambda u, g=g: g(u, 0 * u), 2 * b, t, 0.36 if i == 0 else 0.18)
            if s.q < 2:
                s.sheet(lambda u, v, sg=sg: f(1 - u, v * 0.97, sg) - np.stack([0 * u, 0 * u + 0.13, 0 * u], -1), nu, 3, dark)
        if s.q < 2:
            u = np.linspace(0, 1, nu + 1)
            r = f(u, 0 * u + 0.999, 1)
            r[:, 0] = 0
            s.rod(r + (0, 0.05, 0), 0.2, _dimmed(tone, 0.8), seg=7 if s.q == 0 else 4)
            for e in (0.0, 1.0):  # boards along its two ends
                vv = np.linspace(0, 1, 6 if s.q == 0 else 3)
                for sg in (-1, 1):
                    s.rod(f(0 * vv + e, vv, sg) + (0, 0.02, 0), 0.12, STICKW, seg=5 if s.q == 0 else 3)
        if gable is not None:
            for e in (-1, 1):
                vv = np.linspace(0, 1, (6, 4, 3)[s.q])
                Y = lambda v: y + h * v ** pw + rise * (eave_rise + (1 - eave_rise) * v) * 0.8 - 0.1
                zz = e * (d / 2 - inset)
                for v0, v1 in zip(vv, vv[1:]):
                    A, B = (w / 2) * (1 - v0), (w / 2) * (1 - v1)
                    base = y - 0.3 if v0 == 0 else Y(v0)
                    q = [(-A, base, zz), (A, base, zz), (max(B, 0.02), Y(v1), zz), (-max(B, 0.02), Y(v1), zz)]
                    s.quad(*(q if e > 0 else [q[1], q[0], q[3], q[2]]), gable)
