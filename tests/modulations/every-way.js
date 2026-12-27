// Broad tests of the ways of modulating in one harmonic language; one file per language calls this, so that they run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../src/generate.js';
import { check } from '../../src/check/index.js';
import { LANGUAGES } from '../../src/shared/languages.js';
import { MEANS, meansFor, meansOf, relationsFor } from '../../src/shared/modulations.js';
import { rng } from '../../src/shared/random.js';
import { randomSettings, verify } from '../engine/verify.js';

const links = (ex) => ex.blocks.filter((b) => b.role === 'modulation');
const wish = (language, means, mode, targets) => ({ language, seed: 11, difficulty: 5, bars: 16, key: { tonic: mode === 'major' ? 'D' : 'A', mode }, metre: '4/4', texture: { voices: 4 },
  blocks: [...new Set([LANGUAGES[language].defaultBlocks[0], LANGUAGES[language].closings[0]])].map((id) => ({ id, weight: 2 })), modulation: { enabled: true, targets, count: 'auto', means } });

export function testWays(language) {
  const made = new Map();
  test(`${language}: every way is composed in each mode it reaches, and is named rightly`, () => {
    for (const m of meansFor(language)) for (const mode of ['major', 'minor']) {
      const targets = m.reach[mode].filter((r) => relationsFor(language, mode).includes(r)).slice(0, 2);
      if (!targets.length) continue;
      const { exercise: ex, report } = generate(wish(language, [m.id], mode, targets));
      assert.equal(report.errors, 0, `${m.id} ${mode}`);
      assert.ok(links(ex).some((b) => meansOf(b.variant) === m.id), `${m.id} ${mode} is missing: ${ex.plan.dropped}`);
      assert.deepEqual(verify(ex).filter((f) => language !== 'impressionist' || !/^(parallel_|harmony_match)/.test(f.rule)), [], `${m.id} ${mode}`);
      made.set(m.id, ex);
    }
  });
  test(`${language}: a way under the name of another one is found out`, () => {
    // The names are exchanged while the notes stay: at least the ways with an unmistakable chord must notice it.
    for (const [id, ex] of made) for (const name of ['aug6', 'dim7', 'neapolitan', 'augmented', 'tenorclausula', 'phrygianclausula', 'prinner', 'risingfour', 'wholetone'].filter((x) => x !== id)) {
      const copy = structuredClone(ex), link = links(copy).find((b) => meansOf(b.variant) === id);
      link.variant = link.variant.replace(/\/.*/, `/${name}`);
      const findings = check(copy).findings.filter((f) => f.rule === 'modulation_means' && f.severity === 'error');
      if (!(id === 'mediant' && name === 'direct')) assert.ok(findings.length, `${id} passed as ${name}`);
    }
  });
  test(`${language}: left to itself, it stays with its own ways, keys and difficulty`, () => {
    let solved = 0;
    for (let i = 0; i < 14; i++) {
      const s = randomSettings(700 + i, language), r = rng(i, 'ways'), own = relationsFor(language, s.key.mode);
      s.modulation = { ...s.modulation, targets: own.filter(() => r.next() < 0.6), means: 'auto' };
      let x;
      try { x = generate(s); } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; continue; }
      solved++;
      assert.equal(x.report.errors, 0, `case ${i}`);
      assert.deepEqual(verify(x.exercise).filter((f) => language !== 'impressionist' || !/^(parallel_|harmony_match)/.test(f.rule)), [], `case ${i}`);
      for (const b of links(x.exercise)) { const m = MEANS.find((q) => q.id === meansOf(b.variant)); assert.ok(m.languages.includes(language), `${m.id} in ${language}`); assert.ok(m.difficulty <= Math.max(2, s.difficulty), `${m.id} at level ${s.difficulty}`); }
    }
    assert.ok(solved >= 13, `${solved} of 14`);
  });

}
