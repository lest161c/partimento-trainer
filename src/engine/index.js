/** @typedef {import('../shared/types').Settings} Settings @typedef {import('../shared/types').Exercise} Exercise */
import { rng } from '../shared/random.js';
import { RANGES, METRES } from '../shared/constants.js';
import { degreePc, dia, midi, fromDia, parseDegree } from '../shared/pitch.js';
import { planCandidates, noSolution, STEPS_DOWN } from './plan.js';
import { lineShape, linePenalty } from '../shared/line.js';
import { expandPlan, TICKS } from './expand.js';
import { placeBass } from './bassline.js';
import { voiceEvents } from './voicing.js';
import { planDiminutions } from './diminution.js';
import { buildVoices, attackBreaches } from './texture.js';
import { assemble } from './assemble.js';

/** Solo of an imitation: contour of its degrees, octave so that it leads into the first structural note. */
function placeSolo(solo, first, key) {
  const down = parseDegree(solo.notes[0][0]).degree === 1 && solo.notes[1][0] === '7';
  const steps = solo.notes.map(([d]) => parseDegree(d).degree - 1 - (down && d !== '1' ? 7 : 0));
  const tonic = degreePc(key, '1');
  let best = null;
  for (let o = 3; o <= 6; o++) {
    const base = dia({ ...tonic, octave: o });
    const ps = solo.notes.map(([d], i) => fromDia(degreePc(key, d), base + steps[i]));
    const leap = Math.abs(dia(ps.at(-1)) - dia(first));
    if (ps.some((p) => midi(p) < RANGES.S[0] || midi(p) > RANGES.S[1]) || leap > 4) continue;
    if (leap === 3 && Math.abs(midi(ps.at(-1)) - midi(first)) === 6) continue;
    if (!best || leap < best.leap) best = { ps, leap };
  }
  return best?.ps ?? null;
}

/** From a plan to complete voices, or null with a reason in `why`. */
function realise(candidate, settings, attempt, number, why, { bind = true, turn = '' } = {}) {
  const { events, blocks, solo, slots } = expandPlan(candidate.plan, settings, `${attempt}.${number}${turn}`);
  const bass = placeBass(events, rng(settings.seed, 'bass', attempt, number));
  if (!bass) { why.push('bass'); return null; }
  const { pitches, ends } = bass;
  const v = voiceEvents(events, bass, settings, rng(settings.seed, 'voicing', attempt, number), bind);
  if (!v?.steps) { why.push(`voicing at ${events[v?.failAt ?? 0].source}/${events[v?.failAt ?? 0].variant}:${events[v?.failAt ?? 0].bass}`); return null; }
  if (solo) { solo.pitches = placeSolo(solo, v.steps[0].set[0], events[0].key); if (!solo.pitches) { why.push('solo'); return null; } }
  const base = { events, blocks, bass: pitches, ends, steps: v.steps, solo, settings, total: slots * TICKS };
  const dims = planDiminutions({ ...base, rng: rng(settings.seed, 'diminution', attempt, number) });
  for (let round = 0; round < 60; round++) {
    const voices = buildVoices({ ...base, dims });
    const bad = attackBreaches(voices, events);
    if (!bad.length) return { ...base, slots, voices, cost: v.cost };
    const keys = new Set(bad.flatMap((b) => b.keys));
    if (!keys.size) { why.push(`${bad[0].what} at slot ${bad[0].tick / TICKS} ${events.find((e) => e.tick + e.ticks > bad[0].tick)?.source}`); return null; }
    for (const k of keys) dims.delete(k);
  }
  why.push('diminution');
  return null;
}

/** Drilled blocks that return in the same key, variant and hand position. */
function plainRepeats({ events, blocks, steps }) {
  const seen = new Set();
  let n = 0;
  for (const b of blocks.filter((x) => x.drilled)) {
    const i = events.findIndex((e) => e.block === b.index), top = steps.find((s) => s.event === i).set[0];
    const id = [b.id, b.variant, b.relation, top.step, top.octave].join();
    if (seen.has(id)) n++;
    seen.add(id);
  }
  return n;
}

/** What makes one correct version worse than another: a top line without direction, bars in which nothing moves. */
function dullness({ voices, slots, settings }) {
  const total = slots * TICKS, spb = METRES[settings.metre].frame === 'd' ? 4 : 3, bar = spb * TICKS, F = slots / spb;
  const sung = [];
  for (const n of voices.S) { if (!n.p) continue; const l = sung.at(-1); if (n.join && l) l.end = n.tick + n.ticks; else sung.push({ midi: midi(n.p), start: n.tick, end: n.tick + n.ticks }); }
  let d = linePenalty(lineShape(sung, total), F);
  const tops = []; // phrases should not all begin on the same note
  for (let b = 0; b < F; b += 4) tops.push(sung.findLast((n) => n.start <= b * bar)?.midi);
  for (let i = 1; i < tops.length; i++) if (tops[i] === tops[i - 1]) d += 0.6;
  let still = 0;
  for (let b = 0; b < F - 1; b++) {
    const attacks = new Set(Object.values(voices).flat().filter((n) => n.p && !n.join && n.tick >= b * bar && n.tick < (b + 1) * bar).map((n) => n.tick));
    still = attacks.size > 1 ? 0 : still + 1;
    if (still > 1) d += settings.style === 'chorale' || settings.style === 'strict' ? 0.7 : 2.5;
  }
  return d;
}

const KEEP = 6; // complete realisations that are compared
/** Composes one exercise. Pure and deterministic in (settings, attempt). Contract: SPEC section 11.
 *  @param {Settings} settings already normalised @param {{attempt?: number}} [options] @returns {Exercise} */
export function compose(settings, { attempt = 0 } = {}) { return composeWithSkeleton(settings, { attempt }).exercise; }

/** Like compose, plus the target top voice per harmony for other realisations:
 *  skeleton[i] = {harmony, top: degree, fixed: boolean, first: pitch class key or null, voicesMax}. */
export function composeWithSkeleton(settings, { attempt = 0 } = {}) {
  const why = [];
  for (const [relax, loosen] of STEPS_DOWN) {
    const list = planCandidates(settings, rng(settings.seed, 'plan', attempt, relax, loosen), relax, loosen);
    let best = null, n = 0;
    for (const bind of [true, false]) { // sequences with their exact model first
      for (const [number, c] of list.entries()) {
        const r = realise(c, settings, attempt, number, why, { bind }) ?? (bind ? realise(c, settings, attempt, number, why, { bind, turn: 'b' }) : null);
        if (!r) continue;
        const total = c.score - 1.2 * (r.cost / r.events.length) - 3 * plainRepeats(r) - dullness(r);
        if (!best || total > best.total) best = { ...r, total, c };
        if (++n >= KEEP) break;
      }
      if (best) break;
    }
    if (globalThis.TRACE) globalThis.TRACE([relax, loosen], list.length, n, why.splice(0));
    if (!best) continue;
    const exercise = assemble({ ...best, settings, attempt, home: best.c.home, plan: best.c.plan, moves: best.c.moves });
    return { exercise, skeleton: best.events.map((e, i) => ({ harmony: `h${i + 1}`, top: e.top, fixed: e.topFixed, first: e.topFirst, voicesMax: e.voicesMax })) };
  }
  throw noSolution(`no exercise for these settings (${[...new Set(why)].slice(0, 4).join('; ') || 'no plan'})`);
}
