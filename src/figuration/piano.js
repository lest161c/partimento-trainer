// Romantic textures for the piano: a low bass, a wide accompaniment above it and the melody on top. SPEC-PRACTICE.md, section 1.1.
// The melody stays as composed (some textures double it). The other voices are laid out anew from the notes of each harmony.
import { HAND_SPANS, METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { chordOf, chordPcs } from '../shared/chord.js';
import { degreePc, dia, midi, pcDegree, samePitch } from '../shared/pitch.js';
import { scaleNote } from '../realise/diminish.js';
import { pieces, writeVoice } from '../realise/rhythm.js';
import { loudReturn } from '../shared/returns.js';
import { FIGURATION_BY_ID } from './patterns.js';
import { playOf } from './scenes.js';
import { at, compoundOf, copy, earlier, end, later, speedOf } from './parts.js';

const LOW = 33, GAP = 3, CEILING = 67, DEEP = 48; // lowest bass note; distance to the melody; highest note of the left hand; below DEEP thirds are mud
const HALF = [1, 2], semi = (p) => midi({ ...p, octave: 4 }) % 12;
const raise = (p, n) => (n ? { ...p, octave: p.octave + n } : p), clone = (p) => ({ step: p.step, alter: p.alter, octave: p.octave });
/** All places of a note between two limits. */
function places(pc, from, to) {
  const out = [];
  for (let octave = 0; octave < 8; octave++) { const p = { step: pc.step, alter: pc.alter, octave }, m = midi(p); if (m >= from && m <= to) out.push(p); }
  return out;
}

/** The keys that a line holds between two moments. */
const keysOf = (line, a, b) => line.filter((n) => n.pitch && cmp(n.start, b) < 0 && cmp(end(n), a) > 0).flatMap((n) => [n.pitch, ...(n.with ?? [])].map(midi));
/** The stretches with one harmony, cut at the bar lines: bass, notes of the chord, melody above. `closing`: a dominant that leads to its tonic. `null` for the harmony: nothing to break, stays as written. */
function stretches(ex, until, S) {
  const { notes, harmonies, metre } = ex, bar = METRES[metre].bar, out = [];
  let t = [0, 1], bass = null;
  const plain = (a, b) => { if (cmp(b, a) > 0) out.push({ start: a, stop: b, h: null }); };
  harmonies.forEach((h, i) => {
    plain(t, h.start); t = end(h);
    const note = at(notes.B, h.start), pcs = chordPcs(h), over = tender(h, pcs) ? pcs.slice(1) : pcs; // `over` = what may stand above the bass
    if (cmp(h.start, until) >= 0 || !note?.pitch || semi(note.pitch) !== semi(pcs[0]) || note.role === 'solo') return plain(h.start, t);
    for (let a = h.start; cmp(a, t) < 0;) {
      const b = earlier(t, add(sub(a, mod(a, bar)), bar)), above = keysOf(S, a, b), next = harmonies[i + 1];
      const held = Boolean(bass && samePitch(bass, note.pitch) && at(notes.B, a)?.tieStop && !eq(a, note.start));
      out.push({ start: a, stop: b, h, pcs, over, bass: note.pitch, held: held || (h.held && cmp(a, h.start) === 0) || cmp(a, h.start) > 0, first: eq(a, h.start), top: above.length ? Math.min(...above) : 72, peak: above.length ? Math.max(...above) : 72, sounds: at(notes.S, a)?.pitch ?? null, before: notes.S.findLast((n) => cmp(n.start, a) < 0)?.pitch ?? null, closing: h.bass === '5' && Boolean(next) && (semi(chordPcs(next)[0]) - semi(pcs[0]) + 12) % 12 === 5, last: i === harmonies.length - 1 && eq(b, t) });
      bass = note.pitch; a = b;
    }
    return undefined;
  });
  plain(t, ex.length);
  return out;
}
/** A bass that wants to move, and so must not be doubled: the leading note of the key or of an applied dominant, or the seventh of its chord. */
function tender(h, pcs) {
  const chord = chordOf(pcs), low = pcs[0];
  if (!chord) return false;
  const n = number({ pcs }, low), up = (semi(low) - semi(degreePc(h.key, '1')) + 12) % 12, major = chord.quality === 'major';
  return n === 7 || up === 11 || h.bass.startsWith('#') || (n === 3 && major && /^7/.test(chord.suffix)) || (n === 1 && chord.suffix === '°7');
}
/** Does a low note after another one go in fifths or octaves with the melody? */
function parallel(x, low, before) {
  if (!x.before || !x.sounds) return false;
  const a = midi(x.before), b = midi(x.sounds), gap = (b - low) % 12;
  return (gap === 0 || gap === 7) && gap === (a - before) % 12 && (b - a) * (low - before) > 0;
}
/** The octave of each bass note: near `centre`, the last one low, without tearing steps apart; a fifth may stand for a fourth. `from` and `to` are the wished range, `room` the space wanted below the melody. The cheapest way through the piece. */
function registers(list, { centre, shifts, from = LOW, to = 127, room = 0 }) {
  let ways = [{ cost: 0, path: [], bass: null }];
  for (const x of list) {
    if (!x.h) { ways = ways.map((w) => ({ ...w, bass: null })); continue; }
    const own = midi(x.bass), next = shifts.map((s) => [s, own + 12 * s]).filter(([s, m]) => !s || (m >= LOW && m < x.top - 7)).map(([s, m]) => {
      const cost = (w) => { if (w.bass === null) return w.cost; const wide = Math.abs(m - w.bass), step = Math.abs(own - w.own); return w.cost + (wide > step ? (step <= 2 ? 9 : wide <= 7 ? 0.5 : 3) : 0) + (wide > 12 ? 4 : 0) + (parallel(x, m, w.bass) ? 8 : 0); };
      const best = ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      return { cost: cost(best) + Math.abs(m - centre) * 0.25 + (m < from || m > to ? 12 : 0) + (x.top - m < room ? 4 : 0) + (x.last ? m * 0.25 : 0), bass: m, own, path: [...best.path, s] };
    });
    ways = next;
  }
  const { path } = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
  let k = 0;
  for (const x of list) if (x.h) x.low = raise(x.bass, path[k++]);
}
/** Which hand takes the inner notes? One answer for a whole phrase: the right one if the melody lies high enough above. */
function hands(ex, list) {
  const bar = METRES[ex.metre].bar, phrases = ex.form?.phrases ?? [], of = (x) => { const i = phrases.findIndex((p) => cmp(p.start, x.start) <= 0 && cmp(p.end, x.start) > 0); return i < 0 ? `bar ${Math.floor(toNumber(div(x.start, bar)) / 4)}` : i; };
  for (const phrase of Map.groupBy(list.filter((x) => x.h), of).values()) {
    const tops = phrase.map((x) => x.top).sort((a, b) => a - b), high = tops[tops.length >> 2] >= 66;
    for (const x of phrase) x.high = high;
  }
}
/** The right hand takes inner notes only where it reaches a sixth of room below the melody without letting go of its highest note. */
const reaches = (x, c) => x.high && x.top - GAP - Math.max(52, x.peak - c.reach) >= 8;
/** A chord in open position upwards from the bass: the fifth or sixth, the tenth, then on in thirds and fourths. */
function ladder(x, top) {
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
function climb(x) { const tones = ladder(x, Math.min(x.top - GAP, CEILING)); return tones.length > 2 ? tones : ladder(x, Math.min(x.top - 1, CEILING)); }
/** Up from the bass and back; long waves do not touch the bass again. They reach as high as the chord needs to be complete. */
function wave(n, tones, x) {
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
function grip(x, { from, to, size, reach, near, centre, under = null, alone = false, deep = null }) {
  const single = x.over !== x.pcs, pool = (alone ? x.pcs : x.over).flatMap((pc) => places(pc, from, to)).sort((a, b) => midi(a) - midi(b)), lead = x.sounds && /[#b7]/.test(pcDegree(x.h.key, x.sounds)) ? 4 : 0.6;
  let best = null;
  const judge = (set) => {
    const m = set.map(midi), all = under ? [midi(under), ...m] : m, have = new Set([...(alone ? [] : [semi(x.low)]), ...(x.sounds ? [semi(x.sounds)] : []), ...set.map(semi)]);
    let cost = (size - set.length) * 2.5 + (!under && set.length === 1 ? 4 : 0);
    x.pcs.forEach((pc) => { if (!have.has(semi(pc))) cost += number(x, pc) === 5 ? 2 : 6; });
    for (let i = 1; i < all.length; i++) { const gap = all[i] - all[i - 1]; if (gap <= 2) cost += gap === 1 ? 5 : 1.5; else if (gap === 3 && all[i - 1] < 48) cost += 1; if (all[i - 1] < 48 && gap < 7) cost += (all[i - 1] < 43 ? 1.2 : 0.4) * (7 - gap); }
    for (const p of set) { if (x.sounds && semi(p) === semi(x.sounds)) cost += lead; if (semi(p) === semi(x.low)) cost += alone ? 0 : 1; }
    if (alone && semi(set[0]) !== semi(x.low)) cost += 1;
    if (single && set.filter((p) => semi(p) === semi(x.low)).length > 1) cost += 20;
    if (deep !== null && parallel(x, m[0], deep)) cost += 4;
    if (new Set(set.map(semi)).size < set.length) cost += 1.5;
    if (near?.length) cost += 0.25 * m.reduce((a, v) => a + Math.min(...near.map((n) => Math.abs(n - v))), 0);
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
/** How many notes of the harmony, but for its fifth, neither the bass nor the melody nor these have. */
const lacking = (x, set) => { const heard = new Set([x.low, ...set, ...(x.sounds ? [x.sounds] : [])].map(semi)); return x.pcs.filter((pc) => !heard.has(semi(pc)) && number(x, pc) !== 5).length; };
/** The inner notes for the hand that has them in this phrase; if they are not complete there, for the left one. */
function between(x, c, right, left) {
  const near = { size: 3, near: c.near }, high = reaches(x, c), first = high ? grip(x, { ...near, ...right }) : [];
  if (high && !lacking(x, first)) return ['A', first];
  const low = midi(x.low), second = grip(x, { ...near, from: Math.max(low + (low < DEEP ? 7 : 3), 45), to: Math.min(x.top - GAP, 64), centre: 56, ...left });
  return first.length && lacking(x, first) <= lacking(x, second) ? ['A', first] : ['T', second];
}
/** Bass and chord struck together where no time is left for one after the other. The bass stands an octave higher if the hand cannot reach the third from the low one. */
function full(x, c, size = 2) {
  let best = null;
  for (const bass of [x.low, raise(x.low, 1)].filter((p, i) => !i || midi(p) < Math.min(60, x.top - 6))) {
    const low = midi(bass), set = grip(x, { from: low + (low < DEEP ? 7 : 3), to: Math.min(x.top - 2, CEILING), size, reach: c.reach, near: c.near, centre: low + 9, under: bass });
    const lacks = lacking(x, set);
    if (!best || lacks < best.lacks) best = { lacks, list: [bass, ...set] };
  }
  return best.list;
}
const number = (x, pc) => { const root = (x.closing ? null : chordOf(x.pcs)?.root) ?? x.pcs[0]; return ((('CDEFGAB'.indexOf(pc.step) - 'CDEFGAB'.indexOf(root.step) + 7) % 7) + 1); };
/** The fifth of a chord in root position, below the bass or above it: the other bass note of a dance. */
function fifthOf(x, above = false) {
  const root = chordOf(x.pcs)?.root, five = x.pcs.find((pc) => (semi(pc) - semi(x.low) + 12) % 12 === 7);
  if (!root || root.step !== x.low.step || root.alter !== x.low.alter || !five) return null;
  const m = midi(x.low);
  return (above ? null : places(five, Math.max(LOW, m - 5), m - 5)[0]) ?? places(five, m + 7, m + 7)[0] ?? null;
}

/** The figure of each texture. A figure writes the notes of one stretch: `put(voice, from, length, pitches)`; what is left open are rests. */
const FIGURES = {
  /** One line from the low bass up through the chord and back. */
  wave(x, c) {
    const tones = climb(x), n = c.count(x), size = Math.round(c.group / c.unit);
    if (x.last) return roll(x, c, tones);
    if (n === 1) return c.put('B', 0, 1, [x.low, ...tones.slice(1, 3).filter((p) => midi(p) - midi(x.low) <= c.reach)]);
    if (tones.length < 2) return c.put('B', 0, n, [x.low]);
    if (n === 2) return short(x, c);
    for (let from = 0; from < n; from += size) { const k = Math.min(size, n - from); wave(k, tones, x).forEach((i, j) => c.put('B', from + j, 1, [tones[i]])); }
  },
  /** Bass and melody are held, a broken chord moves between them in one band, a third or more below the melody, for a phrase in the same hand. */
  inner(x, c) {
    const n = c.count(x), size = Math.round(c.group / c.unit);
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    const [v, tones] = between(x, c, { from: Math.max(52, x.peak - c.reach, midi(x.low) + 3), to: x.top - GAP, reach: 12, centre: x.top - 8 }, { reach: 12 });
    c.put('B', 0, n, [x.low]);
    if (!tones.length) return;
    c.near = tones.map(midi);
    if (x.last) { const k = tones.length > 1 ? moving(x, c, tones.length) : 0; for (let i = 0; i < k; i++) c.put(v, i, 1, [tones[i]]); c.put(v, k, n - k, tones); return; }
    const far = v === 'T' && midi(tones[0]) - midi(x.low) > c.reach; // too far to be struck with the bass
    if (n === 2 && tones.length > 1) { if (!far) c.put(v, 0, 1, [tones[0]]); c.put(v, 1, 1, far ? tones : tones.slice(1)); return; }
    const turn = tones.length > 2 ? (size % 3 ? [0, 1, 2, 1] : [0, 1, 2, 1, 2, 1]) : [0, 1];
    for (let k = far ? 1 : 0; k < n; k++) c.put(v, k, 1, [tones[Math.min(tones.length - 1, turn[(k % size) % turn.length])]]);
  },
  /** The bass alone, then its chord repeated softly from C3 upwards, well below the melody. */
  repeated(x, c) {
    const n = c.count(x), size = Math.round(c.group / c.unit), to = Math.min(x.top - GAP, 64), hand = (from) => grip(x, { from, to, size: 3, reach: Math.min(12, c.reach), near: c.near, centre: 55 });
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    let chord = hand(Math.max(midi(x.low) + 3, DEEP));
    if (chord.length < 2) { const lower = hand(midi(x.low) + (midi(x.low) < DEEP ? 7 : 3)); if (lower.length > chord.length) chord = lower; }
    if (!chord.length) return c.put('B', 0, n, [x.low]);
    c.near = chord.map(midi);
    if (x.last) { c.put('B', 0, 1, [x.low]); return c.put('B', 1, n - 1, chord); }
    for (let k = 0; k < n; k++) c.put('B', k, 1, k % size ? chord : [x.low]);
  },
  /** A low bass note on the strong beat, close chords from C3 upwards on the others, whatever the harmony does: if it changes inside the bar,
   *  the chords follow it, only a dominant before its tonic strikes a new bass. Every second bar of a harmony that lasts takes the fifth in the bass. With `toll` the bass strikes octaves and fifths. */
  dance(x, c, f) {
    const n = c.count(x), beat = c.compound ? 1 : Math.round(1 / c.unit), cycle = c.compound ? 3 : c.metre.beats % 3 === 0 ? 3 * beat : 2 * beat, from = Math.round(toNumber(mod(x.start, c.metre.bar)) / c.unit);
    const to = Math.min(x.top - 2, CEILING), alone = !x.held && from % cycle > 0, hand = (o = {}) => grip(x, { from: Math.max(midi(x.low) + (midi(x.low) < DEEP ? 5 : 3), DEEP), to, size: 3, reach: Math.min(12, c.reach), near: c.near, centre: 57, alone, deep: alone ? c.deep : null, ...o });
    let chord = hand();
    if (chord.length < 2) { const lower = hand({ from: midi(x.low) + 3 }); if (lower.length > chord.length) chord = lower; } // little room below a low melody
    const again = x.first && !x.held ? 0 : ++c.bars, five = fifthOf(x), up = fifthOf(x, true), octave = raise(x.low, 1), wide = (p) => p && midi(p) < x.top - 2 && midi(p) - midi(x.low) <= c.reach;
    if (x.first && !x.held) c.bars = 0;
    if (chord.length) c.near = chord.map(midi);
    const strike = (k) => {
      const turn = again && !c.compound ? again % 2 === 1 : ((from + k) / cycle) % 2 === 1;
      if (f.toll) return x.over !== x.pcs ? [x.low] : turn && wide(up) ? [x.low, up] : wide(octave) ? [x.low, octave] : [x.low];
      if (f.id === 'mazurka_low') return !turn && x.h.held === false && midi(x.low) >= 43 && wide(up) ? [x.low, up] : [turn && five && !x.closing && (k || x.held) ? five : x.low];
      return [turn && five && !x.closing && (k || x.held) && (again || c.compound || cycle === 2 * beat) ? five : x.low];
    };
    const upper = chord.length ? chord : [x.over === x.pcs && midi(x.low) < DEEP && midi(octave) < x.top ? octave : x.low];
    if (x.last) { const first = c.compound ? 3 : cycle === 2 * beat ? cycle : beat; if (n <= first) return c.put('B', 0, n, full(x, c)); c.put('B', 0, first, f.toll ? strike(0) : [x.low]); return c.put('B', first, n - first, upper); }
    const told = !lacking(x, []); // bass and melody say it all
    const even = f.hold || f.id === 'mazurka_low' && Math.floor(toNumber(div(x.start, c.metre.bar))) % 2 === 1;
    for (let k = 0; k < n;) {
      const place = (from + k) % cycle, len = Math.min(n - k, even && place === beat ? 2 * beat : beat - (place % beat)); // in every other bar of a mazurka the chord on the second beat is held; with `hold` in every bar
      if (!place || (!k && x.closing && x.first)) c.put('B', k, len, len === n && (place || !told) ? full(x, c, place ? 2 : 1) : strike(k));
      else {
        const high = c.compound && place === 2 && chord.length ? hand({ from: midi(chord[0]) + 1, near: null, centre: Math.min(to - 4, 62), size: 2 }) : null;
        c.put('B', k, len, high?.length === 2 ? high : upper);
      }
      k += len;
    }
  },
  /** Low bass, fifth, and two notes above that rock to and fro. */
  rocking(x, c) {
    const tones = climb(x), n = c.count(x), mid = tones[1] ?? x.low, two = tones.slice(2, 4).filter((p, i, l) => midi(p) - midi(l[0]) <= c.reach);
    const high = two.length ? two : [mid], turn = c.triple ? [[x.low], [mid], high, [mid], high, [mid]] : [[x.low], high, [mid], high];
    if (x.last) return roll(x, c, tones);
    if (n === 2) return short(x, c);
    for (let k = 0; k < n; k++) c.put('B', k, 1, turn[k % turn.length]);
  },
  /** Bass and melody on the beat, the chord after it. */
  after(x, c) {
    const n = c.count(x);
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    const [v, chord] = between(x, c, { from: Math.max(52, x.peak - c.reach, midi(x.low) + 3), to: x.top - GAP, reach: c.reach, centre: x.top - 8 }, { reach: c.reach });
    c.put('B', 0, n, [x.low]);
    if (!chord.length) return;
    c.near = chord.map(midi);
    if (x.last) return c.put(v, n > 1 ? 1 : 0, Math.max(1, n - 1), chord);
    const from = Math.round(toNumber(x.start) / c.unit), beat = c.compound ? 3 : 2;
    for (let k = 0; k < n; k++) if ((from + k) % beat) c.put(v, k, 1, chord);
  },
  /** An arpeggio through both hands, from the bass up to the melody and down again. Every beat runs in one direction and in one hand. */
  sweep(x, c) {
    const n = c.count(x), tones = x.over.flatMap((pc) => places(pc, midi(x.low) + 5, x.top - GAP)).sort((a, b) => midi(a) - midi(b)), l = tones.length, beat = Math.round((c.compound ? 1.5 : 1) / c.unit), per = beat < 3 ? 2 * beat : beat;
    c.put('B', 0, n, [x.low]);
    if (!l) return;
    const hand = (m, high) => (Math.min(...m) < x.peak - c.reach ? 'T' : Math.min(...m) >= 53 && (high || Math.max(...m) > CEILING) ? 'A' : Math.max(...m) <= CEILING ? 'T' : m.reduce((a, v) => a + v, 0) / m.length >= 60 ? 'A' : 'T');
    const chord = (k) => { const set = grip(x, { from: midi(x.low) + 7, to: x.top - GAP, size: 3, reach: c.reach, near: null, centre: Math.min(64, x.top - 8) }), all = set.length ? set : tones.slice(-1); c.put(hand(all.map(midi), true), k, n - k, all); };
    if (n < 3) return n === 2 ? chord(1) : undefined;
    const play = (k, list, high) => { const v = hand(list.map(midi), high); list.forEach((p, i) => c.put(v, k + i, 1, [p])); };
    const whole = Math.ceil(n / per), begin = Math.round(toNumber(mod(x.start, c.metre.bar)) / c.unit / per), wide = l >= 2 * per - 1, near = tones.filter((p) => midi(p) <= CEILING), one = near.length > 2 ? near : tones, lower = wide ? tones.slice(0, l >> 1) : one, half = tones.slice(l >> 1), within = half.filter((p) => midi(p) >= x.peak - c.reach), upper = !wide ? one : within.length > 2 ? within : half; // what the right hand reaches
    if (x.last) { play(1, run(x, lower, Math.min(per, n) - 1), false); return n > per ? chord(per) : undefined; }
    for (let j = 0; j < whole; j++) {
      const k = j * per, len = Math.min(per, n - k), rest = j ? 0 : 1; // the first note is the bass itself
      const [list, down] = whole === 1 ? [one, begin % 2 === 1] : wide ? [[lower, false], [upper, false], [upper, true], [lower, true]][j % 4] : [one, j % 2 === 1], way = run(x, j && !wide && down && list.length > len ? list.slice(0, -1) : list, len - rest);
      play(k + rest, down ? way.reverse() : way, list === upper);
    }
  },
};
/** k rising notes out of a list, evenly spread, with as many different notes of the chord as there are; if the list holds fewer, up and down. */
function run(x, list, k) {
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
function short(x, c) {
  const set = grip(x, { from: midi(x.low) + 5, to: Math.min(x.top - GAP, CEILING), size: 3, reach: c.reach, near: null, centre: Math.max(52, midi(x.low) + 14) });
  c.put('B', 0, 1, [x.low]); c.put('B', 1, 1, set.length ? set : [x.low]);
}
/** How many notes move before the last chord is held: as many as leave one written value for the rest. */
function moving(x, c, most) {
  const n = c.count(x), whole = (k) => pieces(c.metre.name, add(x.start, mul(c.length, frac(k))), mul(c.length, frac(n - k))).length === 1;
  return n < 4 ? 0 : [6, 4, 3, 2].find((k) => k <= Math.min(most, n >> 1) && whole(k)) ?? Math.min(most, n >> 1);
}
/** The last harmony: once upwards (and back, if there is time), then it comes to rest. */
function roll(x, c, tones) {
  const n = c.count(x), k = moving(x, c, tones.length < 4 ? tones.length : 6), way = k > tones.length || k === 6 ? wave(k, tones, x) : [...tones.keys()].slice(0, k), near = tones.slice(1).filter((p) => midi(p) - midi(x.low) <= c.reach).slice(0, 2);
  way.forEach((i, j) => c.put('B', j, 1, [tones[i]]));
  c.put('B', k, n - k, [x.low, ...near]);
}

/** The melody with an octave above it, or below it if it lies high already; or with thirds and sixths below. Tied notes keep their partner. */
function doubled(ex, kind, from, to) {
  const S = ex.notes.S, sung = S.filter((n) => n.pitch), up = Math.max(...sung.map((n) => midi(n.pitch))) <= 86 ? 1 : -1, inside = (n) => n.pitch && n.role !== 'solo' && cmp(n.start, from) >= 0 && cmp(n.start, to) < 0;
  if (kind === 'octave') return partnered(S.map((n) => (inside(n) ? { ...n, with: [raise(clone(n.pitch), up)] } : n)));
  const chord = (n) => ex.harmonies.findLast((h) => cmp(h.start, n.start) <= 0), out = [];
  let way = -5, mate = null;
  S.forEach((n, i) => {
    if (!inside(n)) { mate = null; return out.push(n); }
    if (!n.tieStop) {
      const chain = [n]; for (let k = i; S[k].tieStart; k++) chain.push(S[k + 1]);
      const over = ex.harmonies.filter((h) => cmp(h.start, end(chain.at(-1))) < 0 && cmp(end(h), n.start) > 0), h = chord(n), member = (p) => over.every((y) => chordPcs(y).some((pc) => pc.step === p.step && pc.alter === p.alter));
      const good = (s) => { const p = scaleNote(n.pitch, s, h, false), gap = midi(n.pitch) - midi(p); return gap >= 3 && gap <= 9 && midi(p) >= 58 && (member(p) || (!member(n.pitch) && toNumber(n.dur) <= 0.5 && inKeyOf(h, p))) ? p : null; };
      const found = [way, way === -5 ? -2 : -5, -3].map((s) => [s, good(s)]).find(([, p]) => p);
      mate = found ? clone(found[1]) : null; if (found && found[0] !== -3) way = found[0];
    }
    return out.push(mate ? { ...n, with: [mate] } : n);
  });
  return partnered(out);
}
/** A held note keeps the partner it was struck with, also where the doubling begins or ends under it. */
function partnered(list) {
  const out = [];
  for (const n of list) { const p = out.at(-1), { with: own, ...bare } = n; out.push(!n.tieStop || !p?.tieStart ? n : p.with ? { ...bare, with: p.with } : own ? bare : n); }
  return out;
}
/** A tie must lead to the same keys; where the texture changes under it, the next note is struck again. */
function untied(list) {
  const keys = (n) => [n.pitch, ...(n.with ?? [])].map(midi).sort().join(), leads = (a, b) => Boolean(a?.tieStart && b?.tieStop && a.pitch && b.pitch && keys(a) === keys(b));
  return list.map((n, i) => ({ ...n, tieStart: leads(n, list[i + 1]), tieStop: leads(list[i - 1], n) }));
}
const inKeyOf = (h, p) => !/^b|b$/.test(pcDegree(h.key, p)) && dia(p) > 0;

const WAVE = { figure: 'wave' }, SOFT = { figure: 'repeated', chords: true }, AFTER = { figure: 'after', chords: true }, INNER = { figure: 'inner' }, WALTZ = { figure: 'dance', chords: true, id: 'waltz_low' }, ROCK = { figure: 'rocking', chords: true };
const MAZURKA = { ...WALTZ, id: 'mazurka_low' }, MARCH = { ...WALTZ, id: 'march', toll: true }, SWEEP = { figure: 'sweep', speed: 9 }, sixths = (f) => ({ ...f, double: 'sixth' });
/** The refrain or first part, then the parts between; `loud` = what carries the melody in octaves, if not the first texture itself. */
const SCENES = {
  nocturne: [WAVE, SOFT], song: [INNER, AFTER], barcarolle: [ROCK, INNER], impromptu: [SWEEP, SOFT], intermezzo: [SOFT, WAVE], fantasia: [WAVE, SOFT, SWEEP], romance: [sixths(WAVE), AFTER, SOFT],
  waltz: [WALTZ, sixths(WALTZ)], mazurka: [MAZURKA, sixths(WALTZ), WALTZ], funeral_march: [MARCH, WAVE],
};
/** Which texture stands where: [start, texture] in order. The first part and its returns share one, every other letter has its own; a loud return is in octaves. */
const STAND_IN = { split_chord: 'nocturne', stride: 'waltz_low', creeping_chords: 'soft_chords', repeated_note: 'inner_arpeggio', tune_below: 'after_beat', double_grips: 'soft_chords', after_held: 'after_beat', rising_run: 'etude', full_chords: 'march', free_voices: 'inner_arpeggio' }; // until packet A is merged
const textureOf = (id) => { const { group, at: _, label, hint, contour, ...f } = FIGURATION_BY_ID[id] ?? FIGURATION_BY_ID[STAND_IN[id]]; return f; };
function scenes(ex) {
  const play = playOf(ex.settings), [first, ...others] = play ? [play.first, ...(play.others.length ? play.others : [play.first])].map(textureOf) : [WAVE, SOFT, AFTER], octaves = { ...(['inner', 'sweep'].includes(first.figure) ? WAVE : first), double: 'octave' }; // the right hand is full
  const parts = ex.form?.sections ?? [], bar = METRES[ex.metre].bar, third = (k) => mul(bar, frac(Math.round((ex.bars * k) / 3)));
  if (parts.length < 2) return [[[0, 1], first], [third(1), others[0]], [third(2), octaves]];
  const letters = [...new Set(parts.map((s) => s.letter[0]))], loud = loudReturn(ex), out = [];
  for (const s of parts) {
    const k = letters.indexOf(s.letter[0]), own = k ? others[(k - 1) % others.length] : first;
    if (loud && eq(loud.start, s.start)) { out.push([s.start, octaves]); if (cmp(loud.end, s.end) < 0) out.push([loud.end, own]); } else out.push([s.start, own]);
  }
  return out;
}

/** @param {object} ex @param {object} f an entry of FIGURATIONS in the group `romantic` @param {object} c the choice @param {number[]} until @returns {{notes: object, voices: object[], balance: object, pedal: boolean | {start: number[], end: number[]}[]}} */
export function piano(ex, f, c, until) {
  if (f.figure === 'scenes') return drama(ex, f, c, until);
  const { metre } = ex, M = METRES[metre], compound = compoundOf(metre), speed = speedOf(ex), S = f.double ? doubled(ex, f.double, [0, 1], until) : ex.notes.S, out = { S, A: [], T: [], B: [] }, list = stretches(ex, until, S);
  registers(list, f.figure === 'repeated' ? { centre: 43, shifts: [0, -1], to: 50 } : f.toll ? { centre: 38, shifts: [0, -1, -2], to: 45 } : f.figure === 'dance' ? { centre: 45, shifts: [0, -1], room: 18 } : { centre: ['inner', 'after'].includes(f.figure) ? 44 : 40, shifts: [0, -1] });
  hands(ex, list);
  const quick = !f.chords && (c.pace === 'fast' || (c.pace === 'auto' && speed * 4 <= (f.speed ?? 6) && !(f.figure === 'wave' && metre === '12/8'))), usual = quick ? 0.25 : 0.5;
  const last = list.findLast((x) => x.h && x.last), slow = last && sub(last.start, mod(last.start, M.bar)), end1 = slow && sub(slow, M.bar);
  const state = { compound, metre: { ...M, name: metre }, triple: compound || M.beats % 3 === 0, reach: HAND_SPANS[ex.settings.texture?.handSpan] ?? HAND_SPANS.ninth, near: null, bars: 0, deep: null };
  const own = new Map(ex.voices.map((v) => [v.id, v]));
  for (const x of list) {
    const at0 = x.start, stop = x.stop, dur = toNumber(sub(stop, at0));
    if (!x.h) { for (const v of ['A', 'T', 'B']) out[v].push(...(own.has(v) ? copy(ex.notes[v], at0, stop) : [rest(at0, stop)])); state.near = null; continue; }
    // the bar before the last harmony moves half as fast, like a written ritardando
    const late = usual === 0.25 && c.pace === 'auto' && !c.model && end1 && cmp(at0, end1) >= 0 && !x.last && dur >= (compound ? 1.5 : 1), unit = late || !Number.isInteger(dur / usual) ? HALF : frac(usual * 4, 4), u = toNumber(unit);
    state.unit = u; state.length = unit; state.group = compound ? (u === 0.25 ? 1.5 : 3) : M.beats % 3 === 0 ? 3 : f.figure === 'inner' ? 1 : 2;
    const parts = { A: [], T: [], B: [] };
    if (!Number.isInteger(dur / u)) parts.B.push({ start: at0, dur: sub(stop, at0), list: full(x, state) });
    else {
      state.count = () => Math.round(dur / u);
      state.put = (v, k, len, pitches) => { if (len > 0) parts[v].push({ start: add(at0, mul(unit, frac(k))), dur: mul(unit, frac(len)), list: pitches }); };
      FIGURES[f.figure](x, state, f);
    }
    if (parts.B.length) state.deep = Math.min(...parts.B.flatMap((p) => p.list.map(midi)));
    // what the right hand cannot reach below the melody goes to the left one
    parts.A = parts.A.flatMap((p) => {
      const low = Math.max(...keysOf(S, p.start, add(p.start, p.dur)), 0) - state.reach, far = p.list.filter((q) => midi(q) < low), near = p.list.filter((q) => midi(q) >= low);
      const bass = parts.B.find((b) => eq(b.start, p.start)), free = far.filter((q) => !bass || midi(q) - midi(bass.list[0]) <= state.reach + 2); // struck with the bass it must lie in the hand
      if (free.length) parts.T.push({ ...p, list: free });
      return near.length ? [{ ...p, list: near }] : [];
    });
    parts.T.sort((a, b) => cmp(a.start, b.start));
    for (const v of ['A', 'T', 'B']) {
      let t = at0;
      for (const p of parts[v]) {
        if (cmp(p.start, t) > 0) out[v].push(rest(t, p.start, x.h));
        const [low, ...more] = [...p.list].sort((a, b) => midi(a) - midi(b)).map(clone);
        out[v].push({ start: p.start, dur: p.dur, pitch: low, harmony: x.h.id, role: 'chord', join: false, ...(more.length ? { with: more } : {}) }); t = add(p.start, p.dur);
      }
      if (cmp(t, stop) < 0) out[v].push(rest(t, stop, x.h));
    }
  }
  const lower = ['inner', 'after', 'sweep'].includes(f.figure);
  const voices = ['S', 'A', 'T', 'B'].map((id) => ({ id, staff: id === 'B' || (id === 'T' && lower) ? 2 : 1 })), notes = Object.fromEntries(['A', 'T', 'B'].map((v) => [v, untied(writeVoice(v, joined(out[v]), metre))]));
  return { voices, lower, notes: { ...notes, S }, pedal: f.figure !== 'repeated' && (cmp(until, ex.length) < 0 ? [{ start: [0, 1], end: until }] : true), balance: { S: 1.2, A: 0.6, T: 0.6, B: 0.72 } };
}
const rest = (a, b, h) => ({ start: a, dur: sub(b, a), pitch: null, harmony: h?.id ?? null, role: 'rest', join: false });
/** Rests that follow each other become one, inside a harmony or not; bar lines are cut when the voice is written. */
function joined(list) {
  const out = [];
  for (const x of list) { const p = out.at(-1); if (p && !p.pitch && !x.pitch) p.dur = add(p.dur, x.dur); else out.push({ ...x }); }
  return out;
}
/** Several textures in one piece. Every one is laid out for the whole piece, then the parts are put together. */
function drama(ex, f, c, until) {
  const parts = scenes(ex), kinds = new Map(parts.map(([, k]) => [k, null]));
  for (const k of kinds.keys()) kinds.set(k, piano(ex, { id: 'scene', group: f.group, ...k }, c, until));
  const notes = {}, inside = (l, a, b) => l.filter((n) => cmp(n.start, a) >= 0 && cmp(n.start, b) < 0), all = [...kinds.values()], lower = all.some((k) => k.lower);
  for (const v of ['S', 'A', 'T', 'B']) notes[v] = parts.flatMap(([a, k], i) => inside(kinds.get(k).notes[v], a, parts[i + 1]?.[0] ?? ex.length)).map((n, i) => ({ ...n, id: `${v}${i + 1}` }));
  for (const v of ['A', 'T', 'B']) notes[v] = untied(notes[v]);
  notes.S = partnered(notes.S);
  const pedal = []; // only under the parts that want it; neighbours share one stretch
  parts.forEach(([a, k], i) => {
    const b = earlier(parts[i + 1]?.[0] ?? ex.length, until), p = pedal.at(-1);
    if (!kinds.get(k).pedal || cmp(a, b) >= 0) return;
    if (p && eq(p.end, a)) p.end = b; else pedal.push({ start: a, end: b });
  });
  return { ...all[0], voices: all[0].voices.map((v) => (v.id === 'T' && lower ? { ...v, staff: 2 } : v)), notes, pedal };
}
