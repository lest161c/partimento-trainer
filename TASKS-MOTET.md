# Renaissance motet: tasks

Branch `renaissance-motet`, cut from 8839916, worktree `runs/motet/main`. Coordinator: main session. Reports: `runs/motet/reports/` (not committed).

## Request

The present "Renaissance motet" is not in the style of Palestrina or his contemporaries. Analyse scores by Palestrina, Monteverdi, Schütz and Praetorius, compare them with a variety of pieces of the present system, define the changes, hand them out as work packets.

## First look (genre `motet`, seeds 1 and 2)

- A motet is a chain of cadence and sequence blocks. Bars 13 to 22 repeat bars 1 to 10 note for note.
- No imitation, no text phrases, no staggered entries: all voices begin and stop together.
- The tenor falls silent in every block written for three voices.
- C major with a functional bass; no modes, no cadence plan by mode.

## Findings

Rough classifiers; the first rows are the safest. Reports in `runs/motet/reports/`.

| | Palestrina | Praetorius (12 motets) | Schütz (2 motets) | Ours |
|---|---|---|---|---|
| Bars copied literally | 0.1 to 0.3 % | 0 % | 0 % | 47 % |
| Entries after a rest that are imitated | 37 % | 32 % | 43 % | 1.4 % |
| Voices attack together | 24 to 29 % | 30 % | 38 % | 55 to 68 % |
| Sixth chords | 16 % | 16 % | 10 % | 36 % |
| Cadences on the final | 43 % | several degrees | several degrees | 100 % |

Second measurement, with `node tools/compare-motet.mjs ../corpus` (26 mass movements, 6 of our motets; median):

| | Palestrina | Ours |
|---|---|---|
| Imitative entries per 10 bars | 3.2 | 0.4 |
| Homorhythmic time, % | 29 | 68 |
| Inner cadences where all voices stop, % | 0 | 70 |
| Inner cadences where a voice enters within 2 beats, % | 56 | 0 |
| Length of a rest, beats | 2 | 17 |
| Inner cadences on the final, % | 27 | 100 |
| Dissonances not left or reached by step, per 10 bars | 0.3 | 4.2 |

Already right: rate of root changes, stepwise bass, share of steps. No other part of the system is a shortcut (distance to Palestrina 1.88 for our motet, 1.96 to 2.4 for all others).

Coverage: Palestrina good (masses; one motet), Praetorius good, Monteverdi madrigals good and motets thin, Schütz's motets thin (2 of 29).

## Decisions

- A composer of its own (`src/motet/`), rules of its own (`src/check/motet.js`), chosen by the form `points`. Rules and numbers: SPEC-MOTET.md.
- Halved note values: one written bar is one breve.
- Pavane, chanson and the clausula drills stay as they are.
- Not in this round: five voices, more than 32 bars.

## Work packets

| Packet | Worktree, branch | Own files | State |
|---|---|---|---|
| 0 Contract: types, modes, settings, dispatch, fixture | `main` | shared/motet.js and small changes | done |
| 1 Composer, manner Palestrina: plan, motifs, weaving, closes | `composer`, `motet-composer` | src/motet/, tests/motet/ | merged; 144 of 144 without error, first attempt |
| 2 Checker, tried on real scores | `checker`, `motet-checker` | src/check/motet.js, src/check/motet/, tests/check.motet.test.js | merged; no error on Sicut cervus, 1.7 per 100 bars on 26 masses it was tuned on |
| 3 Choice, score, practice page, guide | `page`, `motet-page` | shared/{forms,genres,combinations,settings}.js, xml, ui, their tests and documents | merged; seen only with a sample piece |
| 4 Manners: early Monteverdi, Schütz | `manners`, `motet-manners` | src/motet/{speech,groups,calls,amen,liberty}.js, rows in manner.js, rules by manner | merged; 288 of 288 without error |
| 5 Praetorius: chorale motet over a tune of its own | `chorale`, `motet-chorale` | src/motet/{tune,chorale}.js, src/check/motet/tune.js | merged; 96 of 96 without error |
| 6 Review by an independent reader | | | done, see below |
| 7 Corrections of the composer after the review | `composer` | src/motet/ | merged; clean pieces 12 to 43 of 48 |
| 8 Missing rules as warnings | `checker` | src/check/motet/finish.js | merged |
| 9 Second review, all four manners | | | done, see below |
| 10 Corrections after it: closes (Palestrina), openings and calls (Schütz), one declaimed point (Monteverdi), accidents and time (Praetorius) | `composer`, `manners`, `chorale` | src/motet/ | running |
| 11 Guide pictures, last full test run | `main` | | open |

## Conditions

- `node tools/fingerprint.mjs` keeps baroque `90fdbaccf05a1636`, romantic `8550d4569e4f980f`, impressionist `660b41ad23cd9418`. Renaissance was `2eacf9c72367934c` and may change only where a packet says so.
- The checker stays independent of the engine. No passage of a real piece goes into the engine; no score is committed.
- `main`, `german` and the other worktrees are not touched. Merging into them is the user's decision.

## Settled at the merge of packet 1

- 6/2 over a held bass is written with both numbers (SPEC 3.4, rule 4), for motets only.
- The ficta warning had a wrong sign in its tritone test: corrected.
- Aeolian may close on 5. Automatic tempo: 54 half notes a minute.
- The test that measured the old, repeating motet asks for form `period` now.
- New Renaissance fingerprint, the other three unchanged.

## First review (15 pieces read against Palestrina, 120 counted)

Verdict: right in kind, not yet in finish. No parallels, no unexplained dissonance, no forbidden leap in 120 pieces. Four of 15 would pass as good student work. Faults, most audible first (Palestrina in brackets):

1. The stop before a chordal passage is a voice left over, not a close.
2. Chordal passages: bass steps 84 % (51), sixth chords 37 % (21), diminished chords.
3. Two rhythms carry 66 % of the motifs; none begins with a whole note (about 30 to 45 %).
4. Tritone sounds on strong beats 6.8 % (1.7).
5. Phrases end on their top note 23 % (11).
6. Lydian without B flat; Palestrina's pieces on F have one flat. Decision: signature stays, B flat becomes common.
7. The bass takes half of the tenor clausulae (24 %), hardly any evaded close.
8. Leaps into the last chord. 9. Single holes: three or four voices on one note.

## Second review (33 pieces read, 160 counted)

- Palestrina: acceptable, close to convincing; the complaint is met except at the closes. Early Monteverdi: acceptable, unproven. Schütz: acceptable from the second point on, openings not yet. Praetorius: convincing, the best of the four.
- No parallels, unexplained dissonance or repeated full bars in 160 pieces.
- Must be corrected: the lowest voice steps 2-1 into the last close in 39 of 40 Palestrina pieces (Palestrina: a step in 25 %, a fourth or fifth in 63 %); 26 of 40 Schütz openings do not stand on the final.

## Open

- Slow tail of `generate` (CPU s, median / p90 / max, 48 pieces each): Palestrina 0.8 / 3.8 / 6.8, Monteverdi 0.7 / 2.2 / 15.7, Schütz 0.8 / 3.1 / 19.0, Praetorius 1.4 / 7.2 / 24.7.
- Palestrina: bass has 46 % of the tenor clausulae (24 in the scores), last voice enters late (bar 5 against 3), hollow sounds in three voices.
- Praetorius: all voices sound 62 % of the time (37), thin in three voices. Schütz: few leaps and raised thirds.
- Composer and checker are not fully independent: the composer's author read parts of the checker.
- Pictures of the guide (`npm run guide`), one of a motet.
- German texts: `runs/motet/reports/german-texts.md`. `german` has uncommitted changes in controls.js, main.js, pieces.js, style.css: expect conflicts.
- Found on the way and corrected: a tip could cover the message "The link was damaged".
