# Practice: figurations, pictures, library (supplement to SPEC.md)

Our own decisions are marked **[D]**. Everything here is a layer over a finished exercise. The composer and the checker do not know it, and composed music stays as it was.

## 1. Figurations (`src/figuration/index.js`) **[D]**

`figurate(exercise, {kind, pace, where, model})` returns a new exercise with other notes. `kind: 'none'` returns the same object. Harmonies, blocks and keys are not touched.

- **Right hand:** the upper voices become one line. The pattern starts again with each harmony. The last chord is broken once and stays on its top note.
- **Left hand:** the bass becomes a pattern of the bass and chord notes above it, always below the melody. The right hand keeps the top voice only; with broken octaves and the drum bass it keeps all voices. A harmony over a moving bass stays plain.
- **Ornaments** change the top voice (one kind changes the bass), on notes of at least a quarter that are not part of a suspension. The main note always remains. Notes outside the chord follow the scale of the current key.
- An ornament is left out if it would cause parallel fifths or octaves with another voice, cross the alto, or make an augmented step or a tritone leap.
- **Speed:** "fitting" means about four notes to a chord, eighths if sixteenths would be faster than eight in a second. Ornaments use thirty-second notes, or sixteenths at a fast tempo.
- **Two bars only** (`model`): figured up to the end of bar 2, then plain.
- The report below the score is about the exercise before the figuration.

The choice belongs to the view (`view.figuration`), so it travels in links.

## 2. Pictures (`src/ui/pictures.js`, `src/shared/chord.js`)

Five: Tonnetz, circle of fifths, chromatic circle, bass steps, lines of the voices. They get only what the reader may see. The chord is shown where the figures are shown or where all voices are shown. In a covered bar only the bass is shown. **[D]**

- `chordOf` finds the root by stacking thirds. If two roots are equally good the bass decides. **[D]**
- Tonnetz: notes are spelled, so G sharp and A flat are different places. Each chord takes the closest places, near the chord before. **[D]**

## 3. Scale degrees

Degrees are numbers in circles and stand apart from the figures. MusicXML uses the characters ① to ⑦ (`degreeStyle: 'circled'`); plain numbers and Roman numerals are still there.

## 4. The score stands still

Labels over the score could stick out to the right and call up a scroll bar, which moved the score. Now the page clips them, long labels move to the left, and the upright scroll bar always has its place.

## 5. Library and saved pieces (`src/ui/pieces.js`, `src/ui/saved.js`)

- Tags of historical pieces are made from the data: mode, metre, length (short up to 16 bars, long from 48), figured or not, patterns found. **[D]**
- Several words or tags must all fit.
- Saved pieces are in the browser's storage under `partimento-trainer/pieces/v1`. A composed exercise is stored with its notes (compressed, about 9 kB for 32 bars), not only with its settings, so a later version cannot change it. A historical piece is stored by its number.
- What comes from storage or a file is checked field by field. If the browser refuses to store, the page says so.
- Links never contain the shelf or the learned marks.
