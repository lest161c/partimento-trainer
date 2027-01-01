// Scores for the tests of the import, written as text: "C3:1.5" is a note of one and a half quarters, "r" a rest, "~" a tie, "|" a bar line.
import { TICKS } from '../../src/import/index.js';

export function line(text, more = {}) {
  const out = [];
  let at = 0, tied = false;
  for (const word of text.split(/[\s|]+/)) {
    const [, name, dur, tie] = /^(r|[A-G][#b]*\d):([\d.]+)(~?)$/.exec(word), m = /^([A-G])([#b]*)(\d)$/.exec(name), long = Math.round(Number(dur) * TICKS);
    if (m) out.push({ start: at, dur: long, pitch: { step: m[1], alter: m[2].startsWith('b') ? -m[2].length : m[2].length, octave: Number(m[3]) }, voice: '1', staff: 1, tieStart: Boolean(tie), tieStop: tied, ...more });
    tied = Boolean(tie); at += long;
  }
  return out;
}
const SIGN = { '#': 1, b: -1, n: 0, '##': 2, bb: -2 };
const figure = (text) => text.split('/').map((t) => { const [, sign, n] = /^(##|bb|[#bn])?(\d*)$/.exec(t); return { number: n ? Number(n) : null, accidental: sign ? SIGN[sign] : null }; });
/**
 * parts: {id, name, notes | staves: [upper, lower], figures: {"bar:quarter": "6/5" or "--"}}; lengths of the bars in quarters, 4 each if not given.
 */
export function score(parts, { fifths = 0, mode = null, metre = '4/4', metres = null, lengths = null, numbers = null, upbeat = false } = {}) {
  const count = (parts[0].notes ?? parts[0].staves[0]).split('|').length, [n, d] = metre.split('/').map(Number), long = (i) => (lengths?.[i] ?? (n * 4) / d) * TICKS, bars = [];
  let at = 0;
  for (let i = 0; i < Math.max(count, ...parts.map((p) => (p.notes ?? p.staves[0]).split('|').length)); i++) { bars.push({ number: numbers?.[i] ?? String(i + 1), start: at, length: long(i), metre: metres?.[i] ?? metre, fifths, mode, upbeat: upbeat && i === 0 }); at += long(i); }
  return { title: 'Exercise', composer: 'Nobody', bars, length: at, tempo: null, notices: [], parts: parts.map((p) => ({ id: p.id, name: p.name ?? '', staves: p.staves?.length ?? 1,
    notes: (p.staves ?? [p.notes]).flatMap((text, i) => line(text, { staff: i + 1, voice: String(i + 1) })).sort((a, b) => a.start - b.start),
    figures: Object.entries(p.figures ?? {}).map(([place, text]) => { const [bar, q] = place.split(':').map(Number); return { start: bars[bar].start + q * TICKS, dur: null, ...(text === '--' ? { hold: true, figures: [] } : { figures: figure(text) }) }; }) })) };
}
