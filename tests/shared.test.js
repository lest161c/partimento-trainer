import { lineShape, linePenalty } from '../src/shared/line.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { frac, add, mod, cmp } from '../src/shared/fraction.js';
import { degreePc, pcDegree, fifths, signatureAlter, interval, midi, pitchName } from '../src/shared/pitch.js';
import { rng } from '../src/shared/random.js';
import { normaliseSettings, parseTonic } from '../src/shared/settings.js';
import { BLOCKS, inLanguage } from '../src/shared/catalogue.js';
import { TONICS, STYLES, METRES } from '../src/shared/constants.js';
import { CATEGORIES, COMBINATIONS, blocksOf, combinationSettings, combinationsFor, modesOf, versionsOf } from '../src/shared/combinations.js';
import { PATTERNS, MODULATIONS } from '../src/engine/pattern-data.js';
import { eventsText, parseSlots, parseEvents } from '../src/engine/pattern-parse.js';
import { figuresFor, figureText } from '../src/engine/figures.js';

test('fractions stay exact', () => {
  assert.deepEqual(add([1, 3], [1, 6]), [1, 2]);
  assert.deepEqual(mod([17, 2], [3, 1]), [5, 2]);
  assert.deepEqual(frac(0, 5), [0, 1]);
  assert.equal(cmp([1, 3], [2, 6]), 0);
});
test('degrees are spelled and invert', () => {
  const k = (n, mode) => ({ tonic: parseTonic(n), mode });
  assert.equal(pitchName(degreePc(k('C#', 'minor'), '#7')), 'B#');
  assert.equal(pitchName(degreePc(k('G#', 'minor'), '#7')), 'F##');
  assert.equal(pitchName(degreePc(k('Eb', 'minor'), '6')), 'Cb');
  for (const mode of ['major', 'minor']) for (const n of TONICS[mode]) for (const d of ['1', '2', '3', '#4', '5', '#6', '7', '#7', 'b7']) assert.equal(pcDegree(k(n, mode), degreePc(k(n, mode), d)), d);
});
test('every offered key has a signature that produces its scale', () => {
  for (const mode of ['major', 'minor']) for (const n of TONICS[mode]) {
    const key = { tonic: parseTonic(n), mode }, f = fifths(key);
    assert.ok(Math.abs(f) <= 6, `${n} ${mode}`);
    for (const d of '1234567') { const pc = degreePc(key, d); assert.equal(signatureAlter(f, pc.step), pc.alter, `${n} ${mode} ${d}`); }
  }
});
test('intervals', () => {
  const C3 = { step: 'C', alter: 0, octave: 3 }, E4 = { step: 'E', alter: 0, octave: 4 };
  assert.equal(midi(C3), 48);
  assert.deepEqual(interval(C3, E4), { number: 10, semitones: 16, simple: 3, pc: 4 });
});
test('random streams repeat and differ by label', () => {
  assert.equal(rng(5, 'plan', 0).next(), rng(5, 'plan', 0).next());
  assert.notEqual(rng(5, 'plan', 0).next(), rng(5, 'plan', 1).next());
});
test('catalogue and pattern data agree', () => {
  for (const b of BLOCKS.filter((x) => x.kind === 'pattern')) {
    const vs = PATTERNS[b.id];
    assert.ok(vs, b.id);
    const bars = (v) => parseSlots(v.d).reduce((a, x) => a + x, 0) / 4 + (v.solo ? 1 : 0);
    assert.equal(b.minFrameBars, Math.min(...vs.map(bars)), b.id);
    for (const mode of ['major', 'minor']) assert.equal(vs.some((v) => eventsText(v, mode)), b.modes.includes(mode), `${b.id} ${mode}`);
  }
  assert.equal(Object.keys(PATTERNS).length, BLOCKS.filter((x) => x.kind === 'pattern').length);
  for (const s of Object.values(STYLES)) for (const id of [...Object.keys(s.prefer), ...s.opening, ...s.closing]) assert.ok(PATTERNS[id], id);
});
test('every variant fills whole bars in both frames', () => {
  const sum = (s) => parseSlots(s).reduce((a, x) => a + x, 0);
  for (const v of [...Object.values(PATTERNS), ...Object.values(MODULATIONS)].flat()) {
    assert.equal(sum(v.d) % 4, 0); assert.equal(sum(v.t) % 3, 0);
  }
});
test('a modulation link exists for every pair of keys whose old tonic is a triad of the new key', () => {
  assert.deepEqual(Object.keys(MODULATIONS).sort(), ['major:2', 'major:3', 'major:4', 'major:5', 'major:6', 'minor:3', 'minor:4', 'minor:5', 'minor:6', 'minor:7']);
});
test('every combination is known, varied and explained; every block is in one of them', () => {
  assert.equal(new Set(COMBINATIONS.map((x) => x.id)).size, COMBINATIONS.length);
  for (const x of COMBINATIONS) {
    assert.ok(x.about && x.tip && modesOf(x).length && versionsOf(x).length, x.id);
    for (const id of blocksOf(x)) assert.ok(inLanguage(id, x.language), `${x.id} ${id}`);
    for (const c of x.categories) assert.ok(CATEGORIES.some((q) => q.id === c), `${x.id} ${c}`);
  }
  for (const l of ['baroque', 'renaissance', 'romantic', 'impressionist']) assert.ok(combinationsFor(l).length >= 10, l);
  const used = new Set(COMBINATIONS.flatMap(blocksOf));
  assert.deepEqual(BLOCKS.filter((b) => b.kind === 'pattern' && !used.has(b.id)).map((b) => b.id), []);
});
test('settings are completed, repaired and idempotent', () => {
  for (const p of COMBINATIONS) {
    const { settings, issues } = normaliseSettings(combinationSettings(p.id, { seed: 3 }));
    assert.ok(!issues.some((i) => i.severity !== 'info'), `${p.id}: ${JSON.stringify(issues)}`);
    assert.deepEqual(normaliseSettings(settings).settings, settings, p.id);
  }
  assert.equal(normaliseSettings({ key: { tonic: 'Db', mode: 'minor' } }).settings.key.tonic, 'C#');
  assert.equal(normaliseSettings({ metre: '6/8', bars: 8 }).settings.bars, 12);
});
test('figures', () => {
  const C = { tonic: parseTonic('C'), mode: 'minor' };
  const ev = parseEvents('5(1 2 5) ~(#7 2 5) 6(1 2 #4) 2(4 5 #7) 1(2 3 5) ~(1 3 5)');
  assert.deepEqual(ev.map((e, i) => figureText(figuresFor(C, e, ev[i - 1], ev[i + 1], C))), ['5/4', 'n', '#6/4/3', 'n6/4/3', '9', '8']);
});
test('metres: slots fill bars', () => {
  for (const m of Object.values(METRES)) assert.equal((m.slotStrength.length * m.slot[0]) / m.slot[1], (m.bar[0] / m.bar[1]) * m.barsPerFrame);
});

test('shape of a melody', () => {
  const line = (...m) => m.map((midi, i) => ({ midi, start: i, end: i + 1 }));
  const arch = lineShape(line(67, 69, 71, 72, 74, 76, 74, 72), 8), flat = lineShape(line(67, 67, 67, 67, 69, 67, 67, 67), 8);
  assert.deepEqual([arch.range, arch.repeats, arch.peaks, arch.peakAt], [9, 0, 1, 0.625]);
  assert.ok(linePenalty(arch, 16) < linePenalty(flat, 16));
});

test('numbers out of range are answered with the range, long lists are shortened', () => {
  const text = (x) => normaliseSettings(x).issues.map((i) => i.message).join(' | ');
  assert.match(text({ tempo: 500 }), /30 to 200/); assert.match(text({ seed: 1.5 }), /whole number from 0/); assert.match(text({ seed: 'empty' }), /whole number/);
  assert.match(text({ bars: 8, blocks: BLOCKS.filter((b) => b.modes.includes('major')).map((b) => ({ id: b.id, weight: 2 })) }), /and \d+ more/);
});
