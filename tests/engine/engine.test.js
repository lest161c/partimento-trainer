import test from 'node:test';
import assert from 'node:assert/strict';
import { compose, composeWithSkeleton } from '../../src/engine/index.js';
import { movesFor, join, linkTable, relatedKey, linkMoves } from '../../src/engine/library.js';
import { planExercise } from '../../src/engine/plan.js';
import { splitNote } from '../../src/engine/assemble.js';
import { normaliseSettings, parseTonic } from '../../src/shared/settings.js';
import { TONICS, RELATIONS, METRES, STYLES } from '../../src/shared/constants.js';
import { COMBINATIONS, combinationSettings, modesOf } from '../../src/shared/combinations.js';
import { BLOCKS } from '../../src/shared/catalogue.js';
import { rng } from '../../src/shared/random.js';
import { pitchName } from '../../src/shared/pitch.js';
import { verify, randomSettings } from './verify.js';

const settings = (x) => normaliseSettings(x).settings;
const problems = (x) => verify(x).map((f) => `${f.rule}: ${f.msg}`);
const move = (mode, block, variant, alt = null) => movesFor(mode, 'd').find((m) => m.block === block && m.variant === variant && m.alt === alt);

test('blocks have the classes of the specification', () => {
  const ends = (b, v, mode = 'major') => { const m = move(mode, b, v); return `${m.start}-${m.end}`; };
  assert.equal(ends('ro_up', 'full'), 'T-T');
  assert.equal(ends('cad_compound', 'fourth'), 'T3-T');
  assert.equal(ends('sch_prinner', 'basic'), 'S4-T');
  assert.equal(ends('sch_indugio', 'basic'), 'S65-D');
  assert.equal(ends('sch_passo_indietro', 'basic'), 'D42-T3');
  assert.equal(ends('sch_monte', 'basic'), 'A-D');
  assert.equal(ends('sch_quiescenza', 'basic', 'minor'), 'Q-T');
  assert.equal(ends('sch_fonte', 'basic', 'minor'), 'A-T3r');
  assert.equal(ends('seq_chromatic', 'rising'), 'T-C6');
  assert.equal(ends('cad_deceptive', 'to6'), 'T3-S6');
});
test('joins: shared chord, plain succession, forbidden succession', () => {
  assert.deepEqual(join(move('major', 'ro_up', 'full'), move('major', 'ro_down', 'full')), { elided: true });
  assert.deepEqual(join(move('major', 'ro_up', 'full'), move('major', 'sch_prinner', 'basic')), { elided: false });
  assert.equal(join(move('major', 'cad_half', 'one_four_five'), move('major', 'sch_prinner', 'basic')), null);
  assert.equal(join(move('major', 'ro_up', 'full'), move('major', 'sch_quiescenza', 'basic')), null); // only after a cadence
  assert.deepEqual(join(move('major', 'cad_simple', 'from3'), move('major', 'sch_quiescenza', 'basic')), { elided: false });
});
test('every key reaches every related key and returns through a common triad', () => {
  for (const mode of ['major', 'minor']) for (const tonic of TONICS[mode]) for (const r of Object.keys(RELATIONS[mode])) {
    const home = { tonic: parseTonic(tonic), mode }, away = relatedKey(home, r);
    for (const table of [linkTable(home, away), linkTable(away, home)]) { assert.ok(table, `${tonic} ${mode} ${r}`); assert.ok(linkMoves(table, 't').length); }
  }
  const C = { tonic: parseTonic('C'), mode: 'major' };
  assert.equal(linkTable(relatedKey(C, 'V'), relatedKey(C, 'IV')), null); // G major is no triad of F major
});
test('notes are cut into printable values', () => {
  assert.deepEqual(splitNote(4, 12, '4/4'), [4, 8]);
  assert.deepEqual(splitNote(8, 16, '4/4'), [8, 8]);
  assert.deepEqual(splitNote(0, 18, '12/8'), [12, 6]);
  assert.deepEqual(splitNote(6, 12, '12/8'), [6, 6]);
  assert.deepEqual(splitNote(0, 24, '6/8'), [12, 12]);
  assert.deepEqual(splitNote(0, 12, '3/4'), [12]);
});
test('the same settings give the same exercise, another attempt or seed another one', () => {
  const s = settings({ seed: 9 });
  const a = JSON.stringify(compose(s));
  assert.equal(JSON.stringify(compose(s)), a);
  assert.notEqual(JSON.stringify(compose(s, { attempt: 1 }).notes), JSON.stringify(compose(s).notes));
  assert.notEqual(JSON.stringify(compose({ ...s, seed: 10 }).notes), JSON.stringify(compose(s).notes));
});
test('a plan has the exact length', () => {
  const s = settings({ bars: 16 }), p = planExercise(s, rng(s.seed, 'plan', 0));
  assert.equal(p.items.reduce((a, i) => a + i.frameBars - (i.elided ? 1 : 0), 0), 16);
  assert.equal(p.items[0].role, 'opening');
  assert.equal(p.items.at(-1).role, 'closing');
});
test('the plan reports how often and where each block is drilled', () => {
  const x = compose(settings({ bars: 24, blocks: [{ id: 'cad_double', weight: 2 }, { id: 'seq_fifths', weight: 2 }] }));
  assert.deepEqual(x.plan.drills.map((d) => d.id), ['cad_double', 'seq_fifths']);
  for (const d of x.plan.drills) { assert.equal(d.statements, x.blocks.filter((b) => b.id === d.id).length); assert.equal(d.bars.length, d.statements); assert.ok(d.statements >= 2); }
});
test('skeleton names a top degree for every harmony; fixed schemata sound it', () => {
  const { exercise, skeleton } = composeWithSkeleton(settings({ style: 'galant', bars: 8, texture: { voices: 3 }, blocks: [{ id: 'sch_do_re_mi' }], upperDiminution: 'none', modulation: { enabled: false } }));
  assert.equal(skeleton.length, exercise.harmonies.length);
  assert.ok(skeleton.some((k) => k.fixed));
});
test('imitation: the bass repeats the solo', () => {
  for (const mode of ['major', 'minor']) for (let seed = 1; seed < 8; seed++) {
    const x = compose(settings({ key: { tonic: 'D', mode }, blocks: [{ id: 'imitation' }], style: 'learned', bars: 12, seed }));
    const solo = x.notes.S.filter((n) => n.role === 'solo'), answer = x.notes.B.filter((n) => n.pitch).slice(0, solo.length);
    const contour = (l) => l.slice(1).map((n, i) => 'CDEFGAB'.indexOf(n.pitch.step) + 7 * n.pitch.octave - 'CDEFGAB'.indexOf(l[i].pitch.step) - 7 * l[i].pitch.octave);
    assert.deepEqual(contour(answer), contour(solo));
    assert.deepEqual(answer.slice(0, -1).map((n) => n.dur), solo.slice(0, -1).map((n) => n.dur));
  }
});
test('the bass is divided when asked for and plain when not', () => {
  const short = (x) => x.notes.B.filter((n) => n.dur[0] / n.dur[1] < 1).length;
  const base = { bars: 16, blocks: [{ id: 'ro_up' }, { id: 'ro_down' }] };
  assert.equal(short(compose(settings({ ...base, bassDiminution: 'none' }))), 0);
  const light = compose(settings({ ...base, bassDiminution: 'light' })), full = compose(settings({ ...base, bassDiminution: 'full' }));
  assert.ok(short(light) > 0);
  assert.ok(short(full) > short(light));
});
test('position: the first tonic chord has the wanted tone on top', () => {
  for (const [position, name] of [[1, 'C'], [2, 'E'], [3, 'G']]) {
    const x = compose(settings({ texture: { position }, blocks: [{ id: 'ro_up' }] }));
    assert.equal(pitchName(x.notes.S[0].pitch)[0], name);
  }
});
// parallels are meant where an impressionist chord shifts; the checker tells them from faults (tests/languages.test.js)
const unmeant = (x) => problems(x).filter((f) => x.settings.language !== 'impressionist' || !/^parallel_/.test(f));
test('every block appears in every mode it is offered in, in both frames', () => {
  for (const b of BLOCKS.filter((x) => x.kind === 'pattern')) for (const mode of b.modes) for (const metre of ['4/4', '3/4']) {
    const x = compose(settings({ key: { tonic: mode === 'major' ? 'G' : 'E', mode }, metre, bars: 24, difficulty: 3, language: b.languages?.[0] ?? 'baroque', blocks: [{ id: b.id }], modulation: { enabled: false }, seed: 5 }));
    assert.ok(x.blocks.some((q) => q.id === b.id), `${b.id} ${mode} ${metre}`);
    assert.deepEqual(unmeant(x), [], `${b.id} ${mode} ${metre}`);
  }
});
test('combinations work in all keys of their modes', () => {
  const faults = (x) => unmeant(x).filter((f) => !(x.form && /^(repetition|confirmed_late|return)/.test(f))); // proportions belong to the form: it says what is repeated, where a part closes and when home returns
  for (const p of COMBINATIONS) for (const mode of modesOf(p)) for (const [i, tonic] of (p.keys ?? TONICS[mode]).entries()) {
    if (!p.keys && (i + p.id.length) % 3) continue; // every third key for each; tools/batch.mjs presets takes all
    const s = normaliseSettings(combinationSettings(p.id, { keep: { tonic, mode }, seed: 2 })).settings; let x = null;
    for (let attempt = 0; !x && attempt < 6; attempt++) try { const y = compose(s, { attempt }); if (!faults(y).length) x = y; } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; }
    assert.ok(x, `${p.id} ${tonic} ${mode}`);
    if (METRES[s.metre] && STYLES[s.style]) assert.ok(x.tempo.bpm >= 30);
  }
});
test('random settings give complete, correctly spelled, confirmed exercises', () => {
  const n = Number(process.env.ENGINE_RUNS ?? 250), from = Number(process.env.ENGINE_FROM ?? 0), bad = [];
  let impossible = 0;
  for (let i = from; i < from + n; i++) {
    let x;
    try { x = compose(settings(randomSettings(i))); } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; impossible++; continue; }
    const p = problems(x);
    if (p.length) bad.push(`${i} ${p.slice(0, 3).join('; ')}`);
  }
  assert.ok(impossible <= Math.ceil(n * 0.01), `${impossible} of ${n} settings have no solution`);
  assert.ok(bad.length <= Math.floor(n * 0.005), bad.slice(0, 10).join('\n'));
});
