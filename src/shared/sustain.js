// Where the sustaining pedal is down. `exercise.figuration.pedal`: true = throughout, or a list of stretches {start, end}, for pieces that change their texture.
// Print, MIDI and playback all ask here, so that they agree.
import { add, cmp } from './fraction.js';

/** @param {object} ex @returns {{start: number[], end: number[]}[][]} the stretches with pedal; in each the harmonies, at whose beginning it is changed */
export function pedalled(ex) {
  const pedal = ex.figuration?.pedal, all = ex.harmonies.map((h) => ({ start: h.start, end: add(h.start, h.dur) }));
  if (!pedal || !all.length) return [];
  if (pedal === true) return [all];
  return pedal.map((p) => all.filter((h) => cmp(h.end, p.start) > 0 && cmp(h.start, p.end) < 0).map((h) => ({ start: cmp(h.start, p.start) < 0 ? p.start : h.start, end: cmp(h.end, p.end) > 0 ? p.end : h.end }))).filter((l) => l.length);
}
