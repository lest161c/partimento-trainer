// Fenaroli's partimenti: the data are complete, the reading keeps every note and figure, the realisation follows them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, buildPiece, buildWithVoicings, drillSettings, homeKey, nextPiece, parsePiece } from '../src/library/build.js';
import { generate } from '../src/generate.js';
import { transposeExercise } from '../src/ui/transpose.js';
import { parseMusicXml, toMusicXml } from '../src/xml/index.js';
import { METRES } from '../src/shared/constants.js';
import { toNumber } from '../src/shared/fraction.js';
import { degreePc, dia, keyName, midi, pitchName, samePc, STEPS } from '../src/shared/pitch.js';

const built = new Map(PIECES.map((p) => [p.id, buildPiece(p.id)]));
const at = (list, t) => list.findLast((n) => toNumber(n.start) <= t + 1e-9);
const names = (id, from, to) => { const x = built.get(id).exercise, bar = toNumber(METRES[x.metre].bar); return x.notes.B.filter((n) => toNumber(n.start) >= (from - 1) * bar && toNumber(n.start) < to * bar).map((n) => (n.pitch ? pitchName(n.pitch) : 'r')).join(' '); };

test('Fenaroli 16 + 14 figured and 40 unfigured, Handel 21; every bar is full and the voices have no gaps', () => {
  assert.deepEqual([1, 2, 4].map((b) => PIECES.filter((p) => p.collection === 'fenaroli' && p.book === b).length), [16, 14, 40]);
  assert.equal(PIECES.filter((p) => p.collection === 'handel').length, 21);
  for (const [id, { exercise: x }] of built) for (const [v, list] of Object.entries(x.notes)) {
    let t = 0;
    for (const n of list) { assert.ok(Math.abs(toNumber(n.start) - t) < 1e-9, `${id} ${v}`); t += toNumber(n.dur); }
    assert.equal(t, toNumber(x.length), `${id} ${v}`);
  }
});
test('notes and figures as read by eye from the printed pages', () => {
  assert.equal(names('1-1', 1, 6), 'G2 B2 C3 D3 G2 G3 A3 B3 C4 B3 A3 G3 F#3 D3 E3 F#3 G3 F#3 E3 D3 C#3 D3');
  assert.equal(names('2-2', 1, 7), 'G3 D4 Eb4 D4 C4 Bb3 A3 G3 F3 Eb3 D3 C3 D3 G2 r');
  assert.equal(names('2-2', 8, 11), 'Bb3 F4 G4 F4 Eb4 D4 C4'); // written in the tenor clef
  assert.equal(names('4-5', 1, 5), 'Bb2 Bb3 Bb3 A3 G3 A3 F3 Bb3 Bb2 Bb2 Bb2 C3 C3 C3 C3 D3 D3 D3 D3');
  // notes the edition itself corrects by covering the old one
  assert.equal(names('2-3', 48, 48), 'D4 B3 C#4'); assert.equal(names('2-4', 36, 36), 'D3 D3 F3'); assert.equal(names('2-5', 22, 22), 'F##3'); assert.equal(names('2-7', 11, 11), 'G2 E3 D#3'); assert.equal(names('2-11', 57, 57), 'D#3 D#3 E3');
  const x = built.get('1-1').exercise, fig = x.harmonies.map((h) => h.figures.map((f) => ({ 1: '#', 0: 'n', '-1': 'b', null: '' })[f.accidental] + (f.number ?? '')).join('/'));
  assert.deepEqual(fig.slice(0, 4), ['8', '6', '5', '#']);
  assert.deepEqual(fig.slice(-5), ['5/3', '6/4', '5/4', '5/3', '8/5/3']);
  assert.equal(keyName(homeKey(PIECES[0])), 'G major'); assert.equal(keyName(homeKey(PIECES.find((p) => p.id === '2-2'))), 'G minor');
});
test('Handel: notes and figures as read by eye from the printed pages', () => {
  const figs = (no, bar) => { const x = built.get(`handel-${no}`).exercise, len = toNumber(METRES[x.metre].bar); return x.harmonies.filter((h) => h.figures.length && toNumber(h.start) >= (bar - 1) * len && toNumber(h.start) < bar * len).map((h) => h.figures.map((f) => ({ 1: '#', 0: 'n', '-1': 'b', null: '' })[f.accidental] + (f.number ?? '')).join('/')).join(' '); };
  assert.equal(names('handel-1', 1, 7), 'C3 G3 E3 A3 F3 C4 A3 F3 G3 A3 F3 G3 C3');
  assert.equal(names('handel-4', 1, 8), 'D3 A3 D3 G3 C3 F3 D3 G3 A3 A2 D3');
  assert.equal(names('handel-13', 1, 3), 'F#3 F#3 E#3 F#3 B3 A#3 B3 F#3 G#3 A3 E3 A3');
  assert.equal(figs(6, 1), '3 b 3 b'); assert.equal(figs(8, 4), '#5/# 6 # 6 6'); assert.equal(figs(13, 5), '3 #2 #/6');
  assert.equal(figs(15, 5), '6/#4/2 6 7 #6'); assert.equal(figs(16, 3), '7 6 5 6/#4/2 6'); assert.equal(figs(17, 5), '4 3 6/n4/2 6');
  assert.equal(figs(20, 8), '9/n7 8/6 n5/4 #'); assert.equal(figs(21, 6), '6/4 5/3 4/9 3/8');
  assert.ok(built.get('handel-15').exercise.blocks.some((b) => b.id === 'seq_step76'));
});
test('every printed figure is a tone of its chord and sounds where the hand has room', () => {
  let figures = 0, silent = 0;
  for (const [id, { exercise: x }] of built) for (const h of x.harmonies) {
    const bass = degreePc(h.key, h.bass), t = toNumber(h.start), up = ['S', 'A', 'T'].map((v) => at(x.notes[v], t)?.pitch).filter(Boolean);
    for (const f of h.figures) {
      const n = ((((f.number ?? 3) - 1) % 7) + 7) % 7, tone = [bass, ...h.tones.map((d) => degreePc(h.key, d))].find((p) => (STEPS.indexOf(p.step) - STEPS.indexOf(bass.step) + 7) % 7 === n);
      assert.ok(tone, `${id} ${h.id} ${f.number}`); if (f.accidental !== null) assert.equal(tone.alter, f.accidental, `${id} ${h.id}`);
      if (n) { figures++; if (!up.some((p) => samePc(p, tone))) silent++; }
    }
    for (const p of up) assert.ok([bass, ...h.tones.map((d) => degreePc(h.key, d))].some((q) => samePc(p, q)), `${id} ${h.id}: foreign tone`);
  }
  assert.ok(figures > 3000); assert.ok(silent < figures * 0.02, `${silent} of ${figures} silent`);
});
test('parallel fifths and octaves only where the report names the step', () => {
  let named = 0, chords = 0;
  for (const [id, { exercise: x, report }] of built) {
    const flagged = new Set(report.findings.map((f) => f.start.join('/'))); named += report.warnings; chords += x.harmonies.length;
    for (let i = 1; i < x.harmonies.length; i++) {
      const [a, b] = [x.harmonies[i - 1], x.harmonies[i]].map((h) => ['S', 'A', 'T', 'B'].map((v) => at(x.notes[v], toNumber(h.start)).pitch));
      if (flagged.has(x.harmonies[i].start.join('/'))) continue;
      for (let v = 0; v < 4; v++) for (let w = v + 1; w < 4; w++) {
        if (!a[v] || !a[w] || !b[v] || !b[w] || midi(a[v]) === midi(b[v]) || midi(a[w]) === midi(b[w])) continue;
        const gap = (c) => [(midi(c[v]) - midi(c[w])) % 12, (dia(c[v]) - dia(c[w])) % 7].join();
        assert.ok(!(gap(a) === gap(b) && ['7,4', '0,0'].includes(gap(b))), `${id} chord ${i + 1} voices ${v}${w}`);
      }
    }
  }
  assert.ok(named < chords * 0.015, `${named} of ${chords}`);
});
test('pieces can be written, read back, moved to other keys and revoiced', () => {
  for (const p of PIECES) {
    const x = built.get(p.id).exercise, back = parseMusicXml(toMusicXml(x));
    assert.equal(back.bars, parsePiece(p).bars);
    const y = transposeExercise(x, { step: 'D', alter: 0 });
    assert.equal(y.title, x.title); assert.equal(y.notes.B.length, x.notes.B.length); toMusicXml(y);
  }
  assert.ok(PIECES.filter((p) => buildWithVoicings(p.id).voicings.length > 0).length > 60);
  assert.equal(nextPiece('4-44'), 'handel-1'); assert.equal(nextPiece('handel-21'), '1-1');
});
test('the patterns of a piece become a drill', () => {
  for (const id of ['1-1', '2-7', '4-44', 'handel-4', 'handel-15']) { const s = drillSettings(built.get(id).exercise); assert.ok(s.blocks.length); assert.ok(generate({ ...s, seed: 1 }).report.ok, id); }
});
