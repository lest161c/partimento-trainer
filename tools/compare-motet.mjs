// node tools/compare-motet.mjs <folder of normalised scores> [--seeds n] [--only text] [--json file] [--md file] [--corpus-only]
// Measures real vocal scores and our own exercises with the same functions and sets them side by side: median (quarter to quarter) per group.
// A score is { id, composer, voices: [names, top first], metre, barQuarters?, pulse?, final, signature, notes: [[voice, onset, duration, midi, diatonicStep], ...] }, times in quarters.
// The PULSE is the note value on which suspensions fall and resolve (the minim in Palestrina); all times are given in pulses and
// "10 bars" always means 40 pulses, so that a 4/2 bar of minims and a 4/4 bar of quarters count alike.
import fs from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { genreSettings } from '../src/shared/genres.js';
import { METRES } from '../src/shared/constants.js';
import { midi } from '../src/shared/pitch.js';

const EPS = 1e-6, NATURAL = [0, 2, 4, 5, 7, 9, 11], LETTERS = 'CDEFGAB';
const mod = (a, b) => ((a % b) + b) % b, eq = (a, b) => Math.abs(a - b) < EPS, on = (t, grid) => { const r = mod(t, grid); return r < EPS || grid - r < EPS; };
export const quantile = (list, q) => { const s = list.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return NaN; const x = (s.length - 1) * q, i = Math.floor(x); return s[i] + (x - i) * ((s[i + 1] ?? s[i]) - s[i]); };
const median = (l) => quantile(l, 0.5), sum = (l) => l.reduce((a, b) => a + b, 0), mean = (l) => (l.length ? sum(l) / l.length : NaN), share = (l, f) => (l.length ? (100 * l.filter(f).length) / l.length : NaN);

/** Notes per voice, in order, with what follows and precedes without a rest. */
function lines(score) {
  const V = score.voices.map(() => []);
  for (const [v, at, len, m, step] of score.notes) V[v].push({ v, at, end: at + len, len, midi: m, step });
  for (let v = 0; v < V.length; v++) { // one note at a time: of two that begin together the longer stays, an overlap is cut
    const l = V[v].sort((a, b) => a.at - b.at || b.len - a.len).filter((n, i, all) => !i || !eq(n.at, all[i - 1].at)); V[v] = l;
    l.forEach((n, i) => { const q = l[i + 1]; if (q && q.at < n.end - EPS) { n.end = q.at; n.len = n.end - n.at; } });
    l.forEach((n, i) => { n.i = i; const p = l[i - 1], q = l[i + 1]; n.prev = p && p.end > n.at - EPS ? p : null; n.next = q && q.at < n.end + EPS ? q : null; }); }
  return V;
}
/** The note that sounds at t (attacked at t or held over it); with `before`, just before t. */
const sounding = (line, t, before = false) => { let lo = 0, hi = line.length - 1, r = null; while (lo <= hi) { const k = (lo + hi) >> 1; if (before ? line[k].at < t - EPS : line[k].at < t + EPS) { r = line[k]; lo = k + 1; } else hi = k - 1; } return r && (before ? r.end > t - EPS : r.end > t + EPS) ? r : null; };
const chordAt = (V, t, before) => V.map((l) => sounding(l, t, before)).filter(Boolean);
const lowest = (c) => c.reduce((a, b) => (b.midi < a.midi ? b : a));
/** Dissonant pair? Seconds, sevenths and their compounds always; fourth and tritone only against the lowest voice. */
const clash = (a, b, low) => { const d = mod(a.midi - b.midi, 12), i = Math.min(d, 12 - d); return i === 1 || i === 2 || ((i === 5 || i === 6) && (a === low || b === low) && !(i === 5 && mod((a === low ? b : a).midi - low.midi, 12) === 7)); };

const barOf = (score) => score.barQuarters ?? (() => { const [a, b] = (score.metre ?? '4/4').split('/').map(Number); return (a * 4) / b; })();
/** Weight of a moment in the bar: 0 = the barline, larger = weaker. */
function weight(t, score) { let k = 0, size = barOf(score); const x = t - (score.barOffset ?? 0); while (size > 0.1 && !on(x, size)) { size /= on(size / 3, 1) || on(size, 1.5) && !on(size, 1) ? 3 : 2; k++; } return k; }
const triple = (score) => /^(3|9)\//.test(score.metre ?? '');
/** Suspensions: a note, consonant at first, is held (or struck again) while another voice moves against it, and then falls a step. The clash falls on a
 *  stronger moment than its resolution, and the voice that made it stays until then: otherwise it is only passing. */
export function suspensions(V, score) {
  const out = [];
  for (const line of V) for (const n of line) {
    // the resolution: next note a step down, or after at most two ornamental notes
    let hold = n; while (hold.next && hold.next.midi === n.midi) hold = hold.next;
    const res = [hold.next, hold.next?.next, hold.next?.next?.next].findIndex((x) => x && x.step === n.step - 1 && n.midi - x.midi <= 2); if (res < 0) continue;
    if (n.prev && n.prev.midi === n.midi) continue; // begin with the first of repeated notes
    const target = [hold.next, hold.next?.next, hold.next?.next?.next][res];
    const times = [...new Set(V.flatMap((l) => l.filter((x) => x.v !== n.v && x.at > n.at + EPS && x.at < hold.end - EPS).map((x) => x.at)))].sort((a, b) => a - b);
    for (const t of times) {
      const now = chordAt(V, t), me = now.find((x) => x.v === n.v), low = lowest(now), hit = now.filter((x) => x !== me && eq(x.at, t) && clash(me, x, low)); if (!hit.length) continue;
      const was = chordAt(V, t, true), own = was.find((x) => x.v === n.v); if (!own || was.some((x) => x !== own && clash(own, x, lowest(was)))) continue;
      const len = target.at - t, prep = t - n.at; if (len < 0.25 - EPS || weight(t, score) > weight(target.at, score) || (weight(t, score) === weight(target.at, score) && !triple(score)) || !hit.some((h) => h.end > target.at - EPS) || prep < len / 2 - EPS || res > 0 && target.at - hold.next.at > len + EPS) continue;
      const then = chordAt(V, target.at), end = then.find((x) => x.v === n.v), foot = then.find((x) => x.v === low.v); // what matters is the voice that was lowest
      if (then.some((x) => x !== end && clash(end, x, lowest(then)) && hit.some((h) => h.v === x.v && h.midi === x.midi))) continue;
      const g = mod(me.step - low.step, 7) + 1, type = me === low ? '2-3 bass' : clash(me, low, low) ? { 2: '9-8', 4: '4-3', 7: '7-6', 5: '5-4' }[g] ?? 'other' : 'upper voices';
      out.push({ at: t, voice: n.v, len, prep, type, struck: eq(me.at, t), ornamented: res > 0, degree: mod(target.midi, 12), foot: Boolean(foot) }); break;
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
/** Pulse in quarters: given in the score (`pulse`, or `unit`, the tactus), or the most frequent length of a suspended dissonance. */
export function pulseOf(score, V = lines(score)) {
  if (score.pulse ?? score.unit) return score.pulse ?? score.unit;
  const count = new Map(); for (const s of suspensions(V, score)) if (s.len >= 0.5) count.set(s.len, (count.get(s.len) ?? 0) + 1);
  const best = [...count].sort((a, b) => b[1] - a[1])[0]; return best && best[1] >= 4 ? best[0] : Number(score.metre?.split('/')[1]) === 2 ? 2 : 1;
}

/** Same melody? Five notes: steps equal but for one that may differ by one (tonal answer); lengths of notes 2 to 4 equal, the first and last are free. */
function alike(a, b, i, j, sign = 1) {
  let off = 0; for (let k = 0; k < 4; k++) { const d = Math.abs((a[i + k + 1].step - a[i + k].step) * sign - (b[j + k + 1].step - b[j + k].step)); if (d > 1) return false; off += d; }
  if (off > 1) return false;
  for (let k = 1; k < 4; k++) if (!eq(a[i + k + 1].at - a[i + k].at, b[j + k + 1].at - b[j + k].at)) return false;
  return true;
}
const usable = (l, i, P) => { if (i + 4 >= l.length) return false; for (let k = 1; k < 5; k++) if (l[i + k].at - l[i + k - 1].end > EPS) return false; const s = l.slice(i, i + 5).map((n) => n.step); return new Set(s).size >= 3 && l[i + 4].at - l[i].at >= 1.5 * P - EPS; };
const REACH = 16; // pulses between an entry and its answer
export function imitation(V, P, sign = 1) {
  const heads = V.flatMap((l) => l.filter((n, i) => !i || n.at - l[i - 1].end >= P - EPS)), answers = [], partner = new Set();
  for (const h of heads) {
    if (!usable(V[h.v], h.i, P)) continue;
    for (const l of V) if (l !== V[h.v]) for (const n of l) {
      const wait = n.at - h.at; if (wait < 0.5 * P - EPS) continue; if (wait > REACH * P + EPS) break;
      if (usable(l, n.i, P) && alike(V[h.v], l, h.i, n.i, sign)) { answers.push({ from: h, to: n, wait: wait / P, pitch: l[n.i + 4].step - V[h.v][h.i + 4].step, entry: heads.includes(n) }); partner.add(h); partner.add(n); break; }
    }
  }
  // each answer once, with the nearest model
  const once = new Map(); for (const a of answers) { const k = `${a.to.v} ${a.to.at}`; if (!once.has(k) || once.get(k).wait > a.wait) once.set(k, a); }
  const good = heads.filter((h) => usable(V[h.v], h.i, P));
  return { answers: [...once.values()], heads, share: share(good, (h) => partner.has(h)) };
}
/** Entries after a rest whose first three notes agree in steps and rhythm with another voice's entry: finds short heads too, but also more by chance. */
export function shortEntries(V, P, sign = 1) {
  const heads = V.flatMap((l) => l.filter((n, i) => (!i || n.at - l[i - 1].end >= P - EPS) && n.next?.next)), same = (a, b) => { const x = [a, a.next, a.next.next], y = [b, b.next, b.next.next]; return [0, 1].every((k) => (x[k + 1].step - x[k].step) * sign === y[k + 1].step - y[k].step && eq(x[k + 1].at - x[k].at, y[k + 1].at - y[k].at)) && x.some((n) => n.step !== x[0].step); };
  return heads.filter((b) => heads.some((a) => a.v !== b.v && b.at - a.at >= 0.5 * P - EPS && b.at - a.at <= REACH * P + EPS && same(a, b))).length;
}
/** Share of all five-note windows that return in another voice within REACH, whether or not a rest precedes. */
function echo(V, P, sign) { let all = 0, hit = 0; for (const a of V) for (const n of a) { if (!usable(a, n.i, P)) continue; all++; if (V.some((l) => l !== a && l.some((m) => m.at - n.at >= 0.5 * P - EPS && m.at - n.at <= REACH * P + EPS && usable(l, m.i, P) && alike(a, l, n.i, m.i, sign)))) hit++; } return all ? (100 * hit) / all : NaN; }

/** Clausula pairs: one voice rises 7-1 while another falls 2-1 onto the same note, one of the two steps a semitone. */
export function cadences(V, P, end) {
  const out = [];
  for (const up of V.flat()) {
    const t = up.at, p = up.prev; if (!p || up.step !== p.step + 1 || p.len < 0.5 * P - EPS || up.len < P - EPS || !on(t, P)) continue;
    const rise = up.midi - p.midi, down = V.map((l) => sounding(l, t)).find((x) => x && x.v !== up.v && eq(x.at, t) && x.prev && x.prev.step === x.step + 1 && mod(x.step - up.step, 7) === 0 && x.len >= P - EPS && x.prev.midi - x.midi + rise === 3);
    const now = chordAt(V, t), low = lowest(now), five = low.prev && eq(low.at, t) && low.v !== up.v && mod(low.midi - up.midi, 12) === 0 && mod(low.prev.midi - low.midi, 12) === 7 && rise === 1;
    if (!down && !five) continue; if (rise > 2) continue;
    let q = p, k = 0; while (q.prev && k < 3 && q.prev.step <= up.step && t - q.prev.end < 1.5 * P) { q = q.prev; k++; if (q.step === up.step) break; } // 1-7-1, also with ornaments
    const held = now.filter((x) => x.at < t - EPS), others = now.filter((x) => x.v !== up.v && x.v !== down?.v);
    const c = { at: t, pc: mod(up.midi, 12), step: mod(up.step, 7), pair: Boolean(down), phrygian: Boolean(down) && rise === 2, bass: Boolean(five), syncopated: q.step === up.step && q !== p, held: held.length > 0, others: others.length,
      enters: V.some((l) => l.some((n, i) => i && n.at - l[i - 1].end >= P - EPS && Math.abs(n.at - t) <= 2 * P + EPS)), stops: !held.length && !V.flat().some((n) => n.at > t + EPS && n.at < t + 2 * P - EPS), last: t + up.len > end - EPS || end - t <= 4 * P };
    const near = out.find((o) => o.pc === c.pc && Math.abs(o.at - t) < 2 * P - EPS); if (near) { near.pair ||= c.pair; near.bass ||= c.bass; near.syncopated ||= c.syncopated; } else out.push(c);
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Sonority above the lowest voice: 'triad', 'sixth', 'open' (no third or sixth), 'bare' (third or sixth alone), 'dissonant'. */
export function sonority(pitches) {
  const low = Math.min(...pitches), s = new Set(pitches.map((m) => mod(m - low, 12))); s.delete(0); const k = [...s].sort((a, b) => a - b).join();
  if (k === '3,7' || k === '4,7') return 'triad'; if (['3,8', '3,9', '4,9'].includes(k)) return 'sixth'; if (k === '' || k === '7') return 'open'; if (['3', '4', '8', '9'].includes(k)) return 'bare'; return 'dissonant';
}
const rootOf = (c) => { const kind = sonority(c.map((x) => x.midi)), low = lowest(c); return kind === 'triad' || kind === 'open' || (kind === 'bare' && [3, 4].some((d) => c.some((x) => mod(x.midi - low.midi, 12) === d))) ? mod(low.step, 7) : kind === 'sixth' || kind === 'bare' ? mod(low.step - 2, 7) : null; };

const FOR_SINGERS = ['soundingShare', 'fullTime', 'thinTime', 'restShare', 'rests', 'restLength', 'lastEntry', 'attacksPerPulse', 'oneVoiceAttacks', 'togetherness', 'homorhythm', 'heldOver', 'independence', 'entries', 'entriesChance', 'entriesAfterRest', 'entriesShort', 'entriesShortChance', 'imitativePhrases', 'imitativePhrasesChance', 'echo', 'echoChance', 'answerWait', 'answerOctave', 'answerFifthFourth', 'phrases'];
const isContinuo = (name) => /^(BC|Bc|Continuo|Basso continuo|Organo)$/i.test(name);
/** All metrics of a piece. A continuo counts for harmony and dissonance, not for texture and imitation. */
export function measure(score) {
  const r = measureAll(score), k = score.voices.findIndex(isContinuo); if (k < 0 || score.voices.length < 3) return r;
  const left = (v) => v - (v > k), s = measureAll({ ...score, pulse: r.pulse, voices: score.voices.filter((_, v) => v !== k), notes: score.notes.filter((n) => n[0] !== k).map((n) => [left(n[0]), ...n.slice(1)]) });
  for (const x of FOR_SINGERS) r[x] = s[x]; return r;
}
function measureAll(score) {
  const V = lines(score).filter((l) => l.length), all = V.flat(); V.forEach((l, v) => l.forEach((n) => { n.v = v; }));
  const P = pulseOf(score, V), end = Math.max(...all.map((n) => n.end)), start = Math.min(...all.map((n) => n.at)), total = end - start, tens = total / (40 * P), n = V.length, r = { pulse: P, voices: n, pulses: total / P };
  const barQ = barOf(score), group = on(barQ / P, 3) && !on(barQ / P, 2) ? 3 : 2, offset = score.barOffset ?? 0, origin = Math.floor((start - offset) / barQ + EPS) * barQ + offset, strong = (t) => on(t - offset, group * P);
  // 1 texture
  const cuts = [...new Set(all.flatMap((x) => [x.at, x.end]))].sort((a, b) => a - b), spans = cuts.slice(0, -1).map((t, i) => ({ t, len: cuts[i + 1] - t, now: chordAt(V, t) }));
  const time = (f) => (100 * sum(spans.filter(f).map((s) => s.len))) / total;
  r.sounding = sum(spans.map((s) => s.len * s.now.length)) / total; r.soundingShare = (100 * r.sounding) / n; r.fullTime = time((s) => s.now.length === n); r.thinTime = time((s) => s.now.length <= n / 2);
  r.restShare = median(V.map((l) => 100 * (1 - sum(l.map((x) => x.len)) / total)));
  const rests = V.flatMap((l) => l.slice(1).map((x, i) => x.at - l[i].end).filter((d) => d >= P - EPS)); r.rests = rests.length / n / tens; r.restLength = median(rests) / P || (rests.length ? 0 : NaN);
  r.lastEntry = (Math.max(...V.map((l) => l[0].at)) - start) / P;
  // 2 attacks
  const hits = [...new Set(all.map((x) => x.at))].sort((a, b) => a - b).map((t, i, l) => { const now = chordAt(V, t); return { t, len: (l[i + 1] ?? end) - t, k: now.filter((x) => eq(x.at, t)).length, now: now.length }; });
  r.attacksPerPulse = hits.length / (total / P); r.oneVoiceAttacks = share(hits, (h) => h.k === 1); r.togetherness = 100 * mean(hits.filter((h) => h.now > 1).map((h) => h.k / h.now));
  r.homorhythm = (100 * sum(hits.filter((h) => h.now >= 3 && h.k === h.now).map((h) => h.len))) / total;
  const lines4 = Array.from({ length: Math.floor(total / (4 * P)) - 1 }, (_, i) => origin + (i + 1) * 4 * P); r.heldOver = share(lines4, (t) => chordAt(V, t).some((x) => x.at < t - EPS));
  // 3 independence of rhythm
  const pairs = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { let both = 0, any = 0; for (const h of hits) { const x = sounding(V[a], h.t), y = sounding(V[b], h.t); if (!x || !y) continue; const i = eq(x.at, h.t), j = eq(y.at, h.t); if (i || j) any++; if (i && j) both++; } if (any > 7) pairs.push(100 * (1 - both / any)); } r.independence = mean(pairs);
  // 4 imitation
  const im = imitation(V, P), mirror = imitation(V, P, -1); r.entries = im.answers.length / tens; r.entriesChance = mirror.answers.length / tens; r.entriesAfterRest = im.answers.filter((a) => a.entry).length / tens; r.imitativePhrases = im.share; r.imitativePhrasesChance = mirror.share;
  r.entriesShort = shortEntries(V, P) / tens; r.entriesShortChance = shortEntries(V, P, -1) / tens;
  r.echo = echo(V, P, 1); r.echoChance = echo(V, P, -1); r.answerWait = median(im.answers.map((a) => a.wait)); const iv = im.answers.map((a) => mod(a.pitch, 7));
  r.answerOctave = share(iv, (x) => x === 0); r.answerFifthFourth = share(iv, (x) => x === 4 || x === 3); r.phrases = im.heads.length / n / tens;
  // 5 melody
  const upper = V.slice(0, -1), moves = (ls) => ls.flatMap((l) => l.filter((x) => x.next).map((x) => ({ d: x.next.step - x.step, s: x.next.midi - x.midi, then: x.next.next ? x.next.next.step - x.next.step : null })));
  for (const [name, ls] of [['', upper], ['Bass', V.slice(-1)]]) { const m = moves(ls), a = m.map((x) => Math.abs(x.d)); r[`repeat${name}`] = share(a, (d) => d === 0); r[`step${name}`] = share(a, (d) => d === 1); r[`third${name}`] = share(a, (d) => d === 2); r[`fourthFifth${name}`] = share(a, (d) => d === 3 || d === 4); r[`bigLeap${name}`] = share(a, (d) => d > 4); }
  const leaps = moves(V).filter((x) => Math.abs(x.d) >= 3 && x.then !== null); r.leapTurned = share(leaps, (x) => x.then * x.d < 0); r.leapTurnedStep = share(leaps, (x) => x.then === -Math.sign(x.d));
  r.range = median(V.map((l) => Math.max(...l.map((x) => x.midi)) - Math.min(...l.map((x) => x.midi))));
  r.run = median(V.map((l) => { let best = 1, k = 1, dir = 0; for (const x of l) { const d = x.next ? x.next.step - x.step : 0; if (Math.abs(d) === 1 && d === dir) k++; else if (Math.abs(d) === 1) { k = 2; dir = d; } else { k = 1; dir = 0; } best = Math.max(best, k); } return best; }));
  r.crossing = time((s) => s.now.some((a, i) => s.now[i + 1] && a.midi < s.now[i + 1].midi));
  // 6 lengths of notes, in pulses
  const len = all.map((x) => x.len / P), size = new Map(); for (const x of len) { const k = x.toFixed(2); size.set(k, (size.get(k) ?? 0) + 1); }
  for (const [k, f] of [['quarterPulse', (x) => x < 0.5 - EPS], ['halfPulse', (x) => eq(x, 0.5)], ['onePulse', (x) => eq(x, 1)], ['dotted', (x) => eq(x, 1.5) || eq(x, 0.75) || eq(x, 3)], ['twoPulses', (x) => eq(x, 2)], ['longer', (x) => x > 3 + EPS]]) r[k] = share(len, f);
  r.rhythmBits = -sum([...size.values()].map((c) => (c / len.length) * Math.log2(c / len.length))); r.syncopated = share(all, (x) => on(x.at, P) && !strong(x.at) && x.end > Math.ceil(x.at / (group * P) + EPS) * group * P + EPS); r.notesPerVoice = median(V.map((l) => l.length / (sum(l.map((x) => x.len)) / P)));
  // 7 sonorities
  const sus = suspensions(V, score), beats = Array.from({ length: Math.ceil((end - origin) / P - EPS) }, (_, i) => origin + i * P).map((t) => ({ t, now: chordAt(V, t) }));
  for (const [name, f] of [['Strong', (b) => strong(b.t)], ['Weak', (b) => !strong(b.t)]]) { const s = beats.filter((b) => b.now.length > 2 && f(b)).map((b) => sonority(b.now.map((x) => x.midi))); for (const k of ['triad', 'sixth', 'open', 'bare', 'dissonant']) r[k + name] = share(s, (x) => x === k); }
  // 8 dissonance
  r.suspensions = sus.length / tens; for (const k of ['7-6', '4-3', '9-8', '2-3 bass', 'upper voices']) r[`sus ${k}`] = sus.filter((s) => s.type === k).length / tens;
  r.suspensionLength = median(sus.map((s) => s.len / P));
  const pulsesWithTwo = beats.filter((b) => b.now.length > 1), faulty = (b) => { const low = lowest(b.now); return b.now.some((x) => b.now.some((y) => y.v > x.v && clash(x, y, low) && (eq(x.at, b.t) || eq(y.at, b.t)) && !sus.some((s) => (s.voice === x.v || s.voice === y.v) && s.at <= b.t + EPS && s.at + s.len > b.t + EPS))); };
  r.unpreparedStrong = share(pulsesWithTwo.filter((b) => strong(b.t)), faulty); r.unpreparedWeak = share(pulsesWithTwo.filter((b) => !strong(b.t)), faulty);
  const loose = all.filter((x) => { const now = chordAt(V, x.at), me = now.find((y) => y.v === x.v), low = lowest(now); if (!me || !now.some((y) => y !== me && y.at < x.at - EPS && clash(me, y, low))) return false; if (sus.some((s) => s.at <= x.at + EPS && s.at + s.len > x.at + EPS)) return false; return !(x.prev && x.next && Math.abs(x.prev.step - x.step) <= 1 && Math.abs(x.next.step - x.step) <= 1); }); r.dissonanceByLeap = loose.length / tens;
  // 9 harmony and bass
  let last = null; const roots = []; for (const b of beats) { if (b.now.length < 2) continue; const x = rootOf(b.now); if (x !== null && x !== last) { roots.push({ t: b.t, x, d: last === null ? null : mod(x - last, 7) }); last = x; } } const rd = roots.slice(1).map((x) => x.d);
  r.harmonicRhythm = (4 * roots.length) / (total / P); r.rootFallFifth = share(rd, (d) => d === 3); r.rootRiseFifth = share(rd, (d) => d === 4); r.rootThird = share(rd, (d) => d === 2 || d === 5); r.rootStep = share(rd, (d) => d === 1 || d === 6); r.bassNotes = V.at(-1).length / tens;
  // 10 cadences
  // A formal cadence has the syncope 1-7-1 and a partner, 2-1 or the bass 5-1; every other meeting of 7-1 with 2-1 or 5-1 is counted apart, much of it is passing.
  const cad = cadences(V, P, end), formal = cad.filter((c) => c.syncopated), inner = formal.filter((c) => !c.last), home = score.final ? mod(NATURAL[LETTERS.indexOf(score.final[0])] + (score.final[1] === '#' ? 1 : score.final[1] === 'b' ? -1 : 0), 12) : null;
  r.cadences = formal.length / tens; r.cadencesPlain = (cad.length - formal.length) / tens; r.cadenceWithTenor = share(formal, (c) => c.pair); r.cadenceWithBass = share(formal, (c) => c.bass); r.cadencePhrygian = share(formal, (c) => c.phrygian);
  r.cadenceHeld = share(inner, (c) => c.held); r.cadenceEnters = share(inner, (c) => c.enters); r.cadenceStops = share(inner, (c) => c.stops); r.cadenceDegrees = new Set(inner.map((c) => c.pc)).size; r.cadenceHome = home === null ? NaN : share(inner, (c) => c.pc === home); r.cadenceFifth = home === null ? NaN : share(inner, (c) => mod(c.pc - home, 12) === 7);
  // 11 repetition: bars of four pulses (three in triple time) that sound again exactly
  const B = (group === 3 ? 3 : 4) * P, keys = Array.from({ length: Math.floor((end - origin) / B + EPS) }, (_, i) => { const a = origin + i * B, l = V.map((v) => v.filter((x) => x.at >= a - EPS && x.at < a + B - EPS).map((x) => `${(x.at - a).toFixed(2)}:${x.midi}`).join(' ')); return { full: l.join('|'), n: l.join(' ').trim().split(' ').length }; }).filter((k) => k.n >= 4);
  const seen = new Set(); let again = 0; for (const k of keys) { if (seen.has(k.full)) again++; seen.add(k.full); } r.repeatedBars = keys.length ? (100 * again) / keys.length : NaN;
  // 12 accidentals
  const sig = Object.fromEntries([...LETTERS].map((_, i) => [i, 0])), f = score.signature ?? 0; for (let i = 0; i < Math.abs(f); i++) sig[f > 0 ? [3, 0, 4, 1, 5, 2, 6][i] : [6, 2, 5, 1, 4, 0, 3][i]] = Math.sign(f);
  const alter = all.map((x) => x.midi - (Math.floor(x.step / 7) + 1) * 12 - NATURAL[mod(x.step, 7)] - sig[mod(x.step, 7)]); r.raised = share(alter, (a) => a > 0); r.lowered = share(alter, (a) => a < 0);
  const tally = {}; for (const c of inner) { const k = home === null ? '?' : mod(c.pc - home, 12); tally[k] = (tally[k] ?? 0) + 1; } r.degrees = tally; r.answerIntervals = im.answers.map((a) => a.pitch); r.susLengths = sus.map((s) => s.len);
  return r;
}

/** One of our exercises in the shape of a normalised score. */
export function fromExercise(x) {
  const num = ([a, b]) => a / b, M = METRES[x.metre], notes = [];
  x.voices.forEach((v, i) => { let open = null; for (const n of x.notes[v.id]) { if (!n.pitch) { open = null; continue; } if (n.tieStop && open) { open[2] += num(n.dur); continue; } const p = n.pitch; open = [i, num(n.start), num(n.dur), midi(p), p.octave * 7 + LETTERS.indexOf(p.step)]; notes.push(open); } });
  return { id: x.id, voices: x.voices.map((v) => v.id), metre: x.metre, barQuarters: num(M.bar), pulse: num(M.slot), final: x.key.tonic.step + ({ '-1': 'b', 1: '#' }[x.key.tonic.alter] ?? ''), signature: x.fifths, notes };
}

// ---------------------------------------------------------------- comparison
const REN = ['pavane', 'galliard', 'almain', 'saltarello', 'branle', 'folia', 'passamezzo', 'motet', 'chanson'], KEYS = [['C', 'major'], ['D', 'minor'], ['G', 'major'], ['A', 'minor'], ['F', 'major'], ['G', 'minor']];
const REN_BLOCKS = ['ren_tenor', 'ren_basis', 'ren_plagal', 'ren_landini', 'ren_fauxbourdon', 'seq_step56', 'seq_step76', 'sus_76'], ids = (l) => l.map((id) => ({ id, weight: 2 }));
export function cases(seeds) {
  const out = [], add = (group, i, s) => out.push({ group, seed: i + 1, settings: { ...s, seed: i + 1 } }), key = (i) => ({ tonic: KEYS[i % 6][0], mode: KEYS[i % 6][1] });
  for (let i = 0; i < seeds; i++) {
    for (const g of REN) add(`ren ${g}`, i, genreSettings(g, { key: key(i) }));
    add('ren style motet, free', i, { language: 'renaissance', style: 'ren_motet', key: key(i), metre: ['2/2', '4/4', '3/4'][i % 3], bars: 24, blocks: ids(REN_BLOCKS), surplus: 'draw', texture: { voices: 4 } });
    add('ren style dance, free', i, { language: 'renaissance', style: 'ren_dance', key: key(i), metre: ['3/4', '4/4', '2/2', '6/8'][i % 4], bars: 24, blocks: ids([...REN_BLOCKS, 'dim_bass']), surplus: 'draw', texture: { voices: 3 + (i % 2) } });
    add('bar learned, imitation', i, { style: 'learned', key: key(i), metre: ['4/4', '2/2', '3/4'][i % 3], bars: 16, difficulty: 4, blocks: ids(['imitation', 'seq_step76', 'cad_double']), texture: { voices: 2 + (i % 3) } });
    add('bar learned, plain', i, { style: 'learned', key: key(i), metre: ['4/4', '2/2'][i % 2], bars: 24, difficulty: 4, blocks: ids(['seq_fifths', 'sus_chain', 'seq_down3_up2', 'cad_double']), texture: { voices: 3 + (i % 2) } });
    add('bar chorale style', i, { style: 'chorale', key: key(i), metre: '4/4', bars: 16, blocks: ids(['sus_43', 'sus_98', 'cad_compound']), texture: { voices: 4 } });
    add('bar strict', i, { style: 'strict', key: key(i), metre: '4/4', bars: 16 });
    for (const g of ['chorale', 'allemande', 'concerto']) add(`bar ${g}`, i, genreSettings(g, { key: key(i) }));
    for (const g of ['song', 'intermezzo', 'fantasia']) add(`rom ${g}`, i, genreSettings(g, { key: key(i) }));
  }
  return out;
}
export const METRICS = [ // name, label, decimals
  ['soundingShare', 'voices sounding, % of all', 0], ['fullTime', 'time with all voices, %', 0], ['thinTime', 'time with half the voices or fewer, %', 0], ['restShare', 'rests per voice, % of time', 0], ['rests', 'rests per voice and 10 bars', 1], ['restLength', 'length of a rest, pulses', 1], ['lastEntry', 'last voice enters after, pulses', 0],
  ['attacksPerPulse', 'moments of attack per pulse', 2], ['oneVoiceAttacks', 'attacks by one voice alone, %', 0], ['togetherness', 'share of voices attacking together, %', 0], ['homorhythm', 'homorhythmic time, %', 0], ['heldOver', 'barlines with a note held over, %', 0], ['independence', 'rhythmic independence of pairs, %', 0],
  ['entries', 'imitative entries per 10 bars', 1], ['entriesChance', '  the same upside down (chance)', 1], ['entriesAfterRest', '  of these after a rest', 1], ['entriesShort', 'entries of three equal notes after a rest', 1], ['entriesShortChance', '  the same upside down (chance)', 1], ['imitativePhrases', 'phrases that take part in imitation, %', 0], ['imitativePhrasesChance', '  by chance', 0], ['echo', 'five-note turns that return in another voice, %', 0], ['echoChance', '  by chance', 0], ['answerWait', 'answer after, pulses', 1], ['answerOctave', 'answers at unison or octave, %', 0], ['answerFifthFourth', 'answers at fourth or fifth, %', 0], ['phrases', 'phrases per voice and 10 bars', 1],
  ['repeat', 'upper voices: repeated notes, %', 0], ['step', 'upper voices: steps, %', 0], ['third', 'upper voices: thirds, %', 0], ['fourthFifth', 'upper voices: fourths and fifths, %', 0], ['bigLeap', 'upper voices: sixths and wider, %', 1], ['repeatBass', 'bass: repeated notes, %', 0], ['stepBass', 'bass: steps, %', 0], ['thirdBass', 'bass: thirds, %', 0], ['fourthFifthBass', 'bass: fourths and fifths, %', 0], ['bigLeapBass', 'bass: sixths and wider, %', 1], ['leapTurned', 'leaps followed by a turn back, %', 0], ['leapTurnedStep', '  by step, %', 0], ['range', 'range of a voice, semitones', 0], ['run', 'longest run by step, notes', 0], ['crossing', 'time with crossed voices, %', 0],
  ['notesPerVoice', 'notes per pulse in a voice', 2], ['quarterPulse', 'lengths: under half a pulse, %', 0], ['halfPulse', 'half a pulse, %', 0], ['onePulse', 'one pulse, %', 0], ['dotted', 'dotted, %', 0], ['twoPulses', 'two pulses, %', 0], ['longer', 'longer than three, %', 0], ['rhythmBits', 'variety of lengths, bits', 2], ['syncopated', 'syncopated notes, %', 1],
  ['triadStrong', 'strong beats: triads, %', 0], ['sixthStrong', 'strong: sixth chords, %', 0], ['openStrong', 'strong: open, %', 0], ['bareStrong', 'strong: third or sixth alone, %', 0], ['dissonantStrong', 'strong: dissonant, %', 0], ['triadWeak', 'weak beats: triads, %', 0], ['sixthWeak', 'weak: sixth chords, %', 0], ['openWeak', 'weak: open, %', 0], ['bareWeak', 'weak: third or sixth alone, %', 0], ['dissonantWeak', 'weak: dissonant, %', 0],
  ['suspensions', 'suspensions per 10 bars', 1], ['sus 7-6', '7-6', 1], ['sus 4-3', '4-3', 1], ['sus 9-8', '9-8', 1], ['sus 2-3 bass', '2-3 in the lowest voice', 1], ['sus upper voices', 'between upper voices only', 1], ['suspensionLength', 'dissonance lasts, pulses', 1], ['unpreparedStrong', 'strong beats with unprepared dissonance, %', 1], ['unpreparedWeak', 'weak beats, %', 1], ['dissonanceByLeap', 'dissonances not by step, per 10 bars', 1],
  ['harmonicRhythm', 'changes of root per bar of 4 pulses', 2], ['rootFallFifth', 'root falls a fifth, %', 0], ['rootRiseFifth', 'root rises a fifth, %', 0], ['rootThird', 'root moves a third, %', 0], ['rootStep', 'root moves a step, %', 0],
  ['cadences', 'formal cadences (1-7-1 with 2-1 or 5-1) per 10 bars', 1], ['cadencesPlain', 'other 7-1 with 2-1 or 5-1, per 10 bars', 1], ['cadenceWithTenor', 'formal cadences with 2-1, %', 0], ['cadenceWithBass', 'formal cadences with bass 5-1, %', 0], ['cadencePhrygian', 'Phrygian among them, %', 0], ['cadenceHeld', 'inner cadences with a note held across, %', 0], ['cadenceEnters', 'inner cadences where a voice enters, %', 0], ['cadenceStops', 'inner cadences where all stop, %', 0], ['cadenceDegrees', 'different cadence notes', 0], ['cadenceHome', 'inner cadences on the final, %', 0], ['cadenceFifth', 'on its fifth, %', 0],
  ['repeatedBars', 'bars that repeat an earlier one, %', 0], ['raised', 'raised notes, %', 1], ['lowered', 'lowered notes, %', 1],
];
export function aggregate(rows) { return Object.fromEntries(METRICS.map(([k]) => { const l = rows.map((r) => r[k]).filter(Number.isFinite); return [k, { n: l.length, med: median(l), lo: quantile(l, 0.25), hi: quantile(l, 0.75) }]; })); }
/** Distance of a group from a model in each metric, in units of the model's own spread (half the range from quarter to quarter, at least a tenth of the median). */
export function distance(agg, model) { return Object.fromEntries(METRICS.map(([k, , d]) => { const a = agg[k], m = model[k]; return [k, a.n && m.n ? Math.abs(a.med - m.med) / Math.max((m.hi - m.lo) / 2, Math.abs(m.med) / 10, 0.5 * 10 ** -d) : NaN]; })); }
function made(c) { try { const x = generate(c.settings).exercise, s = fromExercise(x); return { ...c, settings: undefined, blocks: x.blocks.map((b) => b.id), row: measure(s), score: s }; } catch (e) { if (e.code !== 'NO_SOLUTION') throw e; return { ...c, failed: true }; } }

if (!isMainThread) parentPort.on('message', (c) => parentPort.postMessage(made(c)));
else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; }, folder = process.argv[2], only = arg('only');
  if (!folder) { console.error('node tools/compare-motet.mjs <folder> [--seeds n] [--only text] [--json file] [--md file] [--corpus-only]'); process.exit(1); }
  const rows = [], failed = [];
  for (const f of fs.readdirSync(folder).filter((x) => x.endsWith('.json')).sort()) {
    let s; try { s = JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8')); } catch (e) { console.error(`${f}: ${e.message}`); continue; }
    if (!Array.isArray(s.notes) || !s.notes.length || !s.voices) { console.error(`${f}: not a normalised score, left out`); continue; }
    const size = s.voices.filter((v) => !isContinuo(v)).length, group = `${s.composer} ${s.kind ?? ''}${s.composer === 'Praetorius' && s.kind === 'motet' ? (size < 4 ? ', 2-3 voices' : ', 4-6 voices') : ''}`;
    rows.push({ group, id: s.id, real: true, kind: s.kind, row: measure(s) });
  }
  if (!process.argv.includes('--corpus-only')) {
    const todo = cases(Number(arg('seeds', 6))).filter((c) => !only || c.group.includes(only));
    await Promise.all([0, 1].map(() => new Promise((done, fail) => { const w = new Worker(fileURLToPath(import.meta.url)), give = () => { const c = todo.shift(); if (c) w.postMessage(c); else w.terminate().then(done); }; w.on('message', (r) => { if (r.failed) failed.push(`${r.group} ${r.seed}`); else { rows.push({ ...r, id: `${r.group} ${r.seed}`, score: undefined }); if (r.group === 'ren motet') rows.push({ group: 'ren motet, minim pulse', id: `ren motet/2 ${r.seed}`, row: measure({ ...r.score, pulse: 2 }) }); } give(); }); w.on('error', fail); give(); })));
  }
  const groups = [...new Set(rows.map((r) => r.group))].sort((a, b) => rows.some((r) => r.real && r.group === b) - rows.some((r) => r.real && r.group === a) || a.localeCompare(b)), agg = Object.fromEntries(groups.map((g) => [g, aggregate(rows.filter((r) => r.group === g).map((r) => r.row))])), count = (g) => rows.filter((r) => r.group === g).length;
  const cell = (x, d) => (x.n ? `${x.med.toFixed(d)} (${x.lo.toFixed(d)}–${x.hi.toFixed(d)})` : '-'), md = [`| metric | ${groups.map((g) => `${g} (${count(g)})`).join(' | ')} |`, `|${'---|'.repeat(groups.length + 1)}`, ...METRICS.map(([k, label, d]) => `| ${label.trim()} | ${groups.map((g) => cell(agg[g][k], d)).join(' | ')} |`)].join('\n');
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ rows, agg, failed }));
  if (arg('md')) fs.writeFileSync(arg('md'), `${md}\n`); else console.log(md);
  console.log(`${rows.length} pieces; no solution: ${failed.join(', ') || 'none'}`);
}
