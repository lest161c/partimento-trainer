// The finish that singers supplied: small notes on the resolution of a clausula. Leading notes, the raised last third and the flat against
// the tritone are set where the pitches are chosen (plan.js, weave.js), because they decide what fits.
import { dOf } from './tuning.js';

/** On some clausulae the resolution becomes an eighth and two sixteenths (b, a b): only where no other voice moves at that moment. */
export function adorn(lines, plan, T, rng, share = 0.4) {
  for (const c of plan.cadences) {
    if (c.x.shared) continue; // the tune in long notes stays plain
    if (rng.next() >= share) continue;
    const line = lines[c.x.v], i = line.findIndex((n) => n.p && n.s === c.at - 2), n = line[i]; if (!n || n.e !== c.at) continue;
    const low = 3 * (dOf(n.p) - 1) + 1; if (T.M[n.p] - T.M[low] > 2 || dOf(low) < plan.comp[c.x.v][0]) continue; // no augmented second
    const pitches = line.filter((x) => x.p).map((x) => T.M[x.p]); if (Math.max(...pitches) - T.M[low] > 16) continue;
    const others = lines.filter((l) => l !== line).map((l) => l.find((x) => x.s <= c.at - 1 && x.e > c.at - 1)).filter((x) => x?.p);
    if (others.some((x) => x.s === c.at - 1 || T.rel(x.p, low) === 5)) continue;
    if (plan.tune && lines.some((l) => l !== line && l.some((x) => x.p && dOf(x.p) % 7 === dOf(low) % 7 && x.p % 3 !== 1 && x.e > c.at - 6 && x.s < c.at + 5))) continue; // no false relation
    line.splice(i, 1, { ...n, e: c.at - 1 }, { ...n, s: c.at - 1, e: c.at - 0.5, p: low, role: 'neighbour' }, { ...n, s: c.at - 0.5, e: c.at });
  }
}
