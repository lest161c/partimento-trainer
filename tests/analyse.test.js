// The analysis of given pieces: every one is told from the first bar to the last, in words that fit its notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, formOf } from '../src/library/analyse.js';
import { PIECES, drillSettings } from '../src/library/build.js';
import { openById } from '../src/library/index.js';
import { MELODY_IDS, buildMelody, isRomantic, versionsOf } from '../src/library/melody.js';
import { PUZZLES } from '../src/library/puzzles.js';
import { BLOCK_BY_ID } from '../src/shared/catalogue.js';
import { toNumber as num } from '../src/shared/fraction.js';
import { degreePc, keyName, pcDegree, samePc } from '../src/shared/pitch.js';
import { generate } from '../src/generate.js';
import { parseTonic } from '../src/shared/settings.js';
import { transposeExercise } from '../src/ui/transpose.js';
import { outlineText, rowsOf } from '../src/ui/analysis.js';
import { blockTitle } from '../src/ui/form-map.js';
import { indexExercise } from '../src/ui/position.js';
import { toMusicXml } from '../src/xml/index.js';

const IDS = [...MELODY_IDS, ...PIECES.map((p) => p.id)], every = IDS.flatMap((id) => { const { voicings, ...first } = openById(id); return [first, ...voicings].map((v, i) => [`${id} ${v.label ?? i}`, v.exercise]); });
const first = (id) => openById(id).exercise, near = (a, b) => Math.abs(a - b) < 1e-6;
const has = (x, id, from, to) => x.blocks.some((b) => b.id === id && num(b.start) < to - 1e-6 && num(b.end) > from + 1e-6);

test('keys, blocks and parts cover every piece without a hole', () => {
  for (const [id, x] of every) {
    const length = num(x.length); assert.ok(x.outline, id);
    for (const list of [x.keys, x.outline.sections]) { if (list.length) { assert.ok(near(num(list[0].start), 0), id); assert.ok(near(num(list.at(-1).end), length), id); } for (let i = 1; i < list.length; i++) assert.ok(near(num(list[i - 1].end), num(list[i].start)), `${id} ${i}`); }
    let at = 0; for (const b of x.blocks) { assert.ok(num(b.start) <= at + 1e-6, `${id}: hole at ${at}`); assert.ok(num(b.end) > num(b.start), `${id}: empty block at ${at}`); at = Math.max(at, num(b.end)); } assert.ok(near(at, length), id);
    for (const [i, b] of x.blocks.entries()) { assert.equal(b.index, i); assert.ok(blockTitle(x, b), `${id}: block ${i} has no name`); assert.doesNotMatch(blockTitle(x, b), /^(Phrase|Bars?) \d/); if (i) assert.ok(num(x.blocks[i - 1].start) < num(b.start), `${id}: two blocks at ${num(b.start)}`); }
    for (const h of x.harmonies) assert.ok(x.blocks[h.block], id);
    assert.equal(keyName(x.keys[0].key), keyName(x.key), `${id} begins at home`); assert.equal(keyName(x.keys.at(-1).key), keyName(x.key), `${id} ends at home`);
  }
});
test('the harmonies keep their notes when they are told in the key of their place', () => {
  for (const id of MELODY_IDS) {
    const plain = buildMelody(id, isRomantic(id) ? versionsOf(id).at(-1).grade : 3).exercise, read = analyse(plain);
    assert.deepEqual(read.notes, plain.notes);
    plain.harmonies.forEach((h, i) => { const g = read.harmonies[i]; assert.ok(samePc(degreePc(h.key, h.bass), degreePc(g.key, g.bass)), `${id} ${h.id}`); h.tones.forEach((d, k) => assert.ok(samePc(degreePc(h.key, d), degreePc(g.key, g.tones[k])), `${id} ${h.id}`)); assert.deepEqual(g.figures, h.figures); });
  }
});
test('a common chord belongs to both keys, and the new note is new', () => {
  let pivots = 0;
  for (const [id, x] of every) x.keys.forEach((k, i) => {
    if (!i) return; const old = x.keys[i - 1].key, scale = (key, pc) => { const d = pcDegree(key, pc); return d && (/^[1-7]$/.test(d) || (key.mode === 'minor' && d === '#7')); };
    if (k.pivot) { pivots++; const h = x.harmonies.find((y) => y.id === k.pivot.harmony); for (const d of [h.bass, ...h.tones]) assert.ok(scale(old, degreePc(h.key, d)) && scale(k.key, degreePc(h.key, d)), `${id} ${h.id} ${d}`); assert.ok(samePc(degreePc(old, k.pivot.oldDegree), degreePc(k.key, k.pivot.newDegree)), id); }
    if (k.signal) assert.ok(!scale(old, degreePc(k.key, k.signal)), `${id}: ${k.signal}`);
  });
  assert.ok(pivots > 100);
});
test('cadences stand on their bass notes', () => {
  let n = 0;
  for (const [id, x] of every) {
    const bass = (q) => x.notes.B.findLast((y) => y.pitch && num(y.start) <= q + 1e-6)?.pitch;
    for (const b of x.blocks.filter((y) => /^cad_(simple|compound|double|half)$/.test(y.id))) { n++; const last = bass(num(b.end) - 1e-3), want = degreePc(b.key, b.id === 'cad_half' ? '5' : '1'); const head = x.harmonies.findLast((h) => num(h.start) < num(b.end) - 1e-6); assert.ok(samePc(degreePc(head.key, head.bass), want) || samePc(last, want), `${id}: ${b.id} at ${num(b.start)}`); }
  }
  assert.ok(n > 1000);
});
test('bass patterns that were set by hand for the puzzles are found again', () => {
  const slots = PUZZLES.filter((y) => y.kind === 'bass' && !y.from.startsWith('own:')).flatMap((z) => z.slots.map((s) => [z, s])), missed = slots.filter(([z, s]) => !has(first(z.from), s.block, s.from, s.to)).map(([z, s]) => `${z.id}: ${s.block} at ${s.from}`);
  assert.ok(slots.length > 30); assert.ok(missed.length <= slots.length * 0.05, missed.join(', ')); // four notes of a scale may belong to the cadence they lead to
});
test('Ach Herr, lass dein lieb Engelein: chords, closes and what it is not', () => {
  const x = first('melody-ach-herr'), rows = rowsOf(indexExercise(x)), chords = rows.map((r) => r.chords.map((c) => c.names).join(' | ')), names = rows.map((r) => r.patterns.map(([p]) => p).join());
  assert.equal(x.outline.form, null, 'two like lines are no pair of Stollen'); assert.ok(x.blocks.every((b) => b.id !== 'sch_fonte'), 'C minor to B flat is no Fonte in E flat');
  assert.equal(chords[0], 'I – V – vi – iii – ii7/IV – IV – I'); assert.match(chords[2], /V7\/IV – ii – V7\/V – V7 – I$/); assert.match(chords[8], /^V\/iv – iv .* V – I$/);
  assert.equal(names[1], 'Close on iii, bass 4 to 3'); assert.match(names[4], /Close on I, bass 7 to 1/); assert.ok(num(x.blocks[1].start) > 3, 'the rest before the upbeat has no name');
});
test('every line of a verse has its close, and no stretch is told in general words', () => {
  let open = 0, lines = 0, vague = 0, songs = 0, free = 0; // a romantic phrase may end open, on a dominant seventh or over a pedal: a few of them do
  for (const id of MELODY_IDS) { const x = first(id); for (const s of x.outline.sections) { const song = isRomantic(id); if (song) songs++; else lines++; if (!x.blocks.some((b) => Math.abs(num(b.end) - num(s.end)) < 1e-6 && (/^(cad_|ren_|sch_)/.test(b.id) || /^Close on/.test(b.label)))) { if (song) free++; else open++; } } vague += x.blocks.filter((b) => /(onic|ominant)$/.test(b.label) && b.role === 'filler').length; }
  assert.ok(lines > 200); assert.ok(open <= lines * 0.03, `${open} of ${lines}`); assert.ok(songs > 40 && free <= songs * 0.12, `${free} of ${songs} romantic phrases`); assert.ok(vague < 4, String(vague));
});
test('the analysis is not finer than the music', () => {
  const row = (id) => first(id).blocks.map((b) => [b.id, num(b.start), num(b.end)].join(' '));
  assert.ok(row('handel-15').includes('seq_step76 22 38'), 'one chain, not two');
  const h = first('handel-17'); assert.equal(keyName(h.keys[0].key), 'C minor'); assert.equal(num(h.keys[0].end), 4);
  let passing = 0, small = 0, all = 0;
  for (const [id, x] of every) {
    const bar = num(x.length) / x.bars; all += x.blocks.length; small += x.blocks.filter((b) => b.role === 'filler' && num(b.end) - num(b.start) <= bar / 4 + 1e-6).length;
    x.keys.forEach((k, i) => { const brief = num(k.end) - num(k.start) < 2 * bar - 1e-6; if (k.passing) assert.ok(brief && i > 0 && i < x.keys.length - 1, `${id} ${i}`); passing += k.passing ? 1 : 0; });
    for (const b of x.blocks) { const m = /^Rule of the octave, (\d) to (\d)$/.exec(b.label ?? ''); if (m) assert.ok(Math.abs(m[1] - m[2]) !== 3 || x.harmonies.filter((y) => num(y.start) >= num(b.start) - 1e-6 && num(y.start) < num(b.end) - 1e-6).length >= 5, `${id}: ${b.label}`); }
    const told = rowsOf(indexExercise(x)).flatMap((r) => r.turns).filter((t) => / in passing/.test(t)).length; assert.ok(told <= x.keys.filter((k) => k.passing).length, id);
  }
  assert.ok(first('melody-o-haupt').keys.every((k) => !k.passing), 'lines close in B flat major and in G minor'); assert.ok(first('handel-17').keys[2].passing);
  assert.ok(passing > 10); assert.ok(small < all * 0.03, `${small} of ${all}`);
});
test('Bach: cadences, keys and schemata known from the score', () => {
  const o = first('melody-o-haupt'), keys = (x) => x.keys.map((k) => keyName(k.key)).join(', ');
  assert.equal(keys(o), 'F major, D minor, Bb major, G minor, C major, F major'); assert.ok(has(o, 'sch_prinner', 4, 8)); assert.ok(has(o, 'cad_compound', 12, 19) && has(o, 'cad_compound', 45, 52));
  assert.ok(has(first('melody-ich-will-dich'), 'cad_double', 44, 52)); assert.ok(has(first('melody-wie-soll-ich'), 'cad_phrygian', 7, 11)); assert.ok(has(first('melody-aus-meines'), 'ro_up', 45, 49));
});
test('forms are read from what comes back', () => {
  for (const [letters, form] of [['A A B A', 'song'], ['A B A', 'ternary'], ["A A'", 'period'], ['A B A B C', 'bar'], ['A A B', null], ['A A B C C', null], ['A B C D', null], ['A B C D A B', 'ternary'], ["A B A B'", 'period'], ['A', null]]) assert.equal(formOf(letters.split(' ')), form, letters);
  const grade = openById('melody-ein-feste-burg').voicings.find((v) => v.exercise.piece.printed)?.exercise ?? first('melody-ein-feste-burg');
  assert.equal(outlineText(grade), ', bar form A B A B C D E F B'); assert.match(outlineText(first('melody-bin-ich-gleich')), /^, song form A B A B C D A B'$/);
});
test('the analysis moves with the piece, and the rows under the score tell all of it', () => {
  const x = first('melody-o-haupt'), y = transposeExercise(x, parseTonic('G'));
  assert.equal(y.keys.map((k) => keyName(k.key)).join(', '), 'G major, E minor, C major, A minor, D major, G major');
  x.blocks.forEach((b, i) => { if (b.role !== 'modulation') assert.equal(blockTitle(y, y.blocks[i]), blockTitle(x, b)); });
  const rows = rowsOf(indexExercise(y)); assert.equal(rows.map((r) => r.letter).join(''), 'ABCDEF'); assert.ok(rows.every((r) => r.patterns.length && r.keys.length)); assert.match(rows[1].turns.join(), /E minor/);
  for (const [id, z] of every.filter((_, i) => i % 9 === 0)) assert.ok(toMusicXml(z, { realisation: 'full', figures: 'full', degrees: true, blockLabels: true, keyLabels: true }).length > 500, id);
});
test('composed exercises are left alone, and a piece can still be drilled', () => {
  const made = generate({ seed: 3 }).exercise; assert.equal(analyse(made), made); assert.ok(rowsOf(indexExercise(made)).length);
  for (const id of ['1-1', '2-7', 'handel-15', 'melody-o-haupt']) { const s = drillSettings(first(id)); assert.ok(s.blocks.length && s.blocks.every((b) => BLOCK_BY_ID[b.id]), id); }
});
