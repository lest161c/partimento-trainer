// Combinations: building blocks that work well together, with a metre, a length, a form and a style that suit them.
// Each block stands in a place of the piece (opening, middle, close); "a|b" means that either of them may stand there. So one
// combination is a small family of exercises. They serve the button "Draw a combination", the book "Combinations" of the
// library and the choice from more blocks than an exercise can hold (`drawBlocks`). Which ones: own decisions [D], SPEC-PRACTICE.md 11.
// tools/check-combinations.mjs composes every one of them in every version.
import { DEFAULT_SETTINGS, STYLES, stylesOf } from './constants.js';
import { BLOCK_BY_ID } from './catalogue.js';
import { GENRE_BY_ID, genreFiguration, genreSettings, scenesIn } from './genres.js';
import { LANGUAGES } from './languages.js';
import { MEANS_BY_ID, relationsFor, writable } from './modulations.js';
import { rng } from './random.js';
import { PLAYS, drawPlay } from '../figuration/scenes.js';

export const CATEGORIES = [
  { id: 'first', label: 'First steps', hint: 'Few blocks, short, no hard corners' },
  { id: 'cadence', label: 'Cadences', hint: 'Ways to end, to pause and to avoid the end' },
  { id: 'sequence', label: 'Sequences', hint: 'Bass motions that repeat a step lower or higher' },
  { id: 'schema', label: 'Schemata', hint: 'Openings, answers and turns of the galant style' },
  { id: 'suspension', label: 'Suspensions', hint: 'Prepare, hold, resolve' },
  { id: 'pedal', label: 'Pedal points', hint: 'The bass stays, the harmony moves' },
  { id: 'dance', label: 'Dances', hint: 'Dance metres and grounds with their usual blocks' },
  { id: 'character', label: 'Songs and moods', hint: 'Songs, preludes and character pieces' },
  { id: 'chromatic', label: 'Chromatic harmony', hint: 'Semitone lines and altered chords' },
  { id: 'colour', label: 'Colours', hint: 'Chords as sounds, not as steps of a cadence' },
  { id: 'keys', label: 'Changes of key', hint: 'Particular ways into another key' },
];
const B = 'baroque', R = 'renaissance', I = 'impressionist';
/** slots: places separated by blanks, the first opens, the last closes. shape: "form:bars" choices. Several values are separated by "|". */
const c = (language, id, categories, label, slots, shape, style, about, tip, more = {}) => ({ language, id, categories: categories.split(' '), label, slots: slots.split(' ').map((x) => x.split('|')), shape: shape.split(' ').map(shapeOf), style, about, tip, ...more });
/** "form:bars" as an object; capital letters are a scheme of parts. */
function shapeOf(text) { const [form, bars] = text.split(':'); return { ...(/^[A-E]+$/.test(form) ? { form: 'custom', scheme: form } : { form }), bars: +bars }; }
/** The ways of playing a romantic combination (src/figuration/scenes.js). They bring metre, length, form and tempo with them; the other languages have none. */
export const waysOf = (x) => (x.language === 'romantic' ? PLAYS[x.id] ?? [] : []);
const all = (list) => [...new Set(list)];
/** A romantic combination: shape and metre are those of its ways of playing, unless it needs a form of its own for what it promises (`shapes`; heard.js). */
const m = (id, categories, label, slots, style, about, tip, more = {}) => c('romantic', id, categories, label, slots, more.shapes ?? all(PLAYS[id].flatMap((w) => w.shapes.split(' '))).join(' '), style, about, tip, { metre: all(PLAYS[id].flatMap((w) => w.metres)).join('|'), ...more });
export const COMBINATIONS = [
  // Baroque and galant
  c(B, 'octave_cadences', 'first', 'Rule of the octave and cadences', 'ro_up ro_down cad_simple|cad_compound', 'period:16 sentence:16 auto:24', 'strict', 'The scale up, the scale down, and a cadence to close both. Everything later grows out of this.', 'Change the mode to minor: the same steps carry other chords.', { metre: '4/4', difficulty: 1 }),
  c(B, 'first_octave', 'first', 'One scale, one cadence', 'ro_up|ro_down cad_simple|cad_compound', 'period:12 sentence:12', 'strict', 'Two blocks only, in a question and an answer. Short enough to play from memory.', 'When it is easy, set the length to 16 bars and add the other half of the scale.', { metre: '4/4|3/4', difficulty: 1, still: true }),
  c(B, 'question_answer', 'first cadence', 'Question and answer', 'ro_up|sch_do_re_mi cad_half cad_simple|cad_compound', 'period:12', 'strict', 'The half cadence asks, the full cadence answers. The form "Period" puts each in its place.', 'Swap the half cadence for a deceptive one: the question turns into a surprise.', { metre: '4/4|3/4', difficulty: 1 }),
  c(B, 'three_cadences', 'first cadence', 'The three cadences', 'cad_simple cad_compound cad_double', 'ternary:24 binary:24', 'strict', 'One, two and four harmonies over the same step 5. Side by side the difference is easy to hear.', 'Give the double cadence the focus "much" and it comes back more often.', { metre: '4/4', difficulty: 1 }),
  c(B, 'avoided_close', 'cadence', 'The close that does not come', 'ro_down|ro_up cad_deceptive|cad_evaded cad_compound|cad_double', 'sentence:16 ternary:16', 'strict', 'A cadence is prepared and then avoided, so that the last one counts twice.', 'Choose both the deceptive and the evaded cadence and compare where the bass goes.'),
  c(B, 'schema_cadences', 'cadence schema', 'Galant ways to a close', 'sch_do_re_mi|sch_sol_fa_mi sch_passo_indietro|sch_comma|sch_indugio|sch_converging cad_compound|cad_double', 'sentence:16 sentence:24', 'galant', 'An opening, a gesture that announces the cadence, and the cadence itself.', 'Set "Last cadence" to Cudworth for a singing end.', { difficulty: 3 }),
  c(B, 'minor_laments', 'cadence', 'Falling to the Phrygian cadence', 'ro_down cad_phrygian cad_compound|cad_double', 'period:12 sentence:16 ternary:24', 'chorale', 'In minor the bass walks down to 5 and rests there: the sound of many slow movements.', 'Add the suspension 7-6: it fits every falling step.', { mode: 'minor', metre: '4/4|3/4' }),
  c(B, 'sequences', 'sequence', 'Bass motions', 'seq_fifths seq_down3_up2 seq_step56 seq_step76', 'sentence:24', 'strict', 'Four standard sequences in one long exercise. Look for the pair of notes that repeats.', 'Leave one of them in, set 12 bars, and take it through several keys.', { metre: '4/4', difficulty: 3 }),
  c(B, 'fifths_home', 'sequence', 'Around the circle and home', 'ro_up|sch_do_re_mi seq_fifths cad_compound|cad_double', 'sentence:24', 'galant', 'An opening, a chain of sevenths by falling fifths, a cadence: the plan of countless preludes.', 'Try "Divided bass: Full". The chain turns into a moto perpetuo.', { metre: '4/4|3/4' }),
  c(B, 'up_and_down', 'sequence', 'Climb and return', 'seq_step56|seq_up3_down2 seq_step76 cad_compound|cad_double', 'sentence:24', 'strict', '5-6, or a leap up and a step back, lifts the line. 7-6 brings it down again with a pull on every step.', 'Set the realisation to "Top voice" and sing it while you play the bass.', { metre: '4/4|2/2' }),
  c(B, 'thirds_path', 'sequence', 'Down a third, up a step', 'sch_romanesca|seq_romanesca seq_down3_up2 cad_compound|cad_double', 'sentence:16', 'galant', 'Two related patterns: the Romanesca falls by fourths, its cousin by thirds.', 'Replace the opening with the rising scale to hear the sequence more clearly.', { metre: '4/4' }),
  c(B, 'rising_energy', 'sequence', 'Rising tension', 'sch_do_re_mi seq_rising_fifths|sch_monte|seq_step56 cad_double|cad_compound', 'sentence:24', 'galant', 'Everything in the middle goes up. The cadence has to catch the tension.', 'Follow it with a piece that uses the falling fifths and compare the effect.', { mode: 'major', difficulty: 3 }),
  c(B, 'galant_schemata', 'schema', 'Galant schemata', 'sch_romanesca sch_prinner sch_fonte sch_monte sch_converging', 'sentence:24', 'galant', 'Five stock phrases in a row. Learn to recognise each by its top voice in the discs.', 'Clear three of them, keep a pair, and set 16 bars: now each comes back.', { metre: '4/4', difficulty: 3 }),
  c(B, 'opening_prinner', 'schema', 'Opening and Prinner', 'sch_romanesca|sch_do_re_mi|sch_meyer|sch_sol_fa_mi sch_prinner cad_compound|cad_simple', 'period:12 sentence:16 ternary:24', 'galant', 'The most common start of a galant piece: something is said, and the Prinner answers from above.', 'Keep the Prinner and change only the opening. Four openings, four characters.', { metre: '4/4|2/2' }),
  c(B, 'fonte_monte', 'schema sequence', 'Down the well, up the hill', 'sch_do_re_mi|sch_meyer sch_fonte|sch_monte cad_compound|cad_double', 'sentence:16 ternary:24', 'galant', 'Fonte goes a step down, Monte a step up. Both usually fill the start of the second half.', 'Take the three-part form at 24 bars and listen for the place where the opening returns.', { metre: '4/4', difficulty: 3 }),
  c(B, 'waiting_dominant', 'schema pedal', 'Waiting on the dominant', 'sch_meyer|sch_do_re_mi sch_ponte|ped_dominant cad_compound|cad_double', 'sentence:16 ternary:24', 'galant', 'The bridge on step 5 holds the listener before the opening comes back.', 'Ask for a slower pace of the harmony: the waiting gets longer.', { difficulty: 3 }),
  c(B, 'after_the_end', 'schema cadence', 'What comes after the close', 'sch_romanesca|sch_sol_fa_mi cad_compound sch_quiescenza', 'ternary:24 binary:16', 'galant', 'The Quiescenza is not a cadence but a farewell: it stands after one.', 'Replace it with a tonic pedal for a more solemn end.', { difficulty: 3 }),
  c(B, 'cudworth_song', 'schema cadence', 'A singing cadence', 'sch_do_re_mi|sch_romanesca sch_prinner|sch_indugio sch_cudworth', 'sentence:16', 'galant', 'The top voice falls through the whole scale into the last note, as a singer would.', 'Play the upper voices with "Ornamented top: Florid".', { mode: 'major', difficulty: 3, keys: ['F', 'G', 'E', 'Eb', 'A'] }),
  c(B, 'suspensions', 'suspension', 'Suspensions', 'sus_43 sus_76 sus_98 sus_23', 'sentence:16 binary:16', 'chorale', 'All four kinds, one after another, in slow chords.', 'Keep two of them only and look at how each is prepared.', { metre: '4/4' }),
  c(B, 'soft_suspensions', 'first suspension', 'First suspensions', 'sus_43|sus_76 cad_simple|cad_compound', 'period:12 sentence:12', 'chorale', 'One held note at a time. Count: prepare, hold, fall.', 'Add 9-8 as soon as the hand holds the note by itself.', { difficulty: 1, metre: '4/4|3/4', still: true }),
  c(B, 'suspended_scales', 'suspension', 'Scales with held notes', 'ro_down|ro_up sus_76|seq_step76 cad_compound|cad_double', 'sentence:16', 'chorale', 'The plain scale, then the same steps with suspensions: the simplest way to make it speak.', 'Choose the minor mode and a slower tempo.', { metre: '4/4|3/4' }),
  c(B, 'dissonant_bass', 'suspension', 'The bass holds back', 'sus_98|sus_43 sus_23 cad_double|cad_compound', 'bar:16 ternary:16', 'learned', 'In 2-3 the bass itself is late and has to give way.', 'Put the focus "much" on 2-3 and leave the rest at "little".', { metre: '4/4|2/2', difficulty: 3 }),
  c(B, 'chain_reaction', 'suspension sequence', 'Chains of dissonance', 'seq_step76|seq_fifths sus_chain cad_double', 'sentence:24', 'learned', 'Each resolution prepares the next dissonance. Nothing rests before the cadence.', 'Start at half tempo; the metronome is under "Playback".', { metre: '4/4|2/2', difficulty: 4 }),
  c(B, 'imitation', 'suspension sequence', 'Imitative opening and chains', 'imitation sus_chain seq_fifths', 'auto:16', 'learned', 'One voice opens alone, the bass answers. That can happen only once, so leave the form to the program.', 'Three voices are enough. With two you hear the answer best.', { metre: '4/4', difficulty: 4 }),
  c(B, 'pedals', 'pedal', 'Pedal points', 'ped_tonic ped_dominant sch_quiescenza', 'binary:16 ternary:32', 'toccata', 'The bass stands still at the beginning, before the end and after it.', 'Choose the figuration "Prelude": this is how such pedals were played.', { metre: '4/4', difficulty: 3 }),
  c(B, 'organ_prelude', 'pedal character', 'Over the organ point', 'ped_tonic seq_fifths|ro_down|seq_step76 cad_double|cad_compound', 'sentence:16', 'toccata', 'A held bass, one long movement, a broad cadence: the plan of a small prelude.', 'Set four voices and slow the tempo down.', { genre: 'prelude' }),
  c(B, 'chorale_verse', 'character suspension', 'A chorale verse', 'ro_up|ro_down sus_43|sus_98 cad_compound', 'bar:16', 'chorale', 'Two equal verses and an answer. Every chord counts, so play all four voices.', 'Turn the related keys off to hear the bar form alone.', { genre: 'chorale' }),
  c(B, 'da_capo', 'character schema', 'Song with a return', 'sch_romanesca|sch_do_re_mi sch_prinner cad_compound', 'ternary:24', 'galant', 'A song, a contrast, the song again with ornaments.', 'Invent your own ornaments for the return, then compare.', { genre: 'aria' }),
  c(B, 'concerto_plan', 'character', 'Orchestra and soloist', 'ro_up ro_down|sus_76 cad_compound', 'ritornello:24', 'galant', 'The opening returns in other keys, and lighter episodes travel between.', 'Play the opening loud and the episodes light.', { genre: 'concerto' }),
  c(B, 'minuet_plan', 'dance schema', 'Minuet', 'sch_do_re_mi|sch_meyer ro_down cad_simple', 'rounded:16', 'galant', 'Four bars, four bars, a turn away, and the opening again.', 'Write a second minuet in the related minor key and play the first one after it.', { genre: 'minuet' }),
  c(B, 'gavotte_plan', 'dance', 'Gavotte', 'sch_do_re_mi|sch_sol_fa_mi ro_up|ro_down cad_compound', 'binary:16 rounded:16', 'galant', 'Clear half bars and plain harmony. The dance does the rest.', 'Choose the rounded two-part form for a stronger return.', { genre: 'gavotte' }),
  c(B, 'sarabande_plan', 'dance cadence', 'Sarabande', 'ro_down cad_half cad_compound|cad_double', 'binary:16', 'chorale', 'Slow, in three, with the weight on the second beat. A half cadence lets the first part wait.', 'Take the minor mode and broad harmony.', { genre: 'sarabande' }),
  c(B, 'gigue_plan', 'dance sequence', 'Gigue', 'ro_up|ro_down seq_fifths|seq_step76 cad_compound', 'binary:16', 'siciliana', 'A running bass in threes needs simple blocks and long sequences.', 'Raise the tempo only after the bass runs by itself.', { genre: 'gigue' }),
  c(B, 'siciliana_minor', 'dance cadence', 'Siciliana in minor', 'cad_phrygian seq_step76 cad_compound', 'sentence:12', 'siciliana', 'Rocking rhythm, falling sixths, a Phrygian cadence.', 'Try the same blocks in 4/4: a chorale appears.', { mode: 'minor', metre: '12/8', difficulty: 3 }),
  c(B, 'chaconne_plan', 'dance', 'Chaconne', 'ro_down cad_compound|cad_double', 'ground:32', 'galant', 'One bass, again and again. The upper voices have to bring the change.', 'Hide the realisation and make every variation livelier than the last.', { genre: 'chaconne' }),
  c(B, 'near_keys', 'keys schema', 'To the dominant with a Prinner', 'sch_do_re_mi|sch_romanesca cad_compound|cad_simple', 'auto:16 binary:16', 'galant', 'The modulating Prinner reads the old 1 as 4. It is the smoothest way to the dominant.', 'Afterwards tick "Common chord" as well and compare the two ways.', { mode: 'major', means: 'prinner', targets: 'V' }),
  c(B, 'fifths_door', 'keys', 'Through falling fifths', 'ro_up|ro_down cad_compound|cad_double', 'auto:16 binary:16', 'strict', 'A chain of sevenths runs on until it arrives in another key.', 'Look for the bar in which the first foreign sharp or flat appears.', { means: 'fifths', metre: '4/4' }),
  // Renaissance
  c(R, 'ren_first', 'first cadence', 'Two clausulae', 'ren_fauxbourdon|ren_plagal ren_tenor|ren_basis', 'bar:12 strains:16', 'ren_motet', 'A gliding chain of sixths or a plagal turn, and one way to close.', 'Take the other clausula and see which voice now carries the step 2 to 1.', { difficulty: 1, still: true, metre: '2/2|4/4' }),
  c(R, 'ren_clausulae', 'cadence', 'Clausulae and fauxbourdon', 'ren_tenor ren_basis ren_fauxbourdon ren_plagal', 'bar:16 strains:16', 'ren_motet', 'How phrases of a motet end, and the falling sixths that lead there.', 'Name the voice that has the tenor clausula each time.', { metre: '2/2' }),
  c(R, 'ren_landini_song', 'cadence character', 'Song with old cadences', 'ren_plagal|ren_fauxbourdon ren_landini ren_basis', 'bar:24', 'ren_motet', 'In the under-third cadence the top voice dips before it closes: the sound of about 1450.', 'Play the under-third cadence once without its dip. It turns two hundred years younger.', { metre: '4/4' }),
  c(R, 'ren_suspended', 'suspension sequence', 'Prepared dissonance', 'seq_step56|ren_fauxbourdon seq_step76|sus_76 ren_basis', 'period:24', 'ren_motet', 'Every dissonance is prepared, held and led down by step. There are no others in this language.', 'Follow a single inner voice from beginning to end.', { metre: '2/2|4/4' }),
  c(R, 'ren_grounds', 'dance', 'Folia and passamezzo', 'ren_folia ren_antico ren_basis', 'auto:32', 'ren_dance', 'Two famous grounds that begin differently and end alike.', 'Choose "Variations on a ground" and only one of the two.', { mode: 'minor', metre: '3/4' }),
  c(R, 'ren_folia_var', 'dance', 'Folia with variations', 'ren_folia ren_basis', 'ground:32', 'ren_dance', 'Eight bars of bass that whole books were written on.', 'Hide the realisation and improvise only the top voice.', { genre: 'folia' }),
  c(R, 'ren_moderno_dance', 'dance', 'Passamezzo in major', 'ren_moderno ren_basis', 'ground:32', 'ren_dance', 'Steps 1, 4, 1, 5: the great-grandfather of many popular songs.', 'Play it in 3/4 as a galliard after the version in four.', { mode: 'major', metre: '4/4|3/4' }),
  c(R, 'ren_pavane_plan', 'dance', 'Pavane', 'ren_fauxbourdon ren_plagal|ren_tenor ren_basis', 'strains:24', 'ren_motet', 'Three strains, each played twice. Decorate the second time.', 'Let a galliard on the same blocks follow it, as dancers expected.', { genre: 'pavane' }),
  c(R, 'ren_galliard_plan', 'dance', 'Galliard', 'ren_plagal ren_landini|ren_tenor ren_basis', 'strains:24', 'ren_dance', 'The leaping dance in three, in short closed strains.', 'Change the metre to 2/2 and slow down: it becomes its own pavane.', { genre: 'galliard' }),
  // Blocks in the sound of a motet, chord against chord. A real motet has no blocks: that is the genre Motet (SPEC-MOTET.md).
  c(R, 'ren_motet_plan', 'character suspension', 'Broad phrases with clausulae', 'ren_fauxbourdon seq_step76|ren_tenor ren_basis', 'auto:32', 'ren_motet', 'All voices move together through falling sixths and suspensions into a clausula.', 'Compose a real motet next: choose "Motet" as the kind of piece, and hear the voices enter one by one.', { metre: '2/2' }),
  c(R, 'ren_phrygian', 'cadence', 'The cadence of mourning', 'ren_fauxbourdon|seq_step76 cad_phrygian ren_basis', 'period:16', 'ren_motet', 'The bass falls a semitone into its goal. No leading note, no triumph.', 'Compare it with the bass clausula that closes the piece.', { mode: 'minor', metre: '2/2|4/4' }),
  c(R, 'ren_keys', 'keys', 'Clausulae in other keys', 'ren_fauxbourdon|ren_plagal ren_basis', 'auto:16 bar:16', 'ren_motet', 'A new key begins where a clausula is made on another step. Nothing else is needed.', 'Tick the Phrygian clausula too for a darker way.', { means: 'tenorclausula|bassclausula', metre: '2/2|4/4' }),
  // Romantic
  m('rom_first', 'first chromatic', 'One chromatic neighbour', 'rom_ctdim cad_compound|cad_simple', 'rom_song', 'The tonic is coloured by a diminished seventh that keeps its root. Then a plain cadence.', 'Add the Neapolitan sixth before the cadence.', { difficulty: 1, still: true }),
  m('rom_cadences', 'cadence chromatic', 'Three coloured cadences', 'rom_aug6 rom_neapolitan rom_thirteenth', 'rom_song', 'Lowered 6, lowered 2, or a third held over the dominant: three ways to deepen one cadence.', 'Set "Last cadence" to the one you find hardest.'),
  m('rom_chromatic', 'chromatic', 'Omnibus and mediants', 'rom_omnibus rom_mediant rom_ctdim rom_dominants', 'rom_nocturne', 'Four turns in which single voices creep by semitone and the chords follow.', 'Practise the outer voices alone first. In the omnibus they move apart.', { mode: 'major', difficulty: 4 }),
  m('rom_song_plan', 'character', 'Song without words', 'rom_round|rom_climb|rom_sigh6|rom_mediant rom_dominants|rom_neapolitan cad_compound|rom_thirteenth', 'rom_song', 'A tune over broken chords, rocking in six-eight, or sung in the tenor, with one shadow in the middle.', 'Choose "Plain chords" under the figurations and find the harmony first.', { genre: 'song' }),
  m('rom_nocturne_plan', 'character pedal', 'Nocturne', 'ped_tonic|rom_climb|rom_sigh6 rom_mediant|rom_dominants rom_aug6|rom_neapolitan', 'rom_nocturne', 'Night music: a low bass under wide broken chords, a far chord, a dark cadence.', 'Let the return come with ornaments of your own.', { genre: 'nocturne' }),
  m('rom_waltz_plan', 'dance character', 'Waltz', 'rom_ctdim|rom_round|rom_sigh6 cad_compound|cad_simple rom_thirteenth', 'rom_song', 'A tune twice, a bridge, the tune again. Brilliant, slow, or with the tune in the left hand.', 'Count in whole bars, not in beats.', { genre: 'waltz' }),
  m('rom_mazurka_plan', 'dance', 'Mazurka', 'rom_ctdim|rom_round|rom_sigh6 rom_dominants|rom_neapolitan cad_compound|cad_simple', 'rom_song', 'A refrain with a pull towards the later beats.', 'Lean on beat two the first time and on beat three the second.', { genre: 'mazurka' }),
  m('rom_funeral', 'character', 'Funeral march', 'rom_ctdim|rom_round|rom_sigh6|ped_tonic rom_neapolitan cad_compound|rom_aug6', 'rom_song', 'Bells in the depth or heavy chords in minor, and the lowered 2 as a cry.', 'The middle part is in the major key: play it softly and without weight.', { genre: 'funeral_march' }),
  m('rom_fantasia_plan', 'character keys', 'Fantasia', 'rom_ctdim|rom_climb|rom_inner rom_aug6 rom_neapolitan|rom_dominants rom_thirteenth', 'rom_nocturne', 'Several ideas, far keys, and only at the end the beginning again.', 'Give the form letters of your own, for example ABCDA.', { genre: 'fantasia' }),
  m('rom_minor_colour', 'chromatic cadence', 'Minor shadows in major', 'rom_round|rom_climb|rom_sigh6|cad_simple rom_minor_plagal cad_compound|rom_thirteenth', 'rom_song', 'The lowered 6 slips into the major key and out again: farewell in one note.', 'Look for the same semitone in the chromatic mediant.', { mode: 'major' }),
  m('rom_creeping', 'chromatic sequence', 'Creeping basses', 'rom_inner|rom_creep seq_chromatic|rom_omnibus rom_aug6|cad_double', 'rom_nocturne', 'The bass moves by semitones, and every step asks for a new chord.', 'Name each bass note by its degree before you play.', { difficulty: 4 }),
  m('rom_old_new', 'sequence', 'Old sequences, new clothes', 'sch_fonte|seq_romanesca rom_dominants|seq_fifths|seq_down3_up2 cad_compound|rom_aug6', 'rom_song', 'The falling fifths stay, but now their sevenths slide by semitones.', 'Play the baroque "Around the circle and home" directly before it.', { difficulty: 3 }),
  m('rom_sighs', 'suspension character', 'Sighs', 'rom_round|rom_sigh6|ro_down sus_43|sus_98|sus_76 cad_deceptive|cad_evaded rom_thirteenth|cad_compound', 'rom_song', 'Suspensions, a cadence that is denied, and at last the close.', 'Slow down before every resolution, never on it.'),
  m('rom_long_wait', 'pedal cadence', 'The long dominant', 'rom_climb|rom_round|sch_monte cad_half|sch_indugio ped_dominant cad_double|cad_compound', 'rom_song', 'Expectation is made by standing on 5 for longer than is comfortable.', 'Ask for a broad pace of the harmony and let the waiting grow.', { difficulty: 3, shapes: 'period:24' }),
  m('rom_coda', 'cadence pedal', 'A quiet ending', 'ro_up|rom_climb rom_dominants cad_compound sch_quiescenza', 'rom_song', 'The piece is over, yet the tonic goes on glowing.', 'Replace the ending by the minor subdominant (major keys only).', { difficulty: 3 }),
  m('rom_far_keys', 'keys chromatic', 'A third away', 'rom_round|rom_climb|rom_sigh6|cad_simple cad_compound|rom_thirteenth', 'rom_song', 'One common note is held, and everything round it changes key.', 'Find the common note first and play it alone through the change.', { mode: 'major', means: 'mediant', targets: 'fVI xIII fIII' }),
  m('rom_enharmonic', 'keys chromatic', 'The chord with two faces', 'rom_round|rom_climb|rom_sigh6|cad_simple rom_aug6|cad_compound', 'rom_nocturne', 'A dominant seventh and a German sixth sound alike. One is entered, the other is left.', 'Write the chord down in both spellings.', { means: 'aug6', targets: 'fII xIII fVI VI', difficulty: 4, shapes: 'ternary:24' }),
  m('rom_openings', 'first character', 'Ways to begin', 'rom_round|rom_climb|rom_inner|rom_sigh6 rom_supertonic|rom_thirteenth', 'rom_song', 'A round of chords, a climbing bass, a creeping inner voice or a sigh: four first bars, one kind of close.', 'Play only the outer voices and hear how different the beginnings are.', { difficulty: 3, still: true }),
  m('rom_dominant_colours', 'cadence', 'Colours of the dominant', 'rom_round|rom_climb rom_ninth|rom_dim_dominant rom_thirteenth|rom_supertonic', 'rom_song', 'A ninth, a raised 4 in the bass, a sixth that falls a third: the same step to 1, each time with another light.', 'Find the plain dominant seventh inside every one of them.'),
  m('rom_sixths', 'cadence chromatic', 'Italian, French, German', 'rom_sigh6|rom_round rom_french rom_aug6', 'rom_nocturne', 'Lowered 6 in the bass and raised 4 above it, with one more note each time.', 'Resolve both outer notes outwards into the octave on 5.', { difficulty: 4 }),
  m('rom_descent', 'chromatic', 'Down by semitones', 'rom_round|rom_sigh6 rom_creep rom_dim_chain rom_neapolitan|rom_supertonic', 'rom_nocturne', 'First the bass sinks by semitones, then all the voices, and the cadence catches them.', 'Hold the notes that stay and move only the others.', { difficulty: 4 }),
  m('rom_put_off', 'cadence', 'The close put off', 'rom_round|rom_climb rom_deceptive|rom_evaded', 'rom_song', 'The cadence turns aside, tries again, and only then arrives.', 'Get louder before the turn and softer after it.', { difficulty: 4 }),
  m('rom_lingering', 'cadence', 'Lingering over the last bass', 'rom_round|rom_climb rom_sigh|rom_farewell', 'rom_song', 'The bass is home already, and the voices above it still take their leave.', 'Sound the last bass once and let it carry everything above.', { difficulty: 4 }),
  m('rom_from_afar', 'chromatic character', 'Beginning away from home', 'rom_away rom_aug_dominant|rom_dominants rom_supertonic|rom_ninth', 'rom_song', 'The first chord is not the tonic. The key is a discovery.', 'Stop before the first tonic and sing it.', { mode: 'major', difficulty: 4 }),
  m('rom_epilogue', 'pedal cadence', 'Epilogue', 'rom_climb|rom_inner rom_ninth rom_afterthought', 'rom_song', 'After the last cadence the harmony moves once more above a still bass.', 'Let every chord be softer than the one before.', { difficulty: 4 }),
  // Impressionist
  c(I, 'imp_first', 'first colour', 'The gliding hand', 'imp_triads imp_eleventh|cad_simple', 'sentence:8 period:12', 'imp_prelude', 'One hand shape, moved as a whole. What was forbidden in the other languages is the point here.', 'Add "Parallel triads over a pedal": the bass stays while the hand glides.', { difficulty: 1, still: true, metre: '4/4|3/4' }),
  c(I, 'imp_parallels', 'colour', 'Parallel chords', 'imp_triads imp_ninths imp_pedal', 'auto:16', 'imp_prelude', 'Triads, ninths and triads over a held note: three kinds of gliding.', 'Look at the hand, not at the notes. The shape never changes.', { metre: '4/4', difficulty: 3 }),
  c(I, 'imp_colours', 'colour cadence', 'Colours and cadences', 'imp_whole_tone imp_sixth imp_modal', 'ternary:24', 'imp_barcarolle', 'A dominant without direction, a tonic with a sixth, a close without a leading note.', 'End once with the dominant eleventh and once with a simple cadence.', { metre: '6/8', difficulty: 3 }),
  c(I, 'imp_bells', 'colour pedal', 'Bells over deep water', 'imp_pedal|ped_tonic imp_ninths|imp_triads imp_eleventh', 'ternary:16 sentence:16', 'imp_prelude', 'A deep held bass and chords that swing above it.', 'Hold the pedal of the piano through each held bass.', { metre: '4/4|3/4', difficulty: 3 }),
  c(I, 'imp_prelude_plan', 'character colour', 'Prelude', 'imp_triads|imp_pedal imp_modal|imp_sixth imp_eleventh', 'song:16', 'imp_prelude', 'The same short picture three times, with another light in the bridge.', 'Give the last return "With ornaments".', { genre: 'prelude_imp' }),
  c(I, 'imp_sarabande_plan', 'dance colour', 'Sarabande', 'imp_triads|imp_pedal imp_sixth|imp_ninths imp_eleventh', 'ternary:16', 'imp_prelude', 'An old dance in new chords, with the weight on the second beat.', 'Play a baroque sarabande before it and keep the same step.', { genre: 'sarabande_imp' }),
  c(I, 'imp_waltz_plan', 'dance', 'Slow waltz', 'imp_pedal|imp_sixth imp_modal|imp_triads imp_eleventh', 'song:16', 'imp_barcarolle', 'A bass note, a soft chord, and almost nothing else.', 'Leave more silence than you dare.', { genre: 'slow_waltz' }),
  c(I, 'imp_barcarolle_plan', 'character pedal', 'Barcarolle', 'imp_pedal|ped_tonic imp_sixth|imp_whole_tone imp_eleventh', 'ternary:24', 'imp_barcarolle', 'Rocking over a held bass, as if the boat did not move.', 'Try the whole-tone dominant in the middle for a sudden mist.', { genre: 'barcarolle_imp' }),
  c(I, 'imp_modal_cadences', 'cadence', 'Closing without a leading note', 'imp_triads|imp_pedal imp_modal imp_eleventh', 'ternary:16', 'imp_prelude', 'The lowered 7 steps up to 1, or the subdominant sounds over 5. Neither pushes.', 'Sharpen the 7 once and hear how the colour disappears.', { metre: '4/4' }),
  c(I, 'imp_mist', 'colour', 'Whole-tone mist', 'imp_pedal|imp_triads imp_whole_tone imp_sixth imp_eleventh', 'ternary:16 sentence:16', 'imp_prelude', 'The whole-tone scale has no home. The added sixth brings it back.', 'Play the whole-tone bars twice as slowly.', { metre: '4/4|3/4', difficulty: 3 }),
  c(I, 'imp_gliding_keys', 'keys colour', 'Gliding into another key', 'imp_triads|imp_pedal imp_eleventh', 'auto:16', 'imp_prelude', 'The tonic chord slides until it is the tonic of somewhere else.', 'Tick "Lowered 7 to 1" as a second way.', { means: 'planing', metre: '4/4|3/4' }),
];
export const COMBINATION_BY_ID = Object.fromEntries(COMBINATIONS.map((x) => [x.id, x]));
export const combinationsFor = (language = null, category = null) => COMBINATIONS.filter((x) => (!language || x.language === language) && (!category || x.categories.includes(category)));
export const blocksOf = (x) => [...new Set(x.slots.flat())];
export const modesOf = (x) => { const own = x.mode ?? (x.genre && GENRE_BY_ID[x.genre].mode); return ['major', 'minor'].filter((m) => (!own || own === m) && x.slots.every((slot) => slot.some((id) => BLOCK_BY_ID[id].modes.includes(m)))); };
export const metresOf = (x) => (x.metre ? x.metre.split('|') : [x.genre ? GENRE_BY_ID[x.genre].metre : STYLES[x.style].metres[0]]);
/** How it is played: a romantic one in one of its ways, with the few ornaments of its manner; the others as their genre is, else in plain chords. `now` is the reader's present choice. */
export const figurationOf = (x, now) => (waysOf(x).length ? scenesIn(x.manner ?? GENRE_BY_ID[x.genre]?.manner ?? 'mendelssohn', now, x.genre) : genreFiguration(x.genre, now));

const EASY = { major: ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb'], minor: ['A', 'D', 'E', 'G', 'C', 'B'] };
const pc = (name) => ({ step: name[0], alter: name.endsWith('#') ? 1 : name.length > 1 ? -1 : 0 });
const reach = (id, mode) => MEANS_BY_ID[id].reach[mode];

/** What each place is for, in words: [["Opens", ids], ["Goes on", ids], ["Closes", ids]]; without an order: [["Drills", ids]]. */
export function rolesOf(x) {
  const ends = (slot) => slot.every((id) => { const b = BLOCK_BY_ID[id]; return b.closes || b.confirms || b.coda; }), many = x.slots.length;
  if (!ends(x.slots.at(-1)) || ends(x.slots[0])) return [['Drills', x.slots.flat()]];
  return x.slots.map((slot, i) => [i === 0 ? 'Opens' : i === many - 1 ? 'Closes' : 'Goes on', slot]);
}

/** All versions of a combination as {mode, metre, shape, blocks, way, play}: for the check of the whole store. `play`: the way of playing that brought metre and shape. */
export function versionsOf(x, plays = waysOf(x)) {
  const out = [], product = (lists) => lists.reduce((all, l) => all.flatMap((a) => l.map((v) => [...a, v])), [[]]);
  const settings = plays.length ? plays.map((play) => ({ play, modes: play.modes, metres: play.metres, shapes: (x.shapes ?? play.shapes).split(' ').map(shapeOf) })) : [{ metres: metresOf(x), shapes: x.shape }];
  for (const { play = null, modes, metres, shapes } of settings) for (const mode of modesOf(x).filter((q) => !modes || modes.includes(q))) for (const metre of metres) for (const shape of shapes) for (const way of x.means?.split('|') ?? [null])
    for (const ids of product(x.slots.map((slot) => slot.filter((id) => BLOCK_BY_ID[id].modes.includes(mode))))) out.push({ mode, metre, shape, blocks: ids, way, play });
  return out.filter((v) => !v.way || reach(v.way, v.mode).length);
}
/** Complete settings for one version. */
export function versionSettings(x, v, { tonic, seed }) {
  const L = LANGUAGES[x.language], home = { tonic: pc(tonic), mode: v.mode }, base = x.genre ? genreSettings(x.genre, { key: { tonic, mode: v.mode }, seed }) : null;
  const wanted = (x.targets ? x.targets.split(' ') : v.way ? reach(v.way, v.mode) : L.targets[v.mode]).filter((r) => relationsFor(x.language, v.mode).includes(r) && (!v.way || reach(v.way, v.mode).includes(r)) && writable(home, r));
  const quiet = x.still || v.shape.form === 'ground', targets = wanted.length ? wanted : L.targets[v.mode].filter((r) => writable(home, r)), { form, scheme, bars } = v.shape;
  return { ...structuredClone(DEFAULT_SETTINGS), language: x.language, style: x.style, difficulty: x.difficulty ?? 2, texture: { ...DEFAULT_SETTINGS.texture, voices: STYLES[x.style].voices }, ...base,
    key: { tonic, mode: v.mode }, seed, metre: v.metre, bars, form: { ...(base?.form.id === form ? base.form : { returns: base?.form.returns ?? 'same' }), id: form, ...(scheme ? { scheme } : {}) }, blocks: v.blocks.map((id) => ({ id, weight: 2 })),
    ...(v.play ? { tempo: v.play.bpm[0] + rng(seed, 'tempo', x.id).int(v.play.bpm[1] - v.play.bpm[0] + 1), ...(v.play.pace ? { pace: v.play.pace } : {}) } : {}),
    modulation: { enabled: !quiet, targets, count: 'auto', means: v.way && !quiet ? [v.way] : 'auto' }, idea: x.id };
}
/** One version, drawn by the seed: for a romantic one first the way of playing, and the rest to suit it. `keep`: a key that stays if the combination exists in its mode. */
export function combinationSettings(id, { seed = 1, keep = null } = {}) {
  const x = COMBINATION_BY_ID[id], R2 = rng(seed, 'combination', id), stays = Boolean(keep && modesOf(x).includes(keep.mode)), ways = waysOf(x).filter((w) => !stays || !w.modes || w.modes.includes(keep.mode));
  const all = versionsOf(x, ways.length ? [drawPlay(ways, { seed, idea: id })] : []), mine = keep ? all.filter((v) => v.mode === keep.mode) : [];
  const usable = mine.length ? mine : all, mode = mine.length ? keep.mode : R2.pick([...new Set(usable.map((v) => v.mode))]);
  const v = R2.pick(usable.filter((q) => q.mode === mode)), tonic = mine.length && !(x.keys && !x.keys.includes(keep.tonic)) ? keep.tonic : R2.pick(x.keys ?? EASY[mode]);
  return versionSettings(x, v, { tonic, seed });
}
/** Any combination of a language and a category, but not the one that was there just now. */
export function drawCombination({ language = null, category = null, seed = 1, not = null } = {}) {
  const all = combinationsFor(language, category), others = all.filter((x) => x.id !== not);
  return rng(seed, 'draw').pick(others.length ? others : all).id;
}

/** More blocks were chosen than the exercise can hold: they are a pool, and the seed draws from it a few that belong together.
 *  First choice are versions of the combinations above that lie wholly in the pool; else an opening, something for the middle and a close.
 *  @returns {{id: string, weight: number}[]} */
export function drawBlocks({ blocks, language, mode, voices, seed, room, formId, usable = () => true }) {
  const weight = new Map(blocks.map((b) => [b.id, { 1: 0.2, 2: 1, 3: 10 }[b.weight]])), R2 = rng(seed, 'pool');
  const fits = (id) => { const b = BLOCK_BY_ID[id]; return b.kind === 'pattern' && weight.has(id) && b.modes.includes(mode) && usable(id) && !(id === 'imitation' && !['free', 'auto', undefined].includes(formId)); };
  const inPool = blocks.map((b) => b.id).filter(fits), easy = inPool.filter((id) => (BLOCK_BY_ID[id].minVoices ?? 2) <= voices), pool = new Set(easy.length > 1 ? easy : inPool);
  const pick = (ids) => (ids.length ? R2.weighted(ids.map((id) => ({ id, weight: weight.get(id) }))).id : null), most = formId === 'ground' ? Math.min(room, 2) : Math.min(room, 4);
  const families = combinationsFor(language).map((x) => x.slots.map((slot) => slot.filter((id) => pool.has(id)))).filter((slots) => slots.every((s) => s.length));
  let ids;
  if (families.length) {
    const drawn = families.map((slots) => slots.map(pick));
    ids = R2.weighted(drawn.map((list) => ({ list, weight: list.reduce((n, id) => n * weight.get(id), 1) }))).list;
  } else {
    const use = (id) => BLOCK_BY_ID[id].use, closes = (id) => BLOCK_BY_ID[id].closes || BLOCK_BY_ID[id].confirms, list = [...pool], opener = STYLES[stylesOf(language)[0]].opening;
    const first = pick(list.filter((id) => use(id) === 'opening' || id === 'imitation' || opener.includes(id))), last = pick(list.filter((id) => closes(id) && id !== first));
    ids = [first, pick(list.filter((id) => id !== first && id !== last && !closes(id))), last].filter(Boolean);
    for (const id of list) if (ids.length < Math.min(2, most) && !ids.includes(id)) ids.push(id);
  }
  while (ids.length > most) ids.splice(most === 1 ? 0 : R2.int(ids.length - 1), 1); // the close stays
  return [...new Set(ids)].map((id) => blocks.find((b) => b.id === id));
}
/** The same for ways of changing the key: as many as there will be changes to show them. */
export function drawMeans({ means, mode, targets, voices, seed, room }) {
  const near = means.filter((id) => MEANS_BY_ID[id].minVoices <= voices), known = near.filter((id) => reach(id, mode).some((t) => targets.includes(t))), pool = known.length ? known : near.length ? near : means;
  const R2 = rng(seed, 'ways'), left = [...pool], out = [];
  while (left.length && out.length < room) out.push(left.splice(R2.int(left.length), 1)[0]);
  return out;
}
