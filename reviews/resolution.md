# What became of the reviews

Tests: `tests/engine/musician.test.js`, `tests/check.rules.test.js`, `tests/ui/everyday.test.js` and others named below. "Before" and "now" are counts of the reviewer's own script (`ear.mjs`) on the same 400 random settings, unless another base is given.

## Review by a partimento teacher

| No. | State | What was done, what is left |
|---|---|---|
| 1 Keys only touched | Partly fixed | Fewer related keys; each lasts at least 4 bars and holds a drill besides the cadence; home lasts 4 bars first. Difficulty no longer raises the number to the maximum at level 4. Script count 52 % before, 13.5 % now; the rest includes short passages through home. If the wishes do not fit, the limits are lowered step by step, so short keys still occur. The checker warns (`key_span`, 146 of 2000). |
| 2 Figures naming another chord | Fixed | Figures describe the whole pattern chord in any number of voices; short figures over a held bass only where they are clear. 24.8 % before, 0 now. The checker also reads the figure as a player would. |
| 3 Styles too much alike | Mostly fixed | Own openings, running bass in the toccata from level 2, dotted figure in 313 of 360 siciliana bars (before 112), return of the subject. Pairs with the same first six harmonies: 225 of 450 before, 89 now. Left: a chosen octave opens in every style, because the drill comes first; the subject does not return in every piece. |
| 4 Drills incomplete | Mostly fixed | First octave whole, halves named as halves, chosen cadence closes, coda after the last cadence, 5 of the 6/5 always sounds. Octave never whole: 5.6 % before, 0.8 % now. No coda: 5.3 % before, 0.8 % now. Closing not chosen: 11 % before, 1.8 % now. Left: 14 % of pieces still drill for less than half their time (before 18 %), mostly single short blocks in long pieces. |
| 5 Suspensions in 3/4 | Fixed | Dissonance on beat 1 for two beats, resolution on beat 3; exemption cancelled; the wrong order is now an error. Both counts 0 now. |
| 6 Ornaments at cadences and leading notes | Fixed | New figure table with the asked limits, also for other upper voices. Final close by leap 4.8 % before, 0 now; broken semitone step 17.5 % before, 0.3 % now. New error rule `ornament`. |
| 7 Top line without direction | Partly fixed | The search aims at an arch, more versions are compared, and their shape is scored. Small range 2 % before, 0.3 % now. The checker reports a range below a sixth. Left: it chooses among correct lines and has no melodic idea of its own. |
| 8 Sequences without a model | Mostly fixed | Regular line for falling fifths, lines binding for all sequences. 8 % before, 1.3 % now. Left: the Romanesca bass sometimes gives way when its neighbours leave no other voicing; the checker warns. |
| 9 Blocks at the wrong place | Mostly fixed | No evaded, deceptive or chromatic openings (9 % before, 0 now); the Prinner follows the opening (2.3 % before, 0.8 % now); Ponte and dominant pedal belong to the last return. All of these give way only if nothing else fits. |
| 10 Rhythm stops and starts | Partly fixed | Empty bars are filled in the three moving styles, broad forms are rarer there, one figure per key area. 9.5 % before, 6.8 % now over all styles; strict and chorale stand still on purpose. Left: no real motive. |
| 11 Small voice-leading points | Mostly fixed | Cross relations priced and reported for all pairs (4.8 % before, 1 % now); sixteenths never below F2; the tritone in a bass sequence falls where range allows; the third is doubled in 5/3 on 7. Left: doubled leading notes inside sequences remain possible, as a warning. |

"Top does not end on 1": the first related key is now preferably confirmed with its own 1 on top, as the reviewer suggested; elsewhere it stays a hand position.

## Review by a keyboard student

| No. | State | What was done, what is left |
|---|---|---|
| 1 Phone sideways | Fixed | Own layout; the score has about 210 of 390 px. Tested. |
| 2 Space after a click | Fixed | Space plays after any mouse click; with Tab the focused control takes it. Tested with real clicks. |
| 3 Link to another exercise | Fixed | Link and reload use the settings of the shown exercise; the page says when the settings have changed. Tested. |
| 4 No complete octave | Fixed | See 4 above. 25 seeds tested. |
| 5 Upright phone too wide | Fixed | The form line scrolls in itself; loop frame and export menu tested at 360 and 390 px. |
| 6 New variant forgets the key | Fixed | Tested. |
| 7 Ledger lines of covered bars | Fixed | Tested. |
| 8 Lost modulation not told | Fixed | Said in the head line and in a message, also if fewer keys come than asked. |
| 9 Score and realisation not together | Fixed | Controls stay at the lower edge; "Transpose to" and "Upper voices" are shown. Tested. |
| 10 Settings page at 360 px | Fixed | Tested. |
| 11 Export not explained | Fixed | Three MusicXML choices with their own file names. Tested. |
| 12 Presets against style text | Fixed | Presets take the voices of their style. Tested. |
| 13 Four voices hard to read | Partly fixed | Alto and tenor share a stem in bars where both have the same rhythm. In other bars and in the saved file they stay apart, so that the voices can be told and read back. |
| 14 Link pasted into the open page | Fixed | Tested. |
| 15 Upper voices lost | Mostly fixed | Kept in links and on reload. A new variant has other upper voices, so it starts with its own. |
| 16 Contrast | Fixed | Upcoming parts use the grey of other secondary text instead of transparency. Not measured again. |
| 17 Cut letters | Fixed | Seen in screenshots. |
| 18 Names shrink | Mostly fixed | Short names in narrow places, full name on hover and in the "Now" panel. One-bar cadences may still be cut. |
| 19 Count-in lost | Fixed | It starts again. Tempo change tested; clicking a bar uses the same code. |
| 20 Wrong numbers | Fixed | The message names the range; an empty seed is reported. Tested. |
| 21 Long list | Fixed | Four names and a number. Tested. |
| 22 Preset changes the mode | Fixed | Said, and undone by the next preset. Tested. |
| 23 No progress | Partly fixed | "Composing" with a cancel button after 0.3 s, on both pages. No percentage: the search does not know its length. Cancelling is tested. |
| 24 Shortcut to Compose | Fixed | Ctrl+Enter. Tested. |
| 25 K while loading | Fixed | Keys wait for an exercise. Tested. |
| 26 Damaged link | Fixed | Tested. |
| 27 Message covers buttons | Fixed | It stands lower on the practice page. |
| 28 Rests in MuseScore | Fixed | Resting inner voices are written as hidden rests. The page of a sample was viewed. |
| 29 E flat minor | Fixed | The circle uses the spelling of the related key. Tested. |
| 30 "Hint", presets | Fixed | Now called "Top voice" and explained; the preset list says that there are eight. |
