// Every pattern and every link can be set in its number of voices by the small reference voicer, which knows nothing of the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('every pattern and link can be voiced', () => {
  const out = spawnSync(process.execPath, [fileURLToPath(new URL('../../tools/validate-patterns.mjs', import.meta.url))], { encoding: 'utf8' }).stdout;
  assert.match(out, /\d+ pattern realisations checked, 0 problems/, out.split('\n').filter((l) => l.startsWith('FAIL')).join('\n'));
});
