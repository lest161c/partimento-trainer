// Counterpoint in the manner of the sixteenth century, judged at every attack of any voice. SPEC-MOTET rules 9, 11, 12, 13.
// A rule gets (view, say); say(rule, severity, text, time, voices, notes, extra). The thresholds were tried on real scores.
import { perfectKind } from '../context.js';
import { signatureAlter } from '../../shared/pitch.js';

const whole = (t, d = 1) => t % d === 0;
const step = (a, b) => (a && b ? b.dia - a.dia : null);
/** Is this pair a dissonance? `low`: the lowest sounding pitch at that moment. */
export function clash(a, b, low) {
  const [lo, hi] = a.dia < b.dia || (a.dia === b.dia && a.midi <= b.midi) ? [a, b] : [b, a];
  const n = (hi.dia - lo.dia) % 7, s = (((hi.midi - lo.midi) % 12) + 12) % 12, bass = lo.midi === low;
  if (n === 0) return s !== 0;
  if (n === 2) return s !== 3 && s !== 4;
  if (n === 5) return s !== 8 && s !== 9;
  if (n === 4) return s !== 7 && (s !== 6 || bass);
  if (n === 3) return (s !== 5 && s !== 6) || bass;
  return true;
}

/** A short weak note between two others: what is it by its shape? null = a note that must agree with the rest. */
export function ornament(n) {
  const p = n.prev, q = n.next, a = step(p, n), b = step(n, q), weak = !whole(n.start);
  if (!q) return null;
  if (n.speech && p && n.start % 2 !== 0 && n.dur <= 0.5 && Math.abs(a) <= 1 && Math.abs(b) <= 1 && (a || b)) return a && a === b ? 'passing' : a && b ? 'neighbour' : 'anticipation'; // Schütz: syllables on eighths, everything one level faster
  if (n.dur <= 0.5 && weak && p) {
    if (Math.abs(a) === 1 && a === b) return 'passing';
    if (a === -1 && b === 1) return 'neighbour';
    if (a === 1 && b === -1) return 'upper neighbour';
    if (a === -1 && b === -2 && step(q, q.next) > 0) return 'cambiata';
    if (Math.abs(a) === 1 && b === 0) return 'anticipation';
  }
  if (n.dur <= 0.25 && Math.abs(a) <= 1 && Math.abs(b) === 1 && p) return 'neighbour'; // the pair of sixteenths at a resolution
  if (!p) return null;
  if (n.dur <= 1 && n.start % 2 === 1 && Math.abs(a) === 1 && a === b) return n.dur === 1 ? 'passing quarter' : 'passing'; // of two falling eighths on a weak beat the first may be the passing one
  return null;
}
/** Is note e, held into time t, a prepared suspension that resolves? -> {since} or {fault}. */
export function suspension(view, e, t) {
  const against = (x) => view.sounding(x).filter((o) => o !== e && clash(o, e, view.lowest(x).midi));
  let since = null;
  for (const x of view.attacks) if (x >= e.start && x <= t && against(x).some((o) => o.start === x && !ornament(o))) { since = x; break; }
  since ??= t;
  let first = e, r = e.next;
  while (first.prev?.midi === e.midi && !whole(first.start)) first = first.prev; // the note may be struck again before it falls: A. A G
  while (r?.midi === e.midi && r.dur <= 0.5) r = r.next;
  if (since === first.start) return { fault: 'unprepared' };
  if (since - first.start < (view.manner === 'palestrina' ? 1 : 0.5)) return { fault: 'late' };
  if (!whole(since, view.manner === 'palestrina' ? 2 : 1)) return { fault: 'weak', since };
  if (!r) return { fault: 'unresolved', since };
  if (step(e, r) === -2 && r.dur <= 0.5 && step(r, r.next) === 1) r = r.next; // leap to the third below, then the resolution
  if (step(e, r) !== -1) return { fault: 'unresolved', since };
  if (r.start - since > 2) return { fault: 'late resolution', since };
  return { since, resolution: r };
}
/** The fourth that is reached by step on a weak beat over a held bass, held on and then suspended ("consonant fourth"). */
const consonantFourth = (view, m, held, t) => (m.midi - held.midi + 120) % 12 === 5 && t % 2 === 1 && m.dur >= 1.5 && Math.abs(step(m.prev, m) ?? 9) <= 1 && held.start < t && view.lowest(t + 1)?.midi === held.midi && step(m, m.next) === -1;

const FAULT = {
  unprepared: 'is struck together with it', late: 'was not prepared long enough', weak: 'falls on a weak beat',
  unresolved: 'does not resolve down by step', 'late resolution': 'is held too long before it resolves',
};
export function classify(view, x, y, t) {
  if (x.start !== y.start && t % 2 === 0) { // on a strong beat a held note is a suspension before it is a passing note: D. C
    const [held, mover] = x.start < y.start ? [x, y] : [y, x], s = suspension(view, held, t);
    if (!s.fault && !(ornament(mover) && !ornament(held))) return { kind: 'suspension', note: held, mover, since: s.since };
  }
  for (const n of [x, y]) { const o = ornament(n); if (o) return { kind: o, note: n }; }
  if (consonantFourth(view, x, y, t) || consonantFourth(view, y, x, t)) return { kind: 'consonant fourth', note: x.midi > y.midi ? x : y };
  if (x.start === y.start) {
    for (const n of [x, y]) if (n.prev?.midi === n.midi && step(n, n.next) === -1 && whole(t)) return { kind: null, note: n, fault: 'restruck' };
    return { kind: null, note: x.dur <= y.dur ? x : y, fault: 'struck' };
  }
  const [held, mover] = x.start < y.start ? [x, y] : [y, x], s = suspension(view, held, t);
  if (s.fault && !whole(mover.start)) return { kind: null, note: mover, mover, fault: 'short' };
  if (s.fault) return { kind: null, note: held, mover, fault: s.fault, since: s.since };
  return { kind: 'suspension', note: held, mover, since: s.since };
}
/** Every dissonant pair at an attack, classified. */
export function dissonances(view) {
  if (view.dissonances) return view.dissonances;
  const out = [];
  for (const t of view.attacks) {
    const all = view.sounding(t), low = view.lowest(t).midi;
    all.forEach((x, i) => { for (const y of all.slice(i + 1)) if ((x.start === t || y.start === t) && clash(x, y, low)) out.push({ t, x, y, ...classify(view, x, y, t), fourth: Math.abs(x.dia - y.dia) % 7 === 3 }); });
  }
  return (view.dissonances = out);
}
const order = (view, ...notes) => notes.sort((a, b) => view.voices.indexOf(a.v) - view.voices.indexOf(b.v));

export function dissonance(view, say) {
  const list = dissonances(view), rare = list.filter((d) => d.kind === 'passing quarter'), told = new Set();
  for (const d of list) {
    if (d.kind) continue;
    const id = `${d.note.id}/${d.note.v}/${d.since ?? d.t}`; // one dissonant note against two voices is one fault
    if (told.has(id)) continue;
    told.add(id);
    const two = order(view, d.x, d.y), what = d.fourth ? 'Fourth against the lowest voice' : 'Dissonance';
    const text = d.fault === 'restruck' ? 'Suspension struck again instead of held' : d.fault === 'short' ? 'Dissonant short note that is not reached and left by step' : FAULT[d.fault] ? (d.fault === 'unprepared' ? 'Dissonance held from a dissonance' : `${what}: the held note ${FAULT[d.fault]}`) : `${what} on two notes struck together`;
    say('dissonance', d.fault === 'restruck' ? 'warning' : 'error', text, d.t, two.map((n) => n.v), two, { liberty: d.fault === 'restruck' });
  }
  if (view.manner === 'palestrina') for (const d of list) if (d.kind === 'upper neighbour' && d.note.start === d.t && !told.has(d.note)) { told.add(d.note); say('dissonance', 'warning', 'Dissonant upper neighbour, which was avoided', d.t, [d.note.v], [d.note]); }
  const bars = view.length / view.bar, n = new Set(rare.map((d) => d.note)).size;
  if (n > Math.max(3, bars * 0.6)) say('dissonance', 'warning', 'Many dissonant passing quarters, which should be rare', rare[0].t, [], rare.map((d) => d.note));
}

/** Two voices that both move from one fifth or octave into another. */
export function parallels(view, say) {
  const tell = (kind, how, t, severity, notes) => say(kind === 'fifth' ? 'parallel_fifths' : 'parallel_octaves', severity, `${how} ${kind === 'fifth' ? 'fifths' : kind === 'unison' ? 'unisons' : 'octaves'}`, t, [notes[0].v, notes[1].v], notes);
  for (const [va, vb] of view.pairs) for (const a of view.lines[va]) {
    const t = a.start, b = view.at(vb, t);
    if (!b || b.start !== t) continue;
    const kind = perfectKind(a.pitch, b.pitch);
    if (kind !== 'fifth' && kind !== 'octave') continue;
    const name = kind === 'octave' && a.midi === b.midi ? 'unison' : kind;
    const from = (a0, b0, how, soft) => {
      if (!a0 || !b0 || a0.midi === a.midi || b0.midi === b.midi || perfectKind(a0.pitch, b0.pitch) !== kind) return false;
      const contrary = a.midi > a0.midi !== b.midi > b0.midi;
      if (contrary && soft) return false;
      tell(name, contrary ? 'Consecutive' : how, t, contrary || soft ? 'warning' : 'error', [a, b, a0, b0]);
      return true;
    };
    if (from(a.prev, b.prev, 'Parallel')) continue;
    if (view.manner === 'palestrina' && whole(t) && t >= 1) from(near(view, a, t), near(view, b, t), 'Hardly hidden parallel', true); // from beat to beat, an eighth between
  }
}
/** The note on the beat before, if only eighths lie between it and t. */
const near = (view, n, t) => { const o = view.at(n.v, t - 1); return o && o.start === t - 1 && n.prev && n.prev.start >= t - 1 && o.dur <= 1 ? o : null; };

const LEAP = { '3/4': 'diminished fourth', '3/6': 'tritone', '4/6': 'diminished fifth', '4/8': 'augmented fifth', '1/3': 'augmented second' };
export function melody(view, say) {
  const free = view.manner !== 'palestrina';
  for (const v of view.voices) for (const n of view.lines[v]) {
    const p = n.prev, q = n.next;
    if (!p) continue;
    const d = n.dia - p.dia, s = n.midi - p.midi, size = Math.abs(d), semis = Math.abs(s), key = `${size}/${semis}`;
    if (d === 0 && s) {
      say('chromatic_step', 'warning', 'Chromatic step', n.start, [v], [p, n], { liberty: true });
      if (q && q.dia !== n.dia ? Math.abs(q.midi - n.midi) === 1 && Math.sign(q.midi - n.midi) === Math.sign(s) && q.next?.dia === q.dia && q.next.midi !== q.midi : q && q.midi !== n.midi) say('chromatic_step', 'error', 'Two chromatic steps close together', q.start, [v], [p, n, q]);
    } else if (LEAP[key]) say('melodic_leap', 'error', `Leap of a${key[0] === '1' || key === '4/8' ? 'n' : ''} ${LEAP[key]}`, n.start, [v], [p, n], { liberty: key === '3/4' });
    else if (size === 6 || size > 7) say('melodic_leap', 'error', `Leap of ${size === 6 ? 'a seventh' : 'more than an octave'}`, n.start, [v], [p, n]);
    else if (size === 5 && semis === 9) say('melodic_leap', free ? 'warning' : 'error', 'Leap of a major sixth', n.start, [v], [p, n]);
    else if (size === 5 && s === -8) say('melodic_leap', free ? 'warning' : 'error', 'Falling leap of a minor sixth', n.start, [v], [p, n]);
    if (q && size >= 4 && Math.sign(q.dia - n.dia) === Math.sign(d) && Math.abs(q.dia - n.dia) >= 2) say('leap_turn', 'warning', 'After a wide leap the line leaps on in the same direction', q.start, [v], [p, n, q]);
  }
}
/** Eighths move by step; the leap up from an eighth on the beat is the one that was avoided. */
export function eighths(view, say) {
  if (view.manner !== 'palestrina') return; // speech in eighths leaps as it likes
  for (const v of view.voices) for (const n of view.lines[v]) {
    const { prev: p, next: q } = n, out = step(n, q), into = step(p, n);
    if (n.dur === 0.5 && whole(n.start) && out >= 2) say('eighth_leap', 'error', 'Leap up from an eighth on the beat', q.start, [v], [n, q]);
    if (n.dur === 0.5 && into >= 2) say('eighth_leap', 'warning', 'Eighth reached by a leap from below', n.start, [v], [p, n]);
    if (n.dur < 0.5) {
      if (Math.abs(into ?? 0) > 1 || Math.abs(out ?? 0) > 1) say('sixteenths', 'error', 'Sixteenth that does not move by step', n.start, [v], [n]);
      else if (!(p?.dur < 0.5 || q?.dur < 0.5)) say('sixteenths', 'error', 'Single sixteenth: they come in pairs', n.start, [v], [n]);
    }
  }
}
export function crossing(view, say) {
  for (const [a, b] of view.pairs) {
    let since = null, notes = [];
    for (const t of [...view.attacks, view.length]) {
      const x = view.at(a, t), y = view.at(b, t), crossed = Boolean(x && y && x.midi < y.midi);
      if (crossed && since === null) { since = t; notes = [x, y]; }
      if (!crossed && since !== null) { if (t - since > 12) say('voice_crossing', 'warning', 'Voices stay crossed for more than three bars', since, [a, b], notes); since = null; }
    }
  }
}
/** The same step natural and altered in two voices, one right after the other. */
export function false_relation(view, say) {
  for (const [a, b] of view.pairs) for (const n of view.lines[a]) for (const m of [view.at(b, n.start - 0.25), view.at(b, n.end)]) {
    if (!m || (m.end !== n.start && m.start !== n.end) || (m.dia - n.dia) % 7 || (m.midi - n.midi) % 12 === 0) continue;
    const later = m.start > n.start ? m : n, early = later === m ? n : m, own = view.at(later.v, later.start - 0.25);
    if (own && (own.dia - early.dia) % 7 === 0 && own.midi % 12 === later.midi % 12) continue;
    say('false_relation', 'warning', 'The same note natural and altered, one right after the other', later.start, [a, b], [n, m]);
  }
}
/** Accidentals outside the signature need a reason: a leading note, a major third at a close, a flat that avoids the tritone. */
export function ficta(view, say, isClose = () => false) {
  let n = 0;
  for (const v of view.voices) for (const x of view.lines[v]) {
    const own = signatureAlter(view.sig, x.pitch.step), d = x.alter - own;
    if (!d) continue;
    n++;
    if (Math.abs(d) > 1) { say('ficta', 'error', 'Accidental that is foreign to the mode', x.start, [v], [x]); continue; }
    if (d > 0) {
      let q = x.next, k = 0;
      while (q && k++ < 5 && q.start - x.start <= 3 && !(q.dia === x.dia + 1 && q.midi === x.midi + 1) && !(q.dia === x.dia + 1 && q.alter > signatureAlter(view.sig, q.pitch.step))) q = q.next;
      const up = q && q.dia === x.dia + 1 && k <= 5 && q.start - x.start <= 3, low = view.lowest(x.start);
      const third = [view.lowest(x.start), view.lowest(x.end - 0.25)].some((l) => l && (x.midi - l.midi) % 12 === 4);
      if (!up && !(third && (isClose(x.start) || x.dur >= 2 || !x.next)) && !(x.next?.alter > 0 && x.next.dia === x.dia - 1) && low) say('ficta', 'warning', 'Raised note that is neither a leading note nor the third of a close', x.start, [v], [x]);
    } else {
      const tritone = (o) => o && o !== x && Math.abs(o.midi + d - x.midi) % 12 === 6, near = [x.prev, x.next, x.prev?.prev, x.next?.next, x.next?.next?.next, x.prev?.prev?.prev];
      const top = x.prev && x.next && x.prev.dia === x.dia - 1 && x.next.dia === x.dia - 1;
      const chord = [x.start - 2, x.start - 1, x.start, x.end - 0.25, x.end, x.end + 1].some((t) => t >= 0 && view.sounding(t).some((o) => tritone(o) || (o !== x && o.alter < signatureAlter(view.sig, o.pitch.step))));
      if (!near.some((o) => tritone(o) || (o && o.dia % 7 === x.dia % 7 && o.midi % 12 === x.midi % 12)) && !top && !chord) say('ficta', 'warning', 'Lowered note where no tritone has to be avoided', x.start, [v], [x]);
    }
  }
  const bars = view.length / view.bar;
  if (n > bars * 1.6 + 3) say('ficta', 'warning', 'Too many accidentals for a church mode', 0, [], []);
}
export const COUNTERPOINT = [[['parallel_fifths', 'parallel_octaves'], parallels], [['dissonance'], dissonance], [['melodic_leap', 'chromatic_step', 'leap_turn'], melody], [['eighth_leap', 'sixteenths'], eighths], [['voice_crossing'], crossing], [['false_relation'], false_relation]];
