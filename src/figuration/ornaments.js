// Ornaments: small notes around the notes of one voice. The main note always remains, the other voices stay as they are, and whatever would
// make parallels, augmented steps or a crossing is refused. SPEC-PRACTICE.md, section 1.
import { METRES, RANGES } from '../shared/constants.js';
import { add, cmp, div, frac, mul, sub, toNumber } from '../shared/fraction.js';
import { dia, midi, pcDegree, samePitch } from '../shared/pitch.js';
import { scaleNote } from '../realise/diminish.js';
import { writeVoice } from '../realise/rhythm.js';
import { FIGURATION_BY_ID } from './patterns.js';
import { at, crested, end, speedOf } from './parts.js';

const exact = (x) => (Array.isArray(x) ? x : frac(Math.round(x * 96), 96));
/** Length of the quickest notes. */
export const quickOf = (ex, pace) => (pace === 'slow' ? frac(1, 4) : pace === 'fast' ? frac(1, 8) : speedOf(ex) * 8 > 10 ? frac(1, 4) : frac(1, 8));

// Built-in shapes. `start`: before the main note, which keeps the rest of the time; `tail`: at the end of the note, into the next one.
const DIVISIONS = { 0: ['1 0 -1'], 1: ['-2 -1 0', '-1 0 -1', '1 0 -1'], '-1': ['2 1 0', '1 0 1', '-1 0 1'], 2: ['1 0 1', '-1 0 1'], '-2': ['-1 0 -1', '1 0 -1'], 3: ['1 2 1', '-1 0 2'], '-3': ['-1 -2 -1', '1 0 -2'], 4: ['1 2 3'], '-4': ['-1 -2 -3'], 5: ['1 2 3'], '-5': ['-1 -2 -3'] };
const times = (n, x) => Array.from({ length: n }, () => x);
function shapes(kind, dur, toNext, quick, play = {}) {
  const d = toNumber(dur), u = quick, dotted = d === 1.5 || d === 3;
  if (kind === 'appoggiatura' || kind === 'appoggiatura_low') {
    const step = kind === 'appoggiatura' ? '1' : '-1', share = dotted ? div(mul(dur, frac(2)), frac(3)) : mul(dur, exact(play.share ?? 0.5)); // a dotted note gives two thirds in every school
    return [{ start: step, lens: [d > 4 ? frac(2) : share] }];
  }
  if (kind === 'mordent' || kind === 'upper_mordent') return [{ start: kind === 'mordent' ? '0 -1' : '0 1', lens: [u, u] }];
  if (kind === 'turn') return [{ start: '1 0 -1', lens: times(3, u) }];
  if (kind === 'slide') return [{ start: '-2 -1', lens: [u, u] }];
  if (kind === 'trill') {
    if ('turn' in play || play.from) return trills(dur, u, play);
    const n = Math.floor(Math.min(d, 2) / toNumber(u) / 2) * 2, list = Array.from({ length: n }, (_, i) => (i % 2 ? '0' : '1')), rest = d - n * toNumber(u);
    const turned = n >= 6 && !rest ? [...list.slice(0, -2), '-1', '0'] : list;
    return [turned, list].map((l) => ({ start: rest ? l.slice(0, -1).join(' ') : l.join(' '), lens: times(rest ? n - 1 : n, u), whole: !rest }));
  }
  const q = frac(1, 4), dir = Math.sign(toNext), size = Math.abs(toNext);
  if (kind === 'passing') return size < 2 || size > 5 ? [] : [{ tail: Array.from({ length: size - 1 }, (_, i) => dir * (i + 1)).join(' '), lens: size === 2 ? [frac(1, 2)] : times(size - 1, size === 5 && d < 1.5 ? frac(1, 8) : q) }];
  if (kind === 'neighbour') return (dir > 0 ? ['-1 0', '1 0'] : ['1 0', '-1 0']).map((tail) => ({ tail, lens: [q, q] }));
  if (kind === 'division') return (DIVISIONS[toNext] ?? []).map((tail) => ({ tail, lens: times(3, q) }));
  return [];
}
/** A trill as a school plays it: from the upper or the main note, with or without an afterturn. With one it lasts the whole note. */
function trills(dur, u, { from = 'upper', turn = true }) {
  const d = toNumber(dur), n = Math.floor(Math.min(d, turn ? 4 : 2) / toNumber(u) / 2) * 2, rest = d - n * toNumber(u), upper = from === 'upper';
  const list = Array.from({ length: n }, (_, i) => (i % 2 === (upper ? 0 : 1) ? '1' : '0')), held = { start: list.slice(0, upper ? -1 : -2).join(' '), lens: times(upper ? n - 1 : n - 2, u) };
  if (!turn || n < 6 || rest) return n < 4 ? [] : [held];
  return [{ start: [...(upper ? list.slice(0, -2) : ['0', ...list.slice(1, -3), '0']), '-1', '0'].join(' '), lens: times(n, u), whole: true }, held];
}
/** All shapes of a pattern for one note, best first: those of the vocabulary or the built-in ones. `variant`: shapes of the same length are equally good, so each use begins with another. */
export function shapesOf(id, note, toNext, quick, play = {}, variant = 0) {
  const f = FIGURATION_BY_ID[id], d = note.dur;
  if (!f?.shapes) return shapes(id === 'passing_bass' ? 'passing' : id, d, toNext, quick, play);
  const slow = toNumber(quick) === 0.25 && !f.light; // no runs in thirty-second notes where nobody could play them; a single quick note stays quick
  const list = f.shapes.filter((s) => !s.next || s.next.includes(toNext)).map((s) => {
    const steps = (s.start ?? s.tail).trim().split(/\s+/), share = play.share ?? s.share;
    const lens = s.lens ? s.lens.map((x) => (slow && x < 0.25 && steps.length > 2 ? frac(1, 4) : exact(x))) : times(steps.length, div(mul(d, exact(share ?? 0.5)), frac(steps.length)));
    return { ...s, lens };
  }).filter((s) => room(s, d));
  const equal = list.filter((s) => Boolean(s.start) === Boolean(list[0].start) && cmp(total(s), total(list[0])) === 0).length;
  return list.map((s, k) => (k < equal ? list[(k + variant) % equal] : s));
}
const total = (shape) => shape.lens.reduce((a, b) => add(a, b), [0, 1]);
const room = (shape, dur) => { const c = cmp(total(shape), dur); return shape.whole ? c === 0 : c < 0; };
/** Has the pattern a shape that this note could hold? Whether it sounds well with the other voices is found out only when it is painted. */
export const possible = (id, note, next, quick, play) => shapesOf(id, note, next?.pitch ? dia(next.pitch) - dia(note.pitch) : 0, quick, play).some((s) => room(s, note.dur) && (s.start ? !note.tieStop : next && !note.tieStart));
/** Notes that may carry an ornament at all. */
export const fit = (n, next) => Boolean(n.pitch && !n.with && cmp(n.dur, [1, 1]) >= 0 && n.role !== 'suspension' && n.role !== 'solo' && (!next || (next.pitch && next.role !== 'suspension')));

/** Paints ornaments on one voice. `wants(note, painted so far)` -> [{id, play, ...}] in order of preference; the first clean one is taken. `strict`: the other voices are painted too.
 *  @returns {{notes: object[], painted: {note: object, want: object}[]}} */
export function decorate(ex, all, V, wants, quick, strict = false) {
  const romantic = ex.settings?.language === 'romantic', beat = METRES[ex.metre].beat, brief = (s) => (romantic && (ex.tempo?.bpm ?? 72) > 66 && s.start && s.lens.length === 1 && cmp(s.lens[0], beat) > 0 ? { ...s, lens: [beat] } : s); // a romantic appoggiatura leans for two beats only in slow time
  const cap = V === 'S' && crested(ex) ? Math.max(...all.S.filter((n) => n.pitch).map((n) => midi(n.pitch))) : Infinity; // no ornament reaches the one high point of the melody
  const S = all[V], { harmonies } = ex, others = Object.keys(all).filter((v) => v !== V), out = [], painted = [], pitchAt = (v, t) => at(all[v], t)?.pitch;
  S.forEach((n, i) => {
    const next = S[i + 1] ?? null, stop = end(n), h = harmonies.findLast((x) => cmp(x.start, n.start) <= 0);
    const list = h && fit(n, next) ? wants(n, painted) : [];
    for (const want of list) for (const shape of shapesOf(want.id, n, next ? dia(next.pitch) - dia(n.pitch) : 0, quick, want.play, want.variant).map(brief)) {
      if (shape.start ? n.tieStop : n.tieStart || !next) continue;
      const made = build(n, next, shape, h, stop);
      if (made) { painted.push({ note: n, want }); return out.push(...made); }
    }
    return out.push({ start: n.start, dur: n.dur, pitch: n.pitch, harmony: n.harmony, role: n.role, join: n.tieStop, ...(n.with ? { with: n.with } : {}), ...(n.frame ? { frame: true } : {}), ...(n.summit ? { summit: true } : {}) });
  });
  return { notes: writeVoice(V, out, ex.metre), painted };

  function build(n, next, shape, first, stop) {
    const steps = (shape.start ?? shape.tail).split(' ').map(Number), used = total(shape), rest = sub(n.dur, used), toNext = next ? dia(next.pitch) - dia(n.pitch) : 0, goal = next?.pitch ?? n.pitch; // after the last note of the piece nothing follows
    if (!room(shape, n.dur)) return null;
    const line = [];
    let t = n.start;
    if (shape.tail) { line.push({ start: t, dur: rest, step: 0 }); t = add(t, rest); }
    steps.forEach((step, k) => { line.push({ start: t, dur: shape.lens[k], step }); t = add(t, shape.lens[k]); });
    if (shape.start && !shape.whole) line.push({ start: t, dur: rest, step: 0 });
    line.forEach((x, k) => {
      const h = harmonies.findLast((y) => cmp(y.start, x.start) <= 0) ?? first, after = line[k + 1]?.step ?? toNext;
      x.pitch = scaleNote(n.pitch, x.step, h, after > x.step); x.harmony = h.id;
      const tone = [...h.tones, h.bass].includes(pcDegree(h.key, x.pitch));
      const before = line[k - 1]?.step;
      x.role = x.step === 0 ? n.role : tone ? 'chord' : before === after ? 'neighbour' : 'passing'; x.join = k === 0 && n.tieStop;
    });
    if (line.filter((x) => midi(x.pitch) >= cap).length > (midi(n.pitch) >= cap ? 1 : 0) || line.some((x) => midi(x.pitch) > cap)) return null;
    const came = out.at(-1)?.pitch; // what really sounds just before, after a running melody or another ornament
    if (came && line[0].step && Math.abs(dia(line[0].pitch) - dia(came)) === 1 && Math.abs(midi(line[0].pitch) - midi(came)) > 2) return null; // no augmented step into an ornament
    const pitches = [...line.map((x) => x.pitch), goal], ok = line.every((x, k) => {
      const m = midi(x.pitch), to = pitches[k + 1], d = Math.abs(dia(to) - dia(x.pitch)), s = Math.abs(midi(to) - m);
      const odd = (d === 1 && s > 2) || (d === 3 && s === 6) || (d === 0 && s > 0) || d === 6 || d > 7; // augmented steps, tritones, false octaves
      const plainStep = k === line.length - 1 && x.step === 0; // the step of the exercise itself
      if ((odd && !plainStep) || m > RANGES.S[1] + 2 || (x.step && Math.abs(x.step) > 1 && shape.tail && jump(line, k, toNext) && x.role !== 'chord')) return false;
      if (strict && x.step && others.some((v) => all[v].some((o) => o.pitch && cmp(o.start, add(x.start, x.dur)) < 0 && cmp(end(o), x.start) > 0 && (V === 'B' ? midi(o.pitch) <= m : midi(o.pitch) >= m)))) return false;
      return others.every((v) => { const p = pitchAt(v, x.start); return !p || (V === 'B' ? midi(p) > m : v === 'B' || midi(p) < m) || (x.step === 0 && midi(p) === m); });
    });
    if (!ok || !clear(line, n, goal, stop)) return null;
    return line.map(({ step, ...x }) => x);
  }
  /** Reached or left by leap. */
  function jump(line, k, toNext) { return Math.abs(line[k].step - (line[k - 1]?.step ?? 0)) > 1 || Math.abs((line[k + 1]?.step ?? toNext) - line[k].step) > 1; }
  /** No new parallel fifths or octaves into the ornament or out of it. */
  function clear(line, n, goal, stop) {
    const i = S.indexOf(n), before = S[i - 1], tail = line.at(-1), onBeat = before && at(out, before.start)?.pitch, chord = harmonies.findLast((h) => cmp(h.start, n.start) < 0)?.start; // what stands there after the ornaments so far
    return others.every((v) => {
      const now = pitchAt(v, n.start), then = pitchAt(v, stop), ago = before && all[v].findLast((x) => cmp(x.start, n.start) < 0)?.pitch, first = before && pitchAt(v, before.start), end1 = all[v].findLast((x) => cmp(x.start, stop) < 0)?.pitch;
      const into = before?.pitch && !samePitch(line[0].pitch, n.pitch) && parallel(before.pitch, ago, line[0].pitch, now);
      const outOf = !samePitch(tail.pitch, n.pitch) && parallel(tail.pitch, end1, goal, then);
      const between = before?.pitch && !samePitch(line[0].pitch, n.pitch) && (parallel(onBeat, ago, line[0].pitch, now) || parallel(onBeat, first, line[0].pitch, now));
      const onward = !samePitch(line[0].pitch, n.pitch) && parallel(line[0].pitch, now, goal, then);
      const inside = line.some((x, k) => k && parallel(line[k - 1].pitch, all[v].findLast((y) => cmp(y.start, x.start) < 0)?.pitch, x.pitch, pitchAt(v, x.start)));
      const chords = chord && !samePitch(line[0].pitch, n.pitch) && harmonies.some((h) => cmp(h.start, n.start) === 0) && parallel(at(out, chord)?.pitch, pitchAt(v, chord), line[0].pitch, now) || romantic && chord && before?.pitch && !samePitch(line[0].pitch, n.pitch) && parallel(before.pitch, pitchAt(v, chord), line[0].pitch, now); // a running voice lies between: from chord to chord as well
      return !into && !between && !chords && !onward && !outOf && !inside;
    });
  }
}
const perfect = (a, b) => { const s = (midi(a) - midi(b) + 1200) % 12, d = (dia(a) - dia(b) + 700) % 7; return (s === 0 && d === 0) || (s === 7 && d === 4) ? s + 1 : s === 6 && d === 4 ? 7 : 0; };
export const parallel = (a, b, c, d) => Boolean(a && b && c && d && !samePitch(a, c) && !samePitch(b, d) && [1, 8].includes(perfect(c, d)) && (perfect(a, b) === perfect(c, d) || (perfect(a, b) === 7 && perfect(c, d) === 8))); // a diminished fifth must not open into a perfect one either
