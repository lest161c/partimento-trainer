# The melody of the romantic language

Supplement to `SPEC-LANGUAGES.md` section 4. Only `settings.language === 'romantic'` is touched. Figures and weights are general textbook idioms and own decisions **[D]**; no passage of a real piece is used.

## 1. The frame stays

The hand position (`voicing.js`) or the fixed guide of a block gives the top voice one note in every harmony: the **frame**. A student who drills a block still finds it: the frame note begins its harmony, or follows at once the appoggiatura that leans on it. Only after it may the line move. In the exercise such a note carries `frame: true` (`types.d.ts`), except where it is only held over from the harmony before.

## 2. Where it is made

| File | Task |
|---|---|
| `src/shared/cantilena.js` | rhythm from motifs, pitches as the cheapest path, arch of the piece. Knows neither engine nor realiser |
| `src/engine/top-line.js` | hands it the harmonies of a plan; keeps the plain voice if the result breaks a rule. `engine/index.js` compares six realisations by their frames and lets only the best two sing |
| `src/realise/top-line.js` | the same line over the other voicings of an exercise |

`planDiminutions` still divides the bass, but no longer the top voice of this language.

## 3. Rhythm

- Every kind of phrase (motif letter of the form, otherwise a a b a in phrases of four bars) has an **opening bar** and an **answering bar**, drawn from the lists `OPEN` and `ANSWER`: long-short, dotted, syncopated, upbeat, broken chord upwards, turn. Bar 3 takes up bar 1.
- The **last bar** holds the goal, breathes and has an upbeat into the next phrase (`CLOSE`). The upbeat lies below its goal.
- **Tempo** decides: a motif is likelier the nearer it is to 2 notes a second (3.4 when rich); nothing shorter than 0.17 seconds (0.12). So a waltz at 152 has quarters and eighths, a nocturne at 52 has groups of six sixteenths.
- Harmonies that begin between two attacks add one, or are bridged by a tie if the note stays.
- What returns has the rhythm and notes of the first time. With `returns: 'varied'` its longer notes are divided. Over a ground each variation has its own motif, up to the fourth ever livelier.
- One or two **wide leaps** per phrase, up to three when rich, are asked for in a harmony that stands long enough.

Triplets against eighths are not written: the notation of an exercise has no tuplets **[D]**. Groups of three and six occur in 6/8 and 12/8.

## 4. Pitch

For each attack all possible notes are listed: frame, chord notes, scale, semitone neighbours of chord notes, and, at the beginning of a harmony, notes leaning on the frame. The cheapest path is found with a look at three notes at a time. What the prices say:

- a leap of a sixth or more upwards is followed by a step down; two leaps in one direction stay within a chord;
- a dissonance is reached by step and left by step, or it leans: reached by leap, longer or accented, resolved by step the other way;
- chromatic notes move on by a semitone into the chord; in minor the raised 6 and 7 rise, the natural ones fall;
- a held note that has become foreign to the new chord is a suspension of the line; its role is `appoggiatura`, tied. `suspension` stays the word for suspensions of the pattern;
- no parallel fifths or octaves with any voice at any attack, no leading note doubled, as far as there is another note;
- the last step from a dominant into 1 stays a step, and the goal of the closing cadence has no appoggiatura;
- **one high point** between 50 and 85 per cent, best near 70: a chord note above every frame, struck once; all other notes stay below it. The five best places are tried until the line reaches one. Music that comes back later is avoided, since its return would reach as high. A return may carry the high point itself: in that one harmony it leaves its model and rises above it, after its first note, so that it is still recognised.

The hand position follows an arch as well (`archOf`): it rises to about two thirds of the piece, with a small arch per phrase, and keeps the melody apart from the alto.

`upperDiminution`: `none` leaves the plain frame; `light` is simple; `florid`, or `style` from difficulty 4, is rich. `style` at difficulty 1 is plain.

## 5. What the checker allows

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

## 6. For later layers

- Take the frame, not the first note, as the top note of a chord: the first may be an appoggiatura.
- Within a harmony the line can dip below its frame, down to the alto. An accompaniment that uses the space of the alto has to stay below the **lowest** note of the soprano in that harmony.
- The soprano may rest.
