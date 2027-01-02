# Guide to Practica Partimenti, the partimento trainer

[Open the trainer](https://lest161c.github.io/partimento-trainer/). It runs in the browser and needs no account. You can also download it as one file, see the [README](../README.md).

A partimento is a bass line with figures. You play the bass with the left hand and find the upper voices with the right. This guide shows how to practise that here, picture by picture.

## The first page

![The first page, with letters on its parts](images/home.png)

- **A. A new partimento.** Choose a harmonic language and, if you like, a dance or another kind of piece. Then press "Compose one for me". "Choose what it drills" opens the page with all choices.
- **B. Changes of key.** Opens a list below. Each period has its own ways into another key; press one to drill it.
- **C. Rule of the octave**, one scale by 13 composers.
- **D. Harmonise a melody.** The tune is given.
- **E. Historical basses** by Fenaroli and Handel.
- **F. Figurations and ornaments** over easy chords.
- **G. My shelf**, with the pieces that you have saved.

After your first exercise there is also a button "Go on where you stopped".

## The first ten minutes

1. Open **Library**, press the blue book by Handel, and open Exercise 1.
2. Press **Play** and listen once.
3. Set **Realisation** to "Hidden". Play the bass, and say the numbers in circles.
4. Add chords with the right hand. Press **Uncover** when you are stuck.
5. Press **Next key** and do it again.

## The library

![The library: search, tags, a shelf with books, and the pieces of the open book](images/library.png)

- **A. Search.** Type a name, a key or a metre. A word with # looks only at the tags: `#cadence`.
- **B. Tags.** Press one or more. The number says how many pieces have the tag. The pattern tags come from this program's reading of the bass.
- **C. Books.** Fenaroli's Books 1, 2 and 4, Handel's exercises, the rules of the octave and the melodies. Press a cover to open the book.
- **D. My shelf.** The pieces that you have saved.
- **E. A piece** with its key and the first notes of its bass. Press it to practise.
- **F. Learned.** Tick it to keep count.

While you search, the covers show in which books something was found. Press a cover to see only that book.

![Search for minor pieces with a romanesca bass: two exercises by Handel](images/search.png)

### Saving pieces

Press **Save** on the practice page, or S on the keyboard. Give the piece a name and your own tags.

![The form for saving, with a name and tags](images/save.png)

The trainer keeps the notes themselves, the key, the choice of upper voices and the figuration. The piece stays there after you close the browser.

**Move** puts a piece into a folder. The shelf shows one folder after another; press a name to open or close it. "Next piece" on the practice page then stays in the folder.

The shelf belongs to this browser on this device. If you clear the browser's data, it is gone. "Save the shelf to a file" makes a safe copy, and "Add pieces from a file" brings it back, also on another device.

## Importing scores

Any score in MusicXML can become a partimento: its bass with figures, and a suggestion for the upper voices.

1. Open **Library**, **My shelf**, and press **Import scores**. Or drop the files anywhere on the page. Several at once are fine.
2. Look at the title and the composer. If the file names no composer, the field asks for one. "Unknown" is allowed.
3. Choose a folder, or type the name of a new one.
4. Press **Import**, then **Practise it now**.

The line above the preview says where the figures come from:

| What the page says | What it means |
|---|---|
| Figures as printed | The score has a basso continuo. Its bass and its figures are taken as they stand. |
| Figures read from the other parts | The score has no figures. The program reads the chords that sound over the bass, without passing notes. This is a suggestion. |
| Figures by the rule of the octave | There is only a bass. |

You can choose another bass, other bars, another source of the figures and another key. To correct a figure, press it or the bass note above it, type for example `6/5`, `7/#` or `#`, and press Enter. Two figures one after the other are typed with a space: `7 6`. An empty field is a plain triad. Corrected places are marked.

On the practice page an imported piece works like the historical basses: other keys, drills, figurations. If the upper parts of the score are at most three single lines, you find them under **Voicing** as "The original parts".

Good to know:

- Programs write MusicXML under Export: MuseScore, Sibelius, Finale, Dorico. Their own files, PDF and pictures cannot be read.
- An exercise has one metre and one key signature and at most 96 bars. From a longer score the page suggests 32 bars.
- The files stay on your computer. An imported piece cannot travel in a link; save the shelf to a file instead.

## Rules of the octave

![Comparison of the rules, one line for each composer](images/octave.png)

The bass plays a scale. Each line shows the chords of one composer, step by step. Press a name to practise that scale; on the practice page, "Next composer" plays the same bass in another century.

![Beethoven's minor scale as a storm: sighs over a restless left hand](images/setting.png)

Each scale opens as a small piece in the manner of the composer, with a metre, a tempo and a texture of its own. The bass keeps the scale. Choose "Plain chords" under "Played as" to see the bare rule. Ornaments and figurations are drilled on the plain chords.

"His own rule" means that the chords follow a written source. "Our reading" means that they are this program's suggestion of the style.

## Harmonising a melody

![A melody with the harmony still hidden](images/melody.png)

1. Open a melody, a hymn or one of the famous tunes by Chopin, Mendelssohn and Schumann. Only the tune is shown.
2. Find a bass and chords at the keyboard.
3. "With bass" adds a bass, "Shown" adds everything. Under **Harmony** you choose between three suggestions and the setting from the hymn book.

**Bach's melodies** have a book of their own, also on **Home**: 24 chorales, the Air, the Largo for two violins and two songs. Under **Harmony** the first entry is what Bach wrote. Under the two songs, bass and figures are Bach's; he left the inner voices to the player, so those are a suggestion. Eight of the chorales are also in the schema puzzle.

## The practice page

![The practice page, with letters on its parts](images/practice.png)

- **A. The piece.** Go to the next piece or variant, compose a drill from its patterns, change the key, choose other upper voices, pick a figuration, save, export.
- **B. Key area.** The tint shows the relation to the home key.
- **C. Pattern.** A thick line marks a pattern that you can drill, for example a cadence.
- **D. Figures.** The intervals above the bass, as in the old prints.
- **E. Scale degrees.** The place of the bass note in the current key, always in a circle. So a 6 is an interval, and ⑥ is a degree.
- **F. Form line.** The whole piece in one line. Press a pattern to loop it, or drag over bar numbers to loop these bars. In a piece with a form the top row shows its parts: press a letter to loop that part. In melodies each letter is a line of the verse, in partimenti a part between cadences; the same letter means that the music comes back.
- **G. Now.** The figure, the bass note and its degree, in large type.
- **H. Keyboard.** A square mark is the bass, round marks are the upper voices.
- **I. Player.** Stop, step back, play, step forward, loop, tempo.
- **J. Realisation.** Hidden, top voice only, or shown. **Uncover** shows everything for a moment.
- **K. Picture.** Opens the panel described below.
- **Analysis.** Under the score, closed at first. It lists each part with its keys, its patterns, in melodies also its chords, and the way into a new key. In melodies and historical basses this is the reading of the program, not of the composer.

"View, sound" holds the rest: which labels are shown, the size of the score, the metronome, the count-in and ten sounds, among them harpsichord, piano, organs and strings.

![The menu for view and sound](images/view-menu.png)

## Figurations and ornaments

Press **Figuration**. The harmony stays the same; only the way of playing changes.

![The menu with all figurations and ornaments](images/figure-menu.png)

You can use several figures at once. They are painted into places that suit them: a trill on the dominant before a close, a passing note into a leap of a third, one figure on every step of a sequence, a rocking left hand for a whole phrase. Everything between stays as composed.

- **In the manner of** takes the figures of a composer or a treatise as a ready palette, for example Couperin's suites or Chopin's nocturnes. Dances and other kinds of pieces on the Compose page bring their own.
- **Tick single figures** to change the palette, or to make your own mixture.
- **How much is painted** goes from "At cadences only" to "Wherever it fits".
- **Other places** distributes the same figures anew.
- **Where they stand** lists the bars, and names the chosen figures that found no place in this piece.
- **Plain chords** takes everything away.

A manner also writes the cadences of composed pieces in its own rhythm: broad and late in a nocturne, with a trill in a baroque dance. Your own mixture leaves the cadences as composed. The basses of the library are never changed.

![Fenaroli, Book 1, No. 1, in the manner of Quantz and C. P. E. Bach](images/figure-manner.png)

To drill one figure through a whole piece, press F: it plays the next one alone, wherever it fits.

The same four bars by Fenaroli (Book 1, No. 1), first plain:

![Plain chords](images/figure-plain.png)

**Arpeggio, up and down.** The chord of the right hand is broken. The lowest and highest note stay where they were.

![Arpeggio in the right hand](images/figure-arp_wave.png)

**Alberti bass.** Low, high, middle, high in the left hand. The right hand plays only the melody.

![Alberti bass in the left hand](images/figure-alberti.png)

**Wide arpeggio.** Bass, fifth or sixth, tenth.

![Wide arpeggio in the left hand](images/figure-lh_wide.png)

**Romantic piano.** Wide arpeggios of a nocturne, a broken chord between bass and melody, soft repeated chords, a low bass with chords for waltz and mazurka, a tolling bass for the march, a melody in octaves or in thirds and sixths, a melody in the left hand below chords, one repeated note in the middle, chords whose inner voices creep by semitones. A romantic piece that you draw or compose opens with the sound of the piano and all its voices visible, unless you have chosen something else; other music gives you your usual view back. Every romantic combination has three or four ways of being played, each with its own metre, tempo and texture, and *New variant* may bring another one. Full chords in both hands are kept for the chorale, the march and a few contrasting parts. In most romantic pieces the texture changes with the form: the middle part has another one, and now and then the first part comes back loud, in octaves. The notes that you see together are meant with the pedal.

**Dance rhythms.** The inner voices strike the chord again in the rhythm of a waltz, a sarabande, a polonaise and so on. The melody and the bass stay.

![Waltz: the bass alone on the first beat](images/figure-waltz.png)

**Trill.** Every note begins with its upper neighbour. That is a drill. For real music choose "At cadences only".

![Trills in the top voice](images/figure-trill.png)

**Mixed ornaments.** A different one each time.

![Mixed ornaments in the top voice](images/figure-mixed.png)

How to drill with them:

1. Tick **Write out two bars only**. The trainer shows the model, and you go on alone. "Uncover" shows the rest.
2. Start with "Slower" and a low tempo.
3. Loop one pattern, and press F after a few rounds to meet it in another figuration.
4. Change the key.

A bass that already runs stays as it is, because an Alberti bass on top of it makes no sense. Where an ornament would cause parallel fifths or octaves, it is left out.

## Pictures of the harmony

Press **Picture**, or P for the next one. The picture follows the music.

![The Tonnetz beside the score](images/picture-beside.png)

If you hide the figures and the upper voices, the picture shows only the bass. It never gives away what you have hidden.

| Picture | How to read it |
|---|---|
| ![Tonnetz](images/picture-tonnetz.png) | **Tonnetz.** One step to the right is a fifth, one step up to the right a major third. Each triangle is a triad. Major stands on its base, minor on its point. Chords that share two notes share an edge. The yellow line shows the way of the last chords. |
| ![Circle of fifths](images/picture-fifths.png) | **Circle of fifths.** Major outside, minor inside, diminished in the middle. Tinted: keys that the piece has visited. Black ring: the key now. Red: the chord now. |
| ![Chromatic circle](images/picture-clock.png) | **Chromatic circle.** The twelve notes like a clock. Pale: the scale. Red: the chord. The same shape in another place is the same kind of chord. Good for whole-tone and diminished chords. |
| ![Bass steps](images/picture-steps.png) | **Bass steps.** The seven degrees of the bass. Thick lines are steps that this piece takes often. The strong line is the step just taken. |
| ![Lines of the voices](images/picture-lines.png) | **Lines of the voices.** Three bars of all visible voices. Height is pitch. Suspensions have a colour of their own. |

## Composing your own exercise

![The Compose page, with letters on its parts](images/settings.png)

Everything is set so that it goes together. You can press Compose at once and change only what you want to practise.

- **A. Search.** Finds sections, blocks, forms, dances and styles by name or description, in English and in German. Everything else is hidden meanwhile; Escape or "Show everything" brings it back.
- **B. All sections.** The one you are reading is highlighted. A click leads there. On a phone this is one line below the header.
- **C. Harmonic language.** Baroque, Renaissance, romantic or impressionist. Each has its own patterns and its own rules.
- **D. Dance or kind of piece.** The quick way: a minuet, a pavane, a nocturne. It fills in everything below.
- **E. Compose.** The same settings and seed always give the same piece. "Compose with a new seed" gives a new one.

A folded section says in one line what is set in it. Press the line to open it; the browser remembers what you opened. Under **Let the program choose** you draw a combination of blocks that work well together. It fills in the whole page. Limit it to a period or a kind, or pick one from the list.

### Combinations and recipes

![The book of recipes in the library](images/recipes.png)

The book "Recipes" in the Library holds 77 combinations. Each says which block opens, which goes on and which closes. "Or" marks blocks that can replace each other. "Compose" plays one version at once, "Show the settings" lays it out on the Compose page, and "Then try" suggests the next step.

To make your own:

1. Take one block that opens, one or two that move, and one that closes. That is enough for 16 bars.
2. Change one thing at a time: the middle block, the mode or the form.
3. Not sure what fits? Tick many blocks, or press "Select all". Every exercise then draws a few that go well together. The focus "much" makes a block come up more often.

**Random composition**, at the top of every page, needs no choice at all: a new piece, any period.

### Form

![The forms, each with a picture of its parts](images/forms.png)

Equal letters are the same music. The width shows the length of a part.

- **Chosen by the program** takes a form that is usual in the language and fits the length.
- **A form of your own:** type letters, for example ABACA. A stands in the home key.
- **What comes back** can return as before or with ornaments.
- **No form** puts blocks one after the other. Use it to drill one pattern again and again.

Some forms need a certain length or a second key. The page then changes this and says so. If a form finds no solution, the piece is composed without it, and a message tells you. Four voices and more bars help.

![A minuet: A travels to a new key, B finds the way back, A' closes](images/form.png)

### Motets

Choose the Renaissance language and the kind of piece "Motet", or the form "Points of imitation". A motet has no building blocks. Each phrase, called a point, has its own motif, and the voices enter with it one after another. The next point often begins before the last one has ended.

- **Church mode** sets the scale. "Automatic" takes the mode that suits the tonic. Below the list you see the mode and its signature.
- **Manner** names the composer whose habits the rules follow. All music is newly made; there is no text.
  - *Palestrina:* imitative counterpoint after the habits of his masses, long points, calm lines.
  - *Early Monteverdi:* many short points, after two motets of 1582. This is not the composer of the madrigals.
  - *Schütz:* speaking motifs with repeated notes and groups that answer each other, after two motets and his small concertos. The continuo is missing.
  - *Praetorius:* the program first makes a tune of its own, like a chorale, and treats it line by line. It is simpler than his own settings. Under **Tune** you can take a real chorale of his time instead, for example "Vom Himmel hoch"; it sets the church mode, and the line under the title names its first print and the lines that are used.
- **Length:** 12, 16, 24 or 32 bars of 2/2 or 4/4, with three or four voices.
- Related keys, building blocks, style, difficulty, pace, last cadence, hands and ornaments on the Compose page have no effect on a motet.

![A motet: small arrows mark the voices that enter with the motif](images/motet.png)

On the practice page:

- A small arrow marks each entry of the motif. Rests are written in all voices, so that you see who enters next.
- The brackets above the score name the points and the cadences. The panel "Now" tells which voices bring the motif and which voice has which clausula.
- **Hidden** shows and plays only the lowest sounding voice, with figures. Whoever sings lowest, tenor or alto, is written there. Organists accompanied choirs from such a part.
- **Top voice** adds the soprano. **Shown** gives all voices, and a motet opens this way.
- The numbers in circles count from the final of the mode: in D Dorian, B is ⑥.
- **Figuration** offers only ornaments for the top voice. Broken chords and dance rhythms would break up the voices. There are no other upper voices to choose, because the voices are the piece itself.

A motet that you saved or shared earlier, made of blocks, still opens as it was.

### Key and patterns

Press a field of the circle for the key, and tick the related keys that the exercise may visit. Under "What is drilled" you can tick **ways of changing the key**. With nothing ticked, the exercise takes what is usual in its language.

![Romantic ways of changing the key on the first page](images/keys.png)

Each way says from which level the program uses it by itself, and which keys it reaches. Capital numbers are major keys, small ones minor keys.

Under "Building blocks" you choose what the exercise drills:

![Building blocks as cards, each with a small picture of its bass](images/blocks.png)

Each card shows the bass with its degrees in circles and the figures above. Two or three blocks are enough for one exercise.

## English or German

The switch at the top right changes the language at once, also in the middle of a piece. The browser remembers it. Names you give to your own pieces are left as they are.

## On the phone

![The practice page on a phone](images/phone.png)

The same page in one column. The player stays at the bottom.

## Keys

| Key | Does |
|---|---|
| Space | Play or pause |
| Arrows | Previous or next chord |
| Home | Back to the start |
| L | Loop |
| R | Uncover or cover |
| N | New variant or next piece |
| K | Next key |
| F | Drill the next figuration, with Shift the one before |
| P | Next picture |
| S | Save |

## What it cannot do

The upper voices, the names of patterns and the keys of historical pieces are suggestions of a program, not of the composer. The manners follow what composers and treatises say or show about their figures, as far as we could read it; how often a figure appears, and many of the places, are our own choice. `FIGURATION-SOURCES.md` says which is which. If your teacher disagrees with the program, trust your teacher.

## Schema puzzle

![A bass with free places and a tray of pieces](images/puzzle.png)

On **Home**, press "Schema puzzle". A real bass or melody stands in the score, with numbered places. Drag each piece from the tray to the place where it belongs. You can also press a piece and then a place.

- A piece that fits drops in, with a singing bowl. One that does not gets a knock on wood, and the line above the tray says why.
- The circles are the scale degrees. For a melody, compare them with the red discs on the pieces.
- Some pieces belong nowhere.
- "Listen" plays the music with all voices.
