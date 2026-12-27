// Exercise -> standard MIDI file (format 1, one track per voice). Pure.
import { METRES } from '../shared/constants.js';
import { toNumber } from '../shared/fraction.js';
import { attacks, secondsPerQuarter } from './timeline.js';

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
  const head = track([
    { tick: 0, data: meta(3, ascii(exercise.title)) },
    { tick: 0, data: meta(0x51, [us >> 16, (us >> 8) & 255, us & 255]) },
    { tick: 0, data: meta(0x58, [m.beats, Math.log2(m.beatType), Math.round(24 * toNumber(m.beat)), 8]) },
    { tick: 0, data: meta(0x59, [exercise.fifths & 255, exercise.key.mode === 'minor' ? 1 : 0]) },
  ]);
  const names = { S: 'Soprano', A: 'Alto', T: 'Tenor', B: 'Bass' };
  const all = attacks(exercise);
  const voices = exercise.voices.map(({ id }, ch) => track([
    { tick: 0, data: meta(3, ascii(names[id])) }, { tick: 0, data: [0xc0 | ch, program] }, // 6 = harpsichord
    ...all.filter((a) => a.voice === id).flatMap((a) => [
      { tick: tick(a.start), data: [0x90 | ch, a.midi, id === 'B' ? 92 : 74] },
      { tick: tick(a.end), off: true, data: [0x80 | ch, a.midi, 64] },
    ]),
  ]));
  return Uint8Array.from([...ascii('MThd'), ...u32(6), ...u16(1), ...u16(voices.length + 1), ...u16(PPQ), ...head, ...voices.flat()]);
}
