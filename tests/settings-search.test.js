// The matching behind the search on the Compose page, without a page: case, accents, both languages, every block, form, dance and style.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WORDS, finder, languagesOf, plain, search } from '../src/ui/settings-search.js';
import { translator } from '../src/ui/lang/translate.js';
import { de } from '../src/ui/lang/de.js';
import { BLOCKS, GROUPS } from '../src/shared/catalogue.js';
import { FORMS } from '../src/shared/forms.js';
import { GENRES } from '../src/shared/genres.js';
import { STYLES } from '../src/shared/constants.js';
import { MEANS } from '../src/shared/modulations.js';

const german = translator(de), both = (...texts) => texts.filter(Boolean).flatMap((t) => [t, german(t)]).join(' | ');
const entries = [...BLOCKS, ...FORMS, ...GENRES, ...MEANS].map((x) => ({ id: x.id, text: both(GROUPS.find((g) => g.id === x.group)?.label, x.label, x.hint) })); // a card is also found by the name of its group
const ids = (q) => search(q, entries).map((e) => e.id);

test('case, accents, umlauts and signs are forgiven, and nothing is shortened', () => {
  assert.equal(plain('  Bourrée, Übergröße! '), 'bourree ubergrosse'); assert.equal(plain('Übergröße', true), 'uebergroesse'); assert.equal(plain('F♯ minor, 7-6 and 6/5 - B♭, B-flat'), 'f# minor 7-6 and 6/5 bb bb');
  for (const [q, text, rank] of [['bourree', 'Bourrée', 2], ['verzögerung', 'Verzoegerung', 2], ['VERZOEGERUNG', 'Verzögerung', 2], ['verzogerung', 'Verzögerung', 2], ['praelud', 'Präludium', 1], ['cadence half', 'Half cadence', 2], ['cadence simple', 'Half cadence', 0], ['vorhalt', 'Quartvorhalt', 1],
    ['ro', 'Chromatic', 0], ['ro', 'Rondo', 1], ['', 'Rondo', 0], [' , ', 'Rondo', 0], ['minuet', 'Beats per minute', 0], ['minuet', 'Diminution of the bass', 0], ['minuet', 'Minuet', 2], ['duet', 'Duett', 1], ['frauen', 'Frauen', 2]]) assert.equal(finder(q)(text), rank, `${q} in ${text}`);
});
test('the name of a key counts as a whole', () => {
  for (const q of ['B-Dur', 'b dur']) { assert.equal(finder(q)(both('B♭ major')), 2); for (const text of [both('B minor'), 'Bass durch Diminution', both('E♭ major'), both('B major')]) assert.equal(finder(q)(text), 0, `${q} in ${text}`); }
  assert.equal(finder('fis-Moll')(both('F♯ minor, 3 sharps')), 2); assert.equal(finder('F sharp minor')(both('F♯ minor')), 2); assert.equal(finder('Bb major')(both('B♭ major')), 2); assert.equal(finder('es-moll')(both('E♭ minor')), 2); assert.equal(finder('g äolisch')(both('G Aeolian')), 2); assert.equal(finder('moll')('fis-Moll'), 2);
});
test('names before descriptions, whole words before parts; a short word is not found inside a description', () => {
  const list = [{ id: 'hint', text: 'Bass', hint: 'goes through the third, dur' }, { id: 'part', text: 'Durchgang' }, { id: 'inside', text: 'Chain', hint: 'durch' }, { id: 'name', text: 'Dur' }];
  assert.deepEqual(search('dur', list).map((x) => x.id), ['name', 'part', 'hint']); assert.deepEqual(search('durc', list).map((x) => x.id), ['part', 'inside']); assert.deepEqual(search('minuet', entries).map((x) => x.id).slice(0, 1), ['minuet']);
});
test('English and German words find the same things', () => {
  assert.ok(ids('Vorhalt').some((id) => id.startsWith('sus_'))); assert.ok(ids('suspension').some((id) => id.startsWith('sus_')));
  assert.ok(ids('menuett').includes('minuet') && ids('Minuet').includes('minuet')); assert.ok(ids('7-6 suspension').includes('sus_76') && ids('7-6-Vorhalt').includes('sus_76')); assert.deepEqual(ids('xylophone'), []);
  for (const e of entries) for (const label of [[...BLOCKS, ...FORMS, ...GENRES, ...MEANS].find((x) => x.id === e.id).label]) for (const q of [label, german(label)]) assert.ok(ids(q).includes(e.id), q);
});
test('an introduction counts only if nothing else fits', () => {
  const list = [{ id: 'a', text: 'Form', intro: 'the last cadence' }, { id: 'b', text: 'Last cadence' }];
  assert.deepEqual(search('cadence', list).map((x) => x.id), ['b']); assert.deepEqual(search('the last', list).map((x) => x.id), ['a']);
});
test('options of another harmonic language are known to belong there', () => {
  assert.deepEqual(languagesOf('block-rom_omnibus'), ['romantic']); assert.deepEqual(languagesOf('form-sonata'), ['baroque']); assert.deepEqual(languagesOf('genre-motet'), ['renaissance']); assert.deepEqual(languagesOf('style-strict'), ['baroque']);
  for (const id of ['', 'form-auto', 'form-free', 'genre-none', 'bars-8', 'block-nothing']) assert.equal(languagesOf(id), null, id);
  for (const [kind, list] of [['block', BLOCKS], ['form', FORMS], ['genre', GENRES], ['style', Object.keys(STYLES).map((id) => ({ id }))], ['mod-means', MEANS]]) for (const x of list) assert.ok(languagesOf(`${kind}-${x.id}`)?.length, x.id);
  assert.ok(Object.values(WORDS).every((w) => plain(w)));
});
