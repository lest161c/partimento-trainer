// The German of the interface: the translator, and that the stored texts cannot lose a number or a key.
import assert from 'node:assert/strict';
import test from 'node:test';
import { translator } from '../src/ui/lang/translate.js';
import { de } from '../src/ui/lang/de.js';
import { BLOCKS } from '../src/shared/catalogue.js';
import { COMBINATIONS } from '../src/shared/combinations.js';
import { FORMS } from '../src/shared/forms.js';
import { GENRES } from '../src/shared/genres.js';
import { MEANS } from '../src/shared/modulations.js';
import { FIGURATIONS, FIGURATION_BY_ID, FIGURATION_GROUPS, MANNERS } from '../src/figuration/index.js';
import { figurationLine, figurationName, paintedLine } from '../src/ui/figure-menu.js';
import { PUZZLES } from '../src/library/puzzles.js';

const say = translator(de);
test('every German text has the numbers and keys of the English one', () => {
  for (const [en, text] of Object.entries(de.words)) for (const hole of [/#/g, /\{k\}/g]) assert.equal((text.match(hole) ?? []).length, (en.match(hole) ?? []).length, en);
});
test('keys and note names follow German use', () => {
  assert.equal(say('B♭ major'), 'B-Dur'); assert.equal(say('B minor'), 'h-Moll'); assert.equal(say('F♯ minor'), 'fis-Moll'); assert.equal(say('E♭ major'), 'Es-Dur'); assert.equal(say('A♭ minor'), 'as-Moll');
  assert.equal(say('Exercise in B-flat major'), 'Übung in B-Dur'); assert.equal(de.note('B', ''), 'H'); assert.equal(de.note('B', '♭'), 'B');
});
test('lists, sentences and rules are put together from known parts', () => {
  assert.equal(say('12 bars of 3/4 in F♯ minor'), '12 Takte im 3/4-Takt in fis-Moll');
  assert.equal(say('Simple cadence, compound cadence and double cadence'), 'Einfache Kadenz, zusammengesetzte Kadenz und doppelte Kadenz');
  assert.equal(say('Loop To B♭ major: Gliding chords, B♭ major'), 'Schleife: Nach B-Dur: Gleitende Akkorde, B-Dur');
  assert.equal(say('period a a\''), 'Periode a a\'');
  assert.match(say('A major chord on 3, a third away from the key: only one note is held, and the light changes.'), /^Ein Durakkord auf 3/);
});
test('what is not known stays as it is', () => { assert.equal(say('My own piece, no 7'), 'My own piece, no 7'); assert.equal(say(''), ''); });
test('nothing in the catalogues is left without German', () => {
  const missing = new Set(), look = (text) => { if (text) { const list = []; say(text, list); for (const m of list) missing.add(m); } };
  for (const b of BLOCKS) { look(b.label); look(b.hint); look(b.description); }
  for (const c of COMBINATIONS) { look(c.label); look(c.about); look(c.tip); look(c.more); }
  for (const x of [...FORMS, ...GENRES, ...MEANS]) { look(x.label); look(x.hint); }
  for (const p of PUZZLES) { look(`${p.by}: ${p.title}`); look(p.about); look(p.source); }
  for (const f of FIGURATIONS) { look(f.label); look(f.hint); look(`${f.label}: ${f.hint}`); }
  for (const [, label] of FIGURATION_GROUPS) look(label);
  for (const m of MANNERS) { look(m.label); look(m.hint); look(m.source); look(`${m.hint.replace(/\.$/, '')}. Source: ${m.source}`); }
  assert.deepEqual([...missing], []);
});
test('the texts about the figurations that are put together at run time are German', () => {
  const missing = new Set(), german = (text) => { const list = []; const out = say(text, list); for (const m of list) missing.add(m); return out.replaceAll('\u00ad', ''); }; // long names carry soft hyphens for narrow screens
  const many = FIGURATIONS.slice(1).map((f) => f.id), choice = (manner, patterns, amount = 'some') => ({ manner, patterns, amount });
  assert.equal(german(figurationLine(choice('chopin', many.slice(0, 6)))), 'Chopin: Nocturne (6 Figuren), eingestreut.');
  assert.equal(german(figurationLine(choice('bach_prelude', ['prelude'], 'all'))), 'J. S. Bach: Präludium (1 Figur), überall, wo es passt.');
  assert.equal(german(figurationLine(choice('own', ['alberti', 'trill'], 'cadence'))), 'Albertibass und Triller, nur an Kadenzen.');
  assert.equal(german(figurationLine(choice('own', ['alberti', 'trill', 'turn', 'slide', 'mordent'], 'few'))), 'Albertibass, Triller, Doppelschlag und 2 weitere, an wenigen Stellen.');
  assert.equal(german(figurationLine(choice('own', []))), 'Schlichte Akkorde, wie komponiert.');
  assert.equal(german(`${figurationLine(choice('chopin', many.slice(0, 6)))} Single figures are chosen on the practice page, under "Figuration".`), 'Chopin: Nocturne (6 Figuren), eingestreut. Einzelne Figuren wählst du auf der Übeseite unter „Figuration“.');
  assert.equal(german(figurationName(choice('own', many.slice(0, 3)))), '3 Figurationen');
  assert.equal(german(`${paintedLine(choice('galant', many), null)}. 16 bars of 3/4.`), 'Quantz und C. P. E. Bach: galant: hier ist kein Platz dafür. 16 Takte im 3/4-Takt.');
  assert.equal(german(`${paintedLine(choice('chopin', many), { patterns: ['nocturne', 'trill', 'turn_late', 'grace', 'fioritura'] })}. 16 bars of 3/4.`), 'Chopin: Nocturne (Nocturne-Arpeggio, Triller, Doppelschlag zwischen zwei Noten und 2 weitere). 16 Takte im 3/4-Takt.');
  for (const [en, de_] of [['Bar 4', 'Takt 4'], ['Bars 3 to 5', 'Takte 3 bis 5'], ['Bars 2, 4', 'Takte 2, 4'], ['Bars 1 to 4, 9, 11 to 12', 'Takte 1 bis 4, 9, 11 bis 12'], ['Bars 1, 3 to 5, 8', 'Takte 1, 3 bis 5, 8']]) assert.equal(german(en), de_);
  // every manner and every figure in each of these places
  for (const m of MANNERS) { const all = choice(m.id, m.patterns.map((p) => p.id)); german(figurationLine(all)); german(`${paintedLine(all, all)}. 16 bars of 3/4.`); german(`Slow waltz. Played as: ${figurationLine(all)}`); }
  for (const id of many) { german(figurationLine(choice('own', [id, 'trill']))); german(`${FIGURATION_BY_ID[id].label}: no place for it here`); }
  for (const text of ['In the manner of', 'My own mixture', 'Plain chords', 'Take all figures away', 'Other places', 'The same figures, distributed anew over the same harmony', 'How much is painted', 'At cadences only', 'A few places', 'Mixed in', 'Wherever it fits', 'Where they stand',
    'Choose a manner as a ready palette, or tick single figures below. They are painted into places that suit them; the rest stays as composed.', 'Figurations and ornaments in the manner of',
    'Broken chords, dance rhythms and ornaments, one or several (F: drills the next one alone)', 'An easy piece in plain harmony, with one figure wherever it fits: a drill. On the practice page you can mix several, or take the manner of a composer.']) german(text);
  assert.deepEqual([...missing], []);
});
