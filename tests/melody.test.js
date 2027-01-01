// Melodies to harmonise: the melody stays untouched, the suggestions keep the rules, the phrases close where the verse closes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BACH } from '../src/library/bach.js';
import { HYMNS } from '../src/library/hymns.js';
import { ROMANTIC } from '../src/library/romantic-melodies.js';
import { BY_BACH, GRADES, HIS_BASS, MELODY_IDS, buildMelody, isBach, isRomantic, lineOf } from '../src/library/melody.js';
import { isPiece, kindOf, nextById, openById } from '../src/library/index.js';
import { check } from '../src/check/index.js';
import { midi, pcDegree } from '../src/shared/pitch.js';
import { toNumber } from '../src/shared/fraction.js';
import { toMusicXml } from '../src/xml/index.js';
import { parseMusicXml } from '../src/xml/read.js';

const made = new Map(MELODY_IDS.map((id) => [id, openById(id)]));
const each = (fn) => { for (const h of HYMNS) { const { voicings, ...first } = made.get(`melody-${h.id}`); fn(h, [first, ...voicings]); } };
/** Sounding pitches with their length, ties joined. */
const tune = (list) => list.filter((n) => n.pitch).reduce((out, n) => { const d = n.dur[0] / n.dur[1]; if (n.tieStop) out.at(-1)[1] += d; else out.push([midi(n.pitch), d]); return out; }, []);

test('all four voices of the source are equally long and fill the verse', () => {
  for (const h of HYMNS) {
    const sum = (v) => h[v].split(' ').reduce((s, w) => s + parseFloat(w.split(':')[1]), 0);
    for (const v of 'SATB') assert.equal(sum(v), h.phrases.reduce((a, b) => a + b), `${h.id} ${v}`);
  }
});
test('the melody is the same in every version', () => {
  each((h, versions) => { const own = tune(lineOf(h, 'S').map((n, i, l) => ({ pitch: n.pitch, dur: [n.dur, 8], tieStop: Boolean(i && l[i - 1].tie) }))); for (const v of versions) assert.deepEqual(tune(v.exercise.notes.S), own, `${h.id} ${v.label}`); });
});
test('no suggestion breaks a rule of voice leading between its own voices', () => {
  each((h, versions) => {
    for (const v of versions.filter((x) => !x.exercise.piece.printed)) {
      assert.equal(v.forced, 0, `${h.id} ${v.label}`);
      const bad = check(v.exercise).findings.filter((f) => f.severity === 'error' && ['structure', 'parallel_fifths', 'parallel_octaves', 'crossing', 'range', 'figures'].includes(f.rule));
      assert.deepEqual(bad.map((f) => f.message), [], `${h.id} ${v.label}`);
      // The First Noel falls 4 3: plagal in plain triads. Veni Emmanuel sings the lowered 7 before its last note: its dominant comes a chord earlier.
      const H = v.exercise.harmonies, before = h.id === 'veni-emmanuel' ? H.findLast((x) => !/^i\./.test(x.note)) : H.at(-2);
      assert.equal(H.at(-1).bass, '1', h.id); assert.match(before.note, h.id === 'first-noel' ? /^(V|IV)/ : /^V/, `${h.id} ${v.label} closes with a dominant`);
    }
  });
});
test('the simplest grade has no seventh chords except where the melody needs one', () => {
  for (const id of MELODY_IDS.filter((x) => !isBach(x) && !isRomantic(x))) {
    const { exercise: x } = buildMelody(id, 0);
    for (const h of x.harmonies) {
      const sung = x.notes.S.filter((n) => n.pitch && toNumber(n.start) > toNumber(h.start) && toNumber(n.start) < toNumber(h.start) + toNumber(h.dur)).map((n) => pcDegree(x.key, n.pitch));
      if (!sung.includes('4')) assert.doesNotMatch(h.note, /^[iv]+[°]?(7|6\/5|4\/3|4\/2)(\.|$)|^V(7|6\/5|4\/3|4\/2)\./, id);
    }
  }
});
test('the hymn-book setting has the notes of the source in all voices', () => {
  each((h, versions) => {
    const x = versions.find((v) => v.exercise.piece.printed).exercise;
    for (const v of 'SATB') assert.deepEqual(tune(x.notes[v]), tune(lineOf(h, v).map((n, i, l) => ({ pitch: n.pitch, dur: [n.dur, 8], tieStop: Boolean(i && l[i - 1].tie) }))), `${h.id} ${v}`);
    assert.ok(x.harmonies.length > x.bars);
  });
});
test('every version can be written as MusicXML and offers at least three harmonisations', () => {
  each((h, versions) => { assert.ok(versions.length >= 3, h.id); for (const v of versions) parseMusicXml(toMusicXml(v.exercise, { realisation: 'full', figures: 'full' })); assert.equal(versions[0].label, GRADES[1]); assert.ok(toNumber(versions[0].exercise.length) > 0); });
});
test('the library knows its ids and nothing else', () => {
  assert.equal(kindOf('1-1'), 'historical'); assert.equal(kindOf('melody-st-anne'), 'melody'); assert.equal(kindOf('octave-bach-major-up'), 'octave');
  for (const bad of ['constructor', '__proto__', 'melody-', '', null, 3, {}]) assert.equal(isPiece(bad), false, String(bad));
  const books = [MELODY_IDS.filter((id) => !isBach(id) && !isRomantic(id)), MELODY_IDS.filter(isBach), MELODY_IDS.filter(isRomantic)];
  assert.deepEqual(books.map((b) => b.length), [HYMNS.length, BACH.length, ROMANTIC.length]);
  for (const book of books) assert.equal(nextById(book.at(-1)), book[0], 'each book is a round of its own');
});

// Bach's melodies: the solution is what he wrote
const written = (h, v) => tune(lineOf(h, v).map((n, i, l) => ({ pitch: n.pitch, dur: [n.dur, 8], tieStop: Boolean(i && l[i - 1].tie) })));
test('Bach: every voice fills the piece, ids are new, sources are named', () => {
  assert.equal(new Set([...HYMNS, ...BACH].map((h) => h.id)).size, HYMNS.length + BACH.length); assert.ok(BACH.length >= 20);
  for (const h of BACH) {
    const sum = (v) => h[v].split(' ').reduce((s, w) => s + parseFloat(w.split(':')[1]), 0), voices = h.figures ? ['S', 'B'] : ['S', 'A', 'T', 'B'];
    for (const v of voices) assert.equal(sum(v), h.phrases.reduce((a, b) => a + b), `${h.id} ${v}`);
    if (h.figures) { assert.equal(h.figures.split(' ').length, h.B.split(' ').length, h.id); assert.ok(!h.A && !h.T); }
    assert.match(h.bwv, /^\d+(\/\d+)?$/);
  }
});
test('Bach: his own notes come first, untouched; inner voices are ours only where he left figures', () => {
  for (const h of BACH) {
    const { voicings, ...first } = made.get(`melody-${h.id}`), x = first.exercise;
    assert.equal(first.label, h.figures ? HIS_BASS : BY_BACH); assert.equal(x.piece.bwv, h.bwv);
    for (const v of h.figures ? ['S', 'B'] : ['S', 'A', 'T', 'B']) assert.deepEqual(tune(x.notes[v]), written(h, v), `${h.id} ${v}`);
    assert.equal(Boolean(x.piece.ours), Boolean(h.figures), h.id);
    for (const v of voicings) { assert.deepEqual(tune(v.exercise.notes.S), written(h, 'S'), `${h.id} ${v.label}`); assert.equal(v.forced, 0, `${h.id} ${v.label}`); }
    for (const v of [first, ...voicings]) parseMusicXml(toMusicXml(v.exercise, { realisation: 'full', figures: 'full' }));
    const H = x.harmonies; for (let i = 1; i < H.length; i++) assert.ok(Math.abs(toNumber(H[i - 1].start) + toNumber(H[i - 1].dur) - toNumber(H[i].start)) < 1e-9, `${h.id}: no hole before harmony ${i + 1}`);
  }
});
test('Bach: places read by eye in the Bach-Gesellschaft edition', () => {
  const at = (id, v, q) => { let t = 0; for (const w of BACH.find((h) => h.id === id)[v].split(' ')) { const [n, l] = w.replace('~', '').split(':'); if (q < t + Number(l)) return n; t += Number(l); } return null; };
  assert.equal(at('wachet-auf', 'B', 13), 'C3'); assert.equal(at('wachet-auf', 'B', 82), 'G3'); // vol. 28, p. 284
  assert.equal(at('allein-gott', 'T', 31), 'A3'); // vol. 23, p. 116
});
test('Bach: the first line of O Haupt is a Prinner, 6 5 4 3 over 4 3 2 1', () => {
  const x = made.get('melody-o-haupt').exercise, on = (v, q) => pcDegree(x.key, x.notes[v].find((n) => toNumber(n.start) === q).pitch);
  assert.deepEqual([4, 5, 6, 7].map((q) => on('S', q) + on('B', q)), ['64', '53', '42', '31']);
});
