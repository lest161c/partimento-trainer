// Judges a motet. Imports only src/shared and src/check. Contract: SPEC-MOTET.md. Work packet 2.
/** @returns {import('../shared/types').CheckReport} */
export function checkMotet(exercise) {
  const finding = { rule: 'structure', severity: 'error', message: 'The rules for motets are not written yet', start: [0, 1], end: exercise.length, voices: [], notes: [], block: null };
  return { ok: false, errors: 1, warnings: 0, findings: [finding], rulesRun: ['structure'] };
}
