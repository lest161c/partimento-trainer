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
import { BACH } from '../src/library/bach.js';
import { BY_BACH, HIS_BASS, buildMelody } from '../src/library/melody.js';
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
  for (const h of BACH) { look(`${h.title}, BWV ${h.bwv}`); look(`${h.title}, ${h.key.replace('b ', '♭ ').replace('#', '♯')}`); if (h.figures) look(buildMelody(`melody-${h.id}`, 3).exercise.piece.ours); }
  for (const text of [BY_BACH, HIS_BASS]) look(text);
  assert.deepEqual([...missing], []);
});
