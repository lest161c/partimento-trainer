// node tools/generate.mjs [--settings file.json] [--seed n] [--out dir]
import fs from 'node:fs';
import path from 'node:path';
import { generate } from '../src/generate.js';
import { toMusicXml } from '../src/xml/index.js';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const file = arg('settings'), seed = arg('seed'), out = arg('out', 'runs/generate');
const input = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
if (seed !== undefined) input.seed = Number(seed);
const { exercise, report, issues, attempts } = generate(input);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'exercise.json'), JSON.stringify(exercise, null, 1));
fs.writeFileSync(path.join(out, 'exercise.musicxml'), toMusicXml(exercise));
for (const i of issues) console.log(`settings: ${i.message}`);
console.log(`${exercise.title}, ${exercise.bars} bars, attempt ${attempts}, ${report.errors} errors, ${report.warnings} warnings`);
for (const b of exercise.blocks) console.log(`  ${b.relation.padEnd(4)} ${b.role.padEnd(10)} ${b.label} (${b.variant})`);
for (const d of exercise.plan.drills) console.log(`  drilled: ${d.id} ${d.statements}x in ${d.keys.join(', ')}, bars ${d.bars.join(', ')}`);
if (exercise.plan.dropped.length) console.log(`  dropped: ${exercise.plan.dropped.join(', ')}`);
for (const f of report.findings) if (f.severity !== 'info') console.log(`  ${f.severity} ${f.rule}: ${f.message}`);
