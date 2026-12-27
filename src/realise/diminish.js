// Diminution of the top voice, SPEC 8.3. Every ornament is tried and kept only if the texture stays clean.
import { METRES, STYLES, HAND_SPANS, RANGES } from '../shared/constants.js';
import { add, cmp, mul, div, toNumber, frac } from '../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, pcKey, samePitch, STEPS } from '../shared/pitch.js';
import { BLOCK_BY_ID, isKeyCadence } from '../shared/catalogue.js';
import { rng as makeRng } from '../shared/random.js';
import { writeVoice } from './rhythm.js';

const PLAIN = new Set(['sch_cudworth', 'imitation']);
// key: interval to the next note in scale steps; c = needs chord tones, t = only on 5/3 chords
const TWO = { 0: [['0 -1'], ['0 2', 'c']], 1: [['0 -1'], ['0 2', 'c']], '-1': [['0 1'], ['0 -2', 'c']], 2: [['0 1']], '-2': [['0 -1']], 3: [['0 2', 'c'], ['0 1']], '-3': [['0 -2', 'c'], ['0 -1']],
  4: [['0 2', 'c']], '-4': [['0 -2', 'c']], 7: [['0 4', 'c']], '-7': [['0 -4', 'c']] };
const FOUR = { 0: [['0 1 0 -1']], 1: [['0 -2 -1 0']], '-1': [['0 2 1 0'], ['0 1 0 1']], 2: [['0 1 0 1']], '-2': [['0 -1 0 -1']], 3: [['0 1 0 2'], ['0 1 0 1']], '-3': [['0 -1 0 -2'], ['0 -1 0 -1']],
  4: [['0 1 2 3']], '-4': [['0 -1 -2 -3']], 7: [['0 2 4 2', 't']], '-7': [['0 2 4 2', 't']] };
const THREE = { 0: [['0 2 1'], ['0 1 0']], 1: [['0 -1 0']], '-1': [['0 1 0']], 2: [['0 1 0'], ['0 -1 0']], '-2': [['0 -1 0'], ['0 1 0']], 3: [['0 1 2']], '-3': [['0 -1 -2']], 4: [['0 2 3'], ['0 -1 0']], '-4': [['0 2 0'], ['0 -1 0']],
  7: [['0 2 4', 't']], '-7': [['0 2 4', 't']] };

/** Diatonic note `steps` away from p inside the harmony h; the harmony's own accidentals win. */
export function scaleNote(p, steps, h, rising) {
  if (!steps) return p;
  const d = dia(p) + steps, step = STEPS[((d % 7) + 7) % 7], octave = Math.floor(d / 7);
  for (const tok of [...h.tones, h.bass]) { const pc = degreePc(h.key, tok); if (pc.step === step) return { ...pc, octave }; }
  let degree = ((STEPS.indexOf(step) - STEPS.indexOf(h.key.tonic.step) + 7) % 7) + 1;
  if (h.key.mode === 'minor') {
    const lowerNeighbour = degree === 7 && steps === -1 && pcDegree(h.key, p) === '1';
    if (lowerNeighbour || (rising && (degree === 6 || degree === 7))) degree = `#${degree}`;
  }
  return { ...degreePc(h.key, String(degree)), octave };
}
/** A leapt note must belong to the chord, unless it falls back by step at once (0 2 1 0). */
const leaps = (steps, sounds, toNext) => steps.every((o, j) => {
  if (!j || sounds[j] || Math.abs(o - steps[j - 1]) < 2) return true;
  const after = (steps[j + 1] ?? toNext) - o;
  return Math.abs(o - steps[j - 1]) === 2 && Math.abs(after) === 1 && Math.sign(after) !== Math.sign(o - steps[j - 1]);
});
const at = (list, t) => list.find((n) => cmp(n.start, t) <= 0 && cmp(add(n.start, n.dur), t) > 0)?.pitch ?? null;
const perfect = (a, b) => { const s = (((midi(a) - midi(b)) % 12) + 12) % 12, d = (((dia(a) - dia(b)) % 7) + 7) % 7; return d === 0 && s === 0 ? 1 : d === 4 && s === 7 ? 5 : d === 4 && s === 6 ? 6 : 0; };
function badStep(a, b) {
  const n = Math.abs(dia(b) - dia(a)), s = Math.abs(midi(b) - midi(a));
  return (n === 1 && s === 3) || (n === 3 && s === 6) || (n === 4 && s === 8) || n === 6 || n > 7 || (n === 0 && s > 0) || (n === 2 && s === 2);
}

const inKey = (key, p) => /^[1-7]$|^#[67]$/.test(pcDegree(key, p) ?? '') && (key.mode === 'minor' || !/#/.test(pcDegree(key, p)));

/** The amount wanted by settings, style and difficulty (SPEC 8.4). */
export function topKind(settings) {
  if (settings.upperDiminution !== 'style') return settings.upperDiminution;
  const k = STYLES[settings.style].upperDiminution;
  return settings.difficulty <= 1 ? 'none' : settings.difficulty <= 3 && k === 'florid' ? 'light' : k;
}

/** @param {object} exercise with a plain top voice @param {{kind?: string, rng?: object}} [options] @returns {object} */
export function diminishTop(exercise, options = {}) {
  const { settings, metre, harmonies, blocks, notes } = exercise;
  const kind = options.kind ?? topKind(settings);
  if (kind === 'none' || !notes.S?.length) return exercise;
  const r = options.rng ?? makeRng(settings.seed, 'top-diminution', exercise.attempt);
  const M = METRES[metre], compound = M.slot[1] === 2, dotted = settings.style === 'siciliana' && compound;
  const rate = (kind === 'florid' ? 0.5 : 0.4) + (settings.difficulty === 5 ? 0.15 : 0);
  const lower = Object.keys(notes).filter((v) => v !== 'S').map((v) => notes[v]);
  const uppers = Object.keys(notes).filter((v) => v !== 'S' && v !== 'B').map((v) => notes[v]);
  const plainAt = (h) => notes.S.find((n) => cmp(n.start, h.start) <= 0 && cmp(add(n.start, n.dur), h.start) > 0);
  const perBlock = new Map();
  const goals = new Set(blocks.filter((b) => /^cad_|cudworth|prinner/.test(b.id) || isKeyCadence(b.id)).map((b) => harmonies.findLast((h) => cmp(h.start, b.end) < 0)?.id)); // reached from 2 or 7
  const segments = notes.S.filter((n) => cmp(n.start, harmonies[0].start) < 0).map((n) => ({ ...n, join: n.tieStop }));

  harmonies.forEach((h, i) => {
    const end = add(h.start, h.dur), next = harmonies[i + 1], block = blocks[h.block];
    const original = notes.S.filter((n) => cmp(n.start, end) < 0 && cmp(add(n.start, n.dur), h.start) > 0);
    const plain = plainAt(h), after = next && plainAt(next);
    const simple = original.length && original.every((n) => n.pitch && samePitch(n.pitch, plain.pitch));
    const holds = blocks.some((b) => (PLAIN.has(b.id) || BLOCK_BY_ID[b.id]?.idiom === 'colour') && cmp(b.start, h.start) <= 0 && cmp(b.end, h.start) > 0);
    const pcs = new Set([...h.tones, h.bass]);
    const lead = h.key.mode === 'major' ? '7' : '#7';
    const own = plain?.pitch && pcDegree(h.key, plain.pitch);
    const over = plain?.pitch && ((dia(plain.pitch) - dia(at(notes.B, h.start))) % 7 + 7) % 7 + 1;
    const active = !own || own[0] === '#' || own[0] === 'b' || own === lead || over === 7 || over === 2 || (over === 4) || (over === 5 && h.figures.some((f) => f.number === 6));
    const closed = !after?.pitch || !simple || holds || active || plain.role === 'suspension' || after.role === 'suspension' || i === 0;
    if (closed) { // copied as it is, cut to the harmony
      for (const n of original) {
        const s = cmp(n.start, h.start) < 0 ? h.start : n.start, e = cmp(add(n.start, n.dur), end) > 0 ? end : add(n.start, n.dur);
        segments.push({ start: s, dur: frac(e[0] * s[1] - s[0] * e[1], e[1] * s[1]), pitch: n.pitch, harmony: h.id, role: n.role, join: cmp(n.start, h.start) < 0 || n.tieStop });
      }
      return;
    }
    const slots = Math.round(toNumber(div(h.dur, M.slot)));
    const prevKey = harmonies[i - 1]?.key, oldKey = prevKey && (prevKey.mode !== h.key.mode || pcKey(prevKey.tonic) !== pcKey(h.key.tonic)) ? prevKey : null;
    const sequence = /^(seq_|sus_chain)/.test(block?.id ?? '');
    if (!perBlock.has(h.block)) perBlock.set(h.block, { on: r.next() < rate, four: r.next() < 0.5 });
    for (let k = 0; k < slots; k++) {
      const start = add(h.start, mul(M.slot, frac(k))), stop = add(start, M.slot);
      const target = k < slots - 1 ? plain.pitch : after.pitch, toNext = dia(target) - dia(plain.pitch);
      const wanted = sequence ? perBlock.get(h.block).on : r.next() < rate;
      const busyBass = notes.B.some((n) => cmp(n.start, start) > 0 && cmp(n.start, stop) < 0);
      const four = kind === 'florid' && (sequence ? perBlock.get(h.block).four : r.next() < 0.5);
      const pick = r.next();
      let chosen = null;
      if (wanted && !busyBass) {
        const table = compound ? THREE : four ? FOUR : TWO;
        const list = table[String(toNext)] ?? [];
        const order = pick < 0.5 ? list : [...list].reverse();
        for (const [text, need] of order) {
          if (need === 't' && h.figures.length) continue;
          const steps = text.split(' ').map(Number);
          const line = steps.map((s, x) => scaleNote(plain.pitch, s, h, (steps[x + 1] ?? toNext) > s));
          if (oldKey && !line.every((p) => inKey(oldKey, p) && inKey(h.key, p))) continue; // pivot chord: only notes of both keys
          const tone = line.map((p) => pcs.has(pcDegree(h.key, p)));
          if (need && !tone.every(Boolean)) continue;
          if (!leaps(steps, tone, toNext) || (k === slots - 1 && goals.has(next?.id) && Math.abs(toNext - steps.at(-1)) !== 1)) continue;
          const lens = steps.length === 2 ? [[1, 2], [1, 2]] : steps.length === 4 ? [[1, 4], [1, 4], [1, 4], [1, 4]] : dotted ? [[3, 4], [1, 4], [1, 2]] : [[1, 2], [1, 2], [1, 2]];
          if (clean(line, lens, start, stop, target)) { chosen = { line, lens, steps }; break; }
        }
      }
      if (!chosen) segments.push({ start, dur: M.slot, pitch: plain.pitch, harmony: h.id, role: plain.role, join: k > 0 ? 'hold' : plain.tieStop && cmp(plain.start, h.start) === 0 || cmp(plain.start, h.start) < 0 });
      else {
        let t = start;
        chosen.line.forEach((p, x) => {
          const tone = pcs.has(pcDegree(h.key, p));
          const before = chosen.steps[x - 1] ?? 0, now = chosen.steps[x], later = chosen.steps[x + 1] ?? toNext;
          segments.push({ start: t, dur: chosen.lens[x], pitch: p, harmony: h.id, role: x === 0 || tone ? 'chord' : before === later ? 'neighbour' : 'passing', join: false });
          t = add(t, chosen.lens[x]);
        });
      }
    }
  });

  function clean(line, lens, start, stop, target) {
    const all = [...line, target];
    let t = start;
    for (let x = 0; x < line.length; x++) {
      const p = line[x], m = midi(p);
      if (m < RANGES.S[0] || m > RANGES.S[1] || (samePitch(p, all[x + 1]) && x < line.length - 1) || badStep(p, all[x + 1])) return false;
      for (const v of uppers) { const q = at(v, t); if (q && (midi(q) > m || m - midi(q) > HAND_SPANS[settings.texture.handSpan] || (v === uppers[0] && m - midi(q) > 12))) return false; }
      t = add(t, lens[x]);
    }
    // arrival at the next note against every other voice
    const last = line[line.length - 1], beforeStop = start;
    for (const v of lower) {
      const a = v.filter((n) => cmp(n.start, stop) < 0 && cmp(n.start, beforeStop) >= 0).pop()?.pitch ?? at(v, start), b = at(v, stop);
      if (!a || !b || samePitch(a, b) || samePitch(last, target)) continue;
      const p = perfect(last, a), q = perfect(target, b);
      if ((q === 1 || q === 5) && (p === q || (p === 6 && q === 5 && v === notes.B))) return false;
      if (v === notes.B && (q === 1 || q === 5) && Math.sign(midi(target) - midi(last)) === Math.sign(midi(b) - midi(a)) && Math.abs(dia(target) - dia(last)) > 1) return false;
    }
    return true;
  }
  // slots that stay plain are one long note again
  const joined = [];
  for (const s of segments) {
    const l = joined[joined.length - 1];
    if (s.join === 'hold' && l && l.pitch && samePitch(l.pitch, s.pitch) && l.whole) l.dur = add(l.dur, s.dur);
    else joined.push({ ...s, join: s.join === 'hold' ? false : Boolean(s.join), whole: s.join === 'hold' || cmp(s.dur, M.slot) >= 0 });
  }
  return { ...exercise, notes: { ...notes, S: writeVoice('S', joined, metre) } };
}
