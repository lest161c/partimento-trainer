// Shared by manners-*.test.js: what early Monteverdi and Schütz must keep, judged by the checker, which knows nothing of the composer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../src/check/index.js';
import { CHURCH_MODES } from '../../src/shared/motet.js';
import { TONICS } from '../../src/shared/constants.js';
import { settingsOf, compose } from './pieces.js';
import { sung } from './helper.js';

const num = (f) => f[0] / f[1];
/** Share of repeated notes among the melodic moves of all voices. */
export function repeated(x) { let all = 0, same = 0; for (const v of x.voices) { const l = sung(x.notes[v.id]); l.forEach((n, i) => { if (i && l[i - 1].e === n.s) { all++; if (l[i - 1].m === n.m) same++; } }); } return same / all; }
/** Beats on which every voice is silent. */
/** (Schütz: the full stop before the calls and one rest after each.) */
export const silences = (x) => { const V = x.voices.map((v) => sung(x.notes[v.id])), out = []; for (let t = 1; t < num(x.length); t++) if (V.every((l) => !l.some((n) => n.s <= t && n.e > t))) out.push(t); return out; };
const OWN = {
  monteverdi(x) {
    const P = x.motet.points; assert.ok(P.length >= x.bars / 8 + 0.5, 'many short points'); assert.ok(P.every((p) => p.kind === 'imitation' && p.subject.length >= 4 && p.subject.length <= 6), 'motifs of 4 to 6 notes');
    assert.equal(x.motet.liberties, undefined); assert.ok(!silences(x).length);
    const D = P.flatMap((p) => p.entries.slice(1).map((e, i) => num(e.start) - num(p.entries[i].start))); assert.ok(D.every((d) => d >= 2 && d <= 6), `entries ${D}`);
  },
  schuetz(x) {
    const P = x.motet.points, L = x.motet.liberties; assert.ok(L.length <= 3); assert.ok(repeated(x) > 0.18, `repeated notes ${repeated(x)}`);
    assert.equal(P.filter((p) => p.kind === 'block').length, x.bars > 12 ? 1 : 0); assert.ok(x.bars === 12 || [3, 4].includes(silences(x).length), `common rests ${silences(x)}`);
    assert.ok(num(x.length) - num(x.motet.cadences.at(-1).start) >= 10, 'a long ending');
  },
};
export function mannerTest(manner, bars) {
  let i = bars + manner.length; for (const [name, mode] of Object.entries(CHURCH_MODES)) for (const voices of [3, 4]) {
    const tonic = TONICS[mode.key][(i += 5) % 12], s = settingsOf({ bars, metre: i % 2 ? '4/4' : '2/2', texture: { voices }, key: { tonic, mode: mode.key }, motet: { churchMode: name, manner }, seed: i });
    test(`${manner}: ${bars} bars, ${voices} voices, ${name} on ${tonic}`, () => { const x = compose(s), r = check(x); assert.deepEqual(r.findings.filter((f) => f.severity === 'error').map((f) => f.message), []); assert.equal(x.motet.manner, manner); OWN[manner](x); });
  }
}
