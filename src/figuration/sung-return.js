// The return of a melody in the manner of a nocturne. The composer varies a phrase that comes back with even neighbour notes through every beat, as a baroque double does.
// Chopin lets the tune come back plain and changes few places: one turn that is written out, one chromatic run late in a bar, one note that comes late.
// Here the first version is put back wherever its harmony is there again, then these three are written. SPEC-PRACTICE.md, section 1.
import { METRES, RANGES } from '../shared/constants.js';
import { add, cmp, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { degreePc, dia, midi, pcKey, samePitch } from '../shared/pitch.js';
import { rng } from '../shared/random.js';
import { scaleNote } from '../realise/diminish.js';
import { writeVoice } from '../realise/rhythm.js';
import { parallel } from './ornaments.js';
import { at, attacks, compoundOf, crested, copy, end, speedOf, splice } from './parts.js';

const pcsOf = (h) => new Set([h.bass, ...h.tones].map((d) => pcKey(degreePc(h.key, d)))), member = (h, p) => pcsOf(h).has(pcKey(p));
const rising = [['C', 0], ['C', 1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]];
/** A chromatic note, spelled as the chord has it, else as is usual on the way down. */
function spelled(m, h) {
  const own = [h.bass, ...h.tones, '1', '2', '3', '4', '5', '6', '7'].map((d) => degreePc(h.key, d)).find((pc) => (midi({ ...pc, octave: 4 }) - m) % 12 === 0), pc = own ?? { step: rising[m % 12][0], alter: rising[m % 12][1] };
  for (let octave = Math.floor(m / 12) - 2; ; octave++) if (midi({ ...pc, octave }) === m) return { step: pc.step, alter: pc.alter, octave };
}

/** @param {object} ex @param {object} c a complete choice @returns {object} the same exercise if no phrase returns varied; else with the melody of the first time there and `sung` = those stretches, for dressReturn */
export function singReturn(ex, c) {
  if (ex.settings?.form?.returns !== 'varied' || c.model || ex.piece || !ex.form?.phrases) return ex;
  const bar = METRES[ex.metre].bar, { harmonies: H, form } = ex, sung = [], root = (i) => (Number.isInteger(form.phrases[i].like) && form.phrases[i].like < i ? root(form.phrases[i].like) : i);
  let S = ex.notes.S;
  form.phrases.forEach((p, i) => {
    const q = form.phrases[root(i)], shift = sub(p.start, q.start);
    if (q === p) return;
    const good = [];
    for (let t = p.start; cmp(t, p.end) < 0; t = add(t, bar)) { const up = again(t, shift) ? lift(t, shift) : null, last = good.at(-1); if (up === null) continue; if (last && last.up === up && eq(last.to, t)) last.to = add(t, bar); else good.push({ from: t, to: add(t, bar), up }); }
    for (const x of good) {
      const line = copy(ex.notes.S, sub(x.from, shift), sub(x.to, shift)).map((n) => { const start = add(n.start, shift); return { ...n, start, pitch: n.pitch && { ...n.pitch, octave: n.pitch.octave + x.up }, harmony: H.findLast((h) => cmp(h.start, start) <= 0).id, join: Boolean(n.join) }; });
      const before = S.findLast((n) => cmp(n.start, x.from) < 0), after = S.find((n) => cmp(n.start, x.to) >= 0);
      if (!line.length || !line[0].pitch || !leads(before, line[0]) || !leads(line.at(-1), after) || S.some((n) => eq(n.start, x.to) && (n.tieStop || n.role === 'suspension'))) continue;
      line[0].join = false;
      const changed = splice('S', S, [{ ...x, notes: writeVoice('S', line, ex.metre) }], ex.metre);
      if (crested(ex) && highs(changed) !== highs(S)) continue; // the high point belongs to this return, or to another place
      S = changed; sung.push({ from: x.from, to: x.to, phrase: i });
    }
  });
  return sung.length ? { ...ex, notes: { ...ex.notes, S }, sung } : ex;

  function highs(list) { const m = attacks(list).map((n) => n.m), top = Math.max(...m); return `${top} ${m.filter((y) => y === top).length}`; }

  function leads(a, b) { return !a?.pitch || !b?.pitch || (Math.abs(midi(a.pitch) - midi(b.pitch)) <= 12 && !(Math.abs(dia(a.pitch) - dia(b.pitch)) === 1 && Math.abs(midi(a.pitch) - midi(b.pitch)) > 2)); }
  /** How many octaves higher the tune stands this time, or null if it is another tune: read from the notes at the changes of harmony. */
  function lift(t, shift) {
    const ups = new Set(H.filter((h) => cmp(h.start, t) >= 0 && cmp(h.start, add(t, bar)) < 0).map((h) => { const a = at(ex.notes.S, sub(h.start, shift))?.pitch, b = at(ex.notes.S, h.start)?.pitch; return a && b && pcKey(a) === pcKey(b) ? b.octave - a.octave : null; }));
    return ups.size === 1 ? [...ups][0] : null;
  }
  /** Has this bar the harmonies of the first time, so that its melody fits again? */
  function again(t, shift) {
    const part = (a) => H.filter((h) => cmp(h.start, add(a, bar)) < 0 && cmp(end(h), a) > 0), one = part(sub(t, shift)), two = part(t), from = sub(t, shift);
    const melody = ex.notes.S.filter((n) => cmp(n.start, add(from, bar)) < 0 && cmp(end(n), from) > 0);
    return one.length === two.length && one.every((h, k) => h.bass === two[k].bass && pcKey(h.key.tonic) === pcKey(two[k].key.tonic) && h.key.mode === two[k].key.mode && (!k || eq(sub(h.start, from), sub(two[k].start, t)))) && melody.every((n) => n.role !== 'solo' && n.role !== 'suspension'
      && (!n.pitch || one.every((h, k) => cmp(h.start, end(n)) >= 0 || cmp(end(h), n.start) <= 0 || !member(h, n.pitch) || member(two[k], n.pitch))));
  }
}

/** Writes the changes into the stretches that singReturn has put back: in each phrase every kind at most once, on different notes with another note between them. The closes are written already and stay.
 *  @param {object} ex after writeCloses @param {{from: number[], to: number[]}[]} regions the closes @returns {{ex: object, figures: object[]}} `figures`: what was written, as spans */
export function dressReturn(ex, c, regions) {
  const { sung = [], harmonies: H } = ex, bar = METRES[ex.metre].bar, figures = [];
  let S = ex.notes.S;
  const cap = crested(ex) ? Math.max(...attacks(S).map((n) => n.m)) : Infinity;
  for (const phrase of new Set(sung.map((x) => x.phrase))) S = written(S, sung.filter((x) => x.phrase === phrase), phrase);
  return { ex: { ...ex, notes: { ...ex.notes, S } }, figures };

  function written(plain, stretches, seed) {
    const beat = compoundOf(ex.metre) ? 1.5 : 1, r = rng(ex.settings.seed ?? 0, 'sung return', seed, c.turn), quick = speedOf(ex) * 8 > 10 ? frac(1, 4) : frac(1, 8), used = new Set(), out = plain.map((n) => [{ ...n, join: n.tieStop }]);
    const spots = plain.map((n, k) => ({ n, k, next: plain[k + 1] ?? null, prev: plain[k - 1] ?? null })).filter(({ n, next }) => n.pitch && !n.with && next?.pitch && stretches.some((x) => cmp(n.start, x.from) >= 0 && cmp(end(n), x.to) <= 0) && !regions.some((x) => cmp(n.start, x.to) < 0 && cmp(end(n), x.from) >= 0));
    const free = ({ k }) => ![k - 1, k, k + 1].some((x) => used.has(x)), place = (n) => toNumber(mod(n.start, bar)), chord = (t) => H.findLast((h) => cmp(h.start, t) <= 0);
    const put = (kind, list, make) => {
      if (kind && !c.patterns.includes(kind)) return;
      for (const x of list.map((y) => [r.next(), y]).sort((a, b) => a[0] - b[0]).map((y) => y[1])) {
        const line = free(x) && make(x);
        if (!line) continue;
        out[x.k] = line; used.add(x.k);
        if (kind) figures.push({ from: x.n.start, to: end(x.n), pattern: kind, voices: ['S'], place: 'return' });
        return;
      }
    };
    const parts = (n, list) => { let t = n.start; return list.map(([dur, pitch, role], k) => { const h = chord(t), y = { start: t, dur, pitch, harmony: h.id, role: role ?? (pitch ? (member(h, pitch) ? 'chord' : 'passing') : 'rest'), join: !k && n.tieStop }; t = add(t, dur); return y; }); };
    const clean = (list, next) => { const low = (t) => at(ex.notes.B, t)?.pitch, all = [...list, next]; return all.every((y, k) => !k || !y.pitch || !all[k - 1].pitch || !parallel(all[k - 1].pitch, low(all[k - 1].start), y.pitch, low(y.start))); };
    // the run: falls into the next note, or early in the bar back into its own note; in semitones, in the scale, in broken steps or thirds, through the chord, or with a turn at the top
    const still = (n) => sub(n.dur, frac(1, 2)), SHAPES = {
      semitones: (goal, count, h) => Array.from({ length: count }, (_, k) => spelled(midi(goal) + count - k, h)),
      scale: (goal, count, h) => Array.from({ length: count }, (_, k) => scaleNote(goal, count - k, h, false)),
      steps: (goal, count, h) => Array.from({ length: count }, (_, k) => scaleNote(goal, count / 2 - (k >> 1) + (k % 2 ? 1 : 0), h, false)), // down one, back a step
      thirds: (goal, count, h) => Array.from({ length: count }, (_, k) => scaleNote(goal, count / 2 + 1 - (k >> 1) - (k % 2 ? 2 : 0), h, false)), // down a third, up a step
      chord: (goal, count, h) => { const above = Array.from({ length: 3 * count }, (_, k) => scaleNote(goal, k + 1, h, false)).filter((p) => member(h, p)); return above.slice(0, count).reverse(); },
      turned: (goal, count, h) => [1, 2, 1, 0].map((k) => scaleNote(spelled(midi(goal) + count - 3, h), k - 1, h, false)).slice(0, 3).concat(Array.from({ length: count - 3 }, (_, k) => spelled(midi(goal) + count - 3 - k, h))),
    };
    put('fioritura', spots.filter(({ n }) => toNumber(n.dur) >= beat && !n.tieStart && midi(n.pitch) < cap), ({ n, next }) => {
      const quick = speedOf(ex) * 8 > 14 ? frac(1, 4) : frac(1, 8), mixed = (list) => list.map((x) => [r.next(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      const ways = mixed(Object.keys(SHAPES).flatMap((kind) => [false, false, true].flatMap((early) => [12, 8, 6, 4].map((count) => ({ kind, early, count })))));
      for (const { kind, early, count } of [...ways.filter((x) => x.count > 4), ...ways.filter((x) => x.count === 4)]) { // four notes fit nearly everywhere: only where no longer run does
        const goal = early ? n.pitch : next.pitch, size = mul(quick, frac(count)), lead = early ? frac(1, 2) : sub(n.dur, size), tail = sub(sub(n.dur, lead), size);
        if (cmp(size, still(n)) > 0 || (count * toNumber(quick)) % 0.5 || (early && toNumber(tail) < 0.5) || (!early && place(n) + toNumber(n.dur) <= toNumber(bar) / 2)) continue;
        const h = chord(add(n.start, lead)), run = SHAPES[kind](goal, count, h), top = run[0], jump = midi(top) - midi(n.pitch);
        if (jump <= 0 || jump > 12 || jump === 6 || !member(h, top) || run.some((p) => midi(p) > RANGES.S[1] + 3 || midi(p) >= cap) || run.some((p, k) => k && (samePitch(p, run[k - 1]) || (Math.abs(dia(p) - dia(run[k - 1])) === 1 && Math.abs(midi(p) - midi(run[k - 1])) > 2)))) continue;
        const list = parts(n, [[lead, n.pitch, n.role], ...run.map((p) => [quick, p]), ...(early ? [[tail, n.pitch]] : [])]);
        if (clean(list, next)) return list;
      }
      return null;
    });
    // the turn: the note sounds first, then its neighbours lead into the next one
    put('turn_late', spots.filter(({ n, next }) => toNumber(n.dur) >= beat && !n.tieStart && !samePitch(n.pitch, next.pitch)), ({ n, next }) => {
      const size = toNumber(n.dur) >= 2 * beat ? frac(1, 4) : quick, h = chord(sub(end(n), size)), step = (k, up) => scaleNote(n.pitch, k, h, up), list = parts(n, [[sub(n.dur, mul(size, [4, 1])), n.pitch, n.role], [size, step(1, false)], [size, n.pitch], [size, step(-1, true)], [size, n.pitch]]);
      return toNumber(list[0].dur) >= 0.5 && Math.abs(midi(list[1].pitch) - midi(n.pitch)) < 3 && midi(list[1].pitch) < cap && midi(n.pitch) < cap && clean(list, next) ? list : null;
    });
    // the late note: a short breath where the tune is expected
    put(null, spots.filter(({ n, prev }) => prev?.pitch && !n.tieStop && toNumber(n.dur) >= 1 && mod(n.start, compoundOf(ex.metre) ? [3, 2] : [1, 1])[0] === 0), ({ n }) => parts(n, [[frac(1, 2), null], [sub(n.dur, [1, 2]), n.pitch, n.role]]));
    return writeVoice('S', out.flat(), ex.metre);
  }
}
