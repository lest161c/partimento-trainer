// What a romantic combination promises must be heard in every seed (src/shared/heard.js), and its tune must be one that can be sung: twelve seeds of all 25.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COMBINATIONS, combinationSettings } from '../src/shared/combinations.js';
import { HEARD, missing } from '../src/shared/heard.js';
import { BLOCK_BY_ID } from '../src/shared/catalogue.js';
import { MEANS_BY_ID, meansOf } from '../src/shared/modulations.js';
import { degreePc, dia, fifths, members, midi, samePc } from '../src/shared/pitch.js';
import { toNumber } from '../src/shared/fraction.js';
import { generate } from '../src/generate.js';
import { toMusicXml } from '../src/xml/index.js';
import { phraseSlurs } from '../src/xml/slurs.js';
import { spelled } from '../src/xml/spelling.js';

const ROMANTIC = COMBINATIONS.filter((x) => x.language === 'romantic'), SEEDS = Array.from({ length: 12 }, (_, i) => 101 + i);
const pieces = ROMANTIC.flatMap(({ id }) => SEEDS.map((seed) => ({ id, seed, name: `${id} ${seed}`, ex: generate(combinationSettings(id, { seed })).exercise })));
const from = (x) => toNumber(x.start), to = (x) => (x.end ? toNumber(x.end) : from(x) + toNumber(x.dur)), barsOf = (ex) => toNumber(ex.length) / ex.bars;
/** The notes of a voice, held ones as one. */
const line = (ex, v) => ex.notes[v].reduce((out, n) => { if (n.tieStop && out.length) out.at(-1).to = to(n); else if (n.pitch) out.push({ from: from(n), to: to(n), pitch: n.pitch, m: midi(n.pitch), d: dia(n.pitch) }); return out; }, []);

test('every romantic combination says what must be heard, with blocks that exist', () => {
  assert.deepEqual(Object.keys(HEARD).sort(), ROMANTIC.map((x) => x.id).sort());
  for (const [id, rules] of Object.entries(HEARD)) for (const r of rules) for (const b of r.any ?? r.not ?? []) {
    if (b.startsWith('means:')) assert.ok(meansOf(b.slice(6)) in MEANS_BY_ID, b); else assert.ok(b in BLOCK_BY_ID && (r.not || ROMANTIC.find((x) => x.id === id).slots.flat().includes(b)), `${id}: ${b}`);
  }
});

test('what the name promises is heard, where it belongs, in every seed', () => {
  assert.deepEqual(pieces.flatMap(({ name, ex }) => missing(ex).map((x) => `${name}: ${x}`)), []);
});

test('the chord with two faces lasts a bar at least once', () => {
  for (const { name, ex } of pieces.filter((p) => p.id === 'rom_enharmonic')) {
    const links = ex.blocks.filter((b) => b.variant.includes('/aug6_long')), longest = Math.max(0, ...links.flatMap((b) => ex.harmonies.filter((h) => from(h) > from(b) && to(h) < to(b)).map((h) => to(h) - from(h))));
    assert.ok(longest >= (ex.metre === '6/8' ? 2 : 1) * barsOf(ex) - 1e-6, `${name}: ${longest}`);
  }
});

test('the thirteenth is in the tune or above the seventh, and the fifth is left out', () => {
  let n = 0;
  for (const { name, ex } of pieces) for (const b of ex.blocks.filter((x) => x.id === 'rom_thirteenth')) for (const h of ex.harmonies) {
    if (from(h) < from(b) - 1e-6 || to(h) > to(b) + 1e-6 || h.bass !== '5' || !h.tones.includes('3') || h.tones.includes('1')) continue;
    const all = Object.entries(ex.notes).flatMap(([v, list]) => list.filter((x) => x.pitch && from(x) < to(h) - 1e-6 && to(x) > from(h) + 1e-6).flatMap(members).map((x) => ({ v, pitch: x.pitch })));
    const on = (d) => all.filter((x) => samePc(x.pitch, degreePc(h.key, d))), seventh = Math.min(...on('4').map((x) => midi(x.pitch)));
    n++;
    assert.ok(on('3').length && on('3').every((x) => x.v === 'S' || midi(x.pitch) > seventh), `${name}: thirteenth too low`);
    assert.ok(!on('2').some((x) => x.v !== 'S'), `${name}: fifth under the thirteenth`);
  }
  assert.ok(n > 80);
});

test('tunes lie above their chords and have one high point, late', () => {
  const low = pieces.map(({ ex }) => { const L = line(ex, 'S'), all = L.reduce((a, n) => a + n.to - n.from, 0); return L.filter((n) => n.m < 70).reduce((a, n) => a + n.to - n.from, 0) / all; });
  const peaks = pieces.filter(({ ex }) => { const L = line(ex, 'S'), high = Math.max(...L.map((n) => n.m)), top = L.filter((n) => n.m === high); return top.length > 1 || top[0].from < 0.5 * toNumber(ex.length); });
  assert.ok(low.reduce((a, x) => a + x, 0) / low.length < 0.3, `below B flat 4: ${low.reduce((a, x) => a + x, 0) / low.length}`);
  assert.ok(low.filter((x) => x > 0.5).length <= 0.14 * pieces.length, `low tunes: ${low.filter((x) => x > 0.5).length}`);
  assert.ok(peaks.length <= 0.07 * pieces.length, `${peaks.length}: ${peaks.map((p) => p.name)}`);
});

test('no tune leaps a sixth or more and straight back', () => {
  for (const { name, ex } of pieces) line(ex, 'S').forEach((c, i, L) => {
    const [a, b] = [L[i - 2], L[i - 1]];
    if (a && b.from === a.to && c.from === b.to) assert.ok(!(Math.abs(b.d - a.d) >= 5 && Math.abs(c.d - b.d) >= 5 && (b.d - a.d) * (c.d - b.d) < 0), `${name}, bar ${Math.floor(b.from / barsOf(ex)) + 1}`);
  });
});

test('a phrase that is heard again at once ends in another way', () => {
  const pairs = pieces.flatMap(({ name, ex }) => {
    const P = ex.form.phrases, L = line(ex, 'S'), sung = (p) => L.filter((n) => n.from >= from(p) - 1e-6 && n.from < to(p) - 1e-6).map((n) => `${(n.from - from(p)).toFixed(3)}:${n.m}`).join();
    return P.flatMap((p, i) => { const q = P.slice(0, i).find((x) => x.motif === p.motif); return q && P.slice(0, i).filter((x) => x.motif === p.motif).length === 1 && Math.abs(to(q) - from(q) - to(p) + from(p)) < 1e-6 ? [{ name, same: sung(p) === sung(q) }] : []; });
  });
  assert.ok(pairs.length > 150);
  assert.ok(pairs.filter((p) => p.same).length <= 0.03 * pairs.length, pairs.filter((p) => p.same).map((p) => p.name).join());
});

test('the outer voices of the composed piece have no parallel octaves', () => {
  for (const { name, ex } of pieces) {
    const S = line(ex, 'S'), B = line(ex, 'B'), at = (L, t) => L.find((n) => n.from <= t + 1e-6 && n.to > t + 1e-6);
    for (const h of ex.harmonies.slice(1)) {
      const [s0, b0, s1, b1] = [at(S, from(h) - 1e-3), at(B, from(h) - 1e-3), at(S, from(h)), at(B, from(h))];
      if (s0 && b0 && s1 && b1 && b0.m !== b1.m && s0.m !== s1.m) assert.ok((s0.m - b0.m) % 12 || (s1.m - b1.m) % 12, `${name}, bar ${from(h) / barsOf(ex) + 1}`);
    }
  }
});

test('phrase slurs: in every piece, never over a rest, never two at once, and in the MusicXML', () => {
  for (const { name, ex } of pieces) {
    const slurs = phraseSlurs(ex), S = ex.notes.S, place = (id) => S.findIndex((n) => n.id === id);
    assert.ok(slurs.length >= ex.form.phrases.length / 2, `${name}: ${slurs.length} slurs`);
    slurs.forEach((s, i) => {
      const a = place(s.from), b = place(s.to);
      assert.ok(a >= 0 && b > a && S.slice(a, b + 1).every((n) => n.pitch), `${name}: over a rest`);
      assert.ok(from(S[b]) - from(S[a]) <= 4 * barsOf(ex) + barsOf(ex), `${name}: too long`);
      if (i) assert.ok(place(slurs[i - 1].to) < a, `${name}: two at once`);
    });
    if (SEEDS.indexOf(+name.split(' ')[1]) < 2) { const xml = toMusicXml(ex); for (const type of ['start', 'stop']) assert.equal(xml.match(new RegExp(`<slur number="1" type="${type}"`, 'g'))?.length, slurs.length, name); }
  }
  const galant = generate(combinationSettings('da_capo', { seed: 101 })).exercise;
  assert.ok(!toMusicXml(galant).includes('<slur'));
});

test('far keys are written in the simpler key, with the same sound', () => {
  let changed = 0;
  for (const { name, ex } of pieces) {
    const out = spelled(ex);
    for (const k of out.keys) assert.ok(fifths(k.key) >= -6 && fifths(k.key) <= 7, `${name}: ${k.key.tonic.step}${k.key.tonic.alter}`);
    if (out === ex) continue;
    changed++;
    for (const [v, list] of Object.entries(out.notes)) list.forEach((n, i) => { if (n.pitch) { assert.equal(midi(n.pitch), midi(ex.notes[v][i].pitch), name); assert.ok(Math.abs(n.pitch.alter) < 3); } });
    assert.ok(!/ C-flat/.test(out.blocks.map((b) => b.label).join()), name);
    for (const h of out.harmonies) assert.ok(members({ id: 'x', ...out.notes.B.find((n) => from(n) <= from(h) + 1e-6 && to(n) > from(h) + 1e-6) }).some((n) => samePc(n.pitch, degreePc(h.key, h.bass))), `${name}: bass of ${h.id}`);
  }
  assert.ok(changed > 3, `${changed}`);
  const sharp = spelled(generate(combinationSettings('rom_fantasia_plan', { seed: 203 })).exercise); // C sharp major inside A major, not D flat
  assert.ok(sharp.keys.every((k) => fifths(k.key) >= 0), sharp.keys.map((k) => `${k.key.tonic.step}${k.key.tonic.alter}`).join());
});
