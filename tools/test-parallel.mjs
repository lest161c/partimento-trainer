// node tools/test-parallel.mjs [processes] [filter] [--no-ui]: every test, spread over several processes; the long engine file is split by test names.
// The last part of a split file takes whatever the others do not name, so no test is left out. Writes runs/test-parallel.log.
import { spawn } from 'node:child_process';
import { globSync, mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2).filter((a) => a !== '--no-ui'), size = Math.min(6, Number(args[0] ?? 3)), filter = args[1] ?? '', ui = !process.argv.includes('--no-ui');
const LONG = { 'tests/engine/engine.test.js': ['an exercise with an error', 'every block appears', 'random settings give', 'related keys last|combinations work'], 'tests/shared.test.js': [], 'tests/combinations.test.js': ['everything ticked: no warning'] };
for (const l of ['romantic', 'baroque', 'renaissance', 'impressionist']) { LONG[`tests/forms/${l}.test.js`] = ['every form at every length']; LONG[`tests/languages/${l}.test.js`] = ['random settings']; }
const files = globSync('tests/**/*.test.js').map((f) => f.replaceAll('\\', '/')).filter((f) => f.includes(filter) && (ui || !f.startsWith('tests/ui/')));
const jobs = files.flatMap((f) => { const parts = LONG[f] ?? []; return parts.length ? [...parts.map((p) => [`--test-name-pattern=${p}`, f]), [`--test-skip-pattern=${parts.join('|')}`, f]] : [[f]]; });
const first = (j) => (/engine|combin|forms|languages/.test(j.at(-1)) ? 0 : 1);
jobs.sort((a, b) => first(a) - first(b));
const all = [], t0 = Date.now();
let pass = 0, bad = 0;
await Promise.all(Array.from({ length: size }, async () => {
  for (let j; (j = jobs.shift());) await new Promise((done) => {
    const p = spawn(process.execPath, ['--test', '--test-reporter=tap', ...j]); let text = '';
    p.stdout.on('data', (d) => { text += d; }); p.stderr.on('data', (d) => { text += d; });
    p.on('close', (code) => {
      const n = (k) => Number(new RegExp(`^# ${k} (\\d+)`, 'm').exec(text)?.[1] ?? 0);
      pass += n('pass'); bad += n('fail') || (code ? 1 : 0); all.push(`##### ${j.join(' ')}\n${text}`);
      if (code) console.log(`FAILED ${j.join(' ')}\n${text.split('\n').filter((l) => /^\s*(not ok|error:)/.test(l)).join('\n')}`);
      done();
    });
  });
}));
mkdirSync('runs', { recursive: true }); writeFileSync('runs/test-parallel.log', all.join('\n'));
console.log(`pass ${pass}, fail ${bad}, ${Math.round((Date.now() - t0) / 1000)} s`);
process.exitCode = bad ? 1 : 0;
