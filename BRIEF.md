# Partimento trainer

A settings page on which a keyboard student chooses what to practise. The app then composes a new, compact, musically sound partimento exercise that drills exactly those things, shows it as an animated score and exports it as MusicXML.

## The user's request
"A partimento generator. Big settings page. Select key, which building blocks to train, which style etc. Then it generates an animated MusicXML version as exercise that is musically sound and drills these aspects in a compact exercise. Proper modulations, cadences, everything."

## Fixed decisions
- Runs in the browser from local files, without a server or network at run time. Plain ES modules, no framework. Score drawing: Verovio from the generated MusicXML. Build step produces one self-contained `dist/partimento-trainer.html`.
- The composing engine is rule-based and seeded: the same settings and seed give the same exercise.
- The engine never relies on the interface. A separate checker, written independently, judges every exercise.
- All exercises are newly composed. Historical rules are used as knowledge; no passages are copied from historical or modern editions. One exception: a motet in the manner of Praetorius may be built on the melody, never the setting, of a real chorale from before 1620.
- New project. The folders `../partimento` and `../partimento-demo` belong to other work and are read-only.
