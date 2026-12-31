# Figurations painted into the harmony: tasks

Branch `figuration-inpainting`, worktree `runs/figuration`, cut from `german` (8839916).

## Complaint

1. Ornaments and figurations are not historically informed: they do not show what particular composers or treatises do.
2. Only ONE can be chosen, and it is then applied to every note, as in a figuration prelude. That is wrong for a romantic song or a baroque suite.

Wanted: several patterns at once, painted ("inpainted") into chosen places of the existing harmony. Everything else stays as composed.

## Contract (`src/figuration/`)

- `patterns.js` vocabulary: `FIGURATIONS`, `FIGURATION_BY_ID`, `FIGURATION_GROUPS`. Every pattern has `at: [places]`, its natural places for `manner: 'own'`.
- `manners.js`: `PLACES`; `MANNERS` = `{id, language, label, hint, source, amount, patterns: [{id, weight, at, play?}]}`. A manner is a palette of a composer, school or treatise.
- `choice.js`: choice = `{manner, patterns: [ids], amount: 'cadence'|'few'|'some'|'all', pace, model, turn}`. `cleanChoice(any)` also takes the old `{kind, where}`; `mannerChoice(id, base?)`. Empty `patterns` = plain chords.
- `plan.js`: `planFigures(exercise, choice)` -> `[{from, to, pattern, layer, voices, place, play}]`, sorted, pure and seeded by (seed, manner, patterns, turn).
- `index.js`: `figurate(exercise, choice)` accepts old and new choices. Nothing chosen: returns the same object. Result carries `figuration: {label, patterns: [ids that really appear], spans: [{from, to, pattern, voices, place}]}`.

Musical rules of the planner:
- Two patterns never claim the same voice at the same time. An accompaniment (left hand, dance rhythm) and an ornament of the melody may sound together. A broken chord of the right hand leaves no room for an ornament there.
- Accompaniments are set by phrase or half phrase, never by single chords, and rest or broaden at closes. Ornaments are set note by note at their places.
- Legs of a sequence get the same figure. A phrase that returns (`form.phrases[].like`, `returns`) gets the same figures; with `form.returns: 'varied'` richer ones.
- No pattern swamps the piece: unless `amount` is `all` or a manner says so (a prelude, a nocturne's left hand), unpainted music remains in every layer, and one ornament does not follow itself on neighbouring notes except in a sequence.
- Harmony, bass at chord changes, main notes, suspensions, bar lines: kept as before. No new parallels, augmented steps or crossings.

## Tracks (same worktree, separate files)

| Track | Owns | State |
|---|---|---|
| A Vocabulary and manners, with sources | `patterns.js`, `manners.js`, `docs/FIGURATION-SOURCES.md`, `tests/manners.test.js` | done; approach places handed to B |
| B Planner and painting | `index.js`, `choice.js`, `plan.js`, other new files in `src/figuration/`, `tests/figuration.test.js`, `tests/figuration-plan.test.js` | done |
| C Choice in the interface, genres, saved pieces and links | `src/ui/**`, `src/shared/genres.js`, `src/shared/combinations.js`, tests that use the old `kind` | done |
| D Closes: rhythm, melody and accompaniment around every cadence, by manner | `closes.js`, `close-data.js`, `tests/closes.test.js` | done; round 3 after review 2: crash, last step, dominant of the waltz |
| E Romantic piano textures (waltz and mazurka left hand, nocturne register, silent inner voices), `piano.js` from branch `romantic`, plain returns with few changes (`sung-return.js`) | `accompany.js`, `piano.js`, `sung-return.js`, `tests/textures-romantic.test.js` | done |
| F Suites: running voices in the allemande, second beat of the sarabande, motifs | `suite.js`, `tests/textures-suite.test.js` | done |
| Independent review 1, musical and technical (blind) | | done: 24 of 24 styles recognised; faults given to D, E, F |
| Independent review 2 (real or machine) | | done: 4 of 16 closes taken for real; crash, missing dominant root and last melody step given to D and E |
| Left to the composing engine (branches `romantic*`): waltz always ends I-IV-V, few openings, no upbeats, narrow romantic tunes | | not on this branch |
| SPEC-PRACTICE.md, README, GUIDE, build, all tests | coordinator | done: 328 pass, 0 fail; 2520 pieces without an exception |
| Listening | the user | open |

## Closes (complaint after the first version)

"Chopin cadences sound like baroque ones in terms of rhythm." Measured on labelled full cadences (DCML corpora, used for measuring only), `tools/research`:

| | Chopin mazurkas | Grieg | Schumann op. 15 | Bach suites | Corelli | Ours: nocturne / song / minuet / sarabande |
|---|---|---|---|---|---|---|
| Cadences | 196 | 188 | 30 | 299 | 698 | 18 / 24 / 12 / 12 |
| Last three chords equal, % | 28 | 37 | 33 | 40 | 50 | 100 / 100 / 100 / 50 |
| Leap of a fourth or more in the last bar, % | 54 | 46 | 28 | 69 | 29 | 0 / 0 / 0 / 25 |
| Step into the last note, % | 42 | 58 | 80 | 46 | 95 | 100 / 83 / 100 / 100 |
| Last note anticipated, % | 4 | 19 | 0 | 36 | 2 | 0 / 0 / 0 / 0 |
| Left-hand attacks in the bar after | 2.7 | 3.0 | 3.5 | 6.2 | 3.4 | 18 / 10 / 1.3 / 1 |

The numbers are a compass, not a target. A close may move the chords in time (order, bass and figures stay) in composed exercises, never in library pieces.

## Merging later

- `runs/romantic/texture` has unfinished work on the same module: 11 romantic piano textures and `piano.js`. Its rows belong in `patterns.js`; its renderer returns whole voices and can be painted by span like the others.
- The checkout of `german` has uncommitted work in `src/ui` (translations). New texts need entries in `src/ui/lang/de.js`; that file is not on this branch.
