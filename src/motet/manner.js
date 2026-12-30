// What makes a manner: one table. Numbers: SPEC-MOTET.md sections 4 and 5. Durations in written quarters, weights without unit.
// A new manner is a new row; the search itself knows no composer. Rows without an entry of their own fall back to Palestrina (index.js).
const PALESTRINA = {
  // the motif: rhythms with their weight; the last note is where the free continuation begins
  rhythms: [[[2, 2, 1, 1, 2], 0.5], [[2, 1, 1, 2, 1, 1, 2], 2], [[4, 2, 2, 1, 1, 2], 3], [[3, 1, 1, 1, 2], 1], [[2, 1, 1, 1.5, 0.5, 1, 2], 2], [[4, 2, 1, 1, 1, 1, 2], 2], [[2, 2, 3, 1, 2], 2],
    [[3, 1, 2, 1, 0.5, 0.5, 2], 2], [[2, 1.5, 0.5, 1, 1, 2], 3], [[2, 2, 2, 1, 1, 2], 2], [[4, 2, 1.5, 0.5, 1, 1, 2], 2], [[2, 1, 1, 1, 1, 2], 3], [[2, 2, 1.5, 0.5, 1, 1, 2], 3], [[3, 1, 1.5, 0.5, 1, 1, 2], 2]],
  motifLeaps: [1, 2], // leaps of a third or more in a motif
  motifRepeat: 0.06, // chance that a note of the motif repeats the one before
  // distance from entry to entry in quarters
  opening: { 2: 17, 4: 14, 6: 15, 8: 28, 10: 6, 12: 6 },
  later: { 2: 12, 3: 3, 4: 24, 5: 3, 6: 22, 8: 18, 10: 6 },
  phrase: 15, // the least distance between two entries of one voice
  rest: [1, 6], // rest before an entry
  close: 4, // eighths: the least length of the last note of a phrase
  restCost: [0, 0, 0.2, 0.2, 0, 0, 0.3, 0.3, 0.9, 0.9, 1.6, 1.6, 2.2], // what a rest of so many eighths costs before an entry
  breath: 22, // after so many eighths a voice may take breath at the end of a phrase (a quarter rest)
  // points by length of the piece: number of entries of each point, 'block' = a chordal passage
  forms: { 12: [[[6, 7]]], 16: [[[8, 8]], [[4, 5], [4, 5]]], 24: [[[6, 7], [5, 6]], [[5, 6], 'block', [4, 5]]], 32: [[[6, 7], [5, 6], [5, 6]], [[6, 7], 'block', [6, 7]]] },
  arrival: 4, // room for the last note of a clausula
  joins: 1, // chance that a point ends with a clausula where the next one begins
  lastEntry: { end: [40, 20], block: [40, 24], point: [26, 6] }, // the last entry of a point lies so many eighths before the final close, the chords or the next point
  clear: 22, // a voice can take part in a close so many eighths after its last entry
  span: [3, 6], distinct: 4, // compass of a motif in steps, different notes in it
  blockBars: [4, 5],
  blockRhythms: [[2, 1, 1, 2, 2], [3, 1, 2, 2], [2, 1, 1, 1, 1, 2], [2, 2, 1, 1, 2], [3, 1, 1, 1, 2]],
  cadenceGap: [3.5, 9.5], firstCadence: 4, // bars
  cadenceAim: 5.5, // usual distance in bars
  bassizans: 0.4, bassizansFinal: 0.7, // chance that the bass adds 5-1
  suspension: 1.5, // how much the search likes a suspension
  repeat: 1.7, // what a repeated note costs in a free line
  together: 0.7, // what it costs when all voices strike together
  still: 1.6, // what a beat costs on which no voice strikes
  long: 1, short: 1, // factor on the cost of long and of short values
};
const times = (n, entries) => Array(n).fill(entries), FORMS = (entries) => ({ 12: [times(2, entries)], 16: [times(3, entries)], 24: [times(4, entries), times(5, entries)], 32: [times(5, entries), times(6, entries)] });
/** Early Monteverdi, the three-voice motets of 1582: every phrase of the text has a short motif of its own, three voices take it quickly, and the
 *  next one follows, often without a formal close. The counterpoint stays that of Palestrina. */
const MONTEVERDI = {
  ...PALESTRINA,
  rhythms: [[[2, 1, 1, 2], 1], [[3, 1, 2, 2], 1], [[2, 2, 1, 1, 2], 2], [[1, 1, 1, 1, 2], 2], [[2, 1, 1, 1, 2], 3], [[1.5, 0.5, 1, 1, 2], 3], [[2, 1.5, 0.5, 1, 2], 2], [[3, 1, 1, 1, 2], 2], [[1, 1, 2, 1, 2], 2],
    [[2, 1, 1, 1, 1, 2], 2], [[1, 1, 1.5, 0.5, 1, 2], 3], [[2, 1, 0.5, 0.5, 1, 2], 2], [[1, 1, 1, 0.5, 0.5, 2], 2]],
  motifRepeat: 0.2, span: [2, 5], distinct: 3,
  opening: { 3: 1, 4: 10, 5: 2, 6: 9 }, later: { 2: 2, 3: 2, 4: 10, 5: 3, 6: 7 },
  phrase: 12, rest: [1, 8], restCost: [0, 0, 0, 0, 0, 0, 0, 0.1, 0.2, 0.4, 0.6, 0.8, 1, 1.3, 1.6, 1.9, 2.2], breath: 18,
  least: 3, forms: { ...FORMS([3, 4]), '12/3': [times(2, [3, 4]), times(3, [3, 3])], '16/3': [times(3, [3, 4]), times(4, [3, 3])], '24/3': [times(5, [3, 3]), times(6, [3, 3])], '32/3': [times(6, [3, 4]), times(7, [3, 3])] },
  lastPoint: 44, clear: 18, // from the start of the last point to the final close
  joins: 0.4, arrival: 2, lastEntry: { end: [36, 14], block: [40, 24], point: [20, 2] },
  cadenceGap: [3, 9.5], firstCadence: 3.5, cadenceAim: 7,
  suspension: 0.7, repeat: 0.7, together: 0.3,
};
export const MANNER = { palestrina: PALESTRINA, monteverdi: MONTEVERDI };
