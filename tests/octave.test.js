// Rules of the octave: every composer, mode and direction builds, and the written rules say what their sources say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OCTAVES } from '../src/library/octaves.js';
import { WAYS, buildOctave, buildSetting, nextOctave, octaveId, octaveRow, parseOctaveId } from '../src/library/octave.js';
import { openById } from '../src/library/index.js';
import { check } from '../src/check/index.js';
import { figurate } from '../src/figuration/index.js';
import { attacks } from '../src/ui/timeline.js';
import { transposeExercise } from '../src/ui/transpose.js';
import { degreePc, members, midi } from '../src/shared/pitch.js';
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
    if (o.glide) assert.ok(n > 0 || id.endsWith('major-up'), id); /* ninths without their fifth */ else assert.equal(n, 0, id);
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
  assert.equal(voicings[0].label, 'Plain chords'); assert.ok(voicings.length > 1); assert.equal(exercise.piece.setting, 'Chorale prelude');
  for (const v of voicings.slice(1)) { assert.notDeepEqual(v.exercise.notes.S, voicings[0].exercise.notes.S); assert.deepEqual(v.exercise.notes.B, voicings[0].exercise.notes.B); }
});
const settings = all.map(([o, id]) => [o, id, buildSetting(id)]);
test('every setting is complete: no forced step, no gap, a bass that keeps the scale, notes on a piano, a written score', () => {
  for (const [, id, { exercise: x, forced }] of settings) {
    assert.equal(forced, 0, id); assert.equal(check(x.plain).findings.filter((f) => ['structure', 'figures', 'harmony_match'].includes(f.rule) && f.severity === 'error').length, 0, id);
    assert.deepEqual(x.notes.B.map((n) => n.pitch), x.plain.notes.B.map((n) => n.pitch), id);
    for (const { id: v } of x.voices) {
      let at = 0; for (const n of x.notes[v]) { assert.ok(Math.abs(n.start[0] / n.start[1] - at) < 1e-9, `${id} ${v}`); at += n.dur[0] / n.dur[1]; } assert.ok(Math.abs(at - x.length[0] / x.length[1]) < 1e-9, `${id} ${v}`);
      for (const n of x.notes[v]) if (n.pitch) for (const m of members(n)) assert.ok(midi(m.pitch) >= 26 && midi(m.pitch) <= 96, `${id} ${m.id} ${midi(m.pitch)}`);
    }
    const heads = Object.values(parseMusicXml(toMusicXml(x)).notes).flat().filter((n) => n.pitch).length;
    assert.equal(heads, x.voices.flatMap(({ id: v }) => x.notes[v].filter((n) => n.pitch).flatMap(members)).length, id);
  }
});
test('on each step the setting sounds the chord of the rule or of its suspension, and no two composers sound alike', () => {
  for (const [, id, { exercise: x }] of settings) for (const h of x.harmonies) {
    const from = h.start[0] / h.start[1], to = from + h.dur[0] / h.dur[1], want = new Set([...h.tones].map((d) => midi({ ...degreePc(h.key, d), octave: 4 }) % 12));
    const heard = new Set(attacks(x).filter((a) => a.voice !== 'B' && a.start < to - 1e-9 && a.end > from + 1e-9).map((a) => a.midi % 12));
    assert.ok([...want].filter((pc) => heard.has(pc)).length >= Math.min(2, want.size), `${id} ${h.id}`);
  }
  for (const mode of ['major', 'minor']) {
    const own = settings.filter(([, id]) => id.endsWith(`${mode}-both`)), shape = own.map(([, , { exercise: x }]) => `${x.metre} ${x.tempo.bpm} ${x.tempo.words}`); assert.equal(new Set(shape).size, 13);
    assert.equal(new Set(own.map(([o]) => (o.play.texture ?? o.play[mode].texture))).size, 13);
  }
});
test('melody and bass of a setting make no parallel octaves or fifths from chord to chord, except where chords glide', () => {
  for (const [o, id, { exercise: x }] of settings) if (!o.glide) assert.equal(check(x.plain).findings.filter((f) => f.rule.startsWith('parallel_')).length, 0, id);
});
test('a setting can be transposed and keeps its thick chords; a figuration is drilled on its plain chords', () => {
  const x = buildSetting('octave-beethoven-minor-both').exercise, y = transposeExercise(x, { step: 'C', alter: 0 });
  const gaps = (e) => e.notes.S.map((n) => (n.with ?? []).map((q) => midi(q) - midi(n.pitch)));
  assert.deepEqual(gaps(y), gaps(x)); assert.equal(y.plain.key.tonic.step, 'C'); assert.equal(figurate(y, { kind: 'arp_up' }).figuration.patterns.join(), 'arp_up'); assert.equal(figurate(x, { kind: 'none' }), x);
});
