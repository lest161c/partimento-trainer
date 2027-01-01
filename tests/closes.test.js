// The closes of each manner: the bars stay full, the chords keep their order, library pieces keep bass and chords, and the styles can be told apart by their rhythm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AMOUNTS, FIGURATIONS, figurate, MANNERS, mannerChoice, writeCloses } from '../src/figuration/index.js';
import { CLOSES, NEUTRAL } from '../src/figuration/close-data.js';
import { generate } from '../src/generate.js';
import { buildPiece } from '../src/library/build.js';
import { METRES } from '../src/shared/constants.js';
import { add, cmp, eq, mod, toNumber } from '../src/shared/fraction.js';
import { GENRES, genreFiguration, genreSettings } from '../src/shared/genres.js';
import { LANGUAGES } from '../src/shared/languages.js';
import { midi } from '../src/shared/pitch.js';
import { toMusicXml, parseMusicXml } from '../src/xml/index.js';

const plain = (x) => JSON.stringify(x), end = (n) => add(n.start, n.dur), cache = new Map();
const source = (id, seed = 1) => { const k = `${id} ${seed}`; if (!cache.has(k)) cache.set(k, generate(genreSettings(id, { seed })).exercise); return cache.get(k); };
const written = (id, seed = 1) => writeCloses(source(id, seed), genreFiguration(id)), played = (id, seed = 1) => figurate(source(id, seed), genreFiguration(id));
const styled = [...Object.values(GENRES)].map((g) => g.id).filter((id) => written(id).regions.length), shown = ['nocturne', 'song', 'waltz', 'mazurka', 'sarabande', 'minuet', 'allemande', 'siciliana'], seeds = [1, 2, 3, 4];
const shelf = ['1-1', '1-16', '2-5', '4-20', 'handel-4', 'handel-17'].map((id) => buildPiece(id).exercise);

function whole(ex, name) {
  const { bar } = METRES[ex.metre];
  for (const { id } of ex.voices) {
    let t = [0, 1];
    ex.notes[id].forEach((n, i, l) => {
      const next = l[i + 1];
      assert.ok(eq(n.start, t), `${name} ${id}: gap at ${toNumber(t)}`); t = end(n);
      assert.ok(cmp(add(mod(n.start, bar), n.dur), bar) <= 0, `${name} ${id}: over the bar line at ${toNumber(n.start)}`);
      assert.equal(Boolean(n.tieStart), Boolean(next?.tieStop), `${name} ${id}: tie at ${toNumber(n.start)}`); if (n.tieStart) assert.equal(midi(n.pitch), midi(next.pitch), name);
    });
    assert.ok(eq(t, ex.length), `${name} ${id}: length`);
  }
  let t = [0, 1];
  for (const h of ex.harmonies) { assert.ok(eq(h.start, t) && h.dur[0] > 0, `${name}: chords at ${toNumber(t)}`); t = end(h); }
  assert.ok(eq(t, ex.length), name);
}
const chords = (ex) => ex.harmonies.map((h) => `${h.id} ${h.bass} ${h.tones} ${h.figures}`).join('; ');
/** Per full close: lengths of the last three chords, and the melody over the last bar before the arrival and over the arrival. */
function closesIn(id, from = seeds) {
  return from.flatMap((seed) => {
    const { ex, regions } = written(id, seed), bar = toNumber(METRES[ex.metre].bar);
    return regions.filter((x) => x.kind === 'full').map((x) => {
      const t = toNumber(x.arrival), S = ex.notes.S, before = S.filter((n) => toNumber(n.start) >= t - bar - 1e-6 && toNumber(n.start) < t - 1e-6 && !n.tieStop), last = S.findLast((n) => cmp(n.start, x.arrival) < 0), first = S.find((n) => eq(n.start, x.arrival)), H = ex.harmonies;
      let dominant = 0; for (let i = x.arrive - 1; i >= 0 && H[i].bass === '5' && !(H[i].tones.includes('1') && !H[i].tones.some((d) => d.endsWith('7'))); i--) dominant += toNumber(H[i].dur) / bar;
      const P = ex.form?.phrases ?? [];
      return { x, bar, dominant, bound: P[x.phrase]?.like !== null || P.some((p) => p.like === x.phrase), // tied to another phrase that has the same bass
        place: toNumber(mod(x.arrival, METRES[ex.metre].bar)), three: H.slice(x.arrive - 3, x.arrive).map((h) => toNumber(h.dur)), rhythm: before.map((n) => toNumber(n.dur)), before: before.length,
        ahead: Boolean(last?.pitch && first?.pitch) && midi(last.pitch) === midi(first.pitch), leap: before.some((n, i) => i && n.pitch && before[i - 1].pitch && Math.abs(midi(n.pitch) - midi(before[i - 1].pitch)) > 4) };
    });
  });
}
const share = (list, fn) => list.filter(fn).length / list.length;

test('every manner has closes, and every language has some for figures without a manner', () => {
  for (const m of MANNERS) assert.ok(m.id in CLOSES, m.id);
  for (const l of Object.keys(LANGUAGES)) assert.ok(NEUTRAL[l], l);
});
test('full bars, chords without gaps and in their order, bass degrees and figures as composed, MusicXML', () => {
  assert.ok(styled.length > 25, `${styled.length}`);
  for (const id of styled) for (const seed of [1, 2]) {
    const src = source(id, seed), before = plain(src), { ex } = written(id, seed), out = played(id, seed), name = `${id} ${seed}`;
    for (const e of [ex, out]) { whole(e, name); assert.equal(chords(e), chords(src), name); }
    for (const h of ex.harmonies) assert.ok(ex.notes.B.some((n) => cmp(n.start, h.start) <= 0 && cmp(end(n), h.start) > 0), name);
    assert.ok(parseMusicXml(toMusicXml(out)), name); assert.equal(plain(src), before, `${name}: the source was changed`);
  }
});
test('phrases, sections, blocks and keys still fit the chords', () => {
  for (const id of styled) {
    const { ex } = written(id), starts = new Set([...ex.harmonies.map((h) => plain(h.start)), plain(ex.length)]);
    for (const p of [...ex.form?.phrases ?? [], ...ex.form?.sections ?? [], ...ex.blocks]) assert.ok(starts.has(plain(p.start)) && starts.has(plain(p.end)) && cmp(p.start, p.end) < 0, `${id}: ${p.id ?? 'phrase'} ${toNumber(p.start)}`);
    for (const list of [ex.form?.phrases ?? [], ex.form?.sections ?? []]) list.forEach((p, i) => assert.ok(!i || eq(list[i - 1].end, p.start), id));
  }
});
test('nothing chosen is the same object; the reader\'s own set leaves every close as composed; the same choice gives the same closes', () => {
  const ex = source('minuet');
  assert.equal(figurate(ex, { patterns: [] }), ex);
  for (const f of FIGURATIONS.filter((x) => x.id !== 'none')) for (const amount of AMOUNTS) assert.equal(writeCloses(ex, { manner: 'own', patterns: [f.id], amount, turn: 0 }).ex, ex, f.id);
  for (const id of shown) {
    assert.equal(plain(figurate(source(id), genreFiguration(id))), plain(played(id)), id);
    assert.ok([1, 2, 3].some((turn) => plain(writeCloses(source(id), { ...genreFiguration(id), turn }).ex.notes.S) !== plain(written(id).ex.notes.S)), `${id}: turn`);
  }
});
test('library pieces: bass and chords stay where they are', () => {
  let n = 0;
  for (const ex of shelf) for (const m of MANNERS) {
    const w = writeCloses(ex, mannerChoice(m.id)), name = `${ex.title} ${m.id}`;
    assert.equal(plain(w.ex.notes.B), plain(ex.notes.B), name); assert.equal(plain(w.ex.harmonies), plain(ex.harmonies), name);
    whole(w.ex, name); whole(figurate(ex, mannerChoice(m.id)), name); n += w.regions.length;
  }
  assert.ok(n > 200, `${n} closes`);
});
test('no parallel fifths or octaves between melody and bass from note to note, but for the romantic leap into the tonic against the bass', () => {
  const kind = (a, b) => (midi(a) - midi(b)) % 12;
  for (const id of styled) for (const seed of seeds.slice(0, 2)) {
    const { ex, regions } = written(id, seed), at = (v, t) => ex.notes[v].find((n) => cmp(n.start, t) <= 0 && cmp(end(n), t) > 0)?.pitch;
    for (const x of regions) {
      const times = [...ex.notes.S, ...ex.notes.B].map((n) => n.start).filter((t) => cmp(t, x.from) >= 0 && cmp(t, x.to) < 0).sort(cmp);
      times.forEach((t, i) => {
        if (!i || eq(t, times[i - 1])) return;
        const [a, b, c, d] = [at('S', times[i - 1]), at('B', times[i - 1]), at('S', t), at('B', t)];
        const leap = ex.settings.language === 'romantic' && eq(t, x.arrival) && a && b && c && d && (midi(c) - midi(a)) * (midi(d) - midi(b)) < 0;
        if (!leap && a && b && c && d && midi(a) !== midi(c) && midi(b) !== midi(d)) assert.ok(kind(a, b) !== kind(c, d) || ![0, 7].includes(kind(c, d)), `${id} ${seed} at ${toNumber(t)}`);
      });
    }
  }
});
test('a phrase that returns in the same key, with the same chords and the same kind of close, closes with the same melody', () => {
  let n = 0;
  for (const id of styled) for (const seed of seeds.slice(0, 2)) {
    const { ex, regions } = written(id, seed), P = ex.form?.phrases ?? [], src = source(id, seed), shape = (x) => src.harmonies.slice(x.from >= 0 ? x.from : x.arrive - 3, x.arrive + 1).map((h) => `${h.key.tonic.step} ${h.bass} ${h.tones} ${h.dur}`).join();
    if (src.settings.form?.returns === 'varied') continue;
    for (const y of regions) { const x = regions.find((z) => z.phrase === P[y.phrase]?.like && z.kind === y.kind); if (!x || y.final || shape(x) !== shape(y)) continue; n++; assert.equal(y.line, x.line, `${id} ${seed} phrase ${y.phrase + 1}`); }
  }
  assert.ok(n > 5, `${n}`);
});
test('nearly every close finds a formula', () => {
  let all = 0, bare = 0; for (const id of shown) for (const seed of seeds) { const { regions, report } = written(id, seed); all += regions.length; bare += report.plain; }
  assert.ok(bare < 0.08 * all, // a composed romantic tune may keep the close it was composed with
    `${bare} of ${all}`);
});

// The complaint these closes answer: every cadence had the same three equal chords and a melody that walked home by step, in Chopin as in Bach.
// Twelve seeds: a mazurka has only about five full closes. Each style as a list of claims; the last test of this group puts foreign closes in and wants the claims to fail.
// Equal chords of half a bar are the broad close of a slow song; the complaint was about equal chords on every beat.
const dotted = (c) => c.rhythm.includes(0.75), even = (c) => new Set(c.three).size === 1 && c.three[0] <= 1.5, STYLE = {
  nocturne: (list) => share(list, even) < 0.25 && share(list, (c) => c.dominant >= 0.49) > 0.6 && share(list, (c) => c.place > 0) > 0.05 && share(list, (c) => c.before >= 6) > 0.5,
  song: (list) => share(list, even) < 0.25 && share(list, (c) => c.dominant >= 0.49) > 0.6 && share(list, (c) => c.place > 0) > 0.05,
  waltz: (list) => share(list, dotted) < 0.2 && list.every((c) => c.place === 0) && share(list, (c) => c.ahead) < 0.2 && share(list.filter((c) => !c.bound), (c) => c.dominant >= 0.6) > 0.5,
  mazurka: (list) => share(list, dotted) > 0.5 && share(list, (c) => c.place === 1) > 0.1 && share(list, (c) => c.place === 1) < 0.5,
};
const TWELVE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
for (const id of Object.keys(STYLE)) test(`${id}: its own rhythm of chords and melody at the close`, () => assert.ok(STYLE[id](closesIn(id, id === 'mazurka' ? [...TWELVE, ...TWELVE.map((x) => x + 12)] : TWELVE)))); // arrivals on the second beat are about one in seven: twelve mazurkas are too few to count them
test('with the closes of another style these claims fail', () => {
  for (const [id, manner, foreign] of [['nocturne', 'chopin', 'french'], ['nocturne', 'chopin', 'corelli'], ['waltz', 'chopin_waltz', 'chopin_mazurka'], ['mazurka', 'chopin_mazurka', 'chopin_waltz'], ['waltz', 'chopin_waltz', 'french']]) {
    const own = CLOSES[manner];
    try { CLOSES[manner] = CLOSES[foreign]; assert.equal(STYLE[id](closesIn(id, TWELVE)), false, `${id} with the closes of ${foreign}`); } finally { CLOSES[manner] = own; }
  }
});
test('the tonic before the beat belongs to the suites, seldom to the Italians, the galant and Chopin', () => {
  const ahead = (id) => share(closesIn(id), (c) => c.ahead);
  assert.ok(ahead('sarabande') > 0.2 && ahead('sarabande') < 0.8, `${ahead('sarabande')}`); assert.ok(ahead('siciliana') < 0.2); assert.ok(ahead('waltz') < 0.2);
});
// Without the closes a quarter of them had the rhythm of a suite.
test('Chopin does not close in the rhythm of a suite: melody and chord lengths together', () => {
  const rhythm = (c) => `${c.rhythm.join(' ')} / ${c.three.join(' ')}`, list = ['nocturne', 'waltz', 'mazurka'].flatMap((id) => closesIn(id)), suite = new Set(['sarabande', 'minuet', 'allemande', 'siciliana'].flatMap((id) => closesIn(id)).map(rhythm)), same = share(list, (c) => suite.has(rhythm(c)));
  assert.ok(same < 0.1, `${same}`);
});
// Under the very last chord the accompaniment comes to rest, as in most nocturnes.
test('the left hand of nocturne and song plays on through the arrival, and the last close is not like the others', () => {
  for (const id of ['nocturne', 'song']) for (const seed of seeds) {
    const out = played(id, seed), bar = METRES[out.metre].bar;
    for (const x of out.figuration.closes.filter((y) => !y.final)) assert.ok(['A', 'T', 'B'].flatMap((v) => out.notes[v] ?? []).filter((n) => n.pitch && !n.tieStop && cmp(n.start, x.arrival) >= 0 && cmp(n.start, add(x.arrival, bar)) < 0).length >= 3, `${id} ${seed} at ${toNumber(x.arrival)}`);
    const last = out.figuration.closes.at(-1); assert.ok(last.final || out.form.phrases.at(-1).close === 'coda', `${id} ${seed}`); // a coda over the tonic or with a plagal close comes after the last full close
     assert.ok(cmp(out.notes.S.at(-1).dur, [1, 1]) >= 0, id);
  }
});
test('a saved exercise, which has lost its plan, keeps its closes', () => {
  const { exercise } = generate({ seed: 5, bars: 8 }), choice = mannerChoice('galant');
  const kept = JSON.parse(JSON.stringify({ ...exercise, plan: { frameBars: 0, items: [], dropped: [] } }));
  assert.deepEqual(figurate(kept, choice).notes, JSON.parse(JSON.stringify(figurate(exercise, choice).notes)));
});
