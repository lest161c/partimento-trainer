// Broad tests of one harmonic language; one file per language calls this, so that they run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../src/generate.js';
import { BLOCKS } from '../../src/shared/catalogue.js';
import { randomSettings, verify } from '../engine/verify.js';

const plain = (language, block, more) => generate({ language, seed: 3, difficulty: 4, blocks: [{ id: block, weight: 2 }], upperDiminution: 'none', modulation: { enabled: false }, texture: { voices: 4 }, ...more });
export function testLanguage(language) {
  test(`${language}: every block is composed without errors in each of its modes, in 4/4 and 3/4`, () => {
    for (const b of BLOCKS.filter((q) => q.languages?.includes(language))) for (const mode of b.modes) for (const metre of ['4/4', '3/4']) {
      const { exercise, report } = plain(language, b.id, { key: { tonic: mode === 'major' ? 'E' : 'G', mode }, metre, bars: 16 });
      assert.ok(report.ok && exercise.blocks.some((q) => q.id === b.id), `${b.id} ${mode} ${metre}`);
    }
  });
  test(`${language}: random settings`, () => {
    let solved = 0;
    for (let i = 200; i < 225; i++) {
      let r;
      try { r = generate(randomSettings(i, language)); } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; continue; }
      solved++;
      assert.equal(r.report.errors, 0);
      const wanted = verify(r.exercise).filter((f) => language !== 'impressionist' || !/^(parallel_|harmony_match)/.test(f.rule)); // there parallels are meant, and the checker judges them
      assert.deepEqual(wanted, [], `case ${i}`);
    }
    assert.ok(solved >= 24, `${solved} of 25`);
  });
}
