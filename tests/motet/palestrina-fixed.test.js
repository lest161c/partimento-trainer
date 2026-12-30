// The manner Palestrina is not to change by accident while other manners are built beside it: twelve pieces, one number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hash32 } from '../../src/shared/random.js';
import { CHURCH_MODES } from '../../src/shared/motet.js';
import { settingsOf, compose } from './pieces.js';

const FINAL = { dorian: 'D', phrygian: 'E', lydian: 'F', mixolydian: 'G', aeolian: 'A', ionian: 'C' };
test('manner Palestrina: the same notes as before', () => {
  let i = 0; const all = Object.entries(CHURCH_MODES).flatMap(([churchMode, m]) => [3, 4].map((voices) => {
    i++; const x = compose(settingsOf({ bars: [12, 16, 24, 32][i % 4], texture: { voices }, key: { tonic: FINAL[churchMode], mode: m.key }, motet: { churchMode, manner: 'palestrina' }, seed: 40 + i }));
    return hash32(JSON.stringify(Object.values(x.notes).map((l) => l.map((n) => [n.start, n.dur, n.pitch])))).toString(16);
  }));
  assert.equal(hash32(all.join()).toString(16), 'd962aa50', all.join(' '));
});
