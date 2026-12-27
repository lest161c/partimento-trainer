// Exercise -> sorted list of events in seconds. Pure; SPEC section 14.3.
import { METRES } from '../shared/constants.js';
import { midi } from '../shared/pitch.js';
import { toNumber } from '../shared/fraction.js';

const ORDER = ['noteOff', 'bar', 'beat', 'key', 'block', 'harmony', 'noteOn', 'end'];
export const secondsPerQuarter = (exercise, speed = 1) => 60 / (exercise.tempo.bpm * toNumber(exercise.tempo.beat)) / speed;

/** Attacks with tied notes joined: {id, voice, midi, start, end, ids} in quarter notes. */
export function attacks(exercise) {
  const out = [];
  for (const { id: voice } of exercise.voices) {
    let open = null;
    for (const n of exercise.notes[voice]) {
      const start = toNumber(n.start), end = start + toNumber(n.dur);
      if (!n.pitch) { open = null; continue; }
      if (n.tieStop && open) { open.end = end; open.ids.push(n.id); } else out.push(open = { id: n.id, voice, midi: midi(n.pitch), start, end, ids: [n.id] });
      if (!n.tieStart) open = null;
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** @param {import('../shared/types').Exercise} exercise
 *  @param {{speed?: number, countIn?: boolean, metronome?: boolean}} [options]
 *  @returns {import('../shared/types').TimelineEvent[]} */
export function buildTimeline(exercise, { speed = 1, countIn = false, metronome = false } = {}) {
  const m = METRES[exercise.metre];
  const barLength = toNumber(m.bar), beat = toNumber(m.beat), length = toNumber(exercise.length);
  const beats = Math.round(barLength / beat);
  const spq = secondsPerQuarter(exercise, speed);
  const lead = countIn ? barLength : 0;
  const events = [];
  const at = (q, e) => events.push({ t: (q + lead) * spq, ...e });
  if (countIn) for (let i = 0; i < beats; i++) at(i * beat - lead, { type: 'beat', beat: i + 1, strong: i === 0 });
  for (let b = 0; b < exercise.bars; b++) {
    at(b * barLength, { type: 'bar', bar: b + 1 });
    if (metronome) for (let i = 0; i < beats; i++) at(b * barLength + i * beat, { type: 'beat', beat: i + 1, strong: i === 0 });
  }
  exercise.keys.forEach((k, i) => at(toNumber(k.start), { type: 'key', key: i }));
  exercise.blocks.forEach((b) => at(toNumber(b.start), { type: 'block', block: b.index }));
  exercise.harmonies.forEach((h) => at(toNumber(h.start), { type: 'harmony', harmony: h.id }));
  for (const a of attacks(exercise)) {
    at(a.start, { type: 'noteOn', note: a.id, voice: a.voice, midi: a.midi });
    at(a.end, { type: 'noteOff', note: a.id, voice: a.voice, midi: a.midi });
  }
  at(length, { type: 'end' });
  return events.sort((a, b) => (Math.abs(a.t - b.t) > 1e-9 ? a.t - b.t : ORDER.indexOf(a.type) - ORDER.indexOf(b.type)));
}
