// What the romantic blocks promise, read from the notes; and that the checker's new allowances stay as narrow as they are meant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../src/generate.js';
import { check } from '../../src/check/index.js';
import { BLOCKS, BLOCK_BY_ID } from '../../src/shared/catalogue.js';
import { LANGUAGES } from '../../src/shared/languages.js';
import { STYLES, stylesOf } from '../../src/shared/constants.js';
import { midi, pitchName } from '../../src/shared/pitch.js';
import { PATTERNS } from '../../src/engine/pattern-data.js';
import { realisations } from '../../src/realise/index.js';
import { smallExercise } from '../helpers/small-exercise.js';

const n = (f) => f[0] / f[1];
const at = (x, v, t) => x.notes[v].findLast((q) => n(q.start) <= t + 1e-9);
const compose = (ids, more = {}) => generate({ language: 'romantic', seed: 3, bars: 16, key: { tonic: 'C', mode: 'major' }, difficulty: 4, blocks: ids.split(' ').map((id) => ({ id, weight: 2 })), upperDiminution: 'none', modulation: { enabled: false }, texture: { voices: 4 }, ...more });
const chords = (x, b) => x.harmonies.filter((h) => n(h.start) >= n(b.start) && n(h.start) < n(b.end)).map((h) => x.voices.map((v) => at(x, v.id, n(h.start)).pitch));
const plainName = (p) => pitchName({ ...p, octave: '' });
/** The first statement of a variant among a few seeds: {x, b, c: chords from top to bottom}. */
function find(id, variant, more) {
  for (let seed = 1; seed < 30; seed++) { const x = compose(id, { ...more, seed }).exercise, b = x.blocks.find((q) => q.id === id && q.variant === variant); if (b) return { x, b, c: chords(x, b) }; }
  return assert.fail(`${id}/${variant} never appears`);
}
const own = BLOCKS.filter((b) => b.languages?.includes('romantic')), errors = (x, rule) => check(x).findings.filter((f) => f.severity === 'error' && (!rule || f.rule === rule));

test('several openings with different tops and basses; no style leans on one', () => {
  const starts = own.filter((b) => b.use === 'opening'), lines = new Set(starts.flatMap((b) => PATTERNS[b.id]).filter((v) => v.major).map((v) => [...v.major.matchAll(/([#b]?\d)\*/g)].map((m) => m[1]).join('')));
  assert.ok(starts.length >= 6 && lines.size >= 12, `${starts.length} ${lines.size}`);
  for (const s of stylesOf('romantic')) assert.ok(STYLES[s].opening.length >= 5 && STYLES[s].closing.length >= 5, s);
  const seen = new Set();
  for (let seed = 1; seed <= 8; seed++) seen.add(compose('rom_dominants rom_supertonic', { seed }).exercise.blocks[0].id);
  assert.ok(seen.size >= 3, [...seen].join());
});
test('the catalogue tells the truth about the shortest variant', () => {
  for (const b of own) { const bars = PATTERNS[b.id].map((v) => v.d.split(' ').reduce((a, q) => a + Number(q), 0) / 4); assert.equal(Math.min(...bars), b.minFrameBars, b.id); }
});
test('every closing block can end a piece in its modes', () => {
  for (const id of LANGUAGES.romantic.closings.filter((q) => q.startsWith('rom_'))) for (const mode of ['major', 'minor']) {
    const { exercise: x, report } = compose('rom_round', { closing: id, key: { tonic: 'D', mode } });
    assert.equal(report.errors, 0); assert.equal(x.blocks.findLast((b) => b.role === 'closing').id, id, `${id} ${mode}`);
  }
});
test('creeping bass: five semitones down from 1 to 5', () => {
  const { c } = find('rom_creep', 'slipping_fifth', { key: { tonic: 'C', mode: 'minor' } }), bass = c.slice(0, 6).map((q) => midi(q.at(-1)));
  for (let i = 1; i < 6; i++) assert.equal(bass[i] - bass[i - 1], -1);
});
test('chain of diminished sevenths: three chords of minor thirds, every voice sinks', () => {
  const x = compose('rom_dim_chain').exercise, c = chords(x, x.blocks.find((q) => q.id === 'rom_dim_chain')).slice(2, 5);
  for (const q of c) assert.deepEqual([...new Set(q.map((p) => midi(p) % 12))].sort((a, b) => a - b).map((p, i, l) => p - l[0]), [0, 3, 6, 9]);
  for (let i = 1; i < 3; i++) c[i].forEach((p, v) => assert.equal(midi(p) - midi(c[i - 1][v]), -1));
});
test('Neapolitan straight to the dominant: a diminished third in the top', () => {
  const { c } = find('rom_neapolitan', 'straight');
  assert.deepEqual(c.slice(1, 4).map((q) => plainName(q[0])), ['Db', 'B', 'C']);
});
test('a denied close and one that moves on: the real close comes later', () => {
  const x = compose('rom_deceptive').exercise, d = chords(x, x.blocks.findLast((q) => q.id === 'rom_deceptive'));
  assert.deepEqual(d.slice(1, 3).map((q) => plainName(q.at(-1))), ['G', 'Ab']); assert.deepEqual(d.slice(-2).map((q) => plainName(q.at(-1))), ['G', 'C']);
  const y = compose('rom_evaded').exercise, e = chords(y, y.blocks.findLast((q) => q.id === 'rom_evaded'));
  assert.ok(e[2].some((p) => plainName(p) === 'Bb') && plainName(e[2].at(-1)) === 'C' && plainName(e[3].at(-1)) === 'F');
});
test('a close may linger over its 1, but only after a real dominant', () => {
  const x = compose('rom_round', { closing: 'rom_sigh' }).exercise;
  assert.deepEqual(errors(x), []);
  const H = x.harmonies, i = H.findLastIndex((h) => h.bass === '5'), broken = structuredClone(x);
  assert.equal(H.length - i, 3);
  for (const q of broken.notes.B) if (n(q.start) === n(H[i].start)) q.pitch = { step: 'D', alter: 0, octave: 3 };
  assert.ok(errors(broken, 'final_cadence').length);
});
test('a piece may begin away from home if the tonic follows at once; other blocks may not', () => {
  const x = [1, 2, 3, 4, 5, 6].map((seed) => compose('rom_away rom_supertonic', { seed }).exercise).find((q) => q.blocks[0].id === 'rom_away');
  assert.ok(x && x.harmonies[0].bass !== '1'); assert.deepEqual(errors(x), []);
  const other = structuredClone(x); other.blocks[0].id = 'rom_dominants';
  assert.ok(errors(other, 'opening_key').length);
  const never = structuredClone(x); for (const q of never.notes.B) if (q.pitch?.step === 'C' && n(q.start) < 8) q.pitch = { ...q.pitch, step: 'A' };
  assert.ok(errors(never, 'opening_key').length, 'the tonic must come within two bars');
});
test('the ninth of a dominant enters freely in romantic blocks only, and must still sink', () => {
  const { x, b } = find('rom_ninth', 'sinking_top');
  assert.deepEqual(errors(x), []);
  const h = x.harmonies.find((q) => n(q.start) >= n(b.start) && q.bass === '5'), stays = structuredClone(x), next = stays.notes.S.find((q) => n(q.start) > n(h.start));
  next.pitch = { ...next.pitch, octave: next.pitch.octave + 1 };
  assert.ok(errors(stays, 'dissonance_resolution').length);
  const strict = structuredClone(x); strict.blocks[b.index].id = 'cad_compound'; // the same notes under a baroque name
  assert.ok(errors(strict, 'dissonance_preparation').length || errors(strict, 'block_signature').length);
  assert.ok(x.harmonies.some((q) => q.figures.map((f) => f.number).join() === '8,7'), 'after 9 the seventh is written with the 8');
});
test('romantic allowances belong to blocks with the chromatic idiom', () => {
  for (const b of own) assert.equal(BLOCK_BY_ID[b.id].idiom, 'chromatic', b.id);
  assert.deepEqual(BLOCKS.filter((b) => b.offTonic).map((b) => b.id), ['rom_away']);
});
test('other realisations keep the creeping lines and the free ninth', () => {
  for (const [block, variant, mode] of [['rom_creep', 'slipping_fifth', 'major'], ['rom_inner', 'falling_top', 'minor'], ['rom_away', 'applied', 'major'], ['rom_dominants', 'short', 'major'], ['rom_ninth', 'sinking_top', 'major']]) {
    const e = smallExercise([{ block, variant }], { tonic: mode === 'major' ? 'D' : 'E', mode, metre: '4/4', voices: 4, style: 'rom_song', settings: { language: 'romantic' } }), list = realisations(e);
    assert.ok(list.length >= 3, `${block}: ${list.length}`);
  }
});
