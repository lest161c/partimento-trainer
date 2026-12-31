// Other manners share the search with Palestrina: whatever is built for them, his pieces keep every note. A deliberate change of his manner
// changes these numbers: then print them again (the test shows the new ones).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hash32 } from '../../src/shared/random.js';
import { composeMotet } from '../../src/motet/index.js';
import { settingsOf } from './pieces.js';

const CASES = [ // mode, final, third, voices, bars, seed, hash of notes, harmonies, lowest line and facts
  ['dorian', 'D', 'minor', 4, 12, 1, 987844798],
  ['phrygian', 'E', 'minor', 4, 12, 2, 920296903],
  ['mixolydian', 'G', 'major', 3, 12, 3, 2716392366],
  ['ionian', 'C', 'major', 4, 16, 4, 3636447462],
  ['aeolian', 'A', 'minor', 4, 16, 5, 2006972218],
  ['lydian', 'F', 'major', 3, 16, 6, 3697201546],
  ['dorian', 'G', 'minor', 4, 24, 7, 3989562732],
  ['phrygian', 'A', 'minor', 3, 24, 8, 222937093],
  ['ionian', 'F', 'major', 4, 24, 9, 1356727221],
  ['mixolydian', 'D', 'major', 4, 32, 10, 'NO_SOLUTION'],
  ['aeolian', 'E', 'minor', 3, 32, 11, 2669629752],
  ['dorian', 'D', 'minor', 4, 32, 12, 1438317806],
];
const of = ([churchMode, tonic, mode, voices, bars, seed]) => { let x; try { x = composeMotet(settingsOf({ bars, metre: seed % 2 ? '2/2' : '4/4', texture: { voices }, key: { tonic, mode }, motet: { churchMode, manner: 'palestrina' }, seed })); } catch (e) { return e.code; } return hash32(JSON.stringify([x.notes, x.harmonies, x.lowest, x.motet])); };
for (const half of [0, 1]) test(`Palestrina keeps his notes, part ${half + 1}`, () => { const own = CASES.filter((_, i) => i % 2 === half); assert.deepEqual(own.map((c) => [...c.slice(0, 6), of(c)]), own); });
