// Reads an exercise into what the rules need: who sounds when, chords at each harmony, bar and beat names.
import { METRES, STYLES } from '../shared/constants.js';
import { add, cmp, mod, div, toNumber, mul, frac } from '../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, STEPS } from '../shared/pitch.js';
import { BLOCK_BY_ID, isKeyCadence } from '../shared/catalogue.js';
import { languageOf, shiftsAsBlock } from '../shared/languages.js';
import { MEANS_BY_ID, isLink, meansOf } from '../shared/modulations.js';
import { SIGNATURES } from './signatures.js';

export const VOICE_NAME = { S: 'soprano', A: 'alto', T: 'tenor', B: 'bass' };
export const endOf = (x) => add(x.start, x.dur);
export const isPc = (p, q) => Boolean(p && q && p.step === q.step && p.alter === q.alter);
export const isPitch = (p, q) => isPc(p, q) && p.octave === q.octave;
export const isKey = (a, b) => isPc(a.tonic, b.tonic) && a.mode === b.mode;
export const leadingOf = (key) => (key.mode === 'major' ? '7' : '#7');
/** Interval number of pitch class pc over the bass pitch class, 1..7. */
export const numberOver = (bass, pc) => ((STEPS.indexOf(pc.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1;
export const semisOver = (bass, p) => (((midi({ octave: 4, ...p }) - midi({ octave: 4, ...bass })) % 12) + 12) % 12;
/** 'octave', 'fifth', 'diminished' or null */
export function perfectKind(a, b) {
  const [hi, lo] = midi(a) >= midi(b) ? [a, b] : [b, a];
  const n = (dia(hi) - dia(lo)) % 7, s = (midi(hi) - midi(lo)) % 12;
  if (n === 0 && s === 0) return 'octave';
  if (n === 4) return s === 7 ? 'fifth' : s === 6 ? 'diminished' : null;
  return null;
}

export function buildContext(ex) {
  const M = METRES[ex.metre];
  const cx = { ex, M, voices: ex.voices.map((v) => v.id), findings: [] };
  cx.uppers = cx.voices.filter((v) => v !== 'B');
  cx.frameBar = mul(M.bar, frac(M.barsPerFrame));
  cx.slotAt = (t) => { const s = div(mod(t, cx.frameBar), M.slot); return s[1] === 1 ? s[0] : null; };
  cx.strengthAt = (t) => { const s = cx.slotAt(t); return s === null ? 0 : M.slotStrength[s]; };
  cx.barOf = (t) => Math.floor(toNumber(div(t, M.bar))) + 1;
  cx.where = (t) => {
    const beat = toNumber(div(mod(t, M.bar), M.beat)) + 1;
    return `bar ${cx.barOf(t)}, beat ${Number.isInteger(beat) ? beat : beat.toFixed(2).replace(/0$/, '')}`;
  };
  cx.at = (v, t) => { // binary search is not needed: lists are short
    const list = ex.notes[v];
    let i = cx.cursor[v];
    if (i >= list.length || cmp(list[i].start, t) > 0) i = 0;
    while (i < list.length && cmp(endOf(list[i]), t) <= 0) i++;
    cx.cursor[v] = i < list.length ? i : 0;
    return i < list.length ? list[i] : null;
  };
  cx.cursor = Object.fromEntries(cx.voices.map((v) => [v, 0]));
  cx.before = (v, t) => ex.notes[v].find((n) => cmp(endOf(n), t) === 0 || (cmp(n.start, t) < 0 && cmp(endOf(n), t) > 0)) ?? null;
  cx.pitchAt = (v, t) => cx.at(v, t)?.pitch ?? null;

  const starts = new Map();
  for (const v of cx.voices) for (const n of ex.notes[v]) starts.set(n.start.join('/'), n.start);
  cx.attacks = [...starts.values()].sort(cmp);

  cx.blockAt = (t) => { let b = null; for (const x of ex.blocks) if (cmp(x.start, t) <= 0 && cmp(x.end, t) > 0) b = x; return b; };
  cx.sig = (b) => {
    if (/^mod_/.test(b.id)) { const [k, v] = b.variant.split('/'); return SIGNATURES[k]?.find((s) => s.variant === v && s.mode === b.key.mode) ?? null; }
    return SIGNATURES[b.id]?.find((s) => s.variant === b.variant && s.mode === b.key.mode) ?? null;
  };
  // harmonies of a block, the last one possibly shared with its successor
  cx.harmoniesOf = (b) => {
    const mine = ex.harmonies.filter((h) => h.block === b.index);
    const next = ex.blocks[b.index + 1];
    if (next && cmp(next.start, b.end) < 0) { const h = ex.harmonies.find((x) => cmp(x.start, next.start) === 0); if (h) mine.push(h); }
    return mine;
  };
  cx.language = languageOf(ex.settings);
  cx.shifted = new Map(); // start of a harmony -> block in which the chord before moves into it as one shape: parallels are meant there
  for (const b of ex.blocks) {
    const sig = cx.sig(b);
    if (sig && idiomOf(b) === 'colour') cx.harmoniesOf(b).forEach((h, i) => { if (i && sig.events[i] && shiftsAsBlock(sig.events[i - 1], sig.events[i])) cx.shifted.set(h.start.join('/'), b); });
  }
  cx.isShift = (t) => cx.shifted.has(t.join('/'));
  const events = new Map();
  for (const b of ex.blocks) {
    const sig = cx.sig(b);
    if (sig) cx.harmoniesOf(b).forEach((h, i) => { if (sig.events[i]) (events.get(h.id) ?? events.set(h.id, []).get(h.id)).push({ key: b.key, event: sig.events[i], first: i === 0, sig, block: b }); });
  }
  cx.eventsOf = (h) => events.get(h.id) ?? [];

  cx.chords = ex.harmonies.map((h, i) => {
    const bass = cx.pitchAt('B', h.start);
    const upper = cx.uppers.map((v) => ({ v, note: cx.at(v, h.start) })).filter((x) => x.note?.pitch).map((x) => ({ v: x.v, note: x.note, p: x.note.pitch }));
    const appoggiatura = upper.filter((u) => u.note.role === 'appoggiatura');
    const struck = upper.map((u) => { // an appoggiatura stands for the next chord tone in the same voice
      if (u.note.role !== 'appoggiatura') return u;
      const later = ex.notes[u.v].find((n) => cmp(n.start, h.start) > 0 && cmp(n.start, endOf(h)) < 0 && n.pitch && h.tones.some((d) => isPc(degreePc(h.key, d), n.pitch)));
      return later ? { ...u, p: later.pitch } : u;
    });
    for (const u of struck) if (bass) { u.n = numberOver(bass, u.p); u.s = semisOver(bass, u.p); }
    const N = new Set(struck.map((u) => u.n));
    const claimed = new Set(h.tones.map((d) => numberOver(degreePc(h.key, h.bass), degreePc(h.key, d))));
    return { h, i, bass, upper: struck, N, claimed, appoggiatura, block: ex.blocks[h.block], resting: farLink(ex.blocks[h.block]) && cmp(ex.blocks[h.block].start, h.start) === 0 };
  });
  cx.style = STYLES[ex.settings.style];
  cx.degree = (key, p) => pcDegree(key, p);

  const seen = new Set();
  cx.report = (rule, severity, text, start, end, voices = [], notes = [], block = undefined) => {
    const id = [rule, start.join('/'), voices.join('')].join('|') + (voices.length ? '' : text);
    if (seen.has(id)) return;
    seen.add(id);
    const b = block === undefined ? cx.blockAt(start)?.index ?? null : block;
    const names = voices.map((v) => VOICE_NAME[v] ?? v);
    const who = names.length === 2 ? ` between ${names.join(' and ')}` : names.length ? ` in the ${names.join(', ')}` : '';
    cx.findings.push({ rule, severity, message: `${text}${who}, ${cx.where(start)}`, start, end, voices, notes: notes.filter(Boolean).map((n) => n.id ?? n), block: b });
  };
  return cx;
}
export const isSequence = (b) => Boolean(b) && /^(seq_|sus_chain)/.test(b.id);
export const isPedal = (b) => Boolean(b) && ['ped_tonic', 'ped_dominant', 'sch_ponte', 'sch_quiescenza'].includes(b.id);
export const isCadence = (b) => Boolean(b) && (/^cad_/.test(b.id) || b.id === 'sch_cudworth' || isKeyCadence(b.id, b.variant));
/** A change of key with the old mode in its name spells the old tonic in the new key; its first chord is a resting triad, whatever its accidentals say. */
export const farLink = (b) => isLink(b?.id) && b.variant.split(':').length > 2;
export const idiomOf = (b) => BLOCK_BY_ID[b?.id]?.idiom ?? (farLink(b) ? MEANS_BY_ID[meansOf(b.variant)].idiom : null);
