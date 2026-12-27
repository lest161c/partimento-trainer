# Review by a partimento teacher

**Verdict.** The grammar is good; the composing is not yet. I found no wrong final cadence, no unprepared suspension and no parallel in what I read. A student could use these pages for block recognition. But most pieces are a chain of correct two-bar cells: keys are touched and left, half of the style choices do not change the opening, the top line often stands still, and some figures name a chord that does not sound.

## What was examined

- 32 exercises, seed 101: 26 different ones (01 to 26) and one task in all six styles (S-strict ... S-chorale). All read bar by bar as note names; 16 also as MuseScore images (01 02 04 05 06 07 08 09 10 11 13 14 15 18 21 22). Nothing was listened to.
- Own rule check `runs/review/ear.mjs`: these 32, and 400 random settings. Percentages below come from the 400 unless another base is given. It flags candidates; I say where it is too strict.
- Repeat: `node runs/review/gen.mjs`, then `node runs/review/ear.mjs 400` and `node runs/review/styles.mjs`. Note names: `runs/review/dump.txt`. `runs/` is ignored by git.

| No. | Task | Judgement |
|---|---|---|
| 01 | C, 4/4, 16, strict 2, octave and cadence | Correct; "Descending octave" never whole; top line G for six bars |
| 02 | d, 4/4, 16, strict 1, octave and cadences | Good drill; cross relation b13 |
| 03 | E flat, 3/4, 12, strict 2, three cadences | Correct and dull: top line only E flat, F, G |
| 04 | G, 4/4, 24, strict 3, four motions | First half good; b13-19 three keys in six bars |
| 05 | c, 4/4, 24, strict 3, four motions, 3 v. | As 04; 6/5 motion misstated b10 |
| 06 | F, 4/4, 16, chorale 2, suspensions | Good: every suspension prepared, on the right beat |
| 07 | b, 3/4, 16, chorale 4, chains, 9-8, double cadence | Suspensions on wrong beats; nothing drilled after b8 |
| 08 | B flat, 4/4, 24, galant 3, five schemata | Schemata right, order wrong, Monte stands still, weak close |
| 09 | a, 2/2, 16, galant 3, Do-Re-Mi, Prinner, Indugio | **Best of the galant ones.** Convincing line b1-8 and close |
| 10 | D, 3/4, 16, galant 3, Meyer, Fonte, Ponte, Cudworth | Fine opening; both cadences spoiled by ornament |
| 11 | g, 12/8, 12, siciliana 3 | Beautiful 7-6 chain b3-7; little siciliana rhythm |
| 12 | e, 6/8, 24, siciliana 3 | Correct; one chord a bar, slow to move |
| 13 | A flat, 4/4, 16, toccata 3, pedals, Quiescenza | Not a toccata; pedal figures wrong; no coda |
| 14 | f, 12/8, 16, toccata 5 | Real motion in the bass; b8 and b11 only turn on the spot |
| 15 | C, 4/4, 16, learned 4 | Good entry and chain b1-5; sequence b6-7 has no model |
| 16 | f sharp, 3/4, 16, learned 4 | Home key left in b3; deceptive then real cadence b10-13 is good |
| 17 | E, 4/4, 12, strict 4, chromatic, evaded | Opens with an evaded cadence; good b6-8 |
| 18 | D flat, 2/2, 32, learned 5, 4 v. | Suspended Romanesca b6-9 is beautiful; b19-25 rushes through three keys; last ten bars sink |
| 19 | C, 4/4, 8, strict 1, 2 v. | Good small lesson; closes with a cadence not chosen |
| 20 | G, 4/4, 8, galant 2, 2 v. | Modulates in b2, before G is a key |
| 21 | a, 4/4, 12, strict 3, chromatic, Phrygian | Right harmony; bass division breaks the chromatic line |
| 22 | F, 4/4, 32, galant 4, eight blocks | Everything appears; no larger shape |
| 23 | c, 4/4, 16, toccata 5, divided bass | Lively and coherent; muddy b1 |
| 24 | B, 12/8, 16, siciliana 4 | Pleasant, playable |
| 25 | A, 4/4, 12, chorale 3 | Good deceptive to full cadence b2-4; nice Romanesca |
| 26 | b flat, 4/4, 8, strict 2 | **Good compact exercise** |

## Faults, most important first

### 1. Keys are touched, not established
- 04: b13-14 D, b15-16 e, b17-18 C, b19 back to G. Each key is one link and one cadence, and each goal chord is at once the pivot of the next change. The four motions are never played outside G.
- 05: b13-19 g, c, f, c, two bars each. 18: b19-25 b flat, e flat, G flat. 22: b21-25 B flat, g.
- 16 leaves f sharp minor in b3, 13 leaves A flat in b3, 20 leaves G in b2.
- Counts: 63 % of modulating pieces (208 of 328) have a foreign key of at most two frame bars; 13 % leave home before three frame bars. With two motions and a cadence chosen, 126 of 173 foreign keys lasted two bars.
- The links themselves are sound: pivot, new leading note, cadence.

**Rule.** From 12 frame bars on, a foreign key lasts at least 4 and holds a chosen block *besides* the confirming cadence; home lasts at least 4 before the first change (2 in pieces of 8). Lower `FORM.foreignKeys` to what then fits: 12: 1, 16: 1-2, 24: 2-3, 32: 3-4. In `score()` the bonus for "a chosen block in this key" must not count role `confirm`. Difficulty should not raise the number of keys to the maximum.

### 2. Figures that name another chord
A partimento is bass and figures; here the student would play a wrong chord.
- Tonic pedal and Quiescenza: 13 b2, b10, b14; 12 b6, b22; 14 b14. Over the held 1 sound 4 and 7 (dominant over tonic), the page says "7", read as 3-5-7.
- Held bass 2, 5/3 to 4/3: figure "6 4", but 3 sounds too (11 random pieces).
- Tied bass: 06 b1, b8 print "4 2" while 2, 4 and 5 sound. Less serious.
- 10 b11: the 4/2 chord prints as "6 4", because the 2 is not sung in three voices (also 22 b26, b28). It reads as a six-four chord.
- The first two kinds occur in about a fifth of the random pieces. The built-in check cannot see it, because it recomputes the same rule.

**Rule.** Figures describe the *whole pattern chord*, also in three voices (already done for two). Change 3.4 rule 4: over a held bass write only the new numbers only if the short form still means the right chord; if 7 stands with 4 write "7 4 2", if 6 4 stands with 3 write "4 3". The set {2 4 5} gets "5 4 2".

### 3. The six styles are too much alike
- S-strict, S-galant, S-learned, S-toccata and S-chorale start with the same bass, figures and top line for two bars (D3 G3 C#3 F#3, B2 E3 A2; F#5 E5 D5 C#5). Over 30 tasks, 225 of 450 pairs of styles share their first six harmonies.
- Toccata at difficulty 2 and 3 has fewer divided bass notes (0.9 a bar) than galant (1.0). 13 is a "toccata" with whole notes in the bass. From difficulty 4 on it is a real one (7.9).
- Siciliana: the dotted figure is in 112 of 360 bars, mostly in the second half of a bar. 11 b2, b10 and 12 b13-14 stand on one chord.
- Learned: the subject of 15 and 16 is never heard again.

**Rule.** (a) A chosen block opens the piece only if it has `use: 'opening'` or is `ro_up`, `ro_down`, `cad_simple`; otherwise the style's own opening comes first, and the chosen block second. (b) The difficulty cap must not remove what defines a style: toccata keeps `full` from difficulty 2, siciliana has its dotted figure on the first beat of at least every second bar. (c) Learned: use the head of the subject once more, in the first foreign key.

### 4. Drills incomplete or missing
- The whole descending octave is absent in 01, 02 and 14, although chosen; only 5-4-3-2-1 or 1-7-6-5 occur. The raised sixth on 6, the point of the drill, is missing in 01 and 02. Random: 13 of 28 pieces with the descending, 9 of 36 with the ascending octave.
- 07: chain, 9-8 and double cadence once each in b1-8, then eight bars without a drill, closing with a hurried simple cadence (one beat each) although the double cadence was chosen.
- Closing cadence not among those chosen: 01, 07, 10, 18, 19; 11 % of all.
- 18 % of pieces drill for less than half of their time; the mean is 62 %.
- 13: tonic pedal in b14 *before* the last cadence, nothing after it. Quiescenza or tonic pedal chosen without coda: 21 of 39 pieces.
- 05 b10: "down a third, up a step" with 6/5 has plain 6 on C3, then D3 with D5 and F4 (bare octave, doubled leading note, no fifth). The 6/5 is the block. 10 of 26 pieces.

**Rule.** The first statement of an octave is `full` or `broad`; halves count only as further statements. If full cadences are chosen, one of them closes. In pieces of 12 bars or more a chosen pedal or Quiescenza stands after the last cadence. At least one chosen block in the second half, not counting the closing. In `six_five` the 5 over the bass may never be the omitted tone; in three voices leave out the 3 instead.

### 5. Suspensions on the wrong beat in 3/4
- 07 b3-4: 5/4 enters on beat 3 and resolves on the next downbeat. That reverses strong and weak, and is simply wrong.
- 07 b1, b4, b5, b14 and 10 b6: preparation on the downbeat, dissonance on beat 2. One sarabande bar like that is possible; as the model for a student it is not.
- 35 of 86 pieces in 3/4. The specification exempts these cases (3.3, marked as own decision); I advise against it.

**Rule.** Cancel the exemption for `sus_43`, `sus_76`, `sus_98` and `sevens_and_nines`. Their 3/4 form: preparation for a whole bar (or on beat 3), dissonance on beat 1 for two beats, resolution on beat 3. Hence longer `t` strings, or no 3/4 for these variants.

### 6. Ornaments that spoil cadences and leading notes
- Last cadence: 08 b23-24 A4 G4 | B flat 4; 10 b15-16 C#5 B4 | D5; 20 b7-8 F#4 E4 | G4; 22 b31-32 E4 D4 | F4; S-learned b11-12. The leading note is left by step down and the tonic reached by leap. In other cadences: 15 b11, 18 b5, 13 b12. 10 b10-11: B4 C#5 | A4.
- Same in the bass: 21 b3-4 C#3 E3 | D3; 21 b4 D3 F3 D#3 (diminished third, and the chromatic step D to D# is lost); 08 b9-10 E3 D3 | F3. 17.5 % of pieces.
- Compound metre, bass falling a fifth: "0 -2 -3" gives E3 C3 B2 | A2 over E major (12 b16), and F3 D flat 3 C3 | B flat 2 over f minor (14 b7, b15). The leapt note is foreign to the chord. Crude, not wrong.

**Rule.** A raised or leading note, in bass or top, may only take a figure that returns to it or ends a step from its goal (0 +1 0, 0 -1 0). No figure on a bass that moves by chromatic semitone. The last note before a cadence goal on 1 is 2 or 7. A diminution note reached by leap belongs to the chord: replace `0 -2 -3` by `0 +2 0` or `0 -1 0`.

### 7. Top line without direction
- 03: E flat, F, G for twelve bars. 01: G4 for most of b1-7. 17: E5 and D#5 for b1-7, 39 % repeated notes. 21: 35 %.
- 18: climax in b17 (A flat 5), good; then it sinks, and b23-32 stay between C4 and F4 with a thick low close.
- 22: peak on the very first note, repeated b14, ending in the lowest octave.
- The checker says nothing about this; "fewest warnings" even favours lines that do not move.

**Rule.** Among the accepted attempts prefer (score, not error): range of a sixth or more from 12 bars on; under a third repeated notes; one highest note, between 50 % and 85 % of the piece; last note at most a fifth below the average. First chords of successive phrases should differ in the top voice. Compare more than three candidates; the integrator measured a median of 0.27 s.

### 8. Sequences without a constant model
- 15 b6-7 falling fifths: top over bass 5 3 3 1 5 3. 18 b17 and 25 b4-5 Romanesca: 5 3 3 5 3 5 and 1 3 3 5 3 5. S-toccata b8-9. 05 b3-4: the 7-6 chain starts in the alto and jumps to the soprano (D5 G5) after one step.
- 32 of the 400 pieces; only falling fifths and Romanesca were tested, and few pieces contain them.

**Rule.** Regular top lines exist in `LINES`, but the voicing departs from them. The notated line of `seq_fifths/triads` is itself irregular (3 4 4 3 1 2, over the bass 3 1 5 1 3 1); 3 4 2 3 1 2 would be regular. Make the lines binding for `seq_*`, as for fixed guides, and allow a change of voice only at the start of a sequence.

### 9. Blocks at the wrong place in the form
- 17 opens with an evaded cadence: nothing has been expected yet that could be evaded. Evaded, deceptive or chromatic openings: 9 %.
- 08 and 20: the Prinner, the answer to an opening, comes third, after the Fonte or after the modulation. 22: seventh.
- 22 b18-19: Ponte in d minor, followed by a cadence in d, not by a return home. 10 b13-14 is right.

**Rule.** Exclude `cad_evaded`, `cad_deceptive`, `seq_chromatic` as openings. If an opening schema and a Prinner are chosen, the Prinner follows directly. Ponte and dominant pedal only in the last home area.

### 10. Rhythm that stops and starts
- 22: b1-2 sixteenths, then b3-6 four bars of whole notes in all voices, then eighths. 08 b7-10: Monte in whole notes. 9.5 % of pieces have two or more bars with a single attack.
- In 08 and 22 each beat brings another figure in another voice; no motive is kept.

**Rule.** In galant, siciliana and toccata at least one voice moves in every bar except the last and a half cadence. No `broad` variant with four slots per event there unless the top is ornamented. Keep one figure for a whole phrase.

### 11. Small voice-leading points the checker misses
- Cross relation between upper voices: 02 b13 tenor C4, then soprano C#5; 4.8 %. **Rule:** at V to V7 of the next key, the chromatic step stays in one voice (test all pairs, not only soprano and bass).
- 05 b1-2: A flat 2 rises an augmented fourth to D3. **Rule:** in falling fifths the tritone falls (D2 is in range).
- 23 b1: sixteenths on C2 to E flat 2. **Rule:** no sixteenths below F2.
- 04 b3: F# doubled in bass and top. **Rule:** in 5/3 on 7 double the third.

## Limits of this review
- `ear.mjs` is too strict in three points. "Top does not end on 1" (72 %) is often a wanted hand position; I would only ask for 1 at the confirmation of the most important foreign key. "Non-chord note by leap" (26 %) is mostly the harmless 0 2 1 0. "Unusual figure" (19 %) is only my short list: 6 5 3 and 9 3 with an accidental are right.
- The random settings are my own mixture; other mixtures give other percentages.
- One seed per task was read by eye.

## Order of work
Faults 2, 6 and 8 are small and local. Then 1 and 4 in the planner; they change the value of the exercises most. Then 5, 3, 9. Faults 7 and 10 need a score for whole pieces and come last.
