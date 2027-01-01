// The motif of a point: invented together with its entries, so that it fits against itself at the planned distances.
import { speak } from './speech.js';
import { dOf, natural, singable, smooth, tritoneFree, together } from './tuning.js';

/** A tune of steps against its first note over a rhythm in ticks, or null. */
export function tune(rhythm, manner, rng) {
  const steps = [0], want = rng.pick(manner.motifLeaps); let leaps = 0, last = 0, big = 0;
  for (let i = 1; i < rhythm.length; i++) {
    const quick = rhythm[i] < 2 || rhythm[i - 1] < 2;
    let iv;
    if (big) { iv = -Math.sign(big) * (rng.next() < 0.85 ? 1 : 2); big = 0; if (quick) iv = Math.sign(iv); }
    else if (!quick && rng.next() < manner.motifRepeat * (i === 1 ? 2 : 1)) iv = 0;
    else if (!quick && leaps < want && rng.next() < (i < 4 ? 0.42 : 0.2)) { const size = rng.weighted([{ n: 2, weight: 4 }, { n: 3, weight: 4 }, { n: 4, weight: 3 }]).n; iv = size * (rng.next() < 0.55 ? 1 : -1); }
    else iv = last && rng.next() < 0.68 ? Math.sign(last) : rng.next() < 0.5 ? 1 : -1;
    if (Math.abs(iv) > 1) { leaps++; if (last * iv > 1) return null; if (Math.abs(iv) > 2) big = iv; }
    steps.push(steps[i - 1] + iv); last = iv;
  }
  if (leaps < Math.min(...manner.motifLeaps) || big) return null;
  const hi = Math.max(...steps), lo = Math.min(...steps); if (hi - lo < manner.span[0] || hi - lo > manner.span[1]) return null;
  for (let i = 3; i < steps.length; i++) if (steps[i] === steps[i - 2] && steps[i - 1] === steps[i - 3]) return null; // to and fro
  if (new Set(steps).size < Math.min(manner.distinct, steps.length - 1)) return null;
  // one clear summit or one clear low point, a close by step, some direction
  let score = rng.next() * 3 + 0.8 * (steps.length - 5); const tops = steps.filter((x) => x === hi).length, lows = steps.filter((x) => x === lo).length;
  score += tops === 1 ? 1.5 : 0; score += lows === 1 ? 0.7 : 0; if (tops > 2) score -= 2;
  score += Math.abs(steps.at(-1) - steps.at(-2)) === 1 ? 0.8 : 0;
  const turns = steps.filter((x, i) => i && i < steps.length - 1 && (steps[i + 1] - x) * (x - steps[i - 1]) < 0).length; score -= turns > 3 ? 2 : turns > 2 ? 0.7 : 0;
  if (Math.max(...steps.slice(0, 3).map((x, i) => Math.abs(x - (steps[i - 1] ?? 0)))) > 1) score += 0.8; // the leap near the beginning marks the motif
  return { steps, score };
}
/** Notes of an entry, or null if a voice cannot sing it. bend = { k, by }: from note k on everything lies a step higher or lower (tonal answer). */
export function entryNotes(at, d0, subject, T, bend = null) {
  const out = []; let t = at;
  subject.steps.forEach((s, i) => { out.push({ s: t, e: t + subject.rhythm[i], p: natural(d0 + s + (bend && i >= bend.k ? bend.by : 0)) }); t += subject.rhythm[i]; });
  const ok = (l) => l.every((n, i) => !i || (singable(l[i - 1].p, n.p, T) && (i < 2 || smooth(l[i - 2].p, l[i - 1].p, n.p, T)))) && tritoneFree(l.map((n) => n.p), T);
  if (subject.flat) { // Lydian: B is flat wherever the line falls from it
    const soft = out.map((n, i) => (dOf(n.p) % 7 === T.fa && !(dOf(out[i + 1]?.p ?? 0) > dOf(n.p)) ? { ...n, p: n.p - 1 } : n)); if (ok(soft)) return soft;
  }
  if (ok(out)) return out;
  const places = out.flatMap((n, i) => (dOf(n.p) % 7 === T.fa ? [i] : [])); // the flat that avoids the tritone, on as few notes as possible
  let best = null; for (let k = 1; k < 1 << places.length; k++) { const l = out.map((n, i) => (places.includes(i) && k >> places.indexOf(i) & 1 ? { ...n, p: n.p - 1 } : n)), size = l.filter((n) => n.p % 3 === 0).length; if ((!best || size < best.size) && ok(l)) best = { l, size }; }
  return best?.l ?? null;
}
/** entries: [{v, at, level}]; place(v, d class, low, high) -> diatonic number of the first note. others: fixed notes per voice already there.
 *  @returns {{rhythm:number[], steps:number[], entries:object[]} | null} */
export function makeSubject({ entries, T, manner, rng, place, beside, others, carried, tries = 450, keep = 8, used = [], count = 4, sound = () => true }) {
  // a few rhythms only, so that other seeds bring other motifs and not always the ones that fit most easily
  const found = [], pool = []; while (pool.length < Math.min(4, manner.rhythms.length)) { const [r, weight] = rng.weighted(manner.rhythms.map((x) => ({ x, weight: pool.some((q) => q.x === x) ? 0 : x[1] }))).x; pool.push({ x: manner.rhythms.find((x) => x[0] === r), r, weight }); }
  const wish = { at: 1 + rng.int(4), leap: rng.pick([-4, -3, -2, 2, 3, 4]) }; // the leap this motif would like to have
  for (let n = 0; n < tries && found.length < keep; n++) {
    const chosen = rng.weighted(pool), rhythm = chosen.r.map((x) => x * 2), line = manner.speech ? speak(rhythm, chosen.x[2], manner, rng) : tune(rhythm, manner, rng); if (!line) continue;
    if (used.some((u) => u.steps.slice(0, 4).join() === line.steps.slice(0, 4).join() || u.rhythm.join() === rhythm.join())) continue;
    const subject = { rhythm, steps: line.steps }, low = Math.min(...line.steps), high = Math.max(...line.steps), done = [], size = rhythm.length; let bends = 0;
    for (const [index, e] of entries.entries()) {
      const lead = e.mate === null ? null : done[e.mate], d0 = lead ? beside(lead.d0, lead.v, e.v, low, high) : place(e.v, e.level, low, high); if (d0 === null) break;
      const fits = (notes) => notes && done.every((o) => o.notes.at(-1).e <= notes[0].s || together(o.notes, notes, T, (t) => carried(t, o.v, e.v)))
        && others.every((l, w) => w === e.v || !l.length || together(l, notes, T, (t) => carried(t, w, e.v)));
      let notes = entryNotes(e.at, d0, subject, T, lead?.bend ?? null), bend = lead?.bend ?? null; if (lead && notes) notes = notes.slice(0, lead.notes.length);
      if (!fits(notes) && notes && !lead && index >= count && size > 5) { const head = notes.slice(0, Math.max(5, size - 2)); if (fits(head)) notes = head; } // later entries may leave the motif sooner
      if (!fits(notes)) { notes = null; if (!lead && done.length && bends < 2) for (const k of [1, 2, 3]) for (const by of [1, -1]) if (!notes && k < line.steps.length && line.steps[k] !== line.steps[k - 1]) {
        const iv = line.steps[k] - line.steps[k - 1]; if (Math.abs(iv) < 2 || Math.sign(iv + by) !== Math.sign(iv)) continue; // the leap changes its size, never its direction
        const b = entryNotes(e.at, d0, subject, T, { k, by }); if (fits(b)) { notes = b; bend = { k, by }; bends++; } } }
      if (!notes) break;
      done.push({ ...e, d0, notes, bend });
    }
    if (done.length === entries.length && sound(done)) found.push({ ...subject, entries: done, score: line.score - bends * 0.5 + (line.steps[wish.at] - line.steps[wish.at - 1] === wish.leap ? 2.5 : 0), exact: Math.min(...done.map((e) => e.notes.length)) });
  }
  return found.sort((a, b) => b.score - a.score)[0] ?? null;
}
