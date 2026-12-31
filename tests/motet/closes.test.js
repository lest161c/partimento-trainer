// What the bass does in the closes, over forty pieces: 5-1 leads the last one more often than the falling step, and the bass seldom sings 8-7-8 itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { settingsOf, compose } from './pieces.js';

const MODES = [['dorian', 'D', 'minor'], ['phrygian', 'E', 'minor'], ['lydian', 'F', 'major'], ['mixolydian', 'G', 'major'], ['aeolian', 'A', 'minor'], ['ionian', 'C', 'major']];
const num = (f) => f[0] / f[1], place = (n) => n.pitch.octave * 7 + 'CDEFGAB'.indexOf(n.pitch.step);

test('the bass leaps into the last close in about six pieces of ten and seldom has the cantizans', () => {
  let leaps = 0, steps = 0, inner = 0, turned = 0;
  for (let i = 0; i < 40; i++) {
    const [churchMode, tonic, mode] = MODES[i % 6], x = compose(settingsOf({ seed: 300 + i, bars: i % 2 ? 16 : 12, texture: { voices: i % 5 < 3 ? 4 : 3 }, key: { tonic, mode }, motet: { churchMode, manner: 'palestrina' } }));
    const all = x.motet.cadences, t = num(all.at(-1).start), low = x.notes.B.filter((n) => n.pitch), before = low.findLast((n) => num(n.start) < t), into = low.findLast((n) => num(n.start) <= t), way = Math.abs(place(into) - place(before));
    if (way > 2) leaps++; else if (way === 1) steps++;
    for (const c of all.slice(0, -1)) { inner++; if (c.roles.B === 'cantizans') turned++; }
  }
  assert.ok(leaps >= 18 && leaps <= 31, `${leaps} of 40 leap, ${steps} step`); assert.ok(steps >= 6, `${steps} of 40 step`);
  assert.ok(turned / inner <= 0.2, `the bass has the cantizans in ${turned} of ${inner} inner closes`);
});
