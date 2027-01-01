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
| Course | `compose.js` (`COURSES`, `LONG`) | theme, answer in a near key, sometimes spinning out, climax, theme at home; 12, 16 or 24 bars |
| Framework | `splice.js`, `keys.js`, `blocks.js` | a phrase is woven from several passages. The line leaves one for another only where the harmony agrees, suspensions resolve, and no fifths or octaves arise |
| The theme again | `compose.js` (`again`, `follow`) | the theme, itself woven from several passages, returns along its own path for as long as the length allows; in the answer where the passages exist in that key |
| Invertible counterpoint | `compose.js` (`turned`) | in some pieces the second voice goes over the first |
| Register | `compose.js` (`place`) | octaves for the whole piece at once, the climax highest |
| Choice | `compose.js` (`objections`, `DRAFTS`) | theme, course and taste are drawn once per piece; several drafts are made and the one with the fewest objections is written out. Objections are what a singer would say: the height is spent before the climax, the climax begins in the cellar, the soprano sinks under the second voice, all voices jump at a join, a key is left at once, the theme comes home in another octave |
| Surface | `vary.js` | bare framework, then one hand per piece: one main figure, denser towards the climax. The same place of a passage gets the same figure within a piece, so the theme stays itself |
| Joins | `finish.js` | climbs to high entries, walking joins, a low last cadence, turns near cadences, the tenor |
| Exercise | `assemble.js` | notes, harmonies, figures, keys, parts |

The last two beats of a cadence keep their notes.

## 3. Three levels of detail

`DETAILS`: `full` (with ornaments), `frame` (main notes), `chords` (plain chords, `plain.js`). One piece with layers taken away, never another piece. `generate` passes over an attempt that lacks one of them, so all three are always on offer. On the practice page they are one switch. Figurations are painted over the plain chords.

## 4. Checker

Errors: settings, range, parallels, a voice under the bass, augmented seconds, chords and figures that do not match the notes, a close without dominant and tonic. Warnings: a suspension that does not fall by step, a last chord without third, a theme that is hard to recognise when it returns.

## 5. Settings

- `DEFAULT_SETTINGS` is unchanged, so old links give the same notes. Only a first visitor and the home page start with `adagio`.
- Who chooses building blocks, related keys, a style or another metre on the settings page gets a piece made of building blocks; the page says so.

## 6. Source

`blocks.js` is made by `tools/blocks-extract.py` from a local copy of the scores; each passage names its work and bars. The notes are in the public domain. The edition's annotations (CC BY-NC-SA) only helped to find passages and are not in the app; choice, jobs and chord names are ours.

## 7. Limits

- 4/4 and baroque only.
- The framework comes from a finite set of passages. The surface is new each time, but a listener who hears many pieces in one key will meet a progression again, and now and then a whole bar.
- Tools: `node tools/sonata.mjs <seed> "<key>" <folder> [bars] [tempo]` writes the text with the source of every stretch, and an mp3.
