// The singing top line of the romantic language: a rhythmic motif for each kind of phrase, and pitches found for it as the cheapest path
// through the chords. Used by the engine and by the realiser. Rules, figures and weights: SPEC-ROMANTIC-MELODY.md.
//
// A frame is the note that the hand position (or a fixed guide) gives the top voice in one harmony. It stands at the beginning of its
// harmony, or right after an appoggiatura that leans on it; the line may move away from it only afterwards.
import { HAND_SPANS, METRES, rangesFor } from './constants.js';
import { ownPlays, playOf } from '../figuration/scenes.js';
import { rng } from './random.js';
import { ornament } from './ornaments.js';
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
// Dances and marches have a rhythm of their own, whatever the tempo: the mazurka is dotted on one beat and leans on another, the march strides.
const GENRE = { // `second`: the third bar of a phrase; `other`: the last but one of a phrase that ends differently
  waltz: { 3: { open: ['8* 4+5', '4* 8+5', '6* 2+1 4+4', '4* 4+3 4+3', '8* 2+2 2+2', '4*a 4-1 4+5'], second: ['12*', '4* 4+4 4-1', '2* 2+2 2+2 2+2 4-1', '4* 8+6', '12*'], answer: ['12*', '8* 4-1', '4* 4-1 4-1', '8*a 4-1', '6* 2-1 4-1'], other: ['4* 2+2 2+2 2-1 2-1', '4* 4+5 4-1', '2* 2-1 2+4 2-1 4-1'] } },
  mazurka: { 3: { open: ['3* 1+1 8+3', '3*a 1-1 8+2', '3* 1+1 4+2 4-1', '4* 3+2 1+1 4+2', '3* 1-1 4+4 4-1', '3* 1+1 6+3 2-1'], second: ['4* 8+2', '12*', '4* 4+1 4-1', '4* 6+2 2-1', '8* 4-1'], other: ['2* 2+1 4+2 4-1', '4* 3+1 1+1 4-1', '3* 1-1 3+2 1-1 4-1'], answer: ['3* 1-1 8-1', '3*a 1-1 4-1 4-1', '3* 1+1 4-1 4-1', '4*a 8-1', '3* 1-1 6+1 2-1'] } },
  funeral_march: { 4: { open: ['4* 3+0 1+0 8+1', '4* 3+1 1+1 4+1 4-1', '8* 3+1 1+1 4+1', '6* 2+1 8+2', '4* 3+0 1+1 6+2 2-1'], answer: ['4*a 3-1 1-1 8-1', '6* 2-1 8-1', '8*a 4-1 4-1', '4* 3-1 1-1 4-1 4-1', '8* 3-1 1-1 4-1'] } },
};
// What the way of playing asks of the tune (`tune` in src/figuration/scenes.js): rhythms of its own by beats in the bar (6 = half a bar of 12/8), or so many notes in such a bar (`per`).
// `sings`: long held notes as in a song; `late`: every phrase of the first part begins after the beat; `motif`: one rhythm of two bars for the whole piece, from the first beat on; `bare`: no turns and neighbour notes [D].
const PAIRS = { 4: { open: ['4*a 4-1 4*a 4-1', '6*a 2-1 6*a 2-1', '8*a 4-1 4r', '4*a 4-1 4r 4+2'], answer: ['8*a 4-1 4r', '4*a 4-1 8r', '6*a 2-1 8-1', '4*a 4-1 4*a 4-1'] },
  3: { open: ['4*a 4-1 4+3', '8*a 4-1', '6*a 2-1 4+2', '4*a 4-1 4r'], answer: ['8*a 4-1', '4*a 4-1 4r', '6*a 2-1 4r'] }, 6: { open: ['4*a 2-1 6+2', '4*a 2-1 4*a 2-1', '6*a 6-1', '6*a 4-1 2r'], answer: ['6*a 4-1 2r', '4*a 2-1 6r', '6*a 6-1'] } };
const TUNES = {
  plain: { per: { 4: 3.4, 3: 2.8, 6: 2.6 } }, song: { per: { 4: 4.4, 3: 3.4, 6: 3.4 }, sings: true }, legs: { per: { 4: 3.6, 3: 3.4, 6: 3 }, motif: true, bare: true, cells: { // one motif of two bars, pointed in its first bar, that every leg of the sequence takes up
    4: { open: ['3* 1+1 4+1 6+2 2-1', '3* 1+1 4+2 8-1', '4* 3+1 1+1 8+2', '3* 1-1 4+3 4+1 4-1', '6* 2+1 4+2 4-1'], answer: ['8* 4-1 4-1', '4* 4-1 8+1', '8*a 8-1', '4*a 4-1 8-1'] },
    3: { open: ['3* 1+1 4+1 4+2', '3* 1+1 8+2', '3* 1-1 4+3 4-1', '4* 3+1 1+1 4+1'], answer: ['8* 4-1', '4* 8+1', '8*a 4-1', '12*'] }, 6: { open: ['6* 4+2 2-1', '10* 2+1'], answer: ['6*a 6-1', '12*'] } } }, late: { per: { 4: 4.2, 3: 3.4, 6: 3.2 }, sings: true, late: true },
  sighs: { cells: PAIRS, bare: true }, late_sighs: { cells: PAIRS, late: true, bare: true },
  still: { bare: true, cells: { 4: { open: ['12* 4+1', '12* 4-1', '16*', '8* 8+1', '12* 2+1 2-1'], answer: ['12* 4-1', '16*', '8*a 8-1'] }, 3: { open: ['8* 4+1', '12*', '8* 4-1', '8* 2+1 2-1'], answer: ['12*', '8* 4-1', '8*a 4-1'] }, 6: { open: ['10* 2+1', '12*', '6* 6-1', '12*'], answer: ['12*', '6*a 6-1', '10* 2-1'] } } },
  march: { bare: true, cells: { 4: { open: ['4* 3+0 1+0 8+0', '4* 4+1 3+0 1-1 4+1', '4* 4+0 3+1 1+0 4+0', '4* 3+0 1+0 4+2 4-1'], answer: ['4* 4-1 3-1 1+0 4-1', '8*a 8-1', '4* 3-1 1-1 8-1', '8* 3-1 1-1 4-1'] } } },
  hymn: { bare: true, cells: { 4: { open: ['4* 4+1 3-1 1+1 4+0', '4* 4+1 4+1 4-1', '4* 4-1 3+1 1+1 4-1', '4* 4+2 4-1 4-1'], answer: ['4* 4-1 3+1 1-1 4-1', '4* 4-1 4-1 4+0', '4* 4+1 4-1 4+0'] } } },
  dotted: { bare: true, cells: { 3: { open: ['3* 1+1 8+1', '6* 6+1', '6* 2+1 4+2'], answer: ['12*', '8* 4r', '8*a 4-1'] } } },
  slow_waltz: { cells: { 3: { open: ['6* 2+1 2+1 2-1', '6* 2-1 2+2 2-1', '4* 2+1 2+1 4+2', '6*a 2-1 4+3', '4* 4+4 2-1 2-1'], second: ['4* 4+4 4-1', '2* 2+2 2+2 2+2 4-1', '8* 2+1 2-1', '6* 2+1 4+4'], answer: ['8*a 4-1', '6* 2-1 4-1', '4* 2-1 2-1 4-1', '12*'], other: ['4* 2+2 2+2 2-1 2-1', '4* 4+5 4-1'] } } },
  running: { cells: { 3: { open: ['2* 2+1 2+1 2+1 2-1 2-1', '2* 2-1 2-1 2-1 2+1 2+1', '4* 2+1 2-1 2-1 2-1', '2* 2+2 2+2 2+2 2-1 2-1'], answer: ['4* 2-1 2-1 2-1 2-1', '8*a 4-1', '2* 2-1 2-1 2-1 4+1'] } } },
};
/** The wishes for the tune of a piece that was drawn from a combination or a kind of piece; nothing for any other. */
const tuneOf = (settings) => (ownPlays(settings) ? TUNES[playOf(settings)?.tune] ?? {} : {});
/** No closes and ornaments in short notes for this tune. */
export const bareTune = (settings) => Boolean(settings && tuneOf(settings).bare);
const UPBEAT_SHARE = 0.95; // of the pieces from a combination or a kind of piece try to begin with an upbeat (a drill of single blocks begins on the beat); not every first harmony has room for it, or can do without the note of the tune
// Variations over a ground: notes in one bar of 6/8 (a bar of the frame has a third more), from plain to flowing, the last one calm again.
const GROW = [3, 5, 8, 11];
const SPLIT = { 4: [[4], [3, 1], [2, 1, 1], [1, 1, 1, 1]], 6: [[6], [4, 2], [2, 2, 2], [2, 2, 1, 1], [2, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1]] };
/** A cell with about `count` attacks, in waves of steps. */
function flowing(kind, count, random) {
  const beats = kind === 6 ? 2 : kind, size = kind === 6 ? 6 : 4, dir = random.next() < 0.5 ? 1 : -1;
  let left = Math.max(beats, Math.min(beats * size, Math.round(count)));
  return Array.from({ length: beats }, (_, b) => {
    const n = Math.max(1, Math.min(size, b % 2 ? Math.floor(left / (beats - b)) : Math.ceil(left / (beats - b)))), cut = SPLIT[size][n - 1], way = b % 2 ? -dir : dir;
    left -= n;
    return cut.map((len, i) => `${len}${i || (b && n > 2) ? (way > 0 ? '+1' : '-1') : b ? '+2' : '*'}`).join(' ');
  }).join(' ');
}
// Pieces that sing: at least every second bar holds a note, and no bar has more than one group of sixteenths.
const SINGING = new Set(['nocturne', 'song', 'romance']);
const parse = (text) => text.split(' ').map((w) => { const m = /^(\d+)(\*|r|[+-]\d)(a)?$/.exec(w); return { len: +m[1], want: /\d/.test(m[2]) ? +m[2] : null, rest: m[2] === 'r', lean: Boolean(m[3]) }; });

/** A motif that suits the tempo: near the wanted number of notes in a second, no note shorter than the hand can sing. */
function choose(list, { second, target, shortest, strict }, random, not = []) {
  const all = list.map((text) => ({ text, cell: parse(text) })), fits = all.filter(({ cell }) => cell.every((x) => x.len * second >= shortest));
  const pool = (fits.length ? fits : [all.toSorted((a, b) => a.cell.length - b.cell.length)[0]]).map((x) => {
    const rate = x.cell.filter((n) => !n.rest).length / (x.cell.reduce((a, n) => a + n.len, 0) * second);
    return { ...x, weight: Math.exp(-strict * Math.abs(rate - target)) * (not.includes(x.text) ? 0.05 : 1) };
  });
  return random.weighted(pool);
}

/** The phrases as the line needs them: those of the form ({id, phrases: [{from, bars, motif, like}]}, in bars of the frame), or four bars each where no form
 *  names them. `richer`: a varied return; `variation`: over a ground; `later`: the third time and after, in a dance the second, whose close may differ; `middle` (dances): not of the first part, so it lies lower. What is heard six times is varied the fourth and the sixth time. */
export function phrasesOf(bars, form = null, settings = null) {
  const before = (p, i) => form.phrases.slice(0, i).filter((q) => q.motif === p.motif).length;
  const dance = ['waltz', 'mazurka'].includes(settings?.genre);
  if (form) return form.phrases.map((p, i) => ({ from: p.from, bars: p.bars, motif: p.motif, richer: form.id !== 'ground' && p.like !== null && (settings.form?.returns === 'varied' || before(p, i) > 2 && before(p, i) % 2 === 1 && before(p, form.phrases.length) > 5),
    later: before(p, i) > (dance ? 0 : 1), turns: Boolean(settings?.idea) && before(p, i) % 2 === 1 && p.bars > 1 && form.id !== 'ground', coda: p.close === 'coda', ...(dance ? { middle: p.motif[0] !== form.phrases[0].motif[0] && p.close !== 'coda' } : {}), known: form.id !== 'ground' && before(p, i) > 0, ...(form.id === 'ground' ? { variation: i } : {}) }));
  const out = [];
  for (let at = 0, k = 0; at < bars; k++) { const n = bars - at < 7 && bars - at > 4 ? bars - at : Math.min(4, bars - at); out.push({ from: at, bars: n, motif: 'aaba'[k % 4], section: k % 4 === 2 ? 1 : 0 }); at += n; }
  return out;
}

/** A piece from a combination has a tune, however easy it is, unless a plain top voice is wished for. */
export const alwaysSings = (settings) => Boolean(settings.idea && ownPlays(settings)) && settings.upperDiminution !== 'none';

/** How much the line may move: 0 plain, 1 simple, 2 rich. */
export function richness(settings, level) {
  if (level === 'none') return alwaysSings(settings) ? 1 : 0;
  return level === 'florid' || (settings.upperDiminution === 'style' && settings.difficulty >= 4) ? 2 : 1;
}

/** Attacks of the line: a sorted list of {tick, want, lean, rest, soft}. */
function rhythm({ frames, phrases, settings, second, rich, random, total }) {
  const spb = METRES[settings.metre].frame === 'd' ? 4 : 3, compound = METRES[settings.metre].slot[1] === 2, bar = spb * SLOT, unit = compound ? 2 : 3, kind = compound ? 6 : spb;
  const wish = phrases.some((p) => p.variation !== undefined) ? {} : tuneOf(settings), per = wish.per?.[kind], full = kind === 6 ? 12 : 4 * kind;
  const tempo = (more) => ({ second, target: per ? (per * (rich > 1 ? 1.4 : 1)) / (full * second) + more / 2 : (rich > 1 ? 4.5 : 2) + more, shortest: rich > 1 ? 0.12 : 0.17, strict: rich > 1 || per ? 4 : 1.3 }), motifs = new Map(), on = new Map();
  const cells = (list, more, not) => { const n = compound ? 2 : 1, out = []; for (let i = 0; i < n; i++) out.push(choose(list[kind], tempo(more), random, [...not, ...out.map((x) => x.text)])); return out; };
  const own = wish.cells?.[kind] ?? (wish.per ? null : GENRE[settings.genre]?.[kind]), runs = own ? own.answer : RUN[kind], last = Math.max(0, ...phrases.map((p) => p.variation ?? 0));
  const lengths = (text) => text.replace(/[^\d ]\S*/g, '');
  const ownCell = (list, not) => { const text = random.weighted(list.map((x) => ({ x, weight: not.some((y) => lengths(y) === lengths(x)) ? 0.05 : 1 }))).x; return { text, cell: parse(text) }; }, ownCells = (list, not) => { const out = []; for (let i = 0; i < (compound ? 2 : 1); i++) out.push(ownCell(list, [...not, ...out.map((x) => x.text)])); return out; };
  const motifOf = (id, more, variation = null) => {
    if (!motifs.has(id) && variation !== null) {
      const stage = variation === last ? 1 : (variation / Math.max(1, last - 1)) * (GROW.length - 1), low = Math.floor(stage), count = (GROW[low] + (stage - low) * ((GROW[low + 1] ?? GROW[low]) - GROW[low])) * (kind === 6 ? 1 : kind / 3);
      const text = flowing(kind, count, random), a = Array.from({ length: compound ? 2 : 1 }, () => ({ text, cell: parse(text) })); // one figure for the whole variation, moved from chord to chord
      motifs.set(id, { a, b: a, a2: a, run: a });
    }
    if (!motifs.has(id) && own) {
      const a = ownCells(own.open, [...motifs.values()].map((m) => m.a[0].text)), b = ownCells(own.answer, [a[0].text]);
      motifs.set(id, { a, b, a2: own.second ? ownCells(own.second, [a[0].text, b[0].text]) : a, run: b, other: own.other && ownCells(own.other, [a[0].text, b[0].text]) });
    }
    if (!motifs.has(id)) {
      const heard = [...motifs.values()].flatMap((m) => [...m.a, ...m.b].map((x) => x.text)), a = cells(OPEN, more, heard), b = cells(ANSWER, more - 0.4, heard);
      motifs.set(id, { a, b, a2: compound ? [a[0], ...cells(ANSWER, more, [a[0].text]).slice(0, 1)] : a, run: cells(RUN, more + 1, heard) });
    }
    return motifs.get(id);
  };
  const put = (tick, x) => { if (tick < total) on.set(tick, { tick, soft: false, ...x }); };
  phrases.forEach((p, i) => {
    const variation = p.variation ?? 0, m = motifOf(`${p.motif}${variation}`, 0, p.variation ?? null), last = i === phrases.length - 1;
    for (let k = 0; k < p.bars; k++) {
      let list = k === p.bars - 1 ? null : p.later && m.other && k >= p.bars / 2 ? (k === p.bars - 2 ? m.other : k % 2 ? m.a : m.a2) : k % 4 === 0 ? m.a : k % 4 === 2 ? m.a2 : k === p.bars - 2 && rich > 1 && p.bars > 2 && i % 2 ? m.run : m.b;
      if (!list) { const c = choose(CLOSE[kind], tempo(-0.6), random); list = compound ? [{ cell: parse(last ? '12*' : '6* 6*') }, last ? { cell: parse('12r') } : c] : [last ? { cell: parse(`${spb * 4}*`) } : c]; }
      let t = (p.from + k) * bar;
      for (const { cell } of list) for (const x of cell) { put(t, { want: x.want, rest: x.rest, lean: x.lean, again: x.want === 0 || Boolean(wish.motif && p.variation === undefined), figure: Boolean(p.variation) }); t += x.len * unit; }
    }
  });
  phrases.forEach((p, i) => { const o = on.get(p.from * bar); if (i && o) o.want = random.pick([4, 5, 3, null]); }); // the upbeat lies below
  // before a suspension the line comes to rest in time, also where it does so only in the return
  const held = new Set(frames.flatMap((f, i) => (frames[i + 1]?.prepared ? [f, f.like] : [])));
  frames.forEach((f, i) => {
    const o = on.get(f.tick), final = i === frames.length - 1;
    if (o) o.rest = false; else on.set(f.tick, { tick: f.tick, want: null, rest: false, lean: false, soft: true });
    on.get(f.tick).frame = f;
    for (const [t, x] of on) if (t > f.tick && t < f.tick + f.ticks && (final || f.sung || (held.has(f) && (x.rest || t >= f.tick + f.ticks / 2)))) on.delete(t);
  });
  // a phrase whose last bar has several harmonies breathes after its goal
  for (const p of phrases.slice(0, -1)) {
    const from = (p.from + p.bars - 1) * bar, goal = frames.find((f) => f.tick === from), next = goal && frames[frames.indexOf(goal) + 1];
    if (!next || next.prepared || goal.sung || goal.ticks < (compound ? 1 : 2) * SLOT || [...on.values()].some((o) => o.rest && o.tick > from && o.tick < from + bar)) continue;
    const t = from + goal.ticks - 2 * unit;
    for (const x of on.keys()) if (x > t && x < from + goal.ticks) on.delete(x);
    on.set(t, { tick: t, want: null, rest: true, lean: false, soft: false });
  }
  const highest = Math.max(...frames.map((f) => midi(f.pitch)));
  // one or two wide leaps in every phrase, where a chord stands long enough for the fall after them
  for (const p of phrases) {
    if (p.variation) continue; // there the figure rules
    const room = frames.filter((f) => f.tick >= p.from * bar && f.tick < (p.from + p.bars - 1) * bar && f !== frames.at(-1) && !f.sung && !f.like && !f.echo && f.ticks >= 2 * SLOT && !frames[frames.indexOf(f) + 1]?.prepared);
    for (const chance of rich > 1 ? [1, 0.8, 0.6] : [1, 0.8]) {
      if (!room.length || random.next() > chance) continue;
      const gap = (f) => dia(frames[frames.indexOf(f) + 1].pitch) - dia(f.pitch), low = room.filter((f) => midi(f.pitch) <= highest - 5), good = low.filter((f) => gap(f) >= 4 && gap(f) <= 6 || (gap(f) >= 0 && f.ticks >= 3 * SLOT)), from = good.length ? good : low.length ? low : room, f = from[random.int(from.length)]; // from a low note there is room to leap under the high point
      room.splice(room.indexOf(f), 1);
      const inner = [...on.values()].filter((o) => o.tick > f.tick && o.tick < f.tick + f.ticks && !o.rest).sort((a, b) => a.tick - b.tick);
      let o = inner.find((x, i) => inner[i + 1] && x.tick >= f.tick + 2 * unit) ?? inner.find((x) => x.tick <= f.tick + (f.ticks * 2) / 3);
      if (!o && wish.motif) continue; // the rhythm of the motif stays
      if (!o) { o = { tick: f.tick + (f.ticks >= 3 * SLOT ? SLOT : f.ticks / 2), rest: false, lean: false, soft: false }; on.set(o.tick, o); }
      const next = inner.find((x) => x.tick > o.tick);
      o.want = 5; o.leap = true; if (next) { next.want = -1; next.lean = false; }
    }
  }
  // what comes back has the rhythm of the first time, a varied return more notes
  const closing = (f) => phrases.some((p) => (p.later || p.turns) && f.tick >= (p.from + p.bars / 2) * bar && f.tick < (p.from + p.bars) * bar);
  frames.forEach((f) => {
    const g = f.like, inside = (x) => [...on.values()].filter((o) => o.tick > x.tick && o.tick < x.tick + x.ticks);
    if (g && closing(f)) for (const o of [on.get(f.tick), ...inside(f)]) o.free = true;
    if (!g || f === frames.at(-1) || f.sung || closing(f)) return;
    const both = Math.min(f.ticks, g.ticks); // one of the two may last longer: its end is its own
    for (const o of inside(f)) if (o.tick < f.tick + both) on.delete(o.tick);
    const first = on.get(g.tick), own = on.get(f.tick); own.lean = first.lean; own.want ??= first.want; own.soft = first.soft;
    for (const o of inside(g)) if (o.tick < g.tick + both) if (!frames.some((x) => x.prepared && x.tick === f.tick + f.ticks) || (!o.rest && o.tick < g.tick + g.ticks / 2)) on.set(f.tick + o.tick - g.tick, { ...o, frame: undefined, tick: f.tick + o.tick - g.tick });
  });
  frames.forEach((f, i) => {
    if (!f.echo || closing(f) || i === frames.length - 1) return;
    for (const t of [...on.keys()]) if (t > f.tick && t < f.tick + f.ticks) on.delete(t);
    for (const o of [...on.values()]) { const t = o.tick + f.echo; if (t > f.tick && t < f.tick + f.ticks && !o.soft && !(held.has(f) && (o.rest || t >= f.tick + f.ticks / 2))) on.set(t, { ...o, frame: undefined, tick: t }); }
  });
  /** The bar before the last one is calmer than the rest: the harmonies and at most one note between them on a beat. */
  const list = () => {
    const from = total - 2 * bar, to = total - bar, quiet = frames.at(-1)?.tick === to && phrases.every((p) => p.variation === undefined) ? [...on.values()].filter((o) => o.tick > from && o.tick < to && !o.frame && !o.rest) : [];
    for (const o of quiet.filter((x) => x.tick % SLOT).concat(quiet.filter((x) => !(x.tick % SLOT)).slice(1))) on.delete(o.tick);
    const middle = from + (spb === 4 ? 2 : 1) * SLOT; // but it does not stand still
    const calm = settings.idea && frames.at(-1)?.tick === to && phrases.every((p) => p.variation === undefined) && !frames.findLast((f) => f.tick <= from)?.sung, moves = [...on.values()].filter((o) => o.tick > from && o.tick < to);
    if (calm && !moves.length) on.set(middle, { tick: middle, want: -1, rest: false, lean: false, soft: false, again: true }); else if (calm && moves.length === 1 && !moves[0].rest) moves[0].again = true;
    return [...on.values()].sort((a, b) => a.tick - b.tick);
  };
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
  begin(wish);
  if (!SINGING.has(settings.genre) && !wish.sings) return list();
  const enough = compound ? SLOT : 1.5 * SLOT;
  phrases.forEach((p) => {
    for (let k = 0; k < p.bars; k++) {
      const from = (p.from + k) * bar;
      if (p.richer ? k % 4 === 0 || k % 4 === 3 : k % 2) {
        const places = (spb === 4 ? [0, 2] : [0, 1]).flatMap((s) => {
          const t = from + s * SLOT, o = on.get(t), f = frames.findLast((x) => x.tick <= t), room = Math.min(from + bar, frames.find((x) => x.tick > t && (midi(x.pitch) !== midi(f.pitch) || x.sung))?.tick ?? total, list().find((x) => x.rest && x.tick > t)?.tick ?? total) - t; // up to the next breath
          const length = [2 * SLOT, compound ? 16 : 18, enough].find((x) => x <= room);
          return o && !o.rest && !o.leap && !f.sung && length ? [{ t, length, score: length + (s > 0 === k % 2 > 0 ? 3 : 0) - [...on.values()].filter((x) => x.leap && x.tick > t && x.tick < t + length).length * 4 }] : [];
        }).sort((a, b) => b.score - a.score);
        if (places.length) {
          const [{ t, length }] = places;
          for (const o of [...on.values()]) if (o.tick > t && o.tick < t + length) { if (o.frame) o.soft = true; else on.delete(o.tick); }
          on.get(t).hold = length;
        }
      }
      const all = list(), short = (o, i) => (all[i + 1]?.tick ?? total) - o.tick <= unit, beats = new Map();
      all.forEach((o, i) => { if (o.tick >= from && o.tick < from + bar && short(o, i)) { const b = Math.floor(o.tick / SLOT); beats.set(b, (beats.get(b) ?? 0) + 1); } });
      for (const b of [...beats].filter(([, n]) => n > 1).map(([b]) => b).slice(0, -1)) for (const o of all) if (Math.floor(o.tick / SLOT) === b && (o.tick / unit) % 2 && !o.frame) on.delete(o.tick);
    }
  });
  return list();
  /** The tune enters after the accompaniment: late in the first harmony, so that it leads into the next one as an upbeat, or, where the way of playing asks for it, after one beat. The phrases that bring the first one back begin in the same way. */
  function begin({ late = false }) {
    const starts = (late || !wish.motif && ownPlays(settings) && rng(settings.seed ?? 0, 'upbeat', settings.idea ?? settings.genre ?? '').next() < UPBEAT_SHARE ? phrases.filter((p, i) => p.variation === undefined && (!i || p.motif === phrases[0].motif && !p.richer && (late || settings.form?.returns !== 'varied'))) : []).map((p) => p.from * bar);
    const two = random.next() < 0.5; // how long the upbeat is, the same in every phrase
    for (const t of starts) {
      const f = frames.find((x) => x.tick === t), next = frames[frames.indexOf(f) + 1], step = SLOT;
      if (!f || !next || f.sung || f.needed || f.prepared || next.prepared || f.goal || f.ticks < 2 * SLOT) continue;
      const wait = late ? step : f.ticks - step * (f.ticks >= 3 * SLOT && two ? 2 : 1), o = on.get(t), stop = t + f.ticks;
      for (const x of [...on.keys()]) if (x > t && x < t + wait) on.delete(x);
      Object.assign(o, { rest: true, lean: false, soft: false, leap: false, hold: undefined, begins: true });
      const first = on.get(t + wait); if (first) Object.assign(first, { rest: false, soft: false, leap: false, want: null }); else on.set(t + wait, { tick: t + wait, want: null, rest: false, lean: false, soft: false });
      const last = Math.max(...[...on.keys()].filter((x) => x < stop)); if (!late && stop - last > SLOT / 2 && !compound) { const k = stop - 2 * unit; if (k > last) on.set(k, { tick: k, want: 1, rest: false, lean: false, soft: false }); } // the last step is short
    }
  }
}

// ---- pitches ----------------------------------------------------------------------------------------------------------------------
const perfect = (a, b) => { const s = (((a.m - b.m) % 12) + 12) % 12, d = (((a.d - b.d) % 7) + 7) % 7; return d === 0 && s === 0 ? 8 : d === 4 && s === 7 ? 5 : d === 4 && s === 6 ? 6 : 0; };
const at = (list, t) => list.findLast((n) => n.tick <= t) ?? null;
const spelled = (pc, d) => ({ step: pc.step, alter: pc.alter, octave: Math.floor(d / 7) });
const num = (p) => ({ p, m: midi(p), d: dia(p) });
const scaleOf = (key) => (key.mode === 'major' ? ['1', '2', '3', '4', '5', '6', '7'] : ['1', '2', '3', '4', '5', '6', '7', '#6', '#7']);

/** How long a note outside the chord may wait for its step in a combination: a beat; two in slow time and in waltz and mazurka, where the sixth over the chord is at home. */
const longest = (settings) => (!settings.idea || !ownPlays(settings) ? Infinity : Number(settings.tempo) <= 66 || ['waltz', 'mazurka'].includes(settings.genre) ? 2 * SLOT : SLOT);

/** Everything that may sound at one attack. type: F frame, C chord, A leaning on the frame, N scale, X chromatic. */
function candidatesFor(o, end, f, before, lower, limits) {
  const { lo, hi, span, chromatic, longest } = limits, voices = Object.entries(lower), out = [], named = (pc) => f.named?.has(pcKey(pc)) !== false, F = { ...num(f.pitch), sounds: named(f.pitch) };
  if (f.prepared && o.frame) return [{ ...F, type: 'F', cost: 0 }];
  let floor = lo, ceiling = hi, bassTop = 0;
  const alto = lower.A ?? lower.T;
  for (const [v, list] of voices) for (const n of list) if (n.p && n.tick < end && n.tick + n.ticks > o.tick) {
    if (v === 'B') bassTop = Math.max(bassTop, n.m); else { floor = Math.max(floor, n.m); ceiling = Math.min(ceiling, n.m + (o.frame ? span : PEDAL.low)); if (list === alto) ceiling = Math.min(ceiling, n.m + (o.frame ? 12 : PEDAL.next)); }
  }
  floor = Math.max(floor, bassTop + 1);
  const add = (p, type, cost = 0, more = {}) => { const x = num(p); if (Math.abs(p.alter) < 2 && x.m >= floor && x.m <= ceiling && !out.some((y) => y.m === x.m)) out.push({ ...x, type, cost: cost + (x.m === floor && floor > bassTop + 1 ? 2.5 : 0), ...more }); };
  const chord = f.chord, steps = new Map(chord.map((c) => [c.pc.step, c.pc])), foreign = (pc) => steps.has(pc.step) && steps.get(pc.step).alter !== pc.alter;
  const both = before && (before.key.mode !== f.key.mode || pcKey(before.key.tonic) !== pcKey(f.key.tonic)) ? new Set(scaleOf(before.key).map((d) => pcKey(degreePc(before.key, d)))) : null; // on a pivot chord only what both keys know
  const scale = scaleOf(f.key).map((d) => ({ d, pc: degreePc(f.key, d) })).filter(({ pc }) => !foreign(pc) && (!both || both.has(pcKey(pc))));
  out.push({ ...F, type: 'F', cost: 0 });
  if (o.frame) {
    const leans = !f.bare && end < f.tick + f.ticks && end - o.tick <= Math.min(longest, 2 * SLOT) && end - o.tick <= (f.ticks * 2) / 3;
    if (o.lean !== false && leans) for (const { d, pc } of scale) for (const k of [1, -1]) {
      if (steps.has(pc.step) || ((F.d + k) % 7) !== (dia({ ...pc, octave: 7 }) % 7)) continue;
      const p = spelled(pc, F.d + k), gap = midi(p) - F.m;
      if (Math.sign(gap) === k && Math.abs(gap) <= 2 && !(f.key.mode === 'minor' && ((k > 0 && d[0] === '#') || (k < 0 && /^[67]$/.test(d))))) add(p, 'A', k > 0 ? 0 : 0.3);
    }
    if (o.lean && chromatic && leans && end - o.tick <= SLOT) { const below = spelled({ ...num(f.pitch).p, step: 'CDEFGAB'[(F.d - 1) % 7], alter: 0 }, F.d - 1); below.alter = F.m - 1 - midi(below); if (!steps.has(below.step)) add(below, 'A', 0.4); }
    return out;
  }
  for (const c of chord) for (let k = 4; k <= 6; k++) add({ ...c.pc, octave: k }, 'C', c.tense && c.doubled ? 5 : c.tense ? 0.7 : 0, { tense: c.tense, sounds: named(c.pc) && (c.doubled || pcKey(c.pc) === pcKey(f.pitch)) });
  if (end - o.tick <= longest) for (const { d, pc } of scale) if (!steps.has(pc.step)) for (let k = 4; k <= 6; k++) add({ ...pc, octave: k }, 'N', 0, { up: d[0] === '#', six: d === '#6', down: f.key.mode === 'minor' && /^[67]$/.test(d) });
  if (chromatic && end - o.tick <= longest) for (const c of out.filter((x) => x.sounds)) for (const k of [-1, 1]) { // a semitone beside a chord note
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
  if (o.slips && (n || s !== 1)) return NO;
  if (b.m === a.m && !n) { // held or repeated
    if (o.tied) return 0;
    if (o.soft) return b.type === 'A' ? -1 : 0;
    cost = o.frame ? 1.5 : 1.7;
  } else {
    if (o.tied || (n > 1 && ((b.shut && a.type !== 'F') || (o.closes && b.type === 'F')))) return NO;
    if ((n === 1 && s > 2) || (n === 0 && a.type !== 'X' && b.type !== 'X') || (n === 2 && (s < 3 || s > 4)) || (n === 3 && s === 6) || (n === 4 && s === 8) || (n === 5 && (s < 8 || s > 9)) || (n === 6 && (s !== 10 || dd < 0)) || n > 7 || (n === 7 && s !== 12)) { if (!frames) return NO; cost += 4; }
    cost += [0.4, 0.3, 0.45, 0.6, 0.8, 0.9, 1.5, 1][Math.min(7, n)] + (dd < 0 && n > 3 ? 0.9 : 0) + (o.soft ? 0.5 : 0);
    for (const v of o.moves) { // against the voices that move at the same time
      const q = perfect(b, v.now), ms = b.m - a.m, mv = v.now.m - v.was.m;
      if (v.id !== 'B' && b.m < v.was.m) cost += 3.5; // the tune keeps clear of the voice below
      if (v.id !== 'B' && v.now.m > a.m) cost += 3;
      if (!mv || (q !== 8 && q !== 5)) continue;
      const p = perfect(a, v.was), similar = Math.sign(ms) === Math.sign(mv);
      if (p === q || (p === 6 && q === 5 && v.id === 'B')) return frames ? 8 : NO;
      if (v.id === 'B' && similar && n >= 2) { if (n > 2 && !frames) return NO; cost += 1.5; }
    }
  }
  if (o.leap) cost += dd >= 5 && b.type !== 'N' && b.type !== 'X' ? -10 : dd === 4 ? -2 : 0; else if (o.want !== null) cost += dd === o.want ? (n >= 4 ? -2.4 : -1.5) : Math.sign(dd) === Math.sign(o.want) ? (Math.abs(dd - o.want) === 1 ? (n >= 4 ? -1.7 : -0.8) : -0.2) : 0.5;
  return o.figure && o.want !== null && dd !== o.want ? cost + 1.5 + (n > 2 ? 2 : 0) : cost; // the figure of a variation stays the same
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
    if (b.up && out < 0 || b.down && out > 0 || b.six && Math.abs(c.m - b.m) !== 2) return NO; // a raised 6 leads to the raised 7
    if (b.type === 'X' && (Math.abs(c.m - b.m) !== 1 || !(c.sounds) || o.tick % SLOT + o.ticks > SLOT)) return NO; // it leads to a note that the chord really has, and is not tied over a beat
    if (x > 1) { if (!'FC'.includes(c.type) || Math.sign(into) === Math.sign(out) || o.ticks > next.ticks * 2) return NO; cost += o.lean ? -0.5 : 0.9; }
    if (!'FC'.includes(c.type)) { if (Math.sign(into) !== Math.sign(out)) return NO; cost += 0.3; }
    if (o.ticks > SLOT) cost += 1.2;
    if (o.strong && !o.lean) cost += 0.5;
  } else if (b.tense && y > 1) cost += 1;
  else if (b.heavy && y > 1 && next && !next.frame) cost += 0.8;
  if (!a || !c) return a && x === 6 ? NO : cost; // no rest after a seventh
  const turned = Math.sign(into) !== Math.sign(out);
  if (x === 6 && !(turned && y === 1)) return NO; // a seventh falls back by step
  if (x >= 4) cost += turned && y === 1 ? -0.5 : turned || !y ? 0.2 : 2.2;
  if (x >= 2 && y >= 2 && !turned) cost += [6, 8].includes(x + y) ? 2.5 : x + y > 7 ? 2 : 0.2;
  if (x >= 2 && y >= 2 && turned) cost += x >= 3 && y >= 3 ? 1.2 : 0.5;
  if (o.calm && x >= 5 && y >= 5 && turned) { if (![a, b, c].every((n) => n.type === 'F')) return NO; cost += 60; } // there and back again without a reason
  if (o.calm && x >= 5 && !y && !(next?.frame && c.type === 'F')) cost += 15; // and where it is held first, the way back would be forgotten
  if (into >= 5 && out <= -3) cost += 4; // a leap that only falls back is a hiccup
  if (into >= 5 && o.strong && out === -1 && 'FC'.includes(b.type)) cost -= 0.7; // the expressive leap
  if (a.m === c.m && x) cost += o.calm ? 1.4 : 0.6;
  return cost;
}

// Around the high point: up to it by a fourth at most, down from it by step, then rather on by step.
const CLIMB = { to: (n) => (n < 1 ? 25 : n < 4 ? 0 : 6 * (n - 3)), from: (n) => (n === -1 ? 0 : n === -2 ? 6 : 25), on: (n) => (n === -1 ? 0 : n === -2 ? 1 : 2.5) };
/** Can c never follow b, whatever came before? Only the quick tests of shapeCost, which rule out most pairs at once. */
function barred(b, c, next) {
  if (!b || 'FC'.includes(b.type)) return false;
  if (b.type === 'A') return c?.type !== 'F' || next.frame;
  return !c || Math.abs(c.d - b.d) > 1 || Math.abs(c.m - b.m) > 2;
}
/** The best line for the attacks: one candidate for each. `held`: the notes that are settled already, by attack. The prices of the steps do not change between the rounds of `sing` and are kept in o.steps. */
function path(on, held = []) {
  let best = null; const back = [], open = on.map((o, i) => (held[i] === undefined ? o.cands.map((_, k) => k) : [o.cands.indexOf(held[i])]));
  for (let i = 0; i < on.length; i++) {
    const o = on[i], climb = o.climb, C = o.cands, P = i ? on[i - 1].cands : [null], Q = i > 1 ? on[i - 2].cands : [null], now = new Float64Array(P.length * C.length).fill(NO), from = new Int16Array(P.length * C.length);
    const steps = i && o.steps || Float64Array.from({ length: now.length }, (_, x) => { const p = P[Math.floor(x / C.length)], c = C[x % C.length]; return i ? (barred(p, c, o) ? NO : stepCost(p, c, o)) : 0; });
    if (i) o.steps = steps; // the first one of a passage has nothing before it
    for (const j of i ? open[i - 1] : [0]) for (const k of open[i]) {
      const step = steps[j * C.length + k];
      if (step === NO) continue;
      let low = NO, q = 0;
      if (i < 2) { low = i ? best[j] : 0; if (i) low += shapeCost(null, P[j], C[k], on[i - 1], o); } else for (const h of i > 1 ? open[i - 2] : [0]) {
        const old = best[h * P.length + j];
        if (old >= low + 3) continue;
        const t = old + shapeCost(Q[h], P[j], C[k], on[i - 1], o);
        if (t < low) { low = t; q = h; }
      }
      now[j * C.length + k] = low + step + (C[k]?.price ?? 0) + (climb && P[j] && C[k] ? CLIMB[climb](C[k].d - P[j].d) : 0); from[j * C.length + k] = q;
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

/** Where the tune of a combination begins: above its chords, which fill the octave below it. Other pieces use the whole compass. */
export const compass = (settings) => (settings.idea && ownPlays(settings) ? { floor: settings.difficulty > 1 ? 69 : 66, low: settings.difficulty > 1 ? 69 : 66, swing: 8, pull: 1.1 } : { floor: 65, low: 63, swing: 5, pull: 0.5 });
const TURN = 3;
const CLIMBS = 16; // places that are tried
/** Places for the one high point, best first: a chord note or a leaning note above all other frames, a beat long and on a beat, near 70 per cent of the piece, never in the coda (`ending`) and rather not where a known phrase begins (`recalled`).
 *  Not in music that comes back later, since its return would reach as high; but a return may leave its model there and rise above it, after the first note of a harmony. */
function summits(on, frames, total, ending, recalled, calm) {
  const models = new Set(frames.flatMap((f) => (f.like ? [f.like] : []))), out = [];
  const around = (t) => { const l = frames.filter((f) => f.tick < t && f.tick + f.ticks > t - 4 * SLOT); return l.reduce((a, f) => a + midi(f.pitch), 0) / l.length; }; // the bar before: the way up begins there
  for (const [i, o] of on.entries()) {
    const t = o.tick / total, after = on.find((x) => x.tick >= o.tick + SLOT);
    if (t < 0.5 || t > 0.85 || o.tick % SLOT || o.rest || o.of.sung || ending(o.tick) || on[i - 1].rest || !after || (after.rest && after.tick === o.tick + SLOT) || on.some((x) => x.tick > o.tick && x.tick < o.tick + SLOT && x.frame) || (o.frame && o.of.like)) continue;
    const high = Math.max(...frames.map((f) => (o.frame && f === o.of ? 0 : midi(f.pitch))));
    for (const c of o.cands) if (c && ('FC'.includes(c.type) ? !c.tense : c.type === 'A' && c.d > dia(o.of.pitch)) && c.m > high && c.m <= high + 7) {
      out.push({ o, m: c.m, score: -4 * Math.max(0, Math.ceil((c.d - dia(o.of.pitch)) / 3) - on.filter((x) => x.tick > o.of.tick && x.tick <= o.tick).length) + 1.8 * Math.min(6, c.m - high) - 14 * Math.abs(t - 0.7) - (models.has(o.of) ? 5 : o.of.like ? 1 : 0) - (recalled(o.tick) ? 5 : 0) - 0.5 * Math.max(0, c.m - midi(o.of.pitch) - 3) - (calm ? 1.5 * Math.max(0, c.m - around(o.tick) - 9) : 0) + (o.strong ? 1.5 : 0) + (c.type === 'A' ? 1.5 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, CLIMBS);
}

/** The arch the hand follows: from the middle of the voice up to the high point and back, with a smaller arch in every phrase. */
export function archOf(phrases, frameBars, random, settings) {
  const { floor, swing } = compass(settings), peak = 0.64 + 0.12 * random.next();
  return (bar) => {
    const t = bar / frameBars, p = phrases.find((x) => x.from <= bar && x.from + x.bars > bar), k = p ? (bar - p.from) / p.bars : 0;
    return floor + (80 - floor) * (t < peak ? 0.75 * (t / peak) ** 1.3 + (t > peak - 0.12 ? 0.25 : 0) : 1 - 0.85 * ((t - peak) / (1 - peak)) ** 0.8) + 5 * Math.max(0, 1 - Math.abs(t - peak) * frameBars) + swing * Math.sin(Math.PI * Math.min(1, k * 1.15)) - swing / 2 + (p?.middle ? -5 : p?.middle === false ? 1 : 0) + (p?.variation === undefined ? 0 : p === phrases.at(-1) ? -12 : p === phrases.at(-2) ? 2 : 0); // the middle part lies elsewhere
  };
}

/** What only a look at more than three notes shows, in the tune of a combination: two notes in turn for a bar or longer, a fifth or more there and back, a bar that suddenly lies a sixth higher within a phrase.
 *  @returns {{i: number, by: number}[]} the attacks whose notes should be others, and how much dearer these become */
function restless(on, line, bar, starts) {
  const L = [], out = [];
  line.forEach((c, i) => { const last = L.at(-1); if (c && last?.c && last.c.m === c.m) { last.all.push(i); last.end = on[i].tick + on[i].ticks; } else L.push({ c, all: [i], tick: on[i].tick, end: on[i].tick + on[i].ticks }); });
  const dear = (x, by) => { for (const i of x.all) out.push({ i, by }); };
  for (let i = 0; i + 1 < L.length;) {
    let k = i + 1;
    while (L[i].c && L[k]?.c && L[k + 1]?.c?.m === L[k - 1].c?.m) k++;
    if (k - i >= 4 && L[k].end - L[i].tick >= bar) for (let j = i + 2; j <= k; j++) dear(L[j], L[j].c.type === 'F' ? 1.5 : 4); // the first two may stay
    i = Math.max(i + 1, k);
  }
  for (let i = 1; i + 1 < L.length; i++) { const [a, b, c] = [L[i - 1].c, L[i].c, L[i + 1].c]; if (a && b && c && Math.abs(b.d - a.d) > 3 && Math.abs(c.d - b.d) > 3 && (b.d - a.d) * (c.d - b.d) < 0) for (const x of [L[i - 1], L[i], L[i + 1]]) dear(x, x.c.type === 'F' ? 2 : 6); }
  const mean = (k) => { let sum = 0, all = 0; line.forEach((c, i) => { const t = c ? Math.min(on[i].tick + on[i].ticks, (k + 1) * bar) - Math.max(on[i].tick, k * bar) : 0; if (t > 0) { sum += t * c.m; all += t; } }); return all ? sum / all : null; };
  for (let k = 1; k * bar < on.at(-1).tick; k++) { const a = mean(k - 1), b = mean(k); if (a !== null && b !== null && b - a >= 8 && !starts.includes(k * bar)) line.forEach((c, i) => { if (c && on[i].tick >= (k - 1) * bar && on[i].tick < (k + 1) * bar && (on[i].tick < k * bar ? c.m <= a : c.m >= b)) out.push({ i, by: 3 }); }); }
  const total = on.at(-1).tick + on.at(-1).ticks, high = (first) => Math.max(0, ...line.map((c, i) => (c && on[i].tick < total / 4 === first ? c.m : 0))), later = high(false);
  if (high(true) >= later) line.forEach((c, i) => { if (c && c.m >= later && on[i].tick < total / 4) out.push({ i, by: 3 }); }); // what is highest does not come first
  return out;
}

/** @param {{frames: object[], lower: Record<string, object[]>, phrases: object[], settings: object, rich: number, second: number, random: object, total: number}} x
 *  frames: {tick, ticks, pitch, key, chord: [{pc, tense, doubled}], prepared, heavy, bare, goal: key of the cadence that ends there or null, named: the tones the harmony names, if some are not, sung: null|{tick,ticks,p,role}[], like: frame|null, event}
 *  @returns {null | {tick, ticks, p, role, event, join, frame}[]} notes and rests without gaps */
export function sing({ frames, lower, phrases, settings, rich, second, random, total }) {
  const M = METRES[settings.metre], spb = M.frame === 'd' ? 4 : 3, [lo, most] = rangesFor(settings.language).S, hi = most - 2, limits = { lo, hi, span: HAND_SPANS[settings.texture.handSpan], chromatic: settings.difficulty > 1 || rich > 1, longest: longest(settings) };
  for (const list of Object.values(lower)) for (const n of list) if (n.p) Object.assign(n, { m: midi(n.p), d: dia(n.p) });
  // the chord with which one pattern joins the next returns as well, though it may last longer or lead elsewhere
  const tones = (f) => new Set(f.chord.map((c) => pcKey(c.pc))), within = (a, b) => [...a].every((x) => b.has(x));
  const alike = (f, g) => f.key.mode === g.key.mode && pcKey(f.key.tonic) === pcKey(g.key.tonic) && (within(tones(f), tones(g)) || within(tones(g), tones(f))); // one may lack a tone
  if (settings.form?.id !== 'ground') phrases.forEach((p, i) => {
    const q = phrases.slice(0, i).find((x) => x.motif === p.motif && x.bars === p.bars), way = q && (p.from - q.from) * spb * SLOT;
    if (q) for (const f of frames) if (!f.like && f.tick >= p.from * spb * SLOT && f.tick < (p.from + p.bars) * spb * SLOT) {
      const g = frames.findLast((x) => x.tick <= f.tick - way);
      if (!g || g.sung || f.sung || !alike(f, g)) continue;
      if (g.tick === f.tick - way && g.ticks === f.ticks) f.like = g.like ?? g; else f.echo = way; // where the hand moves at another moment only the rhythm is the same
    }
  });
  let on = rhythm({ frames, phrases, settings, second, rich, random, total });
  const frameAt = (t) => frames.findLastIndex((f) => f.tick <= t);
  const prepare = (o, i, list) => {
    const end = list[i + 1]?.tick ?? total, k = frameAt(o.tick), f = frames[k];
    o.ticks = end - o.tick; o.of = f; o.calm = Boolean(settings.idea); o.tied = Boolean(o.frame && f.prepared && i); o.strong = o.tick % SLOT === 0 && M.slotStrength[(o.tick / SLOT) % spb] > 1;
    const g = frames[k - 1]; const gap = g ? Math.abs(dia(f.pitch) - dia(g.pitch)) : 9;
    o.closes = Boolean(o.frame && gap === 1 && pcDegree(f.key, f.pitch) === '1' && g.chord.some((c) => c.tense)); // the last step into 1 stays a step
    o.slips = Boolean(o.frame && g && gap === 0 && midi(g.pitch) - midi(f.pitch) === 1 && f.chord.some((c) => c.tense && pcKey(c.pc) === pcKey(f.pitch))); // a seventh that a sinking line brings is prepared by the note a semitone above
    o.moves = i ? Object.entries(lower).flatMap(([id, list]) => { const now = at(list, o.tick), was = at(list, o.tick - 1); return now?.p && was?.p && now !== was && now.m !== was.m ? [{ id, now, was }] : []; }) : [];
    o.cands = o.rest ? [null] : candidatesFor(o, end, f, frames[k - 1]?.event === f.event ? null : frames[k - 1], lower, limits);
    const h = frames[k + 1]; // where the frame leaps by a third into that 1, no leaning note may promise a step
    if (o.frame && h?.goal && Math.abs(dia(h.pitch) - dia(f.pitch)) === 2 && pcDegree(h.goal, h.pitch) === '1') o.cands = o.cands.filter((c) => c?.type !== 'A');
    if (o.frame && f.goal) for (const c of o.cands) if (c && pcDegree(f.goal, c.p) === '1' && (c.type === 'A' || gap < 3)) c.shut = true; // and nothing leaps to the 1 that ends a cadence
    if (f.heavy) for (const c of o.cands) if (c?.type === 'F') c.heavy = true;
  };
  on.forEach(prepare);
  const dance = Boolean(GENRE[settings.genre]?.[3]);
  let top = null;
  const places = summits(on, frames, total, (t) => phrases.some((p) => t >= (p.from + (p.coda || p.variation && p === phrases.at(-1) ? 0 : p.bars - 1)) * spb * SLOT && t < (p.from + p.bars) * spb * SLOT), (t) => phrases.some((p) => p.known && t >= p.from * spb * SLOT && t < (p.from + p.bars / 2) * spb * SLOT), Boolean(settings.idea)), arch = archOf(phrases, total / (spb * SLOT), { next: () => 0.5 }, settings), banned = new Set(), whole = on, roof = Math.max(...frames.map((f) => midi(f.pitch))) + 3;
  /** The attacks with room for this high point: it lasts a beat, and the way up and down is marked. */
  const climbing = (x) => {
    const down = x.o.tick + SLOT, list = whole.filter((o) => !(o.tick > x.o.tick && o.tick < down)).map((o) => ({ ...o, climb: undefined }));
    let i = list.findIndex((o) => o.tick === x.o.tick);
    if (dance && i && x.o.tick - list[i - 1].tick > SLOT && !list[i - 1].rest) list.splice(i++, 0, { tick: x.o.tick - SLOT, want: 2, rest: false, lean: false, soft: false }); // and on the way up
    if (list[i + 1].tick > down) list.splice(i + 1, 0, { tick: down, want: -1, rest: false, lean: false, soft: false }); // room for the step down
    for (const k of [i - 2, i - 1, i, i + 1, i + 2]) if (list[k]) { list[k].steps = undefined; prepare(list[k], k, list); }
    for (const [k, want] of [[0, 2], [-1, 2], [-2, 1], [1, -1]]) { const o = list[i + k]; if (o && !o.rest && !o.of.sung && !o.of.like) { o.want = want; o.leap = false; o.steps = undefined; } }
    ['to', 'from', 'on'].forEach((c, k) => { if (list[i + k]) list[i + k].climb = c; });
    return { list, top: { o: list[i], m: x.m } };
  };
  let place = null;
  const worn = new Map(); // notes that made the line restless, by attack and pitch
  const { low } = compass(settings);
  const price = (wishes, list = on) => list.forEach((o, i) => o.cands.forEach((c) => {
    if (!c) return;
    c.price = c.cost + 0.05 * Math.max(0, Math.abs(c.m - arch(o.tick / (spb * SLOT))) - 4) + (c.type === 'A' && banned.has(o.of) ? NO : 0);
    if (top) { if (o === top.o && c.m === top.m) c.price -= 25; else if ((c.type !== 'F' || top.o.of === o.of) && c.m >= top.m) c.price += 12; else if (c.type !== 'F' && c.m === top.m - 1) c.price += 0.6; } else c.price += 4 * Math.max(0, c.m - roof); // rather no high point than one that sticks out
    if (top && o.tick < top.o.tick && o.tick >= top.o.tick - 6 * SLOT) c.price += 0.12 * Math.max(0, Math.abs(c.m - top.m + 2 + (1.2 * (top.o.tick - o.tick)) / SLOT) - 3); // the way up
    c.price += (settings.idea ? 0.3 : 0.15) * Math.max(0, low - c.m); // below that the tune drowns in its chords
    if (wishes?.[i] !== undefined) c.price += c.d === wishes[i] ? -4 : 0;
    const more = worn.get(o.tick)?.get(c.m); if (more && !(top && o === top.o)) c.price += more;
  }));
  // a phrase that is sung a second time turns elsewhere in its second half: there every note but those of the hand position would rather be another
  const turning = phrases.flatMap((p) => { const q = p.turns && phrases.find((x) => x.motif === p.motif); return q && q.bars === p.bars ? [{ from: (p.from + p.bars / 2) * spb * SLOT, to: (p.from + p.bars) * spb * SLOT, way: (p.from - q.from) * spb * SLOT }] : []; });
  const elsewhere = () => turning.length && on.forEach((o) => { const t = turning.find((x) => o.tick >= x.from && o.tick < x.to), c = t && line[place.get(o.tick - t.way)]; if (c) for (const x of o.cands) if (x?.m === c.m) x.price += TURN; });
  let line = null;
  const reached = (list, l) => { // 3 left by step, 2 by a third, 1 reached or left by a leap, 0 not at all
    const i = l ? list.indexOf(top.o) : -1, up = i > 0 && l[i - 1] ? l[i].d - l[i - 1].d : 9, down = i > 0 && l[i + 1] ? l[i].d - l[i + 1].d : 9;
    return i < 1 || l[i].m !== top.m || up < 1 || down < 1 ? 0 : up < 4 && down < 3 ? 4 - down : up < 6 && down < 5 ? 1 : 0;
  };
  const whether = (x) => { const c = climbing(x), i = c.list.indexOf(c.top.o), near = c.list.slice(Math.max(0, i - 10), i + 6); top = c.top; price(null, near); return { ...c, good: reached(near, path(near)) }; };
  const sung = (c) => { ({ list: on, top } = c); price(null); line = path(on); return line && reached(on, line) >= Math.min(2, c.good); };
  // the first place that the line can reach: the bars around it are tried, then the whole line
  const others = [];
  let found = false;
  for (const x of places) { const c = whether(x); if (c.good === 3 && sung(c)) { found = true; break; } if (c.good) others.push(c); }
  if (!found) found = others.sort((a, b) => b.good - a.good).slice(0, 4).some(sung);
  if (!found) { on = whole; top = null; price(null); line = path(on); }
  if (!line) return null;
  const mild = top && reached(on, line) > 1;
  place = new Map(on.map((o, i) => [o.tick, i]));
  let held = []; // notes that a revision leaves as they are
  const free = (i) => { for (let k = i - 3; k <= i + 3; k++) delete held[k]; };
  const compose = () => { for (let round = 0; round < 8; round++) {
    if (round || worn.size) { price(null); line = path(on, held); }
    if (!line) return false;
    if (frames.some((f) => f.like)) { // second hearing: what returns sings the notes of the first time, moved into its key
      const wishes = on.map((o) => { const g = o.of.like, i = place.get(o.tick - o.of.tick + (g?.tick ?? 0)); return g && !o.extra && !o.free && i !== undefined && line[i] && on[i].of === g ? line[i].d + dia(o.of.pitch) - dia(g.pitch) : undefined; });
      wishes.forEach((w, i) => { const g = on[i].of.like; if (g && w !== undefined) wishes[place.get(on[i].tick - on[i].of.tick + g.tick)] ??= line[place.get(on[i].tick - on[i].of.tick + g.tick)].d; });
      if (top?.o.of.like) on.forEach((o, i) => { if (o.of === top.o.of && !o.frame) wishes[i] = undefined; }); // there the return goes its own way
      price(wishes); elsewhere(); line = path(on, held);
      if (!line) return false;
    }
    // appoggiaturas must not make parallels from harmony to harmony
    const bad = frames.filter((f, i) => i && [f, frames[i - 1]].every((g) => line[place.get(g.tick)]) && [f, frames[i - 1]].some((g) => line[place.get(g.tick)].type === 'A') && Object.values(lower).some((list) => {
      const g = frames[i - 1], a = line[place.get(g.tick)], b = line[place.get(f.tick)], v = at(list, g.tick), w = at(list, f.tick);
      return v?.p && w?.p && v.m !== w.m && a.m !== b.m && [5, 8].includes(perfect(b, w)) && (perfect(a, v) === perfect(b, w) || perfect(a, v) === 6);
    }));
    if (!bad.length) break;
    for (const f of bad) { banned.add(f); banned.add(frames[frames.indexOf(f) - 1]); if (held.length) { free(place.get(f.tick)); free(place.get(frames[frames.indexOf(f) - 1].tick)); } }
  } return true; };
  if (!compose()) return null;
  if (settings.idea && !phrases.some((p) => p.variation !== undefined)) { // the whole line is looked at a few times, and the calmest one stays
    const bar = spb * SLOT, starts = phrases.filter((p, i) => i && p.motif !== phrases[i - 1].motif).map((p) => p.from * bar), weigh = (l) => restless(on, l, bar, starts);
    let best = line, faults = weigh(line);
    for (let n = 0, now = faults; n < 4 && now.length; n++) {
      for (const { i, by } of now) { const at = worn.get(on[i].tick) ?? new Map(); at.set(line[i].m, (at.get(line[i].m) ?? 0) + by); worn.set(on[i].tick, at); }
      held = [...line];
      for (const { i } of now) { free(i); const o = on[i]; on.forEach((x, k) => { if (x.of !== o.of && (x.of.like ?? x.of) === (o.of.like ?? o.of) && x.tick - x.of.tick === o.tick - o.of.tick) free(k); }); } // also where the phrase comes back
      if (!compose()) break;
      now = weigh(line);
      if (now.length < faults.length && (!top || reached(on, line) >= Math.min(2, reached(on, best)))) [best, faults] = [line, now];
    }
    line = best;
  }
  const out = [], peak = top && Math.max(...line.map((c) => c?.m ?? 0)) === top.m && line.filter((c) => c?.m === top.m).length === 1 && mild ? on.indexOf(top.o) : -1;
  on.forEach((o, i) => {
    const c = line[i], f = o.of, last = out.at(-1), was = line[i - 1];
    if (!c) { out.push({ tick: o.tick, ticks: o.ticks, p: null, role: 'rest', event: f.event, join: false, frame: false }); return; }
    if (o.frame && f.sung) { out.push(...f.sung.map((n) => ({ ...n, event: f.event, join: false, frame: n.role === 'chord' }))); return; }
    const same = last?.p && last.p.octave === c.p.octave && pcKey(last.p) === pcKey(c.p), hold = same && !o.again && (o.tied || o.soft || !o.frame) && !'NX'.includes(was?.type);
    if (hold && !o.frame) { last.ticks += o.ticks; return; }
    const role = o.tied && same ? 'suspension' : c.type === 'A' ? 'appoggiatura' : 'FC'.includes(c.type) ? 'chord' : was && line[i + 1] && Math.sign(c.d - was.d) === Math.sign(line[i + 1].d - c.d) ? 'passing' : 'neighbour';
    out.push({ tick: o.tick, ticks: o.ticks, p: c.p, role, event: f.event, join: Boolean(hold), frame: c.type === 'F' && (o.frame || on[i - 1].frame && was?.type === 'A'), ...(i === peak ? { summit: true } : {}), ...(o.hold ? { hold: o.hold } : {}) });
  });
  // the same note and its neighbour twice over (x y x x y x) is a saw: the second time the note stays
  for (let i = 0; i + 5 < out.length; i++) {
    const w = out.slice(i, i + 6), same = (a, b) => a.p && b.p && midi(a.p) === midi(b.p);
    if (w.every((n) => n.ticks === w[0].ticks && !n.join) && !same(w[0], w[1]) && [2, 3, 5].every((k) => same(w[0], w[k])) && same(w[1], w[4]) && !w[4].frame && !w[4].summit && w[4].event === w[3].event) { w[3].ticks += w[4].ticks; out.splice(i + 4, 1); }
  }
  if (tuneOf(settings).bare) return Object.assign(out, { plain: out });
  const bars = (p) => ({ from: p.from * spb * SLOT, to: (p.from + p.bars) * spb * SLOT, close: (p.from + p.bars - 1) * spb * SLOT });
  const spans = phrases.map((p) => ({ ...bars(p), richer: p.richer, fresh: !frames.some((f) => f.like && f.tick >= bars(p).from && f.tick < bars(p).to) }));
  return Object.assign(ornament(out, { frames, lower, phrases: spans, unit: METRES[settings.metre].slot[1] === 2 ? 2 : 3, second, rich, random, bar: SINGING.has(settings.genre) || tuneOf(settings).sings ? spb * SLOT : 0, trill: !settings.idea }), { plain: out }); // `plain`: without ornaments, if they get in the way of another voice
}
/** What a romantic melody lacks, from 0 (nothing) up: a high point that is climbed to, a wide range, now and then a wide leap. For comparing versions. */
export function flatness(notes) {
  const m = notes.filter((n) => n.p && !n.join).map((n) => midi(n.p)), leaps = m.filter((x, i) => i && Math.abs(x - m[i - 1]) >= 8).length;
  return (notes.some((n) => n.summit) ? 0 : 6) + 0.8 * Math.max(0, 19 - Math.max(...m) + Math.min(...m)) + 0.3 * Math.max(0, 4 - (100 * leaps) / m.length);
}
/** What a tune of a combination loses where more than a third of it lies below B flat 4, among its chords. For comparing versions, like `flatness`. */
export const sunken = (notes) => { const m = notes.filter((n) => n.p); return 16 * Math.max(0, m.filter((n) => midi(n.p) < 70).length / m.length - 0.35); };
/** Chord of a frame for `sing`: its tones and the bass; tense = a leading note or a seventh, doubled = another voice has it already. */
export function chordOf(key, bass, degrees, lowerPitches) {
  const lead = key.mode === 'major' ? '7' : '#7', have = new Set(lowerPitches.map(pcKey)), all = [...new Set([...degrees, ...(/^#|^7$/.test(bass) ? [] : [bass])])], low = parseDegree(bass).degree;
  const dominant = [bass, ...degrees].includes(lead) && ![bass, ...degrees].includes('3');
  return all.map((d) => { const pc = degreePc(key, d); return { pc, doubled: have.has(pcKey(pc)), tense: (d === lead && dominant) || /^#[1345]$/.test(d) || (parseDegree(d).degree - low + 7) % 7 === 6 }; });
}
