// Shape of a melody: does the top voice go anywhere? Used to choose between correct versions, never to reject one.
/** @param {{midi: number, start: number, end: number}[]} notes attacks in order @param {number} total length in the same unit
 *  @returns {{range: number, repeats: number, peakAt: number, peaks: number, fall: number}}
 *  range in semitones; repeats = share of repeated notes; peakAt = place of the highest note, 0 to 1; peaks = how often it is reached; fall = mean minus last note */
export function lineShape(notes, total) {
  if (notes.length < 2) return { range: 0, repeats: 0, peakAt: 0, peaks: 1, fall: 0 };
  const m = notes.map((n) => n.midi), high = Math.max(...m);
  let repeats = 0, peaks = 0, peakAt = 0;
  notes.forEach((n, i) => {
    if (i && m[i] === m[i - 1]) repeats++;
    if (n.midi === high && m[i - 1] !== high) { if (!peaks) peakAt = n.start / total; peaks++; }
  });
  const time = notes.reduce((a, n) => a + n.end - n.start, 0), mean = notes.reduce((a, n) => a + n.midi * (n.end - n.start), 0) / time;
  return { range: high - Math.min(...m), repeats: repeats / (notes.length - 1), peakAt, peaks, fall: mean - m.at(-1) };
}
/** Penalty of a shape: a sixth of range from 12 bars on, under a third repeated notes, one highest note after the middle, no sinking at the end. */
export function linePenalty(shape, bars) {
  let p = 0;
  if (bars >= 12) p += 0.7 * Math.max(0, 9 - shape.range);
  p += 14 * Math.max(0, shape.repeats - 1 / 3);
  p += Math.min(2, 0.7 * (shape.peaks - 1));
  if (shape.peakAt < 0.5) p += 3 * (0.5 - shape.peakAt) + 0.5; else if (shape.peakAt > 0.85) p += 0.7;
  return p + 0.4 * Math.max(0, shape.fall - 7);
}
