// Closes, part one: where they are, and how their chords may be moved in time. Order, bass degrees and figures of the chords never change.
import { METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, key, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { degreePc, midi, pcKey, samePc } from '../shared/pitch.js';
import { writeVoice } from '../realise/rhythm.js';
import { compoundOf, copy, end, splice } from './parts.js';
import { placesOf } from './places.js';

const sharpens = (h) => h.tones.includes(h.key.mode === 'minor' ? '#7' : '7'), tonicOf = (h) => degreePc(h.key, '1');
const inTriad = (h, home) => { const own = ['1', '3', '5'].map((d) => pcKey(degreePc(home.key, d))), major = pcKey(degreePc({ ...home.key, mode: 'major' }, '3')); return h.tones.every((d) => { const k = pcKey(degreePc(h.key, d)); return own.includes(k) || k === major; }); };

/** The real close of each phrase: the last dominant that reaches its tonic (a modulating link may follow within the phrase), or the dominant on which the phrase stops.
 *  @returns {{list: object[], missed: number}} `arrive`: index of the last chord, `from`: index of its phrase's first chord, `to`: end of the last chord, `root`: phrase of which this one is a return */
export function findCloses(ex, map = placesOf(ex)) {
  const { harmonies: H, form } = ex, bar = METRES[ex.metre].bar, list = [];
  let missed = 0;
  for (const p of map.phrases) {
    const inside = H.map((h, i) => i).filter((i) => cmp(H[i].start, p.from) >= 0 && cmp(H[i].start, p.to) < 0), first = inside[0], last = inside.at(-1);
    const base = { phrase: p.index, root: p.root, from: first };
    const said = form?.phrases[p.index]?.close;
    let full = null;
    if (said !== 'half') for (let i = last; i > first && !full; i--) if (H[i - 1].bass === '5' && sharpens(H[i - 1]) && samePc(degreePc(H[i].key, H[i].bass), tonicOf(H[i - 1])) && inTriad(H[i], H[i - 1])) full = i;
    if (full && cmp(sub(p.to, H[full].start), mul(bar, frac(2))) <= 0) {
      let k = full; while (k < last && H[k + 1].held && inTriad(H[k + 1], H[full - 1])) k++;
      list.push({ ...base, kind: 'full', arrive: full, to: end(H[k]), final: k === H.length - 1 });
      continue;
    }
    let k = last; while (k > first && H[k - 1].bass === '5' && eq(mod(H[k].start, bar), [0, 1]) === false) k--;
    if (said !== 'full' && k > first && H[k].bass === '5' && H[k - 1].bass !== '5' && H.slice(k, last + 1).some(sharpens) && eq(mod(H[k].start, bar), [0, 1])) list.push({ ...base, kind: 'half', arrive: k, to: end(H[last]), final: last === H.length - 1 });
    else missed++;
  }
  return { list, missed };
}

/** All ways to share `n` beats among chords, at least one each. */
function shares(n, count) {
  if (count === 1) return [[n]];
  const out = [];
  for (let k = 1; k <= n - count + 1; k++) for (const rest of shares(n - k, count - 1)) out.push([k, ...rest]);
  return out;
}
/** Does this phrase come back with another kind of close, or is it such a return? */
export function changes(ex, close) {
  const P = ex.form?.phrases ?? [], rootOf = (i) => (P[i].like === null ? i : rootOf(P[i].like));
  return Boolean(P[close.phrase]) && P.some((p, i) => p.close !== P[close.phrase].close && rootOf(i) === rootOf(close.phrase));
}
/** New places for the chords before and in a close. `lens`: wanted lengths of the last chords before the arrival; `late`: the arrival's place in its bar; `least`: what must remain for the last chord.
 *  The chords before them make room, at most two bars back and never over `floor`. @returns {{first: number, starts: number[][]}|null} starts of the chords from `first` to the last one */
export function timing(ex, close, lens, late, least, floor, level = 0) {
  const { harmonies: H, metre } = ex, bar = METRES[metre].bar, beat = compoundOf(metre) ? frac(3, 2) : frac(1), a = close.arrive, n = lens.length, now = H[a].start;
  const arrive = add(sub(now, mod(now, bar)), late);
  if (a - n < close.from || cmp(sub(close.to, arrive), least) < 0) return null;
  const starts = [arrive];
  for (let i = n - 1; i >= 0; i--) starts.unshift(sub(starts[0], lens[i]));
  if (starts.every((t, i) => eq(t, H[a - n + i].start))) return { first: a - n, starts };
  // A phrase that comes back is known by its first half. Level 1: the formula stands in the second half, and only the chords just before it make room; level 2: the first half stays.
  const phrase = ex.form?.phrases[close.phrase], middle = phrase ? add(phrase.start, div(sub(phrase.end, phrase.start), [2, 1])) : floor, quarter = phrase ? add(phrase.start, div(sub(phrase.end, phrase.start), [4, 1])) : floor, kept = level === 2 ? middle : level === 1 ? quarter : floor;
  if (level === 1 && cmp(starts[0], middle) < 0) return null;
  let best = null;
  for (let k = a - n; k >= close.from; k--) {
    if (cmp(H[k].start, floor) < 0 || cmp(H[k].start, kept) < 0 || cmp(sub(now, H[k].start), mul(bar, frac(5, 2))) > 0) break;
    const room = div(sub(starts[0], H[k].start), beat), count = a - n - k;
    if (count === 1 && eq(room, [1, 2]) && !compoundOf(metre)) { // two chords share a beat: bass in eighths, then the dominant
      if (!best || best.cost > 1.5) best = { cost: 1.5, first: k, starts: [H[k].start, ...starts] };
      continue;
    }
    if (room[0] < 0 || room[1] !== 1 || room[0] < count || (!count && room[0])) continue;
    for (const share of count ? shares(room[0], count) : [[]]) {
      let t = H[k].start, cost = 0.25 * count;
      const own = share.map((x, i) => {
        const at = t, dur = mul(beat, frac(x)), inBar = mod(at, bar);
        cost += Math.abs(Math.log2(toNumber(dur) / toNumber(H[k + i].dur)));
        if (cmp(add(inBar, dur), bar) > 0) cost += 3; // no chord is held over the bar line
        else if (x > 1 && inBar[0]) cost += x === 2 && eq(mul(inBar, frac(2)), bar) ? 0 : 0.8;
        t = add(t, dur); return at;
      });
      if (!best || cost < best.cost) best = { cost, first: k, starts: [...own, ...starts] };
    }
  }
  return best && best.cost < 5 ? best : null;
}

/** A romantic melody over a chord that gets another length: what leans on a note outside the chord keeps its short value and its resolution, a note of the chord takes the time that is gained or lost. */
function fitted(part, h, length, beat) {
  const tones = [h.bass, ...h.tones].map((d) => degreePc(h.key, d)), leans = (n) => n.role === 'suspension' || n.role === 'appoggiatura', tone = (n) => n.pitch && !leans(n) && tones.some((p) => p.step === n.pitch.step && p.alter === n.pitch.alter), list = part.map((n, i) => ({ ...n, first: !i })), old = list.reduce((a, n) => add(a, n.dur), [0, 1]), more = sub(length, old), stay = list.filter(tone);
  if (list.every((n) => tone(n) || !n.pitch) && list.length === 1) return [{ ...list[0], dur: length }];
  if (!stay.length && list.length === 1 && list[0].pitch && cmp(length, beat) > 0) { // it sighs into the note of the chord a step below
    const p = list[0].pitch, down = tones.flatMap((t) => [0, -1].map((o) => ({ step: t.step, alter: t.alter, octave: p.octave + o }))).find((q) => midi(p) > midi(q) && midi(p) - midi(q) < 3), wait = cmp(list[0].dur, beat) < 0 ? list[0].dur : beat;
    if (down) return [{ ...list[0], dur: wait }, { ...list[0], first: false, role: 'chord', pitch: down, dur: sub(length, wait) }];
  }
  if (!stay.length) return cmp(length, mul(beat, [2, 1])) <= 0 && list.length === 1 ? null : cmp(more, [0, 1]) > 0 ? [...list, { ...list.at(-1), first: false, role: 'rest', pitch: null, dur: more }] : null; // nothing to rest on: the melody breathes
  if (!tone(list.at(-1)) && list.at(-1).pitch && cmp(list.at(-1).dur, [1, 2]) > 0) return fitted(part.slice(0, -1), h, length, beat).map((n) => n); // it would lead to a note that the close replaces
  const long = stay.reduce((a, b) => (cmp(b.dur, a.dur) >= 0 ? b : a)), left = add(long.dur, more);
  if (cmp(left, [1, 2]) >= 0) return list.map((n) => (n === long ? { ...n, dur: left } : n));
  return [{ ...long, first: long === list[0], dur: length }];
}
/** The exercise with chords at new starts, in all voices, blocks, keys and phrases. The stretch as a whole keeps its length. */
export function moved(ex, close, { first, starts }) {
  const { harmonies: H, metre } = ex, a = close.arrive;
  if (starts.every((t, i) => eq(t, H[first + i].start))) return ex;
  const stop = end(H[a]), spans = starts.map((t, i) => ({ h: H[first + i], from: t, to: starts[i + 1] ?? stop })), at = new Map(spans.map((s) => [key(s.h.start), s.from])), go = (t) => at.get(key(t)) ?? t;
  const harmonies = H.map((h, i) => (i < first || i > a ? h : { ...h, start: spans[i - first].from, dur: sub(spans[i - first].to, spans[i - first].from) })), notes = {};
  for (const { id } of ex.voices) {
    const list = [];
    for (const { h, from, to } of spans) {
      const part = copy(ex.notes[id], h.start, end(h)), ratio = div(sub(to, from), h.dur), simple = part.length > 1 && (eq(ratio, [1, 1]) || (!compoundOf(metre) && [0.5, 2].includes(toNumber(ratio)) && part.every((n) => toNumber(mul(n.dur, ratio)) >= 0.25)));
      const sung = id === 'S' && ex.settings?.language === 'romantic' && !eq(ratio, [1, 1]) ? fitted(part, h, sub(to, from), compoundOf(metre) ? [3, 2] : [1, 1]) : null;
      if (sung) { let t = from; for (const n of sung) { list.push({ ...n, start: t, join: n === sung[0] && n.first && part[0].join }); t = add(t, n.dur); } }
      else if (simple) for (const n of part) list.push({ ...n, start: add(from, mul(sub(n.start, h.start), ratio)), dur: mul(n.dur, ratio) });
      else if (part.length) { const main = part.find((n) => n.pitch && n.role !== 'passing' && n.role !== 'neighbour') ?? part[0]; list.push({ ...main, start: from, dur: sub(to, from), join: part[0].join && main === part[0] }); }
    }
    const from = spans[0].from, sounding = (t) => spans.findLast((s) => cmp(s.from, t) <= 0).h.id;
    notes[id] = splice(id, ex.notes[id], [{ from, to: stop, notes: writeVoice(id, list, metre).map((n) => ({ ...n, harmony: sounding(n.start) })) }], metre);
  }
  const span = (x) => ({ ...x, start: go(x.start), end: go(x.end) });
  return { ...ex, harmonies, notes, blocks: ex.blocks.map(span), keys: ex.keys.map(span), ...(ex.form ? { form: { ...ex.form, sections: ex.form.sections.map(span), phrases: ex.form.phrases.map(span) } } : {}) };
}
