// Where in a piece something may be painted: phrases, closes, sequences, pedals, and what each note of a voice is. Read from the form if there is one,
// else from the blocks, else from groups of bars.
import { METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { dia, samePitch } from '../shared/pitch.js';
import { at, compoundOf, earlier, end, weightOf } from './parts.js';
import { fit } from './ornaments.js';

const CADENCE = /^cad_|^ren_(basis|tenor|landini)$|cudworth/;
const within = (t, x) => cmp(t, x.from) >= 0 && cmp(t, x.to) < 0;
const bars = (a, b, bar) => toNumber(div(sub(b, a), bar));

/** The close of a stretch: its last chord and the dominant (or whatever stands there) before it. */
function closeOf(harmonies, from, to, open = false) {
  const list = harmonies.filter((h) => cmp(h.start, from) >= 0 && cmp(h.start, to) < 0);
  const then = harmonies[harmonies.indexOf(list.at(-1)) + 1];
  if (open && list.at(-1)?.bass === '5' && then?.bass === '1') list.push(then); // the finder of patterns in the library stops before the last chord
  let i = list.length - 1;
  while (i > 0 && list[i].held) i--;
  if (i < 1) return null;
  let k = i - 1;
  while (k > 0 && list[i].bass !== '5' && list[k].bass === '5' && list[k - 1].bass === '5') k--;
  return { cadence: { from: list[k].start, to: list[i].start }, close: { from: list[i].start, to: end(list.at(-1)) } };
}
/** @returns {{phrases: object[], closes: object[], sequences: object[], pedals: object[]}} */
export function placesOf(ex) {
  const { harmonies, blocks, form, length } = ex, bar = METRES[ex.metre].bar;
  const ends = blocks.filter((b) => CADENCE.test(b.id)).map((b) => closeOf(harmonies, b.start, b.end, !form)).filter(Boolean);
  let phrases;
  if (form?.phrases?.length) {
    phrases = form.phrases.map((p, i) => ({ from: p.start, to: p.end, section: p.section, first: !i || form.phrases[i - 1].section !== p.section, like: p.like, middle: p.section > 0 && form.sections[p.section].letter[0] !== form.sections[0].letter[0] }));
  } else {
    const cuts = [[0, 1]];
    for (const stop of [...ends.map((x) => x.close.to), length]) { // phrases of two bars or more, from one cadence to the next
      const t = eq(stop, length) ? length : sub(stop, mod(stop, bar));
      if (bars(cuts.at(-1), t, bar) >= 2 && (eq(t, length) || bars(t, length, bar) >= 2)) {
        const from = cuts.at(-1), n = Math.max(1, Math.round(bars(from, t, bar) / 4)), step = Math.max(1, Math.round(bars(from, t, bar) / n));
        for (let k = 1; k < n; k++) cuts.push(add(from, mul(bar, frac(k * step))));
        cuts.push(t);
      }
    }
    if (!eq(cuts.at(-1), length)) cuts.length > 1 ? cuts.splice(-1, 1, length) : cuts.push(length);
    phrases = cuts.slice(1).map((to, i) => ({ from: cuts[i], to, section: 0, first: !i, like: null, middle: false }));
  }
  const root = (i) => (Number.isInteger(phrases[i].like) && phrases[i].like < i ? root(phrases[i].like) : i);
  phrases.forEach((p, i) => { p.index = i; p.root = root(i); p.end = form || i === phrases.length - 1 ? closeOf(harmonies, p.from, p.to) : ends.find((x) => within(x.close.from, p)) ?? null; });
  const closes = [];
  for (const x of [...phrases.map((p) => p.end), ...ends]) if (x && bars([0, 1], x.close.to, bar) >= 2 && !closes.some((y) => eq(y.close.from, x.close.from))) closes.push(x);
  closes.sort((a, b) => cmp(a.close.from, b.close.from));
  const span = (b) => ({ from: b.start, to: earlier(b.end, length) });
  const sequences = blocks.filter((b) => /^seq_/.test(b.id)).map((b) => ({ ...span(b), legs: legsOf(ex, span(b)) }));
  const pedals = [];
  harmonies.forEach((h, i) => { const last = pedals.at(-1); if (h.held && last && last.next === i) { last.to = end(h); last.next++; } else pedals.push({ from: h.start, to: end(h), next: i + 1 }); });
  return { phrases, closes, sequences, pedals: pedals.filter((x) => bars(x.from, x.to, bar) >= 1 && harmonies.filter((h) => within(h.start, x)).length > 1).map(({ from, to }) => ({ from, to })) };
}
/** The closes in order, for whatever writes them out: start of the dominant, arrival of the last chord, end of the phrase (or of that chord, if the phrase goes on). */
export const closesOf = (ex, map = placesOf(ex)) => map.closes.map(({ cadence, close }) => {
  const phrase = map.phrases.find((p) => p.end && eq(p.end.close.from, close.from));
  return { dominant: cadence.from, arrival: close.from, end: phrase?.to ?? close.to, final: eq(close.to, ex.length), phrase: phrase?.index ?? null };
});

/** The legs of a sequence: the part of it in which rhythm and bass steps come again, and after how long. The way out of it is not a leg. */
function legsOf(ex, span) {
  const list = ex.harmonies.filter((h) => within(h.start, span)), bass = list.map((h) => at(ex.notes.B, h.start)?.pitch), n = list.length;
  const step = (i) => (bass[i] && bass[i + 1] ? (((dia(bass[i + 1]) - dia(bass[i])) % 7) + 7) % 7 : null);
  let best = null;
  for (const first of [0, 1]) for (let size = 2; first + size * 2 <= n; size++) {
    let k = first;
    while (k + size < n && eq(list[k].dur, list[k + size].dur) && (step(k) === step(k + size) || (k - first + 1) % size === 0)) k++; // the step out of the last leg is free
    if (k - first >= size && (!best || k + size > best.reach + (size > best.size ? 1 : 0))) best = { reach: k + size, size, leg: sub(list[first + size].start, list[first].start), from: list[first].start, to: list[k + size]?.start ?? span.to };
  }
  return best && { leg: best.leg, from: best.from, to: best.to };
}

/** What each note of a voice is: its places, its weight, and `group`: notes with the same group (legs of a sequence, a phrase that returns) are treated alike. */
export function notesOf(ex, voice, map) {
  const list = ex.notes[voice], { phrases, closes, sequences, pedals } = map, lengths = list.filter((n) => n.pitch).map((n) => toNumber(n.dur)).sort((a, b) => a - b), middle = lengths[lengths.length >> 1] ?? 1;
  const beat = compoundOf(ex.metre) ? 1.5 : 1, facts = [];
  list.forEach((note, i) => {
    const next = list[i + 1] ?? null, prev = list[i - 1] ?? null;
    if (!fit(note, next)) return;
    const d = toNumber(note.dur), step = next ? dia(next.pitch) - dia(note.pitch) : 0, size = Math.abs(step), phrase = phrases.find((p) => within(note.start, p)) ?? phrases.at(-1);
    const seq = sequences.find((x) => within(note.start, x) && cmp(end(note), x.to) <= 0), legs = seq?.legs && within(note.start, seq.legs) ? seq.legs : null, weight = weightOf(ex.metre, note.start), at = new Set(['phrase']);
    const long = (d >= 2 * beat && d >= 1.25 * middle) || d >= 3 * beat || (beat > 1 && d >= 3);
    if (phrase.middle) at.add('middle');
    if (phrase.root !== phrase.index) at.add('return');
    if (seq) at.add('sequence');
    if (pedals.some((x) => within(note.start, x))) at.add('pedal');
    if (long) at.add('long');
    if (prev?.pitch && samePitch(prev.pitch, note.pitch) && !note.tieStop) at.add('repeated');
    if (size === 2) at.add('third');
    if (size > 2) at.add('leap');
    if (step === 1) at.add('step_up');
    if (step === -1) at.add('step_down');
    const way = prev?.pitch && !note.tieStop ? dia(note.pitch) - dia(prev.pitch) : 0; // how the note is reached
    if (way === 1) at.add('from_below');
    if (way === -1) at.add('from_above');
    if (Math.abs(way) > 1) at.add('after_leap');
    if (METRES[ex.metre].beats === 3 && beat === 1 && eq(mod(note.start, METRES[ex.metre].bar), [1, 1]) && cmp(note.dur, prev?.dur ?? note.dur) >= 0) at.add('second');
    if (weight > 0) at.add('strong');
    if (phrase.first && !facts.some((x) => x.phrase === phrase)) at.add('opening');
    // Alike: the same place in the leg and in the phrase, the same length, the same way on. The last note of a phrase leads elsewhere each time.
    const from = legs ? legs.from : phrase.from, offset = legs ? mod(sub(note.start, from), legs.leg) : sub(note.start, from), home = legs && within(from, phrase) ? sub(from, phrase.from) : null;
    const group = [legs ? `s${home ? `${phrase.root}:${home}` : from}` : `p${phrase.root}`, offset, note.dur, next && (legs || within(next.start, phrase)) ? step : 'end'].join('|');
    facts.push({ note, next, prev, index: i, voice, at, phrase, weight, long, step, group, seq: Boolean(legs) });
  });
  // The one note of each close that carries the cadence: the last one before the final chord that has time for it. And the first note of that chord.
  for (const { cadence, close } of closes) {
    const inside = facts.filter((x) => within(x.note.start, cadence)), best = inside.at(-1);
    if (best) best.at.add('cadence');
    const last = facts.find((x) => within(x.note.start, close));
    if (last) last.at.add(eq(close.to, ex.length) ? 'final' : 'close');
  }
  return facts;
}
