// Romantic textures for the piano: a low bass, a wide accompaniment above it and the melody on top. SPEC-PRACTICE.md, section 1.1.
// The melody stays as composed (some textures double it). The other voices are laid out anew from the notes of each harmony.
import { HAND_SPANS, METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { chordOf, chordPcs } from '../shared/chord.js';
import { dia, midi, pcDegree, samePitch } from '../shared/pitch.js';
import { scaleNote } from '../realise/diminish.js';
import { pieces, writeVoice } from '../realise/rhythm.js';
import { at, compoundOf, copy, earlier, end, later, speedOf } from './parts.js';

const LOW = 33, GAP = 3, CEILING = 67; // lowest bass note; distance to the melody; highest note of the left hand
const HALF = [1, 2], semi = (p) => midi({ ...p, octave: 4 }) % 12;
const raise = (p, n) => (n ? { ...p, octave: p.octave + n } : p), clone = (p) => ({ step: p.step, alter: p.alter, octave: p.octave });
/** All places of a note between two limits. */
function places(pc, from, to) {
  const out = [];
  for (let octave = 0; octave < 8; octave++) { const p = { step: pc.step, alter: pc.alter, octave }, m = midi(p); if (m >= from && m <= to) out.push(p); }
  return out;
}

/** The stretches with one harmony, cut at the bar lines: bass, notes of the chord, melody above. `null` for the harmony: nothing to break, stays as written. */
function stretches(ex, until, S) {
  const { notes, harmonies, metre } = ex, bar = METRES[metre].bar, out = [];
  let t = [0, 1], bass = null;
  const plain = (a, b) => { if (cmp(b, a) > 0) out.push({ start: a, stop: b, h: null }); };
  harmonies.forEach((h, i) => {
    plain(t, h.start); t = end(h);
    const note = at(notes.B, h.start), pcs = chordPcs(h);
    if (cmp(h.start, until) >= 0 || !note?.pitch || semi(note.pitch) !== semi(pcs[0]) || note.role === 'solo') return plain(h.start, t);
    for (let a = h.start; cmp(a, t) < 0;) {
      const b = earlier(t, add(sub(a, mod(a, bar)), bar)), above = S.filter((n) => n.pitch && cmp(n.start, b) < 0 && cmp(end(n), a) > 0).flatMap((n) => [n.pitch, ...(n.with ?? [])].map(midi));
      const held = Boolean(bass && samePitch(bass, note.pitch) && at(notes.B, a)?.tieStop && !eq(a, note.start));
      out.push({ start: a, stop: b, h, pcs, bass: note.pitch, held: held || (h.held && cmp(a, h.start) === 0) || cmp(a, h.start) > 0, first: eq(a, h.start), top: above.length ? Math.min(...above) : 72, sounds: at(notes.S, a)?.pitch ?? null, last: i === harmonies.length - 1 && eq(b, t) });
      bass = note.pitch; a = b;
    }
    return undefined;
  });
  plain(t, ex.length);
  return out;
}
/** The octave of each bass note: near `centre`, the last one low, without tearing steps apart; a fifth may stand for a fourth. The cheapest way through the piece. */
function registers(list, centre, shifts) {
  let ways = [{ cost: 0, path: [], bass: null }];
  for (const x of list) {
    if (!x.h) { ways = ways.map((w) => ({ ...w, bass: null })); continue; }
    const own = midi(x.bass), next = shifts.map((s) => [s, own + 12 * s]).filter(([s, m]) => !s || (m >= LOW && m < x.top - 7)).map(([s, m]) => {
      const cost = (w) => { if (w.bass === null) return w.cost; const wide = Math.abs(m - w.bass), step = Math.abs(own - w.own); return w.cost + (wide > step ? (step <= 2 ? 9 : wide <= 7 ? 0.5 : 3) : 0) + (wide > 12 ? 4 : 0); };
      const best = ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      return { cost: cost(best) + Math.abs(m - centre) * 0.25 + (x.last ? m * 0.25 : 0), bass: m, own, path: [...best.path, s] };
    });
    ways = next;
  }
  const { path } = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
  let k = 0;
  for (const x of list) if (x.h) x.low = raise(x.bass, path[k++]);
}
/** A chord in open position upwards from the bass: the fifth or sixth, the tenth, then on in thirds and fourths. */
function ladder(x, top) {
  const bass = midi(x.low), used = new Set([semi(x.low)]), out = [x.low], goals = [7, 15.5], sung = x.sounds && semi(x.sounds), lead = x.sounds && /[#b7]/.test(pcDegree(x.h.key, x.sounds));
  for (let last = bass; ;) {
    const goal = goals[out.length - 1], pool = x.pcs.flatMap((pc) => places(pc, last + (out.length > 1 ? 2 : 5), Math.min(top, last + (out.length > 1 ? 10 : 16))));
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
/** A chord struck together, within one hand: complete, close to the chord before, no crowd in the depth. `under` = the bass, if the hand holds it as well. */
function grip(x, { from, to, size, reach, near, centre, under = null }) {
  const pool = x.pcs.flatMap((pc) => places(pc, from, to)).sort((a, b) => midi(a) - midi(b)), lead = x.sounds && /[#b7]/.test(pcDegree(x.h.key, x.sounds)) ? 4 : 0.6;
  let best = null;
  const judge = (set) => {
    const m = set.map(midi), all = under ? [midi(under), ...m] : m, have = new Set([semi(x.low), ...(x.sounds ? [semi(x.sounds)] : []), ...set.map(semi)]);
    let cost = (size - set.length) * 2.5 + (!under && set.length === 1 ? 4 : 0);
    x.pcs.forEach((pc) => { if (!have.has(semi(pc))) cost += number(x, pc) === 5 ? 2 : 6; });
    for (let i = 1; i < all.length; i++) { const gap = all[i] - all[i - 1]; if (gap <= 2) cost += gap === 1 ? 5 : 1.5; else if (gap === 3 && all[i - 1] < 48) cost += 1; if (all[i - 1] < 48 && gap < 7) cost += (all[i - 1] < 43 ? 1.2 : 0.4) * (7 - gap); }
    for (const p of set) { if (x.sounds && semi(p) === semi(x.sounds)) cost += lead; if (semi(p) === semi(x.low)) cost += 1; }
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
const number = (x, pc) => { const root = chordOf(x.pcs)?.root ?? x.pcs[0]; return ((('CDEFGAB'.indexOf(pc.step) - 'CDEFGAB'.indexOf(root.step) + 7) % 7) + 1); };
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
  /** Bass and melody are held, a broken chord moves between them: in the right hand if the melody lies high enough, else in the left. */
  inner(x, c) {
    const n = c.count(x), high = midi(x.sounds ?? { step: 'C', alter: 0, octave: 5 }) >= 67, top = Math.min(x.top - GAP, high ? 76 : 62), size = Math.round(c.group / c.unit);
    const tones = grip(x, { from: high ? Math.max(55, x.top - 16) : Math.max(midi(x.low) + 7, 45), to: top, size: 3, reach: 12, near: c.near, centre: high ? x.top - 8 : 56 });
    c.put('B', 0, n, [x.low]);
    if (!tones.length) return;
    c.near = tones.map(midi);
    if (x.last) { const k = tones.length > 1 ? moving(x, c, tones.length) : 0; for (let i = 0; i < k; i++) c.put(high ? 'A' : 'T', i, 1, [tones[i]]); c.put(high ? 'A' : 'T', k, n - k, tones); return; }
    if (n === 2 && tones.length > 1) { c.put(high ? 'A' : 'T', 0, 1, [tones[0]]); c.put(high ? 'A' : 'T', 1, 1, tones.slice(1)); return; }
    const turn = tones.length > 2 ? (size % 3 ? [0, 1, 2, 1] : [0, 1, 2, 1, 2, 1]) : [0, 1];
    for (let k = 0; k < n; k++) c.put(high ? 'A' : 'T', k, 1, [tones[Math.min(tones.length - 1, turn[(k % size) % turn.length])]]);
  },
  /** The left hand repeats the full chord softly, the bass is its lowest note. */
  repeated(x, c) {
    const n = c.count(x), set = grip(x, { from: midi(x.low) + 3, to: x.top - 2, size: 2, reach: c.reach, near: c.near, centre: midi(x.low) + 9, under: x.low });
    c.near = set.map(midi);
    if (x.last) return c.put('B', 0, n, [x.low, ...set]);
    for (let k = 0; k < n; k++) c.put('B', k, 1, [x.low, ...set]);
  },
  /** A low bass note, then close chords an octave higher. Every second bar of a harmony that lasts takes the fifth in the bass. */
  dance(x, c, f) {
    const n = c.count(x), beat = c.compound ? 1 : Math.round(1 / c.unit), cycle = c.compound ? 3 : c.metre.beats % 3 === 0 ? 3 * beat : 2 * beat, from = Math.round(toNumber(mod(x.start, c.metre.bar)) / c.unit);
    const to = Math.min(x.top - 2, CEILING), hand = (o = {}) => grip(x, { from: Math.max(midi(x.low) + 5, 47), to, size: 3, reach: Math.min(12, c.reach), near: c.near, centre: 57, ...o });
    const chord = hand(), again = x.first && !x.held ? 0 : ++c.bars, other = again || c.compound || cycle === 2 * beat ? fifthOf(x) : null;
    if (x.first && !x.held) c.bars = 0;
    c.near = chord.map(midi);
    if (x.last) { const first = c.compound ? 3 : cycle === 2 * beat ? cycle : beat; if (n <= first) return c.put('B', 0, n, [x.low]); c.put('B', 0, first, [x.low]); return c.put('B', first, n - first, chord.length ? chord : [x.low]); }
    const even = f.id === 'mazurka_low' && Math.floor(toNumber(div(x.start, c.metre.bar))) % 2 === 1;
    for (let k = 0; k < n;) {
      const place = (from + k) % cycle, bass = !(place % cycle), fresh = k === 0 && !x.held, len0 = Math.min(n - k, beat - (place % beat));
      let len = len0;
      if (bass && !(k === 0 && len0 === n)) {
        const p = other && (again ? again % 2 === 1 : (from + k) / cycle % 2 === 1) && !fresh ? other : x.low, five = f.id === 'mazurka_low' && x.h.held === false && p === x.low && fifthOf(x, true);
        c.put('B', k, len, five ? [p, five] : [p]);
      } else if (fresh || bass) { // a new harmony away from the strong beat, or one of a single beat: the chord stands on its own bass
        const own = midi(x.low) < 45 && midi(x.low) + 12 < x.top - 7 ? raise(x.low, 1) : x.low, set = grip(x, { from: midi(own) + 3, to, size: 2, reach: c.reach, near: c.near, centre: 57, under: own });
        c.put('B', k, len, [own, ...set]);
      } else {
        if (even && place === beat) len = Math.min(n - k, 2 * beat);
        const high = c.compound && place === 2 && chord.length ? hand({ from: midi(chord[0]) + 1, near: null, centre: Math.min(to - 4, 62), size: 2 }) : null;
        c.put('B', k, len, high?.length === 2 ? high : chord.length ? chord : [x.low]);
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
    const n = c.count(x), high = midi(x.sounds ?? { step: 'C', alter: 0, octave: 5 }) >= 69, v = high ? 'A' : 'T';
    const chord = grip(x, high ? { from: Math.max(55, midi(x.sounds) - c.reach), to: x.top - GAP, size: 3, reach: c.reach, near: c.near, centre: x.top - 8 } : { from: Math.max(48, midi(x.low) + 7), to: Math.min(x.top - GAP, 64), size: 3, reach: c.reach, near: c.near, centre: 56 });
    c.put('B', 0, n, [x.low]);
    if (!chord.length) return;
    c.near = chord.map(midi);
    if (x.last) return c.put(v, n > 1 ? 1 : 0, Math.max(1, n - 1), chord);
    const from = Math.round(toNumber(x.start) / c.unit), beat = c.compound ? 3 : 2;
    for (let k = 0; k < n; k++) if ((from + k) % beat) c.put(v, k, 1, chord);
  },
  /** An arpeggio through both hands, from the bass to the note below the melody; a second one in the same harmony comes down again. */
  sweep(x, c) {
    const n = c.count(x), tones = ladder(x, x.top - 1).slice(1), size = Math.round(c.group / c.unit);
    c.put('B', 0, n, [x.low]);
    if (!tones.length) return;
    if (n === 2) { const set = grip(x, { from: midi(x.low) + 7, to: x.top - 1, size: 3, reach: c.reach, near: null, centre: 57 }); if (set.length) c.put(midi(set[0]) >= 53 ? 'A' : 'T', 1, 1, set); return; }
    const l = tones.length, parts = [], give = (k, p, len = 1) => parts.push({ k, p, len });
    /** n notes over the whole ladder: spread out if there are few, up and down again if there are many. */
    const run = (k) => (k === 1 ? [l >> 1] : k <= l ? Array.from({ length: k }, (_, i) => Math.round((i * (l - 1)) / (k - 1))) : Array.from({ length: k }, (_, i) => { const w = Math.max(1, 2 * (l - 1)), y = i % w; return Math.min(y, w - y); }));
    if (x.last) { const k = Math.min(l, n >> 1); (k ? run(k) : []).forEach((i, j) => give(1 + j, tones[i], j === k - 1 ? n - k : 1)); }
    else for (let from = 0, turn = 0; from < n; from += size, turn++) {
      const k = Math.min(size, n - from), down = turn % 2 === 1, way = run(down ? k : Math.max(1, k - 1));
      (down && k <= l ? way.reverse() : way).forEach((i, j) => { const to = from + j + (down ? 0 : 1); if (to < n) give(to, tones[i]); });
    }
    // One beat stays in one hand where it can, so that beams are not torn.
    const beat = Math.round((c.compound ? 1.5 : 1) / c.unit), groups = Map.groupBy(parts, (q) => Math.floor(q.k / beat));
    for (const list of groups.values()) {
      const m = list.map((q) => midi(q.p)), right = Math.min(...m) >= 53, left = Math.max(...m) <= 67, high = m.reduce((a, v) => a + v, 0) / m.length >= 58;
      for (const q of list) c.put((right && left ? high : right || (!left && midi(q.p) >= 58)) ? 'A' : 'T', q.k, q.len, [q.p]);
    }
  },
};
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
  if (kind === 'octave') return S.map((n) => (inside(n) ? { ...n, with: [raise(clone(n.pitch), up)] } : n));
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
  return out;
}
const inKeyOf = (h, p) => !/^b|b$/.test(pcDegree(h.key, p)) && dia(p) > 0;

/** Where a piece with several textures changes them: the first part, what lies between, the last return. */
function scenes(ex) {
  const parts = ex.form?.sections ?? [], lastPart = parts.at(-1), back = parts.length > 2 && parts.slice(0, -1).some((s) => s.letter === lastPart.letter);
  const bar = METRES[ex.metre].bar, third = (k) => mul(bar, frac(Math.round((ex.bars * k) / 3)));
  if (parts.length > 2) return parts.map((s, i) => [s.start, i === parts.length - 1 && (back || i > 1) ? 2 : s.letter === parts[0].letter ? 0 : 1]);
  return [[[0, 1], 0], [third(1), 1], [third(2), 2]];
}

/** @param {object} ex @param {object} f an entry of FIGURATIONS in the group `romantic` @param {object} c the choice @param {number[]} until @returns {{notes: object, voices: object[], balance: object, pedal: boolean}} */
export function piano(ex, f, c, until) {
  if (f.figure === 'scenes') return drama(ex, f, c, until);
  const { metre } = ex, M = METRES[metre], compound = compoundOf(metre), speed = speedOf(ex), S = f.double ? doubled(ex, f.double, [0, 1], until) : ex.notes.S, out = { S, A: [], T: [], B: [] }, list = stretches(ex, until, S);
  registers(list, f.figure === 'repeated' ? 50 : f.figure === 'dance' ? 42 : 40, f.figure === 'repeated' ? [0, 1] : [0, -1]);
  const quick = !f.chords && (c.pace === 'fast' || (c.pace === 'auto' && speed * 4 <= (f.speed ?? 6) && !(f.figure === 'wave' && metre === '12/8'))), usual = quick ? 0.25 : 0.5;
  const last = list.findLast((x) => x.h && x.last), slow = last && sub(last.start, mod(last.start, M.bar)), end1 = slow && sub(slow, M.bar);
  const state = { compound, metre: { ...M, name: metre }, triple: compound || M.beats % 3 === 0, reach: HAND_SPANS[ex.settings.texture?.handSpan] ?? HAND_SPANS.ninth, near: null, bars: 0 };
  const own = new Map(ex.voices.map((v) => [v.id, v]));
  for (const x of list) {
    const at0 = x.start, stop = x.stop, dur = toNumber(sub(stop, at0));
    if (!x.h) { for (const v of ['A', 'T', 'B']) out[v].push(...(own.has(v) ? copy(ex.notes[v], at0, stop) : [rest(at0, stop)])); state.near = null; continue; }
    // the bar before the last harmony moves half as fast, like a written ritardando
    const late = usual === 0.25 && c.pace === 'auto' && !c.model && end1 && cmp(at0, end1) >= 0 && !x.last && dur >= (compound ? 1.5 : 1), unit = late || !Number.isInteger(dur / usual) ? HALF : frac(usual * 4, 4), u = toNumber(unit);
    state.unit = u; state.length = unit; state.group = compound ? (u === 0.25 ? 1.5 : 3) : M.beats % 3 === 0 ? 3 : f.figure === 'inner' ? 1 : 2;
    const parts = { A: [], T: [], B: [] };
    if (!Number.isInteger(dur / u)) parts.B.push({ start: at0, dur: sub(stop, at0), list: [x.low] });
    else {
      state.count = () => Math.round(dur / u);
      state.put = (v, k, len, pitches) => { if (len > 0) parts[v].push({ start: add(at0, mul(unit, frac(k))), dur: mul(unit, frac(len)), list: pitches }); };
      FIGURES[f.figure](x, state, f);
    }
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
  const voices = ['S', 'A', 'T', 'B'].map((id) => ({ id, staff: id === 'B' || (id === 'T' && lower) ? 2 : 1 })), notes = Object.fromEntries(['A', 'T', 'B'].map((v) => [v, writeVoice(v, joined(out[v]), metre)]));
  return { voices, notes: { ...notes, S }, pedal: f.figure !== 'repeated', balance: { S: 1.2, A: 0.6, T: 0.6, B: 0.72 } };
}
const rest = (a, b, h) => ({ start: a, dur: sub(b, a), pitch: null, harmony: h?.id ?? null, role: 'rest', join: false });
/** Rests that follow each other become one, inside a harmony or not; bar lines are cut when the voice is written. */
function joined(list) {
  const out = [];
  for (const x of list) { const p = out.at(-1); if (p && !p.pitch && !x.pitch) p.dur = add(p.dur, x.dur); else out.push({ ...x }); }
  return out;
}
/** Three textures in one piece. Every one is laid out for the whole piece, then the parts are put together. */
function drama(ex, f, c, until) {
  const parts = scenes(ex), kinds = [{ figure: 'wave' }, { figure: 'repeated', chords: true }, { figure: 'wave', double: 'octave' }].map((k) => piano(ex, { ...f, ...k, id: 'scene' }, c, until));
  const notes = {}, inside = (l, a, b) => l.filter((n) => cmp(n.start, a) >= 0 && cmp(n.start, b) < 0);
  for (const v of ['S', 'A', 'T', 'B']) notes[v] = parts.flatMap(([a, k], i) => inside(kinds[k].notes[v], a, parts[i + 1]?.[0] ?? ex.length)).map((n, i) => ({ ...n, id: `${v}${i + 1}` }));
  return { ...kinds[0], notes };
}
