// What an independent reading found wrong in the tunes themselves, before any figuration: every romantic combination with twelve seeds. The measures: tests/helpers/playing.mjs
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { frozen, parallels, pieces, where } from './helpers/playing.mjs';

let all = [];
before(() => { all = pieces([101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112]); });
const few = (find, most) => { const list = all.flatMap((p) => find(p).map((f) => where(p, f))); assert.ok(list.length <= most, `${list.length} places, at most ${most}:\n${list.slice(0, 12).join('\n')}`); };

test('three hundred pieces', () => assert.ok(all.length >= 300));
test('no note of a composed tune waits outside the chord for more than a beat, or two in slow time, waltz and mazurka', () => few((p) => frozen(p.plain), 0));
test('tune and bass of a composed piece do not go in parallel fifths or octaves', () => few((p) => parallels(p.plain), 0));
test('a close that is written anew does not take away the step that a long note waits for', () => few((p) => { const old = frozen(p.plain); return frozen(p.ex).filter((f) => !old.some((g) => Math.abs(g.at - f.at) < 2.1)); }, 1));
