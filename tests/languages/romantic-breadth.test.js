// The harmony of quick romantic pieces moves by the bar, closes have room, openings take turns: read from the finished notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, otherVoicings } from '../../src/generate.js';
import { check } from '../../src/check/index.js';
import { form_sections } from '../../src/check/rules/sections.js';
import { buildContext } from '../../src/check/context.js';
import { modulation_confirmed } from '../../src/check/rules/form.js';
import { genreSettings } from '../../src/shared/genres.js';
import { broadRhythms, byTheBar } from '../../src/engine/breadth.js';
import { eventsOf } from '../../src/realise/exercise.js';
import { movesFor } from '../../src/engine/library.js';
import { normaliseSettings } from '../../src/shared/settings.js';
import { METRES } from '../../src/shared/constants.js';
import { BLOCK_BY_ID } from '../../src/shared/catalogue.js';

const n = (f) => f[0] / f[1], SEEDS = [1, 2, 3, 4], made = new Map();
const piece = (genre, seed, more = {}) => {
  const id = JSON.stringify([genre, seed, more]);
  if (!made.has(id)) made.set(id, generate({ ...genreSettings(genre, { key: { tonic: seed % 2 ? 'F' : 'G', mode: 'major' }, seed }), ...more }).exercise);
  return made.get(id);
};
const bars = (x) => n(x.blocks.at(-1).end) / n(METRES[x.settings.metre].bar), perBar = (x) => x.harmonies.length / bars(x);
/** The last cadence, a coda left aside: its chords as [bass, start in quarters]. */
const lastClose = (x) => { const b = x.blocks.findLast((q) => !BLOCK_BY_ID[q.id].coda); return x.harmonies.filter((h) => n(h.start) >= n(b.start) && n(h.start) < n(b.end)); };

test('quick dances change their chord about once a bar', () => {
  for (const [genre, most] of [['waltz', 1.5], ['mazurka', 1.8], ['impromptu', 1.6]]) {
    const mean = SEEDS.reduce((a, s) => a + perBar(piece(genre, s)), 0) / SEEDS.length;
    assert.ok(mean <= most, `${genre}: ${mean.toFixed(2)} chords a bar`);
  }
});
test('by the bar: only romantic, only in three, only quick, unless the player says so', () => {
  const s = (more) => normaliseSettings({ ...genreSettings('waltz', { key: { tonic: 'C', mode: 'major' }, seed: 1 }), ...more }).settings, all = (more) => SEEDS.map((seed) => byTheBar({ ...s({ seed }), ...more }));
  assert.deepEqual(all({}), [true, true, true, true]);
  for (const more of [{ pace: 'flowing' }, { tempo: 60 }, { metre: '4/4' }, { language: 'baroque' }]) assert.ok(!all(more).includes(true), JSON.stringify(more));
  assert.ok(!all({ pace: 'broad', tempo: 60 }).includes(false));
});
test('every derived rhythm fills whole bars and leaves the dominant room; other languages have none', () => {
  let count = 0;
  for (const frame of ['d', 't']) for (const mode of ['major', 'minor']) {
    for (const m of movesFor(mode, frame, 'romantic').filter((q) => q.layout)) {
      count++;
      assert.equal(m.slots.length, m.events.length, m.id); assert.equal(m.slots.reduce((a, b) => a + b, 0) % m.spb, 0, m.id);
    }
    for (const language of ['baroque', 'renaissance', 'impressionist']) assert.ok(!movesFor(mode, frame, language).some((m) => m.layout), language);
  }
  assert.ok(count > 60, `${count}`);
  const cadence = ['1', '4', '5', '5', '1'].map((bass) => ({ bass }));
  assert.deepEqual(Object.fromEntries(broadRhythms(cadence, [2, 1, 2, 1, 3], 3, true)).broad, [3, 3, 2, 1, 3]);
});
test('the last close is not pressed into one bar', () => {
  for (const genre of ['waltz', 'mazurka', 'romance', 'intermezzo']) for (const seed of SEEDS) {
    const x = piece(genre, seed), H = lastClose(x), bar = n(METRES[x.settings.metre].bar), goal = H.findLastIndex((h, i) => i && h.bass === '1' && H[i - 1].bass === '5');
    assert.ok(goal > 0 && n(H[goal].start) - n(H[0].start) > bar + 1e-9, `${genre} ${seed}: ${H.map((h) => h.bass)}`);
  }
});
test('chosen openings take turns', () => {
  for (const genre of ['berceuse', 'barcarolle', 'waltz']) {
    const seen = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => piece(genre, seed).blocks[0].id));
    assert.ok(seen.size >= 2, `${genre}: ${[...seen]}`);
  }
});
test('nothing chosen is lost by the slower harmony', () => {
  for (const genre of ['impromptu', 'berceuse', 'intermezzo']) for (const seed of SEEDS) assert.deepEqual(piece(genre, seed).plan.dropped, [], `${genre} ${seed}`);
});
test('the dominant after a dominant of the dominant has its seventh', () => {
  for (const mode of ['major', 'minor']) {
    const m = movesFor(mode, 'd', 'romantic').find((q) => q.block === 'rom_dim_dominant' && q.variant === 'straight' && !q.layout);
    assert.ok(m.events.find((e) => e.bass === '5').tones.some((t) => t.degree === '4'), mode);
  }
});
test('eight bars until the new key is confirmed: only romantic forms in three', () => {
  const away = (k) => k.relation !== 'I' && typeof k.confirmedBy === 'number', x = SEEDS.map((s) => piece('waltz', s)).find((q) => q.keys.some(away));
  const i = x.keys.findIndex(away), goal = n(x.blocks[x.keys[i].confirmedBy].end) - n(METRES['3/4'].bar);
  // the rule alone: the new key is moved back so that its cadence comes `bars` later than its first bar
  const late = (language, bars) => {
    const y = structuredClone(x), said = []; y.settings.language = language; y.keys[i].start = [goal - 3 * bars, 1];
    modulation_confirmed({ ...buildContext(y), report: (rule) => said.push(rule) }); return said.length > 0;
  };
  assert.deepEqual([late('romantic', 8), late('romantic', 9), late('baroque', 6), late('baroque', 7)], [false, true, false, true]);
});
test('a piece whose tune returns has other voicings, also when a chord with two tops stands before the return', () => {
  let split = 0;
  for (const seed of SEEDS) {
    const x = piece('song', seed), at = eventsOf(x).events.findIndex((e) => e.split);
    if (at >= 0 && x.returns?.some((k, i) => k !== null && i >= at)) split++;
    assert.ok(otherVoicings(x).length, `song ${seed}`);
  }
  assert.ok(split, 'no such chord in these pieces');
});
test('the last dominant fills a bar, and the tonic of the tune before it keeps half of its own', () => {
  for (const genre of ['song', 'nocturne', 'funeral_march', 'mazurka', 'fantasia', 'waltz']) for (const seed of SEEDS) {
    const x = piece(genre, seed), H = lastClose(x), goal = H.findLastIndex((h, i) => i && h.bass === '1' && H[i - 1].bass === '5');
    let from = goal; while (from > 0 && H[from - 1].bass === '5') from--;
    assert.ok(n(H[goal].start) - n(H[from].start) >= n(METRES[x.settings.metre].bar) - 1e-9, `${genre} ${seed}`);
  }
});
test('some mazurkas have a coda, the others play the last refrain twice; the refrain always returns', () => {
  const list = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => piece('mazurka', seed)), codas = list.filter((x) => x.form.phrases.at(-1).close === 'coda').length;
  assert.ok(codas >= 2 && codas <= 7, `${codas} of 8`);
  for (const x of list) { assert.equal(x.form.id, 'rondo'); assert.ok(x.form.phrases.filter((p) => p.motif === 'a').length >= 3); }
});
test('a tune may be left in the middle of its second bar only before the last close of a romantic piece', () => {
  const cut = (x) => { const p = x.form.phrases.findLast((q) => q.close !== 'coda'), late = n(p.start) + 1.5 * n(METRES['4/4'].bar); return { p, h: x.harmonies.find((q) => Math.abs(n(q.start) - late) < 1e-9) }; };
  const x = [...SEEDS, 5, 6, 7, 8].map((seed) => piece('song', seed)).find((q) => { const { p, h } = cut(q); return p.like !== null && !p.whole && h && check(q).ok && said(q, 'baroque'); });
  function said(q, language) { const y = structuredClone(q), out = []; y.settings.language = language; form_sections({ ...buildContext(y), report: (_, severity) => { if (severity === 'error') out.push(1); } }); return out.length > 0; }
  assert.ok(x, 'no such piece'); assert.ok(!said(x, 'romantic'));
});
