// Dynamic programme over the voicings of all events. Hard rules return Infinity, the rest is priced.
import { midi, dia } from '../shared/pitch.js';
import { analyse, candidates } from './chord.js';

const perfect = (hi, lo, dHi, dLo) => { // 1 = unison or octave, 5 = perfect fifth, 6 = diminished fifth
  const s = (((hi - lo) % 12) + 12) % 12, d = (((dHi - dLo) % 7) + 7) % 7;
  return d === 0 && s === 0 ? 1 : d === 4 && s === 7 ? 5 : d === 4 && s === 6 ? 6 : 0;
};

/** Price of moving from voicing a to voicing b. ba, bb = {m, d, a} of the bass; ev = event of b. */
export function transition(a, b, ba, bb, ev) { // ev.from = {m, d}: last note of a given melody before b
  let cost = 0;
  const n = Math.min(a.n, b.n);
  if (ev.parallel) { // the hand keeps its shape
    const k = b.d[0] - a.d[0];
    if (a.n !== b.n || !k || Math.abs(k) > 2 || b.d.some((d, i) => d - a.d[i] !== k)) return Infinity;
    return bb.m !== ba.m && (bb.d - ba.d - k) % 7 ? Infinity : 0.5 * n;
  }
  if (ev.split) for (let i = 1; i < n; i++) if (a.m[i] !== b.m[i]) cost += 3;
  for (let i = 0; i < b.n; i++) if (b.t[i].prep) {
    if (i < a.n && a.d[i] === b.d[i] && (a.m[i] === b.m[i] || (b.t[i].slides && a.m[i] - b.m[i] === 1))) continue;
    if (b.t[i].prep === 2) return Infinity;
    cost += 1.5;
  }
  for (let i = 0; i < n; i++) {
    const mv = b.m[i] - a.m[i], dd = b.d[i] - a.d[i], ad = Math.abs(dd), t = a.t[i];
    if (i === 0 && ev.from) continue; // a given melody goes where it goes
    if (mv === 0 && dd === 0) { if (i === 0) cost += 0.4; continue; }
    if (t.down) {
      const good = dd === -1 || (t.slides && dd === 0 && mv === -1);
      if (!good && t.down === 2) return Infinity;
      if (!good) cost += i === 0 && ev.fixed ? 0 : 1.5;
    }
    if (t.up === 2 && dd !== 1 && !((ev.slides || t.slips) && dd === 0 && mv === -1)) { // chromatic lines: the leading note becomes the next seventh
      if (i === 0 && (!ev.start || (a.m[0] + 1 - bb.m) % 12 === 0)) return Infinity;
      cost += dd === -2 ? 2 : 5;
    }
    const am = Math.abs(mv);
    if (ad === 1 && am === 3) return Infinity;
    if (ad === 3 && am === 6 && !(i === 0 && ev.fixed)) return Infinity;
    if (ad === 4 && am === 8) return Infinity;
    if (ad === 0 && am) cost += 0.2; // chromatic step
    if (ad === 6 || ad > 7) return Infinity;
    if (i === 0) {
      if (ev.fixed && !ev.start) {
        const dir = ev.guideDir;
        if (dir && Math.sign(dd) !== dir) return Infinity;
        if (ad > 4) return Infinity;
      } else if (ad > 4) { if (!(ev.start && ad === 7)) return Infinity; cost += 6; }
      cost += ad <= 1 ? 0.5 : ad === 2 ? 1.5 : ad;
    } else {
      if (ad > (ev.near ? 4 : 5)) return Infinity; // as in the engine: under a top voice with two notes, and first of all under a romantic melody, the chord stays where it is
      cost += ad <= 1 ? 0.6 : ad === 2 ? 1.8 : ad === 3 ? 3.2 : ad + 2;
    }
  }
  const mb = bb.m - ba.m;
  if (ev.from && b.m[0] !== ev.from.m) for (let j = 1; j <= n; j++) { // parallels with the note the given melody really comes from
    const bass = j === n, l0 = bass ? ba : { m: a.m[j], d: a.d[j] }, l1 = bass ? bb : { m: b.m[j], d: b.d[j] }, q = perfect(b.m[0], l1.m, b.d[0], l1.d);
    if ((q === 1 || q === 5) && l1.m !== l0.m && perfect(ev.from.m, l0.m, ev.from.d, l0.d) === q) return Infinity;
  }
  // pairs of voices; index n = bass
  for (let j = 1; j <= n; j++) {
    const lowBass = j === n;
    const lm0 = lowBass ? ba.m : a.m[j], lm1 = lowBass ? bb.m : b.m[j], ld0 = lowBass ? ba.d : a.d[j], ld1 = lowBass ? bb.d : b.d[j];
    for (let i = 0; i < j; i++) {
      const mv = b.m[i] - a.m[i];
      const q = perfect(b.m[i], lm1, b.d[i], ld1);
      if ((q === 1 || q === 5) && mv && lm1 !== lm0) {
        const p = perfect(a.m[i], lm0, a.d[i], ld0);
        const veiled = i === 0 && ev.from && ev.from.m !== a.m[0] && Math.sign(mv) !== Math.sign(lm1 - lm0); // other notes of the given melody lie between
        if (p === q && !veiled || (p === 6 && q === 5 && lowBass)) return Infinity;
        if (i === 0 && lowBass && Math.sign(mv) === Math.sign(mb)) {
          const leap = Math.abs(b.d[0] - a.d[0]);
          if (leap > 2) return Infinity;
          if (leap === 2) cost += 3;
        }
      }
      if (!lowBass && j === i + 1) { if (b.m[j] > a.m[i]) cost += 2; if (a.m[j] > b.m[i]) cost += 2; }
    }
    // cross relation of a lower voice with the top voice
    const x0 = lowBass ? ba.a : a.a[j], x1 = lowBass ? bb.a : b.a[j];
    if (((a.d[0] - ld1) % 7) === 0 && a.a[0] !== x1 && !(ld1 === ld0)) cost += 2;
    if (((b.d[0] - ld0) % 7) === 0 && b.a[0] !== x0 && b.d[0] !== a.d[0]) cost += 2;
  }
  if (b.m[b.n - 1] <= ba.m) cost += 1;
  return cost;
}

const NONE = { n: 0, m: [], d: [], a: [], t: [], p: [], cost: 0 };
/** An event with `mute` has no upper voices. layers: an array that keeps the work, so that after a change to events[failAt] the next call goes on from there.
 *  soft: price at which a hard rule may be broken where a given bass leaves no other way (historical pieces); 0 = never. forced[i] tells where.
 *  @returns {{voices: object[][], numbers: Set<number>[], cost: number, forced: boolean[]}|{failAt: number}} */
export function solve(events, bass, settings, { rng = null, rules = {}, numbers = null, soft = 0, layers = [] } = {}) {
  const nUpper = settings.texture.voices - 1;
  const B = bass.map((p) => ({ m: midi(p), d: dia(p), a: p.alter }));
  let layer = layers.at(-1) ?? null;
  for (let i = layers.length; i < events.length; i++) {
    const g = events[i].tones.find((t) => t.guide);
    const ev = { ...events[i], guideDir: g?.dir ?? 0, slides: events[i].idiom === 'chromatic' && settings.language === 'romantic', near: events[i].split || Boolean(settings.near) };
    const info = analyse(ev, bass[i], events[i + 1]);
    const cs = ev.mute ? [NONE] : candidates(ev, bass[i], info, nUpper, settings, { ...rules[i], numbers: numbers?.[i], nextHeld: Boolean(events[i + 1]?.held) });
    const like = rules[i]?.like;
    if (like) for (const c of cs) for (let k = 0; k < c.n; k++) if (c.m[k] !== like[k]) c.cost += k ? 1.5 : 9;
    if (rng) for (const c of cs) c.cost += rng.next() * 0.7;
    const now = [];
    if (!layer) {
      for (const c of cs) if (!c.t.some((t) => t.prep === 2)) now.push({ c, total: c.cost, prev: null });
    } else {
      for (const c of cs) {
        let best = Infinity, from = null, broken = false;
        for (const p of layer) { // sorted by total: stop when nothing can improve
          if (p.total + c.cost >= best) break;
          const t = transition(p.c, c, B[i - 1], B[i], ev), v = p.total + c.cost + (t === Infinity ? soft || t : t);
          if (v < best) { best = v; from = p; broken = t === Infinity; }
        }
        if (from) now.push({ c, total: best, prev: from, broken });
      }
    }
    if (!now.length) return { failAt: i, candidates: cs.length };
    layers.push(layer = now.sort((x, y) => x.total - y.total));
  }
  const cost = layer[0].total, voices = [], sounding = [], forced = [];
  for (let s = layer[0]; s; s = s.prev) {
    voices.unshift([...s.c.p, ...Array(nUpper - s.c.n).fill(null)]);
    sounding.unshift(new Set(s.c.t.map((t) => t.num)));
    forced.unshift(Boolean(s.broken));
  }
  return { voices, numbers: sounding, cost, forced };
}
