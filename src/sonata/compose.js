// A slow sonata movement from building blocks: theme, theme in the near key, tightening, climax and cadence, the theme at home again.
import { degreePc, dia, midi, withOctave } from '../shared/pitch.js';
import { climbsIn, closesIn } from './climb.js';
import { finish } from './finish.js';
import { mod, poolOf, within } from './keys.js';
import { parallels, perfect, sounding } from './lines.js';
import { rests, splice } from './splice.js';

/** What each phrase does. rel: its key; start: kinds of block it may begin with; goal: key of its close; keys: where it may pass through. */
const OPEN = { job: 'theme', lo: 10, hi: 12 }, RISE = { job: 'climax', start: ['chain', 'climax'], lo: 14, hi: 28, peak: true, climb: true }, HOME = { job: 'return', lo: 12, hi: 20 };
const answer = (rel, lo, hi) => ({ job: 'answer', rel, lo, hi }), chain = (goal) => ({ job: 'chain', start: ['chain'], goal, lo: 8, hi: 16 });
/** A long piece has two waves: the first climbs in a near key and closes there, the theme is heard in that key, the second climbs higher. */
const wave = (goal) => ({ job: 'chain', start: ['chain', 'climax'], goal, lo: 14, hi: 20, climb: true }), once = (rel) => ({ ...answer(rel, 8, 14), more: ['farewell'] });
const COURSES = {
  minor: { 12: [[OPEN, RISE, HOME]], 16: [[OPEN, answer('III', 10, 14), RISE, HOME], [OPEN, answer('III', 10, 14), RISE, HOME], [OPEN, chain('iv'), RISE, HOME], [OPEN, chain('III'), RISE, HOME]], 24: ['iv', 'iv', 'v'].map((k) => [OPEN, answer('III', 10, 14), wave(k), once(k), RISE, HOME]) },
  major: { 12: [[OPEN, RISE, HOME]], 16: [[OPEN, answer('V', 10, 14), RISE, HOME], [OPEN, answer('V', 10, 14), RISE, HOME], [OPEN, chain('vi'), RISE, HOME], [OPEN, chain('ii'), RISE, HOME]], 24: ['vi', 'ii', 'IV'].map((k) => [OPEN, answer('V', 10, 14), wave(k), once(k), RISE, HOME]) },
};
const PASSING = { minor: ['i', 'iv', 'III'], major: ['I', 'vi', 'ii'] };
// The theme in the other key: Corelli's own answer where there is one.
const ANSWER = { 'open-falling-fifths': 'answer-falling-fifths', 'open-sighing': 'answer-sighing', 'period-to-tonic': 'answer-period' };
/** So many pieces are drafted, and the one with the best shape is written out. */
const DRAFTS = { 12: 8, 16: 8, 24: 4 };
const TOP = 86, VOICES = ['S', 'A', 'B'];

const high = (p, o) => ({ ...p, octave: p.octave + o }), up = (v, o) => v.map((n) => (n.p ? { ...n, p: high(n.p, o) } : n));
const lift = (x, hand, foot) => ({ ...x, S: up(x.S, hand), A: up(x.A, hand), B: up(x.B, foot), to: { S: high(x.to.S, hand), A: high(x.to.A, hand), B: high(x.to.B, foot) }, late: Object.fromEntries(Object.entries(x.late ?? {}).map(([v, p]) => [v, high(p, hand)])) });
const heights = (...v) => v.flat().filter((n) => n.p).map((n) => midi(n.p)), first = (v) => v.find((n) => n.p)?.p;
const sameChord = (a, b) => a.slice(0, 3).every((p) => b.slice(0, 3).some((q) => q.step === p.step && q.alter === p.alter));
/** From a pitch to the nearest octave of another, in steps. */
const near = (a, b) => mod(dia({ ...b, octave: 4 }) - dia(a) + 3, 7) - 3;

/** A bass that leaves the keyboard below goes up an octave, from the last leap or strong beat before that place. */
function fold(v) {
  const out = v.map((n) => ({ ...n })); let folds = 0;
  for (let i = 0; i < out.length; i++) if (out[i].p && midi(out[i].p) < 36) {
    let k = i; while (k > 0 && out[k - 1].p && !(Math.abs(dia(out[k].p) - dia(out[k - 1].p)) >= 3) && !(k < i && out[k].t % 2 === 0)) k--;
    for (let j = k; j < out.length; j++) if (out[j].p) out[j].p = high(out[j].p, 1); folds++;
  }
  return { line: out, folds };
}
const under = (y) => midi(y.to.A) < midi(y.to.B) + 3 || [...new Set(VOICES.flatMap((v) => y[v].map((n) => n.t)))].some((t) => { const b = sounding(y.B, t); return b && ['S', 'A'].some((v) => { const p = sounding(y[v], t); return p && midi(p) < midi(b); }); });
/** Fifths or octaves between an arrival and the next beginning. */
const bare = (x, y) => [['S', 'A'], ['S', 'B'], ['A', 'B']].some(([v, w]) => { const a = y[v][0].p, b = y[w][0].p; return a && b && mod(midi(a) - midi(x.to[v]), 12) && mod(midi(b) - midi(x.to[w]), 12) && perfect(a, b) && perfect(a, b) === perfect(x.to[v], x.to[w]); });

/** The chord of arrival: the triad over its bass note, in the key of the phrase; a dominant with its leading note. */
function arrival(x) {
  const { key } = x, n = mod(dia(x.to.B) - dia(withOctave(key.tonic, 0)), 7) + 1;
  return [n, n + 2, n + 4].map((d) => mod(d - 1, 7) + 1).map((d) => degreePc(key, key.mode === 'minor' && n === 5 && d === 7 ? '#7' : String(d)));
}
/** A suspension that lies over the arrival: the chord tone a step below it, to which it has to fall. undefined = nothing is suspended, null = it cannot fall. */
function falls(x, v) {
  const p = x.to[v], chord = arrival(x); if (chord.some((q) => q.step === p.step && q.alter === p.alter)) return undefined;
  const q = chord.find((c) => near(p, c) === -1); return q ? { ...q, octave: Math.floor((dia(p) - 1) / 7) } : null;
}
/** The suspensions of an arrival are heard over the new bass and then resolved: `late` keeps them, `to` is where the voices come to rest. */
function resolve(x) {
  const late = {}, to = { ...x.to }; for (const v of ['S', 'A']) { const q = falls(x, v); if (q) { late[v] = x.to[v]; to[v] = q; } }
  return { ...x, to, late };
}
/** An arrival in which two voices meet on one note, or the third is missing: the second voice goes to the third, if that is near. */
function fill(x) {
  const last = x.A.findLast((n) => n.p)?.p, chord = arrival(x), third = chord[1], lastChord = x.chords.at(-1);
  if (!last || [x.to.S, x.to.A].some((p) => p.step === third.step) || (!rests(lastChord, last) && near(last, third) !== -1)) return x;
  const d = near(last, third), goal = { ...third, octave: Math.floor((dia(last) + d) / 7) };
  if (Math.abs(d) > 2 || midi(goal) >= midi(x.to.S) + 5 || (last.step === chord[0].step)) return x;
  const before = sounding(x.S, x.beats - 0.01), foot = sounding(x.B, x.beats - 0.01);
  if ([[before, x.to.S], [foot, x.to.B]].some(([p, q]) => p && perfect(goal, q) && perfect(last, p) === perfect(goal, q))) return x;
  return { ...x, to: { ...x.to, A: goal } };
}

/** How a block may follow the arrival: at once (the chord goes on and the voices stay), or after the arrival has been heard. null = not at all. */
function entry(prev, x, free) {
  if (!prev) return { wait: 0, c: 0 };
  const was = arrival(prev), now = x.chords[0]; if (bare(prev, x)) return null;
  const step = mod(dia({ ...now[0], octave: 4 }) - dia({ ...was[0], octave: 4 }), 7); let c = [0, 3, 5, 1].includes(step) ? 0 : step === 2 ? 1 : free ? 1 : 9;
  if (was.slice(0, 3).some((p) => now.slice(0, 3).some((q) => q.step === p.step && q.alter !== p.alter))) { if (!free || (step === 0 && was[1].alter !== now[1].alter)) return null; c += 5; } // G major does not turn into G minor
  const leaps = ['S', 'A'].map((v) => dia(first(x[v])) - dia(prev.to[v])); if (![-3, -2, -1, 0, 1, 2, 3].some((h) => leaps.every((d) => Math.abs(d + 7 * h) <= 5))) { if (!free) return null; c += 3; } // both voices go on from where they were
  let stays = sameChord(was, now) && !Object.keys(prev.late ?? {}).length;
  for (const v of ['S', 'A']) {
    const n = x[v][0]; if (!n.p) continue; const d = near(prev.to[v], n.p);
    if (d !== 0) stays = false;
    if (!rests(now, n.p) && Math.abs(d) > 1) return null; // a dissonance needs its neighbour before it
    if (!free) c += Math.abs(d) <= 1 ? 0 : Math.abs(d) === 2 ? 0.8 : 2;
  }
  return { wait: stays ? 0 : 2, c };
}

/** Themes and answers leave the heights to the climax. */
const calm = (list) => (list.calm ??= list.filter((x) => x.job !== 'climax'));

/** The passages a climb may close with: Corelli's, and those made by rule. */
const closing = (list, key, rel) => ((list.closing ??= {})[rel] ??= [...list, ...closesIn(key).map((x) => ({ ...x, rel }))]);

/** The phrases one after the other, each from several blocks. */
function phrases({ home, bars, rng, theme, course, mood }) {
  const I = home.mode === 'minor' ? 'i' : 'I', pool = poolOf(home);
  const keyAt = (rel) => pool.find((x) => x.rel === rel).key, parts = [], used = new Map(), whole = 4 * bars; let t = 0;
  for (const [k, step] of course.entries()) {
    const rel = step.rel ?? I, goal = step.goal ?? rel, goalKey = keyAt(goal), prev = parts.at(-1), last = k === course.length - 1, left = whole - t;
    const inside = { theme: [I], answer: [rel], chain: [goal, I], climax: PASSING[home.mode], return: [I] }[step.job], list = within(pool, inside), free = ['theme', 'answer', 'return'].includes(step.job);
    const own = free ? calm(list) : list;
    const jobs = [...(step.more ?? []), ...{ theme: ['open', 'half'], answer: ['answer', 'close'], chain: ['chain', 'climax', 'open', 'close'], climax: ['climax', 'close'], return: ['farewell', 'close'] }[step.job]];
    const reply = ANSWER[theme.id], head = step.job === 'answer' && own.some((x) => x.id === reply && x.rel === rel) ? reply : theme.id;
    const begins = (free ? own.filter((x) => x.id === head && x.rel === rel) : own.filter((x) => step.start.includes(x.job))).map((x) => ({ x, ...entry(prev, x, free) })).filter((b) => b.wait !== undefined);
    const ends = (x) => x.rel === goal && jobs.includes(x.job) && (step.job === 'theme' || /^[iI]$/.test(x.arrives)) && ['S', 'A'].every((v) => falls(x, v) !== null); let part = null, wait = 0;
    /** The theme comes back as it was first heard, over the joins of its blocks too; in the answer where its blocks exist in that key. */
    const again = (most) => {
      if (!parts.length || !free || head !== theme.id) return null;
      const way = []; for (const s of parts[0].path.slice(0, most)) { const x = own.find((y) => y.id === s.x.id && y.rel === rel); if (!x || s.i >= x.beats) break; way.push({ ...s, x }); }
      return way.length >= 4 ? way : null;
    };
    const follow = (w, lo, hi) => {
      const b = begins.find((x) => x.wait === w); if (!b || hi < lo) return null;
      for (const most of step.job === 'return' ? [10, 8, 6] : [8, 6]) { const lead = again(Math.min(most, hi - 4)); const found = lead && splice({ pool: own, starts: [], lead, ends, lo, hi, used, mood, rng, room: 3 }); if (found) return found; }
      return null;
    };
    const take = (w, lo, hi) => { const back = follow(w, lo, hi) ?? (step.climb && hi >= lo ? ascend(w, lo, hi) : null); if (back) return back; const starts = begins.filter((b) => b.wait === w).map(({ x, c }) => ({ x, i: 0, c: c + (mood[x.id] ?? 0) + rng.next() })); return starts.length && hi >= lo ? splice({ pool: own, starts, ends, lo, hi, keep: free ? 4 : 3, peak: step.peak, used, mood, rng }) : null; };
    /** The climax is climbed by rule: a climb whose highest note lies a little above the theme, then one of Corelli's closes in the same octave. */
    const ascend = (w, lo, hi) => {
      const from = parts.at(-1), below = parts.map((x, k) => ({ tops: [-2, -1, 0, 1].filter((o) => Math.min(...heights(x.S, x.A)) + 12 * o >= 57).map((o) => Math.max(...heights(x.S)) + 12 * o), more: k || step.job === 'chain' ? 2 : parts.some((y) => y.crown) ? 5 : 3 })); // the heights where a phrase may lie, and by how much the climb should go over it
      const list = climbs.filter((b) => b.wait === w && b.x.beats <= hi - 6).map((b) => { const over = Math.min(...[-1, 0, 1].map((o) => midi(b.x.peak) + 12 * o).filter((m) => m > 76 && m <= TOP + 2).map((m) => below.reduce((a, { tops, more }) => a + Math.min(20, ...tops.map((top) => (m - top < 1 ? 12 + top - m : 0.5 * Math.abs(m - top - more)))), 0))); return { x: b.x, c: 3 * b.x.c + 0.35 * b.x.apart + 0.4 * b.c + (mood[b.x.kind] ??= 3 * rng.next()) + (mood[b.x.id] ??= 3 * rng.next()) + rng.next() + over + 0.5 * Math.abs(near(from.to.S, b.x.S[0].p)) }; }).sort((a, b) => a.c - b.c).slice(0, 5);
      for (const { x } of list) { const found = splice({ pool: closing(own, goalKey, goal), starts: [], lead: Array.from({ length: x.beats - 1 }, (_, i) => ({ x, i })), ends, lo, hi, crown: midi(x.peak), peak: true, used, mood, rng }); if (found) return { ...found, crown: midi(x.peak) }; }
      return null;
    };
    const climbs = step.climb ? climbsIn(goalKey, (mood[`kind ${step.job}`] ??= rng.next()) < 0.35 ? 'copies' : 'wedge').map((x) => ({ x, ...entry(prev, x, false) })).filter((b) => b.wait !== undefined) : [];
    const waits = [...new Set([...climbs, ...begins].sort((a, b) => a.c - b.c).map((b) => b.wait))];
    for (const [w, close] of last ? [4, 2].flatMap((close) => waits.map((w) => [w, close])) : waits.map((w) => [w])) { // the last chord has a whole bar, if it can be had
      if (last) { const n = left - w - close; if (n >= step.lo && n <= step.hi) part = take(w, n, n); } else {
        const rest = course.slice(k + 1).reduce((a, s) => [a[0] + s.lo + 2, a[1] + s.hi + 2], [4, 4]); // what the phrases to come need
        part = take(w, Math.max(step.lo, left - w - rest[1]), Math.min(step.hi, left - w - rest[0]));
      }
      if (part) { wait = w; break; }
    }
    if (!part) return null; for (const u of part.units) used.set(u, (used.get(u) ?? 0) + 1);
    parts.push({ ...fill(resolve(part)), job: step.job, rel, goal, wait, free }); t += wait + part.beats;
  }
  return parts;
}
/** Invertible counterpoint: the second voice goes over the first, for the whole piece. null where that makes fifths of fourths in a row. */
function turned(parts) {
  const out = parts.map((x) => (x.crown ? x : { ...x, S: up(x.A, 1), A: x.S, to: { S: high(x.to.A, 1), A: x.to.S, B: x.to.B }, late: { ...(x.late.A ? { S: high(x.late.A, 1) } : {}), ...(x.late.S ? { A: x.late.S } : {}) } })).map((x) => (x.crown || x.late.A ? x : fill(x)));
  const whole = (x) => Object.fromEntries(VOICES.map((v) => [v, [...x[v], { t: x.beats, len: 2, p: x.to[v] }]]));
  const summit = out.find((x) => x.job === 'climax'); if (Math.max(...heights(summit.S)) < Math.max(...heights(summit.A))) return null; // the tune that carries the climax stays on top
  return out.every((x) => !parallels(whole(x).S, whole(x).A, 0, x.beats) && Math.max(...heights(x.S)) >= Math.max(...heights(x.A)) - 4) && parts.every((_, k) => !k || !out[k].wait || !bare(out[k - 1], out[k])) ? out : null;
}
/** Octaves for the whole piece at once: the climax is the highest place, and the phrases lie near each other. */
function place(parts) {
  const summit = parts.find((x) => x.job === 'climax'), peakOf = (y) => Math.max(...heights(y.S, y.A));
  const crowns = [-2, -1, 0, 1].map((h) => peakOf(lift(summit, h, 0))).filter((m) => m <= TOP + 2 && m >= 77).sort((p, q) => Math.abs(p - 83) - Math.abs(q - 83));
  let best = null;
  for (const crown of crowns) {
    let layer = [{ y: null, c: 0, prev: null, theme: 0 }];
    for (const x of parts) {
      const next = []; for (const h of [-2, -1, 0, 1]) for (const f of [-1, 0, 1]) {
        const raised = lift(x, h, f), { line, folds } = fold(raised.B), y = { ...raised, B: line }; if (folds) y.to = { ...y.to, B: high(y.to.B, folds) };
        const hi = heights(y.S, y.A), lo = [...heights(y.B), midi(y.to.B)], peak = Math.max(...hi), low = Math.min(...lo), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
        if (peak > Math.max(TOP, crown) || Math.min(...hi) < 55 || low < 36 || Math.max(...lo) > 64 || (x === summit && peak !== crown) || under(y)) continue;
        const own = (x === summit ? 0 : 12 * Math.max(0, peak - crown + 2)) + 0.25 * Math.max(0, crown - 12 - peak) + 0.15 * Math.abs(low - 42) + 1.5 * Math.max(0, 59 - Math.min(...hi)) + 2 * Math.max(0, 74 - peak) + 5 * folds + 0.4 * Math.max(0, mean(hi) - mean(lo) - 27);
        for (const s of layer) {
          let c = s.c + own; if (s.y) for (const [v, w] of [['S', 0.5], ['A', 0.4], ['B', 0.3]]) c += (x.free && v !== 'B' ? 0.5 : 1) * w * Math.abs(midi(first(y[v])) - midi(s.y.to[v]));
          if (s.y) for (const v of ['S', 'A']) { // no flight after a quiet close, and a dissonance only beside the note it comes from
            const n = y[v][0].p, far = Math.abs(midi(first(y[v])) - midi(s.y.to[v])); c += (x.free ? 3 : 6) * Math.max(0, far - (v === 'S' ? 7 : 5)); if (n && far > 2 && !rests(y.chords[0], n)) c += 60;
          }
          if (s.y && y.S[0].p && y.A[0].p) { const a = midi(y.S[0].p) - midi(s.y.to.S), b = midi(y.A[0].p) - midi(s.y.to.A); if (a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > 4) c += 12; if (Math.abs(midi(y.S[0].p) - midi(y.A[0].p)) <= 2 && midi(y.S[0].p) !== midi(y.A[0].p) && Math.min(Math.abs(a), Math.abs(b)) > 2) c += 12; }
          if (x.job === 'return') c += 7 * Math.abs(h - s.theme); // the theme comes home where it was
          next.push({ y, c, prev: s, theme: x.job === 'theme' ? h : s.theme });
        }
      }
      layer = next.sort((p, q) => p.c - q.c).slice(0, 40); if (!layer.length) break;
    }
    const c = layer.length ? layer[0].c + Math.abs(crown - 83) : Infinity; if (c < (best?.c ?? Infinity)) best = { c, s: layer[0] };
  }
  if (!best) return null;
  const out = []; for (let { s } = best; s.y; s = s.prev) out.unshift(s.y); return out;
}
/** What a singer and a listener would object to in the shape of a whole piece; the less the better. Rules of register and line, no measure of beauty. */
function objections(parts) {
  const summit = parts.find((x) => x.job === 'climax'), top = (v) => Math.max(...heights(v)), sum = top(summit.S); let c = 0;
  for (const [k, x] of parts.entries()) {
    const tune = x.S.filter((n) => n.p), last = x === parts.at(-1);
    if (x !== summit) c += 8 * Math.max(0, top(x.S) - sum + 2) + 3 * Math.max(0, top(x.A) - sum + 1); // the height is kept for the climax
    else {
      if (top(x.A) > sum) c += 6;
      const i = tune.findIndex((n) => midi(n.p) === sum), { t, len } = tune[i], from = i ? sum - midi(tune[i - 1].p) : 0; if (t < x.beats * 0.35) c += 6; // it has to be climbed
      c += 4 * Math.max(0, from - 4); if (len < 0.5) c += 5; // by steps, not by a leap, and the height is a note, not an ornament
      c += 1.2 * Math.max(0, sum - 10 - midi(tune[0].p)) + 0.8 * Math.max(0, sum - 12 - midi(x.to.S)); // not from the cellar, and the cadence answers in the same octave
    }
    for (let t = 0; t < x.beats; t++) {
      const s = sounding(x.S, t), a = sounding(x.A, t); if (!s) continue;
      c += 0.12 * Math.max(0, (last ? 62 : 66) - midi(s)); if (a && midi(a) > midi(s)) c += 0.5;
    }
    tune.forEach((n, i) => { const d = i ? Math.abs(midi(n.p) - midi(tune[i - 1].p)) : 0; if (d > 9) c += 3; });
    const keys = x.runs.filter((r, i) => i && (r.key.tonic.step !== x.runs[i - 1].key.tonic.step || r.key.mode !== x.runs[i - 1].key.mode)).length; c += 3 * Math.max(0, keys - 1); // a key is stayed in
    if (!k) continue;
    const prev = parts[k - 1], leap = ['S', 'A', 'B'].map((v) => { const p = first(x[v]); return p ? midi(p) - midi(prev.to[v]) : 0; });
    for (const [i, v] of ['S', 'A'].entries()) if (!x[v][0].p && Math.abs(leap[i]) > 9) c += 14; // after a rest a voice goes on from where it was
    c += 0.8 * Math.max(0, Math.abs(leap[0]) - 5) + 0.5 * Math.max(0, Math.abs(leap[1]) - 7); if (leap.every((d) => d > 3) || leap.every((d) => d < -3)) c += 6; // no jolt
    if (last && Math.abs(midi(tune[0].p) - midi(first(parts[0].S))) > 6) c += 5; // the theme comes home where it was
  }
  return c;
}
/** By how much the climax stands above everything else the first voice sings. */
const reserve = (parts) => { const top = (x) => Math.max(...heights(x.S)), summit = parts.find((x) => x.job === 'climax'); return top(summit) - Math.max(...parts.filter((x) => x !== summit).map(top)); };
/** The phrases on one time line; an arrival that is not taken over at once is heard for half a bar, the last one to the end. */
function join(parts, whole) {
  const out = { S: [], A: [], B: [] }, chords = [], story = []; let t = 0;
  parts.forEach((x, k) => {
    story.push({ at: t, job: x.job, rel: x.rel, goal: x.goal, key: x.key, runs: x.runs.map((r) => ({ ...r, t: r.t + t })) });
    for (const v of VOICES) for (const n of x[v]) { const last = out[v].at(-1); out[v].push({ t: n.t + t, len: n.len, p: n.p, tie: n.tie && Boolean(last?.p && n.p && midi(last.p) === midi(n.p)) }); }
    chords.push(...x.chords); t += x.beats; story.at(-1).close = t;
    const wait = parts[k + 1] ? parts[k + 1].wait : whole - t, tonic = arrival(x); if (!wait) return;
    for (const v of VOICES) { const held = x.late?.[v], last = out[v].at(-1); if (held) out[v].push({ t, len: 1, p: held, tie: Boolean(last?.p && midi(last.p) === midi(held)) }); out[v].push({ t: t + (held ? 1 : 0), len: wait - (held ? 1 : 0), p: x.to[v], tie: false, arrival: true, key: x.key }); }
    for (let i = 0; i < 2 * wait; i++) chords.push(tonic); t += wait;
  });
  return { out, chords, story, beats: t };
}

/** @returns null | {voices: {S, A, T, B}, frame: the same without small notes, chords: one per eighth, beats, story: [{at, close, job, rel, goal, key, runs}]} */
export function composeMovement({ home, bars = 16, rng }) {
  const themes = poolOf(home).filter((x) => x.rel === (home.mode === 'minor' ? 'i' : 'I') && x.job === 'open'); let best = null, theme, course, mood; // theme, course and the taste for certain passages are drawn first, so that the choice among the drafts does not always fall on the same ones
  for (let n = 0, drafts = 0, fresh = true, themesTried = 0, failed = 0; n < 110 && drafts < DRAFTS[bars]; n++) {
    if (fresh || failed > 1) { fresh = false; failed = 0; themesTried++; theme = rng.pick(themes); course = rng.pick(COURSES[home.mode][bars]); mood = Object.fromEntries([...new Set(poolOf(home).map((x) => x.id))].map((id) => [id, 7 * rng.next()])); }
    const parts = phrases({ home, bars, rng, theme, course, mood }); if (!parts) { failed++; continue; }
    const other = turned(parts), mine = [parts, ...(other ? [other] : [])].map((x) => place(x)).filter(Boolean); if (!mine.length) { failed++; continue; }
    drafts++; for (const placed of mine) { const c = objections(placed) + 2 * rng.next(); if (!best || c < best.c) best = { c, placed }; }
    if (drafts === DRAFTS[bars] && themesTried < (best.c > 30 ? 14 : bars > 16 ? 3 : 4) && (reserve(best.placed) < 1 || best.c > 18)) { drafts = Math.ceil(drafts / 2); fresh = true; } // a theme that leaves no note for the climax, or lies badly, gives way to another
  }
  if (!best) return null;
  const r = join(best.placed, 4 * bars), { voices, frame } = finish(r, rng); return { ...r, voices, frame, home, objections: best.c };
}
