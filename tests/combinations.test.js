// More blocks than fit are a pool: every exercise draws a few that go together, and nothing is reported as lost. SPEC-PRACTICE.md 11.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/generate.js';
import { BLOCKS, BLOCK_BY_ID, inLanguage } from '../src/shared/catalogue.js';
import { LANGUAGES } from '../src/shared/languages.js';
import { MEANS, relationsFor } from '../src/shared/modulations.js';
import { STYLES, stylesOf } from '../src/shared/constants.js';
import { COMBINATIONS, combinationSettings, drawCombination } from '../src/shared/combinations.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { formsFor, planOf } from '../src/shared/forms.js';

const everything = (language, mode, more = {}) => { const style = stylesOf(language)[0]; return { language, style, metre: STYLES[style].metres[0], bars: 16, key: { tonic: mode === 'major' ? 'G' : 'D', mode }, form: { id: 'auto', returns: 'same' }, surplus: 'draw',
  blocks: BLOCKS.filter((b) => inLanguage(b.id, language)).map((b) => ({ id: b.id, weight: 2 })), modulation: { enabled: true, targets: relationsFor(language, mode), count: 'auto', means: MEANS.filter((m) => m.languages.includes(language) && m.reach[mode].length).map((m) => m.id) }, texture: { voices: 4 }, ...more }; };
const lost = (r) => r.exercise.plan.dropped.filter((d) => !d.startsWith('relaxed'));
const names = (r) => r.exercise.settings.blocks.map((b) => b.id).join(' ');

test('everything ticked: no warning, no block without a place, a close at the end, another choice each time', () => {
  for (const language of Object.keys(LANGUAGES)) for (const mode of ['major', 'minor']) {
    const seen = new Set();
    for (const bars of [8, 16, 32]) for (let seed = 1; seed <= 4; seed++) {
      const s = everything(language, mode, { bars, seed }), told = normaliseSettings(s).issues.filter((i) => i.severity !== 'info' && i.control !== 'voices');
      assert.deepEqual(told, [], `${language} ${mode} ${bars}`);
      const r = generate(s); seen.add(names(r));
      assert.deepEqual(lost(r), [], `${language} ${mode} ${bars} ${seed}: ${names(r)}`); assert.equal(r.report.errors, 0);
    }
    assert.ok(seen.size >= 5, `${language} ${mode}: ${[...seen]}`);
  }
});
test('everything ticked, in every form', () => {
  for (const language of Object.keys(LANGUAGES)) for (const f of formsFor(language)) {
    const bars = planOf(f, 16) ? 16 : 24, r = generate(everything(language, f.id === 'strains' ? 'major' : 'minor', { bars, metre: '4/4', form: { id: f.id, returns: 'same' }, seed: 5 }));
    assert.deepEqual(lost(r), [], `${language} ${f.id}: ${names(r)}`);
  }
});
test('the same seed draws the same; focus counts; without the field old links stay as they were', () => {
  const s = everything('baroque', 'major', { seed: 9 });
  assert.deepEqual(generate(s).exercise.notes, generate(s).exercise.notes);
  let much = 0; for (let seed = 1; seed <= 20; seed++) if (normaliseSettings({ ...s, seed, blocks: s.blocks.map((b) => (b.id === 'sch_fonte' ? { ...b, weight: 3 } : b)) }).settings.blocks.some((b) => b.id === 'sch_fonte')) much++;
  let normal = 0; for (let seed = 1; seed <= 20; seed++) if (normaliseSettings({ ...s, seed }).settings.blocks.some((b) => b.id === 'sch_fonte')) normal++;
  assert.ok(much > normal, `${much} ${normal}`);
  const { surplus, ...old } = s, n = normaliseSettings(old);
  assert.ok(n.issues.some((i) => i.id === 'too_many_blocks')); assert.deepEqual(n.settings.blocks.slice(0, 2).map((b) => b.id), ['ro_up', 'ro_down']);
});
test('a small odd choice is respected, a large one without any stored combination still gets a close', () => {
  const few = [{ id: 'ro_up', weight: 2 }, { id: 'sch_comma', weight: 2 }];
  assert.deepEqual(normaliseSettings({ blocks: few, surplus: 'draw', seed: 3 }).settings.blocks, few);
  const odd = ['ro_up', 'seq_chromatic', 'sch_comma', 'ped_dominant', 'cad_double'].map((id) => ({ id, weight: 2 }));
  for (let seed = 1; seed < 9; seed++) { const n = normaliseSettings({ blocks: odd, bars: 12, surplus: 'draw', seed }).settings.blocks; assert.ok(n.length >= 2 && n.some((b) => BLOCK_BY_ID[b.id].closes), JSON.stringify(n)); }
});
test('one version of every combination is composed whole', () => {
  const bad = COMBINATIONS.filter((x) => { const r = generate(combinationSettings(x.id, { seed: 21 })); return lost(r).length || r.report.errors; });
  assert.deepEqual(bad.map((x) => x.id), []);
  assert.notEqual(drawCombination({ seed: 4 }), drawCombination({ seed: 4, not: drawCombination({ seed: 4 }) }));
  for (let seed = 0; seed < 20; seed++) assert.equal(COMBINATIONS.find((x) => x.id === drawCombination({ language: 'romantic', category: 'keys', seed })).language, 'romantic');
});
