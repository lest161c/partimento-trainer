// A phrase woven from several building blocks: the line leaves one block and goes on in another where both stand on the same harmony and the voices meet.
import { dia, midi } from '../shared/pitch.js';

const mod = (n, m) => ((n % m) + m) % m, high = (p, o) => ({ ...p, octave: p.octave + o }), same = (a, b) => a.step === b.step && a.alter === b.alter;
const at = (v, t) => v.findLast((n) => n.t <= t + 1e-6);
/** What sounds on a beat, and just before the next one. */
function beats(x) {
  return x.beatList ??= Array.from({ length: x.beats }, (_, i) => Object.fromEntries(['S', 'A', 'B'].map((v) => { const n = at(x[v], i), e = at(x[v], i + 0.99); return [v, { on: n.p, held: n.t < i - 1e-6 || n.tie, off: e.p }]; })));
}
/** A seventh or a ninth over a rest sounds like another voice. */
const astray = (x, i) => ((x.stray ??= Array.from({ length: x.beats }, (_, k) => (['S', 'A'].some((v) => x[v].some((n, q) => { const was = q > 1 && !x[v][q - 1].p && x[v][q - 2].p; return n.p && was && n.t >= k && n.t < k + 1 && Math.abs(dia(n.p) - dia(was)) > 5 && Math.abs(dia(n.p) - dia(was)) !== 7; })) ? 9 : 0)))[i] ?? 0);
/** A voice that leaps an octave gives away height before the climax; one that falls so far loses it afterwards. */
const restless = (x, i) => ((x.wild ??= Array.from({ length: x.beats }, (_, k) => (['S', 'A'].some((v) => x[v].some((n, q) => q && n.p && x[v][q - 1].p && n.t >= k && n.t < k + 1 && (x.job === 'climax' ? dia(x[v][q - 1].p) - dia(n.p) >= 6 : Math.abs(dia(n.p) - dia(x[v][q - 1].p)) >= 7))) ? (x.job === 'climax' ? 3 : 1.8) : 0)))[i] ?? 0);
const key = (x) => `${x.key.tonic.step}${x.key.tonic.alter}${x.key.mode}`;
const perfect = (x, y) => { const [a, b] = midi(x) >= midi(y) ? [x, y] : [y, x], m = mod(midi(a) - midi(b), 12); return m === 7 ? 5 : m === 0 ? 8 : 0; };
const chordAt = (x, i) => x.chords[2 * i], movement = (x) => x.from.replace(/, bars.*/, '');

/** May this note of a chord be left by any step? Root, third and perfect fifth may; a seventh, a suspension or a diminished fifth may not. */
export const rests = (chord, p) => chord.slice(0, 3).some((t, k) => same(t, p) && !(k === 2 && mod(midi({ ...t, octave: 4 }) - midi({ ...chord[0], octave: 4 }), 12) !== 7));

/** After a climb made by rule the cadence may come in over a bass that falls a third or rises a step as well, as long as no dominant is left hanging and no note turns into its own neighbour. */
const onward = (was, comes) => { const up = mod(dia({ ...comes[0], octave: 4 }) - dia({ ...was[0], octave: 4 }), 7), dominant = was.length > 3 || mod(midi({ ...was[1], octave: 4 }) - midi({ ...was[0], octave: 4 }), 12) === 4; return (up === 1 || (up === 5 && !(dominant && was.length > 3))) && !was.some((p) => comes.some((q) => q.step === p.step && q.alter !== p.alter)); };

/** The cost of leaving block x before its beat i for beat j of block y; null where it cannot be. */
function join(x, i, oU, oB, y, j) {
  const last = beats(x)[i - 1], next = beats(y)[j], was = x.chords[2 * i - 1], due = i < x.beats ? chordAt(x, i) : null, comes = chordAt(y, j); let c = 0;
  if (mod(x.at + i - y.at - j, 2)) return null; if (mod(x.at + i - y.at - j, 4)) c += 0.4;
  const falls = mod(dia({ ...comes[0], octave: 4 }) - dia({ ...was[0], octave: 4 }), 7) === 3; // a fifth down
  if (due && same(due[0], comes[0]) && same(due[1], comes[1])) c += 0; else if (falls && same(was[0], comes[0]) === false) c += 0.8; else if (x.made && onward(was, comes)) c += 1; else return null;
  const out = {}, after = [];
  for (const [v, o] of [['S', oU], ['A', oU], ['B', oB]]) {
    const p = last[v].off && high(last[v].off, o), q = next[v].on; if (!q) { if (v === 'B' || (p && !rests(was, p))) return null; c += 0.5; const soon = y[v].find((n) => n.p && n.t >= j)?.p, sung = p ?? x[v].findLast((n) => n.p && n.t < i)?.p; if (soon && sung) after.push([v, p ?? high(sung, o), soon]); continue; }
    if (!p) { if (next[v].held) return null; const sung = x[v].findLast((n) => n.p && n.t < i)?.p; if (sung) after.push([v, high(sung, o), q]); continue; }
    const near = [-3, -2, -1, 0, 1, 2, 3].reduce((a, k) => (Math.abs(midi(high(q, k)) - midi(p)) < Math.abs(midi(high(q, a)) - midi(p)) ? k : a), 0); out[v] = { p, q, near };
  }
  const nU = out.S ? out.S.near : out.A ? out.A.near : null; if (nU === null || !out.B) return null; const nB = out.B.near;
  const moved = {};
  for (const [v, o] of [['S', nU], ['A', nU], ['B', nB]]) {
    if (!out[v]) continue; const { p } = out[v], q = high(out[v].q, o), d = dia(q) - dia(p), m = midi(q) - midi(p); moved[v] = [p, q];
    if (next[v].held && m !== 0) return null;
    if (v === 'B') { c += Math.abs(d) > 4 ? 0.8 : 0; if ([6, -6, 10, 11, -10, -11].includes(m)) c += 1.2; continue; }
    if (!rests(was, p) && !(d === -1 || m === 0)) return null; // a suspension or seventh comes down
    if (d === 0 && m !== 0) return null; if (Math.abs(d) === 1 && Math.abs(m) === 3) return null;
    if (Math.abs(d) > 4) return null; if (x.made && v === 'S') c += Math.max(0, Math.abs(d) - 1); c += Math.abs(d) <= 1 ? 0 : Math.abs(d) === 2 ? 0.6 : Math.abs(d) === 3 ? 1.5 : 2.5;
  }
  for (const [v, p, q] of after) { const d = Math.abs(dia(high(q, v === 'B' ? nB : nU)) - dia(p)); if (d > 7) return null; c += d > 5 ? 3 : d > 4 ? 1 : 0; } // after a rest a voice goes on from where it was
  for (const [v, w] of [['S', 'A'], ['S', 'B'], ['A', 'B']]) { const a = moved[v], b = moved[w]; if (a && b && midi(a[0]) !== midi(a[1]) && midi(b[0]) !== midi(b[1]) && perfect(a[1], b[1]) && perfect(a[0], b[0]) === perfect(a[1], b[1])) return null; }
  return { c, oU: nU, oB: nB };
}

/** All ways out of block x before beat i, worked out once (octaves counted from where x stands). */
function exits(x, i, pool) {
  const all = pool.exits ??= new Map(), k = `${x.id}|${key(x)}|${i}`; let list = all.get(k);
  if (!list) { list = []; for (const y of pool) for (let j = 0; j < y.beats - 2; j++) { if (y.id === x.id && key(y) === key(x) && j === i) continue; const q = join(x, i, 0, 0, y, j); if (q) list.push({ y, j, q, own: movement(y) === movement(x) ? 1.2 : 0, far: key(y) === key(x) ? 0 : 1.4 }); } list = list.sort((a, b) => a.q.c + a.own + a.far - b.q.c - b.own - b.far).slice(0, 45); all.set(k, list); }
  return list;
}

/**
 * @param pool blocks carried into the keys allowed here
 * @param starts [{x, i, c}] where the phrase may begin; ends (x) => may it close with the end of this block?
 * @param keep beats of the beginning that stay together (the theme)
 * @param crown the highest note of the climb that leads: what follows stays under it, but in the same octave
 * @param room so many semitones at most may the rest go over the lead
 * @param lead the beginning as it is already known, beat by beat: [{x, i, oU, oB}], a theme that returns. It replaces starts.
 */
export function splice({ pool, starts, ends, lo, hi, keep = 3, tail = 4, longest = 8, peak = false, used = new Map(), mood = {}, lead = null, crown = 0, room = null, rng }) {
  const known = pool.number ??= new Map(pool.map((x, k) => [x, k])), number = { get: (x) => known.get(x) ?? pool.length }, taste = pool.map((x) => Array.from({ length: x.beats }, () => 1.6 * rng.next())), fancy = (x, i) => taste[number.get(x)][i];
  const wear = pool.map((x) => Array.from({ length: x.beats }, (_, i) => (used.get(`${x.id}:${i}`) ?? 0) * 2.5 + restless(x, i) + astray(x, i))), worn = (x, i) => wear[number.get(x)]?.[i] ?? 0, top = (x) => x.top ??= (() => { const l = [...x.S, ...x.A].filter((n) => n.p), m = Math.max(...l.map((n) => midi(n.p))); return Math.floor(l.find((n) => midi(n.p) === m).t); })();
  let ceiling = 0; const under = (x, i, oU) => { if (!crown && !ceiling) return 0; const l = x.heights ??= Array.from({ length: x.beats }, (_, k) => { const at = (v) => x[v].filter((n) => n.p && n.t < k + 1 && n.t + n.len > k).map((n) => midi(n.p)); return { top: Math.max(0, ...at('S'), ...at('A')), S: Math.max(0, ...at('S')) }; }), { top: m, S } = l[i], h = 12 * oU; return m && m + h > (crown || ceiling) ? Infinity : !crown ? 0 : (m + h === crown ? 1.5 : 0) + (S ? 0.3 * Math.max(0, crown - 10 - S - h) : 0); };
  let layer = new Map(); const done = [];
  const sign = (x, i, oU, oB, run, peak, cuts) => ((((((number.get(x) * 40 + i) * 9 + oU + 4) * 9 + oB + 4) * 13 + Math.min(run, 12)) * 2 + (peak ? 1 : 0)) * 2 + (cuts ? 1 : 0));
  const put = (map, s) => { const k = sign(s.x, s.i, s.oU, s.oB, s.run, s.peak, s.cuts), old = map.get(k); if (!old || old.c > s.c) map.set(k, s); };
  const seen = (s, x, i) => { for (let q = s; q; q = q.prev) if (q.x.id === x.id && q.i === i) return true; return false; };
  for (const { x, i, c } of starts) put(layer, { x, i, oU: 0, oB: 0, run: 1, peak: x.job === 'climax' && top(x) === i, cuts: 0, c: c + worn(x, i), prev: null });
  let from = 1;
  if (lead) {
    let s = null; for (const { x, i } of lead) { // in another key the octaves of two blocks may lie otherwise
      const on = !s || (s.x === x && s.i === i - 1), q = on ? null : join(s.x, s.i + 1, 0, 0, x, i); if (!on && !q) break; const oU = (s?.oU ?? 0) + (q?.oU ?? 0), oB = (s?.oB ?? 0) + (q?.oB ?? 0);
      s = { x, i, oU, oB, run: s && on ? s.run + 1 : 1, peak: Boolean(x.made), cuts: (s?.cuts ?? 0) + (on ? 0 : 1), c: 0, prev: s, n: (s?.n ?? 0) + 1 }; }
    from = s.n; if (room !== null) ceiling = Math.max(...lead.slice(0, from).map((_, k) => { let q = s; while (q.n > k + 1) q = q.prev; return Math.max(0, ...q.x.S.filter((n) => n.p && n.t < q.i + 1 && n.t + n.len > q.i).map((n) => midi(n.p))) + 12 * q.oU; })) + room;
    layer = new Map(); put(layer, s);
  }
  for (let n = from; n <= hi; n++) {
    const next = new Map();
    for (const s of layer.values()) {
      const i = s.i + 1;
      if (i === s.x.beats) { if (n >= lo && s.run >= tail && s.cuts && ends(s.x) && (!peak || s.peak)) done.push({ ...s, c: s.c + (crown ? 0.5 * Math.max(0, n - from - 8) : 0.15 * Math.abs(n - (lo + hi) / 2)) + (crown ? 0.8 * Math.max(0, crown - 13 - midi(s.x.to.S) - 12 * s.oU) + (mood[`close ${s.x.id}`] ??= (s.x.rule ? 4 : 0) + 7 * rng.next()) : (mood[`end ${s.x.id}`] ??= 4 * rng.next())), n }); }
      else { const more = s.run >= longest && !(s.x.job === 'climax' && ends(s.x) && s.run < longest + 4) && !s.x.made ? 3 : 0; put(next, { ...s, i, run: s.run + 1, peak: s.peak || (s.x.job === 'climax' && top(s.x) === i), c: s.c + worn(s.x, i) + more + (s.x.made ? 0 : under(s.x, i, s.oU)), prev: s }); }
      if (s.run < (s.cuts ? 3 : keep)) continue;
      for (const { y, j, q, own, far } of exits(s.x, i, pool)) {
        const c = s.c + 0.7 + q.c + own + fancy(y, j) + (mood[y.id] ?? 0) + worn(y, j) + far + under(y, j, s.oU + q.oU), old = next.get(sign(y, j, s.oU + q.oU, s.oB + q.oB, 1, s.peak || (y.job === 'climax' && top(y) === j), 1));
        if (c === Infinity || (old && old.c <= c) || seen(s, y, j)) continue;
        put(next, { x: y, i: j, oU: s.oU + q.oU, oB: s.oB + q.oB, run: 1, peak: s.peak || (y.job === 'climax' && top(y) === j), cuts: s.cuts + 1, c, prev: s });
      }
    }
    layer = new Map([...next].sort((a, b) => a[1].c - b[1].c).slice(0, 300));
  }
  for (const end of done.sort((a, b) => a.c - b.c)) { const part = build(end); if (part) return part; }
  return null;
}
/** The path as one block. */
function build(end) {
  const path = []; for (let s = end; s; s = s.prev) path.unshift(s); const ids = new Set(path.map((s) => `${s.x.id}:${s.i}`)); if (ids.size < path.length) return null;
  const runs = []; path.forEach((s, t) => { const r = runs.at(-1); if (r && r.x === s.x && r.i + r.len === s.i) r.len++; else runs.push({ x: s.x, i: s.i, len: 1, t, oU: s.oU, oB: s.oB }); });
  const out = { S: [], A: [], B: [] }, chords = [];
  for (const r of runs) {
    for (const [v, o] of [['S', r.oU], ['A', r.oU], ['B', r.oB]]) for (const n of r.x[v]) {
      const a = Math.max(n.t, r.i), b = Math.min(n.t + n.len, r.i + r.len); if (b <= a + 1e-6) continue;
      const p = n.p && high(n.p, o), last = out[v].at(-1), t = r.t + a - r.i, tie = Boolean(p && last?.p && midi(last.p) === midi(p) && (n.tie || n.t < r.i));
      if (!p && last && !last.p) last.len += b - a; else out[v].push({ t, len: b - a, p, tie });
    }
    chords.push(...r.x.chords.slice(2 * r.i, 2 * (r.i + r.len)));
  }
  const x = end.x; return { ...out, chords, beats: path.length, at: path[0].x.at + path[0].i, key: x.key, to: { S: high(x.to.S, end.oU), A: high(x.to.A, end.oU), B: high(x.to.B, end.oB) }, runs: runs.map((r) => ({ t: r.t, id: r.x.id, from: r.x.from, i: r.i, len: r.len, key: r.x.key, ...(r.x.cell ? { cell: r.x.cell } : {}) })), units: path.map((s) => `${s.x.id}:${s.i}`), path: path.map(({ x, i, oU, oB }) => ({ x, i, oU, oB })) };
}
