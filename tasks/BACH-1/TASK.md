# BACH-1: Bach melodies with Bach's own harmony

- **Branch:** `bach-melodies`, from `puzzle` (5f29458), because the building-block quiz exists only there
- **Worktree:** `runs/bach`
- **Status:** done, merged with main

## Goal

Bach's best-known melodies can be chosen (1) in the building-block quiz ("Schema puzzle") and (2) in the harmony exercises ("Harmonise a melody"). The solution is what Bach wrote, not a suggestion of the program.

## Done when

- [x] Each chorale is in the app with Bach's four voices: 24. Not fully met: BWV 93/7, 137/5 and 245/5 rest on one encoding; one tenor note in BWV 248/59 stays open
- [x] Famous melodies outside the chorales: Air, Largo BWV 1043/2, BWV 478, BWV 452. Our inner voices in the two songs are labelled
- [x] Opening a Bach melody shows the tune alone; the first solution is Bach's
- [x] 8 Bach puzzles are in the quiz, covered by the "exactly one kind of piece fits each slot" test
- [x] Source and licence of each encoding are recorded in SPEC-LIBRARY.md
- [x] Tests (240 of 240), build, guide and README are up to date
- [x] The way of working is a reusable skill: `/research-build`

## Work packages

| Id | What | Who | Status |
|---|---|---|---|
| BACH-1a | Encode the chorales below, source 1 | research agent A | done: 22 of 22, sums checked again by main |
| BACH-1b | Famous melodies outside the chorales | research agent B | done: 11 encoded, 4 ship |
| BACH-1c | Encode the same chorales independently, source 2 | research agent C | done |
| BACH-1d | Compare a with c, settle differences | main | done |
| BACH-1e | Library: data, builder, book, first page | main | done: 28 melodies |
| BACH-1f | Quiz puzzles | main | done: 8 puzzles |
| BACH-1g | Tests, docs, build, look at it in the browser | main | done |
| BACH-1h | Skill | main | done |

## Chorales first asked for (file name = id)

What ships differs where no free encoding exists: see SPEC-LIBRARY.md, 3.

| id | Title | BWV |
|---|---|---|
| o-haupt | O Haupt voll Blut und Wunden | 244/54 |
| wachet-auf | Wachet auf, ruft uns die Stimme (Gloria sei dir gesungen) | 140/7 |
| jesus-bleibet | Jesus bleibet meine Freude: the four vocal parts | 147/10 |
| ein-feste-burg-80 | Ein feste Burg | 80/8 |
| wie-schoen-leuchtet | Wie schön leuchtet der Morgenstern | 1/6 |
| nun-danket | Nun danket alle Gott | 386 |
| jesu-meine-freude | Jesu, meine Freude | 227/1 |
| wer-nur | Wer nur den lieben Gott lässt walten | 434 |
| ich-will-hier | Ich will hier bei dir stehen | 244/17 |
| befiehl-du | Befiehl du deine Wege | 244/44 |
| herzliebster-jesu | Herzliebster Jesu | 244/3 |
| ich-bins | Ich bin's, ich sollte büßen | 244/10 |
| christ-lag | Christ lag in Todes Banden | 4/8 |
| es-ist-genug | Es ist genug | 60/5 |
| ach-herr | Ach Herr, lass dein lieb Engelein | 245/40 |
| wie-soll-ich | Wie soll ich dich empfangen | 248/5 |
| brich-an | Brich an, o schönes Morgenlicht | 248/12 |
| ich-steh | Ich steh an deiner Krippen hier | 248/59 |
| aus-meines | Aus meines Herzens Grunde | 269 |
| nun-komm | Nun komm, der Heiden Heiland | 36/8 |
| allein-gott | Allein Gott in der Höh | 104/6 |
| vater-unser | Vater unser im Himmelreich | 416 |

## Data format

One JSON file per melody in `data/<package letter>/<id>.json`:

    { "id", "title", "by", "bwv", "key": "Bb major", "metre": "4/4", "up": 1,
      "phrases": [8, 8], "S": "...", "A": "...", "T": "...", "B": "...",
      "source": "URL of the file used", "licence": "as stated by the source", "notes": "anything odd" }

- Voices are strings as in `src/library/hymns.js`: `D4:1 F#4:0.5 Bb3:1~ r:1`. Lengths in quarters, multiples of 0.125; `r` = rest; `~` = tied to the next note. C4 = middle C, sounding pitch.
- `up`: length of the upbeat in quarters, 0 if none. `phrases`: length of each line in quarters, first one from the upbeat, lines end after the fermata note. All voices and `phrases` add up to the same sum. The last bar is not filled up.
- Repeats are written once (first Stollen only); where the endings differ, take the last ending and say so in `notes`.
- `key`: home key by the final chord, major or minor. Church modes: nearest of the two, say so in `notes`.
- Accidentals are those of Bach's text; no transposition.

## Log

- 2026-12-30 Worktree and task file made; three research agents started.
- 2026-12-30 Baseline: build works, 113 of 113 unit tests pass.
- 2026-12-30 Package a in. Its sources (Sapp kern, Tobis Notenarchiv) both state CC BY-NC-SA 4.0. The app is public under MIT, so these files must not ship as they are. **Open: which source may ship.**
- 2026-12-30 Skill `research-build` written (`~/.agents/skills/research-build`).
- 2026-12-30 Licence decided: the chorales come from the Bach Chorales Figured Bass dataset (CC BY 4.0) and one CC0 file. The readings of a, b and c are for comparison only and are kept out of git.
- 2026-12-30 Not shippable, left out: BWV 147/10, 80/8, 4/8, 60/5, 416, 244/17. Other settings of the same tune stand in for 1/6, 386, 227/1 and 434.
- 2026-12-30 "Ich steh an deiner Krippen hier", BWV 469: the program finds no inner voices for its figures. Left out; BWV 248/59 has the same text.
- 2026-12-30 The suggestions left holes where the tune rests; fixed in `melody.js`.
- 2026-12-30 All 240 tests pass.
- 2026-12-30 Main merged in (combinations, German interface, schema puzzle). Conflicts in pieces.js, style.css and home.test.js: both sides kept. German texts for the Bach book and puzzles added.
