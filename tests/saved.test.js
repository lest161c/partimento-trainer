// The reader's shelf: what is saved comes back exactly, and foreign files cannot do harm.
import test from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { if (v.length > 200000) throw new Error('full'); kept.set(k, v); } };
const { cleanEntry, cleanTags, listFolders, listSaved, moveSaved, pack, putAllSaved, putSaved, readSavedFile, removeSaved, savedFile, unpackData, unpackSource } = await import('../src/ui/saved.js');
const { FIGURATION_DEFAULT, mannerChoice } = await import('../src/figuration/index.js');
const { generate } = await import('../src/generate.js');
const { buildSourceWithVoicings } = await import('../src/library/build.js');
const entry = (id, more) => ({ id, name: id, tags: ['a'], saved: 1, piece: '1-3', ...more });

test('an exercise is packed small and comes back equal', async () => {
  const { exercise } = generate({ bars: 16, seed: 4 }), text = await pack(exercise);
  assert.ok(text.length < 12000, String(text.length)); assert.deepEqual(await unpackData(text), JSON.parse(JSON.stringify(exercise)));
  assert.ok(cleanEntry({ ...entry('x'), piece: null, data: text }).data);
});
test('saving, replacing, removing, and a file from one browser to another', () => {
  assert.ok(putSaved(entry('one'))); assert.ok(putSaved(entry('two', { saved: 2 }))); assert.ok(putSaved(entry('one', { name: 'again', saved: 3 })));
  assert.deepEqual(listSaved().map((x) => x.name), ['again', 'two']);
  const file = savedFile(); removeSaved('one'); assert.equal(listSaved().length, 1);
  assert.equal(readSavedFile(file), 1); assert.equal(readSavedFile(file), 0); assert.equal(listSaved().length, 2);
});
test('figurations: an entry from before keeps its one, several and a manner come back as they were', () => {
  const old = cleanEntry(entry('old', { figuration: { kind: 'trill', where: 'cadence', pace: 'fast', model: true } })).figuration;
  assert.deepEqual(old, { ...FIGURATION_DEFAULT, patterns: ['trill'], amount: 'cadence', pace: 'fast', model: true });
  assert.equal(cleanEntry(entry('old', { figuration: { kind: 'alberti', where: 'all' } })).figuration.amount, 'all');
  const mine = { ...mannerChoice('galant'), turn: 3 }, e = entry('mine', { figuration: mine }), clean = cleanEntry(e);
  assert.deepEqual(clean.figuration, mine); clean.figuration.patterns.push('slide'); assert.ok(!mine.patterns.includes('slide'), 'a list of its own');
  assert.ok(putSaved(e)); const file = savedFile(); removeSaved('mine'); readSavedFile(file);
  assert.deepEqual(listSaved().find((x) => x.id === 'mine').figuration, mine); removeSaved('mine');
});
test('a full storage is reported and loses nothing', () => { assert.equal(putSaved(entry('big', { piece: null, data: `j:${'A'.repeat(210000)}` })), false); assert.equal(listSaved().length, 2); });
test('damaged and foreign data are refused', () => {
  for (const bad of [null, 3, {}, { id: '"><x' , piece: '1-3' }, { id: 'a', piece: 'none' }, { id: 'a', data: 'x' }]) assert.equal(cleanEntry(bad), null);
  assert.equal(cleanEntry(entry('a', { figuration: { kind: 'evil', pace: 4 } })).figuration.patterns.length, 0);
  for (const bad of [null, 'trill', [], { patterns: 'trill' }, { patterns: [null, 7, 'evil', '__proto__', 'none'], manner: 'constructor', amount: 'lots', turn: -1 }]) assert.deepEqual(cleanEntry(entry('a', { figuration: bad })).figuration, FIGURATION_DEFAULT);
  assert.throws(() => readSavedFile('{}')); assert.throws(() => readSavedFile('no'));
  assert.deepEqual(cleanTags(' Warm-up, #Minor,,warm-up '), ['warm-up', 'minor']);
});
test('unpacking stops when a small text holds too much', async () => {
  const bomb = await pack({ notes: 'C'.repeat(3e6) }); assert.ok(bomb.length < 10000); await assert.rejects(unpackSource(bomb), /too big/); assert.equal((await unpackData(bomb)).notes.length, 3e6); await assert.rejects(unpackData(bomb, 2e6), /too big/);
});
test('imported scores: the source, composer and folder are kept, also through a file', async () => {
  const before = listSaved().length, source = { version: 1, title: 'Trial', composer: 'Nobody', metre: '9/8', fifths: 1, key: { tonic: 'G', mode: 'major' }, notes: 'G3:24 D3:24 E3:24|G3:72', figures: '24=6|', given: 'printed', firstBar: 12 };
  const imported = (id, more) => ({ id, name: id, tags: [], saved: 5, piece: null, data: null, source: text, composer: ' A.  Nobody\n', folder: 'Sonatas', about: { key: 'G major', metre: '9/8', bars: 2, tags: [], incipit: [[0, 1]] }, ...more }), text = await pack(source);
  assert.ok(putAllSaved([imported('i1'), imported('i2', { folder: 'Arias' }), imported('i3')])); assert.equal(listSaved().length, before + 3);
  const kept1 = listSaved().find((x) => x.id === 'i1'); assert.equal(kept1.source, text); assert.equal(kept1.composer, 'A. Nobody'); assert.equal(kept1.piece, null); assert.equal(kept1.data, null);
  const back = await unpackData(kept1.source); assert.deepEqual(back, source); assert.equal(buildSourceWithVoicings(back).exercise.title, 'Nobody: Trial');
  assert.deepEqual(listFolders(), [{ name: 'Arias', pieces: 1 }, { name: 'Sonatas', pieces: 2 }]);
  assert.ok(moveSaved('i1', '  Arias ')); assert.ok(moveSaved('i3', '')); assert.equal(moveSaved('none', 'Arias'), false); assert.deepEqual(listFolders(), [{ name: 'Arias', pieces: 2 }]);
  const file = savedFile(); for (const id of ['i1', 'i2', 'i3']) removeSaved(id); assert.deepEqual(listFolders(), []);
  assert.equal(readSavedFile(file), 3); assert.equal(listSaved().find((x) => x.id === 'i1').folder, 'Arias'); assert.equal(listSaved().find((x) => x.id === 'i1').source, text);
  for (const id of ['i1', 'i2', 'i3']) removeSaved(id);
});
test('entries from before there were imports stay valid; a foreign source is cleaned', () => {
  const old = cleanEntry(entry('old')); assert.equal(old.piece, '1-3'); assert.deepEqual([old.source, old.composer, old.folder], [null, '', '']);
  for (const source of [3, '', 'x', 'g:<b>', {}, `g:${'A'.repeat(400001)}`]) assert.equal(cleanEntry({ id: 'a', source }), null);
  assert.equal(cleanEntry(entry('a', { source: 'g:AAAA' })).source, null, 'an entry is one thing only');
  const odd = cleanEntry({ id: 'a', source: 'g:AAAA', composer: 7, folder: 'x'.repeat(200) }); assert.equal(odd.composer, ''); assert.equal(odd.folder.length, 80);
  assert.ok(putSaved(entry('moved'))); assert.ok(moveSaved('moved', 'Mine')); assert.equal(listSaved().find((x) => x.id === 'moved').piece, '1-3'); removeSaved('moved'); // any piece can lie in a folder
});
