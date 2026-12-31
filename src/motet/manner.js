// What makes a manner: one table. Numbers: SPEC-MOTET.md sections 4 and 5. Durations in written quarters, weights without unit.
// A new manner is a new row; the search itself knows no composer. Rows without an entry of their own fall back to Palestrina (index.js).
const PALESTRINA = {
  // the motif: rhythms with their weight; the last note is where the free continuation begins
  rhythms: [[[4, 2, 1, 1, 2], 3], [[4, 1, 1, 1, 1, 2], 3], [[4, 2, 2, 1, 1, 2], 3], [[4, 3, 1, 1, 2], 3], [[4, 2, 1.5, 0.5, 1, 2], 2], [[4, 2, 1, 1, 1, 1, 2], 2], [[4, 1.5, 0.5, 1, 1, 2], 2], [[4, 2, 2, 2, 2], 1], [[6, 2, 1, 1, 2], 0.5],
    [[2, 1.5, 0.5, 1, 1, 2], 2], [[2, 1, 1, 1, 1, 2], 2], [[2, 2, 3, 1, 2], 2], [[2, 2, 1, 1, 2], 1], [[2, 2, 2, 1, 1, 2], 2], [[2, 2, 1.5, 0.5, 1, 1, 2], 2], [[2, 1, 1, 2, 1, 1, 2], 2], [[2, 1, 1, 1.5, 0.5, 1, 2], 2],
    [[3, 1, 1, 1, 2], 1], [[3, 1, 2, 2, 2], 2], [[3, 1, 2, 1, 1, 2], 2], [[3, 1, 1.5, 0.5, 1, 1, 2], 2], [[3, 1, 2, 1, 0.5, 0.5, 2], 2], [[2, 3, 1, 1, 1, 2], 2]],
  longFirst: 0.27, // share of the motifs that begin with a whole note or a longer one (Palestrina: 29 to 45 per cent)
  motifLeaps: [1, 2], // leaps of a third or more in a motif
  motifRepeat: 0.06, // chance that a note of the motif repeats the one before
  // distance from entry to entry in quarters
  opening: { 2: 17, 4: 14, 6: 15, 8: 24, 10: 3 },
  later: { 2: 12, 3: 3, 4: 24, 5: 3, 6: 22, 8: 18, 10: 6, 12: 4 },
  phrase: 15, // the least distance between two entries of one voice
  rest: [1, 6], // rest before an entry
  breath: 22, // after so many eighths a voice may take breath at the end of a phrase (a quarter rest)
  // points by length of the piece: number of entries of each point, 'block' = a chordal passage
  forms: { 12: [[[6, 7]]], 16: [[[8, 8]], [[4, 5], [4, 5]]], 24: [[[5, 6], [4, 5]], [[5, 6], 'block', [4, 5]]], 32: [[[5, 6], [4, 5], [4, 5]], [[5, 6], 'block', [5, 6]], [[4, 5], [4, 5], 'block', [4, 5]]] },
  blockBars: [4, 5],
  blockRhythms: [[2, 1, 1, 2, 2], [3, 1, 2, 2], [2, 1, 1, 1, 1, 2], [2, 2, 1, 1, 2], [3, 1, 1, 1, 2]],
  blockBass: [[3, 2], [4, 2], [1, 2.5], [6, 2.5], [5, 1.5], [2, 1], [0, 2]], // steps up from bass note to bass note
  bassizansStop: 0.75, // chance of 5-1 in the bass where everybody stops
  blockBass: [[3, 2], [4, 2], [1, 2.5], [6, 2.5], [5, 1.5], [2, 1], [0, 2]], // steps up from bass note to bass note
  bassizansStop: 0.75, // chance of 5-1 in the bass where everybody stops
  cadenceGap: [3.5, 10], firstCadence: 4, // bars
  cadenceAim: 5.5, // usual distance in bars
  bassizans: 0.8, bassizansFinal: 0.7, // chance that the bass adds 5-1
  suspension: 1.5, // how much the search likes a suspension
  lowSuspended: 4.5, // what it costs when the lowest voice itself is suspended
  fourth: 1.3, // how much the search likes a suspended fourth more than another suspension
  tritone: 2.5, // what a tritone in the sound of a strong beat costs
  evaded: 0.12, // chance that an inner close is turned aside by the bass
  repeat: 1.7, // what a repeated note costs in a free line
  together: 0.7, // what it costs when all voices strike together
  still: 1.6, // what a beat costs on which no voice strikes
  long: 1, short: 1, // factor on the cost of long and of short values
};
export const MANNER = { palestrina: PALESTRINA };
