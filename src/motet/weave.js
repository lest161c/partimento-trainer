// Fills the free lines around the fixed notes. A beam search in time: at every moment each voice whose note ends gets its next one; then the
// whole sound is judged (every pair of voices, every attack) before the state goes on. No clock, only a width: the same plan gives the same lines.
import { SIZE, dOf, mod7, natural, singable, smooth } from './tuning.js';

const LENGTHS = [2, 1, 4, 3, 6, 8], NONE = 1e9;
// what a voice owes after this note: 1 a step down (suspension), 2 a short step down and then the same note again, 3 the same note,
// 4 a step up (passing), 5 a step down or the lower turn (passing, neighbour, cambiata), 6 a step up after a cambiata, 7 a step down (passing quarter)
const pays = (owed, iv) => { switch (owed) { case 0: return true; case 1: case 2: case 7: return iv === -1; case 3: return iv === 0; case 4: return iv === 1; case 5: return iv === -1 || iv === 1 || iv === -2; case 6: return iv === 1; default: return false; } };

/** A plan may be woven piece by piece (chorale.js): `cut` = keep the open states of that moment, `until` = stop there and hand them back,
 *  `caps` = ways kept for one, two, three, four voices that move at once; `again` = how often to go back from a dead end;
 *  `resume` = go on from such states, with fixed notes that were added after the cut. `buckets` = every state by the time it waits for: points.js picks its own cut afterwards. */
export function weave(plan, T, manner, rng, { width = manner.width, caps = [24, 9, 6, 5], again = manner.turns, resume = null, cut = -1, until = -1 } = {}) {
  const { F, L, count, comp, bass, last } = plan, { M, REL } = T, N = count;
  const inBlock = (t) => plan.points.some((p) => p.kind === 'block' && t >= p.start && t < p.close), entryAt = new Set(plan.points.flatMap((p) => p.times));
  const goal = new Map(plan.cadences.map((c, i) => [c.at, { letter: dOf(c.x.notes[2].p) % 7, weight: c.last && !c.phrygian ? NONE : c.evades ? 0 : plan.tune ? 25 : 20, aside: Boolean(c.aside) }])), closing = new Set(plan.cadences.flatMap((c) => [c.at, c.at - 2])), after = new Set(plan.cadences.filter((c) => !c.last).map((c) => c.at + 2));
  // compass actually used: around the fixed notes, at most a tenth wide
  const wide = plan.wide ?? F.map((l, v) => { const ps = l.filter((n) => n.p).map((n) => dOf(n.p)); return [Math.max(comp[v][0], Math.max(...ps) - 9), Math.min(comp[v][1], Math.min(...ps) + 9)]; });
  // what the others will strike: fixed attacks by tick
  const struck = F.map((l) => { const a = new Int16Array(L + 1); for (const n of l) if (n.p) a[n.s] = n.p; return a; });
  const under = new Map(plan.points.flatMap((p) => (p.under ? [...p.under] : []))), opens = new Set(plan.points.filter((p) => p.kind === 'block').map((p) => p.start)), full = new Set(plan.cadences.filter((c) => c.full).map((c) => c.at));
  const leaves = (t) => plan.cadences.some((c) => t === c.at || t === c.at - 2) && !full.has(t); // a voice that stops here misses the arrival
  const entered = F.map((l) => l[0].s).sort((a, b) => a - b)[2]; // from here on nobody sings alone for long
  const leapsAtEnd = (a, v, t, p) => v !== bass && t > plan.Tf && a.p > 0 && p > 0 && Math.abs(dOf(p) - dOf(a.p)) > 4; // over the held final the upper voices move quietly
  const lydian = T.name === 'lydian'; // here the flat is common: in falling lines, over F, as in the scores
  let ticket = 0;
  const start = { n: F.map((l) => ({ p: 0, s: 0, e: l[0].s, b: 0, c: 0, prev: null, r: 0, q: 0, k: 0, from: 0, lo: 999, hi: 0, fixed: true })), owed: Array(N).fill(0), next: Array(N).fill(0), cost: 0, sus: 0, six: 0, lone: -1, born: -1, ticket: ticket++ };
  const buckets = Array.from({ length: L + 1 }, (_, u) => []), put = (st) => { let t = L; for (const n of st.n) if (n.e < t) t = n.e; for (let u = st.born + 2 - (st.born & 1); u < t; u += 2) st.cost += u > entryStart ? still(u) : 0; buckets[t].push(st); };
  /** What a beat costs on which nobody strikes. */
  const entryStart = Math.min(...F.map((l) => l[0].s)) + 4, still = (t) => (t > plan.Tf ? 0.4 : closing.has(t) ? 0.8 : after.has(t) ? 5 : manner.still);

  /** A new note after `a` in voice v; its cost, or NONE. */
  function line(a, v, t, p, dur, fixed) {
    if (!a.p) return 0;
    const iv = dOf(p) - dOf(a.p), size = Math.abs(iv), old = a.prev?.p ? dOf(a.p) - dOf(a.prev.p) : 0, was = a.e - a.s;
    if (!singable(a.p, p, T) || (a.prev?.p && !smooth(a.prev.p, a.p, p, T) && !(fixed && plan.tune?.given))) return NONE; // the leaps of a real chorale stay as they are
    let c = [manner.repeat, 0, 1.2, 1.7, 2.3, 4, 9, 4][size]; if (size > 1) c *= manner.leap; if (plan.tune && t === last && size > 2 && v < N - 1) c += 9;
    if (size !== 1 && (dur === 1 || was === 1) && !fixed) { if (!(size === 0 && was === 1 && dur > 1) && !(manner.speech && (size === 0 || (was === 1 && t % 2 === 0) || inBlock(t)))) return NONE; }
    if (Math.abs(old) >= 4) { if (iv * old > 0) c += 3; else if (size === 0) c += 1.5; }
    else if (Math.abs(old) >= 2 && size >= 2) { if (iv * old > 0) c += 2.5; else c += 1.2; }
    else if (size >= 2 && iv * old > 0) c += 0.8;
    else if (Math.abs(old) >= 2 && iv * old > 0) c += 0.5;
    if (size >= 2 && was <= 2 && iv > 0 && a.s % 4 === 0) c += 0.5;
    // no tritone between turning points, none in three notes
    if (iv * old <= 0 && a.k && Math.abs(M[a.p] - M[a.from]) === 6) return a.k <= 3 ? NONE : 4;
    // to and fro, turning around few notes, the same summit again
    const b = a.prev; if (b?.p && b.p === p) { c += 0.45; if (b.prev?.p === a.p) c += 2.5; }
    if (size) { let x = a, seen = 0, others = 1, first = a.p; for (let i = 0; i < 6 && x?.p; i++, x = x.prev) { if (x.p === p) seen++; if (x.p !== first) others++; } if (seen > 1) c += 0.8 * (seen - 1); if (others < 3 && a.k !== undefined) c += 0.3; }
    if (iv * old > 0 && a.k >= 6) c += 1;
    if (iv * old > 0 && a.k >= 2 && a.k <= 4) c -= 0.25;
    return c;
  }
  function rhythm(a, t, dur) {
    const was = a.p ? a.e - a.s : 0, beat = t % 4;
    let c;
    if (dur === 1) { c = -0.12 * manner.short - (a.r > 1 && a.r < 7 ? manner.runs : 0); if (t % 2 === 0) { if (a.r >= 6) c += 1.5; if (!a.r) c += beat === 0 ? 0.85 : 0.3; if (a.r === 0 && was > 2) c += 0.2; } }
    else if (dur === 2) c = a.q >= 4 ? 0.35 * (a.q - 3) : a.q === 0 ? 0.05 : 0.15;
    else if (dur === 3) c = 0.75 + (a.prev && a.prev.e - a.prev.s === 3 ? 0.8 : 0);
    else if (dur === 4) c = (beat ? 0.9 : 0.75) + (was === 4 ? 0.25 : was > 4 ? 0.5 : 0);
    else if (dur === 6) c = (beat ? 2.2 : 1.9) * manner.long + (was >= 4 ? 0.8 : 0);
    else c = (t % 8 ? 3.4 : 2.6) * manner.long + (was >= 4 ? 1 : 0);
    return beat && dur > 2 ? c + manner.syncope : c;
  }
  const make = (a, v, t, p, dur, item) => {
    const iv = a.p ? dOf(p) - dOf(a.p) : 0, old = a.p && a.prev?.p ? dOf(a.p) - dOf(a.prev.p) : 0, on = iv * old > 0;
    return { p, s: t, e: t + dur, b: a.p ? a.b : t, c: a.p ? a.c + 1 : 1, prev: a, r: dur === 1 ? a.r + 1 : 0, q: dur === 2 ? a.q + 1 : 0, k: !a.p || !iv ? 0 : on ? a.k + 1 : 1, from: !a.p || !iv ? p : on ? a.from : a.p, lo: Math.min(a.lo, M[p]), hi: Math.max(a.hi, M[p]), fixed: Boolean(item && !item.any && !item.set), item };
  };
  /** Does a free note survive what the fixed parts will strike against it? */
  const survives = (p, v, t, dur) => { for (let w = 0; w < N; w++) if (w !== v) for (let u = t + 1; u < t + dur; u++) { const q = struck[w][u]; if (!q) continue; const r = REL[p * SIZE + q]; if (r === 5) return false; if (r === 4 && !(u % 4 === 0 && u - t >= 2 && (t + dur - u === 2 || t + dur - u === 1)) && u % 2 === 0) return false; } return !plan.tune || clean(p, v, t, t + dur); };
  const apart = plan.tune?.given ? 3 : 4; // the notes of a real tune cannot give way, so half a beat less must do
  /** Over a tune: no fixed note of another voice has the same letter with another sign, up to two quarters away. */
  const clean = (p, v, s, e) => { for (let w = 0; w < N; w++) if (w !== v) for (let u = Math.max(0, s - apart); u <= Math.min(L, e + apart); u++) { const q = struck[w][u]; if (q && q % 3 !== p % 3 && dOf(q) % 7 === dOf(p) % 7) return false; } return true; };

  /** Would the fixed notes k and k + 1 make two leaps on with p before them? (Only over a tune; other plans keep what they are used to.) */
  const blocked = (v, k, p) => { const a = F[v][k], b = F[v][k + 1]; return Boolean(b?.p) && b.s === a.e && !smooth(p, a.p, b.p, T); };

  /** All ways for voice v to go on at time t. */
  function moves(st, v, t) {
    const a = st.n[v], item = F[v][st.next[v]], owed = st.owed[v], out = [];
    const push = (p, dur, cost, it, step) => { const n = make(a, v, t, p, dur, it); if (n.hi - n.lo > 16 || M[p] < plan.limits[v][0] || M[p] > plan.limits[v][1]) return; out.push({ n, cost: cost + rng.next() * 0.7, step, owed: owed === 2 ? 3 : owed === 5 && p && a.p && dOf(p) - dOf(a.p) === -2 ? 6 : 0 }); };
    if (item && item.s === t) {
      if (item.rest) return owed || a.p % 3 === 2 ? out : [{ n: { p: 0, s: t, e: item.e, b: 0, prev: a, r: 0, q: 0, k: 0, from: 0, lo: a.lo, hi: a.hi, fixed: false, item }, cost: 0, step: 1, owed: 0 }];
      const durs = item.arrival ? [4, 6, 8, 2].filter((d) => { const nx = F[v][st.next[v] + 1]; return !nx || t + d <= (nx.first ? nx.s - 2 : nx.s); }) : [item.e - item.s];
      const ps = item.p ? [item.p] : []; if (!item.p) for (let d = wide[v][0]; d <= wide[v][1]; d++) for (const q of item.set ? [natural(d) - 1, natural(d), natural(d) + 1] : [natural(d)]) if (!item.set || item.set.has(q % 21)) ps.push(q);
      for (const p of ps) {
        if (a.p && !pays(owed, dOf(p) - dOf(a.p))) continue; if (!a.p && owed) continue; if (item.kind === 'last' && owed && Math.abs(dOf(p) - dOf(a.p)) !== 1) continue;
        if (manner.speech && a.p % 3 === 2 && dOf(p) - dOf(a.p) !== 1 && dOf(p) !== dOf(a.p)) continue;
        if (leapsAtEnd(a, v, t, p)) continue;
        let c = item.liberty ? 0 : line(a, v, t, p, durs[0], item.p > 0 && F[v][st.next[v] - 1]?.e === t); if (c >= NONE) continue;
        if (item.kind === 'last' && item.set && a.p) c += [0, 0, 3][Math.abs(dOf(p) - dOf(a.p))] ?? 7; // the last chord is reached by step
        if (item.any && v === bass && a.p && under.has(t)) c = [0.8, 0.5, 0.7, 0.3, 0.3, 1.5, 9, 1][Math.abs(dOf(p) - dOf(a.p))];
        for (const d of durs) push(p, d, (item.p ? 0 : c) + (item.arrival ? { 2: 0.4, 4: 0, 6: 0.6, 8: 0.9 }[d] : 0) + (item.p || a.p ? 0 : (manner.speech && a.prev?.p ? Math.abs(dOf(p) - dOf(a.prev.p)) : Math.abs(d ? dOf(p) - (comp[v][0] + comp[v][1]) / 2 : 0)) * 0.3), item, 1);
      }
      return out;
    }
    if (!a.p) { // after a breath: near the last note
      const from = a.prev; if (!from?.p) return out;
      for (const dur of [2, 4, 3]) for (let d = Math.max(wide[v][0], dOf(from.p) - 3); d <= Math.min(wide[v][1], dOf(from.p) + 4); d++) { const p = natural(d); if (REL[p * SIZE + from.p] !== 5 && REL[p * SIZE + from.p] !== 4 && survives(p, v, t, dur)) push(p, dur, 0.3 + Math.abs(d - (comp[v][0] + comp[v][1]) / 2) * 0.15 + (dur === 3 ? 0.4 : 0), null, 0); }
      return out;
    }
    const end = item ? item.s : L, room = end - t - (item?.first ? 2 : 0), was = a.e - a.s;
    if (item?.first && end - t <= 2 * (plan.tune && item.kind !== 'motif' ? 6 : manner.rest[1]) && end - t >= 2 && !owed && (was >= manner.close || (a.item?.arrival && was >= manner.arrival)) && t % 2 === 0 && a.c > 2) { // the phrase is over: rest until the entry
      const old = a.prev?.p ? Math.abs(dOf(a.p) - dOf(a.prev.p)) : 0, rest = { p: 0, s: t, e: end, b: 0, prev: a, r: 0, q: 0, k: 0, from: 0, lo: a.lo, hi: a.hi, fixed: false };
      const up = a.prev?.p ? dOf(a.p) - dOf(a.prev.p) : 0, stop = full.has(a.s) ? 0 : (leaves(t) ? 7 : 0) + (up === 1 ? 1.2 : 0) + (up > 0 && summit(a) ? 5 : 0) + (old > 1 ? 0.3 : 0);
      out.push({ n: rest, cost: stop + manner.restCost[end - t], step: 0, owed: 0 });
    }
    if (manner.breath && !owed && t % 2 === 0 && was >= manner.close && end - t >= manner.breathRoom && a.c > 2 && t - a.b >= manner.breath && !inBlock(t)) for (const pause of manner.pauses) out.push({ n: { p: 0, s: t, e: t + pause, b: 0, prev: a, r: 0, q: 0, k: 0, from: 0, lo: a.lo, hi: a.hi, fixed: false }, cost: 1.2 + (leaves(t) ? 7 : 0) + (a.prev?.p && dOf(a.p) > dOf(a.prev.p) ? summit(a) ? 5 : 1.2 : 0) - Math.min(3, (t - a.b - manner.breath) * 0.08), step: 0, owed: 0 });
    if (room <= 0) return out;
    if (item?.first && room < 1) return out;
    const odd = t % 2, low = Math.max(wide[v][0], dOf(a.p) - 7), high = Math.min(wide[v][1], dOf(a.p) + 7), mid = (comp[v][0] + comp[v][1]) / 2, within = [];
    for (let d = low; d <= high; d++) if (pays(owed, d - dOf(a.p))) for (let x = d % 7 === T.fa ? -1 : 0; x <= 0; x++) if (singable(a.p, natural(d) + x, T)) within.push(natural(d) + x); // what the voice can sing at all, whatever the length
    for (const dur of LENGTHS) {
      if (dur > room || (odd && dur !== 1) || (dur === 8 && t % 4)) continue;
      if (t % 2 === 0 && was === 1 && a.s % 2 === 0) continue;
      if (owed === 1 && dur === 3) continue; if (owed === 2 && dur !== 1) continue; if ((owed === 3 || owed === 6) && dur < 2) continue;
      if (dur === 1 && !odd && t + 2 > end) continue; if (dur === 3 && t + 4 > end) continue; // the short partner must find its place
      const cr = rhythm(a, t, dur), left = end - t - dur;
      for (const p of within) {
        const d = dOf(p), x = p - natural(d), iv = d - dOf(a.p); if (leapsAtEnd(a, v, t, p)) continue;
        let c = line(a, v, t, p, dur, false); if (c >= NONE) { if (!(owed === 5 && iv === -2)) continue; c = 0.6; }
        if (a.p % 3 === 0 && iv > 0) continue; if (x) c += !lydian ? 3 : iv <= 0 ? 0.1 : 1; else if (lydian && d % 7 === T.fa && iv < 0) c += 0.8; if (a.p % 3 === 2 && iv !== 1) continue;
        c += cr + Math.max(0, Math.abs(d - mid) - 4) * 0.35;
        if (item?.p && !item.first) { // on the way to a fixed note
          const dd = Math.abs(dOf(item.p) - d); if (left === 0) { if (!singable(p, item.p, T) || (dur === 1 && dd !== 1)) continue; if (plan.tune && blocked(v, st.next[v], p)) continue; if (dd === 0) c += 1.5; } else c += Math.max(0, dd - left / 2 - 1) * 1.2;
        } else if (item?.first && left === 2 && dur < manner.close) continue; // a phrase ends on a long note
        if (!survives(p, v, t, dur)) continue;
        push(p, dur, c, null, 0);
      }
    }
    return out;
  }
  /** Is the note the highest of its phrase so far? */
  const summit = (a) => { for (let i = 0, x = a.prev; i < 8 && x?.p; i++, x = x.prev) if (M[x.p] > M[a.p]) return false; return true; };
  const at = (n, u) => { while (n && n.s > u) n = n.prev; return n?.p ?? 0; };

  const altered = (p, q) => p > 0 && q > 0 && p % 3 !== q % 3 && dOf(p) % 7 === dOf(q) % 7;
  /** Over a tune: no false relation with what sounded up to two quarters ago; in one voice only c, d, c sharp and the like. */
  const related = (st, v, t, p) => { if (p > 0) for (let w = 0; w < N; w++) for (let q = st.n[w]; q && q.e >= t - apart; q = q.prev) if (altered(p, q.p) && (w !== v || !(q.p % 3 && p % 3))) return true; return false; };

  /** Judges the sound at time t; sets what the voices owe. Returns the cost, or NONE. */
  function judge(st, t) {
    const n = st.n; let low = -1, sounding = 0, hits = 0, c = 0, lowWas = -1, lowM = 999;
    for (let v = 0; v < N; v++) { if (n[v].p) { sounding++; if (n[v].s === t) hits++; if (low < 0 || M[n[v].p] <= M[n[low].p]) low = v; } const w = n[v].s === t ? n[v].prev?.p ?? 0 : n[v].p; if (w && M[w] <= lowM) { lowM = M[w]; lowWas = v; } }
    if (manner.lone && t > entered) { if (st.lone >= 0 && t - st.lone >= manner.lone) return NONE; st.lone = sounding !== 1 ? -1 : st.lone < 0 ? t : st.lone; }
    if (!sounding && plan.silent?.has(t)) return 0;
    if (plan.ground?.t === t && dOf(n[low].p) % 7 !== plan.ground.letter) return NONE; // the first two voices stand on the final
    if (manner.speech) { let raised = 0; for (const x of n) if (x.p % 3 === 2) raised++; if (raised > 1) return NONE; }
    if (!sounding) return plan.points.some((p) => p.kind === 'block' && p.start > t && p.start - t <= manner.hush) ? 1 : NONE; // a full stop only before a passage in chords
    if (t > manner.unbroken && !inBlock(t) && !n.some((x) => x.p && (x.s < t || x.prev?.p))) return NONE; // nor does everybody else end where a voice enters
    if (t === last && low !== N - 1) return NONE; // the last chord stands on the bass
    const base = low >= 0 ? M[n[low].p] : 0, strong = t % 4 === 0; let susp = false;
    for (let i = 0; i < N; i++) if (n[i].p) for (let j = i + 1; j < N; j++) if (n[j].p) {
      const a = n[i], b = n[j], A = a.s === t, B = b.s === t, r = REL[a.p * SIZE + b.p];
      if (r === 5) return NONE;
      if (r === 4 || (r === 3 && (M[a.p] === base || M[b.p] === base))) {
        if (A && B) return NONE;
        if (!A && !B) { if (r === 3 && lowWas !== low) return NONE; continue; }
        const xi = A ? i : j, yi = A ? j : i, x = n[xi], y = n[yi];
        if (strong && dOf(y.p) - 1 !== dOf(x.p) && t - y.s >= 2 && x.e - t >= 2 && y.s % 2 === 0 && st.owed[yi] < 3 && ((y.e === t + 2 && !y.item?.any) || (y.e === t + 1 && !y.fixed))) { st.owed[yi] = y.e === t + 2 ? 1 : 2; susp = true; for (let w = 0; w < N; w++) if (w !== yi && w !== low && n[w].p && dOf(n[w].p) % 7 === (dOf(y.p) - 1) % 7) c += 1.5; if (yi === low) c += manner.lowSuspended; else if (r === 3) c -= manner.fourth; }
        else {
          const from = x.prev; if (!from?.p || st.owed[xi] === 3 || st.owed[xi] === 1) return NONE;
          const iv = dOf(x.p) - dOf(from.p); if (Math.abs(iv) !== 1) return NONE;
          if (t % 2 === 1) { if (x.e !== t + 1) return NONE; st.owed[xi] = iv > 0 ? 4 : 5; }
          else if (t % 4 === 2 && x.e === t + 2 && iv === -1 && from.e - from.s >= 2 && !x.fixed) { if (st.owed[xi] !== 7) c += 3; st.owed[xi] = 7; } else return NONE;
        }
      } else if (A && B) {
        const pa = a.prev, pb = b.prev;
        if (pa?.p && pb?.p && pa.p !== a.p && pb.p !== b.p) {
          const same = (dOf(a.p) - dOf(pa.p)) * (dOf(b.p) - dOf(pb.p)) > 0;
          if (r === 1 || r === 2) {
            if (REL[pa.p * SIZE + pb.p] === r) return NONE;
            if (same) { const la = Math.abs(dOf(a.p) - dOf(pa.p)), lb = Math.abs(dOf(b.p) - dOf(pb.p)); if (M[a.p] === M[b.p]) return NONE; if (la > 1 && (lb > 1 || i === 0 && j === N - 1 && !(plan.tune && goal.has(t)) && !plan.fifths?.has(t))) return NONE; c += la > 1 || sounding < 3 ? 2 : 0.7; if (r === 1 && REL[pa.p * SIZE + pb.p] === 3) c += 2; }
          } else if (same && Math.abs(dOf(a.p) - dOf(pa.p)) > 2 && Math.abs(dOf(b.p) - dOf(pb.p)) > 2) c += 1.5;
        }
      }
      if ((r === 1 || r === 2) && t % 2 === 0 && t >= 2 && (A || B)) { // from beat to beat, behind short notes
        const p2 = at(a, t - 2), q2 = at(b, t - 2); if (p2 && q2 && p2 !== a.p && q2 !== b.p && REL[p2 * SIZE + q2] === r) return NONE;
      }
      if (strong && r === 3 && sounding > 2 && Math.abs(M[a.p] - M[b.p]) % 12 === 6) c += manner.tritone;
      if (t % 2 === 0) {
        const gap = dOf(a.p) - dOf(b.p);
        if (gap < 0) { c += 0.35 - gap * 0.12; if (j === N - 1) c += 0.8; } else if (gap === 0) c += A && B ? 2 : 0.8;
        if (j === i + 1 && gap > (j === N - 1 ? 12 : 8)) c += (gap - (j === N - 1 ? 12 : 8)) * 0.4;
      }
      // no cross relation between neighbours in time
      if (A || B) { const z = A ? a : b, o = A ? b : a, p0 = o.s === t ? o.prev?.p : o.p; if (p0 && dOf(p0) % 7 === dOf(z.p) % 7 && p0 % 3 !== z.p % 3) return NONE;
        if (!plan.tune) for (let q = o; q?.p && q.e >= t - 1; q = q.prev) if (dOf(q.p) % 7 === dOf(z.p) % 7 && q.p % 3 !== z.p % 3) { c += 6; break; } }
    }
    if (t % 2 === 0) {
      let third = 0, fifth = 0, sixth = 0, other = 0; const lowD = dOf(n[low].p);
      for (let v = 0; v < N; v++) if (n[v].p) { const g = mod7(dOf(n[v].p) - lowD); if (g === 2) third++; else if (g === 4) fifth++; else if (g === 5) sixth++; else if (g) other++; }
      if (sounding > 2 && !other) st.six = sixth && !fifth ? st.six + 1 : 0;
      if (sounding > 2) { if (!other) c += manner.chords * (third && fifth && !sixth ? -0.6 : sixth && third ? (N === 3 ? 1.5 : 1.2) * manner.sixth + 0.6 * (st.six - 1) : third || sixth ? (N === 3 ? 2.1 : 1.6) : N === 3 ? 3.4 : 2.6); if (third > 2) c += 1; if (fifth > 2 || sixth > 2 || sounding - third - fifth - sixth - other > 2) c += 3; if (!third && !fifth && !sixth && !other) c += 4; else if (N > 3 && !other && (third > 0) + (fifth > 0) + (sixth > 0) < 2) c += manner.empty; if (t === last && !third) c += fifth ? manner.openEnd : 20; }
      else if (sounding === 2 && !third && !sixth && !other) c += t === last ? 0 : 0.7;
      if (full.has(t) && !third) c += 6;
      if (inBlock(t)) {
        c += (N - hits) * 0.7; const want = under.get(t); if (want !== undefined && lowD % 7 !== want) c += 1.5; if (want !== undefined && sixth) c += 1.2;
        if (want !== undefined) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (n[i].p && n[j].p && Math.abs(M[n[i].p] - M[n[j].p]) % 12 === 6) c += 6;
        if (manner.fullCalls && sounding > 2 && !(third && fifth && !sixth)) c += third && fifth ? 0 : manner.fullCalls;
        if (opens.has(t) && (sixth || other || !third || (plan.tune && !fifth))) { if (plan.tune) return NONE; c += 60; }
      }
      else {
        if (!hits) c += still(t); else if (hits === sounding && sounding > 1 && !closing.has(t)) c += sounding > 2 ? manner.together : 0.35 * manner.together;
        if (entryAt.has(t) && sounding > 1 && hits === sounding) c += sounding > 2 ? 6 : 2.4;
      }
      const g = goal.get(t); if (g?.aside) c += lowD % 7 === g.letter ? 6 : 0; else if (g && lowD % 7 !== g.letter) c += g.weight; // a close on another bass is evaded: seldom, and not the first
      if (susp) { const wait = t - st.sus; c -= wait >= 12 ? manner.suspension * Math.min(1.6, wait / 24) : 0; if (wait < 8) c += 1.6; st.sus = t; }
      if (sounding < 3 && plan.company?.has(t)) c += manner.company * (3 - sounding);
      if (sounding === 1 && t > 24 && t < last) c += manner.alone;
    } else if (hits > 2) c += 0.5;
    return c;
  }

  if (resume) for (const st of resume.states) { // what has been added must leave room for the notes that are still sounding
    if (st.n.every((n, v) => { const item = F[v][st.next[v]]; return !item || n.e <= item.s - (item.first && n.p ? 2 : 0); })) { let t = L; for (const n of st.n) if (n.e < t) t = n.e; buckets[t].push({ ...st, ticket: ticket++ }); }
  } else put(start);
  let open = null;
  let nodes = 0, done = null, stuck = 0, turns = 0, room = width, wideUntil = 0;
  for (let t = resume?.cut ?? 0; t <= L; t++) {
    if (t === cut) open = { cut, states: buckets.slice(t).flat().sort((a, b) => a.cost - b.cost || a.ticket - b.ticket).slice(0, 1200) };
    if (t === until) { const all = buckets.slice(t).flat(); if (all.length || turns >= again || cut >= 0) return { lines: null, open: all.length ? open : null, reached: all.length > 0, buckets, cost: all.reduce((a, st) => Math.min(a, st.cost), NONE), stuck, nodes }; }
    const list = buckets[t];
    if (!list.length) { // a dead end: go back three bars and look around more widely
      if (t < Math.min(L, until < 0 ? L : until) || turns >= again) continue;
      const from = Math.max(resume?.cut ?? 0, stuck - 16 - 8 * turns); turns++; room = width * 2.5; wideUntil = stuck + 4;
      for (let u = from; u <= L; u++) buckets[u] = buckets[u].filter((st) => st.born < from);
      t = from - 1; continue;
    }
    if (t > wideUntil) room = width; if (plan.tune && t >= 60) buckets[t - 60] = [];
    list.sort((a, b) => a.cost - b.cost || a.ticket - b.ticket);
    if (t === L) { done = list[0]; break; }
    // keep the best, but not many that differ only in the past
    const seen = new Map(), kept = []; stuck = t;
    for (const st of list) {
      let k = 0; for (let v = 0; v < N; v++) k = (Math.imul(k, 1000003) + st.n[v].p * 512 + st.n[v].e * 7 + st.owed[v]) | 0;
      const m = seen.get(k) ?? 0; if (m >= 2) continue; seen.set(k, m + 1); kept.push(st); if (kept.length >= room) break;
    }
    for (const st of kept) {
      const due = []; for (let v = 0; v < N; v++) if (st.n[v].e === t) due.push(v);
      const cap = caps[due.length - 1], options = due.map((v) => { const all = moves(st, v, t), m = plan.tune ? all.filter((x) => !related(st, v, t, x.n.p)) : all; m.sort((a, b) => a.cost - b.cost); return m.length > cap ? spread(m, cap) : m; });
      if (options.some((o) => !o.length)) continue;
      const order = due.map((_, i) => i).sort((a, b) => options[a].length - options[b].length || due[b] - due[a]), chosen = [];
      const go = (k, cost) => {
        if (k === order.length) {
          nodes++;
          const n = st.n.slice(), owed = st.owed.slice(), next = st.next.slice(); order.forEach((o, i) => { const v = due[o], m = chosen[i]; n[v] = m.n; owed[v] = m.owed; next[v] += m.step; });
          const s = { n, owed, next, cost: 0, sus: st.sus, six: st.six, lone: st.lone, born: t, ticket: ticket++ }, c = judge(s, t); if (c >= NONE) return; s.cost = st.cost + cost + c; put(s); return;
        }
        for (const m of options[order[k]]) {
          let ok = true; if (m.n.p) for (const o of chosen) if (o.n.p && (REL[o.n.p * SIZE + m.n.p] >= 4 || (plan.tune && altered(o.n.p, m.n.p)))) { ok = false; break; }
          if (!ok) continue; chosen.push(m); go(k + 1, cost + m.cost); chosen.pop();
        }
      };
      go(0, 0);
    }
  }
  if (!done) return { lines: null, stuck, buckets, nodes };
  const lines = done.n.map((n) => { const out = []; for (let x = n; x; x = x.prev) if (x.e > x.s) out.push(x); return out.reverse(); });
  const bars = new Set(); // no bar returns in all voices
  for (let t = 0; t < L; t += 8) { const k = lines.map((l) => l.filter((n) => n.p && n.s >= t && n.s < t + 8).map((n) => `${n.s - t}.${n.p}`)).join('|'); if (k.length > 12 && bars.has(k)) return { lines: null, stuck: t, nodes }; bars.add(k); }
  return { lines, cost: done.cost, nodes };
}
/** The best few, but not all with the same pitch or the same length. */
function spread(m, cap) {
  const out = [], count = new Map();
  for (const x of m) { const k = x.n.p, l = -(x.n.e - x.n.s); if ((count.get(k) ?? 0) >= 2 || (count.get(l) ?? 0) >= Math.ceil(cap / 2)) continue; count.set(k, (count.get(k) ?? 0) + 1); count.set(l, (count.get(l) ?? 0) + 1); out.push(x); if (out.length === cap) break; }
  return out;
}
