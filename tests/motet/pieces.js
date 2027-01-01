// Shared by the parts compose-*.test.js, which run at the same time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { composeMotet } from '../../src/motet/index.js';
import { normaliseSettings } from '../../src/shared/settings.js';
import { CHURCH_MODES } from '../../src/shared/motet.js';
import { TONICS } from '../../src/shared/constants.js';
import { faults } from './helper.js';

export const settingsOf = (o) => normaliseSettings({ language: 'renaissance', style: 'ren_motet', form: { id: 'points' }, metre: '2/2', bars: 12, texture: { voices: 4 }, key: { tonic: 'D', mode: 'minor' }, seed: 1, ...o }).settings;
/** Within so many attempts every setting must give a piece. */
export function compose(s, attempts = 3) { for (let attempt = 0; ; attempt++) try { return composeMotet(s, { attempt }); } catch (e) { if (e.code !== 'NO_SOLUTION' || attempt + 1 >= attempts) throw e; } }
export function lengthTest(bars) {
  let i = bars; for (const [name, mode] of Object.entries(CHURCH_MODES)) for (const voices of [3, 4]) {
    const tonic = TONICS[mode.key][(i += 5) % 12], s = settingsOf({ bars, metre: i % 2 ? '4/4' : '2/2', texture: { voices }, key: { tonic, mode: mode.key }, motet: { churchMode: name }, seed: i });
    test(`${bars} bars, ${voices} voices, ${name} on ${tonic}`, () => {
      const x = compose(s), P = x.motet.points, C = x.motet.cadences; assert.deepEqual(faults(x), []);
      assert.equal(x.bars, bars); assert.equal(x.churchMode.name, name);
      assert.equal(new Set(P[0].entries.map((e) => e.voice)).size, voices, 'the motif passes through every voice');
      for (const p of P) if (p.kind === 'imitation') assert.ok(p.exact >= 4 && p.subject.length >= 5 && p.subject.length <= 9);
      assert.equal(new Set(P.filter((p) => p.entries.length).map((p) => JSON.stringify(p.subject))).size, P.filter((p) => p.entries.length).length, 'a new motif for every point');
      assert.ok(C.length >= 2 && new Set(C.map((c) => c.degree)).size > 1 && C.at(-1).degree === '1');
      assert.equal(x.lowest.reduce((t, n) => t + n.dur[0] / n.dur[1], 0), 4 * bars);
    });
  }
}
