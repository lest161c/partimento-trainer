// The Renaissance motet: points of imitation in church modes. Shared by the composer (src/motet), its checker (src/check/motet.js), the score and the page.
// Sources of the numbers and our own decisions [D]: SPEC-MOTET.md.
//
// NOTE VALUES ARE HALVED, as in many modern editions [D]: one written bar (2/2 or 4/4, four quarters) is one breve of the original.
//   written quarter = minim (the beat on which suspensions fall and resolve), half = semibreve, whole = breve, eighth = the quarter of the original.
import { SCALE, degreePc, fifths } from './pitch.js';

export const isMotet = (settings) => settings?.language === 'renaissance' && settings?.form?.id === 'points';
export const MOTET_BARS = [12, 16, 24, 32], MOTET_METRES = ['2/2', '4/4'], MOTET_VOICES = [3, 4];
export const DEFAULT_MOTET = { churchMode: 'auto', manner: 'palestrina' };

/** key: the mode of `exercise.key` (major or minor third over the final). offset: signature against that of the MAJOR key on the final.
 *  cadences: degrees on which phrases may close, most usual first, as tokens in `exercise.key`. */
export const CHURCH_MODES = {
  dorian: { label: 'Dorian', key: 'minor', offset: -2, cadences: ['1', '4', '3', '7', '5'] },
  phrygian: { label: 'Phrygian', key: 'minor', offset: -4, cadences: ['4', '6', '3', '1'] },
  lydian: { label: 'Lydian', key: 'major', offset: 1, cadences: ['1', '5', '6'] },
  mixolydian: { label: 'Mixolydian', key: 'major', offset: -1, cadences: ['1', '4', '5', 'b7'] },
  aeolian: { label: 'Aeolian', key: 'minor', offset: -3, cadences: ['1', '4', '5', '3', '7'] },
  ionian: { label: 'Ionian', key: 'major', offset: 0, cadences: ['1', '5', '4', '6'] },
};
export const MANNERS = {
  palestrina: { label: 'Palestrina', hint: 'Long points, one voice after another, calm lines' },
  monteverdi: { label: 'Early Monteverdi', hint: 'Many short points that follow each other quickly, after his early motets, not his madrigals' },
  schuetz: { label: 'Schütz', hint: 'Speaking motifs with repeated notes, close entries, groups that answer each other' },
  praetorius: { label: 'Praetorius', hint: 'A new tune in the manner of a chorale, line by line: imitated, in long notes, in rising motifs, in chords' },
};
/** `auto`: the mode most at home on this final [D]. */
const AT_HOME = { major: { G: 'mixolydian', D: 'mixolydian' }, minor: { A: 'aeolian', E: 'phrygian', B: 'phrygian' } };
export const churchModeOf = (settings) => { const m = settings.motet?.churchMode; return m in CHURCH_MODES ? m : AT_HOME[settings.key.mode][settings.key.tonic] ?? (settings.key.mode === 'major' ? 'ionian' : 'dorian'); };
/** Written signature of a church mode on a final, in fifths. */
export const churchSignature = (name, final) => fifths({ tonic: final, mode: 'major' }) + CHURCH_MODES[name].offset;
/** The seven degrees of the mode as tokens in its key: in Dorian "#6", in Phrygian "b2", in Mixolydian "b7", in Lydian "#4". */
export function churchScale(name) {
  const own = { dorian: { 6: '#6' }, phrygian: { 2: 'b2' }, lydian: { 4: '#4' }, mixolydian: { 7: 'b7' } }[name] ?? {};
  return SCALE[CHURCH_MODES[name].key].map((_, i) => own[i + 1] ?? String(i + 1));
}
export const churchPc = (name, final, i) => degreePc({ tonic: final, mode: CHURCH_MODES[name].key }, churchScale(name)[((i % 7) + 7) % 7]);
export const churchName = (x) => `${x.final.step}${x.final.alter > 0 ? '#' : x.final.alter < 0 ? 'b' : ''} ${CHURCH_MODES[x.name].label}`;

const SINGER = { S: 'soprano', A: 'alto', T: 'tenor', B: 'bass' };
/** The name of a manner inside a sentence. */
export const mannerName = (id) => (MANNERS[id] ?? MANNERS.palestrina).label.replace(/^Early/, 'early');
/** What stands over the score. Over a tune (manner Praetorius) the line and the voice that sings it, otherwise the name of the part. */
export function motetLabel(ex, label) {
  const p = ex.motet?.tune && ex.motet.points[Number(/^Point (\d+)$/.exec(label)?.[1]) - 1]; if (!p) return label;
  const at = (f) => f[0] / f[1], c = ex.motet.cantus.find((x) => x.line === p.line && at(x.start) >= at(p.start) && at(x.start) < at(p.end));
  return `Line ${p.line + 1}, ${p.treatment === 'chords' ? 'in chords' : p.treatment === 'rise' ? `${p.rise > 0 ? 'rising' : 'falling'} motif` : c?.factor > 1 ? `long notes: ${SINGER[c.voice]}` : `tune: ${SINGER[c?.voice]}`}`;
}

/** Called by normaliseSettings when the form is `points`: s is changed in place, every change is named. */
export function normaliseMotet(s, say) {
  const raw = s.motet && typeof s.motet === 'object' ? s.motet : {}, own = { ...DEFAULT_MOTET };
  if (raw.churchMode in CHURCH_MODES) own.churchMode = raw.churchMode; else if (![undefined, 'auto'].includes(raw.churchMode)) say('invalid_value', 'warning', 'church-mode', 'Unknown church mode, set to "Chosen by the program"');
  if (raw.manner in MANNERS) own.manner = raw.manner; else if (raw.manner !== undefined) say('invalid_value', 'warning', 'manner', `Unknown manner, set to ${MANNERS[own.manner].label}`);
  s.motet = own;
  if (!MOTET_METRES.includes(s.metre)) { say('motet_metre', 'warning', 'metre', `Points of imitation are written in 2/2 or 4/4; ${s.metre} was changed to 2/2`); s.metre = '2/2'; }
  if (!MOTET_BARS.includes(s.bars)) { const bars = MOTET_BARS.find((n) => n >= s.bars) ?? 32; say('motet_bars', 'warning', 'bars', `Points of imitation need ${MOTET_BARS.join(', ').replace(/, (\d+)$/, ' or $1')} bars; set to ${bars}`); s.bars = bars; }
  if (!MOTET_VOICES.includes(s.texture.voices)) { say('motet_voices', 'warning', 'voices', 'Points of imitation need at least three voices'); s.texture.voices = 3; }
  if (s.modulation.enabled) s.modulation.enabled = false; // the cadence plan of the mode takes the place of related keys
  const third = own.churchMode === 'auto' ? s.key.mode : CHURCH_MODES[own.churchMode].key;
  if (third !== s.key.mode) { s.key.mode = third; say('motet_mode', 'info', 'mode', `${CHURCH_MODES[own.churchMode].label} has a ${third} third over its final`); }
}
