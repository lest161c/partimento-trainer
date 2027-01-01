# Structure of a well composed partimento: tasks

Branch `partimento-structure`, cut from 20963f0, worktree `runs/structure`. Coordinator: main session. Reports and listings: `runs/reports/`, `runs/examples/` inside the worktree (not committed).

## Request

1. The general structure is the most important feature of the app and is not convincing yet. It sounds like music, but far from an example by Handel. Schemata seem placed at random; "something + cadence" is there, but patterns such as opener, sequence, cadence, sequence, modulation, cadence are respected only sometimes. First a deep analysis against real exercises, then a much more sophisticated generation. Baroque first.
2. **The first piece that the program composes, with nothing chosen, must be as convincing as possible: diverse, well balanced, detailed in ornamentation.** The options are no separate world beside it: they are this same piece with optimal defaults already set, and the user modifies them for the sake of learning. Reducing it to chords, for example, must be trivially easy.
3. At the very end one agent tidies the Composition page: sections by subject, a search, and at the side a list of all sections that highlights the present one while scrolling and jumps to any other.

## First look

`node tools/read-structure.mjs handel | ours 16 [--form auto]` prints real and composed pieces in one notation. `node tools/compare-structure.mjs 48` measures both from the notes alone.

| Median | Handel (21) | Fenaroli to 48 bars (32) | Ours, form auto (48) | Ours, no form (48) |
|---|---|---|---|---|
| Bars with one bass note, % | 0 | 2.5 | 24 | 26 |
| Bass notes per bar | 4.6 | 5.8 | 2.6 | 2.5 |
| Inner full closes per 10 bars | 1.5 | 2.0 | 3.3 | 2.7 |
| of these heavy (prepared), % | 0 | 41 | 75 | 100 |
| Longest stretch without full close, % of the piece | 61 | 32 | 24 | 33 |
| Middle of the longest sequence, % of the piece | 60 | 45 | 31 | 30 |
| Bars heard before note for note, % | 0 | 15 | 20 | 1.6 |

- Blocks of two or three bars are drawn by weight, according to which neighbours they can join and what has to be drilled. Nothing knows whether it begins, continues or closes.
- Forms fix the length, close and key of each phrase. Inside a phrase the same draw decides.
- Almost every block ends on a chord that fills a bar, so the music stops every two to four bars.

**What a new user gets today** (composed with the page's first settings, seeds 1 and 2): always C major, 4/4, 16 bars, strict style, difficulty 2, rising scale + falling scale + compound cadence, no ornaments. Five of 16 and four of 16 bars stand still. Another seed only shuffles the same three blocks. "Compose one for me" on the first page draws a combination instead, so the two ways in give different things.

## Analysis (finished)

| | Question | Report |
|---|---|---|
| 1 | How the present engine decides, what limits a new planner | `1-engine-audit.md` |
| 2 | Handel's 21 exercises, read bar by bar | `2-handel.md`, `handel-annotations.json`, **in** |
| 3 | 37 partimenti by Fenaroli, 19 of them up to 32 bars | `3-fenaroli.md`, `fenaroli-annotations.json`, **in** |
| 4 | Literature: Fortspinnung, partimento, schemata, weight of cadences, key plans | `4-literature.md`, **in** |
| 5 | A teacher's judgement of 32 of our pieces, on the same scale as Handel's | `5-critique.md`, **in** |

### Findings of report 1

Measured on 200 pieces. Nothing in the engine knows what a block is for.

- 80 to 82 % of all closes have at most one block of content before them: "something + cadence" is literally what the program does.
- With form `auto`, 56 of 100 pieces lose a block that was chosen, 59 have no sequence, 30 never leave home.
- The final choice among attempts does not look at the score of the plan (`generate.js`, `search`).
- Blocks fill whole bars, start on beat 1, and a change of key needs a link that starts on a held tonic. Handel's structures cannot be written with them.
- 69 % of the still bars (without a form) come from basses held inside the patterns, so shorter arrivals alone would not help.
- Old links store settings and a seed, not notes: a new planner must not touch settings that lack its mark.

**Trial:** the first target piece of report 5, given as single chords, goes through bass, voicing and checker: 20 of 20 seeds, 25 ms, no error in voice leading or figures. So the new composer replaces the planning and keeps the rest. Specification: `SPEC-STRUCTURE.md`.

### Findings of report 5

Grades of one reader, who knew which pieces were ours; 5 = best.

| | Opening | Drive | Cadences | Keys | Material | Rhythm | Ending | Mean |
|---|---|---|---|---|---|---|---|---|
| Ours, form auto (16) | 3.0 | 1.9 | 2.8 | 2.8 | 3.2 | 2.1 | 2.8 | 2.6 |
| Ours, no form (16) | 3.4 | 3.4 | 3.2 | 3.5 | 3.6 | 2.2 | 2.9 | 3.2 |
| Handel (21) | 4.0 | 4.3 | 3.5 | 3.7 | 4.1 | 3.6 | 3.8 | 3.9 |

**The automatic form, which the page sets by default, makes the pieces worse:** more stops, more copies, fewer sequences, 5 of 16 never leave the home key.

Faults, worst first (* = counted again by the coordinator from the same listings):

1. Standstill after almost every block: 158 of 640 bars have one bass note*, Handel 4 of 229*. His arrival is already the first note of the next thought.
2. All closes weigh the same: every inner V-I falls on the downbeat (Handel 18 %), 3 evaded or deceptive closes in 640 bars.
3. No drive: 16 of 32 pieces have no sequence block*.
4. Material is copied or forgotten, not worked out. Literal copies in the auto set 30 %, or 18 % without bars of one held note*. Handel moves his idea to other keys or varies it.
5. No steady pulse: small notes decorate the note that waits, not the one that moves.
6. Key plan: stations of equal length; 22 of 71 changes of key are one held note for a bar.
7. Weak openings and endings: 18 of 32 end with a formula already used.

To keep: clean figures and voice leading, long scale openings, chained sequences, elided closes, transposed returns, the broad double close at the end.

**Targets:** section 6 of the report holds two of our pieces as the reader would have written them (A100, A106). The planner must be able to produce pieces of that kind: a theme of one or two bars, light closes that run on, one cell in sequence across bar lines and through several keys, the broad cadence only at the end.

### Findings of report 2

One reader's judgement of phrases and light closes. Checked by script: all 229 bars are covered; first keys counted again from the annotations.

| Archetype | Nos. | Bars |
|---|---|---|
| 1. One breath, no change of key | 1, 2, 3 | 6-7 |
| 2. Two halves: home, III or iv, home | 4, 5, 8, 9 | 6-8 |
| 3. Mirror: chain out, close in V or vi, opposite chain back | 6, 7 | 5-8 |
| 4. Wandering head, restated in each key | 13, 14, 19 | 13-14 |
| 5. Chain twice, the second time longer | 15, 16, 17, 20, 21 | 10-18 |
| 6. Tour of closes, the same formula in each key, then a long stretch at home | 10, 11, 12 | 15-20 |
| 7. Strophes in I, V, I with smaller values each time | 18 | 14 |

Section 1a of the report has plans for 8, 12, 16 and 24 bars, each marked observed, stretched or extrapolated. All plans for 24 bars lack a model of that length in Handel; take long pieces from Fenaroli's templates instead.

- One device per piece, present by bar 2 (21 of 21). It returns longer, faster or richer (14 of 15).
- The bass never stops: at least two bass notes in every bar of 4/4 before the last (194 of 194).
- An inner arrival starts what follows (86 of 90). Arrivals fall on beat 3 40 %, beat 1 34 %, beat 4 18 %, beat 2 7 % (n = 85, all kinds of close).
- Only the end is broad: final dominant two beats or more (18 of 21), never shorter than an inner one (21 of 21).
- Changes of key happen in motion (53 of 56), by a means one can name (49 of 56).
- Chains have 2 to 5 copies and lead into a cadence (33 of 39). About 32 % of all bars.
- Never three arrivals in a row with the same weight, beat and key.
- Home is left at 10 to 40 % of the piece; the last home area takes 25 to 52 %.
- Two steps to the end: a light, stepwise or evaded close at home, then the broad one (18 of 21).

Report 5 gives 18 % of arrivals on the downbeat, report 2 34 %: the first counts V-I only, the second every kind of inner close. Both agree that ours, at 100 %, are wrong.

### Findings of report 3

One reader's judgement of keys and functions. Checked by script: the annotations cover all 1370 bars.

| Template | Pieces | Home / first new key / middle / last home |
|---|---|---|
| A. The head, closed by a cadence, goes through 1 to 3 keys and comes home | 12 | .14 / .20 / .31 / .36 |
| B. Head; phrase closing in V (minor: III or v); sequences; head at home; cadence | 12 | .16 / .24 / .26 / .34 |
| C. Instead of the head, the phrase of the second key comes home | 5 | .15 / .24 / .22 / .39 |
| D. Paired phrases a step apart, a long 4/2-6 chain, dominant, double cadence | 6 | .08 / .15 / .37 / .40 |

Bar plans for 16, 19, 21, 25, 26 and 31 bars are in the report. Rules that hold for short pieces too (of 37 pieces):

- The head ends with a perfect cadence at home before any other key (37). It is left within two bars of that close (29), first for V, or III or v (34).
- Something heard before comes home: the head or a phrase first heard elsewhere (35). At least a third of the bars restate something.
- The end is marked: a last dominant of at least a bar, or the last cadence twice (35). Double cadences only there.
- The last home area takes 25 to 55 % (32).
- Inner dominants last half a bar at most (205 of 238 closes), and the bass runs on without a rest (85 %).
- Sequences have a model of one bar and two or three copies, and lead to a cadence, the head or the dominant.
- No stretch of more than seven bars without any close, light ones included.

**Against the user's pattern "opener, sequence, cadence ...":** in Fenaroli a sequence follows the head directly in only 5 % of cases. Next comes a phrase that closes in the new key (35 %); sequences stand in the middle. This differs from Handel, whose pieces spin on. So there are at least two manners, and the planner should know both.

### Findings of report 4

Read in the relevant passages: Fischer 1915, Mattheson, Heinichen 1728, Riepel 1755, Kirnberger, Koch. **Not opened:** Ledbetter, Mann, Sanguinetti 2012, Gjerdingen 2007 and others; nothing may be claimed from them. No source was seen that describes the structure of Handel's lessons without fugues, and no program that plans partimenti by phrases or keys.

- Order: the tonic is established, then sequence, then cadence. The spinning-out is longer than the opening; its units are about half as long, and the harmony speeds up towards the cadence.
- Closes are graded: half or simple inside, compound at joints, double or compound at the end. Never two equal closes in the same key side by side.
- A new key needs its foreign note and a full cadence; a sequence alone does not establish it. The later a key comes, the fewer bars it gets.
- Three units in a sequence, two to four normally. This number is from modern teaching.
- German terms with sources are in section 8 of the report. "Kopfmotiv" has none; "Kopf" has.

Where the sources disagree, or the pieces disagree with them:

| Question | For | Against | For the planner |
|---|---|---|---|
| Full close at home early on | Fenaroli 37 of 37; Mattheson | Kirnberger: bad after 2 or 4 bars | Yes, but light, and the bass runs on |
| First new key in major | V: all sources, Fenaroli 21 of 23, Handel 7 of 8 | nobody; the automatic key reading (vi 4, V 2) was wrong | V |
| First new key in minor | III: Koch, Mattheson 1731, Fenaroli 10 of 14, Handel 7 of 10 (iv 3, v 0) | v: Kirnberger, Mattheson 1713 | III mostly; iv in Handel's manner, v in Fenaroli's |
| Sequence right after the opening | Fischer, Handel | Fenaroli 5 % | Depends on the manner |

## Decisions

- The new planner gets **files of its own** and a small switch in `src/engine/index.js`, as the motets did. Reason: the `romantic*` branches (up to 107 commits ahead) rewrite `plan.js`, `form-plan.js`, `index.js`, `voicing.js`, `diminution.js`.
- Baroque only. Renaissance, romantic and impressionist output stays byte-identical (`node tools/fingerprint.mjs`).
- Links and saved pieces from before keep giving the exercise they describe.
- No passage of a real piece goes into the engine.
- **One piece in layers.** The composer writes structure, then chords, then a moving bass, then figuration and ornament, and keeps every layer. An option takes a layer away or puts it back. It never composes another piece.

- **No steering by statistics (user's decision, 2027-01-01, after listening: "still much worse than Handel").** Shares, counts and averages do not say what convinces. A critic hears a piece and says in words what is weak; the change is made by musical taste; the critic hears it again. Counting serves only to find wrong notes and crashes. Grades of blind readers may compare versions, they are no target.
- **Study before program.** One idea is first worked out by hand as a whole piece and revised with the critic until it convinces. Only then is the way it was made written as a procedure.
- **One idea per piece, and everything grows from it**: opening, changes of key, links, most inner closes. The first version took Handel's ground plan and filled it with formulas; that is why it sounds put together.
- The critic gets all voices, not only the bass.

Further decisions follow from the reports.

## Work packets

| Packet | Content | State |
|---|---|---|
| 0 Measures, common notation, this file | `tools/{read,compare}-structure.mjs`, `tools/structure-settings.mjs` | done |
| 1 Analysis | the five reports | done |
| 2 Specification | `SPEC-STRUCTURE.md`, rewritten for what was built | done |
| 3 Composer | `src/sonata/` (the first planner, `src/partimento/`, was given up) | done |
| 4 Motion and ornament | `src/sonata/vary.js`, `finish.js` | done |
| 5 **The first piece** | genre `adagio`, home page, first visit, switch for the level of detail | done |
| 6 Review by a critic in words | eight rounds and a blind comparison | see the end of this file |
| 7 **Composition page** | five groups of sections that fold, side list, search in both languages (`src/ui/sections.js`, `settings-search.js`) | done |
| 8 Merge of `main`, German, full test run | | done |

### Packet 3, first stage

`src/partimento/`: `cells.js` (heads, chains, closes, octave rule in beats), `plans.js` (four archetypes, routes through the keys), `compose.js` (all sections fitted together at once), `index.js` (then bass, voices and ornament of `src/engine`). Not connected to the app.

60 settings (8 keys, 12 to 20 bars, 4/4, four voices): 60 composed, no error in harmony, voice leading or figures, 91 ms each. **The rules that know only the listed blocks and link blocks were left out of this count**; their replacements are still to be written (SPEC-STRUCTURE 7).

| Median | Today, auto | New, first stage | Handel |
|---|---|---|---|
| bars with one bass note, % | 24 | 7 | 0 |
| bass notes per bar | 2.6 | 3.7 | 4.6 |
| inner closes that stand still, % | 13 | 0 | 0 |
| inner full closes per 10 bars | 3.3 | 2.0 | 1.5 |
| bars in sequences, % | 17 | 38 | 29 |
| new bass chords per bar | 1.9 | 3.5 | 2.7 |

The groups differ: the new one has one style and 12 to 20 bars, today's has eight sets and up to 32.

Known gaps: only quarters in the bass; nothing grows towards the end (harmony in the last quarter of a piece is slower than in the first, 0.7); the first bar hardly ever returns recognisably; 3/4, other styles and chosen blocks are missing.

Blind test 1: five new pieces, five of today, five by Handel, without labels, two independent readers.

| Mean of 7 grades | Today, auto | New | Handel |
|---|---|---|---|
| Reader A | 2.4 | 3.1 | 4.3 |
| Reader B | 2.7 | 3.1 | 4.4 |

Reader B by subject: new pieces better in drive, closes, keys, material and ending, **worse in rhythm (1.8, today 2.8)**. Both readers name the same faults in the new pieces: only quarters; a new key set down after a close without its dominant; the same way to the dominant again and again; the same chain twice in one key. Reader A found sevenths that do not resolve where a chain breaks off; **the checker does not see them**, so the new rules must.

Then corrected: a new key enters by its dominant, sevenths at the seams fall, repeated closes and chains cost more, chains in half notes, and `motion.js` (one rhythmic idea, denser towards the end). 120 settings: 120 composed, 118 without an error under the rules that apply, 315 ms; bass notes per bar 5.1, no bar with one bass note.

Blind test 2 (other pieces, one new reader): **today 3.0, new 2.7, Handel 4.3. Worse than before.** Rhythm stayed at 2.1 (today 3.4), material fell to 2.4. Reason: small notes were laid over the finished bass by a mask of beats. The reader calls them "loose eighths instead of a bass idea". Also: two chains side by side at home, no keys in the second half, 6/5 on 4 falling back to 3 before the dominant. Lesson: more notes per bar met the target of the measure and made the music worse.

Then rebuilt: the rhythm is part of the material. Heads carry their own figure, chains have one figure that is the same in every copy and richer the second time, runs are scales in eighths, closes stay plain. The mask is gone. Plans changed so that two chains never stand side by side at home and the head comes back at least once in every plan. 120 settings: 119 without an error under the rules that apply.

Blind test 3 (other pieces, two new readers):

| Mean of 7 grades | Today, auto | New | Handel |
|---|---|---|---|
| D | 2.6 | 3.3 | 4.0 |
| E | 2.8 | 3.7 | 4.1 |

On average both readers put the new pieces above today's in all seven subjects; one single piece of today (M) reaches or beats them. Five pieces in each group, so this is a strong hint and no proof. The corrections named below came after this test and have not been judged by a reader.

Wishes both readers share, still open:

- The head is only moved to other keys. It should return shortened, divided or with a new continuation.
- The figure dies after the sequence. It should reach the last cadence.
- Before the end the same 6/5 on 4 comes two or three times and takes the force out of the close.
- Pieces with the same head begin alike (two pairs among five). More heads, or heads put together from parts.

Found and corrected: a seventh that did not resolve where the chain of fifths breaks off; a diminished chord that did not go to its tonic; triads in root position side by side at a change of key; restruck notes in the 4/2-6 chain; one and the same ending everywhere.

### Packet 5: the first piece

- Every way in that chooses nothing (first visit and "Compose" on the Composition page, "Compose one for me" on the first page) leads to the same composer with the same care.
- The seed draws key, mode, metre, length, character, structure, main idea and figuration **together**, as one whole that fits, not each by itself. The result is ordinary settings, so that everything can be seen and changed on the Composition page afterwards.
- A choice of the user binds only that one thing. The rest stays drawn, and every control shows the value that is in use, never an empty or neutral one.
- Simpler by one press, on the practice page, always in sight (see "Simpler at a press").
- Conditions, over 200 seeds:
  - none without a solution, none with a checker error;
  - no key, metre, style or structure takes more than a third of the pieces, and two seeds in a row differ in at least three of these;
  - ornaments in every piece, none in the way of a figure that is to be practised;
  - the measures above inside the middle half of the real pieces, or a reason why not;
  - independent readers grade it by the scale of report 5: no average below Handel's by more than half a grade;
  - ready in about the time of today (median 0.6 s, longest 3.8 s).
- Somebody should **listen** to it. The motets were only ever judged by reading.

### Simpler at a press (part of packets 4 and 5)

| Step | What is heard and seen |
|---|---|
| As composed | everything: moving bass, figuration, ornaments |
| Chords | the same harmonies as plain chords over the plain bass, same key, same bar numbers |
| Bass alone | the plain bass with figures: the partimento to be played |

Today "Plain chords" is the first entry of a list inside the menu "Figuration". It takes the figures away for good: to get them back, they must be chosen again. And it leaves the divided bass as it is, because the engine writes that into the piece (`src/engine/diminution.js`).

Conditions:

- One press each way, without a menu and without composing again. Bar, loop, key and upper voices stay.
- Going back gives exactly the same notes as before, also after reloading and from a link.
- "Chords" has no passing or neighbour notes in any voice, the bass included. So the exercise carries its plain bass.
- The choice stays for the next piece, until it is changed.
- Print and export give the step that is shown.
- The checker passes the chords as well as the full piece.

### Packet 7: Composition page

One agent, after everything else, with `main` merged in first.

- Sections by subject instead of today's 11 in a row, the few that matter first and the rest folded.
- Search over names, hints and options, in both languages, including terms of the other one.
- At the side a list of all sections; the present one is highlighted while scrolling, a click jumps there. On a phone it becomes a bar or a menu.
- Keyboard and screen reader: real links, `aria-current`, focus moves along. Links to settings and saved settings keep working.
- German in the same commit, seen in the browser on DE at phone width (`CLAUDE.md`).
- **Conflicts:** `src/ui/controls.js`, `home.js`, `main.js`, `style.css` and `lang/de.js` are also changed by all later `romantic*` branches. So the new layout goes into new files where possible, controls keep their ids, and `controls.js` changes mainly in the place where the sections are put together. Best order: `romantic` into `main` first, then this packet on top. Merging into `main` is the user's decision.

## Found on the way

- `generate` with a form but without `modulation.means` throws a TypeError in `linksFor` (`src/engine/plan.js`). The page always sets both. Report 1 checks who can meet it.

## How a piece is made (learned from study 1, `tools/studies/tied-bass.txt`, with a critic in words)

The order of decisions, and later the order of the composer:

1. **The idea is an action, with a verb**: "somebody dares, clings, gives way", not "leap, tie, step".
2. **The end before the middle**: which question does the idea leave open, how does the last line answer it? The idea itself brings about the ending or is overcome there.
3. **The one place where it goes to the extreme** (longest, highest, barest, for once not at all). Everything before leaves it room; its means are not spent early.
4. **The cadences**: which is a real arrival, which a breath, which is promised and refused. Not every piece refuses one.
5. **The bass in long stretches** with a direction each; where it walks, runs, stands. Plain bars are a decision too.
6. **The soprano at once against it, as one melody** with a summit; once at least it takes the idea from the bass.
7. **Both alone, heard as a stranger**: what do I expect now? Give it, delay it or refuse it. Who can foretell three bars changes the third. After a great moment: simplicity.
8. **Inner parts last**: they hold what can be held and bring the note that gives the chord its face. A mistake that cannot be mended without bending the lines has its cause further back.

What changed the piece most: unequal lengths of the same gesture (one hold really long), formulas between the events turned into events, a fine progression moved from an inner part into the soprano.
What still gives it away beside Handel: every beat is expressive, the harmony changes on every beat, keys are passed through and not lived in.

### State of the studies (2027-01-01)

- `tools/studies/tied-bass.txt` (G minor, 4th version): a fresh critic believed bars 1-8 of version 3 to be a good master of 1720 or "a very good pupil of one", not bar 9 (a key left before it was entered) and bars 11-12 (soprano and bass tied and released together: suspensions on paper only). Both changed; verdict on version 4 pending.
- `tools/studies/stride.txt` (G major, 1st version): walking bass, plain bars, real arrivals in D and E minor, one stop. Verdict pending.
- Tools: `node tools/study.mjs <study> [folder]`, `node tools/listen.mjs study|piece <file|id> <folder> [tempo]` (mp3 with the sounds of the app; the user cannot easily play MIDI).

Learned for the engine, because writing by hand ran into it:
- The hand must hear the running notes of the bass (`ends` = last small note) AND the main notes from beat to beat (`running` in `voicing.js`).
- The octave of a written soprano is binding (`topExact`), else the engine sinks where it is comfortable.
- A diminished seventh over the leading note in the bass enters freely.
- Missing: suspensions in eighths (7-6 within one beat). The checker calls them foreign notes; the figures of bars 11-12 in study 1 lack their 7.
- A right hand in close position needs wider limits for alto and tenor than a choir.
- The optional rules in `voicing.js` leave all existing pieces unchanged (fingerprints n=25 equal in all four languages).

**Verdict of the fresh critic on both studies.** Study 1, version 4: "on the pupil's desk, yes, today"; the late soprano in bars 11-12 is "the heart of the piece". Study 2: the first phrase, the held F sharp in bar 9 and the stop convince; its fault was that the piece did not know afterwards that the stop had happened. Version 2 (not judged yet): bar 8 walks the whole hill down, bars 14-16 hesitate once more (D, D sharp, E) and then walk as in bar 2.

What both have in common where they are good: the bass does one thing that can be said with a verb, and the good moments come when that action meets resistance; the strongest change is the smallest, one note bent while everything else stays.

**The habit to avoid, in the next studies and above all in the program:** the climax in the middle with the soprano lifted to its highest note over a sinking bass, then home by the shortest road with the same 6/4, octave drop and last three notes. So:
- the last phrase is planned first and remembers what happened;
- the climax may lie low, early or in the bass;
- closes differ within a piece and between pieces; the 6/4 is one ending among several;
- study 3 is written under these conditions: no 6/4 at the end, no falling bass under a high soprano, climax low or early.

### Decision (user, 2027-01-01): it stays a generator

After hearing tied-bass 4 and stride 2: "way better". A stock of composed pieces that the program only varies was proposed and rejected: "the whole idea was to build a generator". No neural network of our own either (proposed against, not contradicted).
- The program invents the idea itself: what the bass does, its rhythm, what the soprano does against it. Studies teach the procedure; they are never shipped as material.
- Order of the generator: action -> last phrase and extreme place -> cadences and keys -> bass and soprano together -> inner voices (`voiceEvents` with `topExact`, `running`).
- Test of a round: several pieces from different seeds, whole scores to a critic in words, then mp3 for the user. Also side by side, for the habit: do they tell the same story?

### The generator after the verdict on "D major" (user, 2027-01-01)

The user on the first invented pieces (frame.js, invent.js): "The D major one sucks. There is 0 consideration for overall arch, melodic lines as well as clear thematic development." Cause: everything was decided beat by beat; the idea had no rhythm of its own, nearly all quarters, so nothing could be recognised or developed.

Rebuilt, theme first:
- `src/partimento/theme.js`: a germ of two beats with its own rhythm and one turn (leap, chord, run, knock, turn), spun out to two bars; objections a musician would make.
- `src/partimento/develop.js`: a course (ascent, descent, below, dark, refused) chosen by the character of the theme; one summit with height saved for it; theme, answer, sequences broken off, theme in another key, theme over the held fifth, return, farewell that remembers the germ.
- `src/partimento/weave.js`: harmony and the free voice last, over the whole piece; `cycle()` finds how a fragment can be harmonised so that both voices and the chords repeat.
- `tools/invent.mjs <seed> <key> <bars> <folder> [tempo]`, `COURSE=...` forces a course. Where four voices have no room the texture thins.
- `voicing.js`: a written soprano (`topExact`) is no longer judged for its leaps (`sung`), only for fifths and octaves. 20 pieces in each of the four languages unchanged against HEAD.
- `frame.js`, `invent.js` are superseded.

Critic on the first four pieces of this kind: G minor and E minor "each contain an idea Handel would have recognised", D major "scales in search of a piece"; above all "they tell one story four times". Hence the courses. General advice: soprano as one sung sentence before any pattern; develop the most characteristic part of the theme; let inner voices live (suspensions, texture that thins for a reason).

Known limits: 4/4 and baroque only, 16 bars tried; checker reports a chord over the held fifth as a 4/2 that does not resolve.

Second verdict (five courses): "clearly better in plot, in themes, and in giving the peak a consequence"; C minor and E minor "on another level"; inner voices vanish at decisive moments; the event always on the downbeat of bar 13; one rhythm hammered. Done since: the bar of the event varies; way down by step; fourth of the 6/4 and 4-3 resolves in its voice; inner voices may take a new place where a phrase begins (`fresh`), no compulsory full chord over a held bass (`strict`), so the texture thins far less; of three voiced versions the one with the fewest faults is kept.
Open: soprano in breaths (too many held notes against the theme in the bass); inner voices with suspensions and entries; answers that overlap; theme search returns the same contour too often (G minor 31 and D major 32 had the same theme).

### Direction (user, on round-2 G minor, 2027-01-01): blocks from the masters

"Largely noodling around as it does not hit clear climaxes, relieving cadences and nice use of tension building like suspensions. Figurations are much nicer and melody also improved a little. The melody can also be driven largely by building blocks which are combined in an interpolation style. For the basis it's likely smartest to pick a set of WELL PICKED melodic building blocks which nicely combine with certain bass progressions and are chosen from a composer like Bach or another idiomatic composer from the era."
- So: a curated set of blocks (soprano with its bass progression and figures), each with its source (work, bar), from real scores, never from memory. The generator combines and interpolates them.
- Tension by suspension chains, release by real cadences, climax where both meet.

### Blocks, state of 2027-01-01

- `tools/blocks-extract.py` → `src/partimento/blocks.js`: 27 passages from Corelli's slow trio-sonata movements (op. 1, 3, 4), each with job (open, half, answer, chain, climax, close, farewell), tension, chords and source. Choice, jobs and chord names are ours, the notes are public domain; nothing of the edition's annotations is copied.
- `src/partimento/splice.js`: weaves a phrase from several blocks. The line leaves one block and goes on in another only where the harmony agrees, suspensions resolve, the voices meet by step or small leap and no fifths or octaves arise. Runs of 3 to 12 beats.
- `src/partimento/combine.js`: courses (theme, theme again in the near key, chain, climax with its peak, farewell), registers for the whole piece at once, joins filled by step, figuration, tenor added.
- `tools/combine.mjs <seed> "<key>" <folder>`: text with the source of every stretch, mp3, wrong notes.
- Tried and dropped: whole blocks one after the other. One piece became a complete Corelli movement in another key.
- Open: critic's third round; more blocks (few openers, climaxes and farewells recur); 3/4; the app.

### From blocks to rules (user, 2027-01-01)

"The blocks is hardcoding sections not rules. This leads to exact repetitions, no?" Yes: with whole passages, more than half of the bars of 30 pieces in one key had been heard note for note before. Now only the framework of a passage is kept; its surface is written by rules (`src/sonata/vary.js`). Of 300 bars in 20 pieces 10 to 16 had been heard before, and 19 or 20 of 20 openings differ.

Integrated as form `sonata`, genre `adagio`. Everything above about `src/partimento/`, `tools/combine.mjs`, `tools/invent.mjs`, `tools/study.mjs` and the studies is history; the files are in `runs/superseded/` (not in git).

**Round 6 of the critic.** Better than round 5: real cadences, composed bridges, endings with ground. Common faults: the height is not governed, the theme is cut short when it returns, sections begin with a jolt; D major and F major had the same last bars. Answer: the theme returns along its whole path, more ways to close, several drafts weighed by rules of register and line.

**Rounds 7 and 8.** Each better than the one before. Mended: suspensions left lying on a close, missing leading notes. Afterwards, not heard by the critic yet: a theme that leaves no higher note for the climax gives way to another.
Open: the climax is often reached by a leap; 24 bars have not been judged since round 6; 3/4; more passages. Next: packet 7, then packet 8.

**Climaxes that climb, two waves in 24 bars** (`src/sonata/climb.js`). Blind comparison with the version before, eight pairs, a fresh critic: seven for the new one. Open: several pieces in a row share the ladder of equal half notes; the bass under it often zigzags; 3/4; more passages.
