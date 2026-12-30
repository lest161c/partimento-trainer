# Figurations and manners: sources

For `src/figuration/patterns.js` and `src/figuration/manners.js`. Each section belongs to one manner; its id stands in the heading.
**[D]** marks our own decision: a choice of ours, or common knowledge about a style that we did not find in a source we could open. All weights and all values of `amount` are [D]. So are the note values: the renderer writes thirty-second and sixteenth notes where the sources often leave the number of beats free.
The places are named in `PLACES`. `step_up`, `step_down`, `third` and `leap` say how the melody goes on after the note; `from_below`, `from_above` and `after_leap` say how the note is reached. `second` is a second beat in three that is no shorter than the first [D].

## Renaissance

### `ortiz`: Ortiz, divisions
- Source: Diego Ortiz, *Trattado de glosas* (Rome 1553), [scan](https://imslp.org/wiki/Trattado_de_Glosas_(Ortiz,_Diego)). Read in the Spanish text given in a [master's thesis on the treatise](https://upload.wikimedia.org/wikipedia/commons/c/c4/Tratado_de_Glosas_de_Diego_Ortiz._Hacia_el_bajo_continuo.pdf) (fol. 3r to 4r); the music examples were not checked.
- Which: the first and most perfect manner ends the gloss on the note that was glossed, then goes on. The second is freer and moves into the next note another way. Playing by ear without regard to the setting is rejected. Our `glosa` is the first manner, `division_long` and `division` are the second.
- Where: most of the first book (fol. 5r to 20v) is about cadences; after them come rising and falling notes. The player writes out the part and puts a gloss where he wants one, so not everywhere.
- [D] The exact notes of our figures. `groppo` in this manner; `tirata`, which has the wide leaps to itself, while `passing` fills thirds.

### `diruta`: Diruta, keyboard
- Source: Girolamo Diruta, *Il Transilvano* (Venice 1593, 1609), [scan](https://imslp.org/wiki/Il_Transilvano_(Diruta,_Girolamo)). Read through [an article with English quotations, *Harpsichord & Fortepiano* 20/1, 2015](https://mircat.org/moa/journals/hfp/articles/2015_20-1_11.pdf) and [an article in ZGMTH 20/1, 2023](https://storage.gmth.de/zgmth/pdf/1188).
- Groppo: belongs to the cadence, on the last note but one of the soprano clausula.
- Tremolo: main note and upper neighbour, for half the value of the note. At the beginning of some ricercars and canzonas, and wherever wanted, best in a hand that has one part only.
- Tremoletti: on notes that descend by step (the article names Merulo). Ours is `upper_mordent`.
- Accento: goes up a step, then falls a third. Clamatione: slides up from the third below, even or dotted.
- Diruta advises against divisions on the notes of a fugue subject. We do not observe this: our pieces have no marked subjects.
- [D] Accento only before a step down; clamatione at the opening and on notes reached by a leap. Tremoletti stand on the lower note of the step (`from_above`).

### `ren_dance`: dance band
- Source: Thoinot Arbeau, *Orchésographie* (1589), [scan](https://imslp.org/wiki/Orch%C3%A9sographie_(Arbeau,_Thoinot)), through [Jeremy Montagu, *Drum Rhythms for Dance Music*](https://www.jeremymontagu.co.uk/drumrhythms.pdf).
- Pavane: one long and two short beats of the drum, unchanged through the whole dance. This is `r_pavane`. Galliard: six beats, the fifth silent. `r_galliard` is the second half of these six, written in every bar [D].
- [D] Divisions when a strain is repeated. The keyboard dances printed by Attaingnant in 1531 are described as elaborated, but we could not open a study that says where.
- [D] `r_beats`. The rhythm of the particular dance comes from the genre, not from the manner.

## Baroque and galant

### `corelli`: Corelli, Italian adagio
- Source: Arcangelo Corelli, Sonatas op. 5, nos. 1 to 6, with graces for the slow movements (Roger, Amsterdam 1710), [scans](https://imslp.org/wiki/12_Violin_Sonatas,_Op.5_(Corelli,_Arcangelo)). Study: Neal Zaslaw, "Ornaments for Corelli's Violin Sonatas, op. 5", *Early Music* 24/1, 1996, [doi](https://doi.org/10.1093/earlyj/XXIV.1.95) (not open to us).
- Known from catalogues and reviews: the graces are for the slow movements; that they are Corelli's own was claimed by the publisher and is disputed.
- [D] All figures and places: runs over long notes and into leaps, trills at closes, a plain bass. This is how the edition is commonly described; we did not compare it bar by bar.

### `french`: D'Anglebert and Couperin, suite
- Sources: Jean-Henry d'Anglebert, *Pièces de clavecin* (1689), with 29 signs explained, on them [Beverly Scheibert, *Jean-Henry D'Anglebert*](https://publish.iupress.indiana.edu/projects/jean-henry-d-anglebert-and-the-seventeenth-century-clavecin-school); places after Georg Muffat, *Florilegium secundum* (1698), as summarised by [Jon Baxendale](https://lyrebirdmusic.com/adding-ornaments-to-grand-siecle-organ-and-harpsichord-music/). Muffat writes for strings in the French manner; Baxendale recommends his rules for the keyboard.
- Which: d'Anglebert's table names the tremblement appuyé (upper note held first), the pincé, the cheute with pincé and the coulé on a third.
- Where (Muffat): pincé almost anywhere except on quick notes; port de voix on good notes of a rising line, alone or with a pincé; light trills on good notes of a falling line; a third is best filled; the final note of a cadence rarely has a trill.
- In our places: port de voix `from_below`, light trill `from_above`. A port de voix no longer stands on every close, only where the line rises into it [D].
- `r_brise`: the [style brisé](https://en.wikipedia.org/wiki/Style_bris%C3%A9) of lute and harpsichord is irregular by nature. A regular delay of the middle voices is a simplification [D].
- [D] The prepared trill at the cadence. Couperin's own table was not compared.

### `bach`: J. S. Bach, Explication
- Source: J. S. Bach, *Explication* in the *Clavier-Büchlein vor Wilhelm Friedemann Bach* (1720), read from a [picture of the autograph page](https://clavierandmore.wordpress.com/2023/06/22/1720-bach-explication-der-manieren/).
- Which: `trill` from the upper note (Trillo; with an afterturn: Trillo und Mordant); `mordent`; `turn` (Cadence); `trill_turned` from below or above (Doppelt-Cadence); `appoggiatura_low` and `appoggiatura` with half the note (Accent steigend, fallend). The table also has Accent und Mordant, which is our `port_de_voix`, and Accent und Trillo, our `trill_prepared`.
- [D] All places: the table says nothing about where. The accents rise and fall into the note, so they stand `from_below` and `from_above`. `passing`.

### `bach_prelude`: J. S. Bach, prelude
- Source: Prelude in C, BWV 846a in the *Clavier-Büchlein* and BWV 846 in *The Well-Tempered Clavier* I (1722), [scores](https://imslp.org/wiki/Prelude_and_Fugue_in_C_major,_BWV_846_(Bach,_Johann_Sebastian)).
- One figure of broken chords for nearly the whole piece: `amount: 'all'` is right here and only here. Bach's last bars leave the figure and end on a held chord; ours keep the last chord.
- [D] The form for groups of three.

### `galant`: Quantz and C. P. E. Bach
- Sources: Johann Joachim Quantz, *Versuch* (1752), [chapter VIII](https://de.wikisource.org/wiki/Versuch_einer_Anweisung_die_Fl%C3%B6te_traversiere_zu_spielen/VIII._Hauptst%C3%BCck) and [chapter IX](https://de.wikisource.org/wiki/Versuch_einer_Anweisung_die_Fl%C3%B6te_traversiere_zu_spielen/IX._Hauptst%C3%BCck); C. P. E. Bach, *Versuch* I (1753), chapter 2, [German and English](https://versuch.cpebach.org/).
- Appoggiatura: half of the note, two thirds of a dotted one (Quantz VIII, 7 and 8; [Bach 2.2, 11](https://versuch.cpebach.org/v-html/part-I/chapter-2/section-2/I-2-2-p11.html)). On the beat before longer notes, before cadential trills, at half cadences and on final notes ([Bach 2.2, 9](https://versuch.cpebach.org/v-html/part-I/chapter-2/section-2/I-2-2-p9.html)). From below almost only if it repeats the note before (2.2, 10).
- Filled thirds: short passing appoggiaturas between notes that move in thirds (Quantz VIII, 6).
- Trill: from the upper note ([Bach 2.3, 5](https://versuch.cpebach.org/v-html/part-I/chapter-2/section-3/I-2-3-p5.html)); with an afterturn on longer notes, least fitting before a step down on short ones (2.3, 13). Quantz IX, 7: every trill has an appoggiatura before and two small notes after it.
- Short trill: joins a note to the next without afterturn (2.3, 30 and 31). We put it on a note reached and left by a step down [D]. Turn: on steps and leaps, at cadences, on repeated notes, not on very short ones (2.4, 3 and 6). Double appoggiatura: 2.6. Mordent-like strokes on leaping notes: Quantz VIII, 15.
- Not too many: Quantz VIII, 19 compares ornaments with spices.
- Left hand: `alberti` is named after [Domenico Alberti](https://en.wikipedia.org/wiki/Alberti_bass), who was not the first to use it. `octaves` is the murky bass ([note in the edition of Bach's *Versuch*](https://versuch.cpebach.org/v-html/part-I/introduction/notes/I-intro-5-n1.html)). [D] where they stand, and `drum`.

### `naples`: Durante and Fenaroli, partimento
- Sources: Francesco Durante, *Partimenti diminuiti*, [scan](https://imslp.org/wiki/Partimenti_Diminuiti_Del_Sig.re_Francesco_Durante_(Durante,_Francesco)); on the teaching: [Giorgio Sanguinetti, chapter on partimento in Italy](https://www.simpk.de/fileadmin/user_upload_sim/Dokumente/Forschung/Publikationen/Geschichte_der_Musiktheorie/Leseprobe_Bd._12_2._Sanguinetti_Partimento.pdf), p. 120.
- Sanguinetti: a partimento is first realised with plain consonances, then made into music by diminution and imitation. Pupils in Naples wrote long series of diminutions on cadences, the rule of the octave and bass progressions. A [review of his book](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/40EAFFF959BABAD97B16B8A0C53A7C55/S1478570615000512a.pdf/giorgio_sanguinetti_the_art_of_partimento_history_theory_and_practice_new_york_oxford_university_press_2012_pp_xiv_385_isbn_978_0_19_539420_7.pdf) adds that each of Durante's exercises follows a short specimen.
- [D] Which figures, and that a sequence keeps its figure on every step. The figures are not copied from Durante's specimens.

## Romantic

### `chopin`: Chopin, nocturne
- Sources: Jan Ekier, [performance commentary to the Nocturnes, National Edition](https://www.chopin-nationaledition.com/wp-content/uploads/2017/05/nocturnes_commentaries.pdf); on op. 9 no. 2 also [this survey](https://en.wikipedia.org/wiki/Nocturnes,_Op._9_(Chopin)).
- Where: Ekier gives like places plain at first and with Chopin's variants only when they return, and warns against too many. The left hand of op. 9 no. 2 keeps its wide spacing, held by the pedal, while the melody grows richer with every return. Hence `return` for every ornament but the trill at the cadence. `fioritura` has the greatest weight there [D].
- Trill from the upper note: so Chopin's pupil Mikuli, but Niecks contradicted him, and Ekier decides case by case. We follow Mikuli [D].
- [D] The notes of `fioritura`, a small stand-in for Chopin's free runs; `turn_late`, `grace`. `lh_wide` is an even arpeggio, not the bass and chords of op. 9 no. 2.

### `chopin_waltz`: Chopin, waltz
- Source for the kind of piece: Frédéric Chopin, [Waltzes](https://imslp.org/wiki/Waltzes_(Chopin,_Fr%C3%A9d%C3%A9ric)). No study of the ornaments was found.
- [D] Bass and two chords all through, short graces on repeated notes and leaps: general knowledge of the style.

### `chopin_mazurka`: Chopin, mazurka
- Sources: the stress falls on the second or third beat ([Berliner Philharmoniker, lexicon](https://www.berliner-philharmoniker.de/en/stories/a-short-piano-lexicon/what-is-a-mazurka/)); op. 7 no. 1 has short ornaments on the second beat over a bass note and two chords ([listening guide](https://pressbooks.cuny.edu/understandingmusicbmcc/chapter/6-music-of-fryderyk-chopin/)).
- [D] The kinds of ornament; trills from the main note. Mordents and trills stand on the stressed second beat (`second`), on repeated or on long notes; the third beat has no place of its own. `r_mazurka` puts the dotted rhythm of the tune into the chords.

### `mendelssohn`: Mendelssohn, song without words
- Sources: a [dissertation, UC Santa Barbara](https://escholarship.org/content/qt9845g48f/qt9845g48f.pdf) (seen in extracts): one accompaniment figure generally goes through a whole piece; [Mayuko Wada, PTNA encyclopedia](https://enc.piano.or.jp/en/musics/23382): mostly a melody in the right hand over a figure in the left, in three parts.
- [D] Hardly any ornament, and which ones: all have weight 1, and the planner paints fewer notes if every weight is low. In op. 19b no. 1 the figure lies between the hands; `lh_wave` gives it to the left hand.

## Impressionist

### `debussy`: Debussy, arabesque
- Source: [Two Arabesques](https://en.wikipedia.org/wiki/Two_Arabesques) (published 1891): parallel sixth chords at the opening of the first, then a left hand in arpeggios.
- [D] The rest. Debussy's triplets against eighths cannot be written by our renderer.

### `satie`: Satie, Gymnopédie
- Source: *Trois Gymnopédies* (1888), [overview](https://en.wikipedia.org/wiki/Gymnop%C3%A9dies). [Teaching notes](https://viennapianoschool.com/blog/satie-gymnopedie-no1-piano-practice) describe a bass note, then a chord, and no new attack on the third beat. This is `r_gymnopedie`.
- [D] No ornament at all.

### `ravel`: Ravel, old dances
- Source: *Le tombeau de Couperin* (1914 to 1917). [An article in Studia UBB Musica](https://studia.reviste.ubbcluj.ro/index.php/subbmusica/article/download/2007/1933/3796) describes the mordent of the Prélude, played on the beat after the French baroque rule, and ornaments as part of its old flavour.
- [D] The other figures and all places.

## Patterns outside the manners
Without a source of their own, [D]: `arp_up`, `arp_down`, `broken`, `pedal_top`, `neighbour`, `mixed`, and the dance rhythms `r_sarabande`, `r_polonaise`, `r_siciliana`, `r_gigue` and `r_waltz`, which follow the usual descriptions of these dances.

## Closes

Data: `src/figuration/close-data.js`; how it is applied: `close-time.js` (lengths of the chords), `closes.js` (melody, inner voices, left hand). [D] = our own decision, not read anywhere.

**Read note by note** (types only, no passage is copied): Chopin nocturnes op. 9, 15, 27, 32, 37, 48, 55, 62, waltzes op. 18, 34, 64 and mazurkas; Grieg, Lyric Pieces; Schumann, Kinderszenen; Bach, English and French Suites; Corelli; C. P. E. and W. F. Bach; Couperin; Debussy, Suite bergamasque.

**Counted.** Full closes labelled PAC in the annotated corpora; share of closes in percent.

| | metre | closes | arrival on the first beat | in mid-bar | dominant at least a bar | tonic before the beat | leap into the tonic |
|---|---|---|---|---|---|---|---|
| Chopin, mazurkas | 3 | 138 | 80 | 0 | 51 | 4 | 47 |
| Grieg | 4 | 69 | 29 | 51 | 39 | 14 | 24 |
| Bach, suites | 3 | 118 | 92 | 2 | 3 | 44 | 18 |
| Bach, suites | 4 | 90 | 72 | 24 | 1 | 46 | 11 |
| Corelli | 4 | 390 | 49 | 51 | 1 | 1 | 2 |
| Corelli | 6/8, 12/8 | 90 | 47 | 40 | 3 | 0 | 15 |
| C. P. E. Bach | 3 | 87 | 98 | 0 | 3 | 5 | 8 |
| C. P. E. Bach | 4 | 145 | 65 | 24 | 6 | 1 | 4 |

The nocturnes have no cadence labels. A simple search (bass falls a fifth, tonic in both outer voices, on the first beat or in mid-bar) finds 197 places in 36 files, several of them editions of the same piece: 28 in mid-bar, 18 with the tonic before the beat, 31 with a leap, 91 with a left hand that goes on. These numbers are rougher than the table.

**Taken from it**
- Nocturne: long dominant; a run that falls after a leap up, arrival often in mid-bar; or a long second degree with a short tonic before the beat; a breath, then an upbeat; the left hand never stops; a richer run when the phrase returns.
- Waltz: a whole bar of dominant in running eighths or one long fifth degree, a short tonic, a rest, the upbeat on the third beat. Mazurka: dotted beat, stress or late arrival on the second beat.
- Song: broad six-four and dominant, 9-8 and 4-3 on the arrival.
- Suites: 3-2-1 with the tonic before the beat in somewhat less than half of the closes, the bass walks or breaks the chord in the last bar, half closes with a sigh.
- Italians: the prepared fourth and its late third, straight to the tonic, in slow four often in mid-bar. Galant: scale from the high tonic, trill on the second degree, sighs at half closes, falling octave in the bass.

**Our own decisions [D]**: the weights inside a set (set so that the shares above are roughly met); the formulas for Ortiz, Diruta, Renaissance dances, Debussy, Satie and Ravel, for which no closes were counted; the sets for figures without a manner; two formulas taking turns within a piece; the earlier chords make room for at most two and a half bars; a phrase that returns with another kind of close keeps its first quarter; no octaves between melody and bass from note to note, which also rules out the leap 5-1 over the bass 5-1 that Chopin writes often.
