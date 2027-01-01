// Faults of romantic pieces as they are played, found in an independent reading of whole pieces. Each function returns the places [{at: quarters, text}] of one kind of fault.
import { METRES } from '../../src/shared/constants.js';
import { toNumber as q } from '../../src/shared/fraction.js';
import { degreePc, dia, midi } from '../../src/shared/pitch.js';
import { generate } from '../../src/generate.js';
import { figurate } from '../../src/figuration/index.js';
import { COMBINATION_BY_ID, figurationOf } from '../../src/shared/combinations.js';
import { playOf } from '../../src/figuration/scenes.js';
import { ROMANTIC, settingsOf } from '../../tools/research/texture.mjs';

const E = 1e-6, pc = (p) => midi(p) % 12, tones = (h) => [h.bass, ...h.tones].map((d) => midi({ ...degreePc(h.key, d), octave: 4 }) % 12), stop = (n) => q(n.start) + q(n.dur), at = (ex, t) => ex.harmonies.findLast((h) => q(h.start) <= t + E), keys = (n) => [n.pitch, ...(n.with ?? [])].map(midi);
const name = (m) => ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12] + (Math.floor(m / 12) - 1);
/** The pieces: each combination with these seeds, as composed and as played. */
export const pieces = (seeds, ids = ROMANTIC) => ids.flatMap((id) => seeds.map((seed) => { const plain = generate(settingsOf(id, seed)).exercise; return { id, seed, plain, ex: figurate(plain, figurationOf(COMBINATION_BY_ID[id], {})) }; }));
/** Attacks of one voice with their whole length. */
export function struck(ex, v) {
  const out = [];
  for (const n of ex.notes[v] ?? []) { if (!n.pitch) continue; if (n.tieStop && out.length) out.at(-1).b = stop(n); else out.push({ v, a: q(n.start), b: stop(n), n, m: keys(n) }); }
  return out;
}
const under = (ex) => ['A', 'T', 'B'].flatMap((v) => struck(ex, v)), bar = (ex) => q(METRES[ex.metre].bar), beatOf = (ex) => (ex.metre.endsWith('/8') ? 1.5 : ex.metre === '2/2' ? 2 : 1), by = (list, of) => [...Map.groupBy(list, of)].sort((a, b) => a[0] - b[0]), round = (t) => Math.round(t * 1000) / 1000;

const own = (h, p) => tones(h).includes(pc(p)) || (h.bass === '5' && h.tones.includes('3') && h.tones.includes('4') && pc(p) === midi({ ...degreePc(h.key, '2'), octave: 4 }) % 12) || (h.tones.every((d) => ['1', '3', 'b3'].includes(d)) && h.bass === '1' && pc(p) === midi({ ...degreePc(h.key, '5'), octave: 4 }) % 12); // the fifth that a chord leaves out
/** A chord note that the harmony does not list, since no other voice has it: with it the chord is a triad or a seventh chord in thirds. */
const left = (h, p) => { const l = [...new Set([...tones(h), pc(p)])]; return l.length > 2 && l.some((r) => { const s = l.map((x) => mod12(x - r)).sort((a, b) => a - b).join(); return ['0,3,7', '0,4,7', '0,3,6', '0,4,8', '0,4,10', '0,3,10', '0,4,11', '0,4,7,10', '0,3,7,10', '0,4,7,11', '0,3,6,10', '0,3,6,9'].includes(s); }); };
/** Notes of the melody outside the sounding chord for more than one beat (two in slow time) that no step resolves, or for more than two beats at all. */
export function frozen(ex) {
  const S = struck(ex, 'S').filter((x) => x.n.role !== 'solo'), beat = beatOf(ex), slow = (ex.tempo?.bpm ?? 72) <= 66 || ['waltz', 'mazurka'].includes(ex.settings.genre), out = []; // in waltz and mazurka a sixth or ninth over the chord is at home, if it moves on by step
  S.forEach((x, i) => {
    for (let t = x.a; t < x.b - E;) {
      let e = t; for (let h = at(ex, e); h && e < x.b - E && !own(h, x.n.pitch) && !(x.n.role === 'chord' && left(h, x.n.pitch)); h = at(ex, e)) e = Math.min(x.b, q(h.start) + q(h.dur));
      if (e > t + E) {
        const next = S[i + 1], step = e < x.b - E || (next && Math.abs(dia(next.n.pitch) - dia(x.n.pitch)) <= 1 && next.a < x.b + beat), long = e - t;
        if (long > (slow ? 2 : 1) * beat + E || (long > beat + E && !step)) out.push({ at: t, text: `${name(x.m[0])} for ${long} over ${at(ex, t).bass}:${at(ex, t).tones}` });
        t = e;
      } else { const h = at(ex, t); t = h ? q(h.start) + q(h.dur) : x.b; }
    }
  });
  return out;
}
/** Notes of the melody that lean on the chord, or lie outside it, for a whole bar or more: no step that follows makes that good. A suspension counts although the figures of its chord name it. */
export function leaning(ex) {
  const B = bar(ex);
  return struck(ex, 'S').filter((x) => x.n.role !== 'solo').flatMap((x) => {
    let t = x.a; for (let h = at(ex, t); h && t < x.b - E && q(h.start) + q(h.dur) > t + E && (x.n.role === 'suspension' ? t === x.a : !own(h, x.n.pitch) && !(x.n.role === 'chord' && left(h, x.n.pitch))); h = at(ex, t)) t = Math.min(x.b, q(h.start) + q(h.dur));
    return t - x.a >= B - E ? [{ at: x.a, text: `${name(x.m[0])} for ${t - x.a} over ${at(ex, x.a).bass}:${at(ex, x.a).tones}` }] : [];
  });
}
const length = (ex) => q(ex.length), highest = (ex) => { const S = struck(ex, 'S'), top = Math.max(...S.map((x) => x.m[0])); return S.filter((x) => x.m[0] === top); };
/** The highest note of the melody stands in the first quarter of the piece. A melody that the left hand sings an octave lower for a while counts as it is written. */
export const early = (ex) => { const [x] = highest(ex), lower = struck(ex, 'S').some((y) => below(ex, y.a)); return !lower && x.a < length(ex) / 4 ? [{ at: x.a, text: `highest note ${name(x.m[0])} after ${Math.round((100 * x.a) / length(ex))} %` }] : []; };
/** A note of about two bars before the last two bars. */
export const stands = (ex) => struck(ex, 'S').slice(0, -1).filter((x) => x.b - x.a >= Math.max(6, 1.75 * bar(ex)) - E && x.a < length(ex) - 2 * bar(ex) - E).map((x) => ({ at: x.a, text: `${name(x.m[0])} held for ${x.b - x.a}` }));
/** Doubled notes of the melody above A6. */
export const shrill = (ex) => struck(ex, 'S').filter((x) => Math.max(...x.m) > 93).map((x) => ({ at: x.a, text: x.m.map(name).join('+') }));
/** Where the accompaniment strikes one single key four times running, without another note between. Not in the texture that is called after it. */
const below = (ex, t) => ex.figuration?.below?.some((p) => q(p.start) <= t + E && q(p.end) > t + E);
export function stuck(ex) {
  const play = playOf(ex.settings), meant = (t) => [play?.first, ...(play?.others ?? [])].includes('repeated_note') || below(ex, t), out = [];
  let run = [];
  const close = () => { if (run.length >= 4) out.push({ at: run[0][0], text: `${run.length} times ${name(run[0][1][0])}` }); run = []; };
  for (const [t, l] of by(under(ex), (x) => round(x.a))) { const m = l.flatMap((x) => x.m); if (m.length > 1 || (run.length && run[0][1][0] !== m[0])) close(); if (m.length === 1 && !meant(t)) run.push([t, m]); }
  close(); return out;
}
/** Seconds struck together below C4, and thirteenths in the accompaniment below the seventh. */
export function clusters(ex) {
  const out = [];
  for (const [t, l] of by(under(ex), (x) => round(x.a))) {
    const m = [...new Set(l.flatMap((x) => x.m))].sort((a, b) => a - b);
    for (let i = 1; i < m.length; i++) if (m[i] - m[i - 1] < 3 && m[i - 1] < 59) out.push({ at: t, text: `second ${name(m[i - 1])} ${name(m[i])}` });
  }
  for (const h of ex.harmonies) {
    if (h.bass !== '5' || !h.tones.includes('3') || !h.tones.includes('4')) continue;
    const a = q(h.start), l = under(ex).filter((x) => x.a >= a - E && x.a < a + q(h.dur) - E && x.n.role !== 'passing').flatMap((x) => x.m), of = (d) => l.filter((m) => m % 12 === midi({ ...degreePc(h.key, d), octave: 4 }) % 12);
    const six = of('3'), seven = of('4'); if (six.length && (!seven.length || Math.min(...six) < Math.min(...seven))) out.push({ at: a, text: `thirteenth ${name(Math.min(...six))} below the seventh` });
  }
  return out;
}
/** Bars in which the accompaniment is nothing but full chords of both hands: runs of more than four without a bar that moves. */
export function blocks(ex) {
  const B = bar(ex), n = Math.round(q(ex.length) / B), list = by(under(ex), (x) => round(x.a)), out = [];
  let run = 0;
  for (let k = 0; k <= n; k++) {
    const l = list.filter(([t]) => t >= k * B - E && t < (k + 1) * B - E), full = k < n && l.length >= 2 && l.filter(([, x]) => x.flatMap((y) => y.m).length >= 4).length / l.length > 0.75;
    if (full) run++; else { if (run > 4) out.push({ at: (k - run) * B, text: `${run} bars of full chords` }); run = 0; }
  }
  return out;
}
/** The same chord, struck in even time without any other note of the accompaniment, for a bar of 12/8 or two other bars. */
export function pulses(ex) {
  const out = []; let run = null;
  const close = (t) => { if (run && run.n > 8 && t - run.a >= (ex.metre === '12/8' ? 6 : 2 * bar(ex)) - E) out.push({ at: run.a, text: `${run.n} times ${run.k}` }); run = null; };
  for (const [t, l] of by(under(ex), (x) => round(x.a))) { const m = [...new Set(l.flatMap((x) => x.m))].sort((a, b) => a - b); if (m.length === 1 && m[0] < 53) continue; const k = m.map(name).join('+'); if (m.length < 2 || run?.k !== k) { close(t); if (m.length > 1) run = { a: t, n: 0, k }; } if (run) run.n++; }
  close(q(ex.length)); return out;
}
/** What the left hand strikes at once beyond a tenth. Where the melody lies in the left hand it counts. */
export function grips(ex) {
  const low = new Set(['B', ...ex.voices.filter((v) => v.staff === 2).map((v) => v.id)]), S = struck(ex, 'S'), out = [];
  for (const [t, l] of by([...under(ex).filter((x) => low.has(x.v)), ...S.filter((x) => below(ex, x.a))], (x) => round(x.a))) { const m = l.flatMap((x) => x.m), d = Math.max(...m) - Math.min(...m); if (d > 16) out.push({ at: t, text: `${d} semitones, ${m.map(name)}` }); }
  return out;
}
/** Octaves and fifths between melody and lowest note, both going the same way: from note to note, and from harmony to harmony where the bass does not go by fifth or fourth (from dominant to tonic the melody may run from fifth to root). */
export function parallels(ex) {
  const S = struck(ex, 'S'), all = under(ex), out = [], pair = (a, l, c, m, t) => { const x = mod12(a - l); if (x === mod12(c - m) && (x === 0 || x === 7) && (c - a) * (m - l) > 0 && mod12(m - l)) out.push({ at: t, text: `${x ? 'fifths' : 'octaves'} ${name(a)}/${name(l)} ${name(c)}/${name(m)}` }); };
  let was = null;
  for (const h of ex.harmonies) {
    const t = q(h.start), i = S.findIndex((x) => x.a <= t + E && x.b > t + E), b = all.filter((x) => Math.abs(x.a - t) < E).flatMap((x) => x.m), low = b.length ? Math.min(...b) : null, now = i >= 0 && low !== null && low % 12 === tones(h)[0] ? { s: S[i].m[0], low } : null;
    if (now && was) { const n = out.length; if (![5, 7].includes(mod12(low - was.low))) pair(was.s, was.low, now.s, low, t); if (out.length === n && i && Math.abs(S[i].a - t) < E && S[i - 1].b > t - E) pair(S[i - 1].m[0], was.low, now.s, low, t); }
    was = now;
  }
  return out;
}
const mod12 = (x) => ((x % 12) + 12) % 12;
export const where = (p, f) => `${p.id} ${p.seed} bar ${Math.floor(f.at / bar(p.ex) + E) + 1}: ${f.text}`;
