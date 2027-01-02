// Compose, judge, repair, retry. The only place where engine and checker meet.
import { compose } from './engine/index.js';
import { check } from './check/index.js';
import { eachRealisation } from './realise/index.js';
import { normaliseSettings } from './shared/settings.js';
import { isMotet } from './shared/motet.js';
import { composeMotet } from './motet/index.js';
import { DETAILS, isSonata } from './shared/sonata.js';
import { composeSonata } from './sonata/index.js';

import { flatness, sunken } from './shared/cantilena.js';
import { withExpression } from './shared/expression.js';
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
const DRAWS = 8;
const CANDIDATES = 3, ROMANTIC = 2; // accepted attempts that are compared; the romantic engine has compared three melodies in each already
/** Warnings are allowed, but fewer are better. A wish that was not met counts more than a rough spot. */
const WEIGHT = { form_sections: 10, coverage: 4, drill_count: 2, voice_crossing: 0.5 };
const CODA_WORTH = 1; // a romantic piece that drew a coda should not lose it to a slightly smoother line
const codaWorth = (s) => (s.genre === 'waltz' ? 4 : CODA_WORTH); // a waltz ends with one
const MORE = 4; // so many attempts more for a romantic melody that never reaches a high point, or a romantic piece that lacks a wished pattern
const lost = ({ plan }) => plan.dropped.filter((d) => !d.startsWith('relaxed')).length;
const wanting = (x) => x.settings.language === 'romantic' && (lost(x) || (x.settings.difficulty > 1 || x.settings.idea) && x.settings.upperDiminution !== 'none' && !x.notes.S?.some((n) => n.summit));
const flat = ({ settings, notes, plan }) => {
  if (settings.language !== 'romantic' || (settings.difficulty < 2 && !settings.idea) || !notes.S) return 0;
  const line = notes.S.filter((n) => !n.tieStop).map((n) => ({ ...n, p: n.pitch }));
  return flatness(line) + (settings.idea ? sunken(line) + (line.some((n) => n.summit) ? 0 : 6) : 0) + ( // the tune of a combination has a high point
    settings.upperDiminution === 'florid' ? 3 * Math.max(0, 7 - line.length / plan.frameBars) : 0); // who wishes a florid line gets the richer one
};
const roughness = (report, exercise) => flat(exercise) + (exercise.settings.language === 'romantic' ? 6 * lost(exercise) : 0) + 0.4 * linePenalty(lineShape(topLine(exercise), exercise.length[0] / exercise.length[1]), exercise.plan.frameBars) + report.findings.reduce((sum, f) => sum + (f.severity === 'warning' ? WEIGHT[f.rule] ?? 1 : 0), 0);
const errorRules = (report) => [...new Set(report.findings.filter((f) => f.severity === 'error').map((f) => f.rule))];

/** A slow movement has one set of voices, but it can be had with less in it: the same piece in its main notes, and in plain chords. */
const simpler = (exercise) => composeSonata(exercise.settings, { attempt: exercise.attempt }).simpler.map(({ detail, exercise: e }) => ({ label: DETAILS.find((d) => d.id === detail).label, exercise: e, report: check(e) })).filter((r) => r.report.ok);

/** Other upper voices over the same bass that pass the checker: [{label, exercise, report}] */
export const otherVoicings = (exercise) => (isSonata(exercise.settings) ? simpler(exercise) : [...goodVoicings(exercise)]);
function* goodVoicings(exercise, options) {
  if (!exercise.harmonies?.length || isMotet(exercise.settings)) return; // the voices of a motet are the piece itself
  for (const r of eachRealisation(exercise, options)) {
    if (r.exercise === exercise) continue;
    for (let e = r.exercise; e; e = r.simpler.next().value) { // a melody that breaks a rule gives way to a plainer one
      const other = withExpression(e), report = check(other);
      if (report.ok) { yield { label: r.label, exercise: other, report }; break; }
    }
  }
}

/** The smoothest of the first accepted attempts. Never returns an exercise in which the checker finds an error: such an attempt is repaired or thrown away.
 *  @returns {{exercise: object, report: object, issues: object[], attempts: number, repaired: boolean, rejected: {attempt: number, rules: string[]}[]}}
 *  @throws {Error} code NO_SOLUTION when no attempt passes; `rejected` tells why */
export function generate(input) {
  const first = normaliseSettings(input);
  if (!first.issues.some((i) => i.id === 'blocks_drawn' || i.id === 'means_drawn')) return search(first);
  // From a pool: a draw that finds no place is put back, and another one is taken.
  let best = null, why = null;
  for (let draw = 0; draw < DRAWS; draw++) {
    let r; try { r = search(draw ? normaliseSettings(input, { draw }) : first); } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; why ??= e; continue; }
    const gone = lost(r.exercise);
    if (!best || gone < best.lost) best = { r, lost: gone };
    if (!gone) break;
  }
  if (!best) throw why;
  if (best.lost) { // nothing fits whole, for example a way into another key in a form that stays at home: without what is too much
    const gone = new Set(best.r.exercise.plan.dropped), s = structuredClone(best.r.exercise.settings), blocks = s.blocks.filter((b) => !gone.has(b.id));
    const means = Array.isArray(s.modulation.means) ? s.modulation.means.filter((id) => !gone.has(`means:${id}`)) : s.modulation.means;
    if (blocks.length) try { const r = search(normaliseSettings({ ...s, blocks, modulation: { ...s.modulation, means: means.length ? means : 'auto' } })); return { ...r, issues: best.r.issues }; } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; }
  }
  return best.r;
}
function search({ settings, issues }) {
  const rejected = [];
  let best = null, accepted = 0;
  const enough = isSonata(settings) ? 1 : settings.language === 'romantic' ? ROMANTIC : CANDIDATES;
  const open = (attempt) => accepted < enough + (best && wanting(best.exercise) ? (lost(best.exercise) ? 3 : 1) * MORE : 0) || (settings.genre === 'waltz' && attempt < 8 && best.exercise.blocks.at(-1).role !== 'coda');
  for (let attempt = 0; attempt < MAX_ATTEMPTS && open(attempt); attempt++) {
    let exercise;
    try { exercise = isSonata(settings) ? composeSonata(settings, { attempt }).exercise : isMotet(settings) ? composeMotet(settings, { attempt }) : withExpression(compose(settings, { attempt })); } catch (e) {
      if (e.code !== 'NO_SOLUTION') throw e;
      rejected.push({ attempt, rules: ['no_solution'] });
      if (rejected.length === HOPELESS && rejected.every((r) => r.rules[0] === 'no_solution') && !best) break;
      continue;
    }
    let found = { exercise, report: check(exercise), repaired: false };
    if (isSonata(settings) && found.report.ok && simpler(exercise).length < DETAILS.length - 1) { rejected.push({ attempt, rules: ['simpler'] }); continue; } // main notes and plain chords are always on offer
    if (!found.report.ok) {
      rejected.push({ attempt, rules: errorRules(found.report) });
      const better = isSonata(settings) ? null : goodVoicings(exercise, { near: true }).next().value;
      if (!better) continue;
      found = { exercise: better.exercise, report: better.report, repaired: true };
    }
    accepted++;
    const rough = isMotet(settings) || isSonata(settings) ? found.report.warnings : roughness(found.report, found.exercise);
    const coda = found.exercise.blocks?.at(-1)?.role === 'coda', value = rough - (coda && !lost(found.exercise) ? codaWorth(settings) : 0);
    if (!best || value < best.value) best = { ...found, value, attempts: attempt + 1 };
    if (rough < (settings.language === 'romantic' ? 1 : 0.2) && (coda || settings.genre !== 'waltz')) break; // good enough; a melody nearly always lacks a little of something
  }
  if (best) {
    const { value, ...result } = best;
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
