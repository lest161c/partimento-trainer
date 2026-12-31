// Voices in groups (Schütz): pairs in thirds or sixths against each other, one voice against a pair, or all singly one close behind the other.
// Times in ticks of an eighth, as in plan.js.
const PAIRS = { 4: [[[0, 1], [2, 3]], [[2, 3], [0, 1]], [[0, 2], [1, 3]], [[1, 2], [0, 3]], [[0, 1], [2], [3]], [[0], [1, 2], [3]]], 3: [[[0, 1], [2]], [[2], [0, 1]], [[0], [1, 2]], [[1, 2], [0]]] };
const table = (o) => Object.entries(o).map(([k, weight]) => ({ k: Number(k), weight }));

/** Times and voices of the entries of one point. mates[k] = index of the entry that entry k accompanies, or null. */
export function castGroups(p, { first, final, last, count, manner, rng, room }) {
  const G = manner.groups, close = table(final ? G.final : G.close), apart = table(first ? G.opening : final ? G.finalApart : G.apart);
  search: for (let n = 0; n < 300; n++) {
    const pairs = rng.next() < (first ? G.pairsFirst : G.pairs), groups = pairs ? rng.pick(PAIRS[count]) : [...Array(count).keys()].map((v) => ({ v, r: rng.next() })).sort((a, b) => a.r - b.r).map((x) => [x.v]);
    const times = [], voices = [], mates = [], latest = [...last]; let t = p.start;
    for (let k = 0; k < 12; k++) {
      const g = groups[k % groups.length];
      if (k) t += 2 * rng.weighted(pairs ? apart : close).k;
      const ready = Math.max(...g.map((v) => (latest[v] < 0 ? 0 : latest[v] + 2 * manner.phrase))); if (ready > t + (k ? 12 : 0)) continue search; if (ready > t) t = ready + (ready % 2);
      if (t > p.hi) break;
      const lead = times.length; g.forEach((v, j) => { times.push(t); voices.push(v); mates.push(j ? lead : null); latest[v] = t; });
      if (t >= p.lo && k >= groups.length - 1 && rng.next() < 0.6) break;
    }
    if (times.at(-1) < p.lo || new Set(voices).size < count) continue;
    if (p.free || room(times, voices, latest)) return { times, voices, mates, latest };
  }
  return null;
}
/** First note of the voice that goes along with another: a third, a sixth or a tenth away, as near to the middle of its compass as can be. */
export function beside(lead, leads, v, [a, b], low, high) {
  let best = null, off = 99;
  for (const k of [2, 5, 9]) { const d = lead + (v > leads ? -k : k), o = Math.abs(d + (low + high) / 2 - (a + b) / 2) + (k === 9 ? 2 : 0); if (d + low >= a && d + high <= b && o < off) { best = d; off = o; } }
  return best;
}
