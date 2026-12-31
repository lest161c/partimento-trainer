// The tune of a real chorale (src/shared/chorales.js) in the shape that chorale.js weaves around. Nothing in it is changed: the lines are measured,
// so that the plan knows in which values each of them can be sung, how it closes and which notes of its beginning the other voices can imitate.
import { natural } from './tuning.js';

const sum = (l) => l.reduce((a, b) => a + b, 0);

/** Beginnings that can be imitated: the last note stands on a beat, no note is raised, at quick pace nothing is held across a beat. */
function beginnings(l, pace) {
  const N = l.steps.length, raised = l.signs.findIndex((x) => x > 0), out = []; let at = l.lengths[0] < 1 ? 0 : l.lengths[0];
  for (let k = 1; k < Math.min(N, 8) && k !== raised && k < N - 1; k++) { const start = at * pace, long = l.lengths[k] * pace >= 1; if (k >= 3 && Number.isInteger(start)) out.push(k + 1); if (!Number.isInteger(start) && long) break; at += l.lengths[k]; }
  return out.filter((m) => m <= 7);
}
function measure(l) {
  const N = l.steps.length, [c, b, a] = [l.steps[N - 1], l.steps[N - 2], l.steps[N - 3]], before = l.lengths[N - 2];
  const end = c - b === -1 ? 'fall' : c - b === 1 ? (a === c && before <= 1 ? 'rise' : 'up') : 'free'; // how the line closes: 2-1, 8-7-8, 7-8 without a suspension, or none of the three
  let at = l.lengths[0] < 1 ? 0 : l.lengths[0], even = Math.min(...l.lengths) >= 0.5; for (let k = 1; k < N; k++) { if (!Number.isInteger(at) && l.lengths[k] >= 1) even = false; at += l.lengths[k]; }
  // in short values the suspension of the clausula begins with the last note but three, if the one after it is half a unit: it has to fit
  const clash = l.lengths[N - 3] < 1 && Math.abs(l.steps[N - 4] - c) === 1, quick = even && before >= 1 && !clash, pace = Math.min(...l.lengths) >= 0.5 && beginnings(l, 1).length ? 1 : 2;
  return { name: l.name, degrees: l.steps, rhythm: l.lengths, signs: l.signs, goal: c, rise: end === 'rise', end, quick, pace, heads: beginnings(l, pace), stretch: quick && (end === 'rise' || (end === 'fall' && before === 1)) };
}
/** Lengths of the notes in ticks: f = 4 long notes, f = 2 as in the beginnings. An upbeat of half a beat is sung as a whole one in the short values, as Praetorius writes it. */
export const values = (l, f) => l.rhythm.map((x, i) => (!i && x < 1 && f === 2 ? 2 : x * f));
/** Ticks from the first note to the last. */
export const lengthOf = (l, f) => sum(values(l, f).slice(0, -1)) + (f === 2 && l.stretch ? 2 : 0);

/** The first `count` lines on this final, at the octave where the top voice can sing them (nearest, if it cannot sing all of it). */
export function givenTune(chorale, count, T, [low, top]) {
  const lines = chorale.lines.slice(0, count).map(measure), all = lines.flatMap((l) => l.degrees), lo = Math.min(...all), hi = Math.max(...all);
  const out = (from) => Math.max(0, low - from - lo) + Math.max(0, from + hi - top), from = [21, 28, 35].map((x) => x + T.f0).sort((a, b) => out(a) - out(b) || Math.abs(a + (lo + hi) / 2 - (low + top) / 2) - Math.abs(b + (lo + hi) / 2 - (low + top) / 2))[0];
  return { given: chorale.id, from, plagal: lo < -1, lines };
}
/** Pitches of a line from the final `d0` on; the leading note in its close as the clausula needs it. */
export const pitches = (l, d0, raise = 0) => l.degrees.map((d, i) => natural(d0 + d) + (l.rise && i === l.degrees.length - 2 ? raise : l.signs[i]));

const PRE = { points: 12, before: 16, firmus: 0, rise: 4, chords: 8 }, ROOM = { points: 24, before: 24, firmus: 8, rise: 4, chords: 0 }, WEIGHT = { points: 3, before: 3, firmus: 3, rise: 4, chords: 2 };
export const bodyOf = (l, kind) => (kind === 'rise' ? 36 : lengthOf(l, kind === 'points' ? 2 : 4));
/** What a line allows: the short values only where it keeps to the beat, a rising motif only from notes of the mode, imitation only with a beginning. */
const kinds = (l, high) => [...(l.heads.length ? ['before', 'firmus'] : []), ...(l.heads.length && l.quick ? ['points'] : []), ...(l.heads.length && l.quick && !l.signs.slice(0, 4).some(Boolean) && l.degrees.slice(0, 4).some((d) => d !== l.degrees[0]) ? ['rise'] : []), ...(high(l) ? ['chords'] : [])];
/** A treatment for every line, so that all of them together have room before tick `end`. Null if there is none. `high`: can the top voice sing this line? */
export function givenTreatments(tune, sections, end, rng, high) {
  const K = tune.lines.length, can = tune.lines.map((l) => kinds(l, high));
  for (let n = 0; n < 500; n++) {
    const size = K + rng.int(Math.max(1, sections - K + 1)), lines = [...Array(K).keys()]; while (lines.length < size) { lines.push(rng.int(K)); lines.sort((a, b) => a - b); }
    if (lines.some((x, i) => x === lines[i - 2])) continue;
    const out = []; for (const [i, line] of lines.entries()) {
      const self = tune.lines[line], last = i === lines.length - 1, twice = lines[i + 1] === line, again = lines[i - 1] === line, o = can[line].filter((k) => (k !== out[i - 1]?.kind || k === 'before') && !(last && ['points', 'rise'].includes(k)) && !(twice && !['points', 'rise', ...(self.quick ? [] : ['before'])].includes(k)) && !(again && k !== 'before' && k !== 'firmus' && !(last && k === 'chords')) && !(!i && ['rise', 'chords'].includes(k)));
      if (!o.length) break; out.push({ line, kind: rng.weighted(o.map((k) => ({ k, weight: WEIGHT[k] }))).k });
    }
    const many = (k) => out.filter((x) => x.kind === k).length; if (out.length < size || many('rise') > 1 || many('chords') > 1 || many('before') > 2 || (out.length > 1 && !out.some((x) => x.kind !== 'chords'))) continue;
    const need = sum(out.map((x) => bodyOf(tune.lines[x.line], x.kind) + PRE[x.kind] + (bodyOf(tune.lines[x.line], x.kind) % 4))), room = sum(out.map((x) => Math.max(0, Math.min(ROOM[x.kind], 68 - bodyOf(tune.lines[x.line], x.kind) - PRE[x.kind]))));
    if (need <= end && need + room >= end) return out;
  }
  return null;
}
