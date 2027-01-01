# Romantic combinations that sound like piano music: tasks

Branch `romantic`, worktrees below `runs/romantic/`. Complaint of the user: the 17 romantic presets are unconvincing, many are only block chords; compare them with real pieces and adjust them.

## Findings

Comparison with 344 real scores (65 lyric pieces, 14 waltzes, 56 mazurkas): `runs/romantic/study/report.md` (local, not in git; the scores in `corpus/` are partly CC BY-NC-SA: measured only, nothing is copied).

1. 11 of 17 combinations (19 of 25 with the new ones) get no figuration: `figurationOf` looks only at the genre.
2. Close position without depth; 3. one mould (4/4 at 69, tonic and then `rom_ctdim`); 4. no change with the form, and the same pair of textures for every seed; 5. no upbeat at the start; 6. figures too uniform; 7. busy bar before the end and a thin last chord.

## Contract

- **`settings.idea`**: id of the combination a piece was drawn from (like `settings.genre`; kept by `normaliseSettings`, `completeSettings`, links and saved pieces; dropped if the language is another one). Absent = no combination. Only romantic combinations read it for now, so the other languages stay note for note.
- **`src/figuration/scenes.js`** (data, packet B): `PLAYS[key]` with key = idea, else genre, else `default`. A list of variants `{ id, metres, modes?, bpm: [from, to], bars?, form?, first, others: [..], last?, tune?, weight? }`. `first`, `others`, `last` are ids of figurations of the group `romantic`. `playOf(settings)` draws one by the seed among those that fit metre, mode and tempo; pure and stable. "New variant" (another seed) may bring another one.
- `combinationSettings` draws a variant first and takes metre, tempo and length from it; the figuration choice of every romantic combination is `patterns: ['scenes']` with a fitting manner. `scenes` in `piano.js` (packet A) asks `playOf(ex.settings)`.
- **New textures** (packet A), ids of `patterns.js`, group `romantic`. Patterns in the report, section 4:
  `split_chord` T2, `stride` T3, `creeping_chords` T5 with the bass inside the chord, `repeated_note` T6, `tune_below` T7, `double_grips` T8, `after_held` T9 held, `rising_run` T10, `full_chords` T11 (octave basses, doubled tune: the only chordal one), `free_voices` T12. Rule T14 (breath) and the quiet, low, wide ending hold for all.
- The checker judges the exercise before the figuration. The harmony, its order and the bass degrees never change.
- Who owns the tune: in a composed romantic piece the cantilena (`src/shared/cantilena.js`) makes it. A manner may ornament it and shape closes, but not write the same thing twice (dotted beats of the mazurka, varied returns, last dominants).

## Packets

| Packet | Branch, worktree | Owns | State |
|---|---|---|---|
| A Textures | `romantic-textures2`, `textures2` | `src/figuration/piano*.js`, `patterns.js`, `accompany.js`, `tests/textures-romantic.test.js` | merged: ten textures; heard only when B fills PLAYS |
| B Presets, tune, closes | `romantic-presets`, `presets` | `src/figuration/scenes.js`, `closes*.js`, `sung-return.js`, `manners.js`, `plan.js`, `src/shared/{combinations,genres,settings,cantilena}.js`, `src/engine`, their tests | merged: 25 presets with 3 or 4 ways each |
| C German | `romantic-german`, `german` | `src/ui/lang/de.js`, `tests/language.test.js` | merged: 144 phrases, 4 tests; texts changed later need theirs |
| D Measures | `romantic-measures`, `measures` | `tools/research/texture.mjs`, `tests/romantic-presets.test.js` | merged: tool and 14 tests, 13 fail on the old presets as they should |
| Merge, guide, pictures, whole suite, browser, independent review | `romantic`, `main` | the rest | |

## Conditions

Baroque, Renaissance and impressionist pieces stay note for note: `node tools/fingerprint.mjs` gives `7432d81e9f1b3e4e`, `9ea00d9b9c7976c3`, `660b41ad23cd9418`. Every new visible text has its German in the same commit (CLAUDE.md). No passage of a real piece goes into the program.

## Second round, after an independent reading of 75 whole pieces (seeds 101 to 103; 300 scanned)

Marks 2 to 4 of 5. Block chords are largely gone. To mend, by harm:

| | Fault | Packet |
|---|---|---|
| 1 | Notes outside the chord held for a bar and more after the closes are written (about 45 in 300 pieces; enharmonic 103 b2, far_keys 112 b2, sighs 112 b22, waltz 102 b26) | E |
| 2 | Accompaniment stuck on one note (far_keys 101 b6, b18; song 102 b6; chromatic 102 b15) | E |
| 3 | Thirteenth as a low cluster (cadences 101 b7, song 101 b13, epilogue 101 b15) | E voicing, F block |
| 4 | The named thing missing or too short: creeping, descent, coda and epilogue in 16 bars, long_wait with pedals everywhere, enharmonic pivot of one beat | F |
| 5 | Middle parts of eight bars in one chordal rhythm (fantasia, sixths, far_keys, chromatic 101) | E |
| 6 | Tunes low, without one goal, first half copied note for note, awkward leaps (put_off 101, old_new 101 b23, first 102, descent 102) | F |
| 7 | Left hand beyond a tenth without a sign (sighs 103 b15, minor_colour 102 b15, coda 102 b21) | E |
| 8 | Parallel octaves of the outer voices (chromatic 104 b4, song 103 b4, funeral 103 b6) | E or F, wherever they arise |
| 9 | No phrase slurs; C flat major instead of B major (far_keys 101 b8) | F |

E: `romantic-textures2` (src/figuration). F: `romantic-presets` (src/shared, src/engine, src/xml, src/check).

## Third and last round, after the second reading (seeds 201 to 203; 250 compared by script)

Marks 3 to 4 of 5; block chords no longer the rule (12 % of bars). Two packets:

- **G** `romantic-presets` (src/shared, src/engine): tunes: highest point too early (55 of 250 pieces), a note held for about two bars before the end (14), wobble of two notes (26), leaps of a fifth and more there and back (67); rom_first circles three notes; rom_old_new in even quarters or zigzag: a motif of two bars with a dotted or tied note; parallels in the funeral march (201 b1, b5, b17); sudden lifts at new phrase ends (put_off 202 b9, descent 202 b22).
- **H** `romantic-textures2` (src/figuration, src/xml, src/ui): chordal pieces outside chorale and march (first 9, old_new 2); creeping: broken chord in which the creeping voice moves; octaves of the return not above about A6; slurs through the labels of blocks (song 202 b1, sighs 201 b21, waltz 203 b29); D flat major inside A major (fantasia 203 b16); notes left over after the closes (nocturne 204 b4, old_new 208 b4); repeated chord cadences 112 b12; cadences chords `onTune`.

Result: G and H merged. 250 pieces (seeds 201 to 210) as played: highest note in the first quarter 55 -> 6, struck more than once 111 -> 13, notes of two bars 15 -> 0, leaps there and back 93 -> 37, sudden lifts 77 -> 35. Known and left: funeral march 201 b1, parallels D-E between the tune and the lowest note of the left-hand chord, whose lowest note is not the composed bass; about a quarter of the tunes of rom_first stay within an octave.
