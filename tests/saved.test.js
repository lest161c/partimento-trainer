// The reader's shelf: what is saved comes back exactly, and foreign files cannot do harm.
import test from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { if (v.length > 200000) throw new Error('full'); kept.set(k, v); } };
const { cleanEntry, cleanTags, listSaved, pack, putSaved, readSavedFile, removeSaved, savedFile, unpackData } = await import('../src/ui/saved.js');
const { FIGURATION_DEFAULT, mannerChoice } = await import('../src/figuration/index.js');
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
