// Turns the pattern data into "moves" the planner can join: lengths, start and end classes (SPEC 5), guides.
import { PATTERNS, MODULATIONS } from './pattern-data.js';
import { parseEvents, eventsText, parseSlots } from './pattern-parse.js';
import { BLOCKS, BLOCK_BY_ID, inLanguage, isKeyCadence } from '../shared/catalogue.js';
import { shiftsAsBlock } from '../shared/languages.js';
import { MEANS_BY_ID, meansFor, meansOf, relationOf } from '../shared/modulations.js';
import { LINKS } from './pattern-links.js';
import { degreePc, midi, pcDegree, samePc } from '../shared/pitch.js';
import { broadRhythms } from './breadth.js';

export const PERFECT = BLOCKS.filter((b) => b.closes).map((b) => b.id);
const DISSONANT = new Set(['seq_fifths/sevenths', 'seq_fifths/broad', 'seq_down3_up2/ninths', 'seq_romanesca/suspended', 'sch_prinner/suspended',
  'cad_double/seventh', 'cad_phrygian/suspended', 'sus_chain/sevens_and_nines', 'seq_rising_fifths/fourths']);
const PLAIN = new Set(['seq_fifths/triads', 'seq_down3_up2/six_five', 'seq_romanesca/triads', 'sch_prinner/basic', 'cad_double/four_stage', 'cad_phrygian/short']);

/** Class of a harmony as the start or end of a block. */
export function classOf(e, atEnd, afterRaisedFifth = false) {
  const t = new Set(e.tones.map((x) => x.degree));
  if (e.bass === '1') return !atEnd && (t.has('b7') || (t.has('#3') && t.has('7'))) ? 'Q' : 'T';
  if (e.bass === '3' && !t.has('b7')) return t.has('7') ? 'T3r' : 'T3';
  if (e.bass === '5') return 'D';
  if (e.bass === '6') return atEnd && afterRaisedFifth ? 'C6' : 'S6';
  if (e.bass === '4') return t.has('7') || t.has('#7') ? 'D42' : t.has('2') ? 'S65' : 'S4';
  if (e.bass === '7' || e.bass === '#7') return 'L7';
  return 'A';
}
export const FOLLOW = {
  T: ['T', 'T3', 'S4', 'S65', 'D', 'L7', 'A'], T3: ['T3', 'T', 'S4', 'S65', 'D', 'D42', 'L7', 'A'], T3r: ['S4', 'S65', 'D', 'T'],
  D: ['D', 'T', 'T3', 'D42', 'L7'], S6: ['S4', 'S65', 'D', 'A'], C6: ['S4', 'S65', 'D', 'A'],
};

let number = 0; // identifies a move inside the planner's tables only
function makeMove(block, variant, mode, frame, alt, name = variant.id, layout = null, rhythm = null) {
  const text = eventsText(variant, mode);
  if (!text) return null;
  const events = parseEvents(text), slots = rhythm ?? parseSlots(variant[frame]), spb = frame === 'd' ? 4 : 3;
  if (alt !== null) events[0] = parseEvents(variant.alt[alt])[0];
  const total = slots.reduce((a, b) => a + b, 0), info = BLOCK_BY_ID[block], last = events.at(-1);
  const guide = (e) => e.tones.find((t) => t.guide).degree, way = name.includes(':') ? MEANS_BY_ID[meansOf(name)] : null, idiom = info?.idiom ?? way?.idiom ?? null;
  if (name.split(':').length > 2) events[0].plain = true; // the old tonic, spelled in the new key: a resting triad, whatever its accidentals say
  const id = `${block}/${variant.id}`;
  events.forEach((e, i) => { // chords that shift as one shape (impressionist blocks)
    const shape = (x) => ({ top: guide(x), bass: x.bass, tones: x.tones.map((t) => t.degree) });
    e.parallel = i > 0 && idiom === 'colour' && shiftsAsBlock(shape(events[i - 1]), shape(e));
  });
  return {
    no: ++number, id, block, variant: name, layout, alt, mode, events, slots, spb, solo: variant.solo?.[frame] ?? null, melody: variant.melody?.[mode] ?? null,
    maxVoices: variant.maxVoices ?? 4, bars: total / spb + (variant.solo ? 1 : 0),
    start: classOf(events[0], false), end: classOf(last, true, events.at(-2)?.bass === '#5'),
    endOnZero: (total - slots.at(-1)) % spb === 0, firstSlots: slots[0], lastSlots: slots.at(-1),
    fixed: info?.fixedGuide ?? variant.fixed ?? false, firstGuide: guide(events[0]), lastGuide: guide(last),
    cadence: isKeyCadence(block, variant.id), minVoices: info?.minVoices ?? 2, idiom, means: way?.id ?? null, after: way?.after ?? null, use: info?.use ?? null, difficulty: info?.difficulty ?? 1,
    broad: total / events.length >= 1.9, average: total / events.length, dissonant: DISSONANT.has(id), plain: PLAIN.has(id),
  };
}
const cache = new Map(), WAITING = { 4: [2, 2, 2, 2, 4, 4], 3: [2, 1, 2, 1, 3, 3] };
/** Two moves that share a chord keep the top note of the first one. Does it then run into the second chord in fifths or octaves with the bass? */
export function sharedFifths(x, y) {
  const k = `${y.mode} ${y.no} ${x.lastGuide}`;
  if (!fifths.has(k)) fifths.set(k, runsInFifths(x.lastGuide, y));
  return fifths.get(k);
}
const fifths = new Map();
function runsInFifths(top, { mode, events: [first, second] }) {
  if (!second || !top || first.bass === second.bass) return false;
  const pc = (d) => midi({ ...degreePc({ tonic: { step: 'C', alter: 0 }, mode }, d), octave: 4 }) % 12, over = (t, bass) => (pc(t) - pc(bass) + 12) % 12, a = over(top, first.bass);
  return (a === 7 || a === 0) && a === over(second.tones.find((t) => t.guide).degree, second.bass);
}
/** All moves of one mode ('major'|'minor') and frame ('d'|'t'), or only those of one harmonic language. */
export function movesFor(mode, frame, language = null) {
  const k = mode + frame + (language ?? '');
  if (language && !cache.has(k)) cache.set(k, movesFor(mode, frame).filter((m) => inLanguage(m.block, language) && (!m.layout || language === 'romantic')));
  if (!cache.has(k)) {
    const out = [];
    for (const [block, vs] of Object.entries(PATTERNS)) for (const v of vs) for (const alt of [null, ...(v.alt ?? []).keys()]) {
      const m = makeMove(block, v, mode, frame, alt);
      if (!m) continue;
      out.push(m);
      if (block === 'ped_dominant' && v.id === 'basic') out.push(makeMove(block, v, mode, frame, alt, v.id, 'waiting', WAITING[m.spb])); // romantic: a phrase that only waits, its last seventh a whole bar
      const closes = m.cadence || block === 'cad_half' || block === 'cad_phrygian';
      if (m.idiom === 'chromatic' || (closes && inLanguage(block, 'romantic'))) for (const [layout, slots] of broadRhythms(m.events, m.slots, m.spb, closes)) out.push(makeMove(block, v, mode, frame, alt, v.id, layout, slots));
    }
    cache.set(k, out);
  }
  return cache.get(k);
}
export const findMove = (item, frame) => {
  if (item.block.startsWith('mod_')) {
    const [table, id] = item.variant.split('/');
    return makeMove(item.block, (LINKS[table] ?? MODULATIONS[table]).find((v) => v.id === id), item.key.mode, frame, null, item.variant);
  }
  return movesFor(item.key.mode, frame).find((m) => m.block === item.block && m.variant === item.variant && m.alt === item.firstAlt && m.layout === (item.layout ?? null));
};

export function relatedKey(home, relation) {
  if (relation === 'I' || relation === 'i') return home;
  const r = relationOf(home.mode, relation);
  return { tonic: degreePc(home, r.degree), mode: r.mode };
}
/** Table name of the links from one key to another, or null if the old tonic triad is not diatonic in the new key. */
export function linkTable(from, to) {
  const p = pcDegree(to, from.tonic);
  if (!p || p === '1' || !MODULATIONS[`${to.mode}:${p}`]) return null;
  const third = pcDegree(to, degreePc(from, '3'));
  return /^[1-7]$/.test(p) && third && /^[1-7]$/.test(third) && samePc(degreePc(to, third), degreePc(from, '3')) ? `${to.mode}:${p}` : null;
}
const linkSpeaks = (v, language) => (v.languages ? v.languages.includes(language) : language !== 'renaissance');
export const linkMoves = (table, frame, language = 'baroque') => MODULATIONS[table].filter((v) => linkSpeaks(v, language)).map((v) => makeMove('mod_out', v, table.split(':')[0], frame, null, `${table}/${v.id}`));

/** All ways of a language from one key to another, whatever they are called. The plain common chord comes first. */
export function linksBetween(from, to, frame, language) {
  const common = linkTable(from, to), p = pcDegree(to, from.tonic), table = `${to.mode}:${p}:${from.mode}`, known = new Set(meansFor(language).map((x) => x.id));
  return [...(common ? linkMoves(common, frame, language) : []),
    ...(p && LINKS[table] ? LINKS[table].filter((v) => known.has(meansOf(v.id)) && (!v.languages || v.languages.includes(language))).map((v) => makeMove('mod_out', v, to.mode, frame, null, `${table}/${v.id}`)) : [])];
}

/** How y may follow x in the same key: null, or {elided}. */
export function join(x, y) {
  if (y.start === 'Q') return x.end === 'T' && x.cadence ? { elided: false } : null;
  const same = x.end === y.start;
  if (same && x.endOnZero) {
    const clash = x.fixed && y.fixed && x.lastGuide !== y.firstGuide;
    if (!clash || y.firstSlots >= 2) return { elided: true };
  }
  return FOLLOW[x.end]?.includes(y.start) ? { elided: false } : null;
}
