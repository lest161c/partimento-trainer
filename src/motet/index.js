// Composes a motet from points of imitation. Contract: SPEC-MOTET.md, types MotetFacts.
// Plan (points, entries, motifs, clausulae) -> weave (free lines around them) -> small notes -> Exercise.
import { rng as stream } from '../shared/random.js';
import { churchModeOf } from '../shared/motet.js';
import { MANNER } from './manner.js';
import { tuning } from './tuning.js';
import { planMotet } from './plan.js';
import { planPoints, drawBrief } from './points.js';
import { weave } from './weave.js';
import { adorn } from './ficta.js';
import { assemble } from './assemble.js';

const PLANS = 360, WEAVES = 12, PATIENCE = 2, NODES = 9e5; // limits by number, never by time: the same settings give the same piece everywhere
const pitchClass = (name) => ({ step: name[0], alter: { '#': 1, b: -1 }[name[1]] ?? 0 });

/** Palestrina's points grow from their motifs (points.js); a manner with a row of its own is planned by plan.js. */
const grows = (name) => name === 'palestrina' || !(name in MANNER);

/** Pure and deterministic in (settings, attempt). @returns {import('../shared/types').Exercise} @throws code NO_SOLUTION */
export function composeMotet(settings, { attempt = 0, trace } = {}) {
  const manner = MANNER[settings.motet?.manner] ?? MANNER.palestrina, church = { name: churchModeOf(settings), final: pitchClass(settings.key.tonic) };
  const T = tuning(church.name, church.final), count = settings.texture.voices, rng = stream(settings.seed, 'motet', attempt);
  const budget = { nodes: NODES }; let brief = null;
  for (let n = 0, woven = 0; n < PLANS && woven < WEAVES && budget.nodes > 0; n++) {
    const own = grows(settings.motet?.manner); if (own && n % PATIENCE === 0) brief = drawBrief({ bars: settings.bars, manner, rng });
    const plan = (own ? planPoints : planMotet)({ bars: settings.bars, count, T, manner, rng, brief, budget }); if (!plan) continue;
    woven++;
    const { lines } = plan.lines ? plan : weave(plan, T, manner, rng); if (!lines) continue;
    trace?.({ plans: n + 1, woven, nodes: NODES - budget.nodes });
    plan.points.forEach((p) => { p.start0 = p.kind === 'block' ? p.start : p.times[0]; });
    plan.points.forEach((p, i) => { const next = plan.points[i + 1]; p.stop = p.kind === 'block' ? p.close : next ? Math.max(next.start0, plan.cadences.find((c) => c.at >= next.start0 - 8 && c.at <= next.start0 + 8)?.at ?? 0) : plan.L; });
    adorn(lines, plan, T, rng);
    return assemble({ settings, attempt, plan, lines, T, church, manner: settings.motet?.manner ?? 'palestrina' });
  }
  throw Object.assign(new Error(`no motet found (attempt ${attempt})`), { code: 'NO_SOLUTION' });
}
