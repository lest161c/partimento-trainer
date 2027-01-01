// Exercise -> sorted list of events in seconds. Pure; SPEC section 14.3.
import { METRES } from '../shared/constants.js';
import { members, midi } from '../shared/pitch.js';
import { toNumber } from '../shared/fraction.js';
import { pedalled } from '../shared/sustain.js';

const ORDER = ['noteOff', 'bar', 'beat', 'key', 'block', 'harmony', 'noteOn', 'end'];
export const secondsPerQuarter = (exercise, speed = 1) => 60 / (exercise.tempo.bpm * toNumber(exercise.tempo.beat)) / speed;

/** Attacks with tied notes joined: {id, voice, midi, start, end, ids} in quarter notes. */
export function attacks(exercise) {
  const out = [];
  for (const { id: voice } of exercise.voices) {
    let open = [];
    for (const n of exercise.notes[voice]) {
      const start = toNumber(n.start), end = start + toNumber(n.dur);
      if (!n.pitch) { open = []; continue; }
      const now = members(n).map((x) => {
        const m = midi(x.pitch), tied = n.tieStop && open.find((o) => o.midi === m);
        if (tied) { tied.end = end; tied.ids.push(x.id); return tied; }
        const a = { id: x.id, voice, midi: m, start, end, ids: [x.id], ...(n.role === 'passing' && voice !== 'S' ? { light: true } : {}) }; out.push(a); return a;
      });
      open = n.tieStart ? now : [];
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** The same as they sound: under the pedal the accompaniment rings to the end of its harmony, or until the same key is struck again.
 *  The melody keeps its own length, so that a line does not blur; nor does a passing note between two chords. */
export function sounding(exercise) {
  const all = attacks(exercise);
  const ends = pedalled(exercise).flat().map((h) => [toNumber(h.start), toNumber(h.end)]);
  if (!ends.length) return all;
  return all.map((a) => {
    const until = a.voice === 'S' || a.light ? a.end : ends.find(([from, to]) => from <= a.end - 1e-6 && to >= a.end - 1e-6)?.[1] ?? a.end;
    const again = all.find((b) => b.midi === a.midi && b.start > a.start + 1e-6)?.start ?? Infinity;
    return until > a.end ? { ...a, end: Math.max(a.end, Math.min(until, again)) } : a;
  });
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
