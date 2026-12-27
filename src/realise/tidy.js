// Last look at a written-out texture, attack by attack: melodies that were kept or added may meet new inner voices.
import { HAND_SPANS, RANGES } from '../shared/constants.js';
import { add, cmp } from '../shared/fraction.js';
import { dia, midi, samePitch } from '../shared/pitch.js';

const perfect = (a, b) => { const s = Math.abs(midi(a) - midi(b)) % 12, d = Math.abs(dia(a) - dia(b)) % 7; return d === 0 && s === 0 ? 1 : d === 4 && s === 7 ? 5 : 0; };
/** `shifts`: times at which a chord moves as one shape; parallels are meant there.
 * true if nothing crosses, the hand can reach it and no voices move in parallel fifths or octaves */
export function tidy(exercise, shifts = new Set()) {
  const { notes, settings } = exercise, ids = Object.keys(notes);
  const upper = ids.filter((v) => v !== 'B'), span = HAND_SPANS[settings.texture.handSpan];
  const times = new Map(ids.flatMap((v) => notes[v].map((n) => [n.start.join('/'), n.start])));
  let before = null;
  for (const t of [...times.values()].sort(cmp)) {
    const now = Object.fromEntries(ids.map((v) => [v, notes[v].find((n) => cmp(n.start, t) <= 0 && cmp(add(n.start, n.dur), t) > 0)?.pitch ?? null]));
    const hand = upper.map((v) => now[v]).filter(Boolean);
    const all = now.B ? [...hand, now.B] : hand;
    for (let k = 1; k < all.length; k++) if (midi(all[k]) > midi(all[k - 1]) || (all[k] === now.B && midi(all[k]) === midi(all[k - 1]))) return false;
    for (let k = 1; k < hand.length; k++) if (midi(hand[k - 1]) - midi(hand[k]) > 12) return false;
    if (hand.length > 1 && midi(hand[0]) - midi(hand[hand.length - 1]) > span) return false;
    if (now.T && now.B && midi(now.T) - midi(now.B) > 28) return false;
    if (now.S && midi(now.S) > RANGES.S[1]) return false;
    if (before && !shifts.has(t.join('/'))) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const [a0, b0, a1, b1] = [before[ids[i]], before[ids[j]], now[ids[i]], now[ids[j]]];
      if (!a0 || !b0 || !a1 || !b1 || samePitch(a0, a1) || samePitch(b0, b1)) continue;
      const p = perfect(a0, b0);
      if (p && p === perfect(a1, b1)) return false;
    }
    before = now;
  }
  return true;
}
