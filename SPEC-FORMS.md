# Forms and genres

**[D]** marks our own decisions. Nothing here claims to be authentic.

## 1. Sources

- Sentence, period, small ternary, rounded and small binary, 16-bar compounds: William Caplin's theory of formal functions, through [Wikipedia](https://en.wikipedia.org/wiki/William_Caplin) and a [review by Aziz](https://www.academia.edu/6568675/Review_of_Caplin_Analyzing_Classical_Form).
- Pavane of three strains, each played twice, strains of 8, 12 or 16: Morley, quoted in a [Pearson resource on Holborne](https://qualifications.pearson.com/content/dam/pdf/A%20Level/Music/2013/Teaching%20and%20learning%20materials/Unit-6-13-Holborne-Pavane-The-image-of-melancholy-and-Galliard-Ecce-quam-bonum.pdf). Our strains have 4 or 8 bars **[D]**.
- Baroque dances: metre, character, upbeats: [Lumen, Suite](https://courses.lumenlearning.com/suny-musicappreciationtheory/chapter/suite/). Sources differ on some metres (allemande, gigue).
- Renaissance dances: [Wikipedia, Renaissance dance](https://en.wikipedia.org/wiki/Renaissance_dance) and course pages that cite Arbeau (1589).
- Character pieces, nocturne, mazurka: [Wikipedia, Character piece](https://en.wikipedia.org/wiki/Character_piece), [Lumen, Romantic piano music](https://courses.lumenlearning.com/vccs-tcc-music-rford/chapter/piano-and-romantic-piano-music/).
- No source was found for the proportions of ritornello, rondo and bar form at these lengths, nor for the recipes of barcarolle, waltz, fantasia, berceuse, impromptu and the impressionist pieces: general knowledge and **[D]**.

## 2. Settings

`settings.form = { id, returns: 'same' | 'varied', scheme? }`. Ids: those of `FORMS` in `src/shared/forms.js`, `auto` (the program chooses), `custom` (`scheme`, 2 to 8 letters from A to E, begins with A), `free` (the planner of SPEC.md §9). **Without the field** the free planner is used and the output is byte-identical to that of earlier versions.

`settings.genre` names a dance or piece (`src/shared/genres.js`). It is only a label: `genreSettings` turns it into ordinary settings, which may all be changed. The label is dropped if language or metre no longer fit.

`normaliseSettings` adapts and reports: length (`form_bars`), related keys on (`form_keys`: two-part, rounded, ritornello) or off (`form_still`: ground), number of keys left to the form (`form_count`), no imitation (`form_imitation`), unusual language (`form_language`), scheme (`form_scheme`).

`auto` takes one of three forms that are usual in the language and fit the length. It gives way to the free planner if a number of keys, a way of modulating or an imitation is asked for, or if none works.

`points` (points of imitation, Renaissance only) is not made of phrases: no plan, `own: true`, never taken by `auto`. `src/motet` composes it, SPEC-MOTET.md has the rules. The genre Motet sets it, with `settings.motet = { churchMode, manner }`. `normaliseSettings` then

- leaves blocks, related keys, ways of modulating, last cadence and style aside without a message, because the page says once that they have no effect on a motet;
- sets major or minor to the third of the chosen church mode (`motet_mode`) before the tonic is respelled;
- adapts metre, length and voices (`motet_metre`, `motet_bars`, `motet_voices`).

`settings.motet` is dropped with every other form. A motet in 4/4 keeps its genre. Links with genre `motet` and another form give the older piece made of blocks. Which manners are on offer: `MANNERS_READY` in `src/ui/controls.js`.

## 3. Notation of plans

A plan exists per number of frame bars: `[letter, phrases]`. A phrase is `motif + bars + close + key + ! + ~motif`, for example `b4f@n!`.

| Part | Meaning |
|---|---|
| close | `h` open on 5, `o` open in any way, `f` full cadence, `x` rest on the tonic without a cadence |
| key | none = home, `@n` nearest key, `@o` another, `@p` a third |
| `!` | begins in the old key and turns; otherwise the last bar of the phrase before leads over |
| `~m` | prefers the cadence of motif `m` |

Phrases have 2, 3, 4, 6 or 8 frame bars and begin on a new bar. Where a language has no half close, an open one stands in. In a scheme of one's own all parts are equal if the length divides; otherwise each has 4 bars and the rest goes to the parts heard least **[D]**.

## 4. Returns

A motif heard before returns whole if length and close are the same. Otherwise at least its first two bars return (half of a shorter phrase). A pattern that shares its last bar with the next one counts one bar less; a phrase that will return with another close is planned so that its beginning can stand alone.

- Bass: the same moves; octaves follow the first time (cost 8 per note).
- Upper voices: a second round of the search with the first result as target (top 9, inner voices 1.5 per note). In another key the target moves by steps. So a return may differ where its new neighbours forbid the old position.
- Ornaments return where the surrounding notes are the same. `varied`: the top voice of a return gets its own, richer ornaments. The last chord of the piece always rests.
- Ground: only the bass returns. Variations get no, light, light, then florid ornaments **[D]**.
- Other upper voices (`src/realise`) follow the same rule; a voicing in which more than a quarter of the top notes differ is not offered.

`exercise.form` holds sections and phrases in quarters, `exercise.returns` the repeated harmony per harmony.

## 5. Check

Rule `form_sections` (`src/check/rules/sections.js`) looks at the sounding notes. Errors: parts that do not fill the piece, a phrase without rest in its last bar, a full close without a cadence, a half close not on 5, a return with another bass. Warnings: a return whose melody is hardly the same; a form that found no solution. `drill_count` and `drill_form` do not apply in forms, `drill_variety` not to returns.

## 6. Fallback and measured limits

If a chosen form has no solution, the free planner takes over, `plan.dropped` holds `form:<id>`, and the page says so. In 225 random settings (all languages, forms, metres, lengths, blocks; 3 or 4 voices) none was without a solution, and 125 of 133 pieces with a chosen form kept it. The other eight were romantic (5) and Renaissance (3) pieces.

Not possible: upbeats, repeat signs, phrases of uneven length side by side, development of a motif.

## 7. Dance rhythms

Group `rhythm` in `src/figuration`: the inner voices strike again at given moments of the bar (`t` three beats, `d` four, `c` a group of three eighths); suspensions stay tied. Waltz: the inner voices rest on the first beat. With two voices the upper one takes part. Patterns **[D]**.
