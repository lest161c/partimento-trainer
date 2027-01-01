// What an imported score hands over: a Source (SPEC-IMPORT.md, section 3). It may come from a file on the shelf, so nothing in it is taken on trust.
import { METRES, usableMetre } from '../shared/constants.js';
import { frac, toNumber } from '../shared/fraction.js';
import { samePitch } from '../shared/pitch.js';
import { pieces } from '../realise/rhythm.js';

/** How a source writes an accidental. */
export const SIGNS = { '-2': 'bb', '-1': 'b', 0: 'n', 1: '#', 2: '##' };
export const MAX_BARS = 96, MAX_FIGURES = 2000;
const GIVEN = ['printed', 'parts', 'octave'];
const WORD = /^(?:r|[A-G](?:##?|bb?)?[0-8]):([1-9]\d{0,2})~?$/, FIGURE = /^(\d{1,3})=(?:(?:(?:##|bb|[#bn])?\d{1,2}|##|bb|[#bn])(?:\/(?:(?:##|bb|[#bn])?\d{1,2}|##|bb|[#bn])){0,5})?$/, TONIC = /^([A-G])(#|b)?$/;
const words = (x) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 200) : '');
const damaged = (why) => Object.assign(new Error(`this source cannot be read: ${why}`), { code: 'DAMAGED_SOURCE' });

/** A copy with only what belongs to a Source; anything that cannot be read is an error with the code DAMAGED_SOURCE. */
export function cleanSource(x) {
  if (!x || typeof x !== 'object' || x.version !== 1) throw damaged('version');
  if (typeof x.metre !== 'string' || !usableMetre(x.metre)) throw damaged('metre');
  const length = toNumber(METRES[x.metre].bar) * 16, tonic = TONIC.exec(x.key?.tonic);
  if (!Number.isInteger(x.fifths) || Math.abs(x.fifths) > 7) throw damaged('signature');
  if (!tonic || !['major', 'minor'].includes(x.key.mode)) throw damaged('key');
  const line = (text, bars) => {
    if (typeof text !== 'string' || text.length > 200000) throw damaged('notes');
    const list = text.split('|');
    if (bars ? list.length !== bars : list.length > MAX_BARS) throw damaged('number of bars');
    list.forEach((bar, i) => { let sum = 0; for (const w of bar.split(' ')) { const m = WORD.exec(w); if (!m) throw damaged(`notes of bar ${i + 1}`); sum += Number(m[1]); } if (sum !== length) throw damaged(`bar ${i + 1} is not full`); });
    return text;
  };
  const notes = line(x.notes), bars = notes.split('|').length, figures = typeof x.figures === 'string' && x.figures.length < 100000 ? x.figures : '', over = figures ? figures.split('|') : [];
  if (!/[A-G]/.test(notes)) throw damaged('the bass only rests');
  if (figures && over.length !== bars) throw damaged('figures');
  over.forEach((bar, i) => { for (const f of bar.split(' ').filter(Boolean)) { const m = FIGURE.exec(f); if (!m || Number(m[1]) >= length) throw damaged(`figures of bar ${i + 1}`); } });
  if (figures.split('=').length > MAX_FIGURES + 1) throw damaged('too many figures'); // more than one on every sixteenth: a page would stand still over them
  const upper = (Array.isArray(x.upper) ? x.upper : []).slice(0, 3).map((u) => { if (!['S', 'A', 'T'].includes(u?.voice)) throw damaged('parts'); return { voice: u.voice, notes: line(u.notes, bars) }; }).filter((u) => /[A-G]/.test(u.notes));
  return { version: 1, title: words(x.title), composer: words(x.composer), metre: x.metre, fifths: x.fifths, key: { tonic: { step: tonic[1], alter: { '#': 1, b: -1 }[tonic[2]] ?? 0 }, mode: x.key.mode }, notes, figures,
    given: GIVEN.includes(x.given) ? x.given : figures ? 'printed' : 'octave', firstBar: Number.isInteger(x.firstBar) && Math.abs(x.firstBar) < 1e5 ? x.firstBar : 1,
    ...(Number.isFinite(x.tempo) && x.tempo > 0 ? { tempo: Math.min(240, Math.max(20, Math.round(x.tempo))) } : {}), ...(upper.length ? { upper } : {}) };
}

const SINGLE = new Set([128, 96, 64, 48, 32, 24, 16, 12, 8, 6, 4, 3, 2, 1]); // values with one sign, in 1/16 of a quarter
/** Parsed notes ({start, dur, pitch, tie} in 1/`q` of a quarter) in values that can be printed: what has no sign of its own is written as tied notes. A tie needs the same note behind it. */
export function inValues(notes, metre, q) {
  const bar = toNumber(METRES[metre].bar) * q, out = [];
  for (const n of notes) {
    if (SINGLE.has((n.dur * 16) / q) || (!n.pitch && n.dur === bar)) { out.push({ ...n }); continue; }
    const parts = pieces(metre, frac(n.start, q), frac(n.dur, q), { rest: !n.pitch, fine: true });
    parts.forEach(([start, dur], i) => out.push({ ...n, start: toNumber(start) * q, dur: toNumber(dur) * q, tie: Boolean(n.pitch) && (i < parts.length - 1 || n.tie) }));
  }
  out.forEach((n, i) => { n.tie = Boolean(n.tie && n.pitch && out[i + 1]?.pitch && samePitch(n.pitch, out[i + 1].pitch)); });
  return out;
}
/** Rests of at least `least`, over the bar lines: the chords stop there as well. */
export function longRests(notes, least) {
  const out = [];
  for (const n of notes) { const l = out.at(-1); if (n.pitch) continue; if (l && l.to === n.start) l.to = n.start + n.dur; else out.push({ from: n.start, to: n.start + n.dur }); }
  return out.filter((r) => r.to - r.from >= least);
}
