// Figurations and ornaments to drill: a layer over a finished exercise. The harmony, the bass line and the upper voices of the
// exercise stay the source; only the way they are played changes. SPEC-PRACTICE.md.
import { HAND_SPANS, METRES, RANGES, rangesFor } from '../shared/constants.js';
import { add, cmp, div, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, samePitch } from '../shared/pitch.js';
import { rng as makeRng } from '../shared/random.js';
import { scaleNote } from '../realise/diminish.js';
import { writeVoice } from '../realise/rhythm.js';
import { at, compoundOf, copy, end, speedOf } from './parts.js';
import { piano } from './piano.js';

// Numbers count the notes of the chord from below, 0 = lowest; '.' = rest. `four` for beats in two, `six` for beats in three.
// `left` patterns: 0 is the bass itself, 8 the bass an octave higher.
export const FIGURATIONS = [
  { id: 'none', group: 'plain', label: 'Plain chords', hint: 'As composed.' },
  { id: 'arp_up', group: 'right', label: 'Arpeggio, rising', four: '0123', six: '012012', hint: 'The chord of the right hand, broken upwards.' },
  { id: 'arp_down', group: 'right', label: 'Arpeggio, falling', four: '3210', six: '210210', hint: 'The chord of the right hand, broken downwards.' },
  { id: 'arp_wave', group: 'right', label: 'Arpeggio, up and down', four: '0121', six: '012321', hint: 'Up to the top note and back.' },
  { id: 'broken', group: 'right', label: 'Broken chord', four: '0212', six: '021212', hint: 'Low, high, middle, high in the right hand.' },
  { id: 'pedal_top', group: 'right', label: 'Top note repeated', four: '2120', six: '212020', hint: 'The top voice sounds between the notes of the others.' },
  { id: 'prelude', group: 'right', label: 'Prelude', four: '..012012', six: '.01201', hint: 'The bass alone first, then the chord upwards.' },
  { id: 'alberti', group: 'left', label: 'Alberti bass', four: '0212', six: '021212', hint: 'Low, high, middle, high in the left hand; the right hand keeps the melody.' },
  { id: 'lh_wave', group: 'left', label: 'Rocking arpeggio', four: '0121', six: '012321', hint: 'The chord above the bass, up and back.' },
  { id: 'lh_wide', group: 'left', label: 'Wide arpeggio', wide: true, four: '0121', six: '012121', hint: 'Bass, fifth or sixth, tenth: an open position for the left hand.' },
  { id: 'octaves', group: 'left', label: 'Broken octaves', chords: true, four: '08', six: '080808', hint: 'Each bass note alternates with its octave (murky bass).' },
  { id: 'drum', group: 'left', label: 'Drum bass', chords: true, four: '0', six: '0', hint: 'Each bass note is repeated.' },
  // Dance rhythms: the inner voices strike the chord again. Moments in quarters of the bar in three (t) and in four (d), or of each group of three eighths (c).
  { id: 'r_waltz', group: 'rhythm', label: 'Waltz', four: '.11', rest: true, t: [1, 2], d: [1, 2, 3], c: [0.5, 1], hint: 'The bass alone on the first beat, the chord on the others.' },
  { id: 'r_mazurka', group: 'rhythm', label: 'Mazurka', four: '1.11', t: [0, 0.75, 1, 2], d: [0, 0.75, 1, 2, 3], c: [0, 0.75, 1], hint: 'A dotted first beat that pushes towards the second and third.' },
  { id: 'r_sarabande', group: 'rhythm', label: 'Sarabande', four: '11..', t: [0, 1], d: [0, 1, 3], c: [0, 0.5], hint: 'The chord again on the second beat, which is held.' },
  { id: 'r_polonaise', group: 'rhythm', label: 'Polonaise', four: '1111', t: [0, 0.5, 0.75, 1, 1.5, 2, 2.5], d: [0, 0.5, 0.75, 1, 2, 2.5, 3], c: [0, 0.5, 1], hint: 'Eighth and two sixteenths, then eighths.' },
  { id: 'r_pavane', group: 'rhythm', label: 'Pavane', four: '1.11', t: [0, 2], d: [0, 2, 3], c: [0, 1], hint: 'Long, short, short, like the drum of the procession.' },
  { id: 'r_siciliana', group: 'rhythm', label: 'Siciliana', four: '1.11', t: [0, 0.75, 1, 1.75, 2], d: [0, 0.75, 1, 2, 2.75, 3], c: [0, 0.75, 1], hint: 'The dotted figure of the siciliana.' },
  { id: 'r_gigue', group: 'rhythm', label: 'Gigue', four: '1.1', t: [0, 0.5, 1, 1.5, 2, 2.5], d: [0, 1, 1.5, 2, 3, 3.5], c: [0, 1], hint: 'Long and short in every group of three.' },
  { id: 'r_beats', group: 'rhythm', label: 'Even steps', four: '1111', t: [0, 1, 2], d: [0, 1, 2, 3], c: [0], hint: 'The chord again on every beat.' },
  // Romantic textures (piano.js). `figure` = how the accompaniment is made; `chords`: always in eighths; `speed` = most notes in a second; `double` = partner of the melody. `contour` is the picture in the menu.
  { id: 'nocturne', group: 'romantic', figure: 'wave', label: 'Nocturne arpeggio', contour: [0, 2, 4, 5, 4, 2], hint: 'A low bass, then the chord in open position over two octaves and back. Hold it with the pedal.' },
  { id: 'inner_arpeggio', group: 'romantic', figure: 'inner', label: 'Song without words', contour: [[0, 6], 3, 4, 5, 4, 3], hint: 'Melody above, bass below, and a flowing broken chord between the hands.' },
  { id: 'soft_chords', group: 'romantic', figure: 'repeated', chords: true, label: 'Repeated soft chords', contour: [[0, 2, 4], [0, 2, 4], [0, 2, 4], [0, 2, 4]], hint: 'Full chords in even eighths in the left hand, below a long line.' },
  { id: 'waltz_low', group: 'romantic', figure: 'dance', chords: true, label: 'Low bass and chords', contour: [0, [4, 5, 6], [4, 5, 6]], hint: 'A real bass note on the strong beat, close chords an octave higher on the others; root and fifth take turns.' },
  { id: 'mazurka_low', group: 'romantic', figure: 'dance', chords: true, label: 'Mazurka with open fifths', contour: [[0, 2], [4, 5, 6], [4, 5, 6]], hint: 'Fifths like a bagpipe on the first beat; in every other bar the chord on the second beat is held.' },
  { id: 'march', group: 'romantic', figure: 'dance', chords: true, toll: true, label: 'Tolling bass', contour: [[0, 3], [5, 6, 7], [0, 2], [5, 6, 7]], hint: 'Octaves and fifths low in the bass, like bells of a funeral march, and heavy chords between.' },
  { id: 'barcarolle', group: 'romantic', figure: 'rocking', chords: true, label: 'Barcarolle', contour: [0, 2, [4, 5], 2, [4, 5], 2], hint: 'Bass, fifth and two higher notes, rocking like a boat.' },
  { id: 'after_beat', group: 'romantic', figure: 'after', chords: true, label: 'Chords after the beat', contour: [[0, 6], [3, 4], [0, 6], [3, 4]], hint: 'Bass and melody on the beat, the chord always just after it.' },
  { id: 'etude', group: 'romantic', figure: 'sweep', speed: 9, label: 'Etude arpeggio', contour: [0, 1, 2, 3, 4, 5, 6], hint: 'A broken chord through both hands, from the bass up to the melody.' },
  { id: 'octave_song', group: 'romantic', figure: 'wave', double: 'octave', label: 'Melody in octaves', contour: [[0, 5, 7], 2, 3, 4], hint: 'The melody doubled in octaves over a wide arpeggio, for a climax or a return.' },
  { id: 'duet', group: 'romantic', figure: 'wave', double: 'sixth', label: 'Duet in thirds and sixths', contour: [[0, 4, 6], 2, [4, 6], 2], hint: 'A second voice sings with the melody, a third or a sixth below.' },
  { id: 'scenes', group: 'romantic', figure: 'scenes', label: 'Changing with the form', contour: [0, 2, 4, [1, 3], [1, 3], [5, 7], [6, 8]], hint: 'Every part has its own texture, chosen for the kind of piece; the first one returns, sometimes with the melody in octaves.' },
  { id: 'appoggiatura', group: 'ornament', label: 'Appoggiatura from above', hint: 'The upper neighbour takes half of the note, two thirds of a dotted one.' },
  { id: 'appoggiatura_low', group: 'ornament', label: 'Appoggiatura from below', hint: 'The lower neighbour takes half of the note, two thirds of a dotted one.' },
  { id: 'mordent', group: 'ornament', label: 'Mordent', hint: 'Note, lower neighbour, note.' },
  { id: 'upper_mordent', group: 'ornament', label: 'Upper mordent', hint: 'Note, upper neighbour, note.' },
  { id: 'turn', group: 'ornament', label: 'Turn', hint: 'Upper neighbour, note, lower neighbour, note.' },
  { id: 'trill', group: 'ornament', label: 'Trill', hint: 'From the upper neighbour, with an afterturn where there is time.' },
  { id: 'slide', group: 'ornament', label: 'Slide', hint: 'Two steps up into the note.' },
  { id: 'passing', group: 'ornament', label: 'Passing notes', hint: 'Fills the leaps of the top voice: a third with one note, wider leaps with more.' },
  { id: 'passing_bass', group: 'ornament', voice: 'B', label: 'Passing notes in the bass', hint: 'Fills the leaps of the bass in the same way.' },
  { id: 'neighbour', group: 'ornament', label: 'Neighbour notes', hint: 'A step away and back before the next note.' },
  { id: 'division', group: 'ornament', label: 'Division in fours', hint: 'Four quick notes from each note to the next.' },
  { id: 'mixed', group: 'ornament', label: 'Mixed ornaments', hint: 'A different ornament each time.' },
];
export const FIGURATION_BY_ID = Object.fromEntries(FIGURATIONS.map((f) => [f.id, f]));
export const FIGURATION_GROUPS = [['plain', 'Plain'], ['right', 'Right hand'], ['left', 'Left hand'], ['rhythm', 'Dance rhythms'], ['romantic', 'Romantic piano'], ['ornament', 'Ornaments']];
export const FIGURATION_DEFAULT = { kind: 'none', pace: 'auto', where: 'all', model: false };

const MODEL_BARS = 2;
/** Length of one note of a broken chord: about four notes to a chord, but not more than about eight in a second. */
function unitOf(ex, pace) {
  if (pace !== 'auto') return pace === 'slow' ? frac(1, 2) : frac(1, 4);
  const lengths = ex.harmonies.map((h) => toNumber(h.dur)).sort((a, b) => a - b), middle = lengths[lengths.length >> 1];
  return middle >= (compoundOf(ex.metre) ? 3 : 2) || speedOf(ex) * 4 > 8 ? frac(1, 2) : frac(1, 4);
}

/** @param {object} exercise @param {{kind: string, pace?: 'auto'|'slow'|'fast', where?: 'all'|'some'|'cadence', model?: boolean}} [choice] @returns {object} the same object for plain chords */
export function figurate(exercise, choice = {}) {
  const c = { ...FIGURATION_DEFAULT, ...choice }, f = FIGURATION_BY_ID[c.kind];
  if (!f || f.id === 'none') return exercise;
  if (exercise.plain) return figurate(exercise.plain, choice); // a figuration replaces the texture of a setting
  const until = c.model ? mul(METRES[exercise.metre].bar, frac(MODEL_BARS)) : exercise.length;
  if (f.group === 'romantic') {
    const { voices, notes, ...more } = piano(exercise, f, c, until), used = voices.filter((v) => v.id === 'B' || notes[v.id].some((n) => n.pitch));
    return { ...exercise, voices: used, notes: Object.fromEntries(used.map((v) => [v.id, notes[v.id]])), balance: more.balance, figuration: { kind: f.id, label: f.label, pedal: more.pedal } };
  }
  const notes = f.group === 'ornament' ? ornament(exercise, f, c, until) : f.group === 'rhythm' ? rhythm(exercise, f, until) : broken(exercise, f, c, until);
  const voices = exercise.voices.filter((v) => v.id === 'B' || notes[v.id].some((n) => n.pitch));
  return { ...exercise, voices, notes: Object.fromEntries(voices.map((v) => [v.id, notes[v.id]])), figuration: { kind: f.id, label: f.label } };
}

/** The voices between top and bass strike again in the rhythm of a dance. Suspensions stay tied. With two voices the upper one takes part. */
function rhythm(ex, f, until) {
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
      const room = Math.min(midi(top), ...(song ? notes.S.filter((x) => x.pitch && cmp(x.start, stop) < 0 && cmp(end(x), h.start) > 0).map((x) => midi(x.pitch)) : [])) - (f.chords ? 0 : 1); // stay below the melody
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

// Ornaments. `start`: before the main note, which keeps the rest of the time; `tail`: at the end of the note, into the next one.
const DIVISIONS = { 0: ['1 0 -1'], 1: ['-2 -1 0', '-1 0 -1', '1 0 -1'], '-1': ['2 1 0', '1 0 1', '-1 0 1'], 2: ['1 0 1', '-1 0 1'], '-2': ['-1 0 -1', '1 0 -1'], 3: ['1 2 1', '-1 0 2'], '-3': ['-1 -2 -1', '1 0 -2'], 4: ['1 2 3'], '-4': ['-1 -2 -3'], 5: ['1 2 3'], '-5': ['-1 -2 -3'] };
const times = (n, x) => Array.from({ length: n }, () => x);
function shapes(kind, dur, toNext, quick) {
  const d = toNumber(dur), u = quick;
  if (kind === 'appoggiatura' || kind === 'appoggiatura_low') {
    const step = kind === 'appoggiatura' ? '1' : '-1', share = d === 1.5 || d === 3 ? div(mul(dur, frac(2)), frac(3)) : div(dur, frac(2));
    return [{ start: step, lens: [d > 4 ? frac(2) : share] }];
  }
  if (kind === 'mordent' || kind === 'upper_mordent') return [{ start: kind === 'mordent' ? '0 -1' : '0 1', lens: [u, u] }];
  if (kind === 'turn') return [{ start: '1 0 -1', lens: times(3, u) }];
  if (kind === 'slide') return [{ start: '-2 -1', lens: [u, u] }];
  if (kind === 'trill') {
    const n = Math.floor(Math.min(d, 2) / toNumber(u) / 2) * 2, list = Array.from({ length: n }, (_, i) => (i % 2 ? '0' : '1')), rest = d - n * toNumber(u);
    const turned = n >= 6 && !rest ? [...list.slice(0, -2), '-1', '0'] : list;
    return [turned, list].map((l) => ({ start: rest ? l.slice(0, -1).join(' ') : l.join(' '), lens: times(rest ? n - 1 : n, u), whole: !rest }));
  }
  const q = frac(1, 4), dir = Math.sign(toNext), size = Math.abs(toNext);
  if (kind === 'passing') return size < 2 || size > 5 ? [] : [{ tail: Array.from({ length: size - 1 }, (_, i) => dir * (i + 1)).join(' '), lens: size === 2 ? [frac(1, 2)] : times(size - 1, size === 5 && d < 1.5 ? frac(1, 8) : q) }];
  if (kind === 'neighbour') return (dir > 0 ? ['-1 0', '1 0'] : ['1 0', '-1 0']).map((tail) => ({ tail, lens: [q, q] }));
  if (kind === 'division') return (DIVISIONS[toNext] ?? []).map((tail) => ({ tail, lens: times(3, q) }));
  return [];
}
function ornament(ex, f, c, until) {
  const { notes, harmonies, metre } = ex, V = f.voice ?? 'S', S = notes[V], r = makeRng(ex.settings.seed ?? 0, 'ornaments', f.id), others = ex.voices.map((v) => v.id).filter((v) => v !== V);
  const quick = c.pace === 'slow' ? frac(1, 4) : c.pace === 'fast' ? frac(1, 8) : speedOf(ex) * 8 > 10 ? frac(1, 4) : frac(1, 8);
  const all = FIGURATIONS.filter((x) => x.group === 'ornament' && x.id !== 'mixed' && !x.voice).map((x) => x.id);
  const closes = new Set(), cadential = (t) => closes.has(harmonies.findLast((h) => cmp(h.start, t) <= 0)?.id);
  for (const b of ex.blocks) if (/^cad_/.test(b.id) || b === ex.blocks.at(-1)) {
    const inside = harmonies.filter((h) => cmp(h.start, b.start) >= 0 && cmp(h.start, b.end) < 0);
    for (const h of inside.slice(-3, b === ex.blocks.at(-1) || !b.id ? -1 : undefined)) if (h.bass === '5') closes.add(h.id);
  }
  const out = [], pitchAt = (v, t) => at(notes[v], t)?.pitch;
  let turn = 0;
  S.forEach((n, i) => {
    const next = S[i + 1], h = harmonies.findLast((x) => cmp(x.start, n.start) <= 0), stop = end(n);
    const same = { start: n.start, dur: n.dur, pitch: n.pitch, harmony: n.harmony, role: n.role, join: n.tieStop };
    const draw = r.next(), wanted = c.where === 'cadence' ? cadential(n.start) : c.where === 'some' ? draw < 0.5 : true;
    const fit = n.pitch && next?.pitch && h && cmp(n.dur, [1, 1]) >= 0 && cmp(n.start, until) < 0 && n.role !== 'suspension' && next.role !== 'suspension' && n.role !== 'solo';
    if (!wanted || !fit) return out.push(same);
    const kinds = f.id === 'mixed' ? all.map((_, k) => all[(turn + k * 3) % all.length]) : [f.id];
    for (const kind of kinds) for (const shape of shapes(kind === 'passing_bass' ? 'passing' : kind, n.dur, dia(next.pitch) - dia(n.pitch), quick)) {
      if (shape.start ? n.tieStop : n.tieStart) continue;
      const made = build(n, next, shape, h, stop);
      if (made) { turn++; return out.push(...made); }
    }
    return out.push(same);
  });
  return { ...notes, [V]: writeVoice(V, out, metre) };

  function build(n, next, shape, first, stop) {
    const steps = (shape.start ?? shape.tail).split(' ').map(Number), total = shape.lens.reduce((a, b) => add(a, b), [0, 1]), rest = sub(n.dur, total);
    if (rest[0] < 0 || (!shape.whole && rest[0] === 0)) return null;
    const line = [];
    let t = n.start;
    if (shape.tail) { line.push({ start: t, dur: rest, step: 0 }); t = add(t, rest); }
    steps.forEach((step, k) => { line.push({ start: t, dur: shape.lens[k], step }); t = add(t, shape.lens[k]); });
    if (shape.start && !shape.whole) line.push({ start: t, dur: rest, step: 0 });
    line.forEach((x, k) => {
      const h = harmonies.findLast((y) => cmp(y.start, x.start) <= 0) ?? first, after = line[k + 1]?.step ?? dia(next.pitch) - dia(n.pitch);
      x.pitch = scaleNote(n.pitch, x.step, h, after > x.step); x.harmony = h.id;
      const tone = [...h.tones, h.bass].includes(pcDegree(h.key, x.pitch));
      const before = line[k - 1]?.step;
      x.role = x.step === 0 ? n.role : tone ? 'chord' : before === after ? 'neighbour' : 'passing'; x.join = k === 0 && n.tieStop;
    });
    const pitches = [...line.map((x) => x.pitch), next.pitch], ok = line.every((x, k) => {
      const m = midi(x.pitch), to = pitches[k + 1], d = Math.abs(dia(to) - dia(x.pitch)), s = Math.abs(midi(to) - m);
      const odd = (d === 1 && s > 2) || (d === 3 && s === 6) || (d === 0 && s > 0) || d === 6 || d > 7; // augmented steps, tritones, false octaves
      const plainStep = k === line.length - 1 && x.step === 0; // the step of the exercise itself
      if ((odd && !plainStep) || m > rangesFor(ex.settings.language).S[1] + 2 || (x.step && Math.abs(x.step) > 1 && shape.tail && jump(line, k, dia(next.pitch) - dia(n.pitch)) && x.role !== 'chord')) return false;
      return others.every((v) => { const p = pitchAt(v, x.start); return !p || (V === 'B' ? midi(p) > m : v === 'B' || midi(p) < m) || (x.step === 0 && midi(p) === m); });
    });
    if (!ok || !clear(line, n, next, stop)) return null;
    return line.map(({ step, ...x }) => x);
  }
  /** Reached or left by leap. */
  function jump(line, k, toNext) { return Math.abs(line[k].step - (line[k - 1]?.step ?? 0)) > 1 || Math.abs((line[k + 1]?.step ?? toNext) - line[k].step) > 1; }
  /** No new parallel fifths or octaves into the ornament or out of it. */
  function clear(line, n, next, stop) {
    const i = S.indexOf(n), before = S[i - 1], tail = line.at(-1), onBeat = before && at(out, before.start)?.pitch; // what stands there after the ornaments so far
    return others.every((v) => {
      const now = pitchAt(v, n.start), then = pitchAt(v, stop), ago = before && notes[v].findLast((x) => cmp(x.start, n.start) < 0)?.pitch, first = before && pitchAt(v, before.start), end1 = notes[v].findLast((x) => cmp(x.start, stop) < 0)?.pitch;
      const into = before?.pitch && !samePitch(line[0].pitch, n.pitch) && parallel(before.pitch, ago, line[0].pitch, now);
      const outOf = !samePitch(tail.pitch, n.pitch) && parallel(tail.pitch, end1, next.pitch, then);
      const between = before?.pitch && !samePitch(line[0].pitch, n.pitch) && (parallel(onBeat, ago, line[0].pitch, now) || parallel(onBeat, first, line[0].pitch, now));
      const onward = !samePitch(line[0].pitch, n.pitch) && parallel(line[0].pitch, now, next.pitch, then);
      const inside = line.some((x, k) => k && parallel(line[k - 1].pitch, notes[v].findLast((y) => cmp(y.start, x.start) < 0)?.pitch, x.pitch, pitchAt(v, x.start)));
      return !into && !between && !onward && !outOf && !inside;
    });
  }
}
const perfect = (a, b) => { const s = (midi(a) - midi(b) + 1200) % 12, d = (dia(a) - dia(b) + 700) % 7; return (s === 0 && d === 0) || (s === 7 && d === 4) ? s + 1 : s === 6 && d === 4 ? 7 : 0; };
const parallel = (a, b, c, d) => Boolean(a && b && c && d && !samePitch(a, c) && !samePitch(b, d) && [1, 8].includes(perfect(c, d)) && (perfect(a, b) === perfect(c, d) || (perfect(a, b) === 7 && perfect(c, d) === 8))); // a diminished fifth must not open into a perfect one either
