// Motion and rhythm of dances, for measuring only: our pieces beside a folder of note tables in the DCML format (mc, mc_onset, duration, staff, midi, tied, timesig).
// node tools/research/suite-statistics.mjs [folder with notes/*.tsv ...] [--genres=allemande,sarabande] [--seeds=12] [--each]
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { generate } from '../../src/generate.js';
import { genreFiguration, genreSettings } from '../../src/shared/genres.js';
import { FIGURATION_BY_ID, figurate } from '../../src/figuration/index.js';
import { METRES } from '../../src/shared/constants.js';
import { midi } from '../../src/shared/pitch.js';

const value = (x) => { const [a, b = 1] = String(x).split('/').map(Number); return a / b; }, mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), near = (a, b) => Math.abs(a - b) < 0.02;
/** A piece as {metre, L: quarters in a bar, bars: [[{on, dur, hand: 'R'|'L', midi, tied}]]}. */
export function ours(f) {
  const L = value(METRES[f.metre].bar.join('/')), bars = Array.from({ length: Math.round(value(f.length.join('/')) / L) }, () => []);
  for (const [v, list] of Object.entries(f.notes)) for (const n of list) if (n.pitch) { const right = f.voices.find((x) => x.id === v).staff === 1, t = value(n.start.join('/')), b = Math.floor(t / L + 1e-6); bars[b].push({ on: t - b * L, dur: value(n.dur.join('/')), hand: right ? 'R' : 'L', voice: v, midi: midi(n.pitch), tied: n.tieStop }); }
  return { metre: f.metre, L, bars };
}
export function table(file) {
  const [head, ...rows] = readFileSync(file, 'utf8').trimEnd().split('\n').map((x) => x.split('\t')), c = Object.fromEntries(head.map((x, i) => [x.trim(), i])), bars = new Map(), sigs = {};
  for (const r of rows) {
    sigs[r[c.timesig]] = (sigs[r[c.timesig]] ?? 0) + 1;
    if (!bars.has(r[c.mc])) bars.set(r[c.mc], []);
    if (!r[c.gracenote]) bars.get(r[c.mc]).push({ on: value(r[c.mc_onset]) * 4, dur: value(r[c.duration]) * 4, hand: r[c.staff] === '1' ? 'R' : 'L', voice: r[c.staff] + r[c.voice], midi: Number(r[c.midi]), tied: ['0', '-1'].includes(r[c.tied]) });
  }
  const metre = Object.keys(sigs).sort((a, b) => sigs[b] - sigs[a])[0], L = value(metre) * 4;
  return { metre, L, bars: [...bars.values()].filter((b) => Math.max(...b.map((n) => n.on + n.dur)) > L - 0.6) };
}
export function measure({ metre, L, bars }) {
  const three = /^3/.test(metre), beat = metre.endsWith('/8') ? 1.5 : metre.endsWith('/2') ? 2 : 1, half = three ? L : L / 2, s = { fill16: [], fill8: [], mel: [], long2: [], dot1: [], short1: [], left: [] }, rhythms = [], lefts = [], cells = [], leads = [];
  for (const b of bars) {
    const struck = b.filter((n) => !n.tied), grid = (step) => new Set(struck.map((n) => Math.round(n.on / step)).filter((k) => k * step < L && struck.some((n) => near(n.on, k * step)))).size / (L / step);
    const top = [...struck.filter((n) => n.hand === 'R').reduce((m, n) => { const k = Math.round(n.on * 4) / 4; return m.set(k, m.has(k) && m.get(k).midi > n.midi ? m.get(k) : n); }, new Map()).entries()].sort((x, y) => x[0] - y[0]), hands = top.map(([t]) => t), sung = top.filter(([t, n]) => !b.some((x) => x.hand === 'R' && x.on < t - 0.02 && x.on + x.dur > t + 0.02 && x.midi > n.midi)), ons = sung.map(([t]) => t), two = sung.find(([t]) => t === beat);
    s.fill16.push(grid(0.25)); s.fill8.push(grid(0.5)); s.mel.push(hands.length / L);
    s.long2.push(Number(Boolean(two) && (ons.find((t) => t > beat) ?? L) >= 2.5 * beat)); // struck on beat 2, nothing more before the middle of beat 3
    s.dot1.push(Number(ons.includes(0) && !ons.some((t) => t > 0 && t < 0.75 * beat) && ons.includes(0.75 * beat)));
    s.short1.push(Number(ons.includes(0) && !ons.some((t) => t > 0 && t < beat * 1.5) && ons.includes(beat * 1.5)));
    rhythms.push(ons.join()); for (let t = 0; t < L; t += beat) cells.push(ons.filter((x) => x >= t && x < t + beat).map((x) => x - t).join());
    const low = [...new Set(struck.filter((n) => n.hand === 'L').map((n) => Math.round(n.on * 4) / 4))]; lefts.push(low.join());
    for (let t = 0; t < L; t += half) { const n = (l) => l.filter((x) => x >= t && x < t + half).length, d = n(hands) - n(low); leads.push(Math.abs(d) < 2 ? 0 : Math.sign(d)); }
  }
  // Groups of running notes in one voice, one beat (two in eighths): how many follow the two commonest ways up and down, and in how many different voices the commonest one is heard.
  const groups = [], size = beat === 1.5 ? 1.5 : 1, step = size === 1.5 ? 0.5 : 0.25;
  for (const b of bars) for (const v of new Set(b.map((n) => n.voice))) for (let t = 0; t < L; t += size) {
    const run = Array.from({ length: Math.round(size / step) }, (_, k) => b.filter((n) => n.voice === v && !n.tied && near(n.on, t + k * step)));
    if (run.every((x) => x.length === 1)) groups.push({ v, way: run.slice(1).map((x, k) => Math.sign(x[0].midi - run[k][0].midi)).join() });
  }
  const share = (l, k) => { const c = {}; for (const x of l) c[x] = (c[x] ?? 0) + 1; return Object.values(c).sort((a, b) => b - a).slice(0, k).reduce((a, b) => a + b, 0) / l.length; }, ones = leads.filter(Boolean);
  return { ...Object.fromEntries(Object.entries(s).filter(([, l]) => l.length).map(([k, l]) => [k, mean(l)])), distinct: new Set(rhythms).size / rhythms.length, two_bars: share(rhythms, 2), two_cells: share(cells, 2), left_two: share(lefts, 2), led_left: ones.filter((x) => x < 0).length / Math.max(1, ones.length), motif: share(groups.map((x) => x.way), 2) || 0, swaps: ones.filter((x, i) => i && x !== ones[i - 1]).length / bars.length };
}
const row = (name, list) => { const keys = Object.keys(list[0]); return `${name.padEnd(30)} ${String(list.length).padStart(3)} ${keys.map((k) => mean(list.map((m) => m[k])).toFixed(2).padStart(9)).join('')}`; };
export const KINDS = { allemande: /allemande/i, courante: /courante/i, sarabande: /sarabande/i, minuet: /men?uet/i, gavotte: /gavotte/i, bourree: /bour+[eé]+/i, gigue: /gigue/i };
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, folders = args.filter((a) => !a.startsWith('--')), seeds = Number(opt('seeds', 12));
  for (const g of opt('genres', Object.keys(KINDS).join()).split(',')) {
    const mine = Array.from({ length: seeds }, (_, i) => { const s = genreSettings(g, { seed: i + 1 }); const c = genreFiguration(g); return measure(ours(figurate(generate(s).exercise, { ...c, patterns: c.patterns.filter((id) => FIGURATION_BY_ID[id].group !== 'ornament') }))); }); // ornaments are signs in the tables, not notes
    console.log(`\n${g.padEnd(30)}   n ${Object.keys(mine[0]).map((k) => k.padStart(9)).join('')}`);
    console.log(row('ours', mine));
    for (const dir of folders) {
      const files = readdirSync(`${dir}/notes`).filter((f) => f.endsWith('.tsv') && KINDS[g].test(f) && !/double|agrement/i.test(f)), by = {};
      for (const f of files) { const t = table(`${dir}/notes/${f}`), m = measure(t); (by[t.metre] ??= []).push(m); if (args.includes('--each')) console.log(row(`  ${f.slice(0, 26)}`, [m])); }
      for (const [metre, l] of Object.entries(by)) console.log(row(`${dir.split('/').at(-1).slice(0, 20)} ${metre}`, l));
    }
  }
}
