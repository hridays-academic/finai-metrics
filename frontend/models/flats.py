"""
The village's flats, built again for phase 38: the same three houses in the same colours, but their windows now lie in the
wall with frames and sills, their balconies carry rails, awnings, plants and washing, and no two floors are alike.
"""
import math

from arch import STONE, WHITE, WOOD
from depth import *  # noqa: F401,F403

NAVY = Tone(0x24406e, "planks", 0.6)
GREEN = Tone(0x2f6b4c, "planks", 0.6)
WHITEW = Tone(0xf7f1e4, "planks", 0.6)
WHITEP = Tone(0xf4ecdd, "concrete", 0.85)


def far_sides(s, w, d, y0, y1, xs, zs, tone=PSTUCCO, trim=WHITEP):
    q = s.q
    s.q = max(1, q)
    f = lambda x: win(x, y0 + 0.8, 1.1, 1.5, tone=WHITEW)
    storey(s, w, d, y0, y1, tone, {"b": [f(x) for x in xs], "r": [f(z) for z in zs], "l": [f(z) for z in zs]}, sides="brl", trim=trim)
    s.q = q


def flatsA(s):
    """Five floors: shops below, paired balconies with awnings and washing, tanks on the roof."""
    w, d, n, fh, g = 15.4, 9.0, 5, 3.0, 3.6
    storey(s, w, d, 0, g, WHITEP, {"f": [shop(-5.0, 0.05, 3.6, 2.7, seed=301, roll=False, cloth=0xc8432f, out=1.3), door(0, 0.05, 1.7, 2.7, "round", tone=WOOD, band=True), shop(5.0, 0.05, 3.6, 2.7, seed=302, roll=False, cloth=0x2f6f9a, out=1.3)]}, sides="f", trim=STONE)
    far_sides(s, w, d, 0, g, (-5, -2, 2, 5), (-2.6, 1.8), WHITEP, STONE)
    for i in range(n - 1):
        y = g + i * fh
        q = s.q
        if i > 2:
            s.q = max(1, q)
        storey(s, w, d, y, y + fh, PSTUCCO, {"f": [win(-6.3, y + 0.8, 1.0, 1.5, tone=WHITEW), door(-4.0, y + 0.1, 1.6, 2.3, tone=WHITEW, plain=True), win(-1.1, y + 0.8, 1.0, 1.5, tone=WHITEW, shut=(172, 172) if i % 2 else None, shut_tone=GREEN), win(1.1, y + 0.8, 1.0, 1.5, tone=WHITEW, shut=None if i % 2 else (172, 150), shut_tone=GREEN), door(4.0, y + 0.1, 1.6, 2.3, tone=WHITEW, plain=True), win(6.3, y + 0.8, 1.0, 1.5, tone=WHITEW)]}, sides="f", trim=WHITEP, deep=0.34)
        far_sides(s, w, d, y, y + fh, (-5.6, -2, 2, 5.6), (-2.6, 1.8))
        with s.at(0, 0, d / 2):
            for k, x in enumerate((-4.4, 4.4)):
                s.balcony(x, y + 0.1, 3.6, 1.2, solid=WHITEP if (i + k) % 2 else None)
                if (i * 2 + k) % 3 == 0:
                    shade(s, x, y + 2.75, 3.0, 1.1, [0xe3a53a, 0xc8432f, 0x3f8f7a][(i + k) % 3], drop=0.45)
                elif s.q < 2 and (i + k) % 2 == 0:
                    washing(s, x - 1.5, x + 1.5, y + 2.35, 0.85, i * 2 + k, 0.1)
        s.q = q
    top = g + (n - 1) * fh
    course(s, w, d, g - 0.1, 0.22, 0.24, WHITEP)
    course(s, w, d, top - 0.16, 0.32, 0.3, WHITEP, teeth=0.6 if s.q == 0 else 0)
    with s.at(0, 0, d / 2):
        for x in (-2.35, 2.35):
            s.box(x - 0.16, g, 0, 0.32, top - g, 0.22, WHITEP, b=0.03, n=n_(s), skip="z")
        pipe(s, 7.45, 0, top)
    s.parapet(w, d, top + 0.14, 0.85, tone=PSTUCCO, cap=WHITE)
    s.clutter(w, d, top + 0.2, vents=2, plant=3)
    s.lay(w, d, top + 1.1)


def flatsB(s):
    """Six floors: a glazed stair that stands out up the middle, corner balconies that wrap, a pergola on the roof."""
    w, d, n, fh, g = 15.4, 9.0, 6, 2.95, 3.4
    storey(s, w, d, 0, g, STONE, {"f": [win(-5.6, 0.9, 1.9, 1.7, tone=NAVY), win(-2.9, 0.9, 1.5, 1.7, tone=NAVY), win(2.9, 0.9, 1.5, 1.7, tone=NAVY), win(5.6, 0.9, 1.9, 1.7, tone=NAVY)]}, sides="f", trim=WHITEP)
    far_sides(s, w, d, 0, g, (-5, -2, 2, 5), (-2.6, 1.8), STONE)
    for i in range(n - 1):
        y = g + i * fh
        q = s.q
        if i > 2:
            s.q = max(1, q)
        storey(s, w, d, y, y + fh, PSTUCCO, {"f": [door(-5.9, y + 0.1, 1.9, 2.25, tone=WHITEW, plain=True), win(-2.9, y + 0.75, 1.7, 1.5, tone=WHITEW), win(2.9, y + 0.75, 1.7, 1.5, tone=WHITEW), door(5.9, y + 0.1, 1.9, 2.25, tone=WHITEW, plain=True)]}, sides="f", trim=WHITEP, deep=0.34)
        far_sides(s, w, d, y, y + fh, (-5.6, -2, 2, 5.6), (-2.6, 1.8))
        with s.at(0, 0, d / 2):
            for k in (-1, 1):
                if (i + (k > 0)) % 2 == 0 or i % 3 == 2:
                    s.balcony(k * 5.9, y + 0.1, 3.4, 1.25, solid=WHITEP if i % 2 else None)
                    if (i + (k > 0)) % 3 == 0:
                        shade(s, k * 5.9, y + 2.7, 2.8, 1.1, [0x2f6f9a, 0xe3a53a][i % 2], drop=0.45)
                if s.q == 0 and i < 3:
                    berryless = 1.8
                    s.box(k * 2.9 - berryless / 2, y + 0.42, 0.06, berryless, 0.24, 0.26, WOOD, b=0.02, n=1)
                    for m in range(6):
                        s.ball(k * 2.9 - 0.75 + m * 0.3, y + 0.72, 0.2, 0.16, Tone([0x4f8a44, 0xd8506a, 0xf0b42e][m % 3], "clean", 0.8), seg=6, rings=4)
        s.q = q
    top = g + (n - 1) * fh
    with s.at(0, 0, d / 2):  # the stair
        sw, o = 2.3, 1.2
        door_h = 2.6
        s.door(0, 0.02, 1.5, 2.3, tone=NAVY, steps=1, light=True)
        s.box(-sw / 2 - 0.35, door_h, 0, sw + 0.7, 0.26, 1.9, WHITEP, b=0.04, n=n_(s), skip="z")
        for i in range(n):
            y = door_h + 0.26 + i * (top + 0.9 - door_h - 0.26) / n
            h = (top + 0.9 - door_h - 0.26) / n
            s.box(-sw / 2, y, 0, sw, 0.3, o, WHITEP, n=0, skip="z")
            s.pane(0, y + 0.3, sw, h - 0.3, o - 0.06)
            for k in (-1, 1):
                with s.at(k * sw / 2, 0, o / 2, ry=k * math.pi / 2):
                    s.pane(0, y + 0.3, o, h - 0.3, -0.04)
            if s.q < 2:
                for x in (-sw / 2, -0.05, sw / 2 - 0.1):
                    s.box(x, y + 0.3, o - 0.1, 0.1, h - 0.3, 0.12, WHITEW, n=0, skip="yY")
                s.box(-sw / 2, y + 0.3 + h * 0.4, o - 0.08, sw, 0.07, 0.09, WHITEW, n=0)
        s.box(-sw / 2 - 0.12, top + 0.9, 0, sw + 0.24, 0.35, o + 0.15, WHITEP, b=0.04, n=n_(s), skip="z")
    course(s, w, d, g - 0.1, 0.2, 0.22, WHITEP)
    course(s, w, d, top - 0.16, 0.36, 0.26, WHITEP)
    s.parapet(w, d, top + 0.1, 0.7, tone=PSTUCCO, cap=WHITE)
    s.clutter(w, d, top + 0.16, vents=3, plant=0)
    if s.q < 2:
        for x in (1.6, 3.6, 5.6):
            for z in (0.2, 3.0):
                s.cbox(x, top + 0.16, z, 0.14, 2.2, 0.14, WOOD, n=0)
        for i in range(7):
            s.box(1.3 + i * 0.72, top + 2.36, -0.1, 0.1, 0.14, 3.4, WOOD, n=0)
    s.lay(w, d, top + 1)


def flatsC(s):
    """Nine floors with white corners: bays that climb the front, arched ground floor, a set-back top with a terrace."""
    w, d, n, fh, g = 13.4, 10.6, 9, 3.05, 4.0
    storey(s, w, d, 0, g, STONE, {"f": [shop(-4.6, 0.3, 2.4, 2.9, "round", seed=311, roll=False), win(-2.0, 1.0, 1.1, 2.0, "round", tone=GREEN), door(0, 0.3, 1.5, 2.9, "round", tone=GREEN, band=True), win(2.0, 1.0, 1.1, 2.0, "round", tone=GREEN), shop(4.6, 0.3, 2.4, 2.9, "round", seed=312, roll=False)]}, sides="f", trim=WHITEP, deep=0.45)
    far_sides(s, w, d, 0, g, (-4, 0, 4), (-3.4, 0, 3.4), STONE)
    for i in range(n - 1):
        y = g + i * fh
        q = s.q
        if i > 1:
            s.q = max(1, q)
        storey(s, w, d, y, y + fh, PSTUCCO, {"f": [win(-2.05, y + 0.75, 0.95, 1.6, tone=WHITEW), door(0, y + 0.1, 1.5, 2.35, tone=WHITEW, plain=True), win(2.05, y + 0.75, 0.95, 1.6, tone=WHITEW)]}, sides="f", trim=WHITEP, deep=0.32)
        far_sides(s, w, d, y, y + fh, (-4.4, -1.6, 1.6, 4.4), (-3.4, 0, 3.4))
        with s.at(0, 0, d / 2):
            if i % 2 == 0 or i == n - 2:
                s.balcony(0, y + 0.08, 2.4, 1.1)
            for k in (-1, 1):  # the bays
                if i < n - 2:
                    s.box(k * 4.5 - 1.25, y - 0.1, 0, 2.5, 0.85, 0.85, WHITEP, n=0, skip="z")
                    s.pane(k * 4.5, y + 0.75, 2.5, fh - 0.85, 0.8)
                    for m in (-1, 1):
                        with s.at(k * 4.5 + m * 1.25, 0, 0.42, ry=m * math.pi / 2):
                            s.pane(0, y + 0.75, 0.85, fh - 0.85, -0.03)
                    if s.q < 2:
                        for x in (-1.25, -0.45, 0.35, 1.15):
                            s.box(k * 4.5 + x, y + 0.75, 0.76, 0.1, fh - 0.85, 0.12, WHITEW, n=0, skip="yY")
                        s.box(k * 4.5 - 1.25, y + 1.75, 0.78, 2.5, 0.07, 0.09, WHITEW, n=0)
        s.q = q
    top = g + (n - 1) * fh
    with s.at(0, 0, d / 2):
        for k in (-1, 1):
            y = g + (n - 2) * fh
            s.box(k * 4.5 - 1.4, y - 0.1, 0, 2.8, 0.2, 1.05, WHITEP, b=0.03, n=n_(s), skip="z")
            if s.q < 2:
                rails(s, [(k * 4.5 - 1.3, 0.92), (k * 4.5 + 1.3, 0.92)], y + 0.1, IRONB, "panel")
            s.box(k * (w / 2 - 0.3) - 0.32, g, 0, 0.64, top - g, 0.14, WHITEP, b=0.03, n=n_(s), skip="z")
    course(s, w, d, g - 0.1, 0.3, 0.24, WHITEP)
    course(s, w, d, top - 0.2, 0.42, 0.36, WHITEP, teeth=0.7 if s.q == 0 else 0)
    s.parapet(w, d, top + 0.16, 0.8, tone=PSTUCCO, cap=WHITE)
    w2, d2 = w - 4.4, d - 4
    q = s.q
    s.q = max(1, q)
    storey(s, w2, d2, top + 0.2, top + 3.2, WHITEP, {"f": [door(0, top + 0.3, 1.6, 2.3, plain=True), win(-2.8, top + 1.0, 1.7, 1.6), win(2.8, top + 1.0, 1.7, 1.6)], "r": [win(0, top + 1.0, 1.6, 1.6)], "l": [win(0, top + 1.0, 1.6, 1.6)], "b": []}, trim=STONE)
    s.q = q
    lid(s, w2, d2, top + 3.2, WHITEP)
    course(s, w2, d2, top + 3.1, 0.4, 0.26, WHITEP)
    s.clutter(w2, d2, top + 3.36, vents=1, stair=False)
    s.clutter(w * 1.5, d, top + 0.22, tank=False, vents=0, stair=False, plant=0)
    s.lay(w, d, top + 4)


FLATS = {"flatsA": flatsA, "flatsB": flatsB, "flatsC": flatsC}
