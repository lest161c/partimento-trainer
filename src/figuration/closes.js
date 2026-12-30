// Closes, part two: writes every cadence in the manner of the piece. A formula of close-data.js gives the lengths of the last chords, the melody over them, the
// arrival and the breath after it; the inner voices follow; the left hand goes on or closes. A formula that would not sound clean is passed over for the next one.
import { HAND_SPANS, METRES, RANGES } from '../shared/constants.js';
import { add, cmp, eq, frac, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { degreePc, dia, midi, samePitch, STEPS } from '../shared/pitch.js';
import { rng } from '../shared/random.js';
import { writeVoice } from '../realise/rhythm.js';
import { CLOSES, NEUTRAL } from './close-data.js';
import { findCloses, moved, timing } from './close-time.js';
import { parallel } from './ornaments.js';
import { at, compoundOf, end, later, speedOf, splice } from './parts.js';

const parsed = new Map();
/** A text of close-data.js as lists of {step, alter, next, rest, len}. */
function read(text) {
  if (!parsed.has(text)) parsed.set(text, text.split('|').map((part) => part.trim().split(/\s+/).map((tok) => {
    const [name, len] = tok.split('/'), next = /^n([+-]\d+)?$/.exec(name), m = /^([#b]?)([1-7])([,']*)$/.exec(name);
    return { rest: name === 'r', next: next ? Number(next[1] ?? 0) : null, step: m ? Number(m[2]) - 1 + 7 * [...m[3]].reduce((a, x) => a + (x === ',' ? -1 : 1), 0) : 0, alter: m?.[1] === '#' ? 1 : m?.[1] === 'b' ? -1 : 0, len: len === '*' ? null : frac(Math.round(Number(len) * 8), 8) };
  })));
  return parsed.get(text);
}
const total = (part) => part.reduce((a, x) => add(a, x.len ?? [0, 1]), [0, 1]), scaled = (part, k) => part.map((x) => ({ ...x, len: mul(x.len, k) }));
/** Fills `*` so that the part lasts `length`; null if it does not fit. `most`: the longest upbeat and the longest silence. */
function filled(part, length, most) {
  const left = sub(length, total(part)), open = part.find((x) => !x.len);
  if (open ? left[0] <= 0 : left[0]) return null;
  if (open && (open.next !== null ? toNumber(left) > most.upbeat : open.rest && toNumber(left) > most.rest)) return null;
  return part.map((x) => ({ ...x, len: x.len ?? left }));
}
/** The note `steps` above `from`: an accidental of the chord wins, then the scale of `home`; in minor the way up is raised. */
function noteAt(from, steps, h, home, rising, toTonic) {
  const d = dia(from) + steps, step = STEPS[((d % 7) + 7) % 7], octave = Math.floor(d / 7);
  for (const tok of [...h.tones, h.bass]) { const pc = degreePc(h.key, tok); if (pc.step === step) return { ...pc, octave }; }
  const degree = ((STEPS.indexOf(step) - STEPS.indexOf(home.tonic.step) + 7) % 7) + 1;
  return { ...degreePc(home, home.mode === 'minor' && ((degree > 5 && rising) || (degree === 7 && toTonic)) ? `#${degree}` : String(degree)), octave };
}
const isTone = (h, p) => [...h.tones, h.bass].some((d) => { const pc = degreePc(h.key, d); return pc.step === p.step && pc.alter === p.alter; });
const harmonyAt = (H, t) => H.findLast((h) => cmp(h.start, t) <= 0), before = (list, t) => list.findLast((n) => cmp(n.start, t) < 0) ?? null;
/** May the melody go from one note to the other? */
function sings(a, b, { wide, chromatic, free }) {
  const d = Math.abs(dia(b) - dia(a)), s = Math.abs(midi(b) - midi(a));
  if (free) return d <= 9;
  if (d === 0) return !s || chromatic;
  if (d === 1) return s < 3 && (s > 0 || chromatic);
  if (d === 2) return s === 3 || s === 4;
  if (d === 3) return s === 5;
  if (d === 4) return s === 7 || s === 6;
  if (d === 5) return s === 8 || s === 9;
  if (d === 6) return wide && s === 10;
  return d === 7 ? s === 12 : wide && d < 10;
}
/** Every moment at which one of two lines moves: no parallels between them, neither from note to note nor, up to a half note, from chord to chord. */
function apart(one, two, from, to, starts) {
  const all = [...one, ...two].filter((n) => cmp(n.start, from) >= 0 && cmp(n.start, to) <= 0).map((n) => n.start).sort(cmp), check = (times) => times.every((t, i) => !i || !parallel(at(one, times[i - 1])?.pitch, at(two, times[i - 1])?.pitch, at(one, t)?.pitch, at(two, t)?.pitch));
  return check(all) && starts.every((t, i) => !i || cmp(sub(t, starts[i - 1]), [2, 1]) > 0 || check([starts[i - 1], t]));
}

/** @returns {{ex: object, regions: object[], report: {missed: number, plain: number}}} the exercise with its closes written into chords and voices; `regions` for the painter and for `finishCloses` */
export function writeCloses(source, c) {
  const none = { ex: source, regions: [], report: { missed: 0, plain: 0 } }, language = source.settings?.language ?? 'baroque';
  const manner = c.manner in CLOSES ? CLOSES[c.manner] : NEUTRAL[language], compound = compoundOf(source.metre), data = manner?.[compound ? 'c' : METRES[source.metre].beats % 3 ? 4 : 3];
  if (!data || c.model || (c.manner === 'own' && c.amount === 'all')) return none;
  const fixed = Boolean(source.piece) || !source.plan?.items?.length, r = rng(source.settings?.seed ?? 0, 'closes', c.manner, c.turn), pace = speedOf(source), bar = METRES[source.metre].bar, wide = language === 'romantic';
  const fits = (x) => (!/slow/.test(x.when ?? '') || pace < 1.5) && (!/quick/.test(x.when ?? '') || pace >= 1.5) && read(x.text).flat().every((t) => !t.len || pace / toNumber(t.len) <= 13);
  const drawn = (list) => { const left = (list ?? []).filter(fits).map((x) => ({ ...x, weight: x.w })), out = []; while (left.length) { const x = r.weighted(left); out.push(x); left.splice(left.indexOf(x), 1); } return out; };
  const order = { full: drawn(data.full), half: drawn(data.half), after: drawn(data.after), stay: drawn(data.stay), last: drawn(data.last) }, offset = r.int(2);
  const { list, missed } = findCloses(source), regions = [], roots = [];
  let ex = source, plain = 0;
  for (const close of list) {
    const { harmonies: H } = ex, floor = later(H[close.from].start, regions.at(-1)?.to ?? [0, 1]);
    if (cmp(H[close.arrive - 1].start, floor) < 0) { plain++; continue; }
    if (!roots.some((x) => x.root === close.root && x.kind === close.kind)) roots.push({ root: close.root, kind: close.kind });
    const own = roots.filter((x) => x.kind === close.kind).findIndex((x) => x.root === close.root), varied = close.root !== close.phrase && source.settings?.form?.returns === 'varied', mode = H[close.arrive - 1].key.mode;
    // Two formulas take turns within a piece: a family, not a stamp. A phrase that returns has the close of the first time, or a richer one.
    const turn = (all) => { const x = [...all]; if ((own + offset) % 2 && x.length > 1) [x[0], x[1]] = [x[1], x[0]]; return x; };
    const lines = turn(order[close.kind].filter((x) => (varied || !/rich/.test(x.when)) && (!/major|minor/.test(x.when) || x.when.includes(mode)))).sort((a, b) => (varied ? /rich/.test(b.when) - /rich/.test(a.when) : 0));
    const tails = [...turn(close.final ? order.last : close.kind === 'half' ? order.stay : order.after), ...(close.kind === 'half' ? ['5/*', '7,/*', '2/*'] : ['1/*', '3/*', '5/*']).map((text) => ({ text }))]; // at the least one long note
    const made = attempt(ex, close, lines, tails, { fixed, wide, floor, bar, compound, fresh: data.fresh && close.kind === 'full' });
    if (!made) { plain++; continue; }
    ex = made.ex;
    if (!made.line) plain++;
    regions.push({ ...close, from: made.from, arrival: ex.harmonies[close.arrive].start, to: close.to, line: made.line, after: made.after, data, own: own + offset, plainBass: (list) => list.every((n) => n.pitch && samePitch(n.pitch, list[0].pitch) && (n === list[0] || n.tieStop)) });
  }
  if (!regions.length) return { ...none, report: { missed, plain } };
  // How low the melody goes over each of these chords: an accompaniment stays below that.
  const under = {};
  for (const x of regions) for (const h of ex.harmonies) if (cmp(h.start, x.from) >= 0 && cmp(h.start, x.to) < 0) { const low = ex.notes.S.filter((n) => n.pitch && cmp(n.start, end(h)) < 0 && cmp(end(n), h.start) > 0).map((n) => n.pitch).sort((a, b) => midi(a) - midi(b))[0]; if (low) under[h.id] = low; }
  // A held note that was cut at the edge of a region belongs to the chord that sounds there now.
  const place = new Map(ex.harmonies.map((h) => [h.id, h])), named = (n) => { const h = place.get(n.harmony); return !h || (cmp(n.start, h.start) >= 0 && cmp(n.start, end(h)) < 0) ? n : { ...n, harmony: harmonyAt(ex.harmonies, n.start).id }; };
  const notes = Object.fromEntries(Object.entries(ex.notes).map(([v, l]) => [v, v === 'B' && fixed ? l : l.map(named)]));
  return { ex: { ...ex, notes, under }, regions, report: { missed, plain } };
}

/** All formulas whole, then each without what stands over the chords before the last one. */
const shorter = (lines) => { const all = lines.flatMap((x) => read(x.text).map((_, cut, parts) => ({ x, cut, parts: parts.slice(cut) }))); return [...all.filter((y) => !y.cut), ...all.filter((y) => y.cut && y.parts.flat().length > 2), ...all.filter((y) => y.cut && y.parts.flat().length < 3)]; };
/** The first formula that can be sung and is clean with the other voices: with the chords moved to its lengths, then where they stand, then only the arrival. */
function attempt(ex, close, lines, tails, o) {
  const least = o.compound ? frac(3, 2) : frac(1), here = ex.harmonies[close.arrive].start, late = mod(here, o.bar);
  const at = (H, parts) => parts.map((_, i) => H[close.arrive - parts.length + i].dur);
  if (!o.fixed && close.kind === 'full') for (const { x, parts } of shorter(lines)) {
    if (cmp(frac(x.late), o.bar) >= 0) continue;
    const plan = timing(ex, close, parts.map(total), frac(x.late), least, o.floor);
    const made = plan && write(moved(ex, close, plan), close, parts, tails, o);
    if (made) return { ...made, line: x.text };
  }
  for (const { x, parts: whole } of shorter(lines)) for (const k of [[1, 1], [1, 2], [2, 1]]) {
    const parts = whole.map((p) => scaled(p, k));
    if (close.arrive - parts.length < close.from || cmp(ex.harmonies[close.arrive - parts.length].start, o.floor) < 0 || !at(ex.harmonies, parts).every((d, i) => eq(d, total(parts[i]))) || (k[0] === 1 && k[1] === 2 && parts.flat().some((t) => toNumber(t.len) < 0.125))) continue;
    const made = (!x.late || !late[0] || o.fixed) && write(ex, close, parts, tails, o);
    if (made) return { ...made, line: x.text };
  }
  return write(ex, close, [], tails, o);
}

/** Melody and inner voices for one formula; null if it cannot be done. */
function write(ex, close, parts, tails, o) {
  const { harmonies: H, notes, metre } = ex, a = close.arrive, from = H[a - parts.length].start, home = (close.kind === 'full' ? H[a - 1] : H[a]).key, S = notes.S, next = at(S, close.to), length = sub(close.to, H[a].start), aim = at(S, H[a].start)?.pitch;
  if (!aim || at(S, H[a].start).role === 'solo' || (next && (!next.pitch || next.role === 'suspension' || next.tieStop))) return null;
  const pc = degreePc(home, '1'), around = [aim, before(S, from)?.pitch ?? aim, next?.pitch ?? aim].reduce((x, p) => x + midi(p) / 3, 0), far = (p) => Math.abs(midi(p) + 3 - around), tonics = [-1, 0, 1].map((k) => ({ ...pc, octave: aim.octave + k })).sort((x, y) => far(x) - far(y));
  const most = { upbeat: o.compound ? 1.5 : 1, rest: close.final ? 9 : toNumber(o.bar) / 2 };
  for (const tonic of tonics) for (const tail of tails) {
    const after = filled(read(tail.text)[0], length, most), line = after && sung(ex, [...parts.flat(), ...after], { from, tonic, home, next, to: close.to, wide: o.wide });
    if (!line) continue;
    const arrival = line.findIndex((x) => eq(x.start, H[a].start));
    if (o.fresh && arrival && line[arrival].pitch && samePitch(line[arrival].pitch, line[arrival - 1].pitch) && !isTone(H[a], line[arrival].pitch)) continue; // a sigh is struck, not repeated
    const mine = splice('S', S, [{ from, to: close.to, notes: writeVoice('S', line, metre) }], metre), first = line[arrival];
    const lower = inner(ex, close, a - parts.length, mine, first.pitch && !isTone(H[a], first.pitch) && cmp(end(first), end(H[a])) < 0 ? end(first) : null);
    if (lower) return { ex: { ...ex, notes: { ...notes, ...lower, S: mine } }, from, after: tail.text };
  }
  return null;
}
/** The melody of a formula as segments, or null if it does not sing: wrong leaps, dissonances that do not resolve by step, out of range, parallels with the bass. */
function sung(ex, toks, { from, tonic, home, next, to, wide }) {
  const { harmonies: H, notes, metre } = ex, beat = compoundOf(metre) ? [3, 2] : [1, 1], prev = before(notes.S, from), beyond = H.find((h) => cmp(h.start, to) >= 0)?.key ?? home, line = [], level = (tok) => (tok.next === null ? dia(tonic) + tok.step : dia(next.pitch) + tok.next);
  if (!next && toks.some((x) => x.next !== null)) return null; // an upbeat needs something to lead to
  let t = from;
  for (const [i, tok] of toks.entries()) {
    const h = harmonyAt(H, t), then = toks[i + 1], goal = then ? (then.rest ? null : level(then)) : next && dia(next.pitch), base = tok.next === null ? tonic : next?.pitch, steps = tok.next ?? tok.step;
    let p = null;
    if (!tok.rest) {
      const here = level(tok);
      p = noteAt(base, steps, tok.alter ? { tones: [], bass: '1', key: home } : h, tok.next === null ? home : beyond, goal !== null && goal > here, goal === here + 1);
      if (tok.alter) p = { ...p, alter: p.alter + tok.alter };
    }
    line.push({ start: t, dur: tok.len, pitch: p, harmony: h.id, h, chromatic: Boolean(tok.alter), upbeat: tok.next !== null });
    t = add(t, tok.len);
  }
  const top = wide ? RANGES.S[1] + 4 : RANGES.S[1] + 2;
  for (const [i, x] of line.entries()) {
    const last = i ? line[i - 1] : prev, y = line[i + 1] ?? (next && { ...next, h: harmonyAt(H, next.start) }), tone = !x.pitch || isTone(x.h, x.pitch) || rich(x.h, x.pitch, wide), strong = mod(x.start, beat)[0] === 0;
    x.role = !x.pitch ? 'rest' : tone ? 'chord' : strong ? 'appoggiatura' : 'passing';
    if (!x.pitch) continue;
    if (['7', '#7', '#4'].includes(x.h.bass) && isTone({ ...x.h, tones: [] }, x.pitch)) return null; // a leading note in the bass is not doubled
    const following = H.filter((h) => cmp(h.start, x.start) > 0 && cmp(h.start, end(x)) < 0);
    if (following.length && (!tone || following.some((h) => !isTone(h, x.pitch) && !rich(h, x.pitch, wide)))) return null; // it may last only as long as the chords agree with it
    if (midi(x.pitch) < RANGES.S[0] - 1 || midi(x.pitch) > top || Math.abs(x.pitch.alter) > 2) return null;
    if (y?.pitch && !sings(x.pitch, y.pitch, { wide, chromatic: x.chromatic || y.chromatic })) return null;
    if (!i && last?.pitch && !sings(last.pitch, x.pitch, { wide: true, chromatic: true })) return null;
    if (x.upbeat && last?.pitch && Math.abs(dia(x.pitch) - dia(last.pitch)) > 3) return null; // a wide leap into an upbeat needs a breath before it
    if (!tone) {
      const way = y?.pitch ? dia(y.pitch) - dia(x.pitch) : 9, came = last?.pitch ? dia(x.pitch) - dia(last.pitch) : 9;
      const thrown = !strong && came === 1 && way === -2; // échappée: a step up, a third down
      if (way && !strong && y?.pitch && y.h !== x.h && isTone(y.h, x.pitch)) return null; // a note of the next chord heard before its time stays
      if ((Math.abs(way) > 1 && !thrown) || (!way && !x.chromatic && !y.chromatic && !(cmp(y.start, harmonyAt(H, y.start).start) === 0 && isTone(y.h, y.pitch)))) return null; // it resolves by step, or waits for its chord
      if (!strong && Math.abs(came) > 1 && (x.upbeat ? last?.pitch : !wide) && way) return null;
    }
  }
  const whole = [...notes.S.filter((n) => cmp(n.start, from) < 0), ...line, ...notes.S.filter((n) => cmp(n.start, to) >= 0)], starts = H.map((h) => h.start).filter((s) => cmp(s, from) >= 0 && cmp(s, to) <= 0);
  const cut = whole.map((n, i) => (n === prev ? { ...n, dur: sub(from, n.start) } : n)), chord = H.findLast((h) => cmp(h.start, from) < 0), lead = [...(chord ? [chord.start] : []), ...starts];
  if (!apart(cut, notes.B, prev?.start ?? from, to, lead) || line.some((x) => x.pitch && notes.B.some((b) => b.pitch && cmp(b.start, end(x)) < 0 && cmp(end(b), x.start) > 0 && midi(b.pitch) >= midi(x.pitch)))) return null;
  const V = line.findLast((x) => x.pitch && cmp(x.start, H.find((h) => h.id === x.harmony).start) >= 0 && sharp(x.h, x.pitch)), after = V && (line[line.indexOf(V) + 1] ?? next);
  if (V && after?.pitch && harmonyAt(H, after.start) !== V.h && dia(after.pitch) - dia(V.pitch) !== 1) return null; // the leading note goes up
  return line.map(({ h, chromatic, upbeat, ...x }) => ({ ...x, join: false }));
}
const sharp = (h, p) => { const pc = degreePc(h.key, h.key.mode === 'minor' ? '#7' : '7'); return h.bass !== '7' && h.tones.includes(h.key.mode === 'minor' ? '#7' : '7') && pc.step === p.step && pc.alter === p.alter; };

/** The voices between melody and bass over the chords of a close: as they were if that is clean, else placed anew from the same chords with the shortest ways.
 *  `held`: until when a melody that comes late to the last chord holds it up; voices that step down into it wait as well. @returns {object|null} the voices that changed */
function inner(ex, close, first, S, held) {
  const { harmonies: H, notes } = ex, ids = ex.voices.map((v) => v.id).filter((v) => v !== 'S' && v !== 'B'), from = H[first].start, chords = H.slice(first).filter((h) => cmp(h.start, close.to) < 0), out = {};
  if (!ids.length) return {};
  const before1 = first ? H[first - 1] : null, after = H.find((h) => cmp(h.start, close.to) >= 0) ?? null, sound = (h) => ids.map((v) => at(notes[v], h.start)?.pitch ?? null);
  const frame = (h) => { const list = S.filter((n) => n.pitch && cmp(n.start, end(h)) < 0 && cmp(end(n), h.start) > 0), pitches = list.map((n) => n.pitch).sort((a, b) => midi(a) - midi(b)), main = list.filter((n) => isTone(h, n.pitch)).sort((a, b) => cmp(b.dur, a.dur))[0]?.pitch ?? null; return { low: pitches[0] ?? null, main, start: at(S, h.start)?.pitch ?? null, bass: at(notes.B, h.start)?.pitch ?? null }; };
  const tied = (v, t) => { const n = at(notes[v], t); return n?.role === 'suspension'; };
  const steps = chords.map((h, i) => {
    const f = frame(h), old = sound(h), next = chords[i + 1] ?? after, stay = ids.map((v) => (cmp(h.start, from) >= 0 && tied(v, h.start)) || (next && tied(v, next.start)));
    const fine = (ps) => ps.every((p, k) => !p || ((!f.low || midi(p) < midi(f.low)) && (!f.bass || midi(p) > midi(f.bass)) && (!k || !ps[k - 1] || midi(p) < midi(ps[k - 1])))) && (!f.low || !ps[0] || midi(f.main ?? f.low) - midi(ps[0]) <= HAND_SPANS.tenth);
    const cost = (ps) => {
      const sounding = [f.main, ...ps, f.bass].filter(Boolean), miss = [h.bass, ...h.tones].filter((d) => { const pc = degreePc(h.key, d); return !sounding.some((p) => p.step === pc.step && p.alter === pc.alter); });
      const leads = [...S.filter((n) => n.pitch && cmp(n.start, h.start) >= 0 && cmp(n.start, end(h)) < 0 && cmp(n.dur, [1, 2]) >= 0).map((n) => n.pitch), ...ps.filter(Boolean)].filter((p) => sharp(h, p));
      return miss.reduce((a, d) => a + (d === '5' && h.bass !== '5' ? 2 : 7), 0) + (ps.some((p) => p && sharp(h, p)) && leads.length > 1 ? 40 : 0);
    };
    const options = fine(old) ? [{ ps: old, own: true, cost: cost(old) }] : [];
    if (old.every(Boolean) && f.bass && f.low) {
      const pcs = [...new Set([h.bass, ...h.tones])].map((d) => degreePc(h.key, d)), spots = pcs.flatMap((pc) => [2, 3, 4, 5].map((octave) => ({ ...pc, octave }))).filter((p) => midi(p) > midi(f.bass) && midi(p) < midi(f.low) && midi(p) >= RANGES.T[0]);
      const sets = ids.length === 1 ? spots.map((p) => [p]) : spots.flatMap((p) => spots.filter((q) => midi(q) < midi(p) && midi(p) - midi(q) <= 12).map((q) => [p, q]));
      for (const ps of sets) if (fine(ps) && ps.every((p, k) => !stay[k] || samePitch(p, old[k]))) options.push({ ps, own: ps.every((p, k) => samePitch(p, old[k])), cost: cost(ps) + 0.5 });
    }
    return { h, f, options };
  });
  const edge = (h) => ({ h, f: { start: at(S, h.start)?.pitch ?? null, bass: at(notes.B, h.start)?.pitch ?? null }, options: [{ ps: sound(h), own: true, cost: 0 }] });
  const chain = [...(before1 ? [edge(before1)] : []), ...steps, ...(after ? [edge(after)] : [])];
  /** From one chord to the next: short ways, no parallels, the leading note up and the seventh down. */
  const move = (a, x, b, y) => {
    const one = [a.f.start, ...x.ps, a.f.bass], two = [b.f.start, ...y.ps, b.f.bass];
    for (let i = 0; i < one.length; i++) for (let k = i + 1; k < one.length; k++) if ((i || k < one.length - 1) && parallel(one[i], one[k], two[i], two[k])) return Infinity;
    return x.ps.reduce((sum, p, k) => {
      const q = y.ps[k];
      if (!p || !q) return sum;
      const d = midi(q) - midi(p), lead = sharp(a.h, p) && b.h.bass !== a.h.bass && d !== 1, seventh = a.h.tones.includes('4') && a.h.bass === '5' && samePc4(a.h, p) && b.h.bass !== '5' && !(d < 0 && d > -3);
      return sum + Math.abs(d) + (Math.abs(d) > 7 ? 8 : 0) + (lead ? 9 : 0) + (seventh ? 7 : 0) + ([3, 6].includes(Math.abs(d)) && Math.abs(dia(q) - dia(p)) % 2 === 1 ? 20 : 0);
    }, 0);
  };
  let best = chain[0].options.map((x) => ({ cost: x.cost, path: [x] }));
  for (let i = 1; i < chain.length; i++) best = chain[i].options.map((y) => best.reduce((m, p) => { const cost = p.cost + move(chain[i - 1], p.path.at(-1), chain[i], y) + y.cost; return cost < m.cost ? { cost, path: [...p.path, y] } : m; }, { cost: Infinity, path: [] })).filter((p) => p.cost < Infinity);
  const win = best.reduce((m, p) => (p.cost < m.cost ? p : m), { cost: 40 });
  if (!win.path) return null;
  const path = win.path.slice(before1 ? 1 : 0).slice(0, chords.length), arrival = H[close.arrive], starts = [...(before1 ? [before1.start] : []), ...chords.map((h) => h.start), ...(after ? [after.start] : [])];
  for (const [k, v] of ids.entries()) {
    if (path.every((x) => x.own) && !held) continue;
    const list = [];
    chords.forEach((h, i) => {
      const p = path[i].ps[k], last = i && path[i - 1].ps[k], wait = held && h === arrival && p && last && !isTone(h, last) && dia(last) - dia(p) === 1;
      if (path[i].own && !wait) for (const n of notes[v].filter((x) => cmp(x.start, end(h)) < 0 && cmp(end(x), h.start) > 0)) { const s = later(n.start, h.start), e = cmp(end(n), end(h)) < 0 ? end(n) : end(h); list.push({ start: s, dur: sub(e, s), pitch: n.pitch, harmony: h.id, role: n.role, join: cmp(n.start, h.start) < 0 || n.tieStop }); }
      else {
        const t = wait ? held : h.start;
        if (wait) list.push({ start: h.start, dur: sub(held, h.start), pitch: last, harmony: h.id, role: 'suspension', join: true });
        if (cmp(t, end(h)) < 0) list.push({ start: t, dur: sub(end(h), t), pitch: p, harmony: h.id, role: p ? 'chord' : 'rest', join: false });
      }
    });
    out[v] = splice(v, notes[v], [{ from, to: close.to, notes: writeVoice(v, list, ex.metre) }], ex.metre);
  }
  const all = { ...notes, ...out }, lead = before1 ? starts[0] : from;
  return ids.every((v, k) => apart(S, all[v], lead, close.to, starts) && apart(all[v], notes.B, lead, close.to, starts) && (!k || apart(all[ids[0]], all[v], lead, close.to, starts))) ? out : null;
}
/** Over a dominant the seventh is at home in the melody even if the chord below is a plain triad, in romantic music the ninth as well. */
const rich = (h, p, wide) => h.bass === '5' && sharp(h, degreePc(h.key, h.key.mode === 'minor' ? '#7' : '7')) && ['4', ...(wide ? ['6', '3'] : [])].some((d) => { const pc = degreePc(h.key, d); return pc.step === p.step && pc.alter === p.alter; });
const samePc4 = (h, p) => { const pc = degreePc(h.key, '4'); return pc.step === p.step && pc.alter === p.alter; };

/** After painting: what the left hand does under and after the arrival where no accompaniment plays it, and how accompaniments end. */
export function finishCloses(out, ex, regions) {
  const { harmonies: H, metre } = ex, bar = toNumber(METRES[metre].bar), notes = { ...out.notes }, written = [];
  for (const x of regions) {
    const { arrival: from, to, data } = x, length = sub(to, from), ids = ['A', 'T'].filter((v) => ex.notes[v]), put = (v, list) => { notes[v] = splice(v, notes[v] ?? ex.notes[v], [{ from, to, notes: writeVoice(v, list, metre) }], metre); };
    const h = H[x.arrive], part = (v) => (notes[v] ?? []).filter((n) => cmp(n.start, from) >= 0 && cmp(n.start, to) < 0), bass = part('B'), chord = (v) => at(ex.notes[v], sub(to, [1, 8]))?.pitch, seg = (start, end1, pitch) => ({ start, dur: sub(end1, start), pitch, harmony: h.id, role: pitch ? 'chord' : 'rest', join: false });
    if (bass.length > 3 && !x.plainBass(bass)) { // an accompaniment runs through: at the end of the piece the whole chord follows it
      const rest = bass.at(-1);
      if (x.final && cmp(rest.dur, [1, 1]) >= 0) for (const v of ids) put(v, [seg(from, rest.start, null), seg(rest.start, to, chord(v))].filter((y) => y.dur[0]));
    } else if (data.hand === 'gap' && ids.length > 1 && eq(length, [3, 1]) && x.kind === 'full') { // bass, chord, and the last beat is free for the upbeat
      const one = add(from, [1, 1]), two = add(from, [2, 1]);
      for (const v of ids) put(v, x.final ? [seg(from, one, null), seg(one, to, chord(v))] : [seg(from, one, null), seg(one, two, chord(v)), seg(two, to, null)]);
      if (!x.final) put('B', [seg(from, two, bass[0].pitch), seg(two, to, null)]);
    } else if (x.plainBass(bass) && toNumber(length) >= Math.min(3, bar)) {
      const list = x.kind === 'half' && !x.final ? data.run : data.foot, k = list ? x.own % list.length : 0;
      for (const text of list ? [...list.slice(k), ...list.slice(0, k)] : []) { const line = walk(text); if (line) { put('B', line); break; } }
    }
    written.push({ from: x.from, to, arrival: from, kind: x.kind, final: x.final, line: x.line ?? null, after: x.after });

    function walk(text) {
      const root = bass[0].pitch, next = at(notes.B, to)?.pitch, toks = filled(read(text)[0], length, { upbeat: 2, rest: 9 }), beyond = H.find((y) => cmp(y.start, to) >= 0)?.key ?? h.key;
      if (!toks || (toks.some((t) => t.next !== null) && !next)) return null;
      let t = from;
      const line = toks.map((tok, i) => {
        const then = toks[i + 1], base = tok.next === null ? root : next, level = (y) => (y.next === null ? dia(root) + y.step : dia(next) + y.next), goal = then ? level(then) : next ? dia(next) : level(tok);
        const p = tok.rest ? null : noteAt(base, tok.next ?? tok.step, h, tok.next === null ? h.key : beyond, goal > level(tok), goal === level(tok) + 1), s = { ...seg(t, add(t, tok.len), p), role: !p ? 'rest' : isTone(h, p) ? 'chord' : 'passing' };
        t = add(t, tok.len); return s;
      });
      const others = Object.keys(notes).filter((v) => v !== 'B'), full = [...notes.B.filter((n) => cmp(n.start, from) < 0), ...line, ...notes.B.filter((n) => cmp(n.start, to) >= 0)], way = [...line, ...(next && !x.final ? [{ pitch: next, start: to }] : [])];
      const fine = line.every((n) => !n.pitch || (midi(n.pitch) >= 33 && midi(n.pitch) <= RANGES.B[1] && others.every((v) => !notes[v].some((y) => y.pitch && cmp(y.start, end(n)) < 0 && cmp(end(y), n.start) > 0 && midi(y.pitch) <= midi(n.pitch)))))
        && way.every((n, i) => !i || !n.pitch || !way[i - 1].pitch || sings(way[i - 1].pitch, n.pitch, {})) && others.every((v) => apart(notes[v], full, from, to, [from, to]));
      return fine ? line : null;
    }
  }
  return { notes, closes: written };
}
