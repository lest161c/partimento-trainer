// Ornaments of the romantic melody (SPEC-ROMANTIC-MELODY.md section 5): written-out turns, lower neighbours, chromatic steps between two notes
// a whole tone apart, and a trill before the last close. They divide a note of the finished line and leave its first and last pitch alone.
import { degreePc, dia, midi, pcKey } from './pitch.js';

const near = (p, k, gap) => { // the note k scale steps and `gap` semitones away, or null if nobody would spell it so
  const d = dia(p) + k, q = { step: 'CDEFGAB'[((d % 7) + 7) % 7], alter: 0, octave: Math.floor(d / 7) };
  q.alter = midi(p) + gap - midi(q);
  return Math.abs(q.alter) < 2 ? q : null;
};
/** The figures: [length in the smallest value or 0 for the rest, which note] */
const FIGURES = {
  turn: { least: 6, cut: [[0, 'main'], [1, 'above'], [1, 'main'], [1, 'below'], [1, 'main']] },
  neighbour: { least: 4, cut: [[1, 'main'], [1, 'below'], [0, 'main']] },
  late: { least: 4, cut: [[0, 'main'], [1, 'below'], [1, 'main']] },
  slide: { least: 2, cut: [[0, 'main'], [1, 'between']] },
};

/** @param {{tick, ticks, p, role, event, join, frame, summit}[]} line notes without gaps
 *  @param {{frames, lower, phrases: {from, to, close, richer, fresh}[], unit, second, rich, random}} x  phrases in ticks, `close` where the last bar begins
 *  `fresh`: heard for the first time; what returns unvaried has the ornaments of its model */
export function ornament(line, { frames, lower, phrases, unit, second, rich, random, bar = 0, trill = true }) {
  const u = second >= 0.1 ? unit : 2 * unit, voices = Object.values(lower), summit = line.findIndex((n) => n.summit), high = Math.max(...line.map((n) => (n.p ? midi(n.p) : 0)));
  const frameAt = (t) => frames.findLast((f) => f.tick <= t), sounds = (n) => n.p && frameAt(n.tick).named?.has(pcKey(n.p)) !== false && (pcKey(n.p) === pcKey(frameAt(n.tick).pitch) || voices.some((v) => v.some((o) => o.p && o.tick <= n.tick && o.tick + o.ticks > n.tick && pcKey(o.p) === pcKey(n.p))));
  const shuffled = (list) => list.map((x) => ({ x, at: random.next() })).sort((a, b) => a.at - b.at).map(({ x }) => x);
  const chosen = new Map();
  /** Has the bar of this note a group of short notes already? Only asked where the piece sings (`bar`: ticks of one). */
  const full = (t) => { const b = Math.floor(t / bar), count = new Map(); line.forEach((n, i) => { if (Math.floor(n.tick / bar) === b) { const k = Math.floor(n.tick / 12); count.set(k, (count.get(k) ?? 0) + (n.p && n.ticks <= unit) + (chosen.has(i) && chosen.get(i).kind !== 'slide' ? 2 : 0)); } }); return [...count.values()].some((x) => x > 1); };
  /** The pitches of a figure on note i, or null if it does not fit there. */
  const fit = (i, kind) => {
    const n = line[i], next = line[i + 1], f = frameAt(n.tick);
    if (!n.p || !next?.p || n.join || next.join || n.role !== 'chord' || n.summit || f.sung || n.ticks < FIGURES[kind].least * u || n.ticks % u) return null;
    if (n.hold && n.ticks - FIGURES[kind].cut.reduce((a, [k]) => a + k * u, 0) < n.hold || bar && kind !== 'slide' && full(n.tick)) return null;
    if (voices.some((v) => v.some((o) => o.tick > n.tick && o.tick < n.tick + n.ticks))) return null; // no other voice moves meanwhile
    if (kind !== 'neighbour' && line[i - 1]?.p && Math.abs(dia(n.p) - dia(line[i - 1].p)) === 6) return null; // a seventh falls back at once
    if (kind === 'slide') {
      const k = dia(next.p) - dia(n.p), gap = midi(next.p) - midi(n.p);
      if (Math.abs(k) !== 1 || Math.abs(gap) !== 2 || next.role !== 'chord' || !sounds(next)) return null;
      const q = near(next.p, -k, -gap / 2); // spelled as the neighbour of its goal
      return q && dia(q) === dia(n.p) ? { between: q } : null;
    }
    if (!sounds(n)) return null;
    const below = near(n.p, -1, -1), up = ['1', '2', '3', '4', '5', '6', '7'].map((d) => degreePc(f.key, d)).find((pc) => pc.step === near(n.p, 1, 1)?.step || pc.step === near(n.p, 1, 2)?.step);
    const above = up && { ...near(n.p, 1, 1) ?? near(n.p, 1, 2), alter: up.alter }, foreign = above && f.chord.some((c) => c.pc.step === above.step && c.pc.alter !== above.alter);
    if (!below || midi(below) < 60 || f.chord.some((c) => c.pc.step === below.step && c.pc.alter !== below.alter)) return null;
    return kind !== 'turn' || (above && !foreign && [1, 2].includes(midi(above) - midi(n.p)) && midi(above) < high) ? { below, above } : null;
  };
  const put = (i, kind) => { const x = fit(i, kind); if (x && !chosen.has(i)) chosen.set(i, { kind, ...x }); return Boolean(x); };
  for (let i = summit + 1, n = 0; summit >= 0 && i < Math.min(line.length, summit + 5) && n < 2; i++) if (put(i, 'slide')) n++; // the way down from the high point is chromatic
  const inside = (p) => line.flatMap((n, i) => (n.tick >= p.from && n.tick < p.to ? [i] : []));
  const saving = phrases.some((q) => q.richer); // what is to return with ornaments begins without many
  const model = new Map(); // tick of a note -> its figure
  for (const p of phrases) {
    if (!p.fresh && !p.richer) {
      for (const i of inside(p)) { const f = frameAt(line[i].tick), m = f.like && model.get(f.like.tick + line[i].tick - f.tick); if (m) put(i, m); }
    } else {
      const free = shuffled(inside({ from: p.from, to: p.close }).filter((i) => !chosen.has(i) && !chosen.has(i - 1)));
      let n = p.richer ? 1 + rich : rich > 1 ? (saving ? 1 : 2) : random.next() < 0.6 ? 1 : 0;
      for (const i of free) {
        if (!n) break;
        if (chosen.has(i - 1) || chosen.has(i + 1)) continue;
        if (shuffled(p.richer || rich > 1 ? ['turn', 'turn', 'neighbour', 'late', 'slide', 'slide'] : ['slide', 'late']).some((kind) => put(i, kind))) n--;
      }
    }
    for (const i of inside(p)) if (chosen.has(i)) model.set(line[i].tick, chosen.get(i).kind);
  }
  // a trill on the last long note over the last dominant, for those who have the fingers
  const goal = frames.findLast((f) => f.goal), at = goal ? line.findIndex((n) => n.tick + n.ticks === goal.tick) : -1;
  if (trill && rich > 1 && at > 0) { const x = fit(at, 'turn'), n = Math.floor(line[at].ticks / u); if (x && n >= 8 && n % 2 === 0) chosen.set(at, { kind: 'trill', ...x }); }
  return line.flatMap((n, i) => {
    const x = chosen.get(i);
    if (!x) return [n];
    const count = Math.floor(n.ticks / u), cut = x.kind === 'trill' ? Array.from({ length: count - 1 }, (_, k) => [k === count - 2 ? 2 : 1, k % 2 ? 'above' : 'main']) : FIGURES[x.kind].cut;
    const rest = n.ticks - cut.reduce((a, [k]) => a + k * u, 0);
    let tick = n.tick;
    return cut.map(([k, who], j) => { const ticks = k ? k * u : rest, o = who === 'main' ? { ...n, tick, ticks, frame: n.frame && !j } : { ...n, tick, ticks, p: x[who], role: who === 'between' ? 'passing' : 'neighbour', frame: false }; tick += ticks; return o; });
  });
}
