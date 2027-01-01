// Small tools shared by the figurations, the planner and the painter.
import { METRES } from '../shared/constants.js';
import { add, cmp, eq, mod, sub, toNumber } from '../shared/fraction.js';
import { midi, samePitch } from '../shared/pitch.js';
import { writeVoice } from '../realise/rhythm.js';

export const end = (n) => add(n.start, n.dur), later = (a, b) => (cmp(a, b) > 0 ? a : b), earlier = (a, b) => (cmp(a, b) < 0 ? a : b);
export const at = (list, t) => list.find((n) => cmp(n.start, t) <= 0 && cmp(end(n), t) > 0) ?? null;
export const compoundOf = (metre) => METRES[metre].beat[0] === 3 && METRES[metre].beat[1] === 2;
/** Written notes between two moments as segments for writeVoice. */
export function copy(list, from, to) {
  return list.filter((n) => cmp(n.start, to) < 0 && cmp(end(n), from) > 0).map((n) => {
    const s = later(n.start, from), e = earlier(end(n), to);
    return { start: s, dur: sub(e, s), pitch: n.pitch, harmony: n.harmony, role: n.role, join: cmp(n.start, from) < 0 || n.tieStop, ...(n.with ? { with: n.with } : {}), ...(n.frame && s === n.start ? { frame: true } : {}), ...(n.summit && s === n.start ? { summit: true } : {}) };
  });
}
/** Quarter notes in a second. */
export const speedOf = (ex) => (ex.tempo.bpm * toNumber(ex.tempo.beat)) / 60;
/** Place in the bar: 2 = first beat, 1 = middle of the bar in four or of a compound bar, 0 = any other beat, -1 = off the beat. */
export function weightOf(metre, t) {
  const M = METRES[metre], x = mod(t, M.bar), beat = compoundOf(metre) ? [3, 2] : [1, 1];
  if (x[0] === 0) return 2;
  if (mod(x, beat)[0] !== 0) return -1;
  return M.beats % 3 !== 0 && toNumber(x) * 2 === toNumber(M.bar) ? 1 : 0;
}

const same = (a, b) => (a && b ? samePitch(a, b) && (a.with ?? []).length === (b.with ?? []).length : !a && !b);
/** Is a voice played alike in both versions between two moments? */
export function alike(one, two, from, to) {
  const a = copy(one, from, to), b = copy(two, from, to);
  return a.length === b.length && a.every((n, i) => cmp(n.start, b[i].start) === 0 && cmp(n.dur, b[i].dur) === 0 && Boolean(n.join) === Boolean(b[i].join) && same(n.pitch, b[i].pitch) && (n.with ?? []).length === (b[i].with ?? []).length);
}
/** Puts the spans of `parts` ([{from, to, notes}], sorted, apart from each other) into a voice. Notes outside stay exactly as they were. */
export function splice(voice, list, parts, metre) {
  const out = [];
  let t = [0, 1];
  const cut = (source, a, b) => {
    const whole = [], flush = [];
    for (const n of source) {
      if (cmp(n.start, b) >= 0 || cmp(end(n), a) <= 0) continue;
      if (cmp(n.start, a) >= 0 && cmp(end(n), b) <= 0) whole.push({ ...n });
      else flush.push(...writeVoice(voice, copy([n], a, b), metre).map((x, k, all) => ({ ...x, tieStop: k ? x.tieStop : cmp(n.start, a) < 0 || n.tieStop, tieStart: k < all.length - 1 ? x.tieStart : cmp(end(n), b) > 0 || n.tieStart })));
    }
    out.push(...[...whole, ...flush].sort((x, y) => cmp(x.start, y.start)));
  };
  for (const p of parts) { cut(list, t, p.from); cut(p.notes, p.from, p.to); t = p.to; }
  const last = list.at(-1);
  if (last) cut(list, t, end(last));
  const keys = (n) => (n.with ?? []).map(midi).sort().join();
  out.forEach((n, i) => { // a tie needs the same keys on both sides
    const next = out[i + 1], tied = Boolean(next && n.pitch && next.pitch && samePitch(n.pitch, next.pitch) && keys(n) === keys(next) && (n.tieStart || next.tieStop) && next.tieStop);
    n.tieStart = tied; if (next) next.tieStop = tied;
  });
  if (out[0]) out[0].tieStop = false;
  return out.map((n, i) => ({ ...n, id: `${voice}${i + 1}` }));
}
/** Neighbouring stretches of time as one. */
export function joined(list) {
  const out = [];
  for (const x of list) { const last = out.at(-1); if (last && eq(last.to, x.from)) last.to = x.to; else out.push({ ...x }); }
  return out;
}
/** The attacks of a melody, tied notes joined. */
export const attacks = (list) => list.reduce((out, n) => { if (n.pitch) { if (n.tieStop && out.length) out.at(-1).end = end(n); else out.push({ m: midi(n.pitch), start: n.start, end: end(n) }); } return out; }, []);
/** A melody that was planned with one high point: that of a romantic combination. Closes, returns and ornaments leave it alone. */
export const crested = (ex) => ex.settings?.language === 'romantic' && Boolean(ex.settings.idea) && !ex.piece;
