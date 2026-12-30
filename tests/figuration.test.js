// Figurations and ornaments: whatever is chosen, the bars stay full, the harmony stays the same and the hands stay in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGURATIONS, figurate } from '../src/figuration/index.js';
import { generate } from '../src/generate.js';
import { buildPiece } from '../src/library/build.js';
import { check } from '../src/check/index.js';
import { METRES } from '../src/shared/constants.js';
import { add, cmp, eq, mod, toNumber } from '../src/shared/fraction.js';
import { degreePc, midi, pcDegree } from '../src/shared/pitch.js';
import { chordOf, chordPcs, lineOfFifths, pcAt } from '../src/shared/chord.js';
import { createHash } from 'node:crypto';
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

// Romantic textures for the piano
const romantic = kinds.filter((f) => f.group === 'romantic'), sounding = (ex, v) => (ex.notes[v] ?? []).filter((n) => n.pitch), all = (n) => [n.pitch, ...(n.with ?? [])].map((p) => midi(p));
const scenes = [['4/4', 'G', 'major', 4], ['3/4', 'A', 'minor', 3], ['6/8', 'F', 'minor', 4], ['12/8', 'E', 'major', 2], ['2/2', 'Eb', 'major', 4], ['3/4', 'Db', 'major', 4]].map(([metre, tonic, mode, voices], i) => settings({ language: 'romantic', metre, key: { tonic, mode }, seed: 20 + i, texture: { voices } }));
test('romantic textures keep the melody, stay below it, hold the bass low and use only notes of the harmony', () => {
  for (const ex of scenes) for (const f of romantic) {
    const out = figurate(ex, { kind: f.id }), name = `${ex.title} ${ex.metre} ${f.id}`;
    whole(out, name); assert.ok(parseMusicXml(toMusicXml(out)), name);
    assert.deepEqual(out.notes.S.map((n) => [n.start, n.dur, n.pitch]), ex.notes.S.map((n) => [n.start, n.dur, n.pitch]), name);
    for (const v of ['A', 'T', 'B']) for (const n of sounding(out, v)) {
      const h = harmonyAt(ex, n.start), top = sounding(ex, 'S').filter((s) => cmp(s.start, add(n.start, n.dur)) < 0 && cmp(add(s.start, s.dur), n.start) > 0);
      for (const p of [n.pitch, ...(n.with ?? [])]) assert.ok([h.bass, ...h.tones].includes(pcDegree(h.key, p)), `${name} at ${toNumber(n.start)}: ${p.step}${p.alter}`);
      for (const s of top) assert.ok(Math.max(...all(n)) < midi(s.pitch), `${name} at ${toNumber(n.start)}: over the melody`);
      assert.ok(Math.min(...all(n)) >= 33, name);
      const a = all(n); assert.ok(Math.max(...a) - Math.min(...a) <= 14, `${name} at ${toNumber(n.start)}: a chord wider than the hand`);
    }
    // the lowest note at the start of every harmony is its bass
    for (const h of ex.harmonies.filter((x) => !x.held)) { const low = sounding(out, 'B').find((n) => eq(n.start, h.start)); assert.equal(pcDegree(h.key, low.pitch), h.bass, `${name}: bass of ${h.id}`); }
  }
});
test('wide textures reach over more than an octave and a half, close ones have a real leap from the bass', () => {
  const ex = scenes[0], leaps = (kind) => { const b = sounding(figurate(ex, { kind }), 'B').map((n) => midi(n.pitch)); return b.slice(1).filter((m, i) => Math.abs(m - b[i]) >= 8).length / b.length; };
  const wide = (kind) => ex.harmonies.some((h) => { const l = ['A', 'T', 'B'].flatMap((v) => sounding(figurate(ex, { kind }), v)).filter((n) => cmp(n.start, h.start) >= 0 && cmp(n.start, add(h.start, h.dur)) < 0).flatMap(all); return Math.max(...l) - Math.min(...l) >= 19; });
  for (const kind of ['nocturne', 'barcarolle', 'etude', 'octave_song']) assert.ok(wide(kind), kind);
  assert.ok(leaps('waltz_low') > 0.3); assert.ok(wide('waltz_low'));
});
test('a waltz has its bass on the strong beat and changes between root and fifth while the harmony lasts', () => {
  const chord = (id, bar, tones) => ({ id, start: [bar * 3, 1], dur: [3, 1], block: 0, key: { tonic: { step: 'C', alter: 0 }, mode: 'major' }, bass: '1', tones, held: bar > 0, figures: [] }), P = (step, octave) => ({ step, alter: 0, octave });
  const line = (v, p) => [0, 1, 2, 3].map((b) => ({ id: `${v}${b + 1}`, start: [b * 3, 1], dur: [3, 1], pitch: p, tieStart: false, tieStop: false, harmony: `h${b + 1}`, role: 'chord' }));
  const ex = { ...scenes[1], bars: 4, length: [12, 1], metre: '3/4', harmonies: [0, 1, 2, 3].map((b) => chord(`h${b + 1}`, b, ['3', '5'])), voices: [{ id: 'S', staff: 1 }, { id: 'B', staff: 2 }], notes: { S: line('S', P('E', 5)), B: line('B', P('C', 3)) } };
  const out = figurate(ex, { kind: 'waltz_low' }).notes.B, strong = out.filter((n) => mod(n.start, [3, 1])[0] === 0);
  assert.deepEqual(strong.map((n) => n.pitch.step), ['C', 'G', 'C', 'C']); assert.ok(strong.every((n) => !n.with));
  assert.ok(out.filter((n) => mod(n.start, [3, 1])[0] !== 0 && cmp(n.start, [10, 1]) < 0).every((n) => n.with?.length >= 1 && midi(n.pitch) >= 47));
  assert.ok(eq(out.at(-1).dur, [2, 1]), 'the last chord comes to rest');
  const drone = figurate(ex, { kind: 'mazurka_low' }).notes.B[0]; assert.deepEqual([drone.pitch.step, drone.with.map((p) => p.step)], ['C', ['G']]);
});
test('the melody in octaves and in thirds and sixths; the return is the climax', () => {
  const ex = scenes[4], octaves = figurate(ex, { kind: 'octave_song' }).notes.S, duet = sounding(figurate(ex, { kind: 'duet' }), 'S');
  assert.ok(octaves.filter((n) => n.pitch).every((n) => Math.abs(midi(n.with[0]) - midi(n.pitch)) === 12 && n.with[0].step === n.pitch.step));
  assert.ok(duet.filter((n) => n.with).length > duet.length / 2); assert.ok(duet.every((n) => !n.with || (midi(n.pitch) - midi(n.with[0]) >= 3 && midi(n.pitch) - midi(n.with[0]) <= 9)));
  const form = generate({ language: 'romantic', bars: 24, seed: 4, metre: '4/4', form: { id: 'ternary', returns: 'same' } }).exercise, out = figurate(form, { kind: 'scenes' }), back = form.form.sections.at(-1).start;
  whole(out, 'scenes'); assert.ok(sounding(out, 'S').every((n) => Boolean(n.with) === cmp(n.start, back) >= 0));
});
test('romantic textures sound the whole harmony, also a short one', () => {
  for (const f of romantic) {
    let asked = 0, whole = 0;
    for (const ex of scenes) { const out = figurate(ex, { kind: f.id }); for (const h of ex.harmonies.filter((x) => cmp(x.dur, [1, 1]) >= 0)) {
      const stop = add(h.start, h.dur), heard = new Set(out.voices.flatMap(({ id }) => sounding(out, id)).filter((n) => cmp(n.start, stop) < 0 && cmp(add(n.start, n.dur), h.start) > 0).flatMap((n) => all(n).map((m) => m % 12)));
      asked++; if ([h.bass, ...h.tones].every((d) => heard.has(midi({ ...degreePc(h.key, d), octave: 4 }) % 12))) whole++;
    } }
    assert.ok(whole / asked > 0.85, `${f.id}: ${whole} of ${asked}`);
  }
});
test('the figurations from before the romantic textures play the same notes as ever', () => {
  const hash = createHash('sha256');
  for (const id of ['1-1', '2-5', '4-20', 'handel-4']) { const ex = buildPiece(id).exercise; for (const f of kinds.filter((x) => x.group !== 'romantic')) hash.update(JSON.stringify(figurate(ex, { kind: f.id }).notes)); }
  assert.equal(hash.digest('hex').slice(0, 16), '22dae2346014d614');
});
