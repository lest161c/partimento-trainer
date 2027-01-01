// Faults of a romantic tune as a whole, found in the second reading of whole pieces. Each function returns places [{at: quarters, text}], as in playing.mjs.
import { METRES } from '../../src/shared/constants.js';
import { toNumber as q } from '../../src/shared/fraction.js';
import { dia, midi } from '../../src/shared/pitch.js';

const E = 1e-6, barOf = (ex) => q(METRES[ex.metre].bar), lengthOf = (ex) => q(ex.length);
/** The notes of the tune; tied ones, and ones struck again by nothing but a tie, are one. */
export function tune(ex) {
  const out = [];
  for (const n of ex.notes.S) { if (!n.pitch) continue; if (n.tieStop && out.length) out.at(-1).b = q(n.start) + q(n.dur); else out.push({ a: q(n.start), b: q(n.start) + q(n.dur), m: midi(n.pitch), d: dia(n.pitch) }); }
  return out;
}
/** The highest note stands in the first quarter of the piece. */
export function early(ex) { const L = tune(ex), high = Math.max(...L.map((n) => n.m)), top = L.find((n) => n.m === high); return top.a < 0.25 * lengthOf(ex) ? [{ at: top.a, text: `high point at ${Math.round((100 * top.a) / lengthOf(ex))} %` }] : []; }
/** The highest note is struck more than once. */
export function twice(ex) { const L = tune(ex), high = Math.max(...L.map((n) => n.m)), top = L.filter((n) => n.m === high); return top.length > 1 ? [{ at: top[1].a, text: `high point ${top.length} times` }] : []; }
/** A note of about two bars, other than the last one. */
export function stands(ex) { const two = 1.75 * barOf(ex), L = tune(ex); return L.filter((n, i) => i < L.length - 1 && n.b - n.a >= two - E && n.b - n.a >= 6 - E && n.a < lengthOf(ex) - 2 * barOf(ex) - E).map((n) => ({ at: n.a, text: `held for ${n.b - n.a}` })); }
/** Two notes in turn, five of them or more, for a bar or longer. */
export function wobbles(ex) {
  const L = tune(ex), out = [];
  for (let i = 0; i + 1 < L.length;) {
    let k = i + 1; while (L[k + 1] && L[k + 1].m === L[k - 1].m && L[k].m !== L[k - 1].m && L[k + 1].a < L[k].b + E) k++;
    if (k - i >= 4 && L[k].b - L[i].a >= barOf(ex) - E) out.push({ at: L[i].a, text: `${k - i + 1} notes in turn` });
    i = Math.max(i + 1, k);
  }
  return out;
}
/** A fifth or more and straight back. */
export function zigzags(ex) { return tune(ex).flatMap((c, i, L) => { const [a, b] = [L[i - 2], L[i - 1]]; return a && Math.abs(a.b - b.a) < E && Math.abs(b.b - c.a) < E && Math.abs(b.d - a.d) > 3 && Math.abs(c.d - b.d) > 3 && (b.d - a.d) * (c.d - b.d) < 0 ? [{ at: b.a, text: `${b.d - a.d} and ${c.d - b.d} steps` }] : []; }); }
/** The tune lies on average a minor sixth or more above the bar before, though it does not begin a new part. */
export function lifts(ex) {
  const B = barOf(ex), L = tune(ex), mean = (k) => { const l = L.filter((n) => n.a < (k + 1) * B - E && n.b > k * B + E).map((n) => [n.m, Math.min(n.b, (k + 1) * B) - Math.max(n.a, k * B)]), t = l.reduce((a, [, x]) => a + x, 0); return t ? l.reduce((a, [m, x]) => a + m * x, 0) / t : null; };
  const parts = new Set(ex.form.sections.map((x) => Math.round(q(x.start) / B))), out = [];
  for (let k = 1; k < Math.round(lengthOf(ex) / B); k++) { const [a, b] = [mean(k - 1), mean(k)]; if (a !== null && b !== null && b - a >= 8 && !parts.has(k)) out.push({ at: k * B, text: `up by ${(b - a).toFixed(1)}` }); }
  return out;
}
/** Semitones from the lowest to the highest note. */
export const range = (ex) => { const m = tune(ex).map((n) => n.m); return Math.max(...m) - Math.min(...m); };
/** The pointed rhythm of a bar (a dotted note and its short one) that is heard most often: {bars, text}. */
export function motif(ex) {
  const B = barOf(ex), L = tune(ex), seen = new Map();
  for (let k = 0; k < Math.round(lengthOf(ex) / B); k++) {
    const own = L.filter((n) => n.a >= k * B - E && n.a < (k + 1) * B - E), at = own.findIndex((n, i) => own[i + 1] && [3, 7].some((x) => Math.abs((n.b - n.a) - x * (own[i + 1].b - own[i + 1].a)) < E));
    if (at >= 0) { const text = own.map((n) => (n.a - k * B).toFixed(2)).join(' '); seen.set(text, (seen.get(text) ?? 0) + 1); }
  }
  const [text, bars] = [...seen].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  return { bars, text };
}
