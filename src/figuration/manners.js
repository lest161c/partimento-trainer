// Manners: which figures a composer, a school or a treatise uses, how often, and at which places of the harmony. Sources: docs/FIGURATION-SOURCES.md.

/** Places a pattern may be painted into. The planner (plan.js) finds them in the harmony, the form and the melody. */
export const PLACES = {
  opening: 'first phrase of a section', phrase: 'body of a phrase', cadence: 'the dominant before a close', close: 'the last chord of a phrase', final: 'the last chord of the piece',
  sequence: 'a pattern repeated on other degrees', pedal: 'a held bass', long: 'a long note of the melody', repeated: 'a melody note that comes again', third: 'a leap of a third',
  leap: 'a leap wider than a third', step_up: 'a step up in the melody', step_down: 'a step down in the melody', strong: 'a strong beat', return: 'a phrase that comes back', middle: 'a contrasting section',
};
// patterns: [{id, weight 1..5, at: [places], play?: {...} (how this school performs it)}]
export const MANNERS = [];
export const MANNER_BY_ID = Object.fromEntries(MANNERS.map((m) => [m.id, m]));
export const mannersFor = (language) => MANNERS.filter((m) => m.language === language);
