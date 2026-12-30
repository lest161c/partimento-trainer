// The vocabulary of figurations and ornaments.
// Numbers count the notes of the chord from below, 0 = lowest; '.' = rest. `four` for beats in two, `six` for beats in three.
// `left` patterns: 0 is the bass itself, 8 the bass an octave higher.
// `at`: the natural places of a pattern (PLACES in manners.js), used when the reader puts a set together. Who really used what, and where: manners.js.
// `shapes` of an ornament, best first. Steps count from the main note = 0. `start`: before the main note, which keeps the rest; `tail`: at the end of the note, into the next one.
// `lens`: their lengths in quarters. `whole`: the steps fill the note exactly, nothing is left over. `next`: only if the following note is that many steps away.
// `light`: stays in thirty-second notes at any tempo, a run without a beat of its own.
const run = (n, len) => Array(n).fill(len);
export const FIGURATIONS = [
  { id: 'none', group: 'plain', at: [], label: 'Plain chords', hint: 'As composed.' },
  { id: 'arp_up', group: 'right', at: ['opening', 'sequence', 'pedal'], label: 'Arpeggio, rising', four: '0123', six: '012012', hint: 'The chord of the right hand, broken upwards.' },
  { id: 'arp_down', group: 'right', at: ['sequence', 'middle'], label: 'Arpeggio, falling', four: '3210', six: '210210', hint: 'The chord of the right hand, broken downwards.' },
  { id: 'arp_wave', group: 'right', at: ['phrase', 'sequence', 'pedal', 'middle'], label: 'Arpeggio, up and down', four: '0121', six: '012321', hint: 'Up to the top note and back.' },
  { id: 'broken', group: 'right', at: ['phrase', 'sequence'], label: 'Broken chord', four: '0212', six: '021212', hint: 'Low, high, middle, high in the right hand.' },
  { id: 'pedal_top', group: 'right', at: ['pedal', 'sequence', 'cadence'], label: 'Top note repeated', four: '2120', six: '212020', hint: 'The top voice sounds between the notes of the others.' },
  { id: 'prelude', group: 'right', at: ['opening', 'phrase', 'sequence', 'pedal', 'middle', 'return'], label: 'Prelude', four: '..012012', six: '.01201', hint: 'The bass alone first, then the chord upwards.' },
  { id: 'alberti', group: 'left', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Alberti bass', four: '0212', six: '021212', hint: 'Low, high, middle, high in the left hand under a melody. Named after Domenico Alberti; a mark of the galant years.' },
  { id: 'lh_wave', group: 'left', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Rocking arpeggio', four: '0121', six: '012321', hint: 'The chord above the bass, up and back.' },
  { id: 'lh_wide', group: 'left', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Wide arpeggio', wide: true, four: '0121', six: '012121', hint: 'Bass, fifth or sixth, tenth: an open position for the left hand.' },
  { id: 'octaves', group: 'left', at: ['pedal', 'sequence', 'middle'], label: 'Broken octaves', chords: true, four: '08', six: '080808', hint: 'Each bass note alternates with its octave: the murky bass of the galant years.' },
  { id: 'drum', group: 'left', at: ['pedal', 'opening', 'phrase'], label: 'Drum bass', chords: true, four: '0', six: '0', hint: 'Each bass note is repeated.' },
  // Dance rhythms: the inner voices strike the chord again. Moments in quarters of the bar in three (t) and in four (d), or of each group of three eighths (c).
  { id: 'r_waltz', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Waltz', four: '.11', rest: true, t: [1, 2], d: [1, 2, 3], c: [0.5, 1], hint: 'The bass alone on the first beat, the chord on the others.' },
  { id: 'r_mazurka', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Mazurka', four: '1.11', t: [0, 0.75, 1, 2], d: [0, 0.75, 1, 2, 3], c: [0, 0.75, 1], hint: 'A dotted first beat that pushes towards the second and third.' },
  { id: 'r_sarabande', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Sarabande', four: '11..', t: [0, 1], d: [0, 1, 3], c: [0, 0.5], hint: 'The chord again on the second beat, which is held.' },
  { id: 'r_polonaise', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Polonaise', four: '1111', t: [0, 0.5, 0.75, 1, 1.5, 2, 2.5], d: [0, 0.5, 0.75, 1, 2, 2.5, 3], c: [0, 0.5, 1], hint: 'Eighth and two sixteenths, then eighths.' },
  { id: 'r_pavane', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Pavane', four: '1.11', t: [0, 2], d: [0, 2, 3], c: [0, 1], hint: 'Long, short, short, like the drum of the procession.' },
  { id: 'r_siciliana', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Siciliana', four: '1.11', t: [0, 0.75, 1, 1.75, 2], d: [0, 0.75, 1, 2, 2.75, 3], c: [0, 0.75, 1], hint: 'The dotted figure of the siciliana.' },
  { id: 'r_gigue', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Gigue', four: '1.1', t: [0, 0.5, 1, 1.5, 2, 2.5], d: [0, 1, 1.5, 2, 3, 3.5], c: [0, 1], hint: 'Long and short in every group of three.' },
  { id: 'r_beats', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Even steps', four: '1111', t: [0, 1, 2], d: [0, 1, 2, 3], c: [0], hint: 'The chord again on every beat.' },
  { id: 'r_brise', group: 'rhythm', at: ['phrase', 'middle', 'sequence'], label: 'Broken style', four: '.1.1', rest: true, t: [0.5, 1.5, 2.5], d: [0.5, 1.5, 2.5, 3.5], c: [0.5], hint: 'Style brisé: the middle voices come after the bass, as on the lute.' },
  { id: 'r_galliard', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Galliard', four: '1.11', t: [0, 1.5, 2], d: [0, 1.5, 2, 3], c: [0, 1], hint: 'Dotted, short, long: the end of the five steps.' },
  { id: 'r_gymnopedie', group: 'rhythm', at: ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal'], label: 'Gymnopédie', four: '.1..', rest: true, t: [1], d: [1], c: [0.5], hint: 'The bass alone, then one soft chord that is held.' },
  { id: 'appoggiatura', group: 'ornament', at: ['from_above', 'step_down', 'repeated', 'strong', 'close'], label: 'Appoggiatura from above', hint: 'The upper neighbour takes half of the note, two thirds of a dotted one.' },
  { id: 'appoggiatura_low', group: 'ornament', at: ['from_below', 'close'], label: 'Appoggiatura from below', hint: 'The lower neighbour takes half of the note, two thirds of a dotted one.' },
  { id: 'mordent', group: 'ornament', at: ['long', 'from_below', 'strong', 'opening', 'second'], label: 'Mordent', hint: 'Note, lower neighbour, note: the French pincé.' },
  { id: 'upper_mordent', group: 'ornament', at: ['from_above', 'step_down', 'repeated', 'second'], label: 'Upper mordent', hint: 'Note, upper neighbour, note: the Schneller of the 18th century.' },
  { id: 'turn', group: 'ornament', at: ['long', 'repeated', 'step_up', 'cadence'], label: 'Turn', hint: 'Upper neighbour, note, lower neighbour, note.' },
  { id: 'trill', group: 'ornament', at: ['cadence', 'long'], label: 'Trill', hint: 'From the upper neighbour, with an afterturn where there is time.' },
  { id: 'slide', group: 'ornament', at: ['after_leap', 'from_below'], label: 'Slide', hint: 'Two steps up into the note.' },
  { id: 'passing', group: 'ornament', at: ['third', 'leap'], label: 'Passing notes', hint: 'Fills the leaps of the top voice: a third with one note, wider leaps with more.' },
  { id: 'passing_bass', group: 'ornament', at: ['third', 'leap', 'phrase', 'sequence'], voice: 'B', label: 'Passing notes in the bass', hint: 'Fills the leaps of the bass in the same way.' },
  { id: 'neighbour', group: 'ornament', at: ['repeated', 'step_up', 'step_down', 'sequence'], label: 'Neighbour notes', hint: 'A step away and back before the next note.' },
  { id: 'division', group: 'ornament', at: ['sequence', 'step_up', 'step_down', 'cadence', 'return'], label: 'Division in fours', hint: 'Four quick notes from each note to the next.' },
  // Ornaments of particular schools, all as shapes.
  { id: 'groppo', group: 'ornament', at: ['cadence'], label: 'Groppo', hint: 'The cadence figure of the Renaissance: upper neighbour and note in turn, then once below.',
    shapes: [{ start: '1 0 1 0 1 0 -1 0', lens: run(8, 0.25), whole: true, next: [1, -1] }, { tail: '1 0 1 0 1 0 -1 0', lens: run(8, 0.25), next: [1, -1] }, { start: '1 0 1 0 1 0 -1 0', lens: run(8, 0.125), whole: true, next: [1, -1] }, { tail: '1 0 1 0 1 0 -1 0', lens: run(8, 0.125), next: [1, -1] }] },
  { id: 'tremolo', group: 'ornament', at: ['long', 'opening', 'strong'], label: 'Tremolo', hint: 'Main note and upper neighbour in turn for half of the note, then held.',
    shapes: [{ start: Array(8).fill('0 1').join(' '), lens: run(16, 0.125) }, { start: '0 1 0 1 0 1 0 1', lens: run(8, 0.125) }, { start: '0 1 0 1', lens: run(4, 0.125) }] },
  { id: 'accento', group: 'ornament', at: ['step_down'], label: 'Accento', hint: 'The step above, touched lightly at the end of a note that moves down.', shapes: [{ tail: '1', lens: [0.25], next: [-1] }] },
  { id: 'clamatione', group: 'ornament', at: ['after_leap', 'opening'], label: 'Clamatione', hint: 'From the third below into the note, dotted or even.', shapes: [{ start: '-2 -1', lens: [0.75, 0.25] }, { start: '-2 -1', lens: [0.25, 0.25] }] },
  { id: 'glosa', group: 'ornament', at: ['cadence', 'long', 'step_up', 'step_down', 'return'], label: 'Glosa', hint: 'The first manner of Ortiz: small notes circle the note and come back to it before the next one.',
    shapes: [{ tail: '1 0 -1 -2 -1 1 0', lens: run(7, 0.25) }, { tail: '1 2 1 0 -1 1 0', lens: run(7, 0.25) }, { tail: '1 -1 0', lens: run(3, 0.25) }, { tail: '-1 1 0', lens: run(3, 0.25) }] },
  { id: 'division_long', group: 'ornament', at: ['long', 'cadence', 'sequence', 'return'], label: 'Division in eights', hint: 'Eight quick notes that circle the note and lead to the next one.',
    shapes: [0.25, 0.125].flatMap((x) => [[0, '1 2 1 0 -1 -2 -1'], [1, '1 0 -1 -2 -1 1 0'], [-1, '1 2 1 0 -1 1 0'], [2, '-1 0 1 0 -1 0 1'], [-2, '1 0 -1 0 1 0 -1'], [3, '-1 0 1 -1 0 1 2'], [-3, '1 0 -1 1 0 -1 -2'], [4, '-1 0 1 0 1 2 3'], [-4, '1 0 -1 0 -1 -2 -3'], [5, '-1 1 0 1 2 3 4'], [-5, '1 -1 0 -1 -2 -3 -4']]
      .map(([to, tail]) => ({ tail, lens: run(7, x), next: [to] }))) },
  { id: 'division_bass', group: 'ornament', voice: 'B', at: ['sequence', 'phrase', 'step_up', 'step_down'], label: 'Division of the bass', hint: 'The bass runs in fours from each note to the next.',
    shapes: [[1, '-1 0 -1'], [1, '1 0 -1'], [-1, '1 0 1'], [-1, '-1 0 1'], [2, '-1 0 1'], [-2, '1 0 -1'], [3, '-1 0 2'], [-3, '1 0 -2'], [4, '1 2 3'], [-4, '-1 -2 -3'], [0, '1 0 -1']].map(([to, tail]) => ({ tail, lens: run(3, 0.25), next: [to] })) },
  { id: 'tirata', group: 'ornament', at: ['leap'], label: 'Tirata', hint: 'A quick run that fills a wide leap at the last moment.',
    shapes: [3, 4, 5, 7].flatMap((n) => [1, -1].map((way) => ({ tail: Array.from({ length: n - 1 }, (_, i) => way * (i + 1)).join(' '), lens: run(n - 1, 0.125), next: [way * n] }))) },
  { id: 'port_de_voix', group: 'ornament', at: ['from_below'], label: 'Port de voix', hint: 'From the step below into the note, closed with a mordent.',
    shapes: [{ start: '-1 0 -1', lens: [1, 0.125, 0.125] }, { start: '-1 0 -1', lens: [0.5, 0.125, 0.125] }] },
  { id: 'tierce_coulee', group: 'ornament', at: ['third'], label: 'Filled third', hint: 'Tierce coulée: the note between, slurred into the next one.', shapes: [{ tail: '-1', lens: [0.25], next: [-2] }, { tail: '1', lens: [0.25], next: [2] }] },
  { id: 'trill_prepared', group: 'ornament', at: ['cadence', 'long'], label: 'Prepared trill', hint: 'Tremblement appuyé: the upper note is held first, then the trill.',
    shapes: [{ start: '1 0 1 0 1 0 1', lens: [1, ...run(6, 0.125)] }, { start: '1 0 1', lens: [0.5, 0.125, 0.125] }] },
  { id: 'trill_turned', group: 'ornament', at: ['cadence', 'long'], label: 'Trill from a turn', hint: 'Doppelt-Cadence: a turn, from below or above, runs into the trill.',
    shapes: [{ start: '-1 0 1 0 1 0 1', lens: run(7, 0.125) }, { start: '1 0 -1 0 1 0 1', lens: run(7, 0.125) }] },
  { id: 'short_trill', group: 'ornament', at: ['from_above'], label: 'Short trill', hint: 'Pralltriller: four quick notes from above, in a falling line.', shapes: [{ start: '1 0 1', lens: run(3, 0.125), next: [-1] }] },
  { id: 'turn_late', group: 'ornament', at: ['long', 'step_up', 'leap'], label: 'Turn between two notes', hint: 'The note sounds first; the turn leads into the next one.',
    shapes: [{ tail: '1 0 -1 0', lens: run(4, 0.125) }] },
  { id: 'double_appoggiatura', group: 'ornament', at: ['after_leap', 'repeated'], label: 'Double appoggiatura', hint: 'Anschlag: the step below and the step above, then the note.', shapes: [{ start: '-1 1', lens: [0.125, 0.125] }] },
  { id: 'grace', group: 'ornament', at: ['after_leap', 'repeated'], label: 'Short grace note', hint: 'The upper neighbour, as short as possible, before the note.', shapes: [{ start: '1', lens: [0.125] }] },
  { id: 'fioritura', group: 'ornament', light: true, at: ['return', 'long'], label: 'Fioritura', hint: 'A light run up and round, late in a long note, when the melody comes back.',
    shapes: [[-1, '1 2 3 4 3 2 1 0'], [0, '1 2 3 4 3 2 1 -1'], [1, '1 2 3 4 5 4 3 2'], [-2, '1 2 3 2 1 0 1 -1'], [2, '1 -1 0 1 2 3 4 3'], [3, '1 -1 0 1 2 3 5 4'], [-3, '1 2 3 2 1 0 -1 -2']].map(([to, tail]) => ({ tail, lens: run(8, 0.125), next: [to] })) },
  { id: 'mixed', group: 'ornament', at: ['cadence', 'long', 'step_down', 'third', 'leap'], label: 'Mixed ornaments', hint: 'A different ornament each time.' },
];
export const FIGURATION_BY_ID = Object.fromEntries(FIGURATIONS.map((f) => [f.id, f]));
export const FIGURATION_GROUPS = [['plain', 'Plain'], ['right', 'Right hand'], ['left', 'Left hand'], ['rhythm', 'Dance rhythms'], ['ornament', 'Ornaments']];
