// The slow movement after Corelli (src/sonata): always clean, always with its simpler versions, and new every time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../src/check/index.js';
import { generateWithVoicings } from '../src/generate.js';
import { composeSonata } from '../src/sonata/index.js';
import { figurate } from '../src/figuration/index.js';
import { genreSettings } from '../src/shared/genres.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { midi } from '../src/shared/pitch.js';
import { fromLayers, isSonata, withLayers } from '../src/shared/sonata.js';
import { toMusicXml } from '../src/xml/index.js';

const wish = (tonic, mode, seed, more = {}) => ({ ...genreSettings('adagio', { key: { tonic, mode }, seed }), ...more });
const tune = (ex, v = 'S') => ex.notes[v].filter((n) => n.pitch && !n.tieStop).map((n) => `${n.start}:${midi(n.pitch)}`).join(' ');

for (const [tonic, mode, bars] of [['G', 'minor', 16], ['D', 'major', 16], ['A', 'minor', 12], ['F', 'major', 24], ['C#', 'minor', 24], ['Ab', 'major', 12]]) {
  test(`${tonic} ${mode}, ${bars} bars: no mistakes, main notes and chords on offer, the theme comes home`, () => {
    for (const seed of [1, 2]) {
      const r = generateWithVoicings(wish(tonic, mode, seed, { bars })), ex = r.exercise;
      assert.equal(r.report.errors, 0); assert.equal(ex.bars, bars); assert.deepEqual(ex.voices.map((v) => v.id), ['S', 'A', 'T', 'B']);
      assert.deepEqual(r.voicings.map((v) => v.exercise.sonata.detail), ['frame', 'chords']); for (const v of r.voicings) assert.equal(v.report.errors, 0);
      const count = (e) => Object.values(e.notes).flat().filter((n) => n.pitch && !n.tieStop).length; assert.ok(count(ex) > count(r.voicings[0].exercise));
      assert.equal(ex.sonata.parts[0].part, 'theme'); assert.equal(ex.sonata.parts.at(-1).part, 'return'); assert.ok(ex.sonata.parts.some((p) => p.part === 'climax'));
    }
  });
}
test('the same settings give the same piece, another seed gives other music', () => {
  const s = (seed) => normaliseSettings(wish('G', 'minor', seed)).settings, a = composeSonata(s(5)).exercise; composeSonata(s(6));
  assert.deepEqual(composeSonata(s(5)).exercise, a);
  const openings = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => tune(composeSonata(s(seed)).exercise).split(' ').slice(0, 9).join(' '))); assert.ok(openings.size >= 7, `only ${openings.size} of 8 openings differ`);
});
test('three voices: no tenor', () => assert.deepEqual(generateWithVoicings(wish('E', 'minor', 1, { texture: { voices: 3 } })).exercise.voices.map((v) => v.id), ['S', 'A', 'B']));
test('the checker finds mistakes that are put in', () => {
  const ex = generateWithVoicings(wish('G', 'minor', 1)).exercise, spoil = (fn) => { const e = structuredClone(ex); fn(e); return check(e); };
  const last = (e, v) => e.notes[v].findLast((n) => n.pitch);
  assert.ok(spoil((e) => { last(e, 'B').pitch = { step: 'A', alter: 0, octave: 2 }; }).errors > 0);
  assert.ok(spoil((e) => { for (const n of e.notes.A) if (n.pitch) n.pitch.octave -= 2; }).findings.some((f) => f.rule === 'under_bass'));
  assert.ok(spoil((e) => { e.notes.A = structuredClone(e.notes.S).map((n) => ({ ...n, id: n.id.replace('S', 'A'), pitch: n.pitch && { ...n.pitch, octave: n.pitch.octave - 1 } })); }).findings.some((f) => f.rule === 'parallels'));
});
test('settings: what does not go with a slow movement is named, and old settings are untouched', () => {
  const ids = (s) => normaliseSettings(s).issues.map((i) => i.id);
  assert.deepEqual(ids(wish('G', 'minor', 1)), []); assert.ok(ids(wish('G', 'minor', 1, { bars: 8 })).includes('sonata_bars')); assert.ok(ids(wish('G', 'minor', 1, { metre: '3/4' })).includes('sonata_metre'));
  assert.ok(!isSonata(normaliseSettings({}).settings)); assert.ok(!isSonata(normaliseSettings({ language: 'romantic', form: { id: 'sonata' } }).settings));
});
test('a figuration is painted over the plain chords, and the score can be written', () => {
  const ex = generateWithVoicings(wish('D', 'major', 2)).exercise, painted = figurate(ex, { manner: 'own', patterns: ['alberti'], amount: 'all' });
  assert.ok(painted.figuration.spans.length > 0); assert.match(toMusicXml(ex, { realisation: 'full', figures: 'full', degrees: true, blockLabels: true, keyLabels: true }), /<score-partwise/);
});
test('on the shelf a piece keeps its levels of detail, without being composed again', () => {
  const r = generateWithVoicings(wish('G', 'minor', 4)), kept = JSON.parse(JSON.stringify(withLayers([{ exercise: r.exercise }, ...r.voicings]))), back = fromLayers(kept);
  assert.deepEqual(back.exercise.notes, r.exercise.notes); assert.ok(!('main' in back.exercise)); assert.deepEqual(back.others.map((v) => v.exercise.sonata.detail), ['frame', 'chords']);
  back.others.forEach((v, i) => { assert.deepEqual(v.exercise.notes, r.voicings[i].exercise.notes); assert.equal(check(v.exercise).errors, 0); });
  assert.deepEqual(fromLayers(JSON.parse(JSON.stringify(r.exercise))).others, [], 'a piece saved before is only itself'); assert.equal(withLayers([{ exercise: { notes: {} } }]), null);
});
