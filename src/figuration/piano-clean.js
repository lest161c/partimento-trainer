// What a hand can strike and an ear can tell apart: the last look at a stretch that a figure has written (piano.js). SPEC-PRACTICE.md, section 1.1.
import { add, cmp, eq, sub } from '../shared/fraction.js';
import { degreePc, midi } from '../shared/pitch.js';
import { chordPcs } from '../shared/chord.js';
import { end } from './parts.js';
import { places, raise, semi } from './piano-tools.js';

const MIDDLE = 59, TENTH = 16;
const thirteenth = (h) => h.bass === '5' && h.tones.includes('3') && h.tones.includes('4'), sings = (S, pc, a, b) => S.some((n) => n.pitch && semi(n.pitch) === semi(pc) && cmp(n.start, b) < 0 && cmp(end(n), a) > 0);
/** The notes of a chord for the accompaniment: a dominant with the thirteenth keeps its fifth where the melody has one of the two, for a second between them is no colour but a smear. */
export function pcsFor(h, S, a, b) {
  const pcs = chordPcs(h);
  if (!S || !thirteenth(h)) return pcs;
  const six = degreePc(h.key, '3'), five = degreePc(h.key, '2');
  return sings(S, six, a, b) || sings(S, five, a, b) ? pcs.some((p) => semi(p) === semi(five)) ? pcs.filter((p) => semi(p) !== semi(six)) : pcs.map((p) => (semi(p) === semi(six) ? five : p)) : pcs;
}

/** Changes `parts` {A, T, B: [{start, dur, list}]} in place. `unit`: the shortest wait; `below`: the left hand has the melody S as well; `lower`: the tenor belongs to the left hand. */
export function clean(parts, x, { unit, below, lower, S, drone = false, reach = 14 }) {
  const all = () => ['A', 'T', 'B'].flatMap((v) => parts[v]), set = (p, list) => { p.list = [...new Map(list.map((q) => [midi(q), q])).values()].sort((a, b) => midi(a) - midi(b)); };
  // the thirteenth lies above the seventh, else the fifth stands for it
  if (thirteenth(x.h) && x.pcs.some((p) => semi(p) === semi(degreePc(x.h.key, '3')))) {
    const six = semi(degreePc(x.h.key, '3')), five = degreePc(x.h.key, '2'), seven = Math.min(...all().flatMap((p) => p.list).filter((p) => semi(p) === semi(degreePc(x.h.key, '4'))).map(midi));
    for (const p of all()) set(p, p.list.map((q) => (semi(q) === six && midi(q) < seven ? places(five, midi(q) - 3, midi(q))[0] ?? q : q)));
  }
  // no seconds struck together below C4: one of the two goes to another octave, or is left out
  for (const p of all()) for (let guard = 0; guard < 6; guard++) {
    const at = all().filter((y) => eq(y.start, p.start)), notes = at.flatMap((y) => y.list.map((q) => ({ y, q, m: midi(q) }))).sort((a, b) => a.m - b.m), i = notes.findIndex((n, k) => k && n.m - notes[k - 1].m < 3 && n.m > notes[k - 1].m && notes[k - 1].m < MIDDLE);
    if (i < 1) break;
    const low = notes[0].m, twice = (n) => notes.filter((o) => semi(o.q) === semi(n.q)).length, pair = [notes[i], notes[i - 1]].filter((n) => n.m !== low).sort((a, b) => twice(b) - twice(a));
    const moves = pair.flatMap((n) => [1, -1].map((k) => ({ n, to: raise(n.q, k) }))).filter(({ n, to }) => { const m = midi(to), mates = n.y.list.filter((q) => q !== n.q).map(midi), h = [...mates, m]; return twice(n) < 2 && m > low + (low < 48 ? 6 : 2) && m < x.top - 1 && notes.every((o) => o === n || Math.abs(o.m - m) > 2) && Math.max(...h) - Math.min(...h) <= (n.y.list.some((q) => midi(q) === low) ? reach : 12); });
    const [go] = moves, out = go?.n ?? pair[0];
    set(out.y, [...out.y.list.filter((q) => q !== out.q), ...(go ? [go.to] : [])]);
  }
  for (const v of ['A', 'T', 'B']) {
    parts[v] = parts[v].filter((p) => p.list.length);
    if (drone) continue; // one key struck again and again is a figure only where it is meant to be: else the note is held
    const same = (a, b) => a.list.length === 1 && b.list.length === 1 && midi(a.list[0]) === midi(b.list[0]) && eq(end(a), b.start);
    for (let i = 0; i < parts[v].length; i++) { let k = i; while (parts[v][k + 1] && same(parts[v][k], parts[v][k + 1])) k++; if (k - i > 1 && midi(parts[v][i].list[0]) > midi(x.low)) { parts[v][i].dur = sub(end(parts[v][k]), parts[v][i].start); parts[v].splice(i + 1, k - i); } }
  }
  // the left hand strikes no more than a tenth at once: a melody below pulls its bass up, a tenor waits a moment for the pedal to hold the bass
  for (const b of parts.B) {
    const sung = below ? S.find((n) => n.pitch && !n.tieStop && eq(n.start, b.start)) : null, mate = lower ? parts.T.find((t) => eq(t.start, b.start)) : null;
    while (b.list.length > 1 && midi(b.list.at(-1)) - midi(b.list[0]) > TENTH) b.list.pop();
    if (sung && midi(sung.pitch) - midi(b.list[0]) > TENTH) { const up = raise(b.list[0], 1); b.list = midi(sung.pitch) - midi(up) > 2 ? [up] : b.list; }
    if (!mate || midi(mate.list.at(-1)) - midi(b.list[0]) <= TENTH) continue;
    const next = add(mate.start, unit);
    if (cmp(end(mate), next) > 0) { mate.dur = sub(end(mate), next); mate.start = next; }
    else parts.T.splice(parts.T.indexOf(mate), 1);
  }
}
