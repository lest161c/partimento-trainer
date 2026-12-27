# Review as a keyboard student

Tested: `dist/partimento-trainer.html` from `file://` in headless Chromium, built 27 Dec 06:59. Mouse and key events were simulated; the sound was read from the scheduled events, not heard. Scripts and pictures: `runs/user/`. Nothing in the code was changed.

Verdict: composing, playing and looping work well on a laptop or tablet, and sound, cursor and highlighting agree. The practice page is unusable on a phone held sideways and broken on an upright phone for long pieces. Several everyday actions lose or change the student's exercise without a word.

## A. Fix first

1. **Phone sideways: no score.** 844 x 390, any length, Compose. The score pane is 20 to 22 px high; the rest is buttons, form line and keyboard. Scrolling does not help. (`land-prac.png`, `land8.png`)

2. **The space bar does the wrong thing after a click.** Space is announced as "play", but focus stays on whatever was clicked. All repeated with real clicks:
   - Click "New variant", press Space: the exercise is replaced by another one. There is no way back.
   - Click "Next key", press Space: it moves on to another key.
   - Click a block in the form line (loop is set), press Space: the loop is removed and nothing plays. This is the most natural way to practise one block.
   - Click "Shown", or move the tempo slider, press Space: nothing happens.

3. **A shared link can hold a different exercise from the one on screen.** Compose in C major. Settings, tonic E, do not compose. Practice: C major is still shown, with no hint that the settings have changed. Export, "Copy a link to this exercise": the link says E major. Reloading also replaces the C major piece with one in E major. The link should use the settings of the exercise shown, and the page should say that the settings have changed since. (`stale-practice.png`)

4. **"Rule of the octave" often contains no complete octave.** Default settings (ascending, descending, compound cadence, 16 bars), seeds 1 to 40: a full 1 to 8 rise in 20 of 40, a full 8 to 1 fall in 17, both in only 8. Seeds 1, 3 and 6 have neither. The rest are half scales, under the names "Ascending octave" and "Descending octave" and beside the text "Bass rises 1 to 8". SPEC 4.1 allows halves, but a student who ticks the octave should get it whole at least once, and halves should be named as halves. (`i.mjs`; bass degrees per block)

5. **Upright phone, 24 or 32 bars: the page is wider than the screen.** On 390 px the page is laid out 421 px wide with 24 bars and 579 px with 32. The bar numbers cannot shrink below about 18 px.
   - The form line runs off the right edge.
   - Playhead and loop frame are placed by percentage and no longer match the numbers: with "Loop 9 to 10" the frame stands over bars 6 and 7.
   - The Export menu opens largely outside the screen.
   (`phone-prac.png`, `phone360d-pop-export.png`)

## B. Should be fixed

6. **"New variant" forgets the key.** Compose in C, "Next key" (G major), "New variant": back in C major. Anyone working through the keys has to transpose again each time.

7. **Covered bars give the answer away.** View, sound: "Uncover each bar only after it has been played once". Noteheads vanish but their ledger lines stay, so the number and height of the low notes can be read. It also looks like a drawing fault. Preset Galant schemata, seed 11, Shown, bars 11 to 21. (`ledger.png`)

8. **A wish for modulation is dropped in silence.** Learned style, three voices, 8 bars, imitative entry and suspension chains, related keys on: none of 20 seeds modulates. The summary still promises "may visit G major, A minor"; the page then says "no errors, no warnings". The engine records `relaxed:1` to `relaxed:3`, and `main.js` leaves these out of its message. (`short.png`)

9. **Upright phone, any length: you cannot see the score and change the realisation together.** At 390 x 844 the page is 987 px high. Hidden/Hint/Shown, Uncover, tempo and View lie below the edge. "Transpose to" and "Upper voices" are missing altogether, with nothing to say so. (`phone16.png`)

10. **At 360 px the settings page overflows too** (376 px wide). The Compose button and the Practice tab are cut at the right edge. (`phone360d-set0.png`)

11. **Export follows the current view but does not say so.** Under "Hint" the MusicXML has only top voice and bass, under "Hidden" only the bass. All three files have the same name, so versions are easily confused. MIDI always has all voices. The menu should offer "Bass only", "With hint", "Full".

12. **Presets contradict the style text.** "Galant solfeggio" is described as "three voices", yet the preset Galant schemata gives four. Choosing the style by hand gives three.

13. **Four voices are hard to read.** Alto and tenor both have stems down on slightly shifted heads, so two stems stand side by side at almost every chord. Seconds and dotted notes become clusters. At the smallest score size the upper staff is a blur. A shared stem for equal values would help. (`hard-toccata.png`, `gsharp.png`, bars 1 to 6; `small.png`)

14. **Pasting a shared link into a tab where the page is already open does nothing.** Only the address changes; there is no `hashchange` handling. The link works in a new tab.

15. **The chosen "Upper voices" are lost** on "New variant", on reload and in links. The interface notes admit this for links; the page does not tell the student. *(Read in the code and notes; my reload trial had only one version to choose from.)*

## C. Smaller points

16. **Form line, upcoming parts too pale while playing or stepping:** 1.5 to 1.9 : 1 in light and 1.8 to 2.5 : 1 in dark mode; 4.5 : 1 is the usual minimum. The pale "5 3" for a plain triad has 1.8 and 2.3 : 1.
17. **Form line, names of drilled blocks are cut at the bottom:** p and g lose their tails ("Compou...", "Converging"). Undrilled names are complete. (`first-practice.png`)
18. **Form line, long pieces:** names shrink to "To...", "Co...", "Ba...", or one letter on a phone.
19. **Changing the tempo during the count-in drops the rest of the count-in** and starts at once. Clicking a bar in the score during it does the same.
20. **Wrong numbers get a poor answer.** Tempo 500 or -3, seed -1 or 1.5: "Unknown value, set to auto" or "set to 1". The allowed range (30 to 200) is not named. An empty seed becomes 0 without a message.
21. **Choosing far too many blocks** (every "Select all", 8 bars) makes the bottom bar 171 px high with a list of 36 names. That is nearly a quarter of a laptop screen.
22. **Siciliana preset, then another preset:** the key stays minor. Nothing says that the first preset changed it.
23. **A slow case shows only "Composing".** G sharp minor, 32 bars, difficulty 5, five related keys: 11.8 s (other browser runs were active at the time). There is no progress and no cancel. On the practice page "New variant" shows no sign of work at all; usually it takes about half a second.
24. **Keyboard only:** everything I tried can be reached, focus is clearly visible, Escape closes the menus. But Compose is 94 Tab presses from the preset, and there is no shortcut to it.
25. **Pressing K while the page is still loading a shared exercise** throws "Cannot read properties of null (reading 'settings')" in `practice.js`. No visible harm.
26. **Damaged link:** `#s=garbage` is explained; `#s=%%%` is ignored without a word.
27. **The message at the top covers "New variant" and "Next key"** for four seconds. (`ledger.png`)
28. **MuseScore:** where a galant block drops the fourth voice, rests are printed among the notes (seed 11, bars 1 and 2). The page itself leaves them out.
29. **E flat minor:** the chip says G flat major, the circle marks the same key as F sharp.
30. **First visit:** the page is clear without help, but "Hint" (top voice only) is not explained where it stands, and the presets are easy to miss under "Custom".

## What holds up

| Check | Result |
|---|---|
| Sound against score | Three presets played to the end (173, 101 and 169 attacks) and 25 s of a fourth: every attack scheduled once, at most 0.01 ms from its written place, at speeds 0.8 and 1.5 |
| Highlighting | In the three complete runs every note lit. Median 65 ms after its scheduled time, longest 99 ms; 40 ms of that is the output delay the page allows for |
| Cursor | At most 3.6 px from the centre of the sounding head; never outside the score pane |
| Loop, bars 3 to 4 | Repeats exactly every 8 quarters, no gap, no notes beyond the end; loop limits entered wrongly are corrected |
| Count-in | 1 2 3 4, in 4/4 and 12/8 |
| Covered bars | Upper voices are not played while covered |
| Window size changed while playing | Continues, notes stay lit |
| Repeated generation | 15 variants, 15 different basses, 0.4 to 0.7 s each; five quick presses of N do no harm |
| Same settings and seed | Same notes |
| Through all keys with K | Back to C major after 12 steps; one checker warning in nine of the eleven other keys, none in C |
| Impossible choices | Phrygian without a minor key, no blocks, five keys in 8 bars: all explained and still composed |
| Exports | MusicXML in all three views opens in MuseScore; the full score was viewed. MIDI is saved with a valid header, not played. Print makes its pages; the printed result was not viewed |
| Network | No http request in the first-visit run |

Not tested: real phones, other browsers, screen readers, the sound by ear. The musical quality was not judged, apart from point 4.
