import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { check, RULE_IDS } from '../src/check/index.js';
import { readExamples, render } from '../src/check/make-signatures.mjs';
import { smallExercise } from './helpers/small-exercise.js';
import { add } from '../src/shared/fraction.js';

const fixture = () => JSON.parse(fs.readFileSync(new URL('./fixtures/example-exercise.json', import.meta.url)));
const P = (s) => { const m = /^([A-G])([#b]*)(\d)$/.exec(s); return { step: m[1], alter: m[2].startsWith('#') ? m[2].length : -m[2].length, octave: +m[3] }; };
const set = (e, changes) => { for (const [id, p] of Object.entries(changes)) e.notes[id[0]].find((n) => n.id === id).pitch = P(p); return e; };
const errors = (e) => new Set(check(e).findings.filter((f) => f.severity === 'error').map((f) => f.rule));
const all = (e) => new Set(check(e).findings.map((f) => f.rule));
const G = ['G', 'major'];
const open = { block: 'sch_do_re_mi', variant: 'leading', role: 'opening' };
const out = { block: 'mod_out', table: 'major:4', variant: 'up_tone', role: 'modulation', key: G, relation: 'V', elided: true };
const back = { block: 'mod_back', table: 'major:5', variant: 'seventh', role: 'modulation', elided: true };
const close = { block: 'cad_compound', variant: 'fourth', role: 'closing', elided: true, alt: 0 };
const prinner = { block: 'sch_prinner', variant: 'with5', role: 'confirm', key: G, relation: 'V' };
const make = (...items) => smallExercise(items);

/** An imitation without help of the engine: one bar of solo before the pattern. */
function withSolo(line = ['C5', 'D5', 'E5', 'F5']) {
  const e = make({ block: 'imitation', variant: 'scale_up', role: 'opening' }, { block: 'ro_down', variant: 'full', role: 'drill' }, close), bar = [4, 1];
  const move = (x, k) => { x[k] = add(x[k], bar); };
  for (const v of ['S', 'A', 'T', 'B']) {
    for (const n of e.notes[v]) move(n, 'start');
    const solo = v === 'S' ? line.map((p, i) => ({ start: [i, 1], dur: [1, 1], pitch: P(p), role: 'solo' })) : [{ start: [0, 1], dur: bar, pitch: null, role: 'rest' }];
    e.notes[v] = [...solo.map((n) => ({ ...n, tieStart: false, tieStop: false, harmony: null })), ...e.notes[v]].map((n, i) => ({ ...n, id: `${v}${i + 1}` }));
  }
  e.harmonies.forEach((h) => move(h, 'start'));
  e.blocks.forEach((b, i) => { if (i) move(b, 'start'); move(b, 'end'); });
  e.keys.forEach((k, i) => { if (i) move(k, 'start'); move(k, 'end'); });
  move(e, 'length'); e.bars++; e.settings.bars++;
  return e;
}
/** The last chord enters one beat late. */
function lateGoal() {
  const e = fixture(), H = e.harmonies, n = H.length;
  for (const v of ['S', 'A', 'T', 'B']) {
    const l = e.notes[v], last = l.pop(), before = l[l.length - 1];
    l.push({ ...before, id: `${v}${l.length + 1}`, start: [28, 1], dur: [1, 1], tieStart: false, tieStop: false, harmony: H[n - 2].id });
    l.push({ ...last, id: `${v}${l.length + 1}`, start: [29, 1], dur: [1, 1], tieStart: true }, { ...last, id: `${v}${l.length + 2}`, start: [30, 1], dur: [2, 1], tieStop: true });
  }
  H[n - 2].dur = [2, 1]; H[n - 1].start = [29, 1]; H[n - 1].dur = [3, 1];
  return e;
}
const ornament = (pitch) => { const e = fixture(), l = e.notes.A, i = l.findIndex((n) => n.id === 'A10'); l[i].dur = [1, 1]; l.splice(i + 1, 0, { ...l[i], start: [21, 1], pitch: P(pitch), role: 'neighbour' }); l.forEach((n, k) => { n.id = `A${k + 1}`; }); return e; };
const change = (fn) => { const e = fixture(); fn(e); return e; };

/** The fixture read as a form of one closed phrase after an opening of the same length. */
function inForm(last) {
  const e = fixture(), half = [e.length[0] / 2, e.length[1]], start = [0, 1], common = { motif: 'a', relation: 'I', like: null, whole: false };
  e.settings.form = { id: 'custom', scheme: 'AB', returns: 'same' };
  e.form = { id: 'custom', sections: [{ letter: 'A', start, end: half }, { letter: 'B', start: half, end: e.length }],
    phrases: [{ ...common, section: 0, start, end: half, close: 'open' }, { ...common, motif: 'b', section: 1, start: half, end: e.length, close: 'full', ...last }] };
  return e;
}

test('the fixture has no error and all rules were run', () => {
  const r = check(fixture());
  assert.deepEqual(r.findings.filter((f) => f.severity === 'error'), []);
  assert.ok(r.ok); assert.deepEqual(r.rulesRun, RULE_IDS);
});

// rule, damaged exercise, near miss. `also`: further rules the same damage must break.
const CASES = [
  ['structure', () => change((e) => { e.notes.S.pop(); }), () => fixture()],
  ['structure', () => change((e) => { e.notes.S[0].dur = [5, 4]; }), () => fixture()],
  ['harmony_match', () => set(fixture(), { A2: 'A4' }), () => fixture(), ['dissonance_preparation', 'figures']],
  ['harmony_match', () => change((e) => { e.harmonies[2].tones.push('2'); }), () => fixture(), ['figures']],
  ['figures', () => change((e) => { e.harmonies[1].figures.pop(); }), () => fixture(), []],
  ['parallel_fifths', () => set(fixture(), { A2: 'F#4' }), () => set(fixture(), { A2: 'A4' }), ['harmony_match', 'accidentals']],
  ['parallel_octaves', () => set(fixture(), { T1: 'C4', T2: 'B3' }), () => set(fixture(), { T1: 'E4', T2: 'G4' }), null],
  ['hidden_perfect', () => set(fixture(), { S15: 'C5', S16: 'G4' }), () => set(fixture(), { S15: 'C5', S16: 'A4' }), null],
  ['voice_crossing', () => set(fixture(), { S1: 'G4', A1: 'C5' }), () => set(fixture(), { S1: 'G4', A1: 'G4' }), ['block_signature']],
  ['range', () => set(fixture(), { B1: 'C1' }), () => set(fixture(), { B1: 'C2' }), null],
  ['hand_span', () => set(fixture(), { T1: 'E3', A1: 'E4' }), () => set(fixture(), { T1: 'C4', A1: 'E4' }), null],
  ['augmented_second', () => set(fixture(), { T2: 'G4', T1: 'Fb4' }), () => set(fixture(), { T2: 'G4', T1: 'F4' }), null],
  ['melodic_leap', () => set(fixture(), { S1: 'E4' }), () => set(fixture(), { S1: 'G4' }), null],
  ['melodic_leap', () => set(fixture(), { A13: 'C#5' }), () => set(fixture(), { A13: 'A4' }), null],
  ['leading_note_doubled', () => set(fixture(), { T4: 'F#4', S4: 'F#5' }), () => fixture(), null],
  ['leading_note_resolution', () => set(fixture(), { S16: 'G4' }), () => set(fixture(), { A15: 'G4' }), null],
  ['dissonance_preparation', () => change((e) => { set(e, { A7: 'D5' }); e.notes.A[6].tieStart = false; e.notes.A[7].tieStop = false; }), () => fixture(), null],
  ['dissonance_resolution', () => set(fixture(), { A9: 'A4' }), () => fixture(), null],
  ['chord_incomplete', () => change((e) => { set(e, { T1: 'C4' }); e.harmonies[0].tones = ['1', '5']; }), () => change((e) => { set(e, { A1: 'E4' }); e.harmonies[0].tones = ['1', '3']; }), []],
  ['block_signature', () => change((e) => { e.blocks[0].variant = 'leaping'; }), () => fixture(), []],
  ['block_signature', () => set(fixture(), { S7: 'G5' }), () => fixture(), ['hand_span']],
  ['block_join', () => make(open, { block: 'cad_half', variant: 'one_four_five', elided: false }, { block: 'sch_prinner', variant: 'basic' }, { ...close, elided: false }), () => make(open, { block: 'cad_half', variant: 'one_four_five' }, { ...open, role: 'drill' }, close), []],
  ['cadence_position', lateGoal, () => fixture(), ['final_cadence']],
  ['final_cadence', () => set(fixture(), { S16: 'E5' }), () => fixture(), null],
  ['opening_key', () => make({ ...close, elided: false, role: 'opening', alt: undefined }, close), () => make({ ...close, elided: false, role: 'opening' }, close), []],
  ['modulation_pivot', () => change((e) => { e.keys[1].pivot.oldDegree = '2'; }), () => fixture(), []],
  ['modulation_confirmed', () => make(open, out, { ...back, elided: true }, close), () => make(open, out, prinner, back, close), []],
  ['modulation_return', () => make(open, out, prinner, { ...prinner }, { ...prinner }, back, close), () => make(open, out, prinner, { ...prinner }, back, close), []],
  ['modulation_means', () => change((e) => { e.blocks.find((b) => b.role === 'modulation').variant += '_'; e.settings.modulation.means = ['fonte']; }), () => change((e) => { e.settings.modulation.means = ['pivot']; }), null],
  ['accidentals', () => ornament('Ab4'), () => ornament('A4'), []],
  ['coverage', () => change((e) => { e.settings.blocks.push({ id: 'sch_fonte', weight: 1 }); }), () => change((e) => { e.settings.blocks.push({ id: 'sch_fonte', weight: 1 }); e.plan.dropped.push('sch_fonte'); }), []],
  ['settings_match', () => change((e) => { e.settings.bars = 12; }), () => fixture(), []],
  ['settings_match', () => change((e) => { e.settings.modulation.targets = ['vi']; }), () => fixture(), []],
  ['form_sections', () => inForm({ close: 'half' }), () => inForm({}), []],
  ['form_sections', () => inForm({ like: 0, whole: true }), () => inForm({}), []],
  ['form_sections', () => change((e) => { e.settings.form = { id: 'period', returns: 'same' }; }), () => change((e) => { e.settings.form = { id: 'period', returns: 'same' }; e.plan.dropped.push('form:period'); }), []],
  ['imitation', () => withSolo(['C5', 'D5', 'C5', 'D5']), () => withSolo(), ['melodic_leap']],
];
test('every error rule finds its damage and spares the near miss', () => {
  const wrong = [];
  CASES.forEach(([rule, damaged, near, also], i) => {
    const found = errors(damaged()), spared = errors(near());
    if (!found.has(rule)) wrong.push(`${i} ${rule} not found, only ${[...found]}`);
    if (spared.has(rule)) wrong.push(`${i} ${rule} without reason: ${check(near()).findings.filter((f) => f.rule === rule).map((f) => f.message)}`);
    const more = [...found].filter((r) => r !== rule && !also?.includes(r));
    if (also && more.length) wrong.push(`${i} ${rule} brought ${more}`);
  });
  assert.deepEqual(wrong, []);
});

test('softer rules', () => {
  const dropped = change((e) => { e.settings.blocks.push({ id: 'sch_fonte', weight: 1 }); e.plan.dropped.push('sch_fonte'); });
  assert.ok(all(dropped).has('coverage'));
  assert.ok(all(change((e) => { e.settings.blocks.push({ id: 'dim_bass', weight: 1 }); })).has('diminution_present'));
  assert.ok(all(set(fixture(), { T1: 'G4' })).has('unison'));
  assert.ok(all(make({ ...close, elided: false, role: 'opening' }, close)).has('drill_variety'));
  assert.ok(all(set(fixture(), { S3: 'F5' })).has('cross_relation') === false);
});

test('rules of form and line', () => {
  const short = make(open, out, prinner, back, close); // too short a piece for the longer limits, but an evaded cadence never opens
  assert.ok(!all(short).has('drill_form'));
  const rule = (e, r) => check(e).findings.filter((f) => f.rule === r).map((f) => f.message.replace(/,? bar .*/, ''));
  const half = change((e) => { e.settings.blocks = [{ id: 'ro_up', weight: 2 }]; Object.assign(e.blocks[0], { id: 'ro_up', variant: 'lower' }); });
  assert.match(rule(half, 'drill_form').join(), /never heard whole/);
  assert.deepEqual(rule(change((e) => { e.settings.blocks = [{ id: 'ro_up', weight: 2 }]; Object.assign(e.blocks[0], { id: 'ro_up', variant: 'full' }); }), 'drill_form'), []);
  assert.match(rule(change((e) => { Object.assign(e.blocks[0], { id: 'cad_evaded', label: 'Evaded cadence' }); }), 'drill_form').join(), /is no opening/);
});

test('an ornament may not turn the closing step into a leap', () => {
  // the last note before the goal is split: 7 1 stays, 7 5 1 does not
  const split = (pitch) => change((e) => {
    const l = e.notes.S, i = l.findIndex((n) => n.id === 'S16') - 1, n = l[i], half = [n.dur[0], n.dur[1] * 2];
    const d = half[0] % 2 === 0 && half[1] % 2 === 0 ? [half[0] / 2, half[1] / 2] : half;
    l[i] = { ...n, dur: d, tieStart: false };
    l.splice(i + 1, 0, { ...n, start: add(n.start, d), dur: d, tieStop: false, tieStart: false, pitch: P(pitch), role: 'neighbour' });
    l.forEach((x, k) => { x.id = `S${k + 1}`; });
  });
  const last = fixture().notes.S.at(-1).pitch, up = (k) => { const i = 'CDEFGAB'.indexOf(last.step) + k; return 'CDEFGAB'[(i + 7) % 7] + (last.octave + Math.floor(i / 7)); };
  assert.ok(errors(split(up(2))).has('ornament')); assert.ok(!errors(split(up(1))).has('ornament'));
});

test('findings carry place, voices and notes', () => {
  const f = check(set(fixture(), { A2: 'F#4' })).findings.find((x) => x.rule === 'parallel_fifths');
  assert.deepEqual({ start: f.start, voices: f.voices, block: f.block }, { start: [2, 1], voices: ['A', 'B'], block: 0 });
  assert.deepEqual(f.notes, ['A1', 'B1', 'A2', 'B2']);
  assert.equal(f.message, 'Parallel fifths between alto and bass, bar 1, beat 3');
});

test('nothing makes the checker throw', () => {
  for (const x of [null, undefined, 3, {}, { version: 1 }, change((e) => { e.notes = null; }), change((e) => { e.harmonies[2].tones = ['9']; }), change((e) => { e.blocks[1].key = null; }), change((e) => { e.notes.A[3] = null; }), change((e) => { e.notes.S[2].pitch = { step: 'H' }; }), change((e) => { delete e.settings; })]) {
    const r = check(x);
    assert.equal(r.ok, false); assert.ok(r.findings.every((f) => f.rule === 'structure'));
  }
  // every number in the fixture bent once
  const walk = (o, path = []) => Object.entries(o ?? {}).flatMap(([k, v]) => (typeof v === 'object' ? walk(v, [...path, k]) : typeof v === 'number' ? [[...path, k]] : []));
  for (const path of walk(fixture()).filter((_, i) => i % 7 === 0)) {
    const e = fixture(); let o = e; for (const k of path.slice(0, -1)) o = o[k];
    o[path.at(-1)] += 1; assert.ok(Array.isArray(check(e).findings));
  }
});

test('signatures.js agrees with EXAMPLES.md', () => {
  const now = render(readExamples(fs.readFileSync(new URL('../EXAMPLES.md', import.meta.url), 'utf8')));
  assert.equal(now, fs.readFileSync(new URL('../src/check/signatures.js', import.meta.url), 'utf8'), 'run node src/check/make-signatures.mjs');
});

test('the checker imports only src/shared', () => {
  const read = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? read(new URL(`${f.name}/`, dir)) : [fs.readFileSync(new URL(f.name, dir), 'utf8')]));
  for (const text of read(new URL('../src/check/', import.meta.url))) for (const m of text.matchAll(/from '(.*?)'/g)) assert.ok(!/engine|realise|xml|ui/.test(m[1]), m[1]);
});
