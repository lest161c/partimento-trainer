// Judges an exercise without knowing how it was made. Imports only src/shared. Contract: SPEC section 12.
import { buildContext } from './context.js';
import { structure } from './rules/structure.js';
import * as harmony from './rules/harmony.js';
import * as counterpoint from './rules/counterpoint.js';
import * as form from './rules/form.js';
import { language } from './rules/language.js';
import { form_sections } from './rules/sections.js';
import { expression } from './rules/expression.js';
import { modulation_means } from './rules/modulation.js';
import { isMotet } from '../shared/motet.js';
import { checkMotet } from './motet.js';
import { isSonata } from '../shared/sonata.js';
import { checkSonata } from './sonata.js';

const H = harmony, C = counterpoint, F = form;
/** rule ids -> test; one test may serve two ids */
const RULES = [
  [['harmony_match'], H.harmony_match], [['figures'], H.figures], [['parallel_fifths', 'parallel_octaves'], C.parallels], [['hidden_perfect'], C.hidden_perfect],
  [['voice_crossing'], C.voice_crossing], [['range'], C.range], [['hand_span'], C.hand_span], [['augmented_second'], C.augmented_second], [['melodic_leap'], C.melodic_leap],
  [['leading_note_doubled'], H.leading_note_doubled], [['leading_note_resolution'], H.leading_note_resolution], [['dissonance_preparation'], H.dissonance_preparation],
  [['dissonance_resolution'], H.dissonance_resolution], [['chord_incomplete'], H.chord_incomplete], [['weak_dissonance'], H.weak_dissonance],
  [['block_signature'], F.block_signature], [['block_join'], F.block_join], [['cadence_position'], F.cadence_position], [['final_cadence'], F.final_cadence],
  [['opening_key'], F.opening_key], [['modulation_pivot'], F.modulation_pivot], [['modulation_confirmed'], F.modulation_confirmed], [['modulation_return'], F.modulation_return],
  [['key_span'], F.key_span], [['accidentals'], H.accidentals], [['coverage'], F.coverage], [['drill_count'], F.drill_count], [['drill_variety'], F.drill_variety],
  [['settings_match'], F.settings_match], [['imitation'], F.imitation], [['diminution_present'], F.diminution_present], [['similar_leaps'], C.similar_leaps],
  [['cross_relation'], C.cross_relation], [['unison'], C.unison],
  [['ornament'], C.ornament], [['top_line'], C.top_line], [['drill_form'], F.drill_form], [['sequence_model'], F.sequence_model], [['language'], language], [['modulation_means'], modulation_means], [['form_sections'], form_sections], [['expression'], expression],
];
export const RULE_IDS = ['structure', ...RULES.flatMap(([ids]) => ids)];
const RANK = { error: 0, warning: 1, info: 2 };

/** @param {import('../shared/types').Exercise} exercise @returns {import('../shared/types').CheckReport} */
export function check(exercise) {
  if (isMotet(exercise?.settings)) return checkMotet(exercise); // free voices need rules of their own
  if (isSonata(exercise?.settings) && exercise.sonata) return checkSonata(exercise);
  let findings, rulesRun = ['structure'];
  const broken = (rule, e) => ({ rule, severity: 'error', message: `The rule could not be evaluated: ${e.message}`, start: [0, 1], end: [0, 1], voices: [], notes: [], block: null });
  try { findings = structure(exercise); } catch (e) { findings = [broken('structure', e)]; }
  if (!findings.length) {
    try {
      const cx = buildContext(exercise);
      for (const [ids, test] of RULES) {
        try { test(cx); } catch (e) { cx.findings.push(broken(ids[0], e)); }
        rulesRun.push(...ids);
      }
      findings = cx.findings;
    } catch (e) { findings = [broken('structure', e)]; }
  }
  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.start[0] / a.start[1] - b.start[0] / b.start[1]);
  const errors = findings.filter((f) => f.severity === 'error').length, warnings = findings.filter((f) => f.severity === 'warning').length;
  return { ok: errors === 0, errors, warnings, findings, rulesRun };
}
