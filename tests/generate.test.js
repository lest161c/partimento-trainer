// The whole chain: settings to checked exercise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, generateWithVoicings } from '../src/generate.js';
import { check } from '../src/check/index.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { figureText } from '../src/engine/figures.js';
import { toMusicXml } from '../src/xml/index.js';
import { parseMusicXml } from '../src/xml/read.js';
import { randomSettings } from './engine/verify.js';

test('an exercise with an error is never returned', () => {
  let made = 0;
  for (let i = 90000; i < 90030; i++) {
    let r;
    try { r = generate(randomSettings(i)); } catch (e) { assert.equal(e.code, 'NO_SOLUTION'); assert.ok(e.rejected.length); continue; }
    made++;
    assert.equal(check(r.exercise).errors, 0, `case ${i}`);
    parseMusicXml(toMusicXml(r.exercise));
  }
  assert.ok(made >= 29);
});

test('the same settings give the same result', () => {
  const s = randomSettings(90100);
  assert.deepEqual(generate(s), generate(s));
});

test('settings that cannot be met end in NO_SOLUTION with reasons', () => {
  // one block of three bars that ends on 5, in minor, and a double cadence do not fill six long bars
  assert.throws(() => generate(randomSettings(22232)), (e) => e.code === 'NO_SOLUTION' && e.rejected.length > 0);
});

test('Cudworth cadence as closing on B flat and B is replaced with a message', () => {
  for (const tonic of ['Bb', 'B']) for (const mode of ['major', 'minor']) {
    const { settings, issues } = normaliseSettings({ key: { tonic, mode }, closing: 'sch_cudworth' });
    assert.equal(settings.closing, 'auto');
    assert.ok(issues.some((i) => i.id === 'closing_out_of_range' && i.control === 'closing'));
    assert.equal(generate({ key: { tonic, mode }, closing: 'sch_cudworth', bars: 12 }).report.errors, 0);
  }
  assert.equal(normaliseSettings({ closing: 'sch_cudworth' }).settings.closing, 'sch_cudworth');
});

test('blocks without a possible place are removed or moved with a message', () => {
  const ids = (x) => normaliseSettings(x).issues.map((i) => i.id);
  assert.ok(ids({ key: { tonic: 'C', mode: 'minor' }, bars: 8, blocks: [{ id: 'seq_rising_fifths', weight: 2 }] }).includes('block_needs_length'));
  assert.ok(ids({ key: { tonic: 'B', mode: 'major' }, modulation: { enabled: false }, blocks: [{ id: 'sch_cudworth', weight: 2 }] }).includes('block_out_of_range'));
  const three = { key: { tonic: 'D', mode: 'minor' }, bars: 12, modulation: { enabled: false }, closing: 'cad_double', texture: { voices: 3 }, blocks: [{ id: 'sch_cudworth', weight: 2 }] };
  assert.ok(ids(three).includes('closing_for_block'));
  assert.equal(generate(three).exercise.blocks.at(-1).id, 'sch_cudworth');
});

test('in two parts the figures name the whole chord', () => {
  const { exercise } = generate({ seed: 1, texture: { voices: 2 } });
  const over = (h) => figureText(h.figures).replace(/[#bn]/g, '');
  const applied = exercise.harmonies.filter((h) => h.bass === '4' && h.tones.includes('2') && !h.tones.includes('7') && !h.tones.includes('#7') && !h.held);
  assert.ok(applied.length);
  for (const h of applied) assert.equal(over(h), '6/5');
});

test('other voicings keep the bass and the figures and pass the checker', () => {
  const { exercise, voicings } = generateWithVoicings({ seed: 2 });
  assert.ok(voicings.length >= 2);
  for (const v of voicings) {
    assert.deepEqual(v.exercise.notes.B, exercise.notes.B);
    assert.deepEqual(v.exercise.harmonies.map((h) => h.figures), exercise.harmonies.map((h) => h.figures));
    assert.equal(v.report.errors, 0);
    assert.notDeepEqual(v.exercise.notes, exercise.notes);
  }
});
