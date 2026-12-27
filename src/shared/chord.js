// Root, quality and name of a harmony, from its notes alone. For the pictures and the figurations; the composer and the checker do not use it.
import { STEPS, degreePc, midi, pcKey } from './pitch.js';

const semi = (pc) => (midi({ ...pc, octave: 4 }) + 1200) % 12;
const number = (from, to) => ((STEPS.indexOf(to.step) - STEPS.indexOf(from.step) + 7) % 7) + 1;
/** Place on the line of fifths: F = -1, C = 0, G = 1, F sharp = 6. */
export const lineOfFifths = (pc) => ({ F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 })[pc.step] + 7 * pc.alter;
/** The inverse of lineOfFifths. */
export function pcAt(n) { const i = (((n + 1) % 7) + 7) % 7; return { step: 'FCGDAEB'[i], alter: Math.floor((n + 1) / 7) }; }
/** Spelled notes of a harmony, the bass first. */
export function chordPcs(h) {
  const seen = new Set();
  return [h.bass, ...h.tones].map((t) => degreePc(h.key, t)).filter((p) => !seen.has(pcKey(p)) && seen.add(pcKey(p)));
}
/** @param {{step:string, alter:number}[]} pcs the bass first
 *  @returns {{root: object, quality: 'major'|'minor'|'diminished'|'augmented'|'open', suffix: string} | null} */
export function chordOf(pcs) {
  if (!pcs.length) return null;
  let best = null;
  pcs.forEach((root, i) => {
    const gap = new Map(pcs.map((p) => [number(root, p), (semi(p) - semi(root) + 12) % 12]));
    const third = gap.get(3), fifth = gap.get(5);
    const score = (third === 3 || third === 4 ? 4 : 0) + (fifth === 7 ? 3 : fifth === 6 || fifth === 8 ? 1.5 : 0) + (gap.has(7) ? 1 : 0) - (gap.has(4) ? 1.5 : 0) - (gap.has(6) ? 1.5 : 0) - (gap.has(2) ? 1.2 : 0) + (i ? 0 : 0.6);
    if (!best || score > best.score) best = { root, gap, score };
  });
  const { root, gap } = best, third = gap.get(3), fifth = gap.get(5), seventh = gap.get(7);
  const quality = third === 4 ? (fifth === 8 ? 'augmented' : 'major') : third === 3 ? (fifth === 6 ? 'diminished' : 'minor') : 'open';
  let suffix = { major: '', minor: 'm', diminished: '°', augmented: '+', open: '' }[quality];
  if (seventh !== undefined) suffix = quality === 'diminished' ? (seventh === 9 ? '°7' : 'ø7') : `${suffix}${seventh === 11 ? 'maj7' : '7'}`;
  if (quality === 'open') suffix += gap.has(4) ? 'sus4' : gap.has(2) ? 'sus2' : '';
  return { root, quality, suffix };
}
