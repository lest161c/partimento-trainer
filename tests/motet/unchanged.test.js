// Other manners share the search with Palestrina: whatever is built for them, his pieces keep every note. A deliberate change of his manner
// changes these numbers: then print them again (the test shows the new ones).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hash32 } from '../../src/shared/random.js';
import { composeMotet } from '../../src/motet/index.js';
import { settingsOf } from './pieces.js';

const CASES = [ // mode, final, third, voices, bars, seed, hash of notes, harmonies, lowest line and facts
  ['dorian', 'D', 'minor', 4, 12, 1, 2057090279],
  ['phrygian', 'E', 'minor', 4, 12, 2, 4139419127],
  ['mixolydian', 'G', 'major', 3, 12, 3, 4052818853],
  ['ionian', 'C', 'major', 4, 16, 4, 1609953404],
  ['aeolian', 'A', 'minor', 4, 16, 5, 2206986614],
  ['lydian', 'F', 'major', 3, 16, 6, 2375098033],
  ['dorian', 'G', 'minor', 4, 24, 7, 2323366316],
  ['phrygian', 'A', 'minor', 3, 24, 8, 1484881431],
  ['ionian', 'F', 'major', 4, 24, 9, 2866356364],
  ['mixolydian', 'D', 'major', 4, 32, 10, 1534598323],
  ['aeolian', 'E', 'minor', 3, 32, 11, 1702948015],
  ['dorian', 'D', 'minor', 4, 32, 12, 2705262242],
];
const of = ([churchMode, tonic, mode, voices, bars, seed], manner = 'palestrina') => { let x; try { x = composeMotet(settingsOf({ bars, metre: seed % 2 ? '2/2' : '4/4', texture: { voices }, key: { tonic, mode }, motet: { churchMode, manner }, seed })); } catch (e) { return e.code; } return hash32(JSON.stringify([x.notes, x.harmonies, x.lowest, x.motet])); };
for (const half of [0, 1]) test(`Palestrina keeps his notes, part ${half + 1}`, () => { const own = CASES.filter((_, i) => i % 2 === half); assert.deepEqual(own.map((c) => [...c.slice(0, 6), of(c)]), own); });
const TUNES = [
  ['dorian', 'D', 'minor', 4, 12, 1, 3478617065],
  ['phrygian', 'E', 'minor', 3, 16, 2, 3499124599],
  ['mixolydian', 'G', 'major', 4, 16, 3, 3540379666],
  ['lydian', 'F', 'major', 4, 24, 4, 3690758419],
  ['aeolian', 'A', 'minor', 3, 24, 5, 3958627030],
  ['ionian', 'C', 'major', 4, 32, 6, 1489541825],
];
test('Praetorius keeps his notes', () => { assert.deepEqual(TUNES.map((c) => [...c.slice(0, 6), of(c, 'praetorius')]), TUNES); });
