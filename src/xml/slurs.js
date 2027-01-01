// Phrase slurs for a romantic tune: one for each breath, which is a phrase, half a phrase or what stands between two rests [D].
import { METRES } from '../shared/constants.js';
import { midi } from '../shared/pitch.js';
import { toNumber } from '../shared/fraction.js';

const LONGEST = 4; // written bars under one slur
/** @returns {{from: string, to: string}[]} ids of the first and the last note under each slur, in order; slurs do not overlap. */
export function phraseSlurs(ex) {
  if (ex.settings?.language !== 'romantic' || !ex.form?.phrases?.length || ex.piece) return [];
  const bar = toNumber(METRES[ex.metre].bar), beat = toNumber(METRES[ex.metre].beat), line = [];
  for (const n of ex.notes.S ?? []) {
    if (!n.pitch) continue;
    const a = toNumber(n.start), z = a + toNumber(n.dur), last = line.at(-1);
    if (n.tieStop && last) Object.assign(last, { z, to: n.id }); else line.push({ a, z, from: n.id, to: n.id, m: midi(n.pitch) });
  }
  const cuts = new Set(); // k: between note k - 1 and note k
  line.forEach((n, k) => { const p = line[k - 1]; if (p && (n.a - p.z > 1e-6 || (n.m === p.m && p.z - p.a >= beat - 1e-6))) cuts.add(k); }); // a rest, or the same note struck again after a long one
  for (const p of ex.form.phrases.slice(1)) { // the upbeat belongs to what follows: the breath is after the longest note before the bar line
    const t = toNumber(p.start), near = line.flatMap((n, k) => (k && n.a > t - 0.75 * bar && n.a <= t + 1e-6 ? [k] : []));
    if (!near.length || near.some((k) => cuts.has(k))) continue;
    const length = (k) => line[k - 1].z - line[k - 1].a;
    cuts.add(near.reduce((x, k) => (length(k) >= length(x) ? k : x)));
  }
  const split = (i, j) => { // notes i to j - 1
    if (j - i < 2 || line[j - 1].a - line[i].a <= LONGEST * bar + 1e-6) return [[i, j]];
    const middle = (line[i].a + line[j - 1].z) / 2, worth = (k) => (line[k - 1].z - line[k - 1].a) / beat - Math.abs(line[k].a - middle) / bar * 2;
    const inner = Array.from({ length: j - i - 3 }, (_, n) => i + 2 + n);
    if (!inner.length) return [[i, j]];
    const k = inner.reduce((x, y) => (worth(y) > worth(x) ? y : x));
    return [...split(i, k), ...split(k, j)];
  };
  const starts = [0, ...[...cuts].sort((a, b) => a - b), line.length];
  return starts.slice(1).flatMap((j, n) => split(starts[n], j)).filter(([i, j]) => j - i > 1 && line.slice(i, j).some((n) => n.m !== line[i].m)).map(([i, j]) => ({ from: line[i].from, to: line[j - 1].to }));
}
