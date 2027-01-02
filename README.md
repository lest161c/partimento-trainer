<img src="src/ui/initial.svg" alt="Woodcut-like initial P with vines and a singing bird" width="150">

# Practica Partimenti

*A partimento trainer.* The name follows Gaffurius's *Practica musicae* (Milan, 1496).

You choose what you want to practise: a key, the building blocks, a style, a length. The program composes a new, short partimento that drills exactly these things. It shows the piece as a moving score, plays it, and saves it as MusicXML.

A partimento is a bass line with figures. The player adds the upper voices at the keyboard.

**[Open it online](https://lest161c.github.io/partimento-trainer/)** · **[Guide with pictures](docs/GUIDE.md)**

![The practice page with the Tonnetz beside the score](docs/images/picture-beside.png)

## Start

Use the [online version](https://lest161c.github.io/partimento-trainer/), or build your own copy (see below). The build is one file, `dist/partimento-trainer.html`. It needs no internet connection and no installation.

The [guide](docs/GUIDE.md) explains every page with pictures.

## What you can practise

![The first page with its choices](docs/images/home.png)

- **New partimenti** in four harmonic languages, with the patterns that you choose.
- **Dances and other kinds of pieces**, from the pavane and the minuet to the nocturne and the fantasia, each in a real musical form.
- **Changes of key**, each period with its own ways.
- **The rule of the octave** as 13 composers and teachers might play it.
- **Melodies to harmonise**, 28 of them by or through Bach, with what he wrote as the solution.
- **Romantic melodies to harmonise**, 21 famous tunes by Chopin, Mendelssohn and Schumann.
- **91 historical basses** by Fenaroli and Handel.
- **Your own scores**: a MusicXML file becomes a partimento on your shelf. A printed continuo is used as it stands; otherwise the figures are read from the other parts.
- **Figurations and ornaments**, from the Alberti bass to the nocturne arpeggio and the trill.

## Four harmonic languages

Each language has its own clichés to train, its own styles and combinations, and its own rules for the check.

- **Baroque and galant:** rule of the octave, cadences, sequences, galant schemata.
- **Renaissance:** clausulae, under-third cadence, fauxbourdon, passamezzo and folia. Every dissonance is a prepared suspension.
- **Romantic:** several ways to begin, creeping basses and chains of dominants or diminished sevenths, the half-diminished supertonic, dominant ninth and thirteenth, French, German and Neapolitan sixth, closes that are put off, plagal afterthoughts. The melody has a rhythm that returns, wide leaps, leaning notes and a high point; the score has dynamics and a few words, and playback follows them.
- **Impressionist:** parallel triads and ninths, chords over a pedal, whole-tone dominant, added sixth, cadences without a leading note. Parallel fifths are wanted there.

`SPEC-LANGUAGES.md` describes the blocks, rules and sources, `SPEC-ROMANTIC-MELODY.md` how the romantic melody is made and what the checker allows it. For playing in these styles, see also the YouTube channel [En blanc et noir](https://www.youtube.com/@en-blanc-et-noir); this project has no connection to it.

## Dances, pieces and forms

One choice is enough: "Baroque, minuet" or "Romantic, waltz". It sets metre, tempo, form, style, building blocks and the way of playing. Then change whatever you like.

![A minuet with its parts over the score and in the form line](docs/images/form.png)

- **42 kinds of pieces:** 16 baroque, 9 Renaissance, 11 romantic, 6 impressionist.
- **12 forms:** period, sentence, two-part, rounded two-part, three-part (da capo), song form, rondo, ritornello, bar form, dance in strains, variations on a ground, points of imitation. Or type your own, such as ABACA.
- **Motets** made of points of imitation, in six church modes and four manners (Palestrina, early Monteverdi, Schütz, Praetorius). The voices enter one after another with the same motif. You can practise from the lowest voice with figures, as an organist did. `SPEC-MOTET.md` has the rules and the scores they were measured on.
- **What comes back sounds the same**, or returns with ornaments. A part can be looped by its letter.
- **Eight dance rhythms** for the inner voices, among them waltz, sarabande, polonaise and siciliana.

A form may ask for a certain length or a second key. The page says what it changed. `SPEC-FORMS.md` has the details.

## Changes of key

There are 29 ways of modulating, and each stays in the languages where it is usual: clausulae in the Renaissance; Fonte, Monte, the modulating Prinner and the raised 4 in the baroque; common tones, the reinterpreted German sixth, sliding dominants, chains of thirds and the Neapolitan pivot in the romantic language, which also comes home over a long dominant pedal; gliding chords and the whole-tone dominant in the impressionist one. Drill one by itself from the first page, or tick several under "Compose". The romantic and impressionist languages also reach remote keys. `SPEC-MODULATIONS.md` lists them all.

## Rules of the octave and melodies

The library has a book with the scale in the bass as harmonised by Palestrina, Rameau, Heinichen, Bach, Fenaroli, Vogler, Furno, Mozart, Beethoven, Schubert, Chopin, Wagner and Debussy, and a table that compares them step by step. Rules marked "His own rule" follow a written source. **The others are this program's reading of the style**, not documents.

Each rule opens as a small finished piece in the manner of its composer: Beethoven's minor scale is a storm of sighs and his major scale a hymn, Bach's is a chorale prelude, Mozart's a slow movement over an Alberti bass, Chopin's a nocturne or a prelude, Debussy's a sarabande in gliding chords. "Played as" switches to the plain chords. The settings are this program's own. The idea for Beethoven comes from [Vasili Byros](https://www.youtube.com/watch?v=EYiCC9pZMjY).

Another book has 17 hymns and songs to harmonise. The melody is given and you find the bass and the chords. Then you can compare: three suggestions, from plain triads to applied dominants, and the setting from the hymn book. This is not partimento, but a usual exercise of harmony classes.

A second one has 21 famous tunes by Chopin, Mendelssohn and Schumann, among them Träumerei, the Nocturne op. 9 no. 2 and the Spring Song. There are up to four suggestions for each and, for most, the composer's own bass and chords. `SPEC-LIBRARY.md` names the source of every tune.
## Combinations

77 sets of building blocks that work well together, each with a form, a length and a metre that have room for it, and with a hint for the next step. **Random composition** at the top of every page composes one of them at once. "Draw a combination" on the Compose page can be limited to a period and a kind, such as cadences, dances or changes of key. The book "Recipes" in the Library shows all of them and explains how to make your own.

If you tick more blocks than an exercise can hold, even all of them, every exercise draws a few that go well together.

## Schema puzzle

Drag patterns onto the bars of real basses and melodies, from Pachelbel's canon to Mozart's K. 545. A fitting piece answers with a singing bowl, a wrong one with a knock on wood and a hint. 15 puzzles in four levels, opened from Home.

## Library

![The library with books on a shelf, a search and tags](docs/images/library.png)

The library is a shelf with books. Search by words or tags, for example `G minor` or `#cadence`. "Save" on the practice page keeps any exercise or piece on your own shelf, with your name and tags for it. The shelf stays in your browser; you can save it to a file and open it elsewhere.

It holds 91 historical basses. Handel wrote 21 short figured basses for his lessons; they go from plain triads to double suspensions and are the easier start. From Fedele Fenaroli there are 70: Book 1 (16) and Book 2 (14) with his figures, and 40 of the 44 unfigured basses of Book 4. Open one and practise it like any exercise: loop a pattern, hide the upper voices, change the key. "Drill patterns" composes new exercises from the patterns of the piece, or only from the looped one. Tick "Learned" to keep count.

The bass and the printed figures are the composers'. The upper voices, keys and pattern names are suggestions of this program, and so are the figures in Book 4. The source, the corrections and what is left out are in `SPEC-LIBRARY.md`.

## Language

The switch at the top right shows the interface in English or German. Without a choice of your own, the language of your browser counts. German uses German note names (H, B, Fis, fis-Moll) and the terms of German music theory; the library search understands both languages. Printed scores and MusicXML files follow the language of the page. The guide is in English.

A further language is one more file like `src/ui/lang/de.js` and one line in `src/ui/language.js`. For languages without a file, the translation built into most browsers works on the page as well, but it does not know the musical terms.

## Figurations and ornaments

Several figures can be mixed. They are painted into fitting places of the harmony (cadences, long notes, leaps, sequences, whole phrases for an accompaniment), and the rest stays as composed. Sixteen manners, from Ortiz and Diruta to Chopin and Ravel, are ready palettes; `docs/FIGURATION-SOURCES.md` names the sources and marks our own decisions.

A single figure can also be drilled through a whole piece: arpeggios and broken chords in the right hand; Alberti bass, rocking and wide arpeggios, broken octaves and drum bass in the left; dance rhythms in the inner voices; or ornaments: appoggiatura, mordent, turn, trill, slide, passing and neighbour notes, divisions. "Write out two bars only" gives you the model, and you go on.

![Alberti bass under a melody](docs/images/figure-alberti.png)

## Pictures of the harmony

Beside the score you can open a Tonnetz, a circle of fifths, a chromatic circle, the steps of the bass, or the lines of the voices. They follow the music and never show what you have hidden.

## Use

1. **Home** offers ready choices. For your own, open **Compose**: draw a combination, pick one, or make your own choices: harmonic language, key and related keys, building blocks (rule of the octave, cadences, bass motions, galant schemata, suspensions, pedal points, imitation, divided bass), style, difficulty, length, metre, number of voices and hand span. If two choices do not go together, the page says so next to the control.
2. **Compose.** The same settings and seed always give the same piece. "Compose with a new seed" gives a new one.
3. **Practice.** Play, step from chord to chord, change the tempo, or loop some bars or one building block. The realisation can be hidden, reduced to the top voice or shown in full. "Uncover" shows the solution for a moment. "Voicing" offers other solutions over the same bass. "Next key" moves the piece through the circle of fifths, and "New variant" stays in that key. If you change the settings later, the page says that the exercise on view is older.
4. **Export.** MusicXML (all voices, bass and top voice, or bass only), MIDI, print, or a link that brings back this exercise in this key.

Keys: Space play, arrows step, Home start, L loop, R uncover, N new variant, K next key, F drill the next figuration, P next picture, S save. On the Compose page Ctrl+Enter composes.

`examples/` holds nine exercises as MusicXML, each with its settings. "Open a settings file" loads such a file.

## How a piece is made

- `src/engine` plans keys and blocks, joins them, and writes the bass and upper voices. It follows rules, not a trained model.
- `src/check` judges the finished notes against 44 rules: parallels, dissonances, leading notes, modulations, cadences, form, ranges and more. It does not use the engine's code.
- `src/generate.js` connects the two. A piece with an error is repaired with other upper voices or thrown away. It is never shown. Of up to three good ones the best is kept: few warnings, and a top line that goes somewhere.
- `src/realise` finds other upper voices for a finished bass.
- `src/figuration` turns finished chords into arpeggios, Alberti basses, dance rhythms and ornaments.
- `src/library` holds the historical pieces, the rules of the octave and the melodies.
- `src/xml` writes MusicXML, and `src/ui` is the page.

The checker also gives warnings. These are rough spots that the style allows but a careful writer would avoid. They are listed below the score.

The rules come from the teaching of Furno and Fenaroli and from modern descriptions of galant schemata. All composed exercises are new music; the only historical pieces are the basses by Fenaroli and Handel and the melodies with their hymn-book settings or the bass and chords of their composers. `SPEC.md` names the sources and marks our own decisions; `EXAMPLES.md` shows every pattern. `SPEC-FORMS.md` describes forms and dances, `SPEC-PRACTICE.md` figurations, pictures and the library.

## Work on the code

Node 22 is needed.

```
npm install
npm run build              # writes dist/partimento-trainer.html
npm test                   # needs the build; the browser test also needs Chromium
npm run batch -- 2000      # random settings, results in runs/batch.csv
npm run batch -- 400 0 4 romantic   # the same in one language, runs/batch-romantic.csv
npm run batch -- presets   # all combinations in all keys, results in runs/presets.csv
node tools/check-combinations.mjs   # composes every version of every combination
node tools/make-initial.mjs         # draws the capital P and the icon
npm run samples            # writes examples/
npm run guide              # takes the pictures for docs/GUIDE.md, needs Chromium
npm run site               # writes site/, the online version
npm run generate -- --seed 7 --out runs/one
node tools/check-musescore.mjs [path of MuseScore]
node tools/screenshots.mjs
```

Each push to `main` builds the page and the guide and puts them online (`.github/workflows/pages.yml`).

The score is drawn by [Verovio](https://www.verovio.org) (LGPL-3.0), which is part of the built page.

The recorded sounds come from [VCSL](https://github.com/sgossner/VCSL) and [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), both CC0. The hymns come from the public-domain part of [Mutopia](https://www.mutopiaproject.org).

Sources of the romantic melodies: the first editions of Chopin encoded by the [Fryderyk Chopin Institute](https://nifc.pl) (CC BY 4.0; phrases selected, ornaments simplified), [OpenScore Lieder](https://github.com/OpenScore/Lieder) (CC0), Mutopia (public domain; Wedding March CC BY-SA 4.0 and Schumann's op. 68 CC BY-SA 2.5) and old prints. `src/library/romantic-melodies.js` names the source with each tune.

## Musical limits

The program is a drill machine, not a composer. Judge its pieces as exercises.

- **It joins ready patterns.** Each block is a fixed bass with known chords. A form decides which phrases return, where they close and in which key, but nothing is developed: a middle part contrasts by key and pattern, not by a worked-out idea.
- **The top line is chosen, not invented.** The program prefers a line with a range, few repeated notes and one high point. Phrases return and answer each other, but there are no motives that grow.
- **Dances are recipes, too.** Metre, tempo, form and rhythm follow common descriptions; the choice of patterns is ours. The program cannot write upbeats, which a real gavotte, bourrée or allemande has. Repeats are not written as repeat signs.
- **Styles are recipes.** They change openings, metre, rhythm, ornaments and favourite blocks. They do not imitate a composer or a period.
- **The languages are vocabularies.** The new ones know fewer patterns than the baroque one. Renaissance pieces use major and minor, not the church modes.
- **Ornaments and figurations are formulas.** They keep the harmony and avoid new parallels. The manners choose figures and places after historical sources, but the weights and many places are our own decisions, and no manner writes like its composer. The running bass of the toccata repeats a few figures.
- **Imitation is one entry.** The bass answers the subject, and its head usually returns once in a related key, but not always. There is no fugue.
- **Short pieces and many wishes conflict.** Related keys last four bars or more from 12 bars on, if there is room. If not, a key becomes shorter or is left out, or a block is dropped. The page names a key wish that failed completely and says when blocks were left out.
- **A few settings have no solution**, 4 of 2000 in our random test. The page then asks for other settings.
- **Romanesca basses** do not always keep an even pattern in the top voice. The checker says so.
- **No errors does not mean beautiful.** The checker knows rules of voice leading and form. It does not hear. Its warnings mark rough spots, and many pieces have some.
- **Nobody has listened to or taught with these pieces yet.** The rules were tested by program, and pages were read as notes. If a teacher and the program disagree, trust the teacher.

## Technical limits

- After "Next key" or another change of key some notes may lie a little outside the usual range of a voice. The page says so. Composing in that key on the Compose page avoids it.
- Most pieces take under half a second. Pieces in a form take one or two seconds, long ones with many wishes up to 25; you can cancel.
- Eight of the ten sounds are recordings with one note for every few keys; two are computed. They were measured (pitch, loudness, length), but nobody has judged them by ear.
- Saved pieces live in one browser on one device. Clearing its data removes them, so save the shelf to a file from time to time.
- Tested in Chromium only, with simulated phone sizes, not on real phones.

## Licence

The code of this project is under the [MIT licence](LICENSE). Parts by others keep their own terms:

- Verovio, which is included in the built page, is under the [LGPL-3.0](https://www.gnu.org/licenses/lgpl-3.0.html). Its source is at [github.com/rism-digital/verovio](https://github.com/rism-digital/verovio).
- The recorded sounds (VCSL, VSCO 2 CE) are CC0.
- 23 Bach chorales are adapted from the [Bach Chorales Figured Bass dataset](https://github.com/juyaolongpaul/Bach_chorale_FB) by Ju, Margot, McKay, Dahn and Fujinaga, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The Air (Mutopia, typeset by Jeff Covey) and "Komm, süßer Tod" (Wikipedia) in `src/library/bach.js` are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- The historical music is in the public domain. The sources of the editions are listed in [SPEC-LIBRARY.md](SPEC-LIBRARY.md).
