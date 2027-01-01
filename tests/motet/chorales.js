// Real chorales in the manner of Praetorius: every length and number of voices that is on offer gives a piece without errors, on several finals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../src/generate.js';
import { checkMotet } from '../../src/check/motet.js';
import { CHORALES, linesFor } from '../../src/shared/chorales.js';
import { TONICS } from '../../src/shared/constants.js';
import { CHURCH_MODES } from '../../src/shared/motet.js';

export const chorale = (o) => ({ language: 'renaissance', form: { id: 'points' }, metre: '4/4', key: { tonic: 'D' }, ...o, motet: { manner: 'praetorius', ...o.motet } });
export const errorsOf = (x) => checkMotet(x).findings.filter((f) => f.severity === 'error');
export function eachChorale(bars, voices) {
  for (const [i, c] of CHORALES.entries()) if (linesFor(c, bars, voices)) test(`${c.title}, ${bars} bars, ${voices} voices`, () => {
    const list = TONICS[CHURCH_MODES[c.mode].key], x = generate(chorale({ bars, texture: { voices }, key: { tonic: list[(i * 5 + bars) % list.length] }, seed: 40 + i, motet: { tune: c.id } })).exercise;
    assert.deepEqual(errorsOf(x).map((f) => f.message), []); assert.equal(x.bars, bars); assert.equal(x.churchMode.name, c.mode);
    assert.equal(x.motet.tune.chorale, c.id); assert.deepEqual(x.motet.tune.names, c.lines.slice(0, linesFor(c, bars, voices)).map((l) => l.name));
  });
}
