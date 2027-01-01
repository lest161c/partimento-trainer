// Figures read from the parts. All music here is written for these tests.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TICKS, reduce } from '../../src/import/index.js';
import { barTicks, brokenChords, chordOf, figureText, meaning, readChords } from '../../src/import/harmony.js';
import { buildSource } from '../../src/library/build.js';
import { degreePc, pcKey, pitchName } from '../../src/shared/pitch.js';
import { rng } from '../../src/shared/random.js';
import { line, score } from './scores.js';

/** Upper parts from top to bottom, then the bass -> figures as "time=figure", times in quarters. */
const read = (parts, more = {}) => {
  const s = score(parts.map((notes, i) => ({ id: i === parts.length - 1 ? 'B' : `P${i}`, notes })), more), r = reduce(s, { bass: 'B', from: 0, to: s.bars.length - 1, figures: 'parts', key: more.key });
  return r.source.figures.split('|').map((bar) => bar.split(' ').filter(Boolean).map((f) => { const [t, text] = f.split('='); return `${Number(t) / 16}=${text}`; }).join(' ')).join('|');
};
const C = { key: { tonic: 'C', mode: 'major' } };

test('triads carry no figure; sixths, sevenths and their inversions do', () => {
  assert.equal(read(['E5:1 C5:1 D5:1 E5:1', 'C5:1 A4:1 B4:1 C5:1', 'G4:1 F4:1 G4:1 G4:1', 'C3:1 F3:1 G3:1 C3:1'], C), '');
  assert.equal(read(['C5:1 B4:1 C5:1 D5:1|C5:4', 'G4:1 G4:1 G4:1 F4:1|E4:4', 'C4:1 D4:1 E4:1 B3:1|G3:4', 'E3:1 G3:1 C3:1 G3:1|C3:4'], C), '0=6 3=7|');
  assert.equal(read(['D5:2 C5:2', 'G4:2 G4:2', 'B2:2 C3:2'], C), '0=6'); // not left to the rule for a diminished fifth
  assert.equal(read(['D5:2 C5:2|F5:2 E5:2', 'G4:2 G4:2|D5:2 C5:2', 'F4:2 E4:2|G4:2 G4:2', 'B2:2 C3:2|B2:2 C3:2'], C), '0=6/5|0=6/5');
  assert.equal(read(['B4:2 C5:2', 'G4:2 G4:2', 'F4:2 E4:2', 'D3:2 E3:2'], C), '0=4/3 2=6');
  assert.equal(read(['D5:2 C5:2', 'B4:2 C5:2', 'G4:2 G4:2', 'F3:2 E3:2'], C), '0=4/2 2=6');
  assert.equal(read(['E5:2 D5:1 D5:1|C5:4', 'C5:2 C5:1 B4:1|G4:4', 'G4:2 G4:2|E4:4', 'G2:4|C3:4'], C), '0=6/4 2=4 3=3|');
});
test('accidentals against the signature are written, those of the signature are not', () => {
  assert.equal(read(['A4:2 G#4:2|A4:4', 'E4:2 E4:2|E4:4', 'C4:2 B3:2|C4:4', 'A2:2 E3:2|A2:4'], { key: { tonic: 'A', mode: 'minor' } }), '2=#|');
  assert.equal(read(['G4:2 F#4:2|G4:4', 'D4:2 D4:2|D4:4', 'Bb3:2 A3:2|Bb3:4', 'G2:2 D3:2|G2:4'], { fifths: -2, key: { tonic: 'G', mode: 'minor' } }), '2=#|');
  assert.equal(read(['C5:2 B4:2|C5:4', 'G4:2 G4:2|G4:4', 'Eb4:2 D4:2|Eb4:4', 'C3:2 G3:2|C3:4'], { fifths: -3, key: { tonic: 'C', mode: 'minor' } }), '2=n|');
  assert.equal(read(['A4:2 B4:2', 'D4:2 D4:2', 'F#4:2 G4:2', 'C3:2 B2:2'], { key: { tonic: 'G', mode: 'major' } }), '0=#4/2 2=6');
});
test('passing notes, neighbour notes and anticipations are no chords', () => {
  assert.equal(read(['E5:0.5 F5:0.5 G5:0.5 F5:0.5 E5:1 C5:1', 'C5:1 C5:1 C5:2', 'G4:2 G4:0.5 A4:0.5 G4:1', 'C3:2 C3:2'], C), '');
  assert.equal(read(['E5:1 D5:0.75 C5:0.25|C5:2', 'C5:1 B4:1|G4:2', 'G4:1 G4:1|E4:2', 'C3:1 G3:1|C3:2'], { ...C, metre: '2/4' }), '');
});
test('suspensions are kept with their resolution: 4-3, 7-6, 9-8, and the tied bass', () => {
  assert.equal(read(['C5:2 C5:1 B4:1|C5:4', 'E4:2 D4:2|E4:4', 'G4:2 G4:2|G4:4', 'C3:2 G3:2|C3:4'], C), '2=4 3=3|');
  assert.equal(read(['C5:2 C5:1 B4:1|B4:1 A4:1 G4:2', 'E4:2 F4:2|E4:2 E4:2', 'E3:2 D3:2|C3:2 C3:2'], C), '0=6 2=7 3=6|0=7 1=6 2=5');
  assert.equal(read(['F5:1.5 E5:0.5 E5:2', 'C5:1 G4:1 G4:2', 'F3:1 C4:0.5 C3:0.5 C3:2'], C), '1=4 1.5=3'); // half a beat each, over a bass note that belongs to the chord before
  assert.equal(read(['D5:2 D5:1 C5:1|C5:4', 'B4:2 G4:2|G4:4', 'G4:2 E4:2|E4:4', 'G3:2 C3:2|C3:4'], C), '2=9 3=8|');
  assert.equal(read(['E5:2 D5:2|D5:2 C5:2', 'C5:2 B4:2|G4:2 G4:2', 'G4:2 G4:2|B4:2 C5:2', 'C3:2 C3:2~|C3:0.5 B2:1.5 C3:2'], C).split('|')[0], '2=7/4/2');
});
test('the fourth at a cadence is resolved, however short its third is, on the last half beat', () => {
  assert.equal(read(['C5:2 C5:1.75 B4:0.25|C5:4', 'E4:2 D4:2|E4:4', 'G4:2 G4:2|G4:4', 'C3:2 G3:2|C3:4'], C), '2=4 3.5=3|');
  assert.equal(read(['A4:2 A4:0.75 G#4:0.25 A4:1', 'E4:2 B3:1 C4:1', 'C3:2 E3:0.5 E2:0.5 A2:1'], { key: { tonic: 'A', mode: 'minor' } }), '0=6 2=4 2.5=#');
  assert.equal(read(['D5:2 C5:2', 'A4:2 A4:2', 'G3:2 A3:2'], C).includes('3'), false); // no resolution in the parts: none is invented
});
test('a running bass: the notes on the beat and those with a harmony of their own carry chords, the others run through', () => {
  assert.equal(read(['E5:2 D5:2', 'C5:2 B4:2', 'G4:2 G4:2', 'C3:0.5 D3:0.5 E3:0.5 C3:0.5 G3:0.5 A3:0.5 B3:0.5 G3:0.5'], C), '2='); // the empty figure: a triad on the beat, where a short note could still belong to the chord before
  assert.equal(read(['G4:1 G4:1 G4:1 C5:1', 'E4:1 F4:1 E4:1 F4:1', 'C4:1 B3:1 C4:1 A3:1', 'C3:1 D3:1 E3:1 F3:1'], C), '1=4/3 2=6');
  assert.equal(read(['G4:3 A4:1', 'E4:3 F4:1', 'C4:3 C4:1', 'C3:1 D3:1 E3:1 F3:1'], C), '1=7/4/2 2=6'); // the chord stays over a passing quarter
});
test('broken chords sound together', () => {
  const up = (...names) => names.map((n) => `${n}:0.25`).join(' ');
  assert.equal(read([`r:0.5 ${up('G4', 'C5', 'E5', 'G4', 'C5', 'E5')} r:0.5 ${up('A4', 'D5', 'F5', 'A4', 'D5', 'F5')}|r:0.5 ${up('G4', 'D5', 'F5', 'G4', 'D5', 'F5')} r:0.5 ${up('G4', 'C5', 'E5', 'G4', 'C5', 'E5')}`, 'C4:2 C4:2|B3:2 C4:2'], C), '2=4/2|0=6/5');
  const spans = (text) => brokenChords(line(text), '4/4').map((c) => [c.from / TICKS, c.to / TICKS]);
  assert.deepEqual(spans('C4:0.5 E4:0.5 G4:0.5 E4:0.5 C4:2'), [[0, 2]]);
  assert.deepEqual(spans('C4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:0.5 A4:0.5 B4:0.5 C5:0.5'), []);
  assert.deepEqual(spans('C4:0.5 F4:0.5 B4:0.5 E5:0.5 C4:2'), []);
});
test('where the parts leave a tone open a triad is meant, over a leading note a sixth chord', () => {
  assert.equal(read(['G4:2 C5:2', 'E3:2 F3:2'], C), '');
  assert.equal(read(['D5:2 C5:2', 'B2:2 C3:2'], C), '0=6');
});
test('a chord that is held carries no second figure, also over the bar line', () => {
  assert.equal(read(['C5:4|C5:4', 'G4:4|G4:4', 'E3:4|E3:4'], C), '0=6|');
  assert.equal(read(['D5:4|D5:2 C5:2', 'B4:4|B4:2 C5:2', 'F4:4|F4:2 E4:2', 'G2:4~|G2:2 C3:2'], C), '0=7|');
});
test('figures written here mean in the library exactly the chord they were written for', () => {
  const pc = (step, alter) => ({ step, alter }), sets = [[3, 5], [3, 6], [4, 6], [3, 5, 7], [3, 5, 6], [3, 4, 6], [2, 4, 6], [4, 5], [3, 5, 9], [3, 7, 9], [4, 5, 9], [3, 6, 9], [4, 5, 7], [2, 4, 7], [2, 4, 5]], steps = 'CDEFGAB';
  let n = 0;
  for (const sig of [-4, -1, 0, 2, 5]) for (const step of steps) for (const set of sets) {
    const bass = pc(step, chordOf(pc('C', 0), null, sig) && { '-1': -1, 1: 1 }[Math.sign(sig)] && (sig > 0 ? 'FCGDAEB'.indexOf(step) < sig : 'BEADGCF'.indexOf(step) < -sig) ? Math.sign(sig) : 0);
    const plain = chordOf(bass, set.join('/'), sig).tones.filter((t) => set.includes(t.n)), at = (k, shift) => plain.map((t, i) => ({ n: t.n, pc: pc(t.pc.step, t.pc.alter + (i === k ? shift : 0)) }));
    for (const tones of [plain.map(({ n: number, pc: p }) => ({ n: number, pc: p })), ...plain.flatMap((_, k) => [at(k, 1), at(k, -1)])]) {
      if (tones.length !== set.length || tones.some((t) => Math.abs(t.pc.alter) > 2)) continue;
      const text = figureText(bass, tones, sig);
      assert.notEqual(text, null, `${step} ${JSON.stringify(tones)}`);
      assert.equal(meaning({ bass, tones: chordOf(bass, text, sig).tones }), meaning({ bass, tones }), `${step} ${text} in ${sig}`); n++;
    }
  }
  assert.ok(n > 2500, String(n));
});
test('resolutions over the same bass name what moves', () => {
  const sig = 0, tones = (text) => chordOf({ step: 'G', alter: 0 }, text, sig).tones, after = (before, now) => figureText({ step: 'G', alter: 0 }, tones(now), sig, { tones: tones(before) });
  assert.deepEqual([after('4', '3'), after('6/4', '5/3'), after('9', '8'), after('7', '6'), after('6', '5'), after('5', '6')], ['3', '5/3', '8', '6', '5', '6']);
  assert.equal(figureText({ step: 'D', alter: 0 }, chordOf({ step: 'D', alter: 0 }, '#', 0).tones, 0, { tones: chordOf({ step: 'D', alter: 0 }, '4', 0).tones }), '#');
});
test('metres in three and in dotted quarters', () => {
  assert.equal(read(['C5:3|B4:3|C5:3', 'E4:3|F4:3|E4:3', 'G4:3|G4:3|G4:3', 'C3:3|D3:3|E3:3'], { ...C, metre: '3/4' }), '|0=4/3|0=6');
  assert.equal(read(['C5:1.5 B4:1.5|C5:3', 'E4:1.5 F4:1.5|E4:3', 'G4:1.5 G4:1.5|G4:3', 'C3:0.5 E3:0.5 G3:0.5 G3:0.5 F3:0.5 D3:0.5|C3:3'], { ...C, metre: '6/8' }), '1.5=7|');
});
test('the import and the library read the same chords from a bass and its figures, also over rests', () => {
  const texts = ['6', '7', '6/5', '4/3', '4/2', '#', 'b', '9', '5/4', '3', '7/#', '#6', ''], set = (list) => [...new Set(list.map(pcKey))].sort().join(' ');
  for (let i = 0; i < 120; i++) {
    const r = rng(i, 'reader'), metre = ['4/4', '3/4', '6/8', '4/2'][i % 4], full = barTicks(metre) / 60, sig = r.int(9) - 4, bass = [], figures = new Map(), bars = Array.from({ length: 6 }, (_, b) => {
      const words = []; for (let t = 0; t < full;) { const d = Math.min(full - t, r.pick([4, 8, 16, 24, 32, 64])), at = (b * full + t) * 60; if (r.int(4)) { const pitch = { step: r.pick([...'CDEFGAB']), alter: 0, octave: 3 }; bass.push({ start: at, dur: d * 60, pitch }); words.push(`${pitchName(pitch)}:${d}`); } else words.push(`r:${d}`); if (r.int(2)) figures.set(at, r.pick(texts)); if (d > 8 && !r.int(4)) figures.set(at + d * 30, r.pick(texts)); t += d; } return words.join(' '); });
    if (!bass.length) continue;
    const text = bars.map((_, b) => [...figures].filter(([t]) => Math.floor(t / 60 / full) === b).map(([t, f]) => `${(t / 60) % full}=${f}`).join(' ')).join('|');
    const { exercise } = buildSource({ version: 1, title: '', composer: '', metre, fifths: sig, key: { tonic: 'C', mode: 'major' }, notes: bars.join('|'), figures: text, given: 'printed', firstBar: 1 });
    assert.deepEqual(readChords(bass, figures, metre, sig, bars.length * full * 60).map((h) => [h.start / TICKS, set([h.bass, ...h.tones.map((t) => t.pc)])]), exercise.harmonies.map((h) => [h.start[0] / h.start[1], set([h.bass, ...h.tones].map((d) => degreePc(h.key, d)))]), `${i}: ${bars.join('|')} ${text}`);
  }
});
