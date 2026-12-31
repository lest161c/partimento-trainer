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
| B Accompaniment, arpeggios | `texture` | merged: 12 textures, nine genres change them with the form |
| C Melody | `melody` | merged: motif, leaps, appoggiaturas, prepared high point, ornamented returns |
| D Changes of key, form, expression | `drama` | merged: 4 new ways home or away, dominant pedal, coda, dynamics that are played, pedal |
| E Melodies by Mendelssohn, Chopin, Schumann | `library` | merged: 21 tunes from fetched scores; credits in SPEC-LIBRARY.md section 4 |
| Review: code, and music | `review` | done twice (music); second verdict below |
| Speed of the melody search | `melody` | not met: 2 to 3 times the engine before the project per bar (goal was 1.3); a piece takes about 1 to 3 s of processor time |
| Merge, genre recipes, documents, build, all tests | `main` | done |

## Round 2, from the musical review

Verdict (1 to 5): harmony 3.5, cadences 2.5, melody 2.5, accompaniment 3, modulation 3, form and drama 2.5, library 4. "The chord vocabulary is now romantic. What still sounds mechanical is time."

| Fault | Track | State |
|---|---|---|
| 1 Chords change every beat in waltz and mazurka | A, B | done: waltz 2.0 chords a bar, now 1.0; mazurka 2.0, now 1.3 |
| 2 The climax is an isolated leap | C | done: reached by a fifth or more 69 of 88, now 0 of 33; one highest note, on average at 0.67 of the piece |
| 3 ff and accents fall on short notes | D | done: of 66 high points 23 were shorter than a beat and 20 off the beat, now none |
| 4 Final cadences squeezed into one bar | A | done: 85 of 88, now 13 (8 of them berceuses over a four-bar ground) |
| 5 Berceuse variations do not grow | C | done: about 3.4, 6, 9, then 4 notes a bar |
| 6 Middle part without contrast | B | done: textures change with the form in nine genres |
| 7 Minor pieces avoid the relative major | D | done: 33 minor pieces go to III 20 times (before 11), to flat II never (14) |
| 8 Too little ornament and chromaticism | C | done: chromatic share of the foreign notes 1 %, now 10 % |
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
| Codas rarer than documented, "poco rit." twice, high point computed twice | D | done |
| Pieces without another voicing, debug hook, mapping written twice | C | done: none of 56 pieces is without |
| Chord tables written twice (`harmonise.js`, `romantic-harmony.js`) | - | left: hymns and romantic tunes price chords differently on purpose |

## Round 3, from the second musical review

Scores, first review to second: harmony 3.5 to 4, cadences 2.5 to 3, melody 2.5 to 3, accompaniment 3 to 4, modulation 3 to 4, form and drama 2.5 to 3.5, library 4 to 4. Of the ten faults seven are fixed, three better.

| Remaining | Track | State |
|---|---|---|
| Long notes in the nocturne and the slow song | C | done: bars with a held note on a strong beat, nocturne 58 to 83 %, song 51 to 71 %, romance 51 to 72 % |
| A broader dominant in the last close | A | partly: a full bar in waltz, mazurka and impromptu; dropped in 4/4 pieces, where it cut into the returning tune |
| Berceuse: one figure per variation, high point in the third | C | done |
| Waltz and mazurka tunes with a second rhythm; mazurka coda | C, A | done: equal bars in the second A 88 to 50 % and 75 to 54 %; codas in 25 of 40 mazurkas. Not reached: a wider waltz melody (still about 16 semitones) |
| "The long dominant" found no piece in one draw of ten (own regression, found by a rare timeout of the home page test) | lead | done, with test; 2968 draws from all 25 romantic combinations, none failed |
| March: leading note doubled in the octave bass | B | done in all textures: march 13 of 18 cases, now 0 |
| Op. 28/7, F natural under F sharp | lead | done; its F sharp seventh is in the third suggestion and in Chopin's own, not in the fourth |

## Result

22 pieces (11 genres, 2 seeds) by the same tool:

| | Before | Round 1 | Now | Real |
|---|---|---|---|---|
| Range in semitones | 12.7 | 19.0 | 16.9 | 19 to 38 |
| Repeated notes, % | 16.5 | 6.2 | 7.3 | 2 to 12 |
| Semitone steps, % | 37.5 | 27.2 | 32.7 | 10 to 31 |
| Thirds to fifths, % | 13.6 | 22.2 | 20.0 | 21 to 48 |
| Sixths and wider, % | 0.0 | 4.2 | 4.3 | 5 to 14 |
| Notes per bar | 2.8 | 4.2 | 4.5 | 2.4 to 11.5 |
| Different note lengths | 4.7 | 6.8 | 7.7 | 7 to 18 |
| Left-hand attacks per bar | 5.7 | 6.9 | 7.6 | 3.4 to 11.8 |

The second round gave up some range and leaps for a climax that is prepared. Full test run at the end: 299 pass, 1 fail (known, see below).

Before this goes into `main`: `main` has a German interface since; the new texts here (blocks, combinations, textures, tunes, messages) need their German in `src/ui/lang/de.js`.

## Conditions

- Baroque, Renaissance and impressionist pieces stay note for note the same: `node tools/fingerprint.mjs` gives baroque `90fdbaccf05a1636`, renaissance `2eacf9c72367934c`, impressionist `660b41ad23cd9418`.
- The checker stays independent of the engine. A rule may only be relaxed for `romantic`, and SPEC-LANGUAGES.md says where and why.
- Composed exercises are newly made; no passage of a real piece goes into the engine.

## Known before we began

- `tests/engine/engine.test.js`, "combinations work in all keys of their modes": `three_cadences G major` fails in the snapshot. Baroque, not touched here.
