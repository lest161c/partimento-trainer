# BACH-1a: findings of agent A

All 22 chorales are in `data/a/`, converted by script. Four voices and `phrases` have equal sums, all tokens parse, the last chord fits the key. Differences to a second encoding are listed note by note in each file's `notes`.

## Sources and licences

| Source | Used for | Licence it states |
|---|---|---|
| github.com/craigsapp/bach-370-chorales (**kern, Breitkopf edition) | 18 files | "Copyright (C) 2009 Craig Stuart Sapp", "Licensed with Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)" (LICENSE.txt) |
| tobis-notenarchiv.de (Capella XML, from the Bach-Gesellschaft edition and manuscripts) | wie-schoen-leuchtet, jesus-bleibet, christ-lag, ich-will-hier; check of the other 18 | "Die Werke bzw. Inhalte dieser Webseite stehen unter der Lizenz CC BY-NC-SA 4.0"; derived works must carry "Quelle: www.tobis-notenarchiv.de" (/wp/urheberrecht-und-nutzungsbeschraenkungen/) |
| github.com/musedata/humdrum-bach-chorales-185 (CCARH, Bach-Gesellschaft vol. 39) | check of 386, 434, 269, 416 only | "licensed (not sold)", own restrictive agreement (LICENSE.txt); nothing copied |
| bach-chorales.com (score images) | looked at to check 1/6 and 147/10 | not looked up; nothing copied |

**Both sources used for the data are non-commercial and share-alike; the app is under the MIT licence.** That needs a decision before the data ships.

## Not in the kern source with that number and key

- 1/6 and 147/10: not in the Breitkopf collection.
- 4/8 (kern in D, Bach in E minor) and 244/17 (kern in D, labelled "244/15,17", Bach in E flat): transposed there, so taken from the full scores in Bach's key.

## To settle

- **jesus-bleibet**: interludes left out; one obvious slip corrected (tenor bar 53). Open: tenor bar 12 beat 2 (F#3 or A3), bass bars 54-55 (octave).
- **wie-schoen-leuchtet**: one obvious slip corrected (tenor, last bar, D4 not E4).
- **nun-danket**: Breitkopf differs from both Bach-Gesellschaft encodings, which agree with each other: even quavers against dotted rhythm in the tune (at 12 and 42), two tenor places, bass 32-35 an octave higher.
- **wie-soll-ich**: alto at 13 and 43, many bass octaves. Ends on E major (Phrygian).
- **allein-gott**: real differences in the inner voices and bass at 11-16 and 29-31.
- **brich-an**: tenor in the last bar (at 45.5), bass octave at 22. Breitkopf has it twice (nos. 9 and 361); 361 used.
- **wachet-auf**: Breitkopf shortens two line ends; the cantata has 4 quarters more. Pitches identical.
- One or two notes: ein-feste-burg-80 (bass octaves at 14.5 and 47), herzliebster-jesu (tenor at 23, D4 or A3; bass octave at 40), es-ist-genug (alto at 58, octave), ach-herr (bass at 61.5, B natural or B flat), ich-steh (tenor at 24, D3 or F#3), ich-will-hier (last bass note, octave), vater-unser (tenor at 17.5), christ-lag (tune at 34.5, C#5 or C5 in E minor; tenor at 46).
- No pitch differences: o-haupt, jesu-meine-freude, wer-nur, befiehl-du, ich-bins, aus-meines, nun-komm.
