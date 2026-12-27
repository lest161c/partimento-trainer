// Figurations and ornaments: whatever is chosen, the bars stay full, the harmony stays the same and the hands stay in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGURATIONS, figurate } from '../src/figuration/index.js';
import { generate } from '../src/generate.js';
import { buildPiece } from '../src/library/build.js';
import { check } from '../src/check/index.js';
import { METRES } from '../src/shared/constants.js';
import { add, cmp, eq, mod, toNumber } from '../src/shared/fraction.js';
import { midi, pcDegree } from '../src/shared/pitch.js';
import { chordOf, chordPcs, lineOfFifths, pcAt } from '../src/shared/chord.js';
import { toMusicXml, parseMusicXml } from '../src/xml/index.js';

const settings = (x) => generate({ bars: 8, seed: 5, ...x }).exercise;
const sources = [settings({}), settings({ metre: '3/4', key: { tonic: 'A', mode: 'minor' } }), settings({ metre: '6/8', style: 'siciliana' }), settings({ texture: { voices: 2 } }), settings({ language: 'romantic' }), settings({ language: 'impressionist' }), settings({ language: 'renaissance' }),
  ...['1-1', '1-16', '2-5', '4-20', 'handel-4', 'handel-17'].map((id) => buildPiece(id).exercise)];
const kinds = FIGURATIONS.filter((f) => f.id !== 'none');

function whole(ex, name) {
  for (const { id } of ex.voices) {
    let t = [0, 1];
    for (const n of ex.notes[id]) {
      assert.ok(eq(n.start, t), `${name} ${id}: gap at ${toNumber(t)}`); t = add(n.start, n.dur);
      assert.ok(cmp(add(mod(n.start, METRES[ex.metre].bar), n.dur), METRES[ex.metre].bar) <= 0, `${name}: note over the bar line`);
    }
    assert.ok(eq(t, ex.length), `${name} ${id}: length`);
  }
}
const harmonyAt = (ex, t) => ex.harmonies.findLast((h) => cmp(h.start, t) <= 0);

test('plain chords change nothing at all', () => { for (const ex of sources) assert.equal(figurate(ex, { kind: 'none' }), ex); });

test('every figuration keeps full bars, writes MusicXML and leaves the source alone', () => {
  for (const ex of sources) {
    const before = JSON.stringify(ex);
    for (const f of kinds) for (const pace of ['auto', 'slow', 'fast']) for (const model of [false, true]) {
      const out = figurate(ex, { kind: f.id, pace, model }), name = `${ex.title} ${f.id} ${pace}`;
      whole(out, name);
      assert.equal(out.harmonies, ex.harmonies);
      if (pace === 'auto') assert.ok(parseMusicXml(toMusicXml(out)), name);
    }
    assert.equal(JSON.stringify(ex), before);
  }
});
test('each figuration does something in a plain exercise', () => {
  const ex = buildPiece('1-1').exercise; // its top voice leaps as well
  for (const f of kinds) { const out = figurate(ex, { kind: f.id }); assert.notEqual(JSON.stringify(out.notes), JSON.stringify(ex.notes), f.id); }
});
test('broken chords hold only notes of the chord and stay under the melody', () => {
  for (const ex of sources) for (const f of kinds.filter((k) => k.group !== 'ornament')) {
    const out = figurate(ex, { kind: f.id, pace: 'fast' }), voice = f.group === 'right' ? 'S' : 'B', old = new Set(ex.notes[voice].map((n) => `${n.start}${n.dur}${JSON.stringify(n.pitch)}`));
    for (const n of out.notes[voice]) {
      if (!n.pitch || old.has(`${n.start}${n.dur}${JSON.stringify(n.pitch)}`) || !eq(n.dur, [1, 4])) continue;
      const h = harmonyAt(ex, n.start);
      const own = Object.values(ex.notes).some((l) => l.some((x) => x.pitch && cmp(x.start, h.start) <= 0 && cmp(add(x.start, x.dur), h.start) > 0 && midi(x.pitch) % 12 === midi(n.pitch) % 12));
      assert.ok(own || [h.bass, ...h.tones].includes(pcDegree(h.key, n.pitch)), `${ex.title} ${f.id} at ${toNumber(n.start)}: ${n.pitch.step}`);
      if (f.group === 'left' && f.id !== 'drum') { const s = out.notes.S.find((x) => cmp(x.start, n.start) <= 0 && cmp(add(x.start, x.dur), n.start) > 0); assert.ok(!s?.pitch || midi(s.pitch) > midi(n.pitch) || eq(n.start, h.start), `${ex.title} ${f.id}: above the melody`); }
    }
  }
});
test('a left-hand figure starts each harmony with its bass', () => {
  for (const ex of sources) { const out = figurate(ex, { kind: 'alberti' }); for (const h of ex.harmonies) {
    const a = ex.notes.B.find((n) => cmp(n.start, h.start) <= 0 && cmp(add(n.start, n.dur), h.start) > 0), b = out.notes.B.find((n) => cmp(n.start, h.start) <= 0 && cmp(add(n.start, n.dur), h.start) > 0);
    assert.deepEqual(b.pitch, a.pitch); } }
});
test('ornaments leave the other voices alone, and each main note is still there', () => {
  for (const ex of sources) for (const f of kinds.filter((k) => k.group === 'ornament')) {
    const out = figurate(ex, { kind: f.id }), own = f.voice ?? 'S';
    for (const v of ex.voices.map((x) => x.id).filter((x) => x !== own)) assert.deepEqual(out.notes[v], ex.notes[v]);
    for (const n of ex.notes[own]) if (n.pitch) assert.ok(out.notes[own].some((x) => x.pitch && midi(x.pitch) === midi(n.pitch) && cmp(add(x.start, x.dur), n.start) > 0 && cmp(x.start, add(n.start, n.dur)) < 0), `${ex.title} ${f.id}`);
  }
});
test('two model bars, then plain; ornaments at cadences only are fewer', () => {
  const ex = sources[0], bar = METRES[ex.metre].bar, out = figurate(ex, { kind: 'arp_up', model: true });
  const from = [bar[0] * 3, bar[1]], tail = (e) => e.notes.S.filter((n) => cmp(n.start, from) >= 0).map((n) => [n.start, n.dur, n.pitch]);
  assert.deepEqual(tail(out), tail(ex)); assert.equal(out.voices.length, ex.voices.length);
  const count = (where) => figurate(ex, { kind: 'trill', where }).notes.S.length;
  assert.ok(count('cadence') > ex.notes.S.length); assert.ok(count('cadence') < count('all'));
});
test('chords are named from their notes', () => {
  const pc = (s) => ({ step: s[0], alter: s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0 }), name = (text) => { const c = chordOf(text.split(' ').map(pc)); return pcName(c.root) + c.suffix; }, pcName = (p) => p.step + ({ 1: '#', '-1': 'b' }[p.alter] ?? '');
  for (const [notes, want] of [['C E G', 'C'], ['E G C', 'C'], ['G C E', 'C'], ['D F A', 'Dm'], ['B D F', 'B°'], ['F G B D', 'G7'], ['C E G B', 'Cmaj7'], ['C F G', 'Csus4'], ['F# A C Eb', 'F#°7'], ['F A C D', 'Dm7'], ['C E G#', 'C+'], ['B D F A', 'Bø7']]) assert.equal(name(notes), want, notes);
  for (let n = -14; n <= 14; n++) assert.equal(lineOfFifths(pcAt(n)), n);
  assert.equal(chordPcs(sources[0].harmonies[0]).length >= 3, true);
});

test('ornaments bring no new parallel fifths or octaves', () => {
  const count = (e) => check(e).findings.filter((f) => /parallel/.test(f.rule)).length;
  for (const ex of sources.slice(0, 3)) for (const f of kinds.filter((k) => k.group === 'ornament')) assert.ok(count(figurate(ex, { kind: f.id })) <= count(ex), `${ex.title} ${f.id}`);
});
