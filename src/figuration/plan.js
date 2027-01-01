// The planner: which pattern goes where. It chooses among what the reader has picked (or a manner allows), sets accompaniments by phrase or half
// phrase and ornaments note by note, and leaves the rest as composed. It paints nothing itself. SPEC-PRACTICE.md, section 1.
import { METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { rng as makeRng } from '../shared/random.js';
import { FIGURATION_BY_ID } from './patterns.js';
import { MANNER_BY_ID } from './manners.js';
import { cleanChoice } from './choice.js';
import { alike, earlier, end, joined, later } from './parts.js';
import { accompany, isAccompaniment } from './accompany.js';
import { possible, quickOf } from './ornaments.js';
import { notesOf, placesOf } from './places.js';

/** "Mixed ornaments" stands for these. */
export const MIXED = ['appoggiatura', 'appoggiatura_low', 'mordent', 'upper_mordent', 'turn', 'trill', 'slide', 'passing', 'neighbour', 'division'];
const MODEL_BARS = 2, BODY = ['opening', 'phrase', 'middle', 'return'], CLOSE = ['cadence', 'close', 'final'];
/** Part of the time under an accompaniment, and part of the notes with an ornament. */
const HAND_SHARE = { cadence: 0, few: 0.25, some: 0.5, all: 1 }, NOTE_SHARE = { cadence: 0, few: 0.14, some: 0.34, all: 1 };
const over = (a, b) => cmp(a.from, b.to) < 0 && cmp(b.from, a.to) < 0, hit = (list, set) => list.filter((x) => set.has(x));
export const claims = (voices, spans, from, to) => spans.some((s) => over(s, { from, to }) && s.voices.some((v) => voices.includes(v)));

/** The patterns of a choice with weight, places and way of playing. */
function palette(c) {
  const entries = MANNER_BY_ID[c.manner]?.patterns ?? [], own = !entries.length, out = [];
  for (const id of c.patterns) for (const real of id === 'mixed' ? MIXED : [id]) {
    const f = FIGURATION_BY_ID[real], e = entries.find((x) => x.id === id);
    if (f && !out.some((x) => x.id === real)) out.push({ id: real, f, weight: e?.weight ?? 3, at: e?.at ?? f.at ?? BODY, play: e?.play, steady: e ? e.weight >= 5 : entries.length > 0 && ['romantic', 'suite'].includes(f.group), named: Boolean(e), hand: isAccompaniment(f), voice: f.voice ?? 'S', own });
  }
  return out;
}

/** @returns {{items: object[], played: Map<string, object>, drill: boolean, until: number[]}} the plan, and each accompaniment used as rendered for the whole piece */
export function draft(ex, choice, reserved = []) {
  const c = cleanChoice(choice), bar = METRES[ex.metre].bar, until = c.model ? earlier(mul(bar, frac(MODEL_BARS)), ex.length) : ex.length, amount = c.model && c.amount !== 'cadence' ? 'all' : c.amount;
  const list = palette(c), romantic = (x) => FIGURATION_BY_ID[x.pattern].group === 'romantic', map = placesOf(ex), r = makeRng(ex.settings.seed ?? 0, 'figures', c.manner, c.patterns.join(), c.turn), played = new Map();
  const render = (p) => { if (!played.has(p.id)) played.set(p.id, accompany(ex, p.f, c, until)); return played.get(p.id); };
  const hands = list.filter((p) => p.hand), kinds = amount === 'all' ? 0 : MANNER_BY_ID[c.manner]?.kinds, all = list.filter((p) => !p.hand), free = all.filter((p) => !p.at.includes('cadence'));
  const kept = kinds ? order(free, (p) => (p.weight >= 5 ? 1000 : p.weight), makeRng(ex.settings.seed ?? 0, 'kinds', c.manner, c.turn)).slice(0, kinds) : free, graces = all.filter((p) => !free.includes(p) || kept.includes(p)); // a piece lives on few figures
  const items = hands.length ? carry(ex, { hands, graces, map, r, amount, until, render, through: reserved.through }).flatMap((x) => shares(ex, x, list, render)).flatMap((x) => (reserved.through && (!x.voices.includes('S') || romantic(x)) ? [x] : without(x, reserved))) : [];
  for (const V of ['B', 'S']) items.push(...adorn(ex, { graces: graces.filter((p) => p.voice === V), V, map, r, amount, until: ex.settings?.language === 'romantic' && !ex.piece && !c.model && amount !== 'all' ? sub(ex.length, mul(bar, [2, 1])) : until, taken: [...items, ...reserved.map((x) => ({ ...x, voices: [V] }))], quick: quickOf(ex, c.pace), choice: c }));
  items.sort((a, b) => cmp(a.from, b.from) || (a.layer < b.layer ? -1 : a.layer > b.layer ? 1 : 0));
  return { items, played, until };
}
/** @param {import('../shared/types').Exercise} exercise @param {object} choice @param {{from: number[], to: number[]}[]} [reserved] regions left alone: no ornament is planned there, accompaniments stop at their edge (closesOf in places.js); with `through` only those that would take the melody stop
 *  @returns {{from: number[], to: number[], pattern: string, layer: 'accompaniment'|'ornament', voices: string[], place: string, play?: object, others?: object[], group?: string, variant?: number}[]} `others`: what may stand there instead if the first does not sound clean */
export const planFigures = (exercise, choice, reserved) => draft(exercise, choice, reserved).items;
/** A texture for the piano may double the melody or lay it in the left hand, but in some parts only. The motion of a suite wanders through all voices: the lower ones are one item, the melody counts only where it really moves, so that its other notes are free for ornaments and closes. */
function shares(ex, x, list, render) {
  const p = list.find((y) => y.id === x.pattern), lower = x.voices.filter((v) => v !== 'S');
  if (!['suite', 'romantic'].includes(p.f.group) || !x.voices.includes('S')) return [x];
  const { spans } = effect({ ...ex, voices: [{ id: 'S' }] }, render(p), x.from, x.to);
  return [...(lower.length ? [{ ...x, voices: lower }] : []), ...spans.map((s) => ({ ...x, ...s, voices: ['S'] }))];
}
/** An accompaniment without the regions that something else will paint. */
function without(item, reserved) {
  let parts = [item];
  for (const r of reserved) parts = parts.flatMap((x) => (over(x, r) ? [{ ...x, to: r.from }, { ...x, from: r.to }].filter((y) => cmp(y.from, y.to) < 0) : [x]));
  return parts;
}

/** What an accompaniment really changes between two moments, harmony by harmony, with the voices it takes. */
function effect(ex, notes, from, to) {
  const spans = [], voices = new Set();
  for (const h of ex.harmonies) {
    const a = later(h.start, from), b = earlier(end(h), to);
    if (cmp(a, b) >= 0) continue;
    const moved = ex.voices.map((v) => v.id).filter((v) => !alike(ex.notes[v], notes[v], a, b));
    if (moved.length) { spans.push({ from: a, to: b }); moved.forEach((v) => voices.add(v)); }
  }
  return { spans: joined(spans), voices: ex.voices.map((v) => v.id).filter((v) => voices.has(v)) };
}
/** How much of a span is played by an accompaniment. A dance rhythm counts by bars in which it is heard: a chord that it only holds belongs to it as well. */
function heard(ex, p, spans, x) {
  if (p.f.group !== 'rhythm') return sum(spans) / length(x);
  const bar = METRES[ex.metre].bar, bars = [];
  for (let t = sub(x.from, mod(x.from, bar)); cmp(t, x.to) < 0; t = add(t, bar)) bars.push({ from: t, to: add(t, bar) });
  return bars.filter((b) => spans.some((s) => over(s, b))).length / bars.length;
}
const length = (x) => toNumber(sub(x.to, x.from)), sum = (list) => list.reduce((a, x) => a + length(x), 0);

/** Accompaniments: one for a phrase or half phrase, resting on the last chord. Patterns that belong only to a sequence, a pedal or a close go there. */
function carry(ex, { hands, graces, map, r, amount, until, render, through }) {
  const { phrases, sequences, pedals } = map, items = [], used = {}, bar = METRES[ex.metre].bar, whole = { from: [0, 1], to: until };
  const steady = hands.some((p) => p.steady), full = amount === 'all' || steady;
  const sings = graces.some((p) => p.voice === 'S'), crown = graces.some((p) => p.voice === 'S' && p.at.includes('cadence')), covers = (p) => p.f.group === 'right' || (p.f.group === 'rhythm' && ex.voices.length < 3);
  const goal = steady ? 1 : HAND_SHARE[amount] * (amount === 'all' && sings && hands.every(covers) ? 0.5 : 1);
  let ease = 1; // lowered if no place is good enough
  const put = (p, span, place, least = (p.f.group === 'rhythm' ? 0.5 : 0.6) * ease) => {
    let { from, to } = { from: later(span.from, [0, 1]), to: earlier(span.to, until) };
    if (goal < 1 && crown && covers(p)) for (const x of map.closes) if (cmp(x.cadence.from, from) >= 0 && cmp(x.cadence.from, to) < 0) to = x.cadence.from; // the cadence belongs to its ornament
    if (cmp(from, to) >= 0) return false;
    if (!full && p.f.group !== 'rhythm') { from = edge(ex, from, to, true); to = edge(ex, to, from, false); } // a rhythm keeps ties and suspensions, a broken chord does not
    if (cmp(from, to) >= 0 || items.some((x) => over(x, { from, to }))) return false;
    const { spans, voices } = effect(ex, render(p), from, to);
    if (!spans.length || heard(ex, p, spans, { from, to }) < least) return false;
    items.push({ from, to, pattern: p.id, layer: 'accompaniment', voices, place, ...(p.play ? { play: p.play } : {}) });
    used[p.id] = (used[p.id] ?? 0) + 1;
    return true;
  };
  if (amount === 'cadence') {
    for (const { cadence, close } of map.closes) { // the last bar before the final chord
      const from = earlier(cadence.from, later([0, 1], sub(close.from, bar))), start = ex.harmonies.find((h) => cmp(h.start, from) >= 0)?.start ?? from;
      const pool = hands.filter((p) => p.own || hit(CLOSE, new Set(p.at)).length);
      for (const p of order(pool, (x) => x.weight / (1 + (used[x.id] ?? 0)), r)) if (put(p, { from: start, to: close.from }, 'cadence')) break;
    }
    return items;
  }
  const names = (p, half) => new Set(['phrase', ...(p.first ? ['opening'] : []), ...(p.middle ? ['middle'] : []), ...(p.root !== p.index ? ['return'] : []),
    ...(sequences.some((x) => over(x, half) && sum([cut(x, half)]) >= length(half) / 2) ? ['sequence'] : []), ...(pedals.some((x) => over(x, half) && sum([cut(x, half)]) >= length(half) / 2) ? ['pedal'] : [])]);
  const spots = (p, set) => { const found = hit(p.at, set); return found.length ? found : amount === 'all' || (p.own && !p.at.some((x) => BODY.includes(x)) && !local(p).length) ? ['phrase'] : []; };
  const local = (p) => [...(p.at.includes('sequence') ? sequences.map((x) => ({ ...x, place: 'sequence' })) : []), ...(p.at.includes('pedal') ? pedals.map((x) => ({ ...x, place: 'pedal' })) : [])].filter((x) => cmp(x.from, until) < 0);
  if (amount === 'all' && hands.length === 1 && goal === 1) { put(hands[0], whole, phrases[0].first ? hit(['opening', 'phrase'], new Set(hands[0].at))[0] ?? 'phrase' : 'phrase', 0); return items; } // the full drill
  // With accompaniments everywhere two phrases meet: they change hands where no voice is tied or suspended.
  if (full) phrases.forEach((p, i) => { if (i) { const t = edge(ex, p.from, p.to, true); if (!eq(t, p.from) && cmp(t, phrases[i - 1].from) > 0) phrases[i - 1].turn = p.enter = t; } });
  // First the patterns with a place of their own.
  if (amount !== 'all') for (const p of hands.filter((x) => !x.at.some((y) => BODY.includes(y)))) for (const x of local(p)) {
    const stop = phrases.map((y) => y.end?.close.from).find((t) => t && cmp(t, x.from) > 0 && cmp(t, x.to) < 0); // it does not run over a close
    const first = order(hands.filter((y) => !y.at.some((z) => BODY.includes(z)) && y.at.includes(x.place)), (y) => y.weight / (1 + (used[y.id] ?? 0)), r);
    for (const y of first) if (put(y, { from: x.from, to: stop ?? x.to }, x.place)) break;
  }
  // Then whole phrases. A phrase that returns has the accompaniment of the first time.
  const families = [], whole1 = hands.every((p) => p.f.group === 'romantic') && (ex.settings?.language === 'romantic' || hands.some((p) => p.f.figure === 'below')); // a texture for the piano has its own end
  for (const p of phrases) (families.find((f) => f[0].root === p.root) ?? (families.push([]), families.at(-1))).push(p);
  const last = phrases.at(-1);
  const halves = (q) => {
    const p = { ...q, from: q.enter ?? q.from, to: q.turn ?? q.to };
    const rest = p.end && (!full || (steady && amount !== 'all' && q === last && !through && !whole1)) ? p.end.close.from : p.to, middle = add(p.from, mul(sub(p.to, p.from), [1, 2]));
    const half = ex.harmonies.filter((h) => mod(h.start, bar)[0] === 0 && cmp(h.start, p.from) > 0 && cmp(h.start, rest) < 0).map((h) => h.start).sort((a, b) => Math.abs(toNumber(sub(a, middle))) - Math.abs(toNumber(sub(b, middle))))[0];
    return half && length(p) > 5 * toNumber(bar) ? [{ from: p.from, to: half }, { from: half, to: rest }] : [{ from: p.from, to: rest }];
  };
  const chosen = new Map(), size = (f) => sum(halves(f[0])) * f.length;
  let done = sum(items);
  const target = goal * toNumber(until), chance = families.map((f) => ({ f, key: r.next() + (hands.some((p) => p.at.includes('opening')) && f[0].index === 0 ? 0.6 : 0) + (f.length > 1 ? 0.15 : 0) }));
  if (!full) chance.sort((a, b) => b.key - a.key);
  settle();
  if (!full && items.reduce((a, x) => a + sum(effect(ex, render(byId(x.pattern)), x.from, x.to).spans), 0) < 0.4 * target) { ease = 0.4; settle(); } // hardly anything to hear of what was chosen: then also places where it changes less
  if (amount === 'all' && goal === 1) fillGaps();
  return items;

  function settle() {
    for (const { f } of chance) {
      if (f.some((x) => chosen.has(x.index))) continue;
      if ((!full || goal < 1) && done >= target * 0.85) break;
      if (!full && size(f) > (target - done) * 1.6 && (done > 0.4 * target || families.some((g) => size(g) < size(f) && !g.some((x) => chosen.has(x.index))))) continue; // too much for this amount
      const near = chosen.get(phrases[f[0].index - 1]?.index), sample = halves(f[0]), whole = sum(sample), copies = f.length;
      const free = target - done, take = full || sample.length < 2 || (amount !== 'few' && whole * copies <= free * 1.4) ? [0, 1] : [r.next() < 0.6 ? 0 : 1];
      const weigh = (p) => {
        const at = spots(p, new Set(f.flatMap((x) => sample.length ? [...names(x, x)] : [])));
        if (!at.length) return 0;
        if (p.named && p.f.group === 'romantic' && !p.at.includes(f[0].middle ? 'middle' : 'phrase') && hands.some((q) => q.at.includes(f[0].middle ? 'middle' : 'phrase'))) return 0; // a contrasting section has a texture of its own
        const before = near && phrases[f[0].index - 1].section === f[0].section && near === p.id; // within a section it tends to stay
        return p.weight * (before ? (p.f.group === 'romantic' ? 200 : 3) : 1) * (f[0].middle && p.at.includes('middle') && !used[p.id] ? 2 : 1) / (1 + (before ? 0 : 1.5 * (used[p.id] ?? 0)));
      };
      for (const p of order(hands, weigh, r)) {
        const before = items.length, counted = used[p.id];
        let any = true;
        for (const x of f) {
          const parts = take.map((k) => halves(x)[k]).filter(Boolean), at = spots(p, names(x, x));
          if (!at.length || !parts.length) continue;
          const span = { from: parts[0].from, to: parts.at(-1).to }, place = at.find((y) => y === 'opening' || y === 'return' || y === 'middle') ?? at[0];
          if (put(p, span, place, full ? 0.01 : undefined)) { done += length(span); chosen.set(x.index, p.id); } else if (cmp(span.from, until) < 0) any = false;
        }
        if (items.length > before && (any || full)) break;
        for (const x of items.splice(before)) { done -= length(x); used[p.id] = counted; } // not the first time or not the second time: then never
        for (const x of f) chosen.delete(x.index);
      }
    }
  }
  /** A drill of several patterns: where the one of the phrase has nothing to do for a bar or more, another one may. */
  function fillGaps() {
    const open = [];
    for (const x of items) {
      const done = effect(ex, render(byId(x.pattern)), x.from, x.to).spans;
      let t = x.from;
      for (const s of [...done, { from: x.to, to: x.to }]) { if (cmp(sub(s.from, t), bar) >= 0) open.push({ from: t, to: s.from, by: x }); t = s.to; }
    }
    for (const x of open) for (const p of hands.filter((y) => y.id !== x.by.pattern)) {
      const { spans, voices } = effect(ex, render(p), x.from, x.to);
      if (sum(spans) < 0.6 * length(x)) continue;
      const rest = { ...x.by, from: x.to };
      x.by.to = x.from;
      items.push({ from: x.from, to: x.to, pattern: p.id, layer: 'accompaniment', voices, place: x.by.place }, rest);
      for (const y of open) if (y.by === x.by && cmp(y.from, x.to) >= 0) y.by = rest;
      break;
    }
    for (let i = items.length - 1; i >= 0; i--) if (cmp(items[i].from, items[i].to) >= 0) items.splice(i, 1);
  }
  function byId(id) { return hands.find((p) => p.id === id); }
}
const cut = (a, b) => ({ from: later(a.from, b.from), to: earlier(a.to, b.to) });
/** All that weigh something, in an order drawn by weight. */
function order(list, weigh, r) {
  const left = list.map((x) => ({ x, weight: weigh(x) })).filter((y) => y.weight > 0), out = [];
  while (left.length) { const y = r.weighted(left); out.push(y.x); left.splice(left.indexOf(y), 1); }
  return out;
}
/** Voices that fall silent or come back must not do so inside a tie or a suspension: the nearest change of harmony where none is. */
function edge(ex, t, limit, starts) {
  const upper = ex.voices.map((v) => v.id).filter((v) => v !== 'B'), clean = (x) => upper.every((v) => !ex.notes[v].some((n) => (eq(n.start, x) && (n.tieStop || n.role === 'suspension')) || (cmp(n.start, x) < 0 && cmp(end(n), x) > 0) || (n.role === 'suspension' && eq(end(n), x))));
  const all = [...ex.harmonies.map((h) => h.start), ex.length], i = all.findIndex((x) => cmp(x, t) >= 0);
  for (const k of starts ? [0, 1, -1, 2] : [0, -1, 1, -2]) { const x = all[i + k]; if (x && (starts ? cmp(x, limit) < 0 : cmp(x, limit) > 0) && clean(x)) return x; }
  return t;
}

/** Ornaments of one voice. The notes at the closes first, then the most important others, never two neighbours, until the share of the amount is reached. */
function adorn(ex, { graces, V, map, r, amount, until, taken, quick, choice }) {
  if (!graces.length || !ex.notes[V]) return [];
  const all = notesOf(ex, V, map).filter((x) => cmp(x.note.start, until) < 0 && !claims([V], taken, x.note.start, end(x.note)));
  const varied = ex.settings?.form?.returns === 'varied' || graces.some((p) => p.named && p.at.includes('return'));
  const reachable = new Set(graces.filter((p) => all.some((x) => hit(p.at, x.at).length && fits(p, x))).map((p) => p.id));
  const places = (p, x, back) => hit(p.at, x.at).filter((y) => back || y !== 'return');
  /** Fitting patterns of a note with their weights. A pattern the reader chose himself may go anywhere if the piece has no place for it. */
  function pool(x, back = false) {
    const special = CLOSE.some((y) => x.at.has(y));
    return graces.map((p) => {
      const at = places(p, x, back), home = at.find((y) => CLOSE.includes(y));
      const place = home ?? at.find((y) => y !== 'phrase') ?? at[0] ?? (amount === 'all' || (p.own && (amount === 'cadence' ? special : !reachable.has(p.id))) ? [...x.at].at(-1) : null);
      return { p, place, weight: place && fits(p, x) && (x.next || home === 'final') ? p.weight * (home && home !== 'close' ? 40 : 1) * (x.seq && at.includes('sequence') ? 3 : 1) * (at.length ? 1 : 0.02) : 0 };
    }).filter((y) => y.weight);
  }
  function fits(p, x) { return !(p.id === 'trill' && ex.settings?.language === 'romantic' && !ex.piece && toNumber(x.note.dur) > 1.5) && possible(p.id, x.note, x.next, quick, p.play); }
  const groups = new Map();
  for (const x of all) { x.pool = pool(x); if (x.pool.length) groups.has(x.group) ? groups.get(x.group).push(x) : groups.set(x.group, [x]); }
  const gap = mul(METRES[ex.metre].bar, amount === 'few' ? [1, 1] : [1, 2]), picked = new Map();
  const near = (x) => [x.index - 1, x.index + 1].some((i) => picked.has(i) && picked.get(i).x.group !== x.group); // the note before or after has one
  const close = (x) => near(x) || [...picked.values()].some(({ x: y }) => y.group !== x.group && cmp(x.note.start, add(y.note.start, gap)) < 0 && cmp(y.note.start, add(x.note.start, gap)) < 0);
  const take = (list, key = list[0].group, back = false) => list.forEach((x) => picked.set(x.index, { x, key, back }));
  const rare = Math.min(1, Math.max(...graces.map((p) => p.weight)) / 3); // a school whose ornaments are all rare gets few
  const at = (x, ...names) => names.some((y) => x.at.has(y)), homed = (x) => x.pool.some((y) => ['cadence', 'final'].includes(y.place));
  if (amount === 'all') for (const list of groups.values()) take(list);
  else {
    const closing = [...groups.values()].filter((list) => list.some((x) => at(x, ...CLOSE) && (homed(x) || amount === 'cadence')));
    for (const list of closing) { const own = list.filter((x) => at(x, ...CLOSE)), ranked = own.sort((a, b) => at(b, 'cadence') - at(a, 'cadence')); const free = ranked.filter((x) => !near(x)); if (free.length) take(free); }
    if (amount !== 'cadence') {
      const goal = rare * NOTE_SHARE[amount] * all.length + (amount === 'few' ? 0.5 : 0.75) * picked.size;
      const ranked = [...groups.values()].filter((list) => !picked.has(list[0].index)).map((list) => ({ list, score: Math.min(5, Math.max(...list[0].pool.map((y) => y.weight))) * 0.4 + (list[0].long ? 1.2 : 0) + (at(list[0], 'close') ? 0.6 : 0) + list[0].weight * 0.5 + (list[0].seq ? 1.2 : 0) + r.next() * 3 })).sort((a, b) => b.score - a.score);
      const lead = {}, most = graces.length > 2 ? 0.4 * goal : Infinity; // no pattern swamps the piece, also where no other one fits
      for (const { list } of ranked) { if (picked.size >= goal) break; const first = list[0].pool.reduce((a, b) => (b.weight > a.weight ? b : a)).p.id; if ((lead[first] ?? 0) >= most) continue; const free = list.filter((x) => !picked.has(x.index) && !close(x)); if (free.length * 2 > list.length) { take(free); lead[first] = (lead[first] ?? 0) + free.length; } }
      if (varied) { // a phrase that returns gets more than the first time
        const back = all.filter((x) => x.at.has('return') && !picked.has(x.index)).map((x) => ({ x, more: pool(x, true) })).filter((y) => y.more.length).map((y) => ({ ...y, score: Math.max(...y.more.map((z) => z.weight)) * 0.5 + (y.x.long ? 1 : 0) + r.next() * 1.5 })).sort((a, b) => b.score - a.score);
        let left = Math.round(all.filter((x) => x.at.has('return')).length * rare * (amount === 'few' ? 0.12 : 0.35));
        for (const { x, more } of back) if (left > 0 && !close(x)) { x.pool = more; take([x], `r${x.index}`, true); left--; }
      }
    }
  }
  // The patterns, in the order of time. One that has just been used steps back, except at closes.
  const drawn = new Map(), variants = new Map(), turns = {}, used = {}, out = [];
  let last = null;
  const single = choice.patterns.length === 1 && choice.patterns[0] === 'mixed';
  let turn = choice.turn;
  for (const { x, key } of [...picked.values()].sort((a, b) => a.x.index - b.x.index)) {
    if (!drawn.has(key)) {
      const ends = homed(x), weigh = (y) => y.weight / (1 + (ends ? 0 : 0.7 * (used[y.p.id] ?? 0))) * (!ends && last === y.p.id ? 0.15 : 1) * (!ends && graces.length > 2 && amount !== 'all' && (used[y.p.id] ?? 0) >= 0.4 * picked.size ? 0.02 : 1); // none has more than its part
      const list = single && amount === 'all' ? MIXED.map((_, k) => MIXED[(turn + k * 3) % MIXED.length]).map((id) => x.pool.find((y) => y.p.id === id)).filter(Boolean) : order(x.pool, weigh, r);
      turn++;
      drawn.set(key, list);
      const kind = `${list[0].p.id}|${x.note.dur}`;
      variants.set(key, turns[kind] ?? 0); turns[kind] = (turns[kind] ?? 0) + 1;
      const members = [...picked.values()].filter((y) => y.key === key).length;
      used[list[0].p.id] = (used[list[0].p.id] ?? 0) + members;
    }
    const list = drawn.get(key).filter((y) => fits(y.p, x)).map((y) => ({ pattern: y.p.id, place: placeOf(y, x), ...(y.p.play ? { play: y.p.play } : {}) }));
    if (!list.length) continue;
    last = list[0].pattern;
    out.push({ from: x.note.start, to: end(x.note), ...list[0], layer: 'ornament', voices: [V], others: list.slice(1), group: key, variant: variants.get(key) });
  }
  return out;
  /** Of the places of the pattern the one that this note has. */
  function placeOf(y, x) { return x.at.has(y.place) ? y.place : places(y.p, x, true)[0] ?? 'phrase'; }
}
