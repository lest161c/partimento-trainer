// Renders a piece as mp3 with the recorded instruments of the app. export mp3(exercise, file, {sound, bpm})
// node tools/listen.mjs piece <library id> <folder> [quarters per minute]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RECORDED } from '../src/ui/sounds/index.js';
import { midi } from '../src/shared/pitch.js';

const RATE = 44100, here = path.dirname(new URL(import.meta.url).pathname), takes = new Map();
function take(sound) { // one recording, decoded; its click at 0.1 s tells where it begins
  if (!takes.has(sound)) {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${here}/../src/ui/sounds/${sound}.mp3`, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    const data = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); let peak = 0;
    for (let i = 0; i < RATE * 0.18; i++) if (Math.abs(data[i]) > Math.abs(data[peak])) peak = i;
    takes.set(sound, { data, late: peak / RATE - 0.1 });
  }
  return takes.get(sound);
}
export function mp3(exercise, file, { sound = 'harpsichord', bpm = exercise.tempo.bpm } = {}) {
  const { data, late } = take(sound), beat = 60 / bpm, at = (x) => (x[0] / x[1]) * beat, sounds = [];
  for (const [v, list] of Object.entries(exercise.notes)) { let last = null; for (const n of list) { if (n.pitch && n.tieStop && last) last.end = at(n.start) + at(n.dur); else if (n.pitch) sounds.push(last = { v, m: midi(n.pitch), start: at(n.start), end: at(n.start) + at(n.dur) }); else last = null; } }
  const end = Math.max(...sounds.map((s) => s.end)) + 2.5, out = new Float32Array(Math.ceil(end * RATE));
  for (const s of sounds) {
    const t = RECORDED[sound].notes.reduce((a, b) => (Math.abs(b.midi - s.m) < Math.abs(a.midi - s.m) ? b : a)), step = 2 ** ((s.m - t.midi) / 12), from = (t.at + late) * RATE, loud = s.v === 'B' ? 0.72 : 0.5;
    const rise = (t.loop ? 0.02 : 0.003) * RATE, hold = (s.end - s.start - 0.02) * RATE, fall = (t.loop ? 0.05 : 0.09) * RATE, a = Math.round(s.start * RATE), loop = t.loop?.map((x) => x * RATE);
    for (let i = 0; i < hold + 7 * fall && a + i < out.length; i++) {
      let x = i * step; if (loop) { if (x > loop[1]) x = loop[0] + ((x - loop[0]) % (loop[1] - loop[0])); } else if (x > t.long * RATE) break;
      const p = from + x, k = Math.floor(p), y = data[k] + (data[k + 1] - data[k]) * (p - k);
      out[a + i] += y * loud * Math.min(1, i / rise) * (i > hold ? Math.exp(-(i - hold) / fall) : 1);
    }
  }
  const top = out.reduce((m, x) => Math.max(m, Math.abs(x)), 0); for (let i = 0; i < out.length; i++) out[i] *= 0.85 / top;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-af', 'aecho=0.9:0.85:37|61|89:0.12|0.09|0.06', '-b:a', '160k', file], { input: Buffer.from(out.buffer) });
  return end;
}
if (process.argv[1].endsWith('listen.mjs')) {
  const [, id, folder, bpm = 66] = process.argv.slice(2); fs.mkdirSync(folder, { recursive: true });
  const ex = await import('../src/library/build.js').then(({ buildPiece }) => { const b = buildPiece(id); return b.exercise ?? b; });
  for (const [sound, name] of [['harpsichord', 'harpsichord'], ['pipes', 'organ']]) { const f = path.resolve(folder, `${id}-${name}.mp3`); console.log(f, `${mp3(ex, f, { sound, bpm: +bpm }).toFixed(0)} s`); }
}
