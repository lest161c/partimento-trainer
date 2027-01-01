// The same piece as plain chords: the bass on every beat, and the chord over it in close position, each voice to the nearest note.
import { dia, midi } from '../shared/pitch.js';
import { mod } from './keys.js';
import { hard, perfect, sounding } from './lines.js';

const same = (a, b) => a.step === b.step && a.alter === b.alter;
/** The bass of a beat: what is struck on it, or the first note after it that belongs to the chord. */
function footOf(line, chord, t) {
  const now = sounding(line, t); if (now && chord.some((q) => same(q, now))) return now;
  const soon = line.find((n) => n.t >= t && n.t < t + 1 && n.p && chord.some((q) => same(q, n.p)))?.p; if (soon) return soon;
  const near = now ?? line.findLast((n) => n.t < t && n.p)?.p ?? line.find((n) => n.p).p;
  return [2, 3].map((o) => ({ ...chord[0], octave: o })).sort((a, b) => Math.abs(midi(a) - midi(near)) - Math.abs(midi(b) - midi(near)))[0];
}
/** cuts = times at which a new chord must begin (the parts of the piece). count = upper voices. -> {voices, chords (per eighth), beats} */
export function plainChords({ voices, chords, beats }, { cuts = [], count = 3 }) {
  const events = [];
  for (let i = 0; i < 2 * beats; i++) {
    const t = i / 2, chord = chords[i], last = events.at(-1), fresh = !last || chord.some((q, k) => !last.chord[k] || !same(q, last.chord[k])) || chord.length !== last.chord.length;
    if (i % 2 && !fresh) { last.len += 0.5; continue; }
    let foot = footOf(voices.B, chord, t); if (last && hard(foot, last.foot)) { const o = midi(foot) + 12 > 64 || (midi(foot) > midi(last.foot) && midi(foot) >= 48) ? -1 : 1; foot = { ...foot, octave: foot.octave + o }; } // a diminished seventh instead
    if (last && !fresh && midi(foot) === midi(last.foot) && !cuts.includes(t) && t % 4) last.len += 0.5; else events.push({ t, len: 0.5, chord, foot, top: sounding(voices.S, t) });
  }
  let layer = [{ set: null, c: 0, prev: null }];
  for (const e of events) {
    const last = e === events.at(-1), next = [], low = midi(e.foot), tones = e.chord.flatMap((q) => [3, 4, 5].map((o) => ({ ...q, octave: o }))).filter((p) => midi(p) >= Math.max(52, low + 3) && midi(p) <= 81).sort((a, b) => midi(b) - midi(a));
    const sets = []; const pick = (set, from) => { if (set.length === count) { if (midi(set[0]) - midi(set.at(-1)) <= 16 && midi(set.at(-1)) <= 71 && midi(set[1]) <= 76 && midi(set[0]) >= 64) sets.push(set); return; } for (let k = from; k < tones.length; k++) { pick([...set, tones[k]], k + 1); if (set.length === count - 2) pick([...set, tones[k]], k); } }; pick([], 0);
    for (const set of sets) {
      const all = [...set, e.foot], has = (q) => all.filter((p) => same(p, q)).length, seventh = e.chord[3], dominant = mod(midi({ ...e.chord[1], octave: 4 }) - midi({ ...e.chord[0], octave: 4 }), 12) === 4;
      if (!has(e.chord[1]) || (dominant && !last && has(e.chord[1]) > 1) || (seventh && has(seventh) !== 1)) continue;
      let own = (has(e.chord[0]) ? 0 : 3) + (has(e.chord[2]) ? 0 : 1.2) + 0.15 * Math.abs(midi(set[0]) - 71) + (last && !same(set[0], e.chord[0]) ? 2 : 0); if (has(e.chord[1]) > 1) own += 1; if (midi(set[0]) - midi(set.at(-1)) > 12) own += 8; if (midi(set.at(-1)) === midi(set.at(-2))) own += 6; // wider than a hand, or two voices on one note, only where close position would give octaves
      if (e.top) own += 0.25 * Math.min(6, mod(midi(set[0]) - midi(e.top), 12), mod(midi(e.top) - midi(set[0]), 12)); // where it can, the tune shines through
      let best = null;
      for (const s of layer) {
        let c = s.c; if (s.set) {
          for (let k = 0; k < count; k++) { const m = Math.abs(midi(set[k]) - midi(s.set[k])); c += m <= 2 ? 0.25 * m : m <= 4 ? 1.2 + 0.2 * m : 3 + m; if (hard(set[k], s.set[k])) c += 60; if (s.e.chord[3] && same(s.set[k], s.e.chord[3]) && ![0, -1].includes(dia(set[k]) - dia(s.set[k]))) c += 4; }
          const now = [...set, e.foot], was = [...s.set, s.e.foot];
          for (let a = 0; a < now.length; a++) for (let b = a + 1; b < now.length; b++) if (midi(now[a]) !== midi(was[a]) && midi(now[b]) !== midi(was[b]) && perfect(now[a], now[b]) && perfect(now[a], now[b]) === perfect(was[a], was[b])) c += 60;
        }
        if (!best || c < best.c) best = { c, prev: s };
      }
      next.push({ set, e, c: best.c + own, prev: best.prev });
    }
    if (!next.length) return null; layer = next.sort((a, b) => a.c - b.c).slice(0, 200);
  }
  const path = []; for (let s = layer[0]; s.set; s = s.prev) path.unshift(s);
  const line = (of) => path.map((s) => ({ t: s.e.t, len: s.e.len, p: of(s), tie: false }));
  return { voices: { S: line((s) => s.set[0]), A: line((s) => s.set[1]), ...(count > 2 ? { T: line((s) => s.set[2]) } : {}), B: line((s) => s.e.foot) }, chords, beats };
}
