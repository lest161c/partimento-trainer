// Voices, harmonies, blocks and keys in the Exercise format of src/shared/types.d.ts.
import { GENRE_BY_ID } from '../shared/genres.js';
import { METRES, STYLES } from '../shared/constants.js';
import { frac, mul } from '../shared/fraction.js';
import { fifths, degreePc, pcDegree, samePitch, pcKey } from '../shared/pitch.js';
import { hash32 } from '../shared/random.js';
import { figuresFor } from './figures.js';
import { TICKS } from './expand.js';

const PRINTABLE = new Set([24, 16, 12, 8, 6, 4, 3, 2, 1]);
/** Cuts a note into printable pieces; all numbers in sixteenths. */
export function splitNote(start, dur, metre) {
  const m = METRES[metre], bar = (m.bar[0] / m.bar[1]) * 4, compound = m.slot[1] === 2;
  const out = [];
  const legal = (s, d) => {
    if (!PRINTABLE.has(d)) return false;
    const e = s + d;
    if (compound) {
      const crossesBeat = Math.floor(s / 6) !== Math.floor((e - 1) / 6);
      if (crossesBeat && (d % 6 || s % 6)) return false;
      return !(bar === 24 && s < 12 && e > 12 && s !== 0);
    }
    if (bar === 16 && s % 8 && s < 8 && e > 8) return false;
    return !(s % 4 && Math.floor(s / 4) !== Math.floor((e - 1) / 4) && s % 2);
  };
  const cut = (s, d) => { // inside one bar
    if (legal(s, d)) { out.push(d); return; }
    const points = compound ? [12, 6, 18, 2, 1] : bar === 16 ? [8, 4, 12, 2, 1] : [4, 8, 2, 1];
    for (const p of points) {
      if (p >= 4) { if (s < p && s + d > p) { cut(s, p - s); cut(p, s + d - p); return; } } else {
        const q = (Math.floor(s / p) + 1) * p;
        if (q < s + d) { cut(s, q - s); cut(q, s + d - q); return; }
      }
    }
    throw new Error(`cannot write ${d} sixteenths at ${s}`);
  };
  let s = start, left = dur;
  while (left > 0) { const room = bar - (s % bar), d = Math.min(room, left); cut(s % bar, d); s += d; left -= d; }
  return out;
}
const flat = { '-1': '-flat', 0: '', 1: '-sharp' };
export const keyText = (k) => `${k.tonic.step}${flat[k.tonic.alter]} ${k.mode}`;

export function assemble({ settings, attempt, home, plan, moves, events, blocks, solo, steps, bass, voices, slots }) {
  const M = METRES[settings.metre], per16 = M.slot[1] === 2 ? 2 : 3; // ticks per sixteenth
  const time = (tick) => mul(frac(tick, TICKS), M.slot);
  const firstStep = events.map((_, i) => steps.find((s) => s.event === i));
  // Bass and figure must name the chord the pattern means. Where there are fewer voices than tones, the harmony
  // (and with it the figure) therefore names all tones of the pattern, sounding or not.
  const tonesOf = (e, set) => {
    const sung = [...new Set(set.map((p) => pcDegree(e.key, p)))], meant = e.tones.filter((t) => !t.optional).map((t) => t.degree);
    return meant.length > set.length ? [...new Set([...sung, ...meant])] : sung;
  };
  const harmonies = events.map((e, i) => ({ id: `h${i + 1}`, start: time(e.tick), dur: time(e.ticks), block: e.block, key: e.key, bass: e.bass,
    tones: tonesOf(e, firstStep[i].set), held: e.held, figures: [] }));
  harmonies.forEach((h, i) => { h.figures = figuresFor(h.key, h, harmonies[i - 1], harmonies[i + 1], home); });

  const order = { 2: ['S', 'B'], 3: ['S', 'A', 'B'], 4: ['S', 'A', 'T', 'B'] }[settings.texture.voices];
  const notes = {};
  for (const v of order) {
    const merged = []; // sounds that need no new note head
    for (const a of voices[v]) {
      const last = merged.at(-1);
      const silent = last && !last.p && !a.p, sing = last && last.p && a.p && a.join && samePitch(last.p, a.p);
      if ((silent && a.event !== -1 && last.event !== -1) || (sing && a.role !== 'suspension')) last.ticks += a.ticks;
      else merged.push({ ...a, tied: Boolean(sing) });
    }
    const list = [];
    for (const a of merged) {
      let at = a.tick / per16;
      const pieces = splitNote(at, a.ticks / per16, settings.metre);
      pieces.forEach((d, k) => {
        const tick = at * per16;
        const tieStop = Boolean(a.p) && (k > 0 || a.tied);
        if (tieStop) list.at(-1).tieStart = true;
        const h = events.findLastIndex((e) => e.tick <= tick);
        const p = a.p;
        list.push({ id: `${v}${list.length + 1}`, start: frac(at, 4), dur: frac(d, 4), pitch: p ? { step: p.step, alter: p.alter, octave: p.octave } : null,
          tieStart: false, tieStop, harmony: h < 0 ? null : harmonies[h].id, role: a.role === 'suspension' && k > 0 && h !== a.event ? 'chord' : a.role, ...(a.frame && k === 0 ? { frame: true } : {}), ...(a.summit && k === 0 ? { summit: true } : {}) });
        at += d;
      });
    }
    notes[v] = list;
  }

  const spans = blocks.map((b) => ({ index: b.index, id: b.id, variant: b.variant, role: b.role,
    label: b.label ?? `${b.id === 'mod_back' ? 'Back to' : 'To'} ${keyText(b.key)}`,
    start: time(b.start * TICKS), end: time(b.end * TICKS), key: b.key, relation: b.relation, drilled: b.drilled, answerOf: b.answerOf, ...(b.copyOf !== undefined ? { copyOf: b.copyOf } : {}) }));
  const length = time(slots * TICKS), keys = [];
  const open = (b, pivot) => {
    if (keys.length) keys.at(-1).end = b.start;
    keys.push({ key: b.key, relation: b.relation, start: b.start, end: length, pivot, confirmedBy: null });
  };
  spans.forEach((b, i) => {
    if (i === 0) open(b, null);
    else if (b.id.startsWith('mod_')) {
      const old = keys.at(-1).key, own = harmonies.filter((h) => h.block === i || (h.block === i + 1 && plan.items[i + 1]?.elided && h === harmonies.find((x) => x.block === i + 1)));
      const oldScale = new Set(['1', '2', '3', '4', '5', '6', '7'].map((d) => pcKey(degreePc(old, d))));
      const foreign = own.slice(1).flatMap((h) => [h.bass, ...h.tones]).find((d) => !oldScale.has(pcKey(degreePc(b.key, d))));
      open(b, { harmony: own[0].id, oldDegree: '1', newDegree: own[0].bass, signal: foreign ?? (b.variant.split(':').length > 2 ? null : b.key.mode === 'major' ? '7' : '#7') });
    } else if (moves[i].cadence && keys.at(-1).confirmedBy === null) keys.at(-1).confirmedBy = i;
  });
  // how often each selected block is practised, and where
  const drills = settings.blocks.map(({ id }) => {
    const own = spans.filter((b) => b.id === id);
    return { id, statements: own.length, keys: [...new Set(own.map((b) => keyText(b.key)))], bars: own.map((b) => Math.floor((b.start[0] * M.bar[1]) / (b.start[1] * M.bar[0])) + 1) };
  }).filter((d) => d.id !== 'dim_bass');
  const style = STYLES[settings.style], barTicks = (METRES[settings.metre].frame === 'd' ? 4 : 3) * TICKS, bars = (x) => ({ start: time(x.from * barTicks), end: time((x.from + x.bars) * barTicks) });
  const form = plan.form && { id: plan.form.id, sections: plan.form.sections.map((x) => ({ letter: x.letter, ...bars(x) })),
    phrases: plan.form.phrases.map((p) => ({ section: p.section, motif: p.motif, ...bars(p), close: p.close, relation: p.relation, like: p.like, whole: p.whole })) };
  const { form: _, ...rest } = plan, sung = settings.language === 'romantic' && !notes.S?.[0]?.pitch && notes.S?.find((n) => n.pitch); // the accompaniment begins alone, the tune enters with an upbeat (cantilena.js)
  return {
    version: 1, id: `pt-${hash32(JSON.stringify(settings) + attempt).toString(16).padStart(8, '0')}`, title: `${GENRE_BY_ID[settings.genre]?.label ?? 'Exercise'} in ${keyText(home)}`,
    settings, attempt, metre: settings.metre, bars: settings.bars, length, key: home, fifths: fifths(home),
    tempo: { beat: M.beat, bpm: settings.tempo === 'auto' ? style.tempo[settings.metre] ?? { '4/4': 72, '2/2': 88, '3/4': 76, '6/8': 60, '12/8': 60 }[settings.metre] : settings.tempo },
    voices: order.map((id) => ({ id, staff: id === 'B' ? 2 : 1 })), notes, harmonies, blocks: spans, keys, plan: { ...rest, drills }, ...(form ? { form } : {}), ...(events.some((e) => e.like !== undefined) && form.id !== 'ground' ? { returns: events.map((e) => e.like ?? null) } : {}),
    ...(sung ? { upbeat: sung.start } : {}),
  };
}
