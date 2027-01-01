// The romantic combinations as the page plays them, held against what real piano pieces of the time do. Measures, ranges and their sources: tools/research/texture.mjs
// (run it to see the numbers, --show to read a piece). Means over twelve seeds with a margin beyond the targets: of a thousand random dozens of the real lyric pieces,
// waltzes and mazurkas at least 97 in a hundred pass each limit, so a good set does not fail by chance. Limits for `march` and `chords` rest on a few pieces only.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { ROMANTIC, kindOf, mean, pace, shares, studies, waysOf } from '../tools/research/texture.mjs';

const SEEDS = 12, MAY_BE_CHORDS = ['rom_cadences', 'rom_funeral'];
let all = [], sets = []; // sets: the pieces of one combination that share their targets; a way in full chords is judged apart
before(async () => {
  all = await studies(ROMANTIC.flatMap((id) => Array.from({ length: SEEDS }, (_, i) => [id, i + 1])));
  const by = new Map(); for (const r of all.filter((x) => !x.failed)) { const k = `${r.preset} ${kindOf(r)}`; if (!by.has(k)) by.set(k, { name: k, kind: kindOf(r), rows: [] }); by.get(k).rows.push(r); }
  sets = [...by.values()];
});
/** Where the mean of a measure leaves the limits of its kind; kinds without limits are free. Sets of one or two pieces get more room. */
function outside(key, limits, use = () => true) {
  const bad = [];
  for (const { name, kind, rows } of sets) {
    const mine = rows.filter(use), v = mean(mine, key), t = limits[kind]; if (!t || v === null) continue;
    const room = mine.length < 3 ? 0.15 * (t[1] - t[0]) : 0;
    if (v < t[0] - room || v > t[1] + room) bad.push(`${name}, ${key}: ${v.toFixed(2)}, not ${t[0]} to ${t[1]}`);
  }
  return bad;
}
const within = (...lists) => assert.deepEqual(lists.flat(), []);
const onTop = (r) => r.below < 30; // the tune lies in the right hand

test('every seed gives a piece', () => assert.deepEqual(all.filter((r) => r.failed).map((r) => `${r.preset} ${r.seed}`), []));
test('the accompaniment does not only strike chords with the tune', () => within(outside('chordal', { lyric: [0, 38], march: [0, 42], waltz: [15, 55], mazurka: [30, 70], chords: [65, 100] })));
test('few bars of plain or held chords', () => within(outside('plain', { lyric: [0, 26], march: [0, 28], waltz: [0, 26], mazurka: [0, 43] })));
test('full chords all through are kept for the chorale and the march', () => assert.deepEqual(all.filter((r) => r.chordal > 65 && !MAY_BE_CHORDS.includes(r.preset) && kindOf(r) !== 'mazurka').map((r) => `${r.preset} ${r.seed}: ${Math.round(r.chordal)} %`), []));
test('the accompaniment moves by itself between the notes of the tune', () => within(
  outside('indep', { lyric: [45, 100], march: [18, 100], waltz: [1, 45], mazurka: [0, 32] }),
  outside('onTune', { lyric: [20, 78], march: [20, 82], waltz: [52, 90], mazurka: [64, 97], chords: [80, 100] }),
));
test('the left hand has work', () => within(outside('lh', { lyric: [3.4, 12.5], march: [3.4, 12.5], waltz: [2.3, 3.3], mazurka: [2.2, 3.6], chords: [3, 5] }, onTop)));
test('the tune sings: neither bare nor crowded', () => within(
  outside('tune', { lyric: [2.2, 7.7], march: [2.2, 7.7], waltz: [2.8, 5], mazurka: [3, 5.2], chords: [2.6, 5.6] }, (r) => r.metre !== '12/8'),
  outside('tune', { lyric: [3.5, 12] }, (r) => r.metre === '12/8'),
));
test('depth: a low bass, a wide left hand, the tune well above the inner voices', () => within(
  outside('gap', { lyric: [9.5, 17.5], march: [9.5, 17.5], waltz: [9.5, 17], mazurka: [9.5, 16], chords: [9, 15] }, onTop),
  outside('bass', { lyric: [37, 49], march: [34, 49], waltz: [41, 51], mazurka: [40, 51], chords: [32, 42] }),
  outside('low', { lyric: [0, 37], march: [0, 37], waltz: [0, 39], mazurka: [0, 41], chords: [0, 33] }),
  outside('span', { lyric: [11.5, 28.5], march: [11.5, 28.5] }, onTop),
));
test('one rhythm leads without filling every bar', () => within(outside('top', { lyric: [33, 93], march: [33, 93], waltz: [42, 91], mazurka: [30, 90], chords: [45, 95] })));
test('the end is quiet: no crowded bar before it, few attacks in the last', () => within(outside('last', { lyric: [0, 0.62], march: [0, 0.62], waltz: [0, 0.62], mazurka: [0, 0.85], chords: [0, 0.62] }), outside('before', { lyric: [0, 1.08], march: [0, 1.08], waltz: [0, 1.3], mazurka: [0, 1.3], chords: [0, 1.08] })));

// ---- the store as a whole; these limits are a judgement ----

test('the store: many pieces change their texture with the form', () => { const n = (100 * all.filter((r) => r.lasting > 1).length) / all.length; assert.ok(n >= 35, `${Math.round(n)} % have two or more lasting textures`); });
test('the store: every combination has several ways of being played', () => assert.deepEqual(ROMANTIC.map((id) => [id, waysOf(all.filter((r) => r.preset === id))]).filter(([id, n]) => n < (['waltz', 'mazurka'].includes(kindOf({ preset: id })) ? 2 : 3)), []));
test('the store: no metre and tempo in more than a third, openings of many kinds', () => {
  const [metre, n] = shares(all.map((r) => pace(r.metre, r.tempo)))[0], [opening, m] = shares(all.map((r) => r.opening))[0], dim = shares(all.map((r) => r.opening)).find(([k]) => k === 'rom_ctdim')?.[1] ?? 0;
  assert.ok(n <= 36, `${metre}: ${Math.round(n)} %`); assert.ok(m <= 30, `${opening}: ${Math.round(m)} %`); assert.ok(dim <= 23, `tonic and its diminished seventh: ${Math.round(dim)} %`);
});
test('the store: a good part begins with an upbeat', () => { const n = (100 * all.filter((r) => r.upbeat).length) / all.length; assert.ok(n >= 20 && n <= 60, `${Math.round(n)} %`); });
