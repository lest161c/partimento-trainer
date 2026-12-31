// A tune in the manner of a chorale, newly made for every piece: two to four lines, a syllable to a note, mostly steps, each line with a head of its
// own and a close that a clausula can carry. Degrees count from the final (0 = final, 4 = fifth above, -3 = fourth below); lengths in units,
// one unit = one syllable. Rules: SPEC-MOTET.md section 5.
import { mod7, natural, singable, smooth, tritoneFree } from './tuning.js';

/** Rhythms by number of notes. The last note is the long one that ends the line, the note before it always has one unit. */
const RHYTHMS = {
  5: [[[2, 1, 1, 1, 2], 2], [[1, 1, 1, 1, 2], 1], [[1, 2, 1, 1, 2], 1]],
  6: [[[2, 1, 1, 1, 1, 2], 3], [[1, 1, 1, 1, 1, 2], 2], [[1, 1, 2, 1, 1, 2], 2], [[2, 1, 2, 1, 1, 2], 1]],
  7: [[[1, 1, 1, 1, 1, 1, 2], 3], [[2, 1, 1, 1, 1, 1, 2], 2], [[2, 1, 1, 2, 1, 1, 2], 2], [[1, 1, 1, 1, 2, 1, 2], 1]],
  8: [[[1, 1, 1, 1, 1, 1, 1, 2], 3], [[2, 1, 1, 1, 1, 1, 1, 2], 3], [[1, 1, 1, 1, 2, 1, 1, 2], 2]],
};
/** Lines of a tune by length of the piece: [number of lines, least and most notes, weight]. */
const LINES = { 12: [[2, 5, 6, 1]], 16: [[3, 5, 6, 3], [2, 7, 8, 1]], 24: [[3, 7, 8, 3], [4, 5, 6, 2]], 32: [[4, 7, 8, 1]] };
/** Where inner lines close, by letter over the final, with weight; only degrees on which the mode closes at all. */
const CLOSE = { 0: 3, 4: 5, 3: 2, 2: 3, 6: 2, 5: 2, 1: 1 };
const STEPS = [{ n: 0, weight: 15 }, { n: 1, weight: 30 }, { n: -1, weight: 34 }, { n: 2, weight: 9 }, { n: -2, weight: 9 }, { n: 3, weight: 6 }, { n: -3, weight: 3 }, { n: 4, weight: 4 }, { n: -4, weight: 1 }];
const pair = (a, i) => a[i] - a[i - 1];
/** The head as steps: what the ear recognises. */
const head = (l, n = 4) => l.degrees.slice(1, n).map((x, i) => x - l.degrees[i]);

function judgeLine(d, T, from, rise) {
  const moves = d.slice(1).map((x, i) => x - d[i]), size = moves.length, leaps = moves.filter((x) => Math.abs(x) > 1), same = moves.filter((x) => !x).length, hi = Math.max(...d), lo = Math.min(...d);
  if (hi - lo < 3 || hi - lo > 7 || leaps.length > 2 || same > 2 || leaps.filter((x) => Math.abs(x) > 2).length > 1) return null;
  const p = d.map((x) => natural(from + x)), N = d.length; if (rise && T.step(mod7(d[N - 2])) === 2) p[N - 2]++; // the leading note
  for (let i = 1; i < p.length; i++) if (!singable(p[i - 1], p[i], T) || (i > 1 && !smooth(p[i - 2], p[i - 1], p[i], T))) return null;
  if (!tritoneFree(p, T)) return null;
  for (let i = 2; i < d.length; i++) { if (!pair(d, i) && !pair(d, i - 1)) return null; if (Math.abs(pair(d, i - 1)) > 2 && pair(d, i) * pair(d, i - 1) > 0) return null; } // no note three times; after a wide leap the line turns
  for (let i = 3; i < d.length; i++) if (d[i] === d[i - 2] && d[i - 1] === d[i - 3] && d[i] !== d[i - 1]) return null; // to and fro
  let score = 0; const tops = d.filter((x, i) => x === hi && d[i - 1] !== x).length, turns = moves.filter((x) => x).filter((x, i, l) => i && x * l[i - 1] < 0).length;
  score += tops === 1 ? 2 : tops === 2 ? 0 : -3; score -= Math.abs(turns - (size > 5 ? 2 : 1.5)) * 1.1;
  score += leaps.length === 1 ? 1.3 : leaps.length === 2 ? 1.2 : 0; score += same === 1 ? 0.8 : same ? 0.5 : 0;
  const into = moves.at(-2); score += into === -1 ? 1 : Math.abs(into) > 1 ? -0.7 : 0.4; // the close is reached by step
  score += new Set(d).size >= 5 ? 0.8 : new Set(d).size < 4 ? -2 : 0;
  // the head must be more than a piece of a scale: a leap, a repeated note or a turn within the first four notes
  const h = moves.slice(0, 3); if (h.every((x) => x === h[0])) score -= 3; if (h.some((x) => Math.abs(x) > 1)) score += 1.3; else if (h.includes(0)) score += 0.8;
  if (new Set(d.slice(0, 5)).size < 3) score -= 3;
  let run = 1; for (let i = 1; i < size; i++) { run = moves[i] === moves[i - 1] && Math.abs(moves[i]) === 1 ? run + 1 : 1; if (run > 4) score -= 1.5; }
  return score;
}
/** One line from its close backwards in mind: walks forward and keeps what arrives. */
function makeLine({ n, starts, goal, rise, lo, hi, T, from, rng, high }) {
  const found = [];
  for (let k = 0; k < 900 && found.length < 60; k++) {
    const end = rise ? [goal, goal - 1, goal] : [goal + 1, goal], d = [rng.pick(starts)];
    while (d.length < n - end.length) d.push(d.at(-1) + rng.weighted(STEPS).n);
    const gap = end[0] - d.at(-1); if (rise ? !gap || Math.abs(gap) > 2 : ![1, -1, -2].includes(gap)) continue; // a clausula against the last three notes must be possible
    d.push(...end); if (d.some((x) => x < lo || x > hi)) continue;
    const s = judgeLine(d, T, from, rise); if (s === null) continue;
    const middle = d.reduce((a, b) => a + b, 0) / n; found.push({ degrees: d, score: s + rng.next() * 2 - Math.abs(middle - high) * 0.7 });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, 6);
}
/** Compass of the tune over the final, so that the soprano can sing it and the tenor an octave below. */
function compass(T, [low, top]) {
  const out = []; for (const [a, b, plagal] of [[0, 8, false], [-3, 5, true]]) for (const base of [28, 35, 21]) { const from = base + T.f0; if (from + a >= low && from + b <= top) out.push({ lo: a, hi: b, plagal, from }); }
  return out.length ? out : [{ lo: 0, hi: 7, plagal: false, from: 28 + T.f0 }];
}
/** @returns {{from:number, lines:{degrees:number[], rhythm:number[], goal:number, rise:boolean}[]}|null} `from`: diatonic number of the final in the soprano */
export function makeTune({ bars, T, range, rng }) {
  const { lo, hi, plagal, from } = rng.pick(compass(T, range)), [count, least, most] = rng.weighted(LINES[bars].map((x) => ({ x, weight: x[3] }))).x;
  // two rhythms that alternate or answer each other, now and then one for all lines: what makes a tune easy to keep
  const size = () => least + rng.int(most - least + 1), sizes = [size(), size()], draw = (n) => rng.weighted(RHYTHMS[n].map(([r, weight]) => ({ r, weight }))).r, one = rng.next() < 0.1, order = rng.pick(count < 3 ? [[0, 1]] : [[0, 1, 0, 1], [0, 1, 0, 1], [0, 0, 1, 0], [0, 1, 1, 0]]), rhythms = [draw(sizes[0])];
  do rhythms[1] = draw(sizes[1]); while (rhythms[1] === rhythms[0]);
  const allowed = T.cadences.map((c) => T.index(c)), mid = plagal ? 1 : 3.5, upper = rng.next() < 0.5, lines = [];
  for (let i = 0; i < count; i++) {
    const last = i === count - 1, before = lines[i - 1], high = last ? mid - 0.5 : mid + ((i % 2 === 0) === upper ? 1.6 : -1.4), rhythm = rhythms[one ? 0 : order[i]], used = lines.map((l) => mod7(l.goal));
    const options = last ? [{ goal: 0, weight: 1 }] : [...Array(hi - lo).keys()].map((k) => k + lo).filter((k) => allowed.includes(mod7(k)) && k < hi && !(count > 2 && i === count - 2 && mod7(k) === 0))
      .map((goal) => ({ goal, weight: (CLOSE[mod7(goal)] ?? 1) * (used.includes(mod7(goal)) ? 0.25 : 1) / (1 + Math.abs(goal - high + 1) * 0.6) }));
    let line = null;
    for (let k = 0; k < 8 && !line; k++) {
      const { goal } = rng.weighted(options), phrygian = T.step(mod7(goal)) === 1, rise = goal - 1 >= lo && !phrygian && rng.next() < (last ? 0.12 : 0.25);
      const first = before ? [0, 1, -1, 2, -2, 3, -3, 4, -4, 7].map((x) => before.goal + x) : (plagal ? [0, 2, 4, -3] : [0, 4, 7, 2]), starts = first.filter((x) => x >= lo && x <= hi && Math.abs(x - high) < 5);
      if (!starts.length) continue;
      const all = makeLine({ n: rhythm.length, starts, goal, rise, lo, hi, T, from, rng, high }).filter((x) => lines.every((l) => head(l).join() !== head(x).join() && l.degrees.join() !== x.degrees.join()));
      if (all.length) line = { ...rng.pick(all.slice(0, 3)), rhythm, goal, rise };
    }
    if (!line) return null; lines.push(line);
  }
  // the whole: one summit, a compass of a sixth at least, closes on two degrees
  const all = lines.flatMap((l) => l.degrees), top = Math.max(...all); if (top - Math.min(...all) < 5 || new Set(lines.map((l) => mod7(l.goal))).size < 2) return null;
  const touches = lines.filter((l) => l.degrees.includes(top)).length, contrast = Math.abs(mean(lines[0].degrees) - mean(lines[1].degrees));
  return { from, plagal, lines, score: lines.reduce((s, l) => s + l.score, 0) / count - (touches - 1) * 0.8 + Math.min(contrast, 2.5) * 0.7 };
}
/** The same tune with another line at place i: same rhythm, same close, so that its place in the piece stays. Null if there is none. */
export function otherLine(tune, i, { T, rng }) {
  const old = tune.lines[i], all = tune.lines.flatMap((l) => l.degrees), rest = tune.lines.filter((_, k) => k !== i), before = tune.lines[i - 1], lo = Math.min(...all), hi = Math.max(...all), high = mean(old.degrees);
  const starts = (before ? [0, 1, -1, 2, -2, 3, -3, 4, -4].map((x) => before.goal + x) : [old.degrees[0], ...(tune.plagal ? [0, 2, 4, -3] : [0, 4, 7, 2])]).filter((x) => x >= lo && x <= hi && Math.abs(x - high) < 5); if (!starts.length) return null;
  const found = makeLine({ n: old.rhythm.length, starts, goal: old.goal, rise: old.rise, lo, hi, T, from: tune.from, rng, high }).filter((x) => x.degrees.join() !== old.degrees.join() && rest.every((l) => head(l).join() !== head(x).join()));
  return found.length ? { ...tune, lines: tune.lines.map((l, k) => (k === i ? { ...l, ...rng.pick(found.slice(0, 3)) } : l)) } : null;
}
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
/** The best of a handful: good on its own before any other voice is added. */
export function bestTunes(o, tries = 14, keep = 4) { const all = []; for (let k = 0; k < tries; k++) { const t = makeTune(o); if (t) all.push(t); } return all.sort((a, b) => b.score - a.score).slice(0, keep); }
