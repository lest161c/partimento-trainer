# Importing scores: supplement to SPEC.md

Our own decisions are marked **[D]**. A score in MusicXML becomes a partimento on the reader's shelf: its bass, figures, and a suggested realisation. Everything happens in the browser; nothing is uploaded, no library is added.

## 1. Order of trust **[D]**

1. **A printed continuo wins.** If a part carries `<figured-bass>`, that part is the bass and its figures are taken as printed. Nothing computed replaces or contradicts them. A bass note without a figure means what it means to a player (`chordOf` in `build.js`).
2. **No figures: they are read from the other parts.** What sounds over the bass, without passing and neighbour notes, with suspensions.
3. **Only a bass: the rule of the octave**, as for Fenaroli's Book 4.

The reader sees which of the three was used, can choose another one, and can correct single figures.

## 2. Modules

| Module | Job |
|---|---|
| `src/import/zip.js` | `.mxl`: finds the score in the archive (`META-INF/container.xml`), `DecompressionStream('deflate-raw')` |
| `src/import/xml.js` | tolerant XML reader for files of other programs, linear in time; `src/xml/read.js` stays strict |
| `src/import/read-score.js` | bytes → `Score`. Knows nothing about harmony |
| `src/import/reduce.js` | `Score` + options → `Source`. Chooses the bass, cuts the bars, normalises the figures |
| `src/import/harmony.js` | figures from the parts that sound; what figures mean to the library (`readChords`, as `harmonies` in `build.js`) |
| `src/import/key.js` | the home key of an excerpt |
| `src/import/notices.js` | `noticeText(notice)`: every English sentence about a file, in one place; `NOTICE_EXAMPLES`: one of each, for the language test |
| `src/import/index.js` | the only door for the page: `readScore`, `TICKS`, `describe`, `reduce`, `barsIn` (how many bars of the source a bar of the score fills, 0 for a free one), `typedFigures` (a typed text as its figures one after the other, `null` if it cannot be read), `SIGNS`, `noticeText`, `NOTICE_EXAMPLES`, `ImportError` |
| `src/library/build.js` | `buildSource(source, { voicing })`, `buildSourceWithVoicings(source)` beside `buildPiece` |
| `src/library/source.js` | `cleanSource`: a source may come from a foreign shelf file, so nothing in it is taken on trust |
| `src/ui/saved.js` | entries with `source`, `composer`, `folder` |
| `src/ui/folders.js` | the field that chooses a folder, the order of the pieces, `nextSaved` |
| `src/ui/import.js` | the dialog, drag and drop |

## 3. Types

```ts
type Ticks = number; // whole numbers, TICKS = 960 in a quarter (holds triplets, quintuplets and 64ths)

interface Score {
  title: string; composer: string;              // '' if the file does not say; placeholders such as "Composer", "Komponist", "Composer / arranger" count as ''
  parts: { id: string; name: string; staves: number;
    notes: { start: Ticks; dur: Ticks; pitch: Pitch; voice: string; staff: number; tieStart: boolean; tieStop: boolean }[]; // sounding pitch; pure octave transpositions are NOT applied (a violone stays as written). Grace and cue notes, percussion are left out. Sorted by start, then pitch
    figures: { start: Ticks; dur: Ticks | null; hold?: true; figures: { number: number | null; accidental: -2|-1|0|1|2|null; stroke?: 'slash'|'backslash'|'plus' }[] }[] }[]; // see "Figures in Score"
  bars: { number: string; start: Ticks; length: Ticks; metre: string; fifths: number; mode: 'major'|'minor'|null; upbeat: boolean }[]; // metre "4/4"; C and cut C as 4/4 and 2/2; repeats written once. Short bars that fill one bar together (split by a repeat sign) are joined, with the number of the first. So are pieces to which the file gives metres of their own (3/4 and 1/4 around a fermata in 4/4); an upbeat or last bar written as 1/4 or 3/4 gets the metre beside it. A passage that stays in another metre is a real change. length can differ from the metre: upbeat, last bar, free bars
  length: Ticks; tempos: { start: Ticks; tempo: number }[]; // quarters per minute, from this place on; an excerpt takes the one that holds where it begins
  notices: Notice[];
}
interface Notice { code: string; bar?: string; n?: number; what?: string }
class ImportError extends Error { code: string; notice: Notice } // empty, not-a-score, museScore-file, sibelius-file, finale-file, dorico-file, capella-file, midi-file, pdf-or-picture, archive-of-scores, damaged, too-big, no-notes, metre, no-bass, rhythm; the message is noticeText

describe(score): {
  title: string; composer: string;
  basses: { id: string; label: string; figured: boolean; likely: boolean }[]; // one per part (the lowest line of its lowest staff), and id 'lowest' = the lowest sounding note of all parts. Best first
  sections: { from: number; to: number; metre: string; fifths: number; usable: boolean; why?: Notice }[]; // bar indexes from 0, inclusive; cut where metre or signature changes
  suggested: Options;
}
interface Options { bass: string; from: number; to: number; figures: 'printed'|'parts'|'octave'; key?: { tonic: string; mode: 'major'|'minor' } | null; edits?: Record<string, string> } // edits: place in the source, "bar:time" → figure text, '' = plain triad, "7 6" = one after the other, sharing the note

reduce(score, options): { source: Source; notices: Notice[]; chords: { at: string; bar: number; text: string; printed: boolean }[]; parts: boolean } // parts: does anything sound over this bass, so that figures can be read from it?

interface Source { // the same notation as src/library/fenaroli.js, so parsePiece reads it
  version: 1; title: string; composer: string; metre: string; fifths: number;
  key: { tonic: string; mode: 'major'|'minor' }; // home key, explicit: an excerpt need not end on its tonic
  notes: string; figures: string;               // bar lines "|", length in 1/16 of a quarter, "~" ties
  given: 'printed'|'parts'|'octave';
  firstBar: number;                             // number of the first bar in the score
  tempo?: number;                               // beats per minute, beat of METRES
  upper?: { voice: 'S'|'A'|'T'; notes: string }[]; // the original upper parts, only if they fit: at most three single lines in printable values
}
```

**Figures in `Score`** (what the reader leaves to `reduce`):

- `accidental` is the sign as printed. Old prints mean "raised" and "lowered" by it: a sharp over a step that the signature flattens is a natural, a flat over a step it sharpens likewise.
- `stroke`: the figure had a stroke or a plus. `accidental` is then already worked out from the bass and the signature (raised by a semitone; the forward slash through 5 is the diminished fifth, which is the one uncertain reading). It stays null if no bass sounds there.
- `hold: true` with empty `figures`: only a line of extension. The chord before goes on over this note; the bass note has no chord of its own.
- A sharp printed after 5 or 7 belongs in some editions to the third in the next row ("7♯" = 7 and ♯3). The file does not tell; the sounding parts do.
- Typed side by side, 65 and 42 are one chord; 56, 43, 76, 98, 87 are two after another.
- `bars[].mode` is what the file says, and many programs always write "major". Do not trust it for the key.

Figures in a source: `time=text`, for example `32=6/5`. Accidentals are `#`, `b`, `n`, and `##`, `bb` for the double ones; they name the note itself, whatever the signature says. `32=` with nothing behind it is a plain triad without a figure; with `given: 'octave'` every figure in the source is one that the reader has set against the rule. A source whose bass only rests is refused, so `reduce` must not hand it over.

**What `reduce` does**

- Places: `at` and the keys of `edits` are `"bar:time"`; the bar counts from 0 inside the source, time in 1/16 of a quarter. They belong to this excerpt: with another `from` the page moves the edits along. `chords[].bar` is the number in the score. `chords` has every chord the library strikes, also those without a figure (`text: ''`). With `figures: 'octave'` the texts are empty; the exercise has the chords.
- `suggested.key` is always null: then the key is found anew for each excerpt, and `source.key` says which. A key in the options is used as it is.
- Printed figures: order and numbers as printed (10 and more counted from 1 again). An accidental is translated to the note it means. Three things are decided by the parts that sound, because the page is ambiguous: whether an accidental at 5 or 7 belongs to the third, whether a stroke through 5 lowers or raises, and whether a short unfigured note on the beat belongs to the chord before or has its own triad (then `time=` with nothing behind it, which prints nothing). Where a line of extension runs over a bass note that would strike a new chord, the held chord is written out over it, for example 7/4/2.
- A figure over a rest of the bass counts over the note just left, for the hands go on. Before the first note, and after a rest of a bar or more, it counts over the note that follows, unless that has a figure of its own; where neither works it is left out, notice `figures-unplaced`. In the library it always belongs to the note that follows. `readBass` in `build.js` reads for both, so the preview and the exercise cannot differ.
- A lone accidental is the third. Where the sign makes a minor third major, the fifth of an imported source is perfect, also over a step whose fifth is diminished in the key; the pieces of the library keep their own reading.
- A line of extension ends where the parts that sound have gone on to the plain chord of the new bass note.
- A suspended fourth resolves on the same bass note if the parts do so there: 4 3, written at the place of the resolution.
- **Every printed tone is played.** `keep` on the tone forbids leaving it out. If the hand cannot hold all of them, one is left out and the report says "Not every figure could be played in this chord". A voice-leading rule yields to the print, and the report names it.
- Print and parts can contradict each other in an accidental. The print stands, notice `figures-against-parts` names the first bar. **[D]**
- An edit at a place without a bass note is left out, notice `figure-nowhere`. Parts of the same name are numbered.
- Figures from the parts never leave a sixth chord over a leading note unwritten, although the library would take it of itself.
- **The bass.** In a part: the lowest line of its lowest staff. Chords after the beat (waltz, march) are no bass, and in a keyboard part the lowest note of a broken chord stands for all of it: the bass note goes on, notice `bass-goes-on`. A printed continuo keeps every note.
- A bar that is a whole multiple of its metre becomes several bars of the source. Other long bars cut the section and are not usable (`rhythm`). 4/8, 8/8, 8/4, 2/1 and 12/4 are read as 2/4, 4/4, 4/2, 4/2 and 12/8.
- `upper` leaves out lines that double the bass or each other; only if at most three remain, each of them single and on the grid, are they handed over.
- **[D]** Suspensions, sixth chords of half a beat and the like are weighed by costs (`WEIGHTS` in `harmony.js`), which were found with half of 143 chorales by Bach and 25 movements by Corelli. `node tools/compare-figures.mjs <folder>` compares with printed figures by meaning.

The result of `buildSource` is that of `buildPiece`. On opening, every version gets the analysis of the library (`analysed` in `src/library/index.js`). `exercise.piece = { kind: 'import', figured, given, composer, firstBar }`; `figured` is false only for the rule of the octave. If `source.upper` exists, the first of `voicings` is called "The original parts" (`ORIGINAL_PARTS`) and shows them as they are: `exercise.piece.original` is true, the report is empty, and `figurate` leaves it alone. The parts take the places S, A, T from the top, without gaps: a tenor alone stands in the place of S. `exercise.voices` has only the voices that exist.

Every clean source opens. Where no position of the hand holds a chord, the bass and its figure stand alone and the report says so. Over a bass above A4 nothing is added. Where the bass rests for a bar or more the chords rest as well. The only error is `DAMAGED_SOURCE`.

`usableMetre(name)` in `src/shared/constants.js` says which metres can be opened: 4/4, 2/2, 3/4, 6/8, 12/8, 2/4, 3/2, 3/8, 9/8, 6/4, 4/2. Others, such as 12/16, cannot. **[D]** Figurations in 6/4 are those of 3/4, in 4/2 those of 2/2: two small bars in each.

An entry on the shelf: `{ ...as now, source: packed string, composer, folder }` with `piece: null, data: null`. It keeps the source, not the finished exercise, so a better realiser helps old imports too. **[D]** Entries from before stay valid. To open one: `buildSourceWithVoicings(await unpackData(entry.source))`. `listFolders()` gives `{ name, pieces }[]`, `moveSaved(id, folder)` moves an entry ('' = no folder), `putAllSaved(entries)` keeps several at once. Any piece on the shelf may lie in a folder; a folder exists as long as something lies in it.

## 4. Limits **[D]**

- One metre and one signature per exercise: the reader chooses among the sections. Upbeats are filled with rests to a full bar, as in the library.
- At most 96 bars at once; 32 are suggested if the section is longer than 48. If the bass rests all through them, the suggestion begins where it enters.
- Triplets and values below a 64th in the bass are simplified to the notes that carry harmony, and the page says so. A bar that cannot be read is an error that names the bar.
- Files up to 30 MB, 200 MB unpacked, 100 parts, 100 000 bars counted over all parts, 20 000 elements in a bar (`too-big`). A source has at most 96 bars and 2000 figures. Unpacking stops at 1 MB for a source (`unpackSource`) and at 20 MB for any other entry.
- PDF, pictures, `.mscz`, `.sib`, `.musx`: refused with a sentence that says how to export MusicXML.

## 5. Page

- **Ways in:** the button "Import scores" on My shelf; files dropped anywhere on the page (an overlay says what will happen). `.json` shelf files go the old way. Several files at once are fine.
- **Dialog:** list of files, and for the chosen one: title, composer, folder, bass, bars, figures, key; below it the score with its figures. Press a figure or a bass note to correct it. What was guessed or left out is said in words.
- **A typed figure that is not confirmed counts** when the reader goes on: to another note, another field, another file, or Import. If it cannot be read the field stays open and says so. The field shows a figure as it was typed. **[D]**
- **Remarks** about other bars, and about ornaments, percussion and hidden notes when only an excerpt is taken, lie behind "About the rest of the file".
- **While pieces are made** nothing can be changed; files that arrive then are read afterwards. Files that failed are listed on My shelf with name and reason.
- **Composer:** if the file has none the field is marked and asks for it, with one press to use it for all files. "Unknown" is allowed.
- **Folder:** one of the existing folders, a new one, or none. The last one used is suggested. My shelf shows its pieces by folder; a piece can be moved.
- **Import with names missing:** the first press on Import goes to the first file without a composer; a name or "Unknown" is needed. "Use for all" touches only files that name none themselves. **[D]**
- **Corrections** belong to one bass line and to a place in the whole score: another excerpt keeps them, another bass has its own. At the head of an excerpt a short bar stands behind rests, in the middle the rests are behind it; the page moves the place by that difference. Leaving the dialog with corrections asks once. The preview and its labels count the bars as the score does; on the practice page bars count from 1, and the line under the title says from which bar of the score. **[D]**
- **Practice page:** the line under the title says where the figures come from and is shown on phones too. For the original parts no figuration is on offer and nothing is judged.
- Every text has its German in `src/ui/lang/de.js`. Titles, composers and folders are the reader's own words and carry `translate="no"`; inside a sentence they stand between U+2068 and U+2069 (`untouched` in `translate.js`), which the translator leaves as they are.
