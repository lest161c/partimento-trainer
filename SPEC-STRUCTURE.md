# The slow sonata movement: specification

Why, and what was tried before: `TASKS-STRUCTURE.md`. This is the piece a visitor gets first in the baroque language.
Form id `sonata`, genre `adagio`, code in `src/sonata/`, facts for all sides in `src/shared/sonata.js`, checker in `src/check/sonata.js`.

## 1. Principle

- **The masters give the framework, rules write the surface.** From Corelli's slow trio-sonata movements come short stretches of counterpoint: chords, bass steps, suspensions. Their small notes are taken away and written anew by rules of diminution.
- The whole comes before the detail: course, then phrases, then register, then surface.
- Like the motet, the movement is a form of its own (`own: true`) with its own composer and checker. Building blocks, style, closing, pace and related keys do not apply to it.
- Pure and deterministic in settings and attempt.

## 2. From the seed to the piece

| Step | File | What happens |
|---|---|---|
| Course | `compose.js` (`COURSES`) | theme, answer in a near key or spinning out, climax, theme at home; 12 or 16 bars. 24 bars have two waves: theme, answer, a first climb that closes in a near key, the theme in that key, a second and higher climb, theme at home |
| Framework | `splice.js`, `keys.js`, `blocks.js` | a phrase is woven from several passages. The line leaves one for another only where the harmony agrees, suspensions resolve, and no fifths or octaves arise |
| The theme again | `compose.js` (`again`, `follow`) | the theme, itself woven from several passages, returns along its own path for as long as the length allows; in the answer where the passages exist in that key |
| Climb | `climb.js`, `compose.js` (`ascend`) | the way to the height is made by rule (section 3) and reaches a note that lies above everything else in the piece |
| Theme in minor | `keys.js` (`inMinor`) | the head of a major theme for the near minor keys of a long piece |
| Invertible counterpoint | `compose.js` (`turned`) | in some pieces the second voice goes over the first; a climb stays as it is |
| Register | `compose.js` (`place`) | octaves for the whole piece at once, the climax highest |
| Choice | `compose.js` (`objections`, `DRAFTS`) | theme, course and taste are drawn once per piece; several drafts are made and the one with the fewest objections is written out. Objections are what a singer would say: the height is spent before the climax, the climax begins in the cellar, the soprano sinks under the second voice, all voices jump at a join, a key is left at once, a voice jumps after a rest, the theme comes home in another octave. Where the climax has no note of its own, or the objections are many, another theme is tried |
| Surface | `vary.js` | bare framework, then one hand per piece: one main figure, denser towards the climax. The same place of a passage gets the same figure within a piece, so the theme stays itself (`face`: its return has the same small notes). In a climb the first voice repeats one gesture of the theme on every step (`gesture`) |
| Joins | `finish.js` | climbs to high entries, walking joins, a low last cadence, turns near cadences, the leading note of a close for a whole beat (`leading`), the tenor |
| Exercise | `assemble.js` | notes, harmonies, figures, keys, parts |

The last two beats of a cadence keep their notes.

## 3. The climb

A passage of Corelli seldom fits exactly where a piece needs its height, so this one stretch is composed: a search over chords and voice leading, with no finished phrase in the code.

- **Climb** (`climbsIn`). The first voice rises by step to one highest note. `wedge`: the bass moves against it where the chords allow. `copies`: one model of two chords is repeated a step higher each time. The second voice ties over and resolves down by step.
- **Close** (`closesIn`). The first voice comes down by step to the tonic in the octave of the height, over the fourth and sixth or over the subdominant. Corelli's own closes stay in the choice.
- **Choice** (`ascend`). The top should lie a little above the places where the other phrases can lie, and more above the first wave than above the theme. What follows stays under it (`crown` in `splice.js`).
- **Joins.** A major chord is not followed by its minor, and after a rest a voice goes on near the note it left.
- Where no climb fits, the climax is woven from Corelli's passages as before.

## 4. Three levels of detail

`DETAILS`: `full` (with ornaments), `frame` (main notes), `chords` (plain chords, `plain.js`). One piece with layers taken away, never another piece. `generate` passes over an attempt that lacks one of them, so all three are always on offer. On the practice page they are one switch. Figurations are painted over the plain chords.

## 5. Checker

Errors: settings, range, parallels, a voice under the bass, augmented seconds, chords and figures that do not match the notes, a close without dominant and tonic. Warnings: a suspension that does not fall by step, a last chord without third, a theme that is hard to recognise when it returns.

## 6. Settings

- `DEFAULT_SETTINGS` is unchanged, so old links give the same notes. Only a first visitor and the home page start with `adagio`.
- Who chooses building blocks, related keys, a style or another metre on the settings page gets a piece made of building blocks; the page says so.

## 7. Source

`blocks.js` is made by `tools/blocks-extract.py` from a local copy of the scores; each passage names its work and bars. The notes are in the public domain. The edition's annotations (CC BY-NC-SA) only helped to find passages and are not in the app; choice, jobs and chord names are ours.

## 8. Limits

- 4/4 and baroque only.
- The framework comes from a finite set of passages. The surface is new each time, but a listener who hears many pieces in one key will meet a progression again, and now and then a whole bar.
- Climb and close by rule carry most pieces, so the climaxes resemble each other in plan, though not in notes. The bass of a climb often moves in zigzag instead of falling steadily.
- Tools: `node tools/sonata.mjs <seed> "<key>" <folder> [bars] [tempo]` writes the text with the source of every stretch, and an mp3.
