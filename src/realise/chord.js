// What one event demands of its upper voices: numbers over the bass, dissonances, leading notes, and all possible voicings.
import { degreePc, parseDegree, dia, midi, STEPS } from '../shared/pitch.js';
import { RANGES, HAND_SPANS, rangesFor } from '../shared/constants.js';

const num = (bass, pc) => ((STEPS.indexOf(pc.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1;
const pcs = (p) => midi({ ...p, octave: 4 });
export const leadingToken = (key) => (key.mode === 'major' ? '7' : '#7');

/** Musical reading of an event. `next` is the following event or undefined. */
export function analyse(event, bass, next) {
  const key = event.key;
  const tones = event.tones.map((t) => (typeof t === 'string' ? { degree: t } : t)).map((t) => {
    const pc = degreePc(key, t.degree);
    return { ...t, pc, num: num(bass, pc), semi: (((pcs(pc) - midi(bass)) % 12) + 12) % 12 };
  });
  const N = new Set(tones.map((t) => t.num));
  const D = new Set([...tones.map((t) => t.degree), event.bass]);
  const lead = leadingToken(key);
  const dominant = D.has(lead) && !D.has('3') && (D.has('2') || D.has('4') || D.has('5'));
  const third = tones.find((t) => t.num === 3);
  const pcSet = new Set(tones.map((t) => t.pc.step + t.pc.alter));
  const nextDegrees = next && new Set([...next.tones.map((t) => t.degree ?? t), next.bass].map((d) => { const pc = degreePc(next.key, d); return pc.step + pc.alter; }));
  const augmented = tones.some((t) => t.num === 6 && t.semi === 10);
  for (const t of tones) {
    t.down = 0; t.prep = 0; t.up = 0; t.tend = false; // 2 = required, 1 = preferred
    if (event.idiom === 'colour' || event.plain) continue; // chords as colours, SPEC-LANGUAGES.md
    if (t.num === 7 && !(N.has(4) && N.has(2)) && !(t.degree === lead && event.bass === '1')) { t.down = 2; t.prep = third && third.semi === 4 && t.semi === 10 ? 0 : 2; }
    if (t.num === 4 && N.has(5) && !N.has(6) && !(N.has(2) && !N.has(3))) { t.down = 2; t.prep = 2; }
    if (t.num === 4 && N.has(6) && !N.has(2) && !N.has(3)) t.down = 1;
    if (t.num === 2 && N.has(3)) { t.down = 2; t.prep = 2; }
    if (t.num === 5 && N.has(6) && !augmented) { t.down = 2; t.prep = t.semi === 7 ? 1 : 0; }
    if (t.num === 5 && t.semi === 6 && !N.has(6)) t.down = event.bass === lead || event.bass[0] === '#' ? 2 : 1;
    if (t.num === 3 && N.has(4) && N.has(6)) t.down = 1;
    if (t.free || (event.link && t.num === 7 && event.idiom === 'chromatic')) t.prep = 0; // a diminished seventh may enter by itself (library/assemble.js)
    if (event.link && event.idiom === 'chromatic' && t.num === 2 && event.bass === '5' && D.has(lead)) t.prep = 0; // so may the ninth over a dominant, as in the pedal that leads home
    if (event.idiom === 'chromatic' && !event.link) { // SPEC-LANGUAGES.md 4: what enters by itself, and sevenths of a line that sinks by semitones
      if ((t.num === 7 && t.semi === 9 && third?.semi === 3) || (t.num === 2 && event.bass === '5' && D.has(lead))) t.prep = 0;
      t.slides = t.num === 7; t.slips = true; // a leading note may sink by semitone
    }
    const raised = t.degree[0] === '#' && t.degree !== '#6';
    if (raised || (t.degree === lead && (dominant || event.bass === '1'))) {
      t.tend = true;
      const { shift, degree } = parseDegree(t.degree);
      const goal = degreePc(key, String((degree % 7) + 1));
      t.up = nextDegrees?.has(goal.step + goal.alter) ? 2 : 0;
      if (shift && t.degree !== '#7' && !t.up) t.up = 0;
    }
    if (t.degree[0] === 'b' || (t.num === 7 && t.semi === 10) || t.down === 2) t.noDouble = true;
  }
  const bassLead = event.idiom !== 'colour' && !event.plain && (event.bass[0] === '#' || (event.bass === lead && dominant));
  const canDoubleBass = !bassLead && (event.plain || event.bass !== '7') && !N.has(2) && !pcSet.has(bass.step + bass.alter);
  if (canDoubleBass) tones.push({ degree: event.bass, pc: { step: bass.step, alter: bass.alter }, num: 1, semi: 0, optional: true, doubling: true, down: 0, up: 0, prep: 0, tend: false });
  return { tones, N, bassLead, dominant };
}

const key35 = (s) => [...s].filter((n) => n !== 1).sort().join('');
const FIGURE_CLASS = { 35: '-', 3: '-', 5: '-', 36: '6', 6: '6', 356: '65', 56: '65', 346: '43', 34: '43', 246: '42', 24: '42', 357: '7', 37: '7', 57: '7', 235: '9', 23: '9', 45: '54', 2357: '97', 237: '97' };
const figureClass = (s) => FIGURE_CLASS[key35(s)] ?? key35(s);

/** Price of leaving out tones, by how many voices there are. null = not allowed. */
function omission(tones, have, N, n) {
  let cost = 0;
  const room = n - have.size;
  for (const t of tones) {
    if (t.doubling || have.has(t.num)) continue;
    if (t.keep) return null; // printed in an imported score
    if (t.optional) { cost += 0.2; continue; }
    if (t.num === 1) { cost += 0.5; continue; }
    if (n >= 3) { if (t.num !== 5) return null; cost += t.down === 2 ? 3 : 1.5; continue; } // 6/5 without its 5 is a plain 6
    if (room > 0 && t.num !== 5) return null; // a voice doubles while a needed tone is missing
    if (n === 1) { cost += t.down === 2 ? 3 : 0; continue; }
    if (t.tend && t.num === 7) return null; // leading note over a pedal
    if (t.tend) cost += 4;
    if (t.prep === 2 || (t.num === 7 && !N.has(4))) return null;
    if (t.num === 5) cost += t.down === 2 ? 3 : 0.5;
    else if (N.has(3) && N.has(4) && N.has(6)) cost += t.num === 4 ? 1 : t.num === 3 ? 6 : 4;
    else if (N.has(5) && N.has(6)) cost += t.num === 3 ? 0.5 : 6;
    else if (N.has(2) && N.has(4) && N.has(6)) cost += t.num === 6 ? 0.5 : 5;
    else if (N.has(2) && N.has(4) && N.has(7)) cost += t.num === 2 ? 0.5 : 5;
    else cost += 8;
  }
  return cost;
}

/** All voicings of an event, top to bottom, with a price. `rules`: {top, second, numbers, nextHeld} */
export function candidates(event, bass, info, nUpper, settings, rules = {}) {
  const span = HAND_SPANS[settings.texture.handSpan], bm = midi(bass);
  const guide = event.tones.find((t) => t.guide)?.degree;
  const forced = rules.top ?? event.top ?? (event.fixed ? guide : null);
  const n = event.voicesMax ? Math.min(nUpper, event.voicesMax - 1) : nUpper;
  const ranges = [rangesFor(settings.language).S, RANGES.A, RANGES.T];
  const pool = [];
  for (const t of info.tones) for (let o = 2; o < 7; o++) {
    const p = { step: t.pc.step, alter: t.pc.alter, octave: o }, m = midi(p);
    if (m > bm && m >= RANGES.T[0] && m <= ranges[0][1]) pool.push({ p, m, d: dia(p), t });
  }
  pool.sort((a, b) => b.m - a.m);
  const out = [];
  const add = (set) => {
    const have = new Set(set.map((x) => x.t.num));
    if (rules.numbers) { // same figure as the given realisation: at most a plain fifth may go
      const gone = [...rules.numbers].filter((k) => k !== 1 && !have.has(k));
      if (gone.some((k) => k !== 5 || event.held || event.whole || rules.nextHeld || event.printed?.has(5)) || figureClass(have) !== figureClass(rules.numbers)) return;
    }
    let cost = omission(info.tones, have, info.N, n);
    if (cost === null) return;
    if (n > 1 && ![2, 3, 4, 6].some((k) => have.has(k))) { // bare fifth, or 7 without 3
      if (n > 2 || (event.bass !== '1' && !have.has(7))) return;
      cost += have.has(7) ? 4 : 15;
    }
    const count = {};
    for (const x of set) count[x.t.num] = (count[x.t.num] ?? 0) + 1;
    for (const x of set) {
      if (count[x.t.num] < 2) continue;
      if (x.t.tend || x.t.noDouble) return;
      if (x.t.degree === '7') cost += 3;
      if (x.t.num === 3 && !info.N.has(6) && !(event.bass === '6' && x.t.degree === '1')) cost += 0.8;
      if (x.t.num === 5 && !info.N.has(6)) cost += 0.6;
    }
    if (info.bassLead && set.some((x) => x.t.doubling)) return;
    if (event.bass === '7' && set.some((x) => x.t.num === 1)) cost += 4;
    for (let k = 1; k < n; k++) {
      if (set[k].m === set[k - 1].m) cost += 3;
      if (set[k - 1].d - set[k].d === 1) cost += 0.5; // clash of a second
    }
    if (n < 3 && set[n - 1].m - bm > 24) cost += 2;
    if (set[n - 1].m - bm < 3) cost += 2;
    if (set[n - 1].m - bm < 7 && bm < 48) cost += 1.5; // close and low sounds muddy
    const s = set[0];
    if (!event.fixed && guide && s.t.degree !== guide) cost += n === 1 ? 2.5 : 0.8;
    if (s.m > ranges[0][1] - 2) cost += (s.m - ranges[0][1] + 2) * 0.6;
    if (s.m < 65) cost += (65 - s.m) * 0.4;
    if (n === 1) {
      if (s.t.num === 5 && s.t.down !== 2) cost += event.strength === 1 ? 2 : 4;
      if (s.t.num === 1) cost += event.bass === '1' ? 1 : 6;
      if (s.t.num === 4 && s.t.down !== 2) cost += 4;
    }
    out.push({ n, m: set.map((x) => x.m), d: set.map((x) => x.d), a: set.map((x) => x.p.alter), t: set.map((x) => x.t), p: set.map((x) => x.p), cost });
  };
  const rec = (from, acc) => {
    const k = acc.length;
    if (k === n) { add(acc); return; }
    for (let i = from; i < pool.length; i++) {
      const x = pool[i];
      if (x.m > ranges[k][1]) continue;
      if (x.m < ranges[k][0]) break;
      if (k === 0 && ((forced && x.t.degree !== forced) || (event.topMidi && x.m !== event.topMidi))) continue;
      if (k === 0 && event.after !== undefined && Math.abs(x.d - event.after) > 4) continue;
      if (k === 1 && rules.second && x.t.degree !== rules.second) continue;
      if (k && (acc[k - 1].m - x.m > 12 || acc[0].m - x.m > span)) break;
      if (k === n - 1 && x.m - bm > (n === 3 ? 28 : 40)) continue;
      rec(i, [...acc, x]);
    }
  };
  rec(0, []);
  return out;
}
