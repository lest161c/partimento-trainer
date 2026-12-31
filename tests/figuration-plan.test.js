// The planner of the figurations: chosen places, several patterns, and everything else left as composed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanChoice, closesOf, FIGURATION_BY_ID, figurate, MANNERS, mannerChoice, planFigures } from '../src/figuration/index.js';
import { placesOf } from '../src/figuration/places.js';
import { generate } from '../src/generate.js';
import { buildPiece } from '../src/library/build.js';
import { genreSettings } from '../src/shared/genres.js';
import { add, cmp, eq, mod, sub, toNumber } from '../src/shared/fraction.js';
import { dia } from '../src/shared/pitch.js';

const genre = (id, seed = 1) => generate(genreSettings(id, { seed })).exercise, plain = (x) => JSON.stringify(x), end = (n) => add(n.start, n.dur);
const pieces = { sarabande: genre('sarabande'), minuet: genre('minuet'), song: genre('song'), nocturne: genre('nocturne'), pavane: genre('pavane'), prelude: genre('prelude'), fenaroli: buildPiece('1-1').exercise, melody: buildPiece('handel-17').exercise };
const sets = [{ patterns: ['trill', 'mordent', 'appoggiatura', 'r_sarabande'] }, { patterns: ['alberti', 'broken', 'turn', 'passing', 'passing_bass'] }, { patterns: ['lh_wave', 'appoggiatura', 'slide'] }, ...MANNERS.map((m) => mannerChoice(m.id))];
const amounts = ['cadence', 'few', 'some', 'all'], isOrnament = (id) => FIGURATION_BY_ID[id].group === 'ornament', over = (a, b) => cmp(a.from, b.to) < 0 && cmp(b.from, a.to) < 0;
/** The planner and painter alone: an empty list of regions leaves the closes as composed (closes.test.js). Every piece with our own sets and with the manners of its language, in each amount: plan and result are made once. */
const cases = Object.entries(pieces).flatMap(([name, ex]) => sets.filter((s, i) => i < 3 || MANNERS[i - 3].language === ex.settings.language).flatMap((set) => amounts.map((amount) => { const c = { ...set, amount }, before = JSON.stringify(ex), plan = planFigures(ex, c), out = figurate(ex, c, []); return { ex, c, name: `${name}, ${set.manner ?? 'own'} ${set.patterns.join()}, ${amount}`, plan, out, kept: before === JSON.stringify(ex) }; })));
const each = (fn) => cases.forEach((x) => fn(x.ex, x.c, x.name, x)), result = (ex, c) => cases.find((x) => x.ex === ex && x.c.patterns === c.patterns && x.c.amount === c.amount).out;

test('old choices are understood, and nothing chosen returns the same object', () => {
  const ex = pieces.minuet;
  assert.equal(figurate(ex), ex); assert.equal(figurate(ex, { patterns: [] }), ex); assert.equal(figurate(ex, { kind: 'none' }), ex); assert.equal(figurate(ex, { patterns: ['nonsense'] }), ex);
  assert.deepEqual(cleanChoice({ kind: 'trill', where: 'cadence' }), { manner: 'own', patterns: ['trill'], amount: 'cadence', pace: 'auto', model: false, turn: 0 });
  assert.equal(plain(figurate(ex, { kind: 'alberti' })), plain(figurate(ex, { patterns: ['alberti'], amount: 'all' })));
});
test('the plan is the same each time, sorted, leaves the exercise alone, and `turn` gives another one', () => {
  let other = 0;
  each((ex, c, name, { plan: one, kept }) => {
    assert.ok(kept, `${name}: the exercise was changed`);
    if (c.amount === 'some') assert.equal(plain(one), plain(planFigures(ex, c)), name);
    one.forEach((x, i) => { assert.ok(cmp(x.from, x.to) < 0 && cmp(x.to, ex.length) <= 0, name); if (i) assert.ok(cmp(one[i - 1].from, x.from) <= 0, name); assert.ok(c.patterns.includes(x.pattern), name); });
    if (c.amount === 'some' && plain(planFigures(ex, { ...c, turn: 1 })) !== plain(one)) other++;
  });
  assert.ok(other > 0.15 * cases.length, `${other} differ`);
});
test('no voice is claimed twice at a time, in the plan and in the result', () => {
  each((ex, c, name, { plan, out }) => { for (const list of [plan, out.figuration.spans]) list.forEach((a, i) => { for (const b of list.slice(i + 1)) assert.ok(!over(a, b) || !a.voices.some((v) => b.voices.includes(v)), `${name}: ${a.pattern} and ${b.pattern} at ${toNumber(b.from)}`); }); });
});
test('what is not painted is note for note the source', () => {
  each((ex, c, name, { out }) => {
    const { spans } = out.figuration, form = (n) => plain([n.start, n.dur, n.pitch, n.role, n.with ?? null]);
    for (const { id } of ex.voices) {
      const mine = spans.filter((s) => s.voices.includes(id)), now = new Set((out.notes[id] ?? []).map(form));
      for (const n of ex.notes[id]) if (n.pitch && !mine.some((s) => over(s, { from: n.start, to: end(n) }))) assert.ok(now.has(form(n)), `${name}: ${id} at ${toNumber(n.start)}`);
    }
  });
});
test('more is painted from cadence to all', () => {
  const total = Object.fromEntries(amounts.map((a) => [a, [0, 0]]));
  each((ex, c, name, { out }) => { if (sets.indexOf(sets.find((s) => s.patterns === c.patterns)) > 2) return; const { spans } = out.figuration; for (const s of spans) total[c.amount][isOrnament(s.pattern) ? 1 : 0] += (isOrnament(s.pattern) ? 1 : toNumber(sub(s.to, s.from))) / toNumber(ex.length); });
  for (const k of [0, 1]) for (let i = 1; i < 4; i++) assert.ok(total[amounts[i]][k] > total[amounts[i - 1]][k], `${k ? 'ornaments' : 'accompaniments'}: ${plain(total)}`);
});
test('some: several patterns appear, and music stays unpainted in every layer', () => {
  for (const [name, ex] of Object.entries(pieces)) for (const set of sets.slice(0, 3)) {
    const { spans, patterns } = result(ex, { ...set, amount: 'some' }).figuration, hand = spans.filter((s) => !isOrnament(s.pattern)).reduce((a, s) => a + toNumber(sub(s.to, s.from)), 0);
    assert.ok(patterns.length >= 2, `${name}: ${patterns}`); assert.ok(hand < 0.8 * toNumber(ex.length), `${name}: ${hand}`);
    const sung = ex.notes.S.filter((n) => n.pitch && cmp(n.dur, [1, 1]) >= 0).length; assert.ok(spans.filter((s) => isOrnament(s.pattern) && s.voices[0] === 'S').length <= 0.6 * sung, name);
  }
});
test('ornaments on neighbouring notes only in a sequence or in a drill', () => {
  each((ex, c, name, { out }) => {
    if (c.amount === 'all') return;
    const { sequences } = placesOf(ex);
    for (const V of ['S', 'B']) { const list = out.figuration.spans.filter((s) => isOrnament(s.pattern) && s.voices[0] === V); list.forEach((s, i) => { if (i && eq(list[i - 1].to, s.from)) assert.ok(sequences.some((q) => over(q, s)), `${name}: ${V} at ${toNumber(s.from)}`); }); }
  });
});
/** Ornaments of S from a moment on: place in the stretch and pattern. */
const figures = (spans, from, to) => spans.filter((s) => isOrnament(s.pattern) && s.voices[0] === 'S' && cmp(s.from, from) >= 0 && cmp(s.to, to) <= 0).map((s) => [toNumber(sub(s.from, from)), s.pattern]);
test('a phrase that returns has the same figures', () => {
  let seen = 0;
  for (const [name, ex] of Object.entries(pieces)) for (const set of sets.slice(0, 3)) {
    if (!ex.form || ex.settings.form.returns === 'varied') continue;
    const { spans } = result(ex, { ...set, amount: 'some' }).figuration;
    for (const p of ex.form.phrases) if (p.like !== null) {
      const q = ex.form.phrases[p.like], one = new Map(figures(spans, q.start, q.end)), two = figures(spans, p.start, p.end), notes = (x) => new Map(ex.notes.S.filter((n) => n.pitch && cmp(n.start, x.start) >= 0 && cmp(end(n), x.end) < 0).map((n, i, l) => [toNumber(sub(n.start, x.start)), `${n.dur}|${l[i + 1] ? dia(l[i + 1].pitch) - dia(n.pitch) : ''}`]));
      const a = notes(q), b = notes(p);
      for (const [t, id] of two) if (one.has(t) && a.get(t) === b.get(t)) { assert.equal(id, one.get(t), `${name}: phrase at ${toNumber(p.start)}`); seen++; }
      const hands = (x) => spans.filter((s) => !isOrnament(s.pattern) && over(s, { from: x.start, to: x.end })).map((s) => s.pattern).join();
      assert.equal(hands(p), hands(q), name);
    }
  }
  assert.ok(seen > 10, `${seen}`);
});
test('the legs of a sequence have the same figure', () => {
  let seen = 0;
  const list = [...['prelude', 'concerto', 'bourree'].flatMap((id) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => [`${id} ${seed}`, genre(id, seed)])), ...['2-5', 'handel-17'].map((id) => [id, buildPiece(id).exercise])];
  for (const [id, ex] of list) for (const set of [{ patterns: ['mordent', 'division', 'passing', 'neighbour'] }, mannerChoice('naples')]) {
    const { spans } = figurate(ex, { ...set, amount: 'some' }, []).figuration;
    for (const { legs: q } of placesOf(ex).sequences) if (q) {
      const at = new Map();
      for (const s of spans.filter((x) => isOrnament(x.pattern) && x.voices[0] === 'S' && cmp(x.from, q.from) >= 0 && cmp(x.to, q.to) <= 0)) {
        const n = ex.notes.S.find((x) => eq(x.start, s.from)), next = ex.notes.S[ex.notes.S.indexOf(n) + 1], k = plain([mod(sub(s.from, q.from), q.leg), n.dur, dia(next.pitch) - dia(n.pitch)]);
        if (at.has(k)) { assert.equal(s.pattern, at.get(k), `${id} at ${toNumber(s.from)}`); seen++; } else at.set(k, s.pattern);
      }
    }
  }
  assert.ok(seen > 5, `${seen}`);
});
test('refused everywhere: a figuration with an empty list', () => {
  const ex = { ...pieces.minuet, notes: { ...pieces.minuet.notes, S: pieces.minuet.notes.S.map((n) => ({ ...n, role: 'solo' })) } }, out = figurate(ex, { patterns: ['trill'], amount: 'some' }, []);
  assert.deepEqual(out.figuration.patterns, []); assert.deepEqual(out.figuration.spans, []); assert.equal(plain(out.notes), plain(ex.notes));
});
test('each dance rhythm, chosen alone with "some", is really heard in its own genre, in more than one bar and not everywhere', () => {
  const own = { sarabande: 'r_sarabande', sarabande_imp: 'r_sarabande', pavane: 'r_pavane', pavane_imp: 'r_pavane', waltz: 'r_waltz', mazurka: 'r_mazurka', polonaise: 'r_polonaise', siciliana: 'r_siciliana', gigue: 'r_gigue', galliard: 'r_galliard', branle: 'r_beats', slow_waltz: 'r_gymnopedie', allemande: 'r_brise' };
  for (const [id, pattern] of Object.entries(own)) for (const seed of [3, 7, 21]) {
    const ex = genre(id, seed), { patterns, spans } = figurate(ex, { patterns: [pattern], amount: 'some' }).figuration, time = spans.reduce((a, s) => a + toNumber(sub(s.to, s.from)), 0) / toNumber(ex.length);
    assert.deepEqual(patterns, [pattern], `${id} ${seed}`); assert.ok(time > 0.08 && time < 0.8, `${id} ${seed}: ${time}`);
  }
});
test('closes can be handed over: listed in order, and nothing is planned or painted there', () => {
  for (const [name, ex] of Object.entries(pieces)) {
    const closes = closesOf(ex), reserved = closes.map((x) => ({ from: x.dominant, to: x.end }));
    assert.ok(closes.length >= 2 && closes.at(-1).final, name);
    closes.forEach((x, i) => assert.ok(cmp(x.dominant, x.arrival) < 0 && cmp(x.arrival, x.end) < 0 && (!i || cmp(closes[i - 1].arrival, x.arrival) < 0), name));
    for (const set of sets.slice(0, 3)) for (const amount of amounts) {
      const c = { ...set, amount }, out = figurate(ex, c, reserved);
      for (const list of [planFigures(ex, c, reserved), out.figuration.spans]) for (const s of list) assert.ok(!reserved.some((q) => over(s, q)), `${name} ${amount}: ${s.pattern} at ${toNumber(s.from)}`);
      if (amount === 'some') assert.ok(out.figuration.spans.length, `${name}: the rest is painted`);
    }
  }
});
