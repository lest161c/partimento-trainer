// MusicXML of any program -> Score (SPEC-IMPORT.md, section 3). Knows notation, nothing about harmony.
// First every part is read bar by bar with times from the bar line; then the parts agree on the bars and get their place in the piece.
import { STEPS, dia, midi, signatureAlter } from '../shared/pitch.js';
import { ImportError } from './notices.js';
import { decodeTwice, readXml } from './xml.js';
import { isZip, scoreInZip } from './zip.js';

export const TICKS = 960; // a quarter
const MB = 1024 * 1024, LONGEST_BAR = 64 * TICKS, NEAR = 10, MOST_PARTS = 100, MOST_BARS = 1e5, MOST_IN_A_BAR = 2e4;
export const LIMITS = { file: 30 * MB, unpacked: 200 * MB };

// ---- what kind of file ----
const starts = (b, text, at = 0) => [...text].every((c, i) => b[at + i] === c.charCodeAt(0));
const BY_NAME = [[/\.(mscz|mscx)$/i, 'museScore-file'], [/\.sib$/i, 'sibelius-file'], [/\.(musx|mus)$/i, 'finale-file'], [/\.dorico$/i, 'dorico-file'], [/\.(cap|capx)$/i, 'capella-file'], [/\.(pdf|png|jpe?g|gif|tiff?|webp|heic|bmp|svg)$/i, 'pdf-or-picture'], [/\.midi?$/i, 'midi-file']];
function foreign(b) {
  if (starts(b, '%PDF') || starts(b, '\x89PNG') || starts(b, '\xff\xd8\xff') || starts(b, 'GIF8') || starts(b, 'II*\0') || starts(b, 'MM\0*') || starts(b, 'WEBP', 8) || starts(b, 'ftyp', 4) || starts(b, 'BM')) return 'pdf-or-picture';
  return starts(b, 'MThd') ? 'midi-file' : starts(b, '\x0fSIBELIUS') ? 'sibelius-file' : starts(b, 'ENIGMA') ? 'finale-file' : starts(b, 'cap3-v') ? 'capella-file' : null;
}
/** Bytes -> text: byte order mark first, then the zeros of UTF-16, then what the XML declaration says. */
function textOf(b) {
  let label = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : b[0] === 0xef && b[1] === 0xbb ? 'utf-8' : b[0] === 0 && b[1] === 60 ? 'utf-16be' : b[0] === 60 && b[1] === 0 ? 'utf-16le' : null;
  if (!label) {
    const said = /^\s*<\?xml[^>]*?encoding\s*=\s*["']([\w.:-]{1,40})["']/.exec(String.fromCharCode(...b.subarray(0, 300)))?.[1] ?? 'utf-8';
    label = /^(utf-?16|ucs|iso-10646)/i.test(said) ? 'utf-8' : said;
  }
  try { return new TextDecoder(label).decode(b); } catch { return new TextDecoder().decode(b); }
}

// ---- small readers ----
const kids = (e, name) => e.children.filter((c) => c.name === name);
const kid = (e, name) => e?.children.find((c) => c.name === name);
const val = (e, name) => kid(e, name)?.text.trim() ?? '';
const num = (text) => (/^\s*[+-]?(\d+(\.\d*)?|\.\d+)\s*$/.test(text ?? '') ? Number(text) : NaN);
const whole = (text, low, high) => { const n = num(text); return Number.isInteger(n) && n >= low && n <= high ? n : null; };
const line = (text, most = 200) => decodeTwice((text ?? '').slice(0, most * 20)).replace(/[\p{Cc}\p{Zs}\p{Zl}\p{Zp}\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/gu, ' ').trim().slice(0, most);
const TYPES = { maxima: 32, long: 16, breve: 8, whole: 4, half: 2, quarter: 1, eighth: 1 / 2, '16th': 1 / 4, '32nd': 1 / 8, '64th': 1 / 16, '128th': 1 / 32, '256th': 1 / 64 };
const typeTicks = (name) => (Object.hasOwn(TYPES, name) ? TYPES[name] * TICKS : null);
/** The length the written value has, with dots and tuplets: durations in the file are rounded to its divisions. */
function written(note) {
  const base = typeTicks(val(note, 'type')), m = kid(note, 'time-modification'), dots = Math.min(4, kids(note, 'dot').length);
  if (!base) return null;
  const actual = m ? whole(val(m, 'actual-notes'), 1, 1000) : 1, normal = m ? whole(val(m, 'normal-notes'), 1, 1000) : 1;
  return actual && normal ? base * (2 - 0.5 ** dots) * normal / actual : null;
}

// ---- figures ----
const ACCIDENTALS = new Map(Object.entries({ sharp: 1, flat: -1, natural: 0, 'double-sharp': 2, 'sharp-sharp': 2, 'flat-flat': -2, 'double-flat': -2, 'natural-sharp': 1, 'natural-flat': -1 }));
const STROKES = new Map(Object.entries({ slash: 'slash', 'back-slash': 'backslash', backslash: 'backslash', vertical: 'slash', cross: 'plus', plus: 'plus' }));
const SIGNS = new Map(Object.entries({ '#': 1, '♯': 1, b: -1, '♭': -1, n: 0, '♮': 0, '##': 2, '𝄪': 2, x: 2, bb: -2, '♭♭': -2, '𝄫': -2, '+': 'plus', '\\': 'backslash', '/': 'slash' }));
const FIGURE = /^[([]?(##|bb|♭♭|[#♯b♭n♮x𝄪𝄫+])?(\d{0,3})(##|bb|[#♯b♭n♮x𝄪𝄫+\\/])?[)\]]?$/u;
/** One typed figure -> figures; "65" typed side by side is a chord, "56" and "43" are two after another. null: not a figure. */
function typed(text) {
  const m = FIGURE.exec(text);
  if (!m || !text) return null;
  const sign = m[1] ?? m[3], is = sign === undefined ? null : SIGNS.get(sign), f = (number) => ({ number, accidental: typeof is === 'number' ? is : null, ...(typeof is === 'string' && { stroke: is }) });
  if (!m[2]) return typeof is === 'number' ? [[f(null)]] : null;
  const n = Number(m[2]);
  if (n >= 1 && n <= 14) return [[f(n)]];
  const digits = [...m[2]].map(Number);
  if (n === 0 || digits.some((d) => d < 2)) return null;
  const row = digits.map((number, i) => ({ number, accidental: null, ...(i === 0 && { ...f(number) }) }));
  return ['56', '43', '76', '98', '87'].includes(m[2]) ? row.map((x) => [x]) : [row];
}
/** <figured-bass> -> {rows, hold}: several rows only where one element holds two chords; hold: the line of extension alone. */
function figuresOf(e, before, unclear) {
  let steps = [[]], lines = 0, empty = true;
  kids(e, 'figure').forEach((f, row) => {
    const text = line(val(f, 'figure-number'), 8).replace(/\s/g, ''), marks = [val(f, 'prefix'), val(f, 'suffix')], extend = kid(f, 'extend');
    const dash = /^[-–—_]+$/.test(text), read = text && !dash ? typed(text) : null;
    const accidental = marks.map((m) => ACCIDENTALS.get(m)).find((a) => a !== undefined) ?? null, stroke = marks.map((m) => STROKES.get(m)).find(Boolean);
    if (text && !dash && !read) { unclear(); empty = false; return; }
    if (!read && accidental === null && !stroke) {
      if (extend || dash) { lines++; if (before[row]) steps.forEach((s) => s.push({ ...before[row] })); }
      return;
    }
    empty = false;
    const own = read ?? [[{ number: null, accidental: null }]], first = own[0][0];
    if (accidental !== null) first.accidental = accidental;
    if (stroke && first.accidental === null) first.stroke = stroke;
    if (!read && first.accidental === null) first.accidental = 1; // a stroke or plus alone raises the third
    if (own.length > 1 && steps.length === 1) steps = own.map(() => steps[0].map((x) => ({ ...x })));
    steps.forEach((s, i) => s.push(...own[Math.min(i, own.length - 1)]));
  });
  if (empty) return lines ? { rows: [[]], hold: true } : null;
  return { rows: steps.filter((s) => s.length) };
}
/**
 * Stroke through a figure or plus beside it: raised by a semitone from the signature; where that note is sharp already and the interval large, the sign only says so.
 * So in 537 of 540 places in chorales by Bach and trio sonatas by Corelli where the note sounds in another part. The stroke the other way through a 5 is the French diminished fifth.
 */
const LARGE = { 2: 2, 3: 4, 4: 6, 5: 7, 6: 9, 7: 11, 9: 2, 10: 4, 11: 6, 12: 7, 13: 9, 14: 11 };
export function settle(figures, bass, fifths) {
  for (const f of figures) if (f.stroke && f.accidental === null && bass) {
    const n = f.number ?? 3, step = STEPS[(STEPS.indexOf(bass.step) + n - 1) % 7], own = step === bass.step ? bass.alter : signatureAlter(fifths, step);
    const size = (alter) => (((midi({ step, alter, octave: 4 }) - midi({ ...bass, octave: 4 })) % 12) + 12) % 12;
    if (n === 5 && f.stroke === 'slash') f.accidental = [-2, -1, 0, 1, 2].find((alter) => size(alter) === 6) ?? null;
    else f.accidental = own > 0 && size(own) >= (LARGE[n] ?? 0) ? own : Math.min(2, own + 1);
  }
}

// ---- one bar of one part ----
const offsetOf = (e, part) => { const d = num(val(e, 'offset')) * TICKS / part.divisions; return Math.abs(d) <= LONGEST_BAR ? d : 0; };
const newPart = (id) => ({ id, bars: [], divisions: 1, transpose: new Map(), drums: new Set(), staves: 1, percussion: 0, ornaments: 0, hidden: 0, unclear: null, unclearCount: 0, before: [], syllables: 0, words: 0 });
function readBar(e, part) {
  const bar = { number: line(e.attrs.number, 16), implicit: e.attrs.implicit === 'yes', notes: [], figures: [], typed: [], end: 0, noteEnd: 0, time: null, key: null, later: {}, closes: false, endingStart: false, endingStop: false, tempos: [] };
  const edges = new Map(), hidden = [];
  let at = 0, last = null, lastVoice = '1', waiting = [];
  // the same moment reached by another voice gets the same number, also when a program rounded its triplets
  const snap = (t) => {
    const grid = Math.round(t / 120) * 120;
    if (Math.abs(grid - t) <= 4) return grid;
    const k = Math.floor(t / NEAR);
    for (let i = k - 1; i <= k + 1; i++) { const v = edges.get(i); if (v !== undefined && Math.abs(v - t) <= NEAR) return v; }
    edges.set(k, t);
    return t;
  };
  const ticks = (text) => { const d = num(text) * TICKS / part.divisions; return d >= 0 && d <= LONGEST_BAR ? d : 0; };
  const place = (length) => {
    if (!waiting.length) return;
    const list = waiting, known = list.reduce((s, w) => s + (w.dur ?? 0), 0), open = list.filter((w) => w.dur === null && !w.offset).length;
    const share = open > 1 || (open && known) ? Math.max(0, (length ?? 0) - known) / open : 0;
    let t = at;
    waiting = [];
    for (const w of list) {
      const dur = w.dur ?? (share || null), start = Math.max(0, w.offset ? at + w.offset : t), rows = w.rows, each = (dur ?? length ?? 0) / rows.length;
      rows.forEach((figures, i) => bar.figures.push({ start: snap(start + i * each), dur: rows.length > 1 ? each || null : dur, figures, ...(w.hold && { hold: true }) }));
      if (!w.offset) t += dur ?? 0;
    }
  };
  for (const c of e.children) {
    if (c.name === 'note') {
      if (kid(c, 'grace')) { if (kid(c, 'pitch')) part.ornaments++; continue; }
      const own = written(c), said = ticks(val(c, 'duration')), chord = Boolean(kid(c, 'chord')) && last !== null;
      const dur = own && (!said || Math.abs(own - said) <= (kid(c, 'time-modification') ? Math.min(own * 0.3, TICKS / part.divisions * 0.7) : Math.min(NEAR, TICKS / part.divisions * 1.01))) ? own : said;
      const start = chord ? last : snap(at), end = snap(start + dur), staff = whole(val(c, 'staff'), 1, 20) ?? 1, p = kid(c, 'pitch'), rest = kid(c, 'rest');
      if (!chord) { place(dur); last = start; at = end; }
      part.staves = Math.max(part.staves, staff);
      if (kid(c, 'cue')) { if (p) part.ornaments++; bar.end = Math.max(bar.end, end); continue; }
      if (!p || part.drums.has(staff)) { if (!rest) part.percussion++; if (rest?.attrs.measure !== 'yes') bar.end = Math.max(bar.end, end); continue; }
      const step = val(p, 'step').toUpperCase(), octave = whole(val(p, 'octave'), -1, 12), alter = Math.round(num(val(p, 'alter') || '0')); // quarter tones go to the nearest
      if (!STEPS.includes(step) || octave === null || !(Math.abs(alter) <= 2) || end <= start) continue;
      if (!chord) lastVoice = line(val(c, 'voice'), 8) || '1';
      const ties = [...kids(c, 'tie'), ...kids(c, 'notations').flatMap((n) => kids(n, 'tied'))].map((t) => t.attrs.type);
      const note = { start, dur: end - start, pitch: sounding({ step, alter, octave }, part.transpose.get(staff) ?? part.transpose.get(0)), voice: line(val(c, 'voice'), 8) || lastVoice, staff, tieStart: ties.includes('start'), tieStop: ties.includes('stop') };
      (c.attrs['print-object'] === 'no' ? hidden : bar.notes).push(note);
      if (!chord) { bar.end = Math.max(bar.end, end); if (c.attrs['print-object'] !== 'no') bar.noteEnd = Math.max(bar.noteEnd, end); }
      const texts = kids(c, 'lyric').map((l) => line(kids(l, 'text').map((t) => t.text).join(' '), 40)).filter(Boolean);
      if (texts.length) { part.syllables++; typedAt(bar, start, dur, texts); }
    } else if (c.name === 'backup') { place(null); at = snap(Math.max(0, at - ticks(val(c, 'duration')))); last = null; } else if (c.name === 'forward') {
      const d = ticks(val(c, 'duration')); place(d || null); at = snap(at + d); bar.end = Math.max(bar.end, at); last = null;
    } else if (c.name === 'figured-bass') {
      if (c.attrs['print-object'] === 'no') continue;
      const read = figuresOf(c, part.before, () => { part.unclear ??= part.bars.length; part.unclearCount++; }), dur = ticks(val(c, 'duration')) || null, offset = offsetOf(c, part);
      if (read && !read.hold) part.before = read.rows[read.rows.length - 1];
      if (read?.rows.length) waiting.push({ ...read, dur, offset }); else if (dur) waiting.push({ rows: [], dur, offset: 0 });
    } else if (c.name === 'attributes') attributes(c, part, bar, at);
    else if (c.name === 'direction' || c.name === 'sound') {
      const sound = c.name === 'sound' ? c : kid(c, 'sound'), words = kids(c, 'direction-type').flatMap((d) => kids(d, 'words')).map((w) => line(w.text, 40)).filter(Boolean);
      const tempo = tempoOf(sound, c); if (tempo) bar.tempos.push({ start: Math.round(Math.max(0, at + offsetOf(c, part))), tempo });
      if (words.length && part.staves === 1) { part.words++; typedAt(bar, snap(Math.max(0, at + offsetOf(c, part))), 0, words, true); }
    } else if (c.name === 'barline') {
      const style = val(c, 'bar-style'), repeat = kid(c, 'repeat')?.attrs.direction, ending = kid(c, 'ending')?.attrs.type;
      if (c.attrs.location !== 'left' && (repeat === 'backward' || /^(light-light|light-heavy|heavy-heavy|heavy-light)$/.test(style))) bar.closes = true;
      if (ending === 'start') bar.endingStart = true; else if (ending) bar.endingStop = true;
    }
  }
  place(null);
  // hidden notes beside printed ones only serve playback (trills, realised ornaments); a bar with nothing else is kept
  if (bar.notes.length) part.hidden += hidden.length; else bar.notes = hidden;
  part.bars.push(bar);
}
function attributes(e, part, bar, at) {
  const divisions = num(val(e, 'divisions'));
  if (divisions > 0 && divisions <= 1e7) part.divisions = divisions;
  part.staves = Math.max(part.staves, whole(val(e, 'staves'), 1, 20) ?? 1);
  for (const c of kids(e, 'clef')) { const staff = whole(c.attrs.number, 1, 20) ?? 1; if (/^percussion$/i.test(val(c, 'sign'))) part.drums.add(staff); else part.drums.delete(staff); }
  for (const t of kids(e, 'transpose')) part.transpose.set(whole(t.attrs.number, 1, 20) ?? 0, { chromatic: whole(val(t, 'chromatic'), -48, 48) ?? 0, diatonic: whole(val(t, 'diatonic'), -28, 28), octaves: whole(val(t, 'octave-change'), -4, 4) ?? 0 });
  const to = at > 0 ? bar.later : bar, time = kid(e, 'time'), key = kid(e, 'key'); // a change announced at the end of a bar holds from the next
  if (time) to.time = metreOf(time) ?? to.time ?? null;
  if (key) {
    const fifths = whole(val(key, 'fifths'), -7, 7), alters = kids(key, 'key-alter').map((a) => Math.sign(num(a.text))), mode = val(key, 'mode').toLowerCase();
    to.key = { fifths: fifths ?? (alters.every((a) => a === alters[0]) ? (alters[0] || 0) * Math.min(7, alters.length) : 0), mode: mode === 'major' || mode === 'minor' ? mode : null };
  }
}
function metreOf(time) {
  const beats = kids(time, 'beats').map((b) => b.text.slice(0, 40).split('+').map((x) => whole(x, 1, 64))), types = kids(time, 'beat-type').map((b) => whole(b.text, 1, 64));
  if (!beats.length || beats.length !== types.length || beats.flat().includes(null) || types.some((t) => !t || t & (t - 1))) return null;
  const unit = Math.max(...types), sum = beats.reduce((s, list, i) => s + list.reduce((a, b) => a + b) * (unit / types[i]), 0);
  if (sum > 128) return null;
  return time.attrs.symbol === 'cut' && sum === 4 && unit === 4 ? '2/2' : `${sum}/${unit}`;
}
export const metreTicks = (metre) => { const [n, d] = metre.split('/').map(Number); return n * 4 * TICKS / d; };
function tempoOf(sound, direction) {
  let t = num(sound?.attrs.tempo);
  if (!(t > 0)) { const m = kids(direction, 'direction-type').map((d) => kid(d, 'metronome')).find(Boolean), unit = m && typeTicks(val(m, 'beat-unit')); t = unit ? num(val(m, 'per-minute')) * unit / TICKS * (kid(m, 'beat-unit-dot') ? 1.5 : 1) : NaN; }
  return t >= 5 && t <= 1000 ? Math.round(t * 100) / 100 : null;
}
/** Figures typed as syllables or words, one above the other; "98" under one note is two after another. */
function typedAt(bar, start, dur, texts, word = false) {
  const rows = texts.flatMap((t) => (/^\d(\/\d)+$/.test(t) ? t.split('/') : t.split(/[\s,]+/))).filter(Boolean).map(typed);
  if (!rows.length || !rows.every(Boolean)) return;
  const steps = Math.max(...rows.map((r) => r.length)), each = (dur || bar.notes.find((n) => n.start === start)?.dur || TICKS) / steps;
  for (let i = 0; i < steps; i++) bar.typed.push({ start: start + i * each, figures: rows.flatMap((r) => r[Math.min(i, r.length - 1)]).map((f) => ({ ...f })), word, more: i > 0 });
}

// ---- transposition ----
const DIATONIC = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
/** Chromatic transpositions sound as they sound; a pure octave stays as written. */
const shifts = (t) => Boolean(t) && t.chromatic % 12 !== 0;
const stepsOf = (t) => t.diatonic ?? Math.sign(t.chromatic) * (DIATONIC[Math.abs(t.chromatic) % 12] + 7 * Math.floor(Math.abs(t.chromatic) / 12));
function sounding(p, t) {
  if (!shifts(t)) return p;
  const d = dia(p) + stepsOf(t) + 7 * t.octaves, target = midi(p) + t.chromatic + 12 * t.octaves;
  for (const by of [0, 1, -1]) { const k = d + by, q = { step: STEPS[((k % 7) + 7) % 7], alter: 0, octave: Math.floor(k / 7) }; q.alter = target - midi(q); if (Math.abs(q.alter) <= (by ? 1 : 2)) return q; }
  return p;
}
const concertFifths = (n, t) => { if (!shifts(t)) return n; const k = n + 7 * t.chromatic - 12 * stepsOf(t); return k > 7 ? k - 12 : k < -7 ? k + 12 : k; };

// ---- title and composer ----
const NO_TITLE = /^[[(<]?(title|titel|titre|titolo|t[ií]tulo|untitled( score)?|unbenannt(e partitur)?|ohne titel|sans titre|senza titolo|music21 fragment|(new |my first )?score|partitur)[\])>]?$/i;
const NO_COMPOSER = /^[[(<]?(composer|komponist(in)?|compositeur|compositore|compositor|arranger|bearbeiter|composer ?\/ ?(arranger|lyricist)|komponist ?\/ ?(bearbeiter|arrangeur)|unknown( composer)?|unbekannt(er komponist)?|music21|musescore|none|null|n\. ?n\.?)[\])>]?\.?$/i;
function naming(root) {
  const work = kid(root, 'work'), idn = kid(root, 'identification'), credits = kids(root, 'credit').filter((c) => (whole(c.attrs.page, 1, 9999) ?? 1) === 1).map((c) => {
    const words = kids(c, 'credit-words');
    return { types: kids(c, 'credit-type').map((t) => t.text.trim().toLowerCase()), text: line(words.map((w) => w.text).join(' ')), side: words[0]?.attrs.justify ?? words[0]?.attrs.halign ?? '', size: num(words[0]?.attrs['font-size']) || 0, high: num(words[0]?.attrs['default-y']) };
  }).filter((c) => c.text && !/©|\(c\)|copyright|https?:|www\.|^[\d\s.–-]+$/i.test(c.text));
  const page = num(val(kid(kid(root, 'defaults') ?? root, 'page-layout') ?? root, 'page-height')), top = (c) => !(c.high < page * 0.6), sort = (text) => credits.find((c) => c.types.includes(text))?.text ?? '';
  const person = (s) => { const t = line(s).replace(/^(composed by|music(?: by|:)|musik(?: von|:)|by|von|composer:|komponist:)\s+/i, ''); return NO_COMPOSER.test(t) || (t.match(/\p{L}/gu) ?? []).length < t.length / 2 ? '' : t; }; // the second: what text recognition made of a smudge
  const other = credits.filter((c) => c.types.every((t) => t === ''));
  const composer = [...kids(idn ?? root, 'creator').filter((c) => c.attrs.type?.trim().toLowerCase() === 'composer').map((c) => c.text), sort('composer'), ...other.filter((c) => c.side === 'right' && top(c) && !/^(arr|bearb|transcr|ed|text|words|lyric|worte|hrsg)\w*\b/i.test(c.text)).map((c) => c.text)].map(person).find(Boolean) ?? '';
  const name = (s) => { const t = line(s).replace(/\.(mxl|musicxml|xml|mscz|mscx|mus|musx|sib|dorico)$/i, ''); return NO_TITLE.test(t) ? '' : t; };
  const opus = line(val(work ?? root, 'work-number')), movementNo = line(val(root, 'movement-number'), 8), first = name(val(work ?? root, 'work-title')), second = name(val(root, 'movement-title'));
  const whole1 = first && /\D/.test(opus) && !first.includes(opus) ? `${first} ${opus}` : first, part = /^\d+$/.test(movementNo) && second && !/^\d/.test(second) ? `${movementNo}. ${second}` : second;
  const has = (a, b) => a.toLowerCase().includes(b.toLowerCase());
  let title = !first ? second : !second || has(first, second) ? whole1 : has(second, first) ? second : `${whole1}: ${part}`;
  if (!title) title = name(sort('title')) || other.filter((c) => c.side === 'center' && top(c) && person(c.text) !== composer).sort((a, b) => b.size - a.size).map((c) => name(c.text)).find(Boolean) || '';
  return { title: title.slice(0, 200), composer };
}

// ---- the whole ----
/** Time from which every bar starts, and what it is called. */
function barsOf(parts, note) {
  const count = Math.max(0, ...parts.map((p) => p.bars.length)), out = [];
  const plainParts = parts.filter((p) => ![...p.transpose.values()].some(shifts) && !p.allDrums), sung = (p) => p.bars.some((b) => b.notes.length), pool = plainParts.length ? plainParts : parts;
  // the bass and its figures decide the signature: old scores have different ones in different parts
  const ref = pool.filter((p) => p.bars.some((b) => b.figures.length)).at(-1) ?? pool.filter(sung).at(-1) ?? pool.at(-1), order = [ref, ...pool.filter((p) => p !== ref), ...parts.filter((p) => !pool.includes(p))];
  const keyAt = (i, where) => { for (const p of order) { const k = where(p.bars[i])?.key; if (k) return { from: order.indexOf(p), key: { fifths: concertFifths(k.fifths, p.transpose.get(1) ?? p.transpose.get(0)), mode: k.mode ?? parts.map((q) => where(q.bars[i])?.key).find((q) => q?.fifths === k.fifths && q.mode)?.mode ?? null } }; } return null; };
  const timeAt = (i, where) => parts.map((p) => where(p.bars[i])?.time).find(Boolean) ?? null, now = (b) => b, later = (b) => b?.later;
  let metre = null, key = { fifths: 0, mode: null }, keyFrom = Infinity;
  const setKey = (k) => { if (k && k.from <= keyFrom) { key = k.key; keyFrom = k.from; } };
  for (let i = 0; i < count; i++) {
    const here = parts.map((p) => p.bars[i]).filter(Boolean);
    metre = timeAt(i, now) ?? metre; setKey(keyAt(i, now));
    const playing = here.filter((b) => b.notes.length), ends = (playing.length ? playing : here).map((b) => b.end), full = metre ? metreTicks(metre) : 0, longest = Math.max(...ends);
    const number = here.find((b) => b.number)?.number || String(i + 1), marked = here.some((b) => b.implicit) || number === '0', agree = ends.every((e) => Math.abs(e - longest) <= NEAR);
    let length = full;
    if (!metre) length = longest || 4 * TICKS;
    else if (longest > full + NEAR) { 
      const long = here.filter((b) => b.noteEnd > full + NEAR); // one part against the others is a slip and is cut off
      length = long.length * 2 > playing.length ? Math.max(...long.map((b) => b.noteEnd)) : full;
      if (long.length) note('bar-long', number);
    }
    else if (longest < full - NEAR && longest > 0) { if (marked || i === 0 || i === count - 1 || agree) length = longest; else if (playing.length) note('bar-short', number); }
    out.push({ number, metre, length: Math.round(length), full, ...key, closes: here.some((b) => b.closes), endingStart: here.some((b) => b.endingStart), endingStop: here.some((b) => b.endingStop), from: i, parts: 1 });
    metre = timeAt(i, later) ?? metre; setKey(keyAt(i, later));
  }
  return out;
}
const LONGEST_SPLIT = 64; // bars in which the main metre must come back
/** Some programs give the pieces of a split bar metres of their own: 3/4 and 1/4 around a fermata in a chorale in 4/4, 1/4 for the upbeat, 3/4 for the last bar. They get the metre around them back. A real change of metre stays. */
function trueMetres(bars) {
  for (let i = 0, k; i < bars.length; i = k) {
    for (k = i + 1; k < bars.length && bars[k].metre === bars[i].metre;) k++;
    const before = bars[i - 1], last = Math.min(bars.length, i + LONGEST_SPLIT);
    let end = k; while (before && end < last && bars[end].metre !== before.metre) end++;
    const after = bars[end], main = before ?? after;
    if (!main || main.metre === bars[i].metre || end - i >= LONGEST_SPLIT) continue;
    const run = bars.slice(i, end), groups = [[]], sum = (g) => g.reduce((n, b) => n + b.length, 0);
    for (const b of run) { if (Math.abs(sum(groups.at(-1)) - main.full) <= 1) groups.push([]); groups.at(-1).push(b); }
    const fills = (g) => Math.abs(sum(g) - main.full) <= 1 && g.length > 1, open = (g) => g.length === 1 && sum(g) < main.full - 1, mixed = (g) => g.some((b) => b.metre !== g[0].metre);
    const whole = groups.every((g, n) => fills(g) || (open(g) && ((!before && n === 0) || (!after && n === groups.length - 1))));
    // two bars of 2/4 between bars of 4/4 are one bar; a whole passage in 2/4 is not
    if (whole && (groups.length === 1 || groups.every((g) => mixed(g) || open(g)))) for (const b of run) Object.assign(b, { metre: main.metre, full: main.full });
    k = Math.max(k, whole ? end : k);
  }
}
/** A repeat sign or a fermata in the middle of a bar makes two bars in the file: short neighbours that fill one bar together become one again. */
function joinSplit(bars) {
  const out = [];
  for (let i = 0; i < bars.length; i++) {
    let sum = bars[i].length, k = i;
    if (sum < bars[i].full) while (sum < bars[i].full && k + 1 < bars.length && bars[k + 1].metre === bars[i].metre && bars[k + 1].fifths === bars[i].fifths && !(bars[k].endingStop && bars[k + 1].endingStart)) sum += bars[++k].length;
    if (k > i && Math.abs(sum - bars[i].full) <= 1) { const group = bars.slice(i, k + 1); out.push({ ...bars[i], length: bars[i].full, parts: group.length, closes: bars[k].closes, endingStart: group.some((b) => b.endingStart), endingStop: group.some((b) => b.endingStop), cuts: group.map((b) => b.length) }); i = k; } else out.push(bars[i]);
  }
  return out;
}

/** @param {Uint8Array|ArrayBuffer} input @param {string} fileName only used to say what a foreign file is */
export async function readScore(input, fileName = '') {
  let bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!bytes.length) throw new ImportError('empty');
  const other = foreign(bytes), named = BY_NAME.find(([re]) => re.test(fileName))?.[1];
  if (other) throw new ImportError(other);
  if (bytes.length > LIMITS.file) throw new ImportError('too-big');
  if (isZip(bytes)) { try { bytes = await scoreInZip(bytes, LIMITS.unpacked); } catch (e) { throw e.code === 'not-a-score' && named ? new ImportError(named) : e; } }
  return scoreOf(textOf(bytes), named);
}
function scoreOf(text, named) {
  if (!/^[\s\0]*</.test(text.slice(0, 2000))) throw new ImportError(named ?? 'not-a-score');
  const parts = new Map(), noted = new Map();
  let bars = 0, measures = 0;
  const partOf = (id) => { if (!parts.has(id)) { if (parts.size >= MOST_PARTS) throw new ImportError('too-big'); parts.set(id, newPart(id)); } return parts.get(id); };
  const ROOTS = { museScore: 'museScore-file', svg: 'pdf-or-picture' };
  let byBar = false;
  const { root, repaired, cut } = readXml(text, {
    take: 'measure',
    onRoot: (name) => { byBar = name === 'score-timewise'; if (name !== 'score-partwise' && !byBar) throw new ImportError(Object.hasOwn(ROOTS, name) ? ROOTS[name] : named ?? 'not-a-score'); },
    onTake: (e, parent) => {
      const room = (n) => { if ((bars += n) > MOST_BARS || e.children.length > MOST_IN_A_BAR) throw new ImportError('too-big'); };
      room(1);
      if (!byBar) { if (parent.name === 'part') readBar(e, partOf(parent.attrs.id ?? `#${parts.size}`)); return; }
      const index = measures++;
      for (const c of kids(e, 'part')) {
        const part = partOf(c.attrs.id ?? '');
        if (c.children.length > MOST_IN_A_BAR) throw new ImportError('too-big');
        if (part.bars.length > index) continue;
        room(1 + index - part.bars.length);
        while (part.bars.length < index) readBar({ attrs: NO_ATTRS, children: [] }, part); // a part that is not there in every bar
        readBar({ attrs: e.attrs, children: c.children }, part);
      }
    },
  });
  const listed = kids(kid(root, 'part-list') ?? root ?? { children: [] }, 'score-part'), all = [...parts.values()];
  // a file that ends too early is harmless only if every part had arrived
  if (!root || (cut && (!all.length || listed.some((p) => !parts.has(p.attrs.id)) || all.some((p) => p.bars.length !== all[0].bars.length)))) throw new ImportError('damaged');
  const add = (code, more = {}) => { const n = noted.get(code); if (n) { if (n.n) n.n++; } else noted.set(code, { code, ...more }); };
  if (repaired || cut) add('repaired');
  for (const p of all) p.allDrums = p.percussion > 0 && !p.bars.some((b) => b.notes.length);
  if (!all.some((p) => p.bars.some((b) => b.notes.length))) throw new ImportError('no-notes');

  const raw = barsOf(all, (code, number) => add(code, { bar: number, n: 1 }));
  if (raw.some((b) => !b.metre)) { add('no-metre'); guessMetre(raw); }
  trueMetres(raw);
  const joined = joinSplit(raw), places = [], out = [];
  let at = 0;
  joined.forEach((b, i) => {
    let inner = at;
    for (let k = 0; k < b.parts; k++) { places[b.from + k] = inner; inner += b.cuts?.[k] ?? 0; }
    const before = joined[i - 1], short = b.length < b.full;
    out.push({ number: b.number, start: at, length: b.length, metre: b.metre, fifths: b.fifths, mode: b.mode, upbeat: short && (i === 0 || before.closes || before.metre !== b.metre) && i < joined.length - 1 });
    at += b.length;
  });
  const second = joined.find((b, i) => b.endingStart && joined[i - 1]?.endingStop);
  if (second) add('endings', { bar: second.number });

  typedFigures(all, (n) => add('figures-from-text', { n }));
  const names = new Map(listed.map((p) => [p.attrs.id, partName(p)])), score = { ...naming(root), parts: [], bars: out, length: at, tempos: [], notices: [] };
  for (const p of all) {
    const name = names.get(p.id) ?? '', part = { id: String(p.id), name, staves: p.staves, notes: [], figures: [] };
    p.bars.forEach((b, i) => {
      const from = places[i], length = raw[i].length;
      for (const n of b.notes) { const start = Math.round(n.start), dur = Math.min(Math.round(n.start + n.dur), length) - start; if (dur > 0) part.notes.push({ ...n, start: from + start, dur }); }
      for (const f of b.figures) { const start = from + Math.round(f.start); if (start < at) part.figures.push({ ...f, start, dur: f.dur && Math.round(f.dur) }); }
    });
    part.notes.sort((a, b) => a.start - b.start || midi(a.pitch) - midi(b.pitch));
    part.figures.sort((a, b) => a.start - b.start);
    tidyTies(part.notes);
    settleAll(part, out);
    if (part.notes.length || part.figures.length) score.parts.push(part);
    if (p.percussion) add('percussion');
    if ([...p.transpose.values()].some(shifts) && part.notes.length && !noted.has('transposed')) add('transposed', { what: name });
    if (p.unclear !== null) { const n = noted.get('figures-unclear'); if (n) n.n += p.unclearCount; else add('figures-unclear', { bar: raw[p.unclear]?.number, n: p.unclearCount }); }
  }
  for (const [code, key] of [['ornaments', 'ornaments'], ['hidden-notes', 'hidden']]) { const n = all.reduce((s, p) => s + p[key], 0); if (n) add(code, { n }); }
  // the same mark often stands in several parts: the first that has one at a place counts
  const tempos = new Map(); for (const p of all) p.bars.forEach((b, i) => { for (const m of b.tempos) { const start = Math.min(places[i] + m.start, at); if (!tempos.has(start)) tempos.set(start, { start, tempo: m.tempo }); } });
  score.tempos = [...tempos.values()].sort((a, b) => a.start - b.start).filter((m, i, l) => !i || l[i - 1].tempo !== m.tempo);
  score.notices = [...noted.values()];
  return score;
}
const NO_ATTRS = Object.freeze(Object.create(null));
function partName(p) {
  const shown = kid(p, 'part-name-display'), name = line(val(p, 'part-name'), 60) || line(shown ? kids(shown, 'display-text').map((t) => t.text).join(' ') : '', 60) || line(val(kid(p, 'score-instrument') ?? p, 'instrument-name'), 60);
  return /^(musicxml part|part[_ -]?\d*|untitled|unnamed.*)$/i.test(name) ? '' : name;
}
/** No time signature in the file: the most frequent length of a bar that can be written as one. */
function guessMetre(bars) {
  const seen = new Map();
  for (const b of bars) if (!b.metre) seen.set(b.length, (seen.get(b.length) ?? 0) + 1);
  const length = [...seen].sort((a, b) => b[1] - a[1])[0][0], eighths = length / (TICKS / 2), metre = !Number.isInteger(eighths) || eighths > 64 ? '4/4' : eighths % 2 ? `${eighths}/8` : `${eighths / 2}/4`;
  for (const b of bars) if (!b.metre) { b.metre = metre; b.full = metreTicks(metre); }
}
/** Ties that lead nowhere are dropped, so that whoever follows them needs no care. */
function tidyTies(notes) {
  const key = (n, t) => `${t}:${midi(n.pitch)}:${n.pitch.step}`, stops = new Map();
  for (const n of notes) if (n.tieStop) { const k = key(n, n.start), list = stops.get(k); if (list) list.push(n); else stops.set(k, [n]); n.tieStop = false; }
  for (const n of notes) if (n.tieStart) { const next = stops.get(key(n, n.start + n.dur))?.pop(); if (next) next.tieStop = true; else n.tieStart = false; }
}
function settleAll(part, bars) {
  let i = 0, b = 0;
  for (const f of part.figures) {
    if (!f.figures.some((x) => x.stroke)) continue;
    while (b + 1 < bars.length && bars[b + 1].start <= f.start) b++;
    while (i < part.notes.length && part.notes[i].start < bars[b].start) i++;
    let bass = null, left = null; // left: what sounded last, for a figure over a rest
    const see = (n) => { const end = n.start + n.dur; if (end > f.start) { if (!bass || midi(n.pitch) < midi(bass)) bass = n.pitch; } else if (!left || end > left.end || (end === left.end && midi(n.pitch) < midi(left.pitch))) left = { end, pitch: n.pitch }; };
    for (let k = Math.max(0, i - 8); k < part.notes.length && part.notes[k].start <= f.start; k++) see(part.notes[k]);
    bass ??= left?.pitch ?? null;
    settle(f.figures, bass, bars[b].fifths);
  }
}
/** Figures typed under the bass: only if the file has no real ones, and nearly everything typed there is a figure. */
function typedFigures(parts, found) {
  if (parts.some((p) => p.bars.some((b) => b.figures.length))) return;
  const many = (p, word) => p.bars.reduce((s, b) => s + b.typed.filter((t) => t.word === word && !t.more).length, 0);
  for (const p of parts.slice(-3).reverse()) for (const word of [false, true]) {
    const n = many(p, word), of = word ? p.words : p.syllables;
    if (n < 6 || n < of * 0.75) continue;
    const all = p.bars.flatMap((b) => b.typed.filter((t) => t.word === word)).map((t) => t.figures), texts = new Set(all.map((f) => JSON.stringify(f)));
    if (texts.size < 3 || all.filter((f) => f.some((x) => x.number === 8)).length * 2 > all.length) continue; // numbers of verses, signs of mensuration
    for (const b of p.bars) b.figures = b.typed.filter((t) => t.word === word).map(({ start, figures }) => ({ start, dur: null, figures }));
    found(n);
    return;
  }
}
