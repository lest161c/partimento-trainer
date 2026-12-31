// The liberties of Schütz: at most three in a piece, each on a clausula, each written down for the checker (MotetFacts.liberties).
import { natural } from './tuning.js';

export const MOST = 3;
/** Other ways to the leading note: a step raised on the spot (C C# D), or a fall of a diminished fourth (F C# D). Goal d is reached at `at`. */
export function boldCantizans(at, d, raise, end, T) {
  if (!raise) return [];
  const close = [{ s: at - 4, e: at, p: natural(d - 1) + 1, kind: 'cantizans' }, { s: at, e: end, p: natural(d), kind: 'cantizans' }];
  return [['chromatic_step', d - 1], ['diminished_fourth', d + 2]].filter(([, from]) => from < d || T.M[natural(from)] - T.M[natural(d - 1) + 1] === 4).map(([liberty, from]) => ({ liberty, notes: [{ s: at - 8, e: at - 4, p: natural(from), kind: 'cantizans' }, { ...close[0], liberty }, close[1]] }));
}
/** A suspension struck again with a new syllable instead of held. */
export function strikeAgain(lines, plan, rng, share) {
  let n = plan.cadences.filter((c) => c.liberty).length;
  for (const c of plan.cadences) {
    if (n >= MOST || c.liberty || c.y.notes[0].s !== c.at - 4 || rng.next() >= share) continue;
    const line = lines[c.x.v], i = line.findIndex((x) => x.p && x.s === c.at - 6 && x.e === c.at - 2); if (i < 0) continue;
    line.splice(i, 1, { ...line[i], e: c.at - 4 }, { ...line[i], s: c.at - 4, role: 'suspension', liberty: 'restruck_suspension' }); n++;
  }
}
