# Renaissance motet: supplement to SPEC.md and SPEC-LANGUAGES.md

A motet is not a chain of building blocks. It is composed phrase by phrase: each phrase has a motif that passes through all voices, cadences are made by any two voices, and the next phrase begins before the last has ended. **[D]** marks our own decisions. No passage of a real piece is used. No authenticity is claimed.

## 1. What the rules rest on

Read and measured for this file: 77 mass movements and one motet (Sicut cervus) by Palestrina; two motets of 1582 (in string arrangements) and madrigals by Monteverdi; two motets and the small concertos by Schütz; twelve motets, bicinia and about 200 chorale settings by Praetorius. Thin: Schütz's motets, the E mode, Palestrina's motets as opposed to masses. The scores are not part of the repository.

## 2. Notation

Values are halved **[D]**: a written bar (2/2 or 4/4) is one breve. Written quarter = minim (the beat), half = semibreve, whole = breve, eighth = quarter. All values below are written values.

## 3. Choice

Form `points` in the Renaissance language (`isMotet` in `src/shared/motet.js`); genre Motet sets it. 12, 16, 24 or 32 bars, 3 or 4 voices. `settings.motet = { churchMode, manner }`. `exercise.key.mode` is only the third over the final; `exercise.churchMode` names the mode, `exercise.fifths` is its signature. Older links with another form keep the older kind of piece.

## 4. Rules, manner Palestrina

E = essential, an error if broken; T = target, measured over many pieces.

1. E Plan by phrases. 12 bars: one point, 6 to 7 entries; 16: one point of about 8 or two of 4 to 5; 24 to 32: two to three points, one of which may be a block passage. New motif for each point; no bar returns in all voices.
2. Motif: 5 to 9 notes, first note half or whole (dotted half possible), second equal or shorter, eighths late; mostly steps with one characteristic leap of a third to a fifth. Then a free continuation.
3. E Entries one voice at a time (a pair may enter 2 beats apart). Distance at an opening 2, 4, 6, 8 or 12 quarters, odd ones only later. On the unison or octave, fifth or fourth of the first entry. Exact in rhythm and steps for 4 to 12 notes, one interval may be altered by a step (tonal answer).
4. E A voice rests before it enters again (1 beat to 1.5 bars). A voice never falls silent without a phrase ending, and returns with an entry.
5. E The voices already singing go on in free, mostly stepwise counterpoint; they do not stop or strike together with the entry.
6. T Voices sounding in four parts: 4/3/2/1 for 49/38/11/3 % of the time. All sounding voices attack together on about 30 % of the beats; some voice attacks on about 90 %.
7. Overlap: at two of three inner cadences a voice enters within 1.5 bars. Usually none or one voice stops. A full stop only before a block passage, at most once.
8. Cadence: cantizans 8-7-8 with a prepared suspension on beat 1 or 3, resolved a beat later, with tenorizans 2-1, in any two voices; bass 5-1 may be added. First cadence after 4 to 10 bars, then every 3.5 to 9.5. Degrees: `CHURCH_MODES[..].cadences`, not all on 1.
9. E Melody: steps 75 %, repeats 6 %, thirds 10 %, fourths 5 %, fifths 3 % (T); no tritone, seventh, major sixth, falling minor sixth, no two chromatic semitones in a row. After a leap of a fifth or more the line turns back (T 84 %). Range of a voice 12 to 16 semitones.
10. T Values: quarter 37, eighth 25, half 23, dotted quarter 7, whole 3, dotted half 2, sixteenth 1 %. About 6 % syncopated notes.
11. E Eighths move by step; no leap up from an accented eighth. Sixteenths only in pairs that ornament a resolution.
12. E Dissonance only as prepared suspension (preparation at least a quarter; resolution down by step after a quarter, or after an eighth), weak passing eighth, weak lower neighbour, cambiata, anticipation, passing quarter on beat 2 or 4 (rare). The fourth against the lowest voice is a dissonance. Suspensions 0.5 to 0.6 a bar.
13. E No parallel fifths, octaves, unisons between any two voices.
14. At most three sixth chords in a row, on quarters; triads to sixth chords about 4:1.
15. Ficta: leading notes in cadences on 1, 4, 5 of the mode where they are a half step short (never in the Phrygian clausula), major third in the last chord, the flat that avoids a tritone. About 0.7 a bar at most.
16. E End: last cadence 1 to 2 bars before the end, then one voice holds the final while the others make a plagal turn. Last chord with major third, or open fifth; never a minor third.

## 5. Manners

- `monteverdi` (1582): a motif of its own for every phrase, 4 to 6 notes, entries 2 to 6 quarters apart (mostly 4 to 6), a new point every 4 to 6 bars, 3 to 4 entries each; 12 bars: two or three points, 32 bars: five to seven. A formal close after about every other point, the others only overlap; at least one in ten bars. Counterpoint as for Palestrina; the liberties of the madrigals are left out. One point in every piece is for two voices against one, or pair against pair: the pair enters together in thirds, sixths or tenths (every phrase in the motets of 1582 goes through all three voices; the grouping is ours **[D]**, from the changing groups of his later pieces). From 16 bars on most pieces have one inner phrase of three to four bars that all voices declaim together, after a close. In four parts one voice may leave out a later motif. Moderate certainty: two motets, in arrangements.
- `schuetz`: the motifs are written as he writes them, written quarter = his crotchet **[D]**, not halved as the other two manners; eighths are the shortest syllables (his run to quavers and shorter: lengths and distances as a whole lie between his values and halved ones). Motifs from speech patterns (5 to 7 syllables, one accent with the leap or the highest note), repeated notes 25 to 35 %. Either all voices singly, 1 to 3 quarters apart, or groups: pairs in thirds, sixths or tenths against each other, 2 to 4 quarters apart (2 to 6 at the opening); two entries at the same moment are such a pair. E The first two voices that sound together have the final below, and the second comes within a bar. Every statement answers the one before at the fourth or fifth (from the second point on it may go on round the circle), no voice enters three times on the same note, more than two voices are wanted from the third statement on, and no voice is alone for a bar once three have entered. From 16 bars on about six in ten pieces have two to four calls: a few syllables in full triads, then a common quarter rest; they climb or fall by step, go round the circle of fifths, or ask and answer on one root; each closes from the fifth or the fourth or stays on one triad; in four parts a high and a low group of three may take turns. Another part of the longer pieces has a passage in plain declamation instead. Last close 2.5 to 3 bars before the end, runs in contrary motion over the held bass. In both manners no upper voice leaps a sixth or more after the last close. Moderate certainty: two motets and his concertos.
- Liberties of Schütz, at most three, marked in `motet.liberties` as `{ note, kind }`: `chromatic_step` (C C# D) and `diminished_fourth` (F C# D) on the way to a leading note, `restruck_suspension` (a suspended note struck again with a new syllable). The checker finds them in the notes and compares: one that is not marked, or marked but not there, is an error, as is a fourth one or any in another manner.
- `praetorius`: a motet over a tune, as in the Musae Sioniae. The tune is newly made for every piece (`src/motet/tune.js`): 2 to 4 lines, one note to a syllable, mostly steps, authentic or plagal; every line begins differently, closes by step on a long note, the last one on the final. Each line then has one treatment (`src/motet/chorale.js`), never the same twice in a row: `points` (its beginning imitated, one voice sings it to the end), `before` (its beginning in the short values, then the whole line in one voice in values twice as long), `firmus` (long notes from the start), `rise` (four notes three times, each time a step higher or lower, answered closely, then the end of the line), `chords` (tune in the soprano). At least one line is in long notes; the last one always is, and its last note is held under or over a plagal turn. If the tune has fewer lines than the length needs, a line returns in another treatment.
- Facts of this manner: `motet.tune` (lines in steps against the final and in lengths), `motet.cantus` (voice, line, factor, notes), and for every point `line`, `treatment`, `rise`. The checker reads the notes against them (`tune`, `cantus_firmus`, `tune_head`). Against Palestrina it allows: a voice with the whole line counts as taking part; one of four voices may leave out a beginning; up to 40 % repeated notes; the rising motif may enter on any degree. Values **[D]**: long notes twice the short ones (he also has three and four times), at most one voice in long notes at a time.

## 6. Exercise

`notes` as always. `harmonies`: read from the sound on beats from the second entry on, contiguous to the end, bass = LOWEST SOUNDING voice, `figures` with the signature of the mode. Before that notes have role `solo` and harmony null. `blocks`: one per point ("Point 1") and per cadence ("Cadence on A"), `id: ''`. `keys`: one span. `form.sections`: contiguous, one per point, letters "1", "2". `lowest`: the lowest sounding voice, for practice. `motet`: `MotetFacts` in `types.d.ts`; the checker verifies them against the notes. `plan`: `{ frameBars, items: [], dropped: [] }`.
