// Figures from sounding degrees, SPEC section 3.4.
import { degreePc, STEPS, fifths, signatureAlter } from '../shared/pitch.js';
const numberOf = (bass, pc) => ((STEPS.indexOf(pc.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1;
export function intervalSet(key, event) {
  const bass = degreePc(key, event.bass);
  const m = new Map();
  for (const t of event.tones) { const pc = degreePc(key, t.degree ?? t); m.set(numberOf(bass, pc), pc); }
  return m;
}
/** The chord a player takes for a figure, as intervals over the bass (2 = 9). Short forms as in SPEC 3.4. */
const READ = { '': '35', 3: '35', 5: '35', 53: '35', 6: '36', 63: '36', 65: '356', 653: '356', 43: '346', 643: '346', 42: '246', 2: '246', 642: '246', 7: '357', 73: '357', 75: '357', 753: '357',
  64: '46', 54: '45', 4: '45', 92: '235', 9: '235', 93: '235', 953: '235', 97: '2357', 542: '245', 742: '247', 764: '467', 7642: '2467', 7542: '2457' };
const text = (set) => [...set].filter((n) => n !== 1).sort((a, b) => a - b).join('');
/** Does the short form name every tone of the chord? */
const names = (short, all) => { const r = READ[[...text(short)].reverse().join('')]; return Boolean(r) && [...text(all)].every((n) => r.includes(n)); };
const SHORT = { 35: [], 3: [], 5: [], 36: [6], 6: [6], 356: [6, 5], 56: [6, 5], 346: [4, 3], 34: [4, 3], 246: [4, 2], 24: [4, 2], 26: [4, 2], 357: [7], 37: [7], 57: [7], 45: [5, 4], 235: [2], 23: [2], 2357: [7, 2], 237: [7, 2] };

/** @returns {{number:number|null, accidental:-1|0|1|null}[]} top to bottom; number null = accidental alone (the third). */
export function figuresFor(key, event, prev, next, homeKey) {
  const m = intervalSet(key, event), sig = fifths(homeKey);
  const has = (n) => m.has(n);
  const ninth = has(2) && has(3);
  const alt = (n) => { const pc = m.get(n); return pc && pc.alter !== signatureAlter(sig, pc.step) ? pc.alter : null; };
  let show;
  if (event.held && prev) {
    const p = intervalSet(prev.key ?? key, prev);
    const changed = (n) => !p.has(n) || p.get(n).alter !== m.get(n).alter;
    show = [...m.keys()].filter((n) => n !== 1 && changed(n));
    if (has(4) && has(5) && !has(6) && m.size <= 3 && !show.includes(4)) show.push(4); // 6/4 then 5/4
    if (show.length && !ninth && !names(show, m.keys())) show = [...(SHORT[text(m.keys())] ?? [...m.keys()].filter((n) => n !== 1))]; // the new numbers alone would name another chord
    if (p.has(2) && p.has(3) && !has(2)) { show.push(1); if (has(7) && !show.includes(7)) show.push(7); } // 9/7 to 8/7: the seventh is still there
  } else {
    show = [...(SHORT[text(m.keys())] ?? [...m.keys()].filter((n) => n !== 1))];
    if (!show.length && next?.held) show = has(5) ? [5] : [3];
  }
  const fresh = !(event.held && prev), before = fresh ? null : intervalSet(prev.key ?? key, prev);
  for (const n of m.keys()) if (n !== 1 && alt(n) !== null && !show.includes(n) && (fresh || !before.has(n) || before.get(n).alter !== m.get(n).alter)) show.push(n);
  const size = (n) => (n === 1 ? 8 : n === 2 && ninth ? 9 : n);
  return [...new Set(show)].map((n) => ({ n, number: size(n), accidental: n === 1 ? null : alt(n) })).sort((a, b) => b.number - a.number)
    .map(({ n, number, accidental }) => (n === 3 && accidental !== null ? { number: null, accidental } : { number, accidental }));
}
export const figureText = (figs) => figs.map((f) => `${f.accidental === null ? '' : f.accidental > 0 ? '#' : f.accidental < 0 ? 'b' : 'n'}${f.number ?? ''}`).join('/');
