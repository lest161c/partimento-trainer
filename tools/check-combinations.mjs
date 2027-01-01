// node tools/check-combinations.mjs [seeds] [id ...]: composes every version of every combination and names those with a warning,
// a mistake or a block that found no place. Uses several processes.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { COMBINATIONS, versionSettings, versionsOf } from '../src/shared/combinations.js';
import { playOf } from '../src/figuration/scenes.js';

const KEYS = { major: ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb'], minor: ['A', 'D', 'E', 'G', 'C', 'B'] };
export function* jobs(seeds, only = []) {
  let n = 0;
  for (const x of COMBINATIONS) if (!only.length || only.includes(x.id)) for (const v of versionsOf(x)) for (let i = 0; i < seeds; i++, n++) { const keys = x.keys ?? KEYS[v.mode]; yield { n, x, v, tonic: keys[(n + i) % keys.length], seed: seedOf(x, v, 100 + n) }; }
}
/** A seed that draws the way of playing of this version, as on the page: the tune depends on it. */
function seedOf(x, v, seed) { for (let s = seed; v.play && s < seed + 90000; s += 1000) if (playOf(versionSettings(x, v, { tonic: 'C', seed: s }))?.id === v.play.id) return s; return seed; }
/** @returns {string|null} what is wrong with it */
export function fault({ x, v, tonic, seed }) {
  const s = versionSettings(x, v, { tonic, seed }), told = normaliseSettings(s).issues.filter((i) => i.severity !== 'info');
  const name = `${x.id} | ${v.blocks.join(' ')} | ${v.shape.form}:${v.shape.bars} ${v.metre} ${tonic} ${v.mode}${v.way ? ` ${v.way}` : ''}${v.play ? ` ${v.play.id} ${seed}` : ''}`;
  if (told.length) return `${name}: ${told.map((i) => i.id)}`;
  try {
    const r = generate(s), lost = r.exercise.plan.dropped.filter((d) => !d.startsWith('relaxed'));
    return r.report.errors ? `${name}: mistakes` : lost.length ? `${name}: no place for ${lost}` : null;
  } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; return `${name}: no solution`; }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [seeds = '1', ...only] = process.argv.slice(2), part = process.env.PART?.split('/').map(Number);
  if (part) { let n = 0; for (const j of jobs(+seeds, only)) if (j.n % part[1] === part[0]) { n++; const f = fault(j); if (f) process.send({ f }); } process.send({ n }, () => process.exit()); } else {
    const many = Math.max(1, Math.min(8, availableParallelism() >> 1)), faults = []; let n = 0;
    await Promise.all(Array.from({ length: many }, (_, i) => new Promise((ok, no) => { fork(fileURLToPath(import.meta.url), process.argv.slice(2), { env: { ...process.env, PART: `${i}/${many}` } }).on('message', (m) => { if (m.f) faults.push(m.f); else n += m.n; }).on('exit', (code) => (code ? no(new Error('a part failed')) : ok())); })));
    console.log(`${n} exercises from ${COMBINATIONS.length} combinations, ${faults.length} with a fault`);
    for (const f of faults.sort()) console.log(f);
    process.exitCode = faults.length ? 1 : 0;
  }
}
