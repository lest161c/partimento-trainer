// Dances of the suite: motion through the voices. The limits come from Bach's English and French Suites, measured with tools/research/suite-statistics.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGURATIONS, figurate } from '../src/figuration/index.js';
import { generate } from '../src/generate.js';
import { buildPiece } from '../src/library/build.js';
import { check } from '../src/check/index.js';
import { METRES } from '../src/shared/constants.js';
import { add, cmp, eq, sub, toNumber } from '../src/shared/fraction.js';
import { genreFiguration, genreSettings } from '../src/shared/genres.js';
import { midi } from '../src/shared/pitch.js';
import { parseMusicXml, toMusicXml } from '../src/xml/index.js';
import { measure, ours } from '../tools/research/suite-statistics.mjs';

const DANCES = ['allemande', 'courante', 'sarabande', 'minuet', 'gavotte', 'bourree', 'gigue'], SEEDS = [1, 2, 3, 4, 5, 6], signs = new Set(FIGURATIONS.filter((f) => f.group === 'ornament').map((f) => f.id));
const minor = { tonic: { step: 'D', alter: 0 }, mode: 'minor' }, made = new Map(), dance = (id, seed) => { const k = `${id} ${seed}`; if (!made.has(k)) { const ex = generate(genreSettings(id, { seed, ...(seed % 3 ? {} : { key: minor }) })).exercise, c = genreFiguration(id); made.set(k, { ex, out: figurate(ex, c), bare: figurate(ex, { ...c, patterns: c.patterns.filter((p) => !signs.has(p)) }) }); } return made.get(k); };
const mean = (id, what) => SEEDS.reduce((a, s) => a + measure(ours(dance(id, s).bare))[what], 0) / SEEDS.length; // without ornaments, which are signs in the editions
const sounding = (list, t) => list.find((n) => cmp(n.start, t) <= 0 && cmp(add(n.start, n.dur), t) > 0);

test('allemande: hardly a sixteenth without an attack, and the motion changes the voice', () => { // Bach: 0.96 of the sixteenths, 3.3 attacks in a quarter, the left hand leads in 0.24 of the half bars
  assert.ok(mean('allemande', 'fill16') > 0.88, `${mean('allemande', 'fill16')}`); assert.ok(mean('allemande', 'mel') > 2.6);
  assert.ok(mean('allemande', 'led_left') > 0.12 && mean('allemande', 'led_left') < 0.4, `${mean('allemande', 'led_left')}`); assert.ok(mean('allemande', 'swaps') > 0.3);
  for (const s of SEEDS) for (const v of ['S', 'A', 'B']) assert.ok(dance('allemande', s).bare.notes[v].filter((n) => n.pitch && eq(n.dur, [1, 4])).length > 8, `${v} moves as well`);
});
test('sarabande: the melody rests on the second beat', () => { // Bach: 0.39 of the bars
  assert.ok(mean('sarabande', 'long2') > 0.25, `${mean('sarabande', 'long2')}`); assert.ok(mean('sarabande', 'fill8') > 0.75);
});
test('the other dances keep moving in eighths; the Italian courante runs in the melody', () => { // Bach: 0.87 to 0.99; melody of the courante 2.8 attacks in a quarter
  for (const id of ['courante', 'minuet', 'gavotte', 'bourree', 'gigue']) assert.ok(mean(id, 'fill8') > 0.8, `${id} ${mean(id, 'fill8')}`);
  assert.ok(mean('courante', 'mel') > 2);
});
test('a piece has its own rhythms and motifs', () => { // two rhythms of a bar in Bach: 0.32 to 0.67 of the bars; two ways up and down: about half of the groups
  for (const id of ['minuet', 'bourree', 'gavotte', 'courante']) assert.ok(mean(id, 'two_bars') > 0.45, `${id} ${mean(id, 'two_bars')}`);
  for (const id of ['allemande', 'gigue']) assert.ok(mean(id, 'motif') > 0.4, `${id} ${mean(id, 'motif')}`);
});
test('full bars, the same harmony, the bass at each change of chord, MusicXML', () => {
  for (const id of DANCES) for (const s of SEEDS) {
    const { ex, out } = dance(id, s), name = `${id} ${s}`;
    for (const { id: v } of out.voices) { let t = [0, 1]; for (const n of out.notes[v]) { assert.ok(eq(n.start, t), `${name} ${v} ${toNumber(t)}`); t = add(n.start, n.dur); } assert.ok(eq(t, ex.length), name); }
    assert.deepEqual(out.harmonies.map((h) => [h.bass, h.tones, h.key]), ex.harmonies.map((h) => [h.bass, h.tones, h.key]));
    const alone = figurate(ex, genreFiguration(id), []); // the painter without the closes
    for (const h of ex.harmonies) { const n = ex.notes.B.find((x) => eq(x.start, h.start)); if (n) assert.equal(midi(sounding(alone.notes.B, h.start).pitch), midi(n.pitch), `${name} ${h.id}`); }
    assert.ok(parseMusicXml(toMusicXml(out)), name);
  }
});
test('no new parallels, crossings or augmented steps', () => {
  const count = (e) => check(e).findings.filter((f) => f.severity === 'error' && /parallel|crossing|augmented_second/.test(f.rule)).map((f) => `${f.rule} ${toNumber(f.start)}`);
  for (const id of DANCES) for (const s of SEEDS) { const { ex, bare, out } = dance(id, s), closes = figurate(ex, { ...genreFiguration(id), patterns: ['trill'] }), most = Math.max(count(ex).length, count(closes).length); for (const x of [bare, out]) { const found = count(x); assert.ok(found.length <= most, `${id} ${s}: ${found}`); } }
});
test('passing notes are left by step', () => {
  for (const id of DANCES) for (const s of SEEDS) { const { ex } = dance(id, s), out = figurate(ex, { ...genreFiguration(id), patterns: [`s_${id}`] }, []); for (const v of Object.keys(out.notes)) out.notes[v].forEach((n, i, l) => {
    if (n.role === 'passing' && l[i + 1]?.pitch && !n.tieStart) assert.ok(Math.abs(midi(l[i + 1].pitch) - midi(n.pitch)) < 3, `${id} ${s} ${v} at ${toNumber(n.start)}`);
  }); }
});
test('the same each time; a phrase that returns moves as before', () => {
  for (const id of DANCES) { const { ex, out } = dance(id, 2); assert.equal(JSON.stringify(figurate(ex, genreFiguration(id)).notes), JSON.stringify(out.notes), id); }
  let seen = 0;
  for (const s of SEEDS) { const { ex, bare } = dance('minuet', s), bar = METRES[ex.metre].bar;
    for (const p of ex.form.phrases) if (Number.isInteger(p.like)) { const q = ex.form.phrases[p.like], rhythm = (x) => bare.notes.S.filter((n) => cmp(n.start, x.start) >= 0 && cmp(n.start, add(x.start, bar)) < 0).map((n) => `${sub(n.start, x.start)}`).join(' '); assert.equal(rhythm(p), rhythm(q), `minuet ${s}`); seen++; } }
  assert.ok(seen > 3);
});
test('the bass of a historical piece stays; any metre and any number of voices can take the motion', () => {
  for (const id of ['1-1', '1-16', '4-20', 'handel-4']) for (const f of FIGURATIONS.filter((x) => x.group === 'suite')) { const { exercise: ex } = buildPiece(id), out = figurate(ex, { patterns: [f.id], amount: 'all' }); assert.deepEqual(out.notes.B, ex.notes.B, `${id} ${f.id}`); }
  for (const metre of ['3/4', '4/4', '6/8', '2/2']) for (const voices of [2, 4]) { const ex = generate({ bars: 8, seed: 5, metre, texture: { voices } }).exercise; assert.notEqual(JSON.stringify(figurate(ex, { patterns: ['s_turns'], amount: 'all' }).notes), JSON.stringify(ex.notes), `${metre} ${voices}`); }
});
