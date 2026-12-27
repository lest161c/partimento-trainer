// What the interface and the settings validator need to know about each block. Musical content: SPEC section 4.
// minFrameBars = shortest variant; fixedGuide = the top line belongs to the block; tail = only near the end or after a cadence.
const c = (id, group, label, modes, difficulty, minFrameBars, hint, extra = {}) =>
  ({ id, group, label, modes, difficulty, minFrameBars, hint, fixedGuide: false, kind: 'pattern', ...extra });
const BOTH = ['major', 'minor'];
export const GROUPS = [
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
];
export const BLOCK_BY_ID = Object.fromEntries(BLOCKS.map((x) => [x.id, x]));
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
