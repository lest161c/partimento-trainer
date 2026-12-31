// The schema puzzles: every slot really shows its pattern, and nothing else in the tray would fit there as well.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES, buildPuzzle } from '../src/library/puzzles.js';
import { BLOCK_BY_ID } from '../src/shared/catalogue.js';
import { toNumber } from '../src/shared/fraction.js';
import { toMusicXml } from '../src/xml/index.js';

const step = (d) => Number(d.at(-1));
/** Bass notes without repetitions, and the moves between them in steps upwards, 0 to 6. */
const heads = (list) => list.filter((x, i) => !i || x.degree !== list[i - 1].degree);
const moves = (list) => heads(list).slice(1).map((x, i) => (step(x.degree) - step(heads(list)[i].degree) + 7) % 7);
const pairs = (m, a, b) => m.length >= 3 && (m.every((x, i) => x === (i % 2 ? b : a)) || m.every((x, i) => x === (i % 2 ? a : b)));
const over5 = (list) => list.filter((x) => x.degree === '5');
const closes = (list) => { const h = heads(list).map((x) => x.degree), i = h.lastIndexOf('5'); return i >= 0 && h.length < 5 && (i === h.length - 1 || (h[i + 1] === '1' && i === h.length - 2)); };
const fourth = (x) => /(^|\/)4/.test(x.figures);
const chain = (list) => list.filter((x) => /7/.test(x.figures)).length >= 3, two = (list) => list.filter((x) => x.held && /2/.test(x.figures)).length >= 3;
const BASS = {
  ro_up: (l) => moves(l).length >= 3 && moves(l).every((x) => x === 1) && !l.some((x, i) => i && x.held), ro_down: (l) => moves(l).length >= 3 && moves(l).every((x) => x === 6) && !chain(l) && !two(l),
  seq_fifths: (l) => pairs(moves(l), 3, 3), seq_rising_fifths: (l) => pairs(moves(l), 4, 4), seq_romanesca: (l) => pairs(moves(l), 4, 1), seq_down3_up2: (l) => pairs(moves(l), 5, 1),
  seq_step76: (l) => moves(l).every((x) => x === 6) && chain(l), sus_23: (l) => moves(l).every((x) => x === 6) && two(l), seq_step56: (l) => moves(l).length >= 3 && moves(l).every((x) => x === 1) && l.some((x) => x.held),
  cad_simple: (l) => closes(l) && !over5(l).some(fourth), cad_compound: (l) => closes(l) && over5(l).some(fourth) && over5(l).length < 4, cad_double: (l) => closes(l) && over5(l).length >= 4,
};
/** Top voices in order; other notes may stand between them. */
const sings = (l, want) => { let i = 0; for (const x of l) if (x.degree === want[i]) i++; return i === want.length && l[0].degree === want[0]; };
const last = (l) => l.at(-1).degree;
const TOP = {
  sch_prinner: (l) => sings(l, ['6', '5', '4', '3']), sch_sol_fa_mi: (l) => sings(l, ['5', '4', '4', '3']), sch_do_re_mi: (l) => sings(l, ['1', '2', '3']), sch_romanesca: (l) => sings(l, ['1', '5', '1']) || sings(l, ['3', '2', '1', '7']), sch_fonte: (l) => sings(l, ['4', '3', '4', '3']) || sings(l, ['5', '4', '4', '3']),
  cad_simple: (l) => l[0].degree === '2' && last(l) === '1', cad_compound: (l) => sings(l, ['3', '2', '1']) && last(l) === '1', cad_half: (l) => ['2', '5', '7'].includes(last(l)) && !sings(l, ['6', '5', '4', '3']),
};
for (const { id, kind } of PUZZLES) test(`puzzle ${id}`, () => {
  const { shown, heard, slots, tray, puzzle } = buildPuzzle(id), rules = kind === 'bass' ? BASS : TOP;
  for (const block of tray) assert.ok(BLOCK_BY_ID[block]?.modes.includes(shown.key.mode), block);
  slots.forEach((s, i) => {
    assert.ok(s.q1 > s.q0 && s.q0 >= 0 && s.q1 <= toNumber(shown.length) && (!i || s.q0 >= slots[i - 1].q1), `span ${i}`);
    const text = s.degrees.map((d) => `${d.held ? '~' : ''}${d.degree}[${d.figures}]`).join(' ');
    assert.deepEqual([...new Set(tray)].filter((b) => rules[b](s.degrees)), [s.block], `${puzzle.title}, slot ${i + 1}: ${text}`);
  });
  for (const v of Object.values(heard.notes)) assert.ok(Math.abs(v.reduce((n, x) => n + toNumber(x.dur), 0) - toNumber(heard.length)) < 1e-9, 'bars are full');
  const xml = toMusicXml(shown, { realisation: 'none', treble: kind === 'melody' });
  assert.equal(/<sign>G/.test(xml), kind === 'melody');
});
