// Octaves of the bass: shortest path over the possible octaves (SPEC 11, "Bass").
import { RANGES } from '../shared/constants.js';
import { degreePc, midi, dia, withOctave } from '../shared/pitch.js';

/** A chord shared by two blocks that is long enough, not held on, and not part of an imitation. */
const canBreak = (events, i) => events[i].joined !== undefined && events[i].slots >= 2 && !events[i].held && !events[i + 1]?.held && events[i].solo < 0;

/** @returns {{pitches: object[], ends: object[]}|null} one pitch per event; `ends` differs where a shared chord at a block
 *  join leaps an octave in its second half, which lets long descents (or ascents) start again. */
export function placeBass(events, rng = null, like = null) {
  const [lo, hi] = RANGES.B, centre = 47 + (rng ? rng.int(4) : 1);
  let layer = null;
  for (let i = 0; i < events.length; i++) {
    const e = events[i], pc = degreePc(e.key, e.bass), next = [];
    const strict = e.solo > 0 && e.solo < e.soloLength; // the answer copies the contour of the solo
    for (let o = 1; o <= 4; o++) {
      const p = withOctave(pc, o), m = midi(p);
      if (m < lo || m > hi) continue;
      const own = 0.05 * Math.abs(m - centre) + (m > 57 ? 1 : 0) + (like?.[i] != null && like[i] !== m ? 8 : 0);
      if (!layer) { next.push({ p, m, cost: own, prev: null, move: 0 }); continue; }
      let best = null;
      for (const q of layer) for (const shift of canBreak(events, i - 1) ? [0, 7, -7] : [0]) {
        const from = dia(q.p) + shift, fromMidi = q.m + (12 * shift) / 7;
        if (fromMidi < lo || fromMidi > hi) continue;
        const d = dia(p) - from, a = Math.abs(d);
        if ((e.held && d) || a === 6 || a > 7) continue;
        let c = q.cost + own + (shift ? 5 : 0) + (a === 5 ? 2.5 : a === 7 ? 3 : a > 1 ? 0.3 * a : 0);
        if (!d && !e.held && !e.joined && e.bass === events[i - 1].bass) c += 0; // repeated note
        if (strict) { if (d * (e.source === 'imitation' && e.variant === 'scale_down' ? -1 : 1) <= 0 || a > 4) continue; }
        else if (e.dir && Math.sign(d) !== e.dir) c += 6;
        if (a > 1 && Math.abs(q.move) > 1 && Math.sign(d) === Math.sign(q.move)) c += [6, 8].includes(a + Math.abs(q.move)) ? 9 : a + Math.abs(q.move) > 4 && a + Math.abs(q.move) !== 7 ? 3 : 0;
        if (a === 4 && Math.abs(m - fromMidi) === 8) c += 40; // augmented fifth
        if (a === 3 && Math.abs(m - fromMidi) === 6) c += e.source.startsWith('seq_') ? 20 : 30; // diminished fifth rather than augmented fourth
        if (Math.abs(q.move) >= 5 && d && Math.sign(d) === Math.sign(q.move)) c += 4;
        if (!best || c < best.cost) best = { p, m, cost: c, prev: q, shift, move: e.held ? q.move : d };
      }
      if (best) next.push(best);
    }
    if (!next.length) return null;
    layer = next;
  }
  let n = layer.sort((a, b) => a.cost - b.cost)[0];
  const pitches = [], ends = [];
  let shift = 0;
  while (n) { pitches.unshift(n.p); ends.unshift(shift ? { ...n.p, octave: n.p.octave + shift / 7 } : n.p); shift = n.shift ?? 0; n = n.prev; }
  return { pitches, ends };
}
