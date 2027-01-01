# IMPORT-1: a score becomes a partimento

Branch `score-import`, cut from 20963f0, worktree `runs/import`. Coordinator: main session. Contract: `SPEC-IMPORT.md`.

## Request

Import any score in MusicXML and practise it as a partimento. If a basso continuo is present, build on it; otherwise read the harmony from the parts. Drag and drop, a few options, a folder to import into, a field for the composer if the file names none.

## Decisions

- "Folder" is a folder on My shelf (new). Read from the request; not confirmed.
- PDF and pictures: no. MuseScore, Sibelius, Finale, Dorico: by exporting MusicXML.
- The source is kept, not the finished exercise.
- No score used for testing is committed. Fixtures are written by us.

## Packets

| Packet | Own files | State |
|---|---|---|
| 1 Reader: zip, MusicXML, errors | src/import/{zip,read-score,notices,index}.js, tests/import/read*.test.js | in work |
| 2 Reduction: bass, printed figures, figures from the parts; measured on real scores | src/import/{reduce,harmony}.js, tools/compare-figures.mjs, tests/import/{reduce,harmony}*.test.js | open |
| 3 Library: build from a source, original parts, more metres, saved entries, folders | src/library/build.js, src/ui/saved.js, src/shared/, tests | in work |
| 4 Page: dialog, drag and drop, shelf folders, practice page, German, guide | src/ui/, docs/, tests/ui/import.test.js, tests/language.test.js | open |
| 5 Review: music, page, code | reports in this folder | open |
| 6 Corrections | | open |

## Conditions

- `node tools/fingerprint.mjs` and all pieces already in the library stay as they are.
- Packets 1 and 2 only add files; 3 and 4 do not touch `src/import/`. All work in the same worktree and commit only their own files.
- Full test run: `node tools/test-parallel.mjs 4`. The machine is shared: one full run at a time.
- Merging into `main` is the user's decision.

## Log

- Build started: lane A (1, then 2) and lane B (3, then 4) side by side; then three reviews (music, page, code) and one round of corrections.
- Added by the user: a printed continuo is always what the exercise is built on.
- Baseline, 20963f0 on a clean copy with a fresh build: 821 of 821 tests pass. In the main checkout 13 of 819 failed; its `dist` is older than its last commits. Build before the browser tests.
