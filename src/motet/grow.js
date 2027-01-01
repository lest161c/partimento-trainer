// A point of imitation grown from its motif: the rhythm is given, tunes are tried from the best on, and the entries follow one another
// wherever the motif fits against itself. Number and distance of the entries are a result, not a wish.
import { dOf, mod7, together } from './tuning.js';
import { entryNotes, tune } from './subject.js';

const TUNES = 160, BEST = 24, STEPS = 160, OFFERS = 40, ENTERED = 40; // ENTERED: by then (ticks) all voices are in; tries for tunes, tunes used, entries tried for one tune, points offered to `accept`

/** In random order, the heavy ones mostly first. */
export const shuffled = (list, rng) => list.filter(([, w]) => w > 0).map(([x, w]) => ({ x, k: rng.next() ** (1 / w) })).sort((a, b) => b.k - a.k).map((o) => o.x);

/** The same note natural in one line and altered in the other, one right after the other or together? */
const altered = (l) => l.some((n) => n.p && n.p % 3 !== 1);
export const crossed = (a, b) => (altered(a) || altered(b)) && a.some((x) => x.p && b.some((y) => y.p && x.s <= y.e + 1 && y.s <= x.e + 1 && x.p !== y.p && dOf(x.p) % 7 === dOf(y.p) % 7 && x.p % 3 !== y.p % 3));

/** What a rhythm asks of the point it is used in: ticks from the first note to the last one that has to be sung. */
export const lengthOf = (rhythm) => 2 * rhythm.reduce((a, b) => a + b, 0);

/**
 * p: { start, n: [least, most], lo, hi: bounds of the last entry, edge: where every motif must be over }.
 * song: { rhythm (written quarters), wish: { at, leap } }. state: { F, first, entryTimes, last, home, used } as in points.js.
 * accept({ entries, times, voices, latest, base, subject }) judges a finished point; if it says no, the growing goes on elsewhere.
 */
export function growPoint({ p, song, state, T, manner, rng, count, comp, carried, wide, accept }) {
  const { F, first, entryTimes, last, home, used } = state, rhythm = song.rhythm.map((x) => x * 2), opening = home === null, tunes = [], quarters = lengthOf(song.rhythm);
  for (let n = 0; n < TUNES; n++) {
    const line = tune(rhythm, manner, rng); if (!line || used.some((u) => u.steps.slice(0, 4).join() === line.steps.slice(0, 4).join()) || tunes.some((o) => o.steps.join() === line.steps.join())) continue;
    tunes.push({ ...line, score: line.score + (line.steps[song.wish.at] - line.steps[song.wish.at - 1] === song.wish.leap ? 2.5 : 0) });
  }
  tunes.sort((a, b) => b.score - a.score);
  const near = Object.entries(manner.opening).map(([k, w]) => [Number(k) * 2, w]), later = Object.entries(manner.later).map(([k, w]) => [Number(k) * 2, w]);
  const base = opening ? rng.weighted([{ l: 0, weight: 3 }, { l: 4, weight: T.name === 'phrygian' ? 0 : 2 }]).l : rng.weighted([0, 4, 3, 2, 5].map((l, i) => ({ l, weight: T.degreeAt(l) === T.fa ? 0 : [3, 3, 2, 1, 1][i] }))).l;
  // the answer: at the opening it stays on the final and the fifth of the mode, later it goes where it likes
  const answers = base === 4 ? [[3, 7], [4, opening ? 1 : 3]] : [[4, 5], [3, opening && T.name !== 'phrygian' ? 1.5 : 3]];
  let offers = 0;
  for (const line of tunes.slice(0, BEST)) {
    const subject = { rhythm, steps: line.steps, flat: T.name === 'lydian' && song.flat }, low = Math.min(...line.steps), high = Math.max(...line.steps), done = [], latest = [...last]; let steps = 0, bends = 0;
    const place = (v, level) => { let best = null, off = 99; for (let d = comp[v][0]; d <= comp[v][1]; d++) if (d % 7 === T.degreeAt(level) && d + low >= comp[v][0] && d + high <= comp[v][1]) { const o = Math.abs(d + (low + high) / 2 - (comp[v][0] + comp[v][1]) / 2); if (o < off) { best = d; off = o; } } return best; };
    const enter = (v, at, level) => {
      const d0 = place(v, level); if (d0 === null) return null;
      const fits = (notes) => notes && notes.at(-1).e <= p.edge && wide(v, notes, done) && done.every((o) => o.notes.at(-1).e < at || !crossed(o.notes, notes) && together(o.notes, notes, T, (t) => carried(t, o.v, v))) && F.every((l, w) => w === v || !l.length || !crossed(l, notes) && together(l, notes, T, (t) => carried(t, w, v)));
      const whole = entryNotes(at, d0, subject, T), size = rhythm.length; if (!whole) return null;
      if (fits(whole)) return { v, at, level, d0, notes: whole, bend: null };
      if (done.length >= count - 1 && size > 5) { const head = whole.slice(0, Math.max(5, size - 2)); if (fits(head)) return { v, at, level, d0, notes: head, bend: null }; } // later entries may leave the motif sooner
      if (done.length && bends < 2) for (const k of [1, 2, 3]) for (const by of [1, -1]) {
        const iv = line.steps[k] - line.steps[k - 1]; if (Math.abs(iv) < 2 || Math.sign(iv + by) !== Math.sign(iv)) continue; // the leap changes its size, never its direction
        const b = entryNotes(at, d0, subject, T, { k, by }); if (b && fits(b)) return { v, at, level, d0, notes: b, bend: { k, by } };
      }
      return null;
    };
    const go = (at, prev) => {
      const k = done.length, seen = new Set(done.map((e) => e.v));
      if (k >= p.n[0] && done[k - 1].at >= p.lo && seen.size === count) {
        if (++offers > OFFERS) return true;
        if (accept({ entries: done.slice(), times: done.map((e) => e.at), voices: done.map((e) => e.v), latest: latest.slice(), base, subject: { ...subject, exact: Math.min(...done.map((e) => e.notes.length)) } })) return true;
      }
      if (k >= p.n[1]) return false;
      const need = Math.max(p.n[0] - k - 1, count - seen.size - 1);
      for (const gap of k ? shuffled(k < count ? near : later, rng).slice(0, 4) : [0]) {
        const t = at + gap; if ((opening && k < count && t + (count - k - 1) * 4 > ENTERED) || t + need * 4 > p.hi || t + (p.n[1] - k - 1) * 20 < p.lo) continue;
        const able = [...latest.keys()].filter((v) => (latest[v] < 0 || t - latest[v] >= Math.max(2 * manner.phrase, quarters + 4)) && (seen.size >= count || !seen.has(v)));
        for (const v of shuffled(able.map((v) => [v, 1 + Math.max(0, Math.min(60, latest[v] < 0 ? 30 : t - latest[v] - 24)) / 12]), rng)) {
          for (const off of !k ? [0] : shuffled(prev === 0 ? [...answers, [0, 2]] : [[0, 6], [prev, 1.5]], rng)) {
            if (k && T.degreeAt(base + off) === T.fa) continue; if (++steps > STEPS) return false;
            const e = enter(v, t, mod7(base + off)); if (!e) continue;
            const keep = [first[v], latest[v]]; done.push(e); bends += e.bend ? 1 : 0; first[v] = Math.min(first[v], t); latest[v] = t; entryTimes[v].push(t);
            if (go(t, off)) return true;
            done.pop(); bends -= e.bend ? 1 : 0; [first[v], latest[v]] = keep; entryTimes[v].pop(); if (steps > STEPS) return false;
          }
        }
      }
      return false;
    };
    if (go(p.start, 0)) return offers <= OFFERS;
  }
  return false;
}
