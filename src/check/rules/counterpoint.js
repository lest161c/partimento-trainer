// Motion of the voices, single and in pairs: SPEC 7. Judges sounding notes only.
import { HAND_SPANS, METRES, rangesFor } from '../../shared/constants.js';
import { BLOCK_BY_ID } from '../../shared/catalogue.js';
import { add, cmp, mul } from '../../shared/fraction.js';
import { degreePc, dia, midi } from '../../shared/pitch.js';
import { endOf, idiomOf, isPc, isPitch, isSequence, isCadence, perfectKind } from '../context.js';

const pairsOf = (cx) => cx.voices.flatMap((a, i) => cx.voices.slice(i + 1).map((b) => [a, b]));
const fixedBlock = (b) => Boolean(b) && BLOCK_BY_ID[b.id]?.fixedGuide === true;
const outer = (a, b) => a === 'S' && b === 'B';

/** Compares two simultaneities. Returns {kind, contrary} or null. */
function forbidden(a0, b0, a1, b1, bassInvolved) {
  if (!a0 || !b0 || !a1 || !b1 || isPitch(a0, a1) || isPitch(b0, b1)) return null;
  if (isPc(a0, a1) && isPc(b0, b1)) return null; // both only change octave
  const p = perfectKind(a0, b0), q = perfectKind(a1, b1);
  if (q !== 'octave' && q !== 'fifth') return null;
  const contrary = Math.sign(midi(a1) - midi(a0)) !== Math.sign(midi(b1) - midi(b0));
  if (p === q) return { kind: q, contrary };
  if (p === 'diminished' && q === 'fifth' && bassInvolved && !contrary) return { kind: 'fifth', contrary, diminished: true };
  return null;
}

export function parallels(cx) {
  const say = (r, a, b, start, end, severity, notes) => cx.report(r.kind === 'octave' ? 'parallel_octaves' : 'parallel_fifths', severity,
    `${r.contrary ? 'Consecutive' : 'Parallel'} ${r.kind === 'octave' ? 'octaves' : r.diminished ? 'fifths (diminished to perfect)' : 'fifths'}`, start, end, [a, b], notes);
  const level = (r, a, b) => (r.contrary && !outer(a, b) ? 'warning' : 'error');
  for (const [a, b] of pairsOf(cx)) {
    for (let i = 1; i < cx.attacks.length; i++) { // between consecutive attacks
      const t = cx.attacks[i], na = cx.at(a, t), nb = cx.at(b, t);
      if (cx.isShift(t)) continue;
      if (cmp(na.start, t) !== 0 || cmp(nb.start, t) !== 0) continue;
      const pa = cx.before(a, t), pb = cx.before(b, t);
      const r = forbidden(pa?.pitch, pb?.pitch, na.pitch, nb.pitch, b === 'B');
      if (r) say(r, a, b, t, add(t, na.dur), level(r, a, b), [pa, pb, na, nb]);
    }
    for (let i = 1; i < cx.chords.length; i++) { // between the first notes of consecutive harmonies
      const h0 = cx.chords[i - 1].h, h1 = cx.chords[i].h;
      if (cx.isShift(h1.start) || idiomOf(cx.chords[i].block) === 'colour') continue; // behind the surface parallels are no fault there
      const [a0, b0, a1, b1] = [cx.at(a, h0.start), cx.at(b, h0.start), cx.at(a, h1.start), cx.at(b, h1.start)];
      const r = forbidden(a0?.pitch, b0?.pitch, a1?.pitch, b1?.pitch, b === 'B');
      if (r) say(r, a, b, h1.start, endOf(h1), cmp(h0.dur, METRES[cx.ex.metre].slot) <= 0 ? level(r, a, b) : 'warning', [a0, b0, a1, b1]);
    }
  }
}

export function hidden_perfect(cx) {
  if (!cx.voices.includes('S')) return;
  for (let i = 1; i < cx.attacks.length; i++) {
    const t = cx.attacks[i], s1 = cx.at('S', t), b1 = cx.at('B', t);
    if (cx.isShift(t)) continue;
    if (cmp(s1.start, t) !== 0 || cmp(b1.start, t) !== 0) continue;
    const s0 = cx.before('S', t), b0 = cx.before('B', t);
    if (!s0?.pitch || !b0?.pitch || !s1.pitch || !b1.pitch) continue;
    const ds = midi(s1.pitch) - midi(s0.pitch), db = midi(b1.pitch) - midi(b0.pitch), leap = Math.abs(dia(s1.pitch) - dia(s0.pitch));
    if (!ds || !db || Math.sign(ds) !== Math.sign(db) || leap < 2) continue;
    const q = perfectKind(s1.pitch, b1.pitch), p = perfectKind(s0.pitch, b0.pitch);
    if ((q !== 'octave' && q !== 'fifth') || p === q) continue;
    if (isPc(s0.pitch, s1.pitch) || isPc(b0.pitch, b1.pitch)) continue;
    const soft = leap === 2 || fixedBlock(cx.blockAt(t));
    cx.report('hidden_perfect', soft ? 'warning' : 'error', `Hidden ${q}s, the top voice leaps`, t, add(t, s1.dur), ['S', 'B'], [s0, b0, s1, b1]);
  }
}

export function voice_crossing(cx) {
  for (const t of cx.attacks) for (let k = 1; k < cx.voices.length; k++) {
    const a = cx.voices[k - 1], b = cx.voices[k], hi = cx.at(a, t), lo = cx.at(b, t);
    let up = hi;
    if (!hi?.pitch) up = b === 'B' ? cx.uppers.map((v) => cx.at(v, t)).filter((n) => n?.pitch).pop() : null; // resting inner voice
    if (!up?.pitch || !lo?.pitch) continue;
    const d = midi(up.pitch) - midi(lo.pitch);
    if (d < 0 || (b === 'B' && d === 0)) { cx.report('voice_crossing', 'error', 'Crossing', t, add(t, lo.dur), [a, b], [up, lo]); continue; }
    if (cmp(up.start, t) !== 0 && cmp(lo.start, t) !== 0) continue;
    const before = [cx.before(a, t), cx.before(b, t)];
    if (cmp(lo.start, t) === 0 && before[0]?.pitch && cmp(up.start, t) === 0 && midi(lo.pitch) > midi(before[0].pitch)) cx.report('voice_crossing', 'warning', 'Overlap, the lower voice passes the last note of the upper', t, add(t, lo.dur), [a, b], [before[0], lo]);
    else if (cmp(up.start, t) === 0 && before[1]?.pitch && cmp(lo.start, t) === 0 && midi(up.pitch) < midi(before[1].pitch)) cx.report('voice_crossing', 'warning', 'Overlap, the upper voice passes the last note of the lower', t, add(t, up.dur), [a, b], [before[1], up]);
  }
}

export function range(cx) {
  const RANGES = rangesFor(cx.ex.settings.language);
  for (const v of cx.voices) for (const n of cx.ex.notes[v]) {
    if (!n.pitch) continue;
    const m = midi(n.pitch), [lo, hi] = RANGES[v];
    if (m < lo || m > hi) cx.report('range', 'error', `Note too ${m < lo ? 'low' : 'high'}`, n.start, endOf(n), [v], [n]);
  }
}

export function hand_span(cx) {
  // a romantic melody may leave the hand's chord while the pedal holds it: up to two octaves over the lowest voice, a twelfth over the next (SPEC-ROMANTIC-MELODY.md)
  const alone = (t) => cx.ex.settings.language === 'romantic' && cx.uppers.every((v) => v === 'S' || !(cmp(cx.at(v, t)?.start ?? [-1, 1], t) === 0 && !cx.at(v, t).tieStop));
  const limit = HAND_SPANS[cx.ex.settings.texture.handSpan];
  for (const t of cx.attacks) {
    const hand = cx.uppers.map((v) => cx.at(v, t)).filter((n) => n?.pitch);
    const free = alone(t);
    if (hand.length > 1 && midi(hand[0].pitch) - midi(hand[hand.length - 1].pitch) > (free ? 24 : limit)) cx.report('hand_span', 'error', `The hand must reach more than a ${cx.ex.settings.texture.handSpan}`, t, add(t, hand[0].dur), [hand[0], hand[hand.length - 1]].map((n) => cx.uppers.find((v) => cx.at(v, t) === n)), hand);
    for (let k = 1; k < hand.length; k++) if (midi(hand[k - 1].pitch) - midi(hand[k].pitch) > (free && k === 1 ? 19 : 12)) cx.report('hand_span', 'error', 'Neighbouring voices more than an octave apart', t, add(t, hand[k].dur), [cx.uppers[k - 1], cx.uppers[k]], [hand[k - 1], hand[k]]);
    const bass = cx.at('B', t), tenor = cx.voices.includes('T') ? cx.at('T', t) : null;
    if (tenor?.pitch && bass?.pitch && midi(tenor.pitch) - midi(bass.pitch) > 28) cx.report('hand_span', 'error', 'Tenor and bass more than two octaves and a third apart', t, add(t, tenor.dur), ['T', 'B'], [tenor, bass]);
  }
}

/** Melodic steps of a voice; a repeated or tied pitch is no step. */
function steps(cx, v) {
  const out = [], list = cx.ex.notes[v];
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    if (a.pitch && b.pitch && !isPitch(a.pitch, b.pitch)) out.push({ a, b, n: Math.abs(dia(b.pitch) - dia(a.pitch)), s: Math.abs(midi(b.pitch) - midi(a.pitch)), dir: Math.sign(midi(b.pitch) - midi(a.pitch)), i });
  }
  return out;
}

export function augmented_second(cx) {
  for (const v of cx.voices) for (const x of steps(cx, v)) if (x.n === 1 && x.s === 3) cx.report('augmented_second', 'error', 'Augmented second', x.b.start, endOf(x.b), [v], [x.a, x.b]);
}

/** The romantic top voice may leap as a singer does (SPEC-ROMANTIC-MELODY.md): wide leaps that fall back by step, or that stay within one chord. */
const sings = (cx, v) => v === 'S' && cx.ex.settings.language === 'romantic';
const fallsBack = (y, x, most = 1) => Boolean(y) && y.a === x.b && y.dir === -x.dir && y.n <= most;
const chordal = (cx, x) => {
  const h = cx.ex.harmonies.find((q) => cmp(q.start, x.a.start) <= 0 && cmp(endOf(q), x.b.start) > 0);
  return Boolean(h) && [x.a, x.b].every((n) => [h.bass, ...h.tones].some((d) => isPc(degreePc(h.key, d), n.pitch)));
};
export function melodic_leap(cx) {
  for (const v of cx.voices) {
    const list = steps(cx, v), inner = v !== 'S' && v !== 'B';
    list.forEach((x, k) => {
      const say = (sev, text) => cx.report('melodic_leap', sev, text, x.b.start, endOf(x.b), [v], [x.a, x.b]);
      const block = cx.blockAt(x.b.start);
      if (x.n === 3 && x.s === 6) say((v === 'S' && fixedBlock(block)) || (v === 'B' && isSequence(block)) ? 'warning' : 'error', 'Augmented fourth');
      else if (x.n === 4 && x.s === 8) say('error', 'Augmented fifth');
      else if (x.n === 6 && !(sings(cx, v) && x.s === 10 && x.dir > 0 && fallsBack(list[k + 1], x))) say('error', 'Leap of a seventh');
      else if (x.n > 7) say('error', 'Leap beyond an octave');
      else if (inner && x.n > 5) say('error', 'Inner voice leaps more than a sixth');
      else if (x.n === 5 && v !== 'B' && !(sings(cx, v) && (x.dir < 0 ? fallsBack(list[k + 1], x, 2) || chordal(cx, x) : fallsBack(list[k + 1], x) || chordal(cx, x)))) say('warning', 'Leap of a sixth');
      const y = list[k + 1];
      if (!y || y.a !== x.b || y.dir !== x.dir) return;
      if (x.n >= 2 && y.n >= 2 && !(sings(cx, v) && chordal(cx, x) && chordal(cx, y)) && (x.n + y.n === 6 || x.n + y.n === 8)) cx.report('melodic_leap', 'warning', `Two leaps in one direction span a ${x.n + y.n === 6 ? 'seventh' : 'ninth'}`, y.b.start, endOf(y.b), [v], [x.a, x.b, y.b]);
      else if (v === 'B' && x.n >= 5) cx.report('melodic_leap', 'warning', 'A wide leap is not followed by motion the other way', y.b.start, endOf(y.b), [v], [x.a, x.b, y.b]);
    });
  }
}

export function similar_leaps(cx) {
  for (let i = 1; i < cx.chords.length; i++) {
    const t = cx.chords[i].h.start, moves = cx.voices.map((v) => ({ a: cx.at(v, cx.chords[i - 1].h.start), b: cx.at(v, t) }));
    if (moves.length < 3 || moves.some((m) => !m.a?.pitch || !m.b?.pitch)) continue;
    const d = moves.map((m) => dia(m.b.pitch) - dia(m.a.pitch));
    if (d.every((x) => x >= 2) || d.every((x) => x <= -2)) cx.report('similar_leaps', 'warning', 'All voices leap in the same direction', t, endOf(cx.chords[i].h), [], moves.map((m) => m.b));
  }
}

export function cross_relation(cx) {
  for (let i = 1; i < cx.chords.length; i++) {
    const h0 = cx.chords[i - 1].h, h1 = cx.chords[i].h;
    const clash = (p, q) => p?.pitch && q?.pitch && p.pitch.step === q.pitch.step && p.pitch.alter !== q.pitch.alter;
    for (const [a, b] of pairsOf(cx)) {
      const [a0, b0, a1, b1] = [cx.at(a, h0.start), cx.at(b, h0.start), cx.at(a, h1.start), cx.at(b, h1.start)];
      const pair = clash(a0, b1) && !clash(b0, b1) && !clash(a0, a1) ? [a0, b1] : clash(b0, a1) && !clash(a0, a1) && !clash(b0, b1) ? [b0, a1] : null;
      if (pair) cx.report('cross_relation', idiomOf(cx.chords[i - 1].block) || idiomOf(cx.chords[i].block) ? 'info' : 'warning', 'Cross relation', h1.start, endOf(h1), [a, b], pair);
    }
  }
}

export function unison(cx) {
  for (const c of cx.chords) for (let k = 1; k < c.upper.length; k++) {
    if (!isPitch(c.upper[k].p, c.upper[k - 1].p)) continue;
    const easy = cx.strengthAt(c.h.start) === 1 || c.N.has(6) || isCadence(c.block);
    cx.report('unison', easy ? 'info' : 'warning', 'Unison', c.h.start, endOf(c.h), [c.upper[k - 1].v, c.upper[k].v], [c.upper[k - 1].note, c.upper[k].note]);
  }
}

/** Ornaments must not take away what they decorate: the last step into 1 at a cadence stays a step, and a leading note is not left downwards. */
export function ornament(cx) {
  if (!cx.voices.includes('S')) return;
  for (const b of cx.ex.blocks) {
    if (!isCadence(b) || b.id === 'sch_prinner') continue;
    const H = cx.harmoniesOf(b), goal = H.at(-1), eve = H.at(-2);
    const last = goal && cx.at('S', goal.start), pen = goal && cx.before('S', goal.start), held = eve && cx.at('S', eve.start);
    if (!last?.pitch || !pen?.pitch || !held?.pitch || !isPc(last.pitch, b.key.tonic) || pen === held) continue; // no ornament here
    const step = (n) => Math.abs(dia(last.pitch) - dia(n.pitch)) <= 1;
    if (step(held) && !step(pen)) cx.report('ornament', 'error', 'An ornament turns the closing step into a leap', pen.start, endOf(last), ['S'], [pen, last]);
  }
}

/** Shape of the top voice in a longer piece. */
export function top_line(cx) {
  if (!cx.voices.includes('S') || cmp(cx.ex.length, mul(cx.frameBar, [12, 1])) < 0) return;
  const m = cx.ex.notes.S.filter((n) => n.pitch && !n.tieStop).map((n) => midi(n.pitch));
  const range = Math.max(...m) - Math.min(...m), repeats = m.filter((x, i) => i && x === m[i - 1]).length / Math.max(1, m.length - 1);
  if (range < 8) cx.report('top_line', 'warning', 'The top voice keeps within less than a sixth', [0, 1], cx.ex.length, ['S'], []);
  else if (repeats > 0.5) cx.report('top_line', 'info', 'More than half of the top notes repeat the one before', [0, 1], cx.ex.length, ['S'], []);
}
