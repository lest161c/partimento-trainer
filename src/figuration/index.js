// Figurations and ornaments: a layer over a finished exercise. The harmony, the bass line and the upper voices of the exercise stay the source;
// only the way they are played changes, and only at the places of the plan. SPEC-PRACTICE.md, section 1.
import { METRES } from '../shared/constants.js';
import { cmp, eq, key, sub } from '../shared/fraction.js';
import { FIGURATION_BY_ID } from './patterns.js';
import { MANNER_BY_ID } from './manners.js';
import { cleanChoice } from './choice.js';
import { alike, crested, earlier, end, joined, later, splice } from './parts.js';
import { decorate, quickOf } from './ornaments.js';
import { draft, MIXED } from './plan.js';
import { crowned, finishCloses, settled, writeCloses } from './closes.js';
import { dressReturn, singReturn } from './sung-return.js';
import { clashes } from './close-judge.js';

export * from './patterns.js';
export * from './choice.js';
export * from './manners.js';
export { planFigures } from './plan.js';
export { closesOf } from './places.js';
export { writeCloses } from './closes.js';

/** @param {object} exercise @param {object} [choice] choice.js; the old {kind, where} is understood as well @param {{from: number[], to: number[]}[]} [reserved] regions that another painter takes over; without it every close is written in the manner of the choice (closes.js); a set of the reader's own leaves the closes as composed @returns {object} the same object for plain chords */
export function figurate(exercise, choice = {}, reserved = null) {
  if (exercise.piece?.original) return exercise; // the parts of the score itself are shown as they are
  const { as } = METRES[exercise.metre], source = as ? { ...exercise, metre: as, bars: exercise.bars * 2 } : exercise; // the figures are written for the smaller bar
  let out;
  try { out = paint(source, choice, reserved); } catch (e) { if (exercise.piece?.kind === 'import' && /no printable value/.test(e.message)) return exercise; throw e; } // an imported rhythm may be finer than any figure can follow: then it is played as written
  return out === source ? exercise : as ? { ...out, metre: exercise.metre, bars: exercise.bars } : out;
}
function paint(exercise, choice = {}, reserved = null) {
  const c = cleanChoice(choice);
  if (!c.patterns.length) return exercise;
  if (exercise.plain) return paint(exercise.plain, c, reserved); // a figuration replaces the texture of a setting
  if (!reserved) {
    const tune = crested(exercise) ? settled(exercise) : exercise;
    const source = MANNER_BY_ID[c.manner]?.returns === 'sung' ? singReturn(tune, c) : tune; // the tune comes back plain, with few changes
    let best = null;
    for (let n = 0, avoid = new Set(); n < 6; n++) { // closes that clash with the broken chords of the left hand are written once more
      const { ex, regions } = writeCloses(source, c, avoid);
      if (!regions.length && !source.sung) return best?.out ?? paint(source, c, []);
      const out = withCloses(ex, c, regions), bad = clashes(out, regions, exercise.settings?.language === 'romantic');
      if (!best || bad.length < best.bad) best = { out, bad: bad.length };
      if (bad.every((x) => avoid.has(x.sign))) break; // clean, or nothing left to try
      for (const x of bad) for (const t of [null, ...x.clash]) avoid.add(!t ? x.sign : eq(t, x.from) ? x.joints.begin : eq(t, x.arrival) ? x.joints.arrive : eq(t, x.to) ? x.joints.leave : x.sign);
    }
    return best.out;
  }
  const { items, played } = draft(exercise, c, reserved), hands = items.filter((x) => x.layer === 'accompaniment'), order = exercise.voices.map((v) => v.id);
  const notes = { ...exercise.notes }, spans = [];
  for (const v of order) { const parts = hands.filter((x) => x.voices.includes(v)).map((x) => ({ ...x, notes: played.get(x.pattern)[v] })); if (parts.length) notes[v] = splice(v, exercise.notes[v], parts, exercise.metre); }
  for (const x of hands) for (const s of real(exercise, notes, x)) spans.push({ ...s, pattern: x.pattern, voices: x.voices, place: x.place });
  for (const V of ['B', 'S']) {
    const wanted = items.filter((x) => x.layer === 'ornament' && x.voices[0] === V);
    if (!wanted.length) continue;
    const { notes: line, painted } = ornament(exercise, notes, V, wanted, c, hands.length > 0);
    if (!painted.length) continue;
    notes[V] = line;
    for (const { note, want } of painted) spans.push({ from: note.start, to: end(note), pattern: want.id, voices: [V], place: want.place });
  }
  spans.sort((a, b) => cmp(a.from, b.from) || cmp(b.to, a.to));
  const pedal = joined(hands.flatMap((x) => (played.get(x.pattern).pedal ?? []).map((p) => ({ from: later(p.start, x.from), to: earlier(p.end, x.to) })).filter((p) => cmp(p.from, p.to) < 0)).sort((a, b) => cmp(a.from, b.from))).map(({ from, to }) => ({ start: from, end: to }));
  const below = joined(hands.filter((x) => x.voices.includes('S')).flatMap((x) => (played.get(x.pattern).below ?? []).map((p) => ({ from: later(p.start, x.from), to: earlier(p.end, x.to) })).filter((p) => cmp(p.from, p.to) < 0)).sort((a, b) => cmp(a.from, b.from))).map(({ from, to }) => ({ start: from, end: to })); // here the left hand has the melody (shared/staves.js)
  const low = new Set(hands.flatMap((x) => played.get(x.pattern).low ?? [])), piano = hands.some((x) => FIGURATION_BY_ID[x.pattern].group === 'romantic'); // textures for the piano: a tenor for the left hand, the melody in front
  const voices = exercise.voices.filter((v) => v.id === 'B' || notes[v.id].some((n) => n.pitch)).map((v) => (low.has(v.id) ? { ...v, staff: 2 } : v)), patterns = [...new Set(spans.map((s) => s.pattern))];
  return { ...exercise, voices, notes: Object.fromEntries(voices.map((v) => [v.id, notes[v.id]])), ...(piano ? { balance: BALANCE } : {}), figuration: { label: labelOf(c), patterns, spans, ...(pedal.length ? { pedal } : {}), ...(below.length ? { below } : {}) } };
}
function withCloses(source, c, regions) {
  const { sung = [] } = source, { ex, figures } = sung.length ? dressReturn(source, c, regions) : { ex: source, figures: [] }, { under, sung: _, ...painted } = paint(ex, c, Object.assign([...regions, ...sung].map(({ from, to }) => ({ from, to })), { through: true })), { notes, closes, spans: crowns = [] } = crowned(finishCloses(painted, ex, regions), ex, regions, c);
  const spans = [...painted.figuration.spans, ...crowns, ...figures].sort((a, b) => cmp(a.from, b.from) || cmp(b.to, a.to)), patterns = [...new Set(spans.map((s) => s.pattern))];
  const voices = ex.voices.filter((v) => v.id === 'B' || notes[v.id]?.some((n) => n.pitch)).map((v) => painted.voices.find((x) => x.id === v.id) ?? v);
  return { ...painted, voices, notes: Object.fromEntries(voices.map((v) => [v.id, notes[v.id]])), figuration: { ...painted.figuration, patterns, spans, closes } };
}
const BALANCE = { S: 1.2, A: 0.6, T: 0.6, B: 0.72 };
function labelOf({ manner, patterns }) {
  const names = patterns.map((id) => FIGURATION_BY_ID[id].label);
  return MANNER_BY_ID[manner]?.label ?? (names.length < 4 ? names.join(', ') : `${names.length} figures`);
}
/** Where an accompaniment really changed something. A chord that the rhythm leaves as it was counts as painted between two others. */
function real(ex, notes, x) {
  const list = [];
  for (const h of ex.harmonies) {
    const from = later(h.start, x.from), to = earlier(end(h), x.to);
    if (cmp(from, to) < 0 && x.voices.some((v) => !alike(ex.notes[v], notes[v], from, to))) list.push({ from, to });
  }
  const out = [];
  for (const y of joined(list)) { const last = out.at(-1); if (last && cmp(sub(y.from, last.to), METRES[ex.metre].bar) < 0) last.to = y.to; else out.push(y); }
  return out;
}
/** Paints the ornaments of one voice. Places that belong together (legs of a sequence, a phrase that returns) end up with the same one: the one that was clean most often. */
function ornament(ex, notes, V, wanted, c, strict) {
  const quick = quickOf(ex, c.pace), at = new Map(wanted.map((x) => [key(x.from), x])), options = (x) => [x, ...(x.others ?? [])].map(({ pattern, place, play }) => ({ id: pattern, place, play, variant: x.variant }));
  const rotating = c.patterns.length === 1 && c.patterns[0] === 'mixed' && c.amount === 'all';
  const run = (only) => {
    return decorate(ex, notes, V, (n, done) => {
      const x = at.get(key(n.start));
      if (!x || !eq(x.to, end(n))) return [];
      const list = options(x), last = done.at(-1), before = last && eq(end(last.note), n.start) ? last.want.id : null; // what was painted on the note just before
      if (rotating) return MIXED.map((_, k) => MIXED[(done.length + c.turn + k * 3) % MIXED.length]).map((id) => list.find((y) => y.id === id)).filter(Boolean);
      if (only?.has(x.group)) return list.filter((y) => y.id === only.get(x.group));
      const swamps = (id) => c.amount !== 'all' && id !== x.pattern && done.filter((y) => y.want.id === id).length >= 0.3 * wanted.length; // as a substitute no pattern takes over the piece: then rather plain
      return [...list.filter((y) => y.id !== before), ...list.filter((y) => y.id === before)].filter((y) => !swamps(y.id));
    }, quick, strict);
  };
  const first = run();
  if (rotating || c.patterns.length === 1) return first;
  const votes = new Map();
  for (const { note, want } of first.painted) { const g = at.get(key(note.start)).group, v = votes.get(g) ?? votes.set(g, {}).get(g); v[want.id] = (v[want.id] ?? 0) + 1; }
  const only = new Map([...votes].filter(([g]) => wanted.filter((x) => x.group === g).length > 1).map(([g, v]) => [g, Object.keys(v).reduce((a, b) => (v[b] > v[a] ? b : a))]));
  return only.size ? run(only) : first;
}
