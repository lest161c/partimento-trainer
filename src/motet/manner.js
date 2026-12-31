// What makes a manner: one table. Numbers: SPEC-MOTET.md sections 4 and 5. Durations in written quarters, weights without unit.
// A new manner is a new row; the search itself knows no composer. Rows without an entry of their own fall back to Palestrina (index.js).
const PALESTRINA = {
  // the motif: rhythms with their weight; the last note is where the free continuation begins
  rhythms: [[[4, 2, 1, 1, 2], 3], [[4, 1, 1, 1, 1, 2], 3], [[4, 2, 2, 1, 1, 2], 3], [[4, 3, 1, 1, 2], 3], [[4, 2, 1.5, 0.5, 1, 2], 2], [[4, 2, 1, 1, 1, 1, 2], 2], [[4, 1.5, 0.5, 1, 1, 2], 2], [[4, 2, 2, 2, 2], 1], [[6, 2, 1, 1, 2], 0.5],
    [[2, 1.5, 0.5, 1, 1, 2], 2], [[2, 1, 1, 1, 1, 2], 2], [[2, 2, 3, 1, 2], 2], [[2, 2, 1, 1, 2], 1], [[2, 2, 2, 1, 1, 2], 2], [[2, 2, 1.5, 0.5, 1, 1, 2], 2], [[2, 1, 1, 2, 1, 1, 2], 2], [[2, 1, 1, 1.5, 0.5, 1, 2], 2],
    [[3, 1, 1, 1, 2], 1], [[3, 1, 2, 2, 2], 2], [[3, 1, 2, 1, 1, 2], 2], [[3, 1, 1.5, 0.5, 1, 1, 2], 2], [[3, 1, 2, 1, 0.5, 0.5, 2], 2], [[2, 3, 1, 1, 1, 2], 2]],
  longFirst: 0.32, // share of the motifs that begin with a whole note or a longer one (Palestrina: 29 to 45 per cent)
  motifLeaps: [1, 2], // leaps of a third or more in a motif
  motifRepeat: 0.06, // chance that a note of the motif repeats the one before
  // distance from entry to entry in quarters
  opening: { 2: 17, 4: 14, 6: 15, 8: 24, 10: 3 },
  later: { 2: 12, 3: 3, 4: 24, 5: 3, 6: 22, 8: 18, 10: 6, 12: 4 },
  phrase: 15, // the least distance between two entries of one voice
  rest: [1, 6], // rest before an entry
  ends: [[16, 12, 8], [16, 12, 8], [12, 8, 4], [16, 8, 4]], // eighths before the end: final close, bass on the fourth, last chord
  stopAt: [12, 8], // the close before a passage in chords lies so many eighths before it
  hush: 12, // the longest common silence before a passage in chords, in eighths
  alone: 1.5, // what it costs when one voice sings alone
  close: 4, // eighths: the least length of the last note of a phrase
  restCost: [0, 0, 0.2, 0.2, 0, 0, 0.3, 0.3, 0.9, 0.9, 1.6, 1.6, 2.2], // what a rest of so many eighths costs before an entry
  breath: 22, // after so many eighths a voice may take breath at the end of a phrase (a quarter rest)
  breathRoom: 24, pauses: [2], // a breath only so far before the next fixed note; its length
  unbroken: 0, // from this eighth on somebody must hold a note where a voice enters
  turns: 1, width: 45, // how often the search may go back from a dead end; how many ways it follows at a time
  // points by length of the piece: number of entries of each point, 'block' = a chordal passage
  forms: { 12: [[[6, 7]]], 16: [[[8, 8]], [[4, 5], [4, 5]]], 24: [[[5, 6], [4, 5]], [[5, 6], 'block', [4, 5]]], 32: [[[5, 6], [4, 5], [4, 5]], [[5, 6], 'block', [5, 6]]] },
  arrival: 4, // room for the last note of a clausula
  joins: 1, // chance that a point ends with a clausula where the next one begins
  lastEntry: { end: [40, 20], block: [40, 24], point: [26, 6] }, // the last entry of a point lies so many eighths before the final close, the chords or the next point
  clear: 22, // a voice can take part in a close so many eighths after its last entry
  span: [3, 6], distinct: 4, // compass of a motif in steps, different notes in it
  blockBars: [4, 5],
  blockRhythms: [[2, 1, 1, 2, 2], [3, 1, 2, 2], [2, 1, 1, 1, 1, 2], [2, 2, 1, 1, 2], [3, 1, 1, 1, 2]],
  blockBass: [[3, 2], [4, 2], [1, 2.5], [6, 2.5], [5, 1.5], [2, 1], [0, 2]], // steps up from bass note to bass note
  bassizansStop: 0.75, // chance of 5-1 in the bass where everybody stops
  cadenceGap: [3.5, 10], firstCadence: 4, // bars
  cadenceAim: 5.5, // usual distance in bars
  bassSings: { cantizans: 2, tenorizans: 18, bassizans: 62, free: 18 }, // what the bass does in an inner close
  bassizans: 0.8, bassizansFinal: 0.7, // chance that the bass adds 5-1
  adorned: 0.4, // chance of the small ornament at the resolution of a clausula
  openEnd: 1.5, // what an open fifth costs in the last chord
  sixth: 1, // factor on the cost of a sixth chord
  suspension: 1.5, // how much the search likes a suspension
  lowSuspended: 9, // what it costs when the lowest voice itself is suspended
  fourth: 1.3, // how much the search likes a suspended fourth more than another suspension
  empty: 0.6, // what a sound of only two different notes costs in four voices
  tritone: 2.5, // what a tritone in the sound of a strong beat costs
  evaded: 0.12, // chance that an inner close is turned aside by the bass
  repeat: 1.7, // what a repeated note costs in a free line
  together: 0.7, // what it costs when all voices strike together
  still: 1.6, // what a beat costs on which no voice strikes
  long: 1, short: 1, // factor on the cost of long and of short values
  leap: 1, syncope: 0, chords: 1, runs: 0, // factor on the cost of leaps; what a note held across a beat costs; how much full chords in root position count
};
const times = (n, entries) => Array(n).fill(entries), FORMS = (entries) => ({ 12: [times(2, entries)], 16: [times(3, entries)], 24: [times(4, entries), times(5, entries)], 32: [times(5, entries), times(6, entries)] });
/** The same forms and, from 16 bars on, those with an inner point turned into a phrase that all declaim together. */
const chanted = (forms) => Object.fromEntries(Object.entries(forms).map(([k, l]) => [k, parseInt(k) < 16 ? l : l.flatMap((f) => [f, ...f.slice(2).map((_, i) => f.map((x, j) => (j === i + 1 ? 'block' : x)))])]));
/** Early Monteverdi, the three-voice motets of 1582: every phrase of the text has a short motif of its own, three voices take it quickly, and the
 *  next one follows, often without a formal close. The counterpoint stays that of Palestrina. */
const MONTEVERDI = {
  ...PALESTRINA,
  rhythms: [[[2, 1, 1, 2], 1], [[3, 1, 2, 2], 1], [[2, 2, 1, 1, 2], 2], [[1, 1, 1, 1, 2], 2], [[2, 1, 1, 1, 2], 3], [[1.5, 0.5, 1, 1, 2], 3], [[2, 1.5, 0.5, 1, 2], 2], [[3, 1, 1, 1, 2], 2], [[1, 1, 2, 1, 2], 2],
    [[2, 1, 1, 1, 1, 2], 2], [[1, 1, 1.5, 0.5, 1, 2], 3], [[2, 1, 0.5, 0.5, 1, 2], 2], [[1, 1, 1, 0.5, 0.5, 2], 2]],
  motifRepeat: 0.28, span: [2, 5], distinct: 3,
  opening: { 3: 1, 4: 10, 5: 2, 6: 9 }, later: { 2: 2, 3: 2, 4: 10, 5: 3, 6: 7 },
  phrase: 12, rest: [1, 8], restCost: [0, 0, 0, 0, 0, 0, 0, 0.1, 0.2, 0.4, 0.6, 0.8, 1, 1.3, 1.6, 1.9, 2.2], breath: 18,
  least: 3, lone: 8, hush: 4, // nobody alone for a bar
  // one point in every piece for two voices against one (or pair against pair); most longer pieces have a phrase that all declaim together
  paired: { pairsFirst: 1, pairs: 1, opening: { 4: 3, 5: 1, 6: 3 }, apart: { 4: 4, 5: 1, 6: 3 }, close: { 4: 1 }, final: { 4: 1 }, finalApart: { 3: 1, 4: 4, 5: 1, 6: 1 } },
  blockBars: [3, 4], blockRhythms: [[1, 1, 1, 1, 2], [1.5, 0.5, 1, 1, 2], [2, 1, 1, 2], [1, 1, 2, 1, 1, 2]],
  forms: chanted({ ...FORMS([3, 4]), '12/3': [times(2, [3, 4]), times(3, [3, 3])], '16/3': [times(3, [3, 4]), times(4, [3, 3])], '24/3': [times(5, [3, 3]), times(6, [3, 3])], '32/3': [times(6, [3, 4]), times(7, [3, 3])] }),
  lastPoint: 44, clear: 18, // from the start of the last point to the final close
  joins: 0.4, arrival: 2, lastEntry: { end: [36, 14], block: [40, 24], point: [20, 2] },
  cadenceGap: [3, 9.5], firstCadence: 3.5, cadenceAim: 7,
  turns: 3, width: 70, bassizans: 0.4, adorned: 0.2, sixth: 1.6, suspension: 0.7, repeat: 1, together: 0.3,
};
/** Schütz, motets of 1648: speech gives the rhythm, groups answer each other, one passage of calls. Written quarter = his crotchet (his values are not halved). */
const SCHUETZ = {
  ...PALESTRINA, speech: true, ground: true, // the first two voices stand on the final
  rhythms: [ // lengths, weight, index of the accent
    [[1, 1, 0.5, 0.5, 1.5, 0.5, 2], 3, 4], [[0.5, 0.5, 0.5, 0.5, 1, 1], 2, 4], [[1.5, 0.5, 1, 1], 1, 2], [[1.5, 0.5, 1, 0.5, 0.5, 2], 3, 2], [[1, 0.5, 0.5, 1, 1, 2], 3, 3], [[1, 1, 1.5, 0.5, 2], 2, 2], [[1, 0.5, 0.5, 1.5, 0.5, 1, 1], 3, 3],
    [[2, 1.5, 0.5, 1, 1], 2, 1], [[0.5, 0.5, 1.5, 0.5, 1, 2], 3, 2], [[1.5, 0.5, 0.5, 0.5, 1, 1, 1], 2, 4], [[1, 0.5, 0.5, 0.5, 0.5, 1, 1], 3, 5], [[2, 1, 1, 1.5, 0.5, 2], 2, 3], [[1, 1, 2, 1, 1], 1, 2]],
  groups: { pairsFirst: 0.75, pairs: 0.6, opening: { 2: 1, 3: 2, 4: 4, 6: 3 }, apart: { 2: 5, 3: 2, 4: 3 }, close: { 1: 3, 2: 6, 3: 1 }, final: { 1: 3, 2: 4 }, finalApart: { 1: 2, 2: 6 } },
  phrase: 9, rest: [1, 14], restCost: Array.from({ length: 30 }, (_, n) => (n < 10 ? 0 : (n - 9) * 0.15)), close: 2, breath: 8, breathRoom: 12, pauses: [2, 4], width: 70, bassizans: 0.4, alone: 0.3, clear: 16, arrival: 2,
  forms: { 12: [[[4, 5], [4, 5]]], 16: [[[4, 5], 'calls', [4, 5]], [[4, 5], [4, 5]], [[4, 5], [4, 5], [4, 5]]],
    24: [[[4, 5], [4, 5], 'calls', [4, 5]], [[4, 5], 'calls', [4, 5], [4, 5]], [[4, 5], [4, 5], [4, 5], [4, 5]], [[4, 5], [4, 5], 'block', [4, 5]]],
    32: [[[4, 5], [4, 5], 'calls', [4, 5], [4, 5]], [[4, 5], [4, 5], [4, 5], 'calls', [4, 5]], [[4, 5], [4, 5], [4, 5], [4, 5], [4, 5]], [[4, 5], [4, 5], 'block', [4, 5], [4, 5]]] },
  callShare: 0.6, calls: { short: [2, 3], long: [2, 4] }, // share of the pieces from 16 bars on that have calls; how many
  company: 3, lone: 8, empty: 5, fullCalls: 10, // two voices from the third statement of a point on; one voice alone for so many eighths never; empty chords, and those in calls
  ends: [[24, 20, 8], [20, 16, 8], [24, 16, 8]], lastPoint: 36, stopAt: [12, 8, 4], lastEntry: { end: [30, 10], block: [30, 16], point: [22, 2] }, joins: 0.7,
  blockBars: [4, 5], blockRhythms: [[1, 1, 0.5, 0.5, 1, 1], [1.5, 0.5, 1, 1], [1, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 1, 1]],
  cadenceGap: [2.5, 9.5], firstCadence: 2.5, cadenceAim: 6,
  openEnd: 8, amen: 0.75, // chance of runs through the scale over the last held bass
  adorned: 0.1, liberties: 3, bold: 1.5, boldness: 0.35, // most in one piece; weight of a clausula with a bold step; chance that a suspension is struck again
  sixth: 1.4, suspension: 0.6, repeat: 0.3, together: 0.1, still: 1.6, short: 1.5,
};
/** Over a tune of its own (tune.js, chorale.js): plainer lines, more chords, repeated notes welcome. */
const PRAETORIUS = { ...PALESTRINA, tune: true, turns: 3, width: 70, repeat: 0.9, together: 0, suspension: 0.4, rest: [1, 12], breath: 26, leap: 0.65, syncope: 1.3, chords: 3.2, short: 4, runs: 0.8, restCost: Array.from({ length: 25 }, (_, n) => (n < 4 ? 0 : -Math.min(3, n * 0.25))) };
export const MANNER = { palestrina: PALESTRINA, monteverdi: MONTEVERDI, schuetz: SCHUETZ, praetorius: PRAETORIUS };
