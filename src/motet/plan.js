// The plan of a motet: points, entries, overlaps, cadences, the end. It fixes the notes that are not free: motifs, clausulae, the last chords.
// Time in ticks of an eighth (written values), 8 ticks = one bar. Voices are numbered from the top.
import { dOf, mod7, natural, singable, smooth, together } from './tuning.js';
import { makeSubject } from './subject.js';
import { castGroups, groupLevels, beside } from './groups.js';
import { runs } from './amen.js';
import { planCalls, CALL } from './calls.js';
import { MOST, boldCantizans } from './liberty.js';
import { RANGES } from '../shared/constants.js';

const VOICES = { 3: ['S', 'A', 'B'], 4: ['S', 'A', 'T', 'B'] };
/** Compass of a voice as diatonic numbers (28 = middle C). */
const COMPASS = { S: [28, 39], A: [24, 35], T: [21, 32], B: [17, 29] }, WIDEST = 16; // semitones used by one voice
const CANTIZANS = { S: 37, A: 29, T: 24, B: 10 }, TENORIZANS = { S: 23, A: 21, T: 33, B: 10 }; // who sings which clausula, per cent; the bass falls by step of itself often enough
/** How often phrases close on a degree inside a piece, measured in Palestrina (reports/measure.md): the fifth as often as the final. */
const INNER = { 1: 67, 5: 71, 4: 45, 3: 20, 7: 16, 6: 22 };
const table = (o) => Object.entries(o).map(([k, weight]) => ({ k: Number(k), weight }));
const between = ([a, b], rng) => a + rng.int(b - a + 1);

/** Start of every point; `lo` and `hi` bound the last entry. */
function layout(form, L, Tf, manner, rng, count) {
  const chords = (x) => x === 'block' || x === 'calls', calls = form.map((x) => (x === 'calls' ? between(manner.calls[Tf > 150 ? 'long' : 'short'], rng) : 0)), blocks = form.map((x, i) => (calls[i] ? CALL * (calls[i] + 2) : chords(x) ? 8 * between(manner.blockBars, rng) : 0));
  const ns = form.map((x) => (chords(x) ? 0 : Math.max(manner.least && form[0] !== x ? manner.least : count, between(x, rng) - (count === 3 && x[0] > 4 ? rng.int(2) : 0))));
  const free = (manner.lastPoint ? Tf - manner.lastPoint : L - 8) - blocks.reduce((a, b) => a + b, 0), all = ns.reduce((a, b) => a + b, 0) - (manner.lastPoint ? ns.at(-1) : 0), points = []; let at = 0;
  form.forEach((x, i) => { points.push({ kind: chords(x) ? 'block' : 'imitation', ...(calls[i] ? { calls: calls[i] } : {}), start: Math.round(at / 4) * 4, n: ns[i], times: [], voices: [] }); at += blocks[i] || (free * ns[i]) / all; });
  points.forEach((p, i) => { const next = points[i + 1]; p.end = next?.start; const [a, b] = manner.lastEntry[!next ? 'end' : next.kind === 'block' ? 'block' : 'point'], stop = next?.start ?? Tf; p.lo = stop - a; p.hi = stop - b; });
  points.forEach((p, i) => { // places for closes: inside a long point, and where it ends
    const next = points[i + 1], stop = next?.start ?? Tf; p.free = manner.joins < 1 && next?.kind === 'imitation' && p.kind === 'imitation' && !points[i - 1]?.free && (points.length > 2 || i) && rng.next() >= manner.joins; // no formal close where it ends
    p.dueAt = next?.kind === 'block' ? manner.stopAt.map((x) => stop - x) : next ? [stop - 8, stop - 4, stop, stop + 4] : [Tf]; p.closeAt = stop - p.start >= 64 ? [0, 4, 8, 12, 16, 20].map((x) => p.start + (i ? 24 : 32) + x).filter((t) => t <= stop - 28) : [];
  });
  if (manner.paired) rng.pick(points.filter((p) => p.kind === 'imitation')).paired = true; // one point in every piece for two voices against one
  return points;
}
/** Times and voices of the entries of one point: every voice takes part, none returns too soon. `last` = each voice's latest entry. */
function castPoint(p, opening, last, count, manner, rng, final) {
  const roomFor = (times, voices, latest) => {
    const free = (at) => latest.map((_, v) => { const own = times.filter((_, k) => voices[k] === v), before = own.filter((t) => t < at).pop() ?? last[v]; return before >= 0 && before <= at - manner.clear && !own.some((t) => t >= at - 4 && t < at + manner.arrival); });
    return p.dueAt.some((at) => free(at).filter(Boolean).length > 1);
  };
  const G = p.paired ? manner.paired : manner.groups; if (G) return castGroups(p, { first: opening, final, last, count, G, phrase: manner.phrase, rng, room: roomFor });
  const open = table(manner.opening), later = table(manner.later);
  search: for (let n = 0; n < 300; n++) {
    const times = [p.start]; for (let k = 1; k < p.n; k++) times.push(times[k - 1] + 2 * rng.weighted(opening && k < count ? open : later).k);
    if (times.at(-1) < p.lo || times.at(-1) > p.hi) continue;
    const seen = new Set(), voices = [], latest = [...last];
    for (const t of times) {
      const able = [...latest.keys()].filter((v) => (latest[v] < 0 || t - latest[v] >= 2 * manner.phrase) && (seen.size >= count || !seen.has(v))); if (!able.length) continue search;
      const v = rng.weighted(able.map((v) => ({ v, weight: 1 + Math.max(0, Math.min(60, latest[v] < 0 ? 30 : t - latest[v] - 24)) / 12 }))).v;
      voices.push(v); seen.add(v); latest[v] = t;
    }
    // two voices must have sung their motif before a close is due, or no clausula finds its place
    const free = (at) => latest.map((_, v) => { const own = times.filter((_, k) => voices[k] === v), before = own.filter((t) => t < at).pop() ?? last[v]; return before >= 0 && before <= at - manner.clear && !own.some((t) => t >= at - 4 && t < at + 6); });
    const room = (at) => free(at).filter(Boolean).length > 1;
    if (p.closeAt.length && !p.closeAt.some(room)) continue; if (!p.free && !p.dueAt.some(room)) continue;
    return { times, voices, latest };
  }
  return null;
}

export function planMotet({ bars, count, T, manner, rng, brief = null, why = () => null }) {
  const L = bars * 8, names = VOICES[count], bass = count - 1, comp = names.map((n) => { let [a, b] = COMPASS[n]; while (T.M[natural(a)] < RANGES[n][0]) a++; while (T.M[natural(b)] > RANGES[n][1]) b--; return [a, b]; });
  const [Tf, four, last] = rng.pick(manner.ends).map((x) => L - x);
  const points = layout(rng.pick((manner.forms[`${bars}/${count}`] ?? manner.forms[bars]).filter((x) => !brief || x.includes('calls') === brief.calls)), L, Tf, manner, rng, count);
  let F = names.map(() => []), last0 = Array(count).fill(-99); const first = names.map(() => Infinity), entryTimes = names.map(() => []);
  const stops = points.filter((p) => p.kind === 'block').map((p) => p.start), restsSoon = (w, t) => entryTimes[w].some((x) => x > t && x <= t + 5);
  const carried = (t, i, j) => { for (let w = Math.max(i, j) + 1; w < count; w++) if (first[w] <= t && !restsSoon(w, t)) return true; return false; };
  const span = (v, notes) => { let lo = 999, hi = 0; for (const n of [...F[v], ...notes]) { if (!n.p) continue; lo = Math.min(lo, T.M[n.p]); hi = Math.max(hi, T.M[n.p]); } return hi - lo; };
  const add = (v, notes) => { F[v].push(...notes); F[v].sort((a, b) => a.s - b.s); };

  // motifs with their entries
  const place = (v, level, low, high) => {
    const [a, b] = comp[v]; let best = null, off = 99;
    for (let d = a; d <= b; d++) if (d % 7 === T.degreeAt(level) && d + low >= a && d + high <= b) { const o = Math.abs(d + (low + high) / 2 - (a + b) / 2); if (o < off) { best = d; off = o; } }
    return best;
  };
  const used = []; let home = null;
  for (const p of points) {
    if (p.kind === 'block') { last0.fill(p.start); continue; }
    for (let n = 0; n < 10 && !p.subject; n++) {
      const cast = castPoint(p, p === points[0], last0, count, manner, rng, p === points.at(-1)); if (!cast) return why('cast');
      const grouped = Boolean(cast.mates), base = home === null && manner.ground ? 0 : home === null ? rng.weighted([{ l: 0, weight: 3 }, { l: 4, weight: T.name === 'phrygian' ? 0 : 2 }]).l : rng.weighted([0, 4, 3, 2, 5].map((l, i) => ({ l, weight: T.degreeAt(l) === T.fa ? 0 : [3, 3, 2, 1, 1][i] }))).l;
      // the answer: at the opening it stays on the final and the fifth of the mode, later it goes where it likes
      const answers = base === 4 ? [[3, 7], [4, home === null ? 1 : 3]] : [[4, 5], [3, home === null && T.name !== 'phrygian' ? 1.5 : 3]];
      let prev = 0; const levels = grouped ? groupLevels(cast, { base, first: home === null, strict: p.paired, count, T, rng }) : cast.times.map((_, k) => { if (!k) return base; const options = prev === 0 ? [...answers, [0, 2]] : [[0, 6], [prev, 1.5]]; prev = rng.weighted(options.filter(([l]) => T.degreeAt(base + l) !== T.fa).map(([l, weight]) => ({ l, weight }))).l; return mod7(base + prev); }); if (!levels) continue;
      const ground = home === null && manner.ground ? { t: [...cast.times].sort((a, b) => a - b)[1], letter: T.degreeAt(0) } : null;
      const before = [first.slice(), entryTimes.map((x) => x.slice())];
      cast.voices.forEach((v, k) => { first[v] = Math.min(first[v], cast.times[k]); entryTimes[v].push(cast.times[k]); });
      const s = makeSubject({ entries: cast.times.map((at, k) => ({ v: cast.voices[k], at, level: levels[k], mate: cast.mates?.[k] ?? null })), T, manner, rng, place, beside: (lead, leads, v, low, high) => beside(lead, leads, v, comp[v], low, high, Boolean(ground)), others: F, carried, used, count, sound: (done) => { // the first two voices stand on the final
        if (!ground) return true; const now = done.flatMap((e) => e.notes.filter((n) => n.s <= ground.t && n.e > ground.t)); return now.length < 2 || dOf(now.reduce((a, n) => (T.M[n.p] < T.M[a.p] ? n : a)).p) % 7 === ground.letter;
      } });
      const vacant = (at) => names.filter((_, v) => { const own = [...F[v], ...(s?.entries ?? []).filter((e) => e.v === v).flatMap((e) => e.notes)]; return own.some((n) => n.s < at - 6) && !own.some((n) => n.e > at - 6 && n.s < at + 6); }).length > 1;
      if (!s || (p.closeAt.length && !p.closeAt.some(vacant)) || (!p.free && !p.dueAt.some(vacant)) || s.entries.some((e) => e.notes.some((n) => T.M[n.p] < RANGES[names[e.v]][0])) || cast.voices.some((v) => span(v, s.entries.filter((e) => e.v === v).flatMap((e) => e.notes)) > WIDEST - 1)) { before[0].forEach((x, v) => { first[v] = x; }); before[1].forEach((x, v) => { entryTimes[v] = x; }); continue; }
      Object.assign(p, { times: cast.times, voices: cast.voices, subject: s, entries: s.entries }); last0 = cast.latest; home = base; used.push(s); if (ground) p.ground = ground; p.third = cast.third;
      for (const e of s.entries) add(e.v, e.notes.map((n, i) => ({ ...n, kind: 'motif', ...(i ? {} : { first: true }) })));
    }
    if (!p.subject) return why('motif');
  }

  // clausulae
  let cadences = [];
  const reach = (v, s, p) => { // can the free line of voice v arrive at p by time s?
    const before = F[v].findLast((n) => n.s < s); if (!before) return false; if (before.e > s) return false;
    const gap = (s - before.e) / 2, dd = Math.abs(dOf(before.p) - dOf(p));
    if (gap === 0) { const k = F[v].indexOf(before), older = F[v][k - 1]; return before.p !== p && singable(before.p, p, T) && (!older || older.e < before.s || smooth(older.p, before.p, p, T)); }
    return gap >= 1 && dd <= gap * 1.3 + 1.5;
  };
  const roomAfter = (v, t) => { const n = F[v].find((x) => x.s >= t - 4); return !n || (n.first && n.s >= t + 2 && !stops.some((b) => n.s === b)) || (!n.first && n.s >= t); };
  /** No other fixed voice may double a leading note. */
  const doubled = (l, notes) => notes[0].kind === 'cantizans' && l.some((n) => n.s < notes[1].e && n.e > notes[1].s && dOf(n.p) % 7 === dOf(notes[1].p) % 7);
  const fits = (v, notes) => F.every((l, w) => w === v || !doubled(l, notes) && together(l, notes, T, (t) => carried(t, v, w)));
  const octaves = (v, letter) => { const out = []; for (let d = comp[v][0]; d <= comp[v][1]; d++) if (d % 7 === letter) out.push(d); return out; };
  const bold = () => cadences.filter((c) => c.liberty).length < Math.min(MOST, manner.liberties);
  function cadenceAt(at, i, final) {
    const letter = T.degreeAt(i), up = T.step(i), down = T.step(i + 6), phrygian = up === 1, raise = !phrygian && down === 2 ? 1 : 0, found = [];
    const notesOf = (role, d, end) => (role === 'cantizans' ? [{ s: at - 6, e: at - 2, p: natural(d) }, { s: at - 2, e: at, p: natural(d - 1) + raise }, { s: at, e: end, p: natural(d) }]
      : role === 'tenorizans' ? [{ s: at - 4, e: at, p: natural(d + 1) }, { s: at, e: end, p: natural(d) }] : [{ s: at - 4, e: at, p: natural(d) }, { s: at, e: end, p: natural(d) }]).map((n) => ({ ...n, kind: role }));
    const able = (role, v, from) => octaves(v, letter).filter((d) => d - 1 >= comp[v][0] && d + 1 <= comp[v][1]).map((d) => ({ v, d, notes: notesOf(role, d, at + manner.arrival) }))
      .filter((x) => first[v] < at - 6 && roomAfter(v, at + (final ? 0 : manner.arrival)) && !F[v].some((n) => n.e > from && n.s < at + manner.arrival) && reach(v, from, x.notes[0].p) && span(v, x.notes) <= WIDEST && fits(v, x.notes));
    /** The falling step may be in a motif already: then the clausula is covered by an entry. */
    const inMotif = (v) => { const k = F[v].findIndex((n) => n.e === at), a = F[v][k], b = F[v][k + 1]; return a?.p && b?.p && b.s === at && a.s <= at - 4 && b.e - b.s >= 2 && a.p === natural(dOf(b.p) + 1) && b.p % 3 === 1 && dOf(b.p) % 7 === letter ? [{ v, d: dOf(b.p), notes: [a, b], shared: true }] : []; };
    /** Schütz: other ways to the leading note. */
    const free = (v) => (final || !manner.liberties || !bold() ? [] : octaves(v, letter).filter((d) => d - 1 >= comp[v][0] && d + 2 <= comp[v][1]).flatMap((d) => boldCantizans(at, d, raise, at + manner.arrival, T).map((o) => ({ v, d, ...o })))
      .filter((x) => first[v] < at - 8 && roomAfter(v, at + manner.arrival) && !F[v].some((n) => n.e > at - 8 && n.s < at + manner.arrival) && reach(v, at - 8, x.notes[0].p) && span(v, x.notes) <= WIDEST && fits(v, x.notes)));
    for (let c = 0; c < count; c++) for (const x of [...able('cantizans', c, at - 6), ...free(c)]) for (let t = 0; t < count; t++) if (t !== c) for (const y of [...able('tenorizans', t, at - 4), ...(final ? [] : inMotif(t))]) {
      if (final && c === bass) continue;
      const gap = x.d - y.d; if (![0, 7, 14, -7].includes(gap) || (gap <= 0 && c < t && gap < 0)) continue;
      if (!together(x.notes, y.notes, T, () => true)) continue;
      const under = Math.min(T.M[natural(x.d)], T.M[natural(y.d)]), evades = F.some((l) => l.some((n) => n.p && n.s <= at && n.e > at && T.M[n.p] < under && dOf(n.p) % 7 !== letter)); // an entry below turns the close aside
      found.push({ at, i, phrygian, x, y, evades, weight: (evades ? 0.25 : 1) * CANTIZANS[names[c]] * TENORIZANS[names[t]] * (gap === 7 || gap === 0 ? 1 : 0.5) * (gap < 0 ? 0.3 : 1) * (x.liberty ? manner.bold : 1), ...(x.liberty ? { liberty: x.liberty } : {}) });
    }
    return found;
  }
  /** 5-1 in the bass under a clausula of two upper voices. */
  function underpin(c) {
    if (c.phrygian || [c.x.v, c.y.v].includes(bass) || first[bass] > c.at - 6 || !roomAfter(bass, c.at + manner.arrival) || F[bass].some((n) => n.e > c.at - 4 && n.s < c.at + manner.arrival)) return null;
    for (const d of octaves(bass, T.degreeAt(c.i)).sort((a, b) => Math.abs(a - 22) - Math.abs(b - 22))) for (const five of [d - 3, d + 4]) {
      if (d === c.x.d || five < comp[bass][0] || five > comp[bass][1]) continue;
      const notes = [{ s: c.at - 4, e: c.at, p: natural(five), kind: 'bassizans' }, { s: c.at, e: c.at + manner.arrival, p: natural(d), kind: 'bassizans' }];
      if (singable(notes[0].p, notes[1].p, T) && reach(bass, c.at - 4, notes[0].p) && span(bass, notes) <= WIDEST && fits(bass, notes)) return { v: bass, d, notes };
    }
    return null;
  }
  const commit = (c) => { for (const r of [c.x, c.y, c.z]) if (r && !r.shared) { r.notes.at(-1).arrival = true; add(r.v, r.notes); } cadences.push(c); cadences.sort((a, b) => a.at - b.at); };

  // the end first: clausula, then the plagal turn under a held final
  const ends = cadenceAt(Tf, 0, true); if (!ends.length) return why('ending');
  // the bass carries the last close: it falls 2-1 itself or adds 5-1; only the Phrygian close can do without
  const carriedEnds = ends.map((e) => ({ ...e, z: e.y.v === bass || (e.phrygian && rng.next() < 0.5) ? null : underpin(e) })).filter((e) => e.y.v === bass || e.phrygian || e.z); if (!carriedEnds.length) return why('ending');
  const end = rng.weighted(carriedEnds.map((e) => ({ ...e, weight: e.weight * (e.z ? manner.bassizansFinal : 1 - manner.bassizansFinal) }))); end.last = true;
  const holder = end.x.v; commit(end);
  end.x.notes.at(-1).e = L; delete end.x.notes.at(-1).arrival;
  const lowIn = [end.y, end.z].find((r) => r?.v === bass), finals = octaves(bass, T.degreeAt(0)).filter((d) => d >= 18 || count === 3).sort((a, b) => a - b), d1 = lowIn?.d, turnTo = (f) => natural(f) - (f % 7 === T.fa && T.name === 'lydian' ? 1 : 0); // the Lydian fourth is lowered for the plagal turn
  const turns = finals.flatMap((d) => [d + 3, d - 4].map((f) => ({ d, f }))).filter(({ d, f }) => f >= comp[bass][0] && f <= Math.min(comp[bass][1], end.x.d) && d <= end.x.d && (d1 === undefined || (singable(natural(d1), turnTo(f), T) && smooth(lowIn.notes.at(-2).p, natural(d1), turnTo(f), T))) && smooth(natural(d1 ?? d), turnTo(f), natural(d), T))
    .map((x) => ({ ...x, notes: [{ s: four, e: last, p: turnTo(x.f), kind: 'plagal' }, { s: last, e: L, p: natural(x.d), kind: 'last' }] })).filter((x) => span(bass, x.notes) <= WIDEST && singable(x.notes[0].p, x.notes[1].p, T));
  if (!turns.length) return why('turn');
  const turn = rng.weighted(turns.map((x) => ({ ...x, weight: x.d < 25 ? 2 : 1 })));
  if (lowIn) { lowIn.notes.at(-1).e = four; delete lowIn.notes.at(-1).arrival; }
  add(bass, turn.notes);
  const third = natural(T.degreeAt(2)) % 21 + (T.step(0) + T.step(1) === 3 ? 1 : 0), chord = new Set([natural(T.degreeAt(0)) % 21, third, natural(T.degreeAt(4)) % 21]);
  for (let v = 0; v < bass; v++) if (v !== holder) add(v, [{ s: last, e: L, set: chord, kind: 'last', p: 0 }]);

  if (manner.amen && rng.next() < manner.amen) for (const { v, notes } of runs({ four, last, rng, fourth: T.degreeAt(3), voices: names.map((_, v) => ({ v, r: rng.next() })).filter(({ v }) => v !== bass && v !== holder).sort((a, b) => a.r - b.r).map((x) => x.v),
    place: (v, letter) => octaves(v, letter).filter((d) => d + 4 <= comp[v][1]), fits: (v, notes) => !F[v].some((n) => n.e > notes[0].s && n.s < notes.at(-1).e) && span(v, notes) <= WIDEST && fits(v, notes) })) add(v, notes);

  // inner cadences: one near every join, more where the way is long
  const degrees = T.cadences.map((d) => ({ i: T.index(d), weight: INNER[T.index(d) + 1] ?? 10 })), entriesAt = points.flatMap((p) => p.times);
  const pick = (times, share = 1) => {
    const all = [];
    for (const at of times) {
      if (at < 8 * manner.firstCadence || at % 4 || cadences.some((c) => Math.abs(c.at - at) < 8 * manner.cadenceGap)) continue;
      if (points.some((p) => p.kind === 'block' && at > p.start - 4 && at < (p.close ?? p.end))) continue;
      for (const { i, weight } of degrees) {
        const near = cadences.filter((c) => Math.abs(c.at - at) < 80 && c.i === i).length, list = cadenceAt(at, i, false); if (!list.length) continue;
        const enters = entriesAt.some((t) => Math.abs(t - at) <= 4) ? 5 : entriesAt.some((t) => t > at && t <= at + 12) ? 2 : 1, w = weight * (near ? 0.35 : 1) * (i === 0 && cadences.every((c) => c.i === 0) ? 0.4 : 1) * (at % 8 ? 0.5 : 1) * enters;
        for (const c of list) all.push({ ...c, weight: w * c.weight });
      }
    }
    if (!all.length) return false;
    const c = rng.weighted(all); if (rng.next() < manner.bassizans * share) c.z = underpin(c); commit(c); return true;
  };
  const range = (a, b) => { const out = []; for (let t = Math.ceil(a / 4) * 4; t <= b; t += 4) out.push(t); return out; };
  const joins = () => points.every((p, i) => { if (!i) return true; const s = p.kind === 'block' ? p.start : p.times[0], before = points[i - 1]; if (before.free) return true; if (before.kind === 'block') { const from = before.calls ? before.start + before.calls * CALL + 12 : before.end - 12; before.close = from; if (!pick(range(from, before.end + 4))) return false; before.close = cadences.find((c) => c.at >= from).at; return true; } return pick(p.kind === 'block' ? manner.stopAt.map((x) => s - x) : range(s - 8, s + 14)) || (manner.joins < 1 && p.kind !== 'block'); });
  const fill = () => {
    for (let n = 0; n < 8; n++) { // the longest way without a close
      const marks = [0, ...cadences.map((c) => c.at)]; let g = 0; for (let k = 1; k < marks.length - 1; k++) if (marks[k + 1] - marks[k] > marks[g + 1] - marks[g]) g = k;
      const way = marks[g + 1] - marks[g]; if (way <= 8 * manner.cadenceAim + 8 && cadences.length > 1) return true;
      if (!pick(range(marks[g] + 28, marks[g + 1] - 28))) return way <= 8 * manner.cadenceGap[1] && cadences.length > 1;
    }
    return true;
  };
  /** Closes on more than one degree, the first in time, no long way without one. */
  const spread = () => { const marks = [0, ...cadences.filter((c) => !c.evades).map((c) => c.at)]; return new Set(cadences.map((c) => c.i)).size > 1 && marks.every((t, k) => !k || t - marks[k - 1] <= 80); };
  let settled = false; for (let n = 0; n < 12 && !settled; n++) { const keep = [F.map((l) => l.slice()), cadences.slice()]; settled = joins() && fill() && spread(); if (!settled) [F, cadences] = keep; }
  if (!settled) return why('cadences');
  // chordal passages: one rhythm for all, the pitches are left to the search
  for (const p of points) if (p.kind === 'block') {
    if (p.calls) { const c = planCalls(p.start, p.calls, T, comp, rng); if (!c) return why('calls'); p.lines = c.lines; p.silent = c.silent; }
    let t = p.start + (p.calls ?? 0) * CALL; const rhythm = [];
    while (t < p.close - 6) { for (const x of rng.pick(manner.blockRhythms)) { if (t >= p.close - 6) break; const d = Math.min(2 * x, p.close - 6 - t); rhythm.push({ s: t, e: t + d, p: 0, kind: 'block', any: true }); t += d; } }
    if (rhythm.length < (p.calls ? 2 : 5) || F.some((l) => l.some((n) => n.s < p.close - 6 && n.e > p.start && !['cantizans', 'tenorizans', 'bassizans'].includes(n.kind)))) return why('block');
    p.wide = rhythm;
  }
  for (const p of points) if (p.wide) F.forEach((l, v) => { const until = l.find((n) => n.s >= p.start)?.s ?? L; add(v, p.wide.filter((n) => n.e <= until).map((n, i) => ({ ...n, ...(i || p.calls ? {} : { first: true }) }))); });
  for (const p of points) if (p.lines) p.lines.forEach((l, v) => add(v, l.map((n, i) => (i ? n : { ...n, first: true }))));
  const silent = new Set(points.flatMap((p) => p.silent ?? []));
  // from the third statement of a point on more than two voices should be heard
  const company = new Set(); if (manner.company) points.forEach((p, i) => { if (p.third) for (let t = p.third; t < Math.min(Tf, points[i + 1]?.start ?? Tf); t++) company.add(t); });
  return { ground: points[0].ground ?? null, company, L, count, names, bass, comp, limits: names.map((n) => RANGES[n]), points, cadences, F, last, four, Tf, holder, first, chord, silent };
}
