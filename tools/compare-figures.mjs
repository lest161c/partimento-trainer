// Figures computed from the parts against the printed ones: node tools/compare-figures.mjs <folder of MusicXML> [--kinds 15] [--each] [--half a|b] [--show file]
// The printed figures are left out, computed anew, and both are compared by what they mean to the library (readChords), not by how they are written.
// Half a is what the weights were found with, half b was never used for that. Needs scores of your own; none belong to the project.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { describe, readScore } from '../src/import/index.js';
import { WEIGHTS, chordsOf, meaning, readChords, writeFigures } from '../src/import/harmony.js';
import { material } from '../src/import/reduce.js';
import { STEPS } from '../src/shared/pitch.js';

/** The scores of a folder; those of its subfolders only if it has none itself. */
export const filesIn = (folder) => { const list = (recursive) => readdirSync(folder, { recursive }).map((f) => join(folder, String(f))).filter((f) => /\.(musicxml|xml|mxl)$/i.test(f) && statSync(f).isFile()).sort(); const own = list(false); return own.length ? own : list(true); };
/** By the letters of the name, so that a file stays in its half. */
export const halfOf = (file) => { let h = 7; for (const c of file.replace(/.*[\\/]/, '').replace(/^(BWV_\d+\.\d+)a/, '$1b')) /* two versions of one chorale stay together */ h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h >>> 3) % 2 ? 'b' : 'a'; };

/** Every usable section with printed figures, ready to be read again and again. */
export async function casesOf(file) {
  const score = await readScore(readFileSync(file), file), d = describe(score), out = [];
  if (!d.basses[0]?.figured) return out;
  for (const s of d.sections) for (let from = s.from; s.usable && from <= s.to; from += 96) {
    let m; try { m = material(score, { bass: d.basses[0].id, from, to: Math.min(s.to, from + 95) }); } catch { continue; }
    if (m.figures.size < m.x.length / m.x.full / 2 || !m.upper.length) continue; // a passage that nobody figured says nothing
    out.push({ file, bass: m.line, upper: m.upper, metre: m.x.metre, fifths: m.sig, figures: m.figures, end: m.x.length, printed: readChords(m.line, m.figures, m.x.metre, m.sig, m.x.length), bare: readChords(m.line, new Map(), m.x.metre, m.sig, m.x.length), barOf: m.barOf, full: m.x.full });
  }
  return out;
}
const SIGNS = { '-2': 'bb', '-1': 'b', 0: 'n', 1: '#', 2: '##' };
/** At every bass note and every change of chord in either reading. */
export function compare(c, weights = WEIGHTS) {
  const figures = writeFigures(c.bass, chordsOf(c, weights), c.metre, c.fifths), mine = readChords(c.bass, figures, c.metre, c.fifths, c.end);
  const times = [...new Set([...c.printed, ...mine].map((h) => h.start))].sort((a, b) => a - b), at = (list, t) => list.findLast((h) => h.start <= t), rows = [];
  for (const t of times) {
    const a = at(c.printed, t), b = at(mine, t);
    if (!a || !b) continue;
    const p = meaning(a).split(','), q = meaning(b).split(','), same = meaning(a) === meaning(b), near = same || p.every((x) => q.includes(x)) || q.every((x) => p.includes(x));
    const heard = [...new Set(c.upper.filter((n) => n.start <= t && n.start + n.dur > t).map((n) => String(STEPS.indexOf(n.pitch.step) * 5 + n.pitch.alter + 2)))], fits = (x) => heard.every((h) => x.includes(h));
    const name = (h, f) => { const text = f.get(h.start) ?? '–'; return text + (h.start < t ? ' (held)' : ''); };
    // what the bass alone would give, for a fair judgement
    const plain = at(c.bare, t), bare = Boolean(plain) && meaning(plain) === meaning(a);
    rows.push({ t, same, near, bare, figured: Boolean(a.start === t && c.figures.get(t)), mine: !same && fits(q) && !fits(p), theirs: !same && fits(p) && !fits(q), kind: `${name(a, c.figures)}  but computed  ${name(b, figures)}`, bar: c.barOf(t), beat: (t % c.full) / 960 });
  }
  return { rows, figures, mine };
}

async function work(files, { show }) {
  const out = [];
  for (const file of files) {
    let cases = []; try { cases = await casesOf(file); } catch { continue; }
    for (const c of cases) {
      const { rows } = compare(c);
      out.push({ file, n: rows.length, same: rows.filter((r) => r.same).length, near: rows.filter((r) => r.near).length, bare: rows.filter((r) => r.bare).length, figured: rows.filter((r) => r.figured).length, hit: rows.filter((r) => r.figured && r.same).length, moved: rows.filter((r) => !r.bare).length, found: rows.filter((r) => !r.bare && r.same).length, mine: rows.filter((r) => r.mine).length, theirs: rows.filter((r) => r.theirs).length, bad: rows.filter((r) => !r.same).map((r) => ({ kind: r.kind, near: r.near, bar: r.bar, beat: r.beat })) });
      if (show) for (const r of rows) if (!r.same) console.log(`bar ${r.bar} beat ${r.beat + 1}: printed ${r.kind}`);
    }
  }
  return out;
}
if (!isMainThread && workerData?.compareFigures) parentPort.postMessage(await work(workerData.files, workerData));
else if (isMainThread && process.argv[1]?.endsWith('compare-figures.mjs')) {
  const args = process.argv.slice(2), option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; }, flag = (name) => { const i = args.indexOf(name); return i >= 0 && Boolean(args.splice(i, 1)); };
  const kinds = Number(option('--kinds') ?? 15), half = option('--half'), show = option('--show'), each = flag('--each'), folder = args[0];
  if (!folder) { console.error('node tools/compare-figures.mjs <folder> [--kinds 15] [--each] [--half a|b] [--show file]'); process.exit(1); }
  const files = filesIn(folder).filter((f) => (!half || halfOf(f) === half) && (!show || f.includes(show)));
  let results;
  if (show) results = await work(files, { show });
  else results = (await Promise.all([0, 1, 2, 3].map((k) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { compareFigures: true, files: files.filter((_, i) => i % 4 === k) } }); w.once('message', done); w.once('error', fail); })))).flat();
  const sum = (list, key) => list.reduce((s, r) => s + r[key], 0), percent = (a, b) => `${((100 * a) / (b || 1)).toFixed(1)} %`;
  for (const [name, list] of [['half a', results.filter((r) => halfOf(r.file) === 'a')], ['half b', results.filter((r) => halfOf(r.file) === 'b')], ['all', results]]) if (list.length) console.log(`${name.padEnd(7)} ${new Set(list.map((r) => r.file)).size} files, ${sum(list, 'n')} places: the same chord ${percent(sum(list, 'same'), sum(list, 'n'))}, the same or one holds all notes of the other ${percent(sum(list, 'near'), sum(list, 'n'))}`);
  console.log(`for comparison: the bass without any figure has the same chord in ${percent(sum(results, 'bare'), sum(results, 'n'))}; where the print differs from that the computed chord is right in ${percent(sum(results, 'found'), sum(results, 'moved'))}, at printed figures in ${percent(sum(results, 'hit'), sum(results, 'figured'))}`);
  const apart = sum(results, 'n') - sum(results, 'same');
  console.log(`where they differ: only the computed chord holds all that sounds there ${percent(sum(results, 'mine'), apart)}, only the printed one ${percent(sum(results, 'theirs'), apart)}`);
  if (each) for (const r of results.sort((a, b) => a.same / a.n - b.same / b.n)) console.log(percent(r.same, r.n).padStart(8), relative(folder, r.file));
  const count = new Map();
  for (const r of results) for (const b of r.bad) { const k = count.get(b.kind) ?? count.set(b.kind, { n: 0, where: [] }).get(b.kind); k.n++; if (k.where.length < 3) k.where.push(`${relative(folder, r.file).replace(/\.\w+$/, '')} bar ${b.bar} beat ${b.beat + 1}`); }
  for (const [kind, k] of [...count].sort((a, b) => b[1].n - a[1].n).slice(0, kinds)) console.log(String(k.n).padStart(5), `printed ${kind}`.padEnd(52), k.where.join('; '));
}
