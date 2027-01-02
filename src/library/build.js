// A historical partimento (plain bass and figures) as an Exercise: harmonies, local keys, patterns and a suggested realisation.
// The bass and the printed figures are the composer's. Everything else is this program's reading. SPEC-LIBRARY.md.
import { METRES, RELATIONS, TONICS } from '../shared/constants.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { FAR_RELATIONS } from '../shared/modulations.js';
import { hash32 } from '../shared/random.js';
import { frac, toNumber } from '../shared/fraction.js';
import { STEPS, degreePc, dia, fifths, midi, pcDegree, pcKey, samePc, signatureAlter } from '../shared/pitch.js';
import { figuresFor } from '../engine/figures.js';
import { solve } from '../realise/search.js';
import { layVoices } from '../realise/exercise.js';
import { FENAROLI } from './fenaroli.js';
import { HANDEL } from './handel.js';
import { cleanSource, inValues, longRests } from './source.js';

/** Handel's exercises in four groups by what they introduce; grouping and names are ours. */
const HANDEL_GROUPS = [[6, 'Triads'], [11, 'Sixth chords, 4-3, 6/4'], [16, '6/5, 4/2 and 7-6, sevenths'], [21, 'Suspensions 9-8 and double']];
export const COLLECTIONS = [
  { id: 'fenaroli', label: 'Fenaroli', title: 'F. Fenaroli, Partimenti ossia basso numerato', source: 'Edition: R. O. Gjerdingen, Monuments of Partimenti, partimenti.org; marked CC0 1.0 at IMSLP', note: 'In Book 4 the figures are suggestions too.',
    books: { 1: 'Simple figured basses', 2: 'Harder figured basses', 4: 'Unfigured basses' }, heading: (book) => `Book ${book}`, name: (p) => `Fenaroli, Book ${p.book}, No. ${p.no}` },
  { id: 'handel', label: 'Handel', title: 'G. F. Handel, figured bass exercises for his lessons', source: 'Read from the transcription by Art Levine, www.artlevine.com, whose numbers are used; only the bass and figures are taken', note: 'The four groups are ours.',
    books: Object.fromEntries(HANDEL_GROUPS.map(([, text], i) => [i + 1, text])), heading: (book) => `Nos. ${book > 1 ? HANDEL_GROUPS[book - 2][0] + 1 : 1} to ${HANDEL_GROUPS[book - 1][0]}`, name: (p) => `Handel, Exercise ${p.no}` },
];
export const PIECES = [...FENAROLI.map((p) => ({ ...p, collection: 'fenaroli' })), ...HANDEL.map((p) => ({ ...p, id: `handel-${p.no}`, collection: 'handel', book: HANDEL_GROUPS.findIndex(([last]) => p.no <= last) + 1 }))];
export const collectionOf = (p) => COLLECTIONS.find((c) => c.id === p.collection);
export const PIECE_BY_ID = Object.fromEntries(PIECES.map((p) => [p.id, p]));

const Q = 64; // time is counted in whole numbers: a quarter has 64 parts (1/16 of a quarter times 4, so that thirds of dotted notes stay whole)
const time = (n) => frac(n, Q);
const barTicks = (metre) => toNumber(METRES[metre].bar) * Q;
/** Smallest note that carries a chord of its own without a figure, in quarters. */
export const unitOf = (metre) => ({ '3/8': 1 / 2, '6/8': 1.5, '12/8': 1.5, '9/8': 1.5 }[metre] ?? 1);

/** Text of the data file -> notes {start, dur, pitch, tie} and figures {at, text}. A foreign bar at the end is stretched to whole bars of the main metre. */
export function parsePiece(p) {
  const notes = [], figures = [], main = barTicks(p.metre), figs = p.figures ? p.figures.split('|') : [];
  let at = 0, metre = p.metre;
  p.notes.split('|').forEach((bar, i) => {
    metre = p.metres?.[i + 1] ?? metre;
    const own = barTicks(metre), length = own === main ? main : Math.max(1, Math.ceil(own / main - (i === p.notes.split('|').length - 1 ? 0.5 : 0))) * main, k = length / own;
    let t = at;
    for (const word of bar.split(' ')) {
      const [, name, len, tie] = /^(\w[#b]*\d?):(\d+)(~?)$/.exec(word), dur = Number(len) * 4 * k, m = /^([A-G])(#*|b*)(\d)$/.exec(name);
      const pitch = m && { step: m[1], alter: m[2].startsWith('b') ? -m[2].length : m[2].length, octave: Number(m[3]) };
      // no note crosses a bar line of the main metre
      for (let left = dur; left > 0;) { const cut = Math.min(left, main - (t % main)); notes.push({ start: t, dur: cut, pitch, tie: Boolean(tie) || (left > cut && Boolean(pitch)) }); t += cut; left -= cut; }
    }
    for (const f of (figs[i] ?? '').split(' ').filter(Boolean)) { const [when, text] = f.split('='); figures.push({ at: at + Math.round(Number(when) * 4 * k), text }); }
    at += length;
  });
  return { notes, figures, length: at, bars: at / main };
}

/** From this height on the written line is an entry of an upper voice: nothing is added above it. */
const SOLO = 69;
const SIGN = { '#': 1, b: -1, n: 0, '': null, '##': 2, bb: -2 };
export const parseFigure = (text) => text.split('/').map((t) => { const [, a, n] = /^(##|bb|[#bn]?)(\d*)$/.exec(t); return { n: n ? Number(n) : 3, alter: SIGN[a] }; });
/** Printed figures as they stand in the score. */
export const figuresOf = (text) => parseFigure(text).map((f, k) => ({ number: f.n === 3 && f.alter !== null && !/3/.test(text.split('/')[k]) ? null : f.n, accidental: f.alter }));
/** Which intervals a player adds to the printed ones. What is printed always stays: in 9/6 or 7/6 it takes the place of what the rule would add. */
function complete(ns, tritone) {
  const set = usual(ns, tritone), printed = [...new Set([...ns].map((n) => (n > 9 ? n - 7 : n === 2 && set.includes(9) ? 9 : n)).filter((n) => n % 7 !== 1))], more = printed.filter((n) => !set.includes(n) && !(n === 9 && set.includes(2)));
  if (!more.length) return set;
  const gives = (n) => !printed.includes(n) && ((n === 5 && printed.includes(6)) || (n === 3 && printed.includes(4)) || (n === 6 && (printed.includes(5) || printed.includes(7))));
  return [...set.filter((n) => !gives(n)), ...more].sort((a, b) => a - b);
}
function usual(ns, tritone) {
  const has = (...x) => x.every((n) => ns.has(n));
  if (has(9) || has(10)) return has(4) ? [4, 5, 9] : has(7) ? [3, 7, 9] : [3, 5, 9];
  if (has(2) && has(7)) return [2, 4, 7];
  if (has(2) || (has(4) && tritone)) return has(5) ? [2, 4, 5] : [2, 4, 6];
  if (has(4) && has(7)) return [4, 5, 7];
  if (has(4) && has(3)) return [3, 4, 6];
  if (has(4) && has(6)) return [4, 6];
  if (has(4)) return [4, 5];
  if (has(7)) return [3, 5, 7];
  if (has(6) && has(5)) return [3, 5, 6];
  if (has(6)) return [3, 6];
  return [3, 5];
}
const semis = (bass, pc) => (((midi({ ...pc, octave: 4 }) - midi({ ...bass, octave: 4 })) % 12) + 12) % 12;
const above = (bass, n, fifthsOf) => { const step = STEPS[(STEPS.indexOf(bass.step) + n - 1) % 7]; return { step, alter: step === bass.step ? bass.alter : signatureAlter(fifthsOf, step) }; };

/** Chord over a bass note: {tones: [{pc, n, printed}]}. own (imported scores): a sign that makes the third major asks for a perfect fifth, as in the dominant it stands for; the library keeps its reading. */
export function chordOf(bass, text, sig, own = false) {
  const marks = text === null ? [] : parseFigure(text), given = new Map(marks.map((m) => [m.n, m]));
  const pcOf = (n) => { const pc = above(bass, n, sig), m = given.get(n) ?? (n === 9 ? given.get(2) : n === 3 ? given.get(10) : undefined); return m && m.alter !== null && m.alter !== undefined ? { ...pc, alter: m.alter } : pc; };
  const tritone = given.has(4) && !given.has(5) && !given.has(6) && !given.has(3) && semis(bass, pcOf(4)) === 6;
  let set = complete(new Set(given.keys()), tritone);
  if (!marks.length && semis(bass, pcOf(5)) !== 7) set = [3, 6]; // no figure, and the fifth would be diminished: the sixth is meant
  const tones = set.map((n) => ({ n, pc: pcOf(n), printed: given.has(n) })), third = tones.find((t) => t.n === 3), fifth = tones.find((t) => t.n === 5);
  if (own && third?.printed && given.get(3).alter !== null && semis(bass, third.pc) === 4 && fifth && !fifth.printed && semis(bass, fifth.pc) === 6) fifth.pc = { ...fifth.pc, alter: fifth.pc.alter + 1 };
  return { tones };
}

/**
 * Reads a bass and its figures as a player does, chord by chord. The library and the import (src/import/harmony.js) share it, so that a figure means the same to both.
 * @param {{start, dur, pitch}[]} bass what sounds, ties joined, no rests
 * @param {{main, unit, sig, own, end}} x main: length of a bar; unit: smallest note with a chord of its own; own: imported score; end: length of the whole
 */
export function newReader(bass, { main, unit, sig, own = false, end = Infinity }) {
  const out = [], rests = own ? bass.flatMap((n, i) => (bass[i + 1]?.start - n.start - n.dur >= main ? [{ from: n.start + n.dur, to: bass[i + 1].start }] : [])) : [];
  let k = 0;
  const at = (t) => { while (k && bass[k].start > t) k--; while (k + 1 < bass.length && bass[k + 1].start <= t) k++; const n = bass[k]; return n && n.start <= t && n.start + n.dur > t ? n : null; };
  /** Where a figure counts. Over a rest: in an imported score over the note just left, for the hands go on; after a rest of a bar or more, before the first note, and in the library over the note that follows, unless that has a figure. null: nowhere. */
  const place = (t, taken) => {
    if (at(t)) return t;
    const last = bass[k], next = last?.start <= t ? bass[k + 1] : last;
    if (own && last?.start <= t && (next?.start ?? end) - last.start - last.dur < main) return t;
    return next && !taken(next.start) ? next.start : null;
  };
  /** What the chord is at t; null: the last one goes on. */
  const peek = (t, text) => {
    const n = at(t) ?? bass[k], last = out.at(-1), pc = { step: n.pitch.step, alter: n.pitch.alter }, same = Boolean(last && samePc(last.bass, pc)), onset = n.start === t;
    if (text === null && last && !rests.some((r) => r.from >= last.start && r.to <= t)) {
      if (same && (t % main !== 0 || !onset)) return null;
      if (n.dur < unit && (t % unit !== 0 || same || last.tones.some((x) => samePc(x.pc, pc)))) return null;
    }
    // a third printed over a held note resolves what was there before
    return { start: t, pitch: n.pitch, bass: pc, tones: same && text === null ? last.tones : chordOf(pc, text, sig, own).tones, held: same && !onset, text };
  };
  return { at, place, out, peek, take: (t, text) => { const h = peek(t, text); if (h) out.push(h); return h; } };
}
/** Every chord of a bass. @param {Map<number, string>} figures time -> text @returns {{start, pitch, bass, tones, held, text}[]} */
export function readBass(bass, figures, x) {
  const reader = newReader(bass, x), own = new Map();
  for (const [t, text] of figures) { const to = reader.place(t, (s) => figures.has(s)); if (to !== null) own.set(to, text); }
  for (const t of [...new Set([...bass.map((n) => n.start), ...own.keys()])].sort((a, b) => a - b)) reader.take(t, own.get(t) ?? null);
  return reader.out;
}

/** Unfigured basses: rule of the octave where the bass moves by step, plain triads where it leaps. */
function ruleOfTheOctave(list, sig) {
  return list.map((h, i) => {
    const key = h.key, d = pcDegree(key, h.bass), next = list[i + 1], prev = list[i - 1], step = (a, b) => (a && b ? dia(b.pitch) - dia(a.pitch) : 0);
    const out = step(h, next), into = step(prev, h), up = out === 1, down = out === -1, minor = key.mode === 'minor', lead = minor ? '#' : '';
    const on = (n) => (degreePc(key, n)), figure = (ns, raise = {}) => ns.map((n) => { const pc = above(h.bass, n, fifths(key)); return { n, pc: raise[n] ? on(raise[n]) : pc, printed: false }; });
    const base = d && d.at(-1);
    if (d === '1') return { tones: figure([3, 5]) };
    if (base === '2') return { tones: Math.abs(out) === 1 ? figure([3, 4, 6], { 6: `${lead}7` }) : figure(minor ? [3, 6] : [3, 5], minor ? { 6: `${lead}7` } : {}) };
    if (d === '3') return { tones: figure([3, 6]) };
    if (d === '#4') return { tones: figure([3, 5, 6], { 6: '2' }) };
    if (d === '4') return { tones: up ? figure([3, 5, 6]) : down && into === -1 ? figure([2, 4, 6], { 4: `${lead}7` }) : figure([3, 5]) };
    if (d === '5') return { tones: figure([3, 5], { 3: `${lead}7` }) };
    if (base === '6') return { tones: Math.abs(out) === 1 || Math.abs(into) === 1 ? figure([3, 6], down && next && pcDegree(key, next.bass) === '5' && !minor ? { 6: '#4' } : {}) : figure([3, 5]) };
    if (base === '7' && (d === '#7' || !minor)) return { tones: up ? figure([3, 5, 6]) : figure([3, 6]) };
    if (d === '7') return { tones: down ? figure([3, 6]) : figure([3, 5]) };
    return chordOf(h.bass, null, sig);
  });
}

const RELATED = (home) => [{ key: home, relation: home.mode === 'major' ? 'I' : 'i' }, ...Object.entries(RELATIONS[home.mode]).map(([relation, r]) => ({ key: { tonic: degreePc(home, r.degree), mode: r.mode }, relation })),
  { key: { tonic: home.tonic, mode: home.mode === 'major' ? 'minor' : 'major' }, relation: home.mode === 'major' ? 'i' : 'I' }];

/** Every key with at most seven signs. */
export const ALL_KEYS = ['major', 'minor'].flatMap((mode) => STEPS.flatMap((step) => [-1, 0, 1].map((alter) => ({ tonic: { step, alter }, mode })))).filter((k) => Math.abs(fifths(k)) <= 7);
/** A key outside the circle of relatives, named as on the Compose page, or by its degree. */
function farRelation(home, key) {
  const same = (r) => r.mode === key.mode && samePc(degreePc(home, r.degree), key.tonic), known = Object.entries(FAR_RELATIONS[home.mode]).find(([, r]) => same(r));
  if (known) return known[0];
  const n = (STEPS.indexOf(key.tonic.step) - STEPS.indexOf(home.tonic.step) + 7) % 7, shift = key.tonic.alter - degreePc(home, String(n + 1)).alter, roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][n];
  return (shift > 0 ? '♯'.repeat(shift) : '♭'.repeat(-shift)) + (key.mode === 'major' ? roman : roman.toLowerCase());
}
/** Local keys: the path that explains most notes with the fewest changes. weight(i) = how much an event counts. far: a chord that no related key can name opens the way to the nearest key that can (imported scores). */
export function localKeys(list, home, far = false) {
  const keys = RELATED(home), leading = (k) => degreePc(k, k.mode === 'major' ? '7' : '#7');
  const cost = (h, i, k) => {
    let c = 0;
    for (const pc of [h.bass, ...(h.tones ?? []).map((t) => t.pc)]) {
      const d = pcDegree(k, pc);
      if (d === null) { if (!far) return 50; c += pc === h.bass ? 900 : 60; continue; }
      if (/^[1-7]$/.test(d)) c += k.mode === 'minor' && d === '7' ? 0.6 : 0;
      else c += k.mode === 'minor' && (d === '#7' || d === '#6') ? 0.15 : 1.6;
    }
    const prev = list[i - 1], next = list[i + 1], tonic = samePc(h.bass, k.tonic), sounds = (x, pc) => x && [x.bass, ...(x.tones ?? []).map((t) => t.pc)].some((p) => samePc(p, pc));
    if (tonic && prev && samePc(prev.bass, degreePc(k, '5'))) c -= (prev.tones ? sounds(prev, leading(k)) : true) ? 2 : 0;
    if (tonic && prev && samePc(prev.bass, leading(k))) c -= 1.2;
    if (tonic && !next) c -= 1;
    return c;
  };
  if (far) list.forEach((h, i) => {
    if (keys.some((k) => cost(h, i, k.key) < 50)) return;
    const [best] = ALL_KEYS.map((key) => ({ key, c: cost(h, i, key) + 0.4 * Math.abs(fifths(key) - fifths(home)) })).sort((a, b) => a.c - b.c);
    if (!keys.some((k) => k.key.mode === best.key.mode && samePc(k.key.tonic, best.key.tonic))) keys.push({ key: best.key, relation: farRelation(home, best.key) });
  });
  const move = (a, b) => (a === b ? 0 : 2.6 + 0.4 * Math.abs(fifths(a.key) - fifths(b.key)));
  let layer = keys.map((k, j) => ({ total: cost(list[0], 0, k.key) + (j ? 4 : 0), path: [j] }));
  for (let i = 1; i < list.length; i++) {
    layer = keys.map((k, j) => { let best = null; layer.forEach((l, m) => { const t = l.total + move(keys[m], k); if (!best || t < best.total) best = { total: t, path: l.path }; }); return { total: best.total + cost(list[i], i, k.key), path: [...best.path, j] }; });
  }
  layer.forEach((l, j) => { if (j) l.total += 6; }); // the piece ends at home
  return layer.sort((a, b) => a.total - b.total)[0].path.map((j) => keys[j]);
}

/** Home key: the last bass note, and the mode that suits the signature (old signatures may lack one flat). */
export function homeKey(p) {
  const last = parsePiece(p).notes.findLast((n) => n.pitch).pitch, tonic = { step: last.step, alter: last.alter };
  const major = fifths({ tonic, mode: 'major' }), minor = fifths({ tonic, mode: 'minor' });
  return { tonic, mode: Math.abs(major - p.fifths) <= Math.abs(minor - p.fifths) ? 'major' : 'minor' };
}

/** One entry per chord: {start, dur, pitch, bass, tones, held, text}. */
function harmonies(p, parsed, home) {
  const sounding = [];
  for (const n of parsed.notes) { const l = sounding.at(-1); if (l?.tie && n.pitch && l.pitch && pcKey(l.pitch) === pcKey(n.pitch) && l.pitch.octave === n.pitch.octave) { l.dur += n.dur; l.tie = n.tie; } else sounding.push({ ...n }); }
  const out = readBass(sounding.filter((n) => n.pitch), new Map(parsed.figures.map((f) => [f.at, f.text])), { main: barTicks(p.metre), unit: unitOf(p.metre) * Q, sig: p.fifths, own: Boolean(p.given), end: parsed.length });
  out.forEach((h, i) => { h.dur = (out[i + 1]?.start ?? parsed.length) - h.start; });
  if (p.given ? p.given === 'octave' : !p.figures) { // single figures that the reader has set stand against the rule
    const bare = out.map((h) => ({ ...h, tones: h.text === null ? null : h.tones }));
    localKeys(bare, home, Boolean(p.given)).forEach((k, i) => { bare[i].key = k.key; });
    ruleOfTheOctave(bare, p.fifths).forEach((c, i) => { if (out[i].text === null) out[i].tones = c.tones; });
  }
  return out;
}

/** Patterns of the bass, as spans of harmonies [from, to] with the block that drills them. */
export function findPatterns(list) {
  const runs = [];
  // attacks only: held chords belong to their bass note
  const heads = list.map((h, i) => i).filter((i) => !i || !(samePc(list[i].bass, list[i - 1].bass))), move = (k) => { const d = dia(list[heads[k]].pitch) - dia(list[heads[k - 1]].pitch); return ((d % 7) + 7) % 7; };
  const last = (k) => (heads[k + 1] ?? list.length) - 1, numbers = (i) => new Set(list[i].tones.map((t) => t.n));
  const PAIRS = [['3,3', 'seq_fifths'], ['4,1', 'seq_romanesca'], ['5,1', 'seq_down3_up2'], ['2,6', 'seq_up3_down2'], ['4,4', 'seq_rising_fifths']];
  for (let k = 1; k < heads.length; k++) {
    for (const [pair, id] of PAIRS) {
      const [a, b] = pair.split(',').map(Number);
      let n = 0; while (k + n < heads.length && move(k + n) === (n % 2 ? b : a)) n++;
      if (n >= 4) runs.push({ from: heads[k - 1], to: last(k + n - 1), id, weight: n + 2 });
    }
    for (const dir of [1, 6]) {
      let n = 0; while (k + n < heads.length && move(k + n) === dir) n++;
      if (n < 3) continue;
      const span = { from: heads[k - 1], to: last(k + n - 1) }, inner = Array.from({ length: n + 1 }, (_, q) => k - 1 + q);
      const chain = (test) => inner.filter((q) => test(heads[q], last(q))).length >= 3;
      const id = dir === 6 && chain((i, j) => j > i && numbers(i).has(7) && numbers(j).has(6)) ? 'seq_step76' : dir === 1 && chain((i, j) => j > i && numbers(i).has(5) && numbers(j).has(6)) ? 'seq_step56'
        : dir === 6 && chain((i, j) => numbers(i).has(2) && j > i) ? 'sus_23' : dir === 1 ? 'ro_up' : 'ro_down';
      if (n === 3 && /^ro/.test(id)) continue; // four notes in a row are no scale yet, but a chain of suspensions is a pattern
      runs.push({ ...span, id, weight: n + (/^ro/.test(id) ? 0 : 3) });
    }
    // chains with a tied bass repeat the note, so the steps are counted from the 4/2 chords
    if (k + 2 < heads.length) { let q = k - 1, n = 0; while (q + 1 < heads.length && move(q + 1) === 6 && [...Array(last(q) - heads[q] + 1).keys()].some((x) => numbers(heads[q] + x).has(2))) { q++; n++; } if (n >= 3) runs.push({ from: heads[k - 1], to: last(q), id: 'sus_23', weight: n + 4 }); }
  }
  // cadences: 5 to 1 with the leading note
  for (let k = 1; k < heads.length; k++) {
    const i = heads[k], h = list[i], j = heads[k - 1], key = h.key, lead = key.mode === 'major' ? '7' : '#7';
    if (pcDegree(key, h.bass) !== '1' || pcDegree(key, list[j].bass) !== '5') continue;
    const stay = list.slice(j, i), named = (x, d) => x.tones.some((t) => samePc(t.pc, degreePc(key, d)));
    if (!stay.some((x) => named(x, lead))) continue;
    const long = stay.length, fourth = stay.some((x) => named(x, '1')), id = long >= 4 ? 'cad_double' : fourth ? 'cad_compound' : 'cad_simple';
    let from = j;
    for (let q = k - 2; q >= Math.max(0, k - 3); q--) { const d = pcDegree(key, list[heads[q]].bass); if (/^(4|#4|6|2|3)$/.test(d ?? '')) from = heads[q]; else break; }
    runs.push({ from, to: i, id, weight: (fourth ? 7 : 3) + (i === heads.at(-1) ? 20 : 0), cadence: true, strong: h.dur >= Q || i === heads.at(-1) });
  }
  // the weightiest first, overlaps of one chord are joins
  const taken = [];
  for (const r of runs.sort((a, b) => b.weight - a.weight || a.from - b.from)) if (!taken.some((t) => r.from < t.to && r.to > t.from)) taken.push(r);
  return taken.sort((a, b) => a.from - b.from);
}

/** @returns {{exercise: object, report: object, piece: object, forced: number}} */
export function buildPiece(id, { voicing = 0 } = {}) {
  const p = PIECE_BY_ID[id];
  if (!p) throw new Error(`no piece ${id}`);
  return build(p, { id: p.collection === 'fenaroli' ? `fenaroli-${id}` : id, title: collectionOf(p).name(p), piece: { id, figured: Boolean(p.figures) }, home: homeKey(p), parsed: parsePiece(p), ruled: !p.figures, voicing });
}

/** `p`: a piece of the library, or a clean Source, which is known by its `given`. A source may be anything: where no hand position is found, the bass and its figures stand alone. */
function build(p, { id, title, piece, home, parsed, ruled, voicing }) {
  const own = Boolean(p.given), list = harmonies(p, parsed, home), path = localKeys(list, home, own);
  list.forEach((h, i) => { h.key = path[i].key; h.relation = path[i].relation; });
  const degree = (key, pc) => pcDegree(key, pc);
  // chords
  const settings = { language: 'baroque', texture: { voices: 4, position: 'auto', handSpan: 'ninth' } };
  const strength = METRES[p.metre].slotStrength, slot = toNumber(METRES[p.metre].slot) * Q;
  const harmoniesOut = list.map((h, i) => ({ id: `h${i + 1}`, start: time(h.start), dur: time(h.dur), block: 0, key: h.key, bass: degree(h.key, h.bass), tones: h.tones.map((t) => degree(h.key, t.pc)).filter(Boolean), held: h.held, figures: [] }));
  const printed = new Map(list.map((h, i) => [i, h.text]));
  harmoniesOut.forEach((h, i) => {
    const text = printed.get(i);
    h.figures = text === '' ? [] : text === null ? (!ruled ? [] : figuresFor(h.key, h, harmoniesOut[i - 1], harmoniesOut[i + 1], home))
      : figuresOf(text);
  });
  const events = list.map((h, i) => ({ key: h.key, bass: harmoniesOut[i].bass, held: h.held, strength: strength[Math.floor(h.start / slot) % strength.length] ?? 1, start: false, block: 0,
    at: time(h.start), dur: time(h.dur), harmony: harmoniesOut[i], voicesMax: midi(h.pitch) >= 64 ? 3 : undefined,
    tones: h.tones.filter((t) => degree(h.key, t.pc)).map((t) => ({ degree: degree(h.key, t.pc), guide: false, dir: 0, optional: t.n === 5 && h.tones.some((x) => x.n === 7 || x.n === 9), ...(own ? { added: !t.printed, keep: t.printed } : {}) })) }));
  const alone = list.map((h) => midi(h.pitch) >= SOLO), bass = list.map((h, i) => (own ? { ...h.pitch, octave: Math.max(h.pitch.octave, 2) } : alone[i] ? { ...h.pitch, octave: h.pitch.octave - 1 } : h.pitch)), end = events.at(-1); // under a pedal note the hands stay where they are
  if (end.bass === '1' && voicing === 0) end.top = '1';
  // a source may begin in the middle of a suspension, and go on with one after a rest or a solo: it is not prepared there
  if (own) events.forEach((e, i) => { e.mute = alone[i]; if (!i || alone[i - 1] || p.silences.some((r) => r.to === list[i].start)) e.tones.forEach((t) => { t.free = true; }); });
  const first = Math.max(0, own ? alone.indexOf(false) : 0);
  const rules = voicing ? { [first]: { top: [events[first].tones[0], events[first].tones.at(-1), { degree: events[first].bass }][voicing - 1]?.degree } } : {};
  let r = null;
  const layers = [];
  for (let tries = 0; own || tries < 40; tries++) {
    r = solve(events, bass, settings, { soft: 60, rules, layers });
    if (r.voices) break;
    const e = events[r.failAt]; // no hand position holds all of it: fewer voices, then fewer tones
    if (e.top) delete e.top; else if (rules[r.failAt]) delete rules[r.failAt]; else if (e.tones.some((t) => t.keep)) e.tones.forEach((t) => { if (t.keep) t.short = true; t.keep = false; }); else if (!e.voicesMax) e.voicesMax = 3; else if (e.voicesMax === 3 && midi(bass[r.failAt]) >= 67) e.voicesMax = 2; else if (e.tones.some((t) => !t.optional)) (e.tones.findLast((t) => !t.optional && t.added) ?? e.tones.findLast((t) => !t.optional)).optional = true; else if (own && e.voicesMax > 2) e.voicesMax--; else if (own) { e.mute = true; events[r.failAt + 1]?.tones.forEach((t) => { t.free = true; }); } else break;
  }
  if (!r.voices) throw Object.assign(new Error(`no realisation at bar ${Math.floor(list[r.failAt].start / barTicks(p.metre)) + 1}`), { code: 'NO_SOLUTION' });
  alone.forEach((solo, i) => { if (solo) r.voices[i] = [null, null, null]; else if (alone[i - 1] || events[i - 1]?.mute) r.forced[i] = false; });
  // upper voices enter with the first chord
  const lead = list[0].start ? ['S', 'A', 'T'].map(() => [{ start: [0, 1], dur: time(list[0].start), pitch: null, harmony: null, role: 'rest' }]) : [];
  const notes = own ? layVoices(...withSilences(events, bass, r.voices, list, p.silences), ['S', 'A', 'T'], p.metre, lead, true) : layVoices(events, bass, r.voices, ['S', 'A', 'T'], p.metre, lead);
  const harmonyAt = (t) => harmoniesOut[list.findLastIndex((h) => h.start <= t)]?.id ?? null;
  notes.B = parsed.notes.map((n, i) => ({ id: `B${i + 1}`, start: time(n.start), dur: time(n.dur), pitch: n.pitch, tieStart: Boolean(n.tie && parsed.notes[i + 1]?.pitch), tieStop: Boolean(i && parsed.notes[i - 1].tie && n.pitch),
    harmony: harmonyAt(n.start), role: !n.pitch ? 'rest' : list.some((h) => h.start === n.start) ? 'chord' : 'passing' }));
  // form
  const patterns = findPatterns(list), blocks = [], length = parsed.length;
  const push = (from, to, id2, label) => blocks.push({ index: blocks.length, id: id2, variant: '', role: id2 ? 'drill' : 'filler', label, from, start: time(list[from].start), end: time(to), key: list[from].key, relation: list[from].relation, drilled: Boolean(id2), answerOf: null });
  let free = 0;
  const barOf = (t) => Math.floor(t / barTicks(p.metre)) + 1;
  const gap = (to) => { if (to <= free) return; const end = list[to]?.start ?? length, a = barOf(list[free].start), b = barOf(end - 1); push(free, end, '', a === b ? `Bar ${a}` : `Bars ${a} to ${b}`); };
  for (const t of patterns) { if (t.from < free && free >= t.to) continue; const from = Math.max(free, t.from); gap(from); push(from, t.to === list.length - 1 ? length : list[t.to].start, t.id, { ro_up: 'Rising scale', ro_down: 'Falling scale' }[t.id] ?? BLOCK_BY_ID[t.id].label + (/^cad/.test(t.id) ? ' cadence' : '')); free = t.to === list.length - 1 ? list.length : t.to; }
  gap(list.length);
  if (blocks.length) { blocks[0].start = [0, 1]; blocks.at(-1).end = time(length); }
  harmoniesOut.forEach((h, i) => { h.block = Math.max(0, blocks.findLastIndex((b) => b.from <= i)); });
  const keys = [];
  list.forEach((h, i) => { const l = keys.at(-1); if (l && l.key === h.key) l.end = time(h.start + h.dur); else keys.push({ key: h.key, relation: h.relation, start: i ? time(h.start) : [0, 1], end: time(h.start + h.dur), pivot: null, confirmedBy: null }); });
  const tempo = { '4/4': 66, '2/2': 60, '3/4': 72, '2/4': 60, '3/2': 66, '3/8': 84, '6/8': 48, '12/8': 48, '9/8': 48, '6/4': 40, '4/2': 60 }[p.metre];
  const exercise = { version: 1, id, title, settings: { ...settings, seed: 0, metre: p.metre, bars: parsed.bars, key: { tonic: home.tonic.step + (home.tonic.alter ? (home.tonic.alter > 0 ? '#' : 'b') : ''), mode: home.mode }, modulation: { enabled: false }, blocks: [] },
    attempt: 0, metre: p.metre, bars: parsed.bars, length: time(length), key: home, fifths: p.fifths, tempo: { beat: METRES[p.metre].beat, bpm: p.tempo ?? tempo }, piece,
    voices: ['S', 'A', 'T', 'B'].map((v) => ({ id: v, staff: v === 'B' ? 2 : 1 })), notes, harmonies: harmoniesOut, blocks: blocks.map(({ from, ...b }) => b), keys, plan: { frameBars: 0, items: [], dropped: [] } };
  // what the realisation could not solve by rule is said openly
  const findings = r.forced.flatMap((f, i) => (f && !alone[i] && !events[i].mute ? [{ rule: 'realisation', severity: 'warning', message: `The step into this chord breaks a voice-leading rule, bar ${Math.floor(list[i].start / barTicks(p.metre)) + 1}`, start: time(list[i].start), end: time(list[i].start + list[i].dur), voices: ['S'], notes: ['S', 'A', 'T'].map((v) => notes[v].find((n) => n.start.join() === time(list[i].start).join())?.id).filter(Boolean), block: harmoniesOut[i].block }] : []));
  const forced = findings.length;
  const tell = (i, text) => findings.push({ rule: 'realisation', severity: 'warning', message: `${text}, bar ${Math.floor(list[i].start / barTicks(p.metre)) + 1}`, start: time(list[i].start), end: time(list[i].start + list[i].dur), voices: ['S'], notes: notes.B.filter((n) => n.start.join() === time(list[i].start).join()).map((n) => n.id), block: harmoniesOut[i].block });
  if (own) events.forEach((e, i) => {
    if (alone[i]) return;
    if (e.mute) tell(i, 'No position of the hand was found for this chord');
    else if (e.tones.some((t) => t.short) && list[i].tones.some((t) => t.printed && t.n % 7 !== 1 && !r.numbers[i].has(((t.n - 1) % 7) + 1))) tell(i, 'Not every figure could be played in this chord');
  });
  return { exercise, report: { ok: true, errors: 0, warnings: findings.length, findings }, forced };
}
/** Where the bass rests for a bar or more the chords end with its last note. */
function withSilences(events, bass, voices, list, silences) {
  const out = [[], [], []], put = (...x) => out.forEach((l, k) => l.push(x[k]));
  events.forEach((e, i) => {
    const from = list[i].start, rest = silences.find((r) => r.from > from && r.from < from + list[i].dur);
    if (!rest) return put(e, bass[i], voices[i]);
    put({ ...e, dur: time(rest.from - from) }, bass[i], voices[i]);
    return put({ ...e, at: time(rest.from), dur: time(from + list[i].dur - rest.from) }, bass[i], [null, null, null]);
  });
  return out;
}

/** A Source in the form that `build` reads. */
function prepared(source) {
  const s = cleanSource(source), parsed = parsePiece(s);
  parsed.notes = inValues(parsed.notes, s.metre, Q);
  return { ...s, parsed, silences: longRests(parsed.notes, barTicks(s.metre)) };
}
const slug = (text) => text.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 60);
const fromSource = (p, voicing) => build(p, { id: slug(`${p.composer} ${p.title}`) || `import-${hash32(p.notes).toString(36)}`, title: [p.composer, p.title].filter(Boolean).join(': ') || 'Untitled', home: p.key, parsed: p.parsed, ruled: p.given === 'octave', voicing,
  piece: { kind: 'import', figured: p.given !== 'octave', given: p.given, composer: p.composer, firstBar: p.firstBar } });
/** An imported score as an exercise. Throws only for a source that is damaged (code DAMAGED_SOURCE). @returns {{exercise: object, report: object, forced: number}} */
export const buildSource = (source, { voicing = 0 } = {}) => fromSource(prepared(source), voicing);

export const ORIGINAL_PARTS = 'The original parts';
/** The upper parts of the score itself over the same bass and figures. They take the places of the highest voices, in their order; nobody judges them. */
function originalParts(p, exercise) {
  const order = ['S', 'A', 'T'], given = [...p.upper].sort((a, b) => order.indexOf(a.voice) - order.indexOf(b.voice)), { harmonies: H } = exercise, notes = {}, voices = [];
  const starts = H.map((h) => Math.round(toNumber(h.start) * Q)), pcs = H.map((h) => new Set([h.bass, ...h.tones].map((d) => pcKey(degreePc(h.key, d)))));
  given.forEach((u, k) => {
    const id = order[k], list = inValues(parsePiece({ metre: p.metre, notes: u.notes }).notes, p.metre, Q), high = list.filter((n) => n.pitch).map((n) => midi(n.pitch)), mean = high.reduce((a, b) => a + b, 0) / high.length;
    voices.push({ id, staff: id === 'T' && mean < 55 ? 2 : 1 }); // a low tenor is read in the lower staff
    let i = -1;
    notes[id] = list.map((n, j) => { while (starts[i + 1] <= n.start) i++; return { id: `${id}${j + 1}`, start: time(n.start), dur: time(n.dur), pitch: n.pitch, tieStart: n.tie, tieStop: Boolean(j && list[j - 1].tie), harmony: H[i]?.id ?? null, role: !n.pitch ? 'rest' : i < 0 || pcs[i].has(pcKey(n.pitch)) ? 'chord' : 'passing' }; });
  });
  const count = given.length + 1;
  return { label: ORIGINAL_PARTS, exercise: { ...exercise, settings: { ...exercise.settings, texture: { ...exercise.settings.texture, voices: count } }, voices: [...voices, { id: 'B', staff: 2 }], notes: { ...notes, B: exercise.notes.B }, piece: { ...exercise.piece, original: true } }, report: { ok: true, errors: 0, warnings: 0, findings: [] } };
}
/** As buildWithVoicings. The original parts, if there are any, are always the first of the other versions, so that a saved choice still finds them. */
export function buildSourceWithVoicings(source) {
  const p = prepared(source), first = fromSource(p, 0);
  return { ...first, voicings: [...(p.upper ? [originalParts(p, first.exercise)] : []), ...otherVoicings(first, (voicing) => fromSource(p, voicing))] };
}

const NAMES = ['As suggested', 'Another position', 'A third position', 'A fourth position'];
/** The piece with other upper voices over the same bass. */
export function buildWithVoicings(id) {
  const first = buildPiece(id);
  return { ...first, voicings: otherVoicings(first, (voicing) => buildPiece(id, { voicing })) };
}
function otherVoicings(first, make) {
  const seen = new Set(), text = (x) => JSON.stringify(x.notes.S.map((n) => n.pitch)), voicings = [];
  seen.add(text(first.exercise));
  for (const voicing of [1, 2, 3]) {
    let other; try { other = make(voicing); } catch { continue; }
    if (!seen.has(text(other.exercise))) { seen.add(text(other.exercise)); voicings.push({ label: NAMES[voicings.length + 1], exercise: other.exercise, report: other.report }); }
  }
  return voicings;
}
/** Ids of the patterns this program finds in the bass of a piece. */
export function patternsOf(p) {
  const home = homeKey(p), list = harmonies(p, parsePiece(p), home), path = localKeys(list, home);
  list.forEach((h, i) => { h.key = path[i].key; });
  return [...new Set(findPatterns(list).map((x) => x.id))];
}
export const nextPiece = (id) => PIECES[(PIECES.findIndex((p) => p.id === id) + 1) % PIECES.length].id;
const soundOf = (name) => (midi({ step: name[0], alter: name.endsWith('#') ? 1 : name.length > 1 ? -1 : 0, octave: 4 }) + 12) % 12;
/** Settings that drill the patterns of a piece in its key. `only` = one pattern. */
export function drillSettings(exercise, only = null) {
  const mode = exercise.key.mode, count = new Map();
  for (const b of exercise.blocks) if (BLOCK_BY_ID[b.id]?.modes.includes(mode)) count.set(b.id, (count.get(b.id) ?? 0) + 1);
  const ids = only && count.has(only) ? [only] : [...count].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id);
  if (!ids.length) return null;
  const metre = { '2/4': '4/4', '3/8': '3/4', '3/2': '3/4', '9/8': '12/8', '6/4': '3/4', '4/2': '2/2' }[exercise.metre] ?? exercise.metre;
  return { language: 'baroque', style: metre === '12/8' || metre === '6/8' ? 'siciliana' : 'strict', key: { ...exercise.settings.key, tonic: TONICS[mode].includes(exercise.settings.key.tonic) ? exercise.settings.key.tonic : TONICS[mode].find((t) => soundOf(t) === soundOf(exercise.settings.key.tonic)) }, metre, bars: 16, blocks: ids.map((id) => ({ id, weight: 2 })) };
}
