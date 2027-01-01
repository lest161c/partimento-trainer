# Partimento trainer: specification

Binding for all builders together with `BRIEF.md`. Part A is the music, part B the code contract. Where text and code differ, `src/shared/*` wins for types and constants, `src/engine/pattern-data.js` for notes, this file for everything else.
Marks: **[Fu]**, **[Fe]** ... = source (section 1). **[D]** = our own decision, not a historical claim.

This file describes the baroque and galant core. The renaissance, romantic and impressionist languages are in `SPEC-LANGUAGES.md`. Historical pieces (`src/library`) are in `SPEC-LIBRARY.md`.

## 1. Sources

Read directly:
- **[Fu]** G. Furno, *Metodo facile breve e chiara*, c. 1817, modern bilingual edition (local PDF). Rules on scale degrees, hand positions, cadences, key changes, bass motions, tied bass.
- **[Fe]** F. Fenaroli, *Regole musicali*, 1775 to 1814, with Muscogiuri 1781 ("school of Durante"), comparative edition E. Demeyere 2021, essaysonmusic.com. Axioms, scale in three positions, preparation and resolution of 4, 7, 9, tied bass, all bass motions.

Read through a web tool that returns summaries, so wording was not checked against the page:
- **[De]** E. Demeyere, essaysonmusic.com: "Cadences: the basics", "Rule of the octave: alternative settings", "When the rule of the octave does not apply", stepwise, disjunct and chromatic *moti del basso*, Indugio, Converging, Cudworth, Passo indietro.
- **[Wi]** Wikipedia "Galant Schemata" (table of degrees and metrical placement after Gjerdingen) and "Partimento".

Not opened; general knowledge of the field only, no page claims: R. Gjerdingen, *Music in the Galant Style* (2007); G. Sanguinetti, *The Art of Partimento* (2012); N. Baragwanath, *The Solfeggio Tradition* (2020); J. IJzerman, *Harmony, Counterpoint, Partimento* (2018); partimenti.org. Marked **[Gk]**. No rule text by Sala was found, so nothing is attributed to him.

All note examples are new. No passage, realisation or editorial text is copied from an edition.

---
# PART A: MUSIC

## 2. Foundations

1. Degrees 1 to 7. Degrees 2, 4 and the raised 7 are fixed; changing one leaves the key. 3 is major or minor with the mode, 6 follows 3 [Fu, Fe].
2. Consonances 3, 5, 6, 8; dissonances 2, 4, 7, 9. A dissonance is prepared by a consonance and resolved to one; it is a delayed consonance. The 2 (tied bass) needs no preparation in the upper voice [Fu, Fe].
3. Exceptions that need no preparation but do need resolution down by step: the minor seventh on 5 and the diminished fifth on 7 [Fe]. The raised fourth over 1 or 4 rises by step; the augmented sixth over the lowered 6 rises to the octave of 5 [Fe].
4. No two octaves or fifths in parallel motion [Fu, Fe].
5. Minor: rising 6 and 7 are raised, falling they are not, which avoids the augmented second [Fu, Fe].
6. Chords by degree, "simple" form [Fe]: 1: 3 5 8; 2: 3 and major 6; 3: 3 6; 4: 3 5 (add 6 when it rises to 5); 5: major 3, 5; 6: 3 6; 7: 3 6 (add diminished 5 when it rises to 1).
7. When the scale chords do not apply [De]: 6 that leaps to 4, 3 or 2 takes 5/3; 6 reached from 5 that then leaps takes 5/3 with doubled third; 4 reached from 1, 3 or 6 and going to 3 or 1 takes 5/3 (not 4/2). 4/2 on 4 only after 5.
8. Hand positions, named by the interval on top over the tonic chord [Fe]: first = 8 on top, second = 3 on top, third = 5 on top.

## 3. Pattern notation and rendering

### 3.1 Degrees
Token `[#b]?[1-7]` relative to the major or the **natural** minor scale: the leading note in minor is `#7`, its raised sixth `#6`. `src/shared/pitch.js` spells tokens in any key.

### 3.2 Events
A variant is a list of events `bass(tones)`; see the header of `src/engine/pattern-parse.js`. `*` marks the guide (top voice), `?` a tone that may be left out, `~` a held bass, `+`/`-` a forced bass direction, `^`/`_` a forced guide direction. Example, compound cadence:
`3(1* 5) 4(1* 2 6) 5(1* 2 5) ~(7* 2 5) 1(1* 3 5)`.
`tones` lists sounding degrees, not an order. Tones may be doubled under section 7.

### 3.3 Time
- A *slot* is `METRES[m].slot`. Frame `d` has 4 slots per frame bar (4/4, 2/2: quarter; 12/8, 6/8: dotted quarter), frame `t` has 3 (3/4). One frame bar is one written bar, except 6/8, where it is **two** [D].
- `d` and `t` give the slots per event. The same variant may take a different number of frame bars in `d` and `t`; always compute the length from the string.
- Every variant starts on slot 0 of a frame bar and fills whole frame bars [D].
- `slotStrength`: 3 = downbeat, 2 = half bar, 1 = weak. Suspensions stand on a stronger or equal slot than their resolution [Fu: dissonance on the strong beat, resolution on the weak]. In 3/4 a suspension takes slots 0 and 1 and resolves on slot 2; its preparation has the bar before. Only the 6/4 and 5/4 stages inside a cadence may stand on slot 1.

### 3.4 Figures
Computed, never typed in. Algorithm implemented in `src/engine/figures.js`; the checker re-implements it from this text:
1. Interval numbers of all degrees of the pattern chord over the bass, reduced to 1..7, also of those that fewer voices leave out; only a degree marked `?` counts when it sounds. 2 is written 9 if 3 also sounds.
2. New bass note: {3 5}, {3}, {5} no figure; {3 6}, {6} "6"; {3 5 6}, {5 6} "6 5"; {3 4 6} "4 3"; {2 4 6}, {2 4} "4 2"; {3 5 7}, {3 7}, {5 7} "7"; {4 5} "5 4"; with 9: "9", or "9 7" if 7 sounds; anything else: all numbers.
3. If the set has no figure but the next event holds the bass, write "5" (or "3" if no fifth sounds).
4. Held bass: only numbers that are new or altered against the previous event, **if that short form still names the same chord**; otherwise the figure of rule 2 or all numbers: 7 with 4 is "7 4 2" or "7 6 4", 6 4 with 3 is "4 3", 2 4 5 is "5 4 2". "8" if a 9 was sounding and is gone, "8 7" if a 7 still sounds.
5. An interval whose note differs from the **written key signature** (home key, constant) carries its accidental, and is shown at a new bass even if rule 2 hides it. An altered third is written as the accidental alone.
6. Order from large to small.

### 3.5 Worked examples
`EXAMPLES.md` gives every variant with rhythm, bass, figures and voices in C major and C minor (generated, checked). It belongs to this specification.

## 4. Building blocks

Table columns: bass degrees (major / minor if different) | top voice | typical figures | source | start class to end class (section 5). Difficulty, modes, minimum length: `src/shared/catalogue.js`.
"Var." lists what the engine may vary. Guides of blocks with `fixedGuide: false` are only typical; the engine may start in any hand position. Guides with `fixedGuide: true` define the block and must sound (as chord tones on the slot, diminution allowed between).

### 4.1 Rule of the octave
| Block / variant | Bass | Figures | Source, notes | Class |
|---|---|---|---|---|
| ro_up full, broad | 1 2 3 4 5 6 7 1 / 1 2 3 4 5 #6 #7 1 | 5/3, 6/4/3, 6, 6/5, 5/3, 6, 6/5, 5/3 | [Fe] scale in three positions; [Fu] same with simpler 2 | T-T |
| ro_up lower | 1 2 3 4 5 | as above | half scale, ends on 5 [D: as a unit] | T-D |
| ro_up to_flat6 (minor) | 1 2 3 4 5 6 5 | 6 on lowered 6 | [Fe]: rise only to the minor sixth, then descend | T-D |
| ro_down full, broad | 1 7 6 5 4 3 2 1 | 5/3, 6, #6/4/3, 5/3, 4/2, 6, 6/4/3, 5/3 | [Fe]: major sixth on 6 because it acts as 2 of the dominant; raised fourth on 4 leads back. Minor: augmented sixth on 6 | T-T |
| ro_down upper / lower | 1 7 6 5 / 5 4 3 2 1 | as above | [D] halves | T-D / D-T |
Var.: position 1, 2, 3; bass diminution; pace. Strong degrees 1 and 5 on strong slots.

### 4.2 Cadences
Length of the dominant decides the type [Fu, De]: one unit simple, two units compound, four units double.
| Block / variant | Bass | Over the dominant | Source | Class |
|---|---|---|---|---|
| cad_simple | 3 4 5 1 | 5/3 (or 7) | [Fu, Fe], degrees [Wi] | T3-T |
| cad_compound fourth / six_four | 3 4 5 5 1 | 5/4 5/3 / 6/4 5/3 | [Fu]; the 4 prepared by the 8 of 1 [Fe] | T3-T |
| cad_double four_stage / seventh | 1 4 5 5 5 5 1 | 5/3 6/4 5/4 5/3 (first may be 7) | [Fu, Fe] | T-T |
| cad_deceptive | 3 4 5 5 6 | 5/4 5/3, then 6 with 5/3, third doubled | [Fu]: 5 to 6 takes 3 and 5; [De] | T3-S6 |
| cad_half | 1 4 5, 3 4 5 | 5/3 | [Gk] | T-D, T3-D |
| cad_phrygian (minor) | 1 7 6 5, 1 6 5 | lowered 6 with 7-6 or 6, then major 5/3 | [Fu]: a falling semitone is 6 to 5; [De] | T-D |
| cad_evaded | 3 4 5 5 3, 1 4 5 4 3 | dominant to 6 on 3, directly or through 4/2 | [Wi, De]; 4/2 after 5 [Fe] | T3-T3, T-T3 |
Var.: `alt` first events (1, 3 or 6 as approach); the seventh may be added to the last dominant chord unless the next chord cannot resolve it. The goal always falls on slot 0. Perfect ending = cad_simple, cad_compound, cad_double, sch_cudworth with 8 on top (first position closes best [De]).

### 4.3 Bass motions
| Block / variant | Bass | Setting | Source | Class |
|---|---|---|---|---|
| seq_fifths sevenths, broad / triads | 1 4 7 3 6 2 5 1 | 7 prepared by 3, resolves to 3, voices alternate; or 5/3 | [Fu, Fe]; last third major [Fu] | T-T |
| seq_rising_fifths (major) | 1 5 2 6 3 | 4 prepared by 8, resolves to 3 | [Fu, Fe]: only in major, ends on 3 | T-T3r |
| seq_down3_up2 six_five / ninths | 1 6 7 5 6 4 5 1 | 6/5 on the note after the third, 5/3 after the step; or 9-8 there | [Fu, Fe] | T-T |
| seq_up3_down2 | 1 3 2 4 3 (5 4) 5 1 | 7-6 on the note after the step, 6 after the third | [Fe] third way | T-T |
| seq_step56 to5 / to8 | 1 2 3 4 5 (6 7 1) | 5-6 on each note; the 6 stays as next 5 | [Fu, Fe]; minor stops on 5 [Fe] | T-D / T-T |
| seq_step76 to5 / to1 | 1 7 6 5 (4 3 2 1) | first 5-6, then 7-6 chain | [Fu, Fe] | T-D / T-T |
| seq_chromatic rising, rising_short | 1 3 4 #4 5 (#5 6); minor from #3 | each raised note is a local 7 with 6/5, next note its 1 | [Fe]: major from 3 to 6 | T-C6 / T-D |
| seq_chromatic falling (minor) | 1 #7 7 #6 6 5 | 7-6 chain by semitone, augmented sixth last | [Fe] first way | T-D |
| seq_romanesca triads / suspended | 1 5 6 3 4 1 4 5 1 | 5/3; or 4-3 and 9-8 in alternation | [Fe] second way | T-T |
In minor, sequences use the lowered 7 until the closing dominant. A diminished 5/3 or 6/5 inside a sequence is accepted [D].
Var.: triads or dissonances; start in any position. A sequence keeps one top-voice pattern through all its steps.

### 4.4 Galant schemata (guide is fixed)
| Block | Bass | Top | Placement [Wi] | Use | Class |
|---|---|---|---|---|---|
| sch_romanesca galant / stepwise | 1 7 6 3 / 1 7 6 5 4 3 | 1 5 1 5 / 3 2 1 7 6 5 | strong-weak | opening | T-T3 |
| sch_prinner basic, suspended / with5 | 4 3 2 1 / 4 3 2 5 1 | 6 5 4 3 | strong-weak | answer to an opening | S4-T |
| sch_do_re_mi | 1 7 1, 1 5 1 | 1 2 3 | strong-weak | opening | T-T |
| sch_meyer | 1 2 7 1 | 1 7 4 3 | weak-strong | opening | T-T |
| sch_sol_fa_mi | 1 2 7 1 | 5 4 4 3 | weak-strong | opening | T-T |
| sch_fonte | #1 2 7 1 / #3 4 2 3 | 5 4 4 3 / 7 6 6 5 | weak-strong | middle; minor member, then major a step lower | A-T / A-T3r |
| sch_monte | 3 4 #4 5 / #3 4 #4 5 | b7 6 1 7 / 7 6 1 #7 | weak-strong | middle; the pair a step higher | A-D |
| sch_ponte | 5 5 5 | 5 7 2 | strong-weak | before a return of 1 | D-D |
| sch_quiescenza | 1 1 1 1 | b7 6 7 1 (minor: 1 1 #7 1 with b7 6 inside) | weak-strong | after a cadence | Q-T |
| sch_indugio | 4 4 4 #4 5 | 2 4 6 1 7 (minor 2 4 2 1 #7) | strong-weak | delays a half cadence [De] | S65-D |
| sch_passo_indietro | 4 3 | 7 1, 4/2 to 6 | | before a stronger cadence [De] | D42-T3 |
| sch_comma | 7 1 | 4 3, 6/5 to 5/3 | | light articulation [Gk] | L7-T |
| sch_converging | 1 4 #4 5 | 3 2 1 7 | | half cadence [De] | T-D |
| sch_cudworth | 3 4 5 5 1 | falling scale 1 to 1 | | full cadence; 7 is an appoggiatura over 4 [De] | T3-T |
**[D]** Members of weak-strong schemata are placed with the dominant on the *first* half of the bar when compact; the `broad` variants give each event a bar, so the weak-strong effect lies between bars. Minor forms of Fonte, Monte, Quiescenza and Indugio are our adaptation that avoids augmented seconds.
`melody` in `sch_cudworth` replaces the guide: `[degree, slots]` lists per event; in `t` events of 2 slots are held longer. In compound metre four equal notes in a slot become the lengths 1/3 1/3 1/6 1/6 of the slot (eighth, eighth, sixteenth, sixteenth).

### 4.5 Suspensions
| Block | Bass | Dissonance, preparation, resolution | Source |
|---|---|---|---|
| sus_43 | 1 5 5 1 1 | 4 over 5 from 8; 4 over 1 from the seventh of 5; to 3 | [Fe] |
| sus_76 | 1 2 2 1 | 7 over 2 from 8 of 1; to 6 | [Fe] |
| sus_98 | 1 4 4 5 1 | 9 over 4 from 5 of 1; to 8 | [Fe] |
| sus_23 | 1 1 7 1 | bass tied, 2 and 4 above, bass falls; the 2 stays as 3 | [Fu, Fe]; perfect 4 if the bass returns |
| sus_chain bass_ties | 1 1 7 7 6 6 5 5 4 4 3 | 4/2 to 6 on every step; last 4 is augmented | [Fe] tied descent |
| sus_chain sevens_and_nines | 1 5 5 6 6 4 5 5 1 | 4-3 and 9-8 in alternation | [Fe] combination [D] |
All T-T except bass_ties T-T3. Preparations in full: 4 from 8 (bass up 5/down 4), 3 (down a step), 5 (up a step), 6 (up a third), 7 (up a fourth); 7 from 8 (up a step), 3 (up 4), 5 (down 3), 6 (down a step); 9 from 3 (up a step), 5 (up 4). The 4 needs a chord that can carry a 5 [Fe].

### 4.6 Pedals
`ped_tonic`: 1 held under 5/3, 6/4, 7/4/2, 5/3 (T-T). `ped_dominant`: 5 held under 5/3, 6/4, 7, 6/4, 5/4, 7 (D-D), like a prolonged double cadence. **[D]**, modelled on the double cadence and Quiescenza; no explicit pedal rule was found. First and last chord consonant (or V7), chords between are free of preparation rules against the bass but correct among themselves.

### 4.7 Techniques
**dim_bass** (overlay): at least half of all drilled blocks get bass diminution (section 8.3). It is never a pattern of its own.
**imitation**: first block of the piece only. Frame bar 1: top voice alone (`solo`), other voices rest. Then the pattern; its bass repeats the solo degrees with the same rhythm, one or more octaves lower (`answer: 'octave'`) or a fifth higher/fourth lower in scale steps (`'fifth'`). The answer stays undiminished. Length = pattern + 1 frame bar. Practice of imitative partimenti [Gk]; motives [D].

## 5. Joining blocks

Classes by the first/last event: T = 1 with 5/3; T3 = 3 with 6; T3r = 3 with 5/3; D = 5 with 5/3 or 7; S6 = 6 with 5/3 after 5; C6 = 6 with 5/3 after #5; S4 = 4 with 5/3; S65 = 4 with 6/5; D42 = 4 with 4/2; L7 = 7 with 6/5; A = applied leading note; Q = 1 with lowered 7.

| From | May be followed by |
|---|---|
| T | T, T3, S4, S65, D, L7, A; Q only if the T ends a cadence |
| T3 | T3, T, S4, S65, D, D42, L7, A |
| T3r | S4, S65, D, T |
| D | D, T, T3, D42, L7 |
| S6, C6 | S4, S65, D, A; or a cadence whose `alt` starts on 6 (elided) |

**Elision [D].** If the last event of X and the first of Y have the same key, bass degree and class (T/T, T3/T3, D/D, S6 with a `6(1* 3)` start), **and X's last event starts on slot 0**, Y replaces it: the shared event takes Y's duration. Otherwise Y follows after X has ended. Elide whenever possible; it keeps exercises compact. A modulation link always elides onto a T.
Guide at an elided join: Y not fixed: keep X's top degree and voice Y from there. Y fixed and tops differ: the shared event (if 2 or more slots) is split in the top voice, first half X's degree, second half Y's; if it has 1 slot the elision is not allowed.
Top voice across a non-elided join moves by a fifth at most.

## 6. Modulation

### 6.1 Keys
Major home: V, vi, IV, ii, iii. Minor home: III, v, iv, VI, VII (`RELATIONS`). Weights `RELATION_WEIGHT` [D]. Only user-selected targets are used.

### 6.2 Recognising the change
A bass step of a semitone up reads as 7 to 1, a whole tone up as 4 to 5, a semitone down as 6 to 5, a whole tone down as 2 to 1; which reading holds is confirmed by the new third or sixth heard before [Fu]. A raised fourth over 1 leads at once to the key of 5, being its leading note [Fe]. Order of appearing accidentals, sharp side: new 7; flat side: new 4; to a minor key: new #7 (and natural 6).

### 6.3 Links
These are the common-chord links. The other ways of each language and the remote keys are in SPEC-MODULATIONS.md.

Old tonic triad = pivot. In the new key it is degree p. `MODULATIONS["<new mode>:<p>"]` holds links for every pair in which the old tonic triad is a diatonic triad of the new key (natural 7 and minor 5 included). Each: pivot, new dominant with its leading note, new tonic. Order of the events is: pivot on slot 0, signal chord, goal on slot 0.

| From to | Key | Example bass and figures (home C) |
|---|---|---|
| I to V, III to VII and any major up a fifth | major:4 | C, D #, G; or C (5/3 to 4+/2), B 6 |
| V to I, I to IV | major:5 | G, G 7, C; or G, F 4/2, E 6 |
| vi to I, i to III | major:6 | c: C, D 6/5, Eb |
| iii to I, i to VI | major:3 | c: C, Bb 4/3, Ab |
| ii to I, i to VII | major:2 | c: C (5/3 to 4/3), Bb; or C, F 7, Bb |
| I to vi, III to i | minor:3 | C, B 4/3 with G#, a; or C, G# 6, a |
| I to iii, VI to i | minor:6 | C (5/3 to 6), B #, e |
| I to ii, VII to i | minor:7 | C, C# 6/5, d |
| i to v, iv to i | minor:4 | c: C, C 4+/2, Bb 6 |
| i to iv, v to i | minor:5 | c: C, C 7 with E natural, f |
Two foreign keys may follow each other if a link exists for the pair; otherwise return home first.

### 6.4 Confirmation and return
1. After the link, a cadence in the new key ends within 6 frame bars (romantic forms in three: 8): cad_simple, cad_compound, cad_double, sch_cudworth or sch_prinner/with5 (`confirmedBy`). A drilled block may stand between link and cadence. If a drilled cadence is selected, use it here.
2. At least 2 frame bars in each foreign key.
3. Return by the link from the current key to home, then at least one further block, then the closing cadence. The last quarter of the piece is home.
4. No link to the home key without having left it; no key visited twice before all chosen targets were visited.
5. `KeySpan` begins at the pivot harmony; `Harmony.key` of the pivot is the **new** key.

## 7. Voice leading

"Error" and "warning" refer to the checker (section 12).

**Parallels.** Forbidden between any two voices: perfect fifth to perfect fifth, octave/unison to octave/unison, when both voices move, also by contrary motion between outer voices (error); contrary in inner pairs (warning). Perfect to diminished fifth allowed; diminished to perfect fifth allowed only if the bass is not involved. Measured (a) between consecutive attacks of the note texture and (b) between consecutive harmonies (first notes), so diminution cannot hide them (b: error if both harmonies are on adjacent slots; otherwise warning). Repeating both notes is not parallel motion. Restart after a rest in either voice: no test.
**Hidden parallels.** Outer voices in similar motion into a perfect 5 or 8 with a leap in the top voice: error if the top leap exceeds a third, else warning. Exempt: into the goal of a cadence with the top stepping; guide leaps of fixed schemata (warning only).
**Leading note** (7, #7, #4 as local 7, #1, #3, #5 as local 7): never doubled in a dominant harmony (error). Exempt: 7 in descending bass scale (Fe gives its 8) and inside sequences (warning). Rises to 1 in the top voice when a tonic follows; an inner voice may fall to 5 (info) or 3.
**Sevenths, diminished fifths, fourths, ninths:** resolve down by step in the same voice, or stay until they do. The 5 in 6/5 likewise. In 4/2 the bass falls by step. Augmented fourth and augmented sixth rise by step; in inner voices an augmented fourth may leap down to the fifth of the next chord.
**Preparation:** 4 in 5/4, 7 on any degree but 5, 9: same pitch in the same voice directly before, tied or repeated. Free: 7 on 5, 5 on 7, 6/5 on 4 whose 5 was 1, 6/4 of a cadence, all chords over a pedal, 4/3 on 2, applied dominants (6/5 or 7 with a leading note).
**Melody:** no augmented second in any voice (error); no augmented fourth except in fixed guides (Meyer 7 up to 4 is a diminished fifth and allowed); no seventh; octave allowed in bass and top; upper voices prefer steps; inner voices at most a fifth (error above a sixth). Two leaps in one direction may not span a seventh or ninth (warning). Bass leaps up to an octave; a leap of a sixth or more is followed by motion the other way (warning).
**Spacing and span:** S-A and A-T at most an octave; T-B up to two octaves and a third. All upper voices together lie within the chosen hand span at every attack (error). 2 voices: 10ths, 6ths, 3rds preferred on strong slots; no bare fifth except first, last and cadence notes.
**Ranges (MIDI, `RANGES`):** S 60-81, A 55-76, T 48-72, B 36-62. No crossing (error); overlap warning; unisons between neighbours allowed on weak or 6-chords (info).
**Doubling, 4 voices:** root first in 5/3; in 6 double the 3rd or 6th over the bass, or the bass if it is not 7 or raised; in 5/3 on 6 after 5 double the third. The fifth of a 7 may be omitted. **3 voices:** 3 (or 6, or the dissonance) must be present, 5 may go. **2 voices:** the guide carries 3, 6 or the dissonance on strong slots. `maxVoices: 3` blocks: in a 4-voice exercise the tenor rests for the span of the block's own events (a shared first event stays full).
**Positions.** `texture.position` 1, 2, 3 sets the top degree of the first tonic chord to 1, 3, 5. `auto`: free. Fixed guides override it.
**Augmented intervals between voices** are fine if both notes resolve as above. Cross relations between any two voices on neighbouring harmonies: warning, except a chromatic step inside one voice.

## 8. Rhythm, style, difficulty

### 8.1 Pace and hypermetre [D]
- `pace` broad: prefer variants called `broad`; flowing: avoid them; auto: probability `STYLES[s].broad`.
- One harmony per slot is the fastest pace. Slow styles average at least 1.5 slots.
- Phrases of 4 frame bars are preferred: score +2 for each cadence goal or new key that begins on frame bar 4n+1 (0-based index divisible by 4), +1 if divisible by 2. No hard rule.
- The final tonic starts on slot 0 of the last frame bar and fills it.

### 8.2 Style table
`STYLES` in constants: metres, tempo, broad share, default diminution, preferred blocks (weight factor for link blocks and openings), openings, closings. Features: *strict* even slots, scales, plain cadences; *galant* fixed schemata, 3 voices, ornamented top; *learned* imitation, suspension chains; *siciliana* compound metre, dotted figure in the top (3/4+1/4+1/2 of a quarter unit: dotted eighth, sixteenth, eighth), Phrygian cadences; *toccata* pedals, running bass and broken chords; *chorale* slow, no diminution, many suspensions. They are descriptions, not claims of authenticity.
`voices` in a style is only what a UI preset proposes; `settings.texture.voices` decides.

### 8.3 Diminution
Applied last, to one voice at a time per slot (never bass and top in the same slot [D]). Notes on slot starts stay. Steps in scale of the local key; in minor, between 5 and 8 rising use #6 #7, falling 7 6; the lower neighbour of 1 is #7. Numbers are scale steps from the note; `->` the next structural note.

| Interval to next | 2 notes (slot 1) | 4 notes (slot 1) | 3 notes (slot 3/2) |
|---|---|---|---|
| same | 0 -1; 0 +2 c | 0 1 0 -1; 0 2 4 2 t | 0 2 1; 0 1 0 |
| up 2 | 0 -1; 0 +2 c | 0 -2 -1 0; 0 2 4 2 t | 0 -1 0 |
| down 2 | 0 +1; 0 -2 c | 0 2 1 0; 0 1 0 1 | 0 1 0 |
| up 3 / down 3 | 0 1 / 0 -1 | 0 1 0 1 / 0 -1 0 -1 | 0 1 0; 0 -1 0 |
| up 4 / down 4 | 0 2 c / 0 -2 c | 0 1 0 2; 0 1 0 1 / mirrored | 0 1 2 / 0 -1 -2 |
| up 5 / down 5 | 0 2 c / 0 -2 c | 0 1 2 3 / 0 -1 -2 -3 | 0 2 3; 0 -1 0 / 0 2 0; 0 -1 0 |
| octave | 0 4 c / 0 -3 c | 0 2 4 2 t | 0 2 4 t |
c: the notes belong to the chord; t: only over a 5/3. Further limits:
- A note reached by leap belongs to the chord, unless the line returns by step.
- A raised degree or the leading note, in bass or top, takes only figures that return to it. A bass that moves by a chromatic semitone takes none.
- The last note before a cadence goal on 1 in the top voice is 2 or 7.
- No sixteenths below F2.
- One kind of figure and one rhythm are kept through a key area.
Longer events: divide each slot, treating the same pitch as next note until the last slot. Chord figures (`0 2 4 2`) only on 5/3 chords and only with sounding chord tones.
`light`: 2 notes per slot (3 in compound), about 40 % of slots of one kind of figure; `full`: 4 notes (3 in compound), about 75 %; `florid` (top): mixture of both, about 50 %. One figure is kept for a whole sequence. Not on: dissonances and their preparation in the voice that has them, the last harmony, solo and answer of an imitation, `sch_cudworth` top. After diminution the parallel test runs again; a failing slot goes back to plain.
Upper common tones: the same pitch in the same voice is tied if it is a suspension or crosses into a held-bass event; else repeated.

### 8.4 Difficulty [D]
| Level | Blocks used as links | Foreign keys | Dissonance variants | Diminution cap | Key-change links |
|---|---|---|---|---|---|
| 1 | difficulty 1 | lowest of range | plain first | none | up_tone, seventh, step_up, down_tone |
| 2 | up to 2 | lowest | both | light | all without tritone |
| 3 | up to 3 | middle | dissonant preferred | light | all |
| 4 | up to 4 | middle | dissonant | full/florid | all |
| 5 | all | highest | dissonant | full/florid, rate +15 % | all |
Selected blocks are used at every level. `dim_bass` or an explicit diminution setting overrides the cap, and what defines a style is not capped: the running bass of the toccata from level 2, the dotted figure of the siciliana (first beat of at least every second bar). If level 1 leaves no link for a pair, use any.

## 9. Form

This section describes the free planner, used without `settings.form` or with `free`. Musical forms, returns and genres: `SPEC-FORMS.md`.

Frame bars F = bars / barsPerFrame. `FORM` gives per F: number of foreign keys (min, max), minimum number of drilled statements, maximum of selected patterns. **[D]**

1. **Opening** (role `opening`): `imitation` if selected; else a selected block with `use: 'opening'`, or `ro_up`, `ro_down`, `cad_simple`, or one the style itself opens with; else from `STYLES[s].opening`, and the selected block follows. `cad_evaded`, `cad_deceptive` and `seq_chromatic` never open. A selected `sch_prinner` follows directly after an opening schema. It must sound the home tonic on beat one and the leading note within 2 frame bars.
2. **Body**: drilled blocks (role `drill`), links between classes (`link`, prefer short ones), modulation (`modulation`), confirming cadence (`confirm`).
3. **Closing** (role `closing`): `settings.closing`, else a selected perfect cadence, else the style's; ends T with 1 in the top. If `sch_quiescenza` or `ped_tonic` is selected it follows as `coda` from 12 frame bars on; then the coda ends the piece and the closing cadence stands before it.
4. **Drill count**: drilled statements (any role) >= `statements`; every selected pattern at least once; order of filling by weight (3 counts three times 1). From 12 frame bars on every selected block that fits both keys appears at least twice if space allows, once at home and once elsewhere, and repeated statements differ in at least one of: key, hand position (top degree of the first chord), variant.
5. **Tonal plan**: count = `modulation.count` or, for `auto`, from `FORM` and difficulty. Order: heavier relation first; sharp side or relative first, subdominant side later. Typical: 8: I V I; 16: I V vi I; 24: I V vi ii I; 32: I V vi IV ii I; minor 16: i III v i; 24: i III v iv i. Minor-only blocks go to minor spans, major-only blocks to major spans.
   A related key lasts at least 4 frame bars and holds a selected block besides the confirming cadence; home lasts at least 4 before the first change (2 and 2 below 12 frame bars). Fewer keys are taken rather than shorter ones, unless the number was asked for. `ped_dominant` and `sch_ponte` prepare the last return.
   The first statement of an octave is whole (`full`, `broad`). At least one selected block other than the closing stands in the second half. Halves of the octave carry names of their own. The bass repeats the head of the subject of an imitation once, undivided, normally in the first related key.
6. **Exact length**: sum of lengths minus elided shared bars = F.

Length accounting example (fixture, F = 8): Do-Re-Mi 2, link 2 elided, Prinner with5 3 not elided, link 2 elided, compound cadence 2 elided: 2+2+3+2+2-3 = 8.

If no plan is found, relax in this order, noting each in `plan.dropped` as text `"relaxed:<n>"`: (1) second statements, (2) foreign keys down to 1, (3) foreign keys 0 (minor-only blocks in a major home are dropped then), (4) selected block of lowest weight (its id goes to `plan.dropped`). Before step 2 the rules of this section about length and place of the keys are lowered: `relaxed:form1` (keys of 3 bars, no drill needed there), `relaxed:form2` (wishes only). At least one selected pattern must remain, else throw `NO_SOLUTION`.

---
# PART B: CODE CONTRACT

## 10. Overview

### 10.1 Folders and owners
| Path | Content | Owner |
|---|---|---|
| src/shared/ | constants, types.d.ts, catalogue, settings, pitch, fraction, random | architect; done; read-only |
| src/engine/ | index.js (`compose`), plan.js, bassline.js, voicing.js, diminution.js, assemble.js; done: pattern-data, pattern-parse, figures | **engine** |
| src/check/ | index.js (`check`), signatures.js, rules/*.js | **checker** |
| src/xml/, src/ui/ | index.js (`toMusicXml`); index.html, style.css, main.js, controls.js, score.js, timeline.js, audio.js | **interface** |
| src/generate.js | compose, check, repair, retry | integrator |
| src/realise/ | other upper voices over a finished bass | realiser |
| tools/ | done: validate-patterns, print-examples, make-fixture, voicer. engine: generate.mjs, soak.mjs. interface: build.mjs | |
| tests/ | shared.test.js done; `engine.*.test.js`, `check.*.test.js`, `xml.*.test.js`, `ui.*.test.js` | each owner |
| tests/fixtures/example-exercise.json | complete Exercise, 8 bars; use it before the engine exists | architect |
If a shared file must change, do not change it; say so in the final report. The engine owner may correct pattern data if `npm run validate:patterns` stays clean and `npm run examples` is rerun.

### 10.2 Rules
Plain ES modules, JSDoc types, no framework, no runtime dependency but Verovio. Imports: engine -> shared; check -> shared; xml -> shared; ui -> shared, generate, check, xml. realise -> shared. `src/check` never imports `src/engine`; engine never imports check, xml or ui. No DOM outside `src/ui`. No `Date`, `Math.random`, locale or network in engine, check, xml.

### 10.3 Time and notes
`Frac` arithmetic only through `fraction.js`; unit quarter note. Printable durations: 6, 4, 3, 2, 3/2, 1, 3/4, 1/2, 1/4 (6, 3, 3/2, 3/4 dotted). No tuplets. Split and tie: at bar lines; in frame d simple metres a note that starts off slots 0 and 2 may not cross slot 2; in 12/8 none may cross the half bar unless it starts on slot 0; in 6/8 and 12/8 only multiples of 3/2 may cross a beat. Rests by the same rules, a whole empty bar = one rest of bar length (6/8: 3, 12/8: 6).
6/8: frame bars become two written bars; `Harmony.dur` may cross bar lines, `Note` may not.

### 10.4 Data types
`src/shared/types.d.ts` is normative. Full example: `tests/fixtures/example-exercise.json`. Shape, shortened:
```json
{ "version": 1, "id": "pt-e07424c3", "title": "Exercise in C major", "attempt": 0,
  "settings": { "key": {"tonic":"C","mode":"major"}, "metre":"4/4", "bars":8, "seed":7, "...":"all fields" },
  "metre":"4/4", "bars":8, "length":[32,1], "key":{"tonic":{"step":"C","alter":0},"mode":"major"}, "fifths":0,
  "tempo":{"beat":[1,1],"bpm":72}, "voices":[{"id":"S","staff":1},{"id":"A","staff":1},{"id":"T","staff":1},{"id":"B","staff":2}],
  "notes":{"S":[{"id":"S1","start":[0,1],"dur":[2,1],"pitch":{"step":"C","alter":0,"octave":5},"tieStart":false,"tieStop":false,"harmony":"h1","role":"chord"}]},
  "harmonies":[{"id":"h2","start":[2,1],"dur":[2,1],"block":0,"key":{"tonic":{"step":"C","alter":0},"mode":"major"},"bass":"7","tones":["2","5","4"],"held":false,"figures":[{"number":6,"accidental":null},{"number":5,"accidental":null}]}],
  "blocks":[{"index":0,"id":"sch_do_re_mi","variant":"leading","role":"opening","label":"Do-Re-Mi","start":[0,1],"end":[8,1],"key":{"tonic":{"step":"C","alter":0},"mode":"major"},"relation":"I","drilled":false,"answerOf":null}],
  "keys":[{"key":{"tonic":{"step":"G","alter":0},"mode":"major"},"relation":"V","start":[4,1],"end":[20,1],"pivot":{"harmony":"h3","oldDegree":"1","newDegree":"4","signal":"7"},"confirmedBy":2}],
  "plan":{"frameBars":8,"items":[],"dropped":[]} }
```
A Finding: `{"rule":"parallel_fifths","severity":"error","message":"Parallel fifths between alto and bass, bar 3","start":[8,1],"end":[9,1],"voices":["A","B"],"notes":["A7","B5"],"block":1}`.

Invariants of an Exercise:
- `notes[v]` gapless and sorted from 0 to `length`; every voice of `voices` has a list; ids `<voice><n>`, n from 1.
- Harmonies are contiguous from the first bass note to `length` (an imitation starts after its solo bar; notes there have `harmony: null`, role `solo` or `rest`). At `harmony.start` the bass sounds `harmony.bass`; the upper voices sound exactly the pitch classes in `tones` (`tones` may include the bass degree if doubled). In two parts one note cannot show the chord: there `tones`, and so the figures, name all tones of the pattern that may not be left out. Diminution notes inside a harmony have role `passing`, `neighbour` or `chord`.
- `blocks[i].start` = start of its first event (or of the solo); an elided block starts at the shared event. `harmony.block` of a shared event = the later block. Modulation blocks have ids `mod_out`, `mod_on`, `mod_back`, variant `"major:4/up_tone"`, key = new key, relation = that of the new key.
- `drilled` = the user selected this id, in any role. With `dim_bass`, no extra block spans.
- `keys` contiguous; home key first and last. Relation of home: `I` or `i`.
- `title`: `Exercise in <key>`, e.g. "Exercise in E-flat major", "Exercise in F-sharp minor".

## 11. Engine

```js
compose(settings, {attempt = 0}) -> Exercise        // src/engine/index.js; settings already normalised
planExercise(settings, rng, relax) -> Plan           // plan.js
expandPlan(plan, settings) -> Event[]                // assemble.js; Event = parsed event + {key, slots, startSlot, block, voicesMax}
placeBass(events, settings) -> Pitch[]               // bassline.js
voiceEvents(events, bass, settings, rng) -> Pitch[][]// voicing.js; per event S..T, null for a resting tenor
diminish(...) ; assemble(...) -> Exercise
```
Error for an impossible plan or voicing: `Object.assign(new Error(msg), {code: 'NO_SOLUTION'})`. Anything else thrown is a bug.

**Determinism.** `rng(seed, label, attempt)` with labels `plan`, `voicing`, `bass`, `diminution`. `compose` is a pure function of (settings, attempt); same JSON text on every run. `generate` tries attempts 0, 1, ... (at most 24). An attempt with an error is repaired by other upper voices over the same bass (`src/realise`) if one of them passes, otherwise thrown away. Of the first three accepted ones the best is returned: few warnings, and a top line with a range, few repeated notes and one high point after the middle (`src/shared/line.js`). If none passes, `NO_SOLUTION` is thrown: an exercise with an error is never returned.
**Planning.** Depth-first search over items with exact remaining frame bars, legal joins (section 5), key sequence fixed first; candidates in weighted random order; stop at the first 40 complete plans or 20 000 nodes, keep the best score (coverage, statement variety, phrase positions, style preference). 
**Bass.** Dynamic programme over octaves in `RANGES.B`: forced directions hold inside a block; cost = leap size, distance from the centre (MIDI 48), same direction after a leap. Without this the line drifts upward (seen while building the fixture). If a forced direction leaves the range, an octave shift is allowed at a block join or, in falling-fifth and Romanesca sequences, by replacing a leap with its inversion.
**Voicing.** Beam or dynamic search over chord voicings per event, transitions priced by section 7. `tools/voicer.mjs` is a working small version (3 upper voices, about 150 lines) and may be copied. Every pattern has a legal realisation in both modes with it, so a failure comes from joins, range or span.
**Speed.** 32 bars, 4 voices: under 300 ms per attempt in Node.
**Tools.** `node tools/generate.mjs [--settings file.json] [--seed n] [--out dir]` writes `exercise.json`, `exercise.musicxml` and prints findings. `node tools/soak.mjs [n]` runs n random settings (seeded) through `generate`, prints success rate, attempts, failing rules, and every (block, mode, metre) that never appeared. Target: at least 99 % without errors.

## 12. Checker

`check(exercise) -> CheckReport`. Total: never throws on a well-formed object; malformed input gives findings of rule `structure`. Written from this specification and EXAMPLES.md; `signatures.js` is typed from EXAMPLES.md, not imported from the engine. Reads pitches and times, not the engine's claims, wherever both exist.

| Rule id | Severity | Test |
|---|---|---|
| structure | error | invariants of 10.4, printable durations, notes inside bars, gapless, ids unique, length |
| harmony_match | error | sounding notes at each harmony start equal bass and tones |
| figures | error | recomputed figures (3.4) equal `figures`; read as a player reads them they name the chord that sounds |
| parallel_fifths, parallel_octaves | error / warning | section 7 |
| hidden_perfect | error / warning | section 7 |
| voice_crossing | error | S >= A >= T > B at every attack |
| range, hand_span | error | section 7, settings |
| augmented_second | error | consecutive notes of a voice |
| melodic_leap | error / warning | section 7 |
| leading_note_doubled | error / warning | section 7 |
| leading_note_resolution | warning; error in S at a cadence | rises by semitone when a tonic follows |
| dissonance_preparation | error | section 7 list |
| dissonance_resolution | error | section 7; the resolution may come after a hold or ornament |
| chord_incomplete | error / warning | third (or 6, or dissonance) missing in 3-4 voices: error; missing fifth: info |
| weak_dissonance | error / warning | suspension weaker than its resolution: error; both on weak beats of 3/4: warning |
| block_signature | error | bass degrees (and top degrees if fixed) of each block span equal a variant in EXAMPLES.md |
| block_join | error | class table, section 5 |
| cadence_position | error | every cadence goal starts on slot 0 |
| final_cadence | error | perfect authentic, home key, 1 in bass and top; last event fills the last frame bar (or a coda follows) |
| opening_key | error | 9.1 |
| modulation_pivot | error | pivot triad diatonic in both keys, link sounds the new leading note |
| modulation_confirmed | error | 6.4.1 |
| modulation_return | error | home key in the last quarter |
| key_span | warning / info | related keys and the home before them at least 4 frame bars (2 in short pieces); nothing drilled there: info |
| accidentals | error | every note belongs to the local key (6, #6, 7, #7 in minor) or to the tones of a block that lists it, or is a legal passing/neighbour note |
| coverage | error / warning | a selected block that is neither present nor in `plan.dropped`: error; dropped: warning |
| drill_count | warning | section 9.4 |
| drill_variety | warning | identical repetition of a drilled block |
| settings_match | error | key, metre, bars, voices, targets as requested |
| imitation | error | answer repeats the solo exactly in steps and rhythm |
| diminution_present | warning | `dim_bass` selected but under half of the drilled blocks divided |
| similar_leaps, cross_relation, unison | warning / info | section 7; cross relations between all pairs of voices |
| ornament | error | an ornament must not turn the step into a cadence's 1 into a leap |
| top_line | warning / info | from 12 frame bars: range of less than a sixth; more than half repeated notes |
| drill_form | warning / info | openings that cannot open, octave never whole, no coda for a selected pedal |
| sequence_model | warning | the top voice keeps its intervals over the bass in falling fifths and Romanesca |

`rulesRun` lists all ids that were evaluated. Tests: the fixture has no error; for every error rule at least one damaged copy of the fixture (or a small hand-made exercise) that triggers exactly that rule and one near miss that does not.

## 13. MusicXML

`toMusicXml(exercise, options) -> string`; defaults `{realisation:'full', figures:'full', degrees:true, blockLabels:true, keyLabels:true}`. MusicXML 4.0 partwise, one part "Partimento", tempo as `<sound tempo>` in quarters per minute and a metronome mark.
- `realisation: 'none'`: one staff, bass clef, only voice B. `'guide'`: two staves, S and B. `'full'`: two staves, all voices. The bass is always complete.
- Staff 1 (treble): S voice 1 stem up; A voice 2 stem down; T voice 3 stem down. With one upper voice omit the stem. Staff 2 (bass): voice 5. Order S, A, T, B with `<backup>`.
- `divisions` = 4 (sixteenth = 1). All printable durations are integers then.
- Note ids: attribute `id` on `<note>` = Note.id. Verified: Verovio 6.5.0 keeps them as SVG element ids.
- Accidentals: `<alter>` always; `<accidental>` when the note differs from signature and earlier notes on the same line and octave in the bar, across all voices of the staff; also a cautionary one if the same step had another alteration in the bar before in the same octave. Not on tied-over notes.
- Ties: `<tie>` and `<notations><tied>`. Beams: by beat (`METRES[m].beat`; 2/2 per half bar, 4/4 per beat).
- Rests in A and T while the voice pauses: written for full bars, `print-object="no"` otherwise.
- Figures: `<figured-bass>` **before** the bass note at which they start, `<duration>` = harmony length; further harmonies over the same note follow directly as more `<figured-bass>` elements before that note (tested in Verovio: position by accumulated duration). If a harmony starts at a later (diminished) bass note, place it before that one. Accidentals as `<prefix>`: sharp, flat, natural, sharp-sharp, flat-flat; accidental alone = `<figure><prefix>` only. `sparse`: only dissonances, 6/4 and altered figures.
- Degrees: `<lyric number="1">` on the bass note at each harmony start with a new bass, text = degree with sharp or flat sign, local key; at a pivot "1=4" (old=new).
- Block labels: `<direction placement="above">` words at the block start on staff 1 (staff 2 if one staff), drilled blocks only; key labels: direction below staff 2, "G major".
- Final barline light-heavy. Title in `<work-title>`; no composer; `<encoding><software>partimento-trainer`.
- Escape text. Same input, same string.
Tests: well-formed XML, bar sums per voice, ids complete, figures parse back to `Harmony.figures`, fixture imports in MuseScore on the command line without error (`QT_QPA_PLATFORM=offscreen <AppImage> -o runs/x.pdf runs/x.musicxml`; add `--appimage-extract-and-run` if FUSE is missing).

## 14. Interface

Two pages, Settings and Practice, switched at the top (choices made while building: `SPEC-NOTES-interface.md`). Plain, readable, keyboard operable, light and dark by system preference, no external fonts. German or English is not switchable; text in English.

### 14.1 Settings (all change `Settings`)
| Control id | Type | Options | Default |
|---|---|---|---|
| preset | select | combinations (SPEC-PRACTICE.md 11), first entry "Pick one" | none |
| tonic / mode | select / radio | `TONICS[mode]` / major, minor | C / major |
| metre | select | `METRES` | 4/4 |
| bars | radio | `LENGTHS` | 16 |
| style | radio with one-line description | `STYLES` | strict |
| difficulty | range 1-5 | | 2 |
| tempo-auto, tempo | checkbox, number 30-200 | | auto |
| block-`<id>` / weight-`<id>` | checkbox / select 1 little, 2 normal, 3 much | grouped by `GROUPS`; hint and difficulty shown | see DEFAULT_SETTINGS |
| blocks-all-`<group>`, blocks-none | buttons | | |
| mod-enabled | checkbox | | on |
| mod-targets-`<relation>` | checkbox | `RELATIONS[mode]`, shown with the real key name, "V (G major)" | V, vi |
| mod-count | select | auto, 1-5 | auto |
| voices | radio | 2, 3, 4 | 4 |
| position | select | auto, 1 octave on top, 2 third on top, 3 fifth on top | auto |
| hand-span | select | octave, ninth, tenth | ninth |
| bass-diminution | select | style, none, light, full | style |
| upper-diminution | select | style, none, light, florid | style |
| pace | select | auto, flowing, broad | auto |
| closing | select | auto and four cadences | auto |
| seed, new-seed | number, button | uint32 | random at first start |
| generate | button | | |
| settings-export, settings-import | buttons | JSON file | |
Changing any setting unselects the preset. A preset is merged as described in constants. Choosing a style proposes its first metre and its number of voices only if the user has not touched those controls.
**Dependencies**: call `normaliseSettings` on each change; show `issues` next to `control` and in a summary (`aria-live`). Do not silently change controls: show the normalised value and the message. Disable: blocks with severity `block_mode`; mod-* when modulation is off; counts above `formFor(F).foreignKeys[1]`; 6/8 with 8 bars. Show "x of y building blocks for this length" from `formFor(F).maxBlocks`.
"Generate" keeps the seed; "New exercise" (`new-exercise`) draws a new seed (only here `crypto.getRandomValues`) and generates. Settings and view are kept in `localStorage` (`partimento-trainer/v1`), inside try/catch; also in the URL hash `#s=<base64url JSON>` for sharing. The hash describes the exercise that is shown (`shown`: its settings, key and upper voices), even if the settings page has changed since.

### 14.2 View (never changes the exercise)
`DEFAULT_VIEW`. Ids: view-realisation (none "bass only", guide, full), view-figures (none, sparse, full), view-degrees, view-blocks, view-keys, play-bass, play-realisation, play-metronome, play-countin, play-loop, play-speed (0.4 to 1.5), play-reveal (off; "bar": hide the realisation of a bar until the bar has been played once, so that the student plays first).
A change rerenders the score from the same Exercise. Exports: download-musicxml (current view), download-midi (optional), print.

### 14.3 Animation
`buildTimeline(exercise, {speed, countIn, metronome}) -> TimelineEvent[]` in timeline.js, pure, seconds from start, sorted by t; at equal t the order is noteOff, bar, beat, key, block, harmony, noteOn. Tied notes give one noteOn at the first and one noteOff at the last note; highlighting still visits each tied note through its own start. Seconds per quarter = 60 / (bpm * beat) / speed.
Player state: stopped, counting, playing, paused. Buttons play, pause, stop; Space toggles, also after a mouse click on any control; click on a note starts from its bar; loop over the piece or a clicked block. Clock = `AudioContext.currentTime`; schedule 200 ms ahead; draw in `requestAnimationFrame` from the same clock.
On screen: sounding notes get class `on`, their block label and a lane under the score with coloured block spans and key spans show the current position; the panel "Now" shows key, degree, figure, block name and hint; at a pivot "1 of C = 4 of G". The page scrolls to the current system. `prefers-reduced-motion`: no smooth scrolling. Colour is never the only sign.
Audio: Web Audio, one tone per note, upper voices softer than the bass; computed or recorded (SPEC-PRACTICE.md 8).
Below the score: checker summary ("No errors, 2 warnings", expandable list; click marks the notes).

### 14.4 Score
Verovio toolkit script `node_modules/verovio/dist/verovio-toolkit-wasm.js` as a **classic** inline script, start in `verovio.module.onRuntimeInitialized`. Tested here: works from `file://` in headless Chromium, 8 MB. Bundling `verovio/wasm` through esbuild as a module did not work. Options: `{pageWidth, scale: 40, adjustPageHeight: true, breaks: 'auto', header: 'none', footer: 'none'}`; pageWidth from the container; rerender on resize (debounced). Loads once.

## 15. Build
`node tools/build.mjs`: esbuild bundles `src/ui/main.js` (`iife`, minified, charset utf8), then inlines CSS, Verovio and bundle into `src/ui/index.html` at `<!--CSS-->`, `<!--VEROVIO-->`, `<!--APP-->`. Insert with a function replacer (the code contains `$`), and escape `</script` as `<\/script` and `<!--` as `<\!--` inside scripts. Result `dist/partimento-trainer.html`: no `http` request at run time. Test: headless Chromium opens it from `file://`, generates with three presets, note count in the SVG equals the exercise; screenshots go to `runs/`.

## 16. Done means
1. `npm test`, `npm run validate:patterns` and `npm run build` pass.
2. `npm run soak -- 500`: at least 99 % without checker errors, every block seen in every allowed mode, metres all covered.
3. All presets give an exercise without errors in all 24 keys with seeds 1 to 5.
4. A fixture and three generated exercises import into MuseScore.
