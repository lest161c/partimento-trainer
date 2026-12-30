// ###########################################################################################################
// NEEDS THE REAL COMPOSER AND THE REAL CHECKER (work packets 1 and 2). Set COMPOSER to true at the merge.
// ###########################################################################################################
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, generateWithVoicings } from '../../src/generate.js';
import { genreSettings } from '../../src/shared/genres.js';
import { CHURCH_MODES, MOTET_BARS, MOTET_METRES, churchName, churchSignature } from '../../src/shared/motet.js';
import { parseTonic } from '../../src/shared/settings.js';
import { cmp, toNumber } from '../../src/shared/fraction.js';
import { parseMusicXml, toMusicXml } from '../../src/xml/index.js';
import { check } from '../../src/check/index.js';
import { indexExercise } from '../../src/ui/position.js';
import { overLowest, withLowest } from '../../src/ui/motet.js';
import { readableTonics, transposeExercise } from '../../src/ui/transpose.js';

const COMPOSER = false;
const skip = COMPOSER ? false : 'needs the composer and checker of motets: set COMPOSER in tests/forms/motet.test.js';
const FINALS = { dorian: 'D', phrygian: 'E', lydian: 'F', mixolydian: 'G', aeolian: 'A', ionian: 'C' };
const wish = (mode, more = {}) => ({ ...genreSettings('motet', { key: { tonic: FINALS[mode], mode: CHURCH_MODES[mode].key }, seed: 11 }), motet: { churchMode: mode, manner: 'palestrina' }, ...more });

/** What the score and the page rely on. */
function usable(ex, name) {
  assert.equal(ex.form.id, 'points', name); assert.equal(ex.form.sections.length, ex.motet.points.length, name); assert.equal(cmp(ex.form.sections.at(-1).end, ex.length), 0, name);
  assert.equal(ex.title, `Motet in ${churchName(ex.churchMode)}`, name); assert.equal(ex.fifths, churchSignature(ex.churchMode.name, ex.churchMode.final), name);
  assert.deepEqual(ex.blocks.filter((b) => !/^(Point \d+|Cadence on [A-G](b|#)?)$/.test(b.label)), [], name);
  const i = indexExercise(withLowest(ex)); assert.ok(i.entries.every((e) => e.id), `${name}: every entry is found`);
  for (let q = 0; q < i.length; q += 0.5) { const now = i.at(q).notes, low = now.filter((n) => n.voice === 'L'); assert.ok(low.length === 1 && low[0].midi === Math.min(...now.map((n) => n.midi)), `${name}: lowest voice at ${q}`); }
  for (const r of ['full', 'guide', 'none']) assert.ok(parseMusicXml(toMusicXml(r === 'full' ? ex : overLowest(ex), { realisation: r, movingClef: r !== 'full' })), name);
}
test('every church mode, length and metre is composed and can be shown', { skip }, () => {
  for (const mode of Object.keys(CHURCH_MODES)) for (const bars of MOTET_BARS) {
    const metre = MOTET_METRES[bars % 3 ? 0 : 1], name = `${mode} ${bars} ${metre}`, { exercise, report } = generate(wish(mode, { bars, metre }));
    assert.equal(report.errors, 0, name); assert.equal(exercise.churchMode.name, mode); assert.equal(exercise.bars, bars); usable(exercise, name);
  }
});
test('three voices, the automatic tempo, no other voicings, no returns', { skip }, () => {
  const { exercise, voicings } = generateWithVoicings(wish('dorian', { texture: { voices: 3 }, tempo: 'auto' }));
  usable(exercise, 'three voices'); assert.equal(exercise.voices.length, 3); assert.deepEqual(voicings, []); assert.deepEqual(exercise.form.phrases ?? [], []);
  const half = (exercise.tempo.bpm * toNumber(exercise.tempo.beat)) / 2; assert.ok(half >= 48 && half <= 66, `half notes a minute: ${half}`);
});
test('moved to every key it is still correct, but for the ranges', { skip }, () => {
  const { exercise } = generate(wish('mixolydian'));
  for (const t of readableTonics(exercise)) { const m = transposeExercise(exercise, parseTonic(t)); usable(m, t); assert.deepEqual(check(m).findings.filter((f) => f.severity === 'error' && f.rule !== 'range'), [], t); }
});
