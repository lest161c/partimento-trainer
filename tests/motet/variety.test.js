// The same settings give the same piece; other seeds and attempts give clearly other ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { settingsOf, compose } from './pieces.js';
import { composeMotet } from '../../src/motet/index.js';
import { repeated, silences } from './manners.js';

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
    assert.ok(m.motet.points.length > p.motet.points.length, 'Monteverdi has more points'); assert.ok(repeated(s) > repeated(p) + 0.08 && repeated(s) > repeated(m), 'Schütz repeats notes'); assert.ok(silences(s).length >= 3 && !silences(m).length);
    assert.equal(JSON.stringify(s), JSON.stringify(compose(s.settings)));
  }
});
