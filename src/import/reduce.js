// Score + what the reader chose -> Source: the bass, its bars, its figures. SPEC-IMPORT.md, sections 1, 3 and 4.
// A printed continuo is taken as it stands. Only where the page of a score is ambiguous (an accidental in the wrong row) do the sounding parts decide.
import { chordOf } from '../library/build.js';
import { METRES, usableMetre } from '../shared/constants.js';
import { toNumber } from '../shared/fraction.js';
import { STEPS, midi, pitchName, samePc, signatureAlter } from '../shared/pitch.js';
import { GRID, barTicks, brokenChords, chordsOf, figureText, joinTies, meaning, readChords, unitTicks, writeFigures } from './harmony.js';
import { keyOf } from './key.js';
import { ImportError } from './notices.js';
import { TICKS } from './read-score.js';

const MOST_BARS = 96, LONG = 48, SUGGESTED = 32, LOWEST = 'lowest';
const SAME_METRE = { '4/8': '2/4', '8/8': '4/4', '8/4': '4/2', '2/1': '4/2', '12/4': '12/8' };
const metreOf = (bar) => (usableMetre(bar.metre) ? bar.metre : SAME_METRE[bar.metre] && barTicks(SAME_METRE[bar.metre]) === metreTicks(bar.metre) ? SAME_METRE[bar.metre] : null);
const metreTicks = (metre) => { const [n, d] = metre.split('/').map(Number); return (n * 4 * TICKS) / d; };
/** How many bars of the source one bar of the score makes; 0: it cannot be fitted in. */
const bars = (bar) => { const k = bar.length / metreTicks(bar.metre); return k <= 1 ? 1 : Math.abs(k - Math.round(k)) < 1e-3 ? Math.round(k) : 0; };
const mean = (notes) => notes.reduce((s, n) => s + midi(n.pitch) * n.dur, 0) / (notes.reduce((s, n) => s + n.dur, 0) || 1);
const lowStaff = (part) => part.notes.filter((n) => n.staff === Math.max(...part.notes.map((m) => m.staff)));

// ---- the bass ----
/**
 * The lowest line: at every attack the lowest note that sounds. Chords that only fill in after the beat (waltz, march) are no bass; there the bass note goes on. `given`: a printed continuo, where every note stays.
 * @returns {{start, dur, pitch, tieStart, tieStop, filled?: boolean}[]}
 */
export function lowestLine(notes, metre = '4/4', offset = 0, given = false) {
  const main = metreTicks(metre), strong = (t) => { const p = (((t - offset) % main) + main) % main; return p === 0 ? 2 : p % (main / 2) === 0 ? 1 : 0; };
  const list = [...notes].sort((a, b) => a.start - b.start || midi(a.pitch) - midi(b.pitch)), out = [];
  for (let i = 0; i < list.length;) {
    const t = list[i].start, group = []; while (i < list.length && list[i].start === t) group.push(list[i++]);
    const low = group[0], last = out.at(-1), lasts = last && last.start + last.dur;
    if (last && lasts > t && midi(last.pitch) < midi(low.pitch)) continue;
    const pitches = new Set(group.map((n) => midi(n.pitch)));
    if (!given && last && pitches.size > 1 && !low.tieStop && midi(low.pitch) - midi(last.pitch) >= 7 && (last.chord ?? 1) === 1 && strong(t) < strong(last.start) && t - last.start < main && lasts >= t - TICKS * 1.5) { last.dur = Math.max(last.dur, t + low.dur - last.start); last.filled = true; last.tieStart = false; continue; }
    if (last && lasts > t) { last.dur = t - last.start; last.tieStart = false; }
    out.push({ start: t, dur: low.dur, pitch: low.pitch, tieStart: low.tieStart, tieStop: low.tieStop, chord: pitches.size });
  }
  // where the lowest note ends and others go on: a long one becomes the bass, over a short one the bass goes on
  const whole = [];
  out.forEach((n, i) => {
    whole.push(n);
    const end = n.start + n.dur, next = out[i + 1]?.start ?? Infinity;
    if (next <= end) return;
    const held = list.filter((m) => m.start < end && m.start + m.dur > end).sort((a, b) => midi(a.pitch) - midi(b.pitch))[0];
    if (!held) return;
    const until = Math.min(next, held.start + held.dur);
    if (until - end >= TICKS && midi(held.pitch) - midi(n.pitch) < 12) whole.push({ start: end, dur: until - end, pitch: held.pitch, tieStart: held.tieStart && until === held.start + held.dur, tieStop: false }); else n.dur = until - n.start;
  });
  return whole;
}
/** A keyboard left hand that breaks its chords (Alberti bass): the lowest note of each is the bass, if it comes first. */
function unbroken(line, metre, offset) {
  const moved = line.map((n) => ({ ...n, start: n.start - offset })), out = new Map(), hands = [];
  for (const c of brokenChords(moved, metre, true)) {
    const [low, ...rest] = c.notes, i = moved.indexOf(low), end = Math.max(...c.notes.map((n) => n.start + n.dur));
    if (low.start !== c.from || rest.some((n) => midi(n.pitch) < midi(low.pitch))) continue;
    hands.push({ from: low.start + offset, to: end + offset });
    for (let k = 0; k < c.notes.length; k++) out.set(i + k, null);
    const last = [...out].findLast(([k, n]) => k < i && n)?.[1];
    if (last && last.start + last.dur === low.start + offset && samePc(last.pitch, low.pitch) && midi(last.pitch) === midi(low.pitch) && Math.floor((last.start - offset) / metreTicks(metre)) === Math.floor(low.start / metreTicks(metre))) { last.dur += end - low.start; continue; }
    out.set(i, { ...line[i], dur: end - low.start, tieStart: false, tieStop: false, filled: true });
  }
  return { line: line.flatMap((n, i) => (!out.has(i) ? [n] : out.get(i) ? [out.get(i)] : [])), hands };
}
function bassOf(score, id, metre, offset) {
  const part = score.parts.find((p) => p.id === id);
  if (!part) return { line: lowestLine(score.parts.flatMap((p) => p.notes), metre, offset), hands: [] };
  const line = lowestLine(lowStaff(part), metre, offset, part.figures.length > 0);
  return part.staves > 1 && !part.figures.length ? unbroken(line, metre, offset) : { line, hands: [] };
}

// ---- what there is to choose ----
const NAMES = /continuo|\bb\.? ?c\.?\b|basso|bass|cello|cembalo|violone|organo?|orgel|pedal|harpsichord|klavier|piano|theorb|kontrabass|fagott/i;
const parts = (score) => score.parts.filter((p) => p.notes.length);
/** Stretches of one metre and one signature. */
function sections(score) {
  const out = [];
  score.bars.forEach((b, i) => {
    const l = out.at(-1), metre = metreOf(b), fits = bars(b), why = !metre ? { code: 'metre', what: b.metre, bar: b.number } : !fits ? { code: 'rhythm', bar: b.number } : null;
    if (l && l.metre === b.metre && l.fifths === b.fifths && l.why?.code === why?.code) l.to = i; else out.push({ from: i, to: i, metre: b.metre, fifths: b.fifths, usable: !why, ...(why && { why }) });
  });
  return out;
}
const within = (score, s, notes) => { const from = score.bars[s.from].start, last = score.bars[s.to], to = last.start + last.length; return notes.filter((n) => n.start >= from && n.start < to); };

/** @returns what the dialog offers, and the suggestion; SPEC-IMPORT.md, section 3 */
export function describe(score) {
  const all = parts(score), figured = all.filter((p) => p.figures.some((f) => f.figures.length));
  const line = new Map(all.map((p) => [p.id, lowStaff(p)])), height = new Map(all.map((p) => [p.id, mean(line.get(p.id))]));
  const spread = (p) => line.get(p.id).reduce((s, n) => s + n.dur, 0) / (score.length || 1);
  const rank = (p) => (p.figures.some((f) => f.figures.length) ? -1000 - p.figures.length / 10 : 0) + height.get(p.id) - (NAMES.test(p.name) ? 4 : 0) + (spread(p) < 0.4 ? 15 : 0);
  const sorted = [...all].sort((a, b) => rank(a) - rank(b)), best = sorted[0], lowest = lowestLine(all.flatMap((p) => p.notes));
  // the lowest sounding note is the bass where no part has it most of the time: canons, fugues for keyboard on several staves, a bass that rests
  const own = new Set(lowestLine(line.get(best?.id) ?? []).map((n) => `${n.start} ${midi(n.pitch)}`)), share = lowest.length ? lowest.reduce((s, n) => s + (own.has(`${n.start} ${midi(n.pitch)}`) ? n.dur : 0), 0) / lowest.reduce((s, n) => s + n.dur, 0) : 1;
  const useLowest = !figured.length && all.length > 1 && share < 0.8;
  const basses = sorted.map((p) => ({ id: p.id, label: p.name || p.id, figured: figured.includes(p), likely: p === best && !useLowest }));
  if (all.length > 1) basses.splice(useLowest ? 0 : Math.max(1, figured.length), 0, { id: LOWEST, label: 'The lowest sounding note', figured: false, likely: useLowest });
  const list = sections(score), bass = basses[0]?.id ?? LOWEST, its = line.get(bass) ?? all.flatMap((p) => p.notes), marks = figured.includes(best) ? best.figures.filter((f) => f.figures.length) : [];
  for (const s of list) if (s.usable && !within(score, s, its).length) { s.usable = false; s.why = { code: 'no-bass' }; }
  const size = (s) => (s.usable ? (s.to - s.from + 1) * (marks.length && !within(score, s, marks).length ? 0.1 : 1) : -1), chosen = list.reduce((a, b) => (size(b) > size(a) * (a === list[0] ? 1.5 : 1) ? b : a), list[0] ?? { from: 0, to: 0 });
  let start = chosen.from;
  if (chosen.usable && !within(score, { from: start, to: Math.min(chosen.to, start + SUGGESTED - 1) }, its).length) while (start < chosen.to && !within(score, { from: start, to: start }, its).length) start++; // the bass enters after the first excerpt
  const wide = chosen.to - start + 1, others = all.some((p) => p.id !== bass && within(score, chosen, p.notes).length) || within(score, chosen, all.flatMap((p) => p.notes)).length > its.length * 1.2;
  return { title: score.title, composer: score.composer, basses, sections: list,
    suggested: { bass, from: start, to: wide > LONG ? phraseEnd(score, start, start + SUGGESTED - 1) : chosen.to, figures: figured.length ? 'printed' : others ? 'parts' : 'octave', key: null, edits: {} } };
}
/** 32 bars, or a few less if a rest or long note of the whole ends there. */
function phraseEnd(score, from, to) {
  const all = score.parts.flatMap((p) => p.notes), close = (i) => { const b = score.bars[i], end = b.start + b.length, last = all.filter((n) => n.start >= b.start && n.start < end); return last.length && last.every((n) => n.start <= b.start + b.length / 2 && !n.tieStart) && new Set(last.map((n) => n.start)).size <= 2; };
  for (let i = to; i > to - 8 && i > from; i--) if (close(i)) return i;
  return to;
}

// ---- the excerpt ----
/** Time in the score -> time in the source, whose bars are all full: what a first bar lacks is rests before it, what another bar lacks is rests after it. */
function excerpt(score, from, to) {
  const metre = metreOf(score.bars[from]), full = barTicks(metre), map = [], numbers = [];
  let at = 0;
  for (let i = from; i <= to; i++) {
    const b = score.bars[i], k = bars(b);
    if (metreOf(b) !== metre) throw new ImportError('metre', { what: b.metre, bar: b.number });
    if (!k) throw new ImportError('rhythm', { bar: b.number });
    const gap = k * full - b.length, pad = (i === from || b.upbeat) && gap > 0 ? gap : 0;
    map.push({ start: b.start, end: b.start + b.length, to: at + pad });
    for (let q = 0; q < k; q++) numbers.push(b.number);
    at += k * full;
  }
  const place = (t) => { const m = map.find((x) => t >= x.start && t < x.end); return m ? m.to + t - m.start : null; };
  const take = (notes) => notes.flatMap((n) => { const t = place(n.start); return t === null ? [] : [{ ...n, start: t }]; });
  return { metre, full, length: at, numbers, place, take };
}

// ---- the bass in values that can be printed ----
const onGrid = (t) => Math.abs(t / GRID - Math.round(t / GRID)) < 0.02;
/** Notes off the grid (triplets, very short ones) give their time to the note before them; the first note after a rest moves to the middle of the beat. */
function toGrid(bass) {
  const out = [], changed = [];
  for (const n of bass) {
    const last = out.at(-1), end = last ? last.start + last.dur : 0;
    if (!onGrid(n.start)) {
      changed.push(n.start);
      if (last && n.start - end < GRID) { last.dur = Math.max(last.dur, n.start + n.dur - last.start); last.tieStart = false; continue; }
      const stop = n.start + n.dur, later = Math.ceil(n.start / (TICKS / 2)) * (TICKS / 2), start = Math.max(end, later < stop ? later : Math.floor(n.start / GRID) * GRID);
      if (stop > start) out.push({ ...n, start, dur: stop - start, tieStop: false });
    } else out.push({ ...n });
  }
  out.forEach((n, i) => {
    n.start = Math.round(n.start / GRID) * GRID;
    const next = out[i + 1] ? Math.round(out[i + 1].start / GRID) * GRID : Infinity, end = n.start + n.dur;
    if (!onGrid(end) && !changed.includes(n.start) && Math.abs(next - end) >= GRID) changed.push(n.start);
    n.dur = Math.min(next, Math.max(n.start + GRID, Math.round(end / GRID) * GRID)) - n.start;
  });
  return { notes: out.filter((n) => n.dur > 0), changed };
}
/** Notes -> text of the source. Nothing crosses a bar line but by a tie. */
function notesText(notes, full, length) {
  const list = Array.from({ length: length / full }, () => []), rest = (from, to) => { while (from < to) { const i = Math.floor(from / full), cut = Math.min(to, (i + 1) * full); list[i].push(`r:${(cut - from) / GRID}`); from = cut; } };
  let at = 0;
  notes.forEach((n, k) => {
    rest(at, n.start);
    const end = n.start + n.dur, next = notes[k + 1], tied = n.tieStart && next?.start === end && midi(next.pitch) === midi(n.pitch) && samePc(next.pitch, n.pitch);
    for (let t = n.start; t < end;) { const i = Math.floor(t / full), cut = Math.min(end, (i + 1) * full); list[i].push(`${pitchName(n.pitch)}:${(cut - t) / GRID}${cut < end || tied ? '~' : ''}`); t = cut; }
    at = end;
  });
  rest(at, length);
  return list.map((l) => l.join(' ')).join('|');
}
function figuresText(figures, full, length) {
  const list = Array.from({ length: length / full }, () => []);
  for (const [t, text] of [...figures].sort((a, b) => a[0] - b[0])) list[Math.floor(t / full)]?.push(`${(t % full) / GRID}=${text}`);
  return figures.size ? list.map((l) => l.join(' ')).join('|') : '';
}

// ---- printed figures ----
const SIGNS = { '-2': 'bb', '-1': 'b', 0: 'n', 1: '#', 2: '##' };
const written = (f) => `${f.accidental === null ? '' : SIGNS[f.accidental]}${f.number ?? ''}`;
/** One printed figure -> text of the source. `sounds(step, alter)`: does another part have this note over it? */
function printedText(figures, bass, sig, sounds) {
  const list = figures.map((f) => ({ ...f, number: f.number === null ? null : f.number === 1 ? 8 : f.number > 9 ? f.number - 7 : f.number }));
  const stepOf = (f) => STEPS[(STEPS.indexOf(bass.step) + (f.number ?? 3) - 1) % 7];
  for (const f of [...list]) {
    if (f.accidental === null) continue;
    const step = stepOf(f), plain = signatureAlter(sig, step);
    if (f.stroke) { // the stroke through a 5 is read as diminished; where the raised one sounds instead, it is raised
      if (f.stroke === 'slash' && f.number === 5 && !sounds(step, f.accidental) && sounds(step, f.accidental + 1)) f.accidental += 1;
      continue;
    }
    // old prints raise a flattened step by a sharp and lower a sharpened one by a flat
    if (f.accidental * plain === -1 && !(sounds(step, f.accidental) && !sounds(step, 0))) f.accidental = 0;
    // "7#" for 7 and a major third
    if (f.accidental >= 0 && (f.number === 5 || f.number === 7) && !list.some((g) => (g.number ?? 3) === 3) && !sounds(step, f.accidental)) {
      const third = STEPS[(STEPS.indexOf(bass.step) + 2) % 7], to = f.accidental === 1 && signatureAlter(sig, third) === -1 ? 0 : f.accidental;
      if (to !== signatureAlter(sig, third) && sounds(third, to)) { f.accidental = null; list.push({ number: null, accidental: to }); }
    }
  }
  const seen = new Set();
  return list.filter((f) => !seen.has(f.number ?? 3) && seen.add(f.number ?? 3)).slice(0, 6).map(written).join('/');
}
function printed(part, x, bass, upper, sig) {
  const out = new Map(), sounding = (t, until) => upper.filter((n) => n.start < until && n.start + n.dur > t), entries = x.take(part.figures).map((f) => ({ ...f, start: Math.round(f.start / GRID) * GRID })).sort((a, b) => a.start - b.start);
  entries.forEach((f, i) => {
    const note = bass.find((n) => n.start <= f.start && n.start + n.dur > f.start) ?? bass.find((n) => n.start > f.start);
    if (!note) return;
    if (f.hold) { // the chord before goes on: written out only where the reader would strike a new one
      const before = readChords(bass, out, x.metre, sig), last = before.findLast((h) => h.start < f.start), now = before.find((h) => h.start === f.start), pc = { step: note.pitch.step, alter: note.pitch.alter };
      if (!last || !now || meaning(now) === meaning(last)) return;
      const tones = [last.bass, ...last.tones.map((t) => t.pc)].filter((p, k, l) => !samePc(p, pc) && l.findIndex((q) => samePc(p, q)) === k).map((p) => ({ n: ((STEPS.indexOf(p.step) - STEPS.indexOf(pc.step) + 7) % 7) + 1, pc: p }));
      const text = figureText(pc, tones, sig) ?? tones.map((t) => t.n).filter((n) => n > 1).sort((a, b) => b - a).join('/');
      if (text) out.set(f.start, text);
      return;
    }
    const until = Math.min(entries[i + 1]?.start ?? Infinity, note.start + note.dur > f.start ? note.start + note.dur : Infinity), heard = sounding(f.start, until);
    const text = printedText(f.figures, note.pitch, sig, (step, alter) => heard.some((n) => n.pitch.step === step && n.pitch.alter === alter));
    if (text) out.set(f.start, text);
  });
  // A short note on the beat without a figure, which could belong to the chord before or carry a triad of its own: the parts tell. The empty text is a triad and prints nothing.
  const unit = unitTicks(x.metre);
  for (const n of bass) {
    if (n.start % unit || n.dur >= unit || out.has(n.start)) continue;
    const last = readChords(bass, out, x.metre, sig).findLast((h) => h.start <= n.start), pc = { step: n.pitch.step, alter: n.pitch.alter }, heard = sounding(n.start, n.start + 1).map((m) => m.pitch);
    if (!last || last.start === n.start || samePc(last.bass, pc) || !heard.length) continue;
    const has = (bassNote, tones) => heard.every((p) => samePc(p, bassNote) || tones.some((t) => samePc(t.pc, p))), plain = chordOf(pc, null, sig).tones;
    if (!has(last.bass, last.tones) && has(pc, plain)) out.set(n.start, plain.some((t) => t.n === 6) ? '6' : '');
  }
  return out;
}

// ---- corrections by the reader ----
const MARK = /^(##|bb|[#bn])?(\d{1,2})?$/;
/** What somebody types ("6 5", "65", "6#", "♯", "4+") -> figures of the source; null: no figures. '' is the plain triad. */
export function typedFigure(text) {
  if (typeof text !== 'string' || text.length > 40) return null;
  const marks = text.replace(/♯|\+/g, '#').replace(/♭/g, 'b').replace(/[♮h]/g, 'n').replace(/𝄪|x/g, '##').replace(/𝄫/g, 'bb').trim().split(/[\s/,;]+/).filter(Boolean).flatMap((m) => {
    const back = /^(\d)(##|bb|[#bn])$/.exec(m), joined = /^(##|bb|[#bn])?(\d{2,4})(##|bb|[#bn])?$/.exec(m);
    return back ? [back[2] + back[1]] : joined ? [...joined[2]].map((d, i) => (i ? '' : joined[1] ?? '') + d).concat(joined[3] ?? []) : [m];
  });
  const seen = new Set();
  for (const m of marks) { const [, sign, n] = MARK.exec(m) ?? [], number = Number(n ?? 3); if ((!sign && !n) || number < 2 || number > 9 || seen.has(number)) return null; seen.add(number); }
  return marks.length > 5 ? null : marks.sort((a, b) => Number(/\d/.exec(b)?.[0] ?? 3) - Number(/\d/.exec(a)?.[0] ?? 3)).join('/');
}

// ---- the original upper parts ----
/** The other parts as at most three single lines, if they are so few and so simple; otherwise nothing. Lines that only double the bass or each other are left out. */
function upperParts(lines, bass, x) {
  const use = [];
  const doubles = (a, b) => { let hit = 0, all = 0, k = 0; for (const n of a) { all += n.dur; while (k && b[k].start > n.start) k--; for (let i = k; i < b.length && b[i].start < n.start + n.dur; i++) { k = i; if (midi(b[i].pitch) % 12 === midi(n.pitch) % 12) hit += Math.max(0, Math.min(n.start + n.dur, b[i].start + b[i].dur) - Math.max(n.start, b[i].start)); } } return hit >= all * 0.85; };
  for (const notes of lines) {
    if (!notes.length || doubles(notes, bass)) continue;
    const twin = use.findIndex((u) => doubles(notes, u) && doubles(u, notes));
    if (twin >= 0) continue;
    use.push(notes);
  }
  if (!use.length || use.length > 3) return null;
  for (const notes of use) for (let i = 0; i < notes.length; i++) { const n = notes[i], next = notes[i + 1]; if (!onGrid(n.start) || !onGrid(n.start + n.dur) || (next && next.start < n.start + n.dur) || n.dur < GRID) return null; }
  return use.sort((a, b) => mean(b) - mean(a)).map((notes, i) => ({ voice: ['S', 'A', 'T'][i], notes: notesText(notes, x.full, x.length) }));
}

/** The excerpt as `reduce` and tools/compare-figures.mjs read it: the bass, what else sounds, and the place of everything in the source. */
export function material(score, options) {
  const from = Math.max(0, options.from | 0), to = Math.min(score.bars.length - 1, options.to ?? score.bars.length - 1), notices = [];
  if (!(from <= to)) throw new ImportError('no-bass');
  const first = score.bars[from], sig = first.fifths;
  let x = excerpt(score, from, to), last = to;
  if (x.length / x.full > MOST_BARS) { while (last > from && excerpt(score, from, last).length / x.full > MOST_BARS) last--; x = excerpt(score, from, last); notices.push({ code: 'too-long', n: MOST_BARS }); }
  if (score.bars.slice(from, last + 1).some((b) => b.fifths !== sig)) notices.push({ code: 'signature-changes' });
  const part = score.parts.find((p) => p.id === options.bass), found = bassOf(score, options.bass, first.metre, first.start), own = x.take(found.line), { notes: bass, changed } = toGrid(own), barOf = (t) => x.numbers[Math.min(x.numbers.length - 1, Math.floor(t / x.full))];
  if (!bass.length) throw new ImportError('no-bass');
  if (changed.length) notices.push({ code: 'bass-simplified', n: new Set(changed.map(barOf)).size, bar: barOf(changed[0]) });
  if (own.some((n) => n.filled)) notices.push({ code: 'bass-goes-on', bar: barOf(own.find((n) => n.filled).start) });
  // everything else that sounds
  const name = (n) => `${n.start} ${pitchName(n.pitch)}`, mine = new Set(own.map(name)), line = joinTies(bass.map((n) => ({ ...n, line: 'bass' }))), lines = new Map();
  const hands = found.hands.map((h) => ({ from: x.place(h.from), to: x.place(h.from) + h.to - h.from })).filter((h) => h.from !== null), low = part ? new Set(lowStaff(part).map((n) => n.staff)) : null;
  for (const p of score.parts) for (const n of x.take(p.notes)) {
    if ((p === part || !part) && mine.delete(name(n))) continue;
    const id = `${p.id}/${n.staff}/${n.voice}`; let hand; (lines.get(id) ?? lines.set(id, []).get(id)).push({ ...n, line: id, ...(p === part && hands.length && low.has(n.staff) && (hand = hands.find((h) => n.start >= h.from && n.start < h.to)) && { hand }) });
  }
  const upper = [...lines.values()].flatMap(joinTies).sort((a, b) => a.start - b.start || midi(a.pitch) - midi(b.pitch));
  const key = keyOf({ bass: line, upper, fifths: sig, mode: first.mode, whole: last === score.bars.length - 1, start: from === 0 });
  return { x, sig, key, part, bass, line, upper, lines: [...lines.values()], barOf, notices, first, from, figures: part ? printed(part, x, line, upper, sig) : new Map() };
}

/**
 * @param {object} score from readScore @param {object} options what describe suggested, as the reader changed it
 * @returns {{source: object, notices: object[], chords: {at: string, bar: number, text: string, printed: boolean}[]}} chords: every chord of the bass, `at` is the place for `options.edits`
 */
export function reduce(score, options) {
  const { x, sig, part, bass, line, upper, lines, barOf, notices, first, from, ...m } = material(score, options);
  const wanted = options.key?.tonic && options.key?.mode ? options.key : null;
  let given = ['printed', 'parts', 'octave'].includes(options.figures) ? options.figures : 'parts', figures = new Map();
  if (given === 'printed' && !part?.figures.length) { given = 'parts'; notices.push({ code: 'no-printed-figures' }); }
  if (given === 'parts' && !upper.length) { given = 'octave'; notices.push({ code: 'only-a-bass' }); }
  if (given === 'printed') { figures = m.figures; if (!figures.size) notices.push({ code: 'no-figures-here' }); }
  if (given === 'parts') figures = writeFigures(line, chordsOf({ bass: line, upper, metre: x.metre, fifths: sig }), x.metre, sig);
  const fixed = new Set(given === 'printed' ? [...figures].filter(([, text]) => text).map(([t]) => t) : []);
  for (const [place, typed] of Object.entries(options.edits ?? {})) {
    const at = /^(\d{1,4}):(\d{1,3})$/.exec(place), t = at && Number(at[1]) * x.full + Number(at[2]) * GRID, text = typedFigure(typed), known = at && Number(at[2]) * GRID < x.full && t < x.length && t >= bass[0].start;
    if (!known || text === null) { notices.push({ code: 'figure-refused', what: String(typed).slice(0, 20), ...(known && { bar: barOf(t) }) }); continue; }
    figures.set(t, text); fixed.delete(t);
  }
  const key = wanted ?? m.key;
  const beat = toNumber(METRES[x.metre].beat), number = Number.parseInt(first.number, 10), originals = upperParts(lines, line, x);
  const source = { version: 1, title: score.title, composer: score.composer, metre: x.metre, fifths: sig, key: { tonic: key.tonic, mode: key.mode }, notes: notesText(bass, x.full, x.length), figures: figuresText(figures, x.full, x.length), given,
    firstBar: Number.isInteger(number) ? number : from + 1, ...(score.tempo ? { tempo: Math.round(score.tempo / beat) } : {}), ...(originals ? { upper: originals } : {}) };
  const placeOf = (t) => `${Math.floor(t / x.full)}:${(t % x.full) / GRID}`;
  const chords = [...new Set([...readChords(line, figures, x.metre, sig).map((h) => h.start), ...figures.keys()])].sort((a, b) => a - b).map((t) => ({ at: placeOf(t), bar: Number.parseInt(barOf(t), 10) || source.firstBar + Math.floor(t / x.full), text: figures.get(t) ?? '', printed: fixed.has(t) }));
  return { source, notices, chords };
}
