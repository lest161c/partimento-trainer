// The tunes of the manner Praetorius on their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTune, bestTunes } from '../../src/motet/tune.js';
import { tuning } from '../../src/motet/tuning.js';
import { rng } from '../../src/shared/random.js';

const FINAL = { dorian: 'D', phrygian: 'E', lydian: 'F', mixolydian: 'G', aeolian: 'A', ionian: 'C' }, range = [28, 39];
const all = Object.entries(FINAL).flatMap(([m, step]) => [12, 16, 24, 32].flatMap((bars) => [1, 2, 3, 4, 5].map((seed) => ({ m, bars, seed, T: tuning(m, { step, alter: 0 }), t: bestTunes({ bars, T: tuning(m, { step, alter: 0 }), range, rng: rng(seed, m, bars) })[0] }))));
test('a tune for every mode and length: 2 to 4 lines, in one voice, mostly steps, back to the final', () => {
  let steps = 0, moves = 0;
  for (const { t } of all) {
    assert.ok(t && t.lines.length >= 2 && t.lines.length <= 4); assert.equal(t.lines.at(-1).goal, 0);
    const d = t.lines.flatMap((l) => l.degrees); assert.ok(t.from + Math.min(...d) >= range[0] && t.from + Math.max(...d) <= range[1]); assert.ok(new Set(t.lines.map((l) => (l.goal + 7) % 7)).size > 1, 'closes on two degrees');
    for (const l of t.lines) { assert.equal(l.degrees.length, l.rhythm.length); assert.ok(l.rhythm.at(-1) === 2 && l.rhythm.at(-2) === 1); assert.equal(l.degrees.at(-1), l.goal); assert.equal(Math.abs(l.degrees.at(-2) - l.goal), 1, 'closes by step'); for (let i = 1; i < l.degrees.length; i++) { const s = Math.abs(l.degrees[i] - l.degrees[i - 1]); moves++; if (s < 2) steps++; assert.ok(s < 5); } }
  }
  assert.ok(steps / moves > 0.65);
});
test('the rhythm changes between the lines of most tunes', () => { const same = all.filter(({ t }) => new Set(t.lines.map((l) => l.rhythm.join())).size === 1).length; assert.ok(same < all.length / 5, `${same} of ${all.length}`); });
test('lines begin differently, tunes differ from seed to seed, the same seed gives the same tune', () => {
  for (const { t } of all) assert.equal(new Set(t.lines.map((l) => l.degrees.slice(0, 4).map((x) => x - l.degrees[0]).join())).size, t.lines.length);
  assert.equal(new Set(all.map(({ m, t }) => m + JSON.stringify(t.lines.map((l) => l.degrees)))).size, all.length);
  const T = all[0].T, one = () => JSON.stringify(makeTune({ bars: 24, T, range, rng: rng(9, 'x') })); assert.equal(one(), one());
});
