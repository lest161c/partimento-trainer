// Tools of the textures for the piano: the harmonies as stretches, the octave of each bass note, chords for one hand, arpeggios. SPEC-PRACTICE.md, section 1.1.
import { METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { chordOf, chordPcs } from '../shared/chord.js';
import { degreePc, midi, pcDegree, samePitch } from '../shared/pitch.js';
import { pieces } from '../realise/rhythm.js';
import { at, earlier, end } from './parts.js';
import { pcsFor } from './piano-clean.js';

export const LOW = 33, GAP = 3, CEILING = 67, DEEP = 48; // lowest bass note; distance to the melody; highest note of the left hand; below DEEP thirds are mud
export const HALF = [1, 2], semi = (p) => midi({ ...p, octave: 4 }) % 12;
export const raise = (p, n) => (n ? { ...p, octave: p.octave + n } : p), clone = (p) => ({ step: p.step, alter: p.alter, octave: p.octave });
/** All places of a note between two limits. */
export function places(pc, from, to) {
  const out = [];
  for (let octave = 0; octave < 8; octave++) { const p = { step: pc.step, alter: pc.alter, octave }, m = midi(p); if (m >= from && m <= to) out.push(p); }
  return out;
}

/** The keys that a line holds between two moments. */
export const keysOf = (line, a, b) => line.filter((n) => n.pitch && cmp(n.start, b) < 0 && cmp(end(n), a) > 0).flatMap((n) => [n.pitch, ...(n.with ?? [])].map(midi));
/** The stretches with one harmony, cut at the bar lines: bass, notes of the chord, melody above. `closing`: a dominant that leads to its tonic. `null` for the harmony: nothing to break, stays as written. */
export function stretches(ex, until, S) {
  const { notes, harmonies, metre } = ex, bar = METRES[metre].bar, out = [];
  let t = [0, 1], bass = null;
  const plain = (a, b) => { if (cmp(b, a) > 0) out.push({ start: a, stop: b, h: null }); };
  harmonies.forEach((h, i) => {
    plain(t, h.start); t = end(h);
    const note = at(notes.B, h.start), whole = chordPcs(h), drone = tender(h, whole);
    if (cmp(h.start, until) >= 0 || !note?.pitch || semi(note.pitch) !== semi(whole[0]) || note.role === 'solo') return plain(h.start, t);
    for (let a = h.start; cmp(a, t) < 0;) {
      const b = earlier(t, add(sub(a, mod(a, bar)), bar)), pcs = ex.settings?.language === 'romantic' ? pcsFor(h, S, a, b) : whole, over = drone ? pcs.slice(1) : pcs, above = keysOf(S, a, b), next = harmonies[i + 1];
      const held = Boolean(bass && samePitch(bass, note.pitch) && at(notes.B, a)?.tieStop && !eq(a, note.start));
      out.push({ romantic: ex.settings?.language === 'romantic', start: a, stop: b, h, pcs, over, bass: note.pitch, held: held || (h.held && cmp(a, h.start) === 0) || cmp(a, h.start) > 0, first: eq(a, h.start), top: above.length ? Math.min(...above) : 72, peak: above.length ? Math.max(...above) : 72, sounds: at(notes.S, a)?.pitch ?? null, goes: notes.S.findLast((n) => n.pitch && cmp(n.start, b) < 0)?.pitch ?? null, before: notes.S.findLast((n) => cmp(n.start, a) < 0)?.pitch ?? null, closing: h.bass === '5' && Boolean(next) && (semi(chordPcs(next)[0]) - semi(pcs[0]) + 12) % 12 === 5, last: i === harmonies.length - 1 && eq(b, t) });
      bass = note.pitch; a = b;
    }
    return undefined;
  });
  plain(t, ex.length);
  return out;
}
/** A bass that wants to move, and so must not be doubled: the leading note of the key or of an applied dominant, or the seventh of its chord. */
export function tender(h, pcs) {
  const chord = chordOf(pcs), low = pcs[0];
  if (!chord) return false;
  const n = number({ pcs }, low), up = (semi(low) - semi(degreePc(h.key, '1')) + 12) % 12, major = chord.quality === 'major';
  return n === 7 || up === 11 || h.bass.startsWith('#') || (n === 3 && major && /^7/.test(chord.suffix)) || (n === 1 && chord.suffix === '°7');
}
/** Does a low note after another one go in fifths or octaves with the melody? */
export function parallel(x, low, before) {
  if (!x.before || !x.sounds) return false;
  const a = midi(x.before), b = midi(x.sounds), gap = (b - low) % 12;
  return (gap === 0 || gap === 7) && gap === (a - before) % 12 && (b - a) * (low - before) > 0;
}
/** The octave of each bass note: near `centre`, the last one low, without tearing steps apart; a fifth may stand for a fourth. `from` and `to` are the wished range, `room` the space wanted below the melody. The cheapest way through the piece. */
export function registers(list, { centre, shifts, from = LOW, to = 127, room = 0, span = 0, lowest = LOW, rest = false }) {
  const more = rest && !shifts.includes(-2) ? [...shifts, -2] : shifts; // the last bass may go deeper still
  let ways = [{ cost: 0, path: [], bass: null }];
  for (const x of list) {
    if (!x.h) { ways = ways.map((w) => ({ ...w, bass: null })); continue; }
    const own = midi(x.bass), floor = rest && x.last ? 28 : lowest, next = (x.last ? more : shifts).map((s) => [s, own + 12 * s]).filter(([s, m]) => !s || (m >= floor && m < x.top - (span ? 2 : 7))).map(([s, m]) => {
      const cost = (w) => { if (w.bass === null) return w.cost; const wide = Math.abs(m - w.bass), step = Math.abs(own - w.own); return w.cost + (x.last && rest && wide % 12 === step % 12 ? 1 : wide > step ? (step <= 2 ? 9 : wide <= 7 ? 0.5 : 3) : 0) + (wide > 12 ? 4 : 0) + (parallel(x, m, w.bass) ? 8 : 0); };
      const best = ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      return { cost: cost(best) + Math.abs(m - centre) * 0.25 + (m < (x.last ? floor : from) || m > to ? 12 : 0) + (x.top - m < room ? 4 : 0) + (x.last ? m * 0.25 : 0) + (rest && x.last && m > (span ? 45 : 39) ? 12 : 0) + (span ? (x.sounds ? Math.max(0, midi(x.sounds) - m - (x.last ? 127 : span)) * 3 : 0) + (m > x.top - 3 ? 60 : 0) : 0), bass: m, own, path: [...best.path, s] };
    });
    ways = next;
  }
  const { path } = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
  let k = 0;
  for (const x of list) if (x.h) x.low = raise(x.bass, path[k++]);
}
/** Which hand takes the inner notes? One answer for a whole phrase: the right one if the melody lies high enough above. */
export function hands(ex, list) {
  const bar = METRES[ex.metre].bar, phrases = ex.form?.phrases ?? [], of = (x) => { const i = phrases.findIndex((p) => cmp(p.start, x.start) <= 0 && cmp(p.end, x.start) > 0); return i < 0 ? `bar ${Math.floor(toNumber(div(x.start, bar)) / 4)}` : i; };
  for (const phrase of Map.groupBy(list.filter((x) => x.h), of).values()) {
    const tops = phrase.map((x) => x.top).sort((a, b) => a - b), high = tops[tops.length >> 2] >= 66;
    for (const x of phrase) x.high = high;
  }
}
/** The right hand takes inner notes only where it reaches a sixth of room below the melody without letting go of its highest note. */
export const reaches = (x, c) => x.high && x.top - GAP - Math.max(52, x.peak - c.reach) >= 8;
/** A chord in open position upwards from the bass: the fifth or sixth, the tenth, then on in thirds and fourths. */
export function ladder(x, top) {
  const bass = midi(x.low), used = new Set([semi(x.low)]), out = [x.low], goals = [7, 15.5], sung = x.sounds && semi(x.sounds), lead = x.sounds && /[#b7]/.test(pcDegree(x.h.key, x.sounds));
  for (let last = bass; ;) {
    const goal = goals[out.length - 1], pool = x.over.flatMap((pc) => places(pc, last + (out.length > 1 ? 2 : 5), Math.min(top, last + (out.length > 1 ? 10 : 16))));
    if (!pool.length) break;
    const cost = (p) => (goal ? Math.abs(midi(p) - bass - goal) : Math.abs(midi(p) - last - 4) * 0.6) + (used.has(semi(p)) ? 3 : 0) + (semi(p) === sung ? (lead ? 3 : 0.5) : 0) + (out.length > 1 && number(x, p) === 5 ? 2.5 : 0) - (out.length > 1 && !used.has(semi(p)) && semi(p) !== sung && /[#b]/.test(pcDegree(x.h.key, p)) ? 3 : 0);
    const p = pool.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    out.push(p); used.add(semi(p)); last = midi(p);
  }
  return out;
}
/** Below a low melody the ladder may come close to it: better than none. */
export function climb(x) { const tones = ladder(x, Math.min(x.top - GAP, CEILING)); return tones.length > 2 ? tones : ladder(x, Math.min(x.top - 1, CEILING)); }
/** Up from the bass and back; long waves do not touch the bass again. They reach as high as the chord needs to be complete. */
export function wave(n, tones, x) {
  if (tones.length < 2) return Array(n).fill(0);
  let peak = Math.min(tones.length - 1, n <= 3 ? n - 1 : n >> 1);
  const lacks = (k) => x.pcs.some((pc) => !tones.slice(0, k + 1).some((p) => semi(p) === semi(pc)) && (!x.sounds || semi(x.sounds) !== semi(pc)) && tones.some((p) => semi(p) === semi(pc)));
  while (peak < Math.min(tones.length, n) - 1 && lacks(peak)) peak++;
  if (peak === 1) return Array.from({ length: n }, (_, k) => k % 2);
  const out = [0];
  for (let k = 0, dir = 1; out.length < n;) { k += dir; out.push(k); if (k === peak) dir = -1; else if (k === 1) dir = 1; }
  return out;
}
/** A chord struck together, within one hand: complete, close to the chord before, no crowd in the depth. `under` = the bass, if the hand holds it as well; `alone` = the bass does not sound, the chord must tell the whole harmony. */
export function grip(x, { from, to, size, reach, near, centre, under = null, alone = false, deep = null, cling = 0.25, thin = 2.5, not = null }) {
  const single = x.over !== x.pcs, pool = (alone ? x.pcs : x.over).filter((pc) => semi(pc) !== not).flatMap((pc) => places(pc, from, to)).sort((a, b) => midi(a) - midi(b)), lead = x.sounds && /[#b7]/.test(pcDegree(x.h.key, x.sounds)) ? 4 : 0.6;
  let best = null;
  const judge = (set) => {
    const m = set.map(midi), all = under ? [midi(under), ...m] : m, have = new Set([...(alone ? [] : [semi(x.low)]), ...(x.sounds ? [semi(x.sounds)] : []), ...set.map(semi)]);
    let cost = (size - set.length) * thin + (!under && set.length === 1 ? 4 : 0);
    x.pcs.forEach((pc) => { if (!have.has(semi(pc))) cost += number(x, pc) === 5 ? 2 : 6; });
    for (let i = 1; i < all.length; i++) { const gap = all[i] - all[i - 1]; if (gap <= 2) cost += x.romantic && all[i - 1] < 59 ? 9 : gap === 1 ? 5 : 1.5; else if (gap === 3 && all[i - 1] < 48) cost += 1; if (all[i - 1] < 48 && gap < 7) cost += (all[i - 1] < 43 ? 1.2 : 0.4) * (7 - gap); }
    for (const p of set) { if (x.sounds && semi(p) === semi(x.sounds)) cost += lead; if (semi(p) === semi(x.low)) cost += alone ? 0 : 1; }
    if (alone && semi(set[0]) !== semi(x.low)) cost += 1;
    if (x.romantic && x.closing && !under && x.goes && semi(set[0]) === semi(x.goes)) cost += 3; // the lowest note of the chord would go into the tonic in octaves with the melody
    if (single && set.filter((p) => semi(p) === semi(x.low)).length > 1) cost += 20;
    if (deep !== null && parallel(x, m[0], deep)) cost += 4;
    if (new Set(set.map(semi)).size < set.length) cost += 1.5;
    if (near?.length) cost += cling * m.reduce((a, v) => a + Math.min(...near.map((n) => Math.abs(n - v))), 0);
    cost += 0.12 * Math.abs((m[0] + m.at(-1)) / 2 - centre);
    if (!best || cost < best.cost) best = { cost, set };
  };
  const grow = (set, i) => {
    if (set.length) judge(set);
    if (set.length < size) for (let k = i; k < pool.length; k++) if (midi(pool[k]) - midi(under ?? set[0] ?? pool[k]) <= reach) grow([...set, pool[k]], k + 1);
  };
  grow([], 0);
  return best?.set ?? [];
}
/** The same chord with one voice at the next note of the harmony: what repeats for long moves inside. Where no place is free the top note is left out; empty for a bare pair. */
export function sway(x, chord, { from, to, reach, way = 1 }) {
  const m = chord.map(midi), out = [];
  for (let i = m.length - 1; i >= 0; i--) for (const pc of x.over) for (const p of places(pc, from, to)) {
    const set = chord.map((q, k) => (k === i ? p : q)).sort((a, b) => midi(a) - midi(b)), n = set.map(midi), d = midi(p) - m[i];
    if (!d || m.includes(midi(p)) || Math.abs(d) > 7 || n.at(-1) - n[0] > reach || n.some((v, k) => k && v - n[k - 1] < 3)) continue;
    out.push({ set, cost: Math.abs(Math.abs(d) - 3) * 0.5 + 6 * Math.max(0, lacking(x, set) - lacking(x, chord)) + (Math.sign(d) === way ? 0 : 1) + (i === m.length - 1 ? 0 : i ? 0.5 : 1) });
  }
  return out.length ? out.reduce((a, b) => (b.cost < a.cost ? b : a)).set : chord.length > 2 ? chord.slice(0, -1) : [];
}
/** How many notes of the harmony, but for its fifth, neither the bass nor the melody nor these have. */
export const lacking = (x, set) => { const heard = new Set([x.low, ...set, ...(x.sounds ? [x.sounds] : [])].map(semi)); return x.pcs.filter((pc) => !heard.has(semi(pc)) && number(x, pc) !== 5).length; };
/** The inner notes for the hand that has them in this phrase; if they are not complete there, for the left one. */
export function between(x, c, right, left) {
  const near = { size: 3, near: c.near }, high = reaches(x, c), first = high ? grip(x, { ...near, ...right }) : [];
  if (high && !lacking(x, first) && (!c.romantic || first.length > 1)) return ['A', first];
  const low = midi(x.low), second = grip(x, { ...near, from: Math.max(low + (low < DEEP ? 7 : 3), 45), to: Math.min(x.top - GAP, 64), centre: 56, ...left });
  const own = first.length && lacking(x, first) <= lacking(x, second) && !(c.romantic && first.length < 2 && second.length > 1) ? ['A', first] : ['T', second];
  if (!c.romantic || own[1].length > 1) return own;
  const wide = grip(x, { from: low + (low < DEEP ? 7 : 3), to: Math.min(x.top - 1, CEILING), size: 3, reach: 12, near: null, centre: Math.max(55, x.top - 9) }); // one note is no chord: the left hand looks further down and closer to the melody
  return wide.length > own[1].length ? ['T', wide] : own;
}
/** Bass and chord struck together where no time is left for one after the other. The bass stands an octave higher if the hand cannot reach the third from the low one. */
export function full(x, c, size = 2) {
  let best = null;
  for (const bass of [x.low, raise(x.low, 1)].filter((p, i) => !i || midi(p) < Math.min(60, x.top - 6))) {
    const low = midi(bass), set = grip(x, { from: low + (low < DEEP ? 7 : 3), to: Math.min(x.top - 2, CEILING), size, reach: c.reach, near: c.near, centre: low + 9, under: bass });
    const lacks = lacking(x, set);
    if (!best || lacks < best.lacks) best = { lacks, list: [bass, ...set] };
  }
  return best.list;
}
export const number = (x, pc) => { const root = (x.closing ? null : chordOf(x.pcs)?.root) ?? x.pcs[0]; return ((('CDEFGAB'.indexOf(pc.step) - 'CDEFGAB'.indexOf(root.step) + 7) % 7) + 1); };
/** The fifth of a chord in root position, below the bass or above it: the other bass note of a dance. */
export function fifthOf(x, above = false) {
  const root = chordOf(x.pcs)?.root, five = x.pcs.find((pc) => (semi(pc) - semi(x.low) + 12) % 12 === 7);
  if (!root || root.step !== x.low.step || root.alter !== x.low.alter || !five) return null;
  const m = midi(x.low);
  return (above ? null : places(five, Math.max(LOW, m - 5), m - 5)[0]) ?? places(five, m + 7, m + 7)[0] ?? null;
}

/** k rising notes out of a list, evenly spread, with as many different notes of the chord as there are; if the list holds fewer, up and down. */
export function run(x, list, k) {
  if (list.length < k) return Array.from({ length: k }, (_, i) => { const w = Math.max(1, 2 * (list.length - 1)), y = i % w; return list[Math.min(y, w - y)]; });
  const heard = new Set([semi(x.low), ...(x.sounds ? [semi(x.sounds)] : [])]), step = (midi(list.at(-1)) - midi(list[0])) / Math.max(1, k - 1);
  let best = null;
  const grow = (set, i) => {
    if (set.length === k) {
      const pcs = new Set(set.map(semi)), gaps = set.slice(1).map((p, j) => midi(p) - midi(set[j]));
      const cost = 0.12 * gaps.reduce((a, g) => a + (g - step) ** 2 / Math.max(3, step), 0) + 0.05 * (midi(set[0]) - midi(list[0]) + midi(list.at(-1)) - midi(set.at(-1))) - x.pcs.filter((pc) => pcs.has(semi(pc))).reduce((a, pc) => a + (heard.has(semi(pc)) ? 0.8 : 3), 0);
      if (!best || cost < best.cost) best = { cost, set };
      return;
    }
    for (let j = i; j <= list.length - (k - set.length); j++) grow([...set, list[j]], j + 1);
  };
  grow([], 0);
  return best.set;
}
/** Two notes are no arpeggio: the bass, then the rest of the chord together. */
export function short(x, c) {
  const set = grip(x, { from: midi(x.low) + 5, to: Math.min(x.top - GAP, CEILING), size: 3, reach: c.reach, near: null, centre: Math.max(52, midi(x.low) + 14) });
  c.put('B', 0, 1, [x.low]); c.put('B', 1, 1, set.length ? set : [x.low]);
}
/** How many notes move before the last chord is held: as many as leave one written value for the rest. */
export function moving(x, c, most) {
  const n = c.count(x), whole = (k) => pieces(c.metre.name, add(x.start, mul(c.length, frac(k))), mul(c.length, frac(n - k))).length === 1;
  return n < 4 ? 0 : [6, 4, 3, 2].find((k) => k <= Math.min(most, n >> 1) && whole(k)) ?? Math.min(most, n >> 1);
}
/** The last harmony: once upwards (and back, if there is time), then it comes to rest. */
export function roll(x, c, tones) {
  const n = c.count(x), k = moving(x, c, tones.length < 4 ? tones.length : 6), way = k > tones.length || k === 6 ? wave(k, tones, x) : [...tones.keys()].slice(0, k), near = tones.slice(1).filter((p) => midi(p) - midi(x.low) <= c.reach).slice(0, 2);
  way.forEach((i, j) => c.put('B', j, 1, [tones[i]]));
  c.put('B', k, n - k, [x.low, ...near]);
}
