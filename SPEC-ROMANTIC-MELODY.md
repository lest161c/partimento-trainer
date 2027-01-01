# The melody of the romantic language

Supplement to `SPEC-LANGUAGES.md` section 4. Only `settings.language === 'romantic'` is touched. Figures and weights are general textbook idioms and own decisions **[D]**; no passage of a real piece is used.

## 1. The frame stays

The hand position (`voicing.js`) or the fixed guide of a block gives the top voice one note in every harmony: the **frame**. A student who drills a block still finds it: the frame note begins its harmony, or follows at once the appoggiatura that leans on it. Only after it may the line move. In the exercise such a note carries `frame: true` (`types.d.ts`), except where it is only held over from the harmony before.

## 2. Where it is made

| File | Task |
|---|---|
| `src/shared/cantilena.js` | rhythm from motifs, pitches as the cheapest path, arch of the piece. Knows neither engine nor realiser |
| `src/shared/ornaments.js` | turns, neighbours, chromatic steps, a trill |
| `src/engine/top-line.js` | hands it the harmonies of a plan; keeps the plain voice if the result breaks a rule. `engine/index.js` compares four realisations by their frames and lets only the best three sing |
| `src/realise/top-line.js` | the same line over the other voicings of an exercise |

`planDiminutions` still divides the bass, but no longer the top voice of this language.

## 3. Rhythm

- Every kind of phrase (motif letter of the form, otherwise a a b a in phrases of four bars) has an **opening bar** and an **answering bar**, drawn from the lists `OPEN` and `ANSWER`: long-short, dotted, syncopated, upbeat, broken chord upwards, turn. Bar 3 takes up bar 1.
- The **last bar** holds the goal, breathes and has an upbeat into the next phrase (`CLOSE`). The upbeat lies below its goal.
- **Tempo** decides: a motif is likelier the nearer it is to 2 notes a second (4.5 when rich, and then more strictly); nothing shorter than 0.17 seconds (0.12). So a waltz at 152 has quarters and eighths, a nocturne at 52 has groups of six sixteenths.
- Harmonies that begin between two attacks add one, or are bridged by a tie if the note stays.
- What returns has the rhythm and notes of the first time. With `returns: 'varied'` its longer notes are divided. From the third time on the second half of a phrase goes its own way, so that the same close is not heard again and again. What is heard six times is varied the fourth and the sixth time **[D]**. Where a known chord lasts longer than before, or the hand moves in it at another moment, at least the rhythm returns.
- Over a ground each variation has a **density** (`GROW`): 3, 5, 8, 11 notes in a bar of 6/8, spread over the variations there are, in waves of steps; the last variation is calm again. Each variation has one figure, which moves from chord to chord; leaving it costs more than elsewhere, and no wide leap is asked for there.
- **Nocturne, song and romance** (`SINGING`) hold a note of a dotted quarter or more, a half bar where the chord allows it, on the first or third beat of at least every second bar, and have at most one group of sixteenths in a bar. Only a varied return may flow for two bars. Ornaments leave the held part of a note alone.
- **Waltz**, **mazurka** and **funeral march** (`settings.genre`) have rhythms of their own (`GENRE`): plain long notes beside moving bars; a dotted beat with the weight on the second or third; a dotted stride without runs of sixteenths. In the two dances the third bar of a phrase has a second rhythm, the second A ends differently (`other`), and the middle part is aimed lower **[D]**.
- One or two **wide leaps** per phrase, up to three when rich, are asked for in a harmony that stands long enough.

Triplets against eighths are not written: the notation of an exercise has no tuplets **[D]**. Groups of three and six occur in 6/8 and 12/8.

**What the way of playing asks for** (`TUNES`, by `tune` in `src/figuration/scenes.js`) **[D]**: so many notes in a bar (`plain`, `song`, `legs`, `late`), or rhythms of its own: `still` (long notes over a moving accompaniment), `sighs` (pairs with the weight on the first note), `march`, `hymn`, `dotted`, `slow_waltz`, `running`. Tunes marked `bare` get no ornaments and no closes in notes shorter than a sixteenth.

**Upbeat** **[D]**: a real incomplete bar would move every form, drill and block by a part of a bar. So the accompaniment begins on the beat, and the melody enters late in the first harmony and leads into the next one (`exercise.upbeat` = the moment of entry). Phrases that bring the first one back unchanged begin in the same way.

**End** **[D]**: in the bar before the last the melody has its harmonies and at most one more note, and the last close takes the calmest formula that fits.

## 4. Pitch

For each attack all possible notes are listed: frame, chord notes, scale, semitone neighbours of chord notes, and, at the beginning of a harmony, notes leaning on the frame. The cheapest path is found with a look at three notes at a time. What the prices say:

- a leap of a sixth or more upwards is followed by a step down; two leaps in one direction stay within a chord;
- a dissonance is reached by step and left by step, or it leans: reached by leap, longer or accented, resolved by step the other way;
- chromatic notes move on by a semitone into the chord; in minor the raised 6 and 7 rise, the natural ones fall;
- a held note that has become foreign to the new chord is a suspension of the line; its role is `appoggiatura`, tied. `suspension` stays the word for suspensions of the pattern;
- no parallel fifths or octaves with any voice at any attack, no leading note doubled, as far as there is another note;
- the last step from a dominant into 1 stays a step, and the goal of the closing cadence has no appoggiatura;
- **one high point** between 50 and 85 per cent, best near 70: above every other note, struck once, on a beat and a beat long. It is reached by a fourth at most, over notes that rise through the two bars before it, and left by step, or by a third where no place offers a step. A frame, a chord note or a leaning note can carry it. The best places are tried until the line reaches one; it carries `summit: true` (`types.d.ts`) for the marks of expression. If none can be reached, the line stays near its frames instead of leaping to a top that sticks out. Music that comes back later is avoided, since its return would reach as high. A return may carry the high point itself: in that one harmony it leaves its model, after its first note, so that it is still recognised;
- the high point does not stand in the coda, over a ground not in the calm last variation, and rather not where a known phrase begins (the last variation is aimed an octave lower, so that the one before stands out **[D]**);
- the line stays a tone below the top of the range (84 of 86), so that a piece can be moved up **[D]**;
- it keeps clear of the alto: unisons and overlaps cost more than a leap;
- a chromatic note leads only to a tone that the harmony names, not to one that only a second hand position brings (the checker accepts what either the pattern or the harmony names);
- a seventh that a sinking line brings is preceded by the note a semitone above it;
- notes below E flat 4 cost more, because they drown in the chords of the left hand;
- a raised 6 in minor leads to the raised 7, unless the chord holds it.

Pieces from a combination (`settings.idea`) follow more rules; other pieces keep the whole compass and their leaps:

- the tune lies higher (`compass`: the arch begins at A4, notes below it cost more), since the chords of the left hand fill the octave below;
- a note outside the chord waits for its step a beat at most, two in slow time (up to 66) and in waltz and mazurka (`longest`);
- no leap of a sixth or more there and straight back, also where the top is held first;
- a phrase that is heard a second time turns elsewhere in its second half (`turns`);
- the finished line is looked at as a whole (`restless`): two notes in turn for a bar or longer, a fifth or more there and straight back, a bar that lies a sixth above the one before within a part, a highest note in the first quarter. The notes in question become dearer and the line is sought anew around them, up to four times; the calmest line that keeps its high point stays;
- the high point is not reached by a jump of the whole line: its price rises where it lies more than a ninth above the bar before (`summits`);
- every piece looks for a high point, at difficulty 1 as well, where the version with a range of an octave is preferred (`compose`, `generate`);
- there is no written-out trill before the close, and the bar before the last one moves at least once;
- among versions the one wins that has a high point and does not lie among its chords (`sunken`: more than a third of the notes below B flat 4).

`rom_old_new` has one pointed motif of two bars for the whole piece (`TUNES.legs`), which begins on the first beat and is struck in every leg of the sequence, also on repeated notes. What a close puts in the place of the tune is a matter of the figuration (`src/figuration/closes.js`); `tests/helpers/tunes.mjs` measures both the composed and the played tune.

What each combination promises (the named pattern, and where it is heard) is data in `src/shared/heard.js`; the planner prefers plans that keep it and draws again up to five times. In print the tune has one slur for each phrase or half phrase (`src/xml/slurs.js`), and far keys are written with the fewer signs (`src/xml/spelling.js`).

`flatness` weighs what a melody lacks: the high point, a range of 19 semitones, wide leaps. `compose` uses it to choose among three sung realisations, `generate` among attempts: two for a romantic piece, up to four more if the high point is missing, twelve if a wished pattern is.

The hand position follows an arch as well (`archOf`): it rises to about two thirds of the piece, with a small arch per phrase, and keeps the melody apart from the alto.

`upperDiminution`: `none` leaves the plain frame; `light` is simple; `florid`, or `style` from difficulty 4, is rich. `style` at difficulty 1 is plain.

## 5. Ornaments

`src/shared/ornaments.js` divides notes of the finished line into the smallest value the tempo allows: **turn**, **lower neighbour** a semitone below (at the beginning or the end of the note), a **chromatic step** between two notes a whole tone apart, and, when rich, a **trill** on the last long note before the goal. The first and last pitch of a note stay, no other voice moves meanwhile, a seventh is not ornamented before it falls, and a foreign note always leads by a semitone into a note that sounds. Two in a varied return, three if the line is rich; otherwise at most one, or two if it is rich and nothing returns varied; what returns unvaried has the ornaments of its model. The way down from the high point is chromatic where whole tones allow it. If an ornament gets in the way of another voice, the line is used without ornaments.

## 6. What the checker allows

Only for the soprano of this language; everything else is judged as before.

| Rule | Allowed | Condition |
|---|---|---|
| `range` | up to D6 (86) instead of A5 | |
| `melodic_leap` | rising minor seventh | falls back by step at once |
| `melodic_leap` | sixth without a warning | falls back by step (falling ones: by a third at most), or both notes in one chord |
| `melodic_leap` | two leaps in one direction spanning a seventh or ninth | all three notes in one chord |
| `accidentals` | note foreign to key and pattern | at most one slot long, moves by a semitone and a step into a note of the chord then sounding |
| `hand_span` | up to two octaves above the lowest upper voice, a twelfth above the next | no other upper voice is struck at that moment: the pedal holds the chord |

`tests/engine/verify.js` mirrors range, seventh, chromatic note and hand in the same bounds.

In the realiser a leading note may slide down a semitone inside chromatic blocks (`search.js`). Before, a piece with `rom_dominants` had no other voicing at all.

## 7. For later layers

- Take the frame, not the first note, as the top note of a chord: the first may be an appoggiatura.
- Within a harmony the line can dip below its frame, down to the alto. An accompaniment that uses the space of the alto has to stay below the **lowest** note of the soprano in that harmony.
- The soprano may rest.
