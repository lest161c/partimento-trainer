# Notes by the composer (src/engine, tests/engine, tools/generate.mjs, tools/soak.mjs)

SPEC.md stays binding. Below: additions, choices where it is silent, and known limits.

## Modules
`library.js` blocks as "moves" with length, classes and joins; `plan.js` tonal plan and block order; `expand.js` plan to harmonies with the wanted top voice; `bassline.js`; `voicing.js`; `diminution.js`; `texture.js` attacks and note-level parallel test; `assemble.js` Exercise format; `index.js` `compose`.
- `compose(settings, {attempt})` returns a complete Exercise with its own upper voices, as SPEC 11 asks. `src/realise` can replace them.
- `composeWithSkeleton` returns `{exercise, skeleton}`; `skeleton[i] = {harmony, top, fixed, first, voicesMax}` is the target top voice per harmony.

## Choices
1. **Planning.** Random walks instead of depth-first search. A memoised test keeps only steps from which the exact length can still be reached. About 260 walks per relaxation step (longer while nothing fits) are scored; up to 40 plans are kept, the first 6 that can be voiced are completed and compared by plan, voice leading, repeated chords, shape of the top line and bars without motion (`dullness` in `index.js`).
2. **Drill report.** `plan.drills = [{id, statements, keys, bars}]` is an extra field of `Plan`.
3. **Relaxation.** After the four steps of SPEC 9 each block is tried alone with any opening and any link ("last resort"), before `NO_SOLUTION`.
4. **Joins.** A C6 end is not merged with a cadence starting on 6: section 5 permits it in the table, but not in the elision rule. Two chords of the same class are separated only if the length requires it.
5. **Last cadence after the return.** The rule "a cadence ends within 6 bars" is applied to the return home as well. "A further block before the closing cadence" is a preference (strong from 12 bars): the 8-bar example of the SPEC itself has none.
6. **Bass octave.** If a line runs out of range, a chord shared by two blocks may leap an octave in its second half. Sevenths in the bass are never written.
7. **Sequences** alternate between the notated top line and a second regular line (`LINES` in `expand.js`). The line is binding except on the first and last chord; only if no voicing exists is it freed.
8. **Ponte, variant `arpeggio`** is not used in three parts: the alto cannot keep the leading note within an octave of the top voice.
9. **Quiescenza as coda** needs three parts; in two parts it would end on a bare octave.
10. **Two parts.** `tones` and figures name the whole chord of the pattern (SPEC 10.4, changed at integration).
11. **Imitation**: `answerOf` is the index of the block itself, whose solo is answered. The number of statements is not required to grow with the length if it is the only selected block.
12. **Modulation signal** from minor to its relative major: no degree is foreign to the natural minor scale, so the new leading note is named.

## Limits
- **Cudworth cadence on B flat and B** (major and minor) cannot be written: its scale 1 to 1 does not fit the top range 60 to 81. In three parts it is also impossible in the middle of a piece on C, D flat, D (and E flat minor), because the alto has no room for the third. It is then placed in another key or dropped. If it is demanded as *closing* on B flat or B, `normaliseSettings` sets `closing` to `auto` with a message (done at integration).
- Contradictory settings can have no solution (about 1 in 500 random settings), for example cad_phrygian in a major key in 8 frame bars with a double cadence as closing.
- Many blocks in few bars lead to fewer statements or fewer keys; `plan.dropped` says so.
- **Added at integration:** in three parts and minor the Cudworth cadence works only as the last cadence, in every key; the planner now knows this. `normaliseSettings` removes a block that needs a related key when the piece is too short for it, and settles conflicts between a chosen Cudworth cadence and the chosen last cadence, each time with a message. After five attempts without any plan `generate` gives up.
- **Added after the reviews:** the order in which demands are lowered is `STEPS_DOWN` in `plan.js`. In three parts the 5 of every 6/5 in `seq_down3_up2` sounds, so only one top line is possible there. `sevens_and_nines` takes 7 bars in 3/4 and does not fit 8.
