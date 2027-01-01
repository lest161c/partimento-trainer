// The sounding voices of a motet, ties joined, times as plain numbers in quarters (all values are binary fractions, so they are exact).
import { dia, midi } from '../../shared/pitch.js';

export const num = (f) => f[0] / f[1];
export const ALTER = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' };
export const nameOf = (p) => p.step + ALTER[p.alter];
/** Joins ties. -> attacks {v, id, ids, start, end, dur, pitch, midi, dia, alter, role}; prev and next only without a rest between, back and ahead across rests. */
export function linesOf(ex) {
  const out = {};
  for (const { id: v } of ex.voices) {
    const list = [];
    for (const n of ex.notes[v]) {
      if (!n.pitch) continue;
      const start = num(n.start), dur = num(n.dur), last = list.at(-1);
      if (n.tieStop && last && last.end === start) { last.end += dur; last.dur += dur; last.ids.push(n.id); last.roles.push(n.role); continue; }
      list.push({ v, id: n.id, ids: [n.id], start, end: start + dur, dur, pitch: n.pitch, midi: midi(n.pitch), dia: dia(n.pitch), alter: n.pitch.alter, roles: [n.role] });
    }
    out[v] = list;
  }
  return out;
}
/** view = {voices, lines, length, bar, manner, old, sig}; old = counterpoint of the older manner, without the liberties of Schütz: all that the rules of counterpoint need. Real scores are read into the same shape. */
export function makeView({ voices, lines, length, bar = 4, manner = 'palestrina', sig = 0 }) {
  const starts = new Set();
  for (const v of voices) lines[v].forEach((n, i, l) => {
    n.i = i; n.speech = manner === 'schuetz'; n.back = l[i - 1] ?? null; n.ahead = l[i + 1] ?? null;
    n.prev = n.back && n.back.end === n.start ? n.back : null; n.next = n.ahead && n.ahead.start === n.end ? n.ahead : null;
    starts.add(n.start);
  });
  const at = (v, t) => { // binary search
    const l = lines[v]; let a = 0, b = l.length - 1;
    while (a <= b) { const m = (a + b) >> 1; if (l[m].end <= t) a = m + 1; else if (l[m].start > t) b = m - 1; else return l[m]; }
    return null;
  };
  const sounding = (t) => voices.map((v) => at(v, t)).filter(Boolean);
  const lowest = (t) => sounding(t).reduce((a, n) => (!a || n.midi < a.midi ? n : a), null);
  return { voices, lines, length, bar, manner, old: manner !== 'schuetz', sig, at, sounding, lowest, attacks: [...starts].sort((a, b) => a - b), pairs: voices.flatMap((a, i) => voices.slice(i + 1).map((b) => [a, b])) };
}
/** A phrase: attacks without a rest between them. */
export function phrasesOf(view) {
  return (view.phrases ??= view.voices.flatMap((v) => {
    const out = [];
    for (const n of view.lines[v]) { if (!n.prev) out.push([]); out.at(-1).push(n); }
    return out.map((notes) => ({ v, notes, start: notes[0].start, end: notes.at(-1).end, rest: notes[0].start - (notes[0].back?.end ?? 0) }));
  }).sort((a, b) => a.start - b.start));
}
