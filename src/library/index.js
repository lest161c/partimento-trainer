// One door to everything in the library that is built from an id: historical pieces, rules of the octave, melodies.
import { PIECE_BY_ID, buildWithVoicings, nextPiece } from './build.js';
import { analyse } from './analyse.js';
import { buildOctave, buildSetting, nextOctave, parseOctaveId } from './octave.js';
import { BY_BACH, GRADES, HIS_BASS, MELODY_BY_ID, buildMelody, isBach, nextMelody, versionsOf } from './melody.js';

/** @returns {'historical'|'octave'|'melody'|null} */
export const kindOf = (id) => (Object.hasOwn(PIECE_BY_ID, id) ? 'historical' : Object.hasOwn(MELODY_BY_ID, id) ? 'melody' : parseOctaveId(id) ? 'octave' : null);
export const isPiece = (id) => typeof id === 'string' && kindOf(id) !== null;
const NAMES = ['As suggested', 'Another position', 'A third position', 'A fourth position'];
const melodies = new Map(); // the search for a harmonisation takes a moment, so it is done once

/** Every version has an analysis of its own: another harmony, other patterns. */
export const analysed = ({ voicings, ...first }) => ({ ...first, exercise: analyse(first.exercise), voicings: voicings.map((v) => ({ ...v, exercise: analyse(v.exercise) })) });

/** @returns {{exercise: object, report: object, label?: string, voicings: {label: string, exercise: object, report: object}[]}} */
export function openById(id) {
  const kind = kindOf(id);
  if (kind === 'historical') return analysed(buildWithVoicings(id));
  if (kind === 'melody') {
    if (!melodies.has(id)) {
      // Bach's own harmony is the solution and comes first; a suggestion that would break a rule under his tune is left out; tunes for instruments get none
      const suggestion = (g) => { try { const made = buildMelody(id, g); return made.forced ? [] : [{ label: GRADES[g], ...made }]; } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; return []; } };
      const versions = isBach(id) ? [{ label: MELODY_BY_ID[id].figures ? HIS_BASS : BY_BACH, ...buildMelody(id, 3) }, ...(MELODY_BY_ID[id].level === 3 && !MELODY_BY_ID[id].figures ? [] : [1, 0, 2].flatMap(suggestion))] : versionsOf(id).map(({ grade, label }) => ({ label, ...buildMelody(id, grade) })), seen = new Set();
      const [first, ...voicings] = versions.filter((v) => { const t = JSON.stringify(v.exercise.notes); return !seen.has(t) && seen.add(t); });
      melodies.set(id, analysed({ ...first, voicings }));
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
