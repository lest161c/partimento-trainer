// Calls in chords (Schütz): two to four times a few syllables, declaimed together and followed by a common rest. They climb, fall, go round the circle
// of fifths, or ask and answer; in four parts a high and a low group may take turns. Then plain declamation leads into a clausula.
import { mod7, natural, singable } from './tuning.js';

const RHYTHMS = [[1, 1, 1], [0.5, 0.5, 1, 1], [1.5, 0.5, 1], [1, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 1]];
/** What a call sounds: the roots of its last two chords against its own triad, which carries all syllables before; shapes of its top voice: [before, last but one, last]. */
const FORMULAS = {
  full: { roots: [4, 0], tops: [[2, 1, 0], [0, 1, 2], [4, 4, 4], [0, -1, 0], [2, 1, 2], [4, 4, 2]] }, // the fifth with its raised third, then home
  soft: { roots: [3, 0], tops: [[0, 0, 0], [2, 3, 2], [4, 5, 4], [0, 0, 2]] }, // over the fourth
  one: { roots: [0, 0], tops: [[2, 2, 2], [4, 4, 4], [4, 4, 2], [2, 2, 4], [0, 0, 0]] }, // the whole call on one triad; not step by step, that would be bare parallels
  half: { roots: [0, 4], tops: [[2, 2, 1], [4, 4, 4], [2, 1, 1]] }, // a question
};
const PATHS = { rise: [1, 1, 1], fall: [-1, -1, -1], fifths: [3, 3, 3], ask: [0, 3, 0] }; // steps from the root of one call to the next
export const CALL = 8; // ticks from call to call

/** Does the triad on every root stand firm, and with it the chord before the last? A half close only where its third is major without an accidental. */
const firm = (root, formula, T) => FORMULAS[formula].roots.every((x) => (root + x) % 7 !== T.fa) && root !== T.fa && (formula !== 'half' || raise((root + 6) % 7, T) === 0);
const raise = (letter, T) => (T.M[natural(29 + letter)] - T.M[natural(28 + letter)] === 2 ? 1 : 0); // 1: the step above this letter is whole
const triad = (letter, up = 0) => new Set([natural(letter), natural((letter + 2) % 7) + up, natural((letter + 4) % 7)]);

/** n calls from `start` -> { lines: notes for every voice [{s, e, p | set, rest}], silent: ticks at which all rest }, or null. */
export function planCalls(start, n, T, comp, rng) {
  const all = comp.map((_, v) => v), high = all.slice(0, 3), low = all.slice(1);
  search: for (let tries = 0; tries < 60; tries++) {
    const path = rng.weighted([{ x: 'rise', weight: 3 }, { x: 'fall', weight: 3 }, { x: 'fifths', weight: 2 }, { x: 'ask', weight: n % 2 ? 0 : 2 }]).x, turns = comp.length > 3 && rng.next() < 0.5;
    const usual = rng.weighted([{ x: 'full', weight: 3 }, { x: 'soft', weight: 2 }, { x: 'one', weight: path === 'fifths' ? 4 : 0 }]).x, home = path !== 'ask' && rng.next() < 0.4, first = rng.int(7), rhythm = rng.pick(RHYTHMS).map((x) => 2 * x);
    const calls = []; let root = first; for (let c = 0; c < n; c++) { calls.push({ root, formula: path === 'ask' ? (c % 2 ? 'full' : 'half') : home && c === n - 1 ? 'full' : usual, who: !turns || (n % 2 && c === n - 1) ? all : c % 2 ? low : high }); root = mod7(root + PATHS[path][c % 3]); }
    if (calls.some((c) => !firm(c.root, c.formula, T))) continue;
    const thin = turns || comp.length < 4, onRoot = (f, x) => x.filter((d, i) => mod7(d - [0, ...FORMULAS[f].roots][i]) === 0).length; // three voices make a full triad only if the upper one leaves the root to the bass
    const shapes = new Map(calls.map((c) => [c.formula, rng.weighted(FORMULAS[c.formula].tops.map((x) => ({ x, weight: (thin ? 0.12 : 0.8) ** onRoot(c.formula, x) }))).x])), last = new Map(), lines = comp.map(() => []), silent = [];
    for (const [c, { root, formula, who }] of calls.entries()) {
      const top = shapes.get(formula), v0 = who[0], [a, b] = comp[v0], places = []; for (let d = a - Math.min(...top); d + Math.max(...top) <= b; d++) if (d % 7 === root) places.push(d);
      if (!places.length) continue search; // the first call rather high than low, the next ones near the one before
      const at = last.has(v0) ? places.reduce((x, d) => (Math.abs(d - last.get(v0)) < Math.abs(x - last.get(v0)) ? d : x)) : rng.weighted(places.map((d) => ({ d, weight: d - a + Math.min(...top) + 1 }))).d; last.set(v0, at);
      const m = rhythm.length, chords = rhythm.map((_, i) => (i < m - 2 ? 0 : FORMULAS[formula].roots[i - m + 2])), up = formula === 'full' ? raise((root + 6) % 7, T) : 0;
      const tune = rhythm.map((_, i) => { const x = top[Math.max(0, i - m + 3)]; return natural(at + x) + (x === -1 ? up : 0); }); if (tune.some((p, i) => i && !singable(tune[i - 1], p, T))) continue search;
      let t = start + c * CALL; const end = t + CALL;
      rhythm.forEach((d, i) => { const letter = (root + chords[i]) % 7; for (const v of who) lines[v].push({ s: t, e: t + d, kind: 'block', any: true, ...(v === v0 ? { p: tune[i] } : { p: 0, set: v === who.at(-1) ? new Set([natural(letter)]) : triad(letter, chords[i] === 4 ? up : 0) }) }); t += d; });
      silent.push(t); for (const v of who) lines[v].push({ s: t, e: end, p: 0, rest: true, kind: 'block' });
      for (const v of all) if (!who.includes(v)) lines[v].push({ s: start + c * CALL, e: end, p: 0, rest: true, kind: 'block' });
    }
    return { lines, silent };
  }
  return null;
}
