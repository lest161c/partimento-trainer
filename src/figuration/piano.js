// Romantic textures for the piano: a low bass, a wide accompaniment above it and the melody on top. SPEC-PRACTICE.md, section 1.1.
// The melody stays as composed (some textures double it). The other voices are laid out anew from the notes of each harmony.
import { HAND_SPANS, METRES } from '../shared/constants.js';
import { add, cmp, div, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { chordPcs } from '../shared/chord.js';
import { dia, midi, pcDegree } from '../shared/pitch.js';
import { rng } from '../shared/random.js';
import { bareTune } from '../shared/cantilena.js';
import { scaleNote } from '../realise/diminish.js';
import { writeVoice } from '../realise/rhythm.js';
import { loudReturn } from '../shared/returns.js';
import { compoundOf, copy, earlier, end, later, speedOf } from './parts.js';
import { FIGURATION_BY_ID } from './patterns.js';
import { playOf } from './scenes.js';
import { CEILING, DEEP, GAP, HALF, between, climb, clone, fifthOf, full, grip, hands, keysOf, lacking, moving, places, raise, registers, roll, run, short, stretches, sway, wave } from './piano-tools.js';
import { clean } from './piano-clean.js';
import { DEPTH, MORE, breaths, breathe, ending } from './piano-figures.js';

/** At least two notes for a broken chord: where the band between bass and melody holds only one, the left hand looks further down and closer to the melody. */
function several(x, c, [v, tones]) {
  if (tones.length > 2) return [v, tones];
  const low = midi(x.low), wide = grip(x, { from: low + (low < DEEP ? 7 : 3), to: Math.min(x.top - 1, CEILING), size: 3, reach: 14, near: null, centre: Math.max(55, x.top - 9) });
  const [hand, set] = wide.length > tones.length ? ['T', wide] : [v, tones];
  if (set.length !== 2 || c.count(x) < 5) return [hand, set];
  // two notes that take turns for long are a trill: one of them joins an octave higher or lower
  const m = set.map(midi), from = hand === 'A' ? Math.max(x.peak - c.reach, low + 3) : low + (low < DEEP ? 7 : 3), more = x.over.flatMap((pc) => places(pc, from, hand === 'A' ? x.top - GAP : Math.min(x.top - 1, CEILING))).filter((p) => { const all = [...m, midi(p)].sort((a, b) => a - b); return all[2] - all[0] <= 14 && all[1] - all[0] > 2 && all[2] - all[1] > 2; });
  const third = more.length ? more.reduce((a, b) => (Math.abs(midi(b) - m[0]) < Math.abs(midi(a) - m[0]) ? b : a)) : null;
  return [hand, third ? [...set, third].sort((a, b) => midi(a) - midi(b)) : set];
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
    const [v, tones] = several(x, c, between(x, c, { from: Math.max(52, x.peak - c.reach, midi(x.low) + 3), to: x.top - GAP, reach: 12, centre: x.top - 8 }, { reach: 12 }));
    c.put('B', 0, n, [x.low]);
    if (!tones.length) return;
    if (tones.length < 2 && !x.last) return c.put(v, n > 2 ? 1 : 0, n - (n > 2 ? 1 : 0), tones); // one note is no figure: it is held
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
    if (c.romantic && chord.length < 2 && n > 2) chord = several(x, c, ['T', chord])[1].filter((p) => midi(p) < x.top);
    if (!chord.length) return c.put('B', 0, n, [x.low]);
    if (c.romantic && chord.length < 2 && n > 2 && !x.last) { c.put('B', 0, 1, [x.low]); return c.put('B', 1, n - 1, chord); }
    c.near = chord.map(midi);
    if (x.last) { c.put('B', 0, 1, [x.low]); return c.put('B', 1, n - 1, chord); }
    const part = n >= 2 * size ? size : c.compound && n >= 6 ? 3 : 0, other = c.romantic && (part || x.held) ? sway(x, chord, { from: Math.max(midi(x.low) + 3, DEEP), to: Math.min(to + 3, x.top - 1), reach: Math.min(12, c.reach), way: c.turn++ % 2 ? -1 : 1 }) : []; // in the second half of a harmony one voice has moved
    const still = c.romantic && !other.length && (part || (x.held && n > 3)); // nothing to move to: every second group is held instead
    for (let k = 0; k < n; k++) {
      if (still && (!part || Math.floor(k / part) % 2) && (k - 1) % (part || n) === 0) { const len = Math.min((part || n) - 1, n - k); c.put('B', k, len, chord); k += len - 1; continue; }
      const end1 = c.romantic && n - k === 2 && k % size > 0 && (c.bar(x) % 4 === 1 || c.stir(x, k, 2) > 2); // no bar is like the three before it: the last chord is held, or where the tune runs
      c.put('B', k, end1 ? 2 : 1, k % size ? other.length && (!part || Math.floor(k / part) % 2) ? other : chord : [x.low]); if (end1) break;
    }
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
    const write = (k, len, list) => { // outside the dances the chord is broken where the melody strikes with it: else every beat is a block
      if (!c.songlike || f.toll || f.hold || c.compound || len !== 2 || list.length < 2 || !c.stir(x, k, 1) || (c.speed > 1.7 && (from + k) % cycle !== cycle - 2)) return c.put('B', k, len, list);
      c.put('B', k, 1, list.slice(0, 1)); return c.put('B', k + 1, 1, list.slice(1));
    };
    const upper = chord.length ? chord : [x.over === x.pcs && midi(x.low) < DEEP && midi(octave) < x.top ? octave : x.low];
    if (x.last) { const first = c.compound ? 3 : cycle === 2 * beat ? cycle : beat; if (n <= first) return c.put('B', 0, n, full(x, c)); c.put('B', 0, first, f.toll ? strike(0) : [x.low]); return c.put('B', first, n - first, upper); }
    const told = !lacking(x, []); // bass and melody say it all
    const even = f.hold || f.id === 'mazurka_low' && Math.floor(toNumber(div(x.start, c.metre.bar))) % 2 === 1;
    for (let k = 0; k < n;) {
      const place = (from + k) % cycle, len = Math.min(n - k, even && place === beat ? 2 * beat : beat - (place % beat)); // in every other bar of a mazurka the chord on the second beat is held; with `hold` in every bar
      if (!place || (!k && x.closing && x.first)) write(k, len, len === n && (place || !told) ? full(x, c, place ? 2 : 1) : strike(k));
      else {
        const high = c.compound && place === 2 && chord.length ? hand({ from: midi(chord[0]) + 1, near: null, centre: Math.min(to - 4, 62), size: 2 }) : null;
        write(k, len, high?.length === 2 ? high : upper);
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
    for (let k = 0; k < n; k++) { // the rocking has a second step, long after short, and it is lighter where the tune runs
      const i = k % turn.length, lilt = c.romantic && n - k > 1 && (c.triple ? i === 1 || i === 4 : i === 1) && (c.bar(x) % 4 === (i > 3 ? 1 : 2) || c.stir(x, k, 2) > 2);
      c.put('B', k, lilt ? 2 : 1, lilt ? high : turn[i]); if (lilt) k++;
    }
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
  ...MORE,
};

const HIGHEST = 93; // A6: higher up a doubled melody only tinkles
/** The melody with an octave above it, or below it if it lies high already; or with thirds and sixths below. Tied notes keep their partner. */
function doubled(ex, kind, from, to, parts = null) {
  const S = ex.notes.S, sung = S.filter((n) => n.pitch), inside = (n) => n.pitch && n.role !== 'solo' && cmp(n.start, from) >= 0 && cmp(n.start, to) < 0;
  const romantic = ex.settings?.language === 'romantic', turns = romantic && parts ? [...new Map([...parts.flat(), ...(ex.form?.phrases ?? []).map((p) => p.start)].map((t) => [String(t), t])).values()].sort(cmp) : [[0, 1]];
  const ups = turns.map((a, i) => { // phrase by phrase: an octave above, if that is too high below, and where the accompaniment would lose its room not at all
    const m = sung.filter((n) => cmp(n.start, a) >= 0 && (!turns[i + 1] || cmp(n.start, turns[i + 1]) < 0)).map((n) => midi(n.pitch));
    return Math.max(...m) <= (romantic ? HIGHEST - 12 : 86) ? 1 : !romantic || !parts || Math.min(...m) - 12 >= 62 ? -1 : 0;
  }), upAt = (t) => ups[Math.max(0, turns.findLastIndex((a) => cmp(a, t) <= 0))];
  if (kind === 'below') { // a note that is held stays where it was struck
    let low = false;
    return S.map((n) => { low = n.tieStop ? low : Boolean(inside(n)); return low && n.pitch ? { ...n, pitch: raise(clone(n.pitch), -1) } : n; });
  }
  if (kind === 'octave') return partnered(S.map((n) => (inside(n) && upAt(n.start) ? { ...n, with: [raise(clone(n.pitch), upAt(n.start))] } : n)));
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
const FULL = ['inner', 'sweep', 'after', 'late', 'note', 'rise', 'free', 'below'], grown = (f) => (f.figure === 'chords' ? f : { ...(FULL.includes(f.figure) ? WAVE : f), double: 'octave' }); // a loud return: the melody in octaves, over something else if the right hand is full
/** Which texture stands where: [start, texture] in order. The first part and its returns share one, every other letter has its own; a loud return is in octaves.
 *  A romantic piece asks scenes.js for its way of playing; without one the kind of piece decides. */
function scenes(ex) {
  const own = ex.settings?.language === 'romantic' ? playOf(ex.settings) : null, known = (id) => { const f = FIGURATION_BY_ID[id]; return f?.group === 'romantic' && f.figure !== 'scenes' ? f : null; };
  const [first, ...others] = own && known(own.first) ? [known(own.first), ...(own.others ?? []).map(known).filter(Boolean)] : SCENES[ex.settings?.genre] ?? [WAVE, SOFT, AFTER];
  if (own && first.figure === 'dance' && !first.toll) others.forEach((f, i) => { if (f.id === 'duet') others[i] = sixths(first); }); // a dance goes on under two voices
  const parts = ex.form?.sections ?? [], bar = METRES[ex.metre].bar, third = (k) => mul(bar, frac(Math.round((ex.bars * k) / 3)));
  if (parts.length < 2) {
    if (!own) return [[[0, 1], first], [third(1), others[0]], [third(2), grown(first)]];
    const half = mul(bar, frac(ex.bars >> 1)), turn = ex.form?.phrases?.find((p) => cmp(p.start, half) >= 0)?.start ?? half;
    return rested(ex, own, known, [[[0, 1], first], ...(others.length && ex.bars >= 16 && cmp(turn, ex.length) < 0 ? [[turn, others[0]]] : [])]);
  }
  const letters = [...new Set(parts.map((s) => s.letter[0]))], loud = loudReturn(ex), out = [];
  for (const s of parts) {
    const k = letters.indexOf(s.letter[0]), mine = k && others.length ? others[(k - 1) % others.length] : first;
    if (loud && eq(loud.start, s.start)) { out.push([s.start, grown(first)]); if (cmp(loud.end, s.end) < 0) out.push([loud.end, mine]); } else out.push([s.start, mine]);
  }
  return own ? rested(ex, own, known, out) : out;
}
/** The coda, or the last four bars, in a texture of its own if the way of playing has one. */
function rested(ex, own, known, parts) {
  const f = known(own.last), bar = METRES[ex.metre].bar, from = ex.blocks?.find((b) => b.role === 'coda')?.start ?? mul(bar, frac(ex.bars - 4));
  return f && ex.bars >= 8 && from[0] > 0 ? [...parts.filter(([t]) => cmp(t, from) < 0), [from, f]] : parts;
}

/** @param {object} ex @param {object} f an entry of FIGURATIONS in the group `romantic` @param {object} c the choice @param {number[]} until @returns {{notes: object, voices: object[], balance: object, pedal: boolean | {start: number[], end: number[]}[]}} */
export function piano(ex, f, c, until) {
  if (f.figure === 'scenes') return drama(ex, f, c, until);
  const { metre } = ex, M = METRES[metre], compound = compoundOf(metre), speed = speedOf(ex), romantic = ex.settings?.language === 'romantic', S = f.figure === 'below' ? doubled(ex, 'below', [0, 1], until) : f.double ? doubled(ex, f.double, [0, 1], until, c.spans) : ex.notes.S, out = { S, A: [], T: [], B: [] }, list = stretches(ex, until, S);
  registers(list, { ...(DEPTH[f.figure] ?? (f.figure === 'repeated' ? { centre: 43, shifts: [0, -1], to: 50 } : f.toll ? { centre: 38, shifts: [0, -1, -2], to: 45 } : f.figure === 'dance' ? { centre: 45, shifts: [0, -1], room: 18 } : { centre: ['inner', 'after'].includes(f.figure) ? 44 : 40, shifts: [0, -1] })), rest: romantic });
  hands(ex, list);
  const quick = !f.chords && (c.pace === 'fast' || (c.pace === 'auto' && speed * 4 <= (f.speed ?? 6) && !(f.figure === 'wave' && metre === '12/8'))), usual = quick ? 0.25 : 0.5;
  const last = list.findLast((x) => x.h && x.last), slow = last && sub(last.start, mod(last.start, M.bar)), end1 = slow && sub(slow, M.bar);
  const state = { compound, metre: { ...M, name: metre }, triple: compound || M.beats % 3 === 0, reach: HAND_SPANS[ex.settings.texture?.handSpan] ?? HAND_SPANS.ninth, near: null, bars: 0, deep: null, S, list, speed, romantic, turn: 0, answers: 0, hymn: f.figure === 'chords' && playOf(ex.settings)?.first === 'full_chords', begin: c.begin ?? 0, below: f.figure === 'below', songlike: romantic && Boolean(ex.settings.idea) && !['waltz', 'mazurka'].includes(ex.settings.genre), dance: f.figure === 'dance', march: ex.settings?.genre === 'funeral_march', has: (v) => ex.voices.some((x) => x.id === v), bar: (x) => Math.floor(toNumber(div(x.start, M.bar))), opens: (x) => x.start[0] === 0 || Boolean(ex.form?.phrases?.some((p) => eq(p.start, x.start))) };
  const draws = rng(ex.settings?.seed ?? 0, 'rest'), pauses = romantic && !c.model ? breaths(ex) : new Map(); state.draw = { ending: Math.floor(draws.next() * 6) };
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
      state.put = (v, k, len, pitches, more) => { if (len > 0) parts[v].push({ start: add(at0, mul(unit, frac(Math.round(k * 2), 2))), dur: mul(unit, frac(Math.round(len * 2), 2)), list: pitches, ...more }); };
      state.stir = (y, k, len) => { const a = add(at0, mul(unit, frac(k))), b = add(a, mul(unit, frac(len))); return S.filter((n) => n.pitch && cmp(n.start, a) >= 0 && cmp(n.start, b) < 0).length; };
      state.slow = romantic && end1 && cmp(at0, end1) >= 0; state.bare = romantic && bareTune(ex.settings);
      const play = () => FIGURES[f.figure](x, state, f), pause = pauses.get(state.bar(x)), closing = romantic && !c.model && slow && cmp(at0, slow) >= 0, calm = romantic && !c.model && usual === 0.5 && end1 && cmp(at0, end1) >= 0 && !['dance', 'chords', 'free'].includes(f.figure);
      if (romantic && x.last) ending(x, state);
      else if (pause || closing) breathe(play, x, state, closing || (pause === 'strike' && state.dance) ? 'hold' : pause);
      else if (calm) breathe(play, x, state, 'hold', Math.max(2, Math.ceil(state.count(x) * 0.6)));
      else play();
    }
    if (romantic) clean(parts, x, { reach: state.reach, drone: ['note', 'below', 'chords'].includes(f.figure), unit: quarterOf(unit), below: state.below && !x.last, lower: lowerOf(f), S });
    if (parts.B.length) state.deep = Math.min(...parts.B.flatMap((p) => p.list.map(midi)));
    // what the right hand cannot reach below the melody goes to the left one
    if (!state.below) parts.A = parts.A.flatMap((p) => {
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
        out[v].push({ start: p.start, dur: p.dur, pitch: low, harmony: x.h.id, role: p.role ?? 'chord', join: Boolean(p.join), ...(more.length ? { with: more } : {}) }); t = add(p.start, p.dur);
      }
      if (cmp(t, stop) < 0) out[v].push(rest(t, stop, x.h));
    }
  }
  const lower = lowerOf(f);
  const voices = ['S', 'A', 'T', 'B'].map((id) => ({ id, staff: id === 'B' || (id === 'T' && lower) ? 2 : 1 })), notes = Object.fromEntries(['A', 'T', 'B'].map((v) => [v, untied(writeVoice(v, joined(out[v]), metre))]));
  return { voices, lower, notes: { ...notes, S }, below: f.figure === 'below' ? [{ start: [0, 1], end: last && romantic && S.some((n) => eq(n.start, last.start)) ? last.start : until }] : [] /* the last chord over its deep octave is for the right hand, melody and all */, pedal: !['repeated', 'creep', 'free'].includes(f.figure) && (cmp(until, ex.length) < 0 ? [{ start: [0, 1], end: until }] : true), balance: { S: 1.2, A: 0.6, T: 0.6, B: 0.72 } };
}
const lowerOf = (f) => ['inner', 'after', 'sweep', 'note', 'late', 'rise', 'free'].includes(f.figure), quarterOf = (unit) => (cmp(unit, HALF) > 0 ? HALF : unit);
const rest = (a, b, h) => ({ start: a, dur: sub(b, a), pitch: null, harmony: h?.id ?? null, role: 'rest', join: false });
/** Rests that follow each other become one, inside a harmony or not; bar lines are cut when the voice is written. */
function joined(list) {
  const out = [];
  for (const x of list) { const p = out.at(-1); if (p && !p.pitch && !x.pitch) p.dur = add(p.dur, x.dur); else out.push({ ...x }); }
  return out;
}
/** Several textures in one piece. Every one is laid out for the whole piece, then the parts are put together: an accompaniment that reaches over the joint is cut there, a note of the melody stays as it was struck. */
function drama(ex, f, c, until) {
  const parts = scenes(ex), kinds = new Map(parts.map(([, k]) => [k, null])), to = (i) => parts[i + 1]?.[0] ?? ex.length;
  for (const k of kinds.keys()) { const t = parts.find(([, y]) => y === k)[0]; kinds.set(k, piano(ex, { id: 'scene', group: f.group, ...k }, { ...c, begin: Math.floor(toNumber(div(t, METRES[ex.metre].bar))), spans: parts.flatMap(([a, y], i) => (y === k ? [[a, to(i)]] : [])) }, until)); }
  const notes = {}, all = [...kinds.values()], lower = all.some((k) => k.lower), heads = [];
  ex.notes.S.forEach((n, i) => heads.push(n.tieStop && i ? heads[i - 1] : n.start));
  const names = (v, l) => l.map((n, i) => ({ ...n, id: `${v}${i + 1}` }));
  notes.S = partnered(names('S', ex.notes.S.map((n, i) => { const k = parts.findLastIndex(([a]) => cmp(a, heads[i]) <= 0); return kinds.get(parts[k][1]).notes.S[i]; })));
  for (const v of ['A', 'T', 'B']) notes[v] = untied(names(v, parts.flatMap(([a, k], i) => cutout(v, kinds.get(k).notes[v], a, to(i), ex.metre))));
  const gather = (of) => { // only under the parts that want it; neighbours share one stretch
    const out = [];
    parts.forEach(([a, k], i) => {
      const own = of(kinds.get(k)), b = earlier(earlier(to(i), until), own?.[0]?.end ?? until), p = out.at(-1);
      if (!own || cmp(a, b) >= 0) return;
      if (p && eq(p.end, a)) p.end = b; else out.push({ start: a, end: b });
    });
    return out;
  };
  return { ...all[0], voices: all[0].voices.map((v) => (v.id === 'T' && lower ? { ...v, staff: 2 } : v)), lower, notes, pedal: gather((k) => k.pedal), below: gather((k) => k.below.length && k.below) };
}
/** The notes of a voice between two moments; what crosses the edge is cut. */
const cutout = (v, list, a, b, metre) => list.filter((n) => cmp(n.start, b) < 0 && cmp(end(n), a) > 0).flatMap((n) => (cmp(n.start, a) >= 0 && cmp(end(n), b) <= 0 ? [n] : writeVoice(v, copy([n], a, b), metre)));
