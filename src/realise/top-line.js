// The singing top line of the romantic language (src/shared/cantilena.js) over another voicing of the same harmonies.
import { METRES } from '../shared/constants.js';
import { chordOf, phrasesOf, richness, sing, SLOT } from '../shared/cantilena.js';
import { add, cmp, div, frac, mul, toNumber } from '../shared/fraction.js';
import { ownPlays } from '../figuration/scenes.js';
import { closesOnTonic } from '../shared/catalogue.js';
import { degreePc, pcKey } from '../shared/pitch.js';
import { rng } from '../shared/random.js';
import { analyse } from './chord.js';
import { topKind } from './diminish.js';
import { writeVoice } from './rhythm.js';

export const sings = (settings) => settings.language === 'romantic';

/** `exercise` has plain voices from `voices[i]` over `events[i]`; the top one is replaced. Unchanged where no line is wanted or found. */
export function singOver(exercise, events, bass, voices, { ornaments = true } = {}) {
  const { settings, metre, notes, form } = exercise, M = METRES[metre], kind = settings.difficulty > 1 || settings.upperDiminution !== 'style' ? topKind(settings) : 'none', own = ownPlays(settings);
  if ((kind === 'none' && !own) || !notes.S?.length || events.some((e) => e.melody) || cmp(events[0].at, [0, 1]) > 0) return exercise;
  const tick = (t) => Math.round(SLOT * toNumber(div(t, M.slot))), time = (n) => mul(frac(n, SLOT), M.slot), perBar = (M.frame === 'd' ? 4 : 3) * SLOT, total = tick(exercise.length);
  const lower = Object.fromEntries(Object.keys(notes).filter((v) => v !== 'S').map((v) => [v, notes[v].map((n) => ({ tick: tick(n.start), ticks: tick(n.dur), p: n.pitch }))]));
  const plain = (t) => notes.S.find((n) => cmp(n.start, t) <= 0 && cmp(add(n.start, n.dur), t) > 0), first = new Map();
  const index = new Map(exercise.harmonies.map((h, i) => [h.id, i])); // the events know the harmonies of the exercise they come from, so compare names
  const close = exercise.blocks.find((b) => b.role === 'closing'), goal = close && exercise.harmonies.findLast((h) => cmp(h.start, close.end) < 0);
  const goals = new Map(exercise.blocks.filter((b) => closesOnTonic(b.id, b.variant)).map((b) => [exercise.harmonies.findLast((h) => cmp(h.start, b.end) < 0), b.key]).map(([h, k]) => [h.id, k]));
  const frames = events.map((e, i) => {
    const tone = analyse(e, bass[i], events[i + 1]).tones.find((t) => t.pc.step === voices[i][0].step && t.pc.alter === voices[i][0].alter), at = plain(e.at);
    const f = { tick: tick(e.at), ticks: tick(e.dur), event: e.harmony, pitch: voices[i][0], key: e.key, chord: chordOf(e.key, e.bass, e.tones.map((t) => t.degree), [bass[i], ...voices[i].slice(1).filter(Boolean)]),
      named: new Set([e.harmony.bass, ...e.harmony.tones].map((d) => pcKey(degreePc(e.harmony.key, d)))), // nothing chromatic leads to a tone that only the second hand position brings
      prepared: Boolean(at.role === 'suspension' && (at.tieStop || cmp(at.start, e.at) < 0)), heavy: tone?.down === 2, bare: !i || tone?.down === 2 || e.plain || Boolean(e.split) || e.harmony.id === goal?.id, goal: e.split ? null : goals.get(e.harmony.id) ?? null, sung: null, like: null };
    if (!e.split) first.set(e.harmony.id, events[i + 1]?.split ? null : f);
    return f;
  });
  events.forEach((e, i) => { const k = exercise.returns?.[index.get(e.harmony.id)], g = k !== null && k !== undefined && first.get(exercise.harmonies[k].id); if (g && first.get(e.harmony.id) === frames[i] && g.ticks === frames[i].ticks) frames[i].like = g; });
  const phrases = phrasesOf(total / perBar, form && { id: form.id, phrases: form.phrases.map((p) => ({ ...p, from: tick(p.start) / perBar, bars: (tick(p.end) - tick(p.start)) / perBar })) }, settings);
  const second = 60 / exercise.tempo.bpm / (4 * toNumber(exercise.tempo.beat));
  const S = sing({ frames, lower, phrases, settings, rich: richness(settings, kind), second, random: rng(settings.seed, 'cantilena', exercise.attempt), total });
  if (!S) return exercise;
  return { ...exercise, notes: { ...notes, S: writeVoice('S', (ornaments ? S : S.plain).map((n) => ({ start: time(n.tick), dur: time(n.ticks), pitch: n.p, harmony: n.event.id, role: n.role, join: n.join, frame: n.frame, summit: n.summit })), metre) } };
}
