# Rules for this project

## Every text in the interface needs German

The interface exists in English and German. A change that adds or alters a text the user can see is finished only when its German is in the same commit. This holds for buttons, headings, hints, tooltips, `aria-label`, options, notices, error and checker messages, names and descriptions of blocks, forms, dances, styles, pieces and puzzles, and for words in printed scores and MusicXML.

1. Write the English in the code and the German in `src/ui/lang/de.js`: a fixed text in `words`, a text with changing parts in `rules`, a name that stays the same in `same`. `#` stands for a number, `{k}` for a key, `&1` in a rule for note names. How it works: `SPEC-PRACTICE.md`, section 13.
2. Text that does not pass through the page (print, export) goes through `shownText`.
3. Use the terms of German music theory, and the ones already in `de.js`: Oktavregel, Aussetzung, Satzmodell, Cadenza composta, Quintfallsequenz, Landinoklausel. If unsure, look the term up in a reliable German source; do not translate word for word. Notes are H, B, Fis, Es; keys are B-Dur, fis-Moll.
4. A new list of texts (a catalogue, a book, a set of messages) is added to `tests/language.test.js`, so that a missing translation fails there.
5. Run `node --test tests/language.test.js`, then look at the new part in the browser with the switch on DE, also at phone width: German is longer, and nothing may be cut off.
6. Before merging a branch into `main`, check its new texts in the same way.
