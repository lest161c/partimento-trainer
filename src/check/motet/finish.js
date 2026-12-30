// The finish of a motet: faults that a careful reader names although every single interval is right. All of them are warnings.
// The limits were set on Palestrina's masses (runs/motet, not in the repository). facts = {closes: [{t, pair, voices}], blocks: [{start, end}]}.
import { stops } from './style.js';
import { num, phrasesOf } from './lines.js';

const pc = (n) => ((n.midi % 12) + 12) % 12;
export const factsOf = (ex) => ({
  closes: ex.motet.cadences.map((c) => { const who = (r) => Object.keys(c.roles).find((v) => c.roles[v] === r), up = who('cantizans'), down = who('tenorizans'); return { t: num(c.start), evaded: c.kind === 'evaded', pair: up && down ? [up, down] : null }; }).sort((a, b) => a.t - b.t),
  blocks: ex.motet.points.filter((p) => p.kind === 'block').map((p) => ({ start: num(p.start), end: num(p.end) })),
});
/** The chord at a moment: numbers and semitones over the lowest note. */
function chord(view, t) {
  const s = view.sounding(t), low = view.lowest(t);
  return { s, low, over: s.filter((n) => n !== low).map((n) => [(n.dia - low.dia) % 7, (n.midi - low.midi) % 12]) };
}
const isRoot = (c) => c.over.some(([n]) => n === 2) && c.over.every(([n, k]) => n === 0 || n === 2 || (n === 4 && k === 7));
const tritone = (s) => s.some((a, i) => s.slice(i + 1).some((b) => Math.abs(a.midi - b.midi) % 12 === 6));
const isDiminished = (s) => { const P = new Set(s.map(pc)); return P.size === 3 && [...P].some((r) => P.has((r + 3) % 12) && P.has((r + 6) % 12)); };

export function lateStop(view, { closes }, say) {
  for (const t of stops(view)) {
    const last = view.sounding(t - 0.25), c = closes.findLast((x) => x.t < t), late = c && last.find((n) => n.start > c.t + 1);
    if (late) say('late_stop', 'warning', 'After the close voices wander on before the full stop', late.start, [], last);
    if (last.length < 3) say('late_stop', 'warning', 'Fewer than three voices sing up to the full stop', t - 1, [], last);
  }
}
export function blockOpening(view, { blocks }, say) {
  for (const b of blocks) { const c = chord(view, b.start); if (c.low && !isRoot(c)) say('block_opening', 'warning', 'The passage in chords does not open on a triad in root position', b.start, [], c.s); }
}
export function blockChords(view, { blocks }, say) {
  for (const b of blocks) {
    const T = view.attacks.filter((t) => t >= b.start && t < b.end), bass = T.map((t) => view.lowest(t)).filter((n, i, l) => !i || n.midi !== l[i - 1].midi), moves = bass.slice(1).map((n, i) => Math.abs(n.dia - bass[i].dia));
    if (moves.length >= 5 && moves.every((m) => m <= 1)) say('block_bass', 'warning', 'Under the chords the bass only moves by step', b.start, [], bass);
    for (const t of T) { const s = view.sounding(t); if (s.length > 2 && isDiminished(s) && (view.attacks.find((x) => x > t) ?? view.length) - t > 1) say('block_diminished', 'warning', 'Diminished chord held in a passage in chords', t, [], s); }
  }
}
export function tritoneShare(view) {
  let all = 0; const hit = [];
  for (let t = 0; t < view.length; t += 2) { const s = view.sounding(t); if (s.length < 3) continue; all++; if (tritone(s)) hit.push(t); }
  return { share: all ? hit.length / all : 0, hit };
}
export function tritones(view, _, say) {
  const { share, hit } = tritoneShare(view);
  if (hit.length > 2 && share > 0.06) say('tritone_sound', 'warning', 'Too many chords with a tritone on beats 1 and 3', hit[0]);
}
/** Phrases that rise to their top note and break off there, although no cadence arrives. */
export function topEnds(view, closes) {
  const P = phrasesOf(view).filter((p) => p.notes.length >= 5 && p.end < view.length);
  return { of: P.length, hit: P.filter((p) => { const e = p.notes.at(-1); return p.notes.every((n) => n === e || n.midi < e.midi) && !closes.some((c) => c.t >= e.start - 1 && c.t <= e.end); }) };
}
export function phraseTop(view, { closes }, say) {
  for (const p of topEnds(view, closes).hit) say('phrase_top', 'warning', 'The phrase breaks off on its top note, and no cadence is there', p.notes.at(-1).start, [p.v], [p.notes.at(-1)]);
}
/** He lets a voice stop exactly where the others arrive (one close in six), never in the beat before. */
export function earlyLeave(view, { closes }, say) {
  for (const c of closes) for (const v of view.voices) {
    const n = view.lines[v].findLast((x) => x.start < c.t);
    if (n && !n.next && n.end >= c.t - 1 && n.end < c.t && !(n.ahead && n.ahead.start <= c.t)) say('early_leave', 'warning', 'The voice leaves in the beat before the cadence arrives', n.start, [v], [n]);
  }
}
/** Three voices on one note name for two beats: at a close he does it, elsewhere hardly ever. */
export function doubled(view, { closes }, say) {
  const T = [...new Set(view.voices.flatMap((v) => view.lines[v].flatMap((n) => [n.start, n.end])))].sort((a, b) => a - b); let since = null, notes = [], bare = false;
  for (const t of T) {
    const s = view.sounding(t), same = s.map((n) => s.filter((m) => pc(m) === pc(n))).find((l) => l.length > 2);
    if (same && since === null) { since = t; notes = same; bare = true; }
    if (same && same.length < s.length) bare = false;
    if (!same && since !== null) {
      if (t - since >= 2 && t < view.length && !(closes.some((c) => Math.abs(c.t - since) < 1) && (view.voices.length < 4 || !bare))) say('one_note', 'warning', 'Three or more voices stay on the same note', since, [], notes);
      since = null;
    }
  }
}
export function samePair(view, { closes }, say) {
  const all = closes.filter((c) => c.pair), count = {};
  for (const c of all) { const k = [...c.pair].sort().join('/'); (count[k] ??= []).push(c); }
  if (all.length > 2) for (const l of Object.values(count)) if (l.length > all.length / 2) say('same_pair', 'warning', 'More than half of the cadences are made by the same two voices', l[0].t, view.voices.filter((v) => l[0].pair.includes(v)));
}
export function lastLeap(view, _, say) {
  const s = view.sounding(view.length - 0.25), low = view.lowest(view.length - 0.25);
  for (const n of s) if (n.midi > low.midi && n.v !== view.voices.at(-1) && n.prev && Math.abs(n.dia - n.prev.dia) > 2) say('last_leap', 'warning', 'Leap of a fourth or more into the last chord', n.start, [n.v], [n.prev, n]);
}
/** ids, test, only in the manner of Palestrina? */
export const FINISH_RULES = [
  [['late_stop'], lateStop, true], [['block_opening'], blockOpening, false], [['block_bass', 'block_diminished'], blockChords, true], [['tritone_sound'], tritones, true], [['phrase_top'], phraseTop, true],
  [['early_leave'], earlyLeave, true], [['one_note'], doubled, true], [['same_pair'], samePair, true], [['last_leap'], lastLeap, false],
];
export const FINISH = FINISH_RULES.map(([ids, test, strict]) => [ids, ({ ex, view }, say) => { if (!strict || view.manner === 'palestrina') test(view, factsOf(ex), say); }]);
