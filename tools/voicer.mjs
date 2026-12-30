// Small reference voicer used to verify pattern data and to make the fixture. Not part of the app.
import { shiftsAsBlock } from '../src/shared/languages.js';
import { degreePc, dia, midi, pcKey, interval } from '../src/shared/pitch.js';
const near = (pc, prev, dir) => { // octave placement nearest to prev (ties down), or forced direction
  const c = [];
  for (let o = 0; o < 8; o++) c.push({ ...pc, octave: o });
  const d = (p) => dia(p) - dia(prev);
  const ok = c.filter((p) => (dir > 0 ? d(p) > 0 : dir < 0 ? d(p) < 0 : true));
  return ok.sort((a, b) => Math.abs(d(a)) - Math.abs(d(b)) || d(a) - d(b))[0];
};
export function lines(events, key0, bassStart, topStart) {
  let b = bassStart, s = topStart;
  const bass = [], top = [];
  events.forEach((e, i) => {
    const key = e.key ?? key0;
    const bpc = degreePc(key, e.bass), g = e.tones.find((t) => t.guide), gpc = degreePc(key, g.degree);
    if (!(e.held && i)) b = i ? near(bpc, b, e.dir) : near(bpc, b, 0);
    s = near(gpc, s, i ? g.dir : 0);
    bass.push(b); top.push(s);
  });
  return { bass, top };
}
const simple = (b, p) => ((dia(p) - dia(b)) % 7 + 7) % 7 + 1;
export function dissonances(bass, uppers) { // simple figures needing downward resolution
  const f = new Set(uppers.map((p) => simple(bass, p)));
  const out = new Set();
  if (f.has(7) && !f.has(4)) out.add(7);
  if (f.has(4) && f.has(5) && !f.has(6)) out.add(4);
  if (f.has(2) && f.has(3)) out.add(2);
  if (f.has(5) && f.has(6)) out.add(5);
  return out;
}
const PERF = (a, b) => { const v = interval(a, b); return v.simple === 5 && v.pc === 7 ? 5 : v.pc === 0 && v.simple === 1 ? 8 : 0; };
export function voice(events, key0, nUpper, bassStart, topStart, { low = 48, span = 12, idiom = null } = {}) {
  const { bass, top } = lines(events, key0, bassStart, topStart);
  const bad = top.findIndex((p) => midi(p) > 84 || midi(p) < 60);
  if (bad >= 0) return null;
  const cands = events.map((e, i) => {
    const key = e.key ?? key0;
    const tones = e.tones.map((t) => ({ ...t, pc: degreePc(key, t.degree) }));
    const bpc = pcKey(degreePc(key, e.bass));
    const tend = (t) => !e.plain && (/^#/.test(t.degree) || t.degree === (key.mode === 'major' ? '7' : '#7') || t.degree === 'b7');
    // the bass note may be doubled when it is neither a tendency tone nor a suspended/4-2 bass
    const figs = new Set(tones.map((t) => ((dia({ ...t.pc, octave: 6 }) - dia({ ...degreePc(key, e.bass), octave: 0 })) % 7) + 1));
    const bt = { degree: e.bass, pc: degreePc(key, e.bass), optional: true, doubling: true };
    if (!tones.some((t) => t.degree === e.bass) && (e.plain || !/^#|^7$/.test(e.bass)) && !figs.has(2)) tones.push(bt);
    const pool = tones.flatMap((t) => [2, 3, 4, 5].map((o) => ({ ...t.pc, octave: o, tok: t.degree, tend: tend(t) })))
      .filter((p) => midi(p) >= low && midi(p) <= midi(top[i]) && midi(p) > midi(bass[i]));
    const sets = [];
    const rec = (from, acc) => {
      if (acc.length === nUpper - 1) { sets.push([top[i], ...acc]); return; }
      for (const p of from) if (!acc.length || midi(p) <= midi(acc[acc.length - 1])) rec(from, [...acc, p]);
    };
    rec(pool, []);
    if (nUpper === 1) sets.push([top[i]]);
    return sets.map((set) => {
      const have = new Set(set.map(pcKey));
      let cost = 0;
      if (tones.some((t) => t.doubling && have.has(pcKey(t.pc)))) cost += 1;
      for (const t of tones) if (!t.optional && !have.has(pcKey(t.pc))) {
        const f = simple(bass[i], { ...t.pc, octave: 6 });
        if (nUpper >= 3 && t.degree !== e.bass && f !== 5) return null;
        cost += f === 5 || f === 1 ? 1 : 6;
      }
      const cnt = {}; set.forEach((p) => { cnt[pcKey(p)] = (cnt[pcKey(p)] || 0) + 1; });
      for (const t of tones) if (tend(t) && t.degree !== '7' && cnt[pcKey(t.pc)] > 1) return null;
      for (const t of tones) if (tend(t) && cnt[pcKey(t.pc)] > 1) cost += 8;
      for (let k = 1; k < set.length; k++) if (midi(set[k]) === midi(set[k - 1])) cost += 6; // unison
      if (!e.plain && /^#/.test(e.bass) && cnt[bpc] && !e.tones.some((t) => t.degree === e.bass)) return null; // unless the pattern asks for it
      if (!e.plain && e.bass === '7' && cnt[bpc] && key.mode === 'major') cost += 5;
      if (midi(set[0]) - midi(set[set.length - 1]) > span) return null; // one hand
      return { set, cost };
    }).filter(Boolean);
  });
  const shape = (e) => ({ top: e.tones.find((t) => t.guide).degree, tones: e.tones.map((t) => t.degree) });
  const parallel = events.map((e, i) => i > 0 && idiom === 'colour' && shiftsAsBlock(shape(events[i - 1]), shape(e)));
  let layer = cands[0].map((c) => ({ ...c, total: c.cost, prev: null }));
  for (let i = 1; i < events.length; i++) {
    const next = [];
    for (const c of cands[i]) {
      let best = null;
      for (const p of layer) {
        const st = parallel[i] ? shift(p.set, c.set) : step(p.set, c.set, bass[i - 1], bass[i], idiom === 'colour');
        if (st === null) continue;
        const total = p.total + c.cost + st;
        if (!best || total < best.total) best = { ...c, total, prev: p };
      }
      if (best) next.push(best);
    }
    if (!next.length) return { failAt: i };
    layer = next;
  }
  let n = layer.sort((a, b) => a.total - b.total)[0];
  const cost = n.total, sets = [];
  while (n) { sets.unshift(n.set); n = n.prev; }
  return { bass, sets, cost };
}
/** All voices by the same step, or not at all. */
const shift = (a, b) => (a.every((p, i) => dia(b[i]) - dia(p) === dia(b[0]) - dia(a[0])) ? 0 : null);
export function step(a, b, ba, bb, free = false) {
  const A = [...a, ba], B = [...b, bb];
  let cost = 0;
  const dis = free ? new Set() : dissonances(ba, a);
  for (let i = 0; i < A.length; i++) {
    const mv = midi(B[i]) - midi(A[i]), dd = dia(B[i]) - dia(A[i]);
    if (i < a.length) {
      cost += Math.abs(dd) + (Math.abs(dd) > 2 ? 2 : 0);
      if (Math.abs(dd) === 1 && Math.abs(mv) === 3) return null; // augmented second, any voice
      if (i > 0 && (Math.abs(dd) > 4 || (Math.abs(dd) === 3 && Math.abs(mv) === 6))) return null;
      if (dis.has(simple(ba, A[i])) && !(mv === 0 || dd === -1 || (dd === 0 && mv === -1))) { if (i > 0) return null; cost += 5; }
    }
    for (let j = i + 1; j < A.length; j++) {
      const p = PERF(A[j], A[i]), q = PERF(B[j], B[i]);
      if (p && p === q && mv !== 0 && midi(B[j]) !== midi(A[j])) return null;
      // similar motion into a perfect interval between the outer voices with a leaping top voice
      if (q && i === 0 && j === A.length - 1 && Math.abs(dd) > 1 && Math.sign(mv) === Math.sign(midi(B[j]) - midi(A[j])) && mv) return null;
    }
    if (i + 1 < a.length && midi(B[i + 1]) > midi(A[i])) cost += 3; // overlap
  }
  return cost;
}
