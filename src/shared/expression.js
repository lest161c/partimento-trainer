// How a romantic piece is to be played: dynamics, hairpins, a few words, accents. Pure and without chance: derived from the form, the keys and the
// finished top line, sparse as in an edition [D]. Everything names a time, not a note, so it survives another texture or key. See SPEC-FORMS.md.
import { METRES } from './constants.js';
import { add, cmp, frac, mul, sub, toNumber } from './fraction.js';
import { FAR_RELATIONS } from './modulations.js';
import { degreePc, midi, pcKey } from './pitch.js';

const LEVEL = { pp: 0.5, p: 0.66, mp: 0.8, mf: 0.94, f: 1.12, ff: 1.26 }; // loudness in playback; the instruments themselves stay as they are
const SLOWEST = 0.78; // tempo at the end of a "poco rit."
const SWELL = 0.16;

/** Attacks of the top voice, tied notes joined. */
function sung(notes) {
  const out = [];
  for (const n of notes) {
    const end = add(n.start, n.dur);
    if (n.tieStop && out.length) out.at(-1).end = end; else if (n.pitch) out.push({ at: n.start, end, midi: midi(n.pitch), pitch: n.pitch });
  }
  return out;
}

/** @param {import('./types').Exercise} ex @returns {import('./types').Expression} */
export function expressionFor(ex) {
  const M = METRES[ex.metre], unit = M.bar, bar = (n) => mul(unit, frac(n)), barOf = (t) => Math.floor(toNumber(t) / toNumber(unit) + 1e-9), bars = ex.bars;
  const top = sung(ex.notes.S ?? []), size = toNumber(ex.length), minor = ex.key.mode === 'minor';
  const phrases = ex.form?.phrases ?? [], sections = ex.form?.sections ?? [{ letter: '', start: frac(0), end: ex.length }];
  const still = ex.form?.id === 'ground', part = (x) => x.letter.replace("'", ''); // over one bass that never changes nothing breaks out
  const coda = ex.blocks.find((b) => b.role === 'coda')?.start ?? null, endOf = ex.blocks.findLast((b) => b.role !== 'coda')?.start ?? ex.length;
  const inside = (list, t) => list.find((x) => cmp(x.start, t) <= 0 && cmp(x.end, t) > 0);
  const strange = (t) => { const k = inside(ex.keys, t); return k && k.relation in FAR_RELATIONS[ex.key.mode]; };

  // The high point: the highest note in the inner part of the piece; among equals the one abroad, and rather after the middle.
  const inner = top.filter((n) => { const x = toNumber(n.at) / size; return x >= 0.25 && x <= 0.9 && cmp(n.at, endOf) < 0 && barOf(n.at) >= 2; });
  const value = (n) => n.midi + (strange(n.at) ? 1.5 : 0) + Math.min(1, toNumber(sub(n.end, n.at)) / 2) - 5 * Math.abs(toNumber(n.at) / size - 0.66)
    - (sections.some((s, i) => i && s.letter !== sections[i - 1].letter && cmp(s.start, n.at) <= 0 && toNumber(sub(n.at, s.start)) < 2 * toNumber(unit)) ? 4 : 0); // a new part needs time to grow
  const peak = inner.length ? inner.reduce((a, b) => (value(b) > value(a) ? b : a)) : null, peakBar = peak ? barOf(peak.at) : -1;

  const dynamics = [], hairpins = [], words = [], accents = [], slowing = [];
  const loud = (at, mark) => { if (!dynamics.some((d) => cmp(d.at, at) === 0)) dynamics.push({ at, mark }); };
  const word = (at, text) => { if (!words.some((w) => w.text === text || Math.abs(barOf(w.at) - barOf(at)) < 2)) words.push({ at, text }); };
  const hairpin = (from, to, kind) => { // never two at once, never through a new dynamic
    if (cmp(from, frac(0)) < 0 || cmp(to, ex.length) > 0 || cmp(from, to) >= 0) return;
    if (hairpins.some((h) => cmp(h.from, to) < 0 && cmp(from, h.to) < 0) || dynamics.some((d) => cmp(d.at, from) > 0 && cmp(d.at, to) < 0)) return;
    hairpins.push({ from, to, kind });
  };
  const slow = (from, to, text) => { slowing.push({ from, to }); words.push({ at: from, text }); };

  // Opening, contrast, return, coda. A part begins again softly when its opening returns after something else.
  loud(frac(0), 'p');
  words.push({ at: frac(0), text: still ? 'dolce' : minor ? 'espressivo' : ex.tempo.bpm * toNumber(ex.tempo.beat) > 100 ? 'dolce' : 'cantabile' });
  const returns = [];
  sections.forEach((s, i) => {
    if (!i || still) return;
    const back = part(s) === part(sections[0]) && part(sections[i - 1]) !== part(s);
    if (back) returns.push(s.start);
    if (cmp(s.start, coda ?? ex.length) >= 0 || peak && Math.abs(barOf(s.start) - peakBar) < 1) return;
    if (back) { loud(s.start, 'p'); return; }
    if (part(s) === part(sections[i - 1])) return;
    const k = inside(ex.keys, add(s.start, bar(1))) ?? ex.keys[0], far = k.relation in FAR_RELATIONS[ex.key.mode];
    loud(s.start, far ? 'pp' : 'mf');
    word(s.start, far ? 'sotto voce' : k.key.mode === 'minor' ? 'agitato' : minor ? 'cantabile' : 'espressivo');
  });
  if (coda) loud(coda, 'pp');

  if (peak) { // the way up, the summit, the way down
    const foot = dynamics.filter((d) => cmp(d.at, peak.at) < 0).at(-1), up = [2, 1].map((n) => bar(Math.max(0, peakBar - n))).find((t) => cmp(t, foot.at) >= 0) ?? foot.at;
    const near = dynamics.some((d) => cmp(d.at, peak.at) >= 0 && barOf(d.at) - peakBar < 1);
    if (!near) {
      loud(peak.at, still ? 'mf' : bars >= 24 && (minor || strange(peak.at)) ? 'ff' : 'f');
      dynamics.sort((a, b) => cmp(a.at, b.at));
      hairpin(up, peak.at, 'cresc');
      accents.push({ at: peak.at, kind: 'accent' });
      const next = [...phrases.map((p) => p.start), ...returns, ...(coda ? [coda] : []), endOf].filter((t) => barOf(t) > peakBar + 1).sort(cmp)[0];
      if (next) { const from = bar(Math.max(peakBar + 1, barOf(next) - 2)); hairpin(from, next, 'dim'); loud(next, 'p'); }
    }
  }
  dynamics.sort((a, b) => cmp(a.at, b.at));

  // Before the return the time gives way a little; at the end it does so once more.
  const last = returns.filter((t) => cmp(t, coda ?? ex.length) < 0).at(-1);
  if (last && barOf(last) > 2) {
    slow(sub(last, unit), last, 'poco rit.'); words.push({ at: last, text: 'a tempo' });
    if (LEVEL[dynamics.findLast((d) => cmp(d.at, last) < 0).mark] > LEVEL.p && dynamics.some((d) => cmp(d.at, last) === 0 && d.mark === 'p')) hairpin(sub(last, bar(2)), last, 'dim');
  }
  if (bars > 6) slow(bar(bars - 2), bar(bars - 1), coda ? 'calando' : 'poco rit.');
  if (coda) hairpin(bar(bars - 2), bar(bars - 1), 'dim');

  // One breath in the opening phrase and in its last return: up to its highest note and back.
  const breaths = phrases.length ? [phrases[0], phrases.find((p) => last && cmp(p.start, last) === 0)] : [{ start: frac(0), end: bar(Math.min(4, bars)) }];
  for (const p of breaths) {
    if (!p) continue;
    const own = top.filter((n) => cmp(n.at, p.start) > 0 && cmp(n.at, p.end) < 0 && barOf(n.at) > barOf(p.start) && barOf(n.at) < barOf(p.end) - 1);
    if (!own.length) continue;
    const high = own.reduce((a, b) => (b.midi > a.midi ? b : a)), t = bar(barOf(high.at));
    hairpin(sub(t, unit), t, 'cresc'); hairpin(t, add(t, unit), 'dim');
  }

  // A mark that says nothing new is left out.
  const said = dynamics.filter((d, i) => !i || d.mark !== dynamics[i - 1].mark || hairpins.some((h) => cmp(h.from, dynamics[i - 1].at) >= 0 && cmp(h.to, d.at) <= 0));

  // A leaning note on a strong beat, foreign to its chord and resolved by step: at most one in three bars.
  let free = 0;
  top.forEach((n, i) => {
    const to = top[i + 1], place = toNumber(n.at) / toNumber(M.beat), h = ex.harmonies.findLast((x) => cmp(x.start, n.at) <= 0);
    if (!to || !h || barOf(n.at) < free || Math.abs(place - Math.round(place)) > 1e-6 || accents.some((a) => barOf(a.at) === barOf(n.at)) || cmp(to.at, n.end) !== 0) return;
    const own = new Set([h.bass, ...h.tones].map((d) => pcKey(degreePc(h.key, d)))), step = Math.abs(to.midi - n.midi);
    if (own.has(pcKey(n.pitch)) || !own.has(pcKey(to.pitch)) || step < 1 || step > 2 || toNumber(sub(n.end, n.at)) < 0.5) return;
    accents.push({ at: n.at, kind: 'tenuto' }); free = barOf(n.at) + 3;
  });
  const time = (list, get = (x) => x.at) => list.sort((a, b) => cmp(get(a), get(b)));
  return { dynamics: said, hairpins: time(hairpins, (h) => h.from), words: time(words), accents: time(accents), slowing: time(slowing, (s) => s.from) };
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
