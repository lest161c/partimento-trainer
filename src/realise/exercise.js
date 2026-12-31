// Realises the harmonies of a finished exercise: other upper voices over the same bass and figures.
import { MEANS_BY_ID, isLink, meansOf } from '../shared/modulations.js';
import { BLOCK_BY_ID } from '../shared/catalogue.js';
import { VOICE_IDS, METRES } from '../shared/constants.js';
import { add, sub, cmp, mul, div, toNumber, mod, frac } from '../shared/fraction.js';
import { pcDegree, degreePc, samePitch, samePc, midi, dia } from '../shared/pitch.js';
import { shiftsAsBlock } from '../shared/languages.js';
import { alternatives, voiceEvents } from './index.js';
import { analyse } from './chord.js';
import { writeVoice } from './rhythm.js';
import { diminishTop } from './diminish.js';
import { tidy } from './tidy.js';
import { singOver, sings } from './top-line.js';

export const noteAt = (list, t) => list?.find((n) => cmp(n.start, t) <= 0 && cmp(add(n.start, n.dur), t) > 0) ?? null;
const inside = (list, h) => (list ?? []).filter((n) => cmp(n.start, h.start) >= 0 && cmp(n.start, add(h.start, h.dur)) < 0);
const own = (block) => (block ? BLOCK_BY_ID[block.id]?.fixedGuide === true : false);

/** Harmonies as events for the voicing. Reads the existing top voice where a block prescribes it. */
export function eventsOf(exercise) {
  const { harmonies, blocks, notes, metre } = exercise;
  const M = METRES[metre], frameBar = mul(M.bar, frac(M.barsPerFrame));
  const events = [], bass = [];
  const close = blocks.find((b) => b.role === 'closing'), goal = close && [...harmonies].reverse().find((h) => cmp(h.start, close.end) < 0);
  harmonies.forEach((h, i) => {
    const b = noteAt(notes.B, h.start);
    const block = blocks[h.block], begins = block && cmp(block.start, h.start) === 0;
    const before = begins ? blocks.find((x) => x.index < h.block && cmp(x.start, h.start) < 0 && cmp(x.end, h.start) > 0) : null;
    const tops = inside(notes.S, h).concat(noteAt(notes.S, h.start) ?? []).filter((n) => n.pitch).sort((x, y) => cmp(x.start, y.start));
    const single = !notes.A?.length; // in two parts the harmony may list no more than one tone
    const token = (n) => h.tones.find((d) => samePc(degreePc(h.key, d), n.pitch)) ?? (single && n.role === 'chord' ? pcDegree(h.key, n.pitch) : undefined);
    const framed = tops.filter((n) => n.frame && inside(notes.S, h).includes(n)); // a romantic line says which of its notes are the frame
    const topNote = framed[0] ?? tops.find((n) => token(n));
    const verbatim = [block, before].some((x) => x?.id === 'sch_cudworth');
    const slot = Math.round(toNumber(div(mod(h.start, frameBar), M.slot)));
    const base = { key: h.key, bass: h.bass, held: h.held, strength: M.slotStrength[slot],
      block: h.block, start: Boolean(begins), fixed: Boolean(topNote) && (own(block) || own(before)), harmony: h, printed: new Set(h.figures.map((f) => ({ 9: 2, 8: 1 })[f.number] ?? f.number ?? 3)),
      melody: verbatim ? notes.S : null,
      topMidi: verbatim && topNote ? midi(topNote.pitch) : undefined };
    const upper = ['S', 'A', 'T'].filter((v) => notes[v]?.length);
    if (h === goal) base.top = h.tones.find((d) => samePc(degreePc(h.key, d), exercise.key.tonic)); // closes with 8 on top, even before a coda
    if (upper.length) base.voicesMax = 1 + upper.filter((v) => noteAt(notes[v], h.start)?.pitch).length;
    const tonesWith = (g) => [...new Set([...h.tones, ...(g ? [g] : [])])].map((degree) => ({ degree, guide: degree === g }));
    // shared chord with two prescribed tops: the second one begins on a later slot
    const second = before && own(block) && topNote ? framed.length ? framed.find((n) => cmp(n.start, h.start) > 0 && !samePitch(n.pitch, topNote.pitch)) : [...tops].reverse().find((n) => cmp(n.start, h.start) > 0 && mod(n.start, M.slot)[0] === 0 && n.role === 'chord' && pcDegree(h.key, n.pitch) && !samePc(n.pitch, topNote.pitch)) : null;
    if (second) {
      const first = sub(second.start, h.start);
      events.push({ ...base, dur: first, at: h.start, tones: tonesWith(token(topNote)) });
      events.push({ ...base, dur: sub(h.dur, first), at: second.start, topMidi: verbatim ? midi(second.pitch) : undefined, tones: tonesWith(pcDegree(h.key, second.pitch)), held: true, split: true, start: false });
      bass.push(b.pitch, b.pitch);
    } else { events.push({ ...base, dur: h.dur, at: h.start, tones: tonesWith(topNote ? token(topNote) : null) }); bass.push(b.pitch); }
  });
  events.forEach((e, i) => { // impressionist blocks: where the chord shifts as one shape the voices stay parallel
    const p = events[i - 1], shape = (x) => ({ top: x.tones.find((t) => t.guide)?.degree, bass: x.bass, tones: x.tones.map((t) => t.degree) });
    const own = blocks[e.block], far = isLink(own?.id) && own.variant.split(':').length > 2;
    e.idiom = BLOCK_BY_ID[own?.id]?.idiom ?? (far ? MEANS_BY_ID[meansOf(own.variant)].idiom : null);
    e.link = far; e.plain = far && (!p || p.block !== e.block || Boolean(p.plain && e.split)); // the old tonic, spelled in the new key
    e.whole = far && e.idiom === 'chromatic' || Boolean(p?.link && p.idiom === 'chromatic' && cmp(blocks[p.block].end, e.at) > 0); // what makes the change of key must be heard complete, its goal too
    if (p?.idiom === 'colour' && !e.split && shape(p).top && shape(e).top && cmp(blocks[p.block].end, e.at) > 0) e.parallel = shiftsAsBlock(shape(p), shape(e));
  });
  const solo = notes.S?.filter((n) => n.pitch && cmp(n.start, harmonies[0].start) < 0).pop();
  if (solo) events[0].after = dia(solo.pitch); // the top voice goes on from its solo
  return { events, bass };
}

/** The notes between two times, cut at both ends. */
function cut(list, from, to) {
  return list.filter((n) => cmp(n.start, to) < 0 && cmp(add(n.start, n.dur), from) > 0).map((n) => {
    const start = cmp(n.start, from) < 0 ? from : n.start, end = cmp(add(n.start, n.dur), to) > 0 ? to : add(n.start, n.dur);
    return { start, dur: sub(end, start), pitch: n.pitch, harmony: null, role: n.role, join: n.tieStop || start !== n.start };
  });
}

/** Upper voices as note lists. `voices[i]` belongs to `events[i]`; an event has at, dur and harmony {id}. */
export function layVoices(events, bass, voices, ids, metre, lead = []) {
  const notes = {};
  ids.forEach((id, k) => {
    const segments = [...(lead[k] ?? [])];
    events.forEach((e, i) => {
      const clip = k === 0 && e.melody ? cut(e.melody, e.at, add(e.at, e.dur)) : null; // prescribed melody: take the notes themselves
      if (clip) { segments.push(...clip); return; }
      const p = voices[i][k], prev = i ? voices[i - 1][k] : null;
      const tone = p && analyse(e, bass[i], events[i + 1]).tones.find((t) => samePc(t.pc, p));
      const same = p && prev && samePitch(p, prev);
      const role = same && tone?.prep === 2 ? 'suspension' : 'chord';
      segments.push({ start: e.at, dur: e.dur, pitch: p, harmony: e.harmony.id, role, join: Boolean(same && (role === 'suspension' || e.held)) });
    });
    // neighbouring rests are one rest
    const merged = [];
    for (const s of segments) { const l = merged[merged.length - 1]; if (l && !l.pitch && !s.pitch) l.dur = add(l.dur, s.dur); else merged.push({ ...s }); }
    notes[id] = writeVoice(id, merged, metre);
    for (const n of notes[id]) if (!n.harmony && cmp(n.start, events[0].at) >= 0 || !n.pitch) n.harmony = events.find((e) => cmp(e.at, n.start) <= 0 && cmp(add(e.at, e.dur), n.start) > 0)?.harmony.id ?? null;
  });
  return notes;
}

function rebuild(exercise, events, bass, voices, options) {
  const ids = VOICE_IDS[exercise.settings.texture.voices].filter((v) => v !== 'B');
  const first = exercise.harmonies[0].start;
  // notes before the first harmony (solo of an imitation) stay
  const lead = ids.map((id) => (cmp(first, [0, 1]) > 0 ? (exercise.notes[id] ?? []).filter((n) => cmp(n.start, first) < 0).map((n) => ({ ...n, join: n.tieStop })) : []));
  ids.forEach((id, k) => { if (cmp(first, [0, 1]) > 0 && !lead[k].length) lead[k] = [{ start: [0, 1], dur: first, pitch: null, harmony: null, role: 'rest' }]; });
  const upper = layVoices(events, bass, voices, ids, exercise.metre, lead);
  const sounding = new Map();
  events.forEach((e, i) => { if (!e.split) sounding.set(e.harmony.id, [...new Set(voices[i].filter(Boolean).map((p) => pcDegree(e.key, p)))]); });
  const harmonies = exercise.harmonies.map((h) => {
    const s = sounding.get(h.id), room = events.find((e) => e.harmony === h).voicesMax ?? ids.length + 1;
    return { ...h, tones: h.tones.length > room - 1 ? h.tones : s };
  });
  const out = { ...exercise, harmonies, notes: { ...upper, B: exercise.notes.B } };
  if (options.diminution === false) return out;
  return sings(exercise.settings) ? singOver(out, events, bass, voices, options) : diminishTop(out, options);
}

/** "5 on top at chord 4" -> "degree 5 on top from bar 2" */
function labelOf(text, exercise) {
  const m = /^(\S+) (on top|below the top)(?: at chord (\d+))?$/.exec(text);
  if (!m || /octave|third|fifth/.test(m[1])) return text;
  const h = exercise.harmonies[Math.min(m[3] ? m[3] - 1 : 0, exercise.harmonies.length - 1)];
  const bar = Math.floor(toNumber(div(h.start, METRES[exercise.metre].bar))) + 1;
  return `degree ${m[1]} ${m[2]}${m[3] ? ` from bar ${bar}` : ' at the beginning'}`;
}

/** All realisations worth showing: the given one first (if it has upper voices), then others by starting position.
 *  Same bass, same figures. @returns {{label: string, exercise: object}[]} */
export function realisations(exercise, options = {}) { return [...eachRealisation(exercise, options)]; }
/** One voicing written out, ever simpler: with its melody, without the ornaments, chord by chord. Only what passes the last look. */
function* versions(exercise, events, bass, voices, options, shifts) {
  for (const more of [{}, ...(sings(exercise.settings) ? [{ ornaments: false }] : []), { diminution: false }]) {
    const e = rebuild(exercise, events, bass, voices, { ...options, ...more });
    if (tidy(e, shifts)) yield e;
  }
}
/** The same one after the other, for those who stop at the first good one. `simpler` gives further versions of the same voicing, should this one not do. */
export function* eachRealisation(exercise, options = {}) {
  const { events, bass } = eventsOf(exercise);
  const given = Boolean(exercise.notes.S?.length), shifts = new Set(events.filter((e) => e.parallel).map((e) => e.at.join('/')));
  const text = (x) => JSON.stringify(['S', 'A', 'T'].map((v) => (x.notes[v] ?? []).map((n) => [n.start, n.pitch])));
  const out = given ? [{ label: 'as composed', exercise }] : [];
  yield* out;
  // what returns, as places in `events`: a harmony with two tops has two events there
  const place = new Map(events.flatMap((e, i) => (e.split ? [] : [[e.harmony, i]]))), model = (h) => { const k = exercise.returns[exercise.harmonies.indexOf(h)] ?? null; return k !== null && JSON.stringify(exercise.harmonies[k].key) === JSON.stringify(h.key) ? place.get(exercise.harmonies[k]) : null; };
  // [D] The other languages still count harmonies instead of events here, which loses some of their voicings after a split top; correcting it would change their pieces.
  const returns = exercise.returns && (exercise.settings.language === 'romantic' ? events.map((e) => (e.split ? null : model(e.harmony)))
    : exercise.returns.map((k, i) => (k !== null && JSON.stringify(exercise.harmonies[k].key) === JSON.stringify(exercise.harmonies[i].key) ? k : null)));
  const tops = exercise.settings.language === 'romantic' && given ? events.map((e) => { const n = inside(exercise.notes.S, e.harmony).find((x) => x.frame && cmp(x.start, e.at) >= 0) ?? noteAt(exercise.notes.S, e.at); return n?.pitch ? midi(n.pitch) : null; }) : null;
  for (const count of [4, 12]) { // look further only if too few pass the last test
    if (out.length > 3) break;
    for (const a of alternatives(events, bass, exercise.settings, { free: true, count, returns, tops, given: given ? events.map((e) => (e.split ? null : e.harmony.tones)) : null })) {
      const simpler = versions(exercise, events, bass, a.voices, options, shifts), e = simpler.next().value;
      if (e && !out.some((o) => text(o.exercise) === text(e))) { out.push({ label: labelOf(a.label, exercise), exercise: e }); yield { ...out.at(-1), simpler }; }
    }
  }
}

/** One new realisation. Works on a bare bass with harmonies (notes only for B) as well. */
export function realise(exercise, options = {}) {
  const { events, bass } = eventsOf(exercise);
  return rebuild(exercise, events, bass, voiceEvents(events, bass, exercise.settings), options);
}
