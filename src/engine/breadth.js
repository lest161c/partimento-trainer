// How broadly a romantic block is laid out (SPEC-LANGUAGES.md 4, own decisions [D]). Every pattern has one short rhythm; here two broader ones
// follow from its harmonies by rule: 'broad' gives the dominant a bar of its own, 'roomy' rests a bar on the first chord and then moves on;
// 'light' puts only the first two chords of a turn into one bar of three; 'full', in three, lets tonic and preparation share a bar before a whole bar of dominant.
import { METRES, STYLES } from '../shared/constants.js';
import { rng } from '../shared/random.js';

const fill = (n, spb) => (spb === 3 ? Array(n).fill(3) : n === 1 ? [4] : n === 3 ? [2, 1, 1] : Array(n).fill(2));
/** Chords over the last 5 share a bar two by two: the six-four stands on the first beat. */
const over5 = (n, spb) => (n === 1 ? [spb] : [...(n % 2 ? [spb === 3 ? 3 : 2] : []), ...Array(n >> 1).fill(spb === 3 ? [2, 1] : [2, 2]).flat()]);
const ROOMY = { 4: { '1,1': [2, 2], '1,2': [2, 1, 1], '2,1': [1, 1, 2], '2,2': [1, 1, 1, 1] }, 3: { '1,1': [2, 1], '1,2': [1, 1, 1], '2,1': [1, 1, 1] } };

/** Other rhythms of a pattern: [name, slots][]. `usual` is the one it is written with. */
export function broadRhythms(events, usual, spb, cadence) {
  const last5 = events.findLastIndex((e) => e.bass === '5'), out = [];
  let from = last5;
  while (from > 0 && events[from - 1].bass === '5') from--;
  const goals = events.length - 1 - last5, closes = last5 >= 0 && from > 0 && goals > 0 && events[last5 + 1].bass === '1', dominants = last5 - from + 1;
  if (goals === 0 && cadence && events[0].bass === '1' && events.length < 6) out.push(['roomy', [spb, ...fill(events.length - 2, spb), spb]]); // a half cadence
  else if (closes && goals <= 2) out.push(['broad', [...fill(from, spb), ...over5(dominants, spb), ...Array(goals).fill(spb)]]);
  else if (closes && cadence) out.push(['broad', [...fill(from, spb), ...over5(dominants, spb), ...usual.slice(last5 + 1)]]); // drawn out over the last 1
  else if (spb === 3) out.push(['broad', Array(events.length).fill(3)]);
  if (spb === 3 && !cadence && events.length === 4) out.push(['light', [2, 1, 3, 3]]);
  const bar = closes && cadence && goals === 1 && events[0].bass === '1' && ROOMY[spb][[from - 1, dominants]];
  if (closes && cadence && spb === 3 && (from === 2 || from === 3) && events[0].bass === '1') out.push(['full', [...(from === 2 ? [2, 1] : [1, 1, 1]), ...over5(dominants, spb), ...(goals <= 2 ? Array(goals).fill(spb) : usual.slice(last5 + 1))]]);
  if (bar) out.push(['roomy', [spb, ...bar, spb]]);
  return out.filter(([, slots]) => slots.reduce((a, b) => a + b, 0) % spb === 0 && slots.join() !== usual.join());
}

/** Share of quick pieces in three in which one chord fills a bar: all as fast as a waltz, most as fast as an impromptu. */
const barSeconds = (s) => { const M = METRES[s.metre], bpm = s.tempo === 'auto' ? STYLES[s.style].tempo[s.metre] ?? 76 : s.tempo; return (60 / bpm) * (M.bar[0] / M.bar[1]) / (M.beat[0] / M.beat[1]); };
export function byTheBar(settings) {
  if (settings.language !== 'romantic' || METRES[settings.metre].frame !== 't' || settings.pace === 'flowing') return false;
  const bar = barSeconds(settings);
  return settings.pace === 'broad' || bar <= 1.7 || (bar <= 2 && rng(settings.seed, 'by the bar').next() < 0.75);
}
/** About one chord a bar, two only where a six-four falls to its dominant. `light`: never more than two in a bar, and rests between. */
const perBar = (m) => { const n = Array(m.bars).fill(0); let at = 0; m.slots.forEach((x) => { n[Math.floor(at / m.spb)]++; at += x; }); return n; };
export const isWide = (m) => m.bars > 1 && (m.events.length - 1) / (m.bars - 1) < 1.4;
/** Over a bass that stands still only an inner voice moves: that is calm at any rate. */
const rests = (m) => m.bars > 1 && !m.cadence && m.events.every((e) => e.bass === m.events[0].bass);
export const isLight = (m) => rests(m) || (m.bars > 1 && m.events.length / m.bars <= 1.5 && Math.max(...perBar(m)) <= 2);
/** The last dominant of a cadence with its six-four: slots before it, slots it fills, chords up to the goal; null if there is none. */
function dominantOf(m) {
  const goal = m.events.findLastIndex((e, i) => i && e.bass === '1' && m.events[i - 1].bass === '5');
  if (goal < 0) return null;
  let from = goal, over = 0;
  while (from > 0 && m.events[from - 1].bass === '5') over += m.slots[--from];
  return { goal, over, lead: m.slots.slice(0, from).reduce((a, b) => a + b, 0) };
}
/** Does the last dominant fill a bar? */
export const isFull = (m) => (dominantOf(m)?.over ?? 0) >= m.spb;
/** A close of three bars that begins on the last bar of the tune: tonic and preparation in one bar, the dominant in the next. The tune keeps most of its bar. */
export const isShortLead = (m) => Boolean(m.cadence) && isFull(m) && dominantOf(m).lead === m.spb && m.events[0].bass === '1';
/** The same with half of its first bar on the tonic: the head of a returning tune, which ends there, stays recognisable. */
export const keepsHead = (m) => isShortLead(m) && 2 * m.slots[0] >= m.spb;
/** Weight of a cadence as the end of a phrase. Tonic, preparation and dominant pressed into one bar are the last resort; the last dominant wants a bar of its own. */
export function closeWeight(m, last) {
  const d = dominantOf(m);
  if (!d) return 1;
  if (d.lead + d.over <= m.spb && d.goal > 2) return last ? 0.02 : 0.3;
  return (d.over >= m.spb ? (last ? 6 : 1.5) : last ? 0.4 : 1) * (last && m.idiom !== 'chromatic' ? 0.3 : 1);
}
export const isTight = (m) => closeWeight(m, true) <= 0.02;
const sizes = (plan, parse) => plan.map(([, text]) => text.split(' ').reduce((a, t) => a + parse(t).bars, 0)).join();
/** The phrases of a quick piece: the form of half its length in bars twice as long if the parts keep their sizes, else joined in pairs. */
export function longPhrases(plan, half, parse) {
  const twice = half?.map(([letter, text]) => [letter, text.replace(/([a-z])(\d+)(?=[hofxc])/g, (_, a, n) => a + 2 * n)]);
  return twice && sizes(twice, parse) === sizes(plan, parse) ? twice : joinPhrases(plan, parse);
}
/** Phrases of four bars that ask and answer become one of eight, so that slow chords find room. Sections keep their lengths. */
function joinPhrases(plan, parse) {
  const seen = new Map();
  return plan.map(([letter, text]) => {
    const P = text.split(' '), out = [];
    const name = (motif, rest) => { const known = seen.get(motif); if (known === undefined) seen.set(motif, rest); return known === undefined || known === rest ? motif : `${motif}q`; };
    for (let i = 0; i < P.length; i++) {
      const a = parse(P[i]), b = P[i + 1] && parse(P[i + 1]);
      if (b && a.bars === 4 && b.bars === 4 && 'ho'.includes(a.close) && b.close !== 'c' && [a, b].every((p) => p.key === 'home' && !p.turn)) {
        const rest = `8${b.close}`; out.push(name(a.motif, rest) + rest); i++;
      } else if (b && a.bars === 4 && b.bars === 4 && a.close === 'f' && a.key !== 'home' && !a.turn && b.close === 'h' && b.turn) { // a couplet closes abroad, and its last bar leads home
        out.push(`${a.motif}8f@${a.key}`); i++;
      } else out.push(P[i].replace(/^([a-z]+)(\d+[a-z])/, (_, motif, rest) => name(motif, rest) + rest).replace(/~.*$/, ''));
    }
    return [letter, out.join(' ')];
  });
}
