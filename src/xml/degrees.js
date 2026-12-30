// Degrees as a reader of a church mode counts them. Inside the program a degree is counted from the major or natural minor scale on the
// final, so that B in D Dorian is "#6"; on the page it is the plain 6 of the mode, and B flat is the lowered one.
import { churchScale } from '../shared/motet.js';

const shift = (tok) => (tok[0] === '#' ? 1 : tok[0] === 'b' ? -1 : 0);
/** @param {string|undefined} church name of the mode; without one the degree stays as it is */
export function modeDegree(church, tok) {
  if (!church || !tok) return tok;
  const n = tok.at(-1), d = shift(tok) - shift(churchScale(church)[n - 1]);
  return (d > 0 ? '#'.repeat(d) : 'b'.repeat(-d)) + n;
}
