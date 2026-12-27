// Rules of the octave by composer. SPEC-PRACTICE.md, "Rules of the octave".
// kind 'written': the composer (or the teacher named) set this rule down; the chords are his, the upper voices ours.
// kind 'style': nobody has such a rule from his hand. It is our reading [D] of how his music treats a bass that moves by step.
// Notation: pattern-parse.js. Notes in [ ] share the time of one step of the scale, so chromatic notes never move a scale note off its beat.
// tell: [part, place of the step in that part (from 1), why]. Places are the same in both modes unless a mode is named.
const w = (id, name, years, from) => ({ id, name, years, kind: 'written', ...from });
const s = (id, name, years, from) => ({ id, name, years, kind: 'style', ...from });

export const OCTAVES = [
  s('palestrina', 'Palestrina', 'about 1525 to 1594', {
    about: 'Triads and sixth chords only. The one dissonance is a prepared suspension, and it marks the close.',
    basis: 'Read from the rules of strict vocal counterpoint: consonance on every note, 7-6 at the tenor clausula, a major third at the end in minor.',
    major: { up: '1(3 5 1) 2(4 6 2) 3(5 1) 4(6 1 4) 5(7 2 5) 6(1 3 6) 7(2 5) 1(3 5 1)', down: '1(3 5 1) 7(2 5) 6(1 3 6) 5(7 2 5) 4(6 2) 3(1 5) [2(1 4) ~(7 4)] 1(1 3 5)' },
    minor: { up: '1(3 5 1) 2(4 7) 3(5 1) 4(6 1 4) 5(7 2 5) #6(1 4) #7(2 5) 1(3 5 1)', down: '1(3 5 1) 7(2 5) 6(1 3 6) 5(7 2 5) 4(6 2) 3(1 5) [2(1 4) ~(#7 4)] 1(1 #3 5)' },
    tell: [['up', 2, 'A plain triad on 2: there is no dominant chord to prefer yet, only consonance over each note.', 'major'], ['up', 6, 'Raised 6 and 7 are musica ficta: they are sung only because the line climbs to the final.', 'minor'], ['down', 7, 'The tenor clausula, 2 to 1. The upper voice holds 1 as a seventh and falls to the leading note: 7-6, the only dissonance of the scale.'], ['down', 8, 'The last chord takes a major third.', 'minor']] }),
  w('rameau', 'Rameau', '1722', {
    about: 'The French rule in its classic form: 6/5 on the rising 4, the false fifth on 7, raised sixth on the falling 6, tritone on the falling 4.',
    basis: 'J.-P. Rameau, Traité de l\'harmonie (1722), as transcribed by P. Nicolas, Music Theory Online 25.4, example 3.', link: 'https://www.mtosmt.org/issues/mto.19.25.4/mto.19.25.4.nicolas.html',
    major: { up: '1(1 3 5) 2(7 4 5) 3(1 5) 4(1 2 6) 5(7 2 5) 6(1 4) 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 2 #4) 5(7 2 5) 4(7 2 5) 3(1 5) 2(7 4 5) 1(1 3 5)' },
    minor: { up: '1(1 3 5) 2(#7 4 5) 3(1 5) 4(1 2 6) 5(#7 2 5) #6(1 4) #7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 2 4) 5(#7 2 5) 4(#7 2 5) 3(1 5) 2(#7 4 5) 1(1 3 5)' },
    tell: [['up', 4, 'The added sixth, 6/5: for Rameau the mark of the subdominant on its way to 5.'], ['up', 7, 'The false fifth on 7: the dominant seventh with the leading note in the bass.'], ['down', 3, 'The raised sixth makes 6 a second degree of the dominant.', 'major'], ['down', 3, 'In minor no note is raised: 4/3 over the lowered 6.', 'minor'], ['down', 5, 'The tritone, 4/2: the bass falls from 5 to 4 under a chord that stays.']] }),
  w('heinichen', 'Heinichen', '1728', {
    about: 'Not a full octave. The bass touches 7 below, climbs to 6 and returns. 5-6 on 2 and 6, and no raised sixth on 6: it "only confuses the beginner".',
    basis: 'J. D. Heinichen, Der General-Bass in der Composition (Dresden 1728), Schemata Modorum, p. 745, read from the print; p. 765 on the omitted sixth.', link: 'https://archive.org/details/dergeneralbassin00hein_0',
    major: { up: '1(1 3 5) -7(2 5) 1(1 3 5) [2(4 6 2) ~(4 7)] 3(1 5) 4(6 1 4) 5(7 2 5)', down: '[6(1 3 6) ~(1 4)] 5(7 2 5) 4(7 2 5) 3(1 5) 2(7 4) 1(1 3 5)' },
    minor: { up: '1(1 3 5) -#7(2 5) 1(1 3 5) 2(4 #7) 3(1 5) 4(6 1 4) 5(#7 2 5)', down: '6(1 4) 5(#7 2 5) 4(#7 2 5) 3(1 5) 2(#7 4) 1(1 3 5)', upper: '5(#7 2 5) #6(1 4) #7(2 5) 1(1 3 5) 7(2 5) 6(1 4) 5(#7 2 5)' },
    tell: [['up', 2, 'The half step below comes first: it fixes the key before the climb begins.'], ['up', 4, '5-6 over one bass note: the triad turns into the sixth chord that leads on to 3.', 'major'], ['up', 6, 'A plain triad on 4, without the added sixth of Rameau.'], ['down', 1, '5-6 again, on the way back down.', 'major'], ['down', 3, '6/4/2, the only figure of three numbers in the table.'], ['upper', 2, 'Raised 6 and 7 stand apart in the book: these "extraordinary" steps do not belong to the scale itself.', 'minor']] }),
  s('bach', 'J. S. Bach', '1685 to 1750', {
    about: 'The scale as a chorale bass: a leading note into 5, 4/2 falling to the sixth chord, and a prepared 7-6 before the end.',
    basis: 'Read from the four-part chorales, where bass lines move by step in quarters under changing chords.',
    major: { up: '1(1 3 5) 2(7 4) 3(1 5) [4(1 6 4) #4(1 2 6)] 5(7 2 5) 6(1 3 6) 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 4) 5(7 2 5) 4(7 2 5) 3(1 5) [2(1 4) ~(7 4)] 1(1 3 5)' },
    minor: { up: '1(1 3 5) 2(#7 4) 3(1 5) [4(1 6 4) #4(1 2 #6)] 5(#7 2 5) #6(1 4) #7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 4) 5(#7 2 5) 4(#7 2 5) 3(1 5) [2(1 4) ~(#7 4)] 1(1 #3 5)' },
    tell: [['up', 2, 'The sixth chord on 2 without the fourth: Bach\'s chorales like it better here than the 4/3.'], ['up', 4, 'A chromatic step in the bass: 4 is raised and becomes the leading note of 5.'], ['down', 3, 'The sixth chord over the lowered 6 falls by half step to the dominant: the Phrygian turn.', 'minor'], ['down', 5, 'The bass keeps falling under the dominant, 4/2, and must go on to 3.'], ['down', 7, 'A prepared seventh over 2, resolved while the bass waits.'], ['down', 8, 'The major third at the end.', 'minor']] }),
  w('fenaroli', 'Fenaroli', '1775', {
    about: 'The rule of the Naples conservatories: 4/3 on 2, 6/5 on the rising 4 and 7, raised sixth on the falling 6.',
    basis: 'The rule this trainer composes with, as taught in F. Fenaroli\'s Regole musicali (1775). In major it agrees with the rules G. Furno printed, note for note. The raised sixth over the lowered 6 in minor is this trainer\'s reading.', link: 'https://partimenti.org/partimenti/collections/furno/the_method_1817.pdf',
    major: { up: '1(1 3 5) 2(7 4 5) 3(1 5) 4(1 2 6) 5(7 2 5) 6(1 4) 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 2 #4) 5(7 2 5) 4(7 2 5) 3(1 5) 2(7 4 5) 1(1 3 5)' },
    minor: { up: '1(1 3 5) 2(#7 4 5) 3(1 5) 4(1 2 6) 5(#7 2 5) #6(1 4) #7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 2 #4) 5(#7 2 5) 4(#7 2 5) 3(1 5) 2(#7 4 5) 1(1 3 5)' },
    tell: [['up', 4, '6/5, because 4 rises to 5. If it went elsewhere it would take a plain triad.'], ['down', 3, 'Over the lowered 6 the raised sixth is an augmented sixth.', 'minor'], ['down', 5, 'Falling from 5, the bass takes the notes of the chord before along: 6/4/2.']] }),
  w('vogler', 'Vogler', '1778', {
    about: 'The rule as it was taught where Beethoven grew up. Each chord is referred to its root, written below the bass.',
    basis: 'G. J. Vogler, Gründe der Kuhrpfälzischen Tonschule (1778), table VII, figure 9, as transcribed by M. Posen, Music Theory Online 29.4, example 58. Only the major scale is given there; the minor one is ours.', link: 'https://mtosmt.org/issues/mto.23.29.4/mto.23.29.4.posen.html',
    major: { up: '1(1 3 5) 2(7 4 5) 3(1 5) 4(1 2 6) 5(7 2 5) 6(1 4) 7(2 4 5) 1(1 3 5)', down: '7(2 5) 6(1 2 #4) [5(7 2 5) 4(7 2 5)] 3(1 5) 2(7 4 5) 1(1 3 5)' },
    minor: { up: '1(1 3 5) 2(#7 4 5) 3(1 5) 4(1 2 6) 5(#7 2 5) #6(1 4) #7(2 4 5) 1(1 3 5)', down: '7(2 5) 6(1 2 #4) [5(#7 2 5) 4(#7 2 5)] 3(1 5) 2(#7 4 5) 1(1 3 5)' },
    tell: [['down', 2, 'Vogler writes the root below: this is a seventh chord on 2 with a sharp third, a dominant of the dominant.'], ['down', 3, '5 and 4 share one long note in the right hand: the seventh is only a passing bass.']] }),
  w('furno', 'Furno', 'about 1817', {
    about: 'A rule for each step and what follows it. On the last step before the top, 7 has its false fifth; 4 changes with its goal.',
    basis: 'G. Furno, Metodo facile, breve e chiaro (Naples, about 1817), edition by R. O. Gjerdingen, pp. 2 to 5. The scale here follows his examples to their end, with the leaps 1 4 3 6 4 5 that he adds.', link: 'https://partimenti.org/partimenti/collections/furno/the_method_1817.pdf',
    major: { up: '1(1 3 5) 2(7 4 5) 3(1 5) 4(1 2 6) 5(7 2 5) 6(1 4) 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 2 #4) 5(7 2 5) 4(7 2 5) 3(1 5) 2(7 4 5) 1(1 3 5)', leaps: '1(1 3 5) 4(1 4 6) 3(1 5) 6(1 3) 4(1 2 6) 5(7 2 4 5) 6(1 3) 3(1 5) 4(1 2 6) 5(7 2 4 5) 1(1 3 5) ' },
    minor: { up: '1(1 3 5) 2(#7 4 5) 3(1 5) 4(1 2 6) 5(#7 2 5) #6(1 4) #7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 4) 5(#7 2 5) 4(#7 2 5) 3(1 5) 2(#7 4 5) 1(1 3 5)', leaps: '1(1 3 5) 4(1 4 6) 3(1 5) 6(1 3) 4(1 2 6) 5(#7 2 4 5) 6(1 3) 3(1 5) 4(1 2 6) 5(#7 2 4 5) 1(1 3 5)' },
    tell: [['up', 4, '"Whenever 4 takes a third, a fifth and a sixth, it rises to 5."'], ['down', 3, '"It is better to use a major 6th in the accompaniment, because it makes better harmony."', 'major'], ['down', 5, '"Stay with the same consonances as for the said 5."'], ['leaps', 2, 'Here 4 does not rise to 5, so it has a plain triad.'], ['leaps', 4, '6 neither rises to 7 nor falls to 5: third and fifth.'], ['leaps', 6, 'The minor seventh may be added, because 1 follows, or 6 with third and fifth.']] }),
  s('mozart', 'Mozart', '1756 to 1791', {
    about: 'Periods in small: the climb breaks off into a deceptive turn, the descent ends as a Prinner.',
    basis: 'Read from the cadence formulas of his keyboard music: six-four before the dominant, 6/5 on the leading note, 6-5-4-3 above 4-3-2-1.',
    major: { up: '1(3 1 5) 2(4 7 5) 3(5 1) 4(6 2) [5(3 1) ~(2 7)] 6(1 3) 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 4) 5(1 3 5) 4(6* 1 4) 3(5* 1) 2(4* 7 5) 1(3* 1 5)' },
    minor: { up: '1(3 1 5) 2(4 #7 5) 3(5 1) 4(6 2) [5(3 1) ~(2 #7)] [6(1 3) #6(1 4)] #7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) 6(1 3 #4) [5(1 3 5) ~(#7 2 5)] 4(#7 2 5) 3(5 1) 2(4 #7 5) 1(3 1 5)' },
    tell: [['up', 5, 'The six-four delays the dominant by one beat.'], ['up', 6, 'The deceptive step: 5 goes to 6, so the phrase has to try again.'], ['down', 3, 'The augmented sixth opens outwards to the six-four.', 'minor'], ['down', 5, 'The Prinner: 6-5-4-3 on top while the bass walks 4-3-2-1.', 'major']] }),
  s('beethoven', 'Beethoven', '1770 to 1827', {
    about: 'The scale turned into a drive: chromatic half steps push the bass up, and the falling bass slides down by half steps to the dominant.',
    basis: 'Read from the falling basses of the 32 Variations in C minor, WoO 80, and the opening of the Waldstein Sonata, op. 53. We know of no rule of the octave written by him; Vogler\'s is the one from his surroundings.',
    major: { up: '1(1 3 5) 2(7 4 5) 3(1 5) [4(1 4 6) #4(1 b3 6)] [5(7 2 5) ~(7 2 4)] [#5(7 2 4) 6(1 3)] 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) [7(2 5) b7(1 3 5)] [6(1 4) b6(1 4)] [5(1 3 5) ~(7 2 5)] 4(7 2 5) 3(1 5) 2(7 4 5) 1(1 3 5)' },
    minor: { up: '1(1 3 5) 2(#7 4 5) 3(1 5) [4(1 4 6) #4(1 3 6)] [5(#7 2 5) ~(#7 2 4)] [6(1 3) #6(1 4)] #7(2 4 5) 1(1 3 5)', down: '1(1 3 5) [#7(2 5) 7(1 #3 5)] [#6(1 4) 6(1 3 #4)] [5(1 3 5) ~(#7 2 5)] 4(#7 2 5) 3(1 5) 2(#7 4 5) 1(1 3 5)' },
    tell: [['up', 4, 'A diminished seventh over the raised 4: the pressure towards 5 is doubled.'], ['up', 6, 'Even 6 gets a leading note of its own.', 'major'], ['down', 2, 'From here the bass falls by half steps, as at the start of the Waldstein Sonata.', 'major'], ['down', 2, 'The falling chromatic bass of the 32 Variations.', 'minor'], ['down', 3, 'The major sixth chord darkens to minor over the lowered 6.', 'major'], ['down', 3, 'The lowered 6 carries an augmented sixth.', 'minor']] }),
  s('schubert', 'Schubert', '1797 to 1828', {
    about: 'Major and minor change places. Chords a third apart touch through one common note, and the way into the dominant leads through the minor subdominant.',
    basis: 'Read from the songs and late piano works: minor subdominant in major, flat submediant beside the tonic, Neapolitan sixth.',
    major: { up: '[1(1 3 5) ~(1 b3 5)] 2(7 4 5) 3(1 5) [4(1 4 6) ~(1 4 b6)] [5(1 3 5) ~(7 2 5)] 6(1 3) 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) 7(2 5) [6(1 3 6) b6(1 b3 b6)] [5(1 3 5) ~(7 2 5)] [4(1 4 6) ~(1 4 b6)] 3(1 5) 2(7 4 5) 1(1 3 5)' },
    minor: { up: '1(1 3 5) 2(#7 4 5) 3(1 5) 4(b2 6) [5(1 3 5) ~(#7 2 5)] #6(1 4) #7(2 4 5) 1(1 #3 5)', down: '[1(1 #3 5) ~(1 3 5)] 7(2 5) 6(1 3) [5(1 3 5) ~(#7 2 5)] 4(1 6 4) 3(1 5) 2(#7 4 5) 1(1 3 5)' },
    tell: [['up', 1, 'Major turns to minor over the same bass before anything else has happened.', 'major'], ['up', 4, 'The subdominant changes to minor: 6 falls to the lowered 6.', 'major'], ['up', 4, 'The Neapolitan sixth on 4.', 'minor'], ['up', 8, 'The minor scale arrives in major.', 'minor'], ['down', 3, 'The flat submediant: only 1 stays, everything else changes colour.', 'major'], ['down', 1, 'The light goes out over a bass that does not move.', 'minor']] }),
  s('chopin', 'Chopin', '1810 to 1849', {
    about: 'Every step wants to be a half step. Falling seventh chords slide one voice at a time, and the lowered 2 replaces the dominant at the end.',
    basis: 'Read from the Prelude in E minor, op. 28 no. 4, and the lowered second degree of his codas; the thirteenth on 5 is his cadence note.',
    major: { up: '[1(1 3 5) #1(3 5 b7)] [2(1 4 6) #2(1 4 6)] 3(1 5) [4(1 4 6) #4(1 b3 6)] [5(1 3 5) ~(3 7 4)] 6(1 3) 7(2 4 5) 1(1 3 5)', down: '1(1 3 5) [7(2 4 5) b7(1 3 5)] [6(1 2 #4) b6(1 2 #4)] 5(7 2 4) 4(7 2 5) [3(1 5) b3(1 #4 6)] [2(1 4 6) b2(7 4 5)] 1(1 3 5)' },
    minor: { up: '1(1 3 5) 2(#7 4 5) 3(1 5) [4(b2 6) #4(1 3 6)] [5(1 3 5) ~(3 #7 4)] [6(1 3) #6(1 2 #4)] #7(2 4 6) 1(1 3 5)', down: '1(1 3 5) [#7(2 4 5) 7(1 #3 5)] [#6(1 2 #4) 6(1 2 #4)] 5(#7 2 4) 4(#7 2 5) 3(1 5) [2(1 4 6) b2(#7 4 5)] 1(1 3 5)' },
    tell: [['up', 5, 'The third of the key enters as a thirteenth over the dominant.'], ['down', 2, 'One seventh chord slides into the next, as in the Prelude in E minor.'], ['down', 3, 'Only the bass moves: 4/3 becomes a French augmented sixth.'], ['down', 7, 'The dominant comes over the lowered 2: 1 is reached by half step from above.']], colour: true }),
  s('wagner', 'Wagner', '1813 to 1883', {
    about: 'No chord rests. Half-diminished sevenths stand where triads were, 5 is evaded, and the scale closes over a minor subdominant with a sixth, not over a dominant.',
    basis: 'Read from Tristan und Isolde: the chord of the opening, 6 with 2, raised 4 and raised 7, falling to the dominant seventh; and the subdominant close of its end.',
    major: { up: '[1(1 3 5) #1(3 5 b7)] [2(1 4 b6) #2(1 4 6)] 3(1 5) [4(1 2 b6) #4(1 b3 6)] [5(1 3 5) ~(7 2 4)] [#5(7 2 4) 6(1 3)] 7(2 4 b6) 1(1 3 5)', down: '1(1 3 5) [7(2 4 b6) b7(1 3 5)] [6(1 b3 5) b6(1 2 #4)] [5(7 2 4) #4(1 b3 6)] 4(1 2 b6) [3(1 5) b3(1 #4 6)] 2(1 4 b6) 1(1 3 5)' },
    minor: { up: '[1(1 3 5) ~(1 3 #6)] 2(1 4 6) [3(1 5) ~(#7 5)] [4(1 2 6) #4(1 3 6)] [5(1 3 5) ~(#7 2 4)] [6(1 3) #6(1 3 #4)] #7(2 4 6) 1(1 3 5)', down: '1(1 3 5) [#7(2 4 6) 7(1 #3 5)] [#6(1 3 #4) 6(2 #4 #7)] [5(2 4 #7) #4(1 3 6)] 4(1 2 6) 3(1 5) 2(1 4 6) 1(1 3 5)' },
    tell: [['up', 2, 'A half-diminished chord on 2, borrowed from minor.', 'major'], ['down', 3, 'The Tristan chord, here over the lowered 6, one half step above the dominant.', 'minor'], ['down', 4, 'The dominant slips down to a diminished chord and is not resolved.', 'major'], ['down', 4, 'The dominant seventh arrives and is left at once.', 'minor'], ['down', 7, 'No dominant before the end: 2 with a half-diminished seventh sinks into the tonic, as at the end of Tristan.']], colour: true }),
  s('debussy', 'Debussy', '1862 to 1918', {
    about: 'The scale is a colour, not a path. One chord shape glides over the lowered 7; no chord has to resolve.',
    basis: 'Read from the Preludes: parallel chords, the Mixolydian or Dorian scale, no leading note, an added sixth at the end.',
    major: { up: '1(5* 3 1) 2(6* 4 2) 3(7* 5 3) 4(1* 6 4) 5(2* b7 5) 6(3* 1 6) b7(4* 2 b7) 1(5* 3 1)', down: '1(5* 3 1) b7(4* 2 b7) 6(3* 1 6) 5(2* b7 5) 4(1* 6 4) 3(7* 5 3) 2(6* 4 2) [1(5* 3 1) ~(6* 3 1)]' },
    minor: { up: '1(5* 3 1) 2(#6* 4 2) 3(7* 5 3) 4(1* #6 4) 5(2* 7 5) #6(3* 1 #6) 7(4* 2 7) 1(5* 3 1)', down: '1(5* 3 1) 7(4* 2 7) #6(3* 1 #6) 5(2* 7 5) 4(1* #6 4) 3(7* 5 3) 2(#6* 4 2) [1(5* 3 1) ~(#6* 3 1)]' },
    tell: [['up', 2, 'The whole chord moves with the bass. The parallel fifths are the sound itself, not a mistake.'], ['up', 7, 'The lowered 7: a whole step below 1, so nothing pulls upwards.'], ['down', 8, 'An added sixth instead of a cadence.']], glide: true, colour: true }),
];
export const OCTAVE_BY_ID = Object.fromEntries(OCTAVES.map((o) => [o.id, o]));
export const PART_NAMES = { up: 'Rising', down: 'Falling', upper: 'Upper steps', leaps: 'With leaps' };
