// Accompaniments: broken chords of either hand and dance rhythms. Each renderer returns all voices of the piece; the painter (index.js) takes
// from them only the spans it needs. SPEC-PRACTICE.md, section 1.
import { HAND_SPANS, METRES, RANGES } from '../shared/constants.js';
import { add, cmp, div, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { degreePc, midi } from '../shared/pitch.js';
import { writeVoice } from '../realise/rhythm.js';
import { at, compoundOf, copy, end, speedOf } from './parts.js';
import { piano } from './piano.js';
import { SPARE } from './piano-figures.js';
import { suite } from './suite.js';

/** Length of one note of a broken chord: about four notes to a chord, but not more than about eight in a second. */
function unitOf(ex, pace) {
  if (pace !== 'auto') return pace === 'slow' ? frac(1, 2) : frac(1, 4);
  const lengths = ex.harmonies.map((h) => toNumber(h.dur)).sort((a, b) => a - b), middle = lengths[lengths.length >> 1];
  return middle >= (compoundOf(ex.metre) ? 3 : 2) || speedOf(ex) * 4 > 8 ? frac(1, 2) : frac(1, 4);
}

/** The voices between top and bass strike again in the rhythm of a dance. Suspensions stay tied. With two voices the upper one takes part. */
function rhythm(ex, f, c, until) {
  const { notes, metre } = ex, M = METRES[metre], compound = compoundOf(metre), period = compound ? frac(3, 2) : M.bar, moments = (compound ? f.c : M.beats % 3 === 0 ? f.t : f.d).map((x) => frac(x * 4, 4));
  const inner = ex.voices.map((v) => v.id).filter((v) => v !== 'B' && v !== 'S'), out = { ...notes };
  for (const v of inner.length ? inner : ['S']) {
    const line = [];
    for (const n of notes[v]) {
      const stop = end(n), whole = { start: n.start, dur: n.dur, pitch: n.pitch, harmony: n.harmony, role: n.role, join: Boolean(n.tieStop) };
      if (!n.pitch || n.role === 'suspension' || n.role === 'solo' || cmp(n.start, until) >= 0) { line.push(whole); continue; }
      const cuts = [], first = sub(n.start, mod(n.start, period));
      for (let t = first; cmp(t, stop) < 0; t = add(t, period)) for (const m of moments) { const at = add(t, m); if (cmp(at, n.start) > 0 && cmp(at, stop) < 0) cuts.push(at); }
      const from = [n.start, ...cuts], silent = f.rest && inner.length && !n.tieStop && cuts.length && cmp(n.start, first) === 0;
      from.forEach((start, k) => line.push({ ...whole, start, dur: sub(from[k + 1] ?? stop, start), ...(k ? { join: false } : silent ? { pitch: null, role: 'rest' } : {}) }));
    }
    out[v] = writeVoice(v, line, metre);
  }
  return out;
}

/** A chord of one hand, broken. The pattern begins again with each harmony. */
function broken(ex, f, c, until) {
  const { notes, metre, harmonies } = ex, unit = unitOf(ex, c.pace), compound = compoundOf(metre), uppers = ex.voices.map((v) => v.id).filter((v) => v !== 'B');
  const right = f.group === 'right', pattern = [...(compound && toNumber(unit) === 0.5 ? half(f.six) : compound ? f.six : f.four)];
  const out = Object.fromEntries(ex.voices.map((v) => [v.id, []]));
  let t = [0, 1];
  const plain = (a, b) => { if (cmp(b, a) > 0) for (const v of Object.keys(out)) out[v].push(...copy(notes[v], a, b)); };
  // A romantic melody moves within a harmony and may begin with an appoggiatura: its note of the chord is marked (SPEC-ROMANTIC-MELODY.md).
  const song = ex.settings?.language === 'romantic', framed = (v, h, stop) => (song && v === 'S' && notes.S.find((x) => x.frame && cmp(x.start, h.start) >= 0 && cmp(x.start, stop) < 0)) || at(notes[v], h.start);
  harmonies.forEach((h, i) => {
    const stop = end(h), last = i === harmonies.length - 1;
    plain(t, h.start); t = stop;
    const n = toNumber(div(h.dur, unit)), top = framed('S', h, stop)?.pitch, bass = at(notes.B, h.start);
    if (cmp(h.start, until) >= 0 || !Number.isInteger(n) || n < 2 || !top || !bass?.pitch) return plain(h.start, stop);
    const moving = notes.B.some((x) => cmp(x.start, h.start) > 0 && cmp(x.start, stop) < 0 && !x.tieStop);
    let tones, count = n;
    if (right) {
      tones = [...new Map(uppers.map((v) => framed(v, h, stop)?.pitch).filter(Boolean).map((p) => [midi(p), p])).values()].sort((a, b) => midi(a) - midi(b));
      tones = fill(tones, h, bass.pitch);
      if (tones.length < 2) return plain(h.start, stop);
      if (last) count = Math.min(n - 1, tones.length - 1); // the last chord is broken once and stays on its top note
    } else {
      if (moving) return plain(h.start, stop); // the bass is busy already
      const room = Math.min(midi(ex.under?.[h.id] ?? top), ...(song ? notes.S.filter((x) => x.pitch && cmp(x.start, stop) < 0 && cmp(end(x), h.start) > 0).map((x) => midi(x.pitch)) : [])) - (f.chords ? 0 : 1); // stay below the melody
      if (f.chords) tones = f.id === 'drum' ? [bass.pitch] : midi(bass.pitch) + 12 < room ? [bass.pitch, { ...bass.pitch, octave: bass.pitch.octave + 1 }] : midi(bass.pitch) - 12 >= 28 ? [bass.pitch, { ...bass.pitch, octave: bass.pitch.octave - 1 }] : [bass.pitch];
      else tones = above(h, bass.pitch, room, f.wide);
      if (tones.length < 2 && f.id !== 'drum') return plain(h.start, stop);
      if (last) { count = Math.floor(n / 2); if (count < pattern.length / 2) return plain(h.start, stop); }
    }
    const line = [];
    for (let k = 0; k < count; k++) {
      const start = add(h.start, mul(unit, frac(k))), p = last && right ? tones[k] : pick(tones, pattern[k % pattern.length], right);
      line.push({ start, dur: unit, pitch: p, harmony: h.id, role: p ? 'chord' : 'rest', join: false });
    }
    const from = add(h.start, mul(unit, frac(count)));
    if (count < n) line.push({ start: from, dur: sub(stop, from), pitch: right ? tones.at(-1) : bass.pitch, harmony: h.id, role: 'chord', join: false });
    if (right) {
      out.S.push(...line); out.B.push(...copy(notes.B, h.start, stop));
      for (const v of uppers.slice(1)) out[v].push({ start: h.start, dur: h.dur, pitch: null, harmony: h.id, role: 'rest', join: false });
    } else {
      out.B.push(...line);
      uppers.forEach((v, k) => out[v].push(...(k && !f.chords ? [{ start: h.start, dur: h.dur, pitch: null, harmony: h.id, role: 'rest', join: false }] : copy(notes[v], h.start, stop))));
    }
    return undefined;
  });
  plain(t, ex.length);
  return Object.fromEntries(Object.entries(out).map(([v, list]) => [v, writeVoice(v, list, metre)]));
}
/** In eighths a beat in three has room for the first half of the pattern of six. */
const half = (six) => (six[0] === '.' ? '.01' : six.slice(0, 3));
const pick = (tones, sign, right) => {
  if (sign === '.') return null;
  if (sign === '8') return tones[1] ?? tones[0];
  const k = Number(sign);
  if (k < tones.length) return tones[k];
  const up = { ...tones[k % tones.length], octave: tones[k % tones.length].octave + 1 };
  return right && k === tones.length && midi(up) <= RANGES.S[1] ? up : tones[Math.max(0, tones.length - 1 - (k - tones.length + 1))];
};
const chordNotes = (h) => [h.bass, ...h.tones].map((d) => degreePc(h.key, d));
/** Two upper voices or fewer: the chord is completed below the top. */
function fill(tones, h, bass) {
  if (tones.length >= 3 || !tones.length) return tones;
  const top = tones.at(-1), have = new Set(tones.map((p) => midi(p) % 12)), more = [];
  for (const pc of chordNotes(h)) {
    if (have.has((midi({ ...pc, octave: 4 })) % 12)) continue;
    let p = { ...pc, octave: top.octave + 1 };
    while (midi(p) >= midi(top)) p = { ...p, octave: p.octave - 1 };
    if (midi(p) > midi(bass) && midi(top) - midi(p) <= 12) more.push(p);
  }
  return [...tones, ...more.sort((a, b) => midi(b) - midi(a)).slice(0, 3 - tones.length)].sort((a, b) => midi(a) - midi(b));
}
/** Three notes for the left hand: the bass, and two notes of the chord above it but below `room`. */
function above(h, bass, room, wide) {
  const next = (pc, over) => { let p = { ...pc, octave: bass.octave - 1 }; while (midi(p) <= over) p = { ...p, octave: p.octave + 1 }; return p; };
  const list = chordNotes(h).slice(1).map((pc) => next(pc, midi(bass))).sort((a, b) => midi(a) - midi(b));
  let two = list.length > 2 ? [list[0], list.at(-1)] : list;
  if (wide && list.length > 1) { // open position: the lower of the two goes up an octave
    const [low, high] = two, up = { ...low, octave: low.octave + 1 };
    if (midi(up) < room && midi(up) - midi(bass) <= HAND_SPANS.tenth + 1) two = [high, up];
  }
  return [bass, ...two.filter((p) => midi(p) < room)];
}

/** Textures for the piano (piano.js). They lay out all lower voices anew. An exercise with fewer voices gets what it can carry: without an alto the figure goes to
 *  the left hand, without a tenor the alto takes both parts. `low`: voices that belong on the lower staff; `pedal`: stretches {start, end} that count on the pedal; `below`: those with the melody in the left hand. */
function romantic(ex, f, c, until) {
  const has = (v) => ex.voices.some((x) => x.id === v), figure = f.figure !== 'scenes' && !has('A') && BETWEEN.includes(f.figure) ? 'wave' : !has('A') ? SPARE[f.figure] ?? f.figure : f.figure, { notes, lower, pedal, below } = piano(ex, { ...f, figure }, c, until), out = { ...notes };
  if (has('A') && !has('T') && notes.T.some((n) => n.pitch)) out.A = writeVoice('A', ex.harmonies.flatMap((h) => copy(notes[notes.T.some((n) => n.pitch && cmp(n.start, end(h)) < 0 && cmp(end(n), h.start) > 0) ? 'T' : 'A'], h.start, end(h))), ex.metre);
  return Object.defineProperties(out, { low: { value: lower ? ['T'] : [] }, pedal: { value: pedal === true ? [{ start: [0, 1], end: until }] : pedal || [] }, below: { value: below ?? [] } });
}
const BETWEEN = ['inner', 'after', 'sweep'];

const RENDER = { right: broken, left: broken, rhythm, romantic, suite };
export const isAccompaniment = (f) => Object.hasOwn(RENDER, f.group);
/** The whole piece played with one accompaniment: the notes of every voice. A new group needs a renderer here and nothing else. */
export const accompany = (ex, f, choice, until) => RENDER[f.group](ex, f, choice, until);
