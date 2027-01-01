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
| `src/import/read-score.js` | bytes → `Score`. Knows nothing about harmony |
| `src/import/reduce.js` | `Score` + options → `Source`. Chooses the bass, cuts the bars, normalises the figures |
| `src/import/harmony.js` | figures from the parts that sound |
| `src/import/notices.js` | `noticeText(notice)`: every English sentence about a file, in one place, so that the language test can list them |
| `src/import/index.js` | the only door for the page: `readScore`, `describe`, `reduce`, `noticeText`, `ImportError` |
| `src/library/build.js` | `buildSource(source, { voicing })`, `buildSourceWithVoicings(source)` beside `buildPiece` |
| `src/ui/saved.js` | entries with `source`, `composer`, `folder` |
| `src/ui/import.js` | the dialog, drag and drop |

## 3. Types

```ts
type Ticks = number; // whole numbers, TICKS = 960 in a quarter (holds triplets, quintuplets and 64ths)

interface Score {
  title: string; composer: string;              // '' if the file does not say; placeholders such as "Composer", "Komponist", "Composer / arranger" count as ''
  parts: { id: string; name: string; staves: number;
    notes: { start: Ticks; dur: Ticks; pitch: Pitch; voice: string; staff: number; tieStart: boolean; tieStop: boolean }[]; // sounding pitch; pure octave transpositions are NOT applied (a violone stays as written). Grace and cue notes, percussion are left out. Sorted by start, then pitch
    figures: { start: Ticks; dur: Ticks | null; figures: { number: number | null; accidental: -2|-1|0|1|2|null }[] }[] }[];
  bars: { number: string; start: Ticks; length: Ticks; metre: string; fifths: number; mode: 'major'|'minor'|null; upbeat: boolean }[]; // metre "4/4"; C and cut C as 4/4 and 2/2; repeats written once
  length: Ticks; tempo: number | null;          // quarters per minute
  notices: Notice[];
}
interface Notice { code: string; bar?: string; n?: number; what?: string }
class ImportError extends Error { code: string } // not-a-score, museScore-file, pdf-or-picture, damaged, too-big, no-notes, metre, no-bass, rhythm ...; the message is noticeText

describe(score): {
  title: string; composer: string;
  basses: { id: string; label: string; figured: boolean; likely: boolean }[]; // one per part (the lowest line of its lowest staff), and id 'lowest' = the lowest sounding note of all parts. Best first
  sections: { from: number; to: number; metre: string; fifths: number; usable: boolean; why?: Notice }[]; // bar indexes from 0, inclusive; cut where metre or signature changes
  suggested: Options;
}
interface Options { bass: string; from: number; to: number; figures: 'printed'|'parts'|'octave'; key?: { tonic: string; mode: 'major'|'minor' } | null; edits?: Record<string, string> } // edits: place in the source, "bar:time" → figure text, '' = plain triad

reduce(score, options): { source: Source; notices: Notice[]; chords: { at: string; bar: number; text: string; printed: boolean }[] }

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

The result of `buildSource` is that of `buildPiece`. `exercise.piece = { kind: 'import', figured, given, composer }`. If `source.upper` exists, one of the versions is called "The original parts" and shows them as they are. It is not checked.

An entry on the shelf: `{ ...as now, source: packed string, composer, folder }` with `piece: null, data: null`. It keeps the source, not the finished exercise, so a better realiser helps old imports too. **[D]** Entries from before stay valid.

## 4. Limits **[D]**

- One metre and one signature per exercise: the reader chooses among the sections. Upbeats are filled with rests to a full bar, as in the library.
- At most 96 bars at once; 32 are suggested if the section is longer than 48.
- Triplets and values below a 64th in the bass are simplified to the notes that carry harmony, and the page says so. A bar that cannot be read is an error that names the bar.
- Files up to 30 MB, 200 MB unpacked.
- PDF, pictures, `.mscz`, `.sib`, `.musx`: refused with a sentence that says how to export MusicXML.

## 5. Page

- **Ways in:** the button "Import scores" on My shelf; files dropped anywhere on the page (an overlay says what will happen). `.json` shelf files go the old way. Several files at once are fine.
- **Dialog:** list of files, and for the chosen one: title, composer, folder, bass, bars, figures, key; below it the score with its figures. Press a figure or a bass note to correct it. What was guessed or left out is said in words.
- **Composer:** if the file has none the field is marked and asks for it, with one press to use it for all files. "Unknown" is allowed.
- **Folder:** one of the existing folders, a new one, or none. The last one used is suggested. My shelf shows its pieces by folder; a piece can be moved.
- Every text has its German in `src/ui/lang/de.js`. Titles, composers and folders are the reader's own words and carry `translate="no"`.
