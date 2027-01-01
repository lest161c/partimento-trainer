// The home key of an excerpt: signature, first and last bass note, and which notes sound how long. What a file says about the mode counts little: many programs always write "major".
import { STEPS, degreePc, fifths, pcDegree, samePc } from '../shared/pitch.js';

/** How much each degree belongs to a key (after Temperley, for spelled notes). The leading note of minor is a degree of its own. */
const PROFILE = {
  major: { 1: 5, 2: 3.5, 3: 4.5, 4: 4, 5: 4.5, 6: 3.5, 7: 4, '#4': 2, b7: 1.5, '#1': 1.5, '#5': 1.5, '#2': 1, b3: 1, b6: 1 },
  minor: { 1: 5, 2: 3.5, 3: 4.5, 4: 4, 5: 4.5, 6: 3.5, 7: 2, '#7': 4, '#6': 2, '#4': 2, '#3': 1.5, b2: 1 },
};
const KEYS = ['major', 'minor'].flatMap((mode) => STEPS.flatMap((step) => [-1, 0, 1].map((alter) => ({ tonic: { step, alter }, mode })))).filter((k) => Math.abs(fifths(k)) <= 7);
/** Old scores write minor with one flat less or one sharp more, major seldom with one sharp less. */
const FAR = (key, sig) => { const d = fifths(key) - sig; return d === 0 ? 0 : key.mode === 'minor' && d === -1 ? 0.15 : Math.abs(d) === 1 ? (key.mode === 'major' ? 0.6 : 0.4) : 0.25 * Math.abs(d) + 0.4; };

/** @param {{bass, upper, fifths, mode, whole: boolean, start: boolean}} x whole: the excerpt ends with the piece; start: it begins with it */
export function keyOf({ bass, upper, fifths: sig, mode, whole, start }) {
  const first = bass[0].pitch, last = bass.at(-1).pitch, end = bass.at(-1).start, closing = upper.filter((n) => n.start + n.dur > end), notes = [...bass.map((n) => ({ ...n, weight: 1.5 })), ...upper];
  let all = 0;
  const time = new Map();
  for (const n of notes) { const k = `${n.pitch.step}${n.pitch.alter}`, w = n.dur * (n.weight ?? 1), t = time.get(k) ?? time.set(k, { pc: n.pitch, w: 0 }).get(k); t.w += w; all += w; }
  const score = (key) => {
    let s = -FAR(key, sig);
    for (const { pc, w } of time.values()) s += (w / all) * (PROFILE[key.mode][pcDegree(key, pc)] ?? 0.5);
    const fifth = degreePc(key, '5'), lead = degreePc(key, key.mode === 'major' ? '7' : '#7');
    if (samePc(first, key.tonic)) s += start ? 0.3 : 0.15;
    if (samePc(last, key.tonic)) s += whole ? 0.8 : 0.3;
    // a slow movement may end on its dominant
    else if (samePc(last, fifth) && closing.some((n) => samePc(n.pitch, lead))) s += key.mode === 'minor' ? (whole ? 0.45 : 0.2) : 0.1;
    return s + (key.mode === mode ? 0.05 : 0);
  };
  const best = KEYS.map((key) => ({ key, s: score(key) })).sort((a, b) => b.s - a.s)[0].key;
  return { tonic: best.tonic.step + (best.tonic.alter > 0 ? '#' : best.tonic.alter < 0 ? 'b' : ''), mode: best.mode };
}
