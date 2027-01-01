// Figurations and ornaments: whatever is chosen, the bars stay full, the harmony stays the same and the hands stay in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGURATIONS, FIGURATION_BY_ID, MANNERS, figurate, mannerChoice } from '../src/figuration/index.js';
import { generate } from '../src/generate.js';
import { buildPiece } from '../src/library/build.js';
import { MELODY_IDS, buildMelody, versionsOf } from '../src/library/melody.js';
import { check } from '../src/check/index.js';
import { METRES } from '../src/shared/constants.js';
import { add, cmp, eq, mod, toNumber } from '../src/shared/fraction.js';
import { degreePc, midi, pcDegree } from '../src/shared/pitch.js';
import { loudReturn } from '../src/shared/returns.js';
import { chordOf, chordPcs, lineOfFifths, pcAt } from '../src/shared/chord.js';
import { genreSettings } from '../src/shared/genres.js';
import { attacks as attacksOf, sounding as ringing } from '../src/ui/timeline.js';
import { toMidi } from '../src/ui/midi.js';
import { createHash } from 'node:crypto';
import { toMusicXml, parseMusicXml } from '../src/xml/index.js';

const settings = (x) => generate({ bars: 8, seed: 5, ...x }).exercise;
const sources = [settings({}), settings({ metre: '3/4', key: { tonic: 'A', mode: 'minor' } }), settings({ metre: '6/8', style: 'siciliana' }), settings({ texture: { voices: 2 } }), settings({ language: 'romantic' }), settings({ language: 'impressionist' }), settings({ language: 'renaissance' }),
  ...['1-1', '1-16', '2-5', '4-20', 'handel-4', 'handel-17'].map((id) => buildPiece(id).exercise)];
const kinds = FIGURATIONS.filter((f) => f.id !== 'none');
const mixes = [{ patterns: ['alberti', 'trill', 'appoggiatura', 'mordent'], amount: 'some' }, { patterns: ['r_sarabande', 'arp_wave', 'turn', 'passing', 'passing_bass'], amount: 'all' }, { patterns: ['prelude', 'octaves', 'trill', 'mixed'], amount: 'all' },
  { patterns: ['broken', 'division', 'slide'], amount: 'few' }, { patterns: ['lh_wide', 'r_beats', 'trill'], amount: 'cadence' }, { patterns: kinds.map((f) => f.id), amount: 'all' }];
const mixesFor = (ex) => [...mixes, ...MANNERS.filter((m) => m.language === ex.settings.language).map((m) => mannerChoice(m.id))];
const nameOf = (c) => `${c.manner ?? 'own'} ${c.patterns.join()} ${c.amount}`, ornamental = (id) => FIGURATION_BY_ID[id].group === 'ornament';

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
test('several patterns at once: full bars, MusicXML, the same harmony, the source untouched', () => {
  for (const ex of sources) {
    const before = JSON.stringify(ex);
    for (const c of mixesFor(ex)) for (const model of [false, true]) {
      const out = figurate(ex, { ...c, model }, []), name = `${ex.title} ${nameOf(c)}`; // [] = the painter alone; closes: closes.test.js
      whole(out, name); assert.equal(out.harmonies, ex.harmonies);
      for (const v of out.voices) out.notes[v.id].forEach((n, i, l) => { // ties join equal notes
        const next = l[i + 1];
        assert.equal(n.tieStart, Boolean(next?.tieStop), name); if (n.tieStart) assert.equal(midi(n.pitch), midi(next.pitch), name);
      });
      if (!model) assert.ok(parseMusicXml(toMusicXml(out)), name);
    }
    assert.equal(JSON.stringify(ex), before);
  }
});
test('several patterns at once: the main notes stay, the bass stands at every change of harmony, ornaments bring no parallels', () => {
  const count = (e) => check(e).findings.filter((f) => /parallel/.test(f.rule)).length;
  for (const ex of sources) for (const c of mixesFor(ex)) {
    const out = figurate(ex, c, []), name = `${ex.title} ${nameOf(c)}`, hands = c.patterns.filter((id) => !ornamental(id)), right = out.figuration.spans.filter((s) => s.voices.includes('S') && !ornamental(s.pattern));
    for (const n of ex.notes.S) if (n.pitch && !right.some((s) => cmp(s.from, add(n.start, n.dur)) < 0 && cmp(n.start, s.to) < 0)) assert.ok(out.notes.S.some((x) => x.pitch && midi(x.pitch) === midi(n.pitch) && cmp(add(x.start, x.dur), n.start) > 0 && cmp(x.start, add(n.start, n.dur)) < 0), name);
    for (const h of ex.harmonies) { const a = ex.notes.B.find((n) => cmp(n.start, h.start) <= 0 && cmp(add(n.start, n.dur), h.start) > 0), b = out.notes.B.find((n) => cmp(n.start, h.start) <= 0 && cmp(add(n.start, n.dur), h.start) > 0); const f = FIGURATION_BY_ID[out.figuration.spans.find((s) => s.voices.includes('B') && !ornamental(s.pattern) && cmp(s.from, h.start) <= 0 && cmp(s.to, h.start) > 0)?.pattern]; if (f?.figure === 'dance' || f?.id === 'scenes') continue; if (eq(a.start, h.start)) assert.deepEqual(f?.group === 'romantic' ? { ...b.pitch, octave: a.pitch.octave } : b.pitch, a.pitch, `${name} ${h.id}`); } // a texture for the piano may take the bass an octave lower; a waltz has it on the first beat only (textures-romantic.test.js)
    if (!hands.length) assert.ok(count(out) <= count(ex), name);
  }
});
test('each figuration does something in a plain exercise', () => {
  const ex = buildPiece('1-1').exercise; // its top voice leaps as well
  const changes = (e, f) => JSON.stringify(figurate(e, { kind: f.id }).notes) !== JSON.stringify(e.notes);
  // A figure that is bound to one interval (a run into a wide leap) needs a piece that has it.
  for (const f of kinds) assert.ok(changes(ex, f) || (f.shapes?.every((s) => s.next) && sources.some((e) => changes(e, f))), f.id);
});
test('broken chords hold only notes of the chord and stay under the melody', () => {
  for (const ex of sources) for (const f of kinds.filter((k) => !['ornament', 'suite'].includes(k.group))) { // the dances of the suite have passing notes: textures-suite.test.js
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
  const trills = figurate(ex, { kind: 'trill', where: 'cadence' }).figuration.spans; assert.ok(trills.length && trills.every((s) => s.pattern === 'trill'));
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

test('melodies that begin before their first chord take every manner: full bars, no chord moved', () => {
  const upbeats = MELODY_IDS.map((id) => buildMelody(id, versionsOf(id).at(-1).grade).exercise).filter((ex) => cmp(ex.harmonies[0].start, [0, 1]) > 0), chords = (ex) => ex.harmonies.map((h) => [h.start, h.dur, h.bass]);
  assert.ok(upbeats.length > 5);
  for (const ex of upbeats) for (const m of MANNERS) for (const amount of ['some', 'all']) {
    const out = figurate(ex, { ...mannerChoice(m.id), amount });
    assert.deepEqual(chords(out), chords(ex), `${ex.piece?.id} ${m.id}`);
    for (const v of out.voices) assert.deepEqual(out.notes[v.id].reduce((a, n) => add(a, n.dur), [0, 1]), ex.notes[v.id].reduce((a, n) => add(a, n.dur), [0, 1]), `${ex.piece?.id} ${m.id} ${v.id}`);
  }
});
const romantic = kinds.filter((f) => f.group === 'romantic' && f.id !== 'scenes'), all = (n) => [n.pitch, ...(n.with ?? [])].map((p) => midi(p));
const scenes = [['4/4', 'G', 'major', 4], ['3/4', 'A', 'minor', 3], ['6/8', 'F', 'minor', 4], ['12/8', 'E', 'major', 2], ['2/2', 'Eb', 'major', 4], ['3/4', 'Db', 'major', 4]].map(([metre, tonic, mode, voices], i) => settings({ language: 'romantic', metre, key: { tonic, mode }, seed: 20 + i, texture: { voices } }));
test('a leading note or a seventh in the bass is not doubled in the accompaniment', () => {
  const pieces = [...scenes, generate(genreSettings('funeral_march', { seed: 31, key: { tonic: 'D', mode: 'minor' } })).exercise, generate(genreSettings('waltz', { seed: 5, key: { tonic: 'Ab', mode: 'major' } })).exercise];
  const wrong = {}; let seen = 0;
  for (const ex of pieces) for (const h of ex.harmonies) {
    const [low, ...rest] = chordPcs(h).map((pc) => midi({ ...pc, octave: 4 }) % 12), above = rest.map((m) => (m - low + 12) % 12), has = (...l) => l.every((x) => above.includes(x)) && above.length === l.length;
    const leading = has(3, 6) || has(3, 6, 8) || has(3, 6, 9), seventh = has(2, 6, 9); // V6 and vii, V6/5, vii7; V4/2. A diminished seventh over the tonic may double its bass
    if (!(seventh || (leading && (has(3, 6, 8) || h.bass.startsWith('#') || (low - midi({ ...degreePc(h.key, '1'), octave: 4 }) + 120) % 12 === 11)))) continue;
    seen++;
    for (const f of romantic) {
      const out = figurate(ex, { kind: f.id }), stop = add(h.start, h.dur), notes = ['A', 'T', 'B'].flatMap((v) => (out.notes[v] ?? []).filter((n) => n.pitch && cmp(n.start, h.start) >= 0 && cmp(n.start, stop) < 0)), own = new Set(notes.flatMap(all).filter((m) => m % 12 === low));
      if (own.size > 1) (wrong[f.id] ??= []).push(`${ex.title} ${toNumber(h.start)}: ${[...own]}`);
    }
  }
  assert.ok(seen > 5, `${seen} such basses`); assert.deepEqual(wrong, {});
});
