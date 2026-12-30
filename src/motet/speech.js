// Motifs from speech (Schütz): a clause of 4 to 8 syllables with one accent. Weak syllables stay on one note, the accent gets the leap or the
// highest note, the end falls or stays. Rows of manner.rhythms: [lengths in quarters, weight, index of the accent].

/** Steps against the first note for one clause, or null. Same result as `tune` in subject.js. */
export function speak(rhythm, accent, manner, rng) {
  const steps = [0], last = rhythm.length - 1; let leaps = 0, same = 0;
  for (let i = 1; i <= last; i++) {
    let iv;
    if (i === accent) { iv = rng.weighted([{ n: 1, weight: 2 }, { n: 2, weight: 4 }, { n: 3, weight: 4 }, { n: 4, weight: 2 }, { n: -2, weight: 1 }, { n: -3, weight: 1 }]).n; }
    else if (i < accent) iv = rng.next() < 0.72 ? 0 : rng.next() < 0.65 ? 1 : -1;
    else { const back = i === accent + 1 && Math.abs(steps[i - 1] - steps[i - 2]) > 1 ? -Math.sign(steps[i - 1] - steps[i - 2]) : 0; const r = rng.next(); iv = r < 0.27 ? 0 : back || (r < 0.8 ? -1 : r < 0.9 ? 1 : -2); }
    if (rhythm[i - 1] < 2 && Math.abs(iv) > 2 && i !== accent) return null;
    if (Math.abs(iv) > 1) leaps++; if (!iv) same++;
    steps.push(steps[i - 1] + iv);
  }
  const hi = Math.max(...steps), lo = Math.min(...steps); if (hi - lo < 2 || hi - lo > 5 || leaps > 2 || new Set(steps).size < 3 || same > last * 0.7) return null;
  for (let i = 3; i <= last; i++) if (steps[i] === steps[i - 2] && steps[i - 1] === steps[i - 3] && steps[i] !== steps[i - 1]) return null;
  let score = rng.next() * 3 + (steps[accent] === hi ? 1.5 : 0) + (steps[last] < steps[last - 1] ? 0.8 : 0) + (same >= last * 0.3 ? 1 : 0) + 0.3 * steps.length;
  if (steps.filter((x) => x === hi).length > 2) score -= 0.8;
  return { steps, score };
}
