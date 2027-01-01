// The catalogue of chorales, the choice of a tune in the settings, and that the checker hears every changed note.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../src/generate.js';
import { CHORALES, choraleOf, linesFor } from '../../src/shared/chorales.js';
import { hash32 } from '../../src/shared/random.js';
import { churchModeOf, MOTET_BARS } from '../../src/shared/motet.js';
import { normaliseSettings } from '../../src/shared/settings.js';
import { toMusicXml } from '../../src/xml/index.js';
import { chorale, errorsOf } from './chorales.js';

test('the melodies are those that were compared with their sources', () => {
  // A new number here needs a source: SPEC-LIBRARY.md section 5.
  assert.equal(hash32(JSON.stringify(CHORALES.map((c) => [c.id, c.zahn, c.mode, c.final, c.lines]))), 4135341606);
  for (const c of CHORALES) for (const l of c.lines) assert.ok(l.steps.length === l.lengths.length && l.steps.length === l.signs.length && l.steps.length >= 4 && l.signs.every((x) => Math.abs(x) < 2), c.id);
});
test('a piece ends with a line that closes on the final, and every chorale fits some length', () => {
  for (const c of CHORALES) for (const voices of [3, 4]) {
    const fits = MOTET_BARS.filter((n) => linesFor(c, n, voices)); assert.ok(fits.length, c.id);
    for (const n of fits) assert.equal(c.lines[linesFor(c, n, voices) - 1].steps.at(-1) % 7, 0, `${c.id} ${n}`);
  }
});
test('settings: a new tune is not written down, a chorale brings its mode and its length', () => {
  const plain = normaliseSettings(chorale({ bars: 16 })), same = normaliseSettings(chorale({ bars: 16, motet: { tune: 'new' } })); assert.deepEqual(same, plain); assert.ok(!('tune' in plain.settings.motet));
  const { settings, issues } = normaliseSettings(chorale({ bars: 12, texture: { voices: 3 }, motet: { tune: 'aus_tiefer_not', churchMode: 'ionian' } }));
  assert.equal(churchModeOf(settings), 'phrygian'); assert.equal(settings.key.mode, 'minor'); assert.ok(issues.some((i) => i.id === 'motet_tune_mode')); assert.deepEqual(normaliseSettings(settings), { settings, issues: [] });
  const short = normaliseSettings(chorale({ bars: 12, motet: { tune: 'vom_himmel' } })); assert.equal(short.settings.bars, 24); assert.ok(short.issues.some((i) => i.id === 'motet_tune_bars'));
  assert.ok(normaliseSettings(chorale({ bars: 12, motet: { tune: 'toString' } })).issues.some((i) => i.id === 'invalid_value'));
  assert.ok(!('tune' in normaliseSettings(chorale({ motet: { manner: 'schuetz', tune: 'vom_himmel' } })).settings.motet));
});
test('any chorale: the seed draws among those that fit', () => {
  const seen = new Set(); for (let seed = 1; seed < 80; seed++) for (const voices of [3, 4]) { const { settings } = normaliseSettings(chorale({ bars: 32, texture: { voices }, seed, motet: { tune: 'any' } })), c = choraleOf(settings); assert.ok(linesFor(c, settings.bars, voices)); assert.equal(churchModeOf(settings), c.mode); seen.add(c.id); }
  assert.ok(seen.size > 8);
});

const piece = generate(chorale({ bars: 16, texture: { voices: 3 }, seed: 5, motet: { tune: 'christ_lag' } })).exercise, long = (x) => x.motet.cantus.find((c) => c.factor > 1);
const attack = (x, c, k) => { const list = x.notes[c.voice], i = list.findIndex((n) => n.id === c.notes[k]), out = [list[i]]; for (let j = i + 1; list[j]?.tieStop; j++) out.push(list[j]); return out; };
const CASES = [
  ['cantus_firmus', 'one note of the long notes is another', (x) => { for (const n of attack(x, long(x), 2)) n.pitch = { ...n.pitch, octave: n.pitch.octave - 1 }; }],
  ['cantus_firmus', 'one note has another sign', (x) => { for (const n of attack(x, long(x), 1)) n.pitch = { ...n.pitch, alter: n.pitch.alter + 1 }; }],
  ['tune', 'the claim and the notes agree, but the chorale has another note', (x) => { const c = long(x); x.motet.tune.lines[c.line].steps[2]--; }],
  ['tune', 'another length in the tune', (x) => { x.motet.tune.lines[0].lengths[1] = 2; }],
  ['tune', 'the lines in another order', (x) => { x.motet.tune.lines.reverse(); x.motet.tune.names.reverse(); }],
  ['tune', 'a line left out', (x) => { x.motet.tune.lines.shift(); x.motet.tune.names.shift(); }],
  ['tune', 'another chorale than the one that was chosen', (x) => { x.motet.tune.chorale = 'vom_himmel'; }],
  ['tune', 'a new tune instead of the chorale', (x) => { delete x.motet.tune.chorale; delete x.motet.tune.names; }],
  ['tune', 'a chorale that was not chosen', (x) => { delete x.settings.motet.tune; }],
  ['cantus_firmus', 'no line in long notes', (x) => { x.motet.cantus = x.motet.cantus.filter((c) => c.factor < 2); }],
];
test('the piece itself is sound', () => assert.deepEqual(errorsOf(piece), []));
for (const [rule, name, damage] of CASES) test(`${rule}: ${name}`, () => { const x = structuredClone(piece); damage(x); const found = errorsOf(x).map((f) => f.rule); assert.ok(found.includes(rule), found.join()); });
test('title, print and number of the melody stand in the file', () => {
  const xml = toMusicXml(piece, {}); assert.match(xml, /<movement-title>Chorale (?:"|&quot;)Christ lag in Todesbanden(?:"|&quot;) \(Wittenberg 1524\), lines 1 and 2<\/movement-title>/); assert.match(xml, /Kirchenlieder, no\. 7012a<\/source>/);
});
