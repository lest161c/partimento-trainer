// More textures for the piano: one figure each, as in the lyric pieces of the nineteenth century. General piano writing of the time, no bar of a real piece. SPEC-PRACTICE.md, section 1.1.
// A figure writes the notes of one stretch of harmony: `put(voice, from, length, pitches, more)`, counted in units. A is the right hand, T and B the left one; the pedal holds what a hand lets go.
import { METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { degreePc, midi, pcDegree, samePitch } from '../shared/pitch.js';
import { rng } from '../shared/random.js';
import { scaleNote } from '../realise/diminish.js';
import { at, end } from './parts.js';
import { CEILING, DEEP, between, fifthOf, full, grip, keysOf, lacking, number, places, raise, semi, short, sway } from './piano-tools.js';

const member = (x, p) => x.pcs.some((pc) => semi(pc) === semi(p)), altered = (x, p) => /[#b]/.test(pcDegree(x.h.key, p)), moment = (x, c, k) => add(x.start, mul(c.length, frac(Math.round(k * 2), 2)));
const nearest = (list, goal) => list.reduce((a, b) => (Math.abs(midi(b) - goal) < Math.abs(midi(a) - goal) ? b : a));
/** The same stretch as it stands under a part of the melody. */
function under(x, c, k, len) {
  const a = moment(x, c, k), above = keysOf(c.S, a, moment(x, c, k + len));
  return { ...x, top: above.length ? Math.min(...above) : x.top, peak: above.length ? Math.max(...above) : x.peak, sounds: at(c.S, a)?.pitch ?? null };
}
/** Does the melody lean on a note outside the harmony here? Then no chord is struck with it, so that it is heard. */
function leans(x, c, k) {
  const t = moment(x, c, k), n = at(c.S, t);
  return Boolean(n?.pitch && eq(n.start, t) && !member(x, n.pitch) && (n.tieStop || n.role === 'suspension' || n.role === 'appoggiatura' || (toNumber(n.dur) >= 1 && mod(t, c.compound ? [3, 2] : [1, 1])[0] === 0)));
}
/** The note into which the melody will resolve: left out of the chord below. */
const goalOf = (x, c, k) => { const t = moment(x, c, k), n = at(c.S, t), next = c.S.find((m) => m.pitch && cmp(m.start, t) > 0 && !samePitch(m.pitch, n.pitch)); return next ? semi(next.pitch) : null; };
/** How many notes the melody strikes in a part of the stretch. */
const strokes = (x, c, k, len) => c.S.filter((n) => n.pitch && !n.tieStop && cmp(n.start, moment(x, c, k)) >= 0 && cmp(n.start, moment(x, c, k + len)) < 0).length;
/** Writes [from, length, pitches] one after the other; a chord gives way to a melody that leans: it comes a little later, or the one before lasts. */
function play(v, slots, x, c) {
  const out = [];
  for (const [k, len, list] of slots) {
    const last = out.at(-1);
    if (!list?.length || len <= 0) continue;
    if (list.length < 2 || !leans(x, c, k)) out.push([k, len, list]);
    else if (v === 'B' && list[0] === x.low) out.push([k, len, list.slice(0, 1)]);
    else if (len > 1) out.push([k + 1, len - 1, list]);
    else if (last && last[2].length > 1 && last[0] + last[1] === k) last[1] += len;
  }
  for (const [k, len, list] of out) c.put(v, k, len, list);
}
/** Place of a stretch in the bar, in units. */
const placeOf = (x, c) => Math.round(toNumber(mod(x.start, c.metre.bar)) / c.unit);
/** The other bass note of a harmony that lasts: root and fifth take turns, else the octave. */
function otherBass(x, top) {
  if (x.over !== x.pcs) return x.low;
  const five = x.closing ? null : fifthOf(x), up = raise(x.low, 1);
  return five && midi(five) < top - 9 ? five : midi(up) < Math.min(53, top - 12) ? up : x.low;
}
/** The note a step away, in the scale of the place and with the accidentals of the harmony; null if it is no plain step. */
function stepFrom(x, p, way) {
  const q = scaleNote(p, way, x.h, way > 0), d = Math.abs(midi(q) - midi(p));
  return d > 0 && d < 3 ? q : null;
}

/** A chord from 46 upwards for the left hand, well below the melody. */
const leftChord = (x, c, { from = Math.max(midi(x.low) + (midi(x.low) < DEEP ? 7 : 3), 46), to = Math.min(x.top - 7, 64), size = 3, centre = Math.min(x.top - 14, 55), near = c.near, reach = Math.min(12, c.reach) } = {}) => {
  const list = grip(x, { from, to, size, reach, near, centre });
  return list.length ? list : grip(x, { from: midi(x.low) + (midi(x.low) < 46 ? 7 : 3), to: Math.min(x.top - 2, CEILING), size: 2, reach, near: null, centre });
};

/** The static inner voices of every stretch: alto and tenor with the shortest ways. */
function voicing(c) {
  if (c.inner) return c.inner;
  c.inner = new Map();
  let was = null;
  for (const x of c.list) {
    if (!x.h) { was = null; continue; }
    const low = midi(x.low), alone = !c.has('T'), A = x.over.flatMap((pc) => places(pc, Math.max(x.peak - c.reach, low + 7), x.top - 3)), T = alone ? [null] : x.over.flatMap((pc) => places(pc, low + (low < DEEP ? 7 : 3), Math.min(x.top - 7, 64)));
    let best = null;
    for (const a of A.length ? A : [null]) for (const t of alone ? T : [...T, null]) {
      if (a && t && midi(a) - midi(t) < 3) continue;
      const set = [a, t].filter(Boolean), have = new Set([x.low, ...set, ...(x.sounds ? [x.sounds] : [])].map(semi));
      let cost = (a ? 0 : 8) + (t || alone ? 0 : 6);
      for (const pc of x.pcs) if (!have.has(semi(pc))) cost += number(x, pc) === 5 ? 3 : altered(x, pc) ? 10 : 8;
      for (const p of set) cost += (x.sounds && semi(p) === semi(x.sounds) ? (altered(x, p) || number(x, p) === 3 ? 4 : 1.5) : 0) + (semi(p) === semi(x.low) ? 1 : 0);
      if (a) cost += 0.25 * Math.abs(midi(a) - (x.top - 8)) + (was?.A ? 0.5 * Math.abs(midi(a) - midi(was.A)) : 0);
      if (t) cost += 0.2 * Math.abs(midi(t) - (x.top - 15)) + Math.max(0, midi(t) - low - 16) * 0.5 + (was?.T ? 0.5 * Math.abs(midi(t) - midi(was.T)) : 0) + (a && midi(a) - midi(t) > 12 ? 2 : 0);
      if (!best || cost < best.cost) best = { cost, A: a, T: t };
    }
    c.inner.set(x, best); was = best;
  }
  return c.inner;
}

/** 0 1 2 3 2 1 0 1 ... within so many notes. */
const zigzag = (i, width) => { const w = Math.max(1, 2 * (width - 1)), y = i % w; return Math.min(y, w - y); };

/** Instead of a struck chord: the right hand holds it, or lets its lower notes follow after the beat, while the left one goes on in eighths through octave and fifth. */
function answered(x, c, { k, b, low, left, right, w, held }) {
  const up = x.over.flatMap((pc) => places(pc, low + (low < DEEP ? 7 : 5), Math.min(w.top - 3, midi(right[0]) - 1, low + 19))).sort((p, q) => midi(p) - midi(q)).filter((p, i, l) => !i || midi(p) - midi(l[i - 1]) > 2);
  const odd = c.answers++ % 2, way = up.length ? [up[0], up[Math.min(up.length - 1, odd ? 1 : 2)] ?? up[0]] : [x.low, x.low];
  if (held || !up.length) { c.put('B', k, b, left); const inner = right.length > 2 ? sway(x, right, { from: Math.max(w.peak - c.reach, low + 7), to: w.top - 3, reach: 12, way: odd ? 1 : -1 }) : []; c.put('A', k, inner.length ? 1 : b, right); if (inner.length) c.put('A', k + 1, b - 1, inner); return; }
  c.put('B', k, 1, left.slice(0, 1)); for (let i = 1; i < b; i++) c.put('B', k + i, 1, [way[i - 1]]);
  if (odd) c.put('A', k, b, right); else c.put('A', k + 1, b - 1, right);
}

export const MORE = {
  /** A low bass and its chord in two halves, the second one higher. */
  split(x, c) {
    const n = c.count(x), three = c.metre.beats % 3 === 0 && !c.compound, wide = three && c.speed > 1.6 ? 2 : 1, size = c.compound ? 3 : three ? 6 : 4; // a quick bar in three goes in quarters
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    if (n === 2) return short(x, c);
    for (let g = 0; g * size < n; g++) {
      const k = g * size, len = Math.min(size, n - k), w = under(x, c, k, len), bass = [g % 2 ? otherBass(x, w.top) : x.low];
      const low = leftChord(w, c, { size: 2, to: Math.min(w.top - 9, 60), centre: Math.min(w.top - 17, 53) }), high = low.length ? grip(w, { from: midi(low[0]) + 2, to: Math.min(w.top - 4, CEILING), size: 3, reach: Math.min(12, c.reach), near: null, centre: (midi(low[0]) + midi(low.at(-1))) / 2 + 5.5 }) : [], up = high.length > 1 ? high : low;
      if (low.length) c.near = low.map(midi);
      const calm = (c.bar(x) + g) % 4 === 3 || strokes(x, c, k, len) > len, shape = wide === 2 ? [[0, 2, bass], [2, 2, low], [4, 2, up]] : c.compound ? [[0, 1, bass], [1, 1, low], [2, 1, up]] : three ? (calm ? [[0, 1, bass], [1, 1, low], [2, 4, up]] : [[0, 1, bass], [1, 1, low], [2, 2, up], [4, 1, low], [5, 1, up]]) : calm ? [[0, 1, bass], [1, 1, low], [2, 2, up]] : [[0, 1, bass], [1, 1, low], [2, 1, up], [3, 1, low]];
      play('B', shape.filter((s) => s[0] < len).map(([a, l, p]) => [k + a, Math.min(l, len - a), p]), x, c);
    }
  },
  /** Bass, chord, another bass, chord: the left hand strides in quarters, in compound bars in a long and a short step. */
  stride(x, c) {
    const n = c.count(x), b = c.compound ? 3 : 2, three = !c.compound && c.metre.beats % 3 === 0, chord = (w, o = {}) => leftChord(w, c, { from: Math.max(midi(x.low) + (midi(x.low) < DEEP ? 9 : 5), 48), to: Math.min(w.top - 5, 66), centre: Math.min(w.top - 13, 58), ...o });
    if (n < b) return c.put('B', 0, n, full(x, c));
    const slots = [], first = placeOf(x, c) / b;
    for (let j = 0; j * b < n; j++) {
      const k = j * b, len = Math.min(b, n - k), w = under(x, c, k, len), place = three ? (first + j) % 3 : j % 2;
      if (n <= b) { slots.push([0, 1, [x.low]], [1, len - 1, chord(w)]); break; }
      if (!j || (three ? !place : !place)) slots.push([k, len, [j ? otherBass(x, w.top) : x.low]]);
      else {
        const set = chord(w), more = three && place === 2 ? grip(w, { from: midi(set[0] ?? x.low) + 1, to: Math.min(w.top - 3, CEILING), size: 3, reach: Math.min(12, c.reach), near: null, centre: Math.min(w.top - 9, 62) }) : [];
        if (set.length) c.near = set.map(midi);
        if (c.compound && len === 3 && c.bar(x) % 2 === 0) slots.push([k, 2, set], [k + 2, 1, set]); else slots.push([k, len, more.length > 1 ? more : set]);
      }
    }
    play('B', slots, x, c);
  },
  /** The same chord in even eighths with its bass inside it; from harmony to harmony as little moves as possible. Only a new phrase begins with a deep bass alone. */
  creep(x, c, f) {
    const n = c.count(x), low = midi(x.low), hand = (size, reach) => grip(x, { from: low + (low < 46 ? 7 : 3), to: Math.min(x.top - 4, low + reach), size, reach, near: c.near, cling: 0.8, thin: 7, centre: low + 8, under: x.low });
    let set = hand(2, 12);
    for (const [size, reach] of [[3, 12], [2, c.reach], [3, c.reach]]) if (lacking(x, set)) { const more = hand(size, reach); if (lacking(x, more) < lacking(x, set)) set = more; }
    const chord = [x.low, ...set], was = c.near ?? [], stays = c.low === low;
    c.near = set.map(midi); c.low = low;
    if (n === 1) return c.put('B', 0, 1, chord);
    const deep = x.first && c.opens(x) && low - 12 >= 28 && x.over === x.pcs, rest = !deep && c.bar(x) % 4 === 1 && n > 3 ? 1 : 0;
    const half = c.compound ? 3 : 2, next = c.list[c.list.indexOf(x) + 1], goes = !next?.pcs || next.pcs.length === x.pcs.length && next.pcs.every((p) => x.pcs.some((q) => semi(p) === semi(q))), moved = c.romantic && n >= (goes ? 3 : 4) * half ? sway(x, set, { from: low + (low < 46 ? 7 : 3), to: Math.min(x.top - 2, low + c.reach), reach: 12, way: c.turn++ % 2 ? -1 : 1 }) : []; // the chord moves inside before it moves on
    if (f.broken && n > 2) { // the voice that has moved, mostly the bass, is struck on the beat, the others after it
      for (let k = 0; k < n; k += half) {
        const now = moved.length && k >= Math.ceil(n / half / 2) * half ? moved : set, fresh = now.filter((p) => !was.includes(midi(p))), turn = (k / half) % 2, lead = fresh.length && fresh.length < now.length ? fresh[0] : now[0], bass = deep && !k ? raise(x.low, -1) : x.low;
        const on = turn && lead ? [lead] : stays && fresh.length && now.length > 1 && bass === x.low ? [x.low, lead] : [bass], off = now.filter((p) => !on.includes(p)), len = Math.min(half, n - k);
        if (!off.length || len === 1) { c.put('B', k, len, on); continue; }
        c.put('B', k, 1, on);
        if (len > 2 && off.length > 1) { c.put('B', k + 1, 1, off.slice(0, 1)); c.put('B', k + 2, len - 2, off.slice(1)); } else c.put('B', k + 1, len - 1, off);
      }
      return undefined;
    }
    play('B', Array.from({ length: n - rest }, (_, k) => [k, 1 + (rest && k === n - 2 ? 1 : 0), deep && !k ? [raise(x.low, -1)] : moved.length && k >= Math.ceil(n / half / 2) * half ? [x.low, ...moved] : chord]), x, c);
  },
  /** One note of the harmony in even eighths in the middle, the fifth of the key where it belongs to the chord; bass and a third voice move slowly round it. */
  note(x, c) {
    const n = c.count(x), low = midi(x.low), five = semi(degreePc(x.h.key, '5')), sung = x.sounds ? semi(x.sounds) : null, pool = x.over.flatMap((pc) => places(pc, Math.max(low + 9, 52), Math.min(x.top - 5, 65)));
    if (!pool.length) return c.put('B', 0, n, full(x, c));
    const cost = (p) => (semi(p) === five ? 0 : 5) + 0.6 * Math.abs(midi(p) - (c.note ?? Math.min(x.top - 11, 60))) + (semi(p) === sung ? 1 : 0) + (x.over !== x.pcs && semi(p) === semi(x.low) ? 20 : 0), p = pool.reduce((a, b) => (cost(b) < cost(a) ? b : a)), m = midi(p);
    c.note = m;
    const have = new Set([semi(x.low), semi(p), ...(sung !== null ? [sung] : [])]), miss = (set) => x.pcs.reduce((a, pc) => a + (have.has(semi(pc)) || set.some((q) => semi(q) === semi(pc)) ? 0 : number(x, pc) === 5 ? 3 : 8), 0);
    const pool3 = x.over.flatMap((pc) => places(pc, low + (low < DEEP ? 7 : 3), x.top - 3)).filter((q) => Math.abs(midi(q) - m) > 2), lower = pool3.filter((q) => midi(q) < m && m - midi(q) <= 14), upper = pool3.filter((q) => midi(q) > m && c.has('A') && c.has('T') && midi(q) >= x.peak - c.reach);
    const sets = [lower, upper].flatMap((l) => l.flatMap((q, i) => [[q], ...l.slice(i + 1).filter((t) => Math.abs(midi(t) - midi(q)) > (Math.min(midi(t), midi(q)) < DEEP ? 6 : 2) && Math.abs(midi(t) - midi(q)) < 11).map((t) => [q, t].sort((y, z) => midi(y) - midi(z)))]));
    const worth = (set) => miss(set) + 2.5 * (set.length - 1) + set.reduce((a, q) => a + (have.has(semi(q)) ? 2 : 0) + (midi(q) > x.top - 6 ? 1.5 : 0), 0) + 0.3 * Math.abs(midi(set[0]) - (c.mid ?? m - 6)), slow = sets.length ? sets.reduce((a, b) => (worth(b) < worth(a) ? b : a)) : null;
    if (slow) c.mid = midi(slow[0]);
    const v = c.has('T') ? 'T' : 'A', b = c.compound ? 3 : 2, tenor = slow && midi(slow[0]) < m, step = n > b ? b : 1;
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    if (tenor && midi(slow.at(-1)) - low <= 12 && low >= 43) c.put('B', 0, n, [x.low, ...slow]); // all lie in the hand
    else { c.put('B', 0, tenor ? step : n, [x.low]); if (tenor) c.put('B', step, n - step, slow); }
    if (slow && !tenor) { const late = leans(x, c, 0) ? 1 : 0; c.put('A', late, n - late, slow); }
    for (let k = m - low > c.reach || leans(x, c, 0) ? 1 : 0; k < n; k++) c.put(v, k, 1, [p]);
  },
  /** The melody lies in the left hand, an octave lower; the right hand has its chord on every beat and repeats the top note after it. */
  below(x, c) {
    const n = c.count(x), b = c.compound ? 3 : 2, slots = [], near = under(x, c, 0, n).peak - midi(x.low) <= c.reach; // the hand lets go of a bass that is too far from the melody
    c.put('B', 0, near ? n : Math.min(n, b), [x.low]);
    for (let k = 0; k < n; k += b) {
      const len = Math.min(b, n - k), w = under(x, c, k, len), set = grip({ ...x, sounds: w.sounds }, { from: Math.max(w.peak + 3, 60), to: Math.max(w.peak + 15, 77), size: 3, reach: Math.min(12, c.reach), near: c.near, centre: Math.max(w.peak + 9, 69) });
      if (!set.length) continue;
      c.near = set.map(midi);
      const still = len === 1 || strokes(x, c, k, len) > 1 || leans(x, c, k);
      slots.push([k, still ? len : 1, set]); if (!still) { const top = [set.at(-1)]; slots.push([k + 1, 1, top]); if (len > 2) slots.push([k + 2, 1, top]); }
    }
    play('A', slots, x, c);
  },
  /** A single bass, then grips of two notes in eighths whose voices go apart and come together again. Between two grips of the harmony they may pass by step. */
  grips(x, c) {
    const n = c.count(x), low = midi(x.low), pool = x.over.flatMap((pc) => places(pc, Math.max(low + (low < DEEP ? 7 : 3), 46), Math.min(x.top - 5, 66))).sort((a, b) => midi(a) - midi(b)), pairs = [];
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) { const gap = midi(pool[j]) - midi(pool[i]); if (gap > 2 && gap <= 12) pairs.push([pool[i], pool[j]]); }
    if (!pairs.length) return short(x, c);
    const sung = x.sounds ? [x.sounds] : [], miss = (set) => { const have = new Set([x.low, ...sung, ...set].map(semi)); return x.pcs.reduce((a, pc) => a + (have.has(semi(pc)) ? 0 : number(x, pc) === 5 ? 2 : 6), 0); };
    let best = null;
    for (const one of pairs) for (const two of pairs) {
      const [a, b, d, e] = [...one, ...two].map(midi), apart = d < a && e > b, half = !apart && ((d === a && e > b) || (d < a && e === b));
      if (n > 2 && !apart && !half) continue;
      const near = (i) => (i > 0 && i < 5 ? 0 : 3); // near enough to pass by step
      const cost = miss(n > 2 ? [...one, ...two] : one) + (half ? 3 : near(a - d) + near(e - b)) + (b - a > 7 ? 2 : 0) + (e - d < 7 ? 1 : e - d === 12 ? 3 : 0) + 0.3 * (1.6 * Math.abs((a + b) / 2 - Math.min(x.top - 12, 58)) + Math.abs(a - d - 3) + Math.abs(e - b - 3)) + (c.near ? 0.25 * Math.abs(a - c.near[0]) + 0.25 * Math.abs(b - c.near[1]) : 0);
      if (!best || cost < best.cost) best = { cost, one, two };
    }
    const { one, two } = best ?? { one: pairs[0], two: pairs.at(-1) }, way = one.map((p, i) => { const d = midi(two[i]) - midi(p), q = Math.abs(d) > 2 && Math.abs(d) < 5 ? stepFrom(x, p, Math.sign(d)) : null; return q && Math.abs(midi(two[i]) - midi(q)) < 3 ? q : Math.abs(d) < 3 && d ? p : null; }), pass = way.every(Boolean) && way.some((p, i) => p !== one[i]) ? way : null;
    c.near = one.map(midi);
    const size = c.compound || c.metre.beats % 3 === 0 ? 6 : 4, other = otherBass(x, x.top);
    const steps = pass ? [null, one, pass, two, pass, one] : [null, one, two, one, two, one];
    for (let k = 0; k < n;) {
      const g = Math.floor(k / size), i = k % size, len = Math.min(size, n - g * size), calm = i >= 2 && len === size && (c.bar(x) % 4 === 2 || strokes(x, c, k, size - i) > size - i), turn = size === 4 && g % 2 && pass ? [null, two, pass, one] : steps, stop = calm && i === (size === 6 && pass ? 3 : 2), list = (len === 3 && i === 2) || (stop && turn[i] === pass) ? two : turn[i], long = stop ? size - i : 1;
      if (!i && (n === size || g % 2 === 0 || size === 4)) c.put('B', k, 1, [g % 2 ? other : x.low]);
      else if (!i) c.put('B', k, 1, [other]);
      else c.put('B', k, long, list, list === pass ? { role: 'passing' } : {});
      k += i ? long : 1;
    }
  },
  /** Bass and melody on the beat; the chord comes after it and is held. */
  late(x, c) {
    const n = c.count(x);
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    const [v, chord] = between(x, c, { from: Math.max(50, x.peak - c.reach, midi(x.low) + 7), to: x.top - 5, reach: c.reach, centre: x.top - 11 }, { reach: Math.min(12, c.reach), to: Math.min(x.top - 5, 64), centre: Math.min(x.top - 13, 56) });
    c.put('B', 0, n, [x.low]);
    if (!chord.length) return;
    c.near = chord.map(midi);
    const size = c.compound ? 3 : c.metre.beats % 3 === 0 ? 6 : 4, odd = c.bar(x) % 2;
    for (let k = 0; k < n; k += size) {
      const len = Math.min(size, n - k), cuts = size === 6 && len > 4 ? (odd ? [1, 3] : [1, 5]) : size === 4 && len === 4 && odd && k ? [1, 3] : [1]; // off the beat again: it pulls against the tune
      cuts.forEach((a, i) => { if (a < len) c.put(v, k + a, (cuts[i + 1] ?? len) - a, chord); });
    }
  },
  /** Groups of rising notes within an octave over a bass that is held. */
  rise(x, c) {
    const n = c.count(x), low = midi(x.low), fast = c.unit === 0.25, size = c.compound ? (fast ? 6 : 3) : 4, ceiling = Math.min(x.top - 4, CEILING);
    const ladder = x.over.flatMap((pc) => places(pc, Math.max(low + (low < DEEP ? 7 : 3), 46), ceiling)).sort((a, b) => midi(a) - midi(b)), v = c.has('T') ? 'T' : 'A';
    if (n === 1) return c.put('B', 0, 1, full(x, c));
    if (n === 2) return short(x, c);
    c.put('B', 0, n, [x.low], { join: x.held && c.bar(x) % 2 === 1 });
    if (ladder.length < 2) return ladder.length ? c.put(v, 1, n - 1, ladder) : undefined;
    const width = Math.min(size, ladder.length), starts = ladder.length - width + 1, aim = c.band ?? Math.min(x.top - 18, 50), silent = x.held && c.bar(x) % 2 === 1 ? 0 : 1;
    const line = (s) => Array.from({ length: n - silent }, (_, j) => { const k = j + silent, i = k % size; return ladder[Math.min(starts - 1, s + [0, 1, 0, 2][Math.floor(k / size) % 4]) + (size === 6 && width === 3 ? i % 3 : zigzag(i, width))]; }); // too few notes: up and down again
    const worth = (s) => Math.abs(midi(ladder[s]) - aim) * 0.5 + 5 * lacking(x, line(s)), s = Array.from({ length: starts }, (_, i) => i).reduce((y, z) => (worth(z) < worth(y) ? z : y));
    c.band = (midi(ladder[s]) + Math.min(x.top - 18, 50)) / 2;
    line(s).forEach((p, j) => c.put(v, j + silent, 1, [p]));
  },
  /** Chords for both hands on the beats: octaves in the bass, the melody doubled an octave lower where the hand reaches it, one dotted beat in every bar. */
  chords(x, c) {
    const n = c.count(x), b = c.compound ? 3 : 2, start = placeOf(x, c), dotted = c.compound ? (c.metre.beats > 6 ? 2 : 1) : c.metre.beats % 3 === 0 ? 1 : 2;
    const low = midi(x.low), single = x.over !== x.pcs, octave = raise(x.low, 1), five = !single && low >= 31 && x.pcs.find((pc) => (semi(pc) - semi(x.low) + 12) % 12 === 7), fifth = five && places(five, low + 7, low + 7)[0];
    const bar = c.romantic && !single && !c.slow ? c.bar(x) - (c.begin ?? 0) : 0, answer = c.hymn ? bar % 8 === 7 : bar % 8 > 3; // four bars of chords, then the left hand moves; under a hymn only an inner voice at the end of every other phrase
    for (let k = 0; k < n;) {
      const one = Math.min(b - ((start + k) % b), n - k), rests = c.hymn && !c.march && !answer && one === b && start + k === 0 && k + 2 * b <= n && !strokes(x, c, k + b, b), len = rests ? 2 * b : one; // where the hymn tune holds on, its chord is held with it; a procession keeps its steps
      const w = under(x, c, k, len), beat = Math.floor((start + k) / b), sung = w.sounds, lean = leans(x, c, k), deep = single || midi(octave) > w.top - 9;
      const left = deep ? [x.low] : !k || beat === 0 ? [x.low, octave] : fifth ? [x.low, fifth, octave] : [x.low, octave];
      const twin = sung && !lean && c.has('A') && member(x, sung) && w.peak - midi(sung) < 3 && midi(sung) - 12 < w.top - 2 && midi(sung) - 12 > (deep ? low : midi(octave)) + 2 && !(single && semi(sung) === semi(x.low)) ? raise({ step: sung.step, alter: sung.alter, octave: sung.octave }, -1) : null;
      const below1 = (t) => [...(t ? [t] : []), ...grip(w, { from: Math.max(w.peak - c.reach, (deep ? low : midi(octave)) + 3, t ? midi(t) + 3 : 48), to: w.top - 3, size: t ? 2 : 3, reach: 12, near: c.near, centre: w.top - 7, not: lean ? goalOf(x, c, k) : null })];
      const free = below1(null), rich = twin ? below1(twin) : free, right = lacking(w, free) < lacking(w, rich) ? free : rich; // the whole harmony comes before the octave
      c.near = right.map(midi);
      const own = strokes(x, c, k, len), at5 = strokes(x, c, k + 1, 0.5), snap = !(answer && c.hymn) && beat === dotted && len === b && !c.slow && (c.bare ? own > 1 && !at5 : !own || !at5) /* under a hymn the chords take the dotted beat from it */, cuts = snap ? [[0, 1.5], [1.5, 0.5], ...(b > 2 ? [[2, 1]] : [])] : [[0, len]];
      if (answer && len === b && (!c.hymn || beat === 1) && right.length > 1 && !lean) { answered(x, c, { k, b, low, left, right, w, held: c.hymn }); k += len; continue; }
      cuts.forEach(([a, l], i) => { c.put('B', k + a, l, i && !deep && fifth ? [x.low, fifth, octave] : left); if (right.length) c.put('A', k + a, l, right); });
      k += len;
    }
  },
  /** Two inner voices that sing on while the melody holds, one at a time, by step or within the harmony. */
  free(x, c) {
    const n = c.count(x), plan = voicing(c), own = plan.get(x), i = c.list.indexOf(x), next = (c.list[i + 1]?.h && plan.get(c.list[i + 1])) || null, b = c.compound ? 3 : 2, voices = ['A', 'T'].filter((v) => own[v]), lines = Object.fromEntries(voices.map((v) => [v, [[0, own[v], false]]]));
    const room = (v, p) => p && midi(p) < x.top - 2 && (v === 'A' ? midi(p) >= x.peak - c.reach && (!own.T || midi(p) > midi(lines.T.at(-1)[1]) + 2) : midi(p) > midi(x.low) + 6 && (!own.A || midi(p) < midi(lines.A.at(-1)[1]) - 2)), held = (v) => lines[v].at(-1)[1];
    const begin = placeOf(x, c);
    for (let k = b - 1 - (begin % b); k < n; k += b) {
      if (k < 1) continue;
      if (strokes(x, c, k, 1) || (c.slow && begin + k >= b)) continue; // the melody moves itself, or the piece comes to its end
      const last = k + 1 >= n, far = c.compound && k >= 2 && !strokes(x, c, k - 1, 1);
      for (const v of c.turn++ % 2 ? [...voices].reverse() : voices) {
        const p = held(v), goal = last ? next?.[v] : p, d = goal ? midi(goal) - midi(p) : 0, chord = x.over.flatMap((pc) => places(pc, midi(p) - 5, midi(p) + 5)).filter((q) => Math.abs(midi(q) - midi(p)) > 2 && room(v, q));
        const through = Math.abs(d) > 2 && Math.abs(d) < 5 ? stepFrom(x, p, Math.sign(d)) : null, other = !last && chord.length ? nearest(chord, v === 'A' ? x.top - 8 : x.top - 15) : null, between1 = other && Math.abs(midi(other) - midi(p)) < 5 ? stepFrom(x, p, Math.sign(midi(other) - midi(p))) : null;
        if (through && Math.abs(midi(goal) - midi(through)) < 3 && room(v, through)) lines[v].push([k, through, true]);
        else if (between1 && Math.abs(midi(other) - midi(between1)) < 3 && room(v, between1)) { lines[v].push([k, between1, true]); lines[v].push([k + 1, other, false]); }
        else if (chord.length && (!last || Math.abs(d) < 3)) { const q = nearest(chord, goal ? midi(goal) : midi(p)); lines[v].push([far ? k - 1 : k, q, false]); if (!last) lines[v].push([k + 1, p, false]); } else continue;
        break;
      }
    }
    const turn = n >= 2 * b * (c.metre.beats % 3 === 0 && !c.compound ? 1.5 : 1) && x.over === x.pcs && own.T ? (c.metre.beats % 3 === 0 && !c.compound ? 2 * b : b * Math.floor(n / b / 2)) : 0, up = turn ? otherBass(x, 99) : null, fine = up && up !== x.low && (midi(up) < midi(own.T) - 6 || midi(up) < midi(x.low));
    c.put('B', 0, fine ? turn : n, [x.low]); if (fine) c.put('B', turn, n - turn, [up]);
    for (const v of voices) lines[v].forEach(([k, p, pass], j, l) => {
      const until = l[j + 1]?.[0] ?? n, tied = !j && c.last?.[v] === midi(p) && eq(c.last.t, x.start), late = !j && !tied && leans(x, c, 0) && until > 1 ? 1 : 0;
      c.put(v, k + late, until - k - late, [p], { join: tied, ...(pass ? { role: 'passing' } : {}) });
    });
    c.last = { t: x.stop, ...Object.fromEntries(voices.map((v) => [v, midi(held(v))])) };
  },
};

/** How deep the bass of each texture lies (registers in piano-tools.js). */
export const DEPTH = {
  split: { centre: 40, shifts: [0, -1], room: 20 }, stride: { centre: 42, shifts: [0, -1], room: 20 }, creep: { centre: 51, shifts: [0, -1, 1], from: 46, to: 57 }, note: { centre: 41, shifts: [0, -1] }, below: { centre: 44, shifts: [0, -1, -2, 1], to: 57, span: 16 },
  grips: { centre: 41, shifts: [0, -1], room: 20 }, late: { centre: 43, shifts: [0, -1], room: 15 }, rise: { centre: 40, shifts: [0, -1], room: 19 }, chords: { centre: 35, shifts: [0, -1, -2], from: 28, to: 43, lowest: 28 }, free: { centre: 45, shifts: [0, -1], room: 17 },
};
/** Figures that need a hand between melody and bass; an exercise without it has something else. */
export const SPARE = { note: 'grips', below: 'repeated', late: 'repeated', rise: 'wave', chords: 'dance', free: 'wave' };

/** The last harmony rests: a deep bass, then its chord over two octaves or more, in one or two strokes. */
export function ending(x, c) {
  const n = c.count(x), b = c.compound ? 3 : Math.round(1 / c.unit), long = n >= 4 * b && c.draw.ending % 2 ? 2 * b : b, first = n > b && (c.dance || c.draw.ending % 3) ? long : 0, octave = raise(x.low, 1), low = x.over === x.pcs && midi(octave) < x.top - 5 ? [x.low, octave] : [x.low];
  const w = first ? under(x, c, first, n - first) : x, floor = midi(low.at(-1)) + 3, right = c.has('A') ? c.below ? grip(w, { from: first ? Math.max(w.peak + 3, 60) : w.peak + 3, to: first ? Math.max(w.peak + 14, 79) : w.peak + 12, size: 3, reach: 12, near: c.near, thin: 6, centre: first ? Math.max(w.peak + 8, 68) : w.peak + 9 }) : grip(w, { from: Math.max(w.peak - c.reach, floor, 48), to: w.top - 3, size: 3, reach: 12, near: null, centre: w.top - 8 }) : [];
  if (right.length > 1) {
    c.put('B', 0, n, low);
    return c.put('A', first, n - first, right);
  }
  const left = grip(w, { from: Math.max(floor, 48), to: w.top - 3, size: 3, reach: 12, near: null, centre: w.top - 9 });
  if (n <= b || !left.length) return c.put('B', 0, n, left.length || low.length > 1 ? low : full(x, c));
  c.put('B', 0, first || b, low); c.put('B', first || b, n - (first || b), left);
}
/** Where the accompaniment breathes: the last bar of every four or eight, at the end of each part always, else now and then, each time in its own way. bar -> 'hold' | 'rest' | 'strike'. */
export function breaths(ex) {
  const out = new Map(), bar = METRES[ex.metre].bar, r = rng(ex.settings?.seed ?? 0, 'breath'), phrases = ex.form?.phrases ?? [], parts = ex.form?.sections ?? [], count = Math.round(toNumber(div(ex.length, bar)));
  const ends = phrases.length ? phrases.map((p) => ({ t: p.end, sure: parts.some((s) => eq(s.end, p.end)) })) : Array.from({ length: Math.floor(count / 4) }, (_, i) => ({ t: mul(bar, frac(4 * (i + 1))), sure: i % 2 === 1 }));
  let last = -1;
  for (const { t, sure } of ends) {
    const b = Math.ceil(toNumber(div(t, bar)) - 1e-9) - 1, now = r.next() < 0.7, kind = r.pick(['hold', 'rest', 'strike'].filter((x) => x !== [...out.values()].at(-1)));
    if (b >= count - 2 || b - last < 3 || !(sure || now)) continue;
    out.set(b, kind); last = b;
  }
  return out;
}
/** The figure begins, comes to its highest note after a beat or two and stops there: the last note is held, or rests follow, or a chord is struck once more with the melody. `most`: how many units it may move. */
export function breathe(figure, x, c, kind, most = null) {
  const n = c.count(x), b = Math.round((c.compound ? 1.5 : 1) / c.unit), { put } = c, all = [];
  if (n <= 2) return figure();
  c.put = (v, k, len, list, more) => { if (len > 0) all.push({ v, k, whole: len, list, more }); };
  figure();
  c.put = put;
  const second = Math.min(...all.filter((s) => s.k > 0).map((s) => s.k + 1), n), limit = Math.max(second, most ?? (n > 2 * b ? 2 * b : Math.min(n, Math.max(2, b)))); // the bass alone is no harmony
  const slots = all.filter((s) => s.k < limit).map((s) => ({ ...s, len: Math.min(s.whole, limit - s.k) }));
  const top = (s) => Math.max(...s.list.map(midi)), late = slots.filter((s) => s.k >= Math.min(b, limit - 1)), peak = late.length && !most ? late.reduce((p, s) => (top(s) > top(p) ? s : p)) : null, cut = peak && peak.v !== 'A' ? Math.min(limit, peak.k + peak.len) : limit;
  const kept = slots.filter((s) => s.k < cut), last = Math.max(...kept.map((s) => s.k)), chord = kind === 'strike' && limit < n ? leftChord(under(x, c, limit, n - limit), c) : [];
  for (const s of kept) {
    const len = Math.min(s.len, cut - s.k), tail = s.k === last || s.k + s.whole > cut;
    put(s.v, s.k, !tail ? len : kind === 'hold' ? n - s.k : chord.length && s.v === 'B' ? limit - s.k : len, s.list, s.more);
  }
  if (chord.length) put('B', limit, n - limit, chord);
}
