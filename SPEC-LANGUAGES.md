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

Chromatic lines inside a functional frame. Most baroque blocks stay available. Blocks of this language have the idiom `chromatic`: a leading note may slide down by semitone, a bass under a 4/2 chord may rise, and the passing sevenths of the omnibus need no preparation.

| Block | Pattern | Trains |
|---|---|---|
| `rom_aug6` | flat 6 with an augmented sixth to six-four and dominant | German sixth, four voices |
| `rom_neapolitan` | flat 2 on top over 4 | Neapolitan sixth |
| `rom_thirteenth` | top 5-4-3-1 | the 3 over the dominant seventh falls to 1, four voices |
| `rom_minor_plagal` | top 5-6-flat 6-5 | minor subdominant in major |
| `rom_omnibus` | bass rises 5 to 1 by semitones, top falls | two voices stay, four voices |
| `rom_ctdim` | diminished seventh over a held 1 | common-tone neighbour |
| `rom_mediant` | 1 to flat 6 or major 3 and back | a held common tone |
| `rom_dominants` | falling fifths of sevenths | thirds and sevenths slide |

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
- For baroque settings nothing changes. A comparison of 28 pieces before and after gave identical notes.

## 7. Adding a language or a block

1. Entry in `LANGUAGES`, blocks in `catalogue.js` (`languages`, `idiom`, `minVoices`, `closes`, `confirms`, `coda`), patterns in `pattern-languages.js`, styles and presets in `constants.js`.
2. `npm run validate:patterns`, `npm run examples`, `node src/check/make-signatures.mjs`, `npm run build`.
3. `node tools/batch.mjs 400 0 4 <language>`, then the tests in `tests/languages/`.
