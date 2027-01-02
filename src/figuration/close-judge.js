// Closes, part three: what a new close costs. The rules of src/check look at the few chords around it; only what is worse than in the piece as composed counts.
import { buildContext } from '../check/context.js';
import { augmented_second, melodic_leap, hand_span, parallels, voice_crossing } from '../check/rules/counterpoint.js';
import { chord_incomplete, dissonance_resolution, leading_note_doubled } from '../check/rules/harmony.js';
import { form_sections } from '../check/rules/sections.js';
import { cmp, eq, key } from '../shared/fraction.js';
import { midi } from '../shared/pitch.js';
import { parallel } from './ornaments.js';
import { end } from './parts.js';

const WEIGHT = { chord_incomplete: 4, dissonance_resolution: 4, parallel_octaves: 6, parallel_fifths: 6, voice_crossing: 4, hand_span: 2, melodic_leap: 2, augmented_second: 4, leading_note_doubled: 3, unheard: 0.5 };
/** Errors by rule among the chords `first` to `last`. `free.span`: the left hand will take the inner voices, so nobody hears their leaps, and the leading note may lie in both hands and go up in both; `free.arrival`: melody and bass may reach this moment in contrary octaves. */
function faults(ex, first, last, free) {
  const { harmonies: H } = ex, a = Math.max(0, first - 2), z = Math.min(H.length - 1, last + 2), from = H[a].start, to = end(H[z]), low = H[Math.max(0, first - 1)].start, high = end(H[last]);
  const notes = Object.fromEntries(Object.entries(ex.notes).map(([v, l]) => [v, l.filter((n) => cmp(end(n), from) > 0 && cmp(n.start, to) < 0)]));
  const cx = buildContext({ ...ex, harmonies: H.slice(a, z + 1), notes }), sum = {};
  for (const rule of [parallels, voice_crossing, melodic_leap, augmented_second, chord_incomplete, dissonance_resolution, ...(free.span ? [] : [hand_span, leading_note_doubled])]) rule(cx);
  for (const f of cx.findings) {
    if (cmp(f.start, low) < 0 || cmp(f.start, high) > 0) continue;
    const outer = f.voices.join() === 'S,B' && /^parallel/.test(f.rule);
    if (free.span && f.rule === 'melodic_leap' && !/^[SB]$/.test(f.voices[0])) continue;
    if (free.span && f.rule === 'parallel_octaves' && f.voices[0] === 'S' && f.voices[1] !== 'B' && free.arrival && eq(f.start, free.arrival)) { sum.unheard = (sum.unheard ?? 0) + 1; continue; } // the left hand lays out these voices anew; a close without them is still the better one
    if (outer && free.arrival && eq(f.start, free.arrival) && /^Consecutive/.test(f.message)) continue;
    if (f.severity === 'error') sum[f.rule] = (sum[f.rule] ?? 0) + 1;
  }
  return sum;
}
/** A judge for one close: `before` is the piece without it. The same chords are compared, wherever they stand now. */
export function judge(before, first, last, free = {}) {
  const old = faults(before, first, last, {});
  return (ex) => Object.entries(faults(ex, first, last, free)).reduce((a, [rule, n]) => a + WEIGHT[rule] * Math.max(0, n - (old[rule] ?? 0)), 0);
}
/** Phrases that come back over another bass than before, though they did not in the piece as composed. @returns {number[]} their places in form.phrases */
export function strangers(before, ex) {
  if (!ex.form?.phrases.length) return []; // a slow movement has parts, no phrases
  const list = (e) => { const cx = buildContext(e); form_sections(cx); return new Set(cx.findings.filter((f) => /another one/.test(f.message)).map((f) => e.form.phrases.findIndex((p) => key(p.start) === key(f.start)))); }, old = list(before);
  return [...list(ex)].filter((i) => !old.has(i));
}
/** Regions in which the piece as played has parallel fifths or octaves between melody and bass: a broken chord can bring them where the plain chords had none.
 *  Heard from chord to chord as well: the lowest note of the left hand under the chord before, and the one that comes with the new chord. */
export function clashes(ex, regions, contrary) {
  const cx = buildContext(ex); parallels(cx);
  const list = cx.findings.filter((f) => f.severity === 'error' && f.voices.join() === 'S,B' && !(contrary && /^Consecutive/.test(f.message) && regions.some((x) => eq(f.start, x.arrival)))).map((f) => f.start);
  const { S, B } = ex.notes, low = (n) => [n.pitch, ...(n.with ?? [])].reduce((a, b) => (midi(b) < midi(a) ? b : a));
  ex.harmonies.forEach((h, i, H) => {
    const s1 = S.find((n) => eq(n.start, h.start) && n.pitch && !n.tieStop), s0 = S.findLast((n) => n.pitch && cmp(n.start, h.start) < 0), b1 = B.find((n) => eq(n.start, h.start) && n.pitch), under = i ? B.filter((n) => n.pitch && cmp(end(n), H[i - 1].start) > 0 && cmp(n.start, h.start) < 0).map(low) : [];
    if (!s1 || !s0 || cmp(end(s0), h.start) < 0 || !b1 || !under.length) return; // a rest parts them
    const b0 = under.reduce((a, b) => (midi(b) < midi(a) ? b : a));
    if ((midi(s1.pitch) - midi(s0.pitch)) * (midi(low(b1)) - midi(b0)) > 0 && parallel(s0.pitch, b0, s1.pitch, low(b1))) list.push(h.start);
  });
  return regions.map((x) => ({ ...x, clash: list.filter((t) => cmp(t, x.from) >= 0 && cmp(t, x.to) <= 0) })).filter((x) => x.clash.length);
}
