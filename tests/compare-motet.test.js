// The measuring tool on small examples with known answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { measure, suspensions, imitation, shortEntries, cadences, sonority, fromExercise, pulseOf } from '../tools/compare-motet.mjs';
import { generate } from '../src/generate.js';
import { genreSettings } from '../src/shared/genres.js';

const NAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** One string per voice, top first: "C5:2 r:1 F#4:0.5" */
function score(voices, more = {}) {
  const notes = [];
  voices.forEach((text, v) => { let t = 0; for (const w of text.trim().split(/\s+/)) { const [p, d] = w.split(':'), len = Number(d), m = /^([A-G])([#b]?)(\d)$/.exec(p); if (m) notes.push([v, t, len, NAT[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1), Number(m[3]) * 7 + 'CDEFGAB'.indexOf(m[1])]); t += len; } });
  return { id: 'x', composer: 'test', voices: voices.map((_, i) => `v${i}`), metre: '4/4', pulse: 1, final: 'C', signature: 0, notes, ...more };
}
function lines(s) { const V = s.voices.map(() => []); for (const [v, at, len, midi, step] of s.notes) V[v].push({ v, at, end: at + len, len, midi, step }); for (const l of V) l.forEach((n, i) => { n.i = i; n.prev = l[i - 1] && l[i - 1].end === n.at ? l[i - 1] : null; n.next = l[i + 1] && l[i + 1].at === n.end ? l[i + 1] : null; }); return V; }
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 0.01, `${text ?? ''} ${a} is not ${b}`);
const sus = (s) => suspensions(lines(s), s);

test('texture: voices sounding, rests, last entry', () => {
  const r = measure(score(['C5:4 r:4 C5:4 C5:4', 'r:8 E4:4 E4:4', 'C4:4 C4:4 C4:4 C4:4']));
  near(r.sounding, (12 + 8 + 16) / 16); near(r.fullTime, 50); near(r.thinTime, 25); near(r.restShare, 25); near(r.lastEntry, 8);
  near(r.rests, 1 / 3 / (16 / 40)); near(r.restLength, 4); // the wait before the first entry is no rest between phrases
});
test('attacks: chords together against staggered lines', () => {
  const block = measure(score(['C5:2 D5:2 E5:2 D5:2 ', 'G4:2 G4:2 G4:2 G4:2 ', 'E4:2 D4:2 C4:2 B3:2 '].map((x) => x.repeat(2))));
  near(block.homorhythm, 100); near(block.togetherness, 100); near(block.oneVoiceAttacks, 0); near(block.independence, 0); near(block.heldOver, 0); near(block.attacksPerPulse, 0.5);
  const v = 'C4:4 D4:4 E4:4 D4:4 C4:4 D4:4 E4:4 D4:4', free = measure(score([v, `r:1 ${v}`, `r:2 ${v}`]));
  near(free.homorhythm, 0); near(free.independence, 100); near(free.oneVoiceAttacks, 100); assert.ok(free.heldOver > 85);
});
test('imitation: entry after two pulses a fifth lower, not by parallel motion, not upside down', () => {
  const s = score(['C5:2 D5:1 E5:1 F5:1 G5:3 E5:4', 'r:8 F4:2 G4:1 A4:1 B4:1 C5:3 A4:4']), a = imitation(lines(s), 1);
  assert.equal(a.answers.length, 1); near(a.answers[0].wait, 8); assert.equal(a.answers[0].pitch, -4); assert.equal(a.answers[0].entry, true); near(a.share, 100);
  const tonal = score(['C5:2 G4:1 A4:1 B4:1 C5:3', 'r:4 G4:1 C4:1 D4:1 E4:1 F4:3']); assert.equal(imitation(lines(tonal), 1).answers.length, 1, 'fifth answered by a fourth or the like');
  const parallel = score(['C5:2 D5:1 E5:1 F5:1 G5:3', 'A4:2 B4:1 C5:1 D5:1 E5:3']); assert.equal(imitation(lines(parallel), 1).answers.length, 0);
  const mirror = score(['C5:2 D5:1 E5:1 F5:1 G5:3', 'r:4 C5:2 B4:1 A4:1 G4:1 F4:3']); assert.equal(imitation(lines(mirror), 1).answers.length, 0); assert.equal(imitation(lines(mirror), 1, -1).answers.length, 1);
  const rhythm = score(['C5:2 D5:1 E5:1 F5:1 G5:3', 'r:4 C4:2 D4:2 E4:0.5 F4:1 G4:3']); assert.equal(imitation(lines(rhythm), 1).answers.length, 0);
});
test('a head of only three notes is an entry after a rest, not in the middle of a line', () => {
  assert.equal(shortEntries(lines(score(['C5:1 E5:1 G5:2 D5:4', 'r:4 G3:1 B3:1 D4:2 C4:2'])), 1), 1); assert.equal(shortEntries(lines(score(['C5:1 E5:1 G5:2 D5:4', 'C4:4 G3:1 B3:1 D4:2 C4:2'])), 1), 0);
});
test('melody: intervals, turn after a leap, run, range', () => {
  const r = measure(score(['C5:1 D5:1 E5:1 F5:1 C5:1 D5:1 D5:1 F5:1', 'C4:4 C4:4']));
  near(r.step, 400 / 7); near(r.repeat, 100 / 7); near(r.third, 100 / 7); near(r.fourthFifth, 100 / 7); near(r.leapTurned, 100); near(r.leapTurnedStep, 100); near(r.range, 2.5); near(r.run, 2.5); near(r.repeatBass, 100);
});
test('lengths of notes count in pulses', () => {
  const a = measure(score(['C5:2 D5:1 E5:1 F5:4', 'C4:4 C4:4'], { pulse: 2, metre: '4/2' })); near(a.halfPulse, 100 / 3); near(a.onePulse, 100 / 6); near(a.twoPulses, 50); near(a.rhythmBits, 1.459);
  const s = measure(score(['C5:1 D5:2 E5:1 F5:4', 'C4:4 C4:4'])); near(s.syncopated, 100 / 6);
});
test('sonorities', () => {
  assert.equal(sonority([48, 60, 64, 67]), 'triad'); assert.equal(sonority([50, 65, 69]), 'triad'); assert.equal(sonority([52, 60, 67]), 'sixth'); assert.equal(sonority([50, 65, 71]), 'sixth');
  assert.equal(sonority([48, 55, 60]), 'open'); assert.equal(sonority([48, 60, 64]), 'bare'); assert.equal(sonority([43, 60, 64]), 'dissonant'); assert.equal(sonority([48, 65, 67]), 'dissonant'); assert.equal(sonority([47, 62, 66, 70]), 'dissonant');
});
test('suspensions: 7-6, 4-3, 9-8, 2-3, ornamented, struck again, and no passing notes', () => {
  assert.deepEqual(sus(score(['G4:2 C5:2 B4:2', 'E4:3 D4:3'].map((x, i) => (i ? 'E4:2 D4:4' : 'r:1 C5:2 B4:1 C5:2')))).map((x) => [x.type, x.at, x.len]), [['7-6', 2, 1]]);
  assert.deepEqual(sus(score(['r:1 C5:2 B4:1 C5:4', 'C4:2 G3:2 C4:4'])).map((x) => x.type), ['4-3']);
  assert.deepEqual(sus(score(['r:1 D5:2 C5:1 C5:4', 'G3:2 C4:2 C4:4'])).map((x) => x.type), ['9-8']);
  assert.deepEqual(sus(score(['G4:2 A4:2 G4:4', 'r:1 G3:2 F3:1 E3:4'])).map((x) => x.type), ['2-3 bass']);
  const orn = sus(score(['r:2 C5:4 B4:0.5 A4:0.5 B4:1 C5:4', 'C4:4 G3:4 C4:4'], { metre: '4/2', pulse: 2 })); assert.equal(orn.length, 1); assert.equal(orn[0].type, '4-3');
  assert.equal(sus(score(['C5:2 C5:1 B4:1 C5:4', 'C4:2 G3:2 C4:4'])).filter((x) => x.struck).length, 1);
  assert.equal(sus(score(['C5:4 B4:4', 'E4:1 D4:1 E4:1 F4:1 G4:4'])).length, 0, 'passing note under a held one');
  assert.equal(sus(score(['r:1 C5:2 D5:1 E5:4', 'C4:2 G3:2 C4:4'])).length, 0, 'rises instead');
  assert.equal(pulseOf(score(['r:2 C5:4 B4:2 C5:2 F5:4 E5:2 D5:2 C5:4 B4:2 r:2 C5:4 B4:2 C5:4', 'C4:4 G3:4 A3:4 B3:4 C4:4 G3:4 C4:4 G3:4 C4:4'], { pulse: undefined, metre: '4/2' })), 2);
});
test('unprepared dissonance on strong beats is told from suspensions', () => {
  near(measure(score(['r:1 C5:2 B4:1 C5:4', 'C4:2 G3:2 C4:4', 'E4:2 D4:2 E4:4'])).unpreparedStrong, 0);
  near(measure(score(['E5:2 C5:2 C5:4', 'C4:2 D4:2 C4:4'])).unpreparedStrong, 25);
  near(measure(score(['E5:1 F5:1 G5:2 E5:4', 'C4:4 C4:4'])).unpreparedWeak, 25); near(measure(score(['E5:1 F5:1 G5:2 E5:4', 'C4:4 C4:4'])).dissonanceByLeap, 0);
  assert.ok(measure(score(['E5:1 F5:1 C5:2 E5:4', 'C4:4 C4:4'])).dissonanceByLeap > 0);
});
test('cadences: clausula pair, syncope, bass, a voice held across, all stop', () => {
  const full = score(['r:1 C5:2 B4:1 C5:4', 'G4:2 G4:2 G4:4', 'E4:2 D4:2 C4:4', 'C4:2 G3:2 C3:4']), c = cadences(lines(full), 1, 8);
  assert.equal(c.length, 1); assert.deepEqual([c[0].at, c[0].pc, c[0].pair, c[0].bass, c[0].syncopated, c[0].held, c[0].phrygian], [4, 0, true, true, true, false, false]);
  const bassOnly = cadences(lines(score(['C5:2 B4:2 C5:4', 'C4:2 G3:2 C3:4'])), 1, 8); assert.deepEqual([bassOnly[0].pair, bassOnly[0].bass], [false, true]);
  const phr = cadences(lines(score(['E5:2 D5:2 E5:4', 'G4:2 F4:2 E4:4'])), 1, 8); assert.deepEqual([phr.length, phr[0].phrygian, phr[0].pc], [1, true, 4]);
  const held = score(['r:1 C5:2 B4:1 C5:4 E5:4 F5:4 E5:4', 'E4:2 D4:2 C4:4 C4:4 C4:4 C4:4', 'C4:2 G4:4 G4:2 C4:4 A4:4 G4:4']), r = measure(held); near(r.cadences, 2); near(r.cadencesPlain, 0); near(r.cadenceWithTenor, 100); near(r.cadenceHeld, 100); near(r.cadenceStops, 0); near(r.cadenceHome, 100);
  assert.equal(cadences(lines(score(['C5:1 D5:1 E5:2 F5:4', 'C4:4 C4:4'])), 1, 8).length, 0);
});
test('a meeting of 7-1 and 5-1 without the syncope is no formal cadence', () => { const r = measure(score(['C5:2 B4:2 C5:4 D5:4 C5:4', 'C4:2 G3:2 C3:4 G3:4 C3:4'])); near(r.cadences, 0); near(r.cadencesPlain, 2.5); });
test('harmonic rhythm and steps of the root', () => {
  const r = measure(score(['E5:2 F5:2 D5:2 E5:2', 'G4:2 A4:2 G4:2 G4:2', 'C4:2 F3:2 B3:2 C4:2'])); near(r.harmonicRhythm, 2); near(r.rootFallFifth, 200 / 3); near(r.rootStep, 100 / 3);
});
// bars with fewer than four notes in all voices are not counted: a long chord returns by chance
test('repeated bars and accidentals', () => {
  const s = measure(score(['C5:1 D5:1 E5:1 F5:1 G5:2 E5:2 C5:1 D5:1 E5:1 F5:1 F#5:2 G5:2', 'C4:4 C4:4 C4:4 D4:4'])); near(s.repeatedBars, 50); near(s.raised, 100 / 16); near(s.lowered, 0);
  const f = measure(score(['Bb4:4 B4:4', 'F4:4 F4:4'], { signature: -1 })); near(f.raised, 25); near(f.lowered, 0);
});
test('a piece that begins with a short rest keeps its bars', () => near(measure(score(['r:1 E5:3 D5:4', 'r:1 G4:3 G4:4', 'r:2 C4:2 B3:4'])).triadStrong, 100 / 3));
test('six voices, two voices, a continuo and our own exercises', () => {
  const v = 'C4:4 D4:4 E4:4 D4:4'; near(measure(score([v, v, v, v, v, v])).soundingShare, 100); near(measure(score([v, v])).soundingShare, 100);
  const bc = measure({ ...score(['r:8 E5:4 D5:4', 'r:8 G4:4 G4:4', 'C4:4 G3:4 C4:4 B3:4']), voices: ['a', 'b', 'BC'] }); near(bc.soundingShare, 100); near(bc.triadStrong, 50);
  const { exercise } = generate({ ...genreSettings('motet', { seed: 1 }), form: { id: 'period', returns: 'same' } }), s = fromExercise(exercise), r = measure(s);
  assert.equal(s.voices.length, 4); near(Math.max(...s.notes.map((n) => n[1] + n[2])), exercise.length[0] / exercise.length[1]); assert.ok(s.notes.every((n) => n[3] >= 36 && n[3] <= 81)); assert.ok(r.repeatedBars > 30, 'its second half repeats the first');
});
