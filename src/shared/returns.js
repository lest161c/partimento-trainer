// Does a romantic piece bring its first part back loud, as its climax, or softly as before? About one return in three is loud.
// Both the marks of expression and the textures for piano ask here, so that they agree.
import { rng } from './random.js';

const QUIET = new Set(['intermezzo', 'berceuse']); // a soft return belongs to the type
/** @returns {{start: number[], end: number[]} | null} from the last return of the first part to the coda or the end; null = the return is soft or there is none */
export function loudReturn(ex) {
  const parts = ex.form?.sections ?? [], letter = (s) => s.letter[0], i = parts.findLastIndex((s, k) => k && letter(s) === letter(parts[0]) && letter(parts[k - 1]) !== letter(s));
  if (i < 0 || QUIET.has(ex.settings.genre) || rng(ex.settings.seed ?? 0, 'loud return').next() >= 1 / 3) return null;
  return { start: parts[i].start, end: ex.blocks.find((b) => b.role === 'coda')?.start ?? parts[i].end };
}
