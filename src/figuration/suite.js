// Dances of the suite: motion that wanders through the voices. The melody takes one or two rhythms per piece, bar by bar; where it holds a note, another voice
// moves on, so that hardly a moment is without an attack and no voice runs all the time. All of it is led from one composed note to the next: SPEC-PRACTICE.md, section 1.
import { HAND_SPANS, METRES, RANGES } from '../shared/constants.js';
import { chordOf, chordPcs } from '../shared/chord.js';
import { frac } from '../shared/fraction.js';
import { dia, midi, pcDegree, samePitch, STEPS } from '../shared/pitch.js';
import { rng } from '../shared/random.js';
import { scaleNote } from '../realise/diminish.js';
import { writeVoice } from '../realise/rhythm.js';
import { compoundOf, speedOf, splice } from './parts.js';
import { placesOf } from './places.js';

const Q = 24; // ticks in a quarter
const every = (step, from, to) => Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + i * step);
// Motifs: the way from note to note in scale steps, by place in the group; the first note of a beat is free (0). They return in every voice, turned upside down in the second part.
const FOURS = [[0, 1, 1, 1, 0, -1, -1, -1], [0, -1, 1, 2, 0, -1, -1, -1], [0, -1, -1, -1, 0, 2, -1, -1], [0, -2, 2, -1, 0, -1, 1, 1], [0, 2, 2, -1, 0, -1, -1, -1], [0, -1, 1, -2, 0, 2, 2, -1]];
const THREES = [[0, -1, 1, 0, 2, 2], [0, 2, -1, 0, -1, -1], [0, 1, 1, 0, -1, -1], [0, -2, 2, 0, -1, -1], [0, -1, -1, 0, 2, -1]];
const PAIRS = [[0, 1, 0, 1, 0, -1], [0, -1, 0, -1, 0, 1], [0, 2, 0, -1, 0, -1], [0, -1, 0, 2, 0, -1]];
/** `unit`: the running note in quarters. `cells`: rhythms of the melody in one bar, in quarters; `pairs`: which two belong together; `ways`: their order in a phrase, 1 and 2, 0 = the melody as composed.
 *  `stay`: rhythms of the melody to try before it follows the chords. `on`: after a close within the piece the lower voices lead on at once. `foot`: beats that the bass marks; `lead`: which voice goes on where the melody holds, in turn by half bars; `full`: share of the silent places that are filled. */
const DANCES = {
  turns: { on: true, unit: 0.5, motifs: PAIRS, cells: { all: every(0.5, 0, 6), first: [...every(0.5, 0, 2), 2, 3, 4.5] }, pairs: [['all', 'first'], ['first', 'all']], ways: ['1202', '2120', '1210'], lead: ['BBA', 'ABB'], full: 0.85 },
  allemande: { on: true, unit: 0.25, motifs: FOURS, cells: { all: every(0.25, 0, 4), first: [...every(0.25, 0, 2), 2], last: [0, ...every(0.25, 2, 4)], late: [0, ...every(0.25, 1, 4)] }, pairs: [['all', 'first'], ['first', 'last'], ['all', 'last'], ['late', 'first']], ways: ['1212', '1221', '2112', '1211'], lead: ['ABAA', 'BAAB', 'AABA'], full: 0.97 },
  courante: { on: true, unit: 0.25, motifs: FOURS, cells: { all: every(0.25, 0, 3), late: [0, ...every(0.25, 1, 3)], eighths: every(0.5, 0, 3) }, pairs: [['all', 'late'], ['all', 'eighths'], ['late', 'all']], ways: ['1112', '1120', '1121', '1012'], foot: [0, 1, 2], lead: ['B', 'BBA'], full: 0.6 },
  sarabande: { unit: 0.5, motifs: PAIRS, cells: { long: [0, 1], dotted: [0, 0.75, 1], sigh: [0, 1, 2.5], broad: [0, 1.5, 2], flow: [0, 0.5, 1, 1.5, 2, 2.5], turned: [0, 1, 1.5, 2, 2.5] }, pairs: [['long', 'flow'], ['dotted', 'broad'], ['dotted', 'turned'], ['sigh', 'broad'], ['sigh', 'flow'], ['long', 'broad']], ways: ['1212', '1121', '1211'], stay: [[0, 1, 2.5], [0, 0.75, 1, 2.5], [0, 1.5, 2]], foot: [0], lead: ['B', 'BBT', 'BBBA'], full: 0.8 },
  minuet: { unit: 0.5, motifs: PAIRS, cells: { five: [0, 1, 1.5, 2, 2.5], six: every(0.5, 0, 3), three: [0, 1, 2], four: [0, 1, 2, 2.5], begin: [0, 0.5, 1, 2] }, pairs: [['five', 'three'], ['six', 'three'], ['five', 'four'], ['begin', 'six']], ways: ['1212', '1121', '1122', '1112'], lead: ['B'], foot: [0, 1, 2], full: 0.8 },
  gavotte: { unit: 0.5, motifs: PAIRS, cells: { step: [0, 1, 2, 3], run: [0, 1, 2, 2.5, 3, 3.5], light: [0, 1, 1.5, 2, 3], even: [0, 0.5, 1, 2, 2.5, 3] }, pairs: [['run', 'step'], ['light', 'run'], ['even', 'step'], ['run', 'light']], ways: ['1212', '1122', '1211'], lead: ['B', 'BBA'], foot: [0, 1, 2, 3], full: 0.85 },
  bourree: { unit: 0.5, motifs: PAIRS, cells: { step: [0, 1, 1.5, 2, 3, 3.5], late: [0, 1, 2, 2.5, 3, 3.5], run: every(0.5, 0, 4), skip: [0, 0.5, 1, 2, 2.5, 3] }, pairs: [['step', 'run'], ['step', 'late'], ['skip', 'run'], ['run', 'step']], ways: ['1112', '1121', '1211'], lead: ['B', 'BBA'], foot: [0, 1, 2, 3], full: 0.85 },
  gigue: { on: true, unit: 0.5, motifs: THREES, cells: { all: every(0.5, 0, 6), first: [...every(0.5, 0, 3), 3, 4, 4.5], skip: [0, 1, 1.5, 2, 2.5, 3, 4, 4.5, 5, 5.5] }, pairs: [['all', 'first'], ['skip', 'all'], ['first', 'all']], ways: ['1120', '1210', '1121', '1012'], foot: [0, 1.5, 3, 4.5], lead: ['BBBA', 'BBAB'], full: 0.97 },
};

/** In another metre than its own a dance lends its place to a relative. */
const OWN = { allemande: 4, gavotte: 4, bourree: 4, courante: 3, sarabande: 3, minuet: 3, gigue: 'c' };
const fitting = (id, metre) => (!OWN[id] || OWN[id] === metre ? id : metre === 'c' ? 'gigue' : metre === 3 ? (id === 'allemande' ? 'courante' : 'minuet') : id === 'courante' ? 'allemande' : 'gavotte');
/** @returns {object} every voice of the piece in the motion of the dance `f.dance` */
export function suite(ex, f, c, until) {
  const M = METRES[ex.metre], D = DANCES[fitting(f.dance, compoundOf(ex.metre) ? 'c' : M.beats % 3 ? 4 : 3)], tick = (x) => (x[0] * Q) / x[1], bar = tick(M.bar), stop = tick(until), ids = ex.voices.map((v) => v.id), wide = HAND_SPANS[ex.settings?.texture?.handSpan] ?? HAND_SPANS.ninth;
  const compound = compoundOf(ex.metre), beat = compound ? 36 : 24, half = bar % (2 * beat) ? bar : bar / 2, same = compound === (D.motifs === THREES);
  const quick = c.pace === 'slow' ? 0.5 : c.pace === 'fast' ? 0.25 : D.unit === 0.25 && speedOf(ex) * 4 > 9 ? 0.5 : D.unit, unit = quick * Q, motifs = !same ? (compound ? THREES : FOURS) : D.motifs === FOURS && unit > 6 ? PAIRS : D.motifs, period = motifs[0].length;
  if (ids.length < 2 || Object.values(ex.notes).some((l) => l.some((n) => !Number.isInteger(tick(n.start)) || !Number.isInteger(tick(n.dur)) || n.with))) return ex.notes; // chords in one voice: piano writing, not a dance of the suite
  const map = placesOf(ex), H = ex.harmonies.map((h) => ({ h, t: tick(h.start), e: tick(h.start) + tick(h.dur), tones: full(h) })), hAt = (t) => H.findLast((x) => x.t <= t), hOn = new Set(H.map((x) => x.t));
  // The voices as sounding notes: tied ones are one note. `sus`: a part of it is a suspension.
  const lines = Object.fromEntries(ids.map((v) => [v, ex.notes[v].reduce((out, n) => { const t = tick(n.start), d = tick(n.dur), last = out.at(-1), sus = n.role === 'suspension' || n.role === 'solo'; if (n.tieStop && last?.p) { last.e = t + d; last.sus ||= sus; } else out.push(note(t, t + d, n.pitch, sus)); return out; }, [])])), source = Object.fromEntries(ids.map((v) => [v, lines[v].map((n) => ({ ...n }))]));
  const painted = Object.fromEntries(ids.map((v) => [v, []])), at = (v, t) => lines[v].find((n) => n.t <= t && n.e > t) ?? null, was = (v, t) => source[v].find((n) => n.t <= t && n.e > t) ?? null, struck = (v, t) => lines[v].some((n) => n.t === t && n.p);
  const closes = map.closes.map((x) => ({ from: tick(x.cadence.from), arrive: tick(x.close.from), to: tick(x.close.to) })), firm = new Set(Object.keys(ex.under ?? {})), rest = (t) => t < H[0].t || closes.some((x) => t >= x.arrive && t < x.arrive + (D.on ? beat : bar) && t < x.to) || t >= H.at(-1).t; // an upbeat without a chord stays alone; after an arrival the lower voices wait for a beat, then lead on
  const written = (t) => rest(t) || closes.some((x) => t >= x.arrive && t < x.to) || firm.has(hAt(t).h.id) || (!ex.under && closes.some((x) => t >= x.from && t < x.to)); // here the melody belongs to the close
  const r = rng(ex.settings?.seed ?? 0, 'suite', f.id, c.turn), pair = r.pick(D.pairs), first = r.int(motifs.length), motif = [motifs[first], motifs[(first + 1 + r.int(motifs.length - 1)) % motifs.length]], salt = r.int(9973);
  const phrases = map.phrases.map((p) => ({ ...p, a: tick(p.from), z: Math.min(stop, tick(p.to)) })), plans = new Map(), legs = map.sequences.filter((s) => s.legs).map((s) => ({ a: tick(s.legs.from), z: tick(s.legs.to), leg: tick(s.legs.leg) }));
  for (const p of phrases) if (!plans.has(p.root)) plans.set(p.root, { way: r.pick(D.ways), lead: r.pick(D.lead), shift: r.int(4) });
  /** Place in the phrase; every leg of a sequence counts as its first one. */
  const place = (p, t) => { const s = legs.find((x) => t >= x.a && t < x.z && x.leg % half === 0); return Math.max(0, (s && s.a >= p.a ? s.a + ((t - s.a) % s.leg) : t) - p.a); };
  for (const p of phrases) {
    const { way, lead, shift } = plans.get(p.root), up = p.section % 2 ? -1 : 1, shape = (i) => ({ motif: motif[Math.floor(i / 4) % 2], up, p });
    const bars = every(bar, Math.ceil(p.a / bar) * bar, p.z).filter((t) => t + bar <= p.z);
    for (const t of bars) { // the melody
      const i = Math.floor(place(p, t) / bar), k = Number(way[i % 4]), cell = k ? D.cells[pair[k - 1]].map((x) => t + x * Q).filter((x) => x < t + bar) : null;
      if (cell) spread('S', t, t + bar, fine(cell), shape(i), true);
    }
    for (const t of bars) if (D.foot) spread('B', t, t + bar, [...D.foot.map((x) => t + x * Q).filter((x) => x < t + bar), ...onsets('B', t, t + bar)], { ...shape(0), motif: null }, false);
    for (let t = p.a; t < p.z; t += half) { // the voice that goes on
      const n = Math.floor(place(p, t) / half), z = Math.min(p.z, t + half), wish = lead[(n + shift) % lead.length], order = [wish, 'B', 'T', 'A'].filter((v, i, l) => ids.includes(v) && l.indexOf(v) === i);
      const open = (a, b) => every(unit, a, b).filter((x) => !rest(x) && !ids.some((v) => struck(v, x)));
      let left = open(t, z);
      if (left.length > (z - t) / unit / 4) for (const v of order) { if (fill(v, t, z, left, shape(Math.floor(n * half / bar)))) break; }
      for (let b = t; b < z; b += beat) for (const v of order) { left = open(b, Math.min(z, b + beat)); if (!left.length || dice(p, place(p, b), 7) > D.full || fill(v, b, Math.min(z, b + beat), left, shape(Math.floor(n * half / bar)))) break; }
    }
  }
  return Object.fromEntries(ids.map((v) => [v, painted[v].length ? splice(v, ex.notes[v], asNotes(v), ex.metre) : ex.notes[v]]));

  /** How far two voices may be apart: neighbours of the right hand an octave, all of it a ninth, tenor and bass two octaves and a third. */
  function reach(a, b) { const low = [a, b].includes('B'); return low ? ([a, b].includes('T') ? 28 : 60) : Math.abs(ids.indexOf(a) - ids.indexOf(b)) === 1 ? HAND_SPANS.octave : wide; }
  function note(t, e, p, sus = false) { return { t, e, p, sus, m: p && midi(p), d: p && dia(p) }; }
  function fine(cell) { return unit > 6 ? cell.filter((x, i) => !i || x % unit === 0 || cell.length < 6) : cell; } // at a quick tempo no sixteenths
  function onsets(v, a, z) { return lines[v].filter((n) => n.t >= a && n.t < z && n.p).map((n) => n.t); }
  function dice(p, t, k) { let x = (salt + p.root * 131 + t * 17 + k * 7919) | 0; x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return ((x ^ (x >>> 15)) >>> 0) / 4294967296; }
  /** Half a beat silent: the voice takes the whole beat, else only the silent places. */
  function fill(v, a, z, left, shape) { return guide(v, a, z, [...new Set([...left, ...onsets(v, a, z), ...left.flatMap((x) => { const b = x - (x % beat); return left.filter((y) => y >= b && y < b + beat).length * 2 * unit >= beat ? every(unit, b, b + beat) : [b]; }).filter((x) => x >= a && x < z && !rest(x))])].sort((x, y) => x - y), shape); }
  /** One rhythm for the whole bar, else for its halves, else for single beats. */
  function spread(v, a, z, attacks, shape, bend) {
    const list = [...new Set(attacks)].sort((x, y) => x - y), busy = (x, y) => every(6, x, y).some((t) => (v === 'S' ? written(t) : rest(t)));
    const go = (x, y, whole = false) => { if (busy(x, y)) return false; const mine = list.filter((t) => t >= x && t < y), all = [...new Set([...mine, ...onsets(v, x, y)])].sort((m, n) => m - n); if (all.length === onsets(v, x, y).length && mine.length === all.length) return true; return (bend && guide(v, x, y, mine, shape)) || ((all.length > mine.length || !bend) && !(whole && D.stay && bend) ? guide(v, x, y, all, shape) : false); };
    if (go(a, z, true)) return;
    if (bend && D.stay && !busy(a, z)) for (const x of D.stay) if (guide(v, a, z, x.map((y) => a + y * Q), shape)) return; // the second beat stays long although the chord changes on the third
    const step = half < z - a ? half : beat;
    for (let t = a; t < z; t += step) if (!go(t, t + step) && step > beat) for (let b = t; b < t + step; b += beat) go(b, b + beat);
  }
  /** What was painted in one voice, as notes for the painter. */
  function asNotes(v) {
    const spans = painted[v].sort((a, b) => a.from - b.from).reduce((out, x) => { const last = out.at(-1); if (last && x.from <= last.to) last.to = Math.max(last.to, x.to); else out.push({ ...x }); return out; }, []);
    return spans.map(({ from, to }) => ({ from: frac(from, Q), to: frac(to, Q), notes: writeVoice(v, lines[v].filter((n) => n.t < to && n.e > from).map((n) => ({ start: frac(Math.max(n.t, from), Q), dur: frac(Math.min(n.e, to) - Math.max(n.t, from), Q), pitch: n.p, harmony: hAt(Math.max(n.t, from)).h.id, role: n.tone === false ? 'passing' : 'chord', join: n.t < from })), ex.metre) }));
  }
  /** The notes of a chord as pitch classes; a fifth that the voices had to leave out belongs to it. */
  function full(h) {
    const pcs = chordPcs(h), root = chordOf(pcs)?.root, have = (n) => pcs.some((p) => (STEPS.indexOf(p.step) - STEPS.indexOf(root.step) + 7) % 7 === n);
    if (root && have(2) && !have(4)) { const low = { ...root, octave: 3 }, fifth = scaleNote(low, 4, h, false); if (midi(fifth) - midi(low) === 7) pcs.push({ step: fifth.step, alter: fifth.alter }); }
    return pcs;
  }
  /** Leads one voice through `attacks` between two moments: from composed note to composed note, passing notes by step, no parallels, no crossing. False if there is no clean way. The bass of a historical piece is never touched. */
  function guide(v, a, z, attacks, { motif, up, p }) {
    const old = lines[v].filter((n) => n.t < z && n.e > a);
    if (!attacks.length || (v === 'B' && ex.piece) || old.some((n) => n.sus || !n.p)) return false;
    const last = lines[v].findLast((n) => n.t < a), before = last?.p ? last : null, head = before && before.e > a ? before : null, tail = old.at(-1)?.e > z ? old.at(-1) : null, next = tail ?? lines[v].find((n) => n.t >= z) ?? null;
    if (attacks[0] !== a && !head) return false; // it begins with the note that is still held
    const others = ids.filter((x) => x !== v), rank = ids.indexOf(v), most = v === 'A' || v === 'T' ? 5 : 7, low = RANGES[v][0] - (v === 'S' ? 1 : 0), high = RANGES[v][1] + (v === 'S' ? 2 : 0);
    const spans = attacks.map((t, i) => {
      const e = attacks[i + 1] ?? z, near = others.map((u) => ({ u, over: ids.indexOf(u) < rank, notes: lines[u].filter((n) => n.p && n.t < e && n.e > t), now: at(u, t), then: at(u, t - 1), on: struck(u, t) }));
      return { t, e, near, own: source[v].find((n) => n.t === t) ?? (v === 'B' && hOn.has(t) ? was(v, t) : null), base: was(v, t) ?? old[0], H: hAt(t), later: H.filter((x) => x.t > t && x.t < e), floor: Math.max(low - 1, ...near.filter((x) => !x.over).flatMap((x) => x.notes.map((n) => n.m))), roof: Math.min(high + 1, ...near.filter((x) => x.over).flatMap((x) => x.notes.map((n) => n.m))), hand: near.flatMap((x) => x.notes.map((n) => [n.m, reach(v, x.u)])), wish: motif && t % unit === 0 ? motif[((t % bar) / unit) % period] * up : 0 };
    });
    const start = Math.max(0, a - beat, H.findLast((x) => x.t < a)?.t ?? 0);
    let beam = [{ cost: 0, last: head ?? before, list: [], step: before?.tone === false && !head ? 1 : 0, leap: 0, mark: { t: start, n: at(v, start) } }];
    for (const s of spans) {
      const more = [];
      for (const w of beam) for (const x of choices(w, s)) { const way = move(w, x, s); if (way !== null) more.push({ cost: w.cost + way, last: x, list: [...w.list, x], step: x.tone ? 0 : x.down ? -1 : 1, leap: w.last ? x.d - w.last.d : 0, mark: s.later.length ? { t: s.later.at(-1).t, n: x } : s.t % beat && !hOn.has(s.t) ? w.mark : { t: s.t, n: x } }); }
      beam = more.sort((x, y) => x.cost - y.cost).slice(0, 14);
      if (!beam.length) return false;
    }
    const good = beam.map((w) => ({ w, cost: w.cost + (next?.p ? leave(w, next) : w.step ? Infinity : 0) })).filter((x) => x.cost < Infinity).sort((x, y) => x.cost - y.cost)[0];
    if (!good || good.cost > 9 * attacks.length) return false;
    const list = good.w.list.map((x, i) => ({ ...note(spans[i].t, spans[i].e, x.p), tone: x.tone }));
    painted[v].push({ from: attacks[0], to: tail && !source[v].some((n) => n.t === z) ? tail.e : z });
    lines[v] = [...lines[v].filter((n) => n.t < attacks[0]).map((n) => (n.e > attacks[0] ? { ...n, e: attacks[0] } : n)), ...list, ...(tail ? [note(z, tail.e, tail.p, tail.sus)] : []), ...lines[v].filter((n) => n.t >= z)];
    return true;

    /** Composed notes that already stood side by side. */
    function follows(y, x) { return y.t !== undefined && source[v].some((n, i) => n.t === y.t && n.m === y.m && source[v][i + 1]?.t === x.t); }
    /** All four notes stood there before: then it is not for us to judge. */
    function composed(mark, x, u, t) { return was(v, mark.t)?.m === mark.n.m && was(v, t)?.m === x.m && [mark.t, t].every((y) => was(u, y)?.m === at(u, y)?.m); }
    function choices(w, s) {
      const tone = (q) => s.H.tones.some((t) => t.step === q.step && t.alter === q.alter);
      if (s.own) return [{ ...s.own, tone: true, fixed: true }]; // a composed note stays
      const list = new Map(), put = (q) => { const x = { p: q, m: midi(q), d: dia(q), tone: tone(q) }; if (x.m > s.floor && x.m < s.roof && s.hand.every(([m, most]) => Math.abs(m - x.m) <= most)) list.set(x.m * 9 + (x.d % 9), x); };
      const from = w.last?.p ?? s.base.p;
      for (const x of [scaleNote(from, 1, s.H.h, true), scaleNote(from, 1, s.H.h, false), scaleNote(from, -1, s.H.h, false)]) put(x);
      for (const t of s.H.tones) for (let o = from.octave - 1; o <= from.octave + 1; o++) put({ step: t.step, alter: t.alter, octave: o });
      return [...list.values()].filter((x) => (x.tone || (s.t % beat && w.last)) && s.later.every((l) => (v !== 'B' || was(v, l.t)?.m === x.m) && l.tones.some((t) => t.step === x.p.step && t.alter === x.p.alter) || (v === 'S' && x.tone && s.later.length === 1 && s.e < z && (x.down = true))));
    }
    /** Cost of a step, null if it is wrong. */
    function move(w, x, s) {
      const y = w.last?.p ? w.last : null;
      let cost = 0;
      if (y) {
        const d = x.d - y.d, size = Math.abs(d), semi = Math.abs(x.m - y.m);
        if (w.step && (size !== 1 || (w.step < 0 && d > 0))) return null; // a dissonance goes on by step, a held one down
        if (!x.tone && size !== 1) return null;
        const free = x.fixed && follows(y, x);
        if (!free && ((size === 0 && semi) || (size === 1 && (semi > 2 || !semi)) || (size === 2 && semi !== 3 && semi !== 4) || (size === 3 && semi !== 5) || (size === 4 && semi !== 7 && semi !== 6) || (size === 5 && semi !== 8 && semi !== 9) || size === 6 || size > most || (size === 7 && semi !== 12))) return null;
        const old = pcDegree(s.H.h.key, y.p);
        if (s.H.h.key.mode === 'minor' && !y.fixed && ((old === '#6' && d < 0 && !y.tone) || (old === '7' && d > 0 && !y.tone))) return null;
        cost += size === 0 ? (s.e - s.t > unit || s.t - y.t > unit ? 1.5 : 7) : size > 2 ? 0.5 * (size - 2) + (Math.abs(w.leap) > 1 && Math.sign(w.leap) === Math.sign(d) ? 2 : 0) + (Math.abs(w.leap) > 2 ? 1.5 : 0) : 0;
        if (s.wish && !x.fixed) cost += Math.sign(d) !== Math.sign(s.wish) ? 3.5 : 1.2 * Math.min(3, Math.abs(d - s.wish));
        if (w.list.length > 1 && x.m === w.list.at(-2).m && w.list.length > 3 && w.list.at(-1).m === w.list.at(-3).m) cost += 3; // no endless shake
        for (const { now, then, on } of s.near) if (on && wrong(y, then, x, now)) return null;
      }
      if (s.t % beat === 0 || hOn.has(s.t)) for (const { u, now } of s.near) if (wrong(w.mark.n, at(u, w.mark.t), x, now) && !composed(w.mark, x, u, s.t)) return null; // from beat to beat and from chord to chord as well
      if (!x.fixed) {
        if (!x.tone && s.t % (2 * unit) === 0) cost += 1; // passing notes rather on the light places
        cost += 0.4 * Math.max(0, Math.abs(x.d - s.base.d) - 3) + 0.5 * dice(p, s.t - p.a, x.d);
        if (x.tone && s.t % beat === 0 && v === 'B' && s.H.tones[0] && x.p.step !== s.H.tones[0].step) cost += 0.6;
        for (const { now, u } of s.near) if (now?.sus && (now.d - 1 - x.d) % 7 === 0) cost += 6; // not the note into which another voice will resolve
        for (const { now } of s.near) if (now?.p && s.t % Math.min(beat, 2 * unit) === 0 && (now.d - x.d) % 7 === 0) cost += ['7', '#7'].includes(pcDegree(s.H.h.key, x.p)) ? 6 : 0.5;
      }
      return cost;
    }
    function leave(w, n) {
      const y = w.last, d = n.d - y.d, size = Math.abs(d), semi = Math.abs(n.m - y.m);
      if (w.step && (size !== 1 || (w.step < 0 && d > 0))) return Infinity;
      if (size > most || size === 6 || (size === 1 && semi > 2) || (size === 0 && semi) || (size === 3 && semi === 6) || (size === 4 && semi === 8) || (size === 2 && semi === 2)) return follows(y, n) ? 2 : Infinity;
      if (n.t > z) return 0;
      for (const u of others) { const now = at(u, z); if ((now?.t === z && wrong(y, at(u, z - 1), n, now)) || ((z % beat === 0 || hOn.has(z)) && wrong(w.mark.n, at(u, w.mark.t), n, now) && !composed(w.mark, n, u, z))) return Infinity; }
      return (size === 0 ? (z - spans.at(-1).t > unit ? 1 : 5) : size > 2 ? 0.5 * (size - 2) : 0);
    }
  }
}
/** Parallel or consecutive fifths and octaves between two voices that both move; a diminished fifth does not open into a perfect one. */
function wrong(a, b, c, d) {
  if (!a?.p || !b?.p || !c?.p || !d?.p || a.m === c.m || b.m === d.m) return false;
  const kind = (x, y) => { const [hi, lo] = x.m >= y.m ? [x, y] : [y, x], semi = (hi.m - lo.m) % 12, size = (hi.d - lo.d) % 7; return !semi && !size ? 8 : size === 4 && semi > 5 && semi < 8 ? semi : 0; }, k = kind(c, d), was = kind(a, b);
  return (k === 8 && was === 8) || (k === 7 && was > 5 && was < 8);
}
