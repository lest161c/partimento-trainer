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

test('case, accents, umlauts and signs are forgiven', () => {
  assert.equal(plain('  Bourrée, Übergröße! '), 'bourree ubergrosse'); assert.equal(plain('Uebergroesse'), 'ubergrosse'); assert.equal(plain('F♯ minor, 7-6 and 6/5 - B♭'), 'f# minor 7-6 and 6/5 bb');
  assert.ok(finder('bourree')('Bourrée')); assert.ok(finder('VERZÖGERUNG')('Verzoegerung')); assert.ok(finder('cadence half')('Half cadence')); assert.ok(!finder('cadence simple')('Half cadence'));
  assert.ok(finder('vorhalt')('Quartvorhalt')); assert.ok(!finder('ro')('Chromatic')); assert.ok(finder('ro')('Rondo')); assert.ok(!finder('')('Rondo')); assert.ok(!finder(' , ')('Rondo'));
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
