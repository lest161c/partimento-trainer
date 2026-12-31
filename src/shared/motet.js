// The Renaissance motet: points of imitation in church modes. Shared by the composer (src/motet), its checker (src/check/motet.js), the score and the page.
// Sources of the numbers and our own decisions [D]: SPEC-MOTET.md.
//
// NOTE VALUES ARE HALVED, as in many modern editions [D]: one written bar (2/2 or 4/4, four quarters) is one breve of the original.
//   written quarter = minim (the beat on which suspensions fall and resolve), half = semibreve, whole = breve, eighth = the quarter of the original.
import { SCALE, degreePc, fifths } from './pitch.js';
import { CHORALE_BY_ID, choraleOf, linesFor } from './chorales.js';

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
  praetorius: { label: 'Praetorius', hint: 'A new tune or a real chorale, line by line: imitated, in long notes, in rising motifs, in chords' },
};
/** `auto`: the mode most at home on this final [D]. */
const AT_HOME = { major: { G: 'mixolydian', D: 'mixolydian' }, minor: { A: 'aeolian', E: 'phrygian', B: 'phrygian' } };
export const churchModeOf = (settings) => { const m = choraleOf(settings)?.mode ?? settings.motet?.churchMode; return m in CHURCH_MODES ? m : AT_HOME[settings.key.mode][settings.key.tonic] ?? (settings.key.mode === 'major' ? 'ionian' : 'dorian'); };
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
/** The number of a line in the stanza: with a real chorale the repeated lines are left out. */
export const lineName = (ex, line) => ex.motet.tune.names?.[line] ?? `${line + 1}`;
/** 'Chorale "Aus tiefer Not" (Wittenberg 1524), lines 1, 2 and 5', or '' when the tune is new. */
export function choraleText(ex) {
  const c = CHORALE_BY_ID[ex.motet?.tune?.chorale], names = ex.motet?.tune?.names; if (!c) return '';
  return `Chorale "${c.title}" (${c.print}), lines ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
/** What stands over the score. Over a tune (manner Praetorius) the line and the voice that sings it, otherwise the name of the part. */
export function motetLabel(ex, label) {
  const p = ex.motet?.tune && ex.motet.points[Number(/^Point (\d+)$/.exec(label)?.[1]) - 1]; if (!p) return label;
  const at = (f) => f[0] / f[1], c = ex.motet.cantus.find((x) => x.line === p.line && at(x.start) >= at(p.start) && at(x.start) < at(p.end));
  return `Line ${lineName(ex, p.line)}, ${p.treatment === 'chords' ? 'in chords' : p.treatment === 'rise' ? `${p.rise > 0 ? 'rising' : 'falling'} motif` : c?.factor > 1 ? `long notes: ${SINGER[c.voice]}` : `tune: ${SINGER[c?.voice]}`}`;
}

/** The mode that the tune of these raw settings brings, or null: needed before the length and the final are looked at. */
export function modeOfTune(raw) {
  const id = raw.motet?.manner === 'praetorius' && raw.motet.tune; if (!id) return null; if (id !== 'any') return Object.hasOwn(CHORALE_BY_ID, id) ? CHORALE_BY_ID[id].mode : null;
  return choraleOf({ ...raw, bars: MOTET_BARS.find((n) => n >= raw.bars) ?? 32, texture: { voices: raw.texture?.voices === 4 ? 4 : 3 } }).mode;
}
/** Called by normaliseSettings when the form is `points`: s is changed in place, every change is named. */
export function normaliseMotet(s, say) {
  const raw = s.motet && typeof s.motet === 'object' ? s.motet : {}, own = { ...DEFAULT_MOTET };
  if (raw.churchMode in CHURCH_MODES) own.churchMode = raw.churchMode; else if (![undefined, 'auto'].includes(raw.churchMode)) say('invalid_value', 'warning', 'church-mode', 'Unknown church mode, set to "Chosen by the program"');
  if (raw.manner in MANNERS) own.manner = raw.manner; else if (raw.manner !== undefined) say('invalid_value', 'warning', 'manner', `Unknown manner, set to ${MANNERS[own.manner].label}`);
  // the tune, only for the manner that has one; a new tune is not written down, so that older settings stay what they were
  if (own.manner === 'praetorius' && ![undefined, null, 'new'].includes(raw.tune)) { if (raw.tune === 'any' || Object.hasOwn(CHORALE_BY_ID, raw.tune)) own.tune = raw.tune; else say('invalid_value', 'warning', 'motet-tune', 'Unknown chorale, set to "New tune"'); }
  s.motet = own;
  if (!MOTET_METRES.includes(s.metre)) { say('motet_metre', 'warning', 'metre', `Points of imitation are written in 2/2 or 4/4; ${s.metre} was changed to 2/2`); s.metre = '2/2'; }
  if (!MOTET_BARS.includes(s.bars)) { const bars = MOTET_BARS.find((n) => n >= s.bars) ?? 32; say('motet_bars', 'warning', 'bars', `Points of imitation need ${MOTET_BARS.join(', ').replace(/, (\d+)$/, ' or $1')} bars; set to ${bars}`); s.bars = bars; }
  if (!MOTET_VOICES.includes(s.texture.voices)) { say('motet_voices', 'warning', 'voices', 'Points of imitation need at least three voices'); s.texture.voices = 3; }
  if (s.modulation.enabled) s.modulation.enabled = false; // the cadence plan of the mode takes the place of related keys
  const c = CHORALE_BY_ID[own.tune], fits = (n) => linesFor(c, n, s.texture.voices); if (c && !fits(s.bars)) {
    const bars = MOTET_BARS.find((n) => n > s.bars && fits(n)) ?? MOTET_BARS.findLast(fits);
    say('motet_tune_bars', 'warning', 'bars', `"${c.title}" does not go into ${s.bars} bars with ${s.texture.voices} voices; set to ${bars}`); s.bars = bars;
  }
  const tune = choraleOf(s); if (tune) { // the tune brings its mode (churchModeOf)
    const { mode, title } = tune, third = CHURCH_MODES[mode].key;
    if (![mode, 'auto'].includes(own.churchMode)) say('motet_tune_mode', 'info', 'church-mode', `"${title}" is in the ${CHURCH_MODES[mode].label} mode; the church mode follows the tune`);
    own.churchMode = 'auto'; s.key.mode = third; return;
  }
  const third = own.churchMode === 'auto' ? s.key.mode : CHURCH_MODES[own.churchMode].key;
  if (third !== s.key.mode) { s.key.mode = third; say('motet_mode', 'info', 'mode', `${CHURCH_MODES[own.churchMode].label} has a ${third} third over its final`); }
}
