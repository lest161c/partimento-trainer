// The analysis of a piece that was not composed here: keys with their common chords, patterns, what lies between them, and the form.
// It gives the same fields a composed exercise has, so the page tells both in the same way. SPEC-LIBRARY.md, "Analysis".
import { METRES } from '../shared/constants.js';
import { frac, toNumber as num } from '../shared/fraction.js';
import { dia, midi, pcDegree, degreePc } from '../shared/pitch.js';
import { MELODY_BY_ID } from './melody.js';
import { readPatterns } from './recognise.js';

const E = 1e-6, time = (q) => frac(Math.round(q * 192), 192);
const plain = (letter) => letter.replaceAll("'", '');
const letterOf = (i) => String.fromCharCode(65 + (i % 26));
/** Sounding notes of a voice, ties joined: {q0, q1, pitch}. */
const line = (notes) => notes.reduce((out, n) => { const q0 = num(n.start), q1 = q0 + num(n.dur), l = out.at(-1); if (!n.pitch) return out; if (n.tieStop && l && Math.abs(l.q1 - q0) < E) l.q1 = q1; else out.push({ q0, q1, pitch: n.pitch }); return out; }, []);

// ---- Form of a melody: phrases that bring back an earlier one get its letter, with a stroke if something has changed.

/** Share of the time in which two phrases have the same note, counted from their beginnings; `half` looks at the first half only. */
function alike(a, b, half = false) {
  const length = Math.min(a.length, b.length) / (half ? 2 : 1), at = (p, t) => p.notes.find((n) => n.q0 - p.q0 <= t + E && n.q1 - p.q0 > t + E);
  let same = 0, all = 0;
  for (let t = 0; t < length - E; t += 0.25) { const x = at(a, t), y = at(b, t); all++; if (x ? y && midi(x.pitch) === midi(y.pitch) : !y) same++; }
  return all ? (same / all) * (half ? 1 : Math.min(1, (Math.min(a.length, b.length) + 1) / Math.max(a.length, b.length))) : 0;
}
function lettersOf(phrases) {
  const out = []; let fresh = 0;
  phrases.forEach((p, i) => {
    let best = null;
    for (let k = 0; k < i; k++) { const s = alike(phrases[k], p), v = s > 0.93 ? 2 : s >= 0.6 || (s >= 0.45 && alike(phrases[k], p, true) > 0.9) ? 1 : 0; if (v && (!best || v > best.v || (v === best.v && s > best.s))) best = { k, v, s }; }
    out.push(best ? (best.v === 2 ? out[best.k] : `${plain(out[best.k])}'`) : letterOf(fresh++));
  });
  return out;
}
/** Names of the forms that are looked for; the letters follow them. */
export const FORM_NAMES = { song: 'song form', ternary: 'three-part form', period: 'period', bar: 'bar form' };
/** The form that a row of letters makes, or null. Groups of one to four phrases may stand for one part. */
export function formOf(letters) {
  const L = letters.map(plain), n = L.length, part = (i, k) => L.slice(i * k, (i + 1) * k).join();
  for (const k of [1, 2, 3, 4]) {
    if (n === 4 * k && part(0, k) === part(1, k) && part(0, k) === part(3, k) && part(0, k) !== part(2, k)) return 'song';
    if (n === 3 * k && part(0, k) === part(2, k) && part(0, k) !== part(1, k)) return 'ternary';
    if (n === 2 * k && part(0, k) === part(1, k) && letters.slice(0, k).join() !== letters.slice(k).join()) return 'period';
  }
  // one line twice is no pair of Stollen: each of them has at least two lines
  for (let k = 2; 2 * k < n; k++) if (part(0, k) === part(1, k) && !L.slice(2 * k).every((x) => L.slice(0, k).includes(x))) return 'bar';
  return null;
}

// ---- Form of a bass: it is cut at cadences, and a part that begins like an earlier one, in whatever key, gets its letter.

/** Beginning of a part as moves and lengths of the bass, independent of the key. */
function headOf(notes, from, span) {
  const own = notes.filter((n) => n.q0 >= from - E && n.q0 < from + span - E);
  return own[0] && Math.abs(own[0].q0 - from) < 1 + E ? { first: own[0], moves: own.map((n) => [n.q0 - from, dia(n.pitch) - dia(own[0].pitch)]) } : null;
}
function sameHead(a, b) {
  if (!a || !b || Math.min(a.moves.length, b.moves.length) < 4) return false;
  const hit = a.moves.filter(([q, d]) => b.moves.some(([p, e]) => Math.abs(p - q) < E && ((d - e) % 7) === 0)).length;
  return hit / Math.max(a.moves.length, b.moves.length) >= 0.8;
}
function partsOfBass(ex, arrivals) {
  const bar = num(METRES[ex.metre].bar), length = num(ex.length), notes = line(ex.notes.B), least = Math.max(4 * bar, 12, length / 10), cuts = [0], span = 2 * bar;
  const start = notes[0]?.q0 ?? 0, theme = headOf(notes, start, span), phase = start % bar;
  /** Places near an arrival where the next part may begin; the one where the first theme returns wins. */
  for (const a of arrivals.filter((x) => x.q1 < length - 2 * bar + E)) {
    const down = Math.abs(a.q0 % bar) < E && a.q1 - a.q0 < bar / 2 + E, near = [a.q0, a.q1, Math.floor(a.q0 / bar) * bar + phase, (Math.floor(a.q0 / bar) + 1) * bar + phase].filter((q) => q >= a.q0 - E && q <= a.q1 + bar);
    const home = near.find((q) => sameHead(theme, headOf(notes, q, span))), cut = home ?? (down ? a.q0 : a.q1);
    if (cut - cuts.at(-1) >= least - E && length - cut >= least / 2 - E) cuts.push(cut);
  }
  const heads = cuts.map((q, i) => (i ? headOf(notes, q, span) : theme)), letters = []; let fresh = 0;
  heads.forEach((h, i) => { const k = heads.slice(0, i).findIndex((x) => sameHead(x, h)); letters.push(k < 0 ? letterOf(fresh++) : JSON.stringify(heads[k].moves) === JSON.stringify(h.moves) && dia(heads[k].first.pitch) % 7 === dia(h.first.pitch) % 7 ? letters[k] : `${plain(letters[k])}'`); });
  return cuts.map((q, i) => ({ letter: letters[i], q0: q, q1: cuts[i + 1] ?? length }));
}

// ---- Between the patterns

/** Function of a root: tonic, subdominant, dominant. */
const FUNCTION = { 1: 'T', 6: 'T', 3: 'T', 4: 'S', 2: 'S', 5: 'D', 7: 'D' };
/** The chords of a stretch, each once in a row. */
export const chordsOf = (harmonies) => harmonies.map((h) => h.numeral).filter(Boolean).filter((x, i, l) => x !== l[i - 1]);
/** What the harmony does where no pattern of the catalogue stands and its chords cannot be named. */
function wayOf(groups) {
  const f = groups.map((g) => FUNCTION[g.root]).filter(Boolean), end = f.at(-1);
  if (!end || (end === 'T' && f[0] === 'T')) return { label: 'Around the tonic', short: 'T' };
  if (f.every((x) => x === 'D')) return { label: 'On the dominant', short: 'D' };
  return { label: { T: 'Back to the tonic', S: 'To the subdominant', D: 'To the dominant' }[end], short: end };
}

/** Stretches in which the bass says the same thing again on other steps, whatever its decoration: {q0, q1, step}. */
function sequences(ex) {
  const notes = line(ex.notes.B), M = METRES[ex.metre], beat = num(M.beat), bar = num(M.bar), out = [], up = (d) => ((d % 7) + 7) % 7;
  const model = (q0, size) => notes.filter((n) => n.q0 >= q0 - E && n.q0 < q0 + size - E);
  const sizes = [2 * beat, bar / 2, bar, 2 * bar, 4 * bar].filter((x, i, l) => l.indexOf(x) === i && x % beat < E);
  for (const size of sizes) for (let q = 0; q + 2 * size <= num(ex.length) + E; q += beat) {
    const first = model(q, size); let n = 1, step = null;
    if (first.length < 3 || Math.abs(first[0].q0 - q) > E) continue;
    for (;; n++) {
      const next = model(q + n * size, size), by = next[0] && dia(next[0].pitch) - dia(first[0].pitch);
      if (next.length !== first.length || !next.every((x, i) => Math.abs(x.q0 - first[i].q0 - n * size) < E && up(dia(x.pitch) - dia(first[i].pitch)) === up(by))) break;
      if (step === null) step = up(by); if (!step || up(by) !== up(step * n)) break;
    }
    if (n >= 3 || (n === 2 && size >= bar - E && first.length >= 4)) out.push({ q0: q, q1: q + n * size, step, n });
  }
  return out.sort((a, b) => b.q1 - b.q0 - (a.q1 - a.q0) || b.n - a.n || a.q0 - b.q0);
}
const STEPWISE = { 1: 'rising by steps', 2: 'rising by thirds', 3: 'rising by fourths', 4: 'falling by fourths', 5: 'falling by thirds', 6: 'falling by steps' };

/** Ends of the lines of a verse in quarters. */
function linesOf(ex) {
  const h = MELODY_BY_ID[ex.piece.id], bar = num(METRES[h.metre].bar); let at = h.up ? bar - h.up : 0;
  return h.phrases.map((p, i) => (i === h.phrases.length - 1 ? num(ex.length) : (at += p)));
}

/** @param {object} ex an exercise of the library with phrases ("melody") or with patterns found in its bass ("historical") @returns {object} the same music with its analysis; `outline` holds the form */
export function analyse(ex) {
  if (!ex.piece || ex.outline || ex.piece.kind === 'octave' || (ex.piece.kind === 'melody' && !MELODY_BY_ID[ex.piece.id])) return ex; // a composed exercise knows its plan, a rule of the octave is one pattern from the start
  const melody = ex.piece?.kind === 'melody', length = num(ex.length), ends = melody ? linesOf(ex) : [length];
  // what was found in a given bass stays, now with the chord in which it arrives; the reading of all voices fills the room between
  const arrival = (q) => { const h = ex.harmonies.find((x) => Math.abs(num(x.start) - q) < E); return h ? num(h.start) + num(h.dur) : q; };
  const fixed = melody ? [] : ex.blocks.filter((b) => b.id).map((b) => ({ id: b.id, label: b.label, key: b.key, relation: b.relation, q0: num(b.start), q1: arrival(num(b.end)) }));
  const read = readPatterns(ex, ends, { given: !melody, ownTop: melody, fixed }), H = ex.harmonies.map((h) => ({ ...h, q0: num(h.start), q1: num(h.start) + num(h.dur) }));
  // keys
  const keys = [];
  read.keys.forEach((k, i) => {
    if (keys.at(-1)?.key === k.key) { keys.at(-1).end = H[i].q1; return; }
    const turn = read.turns.find((t) => t.i === i);
    keys.push({ key: k.key, relation: k.relation, start: i ? H[i].q0 : 0, end: H[i].q1, pivot: turn?.pivot ?? null, signal: turn?.signal ?? null, confirmedBy: null });
  });
  keys.at(-1).end = length;
  const keyAt = (q) => keys.findLast((k) => k.start <= q + E), patterns = read.patterns.map((p) => ({ ...p, q1: ends.find((e) => e < p.q1 - E && e > (read.groups.findLast((g) => g.q0 < p.q1 - E)?.q0 ?? p.q1) + E) ?? p.q1 })); // a bass note held over the end of a phrase
  for (const x of sequences(ex)) if (patterns.every((p) => x.q0 >= p.q1 - E || x.q1 <= p.q0 + E)) patterns.push({ id: '', label: `Sequence, ${STEPWISE[x.step]}`, short: 'Seq.', q0: x.q0, q1: x.q1, key: keyAt(x.q0).key, relation: keyAt(x.q0).relation });
  patterns.sort((a, b) => a.q0 - b.q0 || a.q1 - b.q1);
  // a chain that goes on where the last one stopped is the same chain
  const inBass = (q) => read.groups.findIndex((g) => g.q0 <= q + E && g.q1 > q + E), DIRECTION = { seq_step56: 1, seq_step76: 6, sus_chain: 6 };
  for (let i = 1; i < patterns.length; i++) {
    const [a, b] = [patterns[i - 1], patterns[i]], by = DIRECTION[a.id], last = inBass(a.q1 - 2 * E), first = inBass(b.q0), on = (n) => read.groups[n]?.pitch && dia(read.groups[n].pitch);
    if (!by || a.id !== b.id || first < last - 1 || first > last + 1 || ends.some((e) => e > a.q0 + E && e < b.q0 + E)) continue;
    if (first === last + 1 && (((on(first) - on(last)) % 7) + 7) % 7 !== by) continue;
    a.q1 = Math.max(a.q1, b.q1); patterns.splice(i--, 1);
  }
  // form
  const sections = melody ? (() => {
    const S = line(ex.notes.S), from = [0, ...ends.slice(0, -1)], phrases = ends.map((q1, i) => { const notes = S.filter((n) => n.q0 >= from[i] - E && n.q0 < q1 - E), q0 = notes[0]?.q0 ?? from[i]; return { q0, notes, length: (notes.at(-1)?.q1 ?? q1) - q0 }; }), letters = lettersOf(phrases);
    return ends.map((q1, i) => ({ letter: letters[i], q0: from[i], q1 }));
  })() : partsOfBass(ex, patterns.filter((p) => /^cad_(simple|compound|double)$/.test(p.id)).map((p) => { const last = read.groups.findLast((g) => g.q0 < p.q1 - E); return { q0: last.q0, q1: p.q1 }; }));
  // blocks: patterns, and between them the way of the harmony, cut where a phrase or a key begins
  const blocks = [], cuts = [...sections.map((s) => s.q0), ...keys.slice(1).map((k) => k.start)];
  const between = (from, to) => {
    const at = [from, ...[...new Set(cuts)].filter((q) => q > from + E && q < to - E).sort((a, b) => a - b), to];
    for (let i = 0; i + 1 < at.length; i++) {
      const q0 = at[i], k = keyAt(q0), turns = keys.indexOf(k) > 0 && Math.abs(k.start - q0) < E, own = read.groups.filter((g) => g.q0 < at[i + 1] - E && g.q1 > q0 + E);
      const tonic = turns ? own.find((g, n) => n && g.root === '1' && own[n - 1].root !== '1') : null; // the way into a key ends where its tonic is reached
      if (tonic && tonic.q1 < at[i + 1] - E) at.splice(i + 1, 0, tonic.q1);
      const q1 = at[i + 1], here = own.filter((g) => g.q0 < q1 - E);
      if (turns) blocks.push({ id: k.key === keys[0].key ? 'mod_back' : 'mod_out', role: 'modulation', label: '', q0, q1, key: k.key, relation: k.relation });
      else blocks.push({ id: '', role: 'filler', ...wayOf(here), // the chords replace this below
        q0, q1, key: k.key, relation: k.relation });
    }
  };
  let free = 0;
  for (const p of patterns) { if (p.q0 > free + E) between(free, p.q0); blocks.push({ ...p, role: 'drill' }); free = Math.max(free, p.q1); }
  if (free < length - E) { const last = H.at(-1); if (blocks.length && free >= last.q0 + E) blocks.at(-1).q1 = length; else between(free, length); }
  blocks[0].q0 = 0; blocks.at(-1).q1 = length;
  // less than a bar between two patterns is no place of its own: it leads to the cadence that follows or prolongs the tonic before it; beside other patterns this holds for a single beat
  const M = METRES[ex.metre], bar = num(M.bar), beat = num(M.beat), part = (q) => sections.findLastIndex((s) => s.q0 <= q + E), closing = (b) => Boolean(b?.close) || /^(cad_|ren_|sch_converging)/.test(b?.id ?? '');
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i], size = b.q1 - b.q0, prev = blocks[i - 1], next = blocks[i + 1];
    if (next && b.role === 'filler' && !H.some((h) => h.q0 >= b.q0 - E && h.q0 < b.q1 - E)) { next.q0 = b.q0; blocks.splice(i--, 1); continue; } // rests before an upbeat
    if (b.role === 'drill' || size > bar - E || (b.role === 'modulation' && size > beat + E)) continue;
    const beside = (x) => x?.role === 'drill' && x.key === b.key && part(x.q0) === part(b.q0), still = read.groups.filter((g) => g.q0 < b.q1 - E && g.q1 > b.q0 + E).every((g) => g.degree === '1');
    if (beside(next) && (closing(next) || size <= beat + E)) { next.q0 = b.q0; blocks.splice(i--, 1); }
    else if (b.role === 'filler' && beside(prev) && Math.abs(prev.q1 - b.q0) < E && (closing(prev) ? still : size <= beat + E)) { prev.q1 = b.q1; blocks.splice(i--, 1); }
  }
  for (const k of keys) { const i = blocks.findIndex((b) => /^(cad_(simple|compound|double)|ren_tenor)$/.test(b.id) && b.key === k.key && b.q1 > k.start + E && b.q0 < k.end - E); k.confirmedBy = i < 0 ? null : i; }
  // a key that lasts less than two bars is only touched, unless a line of the verse closes in it
  keys.forEach((k, i) => { if (i && i < keys.length - 1 && k.end - k.start < 2 * bar - E && !(melody && blocks.some((b) => closing(b) && b.key === k.key && b.q0 < k.end - E && b.q1 > k.start + E && ends.some((e) => Math.abs(e - b.q1) < E)))) k.passing = true; });
  // harmonies speak in the key of their place
  const harmonies = ex.harmonies.map((h, i) => {
    const block = Math.max(0, blocks.findLastIndex((b) => b.q0 <= H[i].q0 + E)), key = read.keys[i].key;
    if (key === h.key) return { ...h, block };
    const move = (d) => pcDegree(key, degreePc(h.key, d)), bass = move(h.bass), tones = h.tones.map(move);
    return bass && tones.every(Boolean) ? { ...h, block, key, bass, tones, ...(h.note ? { note: h.note.replace(/\. /, ' in the home key. ') } : {}) } : { ...h, block };
  });
  harmonies.forEach((h, i) => { if (read.numerals[i]) h.numeral = read.numerals[i]; });
  for (const b of blocks) {
    const chords = b.role === 'filler' ? chordsOf(harmonies.filter((h, i) => H[i].q0 >= b.q0 - E && H[i].q0 < b.q1 - E)) : [];
    if (chords.length) { b.label = chords.length > 6 ? [...chords.slice(0, 3), '…', ...chords.slice(-2)].join(' – ') : chords.join(' – '); b.short = chords.length > 1 ? `${chords[0]}–${chords.at(-1)}` : chords[0]; }
  }
  const form = melody ? formOf(sections.map((s) => s.letter)) : null;
  return { ...ex, harmonies, keys: keys.map((k) => ({ ...k, start: time(k.start), end: time(k.end) })),
    blocks: blocks.map(({ q0, q1, close, ...b }, index) => ({ index, variant: '', drilled: b.role === 'drill' && Boolean(b.id), answerOf: null, ...b, start: time(q0), end: time(q1) })),
    outline: { form, sections: (sections.length > 1 ? sections : []).map((s) => ({ letter: s.letter, start: time(s.q0), end: time(s.q1) })) } };
}
