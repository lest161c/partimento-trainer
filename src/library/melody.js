// A given melody as an exercise: suggested harmonisations in three grades, and the setting from the hymn book. SPEC-PRACTICE.md, "Harmonising melodies".
import { METRES } from '../shared/constants.js';
import { frac, toNumber } from '../shared/fraction.js';
import { fifths, midi, pcDegree, samePc } from '../shared/pitch.js';
import { assemble } from './assemble.js';
import { chordName, harmonise, slotsOf } from './harmonise.js';
import { HYMNS } from './hymns.js';
import { ROMANTIC } from './romantic-melodies.js';
import { composers, suggest } from './romantic.js';

const Q = 8; // ticks in a quarter
const time = (n) => frac(n, Q);
export const MELODY_BY_ID = Object.fromEntries([...HYMNS, ...ROMANTIC].map((h) => [`melody-${h.id}`, h]));
export const MELODY_IDS = Object.keys(MELODY_BY_ID);
export const isRomantic = (id) => Boolean(MELODY_BY_ID[id].work);
/** The next melody of the same book. */
export const nextMelody = (id) => { const book = MELODY_IDS.filter((x) => isRomantic(x) === isRomantic(id)); return book[(book.indexOf(id) + 1) % book.length]; };
const pitchOf = (t) => { const [, step, a, o] = /^([A-G])(#*|b*)(\d)$/.exec(t); return { step, alter: a[0] === 'b' ? -a.length : a.length, octave: +o }; };
export const keyOf = (h) => { const [t, mode] = h.key.split(' '); return { tonic: { step: t[0], alter: t[1] === '#' ? 1 : t[1] === 'b' ? -1 : 0 }, mode }; };
const ticks = (h) => { const bar = toNumber(METRES[h.metre].bar) * Q; let at = h.up ? bar - h.up * Q : 0; return { bar, beat: /\/8$/.test(h.metre) ? 1.5 * Q : Q, up: h.up, ends: h.phrases.map((p) => (at += p * Q)) }; };

/** One voice as notes, with rests before an upbeat and after the end; no note crosses a bar line. */
export function lineOf(h, voice) {
  const { bar } = ticks(h), out = [];
  let at = h.up ? bar - h.up * Q : 0;
  if (at) out.push({ start: 0, dur: at, pitch: null, tie: false });
  for (const word of h[voice].split(' ')) {
    const [, name, len, tie] = /^(\w[#b]*\d?):([\d.]+)(~?)$/.exec(word), pitch = name === 'r' ? null : pitchOf(name);
    for (let left = Number(len) * Q; left > 0;) { const cut = Math.min(left, bar - (at % bar)); out.push({ start: at, dur: cut, pitch, tie: Boolean(pitch) && (left > cut || Boolean(tie)) }); at += cut; left -= cut; }
  }
  if (at % bar) out.push({ start: at, dur: bar - (at % bar), pitch: null, tie: false });
  return out;
}
const phrasesOf = (slots) => { const from = [0]; slots.forEach((s, i) => { if (s.phrase && i < slots.length - 1) from.push(i + 1); }); return from; };
const PLACE = ['root', 'third', 'fifth', 'seventh'];

function setting(id, h, rank) {
  const key = keyOf(h), S = lineOf(h, 'S'), m = ticks(h), slots = slotsOf(S, m), end = S.at(-1).start + S.at(-1).dur, ban = new Map();
  let best = null;
  for (let tries = 0; tries < 60 && best?.forced !== 0; tries++) {
    const plan = harmonise(slots, key, { rank, ban });
    if (!plan) break;
    const chords = plan.map((p, i) => ({ start: slots[i].start, dur: slots[i].dur, pitch: p.pitch, bass: p.bass, held: false, topMidi: midi(slots[i].top), from: i ? slots[i - 1].rest.at(-1)?.pitch ?? slots[i - 1].top : null, tones: p.tones.filter((t) => t !== p.bass).map((degree) => ({ degree, optional: p.tones.length > 3 && degree === p.tones[2] })),
      note: `${chordName(p.name, p.bass, p.tones)}. The melody has ${p.name === 'K' ? 'a note of the six-four' : `its ${PLACE[p.tones.indexOf(pcDegree(key, slots[i].top))]}`}.` }));
    let at;
    try {
      const made = assemble({ id, title: h.title, metre: h.metre, key, fifths: fifths(key), bpm: { '3/4': 84, '6/8': 48, '2/2': 60 }[h.metre] ?? 72, chords, blocks: phrasesOf(slots).map((from, i) => ({ id: '', label: `Phrase ${i + 1}`, from })), length: end, time, unitsPerBar: m.bar, soprano: S, piece: { id, kind: 'melody', figured: false } });
      if (!best || made.forced < best.forced) best = made;
      at = made.forcedAt;
    } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; at = [e.at]; }
    for (const i of at) if (i) { const b = ban.get(i) ?? ban.set(i, new Map()).get(i), [p, q] = [plan[i - 1], plan[i]], step = `${p.name}${p.bass}>${q.name}${q.bass}`; b.set(step, (b.get(step) ?? 0) + 3); }
  }
  if (!best) throw Object.assign(new Error(`no harmonisation of ${id}`), { code: 'NO_SOLUTION' });
  return best;
}

/** The four voices as printed; the chords are read from what sounds on each beat. */
function printed(id, h) {
  const key = keyOf(h), lines = Object.fromEntries(['S', 'A', 'T', 'B'].map((v) => [v, lineOf(h, v)])), m = ticks(h), S = lines.S, slots = slotsOf(S, m), end = S.at(-1).start + S.at(-1).dur;
  const at = (v, t) => lines[v].find((n) => n.start <= t && n.start + n.dur > t), first = slots[0].start, chords = [];
  const starts = [...new Set(['S', 'A', 'T', 'B'].flatMap((v) => lines[v].filter((n) => n.pitch && (n.start % m.beat === 0 || n.start === first)).map((n) => n.start)))].sort((a, b) => a - b), stop = lines.S.findLast((n) => n.pitch), close = stop.start + stop.dur;
  for (const [i, t] of starts.entries()) {
    const b = at('B', t), tones = ['S', 'A', 'T'].map((v) => at(v, t)?.pitch).filter(Boolean), bass = b?.pitch && pcDegree(key, b.pitch), named = [...new Set(tones.map((p) => pcDegree(key, p)).filter(Boolean))];
    if (!bass || !named.length) continue;
    const last = chords.at(-1), held = Boolean(last && b.start < t);
    if (held && named.every((d) => last.tones.some((x) => x.degree === d)) && samePc(last.pitch, b.pitch)) { last.dur = (starts[i + 1] ?? close) - last.start; continue; }
    chords.push({ start: t, dur: (starts[i + 1] ?? close) - t, pitch: b.pitch, bass, held, tones: named.map((degree) => ({ degree })) });
  }
  return assemble({ id, title: h.title, metre: h.metre, key, fifths: fifths(key), bpm: h.bpm ?? { '3/4': 84, '6/8': 48, '2/2': 60 }[h.metre] ?? 72, chords, blocks: phrasesOf(slots).map((from, i) => ({ id: '', label: `Phrase ${i + 1}`, from: Math.max(0, chords.findIndex((c) => c.start >= slots[from].start)) })), length: end, time, unitsPerBar: m.bar, lines, piece: { id, kind: 'melody', figured: false, printed: true, ...(h.work ? { by: h.by, work: h.work } : {}) } });
}

export const GRADES = ['Triads and sixth chords', 'With sevenths', 'With applied dominants'], PRINTED = 'From the hymn book';
/** Romantic tunes only: minor subdominant, Neapolitan, German sixth, applied diminished sevenths. */
export const CHROMATIC = 4;
const labelOf = (h, grade) => (grade === CHROMATIC ? 'With borrowed and altered chords' : grade < 3 ? GRADES[grade] : h.own ? `${h.by}'s own harmony` : PRINTED);
/** Every version of a melody that can be shown, the middle grade first. A tune without a setting in its source has suggestions only. */
export const versionsOf = (id) => { const h = MELODY_BY_ID[id]; return [1, 0, 2, ...(isRomantic(id) ? [CHROMATIC] : []), ...(h.B || h.own ? [3] : [])].map((grade) => ({ grade, label: labelOf(h, grade) })); };
export function buildMelody(id, grade = 1) {
  const h = MELODY_BY_ID[id];
  if (grade === 3 && !h.own) return printed(id, h);
  if (!isRomantic(id)) return setting(id, h, grade);
  const view = { ...ticks(h), line: lineOf(h, 'S'), key: keyOf(h), time };
  return grade === 3 ? composers(id, h, view) : suggest(id, h, Math.min(grade, 3), view);
}
