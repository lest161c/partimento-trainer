// The plan of a chorale motet in the manner of Praetorius: a tune (tune.js), and for each of its lines one treatment. Like plan.js it fixes what is
// not free (the tune in long notes, the heads of its lines in the other voices, clausulae, the last chords); weave.js finds the rest.
//   points    the head passes through all voices, one of them sings the whole line in the same values
//   before    Vorimitation: heads first, then the whole line in long notes in a voice that has waited
//   firmus    the line in long notes from the start, the others enter on its head
//   rise      a motif of four notes from the head climbs step by step, a second voice answers closely
//   chords    the line in the top voice, all voices move together
// The tune is new, or that of a real chorale (`o.chorale`, given.js): then no note of it and none of its lines is ever exchanged.
// Time in ticks of an eighth, as in plan.js. One unit of the tune is a quarter in the heads and a half in long notes.
import { RANGES } from '../shared/constants.js';
import { dOf, mod7, natural, singable, smooth, together, tritoneFree } from './tuning.js';
import { bestTunes, otherLine } from './tune.js';
import { bodyOf, givenTreatments, givenTune, pitches, values } from './given.js';
import { entryNotes } from './subject.js';
import { weave } from './weave.js';

const VOICES = { 3: ['S', 'A', 'B'], 4: ['S', 'A', 'T', 'B'] }, COMPASS = { S: [28, 39], A: [24, 35], T: [21, 32], B: [17, 29] }, WIDEST = 16;
const CARRIES = { S: 5, A: 1, T: 8, B: 4 }; // who has the long notes
const FACTOR = { points: 1, before: 2, firmus: 2, rise: 1, chords: 2 };
const sum = (l) => l.reduce((a, b) => a + b, 0);

/** Sections of a piece: how many, by length. When the tune has fewer lines, one line is heard twice, in two ways. */
const SECTIONS = { 12: 2, 16: 3, 24: 4, 32: 5 };
/** Which treatment for which line: never the same twice in a row, long notes at least once and at the end. */
function treatments(n, sections, rng, noChords) {
  const lines = [...Array(n).keys()]; while (lines.length < sections) { const k = rng.next() < 0.6 ? 0 : n - 1; if (lines.filter((x) => x === k).length < 2) lines.push(k); else lines.push(rng.int(n)); lines.sort((a, b) => a - b); }
  const draw = (o, line) => rng.weighted(Object.entries(o).filter(([k]) => k !== 'chords' || !noChords(line)).map(([k, weight]) => ({ k, weight }))).k;
  for (;;) {
    const out = lines.map((line, i) => ({ line, kind: i === lines.length - 1 ? draw({ before: 3, firmus: 3, chords: 3 }, line) : lines[i + 1] === line ? draw(i ? { points: 3, rise: 4 } : { points: 1 }) : lines[i - 1] === line ? draw({ before: 2, firmus: 4 }) : i ? draw({ points: 3, before: 3, firmus: 3, rise: 6, chords: n > 2 ? 1 : 0 }, line) : draw({ points: 3, before: 4, firmus: 4 }) }));
    const count = (k) => out.filter((x) => x.kind === k).length;
    if (out.every((x, i) => x.kind !== out[i - 1]?.kind) && count('rise') < 2 && count('chords') < 2 && count('before') < 3 && count('before') + count('firmus') > 0) return out;
  }
}
/** Ways to sing the head: as in the tune, or with a longer or a shorter first note. */
const headRhythms = (r) => { const plain = r.map((x) => 2 * x); return [plain, [r[0] === 1 ? 4 : 2, ...plain.slice(1)]]; };

const SEARCH = { width: 60, caps: [20, 9, 7, 6], again: 0 }, CHORDS = { width: 60, caps: [16, 8, 9, 7], again: 0 }; // a wider search per line costs less in all than placing a line anew more often
const LIMIT = { tunes: 40, plans: 5, places: 8, bad: 2, redraw: 2, each: 32, weaves: 120 }; // by number, never by time

/** Tune, plan and weaving. Every line is woven as soon as it is placed, on top of what is there: a line that does not work is placed anew. */
export function overTune(o) {
  const names = VOICES[o.count], comp = names.map((n) => { let [a, b] = COMPASS[n]; while (o.T.M[natural(a)] < RANGES[n][0]) a++; while (o.T.M[natural(b)] > RANGES[n][1]) b--; return [a, b]; }), spent = { weaves: 0, plans: 0, tunes: 0 };
  for (; spent.tunes < LIMIT.tunes && spent.weaves < LIMIT.weaves; spent.tunes++) {
    let tune; if (o.chorale) tune = givenTune(o.chorale, o.lines, o.T, comp[0]); else { const good = bestTunes({ bars: o.bars, T: o.T, range: comp[0], rng: o.rng }); if (!good.length) continue; tune = o.rng.pick(good); }
    // each voice keeps to a tenth or a little more; that of the top voice holds the tune
    const low = tune.from + Math.min(...tune.lines.flatMap((l) => l.degrees)), high = tune.from + Math.max(...tune.lines.flatMap((l) => l.degrees));
    const own = comp.map(([a, b], v) => { if (b - a <= 9) return [a, b]; const x = v ? a + Math.round((b - a - 9) * (v === comp.length - 1 ? 0 : 0.3) + (b - a - 9) * 0.6 * o.rng.next()) : Math.max(a, Math.min(low, Math.max(high - 9, Math.round((low + high) / 2 - 4.5)))); return [x, Math.min(b, Math.max(x + 9, v ? 0 : high))]; });
    for (let k = 0; k < LIMIT.plans && spent.weaves < LIMIT.weaves; k++) { spent.plans++; const r = planOver(tune, own, o, spent); if (r) { o.trace?.({ ...spent }); return r; } }
  }
  return null;
}
function planOver(tune, comp, { bars, count, T, manner, rng, why = () => null }, spent) {
  const most = spent.weaves + LIMIT.each, noChords = (l) => T.name === 'lydian' && mod7(l.degrees[0]) === 3; // no triad in root position stands on or under the raised fourth
  const L = bars * 8, names = VOICES[count], bass = count - 1, given = Boolean(tune.given); let how = given ? null : treatments(tune.lines.length, SECTIONS[bars], rng, (k) => noChords(tune.lines[k]));
  const ending = rng.pick(bars > 16 ? [[24, 12, 8], [16, 12, 8], [16, 8, 4]] : [[16, 12, 8], [16, 8, 4], [12, 8, 4]]), [Tf, four, last] = ending.map((x) => L - x);
  if (given) how = givenTreatments(tune, SECTIONS[bars] + (bars > 16 ? 1 : 0), Tf, rng, (l) => tune.from + Math.min(...l.degrees) >= comp[0][0] && tune.from + Math.max(...l.degrees) <= comp[0][1]);
  if (!how) return why('treatments'); const n = how.length;

  // the clock: every line needs its own length and some beats before it
  const plan = how.map(({ line, kind }) => { const units = sum(tune.lines[line].rhythm.slice(0, -1)); return { line, kind, body: given ? bodyOf(tune.lines[line], kind) : kind === 'rise' ? 36 : FACTOR[kind] === 2 ? 4 * units : 2 * units + 2, pre: { points: 12, before: 16, firmus: 0, rise: 4, chords: 8 }[kind] }; });
  if (given) for (const p of plan) if ((p.body + p.pre) % 4) p.pre += 2; // after an upbeat of half a unit
  let spare = Tf - sum(plan.map((p) => p.body + p.pre)); if (spare < 0) return why('length');
  spare -= spare % 2;
  const room = { points: 24, before: 24, firmus: 8, rise: 4, chords: 0 }; // what each can take in addition
  const able = () => plan.filter((p) => room[p.kind] > (p.more ?? 0) && p.body + p.pre + (p.more ?? 0) < 72); // no way without a close is longer than nine bars
  while (spare >= 4) { const l = able(); if (!l.length) return why('length'); const p = rng.pick(l); p.more = (p.more ?? 0) + 4; spare -= 4; }
  if (spare) plan[0].odd = spare;
  let at = 0; for (const p of plan) { p.from = at; at += p.body + p.pre + (p.more ?? 0) + (p.odd ?? 0); p.at = at; p.start = p.at - p.body; if (p.at % 4 || p.start % 2) return why('beat'); }

  const F = names.map(() => []), first = names.map(() => Infinity), cadences = [], points = [];
  const at_ = (l, t) => l.find((x) => x.s <= t && x.e > t);
  /** May a deeper voice carry the fourth between i and j? Only one that sounds below both, or is free to do so. */
  const carried = (t, i, j) => { for (let w = Math.max(i, j) + 1; w < count; w++) { const x = at_(F[w], t); if (x ? x.p && !(at_(F[i], t) && T.M[x.p] >= T.M[at_(F[i], t).p]) && !(at_(F[j], t) && T.M[x.p] >= T.M[at_(F[j], t).p]) : first[w] < t && !F[w].some((o) => o.first && o.s > t && o.s <= t + 2)) return true; } return false; };
  const add = (v, notes) => { F[v].push(...notes); F[v].sort((a, b) => a.s - b.s); first[v] = Math.min(first[v], notes[0].s); };
  const span = (v, notes) => { let lo = 999, hi = 0; for (const x of [...F[v], ...notes]) if (x.p) { lo = Math.min(lo, T.M[x.p]); hi = Math.max(hi, T.M[x.p]); } return hi - lo; };
  const inside = (v, notes) => notes.every((x) => dOf(x.p) >= comp[v][0] && dOf(x.p) <= comp[v][1] && T.M[x.p] >= RANGES[names[v]][0]) && span(v, notes) <= WIDEST - 1;
  const arrives = (t) => plan.some((p) => p.at === t);
  /** The same letter with another sign in another voice, up to two quarters away. */
  const crossed = (v, notes) => {
    const s = notes[0].s - 4, e = notes.at(-1).e + 4, near = given ? 3 : 4; // the notes of a real tune cannot give way
    for (let w = 0; w < count; w++) if (w !== v) for (const x of F[w]) {
      if (x.s > e) break; if (!x.p || x.e < s) continue; const d = dOf(x.p) % 7, sign = x.p % 3;
      for (const y of notes) if (y.p % 3 !== sign && dOf(y.p) % 7 === d && y.s <= x.e + near && x.s <= y.e + near) return true;
    }
    return false;
  };
  const part = (l, from, to) => { let a = 0, b = l.length; while (a < b && l[a].e <= from) a++; while (b > a && l[b - 1].s >= to) b--; return a || b < l.length ? l.slice(a, b) : l; };
  const agrees = (v, notes) => {
    if (crossed(v, notes)) return false;
    const keep = F[v], from = notes[0].s - 8, to = notes.at(-1).e + 8, near = F.map((l, w) => (w === v ? null : part(l, from, to))); let ok = true;
    F[v] = [...keep, ...notes].sort((a, b) => a.s - b.s);
    for (let w = 0; w < count && ok; w++) if (w !== v && near[w].length) ok = together(near[w], notes, T, (t) => carried(t, v, w), arrives);
    for (let i = 0; i < v && ok; i++) for (let j = i + 1; j < v && ok; j++) if (near[i].length && near[j].length) ok = together(near[i], near[j], T, (t) => carried(t, i, j), arrives); // the new voice may lay a fourth bare
    F[v] = keep; return ok;
  };
  /** Is there time for a phrase end and a rest before an entry, and for a way on after it? */
  const vacant = (v, s, e) => { let before = null, after = null; for (const x of F[v]) { if (x.s < s) before = x; else { after = x; break; } } return (!before || (before.arrival || before.held ? s - before.s >= 6 : s - before.e >= (before.e - before.s >= 4 ? 2 : 6))) && (!after || (after.first ? after.s - e >= 6 : after.s >= e + 2)); };
  /** After a head the line must still arrive at what comes next. */
  const onward = (v, x) => { const next = F[v].find((o) => o.s >= x.e); return !next || next.first || Math.abs(dOf(next.p) - dOf(x.p)) <= (next.s - x.e) / 2 * 1.3 + 1.5; };
  const reach = (v, s, p) => { // can the free line of voice v arrive at p by time s?
    const k = F[v].findLastIndex((x) => x.s < s), before = F[v][k]; if (!before) return points.length === 0; if (before.e > s) return false; // in the first line a head will come before it
    const gap = (s - before.e) / 2, dd = Math.abs(dOf(before.p) - dOf(p)), older = F[v][k - 1];
    if (!gap) return before.p !== p && singable(before.p, p, T) && (!older || older.e < before.s || smooth(older.p, before.p, p, T));
    return gap >= 1 && dd <= gap * 1.3 + 1.5;
  };
  const free = (v, s, e) => !F[v].some((x) => x.e > s && x.s < e);

  /** The line in voice v from time s on, `f` ticks to a unit; the clausula gets its suspension. */
  function statement(v, line, s, f, octave) {
    const l = tune.lines[line], d0 = tune.from - 7 * octave, out = []; let t = s; const N = l.degrees.length, up = T.step(mod7(l.goal)), raise = l.rise && T.step(mod7(l.goal + 6)) === 2 && up !== 1 ? 1 : 0;
    if (given) { // every note as the chorale has it; only the clausula shifts the beat between its last notes
      const dur = values(l, f), ps = pitches(l, d0, raise); if (l.rise) { dur[N - 3] += f === 2 ? 2 : dur[N - 2] - 2; dur[N - 2] = 2; } else if (f === 2 && l.stretch) dur[N - 2] = 4; dur[N - 1] = 8;
      ps.forEach((p, i) => { out.push({ s: t, e: t + dur[i], p, kind: 'tune', ...(i ? {} : { first: true }) }); t += dur[i]; }); out.at(-1).held = true; return out;
    }
    l.degrees.forEach((d, i) => {
      let dur = l.rhythm[i] * f, p = natural(d0 + d);
      if (i === N - 1) dur = 8; else if (l.rise) { if (i === N - 3) dur += 2; if (i === N - 2) { dur = 2; p += raise; } } else if (i === N - 2) dur = 4;
      out.push({ s: t, e: t + dur, p, kind: 'tune', ...(i ? {} : { first: true }) }); t += dur;
    });
    out.at(-1).held = true;
    return out;
  }
  const octaves = (v, line) => { const out = []; for (let o = 0; o < 4; o++) { const l = tune.lines[line].degrees, lo = tune.from - 7 * o + Math.min(...l), hi = tune.from - 7 * o + Math.max(...l); if (lo >= comp[v][0] && hi <= comp[v][1]) out.push(o); } return out; };

  /** The clausula at the end of a line. `own` = the voice that ends the tune there, or null. */
  function close(p, own, final, next) {
    const l = tune.lines[p.line]; if (!given) return settle(p, own, final, l.goal, l.rise ? 'cantizans' : 'tenorizans');
    // a real line may end in another way than a clausula: then two other voices close, on a degree whose chord holds its last note
    const usual = T.cadences.map((c) => T.index(c)), i = mod7(l.goal), lead = T.step(i) > 1 && T.step(i + 6) === 2 ? 1 : 0, usable = l.end === 'fall' || l.end === 'rise' || (l.end === 'up' && l.signs.at(-2) === lead), found = [];
    if (usable && usual.includes(i)) found.push(...settle(p, own, final, l.goal, l.end === 'fall' ? 'tenorizans' : 'cantizans', l.end === 'up' ? 0.05 : 1));
    if (!final) for (const k of usual) if ([0, 2, 4].includes(mod7(i - k))) found.push(...settle(p, own, final, k, null, (l.end === 'fall' || l.end === 'rise' ? 0.12 : 1) * (cadences.length && cadences.every((c) => c.i === k) ? 0.2 : 1)));
    // where nothing closes for certain, the next line has to do it before ten bars are over; the others may sing on under the last note
    const real = (c) => c.z || [c.x.v, c.y?.v].includes(bass), sure = found.filter(real), whole = sure.filter((c) => c.y), late = !final && next - (cadences.findLast(real)?.at ?? 0) > 80, all = late ? (whole.length ? whole : sure) : found.some((c) => c.y) ? found.filter((c) => c.y) : found;
    if (all.length) return take(rng.weighted(all), final);
    return final || late ? null : {};
  }
  /** Ways to close on `goal` at the end of a line; `role` = what the voice with the tune does there. `share`: how gladly. */
  function settle(p, own, final, goal, role, share = 1) {
    const l = { goal, rise: role === 'cantizans' }, at = p.at, i = mod7(l.goal), letter = T.degreeAt(i), up = T.step(i), down = T.step(i + 6), phrygian = up === 1, raise = !phrygian && down === 2 ? 1 : 0, found = [];
    const line = (role, d, long) => (role === 'cantizans' ? long ? [{ s: at - 10, e: at - 6, p: natural(d) }, { s: at - 6, e: at, p: natural(d - 1) + raise }, { s: at, e: at + 4, p: natural(d) }] : [{ s: at - 6, e: at - 2, p: natural(d) }, { s: at - 2, e: at, p: natural(d - 1) + raise }, { s: at, e: at + 4, p: natural(d) }] : role === 'tenorizans' ? [{ s: at - 4, e: at, p: natural(d + 1) }, { s: at, e: at + 4, p: natural(d) }] : null)?.map((x) => ({ ...x, kind: role }));
    const able = (role, v) => { const out = []; for (let d = comp[v][0] + 1; d < comp[v][1]; d++) if (d % 7 === letter) for (const long of given && role === 'cantizans' ? [false, true] : [false]) { const notes = line(role, d, long), under = long && own.notes.find((x) => x.s === at - 8); if (long && !(under && T.rel(under.p, notes[0].p) === 4)) continue; if ((!points.length || first[v] < at - 6) && free(v, notes[0].s, at + 4) && inside(v, notes) && reach(v, notes[0].s, notes[0].p) && agrees(v, notes)) out.push({ v, d, notes }); } return out; };
    const tail = own && role && { v: own.v, d: dOf(own.notes.at(-1).p), notes: own.notes.slice(l.rise ? -3 : -2), shared: true }, voices = names.map((_, v) => v).filter((v) => v !== own?.v);
    const xs = tail && l.rise ? [tail] : voices.flatMap((v) => able('cantizans', v)), ys = tail && !l.rise ? [tail] : voices.flatMap((v) => able('tenorizans', v));
    for (const x of xs) for (const y of ys) {
      const gap = x.d - y.d; if (x.v === y.v || ![0, 7, 14, -7].includes(gap) || (final && x.v === bass) || !together(x.notes, y.notes, T, () => true, arrives)) continue;
      const base = { at, i, phrygian, x, y, evades: false };
      if (phrygian || [x.v, y.v].includes(bass)) { found.push({ ...base, weight: final && y.v !== bass ? 0.5 : 1 }); continue; }
      if ((!points.length || first[bass] <= at - 6) && free(bass, at - 4, at + 4)) for (let d = comp[bass][0]; d <= comp[bass][1]; d++) if (d % 7 === letter) for (const five of [d - 3, d + 4]) {
        const notes = [{ s: at - 4, e: at, p: natural(five), kind: 'bassizans' }, { s: at, e: at + 4, p: natural(d), kind: 'bassizans' }];
        if (inside(bass, notes) && singable(notes[0].p, notes[1].p, T) && reach(bass, at - 4, notes[0].p) && [x, y].every((r) => together(r.notes, notes, T, () => false, arrives)) && agrees(bass, notes)) found.push({ ...base, z: { v: bass, d, notes }, weight: 3 / (1 + Math.abs(d - 22) * 0.15) });
      }
      if (!final) found.push({ ...base, weight: count === 3 ? 4 : 1 });
    }
    if (given && !final && (!tail || l.rise) && !phrygian && (!points.length || first[bass] <= at - 6) && free(bass, at - 4, at + 4)) for (const x of xs) if (x.v !== bass) for (let d = comp[bass][0]; d <= comp[bass][1]; d++) if (d % 7 === letter) for (const five of [d - 3, d + 4]) { // over the tune in another role the falling step may be missing
      const notes = [{ s: at - 4, e: at, p: natural(five), kind: 'bassizans' }, { s: at, e: at + 4, p: natural(d), kind: 'bassizans' }];
      if (inside(bass, notes) && singable(notes[0].p, notes[1].p, T) && reach(bass, at - 4, notes[0].p) && together(x.notes, notes, T, () => false, arrives) && agrees(bass, notes)) found.push({ at, i, phrygian, x, z: { v: bass, d, notes }, evades: false, weight: count === 3 ? 0.6 : 0.2 });
    }
    if (given) return found.map((x) => ({ ...x, weight: x.weight * share }));
    return found.length ? take(rng.weighted(found), final) : null;
  }
  function take(c, final) {
    for (const r of [c.x, c.y, c.z]) if (r && !r.shared) { r.notes.at(-1).arrival = true; add(r.v, r.notes); }
    if (final) c.last = true; cadences.push(c); return c;
  }

  const givenRhythms = (l) => { const plain = values(l, 2 * l.pace); return [plain, [plain[0] === 2 ? 4 : 2, ...plain.slice(1)]].filter((r) => !points.some((q) => q.line === tune.lines.indexOf(l) && q.how === plan[points.length]?.kind && q.subject.rhythm[0] === r[0])); };
  /** The beginning of a real line at another level; signs of its own only at the pitch of the tune. The last note is long enough to lead on. */
  function beginning(l, s, d0, rhythm, m, same) {
    const out = []; let t = s; for (let k = 0; k < m; k++) { const dur = k === m - 1 ? Math.max(2, rhythm[k]) : rhythm[k]; out.push({ s: t, e: t + dur, p: natural(d0 + l.degrees[k] - l.degrees[0]) + (same ? l.signs[k] : 0) }); t += dur; }
    return out.every((x, k) => !k || singable(out[k - 1].p, x.p, T)) && tritoneFree(out.map((x) => x.p), T) ? out : null;
  }
  /** As many heads as find room between `from` and `to`; `must` of them are needed. `done` = what the point has already. */
  function heads(p, i, { from, to, must, want, model, opening, fixed, any = false }) {
    const l = tune.lines[p.line], sizes = given && !fixed ? l.heads : null, size = fixed ? fixed.steps.length : sizes ? Math.max(...sizes) : Math.min(l.degrees.length - 1, 7); let best = null;
    const rhythms = fixed ? [fixed.rhythm] : given ? givenRhythms(l) : headRhythms(l.rhythm), steps = l.degrees.map((d) => d - l.degrees[0]), start = [F.map((x) => x.slice()), first.slice()];
    for (let k = 0; k < (best ? 12 : 9); k++) {
      const answer = k % 3 ? 4 : 3, rhythm = rhythms.length > 1 && model?.factor !== 1 && k % 2 ? rhythms[1] : rhythms[0] ?? [], done = [], taken = new Set(model ? [model.v] : fixed?.voices), times = []; let t = from;
      if (opening) times.push(t); while (times.length < want * 3) { t += rng.weighted([{ k: 2, weight: 3 }, { k: 4, weight: 6 }, { k: 6, weight: 4 }, { k: 8, weight: 4 }, { k: 12, weight: 1 }]).k; if (t > to) break; times.push(t); }
      /** One head at time s, if a voice is free for it. */
      const enter = (s) => {
        if (model?.s === s || fixed?.times.includes(s) || (rhythm[0] > 2 && s % 4 && rng.next() < 0.6)) return false; // a long first note seldom across the beat
        const options = [];
        for (let v = 0; v < count; v++) {
          if ((model && v === model.v && s < p.at) || (taken.size < count && taken.has(v))) continue;
          const place = {}; let t = s; rhythm.forEach((x, m) => { t += x; place[m + 1] = vacant(v, s, t); }); if (!place[size] && !place[size - 1] && !place[5] && !place[4]) continue;
          for (let d0 = comp[v][0]; d0 <= comp[v][1]; d0++) {
            const level = mod7(d0 - tune.from - l.degrees[0]); if (!any && level && level !== answer) continue;
            for (const m of new Set([size, size - 1, 5, 4])) {
              if (m < 4 || m > size || !place[m] || (sizes && !sizes.includes(m))) continue; const notes = sizes ? beginning(l, s, d0, rhythm, m, !level) : entryNotes(s, d0, { rhythm: rhythm.slice(0, m), steps: steps.slice(0, m) }, T);
              if (!notes || !inside(v, notes) || !onward(v, notes.at(-1)) || !agrees(v, notes)) continue;
              options.push({ v, at: s, d0, notes, weight: (m >= 5 ? 3 : 1) * (level === 0 ? 1.5 : 1) * (done.some((e) => e.v === v) ? 0.3 : 1) / (1 + 0.4 * Math.abs(d0 + mean(steps.slice(0, m)) - mean(comp[v]))) }); break;
            }
          }
        }
        if (!options.length) return false;
        const e = rng.weighted(options); add(e.v, marked(e.notes, 'motif')); done.push(e); taken.add(e.v); return true;
      };
      if (i && !fixed) { const early = k % 2 ? [4, 6, 2, 8] : [6, 2, 4, 8], x = early.find((x) => enter(from + x)); if (x) for (let j = 0; j < times.length; j++) times[j] += x; } // the next line begins while the last one closes
      for (const [index, s] of times.entries()) { if (done.length >= want) break; if (s <= to && !enter(s) && opening && !index) break; }
      const ok = done.length >= must && (!opening || done[0]?.at === from) && (points.length || taken.size === count), score = done.length + 0.15 * sum(done.map((e) => e.notes.length)) + taken.size;
      if (ok && (!best || score > best.score)) best = { score, done, rhythm, steps, F: F.map((x) => x.slice()), first: first.slice() };
      restore(start);
    }
    if (best) restore([best.F, best.first]);
    return best;
  }
  const restore = ([a, b]) => { a.forEach((l, v) => { F[v] = l.slice(); first[v] = b[v]; }); };
  /** The last note of a head may be longer: it ends a phrase or leads on. */
  const marked = (notes, kind) => notes.map((x, i) => ({ ...x, kind, ...(i ? {} : { first: true }), ...(i === notes.length - 1 ? { arrival: true } : {}) }));

  /** A motif of four notes, three times, each time a step higher (or lower); a second voice does the same a little later. */
  function rise(p) {
    const l = tune.lines[p.line], steps = l.degrees.slice(0, 4).map((d) => d - l.degrees[0]), rhythm = [2, 2, 2, 2], found = [], start = [F.map((x) => x.slice()), first.slice()];
    const chain = (at, d0, by) => { const out = []; for (let k = 0; k < 3; k++) { const part = entryNotes(at + 8 * k, d0 + by * k, { rhythm, steps }, T); if (!part) return null; out.push(...part); } return out.every((x, i) => !i || (singable(out[i - 1].p, x.p, T) && (i < 2 || smooth(out[i - 2].p, out[i - 1].p, x.p, T)))) && tritoneFree(out.map((x) => x.p), T) ? marked(out, 'motif') : null; };
    const ways = (v, at, by) => { const out = []; for (let d0 = comp[v][0]; d0 <= comp[v][1]; d0++) { const notes = chain(at, d0, by); if (notes && inside(v, notes) && vacant(v, at, notes.at(-1).e) && agrees(v, notes)) out.push({ v, at, notes, by }); } return out; };
    for (const by of [1, -1]) for (let a = 0; a < count; a++) for (const x of ways(a, p.start, by)) {
      add(a, x.notes); for (const off of [2, 4, 6]) for (let b = 0; b < count; b++) if (b !== a) for (const y of ways(b, p.start + off, by)) found.push({ x, y, weight: (by > 0 ? 3 : 1) * (off === 4 ? 2 : 1) }); restore(start);
    }
    if (!found.length) return null;
    const { x, y } = rng.weighted(found); for (const e of [x, y]) add(e.v, e.notes);
    return { entries: [x, y].map((e) => ({ v: e.v, at: e.at, notes: e.notes.slice(0, 4) })), steps, rhythm, by: x.by };
  }

  /** After a rising motif one voice still sings the line to its end: all of it, or as much as there is time for. */
  function lineEnd(p) {
    const l = tune.lines[p.line], N = l.degrees.length, found = [];
    for (const from of [0, N - 5, N - 4]) {
      if (from < 0 || found.length) continue;
      for (let v = 0; v < count; v++) for (const o of octaves(v, p.line)) {
        const line = statement(v, p.line, 0, 2, o), shift = p.at - line.at(-1).s, notes = line.slice(from).map((x, k) => ({ ...x, s: x.s + shift, e: x.e + shift, first: k === 0 })), s = notes[0].s;
        if (s < p.start + 4 || !inside(v, notes) || !free(v, s, p.at + 8) || !agrees(v, notes)) continue;
        if (!vacant(v, s, p.at + 8)) { if (from && reach(v, s, notes[0].p)) notes[0].first = false; else continue; }
        found.push({ v, s, notes, line: p.line, factor: 1, from, weight: CARRIES[names[v]] });
      }
    }
    return found.length ? rng.weighted(found) : null;
  }

  let carrier = -1, end = null;
  function place(i) {
    const p = plan[i];
    const final = i === n - 1, f = FACTOR[p.kind] === 2 ? 4 : 2, point = { kind: 'imitation', line: p.line, how: p.kind };
    if (p.kind === 'rise') {
      const start = [F.map((x) => x.slice()), first.slice()]; let r = null, own = null;
      for (let k = 0; k < 6 && !own; k++) { restore(start); r = rise(p); if (!r) return why('rise'); own = lineEnd(p); }
      if (!own) return why('rise without the end of its line'); add(own.v, own.notes);
      if (!close(p, own, false, plan[i + 1]?.at)) return why('close');
      const h = heads(p, i, { from: p.start + 6, to: p.at - 8, must: 1, want: count, fixed: { steps: r.steps, rhythm: r.rhythm, times: r.entries.map((e) => e.at), voices: r.entries.map((e) => e.v) }, any: true }); if (!h) return why('rise heads');
      const entries = [...r.entries, ...h.done].sort((a, b) => a.at - b.at);
      points.push({ ...point, by: r.by, own, loose: h.done, entries, start: entries[0].at, subject: { steps: r.steps, rhythm: r.rhythm, exact: 4 } }); return true;
    }
    const holders = names.map((v, k) => ({ v: k, weight: p.kind === 'chords' ? (k ? 0 : 1) : (final && k === bass ? 0 : CARRIES[v]) * (k === carrier ? 0.5 : 1) })).filter((x) => x.weight && octaves(x.v, p.line).length); let own = null;
    if (!holders.length) return why('compass');
    for (let k = 0; k < 6 && !own; k++) { const { v } = rng.weighted(holders), notes = statement(v, p.line, p.start, f, rng.pick(octaves(v, p.line))); if (inside(v, notes) && vacant(v, p.start, p.at + 8) && agrees(v, notes)) own = { v, s: p.start, notes, line: p.line, factor: f / 2 }; }
    if (!own && given) { // where the notes are given, every voice and octave is tried
      const ways = holders.flatMap(({ v, weight }) => octaves(v, p.line).map((o) => ({ v, notes: statement(v, p.line, p.start, f, o), weight }))).filter(({ v, notes }) => inside(v, notes) && vacant(v, p.start, p.at + 8) && agrees(v, notes));
      if (ways.length) { const { v, notes } = rng.weighted(ways); own = { v, s: p.start, notes, line: p.line, factor: f / 2 }; }
    }
    if (!own) return why('tune place', i); carrier = own.v; add(own.v, own.notes);
    if (p.kind === 'chords') {
      if (F.some((x, v) => v !== own.v && !vacant(v, p.start, p.at))) return why('chords');
      const c = close(p, own, final, plan[i + 1]?.at); if (!c) return why('close', i); if (final) end = c;
      for (let v = 1; v < count; v++) { // chord for chord with the tune, here and there a gap for a passing note
        const until = F[v].find((x) => x.s >= p.start)?.s ?? p.at - 4, items = own.notes.slice(0, -1).filter((x) => x.s < until).map((x, k) => ({ s: x.s, e: Math.min(x.e, until), p: 0, any: true, kind: 'block', ...(k ? {} : { first: true }) }));
        F[v].push(...items.filter((_, k) => !k || k % 2 === 0 || rng.next() < 0.8)); F[v].sort((a, b) => a.s - b.s);
      }
      points.push({ ...point, kind: 'block', start: p.start, close: p.at, times: [], own, loose: [], entries: [], subject: { steps: [], rhythm: [], exact: 0 } }); return true;
    }
    const c = close(p, own, final, plan[i + 1]?.at); if (!c) return why('close', i); if (final) end = c;
    const opening = i === 0 && p.start > 0, from = i ? p.from - 6 : opening ? 0 : own.factor === 2 ? 0 : 2;
    const h = heads(p, i, { from, to: p.at - 10, must: i && count > 3 ? 2 : count - 1, want: Math.max(count, Math.round((p.at - p.from) / 9)), model: own, opening }); if (!h) return why('heads', i);
    const entries = [...h.done, ...(own.factor === 1 ? [{ v: own.v, at: own.s, notes: own.notes.slice(0, -2) }] : [])].sort((a, b) => a.at - b.at), exact = Math.min(...entries.map((e) => e.notes.length));
    const m = Math.max(...entries.map((e) => e.notes.length)); points.push({ ...point, own, loose: h.done, entries, start: Math.min(p.start, entries[0].at), subject: { steps: h.steps.slice(0, m), rhythm: h.rhythm.slice(0, m), exact } }); return true;
  }
  /** The end: the voice with the tune holds the final, the bass turns to the fourth and back. */
  function finish() {
    const holder = [end.x.v, end.y.v].includes(carrier) ? carrier : end.x.v, edit = (v, change) => { F[v][F[v].length - 1] = { ...F[v].at(-1), arrival: false, held: false, ...change }; }, lowIn = [end.y, end.z].find((r) => r?.v === bass), d1 = lowIn?.d;
    edit(holder, { e: L }); if (!lowIn && !end.phrygian) return why('ending');
    const turnTo = (d) => natural(d) - (d % 7 === T.fa && T.name === 'lydian' ? 1 : 0), top = Math.min(comp[bass][1], dOf(F[holder].at(-1).p)), turns = [];
    for (let d = comp[bass][0]; d <= top; d++) if (d % 7 === T.degreeAt(0)) for (const q of [d + 3, d - 4]) {
      if (q < comp[bass][0] || q > top || (d1 !== undefined && !(singable(natural(d1), turnTo(q), T) && smooth(lowIn.notes.at(-2).p, natural(d1), turnTo(q), T))) || !smooth(natural(d1 ?? d), turnTo(q), natural(d), T)) continue;
      const notes = [{ s: four, e: last, p: turnTo(q), kind: 'plagal' }, { s: last, e: L, p: natural(d), kind: 'last' }]; if (inside(bass, notes) && singable(notes[0].p, notes[1].p, T)) turns.push({ notes, weight: d < 25 ? 2 : 1 });
    }
    if (!turns.length) return why('turn');
    if (lowIn) edit(bass, { e: four }); add(bass, rng.weighted(turns).notes);
    const third = natural(T.degreeAt(2)) % 21 + (T.step(0) + T.step(1) === 3 ? 1 : 0), chord = new Set([natural(T.degreeAt(0)) % 21, third, natural(T.degreeAt(4)) % 21]);
    for (let v = 0; v < bass; v++) if (v !== holder) add(v, [{ s: last, e: L, set: chord, kind: 'last', p: 0 }]);
    return true;
  }
  /** The voice with the long notes rests between its lines while the others go on. */
  function rests() {
    return F.every((l, v) => {
      for (let k = l.length - 1; k >= 0; k--) if (l[k].held) {
        const next = l[k + 1]; if (!next?.first) { l[k] = { ...l[k], held: false, arrival: true }; continue; }
        const e = Math.min(l[k].s + 8, next.s - 2); if (next.s - e > 46) return false; l.splice(k, 1, { ...l[k], e, held: false }, { s: e, e: next.s, p: 0, rest: true });
      }
      return true;
    });
  }
  const whole = () => ({ L, count, names, bass, comp, wide: comp, limits: names.map((x) => RANGES[x]), points, cadences, F, last, four, Tf, tune, how });
  const save = () => ({ F: F.map((l) => l.slice()), first: first.slice(), points: points.slice(), cadences: cadences.slice(), carrier, end, tune });
  const load = (x) => { restore([x.F, x.first]); points.splice(0, 99, ...x.points); cadences.splice(0, 99, ...x.cadences); carrier = x.carrier; end = x.end; tune = x.tune; };
  function go(i, open) {
    const own = plan[i], before = save(), fresh = plan.slice(0, i).every((p) => p.line !== plan[i].line); let good = 0, bad = 0, drawn = 0;
    for (let k = 0; good < 2 && spent.weaves < most; k++) {
      if (k >= LIMIT.places || bad >= LIMIT.bad) { // the line resists: another one in its place, if it has not been heard yet
        load(before); const other = !given && fresh && !good && drawn < LIMIT.redraw ? otherLine(tune, plan[i].line, { T, rng }) : null; if (!other || (plan.some((p) => p.line === plan[i].line && p.kind === 'chords') && noChords(other.lines[plan[i].line]))) {
          if (good || plan[i].kind !== 'rise' || [plan[i - 1], plan[i + 1]].some((p) => p?.kind === 'points')) break; // no sequence comes about: plain points in the same time
          const body = given ? bodyOf(tune.lines[plan[i].line], 'points') : FACTOR.points * 2 * sum(tune.lines[plan[i].line].rhythm.slice(0, -1)) + 2; plan[i] = { ...plan[i], kind: 'points', body, start: plan[i].at - body };
        } else { before.tune = other; drawn++; }
        k = 0; bad = 0;
      }
      load(before); if (!place(i)) continue;
      const final = i === n - 1; let w = null;
      for (let mend = 0; mend < 4 && spent.weaves < most; mend++) {
        const p = points.at(-1); p.times = p.entries.map((e) => e.at); p.voices = p.entries.map((e) => e.v); if (p.entries.length) p.start = Math.min(p.own?.s ?? 999, p.times[0]);
        if (F.some((l) => !l[0]?.first)) { why('silent voice'); break; }
        const placed = save(); if ((final && !finish()) || !rests()) break;
        spent.weaves++; const how = p.kind === 'block' ? CHORDS : SEARCH; w = weave(whole(), T, manner, rng, final ? { ...how, resume: open } : { ...how, resume: open, cut: plan[i].at - 14, until: plan[i].at + 2 });
        why(`${w.lines || w.open ? 'good' : 'woven'} ${p.how} ${mend}`); if (w.lines || w.open) break;
        // it does not go on at this moment: take out a head that sounds there, if enough are left
        load(placed); const near = p.loose.filter((e) => e.at && e.at <= w.stuck + 3 && e.notes.at(-1).e >= w.stuck - 2 && p.entries.length + (p.own?.factor > 1 ? 1 : 0) > (i ? 3 : count) && (i || p.entries.filter((o) => o.v === e.v).length > 1)); if (!near.length) break;
        const out = near.sort((a, b) => a.notes.length - b.notes.length || b.at - a.at)[0], to = out.notes.at(-1).s; F[out.v] = F[out.v].filter((x) => x.kind !== 'motif' || x.s < out.at || x.s > to);
        const entries = p.entries.filter((e) => e !== out), exact = Math.min(...entries.map((e) => e.notes.length)); points[points.length - 1] = { ...p, entries, loose: p.loose.filter((e) => e !== out), subject: { ...p.subject, exact } };
        first[out.v] = F[out.v].find((x) => x.first)?.s ?? Infinity;
      }
      if (final && w?.lines) return { plan: whole(), lines: w.lines }; if (!w?.open) { if (w) bad++; continue; }
      good++; const r = go(i + 1, w.open); if (r) return r;
    }
    load(before); plan[i] = own; return null;
  }
  return go(0, null);
}
const mean = (l) => sum(l) / l.length;
