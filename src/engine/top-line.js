// Hands the harmonies of a romantic piece to the singing line (src/shared/cantilena.js) and puts the result in the place of the plain top voice.
import { METRES, STYLES } from '../shared/constants.js';
import { chordOf, phrasesOf, richness, sing, SLOT } from '../shared/cantilena.js';
import { closesOnTonic } from '../shared/catalogue.js';
import { diminutionLevels } from './diminution.js';
import { attackBreaches } from './texture.js';

export const sings = (settings) => settings.language === 'romantic' && diminutionLevels(settings).top !== 'none';
/** Seconds of a sixteenth note. */
export const sixteenth = (settings) => { const M = METRES[settings.metre], bpm = settings.tempo === 'auto' ? STYLES[settings.style].tempo[settings.metre] ?? 72 : settings.tempo; return 60 / bpm / ((4 * M.beat[0]) / M.beat[1]); };
/** The phrases of the plan, as the line needs them: a varied return and the variations over a ground are richer. */
export function phrasesFor(form, bars, settings) {
  if (!form) return phrasesOf(bars);
  return form.phrases.map((p, i) => ({ from: p.from, bars: p.bars, motif: p.motif, richer: form.id !== 'ground' && p.like !== null && settings.form?.returns === 'varied', ...(form.id === 'ground' ? { variation: i } : {}) }));
}

export function singTop({ events, blocks, bass, ends, steps, settings, total }, voices, form, random) {
  const bars = total / (SLOT * (METRES[settings.metre].frame === 'd' ? 4 : 3)), ground = form?.id === 'ground', { S: plain, ...lower } = voices, byEvent = new Map();
  const frames = steps.map((s) => {
    const e = events[s.event], half = Math.floor(e.slots / 2), tick = e.tick + (s.part === 2 ? half * SLOT : 0), ticks = (s.part === 0 ? e.slots : s.part === 1 ? half : e.slots - half) * SLOT, block = blocks[e.block];
    // `bare`: no appoggiatura there; the goal of the piece stands at once, also before a coda
    const frame = { tick, ticks, event: s.event, pitch: s.set[0], key: e.key, chord: chordOf(e.key, e.bass, e.tones.map((t) => t.degree), [bass[s.event], ends[s.event], ...s.set.slice(1)]), prepared: s.prepared[0], heavy: s.falls[0],
      bare: s.event === 0 || s.falls[0] || e.plain || s.part === 2 || (e.lastOfBlock && block.role === 'closing') || blocks[e.joined]?.role === 'closing', goal: s.part === 2 ? null : e.joinedKey && closesOnTonic(e.joinedSource, blocks[e.joined].variant) ? e.joinedKey : e.lastOfBlock && closesOnTonic(e.source, e.variant) ? e.key : null, sung: e.melody ? plain.filter((n) => n.event === s.event) : null, like: null };
    if (e.like !== undefined && !ground && block.variation === undefined && !s.part) { const g = byEvent.get(e.like); if (g && !g.split && g.ticks === ticks) frame.like = g; }
    if (s.part === 0) byEvent.set(s.event, frame); else byEvent.set(s.event, { ...frame, split: true });
    return frame;
  });
  const S = sing({ frames, lower, phrases: phrasesFor(form, bars, settings), settings, rich: richness(settings, diminutionLevels(settings).top), second: sixteenth(settings), random, total });
  const sung = S && { S, ...lower }, bad = sung && attackBreaches(sung, events);
  if (globalThis.TRACE_LINE) globalThis.TRACE_LINE(S ? bad : null, events);
  return sung && !bad.length ? sung : voices;
}
