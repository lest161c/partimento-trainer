// Closes, part three: what a new close costs. The rules of src/check look at the few chords around it; only what is worse than in the piece as composed counts.
import { buildContext } from '../check/context.js';
import { augmented_second, melodic_leap, hand_span, parallels, voice_crossing } from '../check/rules/counterpoint.js';
import { chord_incomplete, dissonance_resolution, leading_note_doubled } from '../check/rules/harmony.js';
import { form_sections } from '../check/rules/sections.js';
import { cmp, eq, key } from '../shared/fraction.js';
import { end } from './parts.js';

const WEIGHT = { chord_incomplete: 4, dissonance_resolution: 4, parallel_octaves: 6, parallel_fifths: 6, voice_crossing: 4, hand_span: 2, melodic_leap: 2, augmented_second: 4, leading_note_doubled: 3 };
/** Errors by rule among the chords `first` to `last`. `free.span`: the left hand will take the inner voices; `free.arrival`: melody and bass may reach this moment in contrary octaves. */
function faults(ex, first, last, free) {
  const { harmonies: H } = ex, a = Math.max(0, first - 2), z = Math.min(H.length - 1, last + 2), from = H[a].start, to = end(H[z]), low = H[Math.max(0, first - 1)].start, high = end(H[last]);
  const notes = Object.fromEntries(Object.entries(ex.notes).map(([v, l]) => [v, l.filter((n) => cmp(end(n), from) > 0 && cmp(n.start, to) < 0)]));
  const cx = buildContext({ ...ex, harmonies: H.slice(a, z + 1), notes }), sum = {};
  for (const rule of [parallels, voice_crossing, melodic_leap, augmented_second, chord_incomplete, dissonance_resolution, leading_note_doubled, ...(free.span ? [] : [hand_span])]) rule(cx);
  for (const f of cx.findings) {
    if (cmp(f.start, low) < 0 || cmp(f.start, high) > 0) continue;
    const outer = f.voices.join() === 'S,B' && /^parallel/.test(f.rule);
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
  if (!ex.form) return [];
  const list = (e) => { const cx = buildContext(e); form_sections(cx); return new Set(cx.findings.filter((f) => /another one/.test(f.message)).map((f) => e.form.phrases.findIndex((p) => key(p.start) === key(f.start)))); }, old = list(before);
  return [...list(ex)].filter((i) => !old.has(i));
}
/** Regions in which the piece as played has parallel fifths or octaves between melody and bass: a broken chord can bring them where the plain chords had none. */
export function clashes(ex, regions, contrary) {
  const cx = buildContext(ex); parallels(cx);
  const list = cx.findings.filter((f) => f.severity === 'error' && f.voices.join() === 'S,B');
  return regions.filter((x) => list.some((f) => cmp(f.start, x.from) >= 0 && cmp(f.start, x.to) <= 0 && !(contrary && eq(f.start, x.arrival) && /^Consecutive/.test(f.message))));
}
