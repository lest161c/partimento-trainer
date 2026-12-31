// Manners: which figures a composer, a school or a treatise uses, how often, and at which places of the harmony. Sources: docs/FIGURATION-SOURCES.md.

/** Places a pattern may be painted into. The planner (plan.js) finds them in the harmony, the form and the melody. */
export const PLACES = {
  opening: 'first phrase of a section', phrase: 'body of a phrase', cadence: 'the dominant before a close', close: 'the last chord of a phrase', final: 'the last chord of the piece',
  sequence: 'a pattern repeated on other degrees', pedal: 'a held bass', long: 'a long note of the melody', repeated: 'a melody note that comes again', third: 'a leap of a third follows',
  leap: 'a wider leap follows', step_up: 'a step up follows', step_down: 'a step down follows',
  from_below: 'reached by a step up', from_above: 'reached by a step down', after_leap: 'reached by a leap', second: 'a stressed second beat in three', strong: 'a strong beat', return: 'a phrase that comes back', middle: 'a contrasting section',
};
const HAND = ['opening', 'phrase', 'middle', 'return', 'sequence', 'pedal']; // an accompaniment that carries whole phrases
const FIRST = 'opening phrase return sequence pedal'; // the texture of the main part; a contrasting part has its own
const p = (id, weight, at, play) => ({ id, weight, at: at.split(' '), ...(play ? { play } : {}) });
const hand = (id, weight, at = HAND.join(' ')) => p(id, weight, at);
const m = (language, id, label, amount, source, hint, patterns, more = {}) => ({ id, language, label, hint, source, amount, patterns, ...more });
/** `kinds`: how many ornaments, besides those of the cadence, one piece uses; it takes them from the palette by weight, so that few rhythms come again and again.
 *  `returns: 'sung'`: a melody that the composer varies on its return comes back plain with a few changes instead (sung-return.js).
 *  patterns: [{id, weight 1..5, at: [places], play?}]. `play` is how this school performs an ornament: `from` 'upper' or 'main', `turn` with or without an afterturn, `share` of the note for an appoggiatura. */
export const MANNERS = [
  m('renaissance', 'ortiz', 'Ortiz: divisions', 'some', 'Diego Ortiz, Trattado de glosas (Rome 1553)', 'Runs of small notes at the cadences and over long notes; between them the line stays as it is.', [
    p('groppo', 4, 'cadence'), p('glosa', 4, 'cadence long step_up step_down return'), p('division_long', 3, 'long return'), p('division', 2, 'sequence step_up step_down'), p('passing', 3, 'third'), p('tirata', 2, 'leap')]),
  m('renaissance', 'diruta', 'Diruta: keyboard', 'few', 'Girolamo Diruta, Il Transilvano (Venice 1593 and 1609)', 'A groppo at the cadence, a tremolo on longer notes and at the beginning, short tremoletti and accents on falling steps.', [
    p('groppo', 5, 'cadence'), p('tremolo', 4, 'opening long'), p('upper_mordent', 2, 'from_above'), p('accento', 1, 'step_down'), p('clamatione', 1, 'after_leap opening'), p('division', 2, 'sequence'), p('passing', 2, 'third')]),
  m('renaissance', 'ren_dance', 'Dance band', 'few', 'Thoinot Arbeau, Orchésographie (1589); the danceries printed by Pierre Attaingnant', 'Chords in the steps of the dance; the repeat of a strain has divisions.', [
    hand('r_beats', 2, 'opening phrase'), p('division', 4, 'return'), p('groppo', 3, 'cadence'), p('passing', 3, 'third return')]),
  m('baroque', 'corelli', 'Corelli: Italian adagio', 'some', 'Arcangelo Corelli, Sonatas op. 5, adagios with graces (Roger, Amsterdam 1710)', 'Free runs over long notes and into leaps, trills at the closes. The bass stays plain.', [
    p('division_long', 5, 'long return'), p('tirata', 3, 'leap'), p('trill', 4, 'cadence', { from: 'upper', turn: true }), p('passing', 3, 'third leap'), p('turn', 1, 'long'), p('appoggiatura', 2, 'step_down close')]),
  m('baroque', 'french', 'D\'Anglebert and Couperin: suite', 'few', 'J.-H. d\'Anglebert, Pièces de clavecin (1689); F. Couperin, Pièces de clavecin (1713); places after G. Muffat, Florilegium secundum (1698)', 'Small signs on chosen notes: trills at closes, mordents on long notes, filled thirds, chords spread like a lute.', [
    p('trill_prepared', 4, 'cadence', { from: 'upper' }), p('trill', 2, 'from_above', { from: 'upper', turn: false }), p('mordent', 4, 'long strong'), p('port_de_voix', 4, 'from_below'), p('tierce_coulee', 3, 'third'), hand('r_brise', 2, 'phrase middle'), hand('s_turns', 2, 'phrase middle')]),
  m('baroque', 'bach', 'J. S. Bach: Explication', 'few', 'J. S. Bach, Clavier-Büchlein vor Wilhelm Friedemann Bach (1720), table of ornaments', 'The ornaments of his table: trill, mordent, turn, accents from above and below, and the trill that starts with a turn.', [
    p('trill', 4, 'cadence', { from: 'upper', turn: true }), p('trill_turned', 2, 'cadence'), p('mordent', 4, 'long strong final'), p('turn', 2, 'long'), p('appoggiatura', 3, 'from_above close', { share: 0.5 }), p('appoggiatura_low', 2, 'from_below'), p('passing', 2, 'third'), hand('s_turns', 3, 'phrase middle sequence')]),
  m('baroque', 'bach_prelude', 'J. S. Bach: prelude', 'all', 'J. S. Bach, Prelude in C, Clavier-Büchlein (1720) and Well-Tempered Clavier I (1722)', 'One broken chord from the beginning to the last bars, as in the first prelude.', [
    p('prelude', 5, 'opening phrase middle return sequence pedal cadence')]),
  m('baroque', 'galant', 'Quantz and C. P. E. Bach: galant', 'some', 'J. J. Quantz, Versuch (1752); C. P. E. Bach, Versuch (1753)', 'Sighing appoggiaturas on the strong notes, trills at the cadence, short trills on falling steps, a light left hand.', [
    p('appoggiatura', 5, 'step_down strong repeated', { share: 0.5 }), p('trill', 4, 'cadence', { from: 'upper', turn: true }), p('short_trill', 3, 'from_above'), p('turn', 2, 'long step_up'), p('tierce_coulee', 2, 'third'), p('mordent', 1, 'after_leap'), p('double_appoggiatura', 1, 'after_leap repeated'), hand('alberti', 2, 'opening phrase'), hand('drum', 1, 'pedal')]),
  m('baroque', 'naples', 'Durante and Fenaroli: partimento', 'some', 'Francesco Durante, Partimenti diminuiti; Fedele Fenaroli, Regole and partimenti', 'The sequence gets one figure that is kept on every step, now in the right hand, now in the bass.', [
    p('division_bass', 3, 'sequence'), p('passing_bass', 3, 'third sequence'), p('division', 4, 'sequence step_down'), hand('broken', 3, 'sequence pedal'), hand('arp_wave', 2, 'sequence'), p('trill', 3, 'cadence', { from: 'upper', turn: true }), p('passing', 2, 'third')]),
  m('romantic', 'chopin', 'Chopin: nocturne', 'some', 'Frédéric Chopin, Nocturnes, op. 9 no. 2', 'A low bass and wide chords in the left hand under a melody alone. When the tune returns it changes in few places: a turn, a chromatic run, a note that comes late.', [
    hand('nocturne', 5, FIRST), hand('waltz_low', 3, FIRST), hand('soft_chords', 3, 'middle'), hand('after_beat', 2, 'middle'), p('fioritura', 5, 'return'), p('turn_late', 2, 'return'), p('grace', 1, 'return'), p('trill', 2, 'cadence', { from: 'upper', turn: true }), p('appoggiatura', 1, 'return', { share: 0.5 })], { returns: 'sung', kinds: 2 }),
  m('romantic', 'chopin_waltz', 'Chopin: waltz', 'few', 'Frédéric Chopin, Waltzes', 'Bass and two chords; short graces and mordents that give the melody a spring.', [
    hand('waltz_low', 5), p('grace', 3, 'repeated after_leap'), p('upper_mordent', 2, 'strong'), p('turn_late', 1, 'long')], { kinds: 1 }),
  m('romantic', 'chopin_mazurka', 'Chopin: mazurka', 'few', 'Frédéric Chopin, Mazurkas', 'Bass and two chords in the left hand; the dotted first beat belongs to the melody, with trills and mordents on beats that the dance stresses.', [
    hand('waltz_low', 5), hand('mazurka_low', 3), p('dotted_beat', 5, 'strong'), p('upper_mordent', 3, 'second repeated'), p('trill', 2, 'second long', { from: 'main', turn: false }), p('grace', 2, 'after_leap repeated')], { kinds: 2 }),
  m('romantic', 'mendelssohn', 'Mendelssohn: song without words', 'few', 'Felix Mendelssohn, Lieder ohne Worte, op. 19b no. 1', 'One flowing accompaniment under a plain tune, another one for the middle part; hardly an ornament.', [
    hand('inner_arpeggio', 5, FIRST), hand('nocturne', 2, FIRST), hand('after_beat', 3, 'middle'), hand('soft_chords', 2, 'middle'), p('appoggiatura', 1, 'close', { share: 0.5 }), p('turn_late', 1, 'return'), p('passing', 1, 'third return')], { kinds: 1 }),
  m('impressionist', 'debussy', 'Debussy: arabesque', 'some', 'Claude Debussy, Deux arabesques (1888 to 1891)', 'Waves of broken chords over held harmonies, set beside bars of quiet chords.', [
    hand('etude', 4, 'opening pedal sequence return'), hand('nocturne', 3, 'phrase middle'), p('neighbour', 2, 'repeated'), p('grace', 1, 'after_leap')]),
  m('impressionist', 'satie', 'Satie: Gymnopédie', 'some', 'Erik Satie, Trois Gymnopédies (1888)', 'A low bass, one soft chord, and a bare melody without any ornament.', [hand('low_gymnopedie', 5)]),
  m('impressionist', 'ravel', 'Ravel: old dances', 'few', 'Maurice Ravel, Le tombeau de Couperin (1914 to 1917)', 'Mordents and graces after the French harpsichordists, over steady chords.', [
    p('mordent', 4, 'strong long'), p('upper_mordent', 2, 'strong'), p('grace', 2, 'after_leap repeated'), hand('r_brise', 1, 'middle'), hand('nocturne', 2, 'middle')]),
];
export const MANNER_BY_ID = Object.fromEntries(MANNERS.map((m) => [m.id, m]));
export const mannersFor = (language) => MANNERS.filter((m) => m.language === language);
