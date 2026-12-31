// What the practice page needs for a motet: its lowest line as a voice of its own, words for points and cadences, and the few ornaments
// that leave the polyphony whole. Voice "L" is the lowest sounding voice: a view of the music, never a fifth part of it.
import { cleanChoice, figurate } from '../figuration/index.js';
import { pcAt } from '../shared/chord.js';
import { choraleText, lineName, mannerName } from '../shared/motet.js';
import { degreePc, pcDegree } from '../shared/pitch.js';
import { toNumber } from '../shared/fraction.js';

/** For playing, stepping and the keyboard. Files (MIDI, MusicXML with all voices) are made from the exercise itself. */
export const withLowest = (ex) => (ex.lowest ? { ...ex, voices: [...ex.voices, { id: 'L', staff: 2 }], notes: { ...ex.notes, L: ex.lowest } } : ex);
/** For the score with "Bass only" and "Top voice": the lowest line stands where the bass stands. */
export const overLowest = (ex) => ({ ...ex, notes: { ...ex.notes, B: ex.lowest } });

/** Divisions of the top voice, as singers made them. Broken chords and dance rhythms would dissolve the voices; appoggiaturas are not of this time. */
const KEPT = ['none', 'passing', 'neighbour', 'turn', 'trill', 'division'];
export const figureFits = (id, motet) => !motet || KEPT.includes(id);
/** What of a choice counts in a motet: its divisions, by hand. A manner would rewrite the cadences; "at cadences only" looks for cadences in the bass. */
export function motetChoice(choice) {
  const c = cleanChoice(choice);
  return { ...c, manner: 'own', patterns: c.patterns.filter((id) => figureFits(id, true)), amount: c.amount === 'cadence' ? 'some' : c.amount };
}
/** The ornaments move in the scale of the mode: that of the major key with the same signature. */
export function ornamentMotet(ex, choice) {
  const c = motetChoice(choice);
  if (!c.patterns.length) return ex;
  const key = { tonic: pcAt(ex.fifths), mode: 'major' }, move = (h, d) => pcDegree(key, degreePc(h.key, d));
  const harmonies = ex.harmonies.map((h) => ({ ...h, key, bass: move(h, h.bass) ?? '1', tones: h.tones.map((d) => move(h, d)).filter(Boolean) }));
  return { ...figurate({ ...ex, harmonies }, c), harmonies: ex.harmonies };
}

const VOICE = { S: 'Soprano', A: 'Alto', T: 'Tenor', B: 'Bass' };
const CLAUSULA = { cantizans: 'cantizans, 8 7 8', tenorizans: 'tenorizans, 2 1', bassizans: 'bassizans, 5 1', altizans: 'altizans' };
const CADENCE = { authentic: 'Full cadence', phrygian: 'Phrygian cadence', plagal: 'Plagal cadence', evaded: 'Evaded cadence' };
/** A motet over a tune: which line it is, what is done with it, and who has it in long notes. */
function lineHint(ex, p) {
  const t = toNumber(p.start), to = toNumber(p.end), long = (ex.motet.cantus ?? []).find((c) => c.line === p.line && toNumber(c.start) >= t - 1e-6 && toNumber(c.start) < to), who = long && VOICE[long.voice].toLowerCase(), line = `Line ${lineName(ex, p.line)} of the tune`;
  const text = {
    points: `${line} is imitated. The ${who} sings all of it.`,
    before: `${line}: first its beginning in the other voices, then the whole line in long notes in the ${who}.`,
    firmus: `${line} in long notes in the ${who}. The other voices enter with its beginning.`,
    rise: `The beginning of line ${lineName(ex, p.line)} ${p.rise > 0 ? 'rises' : 'falls'} step by step in close imitation.${long ? ` The ${who} sings ${long.from ? 'the end of the line' : 'the whole line'}.` : ''}`,
    chords: `${line} in the soprano, all voices move together.`,
  }[p.treatment];
  return p.entries.length ? `${text} Entries: ${p.entries.map((e) => VOICE[e.voice].toLowerCase()).join(', ')}.` : text;
}
/** For the panel "Now": who sings the motif, or which voice has which clausula. */
export function motetHint(ex, block) {
  const number = /^Point (\d+)$/.exec(block.label)?.[1], p = number && ex.motet.points[number - 1];
  if (p && ex.motet.tune) return lineHint(ex, p);
  if (p) return p.kind === 'block' ? 'All voices move together.' : `The motif enters in: ${p.entries.map((e) => VOICE[e.voice].toLowerCase()).join(', ')}.`;
  const c = ex.motet.cadences.findLast((x) => toNumber(x.start) >= toNumber(block.start) - 1e-6 && toNumber(x.start) <= toNumber(block.end) + 1e-6);
  return c && !number ? `${CADENCE[c.kind]}. ${Object.entries(c.roles).map(([v, role]) => `${VOICE[v]}: ${CLAUSULA[role]}`).join('. ')}.` : '';
}
/** One line under the title. */
export function motetLine(ex) {
  const n = ex.motet?.points.length ?? 0, lines = ex.motet?.tune?.lines.length;
  if (choraleText(ex)) return `${choraleText(ex)}, ${ex.bars} bars of ${ex.metre}, in the manner of ${mannerName(ex.motet.manner)}`;
  if (lines) return `${ex.bars} bars of ${ex.metre}, a new tune of ${lines} lines, in the manner of ${mannerName(ex.motet.manner)}`;
  return `${ex.bars} bars of ${ex.metre}, ${n} ${n === 1 ? 'point' : 'points'} of imitation, in the manner of ${mannerName(ex.motet?.manner)}`;
}
