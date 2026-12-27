// Writes tests/fixtures/example-exercise.json: a hand-planned 8-bar exercise in the full Exercise format, so that
// checker, XML writer and interface can be built and tested before the engine exists.
import fs from 'node:fs';
import { PATTERNS, MODULATIONS } from '../src/engine/pattern-data.js';
import { parseEvents, eventsText, parseSlots } from '../src/engine/pattern-parse.js';
import { figuresFor } from '../src/engine/figures.js';
import { voice, dissonances } from './voicer.mjs';
import { degreePc, pcDegree, samePitch, samePc, dia } from '../src/shared/pitch.js';
import { frac, add, sub, cmp } from '../src/shared/fraction.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { hash32 } from '../src/shared/random.js';

const C = { tonic: { step: 'C', alter: 0 }, mode: 'major' }, G = { tonic: { step: 'G', alter: 0 }, mode: 'major' };
const { settings } = normaliseSettings({ key: { tonic: 'C', mode: 'major' }, metre: '4/4', bars: 8, style: 'strict',
  blocks: [{ id: 'sch_prinner', weight: 2 }, { id: 'cad_compound', weight: 2 }], modulation: { enabled: true, targets: ['V'], count: 1 }, seed: 7 });
// bassDir: forced leap directions; guides: replaced top degrees by event index, because joins change them
const items = [
  { block: 'sch_do_re_mi', variant: 'leading', role: 'opening', key: C, relation: 'I', label: 'Do-Re-Mi' },
  { block: 'mod_out', table: 'major:4', variant: 'up_tone', role: 'modulation', key: G, relation: 'V', label: 'To G major', elided: true, guides: { 0: '6' }, bassDir: { 2: -1 } },
  { block: 'sch_prinner', variant: 'with5', role: 'confirm', key: G, relation: 'V', label: 'Prinner', elided: false },
  { block: 'mod_back', table: 'major:5', variant: 'seventh', role: 'modulation', key: C, relation: 'I', label: 'Back to C major', elided: true, guides: { 0: '7', 1: '7', 2: '1' }, bassDir: { 0: -1 } },
  { block: 'cad_compound', variant: 'fourth', role: 'closing', key: C, relation: 'I', label: 'Compound cadence', elided: true, firstAlt: 0, bassDir: { 4: -1 } },
];
const events = [], blocks = [], planItems = [];
let t = 0;
items.forEach((it, index) => {
  const v = (it.table ? MODULATIONS[it.table] : PATTERNS[it.block]).find((x) => x.id === it.variant);
  let ev = parseEvents(eventsText(v, it.key.mode));
  if (it.firstAlt !== undefined) ev[0] = parseEvents(v.alt[it.firstAlt])[0];
  const slots = parseSlots(v.d);
  if (it.elided) t -= events.pop().slots;
  const start = t;
  ev.forEach((e, i) => {
    if (it.guides?.[i]) {
      if (!e.tones.some((x) => x.degree === it.guides[i])) throw new Error('guide');
      e.tones = e.tones.map((x) => ({ ...x, guide: x.degree === it.guides[i], dir: 0 }));
    }
    if (it.bassDir?.[i]) e.dir = it.bassDir[i];
    events.push({ ...e, key: it.key, slots: slots[i], start: t, block: index });
    t += slots[i];
  });
  const total = slots.reduce((a, b) => a + b, 0);
  blocks.push({ index, id: it.block, variant: it.table ? `${it.table}/${it.variant}` : it.variant, role: it.role, label: it.label, start: frac(start), end: frac(start + total), key: it.key, relation: it.relation,
    drilled: settings.blocks.some((b) => b.id === it.block), answerOf: null });
  planItems.push({ block: it.block, variant: blocks.at(-1).variant, role: it.role, key: it.key, relation: it.relation, frameBars: total / 4, elided: Boolean(it.elided), firstAlt: it.firstAlt ?? null });
});
const r = voice(events, C, 3, { step: 'C', alter: 0, octave: 3 }, { step: 'C', alter: 0, octave: 5 }, { span: 14 });
if (!r?.sets) throw new Error(`voicing failed at ${r?.failAt}`);
const harmonies = events.map((e, i) => ({ id: `h${i + 1}`, start: frac(e.start), dur: frac(e.slots), block: e.block, key: e.key, bass: e.bass,
  tones: [...new Set(r.sets[i].map((p) => pcDegree(e.key, p)))], held: e.held, figures: [] }));
harmonies.forEach((h, i) => { h.figures = figuresFor(h.key, h, harmonies[i - 1], harmonies[i + 1], C); });
const notes = {};
['S', 'A', 'T', 'B'].forEach((id, k) => {
  const line = events.map((e, i) => (id === 'B' ? r.bass[i] : r.sets[i][k]));
  const out = [];
  line.forEach((p, i) => {
    const e = events[i], prev = out.at(-1);
    const susp = id !== 'B' && [...dissonances(r.bass[i], r.sets[i])].includes((((dia(p) - dia(r.bass[i])) % 7) + 7) % 7 + 1);
    const n = { id: '', start: frac(e.start), dur: frac(e.slots), pitch: { step: p.step, alter: p.alter, octave: p.octave }, tieStart: false, tieStop: false, harmony: harmonies[i].id, role: susp ? 'suspension' : 'chord' };
    const joins = prev && samePitch(prev.pitch, p) && (id === 'B' ? e.held : susp);
    const barStart = e.start % 4 === 0;
    if (joins && !barStart && prev.start[0] % 4 === 0 && !susp) prev.dur = add(prev.dur, n.dur);
    else { if (joins) { prev.tieStart = true; n.tieStop = true; } out.push(n); }
  });
  out.forEach((n, i) => { n.id = `${id}${i + 1}`; });
  notes[id] = out;
});
const H = (f) => harmonies.find(f);
const pivot1 = H((h) => h.block === 1), pivot2 = H((h) => h.block === 3);
const length = frac(32);
const ex = {
  version: 1, id: `pt-${hash32(JSON.stringify(settings) + 0).toString(16).padStart(8, '0')}`, title: 'Exercise in C major', settings, attempt: 0,
  metre: '4/4', bars: 8, length, key: C, fifths: 0, tempo: { beat: [1, 1], bpm: 72 },
  voices: [{ id: 'S', staff: 1 }, { id: 'A', staff: 1 }, { id: 'T', staff: 1 }, { id: 'B', staff: 2 }], notes, harmonies, blocks,
  keys: [
    { key: C, relation: 'I', start: [0, 1], end: pivot1.start, pivot: null, confirmedBy: null },
    { key: G, relation: 'V', start: pivot1.start, end: pivot2.start, pivot: { harmony: pivot1.id, oldDegree: '1', newDegree: '4', signal: '7' }, confirmedBy: 2 },
    { key: C, relation: 'I', start: pivot2.start, end: length, pivot: { harmony: pivot2.id, oldDegree: '1', newDegree: '5', signal: '4' }, confirmedBy: 4 },
  ],
  plan: { frameBars: 8, items: planItems, dropped: [] },
};
for (const list of Object.values(notes)) { let at = [0, 1]; for (const n of list) { if (cmp(at, n.start)) throw new Error('gap'); at = add(n.start, n.dur); } if (cmp(at, length)) throw new Error('length'); }
fs.mkdirSync('tests/fixtures', { recursive: true });
const pretty = JSON.stringify(ex, null, 1).replace(/\n\s+(?=[^{}]*\})/g, ' ').replace(/\[\s+(-?\d+),\s+(\d+)\s+\]/g, '[$1, $2]');
JSON.parse(pretty);
fs.writeFileSync('tests/fixtures/example-exercise.json', pretty + '\n');
if (process.argv.includes('-v')) {
  const { figureText } = await import('../src/engine/figures.js'); const { pitchName } = await import('../src/shared/pitch.js');
  harmonies.forEach((h, i) => console.log(`bar ${Math.floor(events[i].start / 4) + 1} slot ${events[i].start % 4}  ${pitchName(h.key.tonic)}:${h.bass}  ${pitchName(r.bass[i])}  [${figureText(h.figures)}]  ${r.sets[i].map(pitchName).join(' ')}`));
}
