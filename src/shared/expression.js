// How a romantic piece is to be played: dynamics, hairpins, a few words, accents. Pure and without chance: derived from the form, the keys and the
// finished top line, sparse as in an edition [D]. Everything names a time, not a note, so it survives another texture or key. See SPEC-FORMS.md.
import { METRES } from './constants.js';
import { add, cmp, frac, mul, sub, toNumber } from './fraction.js';
import { FAR_RELATIONS } from './modulations.js';
import { degreePc, midi, pcKey } from './pitch.js';
import { loudReturn } from './returns.js';

const LEVEL = { pp: 0.5, p: 0.66, mp: 0.8, mf: 0.94, f: 1.12, ff: 1.26 }; // loudness in playback; the instruments themselves stay as they are
const LADDER = ['pp', 'p', 'mf', 'f', 'ff'];
const SLOWEST = 0.78; // tempo at the end of a "poco rit."
const SWELL = 0.16;

/** Attacks of the top voice, tied notes joined. */
function sung(notes) {
  const out = [];
  for (const n of notes) {
    const end = add(n.start, n.dur);
    if (n.tieStop && out.length) out.at(-1).end = end; else if (n.pitch) out.push({ at: n.start, end, midi: midi(n.pitch), pitch: n.pitch, summit: Boolean(n.summit) });
  }
  return out;
}

/** @param {import('./types').Exercise} ex @returns {import('./types').Expression} */
export function expressionFor(ex) {
  const M = METRES[ex.metre], unit = M.bar, bars = ex.bars, q = toNumber, bar = (n) => mul(unit, frac(Math.max(0, Math.min(bars, n)))), barOf = (t) => Math.floor(q(t) / q(unit) + 1e-9);
  const seconds = (q(unit) * 60) / (ex.tempo.bpm * q(ex.tempo.beat)), brisk = seconds < 2.2 || seconds * bars < 50; // a short bar or a short piece: small steps, no extremes
  const top = sung(ex.notes.S ?? []), minor = ex.key.mode === 'minor', beat = q(M.beat);
  const phrases = ex.form?.phrases ?? [], sections = ex.form?.sections ?? [{ letter: '', start: frac(0), end: ex.length }];
  const still = ex.form?.id === 'ground', part = (x) => x.letter.replace("'", ''); // over one bass that never changes nothing breaks out
  const coda = ex.blocks.find((b) => b.role === 'coda')?.start ?? null, endOf = ex.blocks.findLast((b) => b.role !== 'coda')?.start ?? ex.length;
  const inside = (list, t) => list.find((x) => cmp(x.start, t) <= 0 && cmp(x.end, t) > 0);
  const strange = (t) => { const k = inside(ex.keys, t); return k && k.relation in FAR_RELATIONS[ex.key.mode]; };

  // Weight of a note: its length, whether it stands on a beat, whether it belongs to the chord or leans into it.
  top.forEach((n, i) => {
    const place = q(n.at) / beat, h = ex.harmonies.findLast((x) => cmp(x.start, n.at) <= 0), own = h && new Set([h.bass, ...h.tones].map((d) => pcKey(degreePc(h.key, d)))), to = top[i + 1];
    const step = to && cmp(to.at, n.end) === 0 ? Math.abs(to.midi - n.midi) : 0;
    n.long = q(sub(n.end, n.at)); n.onBeat = Math.abs(place - Math.round(place)) < 1e-6; n.beat = Math.round((q(n.at) % q(unit)) / beat);
    n.leans = Boolean(own && n.onBeat && !own.has(pcKey(n.pitch)) && own.has(pcKey(to?.pitch ?? n.pitch)) && step > 0 && step < 3);
    n.firm = n.onBeat && Boolean(n.leans || own?.has(pcKey(n.pitch)));
  });

  // The high point: the note the melody marks as such, else the highest of the notes with weight in the inner part of the piece.
  const inner = top.filter((n) => { const x = q(n.at) / q(ex.length); return x >= 0.25 && x <= 0.9 && cmp(n.at, endOf) < 0 && barOf(n.at) >= 2 && n.firm && n.long >= beat - 1e-6; });
  const value = (n) => n.midi + (strange(n.at) ? 1.5 : 0) + Math.min(1.5, n.long / 2) - 5 * Math.abs(q(n.at) / q(ex.length) - 0.66)
    - (inside(ex.blocks, n.at)?.id === 'mod_back' ? 3 : 0) // the way home prepares, it does not arrive
    - (sections.some((s, i) => i && s.letter !== sections[i - 1].letter && cmp(s.start, n.at) <= 0 && q(sub(n.at, s.start)) < 2 * q(unit)) ? 4 : 0); // a new part needs time to grow
  const peak = top.find((n) => n.summit) ?? (inner.length ? inner.reduce((a, b) => (value(b) > value(a) ? b : a)) : null), peakBar = peak ? barOf(peak.at) : -1;

  let dynamics = [], returns = [];
  const hairpins = [], words = [], accents = [], slowing = [];
  const loud = (at, mark) => { if (cmp(at, ex.length) < 0 && !dynamics.some((d) => cmp(d.at, at) === 0)) dynamics.push({ at, mark }); dynamics.sort((a, b) => cmp(a.at, b.at)); };
  const before = (t) => dynamics.findLast((d) => cmp(d.at, t) < 0);
  const word = (at, text) => { if (!words.some((w) => w.text === text || Math.abs(barOf(w.at) - barOf(at)) < 2)) words.push({ at, text }); };
  const hairpin = (from, to, kind) => { // never two at once, never through a new dynamic
    if (cmp(to, ex.length) > 0 || cmp(from, to) >= 0) return;
    if (hairpins.some((h) => cmp(h.from, to) < 0 && cmp(from, h.to) < 0) || dynamics.some((d) => cmp(d.at, from) > 0 && cmp(d.at, to) < 0)) return;
    hairpins.push({ from, to, kind });
  };
  const slow = (from, to, text) => { slowing.push({ from, to }); words.push({ at: from, text }); };
  /** From one dynamic to another in even steps: a long way passes through the one between. */
  const travel = (from, to, start, goal) => {
    const rise = LEVEL[goal] > LEVEL[start], far = Math.abs(LADDER.indexOf(goal) - LADDER.indexOf(start)) > 1, a = barOf(from), b = barOf(to), half = bar(Math.ceil((a + b) / 2));
    if (far && b - a > (brisk ? 1 : 2)) { loud(half, [start, goal].includes('mf') ? 'p' : 'mf'); hairpin(from, half, rise ? 'cresc' : 'dim'); hairpin(half, to, rise ? 'cresc' : 'dim'); } else hairpin(from, to, rise ? 'cresc' : 'dim');
  };

  // The way up to the high point, the summit, the way down. Its place decides which other marks have room.
  returns = sections.filter((s, i) => i && !still && part(s) === part(sections[0]) && part(sections[i - 1]) !== part(s)).map((s) => s.start);
  // A loud return is the climax itself: a high point before it stays at mf; one in the bar that leads into it, or after it, only has its accent.
  const grand = still ? null : loudReturn(ex), late = grand && peak && barOf(peak.at) >= barOf(grand.start) - 1, goalAt = late ? grand.start : peak?.at, goalBar = goalAt ? barOf(goalAt) : -1;
  let climb = null, down = null, near = null; // near: a part that begins so soon after the high point that it cannot be soft yet
  if (peak) {
    const wide = brisk ? 6 : seconds > 5 ? 3 : 4, hold = brisk ? 2 : 1, fall = brisk ? 4 : 2;
    const starts = [...sections.map((s) => s.start), ...phrases.map((p) => p.start)].filter((t) => { const n = goalBar - barOf(t); return n >= wide - 2 && n <= wide + 2; });
    climb = starts.sort((a, b) => Math.abs(goalBar - barOf(a) - wide) - Math.abs(goalBar - barOf(b) - wide))[0] ?? bar(goalBar - wide);
    const rest = [...returns, ...(coda ? [coda] : [])].filter((t) => barOf(t) > peakBar + 1).sort(cmp)[0] ?? ex.length; // soft again at the latest where something begins softly
    if (brisk && barOf(rest) < bars && barOf(rest) - peakBar < 5) near = rest;
    down = { from: bar(Math.min(peakBar + 1 + hold, barOf(rest) - 1)), to: bar(Math.min(peakBar + 1 + hold + fall, barOf(rest))) };
  }
  const busy = (t) => Boolean(peak) && cmp(t, climb) > 0 && cmp(t, late ? grand.start : down.to) < 0;

  // Opening, contrast, return, coda. A part begins again softly when its opening returns after something else.
  loud(frac(0), 'p');
  words.push({ at: frac(0), text: still ? 'dolce' : minor ? 'espressivo' : ex.tempo.bpm * beat > 100 ? 'dolce' : 'cantabile' });
  sections.forEach((s, i) => {
    if (!i || still || cmp(s.start, coda ?? ex.length) >= 0) return;
    const back = returns.includes(s.start);
    if (!back && part(s) === part(sections[i - 1])) return;
    if (grand && cmp(grand.start, s.start) === 0) { loud(s.start, 'f'); return; }
    const k = inside(ex.keys, add(s.start, unit)) ?? ex.keys[0], far = k.relation in FAR_RELATIONS[ex.key.mode], goes = peak && cmp(s.start, climb) === 0;
    if (!busy(s.start)) loud(s.start, near && cmp(near, s.start) === 0 ? 'mf' : back || (far && brisk) || (goes && !far) ? 'p' : far ? 'pp' : 'mf');
    if (!back && !busy(s.start)) word(s.start, far ? 'sotto voce' : k.key.mode === 'minor' ? 'agitato' : minor ? 'cantabile' : 'espressivo');
  });
  if (coda) loud(coda, near && !grand && cmp(near, coda) === 0 ? 'mf' : brisk ? 'p' : 'pp');
  if (peak) {
    let start = before(add(climb, [1, 64])).mark;
    if (LEVEL[start] > LEVEL.p) { start = 'p'; dynamics = dynamics.filter((d) => cmp(d.at, climb) !== 0); loud(climb, 'p'); } // one steps back to be able to grow
    const goal = still || (grand && !late) ? 'mf' : late ? 'f' : !brisk && peakBar - barOf(climb) > 2 && barOf(down.to) - peakBar > 2 && bars >= 24 && (minor || strange(peak.at)) ? 'ff' : 'f';
    loud(goalAt, goal); travel(climb, goalAt, start, goal);
    accents.push({ at: peak.at, kind: 'accent' });
    if (!grand) {
      const soft = dynamics.find((d) => cmp(d.at, down.to) === 0)?.mark ?? 'p';
      if (cmp(down.from, peak.at) > 0) { loud(down.to, soft); travel(down.from, down.to, goal, soft); }
    }
  }
  if (grand) { // up to the return in one breath, and down again only before the coda
    if (!late) { const from = [bar(barOf(grand.start) - 3), bar(peakBar + 1)].sort(cmp).at(-1); if (cmp(from, grand.start) < 0) travel(from, grand.start, before(add(from, [1, 64])).mark, 'f'); }
    if (coda) { const from = [bar(barOf(coda) - 3), bar(Math.max(peakBar, barOf(grand.start)) + 1)].sort(cmp).at(-1); if (cmp(from, coda) < 0) travel(from, coda, 'f', brisk ? 'p' : 'pp'); }
  }

  // Before the return the time gives way a little; at the end it does so for good, so the words differ.
  const last = returns.filter((t) => cmp(t, coda ?? ex.length) < 0).at(-1);
  if (last && barOf(last) > 2) {
    slow(sub(last, unit), last, 'poco rit.'); words.push({ at: last, text: 'a tempo' });
    if (LEVEL[before(last).mark] > LEVEL.p && dynamics.some((d) => cmp(d.at, last) === 0 && d.mark === 'p')) hairpin(sub(last, bar(2)), last, 'dim');
  }
  if (bars > 6) slow(bar(bars - 2), bar(bars - 1), coda ? 'calando' : 'rit.');
  if (coda) hairpin(bar(bars - 2), bar(bars - 1), 'dim');

  // Breaths: some phrases swell to their own highest note and sink back, wherever it stands. Not two phrases in a row, and none near the high point.
  const each = phrases.length ? phrases : [{ start: frac(0), end: bar(Math.min(4, bars)) }];
  let free = 0;
  each.forEach((p, i) => {
    if (i < free || (coda && cmp(p.start, coda) >= 0)) return;
    const own = top.filter((n) => cmp(n.at, p.start) >= 0 && cmp(n.at, p.end) < 0 && n.firm && n.long >= beat / 2);
    if (own.length < 3) return;
    const high = own.reduce((a, b) => (b.midi > a.midi || (b.midi === a.midi && b.long > a.long + 1e-6) ? b : a)), room = 2 * beat, count = hairpins.length;
    const from = [p.start, sub(high.at, unit)].sort(cmp).at(-1), to = [p.end, add(high.at, unit)].sort(cmp)[0];
    if (q(sub(high.at, from)) >= room - 1e-6) hairpin(from, high.at, 'cresc');
    if (q(sub(to, high.at)) >= room - 1e-6) hairpin(high.at, to, 'dim');
    if (hairpins.length > count) free = i + 2;
  });

  // A mark that says nothing new is left out.
  dynamics = dynamics.filter((d, i) => !i || d.mark !== dynamics[i - 1].mark || hairpins.some((h) => cmp(h.from, dynamics[i - 1].at) >= 0 && cmp(h.to, d.at) <= 0));

  // A leaning note on a beat is held: at most one in three bars. In a mazurka the second or third beat has the accent instead, in every other bar at most.
  const mazurka = ex.settings.genre === 'mazurka';
  free = 0;
  for (const [i, n] of top.entries()) {
    if (barOf(n.at) < free || accents.some((a) => barOf(a.at) === barOf(n.at)) || (coda && cmp(n.at, coda) >= 0)) continue;
    if (mazurka ? n.onBeat && n.beat > 0 && n.long >= beat && n.long >= (top[i - 1]?.long ?? 0) && accents.length < bars / 4 : n.leans && n.long >= 0.5) { accents.push({ at: n.at, kind: mazurka ? 'accent' : 'tenuto' }); free = barOf(n.at) + (mazurka ? 2 : 3); }
  }
  const time = (list, get = (x) => x.at) => list.sort((a, b) => cmp(get(a), get(b)));
  return { dynamics, hairpins: time(hairpins, (h) => h.from), words: time(words), accents: time(accents), slowing: time(slowing, (s) => s.from) };
}

/** The same exercise with its marks; other languages are left alone. */
export const withExpression = (ex) => (ex.settings.language === 'romantic' && ex.voices.length > 1 ? { ...ex, expression: expressionFor(ex) } : ex);

/** Loudness at a time in quarters, 1 = as without marks. */
export function loudness(expression) {
  if (!expression) return () => 1;
  const D = expression.dynamics.map((d) => ({ at: toNumber(d.at), level: LEVEL[d.mark] })), H = expression.hairpins.map((h) => ({ from: toNumber(h.from), to: toNumber(h.to), up: h.kind === 'cresc' }));
  const after = (h, start) => { // a hairpin leads to the dynamic at its end, if that lies in its direction
    const goal = D.find((d) => Math.abs(d.at - h.to) < 1e-6)?.level;
    return goal !== undefined && (h.up ? goal > start : goal < start) ? goal : start + (h.up ? SWELL : -SWELL);
  };
  const all = [...D, ...H.map((h) => ({ ...h, at: h.from }))].sort((a, b) => a.at - b.at || (a.level === undefined) - (b.level === undefined));
  return (q) => {
    let level = LEVEL.mp;
    for (const e of all) {
      if (e.at > q + 1e-6) break;
      if (e.level !== undefined) level = e.level; else { const goal = after(e, level); if (q < e.to) return level + ((goal - level) * (q - e.from)) / (e.to - e.from); level = goal; }
    }
    return Math.max(0.4, Math.min(1.3, level));
  };
}

/** Slight slowing: `to` turns a time in quarters into quarters of the steady beat, `back` the other way. Without marks both change nothing. */
export function pacing(expression) {
  const S = (expression?.slowing ?? []).map((s) => ({ from: toNumber(s.from), to: toNumber(s.to) }));
  // inside a mark the length of a quarter grows evenly from 1 to its greatest, so the time is a parabola
  const grow = 1 / SLOWEST - 1, extra = (s, q) => { const x = Math.min(q, s.to) - s.from; return x <= 0 ? 0 : (grow * x * x) / (2 * (s.to - s.from)); };
  const to = (q) => S.reduce((a, s) => a + extra(s, q), q);
  const back = (w) => {
    let lost = 0;
    for (const s of S) {
      const begin = s.from + lost, full = extra(s, s.to), len = s.to - s.from;
      if (w <= begin) break;
      if (w < s.to + lost + full) { const k = grow / (2 * len), y = w - begin; return s.from + (Math.sqrt(1 + 4 * k * y) - 1) / (2 * k); }
      lost += full;
    }
    return w - lost;
  };
  return S.length ? { to, back } : { to: (q) => q, back: (w) => w };
}
