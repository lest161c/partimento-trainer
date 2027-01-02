# Practice: figurations, pictures, library (supplement to SPEC.md)

Our own decisions are marked **[D]**. Everything here is a layer over a finished exercise. The composer and the checker do not know it, and composed music stays as it was.

## 1. Figurations (`src/figuration/`) **[D]**

`figurate(exercise, choice)` returns a new exercise in which several patterns are painted into chosen places. Everything between stays as composed. An empty choice returns the same object.

- **Choice** (`choice.js`): `{manner, patterns, amount, pace, model, turn}`. `manner` is a palette from `manners.js` or `own`. `amount`: `cadence`, `few`, `some`, `all`. `turn` gives another distribution. Choices from before (`{kind, where}`) are understood and mean one pattern as a drill.
- **Vocabulary** (`patterns.js`): each pattern has its natural places (`at`). Ornaments are data (`shapes`) or built in (`ornaments.js`).
- **Manners** (`manners.js`): which patterns a composer, a school or a treatise uses, how often, and where. Sources and our own decisions: `docs/FIGURATION-SOURCES.md`.
- **Places** (`places.js`): found in the form, the closes, sequences, pedals and the melody.
- **Plan** (`plan.js`): accompaniments by phrase, ornaments note by note with a minimum distance. No voice is claimed twice at the same time. Legs of a sequence and phrases that return get the same figures. Seeded.
- **Right hand:** the upper voices become one line. **Left hand:** the bass becomes a pattern of the bass and chord notes above it, below the melody; with broken octaves and the drum bass the right hand keeps all voices. A harmony over a moving bass stays plain. **Dance rhythms:** the inner voices strike again.
- **Ornaments** change the top voice, a few the bass, on notes of at least a quarter that are not part of a suspension. The main note remains. An ornament that would cause parallel fifths or octaves, cross the alto, or make an augmented step or a tritone leap is replaced by another or left out.
- **Speed:** "fitting" means about four notes to a chord, eighths if sixteenths would be faster than eight in a second.
- **Two bars only** (`model`): painted up to the end of bar 2, then plain.
- The result tells what was painted: `figuration.patterns` and `figuration.spans`.
- The report below the score is about the exercise before the figuration.

The choice belongs to the view (`view.figuration`), so it travels in links and with saved pieces.

### 1.1 Romantic textures (`src/figuration/piano.js`) **[D]**

Group `romantic`. The melody stays as composed; all other voices are laid out anew from the notes of each harmony, spelled in its key. General piano writing of the time, no figure from a piece.

| Texture | What the hands do |
|---|---|
| Nocturne arpeggio | One line: low bass, fifth or sixth, tenth, on in thirds and fourths, and back. Groups of six in compound metres |
| Song without words | Bass held, inner arpeggio in sixteenths, melody on top. The arpeggio keeps to one band, a third or more below the melody, and to one hand for a whole phrase |
| Repeated soft chords | Bass and two notes of the chord in eighths, from C3 upwards where the melody leaves room. Over a bass below C3 the chord is open, and the right hand adds what is missing |
| Low bass and chords | Bass on the strong beat, close chords from C3 upwards on the others. If the harmony changes inside the bar the chords follow it, the pattern stays. In a harmony that lasts, root and fifth take turns. In 12/8 and 6/8 a bass and two chords in every group of three |
| Mazurka with open fifths | The same with an open fifth on the bass wherever it carries a plain triad; in every second bar the chord on the second beat is held |
| Tolling bass | The same for a slow march: octaves and fifths, their lower note between A1 and A2 |
| Barcarolle | Bass, fifth, and two notes together that rock |
| Chords after the beat | Bass and melody on the beat, the chord after it |
| Etude arpeggio | From the bass to the melody through both hands. Every beat runs in one hand and, if the chord has notes enough, in one direction |
| Melody in octaves, duet in thirds and sixths | The nocturne arpeggio below a doubled melody |
| Bass and split chord | A low bass, then its chord in two steps, the second one higher |
| Striding left hand | Bass, chord, another bass, chord, in quarters; in compound metres long and short |
| Creeping chords | The chord in even eighths with its bass inside it; from chord to chord only a voice or two move |
| Creeping chords, broken | The same chords taken apart: the voice that has moved, mostly the bass, is struck on the beat, the others after it |
| Repeated note | One note in even eighths, the fifth of the key where it belongs to the chord; bass and a third voice move slowly round it |
| Melody in the left hand | The melody an octave lower; the right hand has its chord on the beat and repeats the top note |
| Double notes | A single bass, then two voices that go apart and come together again |
| Held chords after the beat | Bass and melody on the beat, the chord after it, held |
| Rising figure | Groups of rising notes within an octave over a held bass |
| Full chords with octaves | Both hands on the beat, octaves in the bass, the melody doubled below |
| Free inner voices | Two inner voices sing on, one at a time, while the melody holds |
| Changing with the form | Every part of the form has its own texture, see below |

- **Bass:** each bass note may go down an octave (not below A1). The cheapest way through the whole piece is taken: near E2 to F sharp 2, no step torn into a seventh or ninth, the last note low. The soft chords lie higher, so that they do not growl.
- **Chords struck together** stay within the hand of the settings. Arpeggios are held by the pedal and may be wider. The search wants third, seventh and altered notes first, does not double the leading note of the melody, avoids seconds and narrow intervals in the depth, and keeps close to the chord before.
- **Limits:** nothing crosses the melody or its double. The left hand goes up to G4.
- **Short harmonies:** three notes still give bass, fifth and tenth; of two, the second is a chord. In a dance a harmony of one beat on the strong beat has its bass alone.
- **Depth:** struck chords have no third over a bass below C3; the next note is at least a fifth above.
- **Ties:** a held melody note keeps the partner it was struck with. In the other voices a tie leads to the same keys or is dropped.
- **Bass that wants to move:** a leading note (of the key or of an applied dominant) or a chordal seventh in the bass stands alone: no octave in the march, and the tone is left out above it.
- **Moving bass:** its first note carries the harmony, passing notes in the bass are left out. If the first note does not belong to the harmony, or there is no harmony (a solo entry), the music stays as written.
- **End:** in fast figures the bar before the last harmony moves half as fast. The last harmony goes up once and rests.
- **Two staves:** B is always on the lower one, S on the upper one. Inner notes go to A (upper staff) if they lie high enough, else to T (lower staff). Hidden rests fill the voice that is silent.
- `exercise.figuration.pedal` lists the stretches `{start, end}` in which the texture counts on the pedal; `src/shared/sustain.js` reads it for print, MIDI and playback. `exercise.balance` keeps the accompaniment below the melody.

**Changing with the form** (`scenes`) plays one of the **ways** of `src/figuration/scenes.js` **[D]**. `PLAYS` lists several for every romantic combination and every romantic kind of piece:

- A way names its metres, tempi, modes and forms with their lengths, the texture of the first part and its returns (`first`), those of the contrasting parts in turn (`others`; none = one texture throughout), perhaps another one for the last return (`last`), and what the melody is like (`tune`, see SPEC-ROMANTIC-MELODY.md, section 3).
- `playOf(settings)` is the only reader. It draws a way from the seed by `settings.idea` (the combination), else by `settings.genre`, else from `default`. It takes only ways that fit metre, mode and tempo; if none does, the tempo is given up first, then the mode.
- The combination draws the way **first**; metre, tempo, length, form and mode follow from it. Choosing another combination, genre or language on the Compose page removes `idea`; key, seed and length leave it.
- Creeping chords are repeated in one way only (`rom_creeping`, `pulsing`) and as a contrast in the fantasia; elsewhere they are broken.
- Full chords throughout (`full_chords`) are kept for the chorale and the procession of the funeral march. A funeral march gets no ornaments.

About one last return in three is loud, with the melody in octaves up to the coda. `loudReturn` (`src/shared/returns.js`) decides it from the seed alone; an intermezzo and a berceuse always return softly. If the right hand is busy in the first part, the arpeggio of the nocturne carries the octaves.

**Breaths** (`breaths`, `breathe` in `piano-figures.js`) **[D]**: in the last bar of a part, and in most last bars of a phrase, the figure stops after a beat or two: the last note is held, or rests follow, or a chord is struck once more with the melody. No kind comes twice running. The last harmony (`ending`) is a deep bass and its chord over two octaves or more.

**Limits of the romantic language** (`piano-clean.js` and the figures; counted over a hundred pieces in `tests/playing-faults.test.js`) **[D]**:

- No seconds struck together below C4. A thirteenth lies above the seventh; where the melody has the thirteenth or the fifth, the chord has the fifth.
- The left hand strikes at most a tenth at once: the bass rises under a low melody, or the tenor waits for one unit.
- No single key four times running, except in the textures made of it. A chord that lasts moves one voice in its second half.
- At most four bars of full chords, then the left hand moves. Under a hymn a chord lasts as long as the note of the melody, up to two beats, and an inner voice moves at the end of every other phrase.
- Outside waltz and mazurka the chords of the dance texture are broken where the melody strikes with them.
- A doubled melody does not rise above A6: it is doubled below then.
- A close keeps the high point of the melody: nothing reaches it a second time or covers it, and no note lasts about two bars before the last two. The same holds for ornaments and for the sung return. Combinations only.
- A note outside its chord that would fill a bar leans for a beat and goes to the chord note beside it. When chords are moved for a close, a suspension keeps its length and its resolution.

**Labels:** they stand above the highest note, stem, tie or slur of a system (`src/ui/score.js`).

Here the textures are painted by span like every other accompaniment: one texture for a section, another for a contrasting one.

### 1.2 Dances of the suite (`src/figuration/suite.js`) **[D]**

Group `suite`. A piece draws two bar rhythms for the melody and two motifs, turned upside down in the second part. Where the melody holds a note, another voice goes on in the motion of the dance. The sarabande rests on the second beat or dots the first. Basses of library pieces are not touched. The seven dances have their own diminutions switched off, so that motion is not written twice.


### 1.3 Closes (`src/figuration/closes.js`) **[D]**

A manner also writes the closes: ornaments alone cannot give a Chopin close its rhythm, because the composer sets the last chords in equal lengths.

- **When:** every close of a composed exercise, if a manner is chosen. With `own` every close stays as composed. In library pieces (`exercise.piece`) no bass note and no chord moves.
- **What:** `close-time.js` gives the last chords new lengths; their order, bass and figures stay. `closes.js` writes the melody, the arrival, the breath and the upbeat after it, and the inner voices. The left hand goes on or closes.
- **Formulas:** `close-data.js`, per manner, with weights. The last step of the melody (7-1, 2-1, 3-1, 5-1, 1-1) is drawn first. `close-vary.js` changes a formula from piece to piece.
- **Refused:** a candidate that cannot be notated, makes parallels, crosses, or lies beyond the hand (`close-judge.js`). The next one is tried. If none is left, the close stays as composed. Closes that clash with the left hand are written again, at most six times; the best attempt is kept.
- **Returns:** phrases that return close alike. In the manners with a sung return the melody comes back with few changes (`sung-return.js`).
- **Bass:** the last dominant before a full close has its root as the lowest note, also under the romantic textures.
- **Trills:** the ornaments a manner plays at cadences stand on the last long note over the dominant.
- **Motets** (`src/ui/motet.js`): only divisions of the top voice (`motetChoice`), by hand or from a manner. Their cadences are never rewritten.
- `figuration.closes` lists what was written. Counts from the literature and our own decisions: `docs/FIGURATION-SOURCES.md`, "Closes".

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
- Links never contain the shelf or the learned marks. An imported piece does not travel in a link; the address then holds only the settings of the Compose page.
- An imported score is stored as its source: `SPEC-IMPORT.md`. `state.shown.imported` marks it; it is found by `saved`, and if it is gone from the shelf nothing is composed in its place.
- Folders (`src/ui/folders.js`): the shelf shows them in alphabetical order, in each the pieces by composer and name (No. 2 before No. 10), last what lies in no folder. Without folders the shelf looks as before. "Next piece" follows this order; for an imported piece in no folder it goes on to the next imported one. The search also looks at composer and folder. **[D]**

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
- A book of its own holds 21 famous tunes by Chopin, Mendelssohn and Schumann (`romantic-melodies.js`, `romantic.js`, `romantic-harmony.js`), grouped by composer, easier ones first. Sources and simplifications: SPEC-LIBRARY.md, section 4. "Next melody" stays in the same book.
- Their suggestions come in four grades: triads, sevenths, applied dominants, and borrowed or altered chords (minor subdominant, Neapolitan, German sixth, diminished sevenths). Each of the upper two grades shows at least one chord of its kind. **[D]**
- "Chopin's own harmony": bass and chords from the score, alto and tenor by this program. *Auf Flügeln des Gesanges* and *Fröhlicher Landmann* have no such version, and the menu then offers the suggestions only.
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
- `lang/de.js` holds phrases, rules and note names. `#` stands for a number, `{k}` for a key. `lang/translate.js` looks a text up whole, then by rule, then by sentence, then as a list of names. What is unknown stays English. `short` holds words that read differently in the narrow form line ("Close" is there a cadence, not a button).
- `translate="no"` and the engraved score are left alone. Single note names change only where a letter can only be a note (pictures, keyboard, circle, names of keys), because "B" is also a part of a form.
- `tests/language.test.js` fails when a block, combination, form, dance, way of modulating, rule of the octave, figuration or checker message has no German, or when a German text loses a number or a key.
- Print and MusicXML take their words through `shownText`. Only the checker's messages about damaged files (`structure.js`) are not translated.
- Every new text needs its German in the same commit: `CLAUDE.md`.
