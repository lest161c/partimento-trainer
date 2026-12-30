// Small tools shared by the figurations and the romantic textures.
import { METRES } from '../shared/constants.js';
import { add, cmp, sub, toNumber } from '../shared/fraction.js';

export const end = (n) => add(n.start, n.dur), later = (a, b) => (cmp(a, b) > 0 ? a : b), earlier = (a, b) => (cmp(a, b) < 0 ? a : b);
export const at = (list, t) => list.find((n) => cmp(n.start, t) <= 0 && cmp(end(n), t) > 0) ?? null;
export const compoundOf = (metre) => METRES[metre].beat[0] === 3 && METRES[metre].beat[1] === 2;
/** Written notes between two moments as segments for writeVoice. */
export function copy(list, from, to) {
  return list.filter((n) => cmp(n.start, to) < 0 && cmp(end(n), from) > 0).map((n) => {
    const s = later(n.start, from), e = earlier(end(n), to);
    return { start: s, dur: sub(e, s), pitch: n.pitch, harmony: n.harmony, role: n.role, join: cmp(n.start, from) < 0 || n.tieStop };
  });
}
/** Quarter notes in a second. */
export const speedOf = (ex) => (ex.tempo.bpm * toNumber(ex.tempo.beat)) / 60;
