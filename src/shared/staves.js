// On which staff a note is written. A voice has one staff for the whole piece; only the melody may move to the left hand for a while:
// `exercise.figuration.below`, a list of stretches {start, end}. Print asks here; for playback and "top voice only" it stays the melody.
import { cmp } from './fraction.js';

/** Does the left hand have the melody at this moment? */
export const tuneBelow = (ex, t) => Boolean(ex.figuration?.below?.some((p) => cmp(p.start, t) <= 0 && cmp(p.end, t) > 0));
