// The plan of a motet in the manner of Palestrina: a brief is drawn first (form, rhythms of the motifs), then point after point is grown from its
// motif together with the closes that belong to it. It fixes the notes that are not free: motifs, clausulae, the last chords.
// Time in ticks of an eighth (written values), 8 ticks = one bar. Voices are numbered from the top. plan.js is the older plan, which other manners use.
import { dOf, mod7, natural, singable, smooth, together, tritoneFree } from './tuning.js';
import { crossed, growPoint, lengthOf } from './grow.js';
import { weave } from './weave.js';
import { RANGES } from '../shared/constants.js';

const VOICES = { 3: ['S', 'A', 'B'], 4: ['S', 'A', 'T', 'B'] };
/** Compass of a voice as diatonic numbers (28 = middle C). */
const COMPASS = { S: [28, 39], A: [24, 35], T: [21, 32], B: [17, 29] }, WIDEST = 16, DEAD = 3; // semitones used by one voice
const CANTIZANS = { S: 37, A: 29, T: 24, B: 8 }, TENORIZANS = { S: 23, A: 21, T: 33, B: 6 }; // who sings which clausula, per cent; the bass falls by step of itself often enough
/** How often phrases close on a degree inside a piece, measured in Palestrina (reports/measure.md): the fifth as often as the final. */
const INNER = { 1: 40, 5: 71, 4: 45, 3: 20, 7: 16, 6: 22 }; // the final less often than measured (67), since every short piece ends on it
const between = ([a, b], rng) => a + rng.int(b - a + 1);

/** What is drawn before anything is tried, so that easy rhythms do not push out the others: the form, and a rhythm and a leap for every motif. */
export function drawBrief({ bars, manner, rng, broad = null }) {
  let form = rng.pick(manner.forms[bars]); const songs = [], isLong = (r) => r[0] >= 4;
  for (const k of form.keys()) { // `broad`: which motifs begin with a long note, settled once for the whole search, or the kind that fits more easily would win
    const wanted = broad ? broad[k] : rng.next() < manner.longFirst, pool = manner.rhythms.filter(([r]) => isLong(r) === wanted && !songs.some((s) => s.rhythm === r));
    songs.push({ rhythm: rng.weighted(pool.map(([r, weight]) => ({ r, weight }))).r, wish: { at: 1 + rng.int(3), leap: rng.pick([-4, -3, -2, 2, 3, 4]) }, flat: rng.next() < 0.7 });
  }
  if (isLong(songs[0].rhythm) && form[0][0] > 7) form = manner.forms[bars].find((f) => f[0][0] < 8) ?? form; // a broad motif has no room for eight entries in one point
  while (songs.length < form.length) songs.push({ ...songs[0], rhythm: rng.pick(manner.rhythms.filter(([r]) => !songs.some((s) => s.rhythm === r)))[0] });
  return { form, songs };
}

/** Start of every point; `lo` and `hi` bound the last entry, `edge` the end of its motif. */
function layout({ form, songs }, L, Tf, manner, rng, count) {
  const blocks = form.map((x) => (x === 'block' ? 8 * between(manner.blockBars, rng) : 0)), size = songs.map((s) => lengthOf(s.rhythm)), mean = form.map((x) => (x === 'block' ? 0 : (x[0] + x[1]) / 2));
  const free = L - 8 - blocks.reduce((a, b) => a + b, 0), all = mean.reduce((a, b) => a + b, 0), points = []; let at = 0;
  form.forEach((x, i) => { points.push({ kind: x === 'block' ? 'block' : 'imitation', start: Math.round(at / 4) * 4, n: x === 'block' ? null : [Math.max(count, x[0] - (count === 3 ? 1 : 0)), x[1]], times: [], voices: [], song: songs[i] }); at += blocks[i] || (free * mean[i]) / all; });
  points.forEach((p, i) => {
    const next = points[i + 1]; p.end = next?.start; if (p.kind === 'block') return;
    p.edge = !next ? Tf : next.kind === 'block' ? next.start - 8 : next.start + 12;
    p.hi = next && next.kind !== 'block' ? next.start - Math.max(6, size[i] / 2) : p.edge - Math.max(16, size[i] - 4); p.lo = p.hi - 22;
  });
  return points;
}

/** The plan together with its woven `lines`, or null. budget.nodes: what the search may still spend; it is counted down. */
export function planPoints({ bars, count, T, manner, rng, fifthEnd = false, brief = drawBrief({ bars, manner, rng }), budget = { nodes: 1e9 }, why = () => null }) {
  const L = bars * 8, names = VOICES[count], bass = count - 1, comp = names.map((n) => { let [a, b] = COMPASS[n]; while (T.M[natural(a)] < RANGES[n][0]) a++; while (T.M[natural(b)] > RANGES[n][1]) b--; return [a, b]; });
  const [Tf, four, last] = rng.pick([[L - 16, L - 12, L - 8], [L - 16, L - 12, L - 8], [L - 12, L - 8, L - 4], [L - 16, L - 8, L - 4]]);
  const points = layout(brief, L, Tf, manner, rng, count);
  const F = names.map(() => []), first = names.map(() => Infinity), entryTimes = names.map(() => []);
  const stops = points.filter((p) => p.kind === 'block').map((p) => p.start), restsSoon = (w, t) => entryTimes[w].some((x) => x > t && x <= t + 5);
  const carried = (t, i, j) => { for (let w = Math.max(i, j) + 1; w < count; w++) if (first[w] <= t && !restsSoon(w, t)) return true; return false; };
  const span = (v, notes) => { let lo = 999, hi = 0; for (const n of [...F[v], ...notes]) if (n.p) { lo = Math.min(lo, T.M[n.p]); hi = Math.max(hi, T.M[n.p]); } return hi - lo; };
  const add = (v, notes) => { F[v].push(...notes); F[v].sort((a, b) => a.s - b.s); };

  // clausulae
  let cadences = [];
  const reach = (v, s, p) => { // can the free line of voice v arrive at p by time s?
    const before = F[v].findLast((n) => n.s < s); if (!before) return false; if (before.e > s) return false; if (!before.p) return s - before.e >= 4;
    const gap = (s - before.e) / 2, dd = Math.abs(dOf(before.p) - dOf(p));
    if (gap === 0) { const k = F[v].indexOf(before), older = F[v][k - 1]; return before.p !== p && singable(before.p, p, T) && (!older || older.e < before.s || smooth(older.p, before.p, p, T)); }
    return gap >= 1 && dd <= gap * 1.3 + 1.5;
  };
  const roomAfter = (v, t) => { const n = F[v].find((x) => x.s >= t - 4); return !n || (n.first && n.s >= t + 2 && !stops.some((b) => n.s === b)) || (!n.first && n.s >= t); };
  /** No other fixed voice may double a leading note. */
  const doubled = (l, notes) => notes[0].kind === 'cantizans' && l.some((n) => n.s < notes[1].e && n.e > notes[1].s && dOf(n.p) % 7 === dOf(notes[1].p) % 7);
  /** Notes with the fixed ones that touch them: parallels arise at the joins too. */
  const joined = (v, notes) => { const a = F[v].find((n) => n.p && n.e === notes[0].s), b = F[v].find((n) => n.p && n.s === notes.at(-1).e); return a || b ? [...(a ? [a] : []), ...notes, ...(b ? [b] : [])] : notes; };
  /** `arrives(t)`: a close where the bass leaps 5-1 into the octave while the other voice steps. */
  const fits = (v, notes, arrives = null) => { const whole = joined(v, notes); return F.every((l, w) => w === v || !doubled(l, notes) && !crossed(l, notes) && together(l, whole, T, (t) => carried(t, v, w), arrives)); };
  /** Can the notes be sung in one breath with the fixed ones they touch? */
  const sings = (v, notes) => {
    const l = F[v].filter((n) => n.p && (n.e <= notes[0].s || n.s >= notes.at(-1).e)), i = l.findLastIndex((n) => n.e <= notes[0].s), run = notes.map((n) => n.p); let s = notes[0].s, e = notes.at(-1).e;
    for (let k = i; k >= 0 && l[k].e === s; k--) { run.unshift(l[k].p); s = l[k].s; } for (let k = i + 1; k < l.length && l[k].s === e; k++) { run.push(l[k].p); e = l[k].e; }
    return run.every((p, k) => !k || (singable(run[k - 1], p, T) && (k < 2 || smooth(run[k - 2], run[k - 1], p, T)))) && tritoneFree(run, T);
  };
  const octaves = (v, letter) => { const out = []; for (let d = comp[v][0]; d <= comp[v][1]; d++) if (d % 7 === letter) out.push(d); return out; };
  /** The lowest voice, if it sings neither clausula: has it no way to the root? */
  const astray = (at, letter, c, t, under) => {
    const low = first.findLastIndex((x) => x < at); if (low === c || low === t) return false;
    const from = F[low].find((n) => n.p && n.e === at), goals = octaves(low, letter).filter((d) => d <= under);
    return !goals.some((d) => !from || (d % 7 !== mod7(dOf(from.p) - 1) && singable(from.p, natural(d), T))); // stepping down with the tenorizans would be octaves
  };
  function cadenceAt(at, i, final) {
    const idle = (from) => names.map((_, v) => first[v] < at - 6 && !F[v].some((n) => n.e > from && n.s < at + 4) && roomAfter(v, at + (final ? 0 : 4))), free = { cantizans: idle(at - 6), tenorizans: idle(at - 4) };
    if (!free.cantizans.some((x, v) => x && !(final && v === bass))) return [];
    const letter = T.degreeAt(i), up = T.step(i), down = T.step(i + 6), phrygian = up === 1, raise = !phrygian && down === 2 ? 1 : 0, found = [];
    const notesOf = (role, d, end) => (role === 'cantizans' ? [{ s: at - 6, e: at - 2, p: natural(d) }, { s: at - 2, e: at, p: natural(d - 1) + raise }, { s: at, e: end, p: natural(d) }]
      : role === 'tenorizans' ? [{ s: at - 4, e: at, p: natural(d + 1) }, { s: at, e: end, p: natural(d) }] : [{ s: at - 4, e: at, p: natural(d) }, { s: at, e: end, p: natural(d) }]).map((n) => ({ ...n, kind: role }));
    const able = (role, v, from) => !free[role][v] ? [] : octaves(v, letter).filter((d) => d - 1 >= comp[v][0] && d + 1 <= comp[v][1]).map((d) => ({ v, d, notes: notesOf(role, d, at + 4) }))
      .filter((x) => reach(v, from, x.notes[0].p) && sings(v, x.notes) && span(v, x.notes) <= WIDEST && fits(v, x.notes));
    /** The falling step may be in a motif already: then the clausula is covered by an entry. */
    const inMotif = (v) => { const k = F[v].findIndex((n) => n.e === at), a = F[v][k], b = F[v][k + 1]; return a?.p && b?.p && b.s === at && a.s <= at - 4 && b.e - b.s >= 2 && a.p === natural(dOf(b.p) + 1) && b.p % 3 === 1 && dOf(b.p) % 7 === letter ? [{ v, d: dOf(b.p), notes: [a, b], shared: true }] : []; };
    for (let c = 0; c < count; c++) for (const x of able('cantizans', c, at - 6)) for (let t = 0; t < count; t++) if (t !== c) for (const y of [...able('tenorizans', t, at - 4), ...(final ? [] : inMotif(t))]) {
      if (final && c === bass) continue;
      const gap = x.d - y.d; if (![0, 7, 14, -7].includes(gap) || (gap <= 0 && c < t && gap < 0)) continue;
      if (!together(joined(c, x.notes), joined(t, y.notes), T, () => true)) continue;
      const under = Math.min(T.M[natural(x.d)], T.M[natural(y.d)]), evades = F.some((l) => l.some((n) => n.p && n.s <= at && n.e > at && T.M[n.p] < under && dOf(n.p) % 7 !== letter)) || astray(at, letter, c, t, Math.min(x.d, y.d)); // an entry below turns the close aside
      found.push({ at, i, phrygian, x, y, evades, weight: (evades ? 0.25 : 1) * (gap === 7 || gap === 0 ? 1 : 0.5) * (gap < 0 ? 0.3 : 1) });
    }
    return found;
  }
  /** 5-1 in the bass under a clausula of two upper voices. */
  function underpin(c) {
    if (c.phrygian || [c.x.v, c.y.v].includes(bass) || first[bass] > c.at - 6 || !roomAfter(bass, c.at + 4) || F[bass].some((n) => n.e > c.at - 4 && n.s < c.at + 4)) return null;
    const above = [c.x, c.y].map((r) => joined(r.v, r.notes)), arrives = (t) => t === c.at;
    for (const d of octaves(bass, T.degreeAt(c.i)).sort((a, b) => Math.abs(a - 22) - Math.abs(b - 22))) for (const five of [d - 3, d + 4]) {
      if (d === c.x.d || five < comp[bass][0] || five > comp[bass][1]) continue;
      const notes = [{ s: c.at - 4, e: c.at, p: natural(five), kind: 'bassizans' }, { s: c.at, e: c.at + 4, p: natural(d), kind: 'bassizans' }];
      if (singable(notes[0].p, notes[1].p, T) && reach(bass, c.at - 4, notes[0].p) && sings(bass, notes) && span(bass, notes) <= WIDEST && fits(bass, notes, arrives) && above.every((l) => together(l, joined(bass, notes), T, () => true, arrives))) return { v: bass, d, notes };
    }
    return null;
  }
  /** A close before a passage in chords is a full one: everybody arrives in the chord, holds it, and rests together. */
  function halt(c, start) {
    const stop = c.at + (start - c.at > 8 ? 8 : rng.next() < 0.5 ? 6 : 4), root = natural(T.degreeAt(c.i)) % 21, third = natural(T.degreeAt(c.i + 2)) % 21, fifth = natural(T.degreeAt(c.i + 4)) % 21, rest = [];
    if (T.degreeAt(c.i) === T.fa) return false;
    for (let v = 0; v < count; v++) if (![c.x.v, c.y.v, c.z?.v].includes(v)) {
      const last = F[v].findLast((n) => n.s < start); if (!last || first[v] > c.at - 8 || last.e > c.at) return false;
      rest.push([v, { s: c.at, e: stop, set: new Set(v === bass ? [root] : [root, third, fifth]), kind: 'close', p: 0 }]);
    }
    for (const r of [c.x, c.y, c.z]) if (r) { if (r.shared) return false; r.notes = r.notes.map((n) => ({ ...n })); r.notes.at(-1).e = stop; }
    for (const [v, n] of rest) add(v, [n]);
    for (const r of [c.x, c.y, c.z]) if (r) add(r.v, r.notes);
    c.full = stop; cadences.push(c); cadences.sort((a, b) => a.at - b.at); return true;
  }
  /** How welcome a pair of voices is: by the usual share of each clausula; a pair that has sung already waits. */
  const voiced = (c) => { const sung = (f) => cadences.filter(f).length; return CANTIZANS[names[c.x.v]] * TENORIZANS[names[c.y.v]] * (count > 3 ? 0.03 : 0.12) ** sung((o) => o.x.v === c.x.v && o.y.v === c.y.v) * 0.5 ** sung((o) => o.y.v === c.y.v); };
  /** The closes by what the lowest part does in them, each kind with its usual share. */
  const byBass = (list) => { const kinds = {}; for (const c of list) (kinds[c.x.v === bass ? 'cantizans' : c.y.v === bass ? 'tenorizans' : c.z ? 'bassizans' : 'free'] ??= []).push(c); return Object.entries(kinds).map(([k, l]) => ({ l, weight: manner.bassSings[k] })); };
  const commit = (c) => { for (const r of [c.x, c.y, c.z]) if (r && !r.shared) { r.notes.at(-1).arrival = true; add(r.v, r.notes); } cadences.push(c); cadences.sort((a, b) => a.at - b.at); };

  /** The end: clausula, then the plagal turn under a held final. */
  let ended = null; const third = natural(T.degreeAt(2)) % 21 + (T.step(0) + T.step(1) === 3 ? 1 : 0), chord = new Set([natural(T.degreeAt(0)) % 21, third, natural(T.degreeAt(4)) % 21]);
  function finish() {
    const ends = cadenceAt(Tf, 0, true); if (!ends.length) return false;
    // the bass carries the last close: it falls 2-1 itself or adds 5-1; only the Phrygian close can do without
    const carriedEnds = ends.map((e) => ({ ...e, z: e.y.v === bass || (e.phrygian && rng.next() < 0.5) ? null : underpin(e) })).filter((e) => e.y.v === bass || e.phrygian || e.z); if (!carriedEnds.length) return false;
    // what the bass sings is settled before the voices, once for the whole search: the falling step finds many more places and would always win
    const wanted = carriedEnds.filter((e) => e.phrygian || Boolean(e.z) === fifthEnd); if (!wanted.length) return false;
    const end = rng.weighted(wanted.map((e) => ({ ...e, weight: e.weight * voiced(e) }))); end.last = true;
    const holder = end.x.v; commit(end);
    end.x.notes.at(-1).e = L; delete end.x.notes.at(-1).arrival;
    const lowIn = [end.y, end.z].find((r) => r?.v === bass), finals = octaves(bass, T.degreeAt(0)).filter((d) => d >= 18 || count === 3).sort((a, b) => a - b), d1 = lowIn?.d, turnTo = (f) => natural(f) - (f % 7 === T.fa && T.name === 'lydian' ? 1 : 0); // the Lydian fourth is lowered for the plagal turn
    const turns = finals.flatMap((d) => [d + 3, d - 4].map((f) => ({ d, f }))).filter(({ d, f }) => f >= comp[bass][0] && f <= Math.min(comp[bass][1], end.x.d) && d <= end.x.d && (d1 === undefined || (singable(natural(d1), turnTo(f), T) && smooth(lowIn.notes.at(-2).p, natural(d1), turnTo(f), T))) && smooth(natural(d1 ?? d), turnTo(f), natural(d), T))
      .map((x) => ({ ...x, notes: [{ s: four, e: last, p: turnTo(x.f), kind: 'plagal' }, { s: last, e: L, p: natural(x.d), kind: 'last' }] })).filter((x) => span(bass, x.notes) <= WIDEST && singable(x.notes[0].p, x.notes[1].p, T));
    if (!turns.length) return false;
    const turn = rng.weighted(turns.map((x) => ({ ...x, weight: x.d < 25 ? 2 : 1 })));
    if (lowIn) { lowIn.notes.at(-1).e = four; delete lowIn.notes.at(-1).arrival; }
    add(bass, turn.notes);
    for (let v = 0; v < bass; v++) if (v !== holder) add(v, [{ s: last, e: L, set: chord, kind: 'last', p: 0 }]);
    ended = { holder }; return true;
  }

  // inner cadences: one near every join, more where the way is long
  const degrees = T.cadences.map((d) => ({ i: T.index(d), weight: INNER[T.index(d) + 1] ?? 10 }));
  const pick = (times, share = 1, block = 0) => {
    const all = [], entriesAt = points.flatMap((p) => p.times);
    for (const at of times) {
      if (at < 8 * manner.firstCadence || at % 4 || cadences.some((c) => Math.abs(c.at - at) < 8 * manner.cadenceGap)) continue;
      if (points.some((p) => p.kind === 'block' && at > p.start - 4 && at < (p.close ?? p.end))) continue;
      for (const { i, weight } of degrees) {
        const near = cadences.filter((c) => Math.abs(c.at - at) < 80 && c.i === i).length, list = cadenceAt(at, i, false); if (!list.length) continue;
        const enters = entriesAt.some((t) => Math.abs(t - at) <= 4) ? 5 : entriesAt.some((t) => t > at && t <= at + 12) ? 2 : 1, w = weight * (near ? 0.35 : 1) * (i === 0 && cadences.every((c) => c.i === 0) ? 0.4 : 1) * (at % 8 ? 0.5 : 1) * enters;
        for (const c of list) all.push({ ...c, weight: w * c.weight });
      }
    }
    if (!all.length || (all.every((c) => c.x.v === bass) && rng.next() < 0.85)) return false; // where only the bass could turn round the final: rather elsewhere
    if (block) { for (let n = 0; n < 6; n++) { const c = { ...rng.weighted(rng.weighted(byBass(all)).l.map((c) => ({ ...c, weight: c.weight * voiced(c) }))) }; if (rng.next() < manner.bassizansStop) c.z = underpin(c); if (c.z || n > 2) if (halt(c, block)) return true; } return false; }
    // a close that the bass carries: first what the bass sings, then the pair of voices, then the place. Neither the pair with the most places nor the one that is easiest to carry always wins
    const alone = (c) => c.phrygian || c.evades || [c.x.v, c.y.v].includes(bass) || first[bass] >= c.at, carried = [];
    for (const c of all) if (alone(c)) carried.push(c); else { const z = underpin(c); if (z) carried.push({ ...c, z }); }
    const pairs = new Map(); for (const c of rng.weighted(byBass(carried.length ? carried : all)).l) { const k = `${c.x.v}${c.y.v}`; if (!pairs.has(k)) pairs.set(k, []); pairs.get(k).push(c); }
    const c = rng.weighted(rng.weighted([...pairs.values()].map((l) => ({ l, weight: voiced(l[0]) }))).l); c.unsure = !carried.length; // a free bass may well go elsewhere
    if (cadences.length > 1 && ![c.x.v, c.y.v].includes(bass) && !c.phrygian && !c.evades && rng.next() < manner.evaded && !F[bass].some((n) => n.s <= c.at && n.e > c.at)) { c.z = null; c.aside = c.evades = true; commit(c); return true; }
    commit(c); return true;
  };
  const range = (a, b) => { const out = []; for (let t = Math.ceil(a / 4) * 4; t <= b; t += 4) out.push(t); return out; };
  /** The closes that belong to point i: into it, out of the passage in chords before it, before the one after it, at the end. */
  const closes = (p, i) => {
    budget.nodes -= 500; // the work of the plan counts as well: about what so many steps of the weaving take
    const before = points[i - 1], next = points[i + 1];
    if (before?.kind === 'block') { before.close = before.end - 12; if (!pick(range(before.end - 12, before.end + 4))) return false; before.close = cadences.find((c) => c.at >= before.end - 12).at; }
    else if (before && !pick(range(p.times[0] - 8, p.times[0] + 14)) && p.times[0] - (cadences.at(-1)?.at ?? 0) > 56) { why('~join'); return false; }
    if (next?.kind === 'block' && !pick(range(next.start - 12, next.start - 8), 1, next.start)) { why('~halt'); return false; }
    if (!next && !finish()) { why('~finish'); return false; }
    for (let n = 0; n < 2; n++) { const keep = [F.map((l) => l.slice()), cadences.slice()]; const done = fill(!next, next && next.kind !== 'block' ? next.start : 0); if (done && spread(!next)) return true; F.forEach((l, v) => { l.length = 0; l.push(...keep[0][v]); }); const same = cadences.length === keep[1].length; cadences = keep[1]; if (done === null || same) break; } // without a new close another try would end the same way
    why('~fill'); return false;
  };
  const secure = (c) => !c.evades && !c.unsure; // only these count as closes on the way
  const fill = (whole, ahead) => { // ahead: where the next point will begin, with a close near by
    for (let n = 0; n < 8; n++) { // the longest way without a close
      const marks = [0, ...cadences.filter(secure).map((c) => c.at), ...(ahead ? [ahead] : [])]; let g = 0; for (let k = 1; k < marks.length - 1; k++) if (marks[k + 1] - marks[k] > marks[g + 1] - marks[g]) g = k;
      const way = marks[g + 1] - marks[g]; if (way <= 8 * manner.cadenceAim + 8 && (cadences.length > 1 || !whole)) return true;
      if (!pick(range(marks[g] + 28, marks[g + 1] - 28))) return way <= 8 * manner.cadenceGap[1] && (cadences.length > 1 || !whole) ? true : n ? false : null; // null: there is no place at all
    }
    return true;
  };
  /** Closes on more than one degree, the first in time, no long way without one. */
  const spread = (whole) => { const marks = [0, ...cadences.filter(secure).map((c) => c.at)]; return (!whole || new Set(cadences.map((c) => c.i)).size > 1) && marks.every((t, k) => !k || t - marks[k - 1] <= 80); };
  /** A passage in chords: one rhythm for all, the pitches are left to the search. */
  const dress = (p) => {
    let t = p.start; const rhythm = [], to = p.close - 6;
    while (t < to) for (const x of rng.pick(manner.blockRhythms)) { if (t >= to) break; const d = Math.min(2 * x, to - t); rhythm.push({ s: t, e: t + d, p: 0, kind: 'block', any: true }); t += d; }
    if (rhythm.length < 5 || F.some((l) => l.some((n) => n.s < to && n.e > p.start && !['cantizans', 'tenorizans', 'bassizans'].includes(n.kind)))) return false;
    // the bass goes in fourths and fifths as often as by step; the search follows if it can
    const before = cadences.findLast((c) => c.at < p.start), goal = cadences.find((c) => c.at === p.close), sound = (l) => l !== T.fa;
    let letter = T.degreeAt(before.i + rng.weighted([[0, 2], [3, 3], [4, 2], [5, 2]].filter(([k]) => sound(T.degreeAt(before.i + k))).map(([k, weight]) => ({ k, weight }))).k);
    p.under = new Map(rhythm.map((n, i) => {
      if (i) letter = i === rhythm.length - 1 ? rng.pick([0, 3, 5].map((k) => T.degreeAt(goal.i + k)).filter(sound)) : rng.weighted(manner.blockBass.map(([k, weight]) => ({ l: mod7(letter + k), weight })).filter((x) => sound(x.l))).l;
      return [n.s, letter];
    }));
    F.forEach((l, v) => { const until = l.find((n) => n.s >= p.start)?.s ?? L; add(v, rhythm.filter((n) => n.e <= until).map((n, i) => ({ ...n, ...(i ? {} : { first: true }) }))); });
    return true;
  };
  // the points one after the other, each with its closes; what does not fit is grown again before the next point
  let last0 = Array(count).fill(-99), home = null; const used = [];
  const wide = (v, notes, done) => span(v, [...notes, ...done.filter((e) => e.v === v).flatMap((e) => e.notes)]) < WIDEST && notes.every((n) => T.M[n.p] >= RANGES[names[v]][0] && T.M[n.p] <= RANGES[names[v]][1]);
  /** Once more all fixed lines against each other: only now it is known when the deeper voices rest. */
  const agree = () => F.every((a, v) => F.every((b, w) => w <= v || together(a, b, T, (t) => carried(t, v, w), (t) => cadences.some((c) => c.at === t && c.z)))) || (why('~agree'), false);
  const present = () => ({ L, count, names, bass, comp, limits: names.map((n) => RANGES[n]), points, cadences, F, last, four, Tf, holder: ended?.holder, first, chord, silent: new Set(), fifths: new Set(cadences.filter((c) => c.z).map((c) => c.at)) }); // fifths: closes with 5-1 in the bass, which may leap into the octave
  // The free lines are woven as far as the plan is known. A point that does not come alive is grown again, and what stands before it stays.
  let beam = null, lines = null, dead = 0; // dead: how often this point has failed so far
  const lives = (i, before) => {
    const news = Math.min(...F.flatMap((l, v) => { const old = new Set(before[v]); return l.filter((n) => !old.has(n)).map((n) => n.s); })), t = Math.max(0, news - 14), next = points[i + 1];
    const out = weave(present(), T, manner, rng, { resume: beam && t > 0 ? { cut: t, states: beam.slice(t).flat().filter((st) => st.born < t) } : null, until: next ? next.start - (next.kind === 'block' ? 1 : 8) : -1 }); budget.nodes -= out.nodes;
    if (!out.lines && !out.reached) { dead++; return why('~weave') ?? false; }
    beam = out.buckets; lines = out.lines; return true;
  };
  for (const [i, p] of points.entries()) {
    if (p.kind === 'block') { last0.fill(p.start); continue; }
    const before = [F.map((l) => l.slice()), cadences.slice()];
    const free = (g, v, t) => first[v] < t - 6 && !F[v].some((n) => n.e > t && n.s < t + 4) && !g.entries.some((e) => e.v === v && e.notes.at(-1).e > t);
    const accept = (g) => {
      if (!points[i + 1] && !(free(g, bass, Tf - 4) && names.some((_, v) => v < bass && free(g, v, Tf - 6)))) return false; // nobody left for the last close
      p.times = g.times; for (const e of g.entries) add(e.v, e.notes.map((n, k) => ({ ...n, kind: 'motif', ...(k ? {} : { first: true }) })));
      if (budget.nodes > 0 && dead < DEAD && agree() && closes(p, i) && agree() && (points[i - 1]?.kind !== 'block' || dress(points[i - 1])) && lives(i, before[0])) { Object.assign(p, { voices: g.voices, subject: g.subject, entries: g.entries }); last0 = g.latest; home = g.base; used.push(g.subject); return true; }
      F.forEach((l, v) => { l.length = 0; l.push(...before[0][v]); }); cadences = before[1].slice(); p.times = []; return false;
    };
    dead = 0; let grown = false; for (let n = 0; n < (i ? 4 : 2) && !grown && budget.nodes > 0 && dead < DEAD; n++) grown = growPoint({ p, song: p.song, state: { F, first, entryTimes, last: last0, home, used }, T, manner, rng, count, comp, carried, wide, accept });
    if (!grown) return why(`point ${i + 1}`);
  }

  return { ...present(), lines };
}
