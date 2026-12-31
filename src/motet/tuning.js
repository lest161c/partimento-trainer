// Pitches as whole numbers, so that the search stays quick. code = 3 * diatonic number + 1 + alteration against the signature; 0 is a rest.
import { STEPS, midi, signatureAlter } from '../shared/pitch.js';
import { churchSignature, CHURCH_MODES } from '../shared/motet.js';
import { parseDegree } from '../shared/pitch.js';

export const SIZE = 160;
export const dOf = (p) => (p / 3) | 0;
export const natural = (d) => 3 * d + 1;
export const mod7 = (n) => ((n % 7) + 7) % 7;
/** Relation of two pitches: 0 third or sixth, 1 perfect fifth, 2 unison or octave, 3 fourth or tritone (a dissonance only against the lowest voice), 4 second or seventh, 5 never. */
function relation(p, q, M) {
  let dd = dOf(p) - dOf(q), mm = M[p] - M[q]; if (dd < 0 || (dd === 0 && mm < 0)) { dd = -dd; mm = -mm; }
  const i = dd % 7, c = mm - 12 * ((dd - i) / 7);
  return [[2], [undefined, 4, 4], [undefined, undefined, undefined, 0, 0], [undefined, undefined, undefined, undefined, undefined, 3, 3], [, , , , , , 3, 1], [, , , , , , , , 0, 0], [, , , , , , , , , , 4, 4]][i][c] ?? 5;
}
const cache = new Map();
export function tuning(name, final) {
  const id = `${name}|${final.step}${final.alter}`; if (cache.has(id)) return cache.get(id);
  const sig = churchSignature(name, final), M = new Int16Array(SIZE), REL = new Uint8Array(SIZE * SIZE);
  const pitch = (p) => { const d = dOf(p), step = STEPS[d % 7]; return { step, alter: signatureAlter(sig, step) + (p % 3) - 1, octave: Math.floor(d / 7) }; };
  for (let p = 3; p < SIZE; p++) M[p] = midi(pitch(p));
  for (let p = 3; p < SIZE; p++) for (let q = 3; q < SIZE; q++) REL[p * SIZE + q] = relation(p, q, M);
  const f0 = STEPS.indexOf(final.step), step = (i) => M[natural(28 + f0 + i + 1)] - M[natural(28 + f0 + i)]; // semitones from degree i to the next, i = 0 is the final
  // the one note of the scale that is lowered to avoid a tritone: B without signature. Its fourth below is an augmented one.
  let fa = 0; for (let i = 0; i < 7; i++) if (M[natural(28 + i)] - M[natural(25 + i)] === 6) fa = i;
  const t = { name, final, sig, M, REL, pitch, f0, fa, step, degreeAt: (i) => mod7(f0 + i), rel: (p, q) => REL[p * SIZE + q],
    /** The seven letters as tokens: '1' to '7' name letters here, whatever their alteration. */
    index: (token) => parseDegree(token).degree - 1, cadences: CHURCH_MODES[name].cadences };
  if (cache.size > 40) cache.clear(); cache.set(id, t); return t;
}
/** Is the melodic step from p to q singable? */
export function singable(p, q, T) {
  const dd = dOf(q) - dOf(p), a = Math.abs(dd), s = Math.abs(T.M[q] - T.M[p]);
  switch (a) { case 0: return s === 0; case 1: return s === 1 || s === 2; case 2: return s === 3 || s === 4; case 3: return s === 5; case 4: return s === 7; case 5: return dd > 0 && s === 8; case 7: return s === 12; default: return false; }
}
/** Three notes in a row: no tritone framed by a leap, no second leap onward unless both make a fifth or an octave, a wide leap turns back. */
export function smooth(o, p, q, T) {
  const x = dOf(p) - dOf(o), y = dOf(q) - dOf(p); if (Math.abs(T.M[q] - T.M[o]) === 6 && Math.abs(y) > 1) return false;
  if (x * y <= 0 || Math.abs(y) < 2 || Math.abs(x) < 2) return true;
  return Math.abs(x) < 4 && [4, 7].includes(Math.abs(x + y));
}
/** No tritone between the turning points of a line (a run in one direction, or the three notes around a leap). */
export function tritoneFree(list, T) {
  let from = 0; const d = list.map(dOf);
  for (let i = 1; i < list.length; i++) {
    if (i === list.length - 1 || Math.sign(d[i + 1] - d[i]) !== Math.sign(d[i] - d[i - 1])) { if (Math.abs(T.M[list[i]] - T.M[list[from]]) === 6 && i - from <= 3) return false; from = i; }
  }
  return true;
}
/** Two fixed lines [{s, e, p}] in ticks of an eighth: do they go together? `lower(t)`: may a deeper voice carry a fourth?
 *  `close(t)`: is this an arrival, where the bass may leap into the octave while the other voice steps? */
export function together(a, b, T, lower, close = null) {
  if (!a.length || !b.length) return true;
  let i = 0, j = 0, t = Math.max(a[0].s, b[0].s); const end = Math.min(a[a.length - 1].e, b[b.length - 1].e);
  const at = (l, k, u) => { while (k > 0 && l[k].s > u) k--; return l[k].s <= u && l[k].e > u ? k : -1; };
  for (let next; t < end; t = next) {
    while (i + 1 < a.length && a[i + 1].s <= t) i++; while (j + 1 < b.length && b[j + 1].s <= t) j++;
    next = Math.min(a[i + 1]?.s ?? end, b[j + 1]?.s ?? end);
    if (a[i].e <= t || b[j].e <= t) continue;
    const x = a[i], y = b[j], X = x.s === t, Y = y.s === t, r = T.rel(x.p, y.p); if (r === 5) return false;
    if (r === 4 || (r === 3 && !lower(t))) {
      if (X && Y) return false;
      const [mover, k, own, held, h, other] = X ? [x, i, a, y, j, b] : [y, j, b, x, i, a], before = own[k - 1], after = own[k + 1], next = other[h + 1];
      const passing = t % 2 === 1 && mover.e - t === 1 && before && after && Math.abs(dOf(before.p) - dOf(mover.p)) === 1 && dOf(after.p) - dOf(mover.p) === dOf(mover.p) - dOf(before.p);
      const suspended = t % 4 === 0 && t - held.s >= 2 && held.e === t + 2 && mover.e >= t + 2 && next && next.s === held.e && dOf(next.p) === dOf(held.p) - 1 && dOf(mover.p) !== dOf(next.p); // not into a note that sounds already
      if (!passing && !suspended) return false;
    }
    const pa = a[i - 1], pb = b[j - 1];
    if (X && Y && pa && pb && pa.e === t && pb.e === t && pa.p !== x.p && pb.p !== y.p) {
      if ((r === 1 || r === 2) && T.rel(pa.p, pb.p) === r) return false;
      if ((r === 1 || r === 2) && (dOf(x.p) - dOf(pa.p)) * (dOf(y.p) - dOf(pb.p)) > 0 && Math.max(Math.abs(dOf(x.p) - dOf(pa.p)), Math.abs(dOf(y.p) - dOf(pb.p))) > 1 && !(close?.(t) && x.p !== y.p && Math.min(Math.abs(dOf(x.p) - dOf(pa.p)), Math.abs(dOf(y.p) - dOf(pb.p))) === 1)) return false; // leaping into it together
    }
    if (t % 2 === 0 && (r === 1 || r === 2)) { const i2 = at(a, i, t - 2), j2 = at(b, j, t - 2); if (i2 >= 0 && j2 >= 0 && i2 !== i && j2 !== j && T.rel(a[i2].p, b[j2].p) === r && a[i2].p !== x.p && b[j2].p !== y.p) return false; }
  }
  return true;
}
