// The harmonic languages: settings, what each one asks for, and that the checker notices when it is not there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, otherVoicings } from '../src/generate.js';
import { check } from '../src/check/index.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { LANGUAGES, shiftsAsBlock } from '../src/shared/languages.js';
import { BLOCKS, BLOCK_BY_ID, inLanguage } from '../src/shared/catalogue.js';
import { STYLES, stylesOf } from '../src/shared/constants.js';
import { movesFor } from '../src/engine/library.js';
import { dia, midi, pitchName } from '../src/shared/pitch.js';

const NEW = ['renaissance', 'romantic', 'impressionist'];
const pick = (...ids) => ids.map((id) => ({ id, weight: 2 }));
const at = (x, v, t) => x.notes[v].findLast((n) => n.start[0] / n.start[1] <= t + 1e-9);
/** Pitch names of all voices at each harmony of the first statement of a block, top to bottom. */
const chords = (x, id) => { const b = x.blocks.find((q) => q.id === id), s = (f) => f[0] / f[1];
  return x.harmonies.filter((h) => s(h.start) >= s(b.start) && s(h.start) < s(b.end)).map((h) => x.voices.map((v) => at(x, v.id, s(h.start)).pitch)); };
const plain = (language, block, more = {}) => generate({ language, seed: 3, bars: 12, key: { tonic: 'C', mode: 'major' }, difficulty: 4, blocks: pick(block), upperDiminution: 'none', modulation: { enabled: false }, texture: { voices: 4 }, ...more });

test('every language is complete: own styles, blocks, closings and openings', () => {
  for (const [id, L] of Object.entries(LANGUAGES)) {
    assert.ok(stylesOf(id).length >= 2, id);
    for (const b of [...L.shares, ...L.defaultBlocks, ...L.closings]) assert.ok(BLOCK_BY_ID[b] && inLanguage(b, id), `${id} ${b}`);
    for (const c of L.closings) assert.ok(BLOCK_BY_ID[c].closes, c);
    for (const s of stylesOf(id)) for (const b of [...STYLES[s].opening, ...STYLES[s].closing, ...Object.keys(STYLES[s].prefer)]) assert.ok(inLanguage(b, id), `${s} ${b}`);
    for (const mode of ['major', 'minor']) assert.ok(movesFor(mode, 'd', id).some((m) => L.closings.includes(m.block)), `${id} ${mode}`);
  }
  assert.ok(BLOCKS.every((b) => Object.keys(LANGUAGES).some((l) => inLanguage(b.id, l))));
});
test('settings: old ones are baroque, a style names its language, strangers are removed with a message', () => {
  const issues = (s) => normaliseSettings(s).issues.map((i) => i.id);
  assert.equal(normaliseSettings({}).settings.language, 'baroque');
  assert.equal(normaliseSettings({ style: 'rom_song' }).settings.language, 'romantic');
  for (const l of NEW) { const r = normaliseSettings({ language: l }); assert.deepEqual(r.issues, [], l); assert.deepEqual(normaliseSettings(r.settings).settings, r.settings); }
  assert.ok(issues({ language: 'renaissance', blocks: pick('rom_omnibus', 'ren_tenor') }).includes('block_language'));
  assert.ok(issues({ language: 'romantic', style: 'galant' }).includes('style_language'));
  assert.ok(issues({ language: 'jazz' }).includes('invalid_value'));
  const four = normaliseSettings({ language: 'romantic', blocks: pick('rom_omnibus'), texture: { voices: 2 } });
  assert.equal(four.settings.texture.voices, 4); assert.ok(four.issues.some((i) => i.id === 'voices_for_block'));
});
test('a chord shifts as one shape when all tones follow the step of the top', () => {
  assert.ok(shiftsAsBlock({ top: '5', tones: ['5', '3', '1'] }, { top: '6', tones: ['6', '4', '2'] }));
  assert.ok(!shiftsAsBlock({ top: '5', tones: ['5', '3', '1'] }, { top: '5', tones: ['5', '6', 'b3'] }));
  assert.ok(shiftsAsBlock({ top: '1', tones: ['1', '3', '5'] }, { top: 'b7', tones: ['b7', '2', '4'] }));
});
test('omnibus: two voices stay, bass and top move against each other by semitones', () => {
  const c = chords(plain('romantic', 'rom_omnibus').exercise, 'rom_omnibus').slice(1, 6);
  assert.equal(c.length, 5);
  for (let i = 1; i < 5; i++) {
    assert.deepEqual([c[i][1], c[i][2]].map(pitchName), [c[0][1], c[0][2]].map(pitchName));
    assert.equal(midi(c[i][0]) - midi(c[i - 1][0]), -1); assert.equal(midi(c[i][3]) - midi(c[i - 1][3]), 1);
  }
});
test('parallel chords: all voices move alike, and the checker reports it when one does not', () => {
  const x = plain('impressionist', 'imp_ninths').exercise, c = chords(x, 'imp_ninths').slice(1, 4);
  for (let i = 1; i < 3; i++) assert.equal(new Set(c[i].map((p, v) => dia(p) - dia(c[i - 1][v]))).size, 1);
  const broken = structuredClone(x), h = broken.harmonies.filter((q) => broken.blocks[q.block].id === 'imp_ninths')[2];
  const n = broken.notes.A.find((q) => q.start.join() === h.start.join());
  n.pitch.octave -= 1;
  assert.ok(check(broken).findings.some((f) => f.rule === 'language' && f.severity === 'error'));
  const foreign = structuredClone(x); foreign.settings.language = 'romantic';
  assert.ok(check(foreign).findings.some((f) => f.rule === 'language' && /does not belong/.test(f.message)));
});
test('renaissance: no unprepared seventh, and one in the notes is an error', () => {
  for (const seed of [1, 2, 3]) {
    const { exercise } = generate({ language: 'renaissance', seed, bars: 16 });
    assert.ok(!exercise.harmonies.some((h) => h.bass === '5' && h.tones.includes('4')));
  }
  const baroque = generate({ seed: 1, blocks: pick('seq_fifths', 'cad_simple') }).exercise;
  assert.ok(baroque.harmonies.some((h) => h.bass === '5' && h.tones.includes('4')));
  assert.ok(check({ ...baroque, settings: { ...baroque.settings, language: 'renaissance' } }).findings.some((f) => f.rule === 'dissonance_preparation'));
});
test('the last impressionist cadence has no leading note, the others have one', () => {
  const before = (x) => { const b = x.blocks.findLast((q) => q.role === 'closing'), i = x.harmonies.findLastIndex((h) => h.start[0] / h.start[1] < b.end[0] / b.end[1]); return x.harmonies[i - 1]; };
  assert.ok(!before(plain('impressionist', 'imp_eleventh').exercise).tones.includes('7'));
  for (const id of ['rom_aug6', 'rom_neapolitan', 'rom_thirteenth']) assert.ok(before(plain('romantic', id).exercise).tones.includes('7'), id);
});
test('other upper voices exist for the new languages and pass the check', () => {
  let n = 0;
  for (const language of NEW) for (const r of otherVoicings(generate({ language, seed: 2 }).exercise)) { n++; assert.ok(r.report.ok); }
  assert.ok(n > 0);
});
