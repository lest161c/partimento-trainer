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
| `src/import/harmony.js` | figures from the parts that sound |
| `src/import/notices.js` | `noticeText(notice)`: every English sentence about a file, in one place; `NOTICE_EXAMPLES`: one of each, for the language test |
| `src/import/index.js` | the only door for the page: `readScore`, `TICKS`, `describe`, `reduce`, `noticeText`, `NOTICE_EXAMPLES`, `ImportError` |
| `src/library/build.js` | `buildSource(source, { voicing })`, `buildSourceWithVoicings(source)` beside `buildPiece` |
| `src/library/source.js` | `cleanSource`: a source may come from a foreign shelf file, so nothing in it is taken on trust |
| `src/ui/saved.js` | entries with `source`, `composer`, `folder` |
| `src/ui/import.js` | the dialog, drag and drop |

## 3. Types

```ts
type Ticks = number; // whole numbers, TICKS = 960 in a quarter (holds triplets, quintuplets and 64ths)

interface Score {
  title: string; composer: string;              // '' if the file does not say; placeholders such as "Composer", "Komponist", "Composer / arranger" count as ''
  parts: { id: string; name: string; staves: number;
    notes: { start: Ticks; dur: Ticks; pitch: Pitch; voice: string; staff: number; tieStart: boolean; tieStop: boolean }[]; // sounding pitch; pure octave transpositions are NOT applied (a violone stays as written). Grace and cue notes, percussion are left out. Sorted by start, then pitch
    figures: { start: Ticks; dur: Ticks | null; hold?: true; figures: { number: number | null; accidental: -2|-1|0|1|2|null; stroke?: 'slash'|'backslash'|'plus' }[] }[] }[]; // see "Figures in Score"
  bars: { number: string; start: Ticks; length: Ticks; metre: string; fifths: number; mode: 'major'|'minor'|null; upbeat: boolean }[]; // metre "4/4"; C and cut C as 4/4 and 2/2; repeats written once. Short bars that fill one bar together (split by a repeat sign) are joined, with the number of the first. length can differ from the metre: upbeat, last bar, free bars
  length: Ticks; tempo: number | null;          // quarters per minute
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

**Figures in `Score`** (what the reader leaves to `reduce`):

- `accidental` is the sign as printed. Old prints mean "raised" and "lowered" by it: a sharp over a step that the signature flattens is a natural, a flat over a step it sharpens likewise.
- `stroke`: the figure had a stroke or a plus. `accidental` is then already worked out from the bass and the signature (raised by a semitone; the forward slash through 5 is the diminished fifth, which is the one uncertain reading). It stays null if no bass sounds there.
- `hold: true` with empty `figures`: only a line of extension. The chord before goes on over this note; the bass note has no chord of its own.
- A sharp printed after 5 or 7 belongs in some editions to the third in the next row ("7♯" = 7 and ♯3). The file does not tell; the sounding parts do.
- Typed side by side, 65 and 42 are one chord; 56, 43, 76, 98, 87 are two after another.
- `bars[].mode` is what the file says, and many programs always write "major". Do not trust it for the key.

Figures in a source: `time=text`, for example `32=6/5`. Accidentals are `#`, `b`, `n`, and `##`, `bb` for the double ones; they name the note itself, whatever the signature says. `32=` with nothing behind it is a plain triad without a figure; with `given: 'octave'` every figure in the source is one that the reader has set against the rule. A source whose bass only rests is refused, so `reduce` must not hand it over.

The result of `buildSource` is that of `buildPiece`. `exercise.piece = { kind: 'import', figured, given, composer, firstBar }`; `figured` is false only for the rule of the octave. If `source.upper` exists, the first of `voicings` is called "The original parts" (`ORIGINAL_PARTS`) and shows them as they are: `exercise.piece.original` is true, the report is empty, and `figurate` leaves it alone. The parts take the places S, A, T from the top, without gaps: a tenor alone stands in the place of S. `exercise.voices` has only the voices that exist.

Every clean source opens. Where no position of the hand holds a chord, the bass and its figure stand alone and the report says so. Over a bass above A4 nothing is added. Where the bass rests for a bar or more the chords rest as well. The only error is `DAMAGED_SOURCE`.

`usableMetre(name)` in `src/shared/constants.js` says which metres can be opened: 4/4, 2/2, 3/4, 6/8, 12/8, 2/4, 3/2, 3/8, 9/8, 6/4, 4/2. Others, such as 12/16, cannot. **[D]** Figurations in 6/4 are those of 3/4, in 4/2 those of 2/2: two small bars in each.

An entry on the shelf: `{ ...as now, source: packed string, composer, folder }` with `piece: null, data: null`. It keeps the source, not the finished exercise, so a better realiser helps old imports too. **[D]** Entries from before stay valid. To open one: `buildSourceWithVoicings(await unpackData(entry.source))`. `listFolders()` gives `{ name, pieces }[]`, `moveSaved(id, folder)` moves an entry ('' = no folder), `putAllSaved(entries)` keeps several at once. Any piece on the shelf may lie in a folder; a folder exists as long as something lies in it.

## 4. Limits **[D]**

- One metre and one signature per exercise: the reader chooses among the sections. Upbeats are filled with rests to a full bar, as in the library.
- At most 96 bars at once; 32 are suggested if the section is longer than 48.
- Triplets and values below a 64th in the bass are simplified to the notes that carry harmony, and the page says so. A bar that cannot be read is an error that names the bar.
- Files up to 30 MB, 200 MB unpacked, 100 parts, 100 000 bars counted over all parts, 20 000 elements in a bar.
- PDF, pictures, `.mscz`, `.sib`, `.musx`: refused with a sentence that says how to export MusicXML.

## 5. Page

- **Ways in:** the button "Import scores" on My shelf; files dropped anywhere on the page (an overlay says what will happen). `.json` shelf files go the old way. Several files at once are fine.
- **Dialog:** list of files, and for the chosen one: title, composer, folder, bass, bars, figures, key; below it the score with its figures. Press a figure or a bass note to correct it. What was guessed or left out is said in words.
- **Composer:** if the file has none the field is marked and asks for it, with one press to use it for all files. "Unknown" is allowed.
- **Folder:** one of the existing folders, a new one, or none. The last one used is suggested. My shelf shows its pieces by folder; a piece can be moved.
- Every text has its German in `src/ui/lang/de.js`. Titles, composers and folders are the reader's own words and carry `translate="no"`.
