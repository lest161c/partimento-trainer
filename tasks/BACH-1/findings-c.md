# BACH-1c: findings, source 2

All 22 chorales are in `data/c`. 21 come from the music21 corpus (Margaret Greentree's MusicXML), 147/10 from a LilyPond file, because the corpus has no 147. Converted by script. The script checks: equal sums of the four voices and `phrases`, lines ending on a soprano note, ties joining equal pitches, last chord against the key.

## Licence: for comparison only

- music21 `corpus/license.txt`: "Some encodings included in the corpus may not be used for commercial uses or have other restrictions: please see the licenses embedded in individual compositions or directories for more details." (https://raw.githubusercontent.com/cuthbertLab/music21/master/music21/corpus/license.txt)
- music21 `README.md`: "The encoded musical scores in the corpus have their own copyrights and licenses". So the BSD licence of music21 does not cover them.
- In most of the files: "PDF © 2004 Margaret Greentree", "used by permission". That permission was given to music21; no licence for others is stated. Her site jsbchorales.net now belongs to a gambling page, so her own terms could not be read.
- 147/10: https://www.victoria.uma.es/varios/ly/Bach-147-Jesus_Bleibet_Meine_Freude.ly says only "Edited by Nancho Alvarez"; no licence found. Another typesetting with a clear licence is on IMSLP (#563034/563035, Vladimír Váša, CC BY 4.0). It differs in at least one tenor note and in the octave of one bass line, see below.
- Conclusion: do not ship `data/c` in the MIT app. Bach's music itself is in the public domain; the Bach-Gesellschaft scans are the safe reference.

## To settle in the comparison

Checked by eye against the Bach-Gesellschaft edition (BGA), only at the places named. The other chorales were not compared with a score.

| id | Point |
|---|---|
| wie-soll-ich | The source mixes the continuo into the bass. The sung bass differs in seven places, listed in `notes`; the data keeps the source's reading. **Decide which bass the app shows.** |
| wachet-auf | Ends of both parts: source F2 Bb2 Eb2, BGA singers F3 Bb2 Eb3. The BGA is written in values twice as long. |
| christ-lag | Source in D minor. Put up a tone to E minor, as in BGA vol. 1, p. 124. |
| ein-feste-burg-80 | First soprano note: eighth and rest in the source, quarter in the BGA; the quarter is used. Low alto A3 in bar 2 is right. |
| ach-herr | Alto upbeat of the repeat: G4 in the source, Bb4 in the BGA; Bb4 is used. The bass leap C4 D3 is right. |
| wie-schoen-leuchtet | No fermatas in the source, lines set by the text. Second horn left out. |
| ich-steh | Continuo has its own part; `B` is the sung bass, which goes above the tenor in bars 5 to 7. |
| jesus-bleibet | "lass' ich", tenor: B3 as in the BGA; the IMSLP typesetting has E4 there, and the next bass line an octave higher. Instrumental bars left out. |
| wachet-auf, nun-danket, es-ist-genug, wie-schoen-leuchtet | Rests after a line's last note count to the next line, as the format says. |

## Tune and authenticity

Tunes and sources from bach-chorales.com; 147/10 and 227/1 from Wikipedia. That site does not discuss authenticity, and Bach digital was down (error 503), so **authenticity still has to be checked there**. No doubt about any of the 22 was found. "Own work" below means the movement belongs to a Bach work.

| BWV | Tune | Harmony |
|---|---|---|
| 244/54, 244/17, 244/44, 248/5 | Hassler 1601 | own works |
| 140/7 | Nicolai 1599 | own work |
| 147/10 | Schop 1642 | own work; same music as 147/6 |
| 80/8 | Luther 1529 | own work; known only from copies (Altnickol c. 1744-47 and later) |
| 1/6 | Nicolai 1599, after an older tune | own work |
| 227/1 | Crüger 1653 | own work |
| 244/3 | Crüger 1640 | own work |
| 244/10 | anonymous, c. 1505 | own work |
| 4/8 | Luther 1524, after Victimae paschali | own work |
| 60/5 | Ahle 1662 | own work |
| 245/40 | anonymous, Strasbourg 1577 | own work |
| 248/12 | Schop 1641 | own work |
| 248/59 | anonymous, Wittenberg 1529 (Wikipedia: 1535) | own work |
| 36/8 | Luther/Walter 1524, after Veni redemptor | own work |
| 104/6 | Decius (attributed), 1539 | own work |
| 416 | anonymous, Leipzig 1539 | first version of 245/5 |
| 269 | anonymous, before 1598 | single chorale, survives without text |
| 386 | Crüger 1647 | single chorale, survives without text |
| 434 | Neumark 1641, printed 1657 | single chorale, survives without text |
