// Printable durations, SPEC 10.3, and writing one voice as notes.
import { METRES } from '../shared/constants.js';
import { add, sub, cmp, mod, frac } from '../shared/fraction.js';
import { samePitch } from '../shared/pitch.js';

const PRINTABLE = [[6, 1], [4, 1], [3, 1], [2, 1], [3, 2], [1, 1], [3, 4], [1, 2], [1, 4], [1, 8]];
const isMultiple = (a, b) => mod(a, b)[0] === 0;

/** May a note of this length stand at this place of the bar? `at` = position in the bar. */
export function fits(metre, at, dur) {
  const M = METRES[metre], end = add(at, dur);
  if (cmp(end, M.bar) > 0) return false;
  if (metre === '6/8' || metre === '12/8' || metre === '3/8') {
    const beat = [3, 2], half = [3, 1];
    if (metre === '12/8' && at[0] !== 0 && cmp(at, half) < 0 && cmp(end, half) > 0) return false;
    const beatEnd = add(sub(at, mod(at, beat)), beat);
    return cmp(end, beatEnd) <= 0 || (isMultiple(dur, beat) && isMultiple(at, beat));
  }
  if (cmp(dur, [6, 1]) === 0) return false;
  if (M.frame === 'd' && at[0] !== 0 && cmp(at, [2, 1]) < 0 && cmp(end, [2, 1]) > 0) return false;
  // shorter values than a quarter stay inside their beat, dotted quarters start on the beat
  const inBeat = mod(at, [1, 1]);
  if (inBeat[0] !== 0 && cmp(add(inBeat, dur), [1, 1]) > 0) return false;
  return true;
}
/** Cuts a span into printable pieces [start, dur], longest first, never over a bar line. */
export function pieces(metre, start, dur) {
  const out = [], bar = METRES[metre].bar;
  let at = start, left = dur;
  while (left[0] > 0) {
    const inBar = mod(at, bar);
    const d = PRINTABLE.find((x) => cmp(x, left) <= 0 && fits(metre, inBar, x));
    if (!d) throw new Error(`no printable value at ${at} for ${left}`);
    out.push([at, frac(...d)]);
    at = add(at, d); left = sub(left, d);
  }
  return out;
}
/** segments: [{start, dur, pitch|null, harmony, role, join}] without gaps; join = tied to the one before. -> Note[] */
export function writeVoice(id, segments, metre) {
  const out = [];
  for (const s of segments) {
    const prev = out[out.length - 1];
    let first = Boolean(s.join && prev?.pitch && s.pitch && samePitch(prev.pitch, s.pitch));
    if (first && !s.with && !prev.with && s.role !== 'suspension' && prev.role !== 'suspension') {
      const total = add(prev.dur, s.dur), at = mod(prev.start, METRES[metre].bar);
      if (PRINTABLE.some((x) => cmp(x, total) === 0) && fits(metre, at, total)) { prev.dur = total; continue; }
    }
    for (const [start, dur] of pieces(metre, s.start, s.dur)) {
      const last = out[out.length - 1];
      const tied = first && s.pitch;
      if (tied) last.tieStart = true;
      out.push({ id: '', start, dur, pitch: s.pitch && { step: s.pitch.step, alter: s.pitch.alter, octave: s.pitch.octave },
        tieStart: false, tieStop: Boolean(tied), harmony: s.harmony, role: s.pitch ? s.role : 'rest', ...(s.with?.length ? { with: s.with } : {}), ...(s.frame && start === s.start ? { frame: true } : {}), ...(s.summit && start === s.start ? { summit: true } : {}) });
      first = Boolean(s.pitch);
    }
  }
  return out.map((n, i) => ({ ...n, id: `${id}${i + 1}` }));
}
