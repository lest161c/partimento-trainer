// Voices in groups (Schütz; one point in every piece by Monteverdi): pairs in thirds or sixths against each other, one voice against a pair, or all
// singly one close behind the other. Times in ticks of an eighth, as in plan.js.
import { mod7 } from './tuning.js';

const PAIRS = { 4: [[[0, 1], [2, 3]], [[2, 3], [0, 1]], [[0, 2], [1, 3]], [[1, 2], [0, 3]], [[0, 1], [2], [3]], [[0], [1, 2], [3]]], 3: [[[0, 1], [2]], [[2], [0, 1]], [[0], [1, 2]], [[1, 2], [0]]] };
const table = (o) => Object.entries(o).map(([k, weight]) => ({ k: Number(k), weight }));

/** Times and voices of the entries of one point. mates[k] = index of the entry that entry k accompanies, or null; third = when the third statement begins.
 *  At the opening the lower voice of a pair leads and the other goes along above it, so that the pair stands on the note of its entry. */
export function castGroups(p, { first, final, last, count, G, phrase, rng, room }) {
  const close = table(final ? G.final : G.close), apart = table(first ? G.opening : final ? G.finalApart : G.apart), under = first || rng.next() < 0.6;
  search: for (let n = 0; n < 300; n++) {
    const pairs = rng.next() < (first ? G.pairsFirst : G.pairs), groups = pairs ? rng.pick(PAIRS[count]) : [...Array(count).keys()].map((v) => ({ v, r: rng.next() })).sort((a, b) => a.r - b.r).map((x) => [x.v]);
    const times = [], voices = [], mates = [], latest = [...last]; let t = p.start, third = null;
    for (let k = 0; k < 12; k++) {
      const g = under ? [...groups[k % groups.length]].reverse() : groups[k % groups.length];
      if (k) { const d = 2 * rng.weighted(pairs ? apart : close).k; t += k === 1 && first && g.length + groups[0].length < 4 ? Math.min(d, 8) : d; } // nobody is alone for more than a bar
      const ready = Math.max(...g.map((v) => (latest[v] < 0 ? 0 : latest[v] + 2 * phrase))); if (ready > t + (k ? 12 : 0)) continue search; if (ready > t) t = ready + (ready % 2);
      if (t > p.hi) break; if (k === 2) third = t;
      const lead = times.length; g.forEach((v, j) => { times.push(t); voices.push(v); mates.push(j ? lead : null); latest[v] = t; });
      if (t >= p.lo && k >= groups.length - 1 && rng.next() < 0.6) break;
    }
    if (times.at(-1) < p.lo || new Set(voices).size < count) continue;
    if (p.free || room(times, voices, latest)) return { times, voices, mates, latest, third };
  }
  return null;
}
/** The degree on which every entry begins: each statement a fourth or a fifth from the one before, no voice three times on the same degree.
 *  strict: only the first note, its fourth and its fifth; without it later statements may go on round the circle (SWV 330, "Denn ich bin gewiss"). */
export function groupLevels({ voices, mates }, { base, first, strict, count, T, rng }) {
  const levels = [], sung = (v, l) => levels.filter((x, i) => x === l && voices[i] === v && mates[i] === null).length; let prev = base, one = true;
  for (const [k, v] of voices.entries()) {
    if (mates[k] !== null) { levels.push(levels[mates[k]]); continue; }
    if (!k) { levels.push(base); continue; }
    const near = strict || (first && k < count) ? [0, 3, 4].map((x) => mod7(base + x)) : null;
    let ways = [3, 4].map((x) => mod7(prev + x)).filter((l) => T.degreeAt(l) !== T.fa && (!near || near.includes(l)) && sung(v, l) < 2).map((l) => ({ l, weight: sung(v, l) ? 0.15 : 1 }));
    if (first && one) ways = v > voices[0] && mates[1] === null ? [{ l: base, weight: 1 }] : mates[1] === null ? [{ l: base, weight: 1 }, { l: mod7(base + 4), weight: 2 }] : ways; // the first sound of two voices stands on the final
    if (!ways.length) return null;
    one = false; prev = rng.weighted(ways).l; levels.push(prev);
  }
  return levels;
}
/** First note of the voice that goes along with another: a third, a sixth or a tenth away, as near to the middle of its compass as can be; at the opening no sixth, which would point to another triad. */
export function beside(lead, leads, v, [a, b], low, high, opening = false) {
  let best = null, off = 99;
  for (const k of opening ? [2, 9] : [2, 5, 9]) { const d = lead + (v > leads ? -k : k), o = Math.abs(d + (low + high) / 2 - (a + b) / 2) + (k === 9 ? 2 : 0); if (d + low >= a && d + high <= b && o < off) { best = d; off = o; } }
  return best;
}
