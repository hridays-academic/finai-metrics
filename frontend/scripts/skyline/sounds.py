"""Phase 28: cut Skyline's eight sounds, three choices of each, from recordings.

Source: the Versilian Community Sample Library (github.com/sgossner/VCSL), CC0.
Every sound is a real recording, only trimmed, tuned, layered and faded here.
Run: python sounds.py <folder for the downloads> <public/sounds>
Writes <set>/<name>.mp3 and prints each one's length and loudness.
"""
import json, subprocess, sys, urllib.parse
from pathlib import Path
import numpy as np

RATE = 44100
RAW, OUT = Path(sys.argv[1]), Path(sys.argv[2])
BASE = "https://raw.githubusercontent.com/sgossner/VCSL/master/"
I = "Idiophones/Struck Idiophones/"
M = I + "Marimba/Marimba_hit_Outrigger_%s_%s_01.wav"


def get(url):
    return subprocess.run(["curl", "-sfL", "--retry", "2", url], capture_output=True, check=True).stdout


def paths():
    tree = json.loads(get("https://api.github.com/repos/sgossner/VCSL/git/trees/master?recursive=1"))
    return {x["path"].split("/")[-1]: x["path"] for x in sorted(tree["tree"], key=lambda x: "Legacy" not in x["path"]) if x["path"].endswith(".wav")}


ALL = None


def load(name, rate=RATE):
    f = RAW / name
    # Read at a shifted rate, then back to 44.1 kHz: the note moves, nothing else is added.
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-af", f"aresample={RATE},asetrate={rate},aresample={RATE},highpass=f=120", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).astype(np.float64)
    on = np.argmax(np.abs(a) > 0.04 * np.abs(a).max())
    a = a[max(0, on - 44):]
    return a / np.abs(a).max()


def pitch(a):
    x = a[500 : 500 + RATE // 2]
    s = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 18))
    f = np.fft.rfftfreq(1 << 18, 1 / RATE)
    s[f < 130] = 0
    return f[s.argmax()]


def rec(name, hz=None):
    """One recording, mono, from its first sound, tuned to `hz` by its measured note."""
    global ALL
    f = RAW / name
    if not f.exists():
        ALL = ALL or paths()
        f.write_bytes(get(BASE + urllib.parse.quote(ALL[name])))
    a = load(name)
    return a if hz is None else load(name, int(RATE * hz / pitch(a)))


def cut(a, secs, tail=0.6):
    """Keep `secs`, the last part (`tail` of it) fading away."""
    n = int(secs * RATE)
    a = np.pad(a, (0, max(0, n - len(a))))[:n].copy()
    t = int(n * tail)
    a[-t:] *= np.cos(np.linspace(0, np.pi / 2, t)) ** 2
    a[:44] *= np.linspace(0, 1, 44)
    return a


def mix(*parts):
    """parts: (start in seconds, sound, volume)"""
    n = max(int(s * RATE) + len(a) for s, a, _ in parts)
    out = np.zeros(n)
    for s, a, v in parts:
        i = int(s * RATE)
        out[i : i + len(a)] += a * v
    return out


def loud(a):
    """The loudest 200 ms, weighted the way ears hear it (BS.1770's K curve), in dB."""
    spec = np.fft.rfft(np.pad(a, (0, RATE)))
    f = np.fft.rfftfreq(len(a) + RATE, 1 / RATE)
    shelf = 1 + 0.585 * f**4 / (f**4 + 1500.0**4)
    high = f**2 / (f**2 + 38.0**2)
    w = np.fft.irfft(spec * shelf * high)[: len(a)]
    n = min(len(w), int(0.2 * RATE))
    p = np.convolve(w**2, np.ones(n) / int(0.2 * RATE), "valid").max()
    return 10 * np.log10(p + 1e-12)


def save(folder, name, a, target):
    a = a * 10 ** ((target - loud(a)) / 20)
    peak = np.abs(a).max()
    if peak > 0.89:
        a = np.tanh(a / peak * 1.2) / np.tanh(1.2) * 0.89 if peak > 1.2 else a / peak * 0.89
    d = OUT / folder
    d.mkdir(parents=True, exist_ok=True)
    f = d / f"{name}.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "96k", "-map_metadata", "-1", str(f)], input=a.astype(np.float32).tobytes(), check=True)
    print(f"{folder}/{name:7s} {len(a) / RATE:5.2f} s  {loud(a):6.1f} dB  peak {np.abs(a).max():.2f}  {f.stat().st_size / 1000:.0f} KB")


RESULT, SMALL, TAP = -19.0, -23.0, -29.0  # even among the results; quieter for what is heard often


def climb(low, mid, top, high):
    """The results: the same note, an octave higher each time. The 100 goes on up and stops short."""
    return {
        "25": mix((0, cut(low, 0.75), 1)),
        "50": mix((0, cut(low, 0.5), 0.75), (0.2, cut(mid, 0.85), 1)),
        "85": mix((0, cut(low, 0.45), 0.6), (0.2, cut(mid, 0.5), 0.8), (0.42, cut(top, 1.05), 1)),
        "100": mix((0, cut(low, 0.4), 0.5), (0.3, cut(mid, 0.35), 0.65), (0.52, cut(top, 0.3), 0.8), (0.68, cut(high, 0.24, 0.8), 0.85)),
    }


C4, C5, C6, C7 = 261.6, 523.3, 1046.5, 2093.0


def build():
    m = lambda n, v, hz: rec(M.split("/")[-1] % (n, v), hz)
    k = lambda n, hz: rec(f"MBira3_pluck_Main_{n}_50_100_rr2.wav", hz)
    v = lambda n, hz: rec(f"Vibes_soft_{n}_Main.wav", hz)
    g = lambda n, hz: rec(f"glock_soft_{n}.wav", hz)
    block = lambda n, hz=None: rec(f"wood_click_{n}.wav", hz)
    drum = lambda hz: rec("LogDrumHi_MedM_v1_rr1_Sum.wav", hz)

    # 1. Wooden bars: a marimba, a wood block and a hand chime.
    wood = climb(m("B2", "med", C4), m("C4", "med", C5), m("B4", "med", C6), m("C6", "med", C7))
    wood |= {
        "tap": cut(block("pp_rr1"), 0.07),
        "send": mix((0, cut(block("mp"), 0.12), 0.7), (0.07, cut(m("G4", "soft", 784), 0.35), 0.8)),
        "no": mix((0, cut(m("F3", "soft", 349), 0.16, 0.8), 0.9), (0.13, cut(m("F3", "soft", 294), 0.3, 0.8), 1)),
        "coin": mix((0, cut(g("C6_01", C7), 0.14), 0.7), (0.09, cut(g("C6_01", 2637), 0.2), 0.6), (0.2, cut(block("pp_rr2"), 0.08), 0.3)),
        "bell": cut(rec("sus_C5_r01_main.wav", C6), 1.5, 0.85),
    }
    # 2. A thumb piano: kalimba, a log drum and a glockenspiel.
    thumb = climb(k("C#3_k16", C4), k("C#3_k16", C5), k("C#4_k5", C6), k("C#5_k24", C7))
    thumb |= {
        "tap": cut(drum(330), 0.07),
        "send": mix((0, cut(drum(262), 0.16), 0.8), (0.08, cut(k("G3_k6", 784), 0.3), 0.7)),
        "no": mix((0, cut(drum(220), 0.15), 1), (0.13, cut(drum(185), 0.26), 1)),
        "coin": mix((0, cut(k("C#5_k24", C7), 0.14), 0.7), (0.09, cut(k("C#5_k24", 2637), 0.22), 0.6)),
        "bell": mix((0, cut(g("C5_02", C6), 1.5, 0.85), 1), (0, cut(k("C#3_k16", C5), 0.9), 0.3)),
    }
    # 3. Soft bells: a vibraphone, a low wood block and a hand chime.
    soft = climb(v("C3_v1_rr2", C4), v("B3_v1_rr1", C5), v("C5_v1_rr1", C6), g("C6_01", C7))
    soft |= {
        "tap": cut(block("pp_rr3", 740), 0.07),
        "send": mix((0, cut(block("pp_rr1", 700), 0.12), 0.6), (0.06, cut(v("C5_v1_rr1", 784), 0.36), 0.8)),
        "no": mix((0, cut(v("C3_v1_rr2", 262), 0.15, 0.8), 1), (0.13, cut(v("C3_v1_rr2", 220), 0.28, 0.8), 1)),
        "coin": mix((0, cut(g("C5_02", 1568), 0.14), 0.6), (0.09, cut(g("C5_02", C7), 0.22), 0.5)),
        "bell": mix((0, cut(v("C5_v1_rr1", C6), 1.5, 0.85), 1), (0, cut(rec("sus_C5_r01_main.wav", C6), 1.5, 0.85), 0.5)),
    }
    for folder, s in (("wood", wood), ("thumb", thumb), ("soft", soft)):
        for name, a in s.items():
            save(folder, name, a, RESULT if name in ("25", "50", "85", "100", "bell") else TAP if name == "tap" else SMALL)


RAW.mkdir(parents=True, exist_ok=True)
build()
