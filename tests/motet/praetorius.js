// Shared by praetorius-*.test.js, which run at the same time: motets over a tune, in every mode, judged by the small judge of these tests and by the checker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMotet } from '../../src/check/motet.js';
import { CHURCH_MODES, motetLabel } from '../../src/shared/motet.js';
import { motetHint } from '../../src/ui/motet.js';
import { blockTitle } from '../../src/ui/form-map.js';
import { TONICS } from '../../src/shared/constants.js';
import { settingsOf, compose } from './pieces.js';
import { faults } from './helper.js';

const num = (f) => f[0] / f[1];
export function chorales(bars, voices) {
  let i = bars + voices; for (const [name, mode] of Object.entries(CHURCH_MODES)) {
    const tonic = TONICS[mode.key][(i += 5) % 12], s = settingsOf({ bars, metre: i % 2 ? '4/4' : '2/2', texture: { voices }, key: { tonic, mode: mode.key }, motet: { churchMode: name, manner: 'praetorius' }, seed: i });
    test(`Praetorius, ${bars} bars, ${voices} voices, ${name} on ${tonic}`, () => {
      const x = compose(s), M = x.motet; assert.deepEqual(faults(x), []);
      assert.deepEqual(checkMotet(x).findings.filter((f) => f.severity === 'error').map((f) => f.message), []);
      assert.ok(M.tune.lines.length >= 2 && M.tune.lines.length <= 4 && M.tune.lines.at(-1).close === '1');
      assert.ok(M.cantus.some((c) => c.factor >= 2)); assert.equal(M.cantus.at(-1).line, M.tune.lines.length - 1); assert.ok(M.cantus.at(-1).factor >= 2);
      for (const c of M.cantus) { // the tune, read from the notes
        const at = c.notes.map((id) => x.notes[c.voice].find((n) => n.id === id)), d = at.map((n) => n.pitch.octave * 7 + 'CDEFGAB'.indexOf(n.pitch.step)), want = M.tune.lines[c.line].steps.slice(c.from ?? 0);
        assert.deepEqual(d.map((y) => y - d[0]), want.map((y) => y - want[0])); assert.equal(num(at[0].start), num(c.start));
      }
      assert.ok(M.points.every((p, k) => !k || p.treatment !== M.points[k - 1].treatment), 'no treatment twice in a row');
      const pc = (n) => 'C D EF G A B'.indexOf(n.pitch.step) + n.pitch.alter, high = (n) => 12 * n.pitch.octave + pc(n), all = Object.entries(x.notes).flatMap(([v, l]) => l.filter((n) => n.pitch).map((n) => ({ v, n, s: num(n.start), e: num(n.start) + num(n.dur) })));
      for (const a of all) for (const b of all) if (a.v !== b.v && a.s <= b.s && b.s - a.e < 2 && a.n.pitch.step === b.n.pitch.step) assert.equal(a.n.pitch.alter, b.n.pitch.alter, `false relation at ${b.s}`);
      for (const p of M.points.filter((q) => q.kind === 'block')) { const on = all.filter((a) => a.s <= num(p.start) && a.e > num(p.start)).map((a) => a.n).sort((a, b) => high(a) - high(b)), over = new Set(on.map((n) => (high(n) - high(on[0])) % 12)); assert.ok(over.size === 3 && over.has(7) && (over.has(3) || over.has(4)), 'chords open on a full triad'); }
      const end = Math.max(...M.cadences.map((c) => num(c.start))); for (const a of all) for (const b of all) if (a.v === b.v && a.v !== 'B' && a.e === b.s && b.s > end) assert.ok(Math.abs(high(a.n) - high(b.n)) < 9, 'no octave leap after the last close');
      for (const l of M.tune.lines.keys()) assert.ok(M.cantus.some((c) => c.line === l), `line ${l + 1} is heard`);
      for (const b of x.blocks.filter((y) => /^Point/.test(y.label))) { assert.match(motetHint(x, b), /line \d/i); assert.match(motetLabel(x, b.label), /^Line \d, /); assert.equal(blockTitle(x, b), motetLabel(x, b.label)); assert.doesNotMatch(motetHint(x, b) + motetLabel(x, b.label), /undefined/); }
    });
  }
}
