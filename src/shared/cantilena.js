// The singing top line of the romantic language: a rhythmic motif for each kind of phrase, and pitches found for it as the cheapest path
// through the chords. Used by the engine and by the realiser. Rules, figures and weights: SPEC-ROMANTIC-MELODY.md.
//
// A frame is the note that the hand position (or a fixed guide) gives the top voice in one harmony. It stands at the beginning of its
// harmony, or right after an appoggiatura that leans on it; the line may move away from it only afterwards.
import { HAND_SPANS, METRES, rangesFor } from './constants.js';
import { degreePc, dia, midi, parseDegree, pcDegree, pcKey } from './pitch.js';

const NO = Infinity;
// Between two strikes of the chord the pedal holds it and the hand is free: so far may the line rise above the lowest and the next voice.
const PEDAL = { low: 24, next: 19 };
export const SLOT = 12; // ticks of one slot, as in the engine

// ---- motifs -----------------------------------------------------------------------------------------------------------------------
// One bar (compound metres: half a bar of 12/8, one bar of 6/8) in sixteenths. After the length: the wish for the step into this note in
// scale steps, '*' = free, 'r' = rest, 'a' = lean on the next note. The harmony decides how far a wish can be met.
const OPEN = {
  4: ['6* 2+1 4+4 4-1', '8* 4+5 4-1', '6* 2-1 8+5', '4* 2+2 2+2 6+3 2-1', '6*a 2-1 4+4 4-1', '4* 8+5 4-1', '3* 1+1 4+3 3-1 1-1 4-1', '12* 4+2', '2* 2+2 2+2 2+2 6+2 2-1', '4* 4+2 6+4 2-1', '10* 2+1 2+2 2-1', '4*a 4-1 8+5', '6* 2-4 8+6', '4* 4-3 4+5 4-1',
    '6* 1+1 1-1 8+5', '5* 1+1 1-1 1-1 6+5 2-1', '4* 1+1 1+1 1+1 1+1 8+3', '7* 1+1 6+4 2-1', '2* 2+4 1-1 1-1 1-1 1-1 8+4'],
  3: ['8* 4+4', '6* 2+1 4+3', '4* 8+5', '4*a 4-1 4+4', '6*a 2-1 4+3', '3* 1+1 4+3 4-1', '2* 2+2 2+2 2+2 4-1', '12*', '4* 6+5 2-1', '6* 6+5', '4* 4-3 4+5', '2* 2-3 6+5 2-1', '6* 1+1 1-1 4+4', '4* 1+1 1+1 1+1 1+1 4+2'],
  6: ['6* 4+3 2-1', '10* 2+1', '4* 2+1 6+4', '4*a 2-1 6+3', '6* 6+5', '4* 2-3 6+6', '4* 1+1 1-1 4+4 2-1', '2* 2+2 2+2 6+2', '4* 6+5 2-1', '6* 1+1 1-1 4+4', '4* 1+1 1-1 6+5', '6* 1+2 1+1 1+1 1+1 1-1 1-1'],
};
const ANSWER = {
  4: ['4*a 4-1 4-1 4-1', '6*a 2-1 6-1 2-1', '8*a 8-1', '6* 2-1 4-1 4-1', '4* 2-1 2-1 4+2 4-1', '12*a 4-1', '16*', '6*a 6-1 4+2', '8*a 2-1 1+1 1-1 4-1', '4* 1+1 1-1 1-1 1+1 4+2 4-1', '2* 2-1 2-1 2-1 4+3 4-1', '3*a 1-1 2-1 2-1 8-1'],
  3: ['4* 4-1 4-1', '8*a 4-1', '6* 2-1 4-1', '12*', '4* 2-1 2-1 4-1', '6*a 2-1 4-1', '4*a 8-1', '6* 1+1 1-1 2-1 2-1', '2* 2-1 2-1 2-1 4+2'],
  6: ['4*a 2-1 4-1 2-1', '10*a 2-1', '6*a 6-1', '4* 2-1 6-1', '12*', '6* 4-1 2-1', '2* 2-1 2-1 4+3 2-1', '4* 1+1 1-1 2-1 2-1 2-1'],
};
// last bar of a phrase: the goal is held, then a breath and an upbeat into the next phrase
const CLOSE = {
  4: ['8* 4r 4+2', '10* 2r 4-2', '4*a 4-1 4r 4+2', '8*a 4-1 2r 2+1', '10* 2r 2+1 2+1', '12* 4-3'],
  3: ['8* 2r 2+2', '8* 4r', '4*a 4-1 4+2', '6* 2r 4-2', '4*a 4-1 2r 2+1', '8* 4+2'],
  6: ['6* 4r 2+1', '6*a 4-1 2r', '10* 2r', '6* 2r 2+1 2+1', '6* 4r 2-2', '4*a 2-1 4r 2+2'],
};
const RUN = { 4: ['4* 2-1 2-1 1+1 1+1 1+1 1+1 4+1', '4*a 1-1 1+1 1+1 1+1 4+2 4-1', '2* 1+1 1-1 1-1 1+1 2+2 4-1 4-1', '8* 1+1 1-1 1-1 1+1 4-1'], 3: ['4* 2-1 2-1 2-1 2-1', '4* 1+1 1+1 1+1 1+1 4-1', '6* 1+1 1-1 2-1 2-1'], 6: ['6* 1+1 1+1 1+1 1+1 1+1 1-1', '4*a 2-1 1+1 1-1 1-1 1+1 2-1', '2* 2-1 2-1 2-1 2-1 2-1'] };
const parse = (text) => text.split(' ').map((w) => { const m = /^(\d+)(\*|r|[+-]\d)(a)?$/.exec(w); return { len: +m[1], want: /\d/.test(m[2]) ? +m[2] : null, rest: m[2] === 'r', lean: Boolean(m[3]) }; });

/** A motif that suits the tempo: near the wanted number of notes in a second, no note shorter than the hand can sing. */
function choose(list, { second, target, shortest }, random, not = []) {
  const all = list.map((text) => ({ text, cell: parse(text) })), fits = all.filter(({ cell }) => cell.every((x) => x.len * second >= shortest));
  const pool = (fits.length ? fits : [all.toSorted((a, b) => a.cell.length - b.cell.length)[0]]).map((x) => {
    const rate = x.cell.filter((n) => !n.rest).length / (x.cell.reduce((a, n) => a + n.len, 0) * second);
    return { ...x, weight: Math.exp(-1.3 * Math.abs(rate - target)) * (not.includes(x.text) ? 0.05 : 1) };
  });
  return random.weighted(pool);
}

/** Phrases of four bars where no form names them. */
export function phrasesOf(bars) {
  const out = [];
  for (let at = 0, k = 0; at < bars; k++) { const n = bars - at < 7 && bars - at > 4 ? bars - at : Math.min(4, bars - at); out.push({ from: at, bars: n, motif: 'aaba'[k % 4], section: k % 4 === 2 ? 1 : 0 }); at += n; }
  return out;
}

/** How much the line may move: 0 plain, 1 simple, 2 rich. */
export function richness(settings, level) {
  if (level === 'none') return 0;
  return level === 'florid' || (settings.upperDiminution === 'style' && settings.difficulty >= 4) ? 2 : 1;
}

/** Attacks of the line: a sorted list of {tick, want, lean, rest, soft}. */
function rhythm({ frames, phrases, settings, second, rich, random, total }) {
  const spb = METRES[settings.metre].frame === 'd' ? 4 : 3, compound = METRES[settings.metre].slot[1] === 2, bar = spb * SLOT, unit = compound ? 2 : 3, kind = compound ? 6 : spb;
  const tempo = (more) => ({ second, target: (rich > 1 ? 3.4 : 2) + more, shortest: rich > 1 ? 0.12 : 0.17 }), motifs = new Map(), on = new Map();
  const cells = (list, more, not) => { const n = compound ? 2 : 1, out = []; for (let i = 0; i < n; i++) out.push(choose(list[kind], tempo(more), random, [...not, ...out.map((x) => x.text)])); return out; };
  const motifOf = (id, more) => {
    if (!motifs.has(id)) {
      const heard = [...motifs.values()].flatMap((m) => [...m.a, ...m.b].map((x) => x.text)), a = cells(OPEN, more, heard), b = cells(ANSWER, more - 0.4, heard);
      motifs.set(id, { a, b, a2: compound ? [a[0], ...cells(ANSWER, more, [a[0].text]).slice(0, 1)] : a, run: cells(RUN, more + 1, heard) });
    }
    return motifs.get(id);
  };
  const put = (tick, x) => { if (tick < total) on.set(tick, { tick, soft: false, ...x }); };
  phrases.forEach((p, i) => {
    const variation = p.variation ?? 0, m = motifOf(`${p.motif}${variation}`, 0.5 * Math.min(3, variation)), last = i === phrases.length - 1;
    for (let k = 0; k < p.bars; k++) {
      let list = k === p.bars - 1 ? null : k % 4 === 0 ? m.a : k % 4 === 2 ? m.a2 : k === p.bars - 2 && rich > 1 && p.bars > 2 && i % 2 ? m.run : m.b;
      if (!list) { const c = choose(CLOSE[kind], tempo(-0.6), random); list = compound ? [{ cell: parse(last ? '12*' : '6* 6*') }, last ? { cell: parse('12r') } : c] : [last ? { cell: parse(`${spb * 4}*`) } : c]; }
      let t = (p.from + k) * bar;
      for (const { cell } of list) for (const x of cell) { put(t, { want: x.want, rest: x.rest, lean: x.lean }); t += x.len * unit; }
    }
  });
  phrases.forEach((p, i) => { const o = on.get(p.from * bar); if (i && o) o.want = random.pick([4, 5, 3, null]); }); // the upbeat lies below
  frames.forEach((f, i) => {
    const o = on.get(f.tick), final = i === frames.length - 1;
    if (o) o.rest = false; else on.set(f.tick, { tick: f.tick, want: null, rest: false, lean: false, soft: true });
    on.get(f.tick).frame = f;
    for (const [t, x] of on) if (t > f.tick && t < f.tick + f.ticks && (final || f.sung || (frames[i + 1]?.prepared && (x.rest || t >= f.tick + f.ticks / 2)))) on.delete(t);
  });
  // a phrase whose last bar has several harmonies breathes after its goal
  for (const p of phrases.slice(0, -1)) {
    const from = (p.from + p.bars - 1) * bar, goal = frames.find((f) => f.tick === from), next = goal && frames[frames.indexOf(goal) + 1];
    if (!next || next.prepared || goal.sung || goal.ticks < (compound ? 1 : 2) * SLOT || [...on.values()].some((o) => o.rest && o.tick > from && o.tick < from + bar)) continue;
    const t = from + goal.ticks - 2 * unit;
    for (const x of on.keys()) if (x > t && x < from + goal.ticks) on.delete(x);
    on.set(t, { tick: t, want: null, rest: true, lean: false, soft: false });
  }
  // one or two wide leaps in every phrase, where a chord stands long enough for the fall after them
  for (const p of phrases) {
    const room = frames.filter((f) => f.tick >= p.from * bar && f.tick < (p.from + p.bars - 1) * bar && f !== frames.at(-1) && !f.sung && !f.like && f.ticks >= 2 * SLOT && !frames[frames.indexOf(f) + 1]?.prepared);
    for (const chance of rich > 1 ? [0.95, 0.7, 0.5] : [0.95, 0.7]) {
      if (!room.length || random.next() > chance) continue;
      const f = room.splice(random.int(room.length), 1)[0], inner = [...on.values()].filter((o) => o.tick > f.tick && o.tick < f.tick + f.ticks && !o.rest).sort((a, b) => a.tick - b.tick);
      let o = inner.find((x, i) => inner[i + 1] && x.tick >= f.tick + 2 * unit) ?? inner.find((x) => x.tick <= f.tick + (f.ticks * 2) / 3);
      if (!o) { o = { tick: f.tick + (f.ticks >= 3 * SLOT ? SLOT : f.ticks / 2), rest: false, lean: false, soft: false }; on.set(o.tick, o); }
      const next = inner.find((x) => x.tick > o.tick);
      o.want = 5; o.leap = true; if (next) { next.want = -1; next.lean = false; }
    }
  }
  // what comes back has the rhythm of the first time, a varied return more notes
  frames.forEach((f) => {
    const g = f.like, inside = (x) => [...on.values()].filter((o) => o.tick > x.tick && o.tick < x.tick + x.ticks);
    if (!g || f === frames.at(-1) || f.sung) return;
    for (const o of inside(f)) on.delete(o.tick);
    const first = on.get(g.tick), own = on.get(f.tick); own.lean = first.lean; own.want ??= first.want; own.soft = first.soft;
    for (const o of inside(g)) if (!frames.some((x) => x.prepared && x.tick === f.tick + f.ticks) || (!o.rest && o.tick < g.tick + g.ticks / 2)) on.set(f.tick + o.tick - g.tick, { ...o, frame: undefined, tick: f.tick + o.tick - g.tick });
  });
  const list = () => [...on.values()].sort((a, b) => a.tick - b.tick);
  if (phrases.some((p) => p.richer)) {
    const all = list();
    all.forEach((o, i) => {
      const end = all[i + 1]?.tick ?? total, size = (end - o.tick) / unit, p = phrases.find((x) => x.from * bar <= o.tick && (x.from + x.bars) * bar > o.tick), f = frames.findLast((x) => x.tick <= o.tick);
      if (!p?.richer || o.rest || o.soft || f === frames.at(-1) || f.sung || o.tick >= (p.from + p.bars - 1) * bar || random.next() > (rich > 1 ? 0.75 : 0.5)) return;
      const splits = { 4: [[2], [1, 2, 3]], 6: [[4], [4, 5], [2, 4]], 8: [[4, 6], [4, 5, 6, 7], [6]], 10: [[6, 8]], 12: [[8, 10], [6, 8, 10]] }[size] ?? [];
      const good = splits.filter((s) => s.every((x, k) => ((s[k + 1] ?? size) - x) * second >= (rich > 1 ? 0.12 : 0.17)));
      if (good.length) for (const x of random.pick(good)) put(o.tick + x * unit, { want: null, rest: false, lean: false, extra: true });
    });
  }
  return list();
}

// ---- pitches ----------------------------------------------------------------------------------------------------------------------
const perfect = (a, b) => { const s = (((a.m - b.m) % 12) + 12) % 12, d = (((a.d - b.d) % 7) + 7) % 7; return d === 0 && s === 0 ? 8 : d === 4 && s === 7 ? 5 : d === 4 && s === 6 ? 6 : 0; };
const at = (list, t) => list.findLast((n) => n.tick <= t) ?? null;
const spelled = (pc, d) => ({ step: pc.step, alter: pc.alter, octave: Math.floor(d / 7) });
const num = (p) => ({ p, m: midi(p), d: dia(p) });
const scaleOf = (key) => (key.mode === 'major' ? ['1', '2', '3', '4', '5', '6', '7'] : ['1', '2', '3', '4', '5', '6', '7', '#6', '#7']);

/** Everything that may sound at one attack. type: F frame, C chord, A leaning on the frame, N scale, X chromatic. */
function candidatesFor(o, end, f, before, lower, limits) {
  const { lo, hi, span, chromatic } = limits, voices = Object.entries(lower), out = [], F = num(f.pitch);
  if (f.prepared && o.frame) return [{ ...F, type: 'F', cost: 0 }];
  let floor = lo, ceiling = hi, bassTop = 0;
  const alto = lower.A ?? lower.T;
  for (const [v, list] of voices) for (const n of list) if (n.p && n.tick < end && n.tick + n.ticks > o.tick) {
    if (v === 'B') bassTop = Math.max(bassTop, n.m); else { floor = Math.max(floor, n.m); ceiling = Math.min(ceiling, n.m + (o.frame ? span : PEDAL.low)); if (list === alto) ceiling = Math.min(ceiling, n.m + (o.frame ? 12 : PEDAL.next)); }
  }
  floor = Math.max(floor, bassTop + 1);
  const add = (p, type, cost = 0, more = {}) => { const x = num(p); if (Math.abs(p.alter) < 2 && x.m >= floor && x.m <= ceiling && !out.some((y) => y.m === x.m)) out.push({ ...x, type, cost, ...more }); };
  const chord = f.chord, steps = new Map(chord.map((c) => [c.pc.step, c.pc])), foreign = (pc) => steps.has(pc.step) && steps.get(pc.step).alter !== pc.alter;
  const both = before && (before.key.mode !== f.key.mode || pcKey(before.key.tonic) !== pcKey(f.key.tonic)) ? new Set(scaleOf(before.key).map((d) => pcKey(degreePc(before.key, d)))) : null; // on a pivot chord only what both keys know
  const scale = scaleOf(f.key).map((d) => ({ d, pc: degreePc(f.key, d) })).filter(({ pc }) => !foreign(pc) && (!both || both.has(pcKey(pc))));
  out.push({ ...F, type: 'F', cost: 0 });
  if (o.frame) {
    const leans = !f.bare && end < f.tick + f.ticks && end - o.tick <= 2 * SLOT && end - o.tick <= (f.ticks * 2) / 3;
    if (o.lean !== false && leans) for (const { d, pc } of scale) for (const k of [1, -1]) {
      if (steps.has(pc.step) || ((F.d + k) % 7) !== (dia({ ...pc, octave: 7 }) % 7)) continue;
      const p = spelled(pc, F.d + k), gap = midi(p) - F.m;
      if (Math.sign(gap) === k && Math.abs(gap) <= 2 && !(f.key.mode === 'minor' && ((k > 0 && d[0] === '#') || (k < 0 && /^[67]$/.test(d))))) add(p, 'A', k > 0 ? 0 : 0.3);
    }
    if (o.lean && chromatic && leans && end - o.tick <= SLOT) { const below = spelled({ ...num(f.pitch).p, step: 'CDEFGAB'[(F.d - 1) % 7], alter: 0 }, F.d - 1); below.alter = F.m - 1 - midi(below); if (!steps.has(below.step)) add(below, 'A', 0.4); }
    return out;
  }
  for (const c of chord) for (let k = 4; k <= 6; k++) add({ ...c.pc, octave: k }, 'C', c.tense && c.doubled ? 5 : c.tense ? 0.7 : 0, { tense: c.tense, sounds: c.doubled || pcKey(c.pc) === pcKey(f.pitch) });
  for (const { d, pc } of scale) if (!steps.has(pc.step)) for (let k = 4; k <= 6; k++) add({ ...pc, octave: k }, 'N', 0, { up: d[0] === '#', down: f.key.mode === 'minor' && /^[67]$/.test(d) });
  if (chromatic) for (const c of out.filter((x) => x.type === 'F' || x.sounds)) for (const k of [-1, 1]) { // a semitone beside a chord note
    const p = spelled({ step: 'CDEFGAB'[((c.d + k) % 7 + 7) % 7], alter: 0 }, c.d + k); p.alter = c.m + k - midi(p);
    if (!steps.has(p.step) && !scale.some(({ pc }) => pcKey(pc) === pcKey(p))) add(p, 'X', k < 0 ? 0.6 : 1);
  }
  return out;
}

/** Price of the step from a to b (b being the note of attack o). */
function stepCost(a, b, o) {
  if (!a || !b) return 0;
  const dd = b.d - a.d, n = Math.abs(dd), s = Math.abs(b.m - a.m), frames = a.type === 'F' && b.type === 'F';
  let cost = 0;
  if (b.m === a.m && !n) { // held or repeated
    if (o.tied) return 0;
    if (o.soft) return b.type === 'A' ? -1 : 0;
    cost = o.frame ? 1.5 : 1.7;
  } else {
    if (o.tied || (n > 1 && (b.shut || (o.closes && b.type === 'F')))) return NO;
    if ((n === 1 && s > 2) || (n === 0 && a.type !== 'X' && b.type !== 'X') || (n === 2 && (s < 3 || s > 4)) || (n === 3 && s === 6) || (n === 4 && s === 8) || (n === 5 && (s < 8 || s > 9)) || (n === 6 && (s !== 10 || dd < 0)) || n > 7 || (n === 7 && s !== 12)) { if (!frames) return NO; cost += 4; }
    cost += [0.4, 0.3, 0.45, 0.6, 0.8, 0.9, 1.5, 1][Math.min(7, n)] + (dd < 0 && n > 3 ? 0.9 : 0) + (o.soft ? 0.5 : 0);
    for (const v of o.moves) { // against the voices that move at the same time
      const q = perfect(b, v.now), ms = b.m - a.m, mv = v.now.m - v.was.m;
      if (v.id !== 'B' && b.m < v.was.m) cost += 1.5;
      if (v.id !== 'B' && v.now.m > a.m) cost += 1;
      if (!mv || (q !== 8 && q !== 5)) continue;
      const p = perfect(a, v.was), similar = Math.sign(ms) === Math.sign(mv);
      if (p === q || (p === 6 && q === 5 && v.id === 'B')) return frames ? 8 : NO;
      if (v.id === 'B' && similar && n >= 2) { if (n > 2 && !frames) return NO; cost += 1.5; }
    }
  }
  if (o.leap) cost += dd >= 5 && b.type !== 'N' && b.type !== 'X' ? -5.5 : dd === 4 ? -2 : 0; else if (o.want !== null) cost += dd === o.want ? (n >= 4 ? -2.4 : -1.5) : Math.sign(dd) === Math.sign(o.want) ? (Math.abs(dd - o.want) === 1 ? (n >= 4 ? -1.7 : -0.8) : -0.2) : 0.5;
  return cost;
}

/** Is b good between a and c, and what does the shape of the three cost? */
function shapeCost(a, b, c, o, next) {
  if (!b) return 0;
  const into = a ? b.d - a.d : 0, out = c ? c.d - b.d : 0, x = Math.abs(into), y = Math.abs(out);
  let cost = 0;
  if (b.type === 'A') { if (c?.type !== 'F' || !next || next.frame) return NO; if (x > 2 && into < 0) cost += 1; return cost + (o.lean ? -2 : 1); }
  if (b.type === 'N' || b.type === 'X') {
    if (!c) return NO;
    if (b.type === 'N' && !y && c.m === b.m) return next.frame && !next.soft && x === 1 && o.ticks <= 6 ? 0.3 : NO; // anticipation
    if (y !== 1 || Math.abs(c.m - b.m) > 2) return NO;
    if (b.up && out < 0 || b.down && out > 0) return NO;
    if (b.type === 'X' && (Math.abs(c.m - b.m) !== 1 || !(c.type === 'F' || c.sounds) || o.tick % SLOT + o.ticks > SLOT)) return NO; // it leads to a note that the chord really has, and is not tied over a beat
    if (x > 1) { if (!'FC'.includes(c.type) || Math.sign(into) === Math.sign(out) || o.ticks > next.ticks * 2) return NO; cost += o.lean ? -0.5 : 0.9; }
    if (!'FC'.includes(c.type)) { if (Math.sign(into) !== Math.sign(out)) return NO; cost += 0.3; }
    if (o.ticks > SLOT) cost += 1.2;
    if (o.strong && !o.lean) cost += 0.5;
  } else if (b.tense && y > 1) cost += 1;
  else if (b.heavy && y > 1 && next && !next.frame) cost += 0.8;
  if (!a || !c) return cost;
  const turned = Math.sign(into) !== Math.sign(out);
  if (x === 6 && !(turned && y === 1)) return NO; // a seventh falls back by step
  if (x >= 4) cost += turned && y === 1 ? -0.5 : turned || !y ? 0.2 : 2.2;
  if (x >= 2 && y >= 2 && !turned) cost += [6, 8].includes(x + y) ? 2.5 : x + y > 7 ? 2 : 0.2;
  if (x >= 2 && y >= 2 && turned) cost += x >= 3 && y >= 3 ? 1.2 : 0.5;
  if (into >= 5 && out <= -4) cost += 1.6;
  if (into >= 5 && o.strong && out === -1 && 'FC'.includes(b.type)) cost -= 0.7; // the expressive leap
  if (a.m === c.m && x) cost += 0.6;
  return cost;
}

/** Can c never follow b, whatever came before? Only the quick tests of shapeCost, which rule out most pairs at once. */
function barred(b, c, next) {
  if (!b || 'FC'.includes(b.type)) return false;
  if (b.type === 'A') return c?.type !== 'F' || next.frame;
  return !c || Math.abs(c.d - b.d) > 1 || Math.abs(c.m - b.m) > 2;
}
/** The best line for the attacks: one candidate for each. The prices of the steps do not change between the rounds of `sing` and are kept in o.steps. */
function path(on) {
  let best = null; const back = [];
  for (let i = 0; i < on.length; i++) {
    const o = on[i], C = o.cands, P = i ? on[i - 1].cands : [null], Q = i > 1 ? on[i - 2].cands : [null], now = new Float64Array(P.length * C.length).fill(NO), from = new Int16Array(P.length * C.length);
    o.steps ??= Float64Array.from({ length: now.length }, (_, x) => { const p = P[Math.floor(x / C.length)], c = C[x % C.length]; return i ? (barred(p, c, o) ? NO : stepCost(p, c, o)) : 0; });
    for (let j = 0; j < P.length; j++) for (let k = 0; k < C.length; k++) {
      const step = o.steps[j * C.length + k];
      if (step === NO) continue;
      let low = NO, q = 0;
      if (i < 2) { low = i ? best[j] : 0; if (i) low += shapeCost(null, P[j], C[k], on[i - 1], o); } else for (let h = 0; h < Q.length; h++) {
        const old = best[h * P.length + j];
        if (old >= low + 3) continue;
        const t = old + shapeCost(Q[h], P[j], C[k], on[i - 1], o);
        if (t < low) { low = t; q = h; }
      }
      now[j * C.length + k] = low + step + (C[k]?.price ?? 0); from[j * C.length + k] = q;
    }
    back.push(from); best = now;
  }
  let at2 = best.indexOf(Math.min(...best));
  if (best[at2] === NO) return null;
  const out = Array(on.length);
  for (let i = on.length - 1; i >= 0; i--) {
    const n = on[i].cands.length, k = at2 % n, j = Math.floor(at2 / n);
    out[i] = on[i].cands[k];
    if (i) at2 = back[i][at2] * on[i - 1].cands.length + j;
  }
  return out;
}

const CLIMBS = 5; // places that are tried
/** Places for the one high point, best first: a chord note above all frames, near 70 per cent of the piece. Not in music that comes back later, since its return would
 *  reach as high; but a return may leave its model there and rise above it, after the first note of a harmony. */
function summit(on, frames, total, ending) {
  const high = Math.max(...frames.map((f) => midi(f.pitch))), models = new Set(frames.flatMap((f) => (f.like ? [f.like] : [])));
  const out = [];
  for (const o of on) {
    const t = o.tick / total;
    if (t < 0.5 || t > 0.85 || o.rest || o.ticks < 5 || ending(o.tick)) continue;
    let top = null;
    for (const c of o.cands) if (c && 'FC'.includes(c.type) && !(c.tense && c.type === 'C') && c.m > high && c.m <= high + 9) {
      const score = 0.6 * Math.min(6, c.m - high) - 12 * Math.abs(t - 0.7) - (models.has(o.of) ? 5 : o.of.like ? 1 : 0) - 0.3 * Math.max(0, c.m - midi(o.of.pitch) - 9) + (o.strong ? 1.5 : 0) + Math.min(1.5, (1.5 * o.ticks) / SLOT);
      if (!top || score > top.score) top = { o, m: c.m, score };
    }
    if (top) out.push(top);
  }
  return out.sort((a, b) => b.score - a.score).slice(0, CLIMBS);
}

/** The arch the hand follows: from the middle of the voice up to the high point and back, with a smaller arch in every phrase. */
export function archOf(phrases, frameBars, random) {
  const peak = 0.64 + 0.12 * random.next();
  return (bar) => {
    const t = bar / frameBars, p = phrases.find((x) => x.from <= bar && x.from + x.bars > bar), k = p ? (bar - p.from) / p.bars : 0;
    return 65 + 15 * (t < peak ? 0.75 * (t / peak) ** 1.3 + (t > peak - 0.12 ? 0.25 : 0) : 1 - 0.85 * ((t - peak) / (1 - peak)) ** 0.8) + 5 * Math.sin(Math.PI * Math.min(1, k * 1.15)) - 2.5;
  };
}

/** @param {{frames: object[], lower: Record<string, object[]>, phrases: object[], settings: object, rich: number, second: number, random: object, total: number}} x
 *  frames: {tick, ticks, pitch, key, chord: [{pc, tense, doubled}], prepared, heavy, bare, goal: key of the cadence that ends there or null, sung: null|{tick,ticks,p,role}[], like: frame|null, event}
 *  @returns {null | {tick, ticks, p, role, event, join, frame}[]} notes and rests without gaps */
export function sing({ frames, lower, phrases, settings, rich, second, random, total }) {
  const M = METRES[settings.metre], spb = M.frame === 'd' ? 4 : 3, [lo, hi] = rangesFor(settings.language).S, limits = { lo, hi, span: HAND_SPANS[settings.texture.handSpan], chromatic: settings.difficulty > 1 || rich > 1 };
  for (const list of Object.values(lower)) for (const n of list) if (n.p) Object.assign(n, { m: midi(n.p), d: dia(n.p) });
  const on = rhythm({ frames, phrases, settings, second, rich, random, total });
  const frameAt = (t) => frames.findLastIndex((f) => f.tick <= t);
  on.forEach((o, i) => {
    const end = on[i + 1]?.tick ?? total, k = frameAt(o.tick), f = frames[k];
    o.ticks = end - o.tick; o.of = f; o.tied = Boolean(o.frame && f.prepared && i); o.strong = o.tick % SLOT === 0 && M.slotStrength[(o.tick / SLOT) % spb] > 1;
    const g = frames[k - 1]; const gap = g ? Math.abs(dia(f.pitch) - dia(g.pitch)) : 9;
    o.closes = Boolean(o.frame && gap === 1 && pcDegree(f.key, f.pitch) === '1' && g.chord.some((c) => c.tense)); // the last step into 1 stays a step
    o.moves = i ? Object.entries(lower).flatMap(([id, list]) => { const now = at(list, o.tick), was = at(list, o.tick - 1); return now?.p && was?.p && now !== was && now.m !== was.m ? [{ id, now, was }] : []; }) : [];
    o.cands = o.rest ? [null] : candidatesFor(o, end, f, frames[k - 1]?.event === f.event ? null : frames[k - 1], lower, limits);
    if (o.frame && f.goal) for (const c of o.cands) if (c && pcDegree(f.goal, c.p) === '1' && (c.type === 'A' || gap < 3)) c.shut = true; // and nothing leaps to the 1 that ends a cadence
    if (f.heavy) for (const c of o.cands) if (c?.type === 'F') c.heavy = true;
  });
  let top = null;
  const places = summit(on, frames, total, (t) => phrases.some((p) => t >= (p.from + p.bars - 1) * spb * SLOT && t < (p.from + p.bars) * spb * SLOT)), arch = archOf(phrases, total / (spb * SLOT), { next: () => 0.5 }), place = new Map(on.map((o, i) => [o.tick, i])), banned = new Set();
  const price = (wishes) => on.forEach((o, i) => o.cands.forEach((c) => {
    if (!c) return;
    c.price = c.cost + 0.05 * Math.max(0, Math.abs(c.m - arch(o.tick / (spb * SLOT))) - 4) + (c.type === 'A' && banned.has(o.of) ? NO : 0);
    if (top) { if (o === top.o && c.m === top.m) c.price -= 12; else if (c.type !== 'F' && c.m >= top.m) c.price += 12; else if (c.type !== 'F' && c.m === top.m - 1) c.price += 0.6; }
    if (wishes?.[i] !== undefined) c.price += c.d === wishes[i] ? -4 : 0;
  }));
  let line = null;
  for (const x of [...places, null]) { // the first place that the line can reach
    top = x; price(null); line = path(on);
    if (!line) return null;
    if (top && line[on.indexOf(top.o)].m === top.m) break;
  }
  for (let round = 0; round < 8; round++) {
    if (round) { price(null); line = path(on); }
    if (!line) return null;
    if (frames.some((f) => f.like)) { // second hearing: what returns sings the notes of the first time, moved into its key
      const wishes = on.map((o) => { const g = o.of.like, i = place.get(o.tick - o.of.tick + (g?.tick ?? 0)); return g && !o.extra && i !== undefined && line[i] && on[i].of === g ? line[i].d + dia(o.of.pitch) - dia(g.pitch) : undefined; });
      wishes.forEach((w, i) => { const g = on[i].of.like; if (g && w !== undefined) wishes[place.get(on[i].tick - on[i].of.tick + g.tick)] ??= line[place.get(on[i].tick - on[i].of.tick + g.tick)].d; });
      if (top?.o.of.like) on.forEach((o, i) => { if (o.of === top.o.of && !o.frame) wishes[i] = undefined; }); // there the return goes its own way
      price(wishes); line = path(on);
      if (!line) return null;
    }
    // appoggiaturas must not make parallels from harmony to harmony
    const bad = frames.filter((f, i) => i && [f, frames[i - 1]].some((g) => line[place.get(g.tick)].type === 'A') && Object.values(lower).some((list) => {
      const g = frames[i - 1], a = line[place.get(g.tick)], b = line[place.get(f.tick)], v = at(list, g.tick), w = at(list, f.tick);
      return v?.p && w?.p && v.m !== w.m && a.m !== b.m && [5, 8].includes(perfect(b, w)) && (perfect(a, v) === perfect(b, w) || perfect(a, v) === 6);
    }));
    if (!bad.length) break;
    for (const f of bad) { banned.add(f); banned.add(frames[frames.indexOf(f) - 1]); }
  }
  if (globalThis.DBG) DBG(on, frames, total, top, line);
  const out = [];
  on.forEach((o, i) => {
    const c = line[i], f = o.of, last = out.at(-1), was = line[i - 1];
    if (!c) { out.push({ tick: o.tick, ticks: o.ticks, p: null, role: 'rest', event: f.event, join: false, frame: false }); return; }
    if (o.frame && f.sung) { out.push(...f.sung.map((n) => ({ ...n, event: f.event, join: false, frame: n.role === 'chord' }))); return; }
    const same = last?.p && last.p.octave === c.p.octave && pcKey(last.p) === pcKey(c.p), hold = same && (o.tied || o.soft || !o.frame) && !'NX'.includes(was?.type);
    if (hold && !o.frame) { last.ticks += o.ticks; return; }
    const role = o.tied && same ? 'suspension' : c.type === 'A' ? 'appoggiatura' : 'FC'.includes(c.type) ? 'chord' : was && line[i + 1] && Math.sign(c.d - was.d) === Math.sign(line[i + 1].d - c.d) ? 'passing' : 'neighbour';
    out.push({ tick: o.tick, ticks: o.ticks, p: c.p, role, event: f.event, join: Boolean(hold), frame: c.type === 'F' && (o.frame || on[i - 1].frame && was.type === 'A') });
  });
  return out;
}
/** Chord of a frame for `sing`: its tones and the bass; tense = a leading note or a seventh, doubled = another voice has it already. */
export function chordOf(key, bass, degrees, lowerPitches) {
  const lead = key.mode === 'major' ? '7' : '#7', have = new Set(lowerPitches.map(pcKey)), all = [...new Set([...degrees, ...(/^#|^7$/.test(bass) ? [] : [bass])])], low = parseDegree(bass).degree;
  const dominant = [bass, ...degrees].includes(lead) && ![bass, ...degrees].includes('3');
  return all.map((d) => { const pc = degreePc(key, d); return { pc, doubled: have.has(pcKey(pc)), tense: (d === lead && dominant) || /^#[1345]$/.test(d) || (parseDegree(d).degree - low + 7) % 7 === 6 }; });
}
