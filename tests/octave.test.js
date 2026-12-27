// Rules of the octave: every composer, mode and direction builds, and the written rules say what their sources say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OCTAVES } from '../src/library/octaves.js';
import { WAYS, buildOctave, nextOctave, octaveId, octaveRow, parseOctaveId } from '../src/library/octave.js';
import { openById } from '../src/library/index.js';
import { check } from '../src/check/index.js';
import { figureText } from '../src/engine/figures.js';
import { toMusicXml } from '../src/xml/index.js';
import { parseMusicXml } from '../src/xml/read.js';

const all = OCTAVES.flatMap((o) => ['major', 'minor'].flatMap((mode) => WAYS.map((w) => [o, octaveId(o.id, mode, w.id)])));
const row = (rule, mode, way) => octaveRow(rule, mode, way).map((c) => c.map((x) => figureText(x.figures)).join(' '));

test('every rule can be built in both modes and every direction, without a forced step', () => {
  for (const [, id] of all) {
    const { exercise, forced } = buildOctave(id);
    assert.equal(forced, 0, id); assert.equal(exercise.id, id);
    assert.equal(check(exercise).findings.filter((f) => ['structure', 'range', 'figures', 'harmony_match', 'crossing'].includes(f.rule) && f.severity === 'error').map((f) => f.message).join(), '', id);
    parseMusicXml(toMusicXml(exercise, { realisation: 'full', figures: 'full' }));
  }
});
test('only the gliding chords have parallel fifths and octaves', () => {
  for (const [o, id] of all) {
    const n = check(buildOctave(id).exercise).findings.filter((f) => f.rule.startsWith('parallel_')).length;
    if (o.glide) assert.ok(n > 0, id); else assert.equal(n, 0, id);
  }
});
test('the written rules have the figures of their sources', () => {
  assert.deepEqual(row('rameau', 'major', 'up'), ['', '4/3', '6', '6/5', '', '6', '6/5', '']);
  assert.deepEqual(row('rameau', 'major', 'down'), ['', '4/3', '6', '4/2', '', '#6/4/3', '6', '']);
  assert.deepEqual(row('rameau', 'minor', 'down').slice(5, 6), ['4/3']);
  assert.deepEqual(row('heinichen', 'major', 'up'), ['', '5 6', '6', '', '', '', '6', '']);
  assert.deepEqual(row('heinichen', 'major', 'down'), ['', '6', '6', '4/2', '', '5 6', '', '']);
  for (const way of ['up', 'down']) assert.deepEqual(row('furno', 'major', way), row('fenaroli', 'major', way));
  assert.deepEqual(row('vogler', 'major', 'down').slice(0, 7), row('rameau', 'major', 'down').slice(0, 7));
});
test('a rule that nobody wrote is never called written, and written ones name a source', () => {
  for (const o of OCTAVES) { assert.ok(o.basis.length > 40 && o.about.length > 40, o.id); if (o.kind === 'written') assert.match(o.link ?? '', /^https:/, o.id); }
  assert.deepEqual(OCTAVES.filter((o) => o.kind === 'written').map((o) => o.id), ['rameau', 'heinichen', 'fenaroli', 'vogler', 'furno']);
});
test('every remark stands at a step of its scale', () => {
  for (const o of OCTAVES) for (const [part, place, text, mode] of o.tell) for (const m of mode ? [mode] : ['major', 'minor']) {
    if (!o[m][part]) continue;
    const { exercise } = buildOctave(octaveId(o.id, m, part === 'down' ? 'down' : part === 'up' ? 'up' : 'both'));
    assert.ok(exercise.harmonies.some((h) => h.note === text), `${o.id} ${m} ${part} ${place}`);
  }
});
test('ids are checked, the next composer keeps mode and direction, other positions differ', () => {
  for (const bad of ['octave-nobody-major-up', 'octave-bach-dorian-up', 'octave-bach-major', '__proto__']) assert.equal(parseOctaveId(bad), null);
  assert.equal(nextOctave('octave-debussy-minor-down'), 'octave-palestrina-minor-down');
  const { exercise, voicings } = openById('octave-bach-major-both');
  assert.ok(voicings.length > 0); for (const v of voicings) { assert.notDeepEqual(v.exercise.notes.S, exercise.notes.S); assert.deepEqual(v.exercise.notes.B, exercise.notes.B); }
});
