// What an independent reading found wrong in the tunes themselves, before any figuration: every romantic combination with twelve seeds. The measures: tests/helpers/playing.mjs and tests/helpers/tunes.mjs
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { frozen, parallels, pieces, where } from './helpers/playing.mjs';
import { early, lifts, motif, range, stands, twice, wobbles, zigzags } from './helpers/tunes.mjs';

let all = [];
before(() => { all = pieces([101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112]); });
const few = (find, most) => { const list = all.flatMap((p) => find(p).map((f) => where(p, f))); assert.ok(list.length <= most, `${list.length} places, at most ${most}:\n${list.slice(0, 12).join('\n')}`); };

test('three hundred pieces', () => assert.ok(all.length >= 300));
test('no note of a composed tune waits outside the chord for more than a beat, or two in slow time, waltz and mazurka', () => few((p) => frozen(p.plain), 0));
test('tune and bass of a composed piece do not go in parallel fifths or octaves', () => few((p) => parallels(p.plain), 0));
test('a close that is written anew does not take away the step that a long note waits for', () => few((p) => { const old = frozen(p.plain); return frozen(p.ex).filter((f) => !old.some((g) => Math.abs(g.at - f.at) < 2.1)); }, 1));
test('the highest note of a tune stands outside the first quarter', () => few((p) => early(p.plain), 2));
test('the highest note is struck once', () => few((p) => twice(p.plain), 9));
test('no note but the last one is held for about two bars', () => few((p) => stands(p.plain), 6));
test('two notes do not alternate for a bar or longer', () => few((p) => wobbles(p.plain), 70));
test('no fifth or wider leap there and straight back', () => few((p) => zigzags(p.plain), 3));
test('within a part the tune does not jump up by a sixth from one bar to the next', () => few((p) => lifts(p.plain), 18));
test('the first piece has about an octave and one high point', () => {
  const list = all.filter((p) => p.id === 'rom_first');
  assert.ok(list.reduce((a, p) => a + range(p.plain), 0) / list.length >= 12);
  assert.ok(list.filter((p) => twice(p.plain).length || early(p.plain).length).length <= 1);
});
test('the old sequences carry one pointed rhythm through the piece', () => {
  const bars = all.filter((p) => p.id === 'rom_old_new').map((p) => motif(p.plain).bars);
  assert.ok(Math.min(...bars) >= 2 && bars.reduce((a, x) => a + x, 0) / bars.length >= 4.5, bars.join());
});
