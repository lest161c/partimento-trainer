# Romantic style: tasks

Branch `romantic`, cut from a snapshot of the unfinished `combinations` work. One worktree per track below `runs/romantic/`.

## Findings

44 pieces (11 genres, 4 seeds each) against eight pieces from Mutopia: Chopin op. 9/1, 9/2, 6/1; Mendelssohn op. 19/6, 30/6; Schumann op. 15/1, 15/7, Widmung. `node tools/compare-romantic.mjs 4`. Real values are the spread over upper (melody) and lower (bass) staves; the upper staff of op. 15/1 holds the accompaniment too and is left out of the melodic spread.

| Melody | Ours before | Real |
|---|---|---|
| Range in semitones | 12.7 | 19 to 38 (one written-out mazurka 55) |
| Repeated notes, % | 16.5 | 2 to 12 (song: 34) |
| Semitone steps, % | 37.5 | 10 to 31 |
| Thirds to fifths, % | 13.6 | 21 to 48 |
| Sixths and wider, % | **0.0** | 5 to 14 (song: 2) |
| Notes per bar | 2.8 | 2.4 to 11.5 |
| Different note lengths | 4.7 | 7 to 18 |
| Left-hand attacks per bar | 5.7, mazurka, waltz and march under 2 | 3.4 to 11.8 |

What the numbers mean:

1. **Openings.** 40 of 44 pieces begin with the same block `rom_ctdim`, so with the same tune 5 #4 5. It is also the most frequent block inside the pieces (161 times).
2. **Cadences.** All stop in the same way. Missing: supertonic half-diminished seventh, appoggiaturas over the dominant, the 3 of the thirteenth approached by leap, diminished seventh of the dominant before the six-four, evaded and deceptive closes that delay the end, plagal afterthoughts over a tonic pedal.
3. **Melody.** Block notes with neighbour notes. No leap with a stepwise fall after it, no upbeat, no dotted or long-short rhythm that returns, no high point (it falls anywhere).
4. **Accompaniment.** Three chord notes within a tenth. No wide arpeggio over two octaves, no inner arpeggio between melody and bass (Mendelssohn), no repeated chords (Chopin op. 28/4), no real waltz bass.
5. **Changes of key.** The ways exist, but the new key is entered in one link and left again. No dominant pedal before a return, no enharmonic surprise that is dwelt on, no sequence by thirds.
6. **Drama.** No dynamics, no growth, no coda. The score holds no expression marks at all.
7. **Library.** 16 hymns, no romantic melody.

## Tracks

| Track | Worktree | State |
|---|---|---|
| A Harmony, cadences, openings | `harmony` | merged: 17 new blocks, 6 kinds of opening, new genre recipes and combinations |
| B Accompaniment, arpeggios | `texture` | merged: 11 textures; genre defaults and pedal still to come |
| C Melody | `melody` | merged: motif per phrase, leaps, appoggiaturas, breath; high point still too early |
| D Changes of key, form, expression | `drama` | merged: 4 new ways home or away, dominant pedal, coda, dynamics that are played, pedal |
| E Melodies by Mendelssohn, Chopin, Schumann | `library` | merged: 21 tunes from fetched scores; credits in SPEC-LIBRARY.md section 4 |
| Review: code, and music | `review` | in work |
| Speed of the melody search, later high point | `melody` | in work |
| Merge, genre recipes, documents, build, all tests | `main` | in work |

## Round 2, from the musical review

Verdict (1 to 5): harmony 3.5, cadences 2.5, melody 2.5, accompaniment 3, modulation 3, form and drama 2.5, library 4. "The chord vocabulary is now romantic. What still sounds mechanical is time."

| Fault | Track | State |
|---|---|---|
| 1 Chords change every beat in waltz and mazurka | A, B | done: waltz 2.0 chords a bar, now 1.0; mazurka 2.0, now 1.3 |
| 2 The climax is an isolated leap | C | in work |
| 3 ff and accents fall on short notes | D | done: of 66 high points 23 were shorter than a beat and 20 off the beat, now none |
| 4 Final cadences squeezed into one bar | A | done: 85 of 88, now 13 (8 of them berceuses over a four-bar ground) |
| 5 Berceuse variations do not grow | C | in work |
| 6 Middle part without contrast | B | done: textures change with the form in nine genres |
| 7 Minor pieces avoid the relative major | D | done: 33 minor pieces go to III 20 times (before 11), to flat II never (14) |
| 8 Too little ornament and chromaticism | C | in work |
| 9 Close thirds in the depth | B | done: intermezzo 75 of 185 chords, now 0 |
| 10 One formula for every return home | D | done: five shapes of the pedal, two thirds go home without one |
| Four spots in the library | lead | done: three fixed with tests, label shortened; the fourth (Träumerei bar 3) was no fault, the source has C in the bass |

### From the code review

| Finding | Track | State |
|---|---|---|
| Transposing takes the wrong octave for high melodies; no mordent above MIDI 83 | lead | done, with test |
| Stricter `risingfour` rule changed baroque pieces (own mistake of the lead, commit fbc2beb) | lead | corrected; fingerprints of the other languages as before |
| Barcarolle lists more blocks than it holds | lead | done |
| Ties and pedal where the texture changes, ties in "Two model bars" | B | done, with tests |
| Codas rarer than documented, "poco rit." twice, high point computed twice | D | done; the shared high point needs the marks of C |
| Pieces without another voicing, debug hook, mapping written twice | C | in work |
| Chord tables written twice (`harmonise.js`, `romantic-harmony.js`) | - | left: hymns and romantic tunes price chords differently on purpose |

## Conditions

- Baroque, Renaissance and impressionist pieces stay note for note the same: `node tools/fingerprint.mjs` gives baroque `90fdbaccf05a1636`, renaissance `2eacf9c72367934c`, impressionist `660b41ad23cd9418`.
- The checker stays independent of the engine. A rule may only be relaxed for `romantic`, and SPEC-LANGUAGES.md says where and why.
- Composed exercises are newly made; no passage of a real piece goes into the engine.

## Known before we began

- `tests/engine/engine.test.js`, "combinations work in all keys of their modes": `three_cadences G major` fails in the snapshot. Baroque, not touched here.
