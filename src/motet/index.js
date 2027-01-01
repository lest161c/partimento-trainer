// Composes a motet from points of imitation. Contract: SPEC-MOTET.md, types MotetFacts.
// Plan (points, entries, motifs, clausulae) -> weave (free lines around them) -> small notes -> Exercise.
import { rng as stream } from '../shared/random.js';
import { churchModeOf } from '../shared/motet.js';
import { choraleOf, linesFor } from '../shared/chorales.js';
import { MANNER } from './manner.js';
import { tuning } from './tuning.js';
import { planMotet } from './plan.js';
import { planPoints, drawBrief } from './points.js';
import { overTune } from './chorale.js';
import { weave } from './weave.js';
import { adorn } from './ficta.js';
import { strikeAgain } from './liberty.js';
import { assemble } from './assemble.js';

const PLANS = 360, WEAVES = 20, PATIENCE = 2, NODES = 1.2e6; // limits by number, never by time: the same settings give the same piece everywhere
const pitchClass = (name) => ({ step: name[0], alter: { '#': 1, b: -1 }[name[1]] ?? 0 });

/** Palestrina's points grow from their motifs (points.js); the other manners are planned by plan.js. */
const grows = (name) => name === 'palestrina' || !(name in MANNER);
/** A real close at least every ten bars and on more than one degree: an entry below may have turned a planned one aside. */
const closesOften = (cadences) => { const real = cadences.filter((c) => c.kind !== 'evaded'), at = [0, ...real.map((c) => c.start[0] / c.start[1])]; return at.every((t, i) => !i || t - at[i - 1] <= 40) && new Set(real.map((c) => c.degree)).size > 1; };

/** Pure and deterministic in (settings, attempt). @returns {import('../shared/types').Exercise} @throws code NO_SOLUTION */
export function composeMotet(settings, { attempt = 0, trace } = {}) {
  const manner = MANNER[settings.motet?.manner] ?? MANNER.palestrina, church = { name: churchModeOf(settings), final: pitchClass(settings.key.tonic) };
  const T = tuning(church.name, church.final), count = settings.texture.voices, rng = stream(settings.seed, 'motet', attempt);
  const name = settings.motet?.manner ?? 'palestrina', none = () => Object.assign(new Error(`no motet found (attempt ${attempt})`), { code: 'NO_SOLUTION' });
  const finish = ({ plan, lines }) => {
    plan.points.forEach((p) => { p.start0 = p.kind === 'block' || plan.tune ? p.start : p.times[0]; });
    plan.points.forEach((p, i) => { const next = plan.points[i + 1]; p.stop = p.kind === 'block' ? p.close : next ? Math.max(next.start0, plan.cadences.find((c) => c.at >= next.start0 - 8 && c.at <= next.start0 + 8)?.at ?? 0) : plan.L; });
    if (manner.liberties) strikeAgain(lines, plan, rng, manner.boldness);
    adorn(lines, plan, T, rng, manner.adorned);
    return assemble({ settings, attempt, plan, lines, T, church, manner: name });
  };
  if (manner.tune) { const chorale = choraleOf(settings), found = overTune({ bars: settings.bars, count, T, manner, rng, trace, ...(chorale ? { chorale, lines: linesFor(chorale, settings.bars, count) } : {}) }); if (!found) throw none(); return finish(found); }
  const own = grows(name), budget = { nodes: NODES }, fifthEnd = own && rng.next() < manner.bassizansFinal, broad = own && [0, 1, 2, 3].map(() => rng.next() < manner.longFirst);
  let brief = manner.callShare ? { calls: settings.bars > 12 && rng.next() < manner.callShare } : null, reserve = null;
  for (let n = 0, woven = 0; n < PLANS && woven < WEAVES && budget.nodes > 0; n++) {
    if (own && n % PATIENCE === 0) brief = drawBrief({ bars: settings.bars, manner, rng, broad });
    const plan = (own ? planPoints : planMotet)({ bars: settings.bars, count, T, manner, rng, brief, fifthEnd, budget }); if (!plan) continue;
    woven++; const out = plan.lines ? plan : weave(plan, T, manner, rng); if (out !== plan) budget.nodes -= out.nodes; if (!out.lines) continue;
    trace?.({ plans: n + 1, woven, nodes: NODES - budget.nodes });
    const x = finish({ plan, lines: out.lines }); if (closesOften(x.motet.cadences)) return x;
    reserve ??= x;
  }
  if (reserve) return reserve;
  throw none();
}
