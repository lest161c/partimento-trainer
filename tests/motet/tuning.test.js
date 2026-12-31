// The small rules of the composer: relations of pitches, motifs against themselves, plans.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tuning, natural, singable, smooth, tritoneFree, together } from '../../src/motet/tuning.js';
import { entryNotes } from '../../src/motet/subject.js';

const C = tuning('ionian', { step: 'C', alter: 0 }), p = (name) => natural(7 * Number(name.at(-1)) + 'CDEFGAB'.indexOf(name[0])) + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);
const line = (from, ...notes) => { let t = from; return notes.map(([name, dur]) => ({ s: t, e: (t += dur), p: p(name) })); };

test('relations of two pitches', () => {
  for (const [a, b, r] of [['C4', 'E4', 0], ['C4', 'A5', 0], ['C4', 'G5', 1], ['C3', 'C5', 2], ['C4', 'F4', 3], ['F4', 'B4', 3], ['C4', 'D5', 4], ['B3', 'C5', 4], ['F4', 'G#4', 5], ['C4', 'C#5', 5]]) assert.equal(C.rel(p(a), p(b)), r, `${a} ${b}`);
});
test('steps a voice may sing', () => {
  for (const [a, b, ok] of [['C4', 'G4', true], ['E4', 'C5', true], ['C5', 'E4', false], ['F4', 'B4', false], ['C4', 'A4', false], ['F4', 'G#4', false], ['C4', 'C5', true]]) assert.equal(singable(p(a), p(b), C), ok, `${a} ${b}`);
  assert.equal(smooth(p('C4'), p('E4'), p('G4'), C), true); assert.equal(smooth(p('C4'), p('F4'), p('B4'), C), false); assert.equal(smooth(p('A2'), p('D3'), p('G3'), C), false);
  assert.equal(tritoneFree(['G4', 'F4', 'G4', 'A4', 'B4', 'A4'].map(p), C), false);
});
test('two fixed lines: suspension and passing notes pass, struck dissonances and parallels do not', () => {
  const no = () => false;
  assert.equal(together(line(2, ['C5', 4], ['B4', 2], ['C5', 4]), line(4, ['D4', 4], ['C4', 4]), C, no), true, 'clausula');
  assert.equal(together(line(0, ['C5', 4], ['D5', 4]), line(0, ['E4', 4], ['E4', 4]), C, no), false, 'seventh struck against a repeated note');
  assert.equal(together(line(0, ['G4', 4], ['A4', 4]), line(0, ['C4', 4], ['D4', 4]), C, no), false, 'parallel fifths');
  assert.equal(together(line(0, ['E4', 3], ['D4', 1], ['C4', 4]), line(0, ['C4', 8]), C, no), true, 'passing eighth');
});
test('the flat stands only where it avoids a tritone', () => {
  const s = { rhythm: [4, 4, 2, 4], steps: [0, 3, 2, 1] };
  assert.deepEqual(entryNotes(0, 31, s, C).map((n) => C.pitch(n.p).step + C.pitch(n.p).alter), ['F0', 'B-1', 'A0', 'G0']);
  assert.deepEqual(entryNotes(0, 32, s, C).map((n) => C.pitch(n.p).step + C.pitch(n.p).alter), ['G0', 'C0', 'B0', 'A0']);
});
