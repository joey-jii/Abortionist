#!/usr/bin/env python3
"""Synthesizes every sound and music track (original, no samples).
Writes MP3s into sounds/ and bundles them into js/sound_data.js so the game
also works when index.html is opened straight from disk. Needs numpy + ffmpeg."""
import base64, json, os, subprocess, wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 44100
rng = np.random.default_rng(7)

def t(d): return np.arange(int(d * SR)) / SR
def env(n, a=0.004, k=8.0):
    x = np.arange(n) / SR
    return np.minimum(1, x / a) * np.exp(-k * x) * np.minimum(1, (n / SR - x) / 0.01)

def band(x, lo, hi):
    f = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(fr, 1)) ** 4) / (1 + (fr / hi) ** 4)
    return np.fft.irfft(f, len(x))

def noise(d, lo, hi):
    y = band(rng.standard_normal(int(d * SR)), lo, hi)
    return y / np.max(np.abs(y))

def sweep(d, f0, f1, k=8.0, a=0.004):
    x = t(d); f = f0 * (f1 / f0) ** (x / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(x), a, k)

def mix(total, *parts):
    out = np.zeros(int(total * SR))
    for at, sig, gain in parts:
        i = int(at * SR); n = min(len(sig), len(out) - i)
        if n > 0: out[i:i+n] += sig[:n] * gain
    return out

def bubbles(total, count, f_lo, f_hi, start=0.0, spread=0.3, gain=0.4):
    parts = []
    for _ in range(count):
        f = rng.uniform(f_lo, f_hi)
        parts.append((start + rng.random() ** 1.5 * spread,
                      sweep(rng.uniform(0.02, 0.06), f, f * 2.2, k=40), gain * rng.uniform(.4, 1)))
    return mix(total, *parts)

def tone(f, d, k=6.0, harm=(1, .3, .1)):
    x = t(d)
    y = sum(h * np.sin(2 * np.pi * f * (i + 1) * x) for i, h in enumerate(harm))
    return y * env(len(x), 0.006, k)

def save(folder, name, y, peak=0.89):
    y = y / max(np.max(np.abs(y)), 1e-9) * peak
    d = os.path.join(ROOT, 'sounds', folder); os.makedirs(d, exist_ok=True)
    wav = os.path.join(d, name + '.wav'); mp3 = os.path.join(d, name + '.mp3')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((y * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-b:a', '96k', mp3], check=True)
    os.remove(wav)
    return name, mp3, len(y) / SR

out = []
# slices: airy swish rising in pitch, then a wet finish (no metallic ring)
for i in range(1, 5):
    d = 0.3
    swish = noise(0.14, 1200 + 300 * i, 6500 + 500 * i) * np.sin(np.pi * t(0.14) / 0.14) ** 2
    out.append(save('slicing', f'slice_{i}', mix(d, (0, swish, .8),
        (0.07, noise(0.14, 300, 2200) * env(int(.14 * SR), .004, 28), .7),
        (0, bubbles(d, 6 + i, 350, 900, .08, .12), .7))))
for i in range(1, 4):
    d = 0.45
    out.append(save('fruit', f'juice_splash_{i}', mix(d,
        (0, noise(d, 250, 1800 + 300 * i) * env(int(d * SR), .008, 11), .8),
        (0, bubbles(d, 14, 300, 1400, .02, .28), 1))))
for i in range(1, 3):
    out.append(save('fruit', f'fruit_pop_{i}', mix(0.2,
        (0, sweep(.12, 180 + 60 * i, 520 + 80 * i, k=28), 1),
        (0.01, noise(.1, 400, 2500) * env(int(.1 * SR), .003, 45), .5))))

# slime burst: soft bass thud + gelatinous wobbling splat + pressure pop + droplets
d = 1.6
x = t(0.9)
wob = noise(0.9, 120, 1100) * (0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(26 * np.exp(-2 * x)) / SR)) * env(len(x), .006, 4.5)
burst = mix(d,
    (0.00, sweep(0.07, 220, 700, k=18), .7),
    (0.035, sweep(0.7, 130, 38, k=5, a=.012), 1.3),
    (0.04, wob, 1.0),
    (0.05, sweep(0.45, 320, 85, k=7), .5),
    (0, bubbles(d, 55, 110, 750, .08, 1.0, .5), 1),
    (0.25, noise(.5, 200, 900) * env(int(.5 * SR), .02, 7), .35))
out.append(save('slime', 'slime_burst', np.tanh(burst * 1.3), 0.97))

def seq(notes, step, d=0.35, k=9, harm=(1, .35, .12)):
    return mix(step * len(notes) + d, *[(i * step, tone(f, d, k, harm), 1) for i, f in enumerate(notes)])

out += [
    save('ui', 'fruit_spawn', sweep(.22, 220, 520, k=14, a=.02) + .15 * noise(.22, 500, 1500) * env(int(.22*SR), .03, 18), .6),
    save('ui', 'bomb_spawn', mix(.4, (0, sweep(.18, 260, 150, k=10), 1), (.14, sweep(.2, 210, 120, k=10), 1), (0, bubbles(.4, 10, 150, 400, 0, .3), .6)), .7),
    save('ui', 'combo', seq([523, 659, 784], .07)),
    save('ui', 'perfect_combo', seq([523, 659, 784, 1047, 1319], .065, .45, 7)),
    save('ui', 'game_start', seq([392, 523, 659, 784], .09, .4, 7)),
    save('ui', 'game_over', seq([392, 330, 262, 196], .2, .6, 5)),
    save('ui', 'button_click', sweep(.07, 700, 480, k=50), .6),
    save('ui', 'pause', seq([660, 440], .09, .2, 14), .6),
    save('ui', 'resume', seq([440, 660], .09, .2, 14), .6),
    save('ui', 'high_score', seq([659, 784, 988, 1319, 988, 1319], .1, .5, 6)),
    save('ui', 'missed_fruit', mix(.4, (0, sweep(.3, 240, 90, k=8), 1), (.02, noise(.15, 150, 700) * env(int(.15*SR), .004, 25), .5)), .7),
]

# Music: seamless loops (note tails wrap round to the start)
def midi(n): return 440 * 2 ** ((n - 69) / 12)
class Loop:
    def __init__(s, bpm, bars):
        s.beat = 60 / bpm; s.n = int(round(bars * 4 * s.beat * SR)); s.y = np.zeros(s.n)
    def add(s, beat, sig, g):
        i = int(beat * s.beat * SR) % s.n
        idx = (i + np.arange(len(sig))) % s.n
        np.add.at(s.y, idx, sig * g)

kick = lambda: sweep(.18, 140, 45, k=18)
hat = lambda: noise(.05, 6000, 12000) * env(int(.05*SR), .001, 90)
clap = lambda: noise(.14, 900, 4000) * env(int(.14*SR), .002, 30)
pluck = lambda n, d=.3: tone(midi(n), d, 10, (1, .45, .2, .08))

m = Loop(108, 8)
for bar, root in enumerate([48, 45, 41, 43] * 2):
    third = 3 if root == 45 else 4
    b = bar * 4
    for i, iv in enumerate([0, third, 7, 12, 7, third, 7, 12]):
        m.add(b + i * .5, pluck(root + 24 + iv), .22)
    for k in (0, 2): m.add(b + k, tone(midi(root), .6, 4, (1, .2)), .45); m.add(b + k, kick(), .4)
    for k in range(8): m.add(b + k * .5 + .25, hat(), .08)
out.append(save('music', 'menu_music', m.y, .7))

g = Loop(140, 8); layer = Loop(140, 8)
mel = [12, 15, 19, 15, 17, 15, 12, 10]
for bar, root in enumerate([45, 45, 41, 43] * 2):
    b = bar * 4
    for i in range(8): g.add(b + i * .5, tone(midi(root + (12 if i % 2 else 0)), .2, 14, (1, .5, .25)), .35)
    for k in range(4): g.add(b + k, kick(), .6); g.add(b + k + .5, hat(), .15)
    g.add(b + 1, clap(), .3); g.add(b + 3, clap(), .3)
    for i in ([0, 1.5, 2, 3, 3.5] if bar % 2 else [0, .5, 1.5, 2.5, 3]):
        g.add(b + i, pluck(root + 12 + mel[int(i * 2) % 8]), .25)
    for i in range(16):
        layer.add(b + i * .25, hat(), .22 if i % 4 == 2 else .12)
        layer.add(b + i * .25, pluck(root + 36 + [0, 7, 12, 7][i % 4], .12), .09)
out.append(save('music', 'gameplay_music', g.y, .72))
out.append(save('music', 'gameplay_layer', layer.y, .4))

data = {n: {'d': round(dur, 5), 'b': base64.b64encode(open(p, 'rb').read()).decode()} for n, p, dur in out}
os.makedirs(os.path.join(ROOT, 'js'), exist_ok=True)
with open(os.path.join(ROOT, 'js', 'sound_data.js'), 'w') as f:
    f.write('// generated by tools/make_sounds.py\nwindow.SOUND_DATA=' + json.dumps(data) + ';\n')
print(len(out), 'sounds written')
