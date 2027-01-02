// node tools/sonata.mjs <seed> "<key>" <folder> [bars] [tempo]: a slow sonata movement (src/sonata) as text and mp3, with the source of every stretch.
import fs from 'node:fs';
import { composeMovement } from '../src/sonata/compose.js';
import { rng } from '../src/shared/random.js';
import { parseTonic } from '../src/shared/settings.js';
import { dia, midi, pitchName } from '../src/shared/pitch.js';
import { mp3 } from './listen.mjs';

const num = (x) => String(Math.round(x * 1000) / 1000);
/** All voices bar by bar, as in tools/study.mjs. */
export function score(r) {
  const rows = [];
  for (let b = 0; b < r.beats; b += 4) {
    for (const s of r.story.filter((x) => Math.floor(x.at / 4) === b / 4)) rows.push(`# ${Math.floor(s.at / 4) + 1}.${(s.at % 4) + 1} ${s.job} in ${s.rel}, closes in ${s.goal} at ${Math.floor(s.close / 4) + 1}.${(s.close % 4) + 1}`, ...s.runs.map((x) => `#    ${Math.floor(x.t / 4) + 1}.${(x.t % 4) + 1} ${x.len} beats of ${x.id} (${x.from})`));
    rows.push(`bar ${b / 4 + 1}`); for (const v of ['S', 'A', 'T', 'B']) rows.push(`  ${v}  ${r.voices[v].filter((n) => n.t < b + 4 && n.t + n.len > b).map((n) => `${n.tie || n.t < b ? '-' : ''}${n.p ? pitchName(n.p) : 'r'}:${num(Math.min(n.t + n.len, b + 4) - Math.max(n.t, b))}`).join('  ')}`);
  }
  return rows.join('\n');
}
/** Wrong notes only: parallels between the outer voices and the upper pair, crossings with the bass. */
export function wrong(r) {
  const out = [], at = (v, t) => r.voices[v].findLast((n) => n.t <= t + 1e-6)?.p ?? null, bar = (t) => `${Math.floor(t / 4) + 1}.${num((t % 4) + 1)}`, q = (x, y) => { const [a, b] = midi(x) >= midi(y) ? [x, y] : [y, x], m = (((midi(a) - midi(b)) % 12) + 12) % 12, d = (((dia(a) - dia(b)) % 7) + 7) % 7; return m === 7 && d === 4 ? 5 : m === 0 ? 8 : 0; };
  const times = [...new Set(Object.values(r.voices).flatMap((l) => l.map((n) => n.t)))].sort((a, b) => a - b), pairs = [['S', 'A'], ['S', 'T'], ['S', 'B'], ['A', 'T'], ['A', 'B'], ['T', 'B']];
  times.forEach((t, i) => { if (!i) return; for (const [x, y] of pairs) { const a = at(x, t), b = at(y, t), c = at(x, times[i - 1]), d = at(y, times[i - 1]); if (a && b && c && d && (midi(a) >= midi(b)) === (midi(c) >= midi(d)) && midi(a) !== midi(c) && midi(b) !== midi(d) && q(a, b) && q(a, b) === q(c, d)) out.push(`${x}${y} parallel ${q(a, b) === 5 ? 'fifths' : 'octaves'} ${bar(t)}`); if (y === 'B' && a && b && midi(a) < midi(b)) out.push(`${x} under the bass ${bar(t)}`); } });
  return out;
}
export function toExercise(r) {
  return { notes: Object.fromEntries(Object.entries(r.voices).map(([v, l]) => [v, l.map((n) => ({ pitch: n.p, start: [Math.round(n.t * 48), 48], dur: [Math.round(n.len * 48), 48], tieStop: n.tie }))])), tempo: { bpm: 60 } };
}
if (process.argv[1].endsWith('sonata.mjs')) {
  const [seed, key, folder, bars = 16, bpm = 58] = process.argv.slice(2), [t, mode] = key.split(' '), home = { tonic: parseTonic(t), mode }, r = composeMovement({ home, bars: +bars, rng: rng(+seed, 'sonata', 0) });
  if (!r) { console.log('no piece'); process.exit(1); }
  const id = `${seed}-${key.replace(' ', '-')}`, text = score(r); fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(`${folder}/${id}.txt`, text); mp3(toExercise(r), `${folder}/${id}.mp3`, { sound: 'pipes', bpm: +bpm });
  console.log(`== ${id}, ${r.beats / 4} bars\n${text}\nwrong: ${wrong(r).join('; ') || 'nothing'}`);
}
