// The reader's shelf: what is saved comes back exactly, and foreign files cannot do harm.
import test from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { if (v.length > 200000) throw new Error('full'); kept.set(k, v); } };
const { cleanEntry, cleanTags, listSaved, pack, putSaved, readSavedFile, removeSaved, savedFile, unpackData } = await import('../src/ui/saved.js');
const { generate } = await import('../src/generate.js');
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
test('a full storage is reported and loses nothing', () => { assert.equal(putSaved(entry('big', { piece: null, data: `j:${'A'.repeat(210000)}` })), false); assert.equal(listSaved().length, 2); });
test('damaged and foreign data are refused', () => {
  for (const bad of [null, 3, {}, { id: '"><x' , piece: '1-3' }, { id: 'a', piece: 'none' }, { id: 'a', data: 'x' }]) assert.equal(cleanEntry(bad), null);
  assert.equal(cleanEntry(entry('a', { figuration: { kind: 'evil', pace: 4 } })).figuration.kind, 'none');
  assert.throws(() => readSavedFile('{}')); assert.throws(() => readSavedFile('no'));
  assert.deepEqual(cleanTags(' Warm-up, #Minor,,warm-up '), ['warm-up', 'minor']);
});
