// Diminution of bass and top voice (SPEC 8.3): plain slots are replaced by 2, 3 or 4 notes that lead to the next one.
import { STYLES, METRES, RANGES, HAND_SPANS } from '../shared/constants.js';
import { degreePc, midi, dia, pcKey, pcDegree, parseDegree, fromDia } from '../shared/pitch.js';
import { isKeyCadence } from '../shared/catalogue.js';
import { TICKS } from './expand.js';

// Offsets in scale steps. c = every note must belong to the chord, t = only over 5/3. Every leapt note is tested against
// the chord in any case (see `leaps`), so a figure may appear here that only some chords allow.
const f = (o, need = '') => ({ o: o.split(' ').map(Number), need });
const TABLE = {
  2: { 0: [f('0 -1'), f('0 2', 'c')], 1: [f('0 -1'), f('0 2', 'c')], '-1': [f('0 1'), f('0 -2', 'c')], 2: [f('0 1')], '-2': [f('0 -1')],
    3: [f('0 2', 'c')], '-3': [f('0 -2', 'c')], 4: [f('0 2', 'c')], '-4': [f('0 -2', 'c')], 7: [f('0 4', 'c')], '-7': [f('0 -3', 'c')] },
  4: { 0: [f('0 1 0 -1'), f('0 2 4 2', 't')], 1: [f('0 -2 -1 0'), f('0 2 4 2', 't')], '-1': [f('0 2 1 0'), f('0 1 0 1')], 2: [f('0 1 0 1')], '-2': [f('0 -1 0 -1')],
    3: [f('0 1 0 2'), f('0 1 0 1')], '-3': [f('0 -1 0 -2'), f('0 -1 0 -1')], 4: [f('0 1 2 3')], '-4': [f('0 -1 -2 -3')], 7: [f('0 2 4 2', 't')], '-7': [f('0 2 4 2', 't')] },
  3: { 0: [f('0 2 1'), f('0 1 0')], 1: [f('0 -1 0')], '-1': [f('0 1 0')], 2: [f('0 1 0'), f('0 -1 0')], '-2': [f('0 -1 0'), f('0 1 0')], 3: [f('0 1 2')], '-3': [f('0 -1 -2')],
    4: [f('0 2 3'), f('0 -1 0')], '-4': [f('0 2 0'), f('0 -1 0')], 7: [f('0 2 4', 't')], '-7': [f('0 2 4', 't')] },
};
/** A leapt note must belong to the chord, unless it falls back by step at once (0 2 1 0). `sounds` tells for each note of the figure. */
export const leaps = (steps, sounds, toNext) => steps.every((o, j) => {
  if (!j || sounds[j] || Math.abs(o - steps[j - 1]) < 2) return true;
  const after = (steps[j + 1] ?? toNext) - o;
  return Math.abs(o - steps[j - 1]) === 2 && Math.abs(after) === 1 && Math.sign(after) !== Math.sign(o - steps[j - 1]);
});
const LOW = 41; // no sixteenths below F2
const CAP = [null, 'none', 'light', 'light', 'full', 'full'];

export function diminutionLevels(s) {
  const cap = CAP[s.difficulty], style = STYLES[s.style];
  const own = (s.style === 'toccata' && s.difficulty > 1) || (s.style === 'siciliana' && s.difficulty === 1); // what defines a style is not taken away
  const capped = (x) => (own ? x : x === 'none' || cap === 'none' ? 'none' : cap === 'light' ? 'light' : x);
  let bass = s.bassDiminution === 'style' ? capped(style.bassDiminution) : s.bassDiminution;
  const forced = s.blocks.some((b) => b.id === 'dim_bass');
  if (forced && bass === 'none') bass = 'light';
  return { bass, top: s.upperDiminution === 'style' ? capped(style.upperDiminution) : s.upperDiminution, forced };
}

/** Scale note `off` steps from p inside harmony e; `rising` decides 6 and 7 in minor. */
function scaleNote(e, sounding, p, off, rising) {
  const here = parseDegree(pcDegree(e.key, p) ?? '1').degree;
  const d = (((here - 1 + off) % 7) + 7) % 7 + 1;
  let tok = String(d);
  if (e.key.mode === 'minor' && (d === 6 || d === 7) && rising) tok = `#${d}`;
  const used = sounding.filter((t) => t && parseDegree(t).degree === d);
  if (used.length) tok = used[0];
  return fromDia(degreePc(e.key, tok), dia(p) + off);
}
const legalStep = (a, b) => {
  const d = Math.abs(dia(b) - dia(a)), m = Math.abs(midi(b) - midi(a));
  return !(d === 1 && m > 2) && !(d === 3 && m === 6) && d !== 5 && d !== 6 && !(d === 0 && m) && d <= 7 && m <= 12;
};

const MASKS = {
  4: { light: [[1, 3], [3], [0, 2], [2, 3]], full: [[0, 1, 2], [0, 1, 3], [0, 1, 2, 3]], florid: [[0, 2], [1, 3], [0, 1], [1, 2]] },
  3: { light: [[1], [2], [0, 2]], full: [[0, 1, 2], [0, 1], [1, 2]], florid: [[0, 1], [1, 2], [0, 2]] },
};

/** @returns {Map<string, {ticks:number[], pitches:object[], roles:string[]}>} key "B|event|slot" or "S|event|slot" */
export function planDiminutions({ events, blocks, bass, ends, steps, settings, rng }) {
  const spb = METRES[settings.metre].frame === 'd' ? 4 : 3, compound = METRES[settings.metre].slot[1] === 2;
  const level = diminutionLevels(settings), span = HAND_SPANS[settings.texture.handSpan];
  const siciliana = compound && settings.style === 'siciliana';
  const out = new Map(), first = events.map((_, i) => steps.find((s) => s.event === i));
  // one kind of figure for a whole key area
  let motive = null;
  const forBlock = blocks.map((b) => ({
    ...(motive = motive && !b.id.startsWith('mod_') ? motive : { choice: rng.int(4), bass: rng.pick(MASKS[spb][level.bass] ?? [[]]), top: rng.pick(MASKS[spb][level.top] ?? [[]]), busy: rng.next() < 0.5 }),
    skip: b.solo, rich: b.variation !== undefined ? [null, 'light', 'light', 'florid'][Math.min(3, b.variation)] : b.copyOf !== undefined && settings.form?.returns === 'varied' ? 'florid' : undefined,
    bassOn: rng.next() < (level.bass === 'full' ? 0.95 : 0.75) + (settings.difficulty === 5 ? 0.15 : 0), topOn: siciliana || rng.next() < 0.85,
  }));
  for (const p of forBlock) if (p.rich !== undefined) { p.topOn = Boolean(p.rich); if (p.rich) p.top = rng.pick(MASKS[spb][p.rich === 'florid' ? 'full' : 'light']); }
  const topOf = settings.language === 'romantic' ? () => 'none' : (block) => { // there the line sings instead: top-line.js
    const r = forBlock[block].rich; return r === undefined ? level.top : r ?? 'none'; };
  if (level.forced) { // at least half of the drilled blocks, chosen evenly
    blocks.filter((b) => b.drilled).forEach((b) => { forBlock[b.index].bassOn = true; });
  }
  const make = (voice, i, k, slotInBar, wide) => {
    const e = events[i], next = events[i + 1], st = first[i], plan = forBlock[e.block];
    if (!next || plan.skip || st.part || e.melody || e.plain || e.idiom === 'colour' || next.parallel) return null;
    if (voice === 'B' && e.recall) return null; // the subject is heard as it was
    const isBass = voice === 'B', line = (x) => (isBass ? bass[x] : first[x].set[0]);
    const p = line(i), last = k === e.slots - 1, to = last ? line(i + 1) : p;
    const degrees = [e.bass, ...st.set.map((q) => pcDegree(e.key, q))];
    const ids = new Set([pcKey(bass[i]), ...st.set.map(pcKey)]);
    const nums = new Set(st.set.map((q) => ((dia(q) - dia(bass[i])) % 7 + 7) % 7 + 1));
    if (isBass) {
      if (ends[i] !== bass[i] || e.held || (next.held && last) || (nums.has(2) && !nums.has(3)) || /^ped_|ponte|quiescenza/.test(e.source)) return null;
    } else {
      if (st.falls[0] || (last && (first[i + 1].prepared[0] || (next.held && dia(to) === dia(p))))) return null;
      if (first[i + 1].part || next.melody && !last) return null;
    }
    const mode = isBass ? level.bass : topOf(e.block);
    const kinds = compound ? [3] : mode === 'light' ? [2] : mode === 'full' || (plan.busy ? k + slotInBar : slotInBar) % 2 ? [4, 2] : [2, 4];
    if (dia(to) === dia(p) && midi(to) !== midi(p)) return null; // a chromatic step stays bare
    // a raised or leading note may only leave to come back; the last note before a cadence's 1 is 2 or 7
    const own = isBass ? e.bass : pcDegree(e.key, p), raised = /^#[1-57]$/.test(own ?? '') || (own === '7' && e.key.mode === 'major');
    const closes = (source, key) => (/^cad_|cudworth|prinner/.test(source) || isKeyCadence(source)) && pcDegree(key, to) === '1';
    const goal = last && ((next.lastOfBlock && closes(next.source, next.key)) || (next.joinedKey && closes(next.joinedSource, next.joinedKey)));
    const semitone = isBass && last && Math.abs(midi(to) - midi(p)) === 1 && (e.bass[0] === '#' || next.bass[0] === '#');
    const steps5 = dia(to) - dia(p), triad = isBass && nums.has(3) && nums.has(5) && !nums.has(6) && !nums.has(7);
    const others = st.set.map(midi);
    const good = [];
    for (const n of wide ? [...kinds, 2, 4].filter((x) => !compound || x === 3) : kinds) {
      const list = TABLE[n][steps5] ?? [];
      for (let q = 0; q < list.length; q++) {
        const cand = list[(q + plan.choice) % list.length];
        if (cand.need === 't' && !triad) continue;
        const end = cand.o.at(-1);
        if ((raised || semitone) && end !== 0) continue;
        if (goal && !isBass && Math.abs(steps5 - end) !== 1) continue;
        const ps = cand.o.map((off, j) => (off === 0 ? p : scaleNote(e, degrees, p, off, (cand.o[j + 1] ?? steps5) > off)));
        if (cand.need && !ps.every((x) => ids.has(pcKey(x)))) continue;
        const chain = [...ps, to];
        if (!leaps(cand.o, ps.map((x) => ids.has(pcKey(x))), steps5)) continue;
        if (isBass && (n === 4 || siciliana) && ps.some((x) => midi(x) < LOW)) continue;
        if (!chain.every((x, j) => !j || legalStep(chain[j - 1], x))) continue;
        const [lo, hi] = isBass ? RANGES.B : RANGES.S;
        if (ps.some((x) => midi(x) < lo || midi(x) > hi)) continue;
        if (isBass ? ps.some((x) => midi(x) >= Math.min(...others) || (others.length === 3 && others[2] - midi(x) > 28)) : others.length > 1 && ps.some((x) => midi(x) <= others[1] || midi(x) - others[1] > 12 || midi(x) - others.at(-1) > span)) continue;
        const ticks = n === 3 && siciliana ? [6, 2, 4] : Array(n).fill(TICKS / n);
        good.push({ ticks, pitches: ps, roles: ps.map((x, j) => (ids.has(pcKey(x)) ? 'chord'
          : Math.sign(dia(x) - dia(chain[j - 1])) === Math.sign(dia(chain[j + 1]) - dia(x)) ? 'passing' : 'neighbour')) });
      }
      if (good.length) return good[0];
    }
    return null;
  };
  let slot = 0;
  events.forEach((e, i) => {
    const plan = forBlock[e.block];
    for (let k = 0; k < e.slots; k++, slot++) {
      const at = (e.tick / TICKS + k) % spb;
      if (siciliana && level.top !== 'none' && at % 2 === 0) { // the dotted figure belongs on the first beat
        const s = make('S', i, k, at);
        if (s) { out.set(`S|${i}|${k}`, s); continue; }
        const b = level.bass !== 'none' && make('B', i, k, at);
        if (b) { out.set(`B|${i}|${k}`, b); continue; }
      }
      const bassHere = level.bass !== 'none' && plan.bassOn && plan.bass.includes(at) && !(level.bass === 'light' && e.slots > 1 && k < e.slots - 1);
      const d = bassHere ? make('B', i, k, at) : null;
      if (d) { out.set(`B|${i}|${k}`, d); continue; }
      const topHere = topOf(e.block) !== 'none' && plan.topOn && plan.top.includes(at) && !(topOf(e.block) === 'light' && e.slots > 1 && k < e.slots - 1);
      const t = topHere ? make('S', i, k, at) : null;
      if (t) out.set(`S|${i}|${k}`, t);
    }
  });
  // in moving styles no bar but the last and a half close stands still
  if (['galant', 'siciliana', 'toccata'].includes(settings.style) && (level.top !== 'none' || level.bass !== 'none')) {
    const bar = spb * TICKS, bars = events.at(-1).tick / bar, inBar = (tick, b) => tick >= b * bar && tick < (b + 1) * bar;
    for (let b = 0; b < bars; b++) {
      if (events.filter((e) => inBar(e.tick, b)).length > 1 || [...out.keys()].some((x) => { const [, i, k] = x.split('|').map(Number); return inBar(events[i].tick + k * TICKS, b); })) continue;
      const i = events.findLastIndex((e) => e.tick <= b * bar), e = events[i];
      if (!e || (e.lastOfBlock && e.bass === '5')) continue;
      const from = b * spb - e.tick / TICKS;
      search: for (const at of spb === 4 ? [2, 3, 1, 0] : [2, 1, 0]) for (const v of level.top === 'none' ? ['B'] : level.bass === 'none' ? ['S'] : ['S', 'B']) {
        const k = from + at, d = k >= 0 && k < e.slots && make(v, i, k, at, true);
        if (d) { out.set(`${v}|${i}|${k}`, d); break search; }
      }
    }
  }
  // a drilled block without any divided bass gets one wherever possible
  const fill = (index) => {
    events.forEach((e, i) => {
      if (e.block !== index) return;
      const k = e.slots - 1, d = make('B', i, k, (e.tick / TICKS + k) % spb, true);
      if (d) { out.delete(`S|${i}|${k}`); out.set(`B|${i}|${k}`, d); }
    });
  };
  if (level.forced) for (const b of blocks.filter((x) => x.drilled)) {
    if (![...out.keys()].some((x) => x[0] === 'B' && events[+x.split('|')[1]].block === b.index)) fill(b.index);
  }
  return out;
}
