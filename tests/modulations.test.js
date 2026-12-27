// The table of ways of modulating against the patterns, and what the settings make of a choice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MEANS, MEANS_BY_ID, isLink, meansFor, meansOf, relationLabel, relationOf, relationsFor, writable } from '../src/shared/modulations.js';
import { LINKS } from '../src/engine/pattern-links.js';
import { EVIDENCE } from '../src/check/rules/modulation.js';
import { LANGUAGES } from '../src/shared/languages.js';
import { RELATIONS } from '../src/shared/constants.js';
import { normaliseSettings, parseTonic } from '../src/shared/settings.js';
import { generate } from '../src/generate.js';
import { modulationDrill } from '../src/ui/home.js';

const key = (tonic, mode) => ({ tonic: parseTonic(tonic), mode });

test('every way has patterns, evidence for the checker and a language', () => {
  const used = new Set(Object.values(LINKS).flat().map((v) => meansOf(`x/${v.id}`)));
  for (const m of MEANS) {
    if (m.id !== 'pivot') { assert.ok(used.has(m.id), `${m.id} has no pattern`); assert.ok(EVIDENCE[m.id], `${m.id} has no evidence`); }
    assert.ok(m.label && m.hint && m.languages.length && m.languages.every((l) => LANGUAGES[l]), m.id);
    for (const l of m.languages) assert.ok(['major', 'minor'].some((mode) => m.reach[mode].some((r) => relationsFor(l, mode).includes(r))), `${m.id} reaches nothing in ${l}`);
  }
  assert.deepEqual([...used].filter((id) => !MEANS_BY_ID[id]), []);
});
test('ways stand only where they belong', () => {
  const only = { aug6: 'romantic', neapolitan: 'romantic', dim7: 'romantic', augmented: 'romantic', fonte: 'baroque', monte: 'baroque', prinner: 'baroque', planing: 'impressionist', wholetone: 'impressionist', tenorclausula: 'renaissance', mutation: 'renaissance' };
  for (const [id, l] of Object.entries(only)) assert.deepEqual(MEANS_BY_ID[id].languages, [l], id);
  for (const l of Object.keys(LANGUAGES)) assert.ok(meansFor(l).length >= 6, l);
  for (const mode of ['major', 'minor']) { // the old keys are still there; the 16th century knows no remote ones
    assert.deepEqual(relationsFor('renaissance', mode).filter((r) => !RELATIONS[mode][r]), []);
    for (const l of Object.keys(LANGUAGES)) for (const r of LANGUAGES[l].targets[mode]) assert.ok(relationsFor(l, mode).includes(r), `${l} ${r}`);
  }
});
test('remote keys: names, and none beyond seven signs', () => {
  assert.equal(relationOf('major', 'fVI').degree, 'b6'); assert.equal(relationLabel('fVI'), '♭VI'); assert.equal(relationLabel('V'), 'V');
  assert.ok(writable(key('C', 'major'), 'fVI')); assert.ok(!writable(key('Db', 'major'), 'fVI'));
  assert.ok(isLink('mod_out') && !isLink('cad_simple'));
});
test('settings: a chosen way gets its key and voices, a strange one is taken out and explained', () => {
  const base = { language: 'romantic', key: { tonic: 'C', mode: 'major' }, difficulty: 4, texture: { voices: 4 } };
  const one = normaliseSettings({ ...base, modulation: { enabled: true, targets: ['V'], means: ['dim7'] } }).settings;
  assert.deepEqual(one.modulation.means, ['dim7']); assert.ok(one.modulation.targets.some((r) => MEANS_BY_ID.dim7.reach.major.includes(r)));
  const two = normaliseSettings({ ...base, texture: { voices: 2 }, modulation: { enabled: true, targets: ['V'], means: ['dim7', 'planing'] } });
  assert.deepEqual(two.settings.modulation.means, ['dim7']); assert.ok(two.settings.texture.voices >= MEANS_BY_ID.dim7.minVoices);
  for (const id of ['means_language', 'voices_for_means']) assert.ok(two.issues.some((i) => i.id === id || i.code === id), JSON.stringify(two.issues));
  assert.deepEqual(normaliseSettings(two.settings).settings, two.settings);
  assert.ok(!('means' in normaliseSettings({ ...base }).settings.modulation), 'old settings and links stay as they were');
});
test('the drills of the home page bring the chosen way', () => {
  for (const [l, id] of [['baroque', 'monte'], ['renaissance', 'cantizans'], ['romantic', 'neapolitan'], ['impressionist', 'planing']]) {
    const { exercise, report } = generate({ ...modulationDrill(l, [id]), seed: 4 });
    assert.equal(report.errors, 0, id); assert.ok(exercise.blocks.some((b) => isLink(b.id) && meansOf(b.variant) === id), id);
  }
});
