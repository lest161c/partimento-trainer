// node tools/compare-romantic.mjs [seeds] [genre]: composes every romantic genre and sets its melody, basses, openings and cadences beside
// real pieces. The reference numbers were measured from Mutopia MIDI files (upper and lower staff, top note of every attack); TASKS.md lists them.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { figurate } from '../src/figuration/index.js';
import { GENRES, genreSettings } from '../src/shared/genres.js';
import { TONICS } from '../src/shared/constants.js';
import { midi } from '../src/shared/pitch.js';
import { toNumber } from '../src/shared/fraction.js';

const GOAL = { range: '19 to 38', repeat: '2 to 12', chromatic: '10 to 31', skip: '21 to 48', leap: '5 to 14', perBar: '2.4 to 11.5', lengths: '7 to 18', bassPerBar: '3.4 to 11.8', bassLeap: '18 to 67' };
function measure(line, bars) {
  const m = line.map((n) => midi(n.pitch)), iv = m.slice(1).map((x, i) => Math.abs(x - m[i])), pc = (f) => (100 * iv.filter(f).length) / Math.max(1, iv.length);
  return { range: Math.max(...m) - Math.min(...m), repeat: pc((d) => d === 0), chromatic: pc((d) => d === 1), skip: pc((d) => d > 2 && d < 8), leap: pc((d) => d >= 8), perBar: m.length / bars, lengths: new Set(line.map((n) => n.len)).size };
}
/** Attacks of a voice; ties joined. */
function sung(list) { const out = []; for (const n of list) { if (!n.pitch) continue; if (n.tieStop && out.length) out.at(-1).len += toNumber(n.dur); else out.push({ pitch: n.pitch, at: toNumber(n.start), len: toNumber(n.dur) }); } return out; }
/** The left hand: what sounds on the lower staff, the lowest note of every moment. */
function lower(x) {
  const at = new Map();
  for (const v of x.voices.filter((v) => v.staff === 2 || v.id === 'B')) for (const n of sung(x.notes[v.id])) if (!at.has(n.at) || midi(n.pitch) < midi(at.get(n.at).pitch)) at.set(n.at, n);
  return [...at.values()].sort((a, b) => a.at - b.at);
}
function row([id, seed]) {
  const g = GENRES.find((x) => x.id === id), mode = g.mode ?? (seed % 2 ? 'major' : 'minor'), t = performance.now();
  try {
    const { exercise, report } = generate(genreSettings(id, { key: { tonic: TONICS[mode][(seed * 5) % TONICS[mode].length], mode }, seed })), x = figurate(exercise, { kind: g.figuration ?? 'none' });
    const top = sung(exercise.notes.S), low = measure(lower(x), x.bars), peak = top.reduce((a, b) => (midi(b.pitch) > midi(a.pitch) ? b : a));
    return { id, seed, ms: performance.now() - t, warnings: report.warnings, dropped: exercise.plan.dropped, ...measure(top, x.bars), bassPerBar: low.perBar, bassLeap: low.leap, peak: peak.at / toNumber(x.length),
      opening: x.blocks[0].id, closing: x.blocks.at(-1).id, blocks: x.blocks.map((b) => b.id) };
  } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; return { id, seed, failed: true }; }
}
if (!isMainThread) parentPort.on('message', (c) => parentPort.postMessage(row(c)));
else {
  const seeds = Number(process.argv[2] ?? 4), only = process.argv[3], cases = GENRES.filter((g) => g.language === 'romantic' && (!only || g.id === only)).flatMap((g) => Array.from({ length: seeds }, (_, i) => [g.id, i + 1])), rows = [];
  await Promise.all(Array.from({ length: 3 }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url)), give = () => { const c = cases.shift(); if (c) w.postMessage(c); else w.terminate().then(done); };
    w.on('message', (r) => { rows.push(r); give(); }); w.on('error', fail); give();
  })));
  const ok = rows.filter((r) => !r.failed), keys = Object.keys(GOAL), mean = (list, k) => list.reduce((a, r) => a + r[k], 0) / Math.max(1, list.length), tally = (list) => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '); };
  console.log(['genre'.padEnd(14), ...keys.map((k) => k.padStart(11)), 'peak at'].join(''));
  for (const id of [...new Set(ok.map((r) => r.id))].sort()) { const l = ok.filter((r) => r.id === id); console.log([id.padEnd(14), ...keys.map((k) => mean(l, k).toFixed(1).padStart(11)), mean(l, 'peak').toFixed(2).padStart(7)].join('')); }
  console.log(['all'.padEnd(14), ...keys.map((k) => mean(ok, k).toFixed(1).padStart(11)), mean(ok, 'peak').toFixed(2).padStart(7)].join(''));
  console.log(['real pieces'.padEnd(14), ...keys.map((k) => GOAL[k].padStart(11))].join(''));
  console.log(`openings: ${tally(ok.map((r) => r.opening))}\nclosings: ${tally(ok.map((r) => r.closing))}\nblocks: ${tally(ok.flatMap((r) => r.blocks))}`);
  console.log(`failed ${rows.length - ok.length} of ${rows.length}; warnings per piece ${mean(ok, 'warnings').toFixed(1)}; dropped: ${tally(ok.flatMap((r) => r.dropped)) || 'none'}; slowest ${Math.round(Math.max(...ok.map((r) => r.ms)))} ms`);
}
