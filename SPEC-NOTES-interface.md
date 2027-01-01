# Notes by the interface (src/ui, tools/build.mjs, tools/make-previews.mjs, tests/ui)

Where SPEC.md was silent, or the task asked for something else, this was chosen.

- **Two full pages instead of two columns** (14): Settings and Practice, switched at the top. The score on a music stand needs the whole width, and the request was for a big settings page. The display choices stand on both pages; ids in the practice view carry the prefix `practice-` (`practice-view-figures`).
- **Weights** (14.1) are three radio buttons (`weight-<id>-1..3`) instead of a select: one tap instead of two. Other radio groups follow the same form `<control id>-<value>`.
- **One button plays and pauses** (`play`); `stop` returns to the start or to the start of the loop.
- **Pictures on the block cards** come from `src/ui/previews.js`, which the build writes from the pattern data through `tools/make-previews.mjs`. The interface itself does not import `src/engine`.
- **Labels in the score**: block names and key areas are drawn by the page over the score, because they must appear in time. `toMusicXml` is called with `blockLabels: false, keyLabels: false` for the screen and with the user's choice for export and print. All blocks are named on the page, drilled ones with a heavy bracket. Where two blocks share an event it is shown with the later one; a loop over a block takes its full length.
- **When stopped, the whole form is visible;** while playing or stepping, key areas and blocks appear when they are reached.
- **Uncover** (R) shows the full realisation and all figures for a moment without changing the settings. With `play.reveal = 'bar'` a bar that is still covered is not played either.
- **Figures "none"** also hides the large current figure. A plain triad is shown there as a thin grey 5 3.
- **Transpose, Next key** move the finished exercise (`src/ui/transpose.js`): same music, exact intervals, accidentals of figures recomputed, octave chosen to fit the ranges. The result is judged again by the checker. "New variant" draws a new seed for the settings of the shown exercise and stays in the key it was moved to.
- **View** has four fields more than `DEFAULT_VIEW`: `keyboard`, `now`, `size`, `sound` (`src/ui/storage.js`).
- **Address**: `#s=` holds `{settings, view, shown, open}`; `shown = {settings, tonic, voicing}` is the exercise on the practice page. If the settings page has changed since, the practice page says so and offers to compose. Older links with `tonic` are still read. A link pasted into the open page is followed.
- **`generate` runs in a worker** made from a script inside the page. If the browser forbids that, it runs on the page.
- **Settings are kept as chosen**; controls show what `normaliseSettings` makes of them, with the reason beside the control. Building blocks stay ticked and are marked as left out.
- **Tests** are in `tests/ui/`. The browser test needs `npm run build` first and is skipped without Chromium.
- **Upper voices** (`voicing`) offers other realisations over the same bass; only those without errors are listed. The choice is part of a link.
- **Ranges after transposing**: a transposed exercise may leave `RANGES` by up to a tritone (in a trial 42 of 96 transpositions left it somewhere). The page says so as one warning and widens the keyboard drawing. To stay inside the ranges, choose the key on the settings page and compose there.
- **Space after a click** plays, although the clicked control keeps the focus; after Tab the focused control takes it, as usual.
- **"Hint" is called "Top voice"** in the page, because that is what it shows.
- **Shared stems**: `toMusicXml(..., {sharedStems: true})` writes the tenor as a chord note of the alto in bars where both have the same rhythm. Used for the screen and for print, not for the saved file, whose voices stay separate.
- **Composing can be cancelled**; the worker is ended and started again at the next request.
- **The Compose page in sections** (`src/ui/sections.js`, `sections.css`, `settings-search.js`, `section-status.js`): `controls.js` builds the controls and says in which group each `part` stands. `sections.js` makes every part foldable, draws the list at the side and runs the search. Open at first: period, kind of piece, key, length. What the reader opens or folds is kept in `localStorage` (`partimento-trainer/sections`), never in the settings or a link. Folded parts are `hidden="until-found"`: they keep their ids, still work, and the search of the browser opens them. A new part needs a line in `section-status.js`, a few words in `WORDS` (`settings-search.js`) and its German; `tests/language.test.js` reads the names from `controls.js`.
- **The search** reads the page itself, each text in every language of `language.js`, so new options are found without further work. What belongs to another harmonic language is named with a button that changes to it.
