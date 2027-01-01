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
/** Beats on which every voice is silent: the full stop before a passage in chords, and one rest after each call. */
export const silences = (x) => { const V = x.voices.map((v) => sung(x.notes[v.id])), out = []; for (let t = 1; t < num(x.length); t++) if (V.every((l) => !l.some((n) => n.s <= t && n.e > t))) out.push(t); return out; };
export const callsOf = (x) => { const p = x.motet.points.find((q) => q.kind === 'block'); return p ? silences(x).filter((t) => t > num(p.start) && t < num(p.end)).length : 0; };
const linesOf = (x) => Object.fromEntries(x.voices.map((v) => [v.id, sung(x.notes[v.id])])), at = (l, t) => l.find((n) => n.s <= t && n.e > t);
/** Entries of a point by the moment: [[t, [{ voice, m }]]]. */
const statements = (x, p) => { const by = new Map(), L = linesOf(x); for (const e of p.entries) { const t = num(e.start); by.set(t, [...(by.get(t) ?? []), { voice: e.voice, m: at(L[e.voice], t).m }]); } return [...by]; };
/** After the last close no upper voice leaps a sixth or more: the piece comes to rest. */
function calmEnd(x) { const from = num(x.motet.cadences.at(-1).start); for (const v of x.voices.slice(0, -1)) sung(x.notes[v.id]).forEach((n, i, l) => { if (l[i + 1]?.s === n.e && n.s >= from) assert.ok(Math.abs(l[i + 1].m - n.m) < 8, `${v.id} leaps at ${n.e}`); }); }
/** From the third voice on nobody is alone for a bar. */
function neverAlone(x) { const V = Object.values(linesOf(x)), third = V.map((l) => l[0].s).sort((a, b) => a - b)[2]; let run = 0; for (let t = third; t < num(x.length); t += 0.5) { run = V.filter((l) => at(l, t)).length === 1 ? run + 0.5 : 0; assert.ok(run < 4, `one voice alone until ${t}`); } }
const OWN = {
  monteverdi(x) {
    const P = x.motet.points, real = P.filter((p) => p.kind === 'imitation'); assert.ok(P.length >= x.bars / 8 + 0.5, 'many short points'); assert.ok(real.length >= P.length - 1 && real.every((p) => p.subject.length >= 4 && p.subject.length <= 6), 'motifs of 4 to 6 notes');
    assert.equal(x.motet.liberties, undefined); assert.equal(callsOf(x), 0); assert.ok(silences(x).every((t) => P.some((p) => p.kind === 'block' && num(p.start) - t >= 0 && num(p.start) - t <= 2)), 'a full stop only before a passage in chords'); calmEnd(x); neverAlone(x);
    const S = real.map((p) => statements(x, p)); assert.ok(S.some((l) => l.some(([, g]) => g.length === 2)), 'two voices enter together at least once'); assert.ok(S.flat().every(([, g]) => g.length < 3));
    const D = S.flatMap((l) => l.slice(1).map(([t], i) => t - l[i][0])); assert.ok(D.every((d) => d >= 2 && d <= 10), `entries ${D}`);
  },
  schuetz(x) {
    const P = x.motet.points, L = x.motet.liberties, lines = Object.values(linesOf(x)); assert.ok(L.length <= 3); assert.ok(repeated(x) > 0.18, `repeated notes ${repeated(x)}`);
    assert.ok(P.filter((p) => p.kind === 'block').length <= (x.bars > 12 ? 1 : 0)); assert.ok([0, 2, 3, 4].includes(callsOf(x)), `calls ${callsOf(x)}`); calmEnd(x); neverAlone(x);
    let t = 0; while (lines.filter((l) => at(l, t)).length < 2) t += 0.5; const low = lines.map((l) => at(l, t)).filter(Boolean).reduce((a, b) => (b.m < a.m ? b : a)), final = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[x.key.tonic.step] + x.key.tonic.alter;
    assert.equal((low.m - final + 24) % 12, 0, 'the first sound stands on the final'); assert.ok(t <= 4, 'the second voice comes within a bar');
    for (const p of P) if (p.entries.length) { const n = new Map(); for (const [, g] of statements(x, p)) { const k = g[0].voice + g[0].m; n.set(k, (n.get(k) ?? 0) + 1); } assert.ok([...n.values()].every((c) => c < 3), 'no voice enters three times on the same note'); }
    assert.ok(num(x.length) - num(x.motet.cadences.at(-1).start) >= 10, 'a long ending');
  },
};
export function mannerTest(manner, bars) {
  let i = bars + manner.length; for (const [name, mode] of Object.entries(CHURCH_MODES)) for (const voices of [3, 4]) {
    const tonic = TONICS[mode.key][(i += 5) % 12], s = settingsOf({ bars, metre: i % 2 ? '4/4' : '2/2', texture: { voices }, key: { tonic, mode: mode.key }, motet: { churchMode: name, manner }, seed: i });
    test(`${manner}: ${bars} bars, ${voices} voices, ${name} on ${tonic}`, () => { const x = compose(s), r = check(x); assert.deepEqual(r.findings.filter((f) => f.severity === 'error').map((f) => f.message), []); assert.equal(x.motet.manner, manner); OWN[manner](x); });
  }
}
