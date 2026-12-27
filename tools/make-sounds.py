#!/usr/bin/env python3
"""Makes the recorded sounds in src/ui/sounds from two CC0 sample libraries by Versilian Studios.

  python3 -I tools/make-sounds.py <folder for the downloaded notes>

VCSL (https://github.com/sgossner/VCSL) and VSCO 2 Community Edition (https://github.com/sgossner/VSCO-2-CE), both CC0 1.0.
Needs ffmpeg and numpy. Only for changing the sounds: the results are kept in the repository.
Every sound becomes one mp3: a click to find the start, then one note after the other. Held sounds get a loop with the seam already blended in.
"""
import json, os, re, struct, subprocess, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

RATE, ROOT = 32000, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
REPO = {'vcsl': 'sgossner/VCSL', 'vsco': 'sgossner/VSCO-2-CE'}
# parts of a sound: library, pattern, octaves between the name in the library and the sounding note, lowest and highest note used, smallest distance
Z, E = 'Chordophones/Zithers/', 'Aerophones/Edge-blown Aerophones/'
SOUNDS = {
    'harpsichord': dict(parts=[('vcsl', Z + 'Harpsichord, Flemish/Sustains/Low/', 1, 34, 82, 4)]),
    'lute': dict(parts=[('vcsl', Z + 'Harpsichord, English/Sustains/Lute/', 1, 34, 86, 4)]),
    'piano': dict(parts=[('vcsl', Z + r'Grand Piano, Steinway B/Sus/.*_vl3_', 0, 34, 86, 4)]),
    'harp': dict(parts=[('vcsl', r'Chordophones/Composite Chordophones/Folk Harp/.*_v2_', 1, 36, 84, 4)]),
    'chamber': dict(held=True, parts=[('vcsl', E + "Renaissance Organ/8'/", 1, 36, 84, 4)]),
    'pipes': dict(held=True, parts=[('vcsl', E + 'Pipe Organ/Quiet/', 1, 36, 84, 5)]),
    'recorders': dict(held=True, parts=[('vcsl', E + 'Baroque Bass Recorder/Sustain/', 1, 54, 64, 4), ('vcsl', E + 'Baroque Tenor Recorder/Sustain/', 1, 66, 74, 4), ('vcsl', E + 'Baroque Alto Recorder/Sustain/', 1, 76, 88, 4)]),
    'strings': dict(held=True, parts=[('vsco', 'Strings/Cello Section/susvib/.*_v1_1', 1, 36, 54, 4), ('vsco', 'Strings/Viola Section/susvib/.*_v1_1', 1, 57, 66, 4), ('vsco', 'Strings/Violin Section/sus[vV]ib/.*_v1', 1, 67, 84, 4)]),
}

def tree(repo):
    with urllib.request.urlopen(f'https://api.github.com/repos/{repo}/git/trees/master?recursive=1') as r: return [f['path'] for f in json.load(r)['tree'] if f['path'].endswith('.wav')]

def chosen(paths, pattern, octave, low, high, apart):
    notes = {}
    for p in sorted(paths, reverse=True):
        m = re.search(r'_([A-G])(#?)(-?\d)(?=[_.][^/]*$|\.wav$)', p)
        if m and re.search('^' + pattern, p): notes[STEP[m[1]] + bool(m[2]) + 12 * (int(m[3]) + 1 + octave)] = p
    out = []
    for k in sorted(notes):
        if low <= k <= high and (not out or k - out[-1] >= apart): out.append(k)
    return [(k, notes[k]) for k in out]

def whole(f):
    if not os.path.exists(f): return False
    with open(f, 'rb') as h: b = h.read(8)
    return b[:4] == b'RIFF' and os.path.getsize(f) >= struct.unpack('<I', b[4:])[0] + 7

def fetch(folder, lib, path):
    f = os.path.join(folder, lib + '_' + re.sub(r'[^\w.#-]', '_', path))
    for _ in range(5):
        if whole(f): return f
        try: urllib.request.urlretrieve(f'https://raw.githubusercontent.com/{REPO[lib]}/master/{urllib.parse.quote(path)}', f + '.part'); os.replace(f + '.part', f)
        except OSError: pass
    raise SystemExit('could not download ' + path)

def load(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)

s = lambda t: int(round(t * RATE))
def note(x, midi, held):
    env = np.sqrt(np.convolve(x ** 2, np.ones(s(.01)) / s(.01), 'same'))
    top = env[:s(4)].max()
    start = max(0, int(np.argmax(env > top * (.25 if held else .06))) - s(.004))
    x = x[start:]
    if held:
        a, b, blend = s(1.2), s(3.2), s(.5)       # loop from a to b; before b the sound turns into what comes before a
        x = x[:b + s(.25)].copy()
        w = np.clip(np.arange(blend) / (blend - s(.12)), 0, 1)
        x[b - blend:b] = x[b - blend:b] * np.cos(w * np.pi / 2) + x[a - blend:a] * np.sin(w * np.pi / 2)
        x[b:] = x[a:a + len(x) - b]
        level, loop = np.sqrt(np.mean(x[s(.3):b] ** 2)), [1.2, 3.2]
        x[:s(.02)] *= np.linspace(0, 1, s(.02))
    else:
        long = float(np.interp(midi, [36, 60, 84], [4.5, 3.5, 1.8]))
        x = x[:s(long)].copy(); tail = s(.6)
        x[-tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
        x[:s(.002)] *= np.linspace(0, 1, s(.002))
        level, loop = np.sqrt(np.mean(x[:s(.4)] ** 2)), None
    return x / level * .1, loop

def main(folder):
    os.makedirs(folder, exist_ok=True)
    names, index = {lib: tree(r) for lib, r in REPO.items()}, {}
    for sound, spec in SOUNDS.items():
        picked = [(lib, k, p) for lib, *rest in spec['parts'] for k, p in chosen(names[lib], *rest)]
        with ThreadPoolExecutor(8) as ex: files = list(ex.map(lambda q: fetch(folder, q[0], q[2]), picked))
        made = [(k, *note(load(f), k, spec.get('held'))) for (_, k, _), f in zip(picked, files)]
        track, entries, at = [np.zeros(s(.2))], [], s(.2)
        track[0][s(.1)] = .9                                     # the click
        for k, x, loop in made:
            entries.append({'midi': k, 'at': round(at / RATE, 5), 'long': round(len(x) / RATE, 4), **({'loop': loop} if loop else {})})
            track += [x, np.zeros(s(.06))]; at += len(x) + s(.06)
        all_ = np.concatenate(track); peak = np.abs(all_[s(.2):]).max(); gain = min(1, .95 / peak); all_[s(.2):] *= gain
        out = f'{ROOT}/src/ui/sounds/{sound}.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', out], input=all_.astype(np.float32).tobytes(), check=True)
        index[sound] = {'level': round(float(gain), 4), 'notes': entries}
        print(sound, [k for k, *_ in made], f'{len(all_) / RATE:.0f} s, {os.path.getsize(out) // 1000} kB, gain {gain:.2f}')
    with open(f'{ROOT}/src/ui/sounds/index.js', 'w') as h:
        h.write('// Made by tools/make-sounds.py. Where each recorded note lies in its mp3 (seconds after the click at 0.1 s is taken as 0.1).\nexport const RECORDED = {\n')
        for k, v in index.items(): h.write(f'  {k}: ' + json.dumps(v, separators=(', ', ': ')) + ',\n')
        h.write('};\n')
main(sys.argv[1])
