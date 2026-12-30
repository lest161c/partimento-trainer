// The vocabulary of figurations and ornaments.
// Numbers count the notes of the chord from below, 0 = lowest; '.' = rest. `four` for beats in two, `six` for beats in three.
// `left` patterns: 0 is the bass itself, 8 the bass an octave higher.
export const FIGURATIONS = [
  { id: 'none', group: 'plain', label: 'Plain chords', hint: 'As composed.' },
  { id: 'arp_up', group: 'right', label: 'Arpeggio, rising', four: '0123', six: '012012', hint: 'The chord of the right hand, broken upwards.' },
  { id: 'arp_down', group: 'right', label: 'Arpeggio, falling', four: '3210', six: '210210', hint: 'The chord of the right hand, broken downwards.' },
  { id: 'arp_wave', group: 'right', label: 'Arpeggio, up and down', four: '0121', six: '012321', hint: 'Up to the top note and back.' },
  { id: 'broken', group: 'right', label: 'Broken chord', four: '0212', six: '021212', hint: 'Low, high, middle, high in the right hand.' },
  { id: 'pedal_top', group: 'right', label: 'Top note repeated', four: '2120', six: '212020', hint: 'The top voice sounds between the notes of the others.' },
  { id: 'prelude', group: 'right', label: 'Prelude', four: '..012012', six: '.01201', hint: 'The bass alone first, then the chord upwards.' },
  { id: 'alberti', group: 'left', label: 'Alberti bass', four: '0212', six: '021212', hint: 'Low, high, middle, high in the left hand; the right hand keeps the melody.' },
  { id: 'lh_wave', group: 'left', label: 'Rocking arpeggio', four: '0121', six: '012321', hint: 'The chord above the bass, up and back.' },
  { id: 'lh_wide', group: 'left', label: 'Wide arpeggio', wide: true, four: '0121', six: '012121', hint: 'Bass, fifth or sixth, tenth: an open position for the left hand.' },
  { id: 'octaves', group: 'left', label: 'Broken octaves', chords: true, four: '08', six: '080808', hint: 'Each bass note alternates with its octave (murky bass).' },
  { id: 'drum', group: 'left', label: 'Drum bass', chords: true, four: '0', six: '0', hint: 'Each bass note is repeated.' },
  // Dance rhythms: the inner voices strike the chord again. Moments in quarters of the bar in three (t) and in four (d), or of each group of three eighths (c).
  { id: 'r_waltz', group: 'rhythm', label: 'Waltz', four: '.11', rest: true, t: [1, 2], d: [1, 2, 3], c: [0.5, 1], hint: 'The bass alone on the first beat, the chord on the others.' },
  { id: 'r_mazurka', group: 'rhythm', label: 'Mazurka', four: '1.11', t: [0, 0.75, 1, 2], d: [0, 0.75, 1, 2, 3], c: [0, 0.75, 1], hint: 'A dotted first beat that pushes towards the second and third.' },
  { id: 'r_sarabande', group: 'rhythm', label: 'Sarabande', four: '11..', t: [0, 1], d: [0, 1, 3], c: [0, 0.5], hint: 'The chord again on the second beat, which is held.' },
  { id: 'r_polonaise', group: 'rhythm', label: 'Polonaise', four: '1111', t: [0, 0.5, 0.75, 1, 1.5, 2, 2.5], d: [0, 0.5, 0.75, 1, 2, 2.5, 3], c: [0, 0.5, 1], hint: 'Eighth and two sixteenths, then eighths.' },
  { id: 'r_pavane', group: 'rhythm', label: 'Pavane', four: '1.11', t: [0, 2], d: [0, 2, 3], c: [0, 1], hint: 'Long, short, short, like the drum of the procession.' },
  { id: 'r_siciliana', group: 'rhythm', label: 'Siciliana', four: '1.11', t: [0, 0.75, 1, 1.75, 2], d: [0, 0.75, 1, 2, 2.75, 3], c: [0, 0.75, 1], hint: 'The dotted figure of the siciliana.' },
  { id: 'r_gigue', group: 'rhythm', label: 'Gigue', four: '1.1', t: [0, 0.5, 1, 1.5, 2, 2.5], d: [0, 1, 1.5, 2, 3, 3.5], c: [0, 1], hint: 'Long and short in every group of three.' },
  { id: 'r_beats', group: 'rhythm', label: 'Even steps', four: '1111', t: [0, 1, 2], d: [0, 1, 2, 3], c: [0], hint: 'The chord again on every beat.' },
  { id: 'appoggiatura', group: 'ornament', label: 'Appoggiatura from above', hint: 'The upper neighbour takes half of the note, two thirds of a dotted one.' },
  { id: 'appoggiatura_low', group: 'ornament', label: 'Appoggiatura from below', hint: 'The lower neighbour takes half of the note, two thirds of a dotted one.' },
  { id: 'mordent', group: 'ornament', label: 'Mordent', hint: 'Note, lower neighbour, note.' },
  { id: 'upper_mordent', group: 'ornament', label: 'Upper mordent', hint: 'Note, upper neighbour, note.' },
  { id: 'turn', group: 'ornament', label: 'Turn', hint: 'Upper neighbour, note, lower neighbour, note.' },
  { id: 'trill', group: 'ornament', label: 'Trill', hint: 'From the upper neighbour, with an afterturn where there is time.' },
  { id: 'slide', group: 'ornament', label: 'Slide', hint: 'Two steps up into the note.' },
  { id: 'passing', group: 'ornament', label: 'Passing notes', hint: 'Fills the leaps of the top voice: a third with one note, wider leaps with more.' },
  { id: 'passing_bass', group: 'ornament', voice: 'B', label: 'Passing notes in the bass', hint: 'Fills the leaps of the bass in the same way.' },
  { id: 'neighbour', group: 'ornament', label: 'Neighbour notes', hint: 'A step away and back before the next note.' },
  { id: 'division', group: 'ornament', label: 'Division in fours', hint: 'Four quick notes from each note to the next.' },
  { id: 'mixed', group: 'ornament', label: 'Mixed ornaments', hint: 'A different ornament each time.' },
];
export const FIGURATION_BY_ID = Object.fromEntries(FIGURATIONS.map((f) => [f.id, f]));
export const FIGURATION_GROUPS = [['plain', 'Plain'], ['right', 'Right hand'], ['left', 'Left hand'], ['rhythm', 'Dance rhythms'], ['ornament', 'Ornaments']];
