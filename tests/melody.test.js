// Melodies to harmonise: the melody stays untouched, the suggestions keep the rules, the phrases close where the verse closes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HYMNS } from '../src/library/hymns.js';
import { ROMANTIC } from '../src/library/romantic-melodies.js';
import { GRADES, MELODY_IDS, buildMelody, isRomantic, lineOf } from '../src/library/melody.js';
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
  for (const id of MELODY_IDS.filter((x) => !isRomantic(x))) {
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
  const books = [MELODY_IDS.filter((id) => !isRomantic(id)), MELODY_IDS.filter(isRomantic)];
  assert.deepEqual(books.map((b) => b.length), [HYMNS.length, ROMANTIC.length]);
  for (const book of books) assert.equal(nextById(book.at(-1)), book[0]); // the next melody comes from the same book
});
