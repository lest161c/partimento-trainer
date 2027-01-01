// Closes, second round: voice leading, returning phrases, cadence ornaments, variety.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext } from '../src/check/context.js';
import { parallels, voice_crossing } from '../src/check/rules/counterpoint.js';
import { chord_incomplete, dissonance_resolution } from '../src/check/rules/harmony.js';
import { clashes, strangers } from '../src/figuration/close-judge.js';
import { figurate, mannerChoice, writeCloses } from '../src/figuration/index.js';
import { generate } from '../src/generate.js';
import { METRES } from '../src/shared/constants.js';
import { add, cmp, toNumber } from '../src/shared/fraction.js';
import { GENRES, genreFiguration, genreSettings } from '../src/shared/genres.js';
import { midi, pcDegree } from '../src/shared/pitch.js';

const cache = new Map(), seeds = [1, 2, 3, 4], share = (list, fn) => list.filter(fn).length / list.length;
const source = (id, seed) => { const k = `${id} ${seed}`; if (!cache.has(k)) cache.set(k, generate(genreSettings(id, { seed })).exercise); return cache.get(k); };
const written = (id, seed) => writeCloses(source(id, seed), genreFiguration(id)), played = (id, seed) => figurate(source(id, seed), genreFiguration(id));
const styled = GENRES.map((g) => g.id).filter((id) => genreFiguration(id).patterns.length && written(id, 1).regions.length);
const spansOf = (id, seed) => { const out = played(id, seed); return out.figuration.closes.filter((x) => x.kind === 'full').map((x) => out.figuration.spans.some((y) => /trill|groppo/.test(y.pattern) && cmp(y.to, x.from) > 0 && cmp(y.from, x.arrival) < 0)); };
test('baroque closes have their trill, by weight and not everywhere; Ortiz and Diruta have the groppo', () => {
  const all = ['sarabande', 'minuet', 'allemande', 'siciliana', 'courante', 'gavotte', 'aria', 'concerto'].map((id) => { const list = seeds.flatMap((s) => spansOf(id, s)); assert.ok(share(list, Boolean) >= 0.15, id); return list; }).flat();
  assert.ok(share(all, Boolean) > 0.35 && share(all, Boolean) < 0.9, `${share(all, Boolean)}`);
  for (const m of ['ortiz', 'diruta']) assert.ok([1, 2, 3, 4].some((seed) => figurate(generate({ bars: 16, seed, language: 'renaissance' }).exercise, mannerChoice(m)).figuration.patterns.includes('groppo')), m);
});
test('a trill picked by hand stands at the cadences and moves no chord', () => {
  for (const seed of [1, 2, 3, 4]) { const ex = generate({ bars: 16, seed }).exercise, out = figurate(ex, { kind: 'trill', where: 'cadence' }); assert.ok(out.figuration.spans.some((s) => s.pattern === 'trill'), `${seed}`); assert.equal(out.harmonies, ex.harmonies); }
});
test('voice leading is no worse than without closes', () => {
  const rules = [parallels, voice_crossing, chord_incomplete, dissonance_resolution], most = { chord_incomplete: 2, dissonance_resolution: 3, parallel_fifths: 0, parallel_octaves: 0, voice_crossing: 3 }, sum = {};
  /** `outer`: only melody and bass, for the piece as played; the textures between them have tests of their own. */
  const count = (ex, k, outer) => { const cx = buildContext(ex); for (const rule of rules) rule(cx); for (const f of cx.findings) if (f.severity === 'error' && f.rule in most && (!outer || (/^parallel/.test(f.rule) && f.voices.join() === 'S,B')) && !(ex.settings.language === 'romantic' && /^Consecutive/.test(f.message))) sum[f.rule] = (sum[f.rule] ?? 0) + k; };
  for (const id of ['nocturne', 'song', 'romance', 'waltz', 'gavotte', 'bourree', 'rondeau', 'polonaise', 'minuet']) for (const seed of [2, 5]) { const ex = source(id, seed), c = genreFiguration(id); count(ex, -1); count(written(id, seed).ex, 1); count(figurate(ex, c, []), -1, true); count(played(id, seed), 1, true); }
  for (const [n, limit] of Object.entries(most)) assert.ok((sum[n] ?? 0) <= limit, `${n}: ${sum[n]} more`);
});
test('a phrase that returns keeps its bass', () => {
  for (const id of styled) for (const seed of [2, 5]) assert.deepEqual(strangers(source(id, seed), written(id, seed).ex), [], `${id} ${seed}`);
});
test('voices that the left hand has taken over are not heard a second time', () => {
  for (const id of ['song', 'nocturne', 'barcarolle', 'romance']) { const bare = figurate(source(id, 2), genreFiguration(id), []), out = played(id, 2), sounding = (e, v) => (e.notes[v] ?? []).filter((n) => n.pitch).length; for (const v of ['A', 'T']) if (!sounding(bare, v)) assert.ok(sounding(out, v) <= 2, `${id} ${v}`); }
});
test('variety over twelve seeds; no tonic struck twice; leaps into the tonic in Chopin; chords of unequal length in the suites', () => {
  const twelve = (id) => Array.from({ length: 12 }, (_, i) => written(id, i + 11)), closesOf = (w) => w.regions.filter((x) => x.kind === 'full').map((x) => {
    const { ex } = w, bar = METRES[ex.metre].bar, key = ex.harmonies[x.arrive - 1].key, S = ex.notes.S.filter((n) => !n.tieStop), before = S.filter((n) => cmp(add(n.start, bar), x.arrival) >= 0 && cmp(n.start, x.arrival) <= 0), after = S.filter((n) => cmp(n.start, x.arrival) >= 0 && cmp(n.start, x.to) < 0), [a, b] = before.slice(-2);
    return { melody: before.map((n) => `${n.pitch ? pcDegree(key, n.pitch) : 'r'}/${n.dur}`).join(' '), twice: after.some((n, i) => i && n.pitch && after[i - 1].pitch && midi(n.pitch) === midi(after[i - 1].pitch)), leap: Boolean(a?.pitch && b?.pitch) && Math.abs(midi(a.pitch) - midi(b.pitch)) > 2, even: new Set(ex.harmonies.slice(x.arrive - 3, x.arrive).map((h) => toNumber(h.dur))).size === 1 };
  });
  const lists = Object.fromEntries(['nocturne', 'song', 'waltz', 'mazurka', 'sarabande', 'minuet', 'allemande'].map((id) => [id, twelve(id).flatMap(closesOf)]));
  for (const id of ['nocturne', 'song', 'waltz', 'sarabande', 'minuet']) { const n = {}; for (const c of lists[id]) n[c.melody] = (n[c.melody] ?? 0) + 1; assert.ok(Math.max(...Object.values(n)) <= 0.25 * lists[id].length, id); assert.ok(share(lists[id], (c) => c.twice) < 0.1, `${id}: tonic twice`); }
  const chopin = ['nocturne', 'waltz', 'mazurka'].flatMap((id) => lists[id]), leaps = share(chopin, (c) => c.leap); assert.ok(leaps > 0.15 && leaps < 0.5, `leaps ${leaps}`);
  const suite = ['sarabande', 'minuet', 'allemande'].flatMap((id) => lists[id]); assert.ok(share(suite, (c) => c.even) <= 0.6, `even ${share(suite, (c) => c.even)}`);
});
// Bach's suites, bars with a close inside a movement: 9 and 13 % without another attack in triple time, 0 and 1 % in other metres.
test('inside a dance the bar of a close does not stand still', () => {
  for (const id of ['minuet', 'gavotte', 'bourree', 'sarabande', 'allemande', 'courante', 'gigue']) {
    const list = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => { const out = played(id, seed), { bar } = METRES[out.metre], all = Object.values(out.notes).flat().filter((n) => n.pitch && !n.tieStop); return out.form.phrases.slice(0, -1).map((p) => all.some((n) => cmp(add(n.start, bar), p.end) > 0 && cmp(n.start, p.end) < 0)); });
    assert.ok(share(list, (moves) => !moves) <= 0.12, `${id}: ${share(list, (moves) => !moves)}`);
  }
});
// Third round. The shares in the comments were counted in the works, see docs/FIGURATION-SOURCES.md.
test('a candidate that cannot be written in notes is passed over', () => {
  for (const [id, seed] of [['impromptu', 27], ['impromptu', 33], ['concerto', 25]]) assert.ok(played(id, seed).figuration.closes.length, `${id} ${seed}`);
});
const TWELVE = Array.from({ length: 12 }, (_, i) => i + 31), full = (id, from = TWELVE) => from.flatMap((seed) => { const { ex, regions } = written(id, seed); return regions.filter((x) => x.kind === 'full').map((x) => {
  const { key } = ex.harmonies[x.arrive - 1], S = ex.notes.S, last = S.findLast((n) => n.pitch && cmp(n.start, x.arrival) < 0), first = S.find((n) => n.pitch && cmp(n.start, x.arrival) >= 0);
  let dominant = 0; for (let i = x.arrive - 1; i >= 0 && ex.harmonies[i].bass === '5'; i--) dominant += toNumber(ex.harmonies[i].dur);
  return { last: last && pcDegree(key, last.pitch).replace('#', ''), on: first && pcDegree(key, first.pitch), dominant };
}); });
test('the last step into the tonic: the leading note as well as the second degree, seldom the fifth', () => { // 7-1 and 5-1: nocturnes 25 and 12 %, waltzes 35 and 35 %
  for (const [id, seventh, fifth] of [['nocturne', 0.12, 0.2], ['waltz', 0.15, 0.2], ['mazurka', 0.08, 0.2]]) { const list = full(id); assert.ok(share(list, (c) => c.last === '7') >= seventh, `${id}: 7-1 ${share(list, (c) => c.last === '7')}`); assert.ok(share(list, (c) => c.last === '5') <= fifth, `${id}: 5-1 ${share(list, (c) => c.last === '5')}`); }
  assert.ok(share(full('mazurka'), (c) => c.on === '1') >= 0.7, 'a mazurka arrives on the tonic'); // 86 %
});
test('half of the waltz closes have a dominant of two beats or more', () => { const list = full('waltz'); assert.ok(share(list, (c) => c.dominant >= 2) >= 0.5, `${share(list, (c) => c.dominant >= 2)}`); });
test('the run in a returning nocturne is another one from piece to piece', () => {
  const runs = TWELVE.flatMap((seed) => { const out = played('nocturne', seed); return out.figuration.spans.filter((x) => x.pattern === 'fioritura' && x.place === 'return').map((x) => out.notes.S.filter((n) => n.pitch && cmp(n.start, x.from) >= 0 && cmp(n.start, x.to) < 0).map((n, _, l) => midi(n.pitch) - midi(l[0].pitch)).join(' ')); }), n = {};
  for (const x of runs) n[x] = (n[x] ?? 0) + 1;
  assert.ok(runs.length >= 6 && Math.max(...Object.values(n)) <= 0.25 * runs.length, JSON.stringify(n));
});
test('the right hand reaches what a rewritten close gives it', () => {
  for (const id of ['galliard', 'almain', 'saltarello', 'pavane']) for (const seed of [31, 32, 33, 34]) {
    const wide = (ex) => ex.notes.S.filter((s) => s.pitch && ['A', 'T'].some((v) => ex.notes[v]?.some((n) => n.pitch && cmp(n.start, add(s.start, s.dur)) < 0 && cmp(add(n.start, n.dur), s.start) > 0 && midi(s.pitch) - midi(n.pitch) > 14))).length;
    assert.ok(wide(written(id, seed).ex) <= wide(source(id, seed)), `${id} ${seed}`);
  }
});
test('few closes as played have octaves or fifths between melody and bass; the seventh of the dominant goes down', () => {
  let all = 0, bad = 0;
  for (const id of ['mazurka', 'bourree', 'waltz', 'minuet', 'nocturne']) for (const seed of [31, 32, 33, 34]) { const out = played(id, seed), { closes } = out.figuration; all += closes.length; bad += clashes(out, closes, out.settings.language === 'romantic').length; }
  assert.ok(bad <= 0.03 * all, `${bad} of ${all}`);
  assert.deepEqual(['mazurka 33', 'bourree 34'].flatMap((x) => { const [id, seed] = x.split(' '), out = played(id, +seed); return clashes(out, out.figuration.closes, id === 'mazurka'); }), []);
  const { ex, regions } = written('mazurka', 32), x = regions.at(-1), V = ex.harmonies[x.arrive - 1], S = ex.notes.S, k = S.findLastIndex((n) => n.pitch && cmp(n.start, x.arrival) < 0);
  if (pcDegree(V.key, S[k].pitch) === '4') assert.equal(pcDegree(V.key, S[k + 1].pitch), '3');
});
