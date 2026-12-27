import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { realisations, realise, voiceEvents, alternatives, diminishTop } from '../src/realise/index.js';
import { pieces } from '../src/realise/rhythm.js';
import { check } from '../src/check/index.js';
import { smallExercise } from './helpers/small-exercise.js';
import { PATTERNS } from '../src/engine/pattern-data.js';
import { eventsText } from '../src/engine/pattern-parse.js';
import { BLOCK_BY_ID } from '../src/shared/catalogue.js';
import { TONICS, METRES, stylesOf } from '../src/shared/constants.js';
import { add, frac } from '../src/shared/fraction.js';
import { samePitch, degreePc, samePc } from '../src/shared/pitch.js';

const fixture = () => JSON.parse(fs.readFileSync(new URL('./fixtures/example-exercise.json', import.meta.url)));
// rules about form cannot hold for a single block standing alone
const FORM = new Set(['opening_key', 'final_cadence', 'coverage', 'drill_count', 'settings_match', 'modulation_confirmed', 'modulation_return', 'block_join', 'modulation_pivot', 'imitation']);
const faults = (e, more = []) => check(e).findings.filter((f) => f.severity === 'error' && !FORM.has(f.rule) && !more.includes(f.rule)).map((f) => `${f.rule}: ${f.message}`);

test('every pattern, both modes, several keys, metres and 2 to 4 voices: clean, and at least three ways in 4 voices', () => {
  const metres = Object.keys(METRES);
  let n = 0, impossible = 0, few = 0, four = 0;
  for (const [block, variants] of Object.entries(PATTERNS)) for (const v of variants) for (const mode of ['major', 'minor']) {
    if (!eventsText(v, mode)) continue;
    const { languages, minVoices = 2 } = BLOCK_BY_ID[block], language = languages?.[0] ?? 'baroque';
    for (const voices of [4, 3, 2].filter((x) => x >= minVoices)) for (let k = 0; k < 2; k++) {
      n++;
      const tonic = TONICS[mode][(n * 5 + k) % 12], metre = metres[n % metres.length], name = `${block}/${v.id} ${tonic} ${mode} ${metre} ${voices}`;
      let e;
      try { e = smallExercise([{ block, variant: v.id }], { tonic, mode, metre, voices, style: stylesOf(language)[0], settings: { language } }); } catch (x) { assert.equal(x.code, 'NO_SOLUTION', name); impossible++; continue; }
      const loose = ['sch_ponte', 'ped_dominant'].includes(block) ? ['dissonance_resolution'] : []; // they stop on a seventh
      assert.deepEqual(faults(e, loose), [], name);
      const others = realisations({ ...e, settings: { ...e.settings, upperDiminution: k ? 'florid' : 'light' } });
      for (const o of others) assert.deepEqual(faults(o.exercise, loose), [], `${name}: ${o.label}`);
      if (voices === 4) { four++; if (others.length < 3) few++; }
    }
  }
  assert.ok(impossible <= n * 0.02, `${impossible} of ${n} without solution`);
  assert.ok(few <= four * 0.12, `${few} of ${four} with fewer than three realisations`);
});

test('a whole exercise: at least three realisations, same bass, same figures, no error', () => {
  const e = fixture(), list = realisations(e);
  assert.ok(list.length >= 4);
  assert.equal(new Set(list.map((x) => JSON.stringify(x.exercise.notes))).size, list.length);
  for (const { exercise, label } of list) {
    assert.deepEqual(exercise.notes.B, e.notes.B);
    assert.deepEqual(exercise.harmonies.map((h) => h.figures), e.harmonies.map((h) => h.figures));
    assert.deepEqual(check(exercise).findings.filter((f) => f.severity === 'error'), [], label);
  }
});

test('starting position decides the top note', () => {
  const e = smallExercise([{ block: 'cad_double', variant: 'four_stage', role: 'closing' }]);
  const tops = realisations(e).slice(1).filter((x) => / on top$/.test(x.label) && !/degree/.test(x.label)).map((x) => [x.label, x.exercise.notes.S[0].pitch.step]);
  assert.deepEqual(Object.fromEntries(tops), { ...Object.fromEntries(tops), ...(tops.some((t) => t[0] === 'third on top') ? { 'third on top': 'E' } : {}), ...(tops.some((t) => t[0] === 'fifth on top') ? { 'fifth on top': 'G' } : {}) });
  assert.ok(tops.length >= 2);
});

test('a bare bass with harmonies can be realised', () => {
  const e = fixture();
  e.notes = { B: e.notes.B };
  const r = realise(e);
  assert.deepEqual(Object.keys(r.notes).sort(), ['A', 'B', 'S', 'T']);
  const wrong = check(r).findings.filter((f) => f.severity === 'error' && f.rule !== 'block_signature'); // the fixed tops are unknown here
  assert.deepEqual(wrong, []);
});

test('suspensions are tied, 4-3 over the dominant', () => {
  const e = smallExercise([{ block: 'cad_compound', variant: 'fourth' }]);
  const s = Object.values(e.notes).flat().find((n) => n.role === 'suspension');
  assert.ok(s?.tieStop);
  assert.ok(samePc(s.pitch, degreePc(e.key, '1')));
});

test('impossible demands end in NO_SOLUTION, same input gives same output', () => {
  const key = { tonic: { step: 'C', alter: 0 }, mode: 'major' }, settings = { texture: { voices: 4, handSpan: 'octave', position: 'auto' } };
  const events = [{ bass: '1', tones: ['1', '3', '5'], key }, { bass: '5', tones: [{ degree: '4' }, { degree: '2' }, { degree: '7' }], key }, { bass: '1', tones: ['1', '3', '5'], key }];
  const bass = [{ step: 'C', alter: 0, octave: 3 }, { step: 'G', alter: 0, octave: 2 }, { step: 'C', alter: 0, octave: 3 }];
  const a = voiceEvents(events, bass, settings);
  assert.deepEqual(a, voiceEvents(events, bass, settings));
  const seventh = a[1].find((p) => p.step === 'F'), third = a[2][a[1].indexOf(seventh)];
  assert.equal(third.step, 'E');
  assert.ok(alternatives(events, bass, settings).length >= 3);
  assert.throws(() => voiceEvents([{ ...events[0], top: '6' }], [bass[0]], settings), { code: 'NO_SOLUTION' });
});

test('diminution keeps the structural notes and adds divided ones', () => {
  const e = smallExercise([{ block: 'ro_down', variant: 'full' }, { block: 'cad_compound', variant: 'fourth', role: 'closing', elided: true, alt: 0 }], { voices: 3 });
  assert.equal(diminishTop(e, { kind: 'none' }), e);
  const d = diminishTop(e, { kind: 'florid' });
  assert.deepEqual(d, diminishTop(e, { kind: 'florid' }));
  assert.ok(d.notes.S.length > e.notes.S.length);
  for (const n of e.notes.S.filter((x) => !x.tieStop)) assert.ok(d.notes.S.some((x) => String(x.start) === String(n.start) && samePitch(x.pitch, n.pitch)));
  assert.deepEqual(faults(d), []);
});

test('durations are cut at beats and bars', () => {
  assert.deepEqual(pieces('4/4', [1, 1], [2, 1]), [[[1, 1], [1, 1]], [[2, 1], [1, 1]]]);
  assert.deepEqual(pieces('6/8', [0, 1], [6, 1]), [[[0, 1], [3, 1]], [[3, 1], [3, 1]]]);
  assert.deepEqual(pieces('12/8', [3, 2], [3, 1]), [[[3, 2], [3, 2]], [[3, 1], [3, 2]]]);
  for (const metre of Object.keys(METRES)) for (let a = 0; a < 48; a++) for (let d = 1; d <= 24; d++) {
    const list = pieces(metre, frac(a, 4), frac(d, 4));
    assert.deepEqual(list.reduce((t, x) => { assert.deepEqual(x[0], t); return add(t, x[1]); }, frac(a, 4)), frac(a + d, 4));
  }
});
