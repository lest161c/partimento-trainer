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

## 3. From bass to exercise (`src/library/build.js`) **[D]**

- Home key: the last bass note, and the mode closest to the signature. The written signature is kept, also when it has one flat less than today.
- Chords: one at each figure, and one at each longer note or beat that is not part of the chord before. Shorter notes pass. Without a figure the chord is 5/3, or 6 if the fifth would be diminished.
- Book 4: figures follow the rule of the octave for steps, and 5/3 for leaps.
- Local keys: the cheapest path through the related keys. Notes outside the scale and changes of key cost, a dominant before its tonic helps.
- Patterns: sequences by the intervals of the bass, scale runs, 2-3 and 7-6 chains, cadences. They carry the id of a block in the catalogue, so they can be drilled. What is left is named by its bars.
- Upper voices: the same search as for composed exercises. The given bass sometimes leaves no way that keeps every rule. Then `soft` in `src/realise/search.js` allows the step at a high price, and the report names the bar. The form rules of the checker are not applied to pieces.
- From A4 upwards the written line is taken as the entry of an upper voice, and nothing is added.

The library may import `shared`, `realise` and `engine/figures.js`. The engine and the checker do not import the library.
