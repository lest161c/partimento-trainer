# Historical pieces: supplement to SPEC.md

Our own decisions are marked **[D]**.

## 1. Fenaroli

F. Fenaroli, *Partimenti ossia basso numerato*, in the edition of Robert O. Gjerdingen, "Monuments of Partimenti": [partimenti.org](https://partimenti.org/partimenti/collections/fenaroli/index.html). The PDF files carry no licence text. The copies at [IMSLP](https://imslp.org/wiki/Rules_and_Partimenti_(Fenaroli,_Fedele)) are marked CC0 1.0.

`tools/extract-partimenti.mjs <folder with fenaroli_book1.pdf ...> 1 2 4` reads glyphs, lines and shapes from the PDF files (it needs `mutool`) and writes `src/library/fenaroli.js`. A piece is only written if every bar adds up to its metre and the printed bar numbers agree. These checks cannot find a wrong pitch or figure. Pitches and figures were compared with the page by eye for a sample of bars only.

Included: Book 1 (16 of 16), Book 2 (14 of 14), Book 4 (40 of 44).

Left out:

- Book 4, Nos. 31, 35 and 36: two parts on one staff. No. 39: triplets that are not marked as such.
- Book 3 (rules), Books 5 and 6 (harder partimenti, fugues, canons).

Changed or read by hand:

- Book 2, No. 3 has two bars of 4/4 at the end of a piece in 3/4. They are stretched to three bars of 3/4. **[D]**
- Book 4, No. 29, bar 31: one beam is missing in the print, so the bar is too long. The third note is read as a thirty-second note, as in bar 1.
- Book 2, No. 3 bar 48, No. 4 bar 36, No. 5 bar 22 and No. 7 bar 11: the edition covers an old note and prints a new one over it. The new one is used.

## 2. Handel

G. F. Handel's figured bass exercises from his composition lessons (Fitzwilliam Museum, MU.MS.260). The music is in the public domain. It was read from the [transcription by Art Levine](https://www.artlevine.com/wp-content/uploads/baroque/handel/figured%20basses%20&%20fugues.pdf), pages 1 to 11, with `tools/extract-handel.mjs <file.pdf>`. His site is under copyright, so only the bass notes and figures are taken: no layout, no headings, no analysis. We did not compare them with the manuscript or with a printed edition.

- 21 exercises, 229 bars; every bar adds up to its metre. The numbers are those of the transcription; other editions may count differently.
- A stroke or plus on a figure is written as an accidental: perfect fifth, major sixth, augmented fourth, major second.
- The four groups and their names are ours. **[D]**
- Left out: the six fugue exercises, which need several written voices, and the solutions by D. Ledbetter in the same file, which are under copyright.

## 3. Bach (`src/library/bach.js`)

28 melodies with Bach's own harmony. Task record with all findings: `tasks/BACH-1/`.

| Pieces | Source | Licence |
|---|---|---|
| 23 chorales: BWV 36/4, 36/8, 64/8, 93/7, 104/6, 137/5, 140/7, 244 (7), 245 (3), 248 (4), 250, 252 | [Bach Chorales Figured Bass dataset](https://github.com/juyaolongpaul/Bach_chorale_FB) by Y. Ju, S. Margot, C. McKay, L. Dahn and I. Fujinaga, after the Neue Bach-Ausgabe | CC BY 4.0 |
| BWV 269 | [Mutopia](https://www.mutopiaproject.org), typeset by L. Ducos | CC0 1.0 |
| Largo, BWV 1043/2, bars 1 to 16 | Mutopia | CC0 1.0 |
| Air, BWV 1068/2 | Mutopia, typeset by J. Covey | CC BY-SA 4.0 |
| "Komm, süßer Tod", BWV 478 | Wikipedia's score, notes and figures compared with the print of 1736 | CC BY-SA 4.0 |
| "Dir, dir, Jehova", BWV 452 | read by eye from the print of 1736 | public domain |

- **Origin of the chorale notes.** The authors of the dataset say that they took 109 of their 139 chorales from KernScores and corrected them after the Neue Bach-Ausgabe. A later edition of those files by C. Sapp is under CC BY-NC-SA. We rely on the CC BY 4.0 licence that the authors of the dataset give.
- **Made by** `tools/extract-bach.py` (dataset and Mutopia file to JSON) and `tools/make-bach.mjs` (JSON to `bach.js`). Only the sung voices are taken, not the continuo. Repeats are written once.
- **Checked** against one or two other encodings where they have the same setting: 21 of the 24 chorales. What is left are octaves in the bass (sung bass or continuo) and one tenor note in BWV 248/59, where the two others disagree. BWV 93/7, 137/5 and 245/5 rest on the dataset alone. The other encodings may not be passed on and are not in this repository.
- **Corrected:** BWV 140/7, two bass notes, after the Bach-Gesellschaft edition; BWV 269, one tenor note, on which two other editions agree.
- **Figures.** Under the chorales the figures are computed from what sounds. Under the two songs they are Bach's.
- **Songs.** Bach left tune, bass and figures. Alto and tenor are ours, and the page says so. In BWV 452 the bass and figures have no second source, and the rests at its opening are our reading. In BWV 478, bar 9, the print has F; F sharp may be meant.
- **Air and Largo:** the voices are the string parts; in the Largo the choice of parts is ours. **[D]** Appoggiaturas are left out.
- **Left out:** "Jesus bleibet meine Freude", BWV 147/10 (no encoding with a free licence; BWV 244/40 has the same tune), "Erbarme dich", "Mache dich", "Wir setzen uns" and "Zion hört" (no licence stated), the Goldberg aria (only melody and bass encoded). Not by Bach: Minuet in G, "Bist du bei mir".

## 4. From bass to exercise (`src/library/build.js`) **[D]**

- Home key: the last bass note, and the mode closest to the signature. The written signature is kept, also when it has one flat less than today.
- Chords: one at each figure, and one at each longer note or beat that is not part of the chord before. Shorter notes pass. Without a figure the chord is 5/3, or 6 if the fifth would be diminished.
- Book 4: figures follow the rule of the octave for steps, and 5/3 for leaps.
- Local keys: the cheapest path through the related keys. Notes outside the scale and changes of key cost, a dominant before its tonic helps.
- Patterns: sequences by the intervals of the bass, scale runs, 2-3 and 7-6 chains, cadences. They carry the id of a block in the catalogue, so they can be drilled. What is left is named by its bars.
- Upper voices: the same search as for composed exercises. The given bass sometimes leaves no way that keeps every rule. Then `soft` in `src/realise/search.js` allows the step at a high price, and the report names the bar. The form rules of the checker are not applied to pieces.
- From A4 upwards the written line is taken as the entry of an upper voice, and nothing is added.

## 5. Chorale melodies for motets (`src/shared/chorales.js`)

Only the melody is taken, never a setting. **Main source:** Johannes Zahn, Die Melodien der deutschen evangelischen Kirchenlieder, 6 volumes, Gütersloh 1889 to 1893, read from the scans of the Bayerische Staatsbibliothek; public domain. Zahn prints the oldest form. **Second sources**, compared note by note: P = M. Praetorius, Musae Sioniae, 1609/1610 (top voice of the four-part settings, read in the encoding of DDMAL, GPL-3, used only to compare, nothing copied); B = Bacon and Allen, The Hymns of Martin Luther, New York 1883, public domain; K = facsimile of Klug's hymnal, 1533, fol. 45; L = F. Layriz, Kern des deutschen Kirchengesangs, 1853, no. 117b, public domain.

| Chorale | Zahn | Print | Mode | Checked, and what differs |
|---|---|---|---|---|
| Nun komm, der Heiden Heiland | 1174 | Erfurt 1524 | Dorian | P: all pitches; line 2 there in even notes |
| Gelobet seist du, Jesu Christ | 1947 | Wittenberg 1524 | Mixolydian | P, B: small variants in line 2, at the end of line 4 and in the Kyrieleis; from 1535 line 1 ends b d c |
| Vom Himmel hoch | 346 | Leipzig 1539 | Ionian | P, B: small variants in line 4, whole upbeats |
| Es ist ein Ros entsprungen | 4296 | Praetorius 1609 (song: Cologne 1599) | Ionian | P: all notes and lengths. The source is his own setting; only its top voice is taken |
| Christ lag in Todesbanden | 7012a | Wittenberg 1524 | Dorian | P, B: only the short melismas of lines 2 and 7 differ |
| Nun freut euch, lieben Christen gmein | 4427 | Wittenberg 1524 | Mixolydian | B: line 6 begins a third lower in later prints. F sharp and C sharp are ficta |
| Aus tiefer Not | 4437 | Wittenberg 1524 | Phrygian | B: line 6 lacks one passing note there |
| Vater unser im Himmelreich | 2561 | Leipzig 1539 | Dorian | B: all pitches. Sharps are ficta, B flat in line 6 is printed |
| Ein feste Burg | 7377a | Wittenberg 1533 | Ionian | K: all notes and lengths |
| Wie schön leuchtet der Morgenstern | 8359 | Nicolai 1599 | Ionian | P: all notes and lengths but the last upbeat |
| Wachet auf | 8405a | Nicolai 1599 | Ionian | L: all notes; Bach's form differs in two lines |

Left out: "Allein Gott in der Höh" and "In dulci jubilo" (triple time, would need another rhythm), "Komm, Heiliger Geist" (Zahn himself notes errors in the print, and it is very long).

## 5. Analysis (`src/library/analyse.js`, `src/library/recognise.js`) **[D]**

Every historical piece, every melody and every harmonisation of a melody is analysed when it is opened (`openById`), so the page tells it like a composed exercise. All of it is this program's reading. The puzzles use the pieces without it. An exercise in the library has the analysis in `keys`, `blocks` and `outline`.

- **Reading patterns.** `readPatterns` works on what sounds, not on how it was made. Chords over one bass note form a group. In this order of weight: cadences, chains and sequences of the bass, schemata, scales. Neighbours may share one bass note; a chain or a scale gives way and keeps what is left. A scale is called rule of the octave if it has at least five bass notes and at least 70 % of its chords are those of the rule. With four notes it is called a scale with its degrees; it is drilled in the same way. A chain that goes on where the last one stopped is one chain.
- **Cadences.** Inside a phrase a cadence needs a prepared dominant of at least a beat and an arrival on a strong beat. At the end of a phrase the dominant and the arrival are enough. Half, Phrygian and plagal closes are only named at the end of a phrase. A line that ends in another way is told by its last chord and the bass: "Close on iii, bass 4 to 3".
- **Given basses.** What section 4 finds in the bass stays, with the chord of arrival added. The reading of all voices fills the room between. Schemata that are known by their top voice are not named there, because the top voice is ours.
- **Keys.** Local keys as in section 4. A place of less than two bars without a cadence of its own is not called a new key. With a cadence of its own it is touched in passing (`passing`), unless a line of the verse closes there: the page tells it in this way and does not count it among the keys; the first and the last key are never in passing. If a piece leaves home inside a pattern in its first two bars, the home key lasts until that pattern is over. If the last chord before the change belongs to both keys, the new key begins with it and it is the common chord. The new note is the first one that belongs to the new key and not to the old one.
- **Between the patterns** the page names the chords in Roman numerals (`Harmony.numeral`), borrowed dominants with their goal: V7/IV. Over 5 a six-four counts with the dominant. In melodies these chords are the solution, so they are not shown in the score and the form line until all voices are shown; the panel under the score always tells them. Less than a bar of this is not shown alone: it is added to the cadence that follows, or to the cadence before it if the bass stays on 1. Beside other patterns this holds for a single beat. If the bass repeats its figure on other steps (three times, or twice with a figure of a bar or more), this is called a sequence.
- **Form of a melody.** One letter for each line of the verse. A line has the letter of an earlier one if both have the same notes for at least 93 % of the time, and a stroke (A') from 60 %, or if the first half is the same. Repeats that the source writes once are not seen. Names: song form, three-part form, period, bar form; otherwise only the letters. A Stollen has at least two lines. A Fonte ends on the tonic, a Monte goes to 4 and 5.
- **Form of a bass.** It is cut at full cadences, at least four bars apart. A part that begins with the bass of an earlier one, in any key, gets its letter.
- **Limits.** Voices that move in short notes can hide a pattern. `tests/analyse.test.js` compares the reading with the patterns that were set by hand for the puzzles.

The library may import `shared`, `realise` and `engine/figures.js`. The engine and the checker do not import the library.

## 4. Romantic melodies (`src/library/romantic-melodies.js`)

21 tunes: 8 by Chopin, 6 by Mendelssohn, 7 by Schumann. The music is in the public domain. Notes were taken from the sources below, never from memory, and compared by script with a second file, or by eye with a print. Each entry names its source, and `remark` says where it differs.

| Source | Tunes | Licence of the typesetting |
|---|---|---|
| Chopin first editions in Humdrum, Fryderyk Chopin Institute (pl-wnifc/humdrum-chopin-first-editions) | all by Chopin | CC BY 4.0, source to be named |
| Mutopia Project | Consolation, Hark!, op. 30/6, op. 15/1, op. 15/7 | public domain |
| Mutopia Project | Wedding March | CC BY-SA 4.0 |
| Mutopia Project | op. 68/8, 68/9, 68/10 | CC BY-SA 2.5 |
| OpenScore Lieder | Du bist wie eine Blume, Widmung | CC0 |
| Old prints read by eye (Schirmer 1915, Peters 1910) | op. 62/6, op. 34/2 | public domain |

- Only the notes of the tune, the bass and the names of the chords were taken; no layout, fingering or text. For the tunes under CC BY-SA the same notes were found in public-domain prints.
- Ornaments, grace notes and runs that the rhythm writer cannot print are left out; the entry says so.
- `own` is the composer's harmony, reduced to one bass note and the chord notes per change. A bass may stand an octave higher than in the score. The two hymn tunes have the four voices of their hymn setting instead.
- Left out: the mazurka op. 6/1 (triplets in every phrase, which we cannot print), op. 19/6 (its periods close in another key), the violin concerto (only an excerpt was found), op. 28/4 (its first half stops on the dominant), op. 9/1 (runs of 11 and 22 notes).

How the suggestions are made (`romantic-harmony.js`) **[D]**

- A chord may change at every `pace` of the tune, but changing on a weak beat costs, so that one harmony can last for bars. The upbeat stays bare.
- A foreign note is cheap if it resolves by step: appoggiatura, passing or neighbour note. A leap away from it is dear. A ninth may resolve an octave lower. A note held into the next chord belongs to that chord.
- Leading notes and sevenths in the bass resolve; the German sixth falls into the dominant; the six-four never stays. The last tonic follows a dominant.
- A chord richer than the grade is allowed only where the melody sings its seventh or its altered note.
- Alto and tenor are searched under the melody: no parallels, no crossing, no doubled leading note or seventh. If that fails, the step between the two chords becomes dearer and the chords are searched again.
- The melody keeps its register, also above the range of a soprano; the other voices keep theirs.
