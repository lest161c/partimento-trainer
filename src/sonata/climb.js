// A climb made by rule: the first voice goes up step by step, the bass goes the other way, and the second voice hangs over into every new chord and falls.
// Two kinds. wedge: a step higher every half bar over a bass that looks for its way down. copies: a cell of two chords, a dominant and its goal, each time a step higher.
// Nothing here is a written phrase: the chords, the bass and the second voice are found by a search among all that the rules of counterpoint allow.
import { relatedKey } from '../engine/library.js';
import { STEPS, degreePc, dia, midi, withOctave } from '../shared/pitch.js';
import { mod } from './keys.js';
import { hard, perfect } from './lines.js';

const same = (a, b) => a.step === b.step && a.alter === b.alter, semis = (a, b) => mod(midi({ ...b, octave: 4 }) - midi({ ...a, octave: 4 }), 12);
/** Keys whose tonic may be a stage of the climb, in the order of the scale: neighbours are a step apart. */
const STAGES = { minor: ['III', 'iv', 'v', 'VI', 'VII', 'i'], major: ['I', 'ii', 'iii', 'IV', 'V', 'vi'] };
/** What a cell of two chords may sing: a member of the dominant (0 root, 1 leading note, 2 fifth, 3 seventh), then one of the goal (0 root, 1 third, 2 fifth). */
const CELLS = [[1, 0], [2, 1], [3, 1], [2, 0], [0, 2]];
const PACES = { even: [2, 2, 2, 2, 2, 2], pressing: [2, 2, 2, 2, 1, 1, 1, 1] };

const chordsIn = new Map();
/** The chords of a key: triads on its stages and the dominants that lead to them. goal = stage; dom = it leads there. */
function chordsOf(key) {
  const k = `${key.tonic.step}${key.tonic.alter}${key.mode}`; if (chordsIn.has(k)) return chordsIn.get(k);
  const list = STAGES[key.mode].flatMap((rel) => {
    const at = relatedKey(key, rel), d = (x) => degreePc(at, x), lead = d(at.mode === 'minor' ? '#7' : '7');
    return [{ goal: rel, dom: false, notes: [d('1'), d('3'), d('5')] }, { goal: rel, dom: true, notes: [d('5'), lead, d('2'), d('4')] }];
  });
  const h = (x) => degreePc(key, x); if (key.mode === 'minor') list.push({ goal: 'ii', dom: false, notes: [h('2'), h('4'), h('6'), h('1')] });
  list.forEach((c, i) => { c.i = i; c.far = c.dom && !/^(i|I|V|v)$/.test(c.goal) ? 1 : 0; }); chordsIn.set(k, list); return list;
}
/** May chord b follow chord a, and how gladly? A dominant goes to its goal, or to the dominant that stands on that goal. */
function progress(a, b) {
  if (a === b) return 0.9; const up = mod(dia({ ...b.notes[0], octave: 4 }) - dia({ ...a.notes[0], octave: 4 }), 7);
  if (a.dom) return b.goal === a.goal && !b.dom ? 0 : b.dom && same(a.notes[0], b.notes[0]) ? null : up === 3 && b.dom && semis(a.notes[0], b.notes[0]) === 5 ? 0.5 : up === 1 && !b.dom && a.goal !== 'V' && /^(vi|VI)$/.test(b.goal) && /^[iI]$/.test(a.goal) ? 0.5 : null;
  if (a.notes.length > 3) return b.dom && /^[iI]$/.test(b.goal) ? 0 : null;
  if (same(a.notes[0], b.notes[0])) return b.dom ? 0.5 : null;
  return { 1: 0.5, 2: 1.4, 3: 0.1, 4: 0.7, 5: 0.3, 6: 1.1 }[up] ?? null;
}
/** What a note of a dominant owes the next chord: the leading note rises, the seventh falls. */
const owes = (c, m, p, q) => !c.dom || (m === 1 ? (dia(q) === dia(p) + 1 && midi(q) - midi(p) === 1) || (dia(q) === dia(p) && midi(q) === midi(p) - 1) || midi(p) === midi(q) : m === 3 ? dia(q) === dia(p) - 1 || midi(p) === midi(q) : true);
const sings = (p, q) => { const d = Math.abs(dia(q) - dia(p)), m = Math.abs(midi(q) - midi(p)); return d <= 5 && !hard(p, q) && !(d === 0 && m > 1) && !(d === 3 && m === 6) && !(d === 1 && m > 2); };

/** @param lens slots in quarters @param tune (k, chord) -> member of the chord the first voice sings, or null @param allow (k, chord) @param members (k) -> which members of the chord may lie in the bass @param stops slots with which the climb may end @param copy from this slot on everything repeats two slots before, a step higher */
function search({ key, lens, d0, tune, allow, copy = Infinity, members = null, stops = [lens.length - 1] }) {
  const all = chordsOf(key), memo = new Map(), ends = []; let layer = [{ c: 0, prev: null, k: -1 }];
  for (let k = 0; k < lens.length; k++) {
    const next = new Map();
    for (const s of layer) for (const chord of all) {
      if (!allow(k, chord)) continue; const go = s.chord ? (members?.(k)?.[0] === 2 ? progress(s.chord, all.find((c) => c.dom && c.goal === chord.goal)) : members?.(k - 1)?.[0] === 2 ? 0 : progress(s.chord, chord)) : chord.dom && !copy ? 0.5 : 0; if (go === null) continue;
      const sing = tune(k, chord, s, d0); if (!sing) continue; const { p: S, m: mS } = sing;
      if (s.chord && (!sings(s.S, S) || !owes(s.chord, s.mS, s.S, S))) continue;
      for (const mB of members?.(k) ?? (chord.dom ? [0, 1, 2, 3] : [0, 1])) for (const o of [2, 3]) {
        const foot = chord.notes[mB]; if (!foot || (mB && mB === mS && (chord.dom || mB === 1))) continue; const B = withOctave(foot, o); if (midi(B) < 40 || midi(B) > 62 || midi(S) - midi(B) > 34) continue;
        let c = s.c + go + 0.5 * chord.far + (mB === 0 || chord.dom ? 0 : 0.2), moved = 0;
        if (s.chord) {
          if (!sings(s.B, B) && Math.abs(dia(B) - dia(s.B)) !== 7) continue; if (!owes(s.chord, s.mB, s.B, B)) continue;
          moved = dia(B) - dia(s.B); if (!members && (mB === 2 || s.mB === 2) && Math.abs(moved) !== 1) continue; // the fifth of a dominant lies in the bass only on its way
          const a = Math.abs(moved), rise = midi(S) - midi(s.S);
          c += moved === 0 ? 0.8 : moved < 0 ? (a === 1 ? -0.3 : a === 2 ? 0 : a <= 4 ? 0.5 : 1.2) : a === 1 ? 0.5 : a <= 4 ? 0.9 : 1.3; c += rise * moved < 0 ? -0.5 : rise && moved ? 0.6 : 0; // the bass goes the other way
          if (rise && moved && perfect(S, B) && perfect(s.S, s.B) === perfect(S, B)) continue; if (rise * moved > 0 && perfect(S, B)) c += 0.8;
          if (k >= copy && mod(moved - (dia(s.prev.B) - dia(s.prev.prev.B ?? s.prev.B)), 7) && s.prev.prev?.B) continue; if (k >= copy && mod(dia(B) - dia(s.prev.B) - 1, 7)) continue;
        }
        for (const A of seconds(memo, s, chord, S, mS, B, lens[k], Boolean(members) && k === lens.length - 1)) {
          if (k >= copy && (A.hang !== s.prev.hang || dia(A.a1) - dia(s.prev.a1) !== 1 || dia(A.a2) - dia(s.prev.a2) !== 1)) continue;
          if (s.chord && clashes(s, S, B, A)) continue;
          const y = { k, c: c + A.c, prev: s, foot: s.foot ?? dia(B), chord, S, mS, B, mB, ...A }, sign = `${s.foot ?? ''}|${chord.i}|${dia(B)}|${midi(A.a2)}|${midi(S)}${k >= 1 && copy < Infinity ? `|${A.hang}|${midi(A.a1)}|${s.chord.i}|${midi(s.B)}|${midi(s.a2)}` : ''}`, old = next.get(sign); if (!old || old.c > y.c) next.set(sign, y);
        }
      }
    }
    layer = [...next.values()].sort((a, b) => a.c - b.c).slice(0, copy < Infinity && k < 2 ? 400 : 100); if (!layer.length) return ends;
    if (stops.includes(k)) ends.push(...layer.filter((s) => members || s.mB < 2).map((s) => ({ ...s, c: s.c + (members ? 0 : (s.mB ? 0.3 : 0) + (copy < Infinity ? 0 : 0.4 * Math.max(-2, dia(s.B) - s.foot))) })).sort((a, b) => a.c - b.c)); // seen as a whole the outer voices move apart
  }
  return ends;
}
/** What the second voice may sing in one slot, whatever came before: one chord note, or two after each other. */
function lines(memo, chord, S, mS, B, len, bare) { // bare: the chord may do without its third, both voices meet on the tonic
  const k = `${chord.i}|${midi(S)}|${midi(B)}|${len}|${bare}`; if (memo.has(k)) return memo.get(k);
  const heard = [S, B], third = chord.notes[1], hasThird = heard.some((q) => same(q, third)), fits = (p) => (midi(p) < midi(S) || (bare && midi(p) === midi(S))) && midi(p) >= midi(B) + 3 && midi(p) >= 57;
  const tones = chord.notes.flatMap((q, m) => [3, 4, 5].map((o) => ({ p: withOctave(q, o), m }))).filter(({ p, m }) => fits(p) && !(chord.dom && (m === 1 || m === 3) && heard.some((q) => same(q, p))) && !(chord.notes.length > 3 && !chord.dom && m === 3)).map((x) => ({ ...x, c: (heard.some((q) => same(q, x.p)) ? 0.5 : 0) + wide(S, x.p), whole: hasThird || same(x.p, third) })).filter((x) => x.whole || (bare && same(x.p, S)));
  const pairs = []; for (const { p, m, c } of tones) {
    pairs.push({ a1: p, a2: p, m1: m, mA: m, hang: false, c }); if (len < 2) continue;
    for (const { p: q, m: n, c: d } of tones) { const far = Math.abs(dia(q) - dia(p)); if (far && far <= 3 && sings(p, q) && !(chord.dom && (m === 3 || m === 1))) pairs.push({ a1: p, a2: q, m1: m, mA: n, hang: false, c: c + 0.35 + d + 0.15 * far }); }
  }
  const out = { tones, pairs, fits, after: new Map() }; memo.set(k, out); return out;
}
const wide = (S, p) => { const d = midi(S) - midi(p); return d > 12 ? 0.35 * (d - 12) : d === 0 ? 1.5 : d < 3 ? 0.5 : 0; };
/** The second voice in one slot after what it sang before. hang = it is held over from the chord before and falls. */
function seconds(memo, s, chord, S, mS, B, len, bare) {
  const { tones, pairs, fits, after } = lines(memo, chord, S, mS, B, len, bare); if (!s.chord) return pairs; const k = `${midi(s.a2)}|${s.chord.i}|${s.mA}`; if (after.has(k)) return after.get(k); const out = []; after.set(k, out);
  for (const x of pairs) if (sings(s.a2, x.a1) && owes(s.chord, s.mA, s.a2, x.a1)) { const d = Math.abs(dia(x.a1) - dia(s.a2)); out.push({ ...x, c: x.c + (d === 0 ? 0.4 : d === 1 ? 0 : d === 2 ? 0.4 : 1.1) }); }
  if (len >= 2 && fits(s.a2) && [3, 6, 1].includes(mod(dia(s.a2) - dia(B), 7)) && !chord.notes.some((q) => same(q, s.a2))) for (const { p, m } of tones) if (dia(p) === dia(s.a2) - 1 && midi(s.a2) - midi(p) <= 2 && !same(p, S)) out.push({ a1: s.a2, a2: p, mA: m, hang: true, c: -1.5 + wide(S, p) }); // held over, a dissonance, and down a step
  return out;
}
/** Fifths and octaves between the second voice and the others, on every beat and from one strong beat to the next. */
function clashes(s, S, B, A) {
  const both = (p, q, x, y) => midi(p) !== midi(q) && midi(x) !== midi(y) && perfect(q, y) && perfect(p, x) === perfect(q, y);
  return both(s.a2, A.a1, s.S, S) || both(s.a2, A.a1, s.B, B) || (!A.hang && (both(s.a1, A.a1, s.S, S) || both(s.a1, A.a1, s.B, B)));
}

/** One step of the staff higher, as the chord spells it. */
const member = (chord, d) => { const m = chord.notes.findIndex((q) => q.step === STEPS[mod(d, 7)]); return m < 0 ? null : { p: withOctave(chord.notes[m], Math.floor(d / 7)), m }; };
function wedges(key, d0) {
  const lens = Array(6).fill(2), tune = (k, chord) => { const x = member(chord, d0 + k); return !x || (chord.dom && x.m === 3 && k < 3) || (chord.notes.length > 3 && x.m === 3) ? null : x; };
  return search({ key, lens, d0, tune, allow: () => true, stops: [3, 4, 5] });
}
function copies(key, d0, cell, from, pace) {
  const lens = PACES[pace], stages = STAGES[key.mode].slice(from, from + lens.length / 2); if (stages.length < lens.length / 2) return [];
  const allow = (k, c) => c.goal === stages[k >> 1] && c.dom === (k % 2 === 0), first = chordsOf(key).find((c) => allow(0, c)).notes[cell[0]]; if (first.step !== STEPS[mod(d0, 7)]) return [];
  const second = chordsOf(key).find((c) => allow(1, c)).notes[cell[1]], up = mod(dia({ ...second, octave: 4 }) - d0 + 3, 7) - 3; if (Math.abs(up) > 2) return [];
  const tune = (k, chord) => member(chord, d0 + (k >> 1) + (k % 2 ? up : 0));
  return search({ key, lens, d0, tune, allow, copy: 2 }).map((s) => block(s, lens, key, `copies-${cell.join('')}-${pace}`));
}
/** The full close after a climb: the first voice comes down by step to the tonic in the octave where it stands. six: over the fourth and sixth that fall into the dominant; otherwise over the subdominant, and the second voice may hang over into the dominant. */
function descent(key, lens, end, six, broad) {
  const home = /^[iI]$/, before = /^(iv|IV|ii)$/, all = [...lens, ...(broad ? [2, 2] : [1, 1]), 2], K = all.length - 1, line = [...lens.map((_, i) => end + lens.length - i), ...(end ? [2, 1] : [0, -1]), 0], tonic = dia({ ...key.tonic, octave: 5 });
  const tune = (k, chord) => { const x = member(chord, tonic + line[k]); return !x || (chord.dom && x.m === 1 && k < K - 1) ? null : x; };
  const allow = (k, c) => (k < K - 2 ? true : k === K - 2 && !six ? before.test(c.goal) && !c.dom : home.test(c.goal) && c.dom === (k === K - 1)), members = (k) => (k < K - 2 || (k === K - 2 && !six) ? undefined : k === K - 2 ? [2] : [0]);
  return search({ key, lens: all, d0: 0, tune, allow, members }).map((s) => { const x = block(s, all, key, 'close'), beats = x.beats - 2, cut = (v) => x[v].map((n) => ({ ...n, len: Math.min(n.len, beats - n.t) })).filter((n) => n.len > 0); return { ...x, id: x.id.replace('climb', 'come down'), from: 'close by rule', made: false, rule: true, cell: undefined, job: 'close', arrives: key.mode === 'minor' ? 'i' : 'I', beats, S: cut('S'), A: cut('A'), B: cut('B'), chords: x.chords.slice(0, 2 * beats) }; });
}
const DOWN = [[2], [1, 1], [2, 2], [2, 1, 1], [1, 1, 2], [1, 1, 1, 1]], closes = new Map();
/** All closes by rule in a key, several for every length. */
export function closesIn(key) {
  const k = `${key.tonic.step}${key.tonic.alter}${key.mode}`; if (!closes.has(k)) closes.set(k, DOWN.flatMap((lens) => [[0, true], [2, true], [0, false], [0, false, true]].flatMap(([end, six, broad]) => { const seen = new Set(); return descent(key, lens, end, six, broad).filter((x) => { const sign = x.chords.map((c) => c[0].step + c[0].alter).join(); return !seen.has(sign) && seen.add(sign); }).slice(0, 3); })));
  return closes.get(k);
}
/** The path of the search as a passage like those of blocks.js. cell: after so many quarters the same gesture comes again. */
function block(end, lens, key, kind) {
  const path = []; for (let s = end; s.chord; s = s.prev) path.unshift(s);
  const S = [], A = [], B = [], chords = [], add = (line, t, len, p) => { const l = line.at(-1); if (l && midi(l.p) === midi(p)) l.len += len; else line.push({ t, len, p, tie: false }); }; let t = 0;
  path.forEach((s, k) => { const len = lens[k]; add(S, t, len, s.S); add(B, t, len, s.B); if (midi(s.a1) === midi(s.a2)) add(A, t, len, s.a1); else { add(A, t, 1, s.a1); add(A, t + 1, len - 1, s.a2); } for (let i = 0; i < 2 * len; i++) chords.push(s.chord.notes); t += len; });
  const top = S.reduce((a, n) => (midi(n.p) > midi(a.p) ? n : a)), id = `climb ${kind} ${path.map((s) => `${s.S.step}${s.S.alter}${s.a1.step}${s.a2.step}${s.B.step}${s.B.alter}${s.B.octave}`).join('.')}`;
  return { id, from: `climb by rule, ${kind}`, made: true, job: 'climax', at: 0, key, beats: t, cell: kind === 'wedge' ? 2 : lens[0] * 2, kind, S, A, B, chords, to: { S: path.at(-1).S, A: path.at(-1).a2, B: path.at(-1).B }, peak: top.p, peakAt: top.t, apart: kind === 'wedge' ? dia(path.at(-1).B) - dia(path[0].B) : 0, c: end.c / path.length };
}

const known = new Map();
/** All climbs of one kind (wedge or copies) in a key, the better ones of every beginning; worked out once. */
export function climbsIn(key, kind) {
  const k = `${key.tonic.step}${key.tonic.alter}${key.mode} ${kind}`; if (known.has(k)) return known.get(k);
  const out = [], best = (list, n) => { const seen = new Set(); for (const x of list) { const sign = x.chords.map((c) => c[0].step + c[1].alter).join(); if (seen.has(sign)) continue; seen.add(sign); out.push(x); if (seen.size >= n) break; } };
  const low = dia({ ...key.tonic, octave: 4 }); for (let d = 0; d < 7; d++) {
    const d0 = low + d + (low + d < 30 ? 7 : 0);
    if (kind === 'wedge') { const ends = wedges(key, d0); for (const k of [3, 4, 5]) best(ends.filter((s) => s.k === k).slice(0, 60).map((s) => block(s, Array(6).fill(2), key, 'wedge')), 6); } else for (const cell of CELLS) for (let from = 0; from < 4; from++) for (const pace of Object.keys(PACES)) best(copies(key, d0, cell, from, pace), 2);
  }
  known.set(k, out); return out;
}
