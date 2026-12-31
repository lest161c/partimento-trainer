// Calls in chords (Schütz): all voices declaim a few syllables together and are silent together for a beat; each call is the one before a step higher
// and closes on the triad of its own degree, from the major triad of the fifth. Then plain declamation leads into a clausula.
import { natural, singable } from './tuning.js';

const RHYTHMS = [[1, 1, 1], [0.5, 0.5, 1, 1], [1.5, 0.5, 1], [1, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 1], [1, 1, 1]];
// the top voice against the root of the call: [before, chord of the fifth, last]
const TOPS = [[2, 1, 0], [0, 1, 2], [4, 4, 4], [0, -1, 0], [2, 1, 2], [4, 4, 2]];
export const CALLS = 3, CALL = 8; // ticks from call to call

/** -> notes for every voice: [{s, e, p | set | any, rest}], or null. The degrees are those whose triad and whose fifth stand firm: fa, sol, la. */
export function planCalls(start, T, comp, rng) {
  const rhythm = rng.pick(RHYTHMS).map((x) => 2 * x), n = rhythm.length, root = (T.fa + 4) % 7, bass = comp.length - 1;
  const out = comp.map(() => []), raise = (letter) => (T.M[natural(29 + letter)] - T.M[natural(28 + letter)] === 2 ? 1 : 0); // 1: the step above this letter is whole
  const places = []; for (const top of TOPS) for (let d = comp[0][0] - Math.min(...top); d + CALLS - 1 + Math.max(...top) <= comp[0][1]; d++) if (d % 7 === root) places.push({ top, base: d, weight: d - comp[0][0] + 1 }); // rather high than low
  if (!places.length) return null; const { top, base } = rng.weighted(places);
  for (let c = 0; c < CALLS; c++) {
    const r = base + c, letter = r % 7, lead = (letter + 6) % 7, up = raise(lead), five = new Set([natural((letter + 4) % 7), natural(lead) + up, natural((letter + 1) % 7)]), one = new Set([letter, letter + 2, letter + 4].map((x) => natural(x % 7)));
    let t = start + c * CALL; const tune = rhythm.map((_, i) => { const x = i === n - 1 ? top[2] : i === n - 2 ? top[1] : top[0]; return natural(r + x) + (x === -1 ? up : 0); });
    if (tune.some((p, i) => i && !singable(tune[i - 1], p, T))) return null;
    rhythm.forEach((d, i) => {
      for (let v = 0; v <= bass; v++) out[v].push({ s: t, e: t + d, p: v ? 0 : tune[i], kind: 'block', any: true, ...(i === n - 1 && v ? { set: v === bass ? new Set([natural(letter)]) : one } : i === n - 2 && v ? { set: v === bass ? new Set([natural((letter + 4) % 7)]) : five } : {}) });
      t += d;
    });
    const end = start + (c + 1) * CALL; for (const l of out) l.push({ s: t, e: end, p: 0, rest: true, kind: 'block' });
  }
  return out;
}
