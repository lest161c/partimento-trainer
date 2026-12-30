// Schema puzzles: an excerpt of a real piece with marked spans, and the building blocks that belong there. SPEC-PRACTICE.md, "Schema puzzle".
// Slots: [block, from, to] in quarters of the PIECE (not of the excerpt). They were set by hand; tests/puzzles.test.js proves that in each
// tray exactly one kind of piece fits each slot. The names of the patterns are our reading of the music, not the composers' words.
import { METRES } from '../shared/constants.js';
import { frac, toNumber } from '../shared/fraction.js';
import { pcDegree } from '../shared/pitch.js';
import { writeVoice } from '../realise/rhythm.js';
import { buildPiece } from './build.js';
import { MELODY_BY_ID, buildMelody, keyOf, lineOf } from './melody.js';

const CC0 = 'Edition: Monuments of Partimenti and Art Levine, see the library';
const HYMN = 'Hymn book setting from the Mutopia Project, CC0';
const BACH = 'Harmony by Bach. Bach Chorales Figured Bass dataset, CC BY 4.0, see the library';
/** Tunes and basses that are not in the library. up, phrases: as in hymns.js. */
const OWN = {
  canon: { key: 'D major', metre: '4/4', bpm: 66, phrases: [20], line: 'D4:1 A3:1 B3:1 F#3:1 G3:1 D3:1 G3:1 A3:1 D4:1 A3:1 B3:1 F#3:1 G3:1 D3:1 G3:1 A3:1 D3:4' },
  twinkle: { key: 'C major', metre: '2/4', bpm: 84, phrases: [48],
    line: 'C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2 F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2 G5:1 G5:1 F5:1 F5:1 E5:1 E5:1 D5:2 G5:1 G5:1 F5:1 F5:1 E5:1 E5:1 D5:2 C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2 F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2',
    bass: 'C3:2 E3:2 F3:2 E3:2 D3:2 C3:2 G2:2 C3:2 E3:2 D3:2 C3:2 G2:2 E3:2 D3:2 C3:2 G2:2 C3:2 E3:2 F3:2 E3:2 D3:2 C3:2 G2:2 C3:2' },
  k545: { key: 'C major', metre: '4/4', bpm: 112, phrases: [48],
    line: 'C5:2 E5:1 G5:1 B4:1.5 C5:0.25 D5:0.25 C5:1 r:1 A5:2 G5:1 C6:1 G5:1 F5:0.5 E5:0.25 F5:0.25 E5:1 r:1 '
      + 'A4:0.5 B4:0.25 C5:0.25 D5:0.25 E5:0.25 F5:0.25 G5:0.25 A5:0.25 G5:0.25 F5:0.25 E5:0.25 D5:0.25 C5:0.25 B4:0.25 A4:0.25 G4:0.5 A4:0.25 B4:0.25 C5:0.25 D5:0.25 E5:0.25 F5:0.25 G5:0.25 F5:0.25 E5:0.25 D5:0.25 C5:0.25 B4:0.25 A4:0.25 G4:0.25 '
      + 'F4:0.5 G4:0.25 A4:0.25 B4:0.25 C5:0.25 D5:0.25 E5:0.25 F5:0.25 E5:0.25 D5:0.25 C5:0.25 B4:0.25 A4:0.25 G4:0.25 F4:0.25 E4:0.5 F4:0.25 G4:0.25 A4:0.25 B4:0.25 C5:0.25 D5:0.25 E5:0.25 D5:0.25 C5:0.25 B4:0.25 A4:0.25 G4:0.25 F4:0.25 E4:0.25 '
      + 'D4:0.5 E4:0.25 F4:0.25 G4:0.25 A4:0.25 B4:0.25 C#5:0.25 D5:0.25 A4:0.25 B4:0.25 C#5:0.25 D5:0.25 E5:0.25 F5:0.25 G5:0.25 A5:0.25 B5:0.25 C6:0.25 B5:0.25 A5:0.25 G5:0.25 F5:0.25 E5:0.25 F5:0.25 G5:0.25 A5:0.25 G5:0.25 F5:0.25 E5:0.25 D5:0.25 C5:0.25 '
      + 'B4:0.5 G5:0.5 E5:0.5 C5:0.5 D5:0.5 G5:0.5 E5:0.5 C5:0.5 D5:1 G5:1 G4:1 r:1',
    bass: 'C3:4 D3:2 C3:2 C3:4 B2:2 C3:2 F3:4 E3:4 D3:4 C3:4 F2:4 F2:4 G2:4 G2:4' },
};
const p = (id, kind, level, title, by, from, bars, slots, extra, about, source) => ({ id, kind, level, title, by, from, bars, slots: slots.map(([block, a, b]) => ({ block, from: a, to: b })), extra: extra.split(' '), about, source });
export const PUZZLES = [
  p('canon', 'bass', 1, 'Canon in D', 'J. Pachelbel', 'own:canon', [1, 5], [['seq_romanesca', 0, 6], ['seq_romanesca', 8, 14], ['cad_simple', 14, 20]], 'seq_fifths ro_down', 'Down a fourth, up a step: the most famous Romanesca bass. The canon repeats these two bars 28 times.', 'Common property; written out here'),
  p('handel-8', 'bass', 1, 'Exercise 8', 'G. F. Handel', 'handel-8', [1, 6], [['ro_up', 0, 4], ['seq_down3_up2', 4, 9], ['cad_simple', 17, 24]], 'seq_romanesca ro_down', 'The scale climbs to 5. From there the bass falls by thirds and catches itself a step higher each time.', CC0),
  p('fenaroli-1', 'bass', 2, 'Partimenti, Book 1, No. 1', 'F. Fenaroli', '1-1', [1, 16], [['ro_down', 8, 12], ['cad_compound', 32, 38], ['ro_up', 44, 54], ['cad_double', 56, 64]], 'seq_fifths seq_romanesca', 'A first lesson: pieces of the scale, joined by cadences. The last one spreads four chords over a single 5.', CC0),
  p('handel-10', 'bass', 2, 'Exercise 10', 'G. F. Handel', 'handel-10', [1, 4], [['seq_rising_fifths', 0, 10], ['cad_compound', 12, 16]], 'seq_fifths ro_up cad_double', 'Up a fifth, down a fourth, and a suspended 4 over every note. That is the sound of the rising chain.', CC0),
  p('handel-17', 'bass', 2, 'Exercise 17', 'G. F. Handel', 'handel-17', [1, 12], [['seq_romanesca', 5, 14], ['seq_romanesca', 30, 42], ['cad_compound', 42, 48]], 'seq_fifths seq_down3_up2', 'The Romanesca bass twice, first in the major key and then at home in minor, dressed in 4-3 and 9-8.', CC0),
  p('handel-15', 'bass', 2, 'Exercise 15', 'G. F. Handel', 'handel-15', [1, 11], [['seq_step76', 4, 12], ['seq_step76', 22, 40], ['cad_compound', 40, 44]], 'sus_23 seq_step56 cad_double', 'The bass falls by step and each note carries first 7, then 6. The upper voice is always one note late.', CC0),
  p('handel-14', 'bass', 3, 'Exercise 14', 'G. F. Handel', 'handel-14', [3, 14], [['cad_compound', 18, 21], ['sus_23', 21, 28], ['sus_23', 36, 48], ['cad_compound', 50, 56]], 'seq_step76 ro_down', 'Here the bass itself comes late: it is held into a 4/2 and has to give way. Compare it with 7-6, its mirror.', CC0),
  p('fenaroli-4-21', 'bass', 3, 'Partimenti, Book 4, No. 21', 'F. Fenaroli', '4-21', [2, 6], [['seq_romanesca', 4, 8], ['cad_simple', 8, 12], ['ro_down', 12, 20], ['seq_romanesca', 20, 24]], 'seq_down3_up2 seq_rising_fifths', 'No figures any more. The Romanesca opens at home and returns in the key of the dominant.', CC0),
  p('fenaroli-4-6', 'bass', 3, 'Partimenti, Book 4, No. 6', 'F. Fenaroli', '4-6', [14, 26], [['seq_fifths', 55, 61], ['ro_up', 78, 87], ['seq_fifths', 87, 95], ['cad_simple', 96, 104]], 'seq_rising_fifths seq_romanesca', 'The circle of fifths runs down twice, and a rising scale winds it up again.', CC0),
  p('fenaroli-4-44', 'bass', 4, 'Partimenti, Book 4, No. 44', 'F. Fenaroli', '4-44', [18, 30], [['seq_down3_up2', 68, 84], ['seq_fifths', 84, 95], ['seq_romanesca', 104, 114], ['cad_simple', 114, 120]], 'seq_rising_fifths ro_down', 'Three sequences in a row, and all of them move by leaps. Count two steps at a time: down 3 up 2, up 4 down 5, down 4 up 2.', CC0),
  p('twinkle', 'melody', 1, 'Ah! vous dirai-je, maman', 'French song, about 1760', 'own:twinkle', [1, 24], [['sch_prinner', 4, 12], ['cad_simple', 12, 16], ['cad_half', 20, 24], ['cad_half', 28, 32], ['sch_prinner', 36, 44], ['cad_simple', 44, 48]], 'sch_do_re_mi sch_romanesca', 'Twinkle, twinkle: "how I wonder what you" is a Prinner, 6-5-4-3. Under it belongs the bass 4-3-2-1. The bass you hear is ours.', 'Common property; written out here'),
  p('k545', 'melody', 2, 'Sonata facile, K. 545', 'W. A. Mozart', 'own:k545', [1, 12], [['sch_prinner', 16, 32], ['cad_half', 40, 48]], 'sch_do_re_mi cad_simple sch_fonte', 'Behind the scales stands one note per bar: 6, 5, 4, 3, over the bass 4, 3, 2, 1. A Prinner at full speed. The left hand is reduced to its bass.', 'Notes compared with the edition at the Mutopia Project; trill left out'),
  p('crusaders-hymn', 'melody', 2, "Crusader's Hymn", 'Silesian melody', 'melody-crusaders-hymn', [5, 15], [['cad_half', 24, 32], ['sch_sol_fa_mi', 32, 48], ['cad_compound', 52, 60]], 'sch_prinner sch_do_re_mi', '5-4, then 4-3: the Sol-Fa-Mi stretched over four bars. The close sings 3-2-1.', HYMN),
  p('adeste-fideles', 'melody', 2, 'Adeste fideles', 'J. F. Wade', 'melody-adeste-fideles', [10, 21], [['sch_sol_fa_mi', 36, 44], ['cad_compound', 76, 84]], 'sch_prinner sch_romanesca cad_half', 'The verse begins with a Sol-Fa-Mi in two bars, the end is a compound cadence.', HYMN),
  p('eventide', 'melody', 3, 'Eventide', 'W. H. Monk', 'melody-eventide', [1, 16], [['sch_prinner', 20, 27], ['cad_compound', 56, 64]], 'sch_do_re_mi sch_sol_fa_mi cad_half', 'A Prinner hidden in a hymn of 1861: 6, 5, 4, 3, with a small detour to 2. The bass of the hymn goes its own way.', HYMN),
  p('bach-lobe-den-herren', 'bass', 1, 'Lobe den Herren, BWV 137', 'J. S. Bach', 'melody-lobe-den-herren', [1, 13], [['ro_down', 7, 12], ['cad_simple', 12, 15], ['ro_down', 21, 25], ['cad_compound', 36, 39]], 'ro_up seq_romanesca cad_double', 'Under the leaping tune the bass walks down the scale, twice. The first line closes with a plain dominant, the last one with a suspended 4.', BACH),
  p('bach-aus-meines', 'bass', 2, 'Aus meines Herzens Grunde, BWV 269', 'J. S. Bach', 'melody-aus-meines', [6, 22], [['ro_up', 15, 20], ['cad_simple', 20, 23], ['ro_down', 33, 38], ['ro_up', 45, 49], ['cad_simple', 61, 65]], 'cad_compound seq_fifths seq_romanesca', 'The bass climbs six notes to its cadence, walks down again and sets out once more. A rule of the octave in a real piece.', 'Harmony by Bach. Mutopia Project, CC0'),
  p('bach-nun-danket', 'melody', 1, 'Nun danket alle Gott, BWV 252', 'J. S. Bach', 'melody-nun-danket', [1, 13], [['cad_compound', 15, 19], ['cad_half', 22, 27], ['sch_prinner', 36, 40], ['cad_compound', 45, 51]], 'sch_do_re_mi sch_romanesca', 'Two lines come home with 3 2 1, one waits on 2. Between them the tune sinks 6 5 4 3, a Prinner in the top voice; Bach\'s bass goes its own way there.', BACH),
  p('bach-bin-ich-gleich', 'melody', 1, 'Tune of "Jesus bleibet meine Freude", BWV 244/40', 'J. S. Bach', 'melody-bin-ich-gleich', [1, 16], [['cad_half', 4, 8], ['cad_compound', 11.5, 16], ['cad_half', 52, 56], ['cad_compound', 60, 64]], 'sch_prinner sch_do_re_mi', 'The same tune as in "Jesus bleibet meine Freude", here from the St Matthew Passion. Question and answer: one line stops on 2 over the dominant, the next one finds 3 2 1.', BACH),
  p('bach-o-haupt', 'melody', 2, 'O Haupt voll Blut und Wunden, BWV 244/54', 'J. S. Bach', 'melody-o-haupt', [1, 13], [['sch_prinner', 4, 8], ['sch_prinner', 28, 35], ['cad_half', 38, 43]], 'sch_do_re_mi sch_sol_fa_mi cad_compound', 'The famous first line is a Prinner: 6 5 4 3 in the tune, and Bach writes 4 3 2 1 below it. When 6 5 4 3 comes back, the bass takes another road, into D minor.', BACH),
  p('bach-wie-schoen', 'melody', 2, 'Wie schön leuchtet der Morgenstern, BWV 36/4', 'J. S. Bach', 'melody-wie-schoen-leuchtet', [1, 15], [['cad_half', 15, 19], ['sch_prinner', 20, 24], ['cad_compound', 45, 50], ['sch_prinner', 52, 56]], 'sch_do_re_mi sch_sol_fa_mi', 'In the third line Bach sets a complete Prinner, 6 5 4 3 over 4 3 2 1. The last line falls through the whole octave and passes the same four notes.', BACH),
  p('bach-was-gott-tut', 'melody', 2, 'Was Gott tut, das ist wohlgetan, BWV 250', 'J. S. Bach', 'melody-was-gott-tut', [3, 11], [['sch_prinner', 11, 15], ['cad_compound', 16, 19], ['cad_half', 19, 24], ['cad_compound', 39, 43]], 'sch_do_re_mi sch_romanesca', 'Prinner and cadence in one breath: 6 5 4 3, then 3 2 1. The next line is a real half cadence, its bass climbs 4, raised 4, 5.', BACH),
  p('bach-wachet-auf', 'melody', 3, 'Wachet auf, BWV 140/7', 'J. S. Bach', 'melody-wachet-auf', [1, 16], [['sch_do_re_mi', 28, 32], ['cad_half', 34, 44], ['cad_compound', 54, 64]], 'sch_prinner sch_sol_fa_mi sch_romanesca', 'The watchman calls 1 2 3, the line rests on 5, and the verse closes 3 2 1. Under the rest on 5 Bach leaves the key: he treats it as a new home.', BACH),
];
export const PUZZLE_BY_ID = Object.fromEntries(PUZZLES.map((x) => [x.id, x]));

const time = (n) => frac(n, 8), num = toNumber;
const shift = ([a, b], q) => frac(Math.round((a / b - q) * 64), 64);
/** Bars from..to of an exercise as an exercise of its own. */
function excerpt(ex, [from, to]) {
  const bar = num(METRES[ex.metre].bar), q0 = (from - 1) * bar, q1 = to * bar, inside = (x) => num(x.start) >= q0 - 1e-9 && num(x.start) < q1 - 1e-9;
  const notes = Object.fromEntries(Object.entries(ex.notes).map(([v, list]) => { const own = list.filter(inside).map((n) => ({ ...n, start: shift(n.start, q0) })); if (own[0]?.tieStop) own[0].tieStop = false; if (own.length && own.at(-1).tieStart) own.at(-1).tieStart = false; return [v, own]; }));
  const harmonies = ex.harmonies.filter(inside).map((h, i) => ({ ...h, start: shift(h.start, q0), held: i > 0 && h.held }));
  const keys = ex.keys.filter((k) => num(k.start) < q1 - 1e-9 && num(k.end) > q0 + 1e-9).map((k) => ({ ...k, pivot: null, start: shift([Math.max(num(k.start), q0), 1], q0), end: shift([Math.min(num(k.end), q1), 1], q0) }));
  return { ...ex, bars: to - from + 1, length: frac(q1 - q0), notes, harmonies, keys, blocks: [], form: undefined };
}
function fromLines(id, { key: k, metre, bpm, phrases, line, bass }, title) {
  const h = { key: k, metre, phrases }, key = keyOf(h), voice = (v, text) => writeVoice(v, lineOf({ ...h, x: text }, 'x').map((n) => ({ start: time(n.start), dur: time(n.dur), pitch: n.pitch, harmony: null, role: n.pitch ? 'chord' : 'rest', join: false })), metre);
  const notes = bass ? { S: voice('S', line), B: voice('B', bass) } : { B: voice('B', line) }, end = phrases[0], relation = key.mode === 'major' ? 'I' : 'i', sharp = { D: 2, C: 0 }[key.tonic.step];
  const harmonies = notes.B.map((n, i) => ({ id: `h${i + 1}`, start: n.start, dur: n.dur, block: 0, key, bass: pcDegree(key, n.pitch), tones: [], held: false, figures: [] }));
  return { version: 1, id, title, settings: { key: { tonic: key.tonic.step, mode: key.mode } }, metre, bars: end / num(METRES[metre].bar), length: frac(end), key, fifths: sharp, tempo: { beat: METRES[metre].beat, bpm }, voices: Object.keys(notes).map((v) => ({ id: v, staff: v === 'B' ? 2 : 1 })), notes, harmonies, blocks: [], keys: [{ key, relation, start: [0, 1], end: frac(end), pivot: null, confirmedBy: null }] };
}
/** The tune alone on one staff, its scale degrees where the harmonies of a bass would be. */
function tuneOf(ex) {
  const list = ex.notes.S.map((n, i) => ({ ...n, id: `B${i + 1}` })), keyAt = (q) => (ex.keys.findLast((k) => num(k.start) <= q + 1e-9) ?? ex.keys[0]).key;
  const harmonies = list.filter((n) => n.pitch && !n.tieStop && num(n.dur) >= 0.5).map((n, i) => ({ id: `h${i + 1}`, start: n.start, dur: n.dur, block: 0, key: keyAt(num(n.start)), bass: pcDegree(keyAt(num(n.start)), n.pitch), tones: [], held: false, figures: [] }));
  return { ...ex, voices: [{ id: 'B', staff: 2 }], notes: { B: list }, harmonies };
}
const built = new Map();
/** @returns {{puzzle: object, shown: object, heard: object, slots: {block: string, q0: number, q1: number, degrees: {degree: string, figures: string}[]}[], tray: string[]}}
 *  shown = what stands in the score; heard = the same bars with all voices; slots in quarters of the excerpt */
export function buildPuzzle(id) {
  if (built.has(id)) return built.get(id);
  const puzzle = PUZZLE_BY_ID[id], own = puzzle.from.startsWith('own:') ? OWN[puzzle.from.slice(4)] : null;
  const whole = own ? fromLines(id, own, puzzle.title) : MELODY_BY_ID[puzzle.from] ? buildMelody(puzzle.from, 3).exercise : buildPiece(puzzle.from).exercise;
  const heard = { ...excerpt(whole, puzzle.bars), title: puzzle.title }, shown = puzzle.kind === 'melody' ? tuneOf(heard) : heard, q = (puzzle.bars[0] - 1) * num(METRES[whole.metre].bar);
  const slots = puzzle.slots.map((s) => { const q0 = s.from - q, q1 = s.to - q; return { block: s.block, q0, q1, degrees: shown.harmonies.filter((h) => num(h.start) >= q0 - 1e-9 && num(h.start) < q1 - 1e-9).map((h) => ({ degree: h.bass, held: h.held, figures: h.figures.map((f) => f.number ?? 3).join('/') })) }; });
  // one tile for every slot, and a few that belong nowhere; the order tells nothing
  const tray = [...slots.map((s) => s.block), ...puzzle.extra].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const out = { puzzle, shown, heard, slots, tray };
  built.set(id, out);
  return out;
}
