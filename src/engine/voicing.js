// Upper voices: shortest path through all legal hand positions per harmony; the rules are SPEC section 7.
import { RANGES, HAND_SPANS, rangesFor } from '../shared/constants.js';
import { degreePc, midi, dia, pcKey, withOctave, fromDia, parseDegree } from '../shared/pitch.js';
import { compass } from '../shared/cantilena.js';

const NO = Infinity;
const perfect = (dm, dd) => { const s = ((dd % 7) + 7) % 7, p = ((dm % 12) + 12) % 12; return s === 4 && p === 7 ? 5 : s === 0 && p === 0 ? 8 : 0; };
const dimFifth = (dm, dd) => ((dd % 7) + 7) % 7 === 4 && ((dm % 12) + 12) % 12 === 6;
const num = (bass, pc) => (((dia({ ...pc, octave: 6 }) - dia({ ...bass, octave: 0 })) % 7) + 7) % 7 + 1;

/** Behaviour of each tone of a harmony: must fall, must have been prepared, must rise, may be missing (cost). */
export function analyse(e, next) {
  const known = read.get(e);
  if (known && known.next === next) return known; // the second round, with the hand positions of the first hearing, asks the same again
  const out = { ...analyseOnce(e, next), next };
  read.set(e, out);
  return out;
}
const read = new WeakMap();
function analyseOnce(e, next) {
  const bass = degreePc(e.key, e.bass), ln = e.key.mode === 'major' ? '7' : '#7';
  const tones = e.tones.map((t) => ({ ...t, pc: degreePc(e.key, t.degree) })).map((t) => ({ ...t, id: pcKey(t.pc), n: num(bass, t.pc) }));
  const S = new Set(tones.map((t) => t.n)), deg = new Set([...tones.map((t) => t.degree), e.bass]);
  const applied = [...deg].some((d) => /^b|^#[1345]/.test(d));
  const over = new Set(tones.map((t) => t.degree)), dominant = deg.has(ln) && (deg.has('2') || deg.has('4')) && !over.has('1') && !over.has('3');
  const augmented = tones.some((t) => t.n === 6 && (midi({ ...t.pc, octave: 5 }) - midi({ ...bass, octave: 4 })) % 12 === 10); // over an augmented sixth the fifth is no dissonance
  const nextHas = next ? new Set([pcKey(degreePc(next.key, next.bass)), ...next.tones.map((t) => pcKey(degreePc(next.key, t.degree)))]) : new Set();
  const tonicNext = nextHas.has(pcKey(degreePc(e.key, '1'))) && !nextHas.has(pcKey(degreePc(e.key, ln)));
  for (const t of tones) {
    t.falls = (t.n === 7 && !S.has(4)) || (t.n === 4 && S.has(5) && !S.has(6) && !S.has(2)) || (t.n === 2 && S.has(3)) || (t.n === 5 && S.has(6) && !augmented) || t.degree === 'b7';
    t.prepared = (t.n === 4 && S.has(5) && !S.has(6) && !S.has(2)) || (t.n === 2 && S.has(3)) || (t.n === 7 && !S.has(4) && ((!(e.bass === '5' && deg.has(ln)) && !applied) || e.preparedOnly));
    t.leading = (dominant && t.degree === ln) || /^#[1345]$/.test(t.degree);
    t.rises = t.leading && (t.degree !== ln || tonicNext);
    // cost of leaving the tone out
    const has = (...x) => x.every((n) => S.has(n));
    let miss = 6;
    if (t.optional) miss = t.n === 7 ? 0.6 : 0; // a seventh is left out only where the hand has no room for it
    else if (t.leading) miss = NO;
    else if (t.n === 1) miss = 0.5;
    else if (t.degree === 'b7' || t.degree === 'b6') miss = NO; // the colour of a borrowed chord
    else if (t.n === 5) miss = !has(6) ? 1 : e.source === 'seq_down3_up2' ? NO : 4; // there the 5 of the 6/5 is what is practised
    else if (t.n === 3) miss = has(5, 6) ? 1.5 : has(6) ? 3 : NO;
    else if (t.n === 4) miss = has(3, 6) ? 1 : NO;
    else if (t.n === 6) miss = has(3) ? 8 : 2;
    else if (t.n === 2) miss = has(3) || (has(4, 5) && !has(6)) ? NO : 1.5;
    else if (t.n === 7) miss = NO; // a dissonance that the figure names must sound
    t.miss = miss;
    t.named = !e.idiom && t.n === 3 && /^[#b]/.test(t.degree); // an altered third above the bass, which the checker asks for in four voices
    if (e.idiom === 'chromatic' && (t.n === 7 || (t.n === 2 && e.bass === '5' && deg.has(ln)))) t.prepared = false; // passing dominant sevenths of the omnibus; the ninth of a dominant
    t.slides = e.idiom === 'chromatic' && t.n === 7; // it may also sink by a semitone on the same step
    if (e.idiom === 'colour') { t.falls = t.prepared = t.leading = t.rises = false; t.miss = t.n === 3 && !e.held ? NO : 1.6; } // chords as colours: nothing has to resolve, everything should sound
  }
  if (e.plain) for (const t of tones) { t.falls = t.prepared = t.leading = t.rises = false; t.miss = t.n === 3 ? NO : t.n === 5 ? 1 : 0.5; }
  if (e.whole) for (const t of tones) if (!t.optional && t.n !== 1) t.miss = NO;
  // 4/6 of a dominant six-four falls when the bass is held
  if (e.bass === '5' && S.has(6) && S.has(4) && !S.has(3) && !S.has(2) && next?.held) for (const t of tones) if (t.n === 4 || t.n === 6) t.eases = true;
  const bassId = pcKey(bass);
  if (!S.has(1) && (e.plain || !/^#|^7$/.test(e.bass)) && !S.has(2)) {
    tones.push({ degree: e.bass, pc: bass, id: bassId, n: 1, optional: true, miss: 0, doubling: true, falls: false, prepared: false, leading: false, rises: false });
  }
  return { tones, bassId, S };
}

function candidates(step, nUpper, bass, span, top) {
  if (step.pin) { // written out by hand: nothing to choose. pin = [first notes, last notes]
    const notes = (l) => l.map((p) => ({ t: { falls: false, prepared: false, leading: false, rises: false }, p, m: midi(p), d: dia(p) }));
    return [{ set: notes(step.pin[1]), entry: notes(step.pin[0]), cost: 0 }];
  }
  const { tones } = step.info, ranges = [top, RANGES.A, RANGES.T];
  const low = bass, pools = [];
  for (let v = 0; v < nUpper; v++) {
    const list = [];
    for (const t of tones) for (let o = 3; o <= 6; o++) {
      const p = withOctave(t.pc, o), m = midi(p);
      if (m >= ranges[v][0] && m <= ranges[v][1] && m > low) list.push({ t, p, m, d: dia(p) });
    }
    pools.push(list);
  }
  const wanted = step.must ? pools[0].filter((x) => x.t.id === step.must && (!step.exact || x.m === step.exact)) : pools[0];
  const out = [];
  const finish = (set) => {
    if (step.melody) { // the written-out scale must fit between alto and hand span too
      const line = step.melody(set[0].p);
      if (line.some((x) => x < ranges[0][0] || x > ranges[0][1] || (set[1] && (x <= set[1].m || x - set[1].m > 12 || x - set.at(-1).m > span)))) return;
    }
    let cost = 0;
    const count = new Map();
    for (const x of set) count.set(x.t.id, (count.get(x.t.id) ?? 0) + 1);
    for (const t of tones) {
      const c = count.get(t.id) ?? 0;
      if (!c && !t.doubling) {
        if (nUpper === 1) cost += t.leading || t.n === 3 || t.falls || t.n === 6 ? 1 : 0;
        else if (set.length >= 3 && (t.miss > 1.5 || (t.n === 7 && t.optional)) && t.n !== 5) return;
        else if (t.miss === NO) {
          if (step.openGoal && t.n === 3) cost += 12;
          else return;
        } else cost += t.miss + (step.apart && t.named && set.length >= 3 ? 12 : 0);
      }
      if (c > 1 && t.leading) return;
      if (c > 1) cost += t.falls ? 7 : t.degree === '7' || t.degree === '#7' || t.degree === '#6' ? 6 : t.n === 3 ? 0.8 : t.n === 5 ? 0.5 : 0.2;
      if (c > 2) cost += 2;
      if (c && t.doubling) cost += t.n === 1 && step.info.S.has(6) ? 1.2 : 0.4;
    }
    for (let k = 1; k < set.length; k++) if (set[k].m === set[k - 1].m) cost += 4;
    if (set.length > 2 && set[2].m - step.bassLow > 28) return;
    if (step.soft && set[0].t.id !== step.soft) cost += step.softCost;
    if (step.like) for (let k = 0; k < set.length; k++) if (step.like[k] !== undefined && set[k].m !== step.like[k]) cost += k ? 1.5 : 9; // what comes back is recognised by its top voice
    if (step.hint && set[0].t.id !== step.hint) cost += 4;
    if (step.apart) cost += Math.max(0, 63 - set[0].m); // nor does it lie among the chords of the left hand
    if (step.apart && set[1]) cost += 0.3 * Math.max(0, 7 - (set[0].m - set[1].m)) + (set[0].m === set[1].m ? 3 : 0); // a melody stands off from its accompaniment
    if (nUpper === 1 && step.info.S.size > 0 && set[0].t.n === 5 && !step.fixed) cost += 7;
    cost += step.pull * Math.max(0, Math.abs(set[0].m - step.aim) - 2);
    if (/^#?7$/.test(step.bassDegree) && set.filter((x) => x.t.n === 5).length > 1) cost += 4; // in 5/3 on 7 the third is doubled
    out.push({ set, cost });
  };
  for (const s of wanted) {
    if (nUpper === 1) { finish([s]); continue; }
    for (const a of pools[1]) {
      if (a.m > s.m || s.m - a.m > 12 || s.m - a.m > span) continue;
      if (nUpper === 2) { finish([s, a]); continue; }
      for (const t of pools[2]) if (t.m <= a.m && a.m - t.m <= 12 && s.m - t.m <= span) finish([s, a, t]);
    }
  }
  return out;
}

/** Cross relation: a chromatic step that is divided between two voices. */
function crossing(A, B, n, b0, b1) {
  let cost = 0;
  const x = [...A.slice(0, n).map((v) => v.p), b0], y = [...B.slice(0, n).map((v) => v.p), b1];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    if (i === j || x[i].step !== y[j].step || x[i].alter === y[j].alter) continue;
    if (x[j].step === y[j].step || x[i].step === y[i].step) continue; // one of the two voices makes the step itself
    cost += 5;
  }
  return cost;
}

/** Price of moving from one hand position to the next, Infinity if forbidden. */
function transition(p, c, st, limit) {
  const A = p.set, B = c.set, n = Math.min(A.length, B.length), lastA = A.length;
  let cost = 0;
  const bm = st.bass1 - st.bass0;
  if (st.parallel) { // the hand keeps its shape
    const k = B[0].d - A[0].d;
    if (A.length !== B.length || !k || Math.abs(k) > 2 || B.some((y, i) => y.d - A[i].d !== k)) return NO;
    return bm && (st.bassD1 - st.bassD0 - k) % 7 ? NO : 0.5 * n;
  }
  for (let i = 0; i < n; i++) {
    const x = A[i], y = B[i], mv = y.m - x.m, dd = y.d - x.d, ad = Math.abs(dd), am = Math.abs(mv), given = i === 0 && st.sung; // a soprano that is composed already: only its fifths and octaves are looked at
    if (!given && ((ad === 1 && am === 3) || (ad === 2 && (am === 5 || (am === 2 && !(st.sigh && i === 0 && dd < 0)))) || (ad === 4 && am === 8))) return NO;
    if (given) cost += 0; else if (i === 0) {
      if (st.fixed) { if (ad > 4) return NO; if (ad === 3 && am === 6 && !st.fixedLeap) return NO; if (st.dir && Math.sign(dd) !== st.dir) { if (st.dirHard) return NO; cost += 5; } }
      else { if (ad > 4 || (am === 6 && ad === 3)) return NO; }
      cost += ad === 0 ? (st.tied ? 0 : 0.9) : ad === 1 ? 0.5 : ad * 1.1 + (ad > 2 ? 1.5 : 0);
    } else {
      if (st.fresh ? ad > 7 : ad > 4 || (am === 6 && ad >= 3)) return NO; // where a phrase begins the hand may take a new place
      cost += ad * 0.9 + (ad > 2 ? 2 : 0);
    }
    if (ad > 1 && p.prev?.set[i]) { // two leaps in one direction must not span a seventh or ninth
      const before = x.d - p.prev.set[i].d;
      if (Math.abs(before) > 1 && Math.sign(before) === Math.sign(dd) && [6, 8].includes(Math.abs(before) + ad)) cost += 5;
    }
    if (!given && x.t.falls && !(mv === 0 || dd === -1 || (x.t.slides && dd === 0 && mv === -1))) return NO;
    if (x.t.eases && !(dd === -1 || mv === 0)) cost += 6;
    if (!given && y.t.prepared && mv !== 0) return NO;
    if (!given && x.t.rises && !(mv === 0 || (dd === 1 && mv === 1) || (dd === 0 && mv === -1))) {
      if (i === 0) { if (!st.fixedLeap) return NO; } else cost += dd === -2 ? 3.5 : 8;
    }
    // against the bass
    const q = perfect(y.m - st.bass1, y.d - st.bassD1);
    if (q && mv && bm) {
      const was = perfect(x.m - st.bass0, x.d - st.bassD0);
      if (was === q) return NO;
      if (q === 5 && dimFifth(x.m - st.bass0, x.d - st.bassD0)) return NO;
      if (i === 0 && !given && Math.sign(mv) === Math.sign(bm)) { if (ad > 2 && !st.fixed) return NO; if (ad > 1) cost += 7; }
    }
    // a running bass: no parallels from main note to main note either
    if (q && mv && st.main0 && st.main0.m !== st.bass1 && perfect(x.m - st.main0.m, x.d - st.main0.d) === q) return NO;
    for (let j = i + 1; j < n; j++) {
      const mj = B[j].m - A[j].m;
      if (!mv || !mj) continue;
      const r = perfect(y.m - B[j].m, y.d - B[j].d);
      if (r && r === perfect(x.m - A[j].m, x.d - A[j].d)) return NO;
    }
    if (i + 1 < n && B[i + 1].m > x.m) cost += 4;
    if (i + 1 < n && y.m < A[i + 1].m) cost += 4;
    if (cost >= limit) return NO;
  }
  if (st.chromatic) cost += crossing(A, B, n, st.bassP0, st.bassP1);
  // a dissonance of a voice that falls silent would hang
  for (let i = n; i < lastA; i++) if (A[i].t.falls) return NO;
  for (let i = n; i < B.length; i++) if (B[i].t.prepared) return NO;
  return cost;
}

/** Do two neighbouring chords hold the same step with different accidentals? */
const clashes = (a, b) => { const l = (s) => [s.bass, ...s.info.tones.map((t) => t.pc)]; return l(a).some((p) => l(b).some((q) => p.step === q.step && p.alter !== q.alter)); };

/** Hand positions for all events. steps: one per event, two where the top voice is split.
 *  @returns {null | {steps: object[], cost: number}} step = {event, part, set: Pitch[], tones, falls: boolean[], prepared: boolean[]} */
export function voiceEvents(events, { pitches: bass, ends }, settings, rng, bind = true, like = null, aim = null) {
  // the top voice aims at an arch: up to one high point in the second half, then back
  const total = events.at(-1).tick + events.at(-1).ticks, peak = 0.55 + 0.25 * rng.next(), height = 75 + rng.int(4), low = 69;
  const aimAt = aim ?? ((tick) => { const t = tick / total; return low + (height - low) * (t < peak ? t / peak : 1 - 0.8 * ((t - peak) / (1 - peak))); });
  const voices = settings.texture.voices - 1, span = HAND_SPANS[settings.texture.handSpan];
  const steps = [];
  events.forEach((e, i) => {
    const n = Math.min(voices, e.voicesMax - 1), info = analyse(e, events[i + 1]), pc = (d) => pcKey(degreePc(e.key, d));
    const base = { event: i, info, n, like: like?.[i] ?? null, exact: e.topExact ?? null, pin: e.pin ?? null, bass: bass[i], bassEnd: ends[i], bassTop: Math.max(midi(bass[i]), midi(ends[i])), bassLow: Math.min(midi(bass[i]), midi(ends[i])),
      aim: aimAt(e.tick), pull: aim ? compass(settings).pull : 0.16, apart: Boolean(aim), bassDegree: e.bass, openGoal: (e.source === 'sch_cudworth' && i === events.length - 1), fixed: e.topFixed, dir: e.guideDir, dirHard: e.guideHard,
      melody: e.melody ? (p) => e.melody.map(([d]) => midi(fromDia(degreePc(e.key, d), dia(p) + parseDegree(d).degree - parseDegree(e.top).degree))) : null };
    // in two parts the top voice has to bring the leading note of a new key
    const ln = e.key.mode === 'major' ? '7' : '#7', needsLn = voices === 1 && e.source.startsWith('mod_') && e.bass !== ln && info.tones.some((t) => t.degree === ln && t.leading);
    const softCost = voices === 1 ? 6 : e.line ? 5 : 0;
    const ids = new Set(info.tones.map((t) => t.id));
    const ok = (id) => (ids.has(id) ? id : null);
    const own = { must: e.topMust ? (ids.has(e.topMust) ? e.topMust : null) : e.topFixed ? pc(e.top) : bind && e.strict ? ok(pc(e.top)) : needsLn ? pc(ln) : null,
      soft: !e.topFixed && softCost ? ok(pc(e.top)) : null, softCost, hint: e.topMust ? null : e.wish ? ok(e.wish) : e.hint ? ok(pc(e.hint)) : null };
    if (e.topMust && !ids.has(e.topMust)) { // the tone kept from the previous block is added as a doubled chord tone
      const d = e.key.mode && ['1', '3', '5'].find((x) => pc(x) === e.topMust);
      if (d) { info.tones.push({ degree: d, pc: degreePc(e.key, d), id: e.topMust, n: 0, optional: true, miss: 0, doubling: true, falls: false, prepared: false, leading: false, rises: false }); own.must = e.topMust; }
    }
    if (e.topFirst) {
      const d = ['1', '3', '5', '7', '2'].find((x) => pc(x) === e.topFirst);
      if (d && !ids.has(e.topFirst)) info.tones.push({ degree: d, pc: degreePc(e.key, d), id: e.topFirst, n: 0, optional: true, miss: 0, doubling: true, falls: false, prepared: false, leading: false, rises: false });
      steps.push({ ...base, ...own, must: e.topFirst, part: 1 }, { ...base, ...own, dir: 0, part: 2, leapOk: true });
    } else steps.push({ ...base, ...own, part: 0 });
  });
  const jitter = () => rng.next() * 0.35;
  let layer = null;
  for (let k = 0; k < steps.length; k++) {
    const s = steps[k], cands = candidates(s, s.n, s.bassTop, span, rangesFor(settings.language).S);
    for (const c of cands) c.cost += jitter();
    if (!layer) {
      layer = cands.filter((c) => c.cost < NO).map((c) => ({ set: c.set, total: c.cost, prev: null }));
      if (!layer.length) return null;
      continue;
    }
    const b = steps[k - 1], e = events[s.event];
    const st = { bass0: midi(b.bassEnd), bass1: midi(s.bass), bassD0: dia(b.bassEnd), bassD1: dia(s.bass), fixed: s.fixed && !(e.first && !e.topFixed), dir: s.fixed ? s.dir : 0, dirHard: s.dirHard,
      fixedLeap: s.fixed && b.fixed && !e.first, tied: e.held, bassP0: b.bassEnd, bassP1: s.bass, chromatic: clashes(b, s), sigh: s.fixed && e.idiom === 'chromatic', /* flat 2 to the leading note: a diminished third in the top */ sung: s.exact != null && b.exact != null, fresh: Boolean(e.fresh), main0: e.running ? { m: midi(b.bass), d: dia(b.bass) } : null, parallel: Boolean(e.parallel) && s.part !== 2 };
    layer.sort((x, y) => x.total - y.total);
    const next = [];
    for (const c of cands) {
      let best = NO, from = null;
      for (const p of layer) {
        if (p.total >= best) break;
        const t = p.total + (s.pin && b.pin ? 0 : transition(p, c.entry ? { set: c.entry } : c, st, best - p.total));
        if (t < best) { best = t; from = p; }
      }
      if (from) next.push({ set: c.set, total: best + c.cost, prev: from });
    }
    if (!next.length) return { failAt: s.event };
    layer = next;
  }
  let n = layer.reduce((a, b) => (b.total < a.total ? b : a));
  const cost = n.total, sets = [];
  while (n) { sets.unshift(n.set); n = n.prev; }
  return { cost, steps: steps.map((s, k) => ({ event: s.event, part: s.part, set: sets[k].map((x) => x.p), falls: sets[k].map((x) => x.t.falls), prepared: sets[k].map((x) => x.t.prepared) })) };
}
