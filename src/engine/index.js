/** @typedef {import('../shared/types').Settings} Settings @typedef {import('../shared/types').Exercise} Exercise */
import { rng } from '../shared/random.js';
import { RANGES, METRES, STYLES } from '../shared/constants.js';
import { degreePc, dia, midi, fromDia, parseDegree, pcKey } from '../shared/pitch.js';
import { planCandidates, noSolution, STEPS_DOWN } from './plan.js';
import { formCandidates } from './form-plan.js';
import { rulesFor } from '../shared/heard.js';
import { formsFor, planOf } from '../shared/forms.js';
import { frameBarsOf } from '../shared/settings.js';
import { lineShape, linePenalty } from '../shared/line.js';
import { expandPlan, TICKS } from './expand.js';
import { placeBass } from './bassline.js';
import { voiceEvents } from './voicing.js';
import { planDiminutions } from './diminution.js';
import { buildVoices, attackBreaches } from './texture.js';
import { assemble } from './assemble.js';
import { sings, singTop, phrasesFor } from './top-line.js';
import { archOf, flatness, sunken } from '../shared/cantilena.js';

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

/** For every chord that repeats another one, or is repeated: the pitch it should have, moved into its own key. */
function likeness(events, pitch) {
  const wanted = Array(events.length).fill(null), shift = new Map();
  events.forEach((e, i) => {
    if (e.like === undefined) return;
    const from = events[e.like], p = pitch(e.like);
    if (!p) return;
    wanted[e.like] = p;
    const key = `${from.key.tonic.step}${from.key.tonic.alter}>${e.key.tonic.step}${e.key.tonic.alter}`;
    if (!shift.has(key)) { // the nearest way, unless that leaves the range
      const near = ((dia({ ...e.key.tonic, octave: 4 }) - dia({ ...from.key.tonic, octave: 4 })) % 7 + 10) % 7 - 3;
      shift.set(key, near);
    }
    wanted[i] = moved(p, shift.get(key), e, from);
  });
  return wanted;
}
/** The same place in another key: the note of the new chord on the wanted step. */
function moved(p, steps, e, from) {
  if (!steps && from.key.mode === e.key.mode) return p;
  const want = dia(p) + steps, own = [e.bass, ...e.tones.map((t) => t.degree)].map((d) => degreePc(e.key, d)).find((pc) => ((dia({ ...pc, octave: 4 }) - want) % 7) === 0);
  return own ? fromDia(own, want) : null;
}
/** Ornaments come back with the music, if the notes around them are the same. */
function repeatDiminutions({ events, bass, ends, steps, blocks, settings }, dims) {
  const first = events.map((_, i) => steps.find((s) => s.event === i)), varied = settings.form?.returns === 'varied';
  events.forEach((e, i) => {
    const from = e.like, block = blocks[e.block];
    if (from === undefined || i === events.length - 1 || block.variation !== undefined || !same(e, events[from])) return; // the last chord of the piece rests
    for (const v of ['S', 'B']) {
      if (v === 'S' && varied) continue;
      const line = (x) => (v === 'B' ? bass[x] : first[x]?.set[0]), next = (x) => (x + 1 < events.length ? midi(line(x + 1)) : null);
      const alike = midi(line(i)) === midi(line(from)) && (v !== 'B' || ends[i] === bass[i]) && next(i) === next(from);
      for (let k = 0; k < e.slots; k++) {
        const old = dims.get(`${v}|${from}|${k}`);
        if (old && !alike && k === e.slots - 1) continue; // it would lead elsewhere
        if (midi(line(i)) !== midi(line(from))) continue;
        dims.delete(`${v}|${i}|${k}`);
        if (old) dims.set(`${v}|${i}|${k}`, { ...old });
      }
    }
  });
  function same(a, b) { return pcKey(a.key.tonic) === pcKey(b.key.tonic) && a.key.mode === b.key.mode; }
}

/** From a plan to complete voices, or null with a reason in `why`. */
function realise(candidate, settings, attempt, number, why, { bind = true, turn = '' } = {}) {
  const { events, blocks, solo, slots } = expandPlan(candidate.plan, settings, `${attempt}.${number}${turn}`);
  let bass = placeBass(events, rng(settings.seed, 'bass', attempt, number));
  if (!bass) { why.push('bass'); return null; }
  const returns = events.some((e) => e.like !== undefined), spb = METRES[settings.metre].frame === 'd' ? 4 : 3, bars = slots / spb;
  const arch = settings.language === 'romantic' ? archOf(phrasesFor(candidate.plan.form, bars, settings), bars, rng(settings.seed, 'arch', attempt, number), settings) : null, aim = arch && ((tick) => arch(tick / TICKS / spb));
  if (returns) bass = placeBass(events, rng(settings.seed, 'bass', attempt, number), likeness(events, (i) => bass.pitches[i]).map((p) => p && midi(p))) ?? bass;
  const { pitches, ends } = bass;
  let v = voiceEvents(events, bass, settings, rng(settings.seed, 'voicing', attempt, number), bind, null, aim);
  // Second round: what was heard before comes back with the same hand positions, as far as its new neighbours allow.
  if (returns && !candidate.plan.items.some((x) => x.variation !== undefined) && v?.steps) {
    const sets = events.map((_, i) => v.steps.find((s) => s.event === i).set);
    const like = [0, 1, 2].map((k) => likeness(events, (i) => sets[i][k])), second = voiceEvents(events, bass, settings, rng(settings.seed, 'voicing', attempt, number), bind, events.map((_, i) => like.map((l) => (l[i] ? midi(l[i]) : undefined))), aim);
    if (second?.steps) v = second;
  }
  if (!v?.steps) { why.push(`voicing at ${events[v?.failAt ?? 0].source}/${events[v?.failAt ?? 0].variant}:${events[v?.failAt ?? 0].bass}`); return null; }
  if (solo) { solo.pitches = placeSolo(solo, v.steps[0].set[0], events[0].key); if (!solo.pitches) { why.push('solo'); return null; } }
  const base = { events, blocks, bass: pitches, ends, steps: v.steps, solo, settings, total: slots * TICKS };
  const dims = planDiminutions({ ...base, rng: rng(settings.seed, 'diminution', attempt, number) });
  if (returns) repeatDiminutions(base, dims);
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
  for (const b of blocks.filter((x) => x.drilled && x.copyOf === undefined)) {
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
    if (still > 1) d += STYLES[settings.style].still ? 0.7 : 2.5;
  }
  return d;
}

/** The chosen form; left to itself, one that is usual in the language and fits the length, the same for all attempts at first. */
function formsToTry(settings) {
  const { form } = settings, F = frameBarsOf(settings);
  if (!form || form.id === 'free') return [];
  if (form.id !== 'auto') return [form];
  // left to itself the program does not stand in the way of a wish that a form cannot meet
  if (settings.modulation.count !== 'auto' || Array.isArray(settings.modulation.means) || settings.blocks.some((b) => b.id === 'imitation')) return [];
  const r = rng(settings.seed, 'which form'), usual = formsFor(settings.language ?? 'baroque').filter((f) => !f.still && planOf(f, F) && (!f.keys || settings.modulation.enabled));
  return usual.map((f) => ({ f, at: r.next() })).sort((a, b) => a.at - b.at).slice(0, 3).map(({ f }) => ({ ...form, id: f.id }));
}
/** Semitones from the lowest to the highest note. */
const compassOf = (notes) => { const m = notes.filter((n) => n.p).map((n) => midi(n.p)); return Math.max(...m) - Math.min(...m); };
const KEEP = 6, KEEP_SUNG = 4, SUNG = 3; // complete realisations that are compared; how many where a melody will be sung to them, and how many get one
/** Composes one exercise. Pure and deterministic in (settings, attempt). Contract: SPEC section 11.
 *  @param {Settings} settings already normalised @param {{attempt?: number}} [options] @returns {Exercise} */
export function compose(settings, { attempt = 0 } = {}) { return composeWithSkeleton(settings, { attempt }).exercise; }

/** Like compose, plus the target top voice per harmony for other realisations:
 *  skeleton[i] = {harmony, top: degree, fixed: boolean, first: pitch class key or null, voicesMax}. */
export function composeWithSkeleton(settings, { attempt = 0 } = {}) {
  const why = [], forms = formsToTry(settings);
  // A romantic combination promises something (src/shared/heard.js). If no plan that keeps it can be voiced, others are drawn; the first piece stays in reserve.
  const tries = rulesFor(settings).length ? [0, 1, 2, 3, 4, 5] : [0];
  const finish = (best) => ({ exercise: assemble({ ...best, settings, attempt, home: best.c.home, plan: best.c.plan, moves: best.c.moves }),
    skeleton: best.events.map((e, i) => ({ harmony: `h${i + 1}`, top: e.top, fixed: e.topFixed, first: e.topFirst, voicesMax: e.voicesMax })) });
  const failing = (c) => (tries.length > 1 ? (c.unheard ?? 0) + c.plan.dropped.filter((d) => !d.startsWith('relaxed')).length : 0); // promises that are not kept, chosen blocks that found no place
  let reserve = null;
  for (const [relax, loosen, form, again] of [...forms.flatMap((f) => [...tries.map((n) => [0, 0, f, n]), [0, 2, f, 0]]), ...STEPS_DOWN]) {
    if (reserve && !again) break;
    const list = form ? formCandidates(settings, form, rng(settings.seed, 'form', form.id, attempt, again ? `again${again}` : loosen), { loosen }) : planCandidates(settings, rng(settings.seed, 'plan', attempt, relax, loosen), relax, loosen);
    if (!form && settings.form && !['free', 'auto'].includes(settings.form.id)) for (const c of list) c.plan.dropped.push(`form:${settings.form.id}`);
    let n = 0;
    const kept = [];
    for (const bind of [true, false]) { // sequences with their exact model first
      for (const [number, c] of list.entries()) {
        const r = realise(c, settings, attempt, number, why, { bind }) ?? (bind ? realise(c, settings, attempt, number, why, { bind, turn: 'b' }) : null);
        if (!r) continue;
        const worth = c.score - 1.2 * (r.cost / r.events.length) - 3 * plainRepeats(r);
        kept.push({ ...r, c, worth, score: worth - dullness(r) });
        if (++n >= (sings(settings) ? Math.max(KEEP_SUNG, settings.idea && settings.difficulty < 2 ? 5 : 0) : KEEP)) break;
      }
      if (kept.length) break;
    }
    const easy = Boolean(settings.idea) && settings.difficulty < 2; // few chords leave little room: here the range decides
    const byScore = (a, b) => b.score - a.score;
    kept.sort(byScore);
    if (sings(settings)) { // singing costs the most, so only the best frames get a melody; the best of these wins
      const sung = kept.splice(0).slice(0, easy ? 5 : SUNG).map((r) => ({ ...r, voices: singTop(r, r.voices, r.c.plan.form, rng(settings.seed, 'cantilena', attempt)) }));
      kept.push(...sung.map((r) => ({ ...r, score: r.worth - dullness(r) - 1.2 * flatness(r.voices.S) - (easy ? 3 * Math.max(0, 12 - compassOf(r.voices.S)) : 0) - (settings.idea ? sunken(r.voices.S) + (r.voices.S.some((n) => n.summit) ? 0 : 12) : 0) })).sort((a, b) => failing(a.c) - failing(b.c) || a.c.plan.dropped.length - b.c.plan.dropped.length || byScore(a, b))); // a better tune is no reason to leave out a pattern
    }
    if (globalThis.TRACE) globalThis.TRACE([relax, loosen], list.length, n, why.splice(0));
    if (!kept.length) continue;
    if (!failing(kept[0].c)) return finish(kept[0]);
    if (!form || loosen || tries.length < 2) return finish(reserve ?? kept[0]);
    if (!reserve || failing(kept[0].c) < failing(reserve.c)) reserve = kept[0];
  }
  if (reserve) return finish(reserve);
  throw noSolution(`no exercise for these settings (${[...new Set(why)].slice(0, 4).join('; ') || 'no plan'})`);
}
