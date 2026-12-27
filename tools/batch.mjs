// node tools/batch.mjs [n] [first] [workers]: random settings through generate, one line each in runs/batch.csv.
// node tools/batch.mjs [n] [first] [workers] <language>: the same in one harmonic language, runs/batch-<language>.csv.
// node tools/batch.mjs presets: every preset in every key of its mode with seeds 1 to 5, in runs/presets.csv.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { DEFAULT_SETTINGS, PRESETS, TONICS } from '../src/shared/constants.js';
import { randomSettings } from '../tests/engine/verify.js';

const COLUMNS = ['case', 'key', 'metre', 'bars', 'style', 'difficulty', 'voices', 'blocks', 'ok', 'attempts', 'repaired', 'ms', 'warnings', 'rejected_for', 'warning_rules', 'dropped'];
const presetCases = PRESETS.flatMap((p) => (p.mode ? [p.mode] : ['major', 'minor']).flatMap((mode) => TONICS[mode].flatMap((tonic) => [1, 2, 3, 4, 5].map((seed) => ({ ...DEFAULT_SETTINGS, ...p.set, key: { tonic, mode }, seed })))));
const language = workerData?.language ?? process.argv[5] ?? 'baroque';
const presets = process.argv[2] === 'presets' || workerData?.presets;
function row(i) {
  const s = presets ? presetCases[i] : randomSettings(i, language), t = performance.now();
  let r = null, rejected;
  try { r = generate(s); rejected = r.rejected; } catch (e) { if (e.code !== 'NO_SOLUTION') throw new Error(`case ${i}: ${e.stack}`); rejected = e.rejected; }
  const rules = (list) => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) ?? 0) + 1); return [...m].map(([k, v]) => `${k}:${v}`).join(' '); };
  return [i, `${s.key.tonic} ${s.key.mode}`, s.metre, s.bars, s.style, s.difficulty, s.texture.voices, [...new Set(s.blocks.map((b) => b.id))].join(' '),
    r?.report.ok ? 1 : 0, r?.attempts ?? rejected.length, r?.repaired ? 1 : 0, Math.round(performance.now() - t), r?.report.warnings ?? '',
    rules(rejected.flatMap((x) => x.rules)), rules((r?.report.findings ?? []).filter((f) => f.severity === 'warning').map((f) => f.rule)), (r?.exercise.plan.dropped ?? []).join(' ')];
}
if (!isMainThread) {
  parentPort.on('message', (i) => parentPort.postMessage(row(i)));
} else {
  const n = presets ? presetCases.length : Number(process.argv[2] ?? 2000), first = Number(process.argv[3] ?? 0), size = Math.min(4, Number(process.argv[4] ?? 4));
  const rows = [];
  let next = first;
  await Promise.all(Array.from({ length: size }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { presets, language } }), give = () => { if (next < first + n) w.postMessage(next++); else w.terminate().then(done); };
    w.on('message', (r) => { rows.push(r); give(); });
    w.on('error', fail);
    give();
  })));
  rows.sort((a, b) => a[0] - b[0]);
  const root = fileURLToPath(new URL('..', import.meta.url));
  mkdirSync(`${root}runs`, { recursive: true });
  writeFileSync(`${root}runs/${presets ? 'presets' : language === 'baroque' ? 'batch' : `batch-${language}`}.csv`, [COLUMNS, ...rows].map((r) => r.join(',')).join('\n') + '\n');
  const col = (name) => rows.map((r) => r[COLUMNS.indexOf(name)]), share = (k) => `${k} of ${n} (${((100 * k) / n).toFixed(1)} %)`;
  const count = (list, once) => { const m = new Map(); for (const cell of list) for (const x of cell.split(' ').filter(Boolean)) { const [k, v] = x.split(':'); m.set(k, (m.get(k) ?? 0) + (once ? 1 : Number(v))); } return [...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'; };
  const ms = col('ms').sort((a, b) => a - b), q = (p) => ms[Math.min(n - 1, Math.floor(n * p))];
  console.log(`without errors: ${share(col('ok').filter(Boolean).length)}; no attempt rejected: ${share(rows.filter((r) => r[8] && !r[13]).length)}; repaired: ${col('repaired').filter(Boolean).length}`);
  console.log(`ms: median ${q(0.5)}, 95 % ${q(0.95)}, 99 % ${q(0.99)}, longest ${ms.at(-1)}`);
  console.log(`rejected attempts by rule: ${count(col('rejected_for'))}`);
  console.log(`exercises with a warning, by rule: ${count(col('warning_rules'), true)}`);
  const failed = rows.filter((r) => !r[8]);
  if (failed.length) console.log(`failed: ${failed.slice(0, 40).map((r) => `${r[0]} ${r[13]}`).join('; ')}`);
}
