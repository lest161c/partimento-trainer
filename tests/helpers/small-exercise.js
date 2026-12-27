// Test help: a complete Exercise from a hand-written list of blocks, without the composing engine.
// The bass is laid out here, the upper voices come from the realiser.
import { PATTERNS, MODULATIONS } from '../../src/engine/pattern-data.js';
import { parseEvents, eventsText, parseSlots } from '../../src/engine/pattern-parse.js';
import { figuresFor } from '../../src/engine/figures.js';
import { METRES, VOICE_IDS, RANGES } from '../../src/shared/constants.js';
import { add, mul, frac, cmp } from '../../src/shared/fraction.js';
import { degreePc, fifths, midi, dia, fromDia, pcDegree, keyName, samePc } from '../../src/shared/pitch.js';
import { normaliseSettings, parseTonic } from '../../src/shared/settings.js';
import { BLOCK_BY_ID } from '../../src/shared/catalogue.js';
import { shiftsAsBlock } from '../../src/shared/languages.js';
import { voiceEvents } from '../../src/realise/index.js';
import { layVoices } from '../../src/realise/exercise.js';
import { writeVoice } from '../../src/realise/rhythm.js';

/** items: [{block, variant, role, key?: [tonic, mode], relation?, elided?, table?, alt?}] */
export function smallExercise(items, { tonic = 'C', mode = 'major', metre = '4/4', voices = 4, style = 'strict', handSpan = 'ninth', settings: extra = {} } = {}) {
  const M = METRES[metre], frame = M.frame, home = { tonic: parseTonic(tonic), mode };
  const { settings } = normaliseSettings({ key: { tonic, mode }, metre, bars: 8, style, texture: { voices, handSpan, position: 'auto' }, upperDiminution: 'none',
    modulation: { enabled: true, targets: mode === 'major' ? ['V', 'vi', 'IV', 'ii', 'iii'] : ['III', 'v', 'iv', 'VI', 'VII'], count: 'auto' }, blocks: [{ id: 'cad_compound', weight: 2 }], ...extra });
  const events = [], blocks = [], planItems = [];
  let slot = 0;
  items.forEach((it, index) => {
    const key = it.key ? { tonic: parseTonic(it.key[0]), mode: it.key[1] } : home;
    const v = (it.table ? MODULATIONS[it.table] : PATTERNS[it.block]).find((x) => x.id === it.variant);
    const ev = parseEvents(eventsText(v, key.mode));
    if (it.alt !== undefined) ev[0] = parseEvents(v.alt[it.alt])[0];
    const slots = parseSlots(v[frame]);
    const old = it.elided ? events.pop() : null;
    if (old) slot -= old.slots;
    const start = slot;
    ev.forEach((e, i) => {
      const fixed = Boolean(!it.table && BLOCK_BY_ID[it.block].fixedGuide) || Boolean(i === 0 && old?.fixed);
      const keep = i === 0 && old?.fixed ? pcDegree(key, degreePc(old.key, old.tones.find((t) => t.guide).degree)) : null;
      const tones = keep ? e.tones.map((t) => ({ ...t, guide: t.degree === keep, dir: 0 })) : e.tones;
      events.push({ ...e, tones, key, slots: slots[i], slot, block: index, fixed, start: i === 0, voicesMax: i === 0 && old ? undefined : v.maxVoices });
      slot += slots[i];
    });
    const at = (n) => mul(M.slot, frac(n));
    const id = it.block, variant = it.table ? `${it.table}/${it.variant}` : it.variant;
    blocks.push({ index, id, variant, role: it.role ?? 'drill', label: BLOCK_BY_ID[id]?.label ?? 'Change of key', start: at(start), end: at(slot), key, relation: it.relation ?? (mode === 'major' ? 'I' : 'i'), drilled: settings.blocks.some((b) => b.id === id), answerOf: null });
    planItems.push({ block: id, variant, role: it.role ?? 'drill', key, relation: it.relation ?? 'I', frameBars: (slot - start) / (frame === 'd' ? 4 : 3), elided: Boolean(old), firstAlt: it.alt ?? null });
  });
  events.forEach((e, i) => { // as in the realiser: chords of a colour block that shift as one shape
    const p = events[i - 1], shape = (x) => ({ top: x.tones.find((q) => q.guide)?.degree, tones: x.tones.map((q) => q.degree) });
    e.idiom = BLOCK_BY_ID[items[e.block].block]?.idiom ?? null;
    e.parallel = Boolean(p && p.block === e.block && e.idiom === 'colour' && shiftsAsBlock(shape(p), shape(e)));
  });
  // bass: cheapest octaves inside the range
  let layer = null;
  events.forEach((e) => {
    const pc = degreePc(e.key, e.bass), now = [];
    for (let o = 1; o < 5; o++) {
      const p = { ...pc, octave: o };
      if (midi(p) < RANGES.B[0] || midi(p) > RANGES.B[1] - 1) continue;
      const own = Math.abs(midi(p) - 48) * 0.15;
      if (!layer) { now.push({ p, cost: own, prev: null }); continue; }
      let best = null;
      for (const q of layer) {
        const d = dia(p) - dia(q.p), s = Math.abs(midi(p) - midi(q.p));
        if (e.held && d) continue;
        const cost = q.cost + own + Math.abs(d) + (Math.abs(d) > 4 ? 4 : 0) + (Math.abs(d) === 6 ? 50 : 0) + (Math.abs(d) === 3 && s === 6 ? 20 : 0) + (e.dir && Math.sign(d) !== e.dir ? 3 : 0) + (e.block && e.block !== q.block ? 0 : 0);
        if (!best || cost < best.cost) best = { p, cost, prev: q };
      }
      if (best) now.push(best);
    }
    layer = now;
  });
  const bass = [];
  for (let n = layer.sort((a, b) => a.cost - b.cost)[0]; n; n = n.prev) bass.unshift(n.p);
  const upper = voiceEvents(events, bass, settings);
  const t = (n) => mul(M.slot, frac(n));
  const harmonies = events.map((e, i) => ({ id: `h${i + 1}`, start: t(e.slot), dur: t(e.slots), block: e.block, key: e.key, bass: e.bass,
    tones: voices === 2 ? e.tones.map((x) => x.degree) : [...new Set(upper[i].filter(Boolean).map((p) => pcDegree(e.key, p)))], held: Boolean(e.held), figures: [] }));
  harmonies.forEach((h, i) => { h.figures = figuresFor(h.key, h, harmonies[i - 1], harmonies[i + 1], home); });
  const placed = events.map((e, i) => ({ ...e, at: harmonies[i].start, dur: harmonies[i].dur, harmony: harmonies[i] }));
  const ids = VOICE_IDS[voices].filter((v) => v !== 'B');
  const notes = layVoices(placed, bass, upper, ids, metre);
  notes.B = writeVoice('B', placed.map((e, i) => ({ start: e.at, dur: e.dur, pitch: bass[i], harmony: e.harmony.id, role: 'chord', join: Boolean(e.held) })), metre);
  const length = t(slot), bars = length[0] * M.bar[1] / (length[1] * M.bar[0]);
  const keys = [];
  for (const h of harmonies) {
    const l = keys[keys.length - 1];
    if (l && l.key.mode === h.key.mode && samePc(l.key.tonic, h.key.tonic)) { l.end = add(h.start, h.dur); continue; }
    const pivot = l ? { harmony: h.id, oldDegree: pcDegree(l.key, degreePc(h.key, h.bass)), newDegree: h.bass, signal: h.key.mode === 'major' ? '7' : '#7' } : null;
    if (l) l.end = h.start;
    keys.push({ key: h.key, relation: blocks[h.block].relation, start: h.start, end: add(h.start, h.dur), pivot, confirmedBy: null });
  }
  settings.bars = bars;
  if (cmp(keys[keys.length - 1].end, length)) throw new Error('keys');
  return { version: 1, id: 'pt-00000000', title: `Exercise in ${keyName(home)}`, settings, attempt: 0, metre, bars, length, key: home, fifths: fifths(home), tempo: { beat: M.beat, bpm: 72 },
    voices: VOICE_IDS[voices].map((id) => ({ id, staff: id === 'B' ? 2 : 1 })), notes, harmonies, blocks, keys, plan: { frameBars: slot / (frame === 'd' ? 4 : 3), items: planItems, dropped: [] } };
}
