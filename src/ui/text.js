// Names and signs as shown to the reader.
import { TONICS } from '../shared/constants.js';
import { relationOf } from '../shared/modulations.js';
import { degreePc } from '../shared/pitch.js';
import { parseTonic } from '../shared/settings.js';
import { CHURCH_MODES, churchModeOf, isMotet } from '../shared/motet.js';

const SIGN = { '-2': '\u{1D12B}', '-1': '♭', 0: '', 1: '♯', 2: '\u{1D12A}' };
export const signOf = (alter) => SIGN[alter] ?? '';
export const pcText = (pc) => pc.step + signOf(pc.alter);
/** `church`: the church mode of a motet, whose `mode` is only the third over the final. */
export const keyText = (key) => `${pcText(key.tonic)} ${CHURCH_MODES[key.church]?.label ?? key.mode}`;
/** Key of a finished piece, with the church mode if it has one. */
export const keyOfPiece = (ex) => (ex.churchMode ? { ...ex.key, church: ex.churchMode.name } : ex.key);
export const keyFromSettings = (k) => ({ tonic: parseTonic(k.tonic), mode: k.mode });
/** The key that settings ask for, with the church mode if they make a motet. */
export const keyOfSettings = (s) => ({ ...keyFromSettings(s.key), ...(isMotet(s) ? { church: churchModeOf(s) } : {}) });
export const tonicText = (name) => pcText(parseTonic(name));
/** "#7" -> "♯7" */
export const degreeText = (tok) => tok.replace('#', '♯').replace('b', '♭');
export const tonicName = (pc) => pc.step + (pc.alter === 1 ? '#' : pc.alter === -1 ? 'b' : '');
/** Key reached by a relation, for example V of C major = G major. */
export function relatedKey(home, relation) {
  const r = relationOf(home.mode, relation);
  return { tonic: degreePc(home, r.degree), mode: r.mode };
}
const ACC = { '-2': '♭♭', '-1': '♭', 0: '♮', 1: '♯', 2: '×' };
/** One string per row of a figure, for example ["6", "♯4"]; an altered third is the sign alone. */
export const figureRows = (figures) => figures.map((f) => (f.accidental === null ? '' : ACC[f.accidental]) + (f.number ?? ''));

// Clockwise from the top. Each place holds a major key and the minor key with the same signature.
export const CIRCLE = {
  major: ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'],
  minor: ['A', 'E', 'B', 'F#', 'C#', 'G#', 'Eb', 'Bb', 'F', 'C', 'G', 'D'],
};
/** Next key clockwise in the circle of fifths. */
export function nextTonic(tonic, mode, step = 1) {
  const i = CIRCLE[mode].indexOf(tonic);
  return CIRCLE[mode][(i + step + 12) % 12];
}
export const allKeys = () => ['major', 'minor'].flatMap((mode) => TONICS[mode].map((tonic) => ({ tonic, mode })));
export const signatureText = (n) => (n === 0 ? 'no accidentals' : `${Math.abs(n)} ${n > 0 ? 'sharp' : 'flat'}${Math.abs(n) > 1 ? 's' : ''}`);
/** Block name that is clear without its group heading. */
export const blockName = (b) => ({ octave: `${b.label.toLowerCase()} rule of the octave`, cadence: `${b.id === 'cad_phrygian' ? b.label : b.label.toLowerCase()} cadence`, suspension: b.id === 'sus_chain' ? 'suspension chains' : `${b.label} suspension` })[b.group] ?? b.label;
export const listText = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
