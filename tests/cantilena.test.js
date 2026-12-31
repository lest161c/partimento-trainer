// The romantic top line (SPEC-ROMANTIC-MELODY.md): a tune with a rhythm that returns, wide leaps that fall back, leaning notes that resolve, a breath, one high point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from './engine/verify.js';
import { generate, otherVoicings } from '../src/generate.js';
import { check } from '../src/check/index.js';
import { genresFor, genreSettings } from '../src/shared/genres.js';
import { METRES, TONICS } from '../src/shared/constants.js';
import { rangesFor } from '../src/shared/constants.js';
import { degreePc, dia, midi, pcKey } from '../src/shared/pitch.js';

const n = (f) => f[0] / f[1];
const pieces = genresFor('romantic').flatMap((g) => [1, 2].map((seed) => { const mode = g.mode ?? (seed % 2 ? 'major' : 'minor'); return { g, x: generate(genreSettings(g.id, { key: { tonic: TONICS[mode][(seed * 5) % 12], mode }, seed })).exercise }; }));
/** Attacks of the top voice with ties joined. */
const sung = (x) => x.notes.S.reduce((out, o) => { if (o.tieStop) out.at(-1).dur += n(o.dur); else out.push({ ...o, at: n(o.start), dur: n(o.dur) }); return out; }, []);
const mean = (f) => pieces.reduce((a, p) => a + f(p.x), 0) / pieces.length;
const steps = (x) => { const m = sung(x).filter((o) => o.pitch).map((o) => midi(o.pitch)); return m.slice(1).map((v, i) => v - m[i]); };

test('the line is a melody: range, wide leaps, few repeats, several note lengths, breaths', () => {
  const share = (f) => mean((x) => { const s = steps(x); return s.filter(f).length / s.length; });
  assert.ok(mean((x) => { const m = sung(x).filter((o) => o.pitch).map((o) => midi(o.pitch)); return Math.max(...m) - Math.min(...m); }) >= 16);
  assert.ok(share((d) => Math.abs(d) >= 8) >= 0.03, 'wide leaps'); assert.ok(share((d) => !d) <= 0.12, 'repeats');
  assert.ok(share((d) => Math.abs(d) > 2 && Math.abs(d) < 8) >= 0.18, 'thirds to fifths');
  assert.ok(mean((x) => new Set(sung(x).map((o) => o.dur)).size) >= 5.5, 'note lengths');
  for (const { g, x } of pieces) assert.ok(x.notes.S.some((o) => !o.pitch), `${g.id} never breathes`);
});
test('one note is the highest, once, in the second half, also where the beginning returns', () => {
  const tops = pieces.map(({ x }) => { const line = sung(x).filter((o) => o.pitch), hi = Math.max(...line.map((o) => midi(o.pitch))); return line.filter((o) => midi(o.pitch) === hi).map((o) => o.at / n(x.length)); });
  const mid = tops.reduce((a, t) => a + t[0], 0) / tops.length;
  assert.ok(mid >= 0.6 && mid <= 0.8, `on average at ${mid}`);
  assert.ok(tops.filter((t) => t.length === 1 && t[0] >= 0.5 && t[0] <= 0.85).length >= 0.9 * tops.length, JSON.stringify(tops.filter((t) => t.length > 1)));
});
test('the line leaves room to move the piece up by a tone', () => {
  const top = rangesFor('romantic').S[1], high = pieces.filter(({ x }) => sung(x).some((o) => o.pitch && o.role !== 'chord' && midi(o.pitch) > top - 2 || o.summit && midi(o.pitch) > top - 2));
  assert.deepEqual(high.map(({ g }) => g.id), []);
});
test('the marked high point is climbed to and left gently, a beat long and on a beat', () => {
  let marked = 0;
  for (const { g, x } of pieces) {
    const line = sung(x).filter((o) => o.pitch), i = line.findIndex((o) => o.summit), top = line[i], beat = n(METRES[x.metre].beat), up = i > 0 && dia(top.pitch) - dia(line[i - 1].pitch), down = i > 0 && dia(top.pitch) - dia(line[i + 1].pitch);
    if (i < 0) continue;
    marked++;
    assert.ok(line.every((o) => o === top || midi(o.pitch) < midi(top.pitch)), `${g.id} is not the highest`);
    assert.ok(up >= 1 && up <= 3 && down >= 1 && down <= 2, `${g.id}: up ${up}, down ${down}`);
    assert.ok(top.dur >= beat - 1e-9 && Math.abs(top.at / beat - Math.round(top.at / beat)) < 1e-9, `${g.id} length or place`);
  }
  assert.ok(marked >= 0.7 * pieces.length, `${marked} of ${pieces.length}`);
});
test('the variations of a berceuse grow, and the last one is calm', () => {
  for (const seed of [1, 2]) {
    const x = generate(genreSettings('berceuse', { key: { tonic: 'Db', mode: 'major' }, seed })).exercise, count = x.form.sections.map((q) => sung(x).filter((o) => o.pitch && o.at >= n(q.start) && o.at < n(q.end)).length);
    for (let i = 1; i < count.length - 1; i++) assert.ok(count[i] > 1.2 * count[i - 1], count.join());
    assert.ok(count.at(-1) < 0.7 * count.at(-2), count.join());
  }
});
test('ornaments bring notes from outside the scale', () => {
  const foreign = (x) => sung(x).filter((o) => { const h = x.harmonies.find((q) => q.id === o.harmony); return o.pitch && h && ['neighbour', 'passing'].includes(o.role) && !['1', '2', '3', '4', '5', '6', '7', '#6', '#7'].some((d) => pcKey(degreePc(h.key, d)) === pcKey(o.pitch)); }).length;
  assert.ok(mean(foreign) >= 1.5, `${mean(foreign)} in a piece`);
});
test('a phrase that returns unvaried has its rhythm and its notes again', () => {
  let all = 0, same = 0;
  for (const { x } of pieces.filter((p) => p.x.settings.form.returns === 'same')) for (const p of (x.form?.phrases ?? []).filter((q) => q.like !== null && x.form.id !== 'ground')) {
    const old = x.form.phrases[p.like], beat = 2 * n(METRES[x.metre].bar) * METRES[x.metre].barsPerFrame, head = (q) => sung(x).filter((o) => o.at >= n(q.start) && o.at < n(q.start) + beat - 1e-9).map((o) => (o.at - n(q.start)).toFixed(3)).join(' ');
    all++; if (head(p) === head(old)) same++;
  }
  assert.ok(all > 10 && same / all > 0.7, `${same} of ${all}`);
});
test('a piece that sings holds a note at least in every second bar, with one group of sixteenths in a bar', () => {
  let bars = 0, held = 0, pairs = 0, crowded = 0;
  for (const id of ['nocturne', 'song', 'romance']) for (const seed of [5, 21]) {
    const x = generate(genreSettings(id, { key: { tonic: 'F#', mode: seed === 21 ? 'minor' : 'major' }, seed })).exercise, M = METRES[x.metre], size = n(M.bar), beat = n(M.beat), line = sung(x).filter((o) => o.pitch);
    const richer = (t) => x.settings.form.returns === 'varied' && x.form.phrases.some((p) => p.like !== null && n(p.start) <= t && n(p.end) > t);
    let was = true;
    for (let t = 0; t < n(x.length); t += size) {
      const inside = line.filter((o) => o.at >= t && o.at < t + size), long = line.some((o) => o.dur >= 1.5 - 1e-9 && o.at < t + size && o.at + o.dur >= t + 1.5 && [0, size / 2].some((k) => Math.abs(Math.max(o.at, t) - t - k) < 1e-9));
      const short = Map.groupBy(inside.filter((o) => o.dur <= 0.25), (o) => Math.floor((o.at - t) / beat + 1e-9));
      bars++; if (long) held++; if (!long && !was && !richer(t)) pairs++; if ([...short.values()].filter((l) => l.length > 1).length > 1) crowded++;
      was = long;
    }
  }
  assert.ok(held >= 0.65 * bars && pairs <= 0.03 * bars && crowded <= 0.08 * bars, JSON.stringify({ bars, held, pairs, crowded }));
});
test('over a ground the high point belongs to the variation before the last', () => {
  let marked = 0;
  for (const seed of [5, 6, 7, 8]) {
    const x = generate(genreSettings('berceuse', { key: { tonic: 'E', mode: 'major' }, seed })).exercise, top = x.notes.S.find((o) => o.summit), p = x.form.phrases.at(-2);
    if (top) { marked++; assert.ok(n(top.start) >= n(p.start) && n(top.start) < n(p.end), `${seed}`); }
  }
  assert.ok(marked >= 3, `${marked}`);
});
test('a dance has several rhythms, and its second part A ends differently', () => {
  for (const id of ['waltz', 'mazurka']) for (const seed of [5, 8]) {
    const x = generate(genreSettings(id, { key: { tonic: 'Ab', mode: 'major' }, seed })).exercise, line = sung(x).filter((o) => o.pitch), text = (from, to, more = () => '') => line.filter((o) => o.at >= from && o.at < to).map((o) => (o.at - from) + more(o)).join(), count = new Map();
    for (let t = 0; t < n(x.length); t += 3) count.set(text(t, t + 3), (count.get(text(t, t + 3)) ?? 0) + 1);
    assert.ok(Math.max(...count.values()) <= 0.4 * x.bars && count.size >= 6, `${id} ${seed}: ${[...count]}`);
    const again = x.form.phrases.find((p) => p.like !== null), first = x.form.phrases[again.like], note = (o) => ` ${midi(o.pitch)}`;
    assert.notEqual(text(n(again.start), n(again.end), note), text(n(first.start), n(first.end), note), `${id} ${seed}`);
  }
});
test('leaning notes stand on the beat of their harmony and resolve by step into its frame note', () => {
  let count = 0;
  for (const { g, x } of pieces) {
    const line = sung(x);
    line.forEach((o, i) => {
      if (o.role !== 'appoggiatura') return;
      count++;
      const h = x.harmonies.find((q) => q.id === o.harmony), next = line[i + 1];
      assert.equal(Math.abs(dia(next.pitch) - dia(o.pitch)), 1, `${g.id} ${o.id}`); assert.ok(next.frame && next.role === 'chord', `${g.id} ${o.id}`);
      assert.ok([h.bass, ...h.tones].some((d) => pcKey(degreePc(h.key, d)) === pcKey(next.pitch)), `${g.id} ${o.id}`);
    });
  }
  assert.ok(count > pieces.length, `${count} in all`);
});
test('a varied return has more notes than the first time', () => {
  let more = 0, all = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const x = generate(genreSettings('nocturne', { key: { tonic: 'Eb', mode: 'major' }, seed })).exercise, p = x.form.phrases.findLast((q) => q.like !== null), inside = (q) => sung(x).filter((o) => o.pitch && o.at >= n(q.start) && o.at < n(q.end) - n(METRES[x.metre].bar)).length;
    let first = p; while (first.like !== null) first = x.form.phrases[first.like]; // the model of a return may be a varied one itself
    all++; if (inside(p) > inside(first)) more++;
  }
  assert.ok(more >= all - 1, `${more} of ${all}`);
});
test('the wish for a plain top voice is respected, and a quick waltz has no sixteenths', () => {
  const wish = (more) => generate({ ...genreSettings('song', { key: { tonic: 'G', mode: 'major' }, seed: 4 }), ...more }).exercise;
  for (const x of [wish({ upperDiminution: 'none' }), wish({ difficulty: 1 })]) assert.ok(sung(x).length <= x.harmonies.length + 2 && x.notes.S.every((o) => ['chord', 'suspension'].includes(o.role)));
  assert.ok(sung(wish({ upperDiminution: 'florid' })).length > sung(wish({ upperDiminution: 'light' })).length);
  for (const { x } of pieces.filter((p) => p.g.id === 'waltz')) assert.ok(x.notes.S.every((o) => n(o.dur) >= 0.5));
});
test('other voicings of a romantic piece sing as well', () => {
  const { x } = pieces.find((p) => p.g.id === 'song'), list = otherVoicings(x);
  assert.ok(list.length);
  for (const v of list) assert.ok(v.report.ok && v.exercise.notes.S.some((o) => ['passing', 'neighbour', 'appoggiatura'].includes(o.role)) && v.exercise.notes.S.some((o) => o.frame), v.label);
});
test('a chromatic note may lead to a tone that the harmony names, though the pattern leaves it open', () => {
  const x = structuredClone(pieces.find((p) => p.g.id === 'song').x), wrong = () => check(x).findings.some((f) => f.rule === 'accidentals' && f.notes?.includes(note.id));
  const i = x.notes.S.findIndex((o, k) => { const q = x.notes.S[k + 1]; return k && o.pitch && q?.pitch && o.harmony === q.harmony && ![o, q].some((r) => r.tieStart || r.tieStop) && n(o.dur) <= 0.5; }), note = x.notes.S[i], next = x.notes.S[i + 1], h = x.harmonies.find((q) => q.id === next.harmony);
  const steps = 'CDEFGAB', free = ['2', '3', '6'].find((d) => ![h.bass, ...h.tones].includes(d)), pc = degreePc(h.key, free);
  next.pitch = { ...pc, octave: 5 };
  const below = { step: steps[(steps.indexOf(pc.step) + 6) % 7], alter: 0, octave: pc.step === 'C' ? 4 : 5 };
  note.pitch = { ...below, alter: midi(next.pitch) - 1 - midi(below) };
  assert.ok(wrong(), 'the harmony does not name the goal');
  h.tones.push(free);
  assert.ok(!wrong(), 'now it does');
});
test('in another voicing, too, a chromatic note leads only to a tone that the harmony names', () => {
  const list = otherVoicings(generate(genreSettings('waltz', { key: { tonic: 'G', mode: 'minor' }, seed: 4 })).exercise);
  assert.ok(list.length);
  for (const v of list) assert.deepEqual(verify(v.exercise).filter((f) => f.rule === 'foreign_note'), [], v.label);
});
test('the checker allows the liberties of the melody to this language only, and only where they resolve', () => {
  const errors = (x) => check(x).findings.filter((f) => f.severity === 'error').map((f) => f.rule), scale = (h) => ['1', '2', '3', '4', '5', '6', '7', '#6', '#7', h.bass, ...h.tones].map((d) => pcKey(degreePc(h.key, d)));
  const found = pieces.map(({ x }) => ({ x, i: x.notes.S.findIndex((o, k) => { const h = x.harmonies.find((q) => q.id === o.harmony); return o.pitch && h && !x.notes.S[k + 1]?.tieStart && ['neighbour', 'passing'].includes(o.role) && !scale(h).includes(pcKey(o.pitch)) && check({ ...x, settings: { ...x.settings, language: 'baroque' } }).findings.some((f) => f.rule === 'accidentals' && f.notes.includes(o.id)); }) })).find((q) => q.i > 0);
  assert.ok(found, 'no chromatic note in any piece');
  assert.deepEqual(errors(found.x), []);
  const other = structuredClone(found.x); other.settings.language = 'baroque';
  assert.ok(errors(other).includes('accidentals'));
  const astray = structuredClone(found.x), S = astray.notes.S; S[found.i + 1].pitch = { ...S[found.i].pitch, octave: S[found.i].pitch.octave }; // it no longer moves on by a semitone
  assert.ok(errors(astray).includes('accidentals'));
  const wide = pieces.map(({ x }) => x).find((x) => { const c = structuredClone(x); c.settings.language = 'baroque'; return errors(c).includes('hand_span'); });
  assert.ok(wide, 'the melody never leaves the hand');
});
