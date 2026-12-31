// The rules for a motet over a tune: a sound piece has no error, and every kind of damage is found by the rule that is there for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMotet } from '../src/check/motet.js';
import { settingsOf, compose } from './motet/pieces.js';

const num = (f) => f[0] / f[1], pieces = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => compose(settingsOf({ bars: 24, texture: { voices: 3 }, key: { tonic: 'D', mode: 'minor' }, motet: { churchMode: 'dorian', manner: 'praetorius' }, seed })));
const errors = (x) => checkMotet(x).findings.filter((f) => f.severity === 'error'), rules = (x) => new Set(errors(x).map((f) => f.rule)), withKind = (k) => pieces.find((x) => x.motet.points.some((p) => p.treatment === k));
const long = (x) => x.motet.cantus.find((c) => c.factor > 1);
test('pieces of the composer pass', () => { for (const x of pieces) assert.deepEqual(errors(x).map((f) => f.message), []); });

const CASES = [
  ['tune', 'no tune', (x) => { delete x.motet.tune; }],
  ['tune', 'a line that ends elsewhere', (x) => { x.motet.tune.lines[0].close = x.motet.tune.lines[0].close === '4' ? '5' : '4'; }],
  ['tune', 'a line without its lengths', (x) => { x.motet.tune.lines[0].lengths.pop(); }],
  ['tune', 'the tune ends off the final', (x) => { x.motet.tune.lines.at(-1).steps[x.motet.tune.lines.at(-1).steps.length - 1]++; }],
  ['cantus_firmus', 'no line in long notes', (x) => { x.motet.cantus = x.motet.cantus.filter((c) => c.factor < 2); }],
  ['cantus_firmus', 'another tune than announced', (x) => { x.motet.tune.lines[long(x).line].steps[2]++; }],
  ['cantus_firmus', 'another length than announced', (x) => { x.motet.tune.lines[long(x).line].lengths[1]++; }],
  ['cantus_firmus', 'a wrong note in the long notes', (x) => { const c = long(x), list = x.notes[c.voice], id = c.notes[2], i = list.findIndex((n) => n.id === id); for (let k = i; k === i || list[k]?.tieStop; k++) list[k].pitch = { ...list[k].pitch, octave: list[k].pitch.octave + 1 }; }],
  ['cantus_firmus', 'long notes in a voice that does not sing them', (x) => { const c = long(x); c.voice = x.voices.map((v) => v.id).find((v) => v !== c.voice); }],
  ['tune_head', 'a motif that is not of this line', (x) => { const p = x.motet.points.find((q) => q.kind === 'imitation' && !q.rise); p.line = (p.line + 1) % x.motet.tune.lines.length; }],
  ['tune_head', 'a line that is not used', (x) => { const extra = structuredClone(x.motet.tune.lines[0]); extra.steps[0]++; x.motet.tune.lines.splice(-1, 0, extra); }],
  ['tune_head', 'a point without a line', (x) => { delete x.motet.points[0].line; }],
];
for (const [rule, name, damage] of CASES) test(`${rule}: ${name}`, () => { for (const x of pieces.slice(0, 3)) { const y = structuredClone(x); damage(y); assert.ok(rules(y).has(rule), [...rules(y)].join()); } });
test('tune_head: a motif that does not climb', () => { const x = structuredClone(withKind('rise')), p = x.motet.points.find((q) => q.rise); p.rise = -p.rise; assert.ok(rules(x).has('tune_head')); });
test('chords carry the tune in the top voice', () => { const x = structuredClone(withKind('chords')), p = x.motet.points.find((q) => q.kind === 'block'); x.motet.cantus = x.motet.cantus.filter((c) => num(c.start) !== num(p.start)); assert.ok(rules(x).has('tune_head')); });
