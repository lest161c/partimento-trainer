# Partimento trainer

You choose what you want to practise: a key, the building blocks, a style, a length. The program composes a new, short partimento that drills exactly these things. It shows the piece as a moving score, plays it, and saves it as MusicXML.

A partimento is a bass line with figures. The player adds the upper voices at the keyboard.

## Start

Open `dist/partimento-trainer.html` in a browser. It is one file and needs no internet connection and no installation. If the file is missing, build it (see below).

## Use

1. **Settings.** Pick a preset or make your own choices: key and related keys, building blocks (rule of the octave, cadences, bass motions, galant schemata, suspensions, pedal points, imitation, divided bass), style, difficulty, length, metre, number of voices and hand span. If two choices do not go together, the page says so next to the control.
2. **Compose.** The same settings and seed always give the same piece. "Compose with a new seed" gives a new one.
3. **Practice.** Play, step from chord to chord, change the tempo, or loop some bars or one building block. The realisation can be hidden, reduced to the top voice or shown in full. "Uncover" shows the solution for a moment. "Upper voices" offers other solutions over the same bass. "Next key" moves the piece through the circle of fifths, and "New variant" stays in that key. If you change the settings later, the page says that the exercise on view is older.
4. **Export.** MusicXML (all voices, bass and top voice, or bass only), MIDI, print, or a link that brings back this exercise in this key.

Keys: Space play, arrows step, Home start, L loop, R uncover, N new variant, K next key. On the settings page Ctrl+Enter composes.

`examples/` holds six exercises as MusicXML, each with its settings. "Open a settings file" loads such a file.

## How a piece is made

- `src/engine` plans keys and blocks, joins them, and writes the bass and upper voices. It follows rules, not a trained model.
- `src/check` judges the finished notes against 40 rules: parallels, dissonances, leading notes, modulations, cadences, ranges and more. It does not use the engine's code.
- `src/generate.js` connects the two. A piece with an error is repaired with other upper voices or thrown away. It is never shown. Of up to three good ones the best is kept: few warnings, and a top line that goes somewhere.
- `src/realise` finds other upper voices for a finished bass.
- `src/xml` writes MusicXML, and `src/ui` is the page.

The checker also gives warnings. These are rough spots that the style allows but a careful writer would avoid. They are listed below the score.

The rules come from the teaching of Furno and Fenaroli and from modern descriptions of galant schemata. All music is new. `SPEC.md` names the sources and marks our own decisions; `EXAMPLES.md` shows every pattern.

## Work on the code

Node 22 is needed.

```
npm install
npm run build              # writes dist/partimento-trainer.html
npm test                   # needs the build; the browser test also needs Chromium
npm run batch -- 2000      # random settings, results in runs/batch.csv
npm run batch -- presets   # all presets in all keys, results in runs/presets.csv
npm run samples            # writes examples/
npm run generate -- --seed 7 --out runs/one
node tools/check-musescore.mjs [path of MuseScore]
node tools/screenshots.mjs
```

## Musical limits

The program is a drill machine, not a composer. Judge its pieces as exercises.

- **It joins ready patterns.** Each block is a fixed bass with known chords. The joins, keys and cadences follow rules, but there is no larger idea. Long pieces (24 and 32 bars) show this most.
- **The top line is chosen, not invented.** The program prefers a line with a range, few repeated notes and one high point. It has no motives and no phrases that answer each other.
- **Styles are recipes.** They change openings, metre, rhythm, ornaments and favourite blocks. They do not imitate a composer or a period.
- **Ornaments are formulas.** The running bass of the toccata repeats a few figures.
- **Imitation is one entry.** The bass answers the subject, and its head usually returns once in a related key, but not always. There is no fugue.
- **Short pieces and many wishes conflict.** Related keys last four bars or more from 12 bars on, if there is room. If not, a key becomes shorter or is left out, or a block is dropped. The page names a key wish that failed completely and says when blocks were left out.
- **A few settings have no solution**, 4 of 2000 in our random test. The page then asks for other settings.
- **Romanesca basses** do not always keep an even pattern in the top voice. The checker says so.
- **No errors does not mean beautiful.** The checker knows rules of voice leading and form. It does not hear. Its warnings mark rough spots, and many pieces have some.
- **Nobody has listened to or taught with these pieces yet.** The rules were tested by program, and pages were read as notes. If a teacher and the program disagree, trust the teacher.

## Technical limits

- After "Next key" or "Transpose to" some notes may lie a little outside the usual range of a voice. The page says so. Composing in that key on the settings page avoids it.
- Most pieces take under half a second. Long pieces with many wishes can take 15 seconds; you can cancel.
- The two sounds (plucked, organ) are simple synthetic tones.
- Tested in Chromium only, with simulated phone sizes, not on real phones.
