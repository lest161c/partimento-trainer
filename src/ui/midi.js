// Exercise -> standard MIDI file (format 1, one track per voice). Pure.
import { METRES } from '../shared/constants.js';
import { toNumber } from '../shared/fraction.js';
import { loudness, pacing } from '../shared/expression.js';
import { attacks, secondsPerQuarter } from './timeline.js';
import { pedalled } from '../shared/sustain.js';

const PPQ = 480;
const varLen = (n) => { const out = [n & 127]; while ((n >>= 7)) out.unshift((n & 127) | 128); return out; };
const ascii = (s) => [...s].map((c) => c.charCodeAt(0) & 127);
const u16 = (n) => [(n >> 8) & 255, n & 255];
const u32 = (n) => [...u16(n >>> 16), ...u16(n & 65535)];
const meta = (type, data) => [0xff, type, ...varLen(data.length), ...data];
function track(events) { // [{tick, off, data}]
  const body = [];
  let now = 0;
  for (const e of events.sort((a, b) => a.tick - b.tick || (a.off ? 0 : 1) - (b.off ? 0 : 1))) { body.push(...varLen(e.tick - now), ...e.data); now = e.tick; }
  body.push(0, 0xff, 0x2f, 0);
  return [...ascii('MTrk'), ...u32(body.length), ...body];
}
/** @param {import('../shared/types').Exercise} exercise @returns {Uint8Array} */
export function toMidi(exercise, { speed = 1, program = 6 } = {}) {
  const m = METRES[exercise.metre], tick = (q) => Math.round(q * PPQ);
  const us = Math.round(secondsPerQuarter(exercise, speed) * 1e6);
  const loud = loudness(exercise.expression), pace = pacing(exercise.expression), tempo = (x) => meta(0x51, [x >> 16, (x >> 8) & 255, x & 255]);
  const slower = (exercise.expression?.slowing ?? []).flatMap((s) => { // the tempo falls in small steps
    const from = toNumber(s.from), step = (toNumber(s.to) - from) / 4;
    return [...[0, 1, 2, 3].map((i) => ({ tick: tick(from + i * step), data: tempo(Math.round((us * (pace.to(from + (i + 1) * step) - pace.to(from + i * step))) / step)) })), { tick: tick(from + 4 * step), data: tempo(us) }];
  });
  const head = track([
    { tick: 0, data: meta(3, ascii(exercise.title)) },
    { tick: 0, data: tempo(us) }, ...slower,
    { tick: 0, data: meta(0x58, [m.beats, Math.log2(m.beatType), Math.round(24 * toNumber(m.beat)), 8]) },
    { tick: 0, data: meta(0x59, [exercise.fifths & 255, exercise.key.mode === 'minor' ? 1 : 0]) },
  ]);
  // the pedal as a pianist uses it: up with the new harmony, down again just after it
  const pedal = (ch) => pedalled(exercise).flatMap((run) => [...run.flatMap((h) => [{ tick: tick(toNumber(h.start)), off: true, data: [0xb0 | ch, 64, 0] }, { tick: tick(toNumber(h.start)) + PPQ / 16, data: [0xb0 | ch, 64, 127] }]),
    { tick: tick(toNumber(run.at(-1).end)), off: true, data: [0xb0 | ch, 64, 0] }]);
  const names = { S: 'Soprano', A: 'Alto', T: 'Tenor', B: 'Bass' };
  const all = attacks(exercise);
  const voices = exercise.voices.map(({ id }, ch) => track([
    { tick: 0, data: meta(3, ascii(names[id])) }, { tick: 0, data: [0xc0 | ch, program] }, ...(id === 'S' ? [] : pedal(ch)), // 6 = harpsichord
    ...all.filter((a) => a.voice === id).flatMap((a) => [
      { tick: tick(a.start), data: [0x90 | ch, a.midi, Math.min(127, Math.round((id === 'B' ? 92 : 74) * loud(a.start)))] },
      { tick: tick(a.end), off: true, data: [0x80 | ch, a.midi, 64] },
    ]),
  ]));
  return Uint8Array.from([...ascii('MThd'), ...u32(6), ...u16(1), ...u16(voices.length + 1), ...u16(PPQ), ...head, ...voices.flat()]);
}
