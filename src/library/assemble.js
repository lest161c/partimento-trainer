// Chords over a bass -> Exercise with upper voices. Shared by the rules of the octave and the melodies.
import { METRES } from '../shared/constants.js';
import { toNumber } from '../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, STEPS } from '../shared/pitch.js';
import { figuresFor } from '../engine/figures.js';
import { solve } from '../realise/search.js';
import { layVoices } from '../realise/exercise.js';
import { writeVoice } from '../realise/rhythm.js';

const degreeOf = (t) => t.degree;
const nameOf = (tonic) => tonic.step + (tonic.alter ? (tonic.alter > 0 ? '#' : 'b') : '');
/** What the voicing could not solve by rule is said openly. */
const finding = (h, notes, bar) => ({ rule: 'realisation', severity: 'warning', message: `The step into this chord breaks a voice-leading rule, bar ${bar}`, start: h.start, end: [h.start[0] * h.dur[1] + h.dur[0] * h.start[1], h.start[1] * h.dur[1]], voices: ['S'],
  notes: ['S', 'A', 'T'].map((v) => notes[v].find((n) => n.start.join() === h.start.join())?.id).filter(Boolean) });

/** @param {{chords: {start:number, dur:number, pitch:object, bass:string, held:boolean, tones:object[], note?:string, topMidi?:number, from?:object, voices?:object[]}[], blocks: {id:string, label:string, from:number}[], time: (n:number)=>number[], soprano?: object[]}} o
 *  start and dur are whole numbers; `time` turns them into quarters. */
export function assemble({ id, title, metre, key, fifths, bpm, chords, blocks, length, time, unitsPerBar, piece, colour = false, voicing = 0, soprano = null, lines = null, bassLine = null }) {
  const M = METRES[metre], slot = toNumber(M.slot), beatOf = (c) => toNumber(time(c.start)) / slot;
  const settings = { language: 'baroque', texture: { voices: 4, position: 'auto', handSpan: soprano || lines ? 'tenth' : 'ninth' } };
  const harmonies = chords.map((c, i) => ({ id: `h${i + 1}`, start: time(c.start), dur: time(c.dur), block: Math.max(0, blocks.findLastIndex((b) => b.from <= i)), key: c.key ?? key, bass: c.bass, tones: c.tones.map(degreeOf), held: c.held, figures: [], ...(c.note ? { note: c.note } : {}) }));
  const events = chords.map((c, i) => ({ key: harmonies[i].key, bass: c.bass, held: c.held, strength: M.slotStrength[Math.floor(beatOf(c)) % M.slotStrength.length] ?? 1, start: false, block: 0, at: harmonies[i].start, dur: harmonies[i].dur, harmony: harmonies[i], topMidi: c.topMidi, from: c.from && { m: midi(c.from), d: dia(c.from) },
    tones: c.tones.map((t) => ({ dir: 0, guide: false, optional: false, ...t })), idiom: colour ? 'colour' : null }));
  for (const e of events) for (const t of e.tones) t.optional ||= degreeOf(t) === '5' && e.tones.length > 3; // a full seventh chord may lose its fifth
  const over = (e, d) => ((STEPS.indexOf(degreePc(e.key, d).step) - STEPS.indexOf(degreePc(e.key, e.bass).step) + 7) % 7) + 1;
  const semis = (e, d) => (((midi({ ...degreePc(e.key, d), octave: 4 }) - midi({ ...degreePc(e.key, e.bass), octave: 4 })) % 12) + 12) % 12;
  for (const e of events) if (e.tones.some((t) => semis(e, degreeOf(t)) === 6)) for (const t of e.tones) t.free = semis(e, degreeOf(t)) === 9 && over(e, degreeOf(t)) === 7;
  // every tone of a chord with up to three tones must sound: the figures promise it
  const numbers = events.map((e) => (soprano || e.tones.length > 3 ? undefined : new Set(e.tones.map((t) => over(e, degreeOf(t))))));
  events.forEach((e, i) => { if (numbers[i]) e.printed = numbers[i]; });
  const end = events.at(-1);
  if (!soprano && end.bass === '1' && voicing === 0 && end.tones.some((t) => t.degree === '1')) end.top = '1';
  const rules = voicing && !soprano ? { 0: { top: events[0].tones[(voicing - 1) % events[0].tones.length].degree } } : {};
  const bass = chords.map((c) => c.pitch);
  const r = lines ? { voices: [], forced: [], cost: 0 } : chords.every((c) => c.voices) ? { voices: chords.map((c) => c.voices), forced: chords.map(() => false), cost: 0 } : [numbers, null].reduce((found, n) => (found?.voices ? found : solve(events, bass, settings, { soft: 60, rules, numbers: n })), null);
  if (!r.voices) throw Object.assign(new Error(`no realisation of ${id} at chord ${r.failAt + 1}`), { code: 'NO_SOLUTION', at: r.failAt });
  harmonies.forEach((h, i) => { const heard = [...new Set((r.voices[i] ?? []).filter(Boolean).map((p) => pcDegree(h.key, p)).filter(Boolean))]; h.tones = heard.length ? heard : h.tones; }); // the figures speak of what sounds
  harmonies.at(-1).dur = time(length - chords.at(-1).start); // the last harmony lasts through the rests of the bar
  harmonies.forEach((h, i) => { h.figures = figuresFor(h.key, h, harmonies[i - 1], harmonies[i + 1], key); });
  chords.forEach((c, i) => { if (c.figures) harmonies[i].figures = c.figures; }); // the composer's own
  const lead = chords[0].start ? ['S', 'A', 'T'].map(() => [{ start: [0, 1], dur: time(chords[0].start), pitch: null, harmony: null, role: 'rest' }]) : [], close = chords.at(-1).start + chords.at(-1).dur;
  const notes = lines ? {} : layVoices(events, bass, r.voices, ['S', 'A', 'T'], metre, lead), harmonyAt = (t) => harmonies[Math.max(0, chords.findLastIndex((c) => c.start <= t))].id;
  // every voice goes through the rhythm writer: printable values, ties over the bar line, rests before an upbeat and after the end
  const rest = (start, dur) => ({ start: time(start), dur: time(dur), pitch: null, harmony: null, role: 'rest' });
  const written = (v, list) => writeVoice(v, list.map((n, i) => (!n.pitch ? { ...rest(n.start, n.dur), harmony: n.start < chords[0].start ? null : harmonyAt(n.start) } : { start: time(n.start), dur: time(n.dur), pitch: n.pitch, harmony: n.start < chords[0].start ? null : harmonyAt(n.start), join: Boolean(n.tied ?? (i && list[i - 1].tie)), role: n.role ?? (chords.some((c) => c.start === n.start) ? 'chord' : 'passing') })), metre);
  if (lines) for (const v of ['S', 'A', 'T', 'B']) notes[v] = written(v, lines[v]);
  else {
    if (soprano) notes.S = written('S', soprano);
    const silence = (v) => writeVoice(v, [{ ...rest(close, length - close), harmony: harmonies.at(-1).id }], metre).map((n, i) => ({ ...n, id: `${v}${notes[v].length + i + 1}` }));
    if (close < length) for (const v of soprano ? ['A', 'T'] : ['S', 'A', 'T']) notes[v].push(...silence(v));
    notes.B = written('B', bassLine ?? [...(chords[0].start ? [{ start: 0, dur: chords[0].start, pitch: null }] : []), ...chords.map((c, i) => ({ start: c.start, dur: c.dur, pitch: c.pitch, tied: c.held && i > 0 })), ...(close < length ? [{ start: close, dur: length - close, pitch: null }] : [])]);
  }
  const bars = Math.ceil(length / unitsPerBar), relation = key.mode === 'major' ? 'I' : 'i', all = time(length);
  const exercise = { version: 1, id, title, settings: { ...settings, seed: 0, metre, bars, key: { tonic: nameOf(key.tonic), mode: key.mode }, modulation: { enabled: false }, blocks: [] }, attempt: 0, metre, bars, length: all, key, fifths, tempo: { beat: M.beat, bpm },
    piece, voices: ['S', 'A', 'T', 'B'].map((v) => ({ id: v, staff: v === 'B' ? 2 : 1 })), notes, harmonies,
    blocks: blocks.map((b, i) => ({ index: i, id: b.id, variant: '', role: b.id ? 'drill' : 'filler', label: b.label, start: i ? time(chords[b.from].start) : [0, 1], end: blocks[i + 1] ? time(chords[blocks[i + 1].from].start) : all, key, relation, drilled: Boolean(b.id), answerOf: null })),
    keys: [{ key, relation, start: [0, 1], end: all, pivot: null, confirmedBy: null }], plan: { frameBars: 0, items: [], dropped: [] } };
  const findings = r.forced.flatMap((f, i) => (f ? [finding(harmonies[i], notes, Math.floor(chords[i].start / unitsPerBar) + 1)] : []));
  return { exercise, report: { ok: true, errors: 0, warnings: findings.length, findings }, forced: findings.length, laid: r.voices, forcedAt: r.forced.flatMap((f, i) => (f ? [i] : [])) };
}
