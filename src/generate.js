// Compose, judge, repair, retry. The only place where engine and checker meet.
import { compose } from './engine/index.js';
import { check } from './check/index.js';
import { realisations } from './realise/index.js';
import { normaliseSettings } from './shared/settings.js';

import { lineShape, linePenalty } from './shared/line.js';
import { midi } from './shared/pitch.js';

/** Attacks of the top voice, tied notes joined, in quarters. */
function topLine(exercise) {
  const out = [];
  for (const n of exercise.notes.S) {
    const start = n.start[0] / n.start[1], end = start + n.dur[0] / n.dur[1];
    if (n.tieStop && out.length) out.at(-1).end = end; else if (n.pitch) out.push({ midi: midi(n.pitch), start, end });
  }
  return out;
}

export const MAX_ATTEMPTS = 24;
const HOPELESS = 5; // so many attempts without any plan or voicing: the settings contradict each other
const CANDIDATES = 3; // accepted attempts that are compared
/** Warnings are allowed, but fewer are better. A wish that was not met counts more than a rough spot. */
const WEIGHT = { form_sections: 10, coverage: 4, drill_count: 2, voice_crossing: 0.5 };
const roughness = (report, exercise) => 0.4 * linePenalty(lineShape(topLine(exercise), exercise.length[0] / exercise.length[1]), exercise.plan.frameBars) + report.findings.reduce((sum, f) => sum + (f.severity === 'warning' ? WEIGHT[f.rule] ?? 1 : 0), 0);
const errorRules = (report) => [...new Set(report.findings.filter((f) => f.severity === 'error').map((f) => f.rule))];

/** Other upper voices over the same bass that pass the checker: [{label, exercise, report}] */
export function otherVoicings(exercise) {
  if (!exercise.harmonies?.length) return [];
  return realisations(exercise).filter((r) => r.exercise !== exercise).map((r) => ({ ...r, report: check(r.exercise) })).filter((r) => r.report.ok);
}

/** The smoothest of the first accepted attempts. Never returns an exercise in which the checker finds an error: such an attempt is repaired or thrown away.
 *  @returns {{exercise: object, report: object, issues: object[], attempts: number, repaired: boolean, rejected: {attempt: number, rules: string[]}[]}}
 *  @throws {Error} code NO_SOLUTION when no attempt passes; `rejected` tells why */
export function generate(input) {
  const { settings, issues } = normaliseSettings(input);
  const rejected = [];
  let best = null, accepted = 0;
  for (let attempt = 0; attempt < MAX_ATTEMPTS && accepted < CANDIDATES; attempt++) {
    let exercise;
    try { exercise = compose(settings, { attempt }); } catch (e) {
      if (e.code !== 'NO_SOLUTION') throw e;
      rejected.push({ attempt, rules: ['no_solution'] });
      if (rejected.length === HOPELESS && rejected.every((r) => r.rules[0] === 'no_solution') && !best) break;
      continue;
    }
    let found = { exercise, report: check(exercise), repaired: false };
    if (!found.report.ok) {
      rejected.push({ attempt, rules: errorRules(found.report) });
      const [better] = otherVoicings(exercise);
      if (!better) continue;
      found = { exercise: better.exercise, report: better.report, repaired: true };
    }
    accepted++;
    const rough = roughness(found.report, found.exercise);
    if (!best || rough < best.rough) best = { ...found, rough, attempts: attempt + 1 };
    if (rough < 0.2) break;
  }
  if (best) {
    const { rough, ...result } = best;
    return { ...result, issues, rejected };
  }
  const rules = [...new Set(rejected.flatMap((r) => r.rules))];
  throw Object.assign(new Error(`No exercise without mistakes was found for these settings (${rules.join(', ')})`), { code: 'NO_SOLUTION', rejected });
}

/** For the practice page: the exercise together with its other voicings. */
export function generateWithVoicings(input) {
  const result = generate(input);
  return { ...result, voicings: otherVoicings(result.exercise) };
}
