"""Phase 30: Skyline's sounds, three sets, from finished CC0 sounds.

Nothing is tuned, layered or made here. Each file is a stretch of a finished
sound, turned down, with a short fade at both ends. Sources and licences:
docs/claude/assets.md.
Run: python sounds.py <folder with the packs and recordings> <public/sounds>
The folder holds interface/, ui/, casino/, impact/, rpg/ (Kenney's packs) and
fs/<id>.mp3 (Freesound's public previews).
"""
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

RATE = 44100
SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])

# name: how loud (A-weighted dB in its loudest 50 ms), fade out in ms
LEVEL = {"tap": (-37, 8), "send": (-28, 20), "no": (-29, 30), "0": (-28, 160), "25": (-27, 30), "50": (-26, 40), "85": (-25, 50),
         "100": (-24, 120), "brick": (-32, 15), "land": (-31, 25), "coin": (-29, 120), "engine": (-32, 350), "prop": (-37, 60), "wind": (-37, 60)}

K, U, C, I, R = "interface/%s.ogg", "ui/%s.ogg", "casino/%s.ogg", "impact/%s.ogg", "rpg/%s.ogg"
F = "fs/%s.mp3"
# name: (file, start s, length s). None: from the first sound to the last.
SETS = {
    "clicks": {
        "tap": (U % "click1", None, None), "send": (K % "drop_003", None, None), "no": (K % "error_008", None, None),
        "0": (F % "437744", 37.02, 0.75), "25": (K % "switch_006", None, None), "50": (K % "switch_007", None, None),
        "85": (K % "switch_002", None, None), "100": (K % "glass_001", None, None),
        "brick1": (U % "switch21", None, None), "brick2": (U % "switch22", None, None), "brick3": (U % "switch23", None, None),
        "land1": (C % "chip-lay-1", None, None), "land2": (C % "chips-collide-1", None, None), "land3": (C % "chips-stack-1", None, None),
        "coin": (C % "chips-stack-3", None, None),
        "engine": (F % "834221", 30.0, 1.1), "prop": (F % "834221", 24.0, 4.6), "wind": (F % "697217", 3.0, 4.6),
    },
    "desk": {
        "tap": (C % "card-slide-2", None, None), "send": (C % "card-slide-5", None, None), "no": (R % "bookClose", None, None),
        "0": (F % "437761", 181.3, 1.0), "25": (C % "card-place-1", None, None), "50": (R % "bookPlace2", None, None),
        "85": (C % "dice-throw-3", None, None), "100": (C % "card-fan-1", None, None),
        "brick1": (I % "impactWood_light_000", None, None), "brick2": (I % "impactWood_light_002", None, None), "brick3": (I % "impactGeneric_light_000", None, None),
        "land1": (R % "handleCoins2", None, None), "land2": (R % "metalLatch", None, None), "land3": (C % "chip-lay-3", None, None),
        "coin": (R % "handleCoins", None, None),
        "engine": (F % "437831", 36.0, 1.1), "prop": (F % "437831", 17.0, 4.6), "wind": (F % "402794", 13.5, 4.6),
    },
    "real": {
        "tap": (F % "402758", 1.485, 0.035), "send": (F % "203939", 0.525, 0.16), "no": (F % "233666", 0.305, 0.3),
        "0": (F % "479525", 64.3, 0.95), "25": (F % "402758", 0.865, 0.07), "50": (F % "402758", 1.785, 0.11),
        "85": (F % "594302", 2.505, 0.2), "100": (F % "360763", 0.04, 0.7),
        "brick1": (F % "402758", 1.055, 0.05), "brick2": (F % "402758", 3.72, 0.045), "brick3": (F % "402758", 5.21, 0.045),
        "land1": (F % "458399", 2.58, 0.1), "land2": (F % "458399", 5.075, 0.1), "land3": (F % "458399", 14.41, 0.11),
        "coin": (F % "510735", 0.56, 0.55),
        "engine": (F % "403316", 2.0, 1.1), "prop": (F % "403316", 11.5, 4.6), "wind": (F % "402794", 18.5, 4.6),
    },
}


def load(name):
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", str(SRC / name), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def heard(a):
    """The loudest 50 ms, weighted the way ears hear quiet sounds (A)."""
    a = np.pad(a, (0, max(0, 2205 - len(a))))
    f = np.fft.rfftfreq(len(a), 1 / RATE)
    f2 = f**2
    w = 12194**2 * f2**2 / ((f2 + 20.6**2) * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2) + 1e-9) * 1.2589
    b = np.fft.irfft(np.fft.rfft(a) * w, len(a)) ** 2
    c = np.concatenate([[0], np.cumsum(b)])
    return 10 * np.log10((c[2205:] - c[:-2205]).max() / 2205 + 1e-12)


def cut(src, start, length):
    a = load(src)
    if start is None:
        e = np.convolve(np.abs(a), np.ones(88) / 88, "same")
        on = np.where(e > e.max() * 0.03)[0]
        return a[max(0, on[0] - 44) : on[-1] + 220]
    return a[int(start * RATE) : int((start + length) * RATE)]


for kit, names in SETS.items():
    (OUT / kit).mkdir(parents=True, exist_ok=True)
    for name, (src, start, length) in names.items():
        level, out_ms = LEVEL[name if name in LEVEL else name[:-1]]
        a = cut(src, start, length)
        a = a * 10 ** ((level - heard(a)) / 20)
        peak = np.abs(a).max()
        if peak > 0.5:  # never a loud click, however short
            a *= 0.5 / peak
        i, o = min(len(a) // 4, int(0.002 * RATE)), min(len(a) // 2, int(out_ms / 1000 * RATE))
        a[:i] *= np.linspace(0, 1, i)
        a[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
        pcm = (a * 32767).round().astype("<i2").tobytes()
        path = OUT / kit / name
        if length and length > 4:
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-ar", "24000", "-b:a", "48k", f"{path}.mp3"], input=pcm, check=True)
        else:  # no gap at the start, so it lands on its frame
            with wave.open(f"{path}.wav", "wb") as f:
                f.setparams((1, 2, RATE, 0, "NONE", ""))
                f.writeframes(pcm)
        print(f"{kit:7}{name:8}{len(a) / RATE * 1000:6.0f} ms  heard {heard(a):6.1f}  peak {20 * np.log10(np.abs(a).max()):6.1f}  {src}")
