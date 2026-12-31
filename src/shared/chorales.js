// Melodies of real chorales for a motet in the manner of Praetorius: the tune alone, never a setting. Shared by the composer (src/motet/chorale.js),
// its checker (src/check/motet/tune.js), the score and the page. The form is the oldest one that J. Zahn prints (Die Melodien der deutschen
// evangelischen Kirchenlieder, Gütersloh 1889 to 1893, public domain), read from the scan and compared with a second source note by note.
// Sources, checks and differences of every tune: SPEC-LIBRARY.md section 5. Do not change a note here without a source.
import { STEPS, signatureAlter } from './pitch.js';
import { hash32 } from './random.js';

/** `lines`: number in the stanza as it is sung (the second Stollen repeats the first and is left out; two short lines may be one) and the notes; `:2` = two
 *  units, one unit when nothing is said. `sig`: flats in the signature as printed. `use`: how many of these lines a piece of so many bars takes, from the first on without a gap; the last one ends on the final.
 *  [with three voices, with four] where they differ; what is missing was tried and is too narrow or too wide. */
const BOOK = [
  { id: 'nun_komm', title: 'Nun komm, der Heiden Heiland', print: 'Erfurt 1524', zahn: '1174', final: 'G4', mode: 'dorian', sig: -1, use: { 16: 3, 24: 4 },
    lines: [['1', 'G4 G4 F4 Bb4 A4:.5 G4:.5 A4 G4:2'], ['2', 'G4 Bb4 C5:1.5 Bb4:.5 C5 D5 Bb4:2'], ['3', 'Bb4 C5 D5 Bb4 C5 Bb4:.5 A4:.5 G4:2'], ['4', 'G4 G4 F4 Bb4 A4:.5 G4:.5 A4 G4:4']] },
  { id: 'gelobet', title: 'Gelobet seist du, Jesu Christ', print: 'Wittenberg 1524', zahn: '1947', final: 'G4', mode: 'mixolydian', sig: 0, use: { 12: 2, 16: 2, 24: 4, 32: 4 },
    lines: [['1', 'G4:.5 G4 G4 A4 G4 C5 D5 C5:2'], ['2', 'B4 D5 E5 D5 C5 A4 G4'], ['3', 'G4:.5 C5 B4 D5 A4 G4 E4 D4'], ['4-5', 'D4:.5 A4 A4 A4 B4 C5 A4 G4 A4 F4:.5 G4:.5 A4 G4:2']] },
  { id: 'vom_himmel', title: 'Vom Himmel hoch, da komm ich her', print: 'Leipzig 1539', zahn: '346', final: 'F4', mode: 'ionian', sig: -1, use: { 24: 4, 32: 4 },
    lines: [['1', 'F5:.5 E5 D5 E5 C5 D5 E5 F5'], ['2', 'F5:.5 F5 C5 C5 A4 C5 Bb4 A4'], ['3', 'A4:.5 D5 D5 C5 E5 F5 D5 C5'], ['4', 'F5:.5 E5 D5 C5 C5 Bb4:.5 A4:.5 G4 F4:2']] },
  { id: 'es_ist_ein_ros', title: 'Es ist ein Ros entsprungen', print: 'M. Praetorius 1609', zahn: '4296', final: 'F4', mode: 'ionian', sig: -1, use: { 12: 2, 16: 2, 24: 2, 32: [2, 5] },
    lines: [['1', 'C5:2 C5 C5 D5 C5 C5:2 A4:2'], ['2', 'Bb4:2 A4 G4:2 F4:2 E4 F4:2'], ['5', 'A4 G4 E4 F4 D4 C4:2'], ['6', 'C5 C5 C5 D5 C5 C5:2 A4:2'], ['7', 'Bb4:2 A4 G4:2 F4:2 E4 F4:2']] },
  { id: 'christ_lag', title: 'Christ lag in Todesbanden', print: 'Wittenberg 1524', zahn: '7012a', final: 'D4', mode: 'dorian', sig: 0, use: { 12: 2, 16: 2, 24: 2, 32: [6, 5] },
    lines: [['1', 'A4:2 G4 A4 C5 D5 C5 B4 A4'], ['2', 'A4 F4 G4 A4 G4:.5 F4:.5 E4 D4:2'], ['5', 'D4 F4 G4 D4 F4 G4 A4'], ['6', 'A4:.5 D5 C5 D5 E5 C5 B4 A4'], ['7', 'A4:.5 C5 A4 C5 G4 F4:.5 D4:.5 E4 D4'], ['8', 'A4 G4:.5 F4:.5 E4 D4:2']] },
  { id: 'nun_freut_euch', title: 'Nun freut euch, lieben Christen gmein', print: 'Wittenberg 1524', zahn: '4427', final: 'G4', mode: 'mixolydian', sig: 0, use: { 24: 4, 32: 5 },
    lines: [['1', 'G4:.5 G4 D4 G4 C5 B4 A4 G4'], ['2', 'G4:.5 A4 C5 B4 A4 E4 F#4 G4'], ['5', 'G4:.5 C5 B4 C5 D5 D5 C#5 D5'], ['6', 'F5:.5 E5 C5 D5:1.5 C5:.5 B4 A4 G4'], ['7', 'B4:.5 A4 D4 G4 A4 B4 A4 G4:2']] },
  { id: 'aus_tiefer_not', title: 'Aus tiefer Not schrei ich zu dir', print: 'Wittenberg 1524', zahn: '4437', final: 'E4', mode: 'phrygian', sig: 0, use: { 12: 2, 16: 2, 24: [5, 2], 32: 5 },
    lines: [['1', 'B4:2 E4 B4 C5 B4 G4 A4 B4'], ['2', 'B4:.5 C5 D5 C5 A4 G4 F4 E4'], ['5', 'A4:.5 G4 C5 B4 A4:.5 D5 C5:.5 B4 A4'], ['6', 'C5:.5 B4 C5 D5 G4 B4:.5 C5:.5 A4 G4'], ['7', 'G4:.5 C5 B4 A4 E4 G4 F4 E4:2']] },
  { id: 'vater_unser', title: 'Vater unser im Himmelreich', print: 'Leipzig 1539', zahn: '2561', final: 'D4', mode: 'dorian', sig: 0, use: { 16: 3, 24: 3, 32: [3, 6] },
    lines: [['1', 'A4:2 A4 F4 G4 A4 F4 E4 D4:2'], ['2', 'A4:2 A4 G4 C5 A4 F4 G4 A4:2'], ['3', 'A4:2 C5 D5 F5 E5 D5 C#5 D5:2'], ['4', 'D5:2 E5 D5 C5 B4 A4 G#4 A4:2'], ['5', 'D5:2 C5 B4 C5 A4 A4 G4 F4:2'], ['6', 'A4:2 Bb4 A4 F4 G4 F4 E4 D4:4']] },
  { id: 'ein_feste_burg', title: 'Ein feste Burg ist unser Gott', print: 'Wittenberg 1533', zahn: '7377a', final: 'F4', mode: 'ionian', sig: -1, use: { 12: 2, 16: 2, 24: 4 },
    lines: [['1', 'F5:.5 F5 F5 C5 D5:.5 F5 E5:.5 D5 C5'], ['2', 'F5:.5 E5 D5 C5 D5:.5 Bb4 A4:.5 G4 F4'], ['5', 'F4:.5 A4:.75 Bb4:.25 C5:.5 D5 C5 B4:.5 C5'], ['6', 'F4 C5 D5 E5 F5'], ['7', 'E5 F5 E5 D5 C5'], ['8', 'D5 D5 C5:.5 D5 C5:.5 A4'], ['9', 'F5:.5 E5 D5 C5 D5:.5 Bb4 A4:.5 G4 F4:2']] },
  { id: 'wie_schoen', title: 'Wie schön leuchtet der Morgenstern', print: 'P. Nicolai 1599', zahn: '8359', final: 'F4', mode: 'ionian', sig: -1, use: { 24: 3, 32: 5 },
    lines: [['1', 'F4:2 C5:2 A4:2 F4:2 C5:2 D5 D5 C5:2'], ['2', 'C5 D5 E5 F5 E5 D5 D5 C5:2'], ['3', 'C5 D5:2 C5 Bb4:2 A4 G4:2 F4:2'], ['7-9', 'C5:2 A4:2 C5:2 A4:2 A4 A4 G4 G4'], ['10-11', 'A4 A4 G4 G4 A4 A4 G4 F4'], ['12', 'F5:2 C5:2 D5:2 C5:2 Bb4 A4 G4:2 F4:2']] },
  { id: 'wachet_auf', title: 'Wachet auf, ruft uns die Stimme', print: 'P. Nicolai 1599', zahn: '8405a', final: 'F4', mode: 'ionian', sig: -1, use: { 24: 4, 32: 4 },
    lines: [['1', 'F4:2 A4:2 C5:2 C5 C5 C5 D5 C5 D5:2 C5:2'], ['2', 'C5 F5 C5 F5 A5 G5 A5 G5:2 C5:2'], ['3', 'C5 F5 C5 D5 A4 Bb4 G4 F4:2'], ['7', 'C5 C5:2 Bb4 A4 G4 F4'], ['8-9', 'C5 C5:2 Bb4 A4 G4 F4 G4 A4 Bb4:2 A4:2'], ['10-11', 'C5:2 D5 E5 F5:2 F5 A5 G5:2 F5:2'], ['12', 'C5:2 F5 C5 D5 A4 Bb4 G4 F4:2']] },
];

const read = (final, sig) => { // notes -> steps over the final, lengths, signs against the signature
  const dia = (n) => Number(n.at(-1)) * 7 + STEPS.indexOf(n[0]), home = dia(final);
  return ([name, text]) => {
    const notes = text.split(' ').map((x) => x.split(':')), signs = notes.map(([n]) => (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) - signatureAlter(sig, n[0]));
    return { name, steps: notes.map(([n]) => dia(n) - home), lengths: notes.map(([, x]) => Number(x ?? 1)), signs };
  };
};
/** [{ id, title, print, zahn, mode, use: {bars: number of lines}, lines: [{ name, steps, lengths, signs }] }] */
export const CHORALES = BOOK.map((c) => ({ ...c, lines: c.lines.map(read(c.final, c.sig)) }));
export const CHORALE_BY_ID = Object.fromEntries(CHORALES.map((c) => [c.id, c]));
/** How many lines of the chorale a piece of this length takes with so many voices; 0 = it does not fit. */
export const linesFor = (chorale, bars, voices) => { const n = chorale.use[bars] ?? 0; return Array.isArray(n) ? n[voices === 3 ? 0 : 1] : n; };
/** The chorale of a piece, or null for a new tune. `any`: drawn by the seed among those that fit length and voices. */
export function choraleOf(settings) {
  const id = settings.motet?.manner === 'praetorius' ? settings.motet.tune : null; if (!id) return null; if (id !== 'any') return CHORALE_BY_ID[id] ?? null;
  const fit = CHORALES.filter((c) => linesFor(c, settings.bars, settings.texture?.voices)); return fit[hash32(`${settings.seed}|tune`) % fit.length];
}
