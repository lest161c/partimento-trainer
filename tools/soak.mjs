// node tools/soak.mjs [n] [first]: random settings through generate; success rate, attempts, rules, unseen combinations.
import { generate } from '../src/generate.js';
import { BLOCKS } from '../src/shared/catalogue.js';
import { METRES } from '../src/shared/constants.js';
import { randomSettings } from '../tests/engine/verify.js';

const n = Number(process.argv[2] ?? 500), first = Number(process.argv[3] ?? 0);
const errors = new Map(), warnings = new Map(), attempts = new Map(), seen = new Set(), times = [], failed = [];
const add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
let clean = 0, impossible = 0;
for (let i = first; i < first + n; i++) {
  const t = performance.now();
  let r;
  try { r = generate(randomSettings(i)); } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; impossible++; failed.push(`${i} no solution`); continue; }
  times.push(performance.now() - t);
  add(attempts, r.attempts);
  if (r.report.ok) clean++; else failed.push(`${i} ${[...new Set(r.report.findings.filter((f) => f.severity === 'error').map((f) => f.rule))].join(',')}`);
  for (const f of new Set(r.report.findings.filter((x) => x.severity !== 'info').map((x) => `${x.severity[0]}${x.rule}`))) add(f[0] === 'e' ? errors : warnings, f.slice(1));
  for (const b of r.exercise.blocks) seen.add(`${b.id} ${b.key.mode} ${r.exercise.metre}`);
}
times.sort((a, b) => a - b);
const show = (m) => [...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
console.log(`${clean} of ${n} without errors (${((100 * clean) / n).toFixed(1)} %), ${impossible} without a solution`);
console.log(`ms per exercise: median ${Math.round(times[times.length >> 1])}, 95 % ${Math.round(times[Math.floor(times.length * 0.95)])}, longest ${Math.round(times.at(-1))}`);
console.log(`attempts needed: ${show(attempts)}\nerrors: ${show(errors)}\nwarnings: ${show(warnings)}`);
if (failed.length) console.log(`failed: ${failed.slice(0, 40).join('; ')}`);
const missing = BLOCKS.filter((b) => b.kind === 'pattern').flatMap((b) => b.modes.flatMap((m) => Object.keys(METRES).map((k) => `${b.id} ${m} ${k}`))).filter((k) => !seen.has(k));
console.log(`never seen: ${missing.join(', ') || 'nothing'}`);
