// The same settings give the same piece; other seeds and attempts give clearly other ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { settingsOf, compose } from './pieces.js';
import { composeMotet } from '../../src/motet/index.js';
import { repeated, silences, callsOf } from './manners.js';
import { planCalls } from '../../src/motet/calls.js';
import { groupLevels } from '../../src/motet/groups.js';
import { tuning } from '../../src/motet/tuning.js';
import { rng } from '../../src/shared/random.js';

test('deterministic, and the settings are left alone', () => {
  const s = settingsOf({ seed: 7 }), before = JSON.stringify(s); assert.equal(JSON.stringify(compose(s)), JSON.stringify(compose(s))); assert.equal(JSON.stringify(s), before);
});
test('seeds differ in motif, order of entry and plan', () => {
  const all = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => compose(settingsOf({ seed })).motet), kinds = (f) => new Set(all.map(f)).size;
  assert.equal(kinds((m) => JSON.stringify(m.points[0].subject)), 8); assert.ok(kinds((m) => m.points[0].entries.slice(0, 4).map((e) => e.voice).join('')) >= 5); assert.ok(kinds((m) => m.cadences.map((c) => `${c.start} ${c.degree}`).join()) >= 6);
});
test('attempts differ', () => { const s = settingsOf({ seed: 3 }), of = (attempt) => { try { return JSON.stringify(composeMotet(s, { attempt }).notes); } catch (e) { return e.code; } }; assert.notEqual(of(0), of(1)); });
test('with the same settings the three manners write three kinds of piece', () => {
  for (const seed of [3, 4]) {
    const [p, m, s] = ['palestrina', 'monteverdi', 'schuetz'].map((manner) => compose(settingsOf({ seed, bars: 24, motet: { churchMode: 'dorian', manner } })));
    assert.ok(m.motet.points.length > p.motet.points.length, 'Monteverdi has more points'); assert.ok(repeated(s) > repeated(p) + 0.08 && repeated(s) > repeated(m), 'Schütz repeats notes'); assert.ok(silences(m).length <= 2);
    assert.equal(JSON.stringify(s), JSON.stringify(compose(s.settings)));
  }
});
test('calls in chords: in some pieces of Schütz and not in others, two to four of them', () => {
  const n = Array.from({ length: 14 }, (_, i) => callsOf(compose(settingsOf({ seed: 40 + i, bars: 16, texture: { voices: 3 }, motet: { churchMode: 'dorian', manner: 'schuetz' } })))); assert.ok(n.filter(Boolean).length >= 4 && n.filter((x) => !x).length >= 3, `${n}`); assert.ok(n.every((x) => [0, 2, 3, 4].includes(x)));
});
test('calls climb, fall and go round the circle of fifths; a high group answers a low one; the bass has the root of a full triad', () => {
  const T = tuning('dorian', { step: 'D', alter: 0 }), comp = [[28, 39], [24, 35], [21, 32], [17, 29]], ways = new Set(); let groups = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const n = 2 + (seed % 3), c = planCalls(8, n, T, comp, rng(seed, 'calls', 0)); assert.ok(c); assert.equal(c.silent.length, n);
    const last = c.silent.map((t) => { const now = c.lines.map((l) => l.find((x) => x.e === t && !x.rest)).filter(Boolean); assert.ok(now.length >= 3); assert.ok(now.slice(1, -1).every((x) => x.set.size === 3)); if (now.length < 4) groups++; return Math.floor([...now.at(-1).set][0] / 3) % 7; });
    for (const l of c.lines) l.forEach((x, i) => assert.equal(x.s, i ? l[i - 1].e : 8)); ways.add((last[1] - last[0] + 7) % 7);
  }
  for (const w of [1, 6, 3]) assert.ok(ways.has(w), `step ${w}`); assert.ok(groups > 10);
});
test('every statement answers the one before at the fourth or fifth, no voice three times on one degree', () => {
  const T = tuning('ionian', { step: 'C', alter: 0 }), voices = [1, 0, 3, 2, 1, 0, 3, 2, 1, 0], mates = [null, 0, null, 2, null, 4, null, 6, null, 8]; let found = 0;
  for (let seed = 1; seed <= 40; seed++) { const l = groupLevels({ voices, mates }, { base: 0, first: true, strict: false, count: 4, T, rng: rng(seed, 'levels', 0) }); if (!l) continue; found++; const lead = l.filter((_, k) => k % 2 === 0); lead.forEach((x, k) => { if (k) assert.ok([3, 4].includes((x - lead[k - 1] + 7) % 7)); }); for (const v of [1, 3]) for (const d of lead) assert.ok(lead.filter((x, k) => x === d && voices[2 * k] === v).length < 3); }
  assert.ok(found > 20);
});
