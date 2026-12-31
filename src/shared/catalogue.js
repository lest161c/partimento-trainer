import { LANGUAGES } from './languages.js';
// What the interface and the settings validator need to know about each block. Musical content: SPEC section 4.
// languages = harmonic languages the block belongs to (languages.js; baroque blocks may be shared by others).
// closes = may be the last cadence; confirms = may confirm a key; coda = may follow the last cadence; minVoices = fewest voices that can show it.
// idiom 'chromatic': chromatic lines replace the usual resolutions; 'colour': chords are colours, dissonances are free, parallels where the pattern shifts.
// offTonic = may open the piece although its first chord is not the tonic.
// minFrameBars = shortest variant; fixedGuide = the top line belongs to the block; tail = only near the end or after a cadence.
const c = (id, group, label, modes, difficulty, minFrameBars, hint, extra = {}) =>
  ({ id, group, label, modes, difficulty, minFrameBars, hint, fixedGuide: false, kind: 'pattern', ...extra });
const BOTH = ['major', 'minor'];
const REN = { languages: ['renaissance'] }, ROM = { languages: ['romantic'], idiom: 'chromatic' }, IMP = { languages: ['impressionist'], idiom: 'colour', minVoices: 3, fixedGuide: true };
export const GROUPS = [ // what only one language has comes first
  { id: 'ren_clausula', label: 'Clausulae' }, { id: 'ren_ground', label: 'Fauxbourdon and grounds' },
  { id: 'rom_opening', label: 'Romantic openings' }, { id: 'rom_turn', label: 'Chromatic turns' },
  { id: 'rom_cadence', label: 'Romantic cadences' }, { id: 'rom_delay', label: 'Delayed and drawn-out closes' },
  { id: 'imp_parallel', label: 'Parallel chords' }, { id: 'imp_colour', label: 'Colours and cadences' },
  { id: 'octave', label: 'Rule of the octave' }, { id: 'cadence', label: 'Cadences' }, { id: 'motion', label: 'Bass motions' },
  { id: 'schema', label: 'Galant schemata' }, { id: 'suspension', label: 'Suspensions' }, { id: 'pedal', label: 'Pedal points' },
  { id: 'technique', label: 'Techniques' },
];
export const BLOCKS = [
  c('ro_up', 'octave', 'Ascending', BOTH, 1, 2, 'Bass rises 1 to 8; in minor with raised 6 and 7, or only to the lowered 6'),
  c('ro_down', 'octave', 'Descending', BOTH, 1, 2, 'Bass falls 8 to 1; raised sixth over 6, 4/2 over 4'),
  c('cad_simple', 'cadence', 'Simple', BOTH, 1, 2, 'One harmony on the dominant'),
  c('cad_compound', 'cadence', 'Compound', BOTH, 1, 2, 'Suspended fourth or six-four on the dominant, then the third'),
  c('cad_double', 'cadence', 'Double', BOTH, 2, 3, 'Four stages over a long dominant'),
  c('cad_deceptive', 'cadence', 'Deceptive', BOTH, 2, 2, 'Dominant goes to 6'),
  c('cad_half', 'cadence', 'Half', BOTH, 1, 2, 'Phrase rests on the dominant'),
  c('cad_phrygian', 'cadence', 'Phrygian', ['minor'], 2, 2, 'Lowered 6 with a sixth falls to 5'),
  c('cad_evaded', 'cadence', 'Evaded', BOTH, 2, 2, 'Dominant turns to 3 instead of 1'),
  c('seq_fifths', 'motion', 'Falling fifths, rising fourths', BOTH, 2, 3, 'Chain of sevenths'),
  c('seq_rising_fifths', 'motion', 'Rising fifths, falling fourths', ['major'], 3, 3, 'Chain of 4-3 suspensions, ends on 3'),
  c('seq_down3_up2', 'motion', 'Down a third, up a step', BOTH, 2, 3, '6/5 and 5/3, or 9-8'),
  c('seq_up3_down2', 'motion', 'Up a third, down a step', BOTH, 3, 4, '7-6 on the falling notes'),
  c('seq_step56', 'motion', 'Rising steps 5-6', BOTH, 2, 3, 'In minor only up to 5'),
  c('seq_step76', 'motion', 'Falling steps 7-6', BOTH, 2, 3, 'Each sixth prepares the next seventh'),
  c('seq_chromatic', 'motion', 'Chromatic bass', BOTH, 4, 3, 'Rising with leading notes; in minor also falling'),
  c('seq_romanesca', 'motion', 'Romanesca bass', BOTH, 2, 3, 'Down a fourth, up a step'),
  c('sch_romanesca', 'schema', 'Romanesca', BOTH, 2, 2, 'Opening', { fixedGuide: true, use: 'opening' }),
  c('sch_prinner', 'schema', 'Prinner', BOTH, 2, 2, 'Answer: top 6-5-4-3 over 4-3-2-1', { fixedGuide: true, use: 'answer' }),
  c('sch_do_re_mi', 'schema', 'Do-Re-Mi', BOTH, 1, 2, 'Opening: top 1-2-3', { fixedGuide: true, use: 'opening' }),
  c('sch_meyer', 'schema', 'Meyer', BOTH, 2, 2, 'Opening: top 1-7, 4-3', { fixedGuide: true, use: 'opening' }),
  c('sch_sol_fa_mi', 'schema', 'Sol-Fa-Mi', BOTH, 2, 2, 'Opening: top 5-4, 4-3', { fixedGuide: true, use: 'opening' }),
  c('sch_fonte', 'schema', 'Fonte', BOTH, 3, 2, 'Sequence one step down, minor then major', { fixedGuide: true, use: 'middle' }),
  c('sch_monte', 'schema', 'Monte', BOTH, 3, 2, 'Sequence one step up', { fixedGuide: true, use: 'middle' }),
  c('sch_ponte', 'schema', 'Ponte', BOTH, 2, 1, 'Dwelling on the dominant before a return', { fixedGuide: true, use: 'retransition' }),
  c('sch_quiescenza', 'schema', 'Quiescenza', BOTH, 3, 2, 'After a cadence, over the tonic', { fixedGuide: true, use: 'after_cadence' }),
  c('sch_indugio', 'schema', 'Indugio', BOTH, 3, 2, 'Lingers on 4 before a half cadence', { fixedGuide: true, use: 'before_dominant' }),
  c('sch_passo_indietro', 'schema', 'Passo indietro', BOTH, 1, 1, '4 to 3 before a stronger cadence', { fixedGuide: true, use: 'before_cadence' }),
  c('sch_comma', 'schema', 'Comma', BOTH, 1, 1, '7 to 1, light articulation', { fixedGuide: true, use: 'middle' }),
  c('sch_converging', 'schema', 'Converging', BOTH, 2, 2, 'Half cadence through raised 4', { fixedGuide: true, use: 'before_dominant' }),
  c('sch_cudworth', 'schema', 'Cudworth', BOTH, 3, 2, 'Full cadence under a falling scale', { fixedGuide: true, use: 'cadence' }),
  c('sus_43', 'suspension', '4-3', BOTH, 1, 2, 'Prepared by 8 or by the seventh'),
  c('sus_76', 'suspension', '7-6', BOTH, 1, 2, 'Bass rises a step under a held 8'),
  c('sus_98', 'suspension', '9-8', BOTH, 2, 2, 'Prepared by 5 as the bass rises a fourth'),
  c('sus_23', 'suspension', '2-3 in the bass', BOTH, 2, 2, 'The bass itself is tied and falls'),
  c('sus_chain', 'suspension', 'Chains', BOTH, 4, 3, 'Tied falling bass, or alternating 4-3 and 9-8'),
  c('ped_tonic', 'pedal', 'Tonic pedal', BOTH, 2, 2, '5/3, 6/4, 7/4/2, 5/3 over 1'),
  c('ped_dominant', 'pedal', 'Dominant pedal', BOTH, 2, 2, 'Before the last cadence or a return', { use: 'retransition' }),
  c('dim_bass', 'technique', 'Diminution of the bass', BOTH, 3, 0, 'The other blocks get a divided bass', { kind: 'overlay' }),
  c('imitation', 'technique', 'Imitative entry', BOTH, 4, 3, 'One voice opens alone, the bass answers', { fixedGuide: true, use: 'first' }),
  c('ren_tenor', 'ren_clausula', 'Tenor clausula', BOTH, 1, 2, 'Bass falls 2 to 1 under a 7-6 suspension', { ...REN, confirms: true }),
  c('ren_basis', 'ren_clausula', 'Bass clausula', BOTH, 1, 2, 'Bass leaps 5 to 1 under a 4-3 suspension', { ...REN, closes: true }),
  c('ren_plagal', 'ren_clausula', 'Plagal close', BOTH, 1, 2, '4 to 1 under a held 1; after the last cadence an Amen', { ...REN, coda: true }),
  c('ren_landini', 'ren_clausula', 'Under-third cadence', BOTH, 2, 2, 'Top 7-6-1, called Landini cadence', { ...REN, confirms: true, fixedGuide: true }),
  c('ren_fauxbourdon', 'ren_ground', 'Fauxbourdon', BOTH, 1, 3, 'Falling chain of sixth chords, top in sixths with the bass', { ...REN, fixedGuide: true }),
  c('ren_antico', 'ren_ground', 'Passamezzo antico', ['minor'], 2, 3, 'Ground 1-7-1-5, 3-7-1-5-1', REN),
  c('ren_moderno', 'ren_ground', 'Passamezzo moderno', ['major'], 2, 3, 'Ground 1-4-1-5, 1-4-1-5-1', REN),
  c('ren_folia', 'ren_ground', 'Folia', ['minor'], 2, 3, 'Ground 1-5-1-7, 3-7-1-5-1', REN),
  c('rom_round', 'rom_opening', 'Round through 6', BOTH, 1, 2, 'Bass 1-6-4-5: the tonic, its relative, the subdominant, the dominant', { ...ROM, fixedGuide: true, use: 'opening' }),
  c('rom_climb', 'rom_opening', 'Bass climbs from 1', BOTH, 2, 2, 'Bass 1-2-3 and on to 4-5-1, with a 4/3 chord over 2', { ...ROM, fixedGuide: true, use: 'opening', minVoices: 4 }),
  c('rom_inner', 'rom_opening', 'Moving inner line', BOTH, 2, 2, 'The tonic stays while one voice creeps: 5-sharp 5-6 in major, 8-7-6 by semitones in minor', { ...ROM, fixedGuide: true, use: 'opening', minVoices: 4 }),
  c('rom_sigh6', 'rom_opening', 'Sighing sixth', BOTH, 1, 2, 'The dark 6 leans on 5, over a held 1', { ...ROM, fixedGuide: true, use: 'opening' }),
  c('rom_away', 'rom_opening', 'Beginning away from home', BOTH, 3, 2, 'Starts on 2, 4 or 5; the tonic comes only as the goal', { ...ROM, fixedGuide: true, use: 'opening', offTonic: true, minVoices: 3 }),
  c('rom_ctdim', 'rom_opening', 'Common-tone diminished', BOTH, 2, 2, 'Diminished seventh as neighbour of the tonic, 1 stays', { ...ROM, fixedGuide: true, use: 'opening' }),
  c('rom_omnibus', 'rom_turn', 'Omnibus', BOTH, 4, 3, 'Bass climbs from 5 to 1 by semitones, the top falls against it', { ...ROM, fixedGuide: true, minVoices: 4 }),
  c('rom_creep', 'rom_turn', 'Creeping bass', BOTH, 3, 2, 'Bass falls from 1 to 5 by semitones while the chord above hardly moves', { ...ROM, fixedGuide: true, minVoices: 4 }),
  c('rom_dim_chain', 'rom_turn', 'Chain of diminished sevenths', BOTH, 4, 3, 'Three diminished sevenths slide down by semitone, then subdominant and dominant', { ...ROM, fixedGuide: true, minVoices: 4 }),
  c('rom_mediant', 'rom_turn', 'Chromatic mediant', ['major'], 2, 2, 'Tonic to flat 6 or major 3 and back round a held note', { ...ROM, fixedGuide: true }),
  c('rom_dominants', 'rom_turn', 'Chain of dominants', BOTH, 3, 2, 'Seventh chords by falling fifths, thirds and sevenths slide by semitone', { ...ROM, fixedGuide: true }),
  c('rom_aug_dominant', 'rom_turn', 'Augmented dominant', ['major'], 3, 2, 'Top 2-sharp 2-3: the fifth of the dominant is raised and leads into 3', { ...ROM, fixedGuide: true, minVoices: 3 }),
  c('rom_supertonic', 'rom_cadence', 'Half-diminished supertonic', BOTH, 2, 2, 'The seventh chord on 2 with the lowered 6, then the dominant, often through six-four', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_thirteenth', 'rom_cadence', 'Dominant thirteenth', BOTH, 3, 2, 'The 3 sounds over the dominant seventh and falls to 1, at once or through 2', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_ninth', 'rom_cadence', 'Dominant ninth', BOTH, 3, 2, 'The 6 stays over the dominant seventh and sinks to 5', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_dim_dominant', 'rom_cadence', 'Raised 4 in the bass', BOTH, 3, 2, 'Diminished seventh over the raised 4, then the dominant, often through six-four', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_aug6', 'rom_cadence', 'German sixth', BOTH, 2, 2, 'Lowered 6 with an augmented sixth, then six-four and dominant', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_french', 'rom_cadence', 'French and Italian sixth', BOTH, 3, 2, 'Lowered 6 in the bass, raised 4 above it; the French sixth adds the 2', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_neapolitan', 'rom_cadence', 'Neapolitan sixth', BOTH, 2, 2, 'Lowered 2 over 4, then six-four and dominant, or straight to the dominant', { ...ROM, closes: true, fixedGuide: true }),
  c('rom_deceptive', 'rom_delay', 'Denied close', BOTH, 3, 3, 'The dominant turns to the lowered 6; the real close comes after it', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_evaded', 'rom_delay', 'Close that moves on', BOTH, 3, 3, 'The tonic arrives with a lowered 7 and must go on to 4; then the real close', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_sigh', 'rom_delay', 'Dominant over the last 1', BOTH, 2, 3, 'The bass is home already, 7 and 2 above it resolve a bar later', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_farewell', 'rom_delay', 'Close with a farewell', BOTH, 3, 4, 'After the close 1 stays above and below, and an inner voice sinks through 4', { ...ROM, closes: true, fixedGuide: true, minVoices: 4 }),
  c('rom_minor_plagal', 'rom_delay', 'Minor subdominant', ['major'], 1, 2, 'Top 5-6-flat 6-5 over 1-4-1', { ...ROM, coda: true, fixedGuide: true }),
  c('rom_afterthought', 'rom_delay', 'Afterthought', BOTH, 2, 2, 'After the last cadence: subdominant chords or a diminished seventh round a held 1', { ...ROM, coda: true, fixedGuide: true, minVoices: 4 }),
  c('imp_triads', 'imp_parallel', 'Parallel triads', BOTH, 1, 2, 'The whole hand shifts with the bass; fifths are wanted', IMP),
  c('imp_ninths', 'imp_parallel', 'Parallel ninths', BOTH, 3, 2, 'Dominant ninth chords on 4 and 5 shifted as one shape', { ...IMP, minVoices: 4 }),
  c('imp_pedal', 'imp_parallel', 'Parallel triads over a pedal', BOTH, 2, 2, 'Triads or a modal neighbour glide over a held 1', { ...IMP, use: 'opening' }),
  c('imp_whole_tone', 'imp_colour', 'Whole-tone dominant', BOTH, 3, 2, 'Augmented triads a whole tone apart over 5', IMP),
  c('imp_sixth', 'imp_colour', 'Added sixth', BOTH, 1, 3, 'Tonic with its sixth, reached from 4', IMP),
  c('imp_modal', 'imp_colour', 'Modal cadence', BOTH, 1, 2, 'Lowered 7 steps up to 1, no leading note', { ...IMP, confirms: true, minVoices: 4 }),
  c('imp_eleventh', 'imp_colour', 'Dominant eleventh', BOTH, 1, 2, 'Subdominant chord over 5, then 1; no leading note', { ...IMP, closes: true }),
];
for (const id of ['cad_simple', 'cad_compound', 'cad_double', 'sch_cudworth']) BLOCKS.find((x) => x.id === id).closes = true;
for (const id of ['sch_quiescenza', 'ped_tonic']) BLOCKS.find((x) => x.id === id).coda = true;
export const BLOCK_BY_ID = Object.fromEntries(BLOCKS.map((x) => [x.id, x]));
export const inLanguage = (id, language) => (BLOCK_BY_ID[id]?.languages ?? ['baroque']).includes(language) || LANGUAGES[language].shares.includes(id);
/** Does this block, in this variant, close or confirm a key? */
export const isKeyCadence = (id, variant) => Boolean(BLOCK_BY_ID[id]?.closes || BLOCK_BY_ID[id]?.confirms) || (id === 'sch_prinner' && variant === 'with5');
const ALONE = { sus_23: '2-3 suspension in the bass', sus_chain: 'Suspension chains', seq_fifths: 'Falling fifths', seq_rising_fifths: 'Rising fifths' };
// Halves of the octave are named as what they are.
const PART = { 'ro_up/lower': 'Rising half, 1 to 5', 'ro_up/to_flat6': 'Rising to 6 and back', 'ro_down/upper': 'Falling half, 8 to 5', 'ro_down/lower': 'Falling half, 5 to 1' };
const PART_HINT = { 'ro_up/lower': 'The lower half of the rising octave', 'ro_up/to_flat6': 'In minor the bass may rise to the lowered 6 and turn back', 'ro_down/upper': 'The upper half of the falling octave, with the raised sixth over 6', 'ro_down/lower': 'The lower half of the falling octave, 4/2 over 4' };
export const hintOf = (id, variant) => PART_HINT[`${id}/${variant}`] ?? BLOCK_BY_ID[id]?.hint ?? '';
/** Name that is clear without the group heading, short enough for a score. */
export function standaloneLabel(id, variant = null) {
  const b = BLOCK_BY_ID[id];
  if (!b) return null;
  return PART[`${id}/${variant}`] ?? ALONE[id] ?? b.label + ({ octave: ' octave', cadence: ' cadence', suspension: ' suspension' }[b.group] ?? '');
}
/** Does a block close, so that its last step into 1 has to stay a step? */
export const closesOnTonic = (id, variant) => /^cad_/.test(id) || id === 'sch_cudworth' || isKeyCadence(id, variant);
