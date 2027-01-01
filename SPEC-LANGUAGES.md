# Harmonic languages: supplement to SPEC.md

`SPEC.md` describes the baroque core. This file describes what the three other languages add, and which rules they relax or tighten. Notation as in SPEC section 3. Our own decisions are marked **[D]**. As there, no authenticity is claimed: a language here is a set of drill patterns and rules, not a portrait of a period. All patterns are newly written out; none is copied from a work.

## 1. Sources

The sources below were consulted mostly through search summaries, not read in full. The exact voicings, rhythms and level numbers are **[D]**.

- Clausulae: [Clausula (music)](https://en.wikipedia.org/wiki/Clausula_(music)), [Essays on Music](https://essaysonmusic.com/?p=28133), [R. T. Kelley](https://robertkelleyphd.com/home/clausula.htm).
- Grounds: [Passamezzo moderno](https://en.wikipedia.org/wiki/Passamezzo_moderno), [SFCM handout on ostinato and variation](https://sfcm.edu/sites/default/files/sfcm-theory/analysis_lectures/24_variation/ostinato_and_variation.pdf) (folia).
- Omnibus: [Open Music Theory](https://viva.pressbooks.pub/openmusictheory/chapter/the-omnibus-progression/), [Omnibus progression](https://en.wikipedia.org/wiki/Omnibus_progression).
- Parallel chords, ninths, colour: [Music Theory for the 21st-Century Classroom](https://musictheory.pugetsound.edu/mt21c/Impressionism.html), [Parallel harmony](https://en.wikipedia.org/wiki/Parallel_harmony).
- Everything else (German and Neapolitan sixth, dominant thirteenth, common-tone diminished seventh, chromatic mediants, added sixth, dominant eleventh) is general textbook knowledge.

Related: [En blanc et noir](https://www.youtube.com/@en-blanc-et-noir), a channel on improvising in historical styles with partimento at its centre. It is a pointer for the user. No pattern here was taken from its videos, and the patterns were not checked against them.

## 2. What a language is

`settings.language` is `baroque` (default), `renaissance`, `romantic` or `impressionist`. Settings without the field are read as baroque, or as the language of their style. `src/shared/languages.js` holds for each language:

- `shares`: baroque blocks it keeps using. Its own blocks name it in `catalogue.js`.
- `defaultBlocks` and `closings`: the first selection, and the cadences that may end a piece.
- `openingLeadingNote`, `closingLeadingNote`: whether the first and last cadence need one.
- `preparedOnly`: every seventh must be prepared.

Blocks and styles of another language are taken out of the settings with a message. If a block needs more voices than chosen, the number of voices is raised with a message.

## 3. Renaissance

This chapter describes pieces made of blocks. Motets from points of imitation have a composer, a checker and rules of their own: SPEC-MOTET.md. The recipe "Broad phrases with clausulae" (`ren_motet_plan`, once "Motet") stays with blocks, because a recipe names the blocks that open, go on and close, and a motet has none.

Triads and sixth chords; dissonance only as a prepared suspension. Links to other keys use a triad or sixth chord with the new leading note, never a dominant seventh.

| Block | Pattern | Trains |
|---|---|---|
| `ren_tenor` | bass 2-1, 7-6 above | tenor clausula in the bass |
| `ren_basis` | bass 5-1, 4-3 above | bass clausula; the last cadence |
| `ren_plagal` | 4-1 under a held 1 | plagal close, also as Amen after the end |
| `ren_landini` | top 7-6-1 | under-third cadence, at most three voices |
| `ren_fauxbourdon` | falling sixth chords | three voices **[D]**: the fourth voice rests |
| `ren_antico`, `ren_moderno`, `ren_folia` | grounds in the bass | nine harmonies, compact or broad |

**[D]** In pieces made of blocks the keys stay major and minor, although the period used church modes. Only motets have those.

## 4. Romantic

Chromatic lines inside a functional frame. Most baroque blocks stay available. Blocks of this language have the idiom `chromatic`: a leading note may slide down by semitone, a bass under a 4/2 chord may rise, and the passing sevenths of the omnibus need no preparation. The patterns are stock progressions of general textbook knowledge; which variants, voicings and rhythms are offered is **[D]**.

**Openings** (`use: opening`). Each has several top lines and basses, so that pieces do not begin alike.

| Block | Pattern | Trains |
|---|---|---|
| `rom_round` | bass 1-6-4-5(-1), four different tops | the songful frame, closed or resting on 5 |
| `rom_climb` | bass 1-2-3-4-5-1 | 4/3 over 2 between 1 and its sixth chord |
| `rom_inner` | major 5-#5-6, minor 8-#7-7-#6 over a held 1 | one voice creeps, the others stay |
| `rom_sigh6` | flat 6 (major) or 6 (minor) to 5 over 1 | the sigh, also as 4/2 and 6/5 before 1 |
| `rom_away` | begins with the dominant of 5, the supertonic 6/5 or a dominant ninth | the tonic as goal, not as start; three voices |
| `rom_ctdim` | diminished seventh over a held 1 | common-tone neighbour |

**Turns**

| Block | Pattern | Trains |
|---|---|---|
| `rom_omnibus` | bass rises 5 to 1 by semitones, top falls | two voices stay, four voices |
| `rom_creep` | bass falls 1 to 5 by semitones | the chord above stays or gives way one voice at a time, four voices |
| `rom_dim_chain` | three diminished sevenths over #4-4-3 | every voice sinks by semitone, four voices |
| `rom_mediant` | 1 to flat 6 or major 3 and back | a held common tone |
| `rom_dominants` | falling fifths of sevenths | thirds and sevenths slide |
| `rom_aug_dominant` | top 2-#2-3 over 5 | augmented dominant, major only |

**Cadences** (may close a piece or confirm a key)

| Block | Pattern | Trains |
|---|---|---|
| `rom_supertonic` | seventh chord on 2 with the lowered 6, as 6/5 or as 4/2 over 1 | four voices |
| `rom_thirteenth` | 3 over the dominant seventh | falls to 1, or through 2; reached from above or below |
| `rom_ninth` | 6 or flat 6 over the dominant seventh | the ninth sinks to 5, on top or inside |
| `rom_dim_dominant` | diminished seventh over the raised 4 | alone or in the chromatic bass 4-#4-5 |
| `rom_aug6`, `rom_french` | German; French and Italian sixth | augmented sixth over flat 6 |
| `rom_neapolitan` | flat 2 over 4 | to six-four, or straight to the dominant with flat 2-7 on top |

**Closes that are put off or drawn out**

| Block | Pattern | Trains |
|---|---|---|
| `rom_deceptive` | 5 to flat 6, then supertonic or Neapolitan and the real close | a cadence denied and made good |
| `rom_evaded` | 5 to 1 with a lowered 7, on to 4, then the real close | dominant of 4 instead of the tonic |
| `rom_sigh` | 5, then 7-2-4 over 1, then the triad | 7-8 and 9-8 above the last bass |
| `rom_farewell` | close, then lowered 7, 6, flat 6, 5 inside a held 1 | plagal afterthought as part of the close |
| `rom_minor_plagal`, `rom_afterthought` | subdominant chords or a diminished seventh round 1 | coda after the last cadence |

**[D]** Three- and four-event variants exist beside the longer ones because in 3/4 a cadence through six-four takes three bars and does not fit after a two-bar idea in a phrase of four.

**[D]** The last chord may be reached over a bass that is already at home (`rom_sigh`, `rom_farewell`, `rom_ninth/sinking_top`). The cadence is then judged by the last dominant before that bass.

### Breadth [D]

Every pattern is written with one short rhythm. `src/engine/breadth.js` derives broader ones from its harmonies by rule; a plan item names the one it uses in `layout`.

| Layout | Rhythm | For |
|---|---|---|
| `broad` | the last dominant has a bar of its own (six-four and seventh share it); in three, every other chord has a bar as well | cadences everywhere, all patterns in quick pieces |
| `roomy` | the first chord rests a whole bar, then preparation and dominant share the next one | cadences that fill a phrase of four bars; half cadences |
| `light` | two chords in the first bar, then one each | turns of four chords in three |
| `full` | in three: tonic and preparation share a bar, the dominant with its six-four has the next one | last closes of quick pieces |

- **By the bar:** a romantic piece in three with bars of up to 1.7 seconds moves about one chord a bar; up to 2 seconds, three of four seeds do. The pace `broad` asks for it at any tempo, `flowing` forbids it. Patterns over a held bass keep their rhythm, since only an inner voice moves.
- **Last close:** a cadence with tonic, preparation and dominant in one bar ends a piece only if nothing else fits. In quick pieces the last dominant with its six-four fills a bar: if the last phrase repeats an earlier one, its close is broadened, but only where the first two bars of the tune stay as they were. In 4/4 a phrase of four bars has no room for that, and the dominant stays shorter. The ground is the exception: its four bars hold the chosen blocks only with the short close. One piece in four puts the close off first (`rom_evaded`, `rom_deceptive`).
- **Openings:** if several chosen blocks can open a piece, the seed names one.

**[D]** The mediants of this section colour a key; they do not lead to a new one. The ways into other keys, also remote ones, are in SPEC-MODULATIONS.md.

## 5. Impressionist

Chords are colours. Blocks have the idiom `colour`: dissonances need neither preparation nor resolution.

| Block | Pattern | Trains |
|---|---|---|
| `imp_triads` | triads shifted with the bass | the whole hand moves as one shape |
| `imp_ninths` | dominant ninths on 4 and 5 | the same with a richer chord, four voices |
| `imp_pedal` | triads or a modal neighbour over 1 | shifting over a held bass |
| `imp_whole_tone` | augmented triads over 5 | whole-tone colour |
| `imp_sixth` | tonic with its 6 | added sixth |
| `imp_modal` | bass flat 7 to 1 | cadence without a leading note, four voices |
| `imp_eleventh` | subdominant over 5, then 1 | the last cadence, no leading note |

**Shifted chords.** `shiftsAsBlock` compares two neighbouring chords of a pattern. If all tones move by the step of the top note, the move is meant as parallel. All upper voices must then move by the same number of steps; the bass moves with them or stays. Parallel fifths and octaves are free there. Links between keys and shared baroque blocks keep the usual rules.

**[D]** Links to other keys still use a dominant seventh, so a change of key sounds more conventional than its surroundings.

## 6. Checker

- New rule `language` (`src/check/rules/language.js`), errors only: a block belongs to the language, it has enough voices, and a shifted chord keeps its shape in every voice.
- Relaxed inside `chromatic` and `colour` blocks: resolution of leading notes and dissonances, as described above; in `colour` blocks also parallels where chords shift, and parallels behind the surface.
- Tightened in `renaissance`: an unprepared seventh is an error everywhere.
- Only for blocks with the idiom `chromatic`, that is romantic ones and chromatic changes of key: a diminished seventh, and the ninth of a dominant on 5, may enter without preparation (they must still sink); a seventh is also prepared by the note a semitone above on the same step (8-#7-7); in the top voice the engine may write the diminished third flat 2-7.
- `final_cadence`: in a chromatic closing block whose last chord is held over from the chord before, the dominant is looked for before the held 1. `opening_key`: a block marked `offTonic` may open the piece off the tonic if the tonic triad sounds over 1 within two bars. A shared chord on 2 with a raised 4 counts as an approach to the dominant.
- `modulation_confirmed`: in a romantic form in three the cadence may end eight frame bars after the link instead of six, because phrases of eight bars have one cadence at their end.
- `modulation_means`: any closing cadence of the catalogue may stand before a change by common tone.
- For baroque settings nothing changes. A comparison of 28 pieces before and after gave identical notes.

## 7. Adding a language or a block

1. Entry in `LANGUAGES`, blocks in `catalogue.js` (`languages`, `idiom`, `minVoices`, `closes`, `confirms`, `coda`, `offTonic`), patterns in `pattern-languages.js`, styles and presets in `constants.js`.
2. `npm run validate:patterns`, `npm run examples`, `node src/check/make-signatures.mjs`, `npm run build`.
3. `node tools/batch.mjs 400 0 4 <language>`, then the tests in `tests/languages/`.
