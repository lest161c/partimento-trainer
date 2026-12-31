// Other manners share the search with Palestrina: whatever is built for them, his pieces keep every note. A deliberate change of his manner
// changes these numbers: then print them again (the test shows the new ones).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hash32 } from '../../src/shared/random.js';
import { composeMotet } from '../../src/motet/index.js';
import { settingsOf } from './pieces.js';

const CASES = [ // mode, final, third, voices, bars, seed, hash of notes, harmonies, lowest line and facts
  ['dorian', 'D', 'minor', 4, 12, 1, 2145263760],
  ['phrygian', 'E', 'minor', 4, 12, 2, 1071852020],
  ['mixolydian', 'G', 'major', 3, 12, 3, 2551075199],
  ['ionian', 'C', 'major', 4, 16, 4, 37465689],
  ['aeolian', 'A', 'minor', 4, 16, 5, 3204980308],
  ['lydian', 'F', 'major', 3, 16, 6, 1924318821],
  ['dorian', 'G', 'minor', 4, 24, 7, 1596102721],
  ['phrygian', 'A', 'minor', 3, 24, 8, 2053311515],
  ['ionian', 'F', 'major', 4, 24, 9, 1796105003],
  ['mixolydian', 'D', 'major', 4, 32, 10, 4099717489],
  ['aeolian', 'E', 'minor', 3, 32, 11, 997729840],
  ['dorian', 'D', 'minor', 4, 32, 12, 1085976170],
];
const of = ([churchMode, tonic, mode, voices, bars, seed], manner = 'palestrina') => { let x; try { x = composeMotet(settingsOf({ bars, metre: seed % 2 ? '2/2' : '4/4', texture: { voices }, key: { tonic, mode }, motet: { churchMode, manner }, seed })); } catch (e) { return e.code; } return hash32(JSON.stringify([x.notes, x.harmonies, x.lowest, x.motet])); };
for (const half of [0, 1]) test(`Palestrina keeps his notes, part ${half + 1}`, () => { const own = CASES.filter((_, i) => i % 2 === half); assert.deepEqual(own.map((c) => [...c.slice(0, 6), of(c)]), own); });
const TUNES = [
  ['dorian', 'D', 'minor', 4, 12, 1, 912887365],
  ['phrygian', 'E', 'minor', 3, 16, 2, 3091672483],
  ['mixolydian', 'G', 'major', 4, 16, 3, 1616289057],
  ['lydian', 'F', 'major', 4, 24, 4, 2983407730],
  ['aeolian', 'A', 'minor', 3, 24, 5, 2432636345],
  ['ionian', 'C', 'major', 4, 32, 6, 2232555029],
];
test('Praetorius keeps his notes', () => { assert.deepEqual(TUNES.map((c) => [...c.slice(0, 6), of(c, 'praetorius')]), TUNES); });
