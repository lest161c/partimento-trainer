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

## 6. Rules of the octave (`src/library/octaves.js`, `octave.js`)

- `kind: 'written'` means that a source of the author gives the chords; the entry names it. `kind: 'style'` is our reading of how the composer treated the steps. **[D]** The page says which is which.
- Fenaroli's rule was not checked again against the print. No rule in Beethoven's own hand was found.
- The voices are laid out by `src/realise`, and every rule is checked in the language it belongs to.
- **Settings** (`play` in `octaves.js`, `textures.js`): each rule also opens as a small piece in the manner of the composer. **[D]** It has a metre, tempo, step length, texture and close of its own. For the written rules, `play` may add suspensions and a cadence; the rule itself stays as the source has it and is what the comparison table and "Plain chords" show.
- A texture works on the solved four voices. The voice B always keeps the scale, so "bass only" stays a partimento. A busy left hand is the voice T on the lower staff. A note may carry more pitches (`with`). `exercise.plain` keeps the plain chords of the same piece; figurations replace the texture and use those. `exercise.balance` makes an accompaniment softer in playback.
- Checked by rule: the plain chords below each setting (no forced step, no parallels except where chords glide), complete chords, no gaps, range of the keyboard. Doublings and broken chords in the textures are piano writing and are not checked for parallels.
- Model: Vasili Byros, [How to do the Rule of the Octave like Beethoven](https://www.youtube.com/watch?v=EYiCC9pZMjY). He plays Heinichen's scales with added suspensions, minor as a storm of sighs, major as a hymn. We took the idea, not the notes. Other textures follow well-known types of piece: Bach's Orgelbüchlein, Chopin's Prelude in E minor, the opening of Tristan, Debussy's Sarabande.

## 7. Harmonising a melody (`src/library/hymns.js`, `melody.js`, `harmonise.js`)

- 17 melodies in three grades, with the settings of the hymn books they come from.
- The three suggestions differ in their chords: triads and the dominant; more seventh chords and inversions; applied dominants. **[D]**
- Arensky's collection of exercises was the model for the task and its order, not the source of the melodies.
- On opening, only the melody is shown.
- **Bach's melodies** (`bach.js`) are a book of their own. His setting is the first version, "What Bach wrote". The suggestions follow only where they keep every rule; the Air and the Largo have none. Songs with figured bass (`figured` in `melody.js`): a bass note carries a chord if it has a figure or stands on a beat. Sources: SPEC-LIBRARY.md, 3.

## 8. Sounds (`src/ui/audio.js`, `src/ui/sounds/`, `tools/make-sounds.py`)

- Two sounds are computed, eight are recordings (VCSL and VSCO 2 CE, both CC0), one recorded note for every few keys. They are part of the built page; nothing is loaded from the internet.

## 9. First page (`src/ui/home.js`)

- The page opens here, unless a link or an open exercise says otherwise. Loading again keeps the page that was open.
- Each choice leads to music at once or to the place in the library. A drill of one way of modulating has 16 bars, two blocks and an easy key. **[D]**

## 10. Schema puzzle (`src/ui/puzzle.js`, `src/library/puzzles.js`)

A page of its own, opened from Home (`src/ui/puzzle.js`, data in `src/library/puzzles.js`). An excerpt of a real piece stands in the score with marked places; the reader drags building blocks onto them. All choices here are ours [D].

- **Puzzles.** Twelve basses (Pachelbel's canon, Handel's exercises, Fenaroli, two Bach chorales) and eleven melodies ("Ah! vous dirai-je, maman", Mozart K. 545, three hymns, six Bach chorales). Basses and hymns come from the library. The canon, the song and K. 545 are written out in the data file; the notes of K. 545 were compared with the Mutopia edition, its trill is left out and its left hand reduced to the bass. The names of the patterns are our reading.
- **Places** are spans in quarters, set by hand; they need not begin at a bar line. The tray holds one piece for each place and two or three that belong nowhere. `tests/puzzles.test.js` proves from the degrees and figures that exactly one kind of piece in the tray fits each place, so a sensible answer is never refused.
- **Right:** the piece stays, with a singing bowl on the tonic. **Wrong:** a knock on wood, the piece glides back, and a sentence says which degrees stand there and what the piece asks for. Both sounds are computed (`audio.js`).
- **Input:** drag with mouse or finger; or choose a piece, then a place, also with the keyboard; Escape lets go. "Listen" plays the bars with all voices. Solved puzzles are kept in `partimento-trainer/puzzles/v1`.

## 11. Combinations (`src/shared/combinations.js`) **[D]**

- A combination has places in order (opening, middle, close). Each place lists blocks that may replace each other. It also has form and length pairs, metres, a style or genre, an explanation and a hint. `versionsOf` lists all versions. `node tools/check-combinations.mjs` composes each of them; a version must give no warning, no mistake and no block without a place.
- `combinationSettings(id, { seed, keep })` draws one version. `keep` is a key that stays if the mode allows it.
- **Pool.** With `surplus: 'draw'`, more blocks than `FORM.maxBlocks` are a pool. `drawBlocks` takes a version of a combination that lies wholly in the pool, else an opening, a middle and a close. Focus "much" counts 10, "little" 0.2. Ways of changing the key are drawn likewise. `generate` draws again (up to 8 times) if something found no place, and at last leaves out what cannot be placed. The same seed gives the same piece.
- Settings without `surplus` (old links) keep the heaviest blocks, as before.
- The old list of 14 presets is part of the combinations, with the same ids.

## 12. Name and initial

"Practica Partimenti" is the title, "partimento trainer" stays in the page title and description for search engines. Storage keys, file names and addresses did not change. The initial P and the icon are drawn by `tools/make-initial.mjs`, without a font or a picture as a model.

## 13. Language of the interface (`src/ui/language.js`, `src/ui/lang/`)

- The program writes English only. `language.js` watches the page (MutationObserver) and shows each text and label in the chosen language; it remembers the English, so the way back needs no reload. No other part knows about it, except the library search (`shownText`).
- `lang/de.js` holds phrases, rules and note names. `#` stands for a number, `{k}` for a key. `lang/translate.js` looks a text up whole, then by rule, then by sentence, then as a list of names. What is unknown stays English.
- `translate="no"` and the engraved score are left alone. Single note names change only where a letter can only be a note (pictures, keyboard, circle, names of keys), because "B" is also a part of a form.
- `tests/language.test.js` fails when a block, combination, form, dance, way of modulating, rule of the octave, figuration or checker message has no German, or when a German text loses a number or a key.
- Print and MusicXML take their words through `shownText`. Only the checker's messages about damaged files (`structure.js`) are not translated.
- Every new text needs its German in the same commit: `CLAUDE.md`.
