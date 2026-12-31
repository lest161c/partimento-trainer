// The long ending of Schütz: while one voice holds the final and the bass the fourth, the others run through the scale against each other.
import { natural } from './tuning.js';

/** -> [{v, notes}] : runs of four eighths from the fourth up to the final or back, one voice after the other. `place(v, letter)` gives the octaves, `fits` tests. */
export function runs({ four, last, voices, fourth, place, fits, rng }) {
  const out = [], gap = last - four >= 12 ? 4 : 2; let up = rng.next() < 0.5, t = four;
  for (const v of voices) {
    const make = (d) => { const l = [0, 1, 2, 3].map((i) => ({ s: t + i, e: t + i + 1, p: natural(up ? d + i : d + 4 - i), kind: 'run' })); return [...l, { s: t + 4, e: t + 6, p: natural(up ? d + 4 : d), kind: 'run' }]; };
    const found = place(v, fourth).map(make).filter((l) => fits(v, l)); if (!found.length || t + 6 > last) continue;
    out.push({ v, notes: rng.pick(found) }); up = !up; t += gap;
  }
  return out;
}
