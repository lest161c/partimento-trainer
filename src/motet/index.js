// Composes a motet from points of imitation. Contract: SPEC-MOTET.md, types MotetFacts. Work packet 1.
/** Pure and deterministic in (settings, attempt). @returns {import('../shared/types').Exercise} @throws code NO_SOLUTION */
export function composeMotet(settings, { attempt = 0 } = {}) {
  throw Object.assign(new Error(`no motet yet (attempt ${attempt})`), { code: 'NO_SOLUTION' });
}
