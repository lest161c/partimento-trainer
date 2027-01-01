// What is added to the chosen blocks: small notes at the joins, figuration, and a quiet fourth voice.
import { STEPS, degreePc, dia, midi, withOctave } from '../shared/pitch.js';
import { mod } from './keys.js';
import { clean, hard, perfect, sounding } from './lines.js';
import { bare, drawHand, vary } from './vary.js';

/** Spelling of a small note: the chord, then the key; the note under the tonic is raised in minor. */
function spell(d, chord, key, after = null) {
  const step = STEPS[mod(d, 7)], hit = chord.find((p) => p.step === step), n = mod(d - dia(withOctave(key.tonic, 0)), 7) + 1, raised = key.mode === 'minor' && n === 7 && after === d + 1;
  const p = hit ?? degreePc(key, raised ? '#7' : String(n)); return { step, alter: p.alter, octave: Math.floor(d / 7) };
}
/** A high entry is reached by climbing through the chord of the arrival. */
function climb(out, v, i, chord) {
  const n = out[v][i], next = out[v][i + 1], tones = chord.slice(0, 3).flatMap((q) => [4, 5, 6].map((o) => ({ step: q.step, alter: q.alter, octave: o }))).filter((p) => midi(p) > midi(n.p) && dia(p) < dia(next.p)).sort((a, b) => midi(a) - midi(b)).slice(-3);
  if (!tones.length || n.len < 2) return; const old = out[v], take = 0.5 * tones.length, start = n.t + n.len - take;
  out[v] = [...old.slice(0, i), { ...n, len: n.len - take }, ...tones.map((p, k) => ({ t: start + k / 2, len: 0.5, p, tie: false })), ...old.slice(i + 1)]; if (!clean(out, start, next.t)) out[v] = old;
}
/** The last dominant and tonic stand low: nothing else gives the piece a floor. */
function ground(line) {
  const low = (n) => ({ ...n, p: n.p && { ...n.p, octave: n.p.octave - 1 } }), last = line.at(-1); if (!last.p || midi(last.p) < 48) return line;
  const k = line.findIndex((n) => n.t >= last.t - 2), deep = line.slice(k).map(low); if (deep.every((n) => !n.p || midi(n.p) >= 36)) return [...line.slice(0, k), ...deep];
  const q = line.at(-2).p; return q && midi(q) - (midi(last.p) - 12) <= 7 ? [...line.slice(0, -1), low(last)] : line;
}
/** The leading note of a close is no flick: it has the whole last beat before the tonic. */
function leading(out, chords, story) {
  for (const { close } of story) for (const v of ['S', 'A']) {
    const i = out[v].findIndex((n) => Math.abs(n.t + n.len - close) < 1e-6), n = out[v][i], chord = chords[2 * close - 1]; if (!n?.p || n.len >= 1 || !chords[2 * close - 2].some((q) => q.step === chord[1].step && q.alter === chord[1].alter) || n.p.step !== chord[1].step || n.p.alter !== chord[1].alter) continue;
    const old = out[v], start = close - 1, rest = old.slice(0, i).filter((x) => x.t < start).map((x) => ({ ...x, len: Math.min(x.len, start - x.t) })), before = rest.at(-1); if (!before?.p || hard(before.p, n.p) || Math.abs(dia(before.p) - dia(n.p)) > 4) continue;
    out[v] = [...rest, { ...n, t: start, len: 1, tie: false }, ...old.slice(i + 1)]; if (!clean(out, start, close)) out[v] = old;
  }
}
/** At a join: in the second half of an arrival bass and soprano walk towards what comes next. */
function lead(out, chords) {
  for (const v of ['B', 'S']) for (let i = 0; i < out[v].length - 1; i++) {
    const n = out[v][i], next = out[v][i + 1]; if (!n.arrival || !next.p || n.len < 2 || next.tie) continue;
    const gap = dia(next.p) - dia(n.p), s = Math.sign(gap), a = Math.abs(gap); if (a < 2 || (a > 5 && !(v === 'S' && s > 0 && a < 11))) continue;
    if (a > 5) { climb(out, v, i, chords[2 * n.t]); continue; }
    const steps = { 2: [1], 3: [1, 2], 4: [2, 3], 5: [2, 3, 4] }[a], len = a === 5 ? 0.25 : 0.5, take = steps.length * len, old = out[v], start = n.t + n.len - take, goal = dia(next.p);
    const run = steps.map((k, j) => ({ t: start + j * len, len, p: spell(dia(n.p) + s * k, chords[2 * n.t], n.key, goal), tie: false }));
    if ([n, ...run, next].some((x, k, l) => k && Math.abs(midi(x.p) - midi(l[k - 1].p)) === 3 && Math.abs(dia(x.p) - dia(l[k - 1].p)) === 1)) continue;
    out[v] = [...old.slice(0, i), { ...n, len: n.len - take }, ...run, ...old.slice(i + 1)]; if (!clean(out, start, next.t)) out[v] = old;
  }
}
/** Figuration: Corelli's turn into the resolution of a suspension (the resolution, the note under it, the resolution again), and thirds filled by the step between. */
function figure(out, chords, spans, rng) {
  for (const { from, to, close, voices, key } of spans) for (const v of voices) for (let i = 0; i < out[v].length - 1; i++) {
    const n = out[v][i], next = out[v][i + 1]; if (n.t < from || next.t >= to || !n.p || !next.p || n.arrival) continue;
    const gap = dia(next.p) - dia(n.p), end = n.t + n.len, ch = chords[Math.max(0, 2 * end - 1)], old = out[v]; let small = null;
    if (gap === -1 && n.len >= 2 && next.len >= 1) {
      if (rng.next() > (close - end <= 2 ? 0.8 : 0.15)) continue; // an ornament of cadences; everywhere it would be a tic
      let under = spell(dia(next.p) - 1, ch, key); if (midi(next.p) - midi(under) > 2) under = { ...under, alter: under.alter + 1 }; // below a raised leading note
      small = [{ t: end - 0.5, len: 0.25, p: next.p }, { t: end - 0.25, len: 0.25, p: under }];
    } else if (Math.abs(gap) === 2 && n.len === 1 && next.len >= 1) small = [{ t: end - 0.5, len: 0.5, p: spell(dia(n.p) + gap / 2, ch, key, dia(next.p)) }];
    if (!small || [n, ...small, next].some((x, k, l) => k && Math.abs(midi(x.p) - midi(l[k - 1].p)) > 2)) continue;
    const start = small[0].t; out[v] = [...old.slice(0, i), { ...n, len: n.len - (end - start) }, ...small.map((x) => ({ ...x, tie: false })), ...old.slice(i + 1)];
    if (!clean(out, start, next.t)) out[v] = old; else i += small.length;
  }
}
/** A quiet voice under the two upper ones: it holds what it can and brings the tone that is missing, best of all the third. */
function tenor(out, chords, beats) {
  let layer = [{ p: null, c: 0, prev: null }];
  for (let i = 0; i < 2 * beats; i++) {
    const t = i / 2, [S, A, B] = ['S', 'A', 'B'].map((v) => sounding(out[v], t)), ch = chords[i], next = [], upper = [S, A].filter(Boolean), low = upper.length ? Math.min(...upper.map(midi)) : 72, top = upper.length ? Math.max(...upper.map(midi)) : 72;
    const old = i ? Object.fromEntries(['S', 'A', 'B'].map((v) => [v, sounding(out[v], t - 0.01)])) : null, held = upper.filter((p) => !ch.some((q) => q.step === p.step && q.alter === p.alter)), heard = new Set([...upper, B].filter(Boolean).map((p) => p.step));
    const third = heard.has(ch[1].step) || held.some((h) => mod(dia(h) - dia({ ...ch[1], octave: 4 }), 7) === 1); // heard, or about to be
    const tones = ch.flatMap((q, k) => [3, 4].map((o) => ({ p: { ...q, octave: o }, k }))).filter(({ p }) => B && midi(p) >= 48 && midi(p) <= 67 && midi(p) < low && midi(p) >= midi(B) + 3);
    for (const { p, k } of [...tones, { p: null, k: 0 }]) {
      if (p && held.some((h) => mod(dia(h) - dia(p), 7) === 1)) continue; // not the note a suspension is about to resolve to
      let c = !p ? 2.4 : (heard.has(p.step) ? (k === 1 ? 2.5 : 0.8) : -0.8) + (k === 1 && heard.has(p.step) && ch.length > 3 ? 4 : 0) + 0.04 * Math.abs(midi(p) - 58); let best = null;
      if (!third && !(p && k === 1)) c += 2.5; if (p && [...upper, B].some((q) => q && q.step === p.step && q.alter !== p.alter)) c += 30; if (p && top - midi(p) > 16 && midi(p) - midi(B) > 16) c += 2; // within reach of one of the hands
      for (const s of layer) {
        let d = s.c; if (p && s.p) {
          const m = Math.abs(midi(p) - midi(s.p)), moved = m > 0; if (hard(p, s.p)) d += 50; d += m === 0 ? 0 : m <= 2 ? 0.7 : m <= 5 ? 2.8 : 7; if (moved && i % 2) d += 0.5; if (moved && mod(dia(p), 7) === mod(dia(s.p), 7)) d += 3;
          if (moved) for (const [v, x] of [['S', S], ['A', A], ['B', B]]) { const y = old[v]; if (x && y && midi(x) !== midi(y) && perfect(p, x) && perfect(p, x) === perfect(s.p, y)) d += 50; }
        } else if (i && Boolean(p) !== Boolean(s.p)) d += 6;
        if (!best || d < best.c) best = { c: d, prev: s };
      }
      next.push({ p, c: best.c + c, prev: best.prev });
    }
    layer = next;
  }
  const line = []; for (let s = layer.sort((a, b) => a.c - b.c)[0]; s.prev; s = s.prev) line.unshift(s.p);
  return line.reduce((list, p, i) => { const l = list.at(-1); if (l && ((!l.p && !p) || (l.p && p && midi(l.p) === midi(p)))) l.len += 0.5; else list.push({ t: i / 2, len: 0.5, p, tie: false }); return list; }, []);
}
export function finish({ out, chords, story, beats }, rng) {
  out.B = ground(out.B); leading(out, chords, story);
  const hand = drawHand(rng), copy = { S: [...out.S], A: [...out.A], B: [...out.B] }; bare(copy, chords, story); const frame = { S: copy.S, A: copy.A, T: tenor(copy, chords, beats), B: copy.B };
  vary(out, chords, story, hand);
  lead(out, chords);
  figure(out, chords, story.map((x, k) => ({ from: x.at, close: x.close, to: story[k + 1]?.at ?? beats, key: x.key, voices: { theme: [], answer: [rng.pick(['S', 'A'])] }[x.job] ?? ['S', 'A'] })), rng);
  return { voices: { S: out.S, A: out.A, T: tenor(out, chords, beats), B: out.B }, frame };
}
