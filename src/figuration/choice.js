// The reader's choice of figurations: several patterns, painted into chosen places of the harmony. SPEC-PRACTICE.md, section 1.
import { FIGURATION_BY_ID } from './patterns.js';
import { MANNER_BY_ID } from './manners.js';

/** How much of the piece is painted: only the cadences, a few places, a good part, or wherever a pattern fits (a drill). */
export const AMOUNTS = ['cadence', 'few', 'some', 'all'];
/** `manner`: a historical palette, or 'own' for the reader's own set. `patterns`: what may be used; empty = plain chords.
 *  `turn`: another distribution over the same harmony. `model`: two bars only. */
export const FIGURATION_DEFAULT = { manner: 'own', patterns: [], amount: 'some', pace: 'auto', model: false, turn: 0 };

const LEGACY_AMOUNT = { all: 'all', some: 'some', cadence: 'cadence' };
/** Any input, also one from before several patterns could be chosen ({kind, where}), as a complete and valid choice. */
export function cleanChoice(input) {
  const x = input && typeof input === 'object' ? input : {}, d = FIGURATION_DEFAULT, old = typeof x.kind === 'string' && !Array.isArray(x.patterns);
  const listed = old ? [x.kind] : Array.isArray(x.patterns) ? x.patterns : [];
  return {
    manner: typeof x.manner === 'string' && Object.hasOwn(MANNER_BY_ID, x.manner) ? x.manner : d.manner,
    patterns: [...new Set(listed)].filter((id) => typeof id === 'string' && id !== 'none' && Object.hasOwn(FIGURATION_BY_ID, id)),
    amount: AMOUNTS.includes(x.amount) ? x.amount : old ? LEGACY_AMOUNT[x.where] ?? 'all' : d.amount,
    pace: ['auto', 'slow', 'fast'].includes(x.pace) ? x.pace : d.pace, model: x.model === true, turn: Number.isInteger(x.turn) && x.turn >= 0 ? x.turn : 0,
  };
}
/** The whole palette of a manner as a choice; unknown or empty: plain chords. */
export function mannerChoice(id, base = {}) {
  const m = MANNER_BY_ID[id];
  return cleanChoice({ ...base, turn: 0, ...(m ? { manner: id, patterns: m.patterns.map((p) => p.id), amount: m.amount } : { manner: 'own', patterns: [] }) });
}
