// One door to everything in the library that is built from an id: historical pieces, rules of the octave, melodies.
import { PIECE_BY_ID, buildWithVoicings, nextPiece } from './build.js';
import { buildOctave, buildSetting, nextOctave, parseOctaveId } from './octave.js';
import { GRADES, HYMN_BY_ID, PRINTED, buildMelody, nextMelody } from './melody.js';

/** @returns {'historical'|'octave'|'melody'|null} */
export const kindOf = (id) => (Object.hasOwn(PIECE_BY_ID, id) ? 'historical' : Object.hasOwn(HYMN_BY_ID, id) ? 'melody' : parseOctaveId(id) ? 'octave' : null);
export const isPiece = (id) => typeof id === 'string' && kindOf(id) !== null;
const NAMES = ['As suggested', 'Another position', 'A third position', 'A fourth position'];
const melodies = new Map(); // the search for a harmonisation takes a moment, so it is done once

/** @returns {{exercise: object, report: object, label?: string, voicings: {label: string, exercise: object, report: object}[]}} */
export function openById(id) {
  const kind = kindOf(id);
  if (kind === 'historical') return buildWithVoicings(id);
  if (kind === 'melody') {
    if (!melodies.has(id)) {
      const versions = [1, 0, 2, 3].map((g) => ({ label: GRADES[g] ?? PRINTED, ...buildMelody(id, g) })), seen = new Set();
      const [first, ...voicings] = versions.filter((v) => { const t = JSON.stringify(v.exercise.notes); return !seen.has(t) && seen.add(t); });
      melodies.set(id, { ...first, voicings });
    }
    return melodies.get(id);
  }
  // a rule of the octave: first the small piece in the manner of the composer, then the plain chords of the rule
  const text = (x) => JSON.stringify(x.exercise.notes.S.map((n) => n.pitch)), setting = buildSetting(id), first = buildOctave(id), seen = new Set([text(first)]), voicings = [{ label: 'Plain chords', ...first }];
  for (const voicing of [1, 2, 3]) {
    let other; try { other = buildOctave(id, { voicing }); } catch { continue; }
    if (!other.forced && !seen.has(text(other))) { seen.add(text(other)); voicings.push({ label: `Plain chords, ${NAMES[voicings.length].toLowerCase()}`, ...other }); }
  }
  return { ...setting, label: setting.exercise.piece.setting, voicings };
}
export const nextById = (id) => ({ historical: nextPiece, octave: nextOctave, melody: nextMelody })[kindOf(id)](id);
