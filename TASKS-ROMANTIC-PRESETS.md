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
| B Presets, tune, closes | `romantic-presets`, `presets` | `src/figuration/scenes.js`, `closes*.js`, `sung-return.js`, `manners.js`, `plan.js`, `src/shared/{combinations,genres,settings,cantilena}.js`, `src/engine`, their tests | |
| C German | `romantic-german`, `german` | `src/ui/lang/de.js`, `tests/language.test.js` | merged: 144 phrases, 4 tests; texts changed later need theirs |
| D Measures | `romantic-measures`, `measures` | `tools/research/texture.mjs`, `tests/romantic-presets.test.js` | merged: tool and 14 tests, 13 fail on the old presets as they should |
| Merge, guide, pictures, whole suite, browser, independent review | `romantic`, `main` | the rest | |

## Conditions

Baroque, Renaissance and impressionist pieces stay note for note: `node tools/fingerprint.mjs` gives `7432d81e9f1b3e4e`, `9ea00d9b9c7976c3`, `660b41ad23cd9418`. Every new visible text has its German in the same commit (CLAUDE.md). No passage of a real piece goes into the program.
