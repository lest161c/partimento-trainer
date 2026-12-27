# Notes by the realiser (src/realise, src/check, src/xml)

SPEC.md stays binding. This file lists what was added or chosen where it is silent or contradicts the task split.

## Realiser API (new folder `src/realise/`, may be imported by `src/engine`; it imports only `src/shared`)
SPEC 11 puts voicing into `src/engine/voicing.js`, and the engine has its own. `src/realise/` is independent of it and serves other realisations of a finished exercise (same bass, same figures), which the interface can offer:

```js
import { voiceEvents, alternatives, realise, realisations, diminishTop } from '../realise/index.js';
voiceEvents(events, bass, settings, rng?) -> Pitch[][]     // per event [S, A, T] cut to the voices; null = resting tenor. Throws code NO_SOLUTION
alternatives(events, bass, settings) -> {label, voices, cost}[] // at least three where the pattern leaves room, best first
realise(exercise) -> Exercise                              // new upper voices over the harmonies and the bass of an exercise
realisations(exercise) -> {label, exercise}[]              // the exercise itself plus alternatives
diminishTop(exercise, {kind, rng}) -> Exercise             // SPEC 8.3 for the top voice; kind 'none' | 'light' | 'florid'
```
Event = parsed event (`bass`, `held`, `tones` with `degree/guide/optional/dir`) plus
- `key` (needed), `slots`, `strength` (slotStrength, optional), `voicesMax` (3 = tenor rests; undefined = all),
- `fixed: true`: the guide must be on top (blocks with `fixedGuide`). Otherwise the guide is only preferred.
- `top: '1'`: forces the top degree whatever the guide says (closing chord, position).
- `split: true`: second half of an event split in the top voice; inner voices stay if they can.
- `start: true`: first event of a block; a larger leap or an octave shift of the guide is tolerated here.

Fixed blocks keep their top degrees, `sch_cudworth` its whole top line. `src/generate.js` uses this module for repairs and for the choice "Upper voices" on the practice page.
In three voices tones are left out in this order: 5 or 8 first, in 6/5 the 3 (or the 5 outside `seq_down3_up2`), in 4/3 the 4, in 4/2 the 6. In four voices only the 5 may be left out.

## Checker: choices where SPEC is silent
- `harmony_match`: with fewer upper voices than named tones a named tone may be missing (`chord_incomplete` then demands third, sixth or dissonance). Otherwise exact.
- `opening_key`: a missing leading note in the first two bars is an error in major with 3 or 4 voices, else a warning. Several minor openings of the pattern list (Romanesca, falling fifths, Phrygian) keep the lowered 7 longer, and two parts cannot show every tone.
- `modulation_pivot`: in two parts any note foreign to the old key counts as the sign of the new one.
- `modulation_confirmed`: six frame bars are counted from the last bar of the link to the goal of the cadence.
- `parallel_*`: both voices only changing octave (same pitch classes) is no parallel.
- `melodic_leap`: augmented fourth in the bass inside a sequence is a warning.
- `chord_incomplete`: in three voices a bare 5/8 on the first chord, the last chord or a cadence's goal is a warning (Cudworth in low keys has no room for the third).
- `leading_note_doubled`: warning in sequences and `ro_down`. A diminished 5/3 inside a sequence need not resolve.
- `weak_dissonance` is tested only for suspensions that resolve over the held bass; chains of sevenths alternate by nature.
- The seventh-less 4/3 (`3` in `4/3` on 2) may rise in parallel tenths, as in the pattern of `ro_up`.
- `final_cadence` accepts movement in no voice after the last chord begins; tied notes are fine.
- `signatures.js` is made from EXAMPLES.md by `node src/check/make-signatures.mjs`; rerun it when EXAMPLES.md changes, a test compares both.

## MusicXML: additional options (defaults follow SPEC 13)
`degreeStyle: 'number' | 'roman' | 'circled'`, `keySignatures: 'home' | 'local'` (local: new signature at the next bar line, accidentals of figures adapted), `raised: 'sign' | 'slash'`, `extensions: false | true`.
`parseMusicXml(text)` reads the result back. `sparse` keeps the first figure over a held bass if it moves on, because MuseScore ignores `<forward>` before figures.
Tests are `tests/check.rules.test.js`, `tests/realise.test.js`, `tests/xml.test.js`; `tests/helpers/small-exercise.js` builds exercises by hand without the engine.
