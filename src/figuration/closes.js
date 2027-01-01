// Closes, part two: writes every cadence in the manner of the piece. A formula of close-data.js gives the lengths of the last chords, the melody over them, the
// arrival and the breath after it; the inner voices follow; the left hand goes on or closes. A formula that would not sound clean is passed over for the next one.
import { HAND_SPANS, METRES, RANGES } from '../shared/constants.js';
import { add, cmp, eq, frac, key, mod, mul, sub, toNumber } from '../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, samePitch, STEPS } from '../shared/pitch.js';
import { bareTune } from '../shared/cantilena.js';
import { rng } from '../shared/random.js';
import { writeVoice } from '../realise/rhythm.js';
import { CLOSES, NEUTRAL } from './close-data.js';
import { changes, findCloses, moved, timing } from './close-time.js';
import { judge, strangers } from './close-judge.js';
import { ending, lastOf, textOf, varied } from './close-vary.js';
import { decorate, parallel, quickOf } from './ornaments.js';
import { MANNER_BY_ID } from './manners.js';
import { FIGURATION_BY_ID } from './patterns.js';
import { at, attacks, compoundOf, crested, end, later, speedOf, splice } from './parts.js';

const parsed = new Map();
/** A text of close-data.js as lists of {step, alter, next, rest, len}. */
function read(text) {
  if (!parsed.has(text)) parsed.set(text, text.split('|').map((part) => part.trim().split(/\s+/).map((tok) => {
    const [name, len] = tok.split('/'), next = /^n([+-]\d+)?$/.exec(name), m = /^([#b]?)([1-7])([,']*)$/.exec(name);
    return { rest: name === 'r', next: next ? Number(next[1] ?? 0) : null, step: m ? Number(m[2]) - 1 + 7 * [...m[3]].reduce((a, x) => a + (x === ',' ? -1 : 1), 0) : 0, alter: m?.[1] === '#' ? 1 : m?.[1] === 'b' ? -1 : 0, len: len === '*' ? null : frac(Math.round(Number(len) * 8), 8) };
  })));
  return parsed.get(text);
}
/** A candidate that cannot be written in notes is none. */
const notated = (fn) => { try { return fn(); } catch (e) { if (/no printable value/.test(e.message)) return null; throw e; } };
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
function apart(one, two, from, to, starts, open = null, far = [2, 1]) {
  const all = [...one, ...two].filter((n) => cmp(n.start, from) >= 0 && cmp(n.start, to) <= 0).map((n) => n.start).sort(cmp), check = (times) => times.every((t, i) => !i || (open && eq(t, open)) || !parallel(at(one, times[i - 1])?.pitch, at(two, times[i - 1])?.pitch, at(one, t)?.pitch, at(two, t)?.pitch));
  return check(all) && starts.every((t, i) => !i || cmp(sub(t, starts[i - 1]), far) > 0 || check([starts[i - 1], t]));
}

/** @returns {{ex: object, regions: object[], report: {missed: number, plain: number}}} the exercise with its closes written into chords and voices; `regions` for the painter and for `finishCloses` */
export function writeCloses(composedAs, c, avoid = new Set()) {
  const { ex: source, levels } = roomy(composedAs, c);
  for (let n = 0; ; n++) { // a phrase that comes back brings its bass back in the same places: where that fails, its chords may move less, at last not at all
    const w = composed(source, c, levels, avoid), bad = n < 5 && w.regions.length && !source.piece ? strangers(source, w.ex) : [];
    if (!bad.length) return w;
    const family = new Set(bad.flatMap((i) => { const all = []; for (let k = i; k !== null && k !== undefined; k = source.form.phrases[k].like) all.push(k); return all; }));
    for (const k of family) { const x = levels.get(k) ?? w.levels.get(k) ?? 0; levels.set(k, x === 0 ? 3 : x + 1); }
  }
}
/** A waltz needs a dominant of two beats. Where the last bar but one opens with the bass of the bar before, that chord moves one beat forward, in all phrases that return to one another alike, so that they still match. */
function roomy(ex, c) {
  const P = ex.form?.phrases, bar = METRES[ex.metre].bar, beat = [1, 1];
  if (ex.piece || !P || c.model || !CLOSES[c.manner]?.[3]?.roomy || !eq(bar, [3, 1])) return { ex, levels: new Map() };
  const rootOf = (i) => (P[i].like === null ? i : rootOf(P[i].like)), spot = (e, p) => { const t = sub(p.end, mul(bar, [2, 1])), k = e.harmonies.findIndex((h) => eq(h.start, t)), [a, h, n] = [e.harmonies[k - 1], e.harmonies[k], e.harmonies[k + 1]]; return k > 0 && n && cmp(a.start, p.start) >= 0 && cmp(n.start, add(t, bar)) < 0 && a.bass === h.bass && cmp(a.dur, [2, 1]) >= 0 ? k : -1; };
  const levels = new Map(); // these phrases have made their room: their first half stays
  let out = ex;
  for (const root of new Set(P.map((_, i) => rootOf(i)))) {
    const family = P.map((_, i) => i).filter((i) => rootOf(i) === root);
    if (family.some((i) => spot(ex, P[i]) < 0)) continue;
    const next = notated(() => family.reduce((e, i) => { const k = spot(e, e.form.phrases[i]), H = e.harmonies, t = H[k].start, V = H[k + 2], early = P[i].close === 'full' && V.bass === '5' && cmp(V.start, add(t, beat)) > 0 && cmp(V.start, add(t, bar)) < 0; // the dominant takes the time that is free now
      return moved(e, { arrive: k + (early ? 2 : 1) }, { first: k - 1, starts: [H[k - 1].start, sub(t, beat), t, ...(early ? [add(t, beat)] : [])] });
    }, out));
    if (next && !strangers(ex, next).length) { out = next; for (const i of family) levels.set(i, 2); }
  }
  return { ex: out, levels };
}
function composed(source, c, levels, avoid) {
  const none = { ex: source, regions: [], report: { missed: 0, plain: 0 } }, language = source.settings?.language ?? 'baroque';
  const manner = c.manner in CLOSES ? CLOSES[c.manner] : NEUTRAL[language], compound = compoundOf(source.metre), data = manner?.[compound ? 'c' : METRES[source.metre].beats % 3 ? 4 : 3];
  if (!data || c.model || c.manner === 'own') return none; // the reader's own set is played as he set it: closes belong to the manners
  const fixed = Boolean(source.piece), r = rng(source.settings?.seed ?? 0, 'closes', c.manner, c.turn), pace = speedOf(source), bar = METRES[source.metre].bar, wide = language === 'romantic', bare = wide && !fixed && bareTune(source.settings);
  const fits = (x) => (!/slow/.test(x.when ?? '') || pace < 1.5) && (!/quick/.test(x.when ?? '') || pace >= 1.5) && read(x.text).flat().every((t) => !t.len || pace / toNumber(t.len) <= 13 && (!bare || toNumber(t.len) >= 0.25));
  const drawn = (list) => { const left = (list ?? []).filter(fits).map((x) => ({ ...x, weight: x.w })), out = []; while (left.length) { const x = r.weighted(left); out.push(x); left.splice(left.indexOf(x), 1); } return out; };
  const singable = (parts) => parts.flat().every((t) => !t.len || pace / toNumber(t.len) <= 13), ops = data.ops ?? [];
  /** A formula in the shape it has in this piece, then as it stands in the data. */
  const shaped = (list) => list.flatMap((x) => { const parts = read(x.text), new1 = ops.length && r.int(4) ? varied(parts, ops, r) : parts; return [...(new1 !== parts && singable(new1) ? [{ x, parts: new1 }] : []), { x, parts }]; });
  const order = { full: shaped(drawn(data.full)), half: shaped(drawn(data.half)), after: drawn(data.after), stay: drawn(data.stay), last: drawn(data.last) }, offset = r.int(2), goals = [0, 1, 2, 3, 4, 5].map(() => [data.ends ? r.weighted(data.ends).step : null, r.int(3) > 0, r.int(7) > 0]), first = new Map(), span = !['baroque', 'renaissance'].includes(language) && c.patterns.some((id) => ['left', 'rhythm', 'romantic'].includes(FIGURATION_BY_ID[id].group));
  const { list, missed } = findCloses(source), regions = [], roots = [], used = new Map();
  const peaks = crested(source) ? peaksOf(source) : null;
  let ex = source, plain = 0;
  for (const close of list) {
    const { harmonies: H } = ex, floor = later(H[close.from].start, regions.at(-1)?.to ?? [0, 1]);
    if (cmp(H[close.arrive - 1].start, floor) < 0) { plain++; continue; }
    if (!roots.some((x) => x.root === close.root && x.kind === close.kind)) roots.push({ root: close.root, kind: close.kind });
    const own = roots.filter((x) => x.kind === close.kind).findIndex((x) => x.root === close.root), again = close.root !== close.phrase && source.settings?.form?.returns === 'varied', mode = H[close.arrive - 1].key.mode;
    // Two formulas take turns within a piece: a family, not a stamp. A phrase that returns has the close of the first time, or a richer one.
    const turn = (all) => { const x = [...all]; if ((own + offset) % 2 && x.length > 2) x.push(...x.splice(0, 2)); return x; }, id = `${close.root} ${close.kind}`, model = first.get(id), rich = ({ x }) => /rich/.test(x.when);
    let lines = turn(order[close.kind].filter((y) => (again || !rich(y)) && (!/major|minor/.test(y.x.when) || y.x.when.includes(mode)))).sort((a, b) => (again ? rich(b) - rich(a) : 0));
    // A close that gets a trill has a note that can carry it.
    const crown = close.kind === 'full' ? crownOf(source, c, close.root)[0] : null, long = crown?.id === 'groppo' && toNumber(quickOf(source, c.pace)) > 0.125 ? 2 : 1;
    if (crown) lines.sort((a, b) => carries(b.parts, long) - carries(a.parts, long));
    // The last step into the tonic is drawn first, as often as the style has it; formulas that end otherwise are bent to it, but an arrival after the first beat keeps its own end if it must. Where the step cannot be sung, the anticipation of the tonic comes last: it would win too often.
    const [goal, up, onTonic] = goals[own % goals.length];
    if (goal !== null && close.kind === 'full') lines = [...lines.map(({ x, parts }) => ({ x, parts: lastOf(parts) === goal ? parts : ending(parts, goal, up) ?? (x.late ? parts : null) })).filter((y) => y.parts), ...lines.filter((y) => lastOf(y.parts)), ...lines.filter((y) => !lastOf(y.parts))];
    // The romantic dances live on few rhythms: a new formula in a piece takes the rhythm of the first one if it can; phrases that are not bound to another keep their long dominant.
    const pulse = wide && data === manner[3] && close.kind === 'full' && source.form?.phrases[close.phrase]?.like != null ? [...first.values()].find((y) => y.kind === 'full' && y.parts.length) : null;
    const P = source.form?.phrases ?? [], broad = ({ x, parts }) => Boolean(x.late) || toNumber(total(parts.at(-1))) >= 2; // an arrival on the second beat makes room as well
    if (wide && data === manner[3] && close.kind === 'full' && ((data.roomy && levels.get(close.phrase) === 2) || (P[close.phrase]?.like == null && !P.some((p) => p.like === close.phrase)))) lines.sort((a, b) => broad(b) - broad(a)); // nothing holds these chords in place: room for a broad dominant
    if (pulse) lines.sort((a, b) => (beats(b.parts) === beats(pulse.parts)) - (beats(a.parts) === beats(pulse.parts)));
    if (wide && !fixed && (bare || (close.final && !data.roomy))) { const notes = ({ parts }) => Math.max(...parts.map((p) => p.length / Math.max(1, toNumber(total(p))))) + parts.flat().length; lines.sort((a, b) => Math.max(4, notes(a)) - Math.max(4, notes(b))); } // broad at the very end, and throughout under a plain tune; the waltz makes room in its own way
    if (model?.parts.length && !again && !(wide && close.final)) lines = [{ x: model.x, parts: model.parts }, ...lines];
    const tails = [...(model && !close.final && !again ? [{ text: model.after }] : []), ...turn(close.final ? order.last : close.kind === 'half' ? order.stay : order.after), ...(close.kind === 'half' ? ['5/*', '7,/*', '2/*'] : ['1/*', '3/*', '5/*']).map((text) => ({ text }))]; // at the least one long note
    const level = levels.get(close.phrase) ?? (changes(source, close) ? 1 : 0); used.set(close.phrase, level);
    const made = attempt(ex, close, lines, tails, { fixed, still: fixed || level === 3, level, places: model && placesIn(source, close.phrase) === placesIn(source, model.phrase) ? model.places : null, avoid, wide, floor, bar, compound, span, fresh: data.fresh && close.kind === 'full', onTonic: onTonic && close.kind === 'full', peaks });
    if (!made) { plain++; continue; }
    ex = made.ex;
    if (!made.line) plain++;
    if (!first.has(id)) first.set(id, { ...made, kind: close.kind, phrase: close.phrase, places: placesIn(ex, close.phrase) });
    regions.push({ ...close, from: made.from, arrival: ex.harmonies[close.arrive].start, to: close.to, line: made.line, after: made.after, sign: made.sign, joints: joints(ex, close, made.from), data, own: own + offset, plainBass: (list) => list.every((n) => n.pitch && samePitch(n.pitch, list[0].pitch) && (n === list[0] || n.tieStop)) });
  }
  if (!regions.length) return { ...none, report: { missed, plain }, levels: used };
  // How low the melody goes over each of these chords: an accompaniment stays below that.
  const under = {};
  for (const x of regions) for (const h of ex.harmonies) if (cmp(h.start, x.from) >= 0 && cmp(h.start, x.to) < 0) { const low = ex.notes.S.filter((n) => n.pitch && cmp(n.start, end(h)) < 0 && cmp(end(n), h.start) > 0).map((n) => n.pitch).sort((a, b) => midi(a) - midi(b))[0]; if (low) under[h.id] = low; }
  // A held note that was cut at the edge of a region belongs to the chord that sounds there now.
  const place = new Map(ex.harmonies.map((h) => [h.id, h])), named = (n) => { const h = place.get(n.harmony), now = harmonyAt(ex.harmonies, n.start); return !h || !now || (cmp(n.start, h.start) >= 0 && cmp(n.start, end(h)) < 0) ? n : { ...n, harmony: now.id }; };
  const notes = Object.fromEntries(Object.entries(ex.notes).map(([v, l]) => [v, v === 'B' && fixed ? l : l.map(named)]));
  return { ex: { ...ex, notes, under }, regions, report: { missed, plain }, levels: used };
}

const beats = (parts) => parts.at(-1)?.map((t) => t.len).join(' ');
/** A long second degree or leading note at the end, or before a short tonic that comes ahead of the beat. */
const carries = (parts, long) => { const [a, b] = parts.at(-1)?.slice(-2) ?? [], t = b && b.step % 7 === 0 && b.next === null && !b.rest && b.len && toNumber(b.len) <= 0.5 ? a : b ?? a; return Boolean(t?.len && t.next === null && !t.rest && toNumber(t.len) >= long && [1, 6].includes((t.step + 7) % 7)); };
/** All formulas whole, then each without what stands over the chords before the last one. */
const shorter = (lines) => { const all = lines.flatMap(({ x, parts }) => parts.map((_, cut) => ({ x, cut, parts: parts.slice(cut) }))); return [...all.filter((y) => !y.cut), ...all.filter((y) => y.cut && y.parts.flat().length > 2), ...all.filter((y) => y.cut && y.parts.flat().length < 3)]; };
/** Where the chords of a phrase stand, without its last bar. */
const placesIn = (ex, i) => { const p = ex.form?.phrases[i]; return p ? ex.harmonies.filter((h) => cmp(h.start, p.start) >= 0 && cmp(h.start, sub(p.end, METRES[ex.metre].bar)) < 0).map((h) => `${sub(h.start, p.start)} ${h.bass}`).join() : null; };
/** The first close without a new fault; if there is none among the first ones that can be sung, the one with the fewest. */
function attempt(ex, close, lines, tails, o) {
  const last = ex.harmonies.findLastIndex((h) => cmp(h.start, close.to) < 0), judges = new Map(), free = { span: o.span, arrival: o.wide ? ex.harmonies[close.arrive].start : null };
  let best = null, n = 0;
  const home = o.onTonic ? tails.filter((x) => /^1\//.test(x.text)) : [];
  const all = function* () { if (home.length) yield* candidates(ex, close, lines, home, { ...o, formulas: true }); yield* candidates(ex, close, lines, tails, o); }; // most closes meet the bass on the tonic
  for (const y of all()) {
    if (o.places && placesIn(y.ex, close.phrase) !== o.places) continue; // ornaments may be new when a phrase returns, its chords stand where they stood
    if (o.peaks && !crest(y.ex, o)) continue;
    if (o.wide && stranded(y.ex, y.from, o.compound) && !stranded(ex, y.from, o.compound)) continue;
    if (!judges.has(y.first)) judges.set(y.first, judge(ex, y.first, last, free));
    if (o.wide) free.arrival = y.ex.harmonies[close.arrive].start;
    const sign = signOf(y.ex, close, y.from), cost = judges.get(y.first)(y.ex) + (y.parts.length ? 0 : 1) + ([sign, ...Object.values(joints(y.ex, close, y.from))].some((x) => o.avoid.has(x)) ? 3 : 0) + (o.peaks ? 0.9 * Math.max(0, darts(y.ex) - darts(ex)) : 0);
    if (!best || cost < best.cost) best = { ...y, cost, sign };
    if (!cost || ++n > (o.wide ? 120 : 60) || (best.cost < 1 && n > 3)) break; // sorted by calm the first formulas are much alike
  }
  return best && best.cost < 4 ? { ...best, line: best.parts.length ? textOf(best.parts) : null } : null;
}
/** The melody of a combination has one high point: a close neither reaches it a second time nor goes above it nor writes over it. And near the end no note stands still for about two bars. */
function peaksOf(ex) {
  const all = attacks(ex.notes.S), top = Math.max(...all.map((x) => x.m));
  return { top, times: all.filter((x) => x.m === top).length, long: toNumber(METRES[ex.metre].bar) * 1.5, still: all.slice(0, -1).map((x) => toNumber(sub(x.end, x.start))) };
}
function crest(ex, { peaks: { top, times, long, still } }) {
  const all = attacks(ex.notes.S), high = all.filter((x) => x.m >= top), most = Math.max(long - 0.01, ...still);
  return high.length > 0 && high.length <= times && high.every((x) => x.m === top) && all.slice(0, -1).every((x) => toNumber(sub(x.end, x.start)) <= most);
}
/** Leaps of a fifth or more that go straight back. */
const darts = (ex) => attacks(ex.notes.S).filter((c, i, L) => { const a = L[i - 2], b = L[i - 1]; return a && Math.abs(b.m - a.m) > 6 && Math.abs(c.m - b.m) > 6 && (b.m - a.m) * (c.m - b.m) < 0 && eq(a.end, b.start) && eq(b.end, c.start); }).length;
/** A note of the melody outside its chord that would stand for a whole bar leans for one beat and then goes to the note of the chord beside it, if there is one on the way to the next note. */
export function settled(ex) {
  const { harmonies: H, metre } = ex, bar = METRES[metre].bar, beat = compoundOf(metre) ? frac(3, 2) : frac(1), S = ex.notes.S, out = [];
  let changed = false;
  S.forEach((n, i) => {
    const h = n.pitch && harmonyAt(H, n.start), next = S[i + 1], base = { ...n, join: n.tieStop };
    if (!h || n.tieStop || n.tieStart || n.summit || n.role === 'solo' || cmp(n.dur, bar) < 0 || cmp(end(h), end(n)) < 0 || isTone(h, n.pitch) || fifth(h, n.pitch) || !next?.pitch) return out.push(base);
    const near = [-1, 1].map((d) => noteAt(n.pitch, d, h, h.key, d > 0, false)).filter((p) => isTone(h, p) && Math.abs(midi(p) - midi(n.pitch)) < 3 && Math.abs(midi(p) - midi(n.pitch)) > 0).sort((a, b) => Math.abs(midi(a) - midi(next.pitch)) - Math.abs(midi(b) - midi(next.pitch)));
    if (!near.length) return out.push(base);
    changed = true;
    return out.push({ ...base, dur: beat }, { start: add(n.start, beat), dur: sub(n.dur, beat), pitch: near[0], harmony: h.id, role: 'chord', join: false });
  });
  return changed ? { ...ex, notes: { ...ex.notes, S: writeVoice('S', out, metre) } } : ex;
}
/** Does a long note outside the chord shortly before a close lose the step it waits for, because the chords after it were moved? */
function stranded(ex, from, compound) {
  const beat = compound ? 1.5 : 1, near = sub(from, mul(frac(beat * 2), [2, 1])), S = ex.notes.S;
  return S.some((n, i) => { const h = n.pitch && cmp(n.start, near) >= 0 && cmp(n.start, from) < 0 && toNumber(n.dur) > beat && harmonyAt(ex.harmonies, n.start), y = S[i + 1]; return h && !isTone(h, n.pitch) && !fifth(h, n.pitch) && !(y?.pitch && Math.abs(dia(y.pitch) - dia(n.pitch)) < 2); });
}
/** A close by its notes, to pass it over when it turned out badly with the accompaniment. */
const signOf = (ex, close, from) => `${close.phrase}: ${ex.notes.S.filter((n) => cmp(n.start, from) >= 0 && cmp(n.start, close.to) < 0).map((n) => `${n.pitch && midi(n.pitch)}/${n.dur}`).join(' ')}`;
/** Every way to write this close: with the chords moved to the lengths of a formula, then where they stand, then only the arrival. */
function* candidates(ex, close, lines, tails, o) {
  const least = o.compound ? frac(3, 2) : frac(1), here = ex.harmonies[close.arrive].start, late = mod(here, o.bar), H = ex.harmonies;
  if (!o.still && (close.kind === 'full' || o.level === 1)) for (const { x, parts } of shorter(lines)) {
    if (cmp(frac(x.late), o.bar) >= 0) continue;
    const plan = timing(ex, close, parts.map(total), frac(x.late), least, o.floor, o.level);
    const made = plan && notated(() => moved(ex, close, plan));
    if (made) for (const y of written(made, close, parts, tails, o)) yield { ...y, x, parts, first: Math.min(plan.first, close.arrive - parts.length) };
  }
  for (const { x, parts: whole } of shorter(lines)) for (const k of [[1, 1], [1, 2], [2, 1]]) {
    const parts = whole.map((p) => scaled(p, k)), first = close.arrive - parts.length;
    if (first < close.from || cmp(H[first].start, o.floor) < 0 || !parts.every((p, i) => eq(H[first + i].dur, total(p))) || (k[0] === 1 && k[1] === 2 && parts.flat().some((t) => toNumber(t.len) < 0.125))) continue;
    if (!x.late || !late[0] || o.still) for (const y of written(ex, close, parts, tails, o)) yield { ...y, x, parts, first };
  }
  if (!o.formulas) for (const y of written(ex, close, [], tails, o)) yield { ...y, x: null, parts: [], first: close.arrive };
}

/** The three places where a close can clash with the bass: how it begins, how it reaches the last chord, how it leads on. */
export function joints(ex, close, from) {
  const S = ex.notes.S.filter((n) => n.pitch), t = ex.harmonies[close.arrive].start, name = (n) => (n ? midi(n.pitch) : ''), id = close.phrase;
  return { begin: `${id} from ${key(from)} ${name(S.find((n) => cmp(n.start, from) >= 0))}`, arrive: `${id} over ${name(S.findLast((n) => cmp(n.start, t) < 0))} ${name(S.find((n) => cmp(n.start, t) >= 0))}`, leave: `${id} on ${name(S.findLast((n) => cmp(n.start, close.to) < 0))}` };
}
/** Notes of the melody that the right hand cannot reach together with its lowest inner voice. */
function stretches(ex, from, to) {
  const hand = HAND_SPANS[ex.settings?.texture?.handSpan] ?? HAND_SPANS.ninth, mine = ex.voices.filter((v) => v.id !== 'S' && v.id !== 'B' && v.staff !== 2).map((v) => ex.notes[v.id]), S = ex.notes.S.filter((n) => n.pitch && cmp(end(n), from) > 0 && cmp(n.start, to) < 0);
  return S.filter((s) => mine.some((list) => list.some((n) => n.pitch && cmp(n.start, end(s)) < 0 && cmp(end(n), s.start) > 0 && midi(s.pitch) - midi(n.pitch) > hand))).length;
}
/** Melody and inner voices for one formula: at most four ways that differ in the register, the arrival or the inner voices. */
function* written(ex, close, parts, tails, o) {
  const { harmonies: H, notes, metre } = ex, a = close.arrive, from = H[a - parts.length].start, home = (close.kind === 'full' ? H[a - 1] : H[a]).key, S = notes.S, then = at(S, close.to), next = o.wide && then && !then.pitch ? null : then, length = sub(close.to, H[a].start), aim = at(S, H[a].start)?.pitch;
  if (!aim || at(S, H[a].start).role === 'solo' || (next && (!next.pitch || next.role === 'suspension' || next.tieStop))) return;
  const pc = degreePc(home, '1'), around = [aim, before(S, from)?.pitch ?? aim, next?.pitch ?? aim].reduce((x, p) => x + midi(p) / 3, 0), far = (p) => Math.abs(midi(p) + 3 - around), tonics = [-1, 0, 1].map((k) => ({ ...pc, octave: aim.octave + k })).sort((x, y) => far(x) - far(y));
  const prior = before(S, from), over = prior?.pitch && harmonyAt(H, prior.start), waiting = over && toNumber(prior.dur) > (o.compound ? 1.5 : 1) && !isTone(over, prior.pitch) && !fifth(over, prior.pitch) ? prior.pitch : null; // a long note outside the chord waits for its step: the close begins with it
  const most = { upbeat: o.compound ? 1.5 : 1, rest: close.final ? 9 : toNumber(o.bar) / 2 };
  let n = 0;
  for (const tonic of tonics) for (const tail of tails) {
    const after = filled(read(tail.text)[0], length, most), line = after && sung(ex, [...parts.flat(), ...after], { from, tonic, home, next, to: close.to, wide: o.wide, arrive: H[a].start });
    if (!line || (o.wide && waiting && !(line[0].pitch && Math.abs(dia(line[0].pitch) - dia(waiting)) === 1))) continue;
    const arrival = line.findIndex((x) => eq(x.start, H[a].start));
    if (arrival < 0) continue; // the melody holds a note over the arrival
    if (o.fresh && arrival && line[arrival].pitch && samePitch(line[arrival].pitch, line[arrival - 1].pitch) && !isTone(H[a], line[arrival].pitch)) continue; // a sigh is struck, not repeated
    const mine = notated(() => splice('S', S, [{ from, to: close.to, notes: writeVoice('S', line, metre) }], metre)), first = line[arrival];
    if (!mine) continue;
    for (const lower of inner(ex, close, a - parts.length, mine, first.pitch && !isTone(H[a], first.pitch) && cmp(end(first), end(H[a])) < 0 ? end(first) : null, o)) {
      yield { ex: { ...ex, notes: { ...notes, ...lower, S: mine } }, from, after: tail.text };
      if (++n > 3) return;
    }
  }
}
/** The melody of a formula as segments, or null if it does not sing: wrong leaps, dissonances that do not resolve by step, out of range, parallels with the bass. */
function sung(ex, toks, { from, tonic, home, next, to, wide, arrive }) {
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
  const bear = speedOf(ex) <= (compoundOf(metre) ? 1.65 : 1.1) ? mul(beat, [2, 1]) : beat; // two beats in slow time
  const top = wide ? RANGES.S[1] + 4 : RANGES.S[1] + 2;
  for (const [i, x] of line.entries()) {
    const last = i ? line[i - 1] : prev, y = line[i + 1] ?? (next && { ...next, h: harmonyAt(H, next.start) }), tone = !x.pitch || isTone(x.h, x.pitch) || rich(x.h, x.pitch, wide), strong = mod(x.start, beat)[0] === 0;
    if (wide && x.pitch && !isTone(x.h, x.pitch) && !fifth(x.h, x.pitch) && (cmp(x.dur, bear) > 0 || (cmp(x.dur, beat) > 0 && !(y?.pitch && Math.abs(dia(y.pitch) - dia(x.pitch)) < 2)))) return null; // a note outside the chord leans on it, it does not stay
    x.role = !x.pitch ? 'rest' : tone ? 'chord' : strong ? 'appoggiatura' : 'passing';
    if (!x.pitch) continue;
    if (['7', '#7', '#4'].includes(x.h.bass) && isTone({ ...x.h, tones: [] }, x.pitch)) return null; // a leading note in the bass is not doubled
    const following = H.filter((h) => cmp(h.start, x.start) > 0 && cmp(h.start, end(x)) < 0);
    if (following.length && (!tone || following.some((h) => !isTone(h, x.pitch) && !rich(h, x.pitch, wide)))) return null; // it may last only as long as the chords agree with it
    if (midi(x.pitch) < RANGES.S[0] - 1 || midi(x.pitch) > top || Math.abs(x.pitch.alter) > 2) return null;
    if (y?.pitch && y.h !== x.h && x.h.bass === '5' && sharpens(x.h) && y.h.bass !== '5' && isDegree(x.h.key, x.pitch, '4') && dia(y.pitch) - dia(x.pitch) !== -1) return null; // the seventh of the dominant goes down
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
  // Chopin and his time let the melody leap from the fifth into the tonic over the same step of the bass, against its direction or after a rest.
  const i0 = line.findIndex((x) => eq(x.start, arrive)), was = i0 > 0 ? line[i0 - 1] : prev, low = [before(notes.B, arrive)?.pitch, at(notes.B, arrive)?.pitch], open = wide && i0 >= 0 && line[i0].pitch && low[0] && low[1] && (!was?.pitch || (midi(line[i0].pitch) - midi(was.pitch)) * (midi(low[1]) - midi(low[0])) < 0) ? arrive : null;
  if (!apart(cut, notes.B, prev?.start ?? from, to, lead, open, wide ? [1, 1] : [2, 1]) || line.some((x) => x.pitch && notes.B.some((b) => b.pitch && cmp(b.start, end(x)) < 0 && cmp(end(b), x.start) > 0 && midi(b.pitch) >= midi(x.pitch)))) return null;
  if (wide && lead.some((t, i) => { // over a bass that goes by step octaves and fifths are heard from chord to chord, whatever lies between
    if (!i || (i === 1 && !chord)) return false;
    const [a, b] = [lead[i - 1], t].map((y) => [at(cut, y)?.pitch, at(notes.B, y)?.pitch]), leap = b[1] && a[1] ? Math.abs(midi(b[1]) - midi(a[1])) % 12 : 0;
    return leap && leap !== 5 && leap !== 7 && parallel(a[0], a[1], b[0], b[1]);
  })) return null;
  const V = line.findLast((x) => x.pitch && cmp(x.start, H.find((h) => h.id === x.harmony).start) >= 0 && sharp(x.h, x.pitch)), after = V && (line[line.indexOf(V) + 1] ?? next);
  if (V && after?.pitch && harmonyAt(H, after.start) !== V.h && dia(after.pitch) - dia(V.pitch) !== 1) return null; // the leading note goes up
  return line.map(({ h, chromatic, upbeat, ...x }) => ({ ...x, join: false }));
}
const sharpens = (h) => h.tones.includes(h.key.mode === 'minor' ? '#7' : '7'), isDegree = (key, p, d) => { const pc = degreePc(key, d); return pc.step === p.step && pc.alter === p.alter; };
const sharp = (h, p) => { const pc = degreePc(h.key, h.key.mode === 'minor' ? '#7' : '7'); return h.bass !== '7' && h.tones.includes(h.key.mode === 'minor' ? '#7' : '7') && pc.step === p.step && pc.alter === p.alter; };

/** The voices between melody and bass over the chords of a close: as they were if that is clean, else placed anew from the same chords with the shortest ways.
 *  `held`: until when a melody that comes late to the last chord holds it up; voices that step down into it wait as well. @returns {object[]} the best ways, each with the voices that changed */
function inner(ex, close, first, S, held, o) {
  const { harmonies: H, notes } = ex, ids = ex.voices.map((v) => v.id).filter((v) => v !== 'S' && v !== 'B'), from = H[first].start, chords = H.slice(first).filter((h) => cmp(h.start, close.to) < 0), hand = HAND_SPANS[ex.settings?.texture?.handSpan] ?? HAND_SPANS.ninth;
  if (!ids.length) return [{}];
  const before1 = first ? H[first - 1] : null, after = H.find((h) => cmp(h.start, close.to) >= 0) ?? null, sound = (h) => ids.map((v) => at(notes[v], h.start)?.pitch ?? null);
  const frame = (h) => { const list = S.filter((n) => n.pitch && cmp(n.start, end(h)) < 0 && cmp(end(n), h.start) > 0), pitches = list.map((n) => n.pitch).sort((a, b) => midi(a) - midi(b)), main = list.find((n) => isTone(h, n.pitch))?.pitch ?? null; return { low: pitches[0] ?? null, high: pitches.at(-1) ?? null, main, start: at(S, h.start)?.pitch ?? null, bass: at(notes.B, h.start)?.pitch ?? null }; };
  const tied = (v, t) => { const n = at(notes[v], t); return n?.role === 'suspension'; };
  const steps = chords.map((h, i) => {
    const f = frame(h), old = sound(h), next = chords[i + 1] ?? after, stay = ids.map((v) => (cmp(h.start, from) >= 0 && tied(v, h.start)) || (next && tied(v, next.start)));
    const fine = (ps) => ps.every((p, k) => !p || ((!f.low || midi(p) < midi(f.low)) && (!f.bass || midi(p) > midi(f.bass)) && (!k || !ps[k - 1] || midi(p) < midi(ps[k - 1]))));
    const cost = (ps) => {
      const uppers = [f.main, ...ps].filter(Boolean), miss = [h.bass, ...h.tones].filter((d) => { const pc = degreePc(h.key, d); return ![...uppers, f.bass].some((p) => p && p.step === pc.step && p.alter === pc.alter); });
      const N = new Set(uppers.map((p) => over(h, p))), claimed = new Set(h.tones.map((d) => over(h, degreePc(h.key, d)))), bare = [3, 6, 4, 2].some((k) => N.has(k)) ? 0 : 40, gone = claimed.size > uppers.length ? [7, 2, 4].filter((k) => claimed.has(k) && !N.has(k) && !(k === 4 && claimed.has(3)) && !(k === 2 && claimed.has(4))).length : 0;
      const wideHand = o.span || !f.high || !ps.at(-1) ? 0 : Math.max(0, midi(f.high) - midi(ps.at(-1)) - hand) + Math.max(0, midi(f.high) - midi(ps[0] ?? f.high) - 12);
      const leads = [...S.filter((n) => n.pitch && cmp(n.start, h.start) >= 0 && cmp(n.start, end(h)) < 0 && cmp(n.dur, [1, 2]) >= 0).map((n) => n.pitch), ...ps.filter(Boolean)].filter((p) => sharp(h, p));
      return bare + 25 * gone + Math.min(24, 4 * wideHand) + miss.reduce((a, d) => a + (d === '5' && h.bass !== '5' ? 2 : 7), 0) + (!o.span && ps.some((p) => p && sharp(h, p)) && leads.length > 1 ? 40 : 0);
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
      const d = midi(q) - midi(p), lead = sharp(a.h, p) && b.h.bass !== a.h.bass && d !== 1, stuck = falls(a.h, p) && d && dia(q) - dia(p) !== -1;
      return sum + Math.abs(d) + (Math.abs(d) > 7 ? 8 : 0) + (lead ? 9 : 0) + (stuck ? 25 : 0) + ([3, 6].includes(Math.abs(d)) && Math.abs(dia(q) - dia(p)) % 2 === 1 ? 20 : 0);
    }, 0);
  };
  let best = chain[0].options.map((x) => [{ cost: x.cost, path: [x] }]);
  for (let i = 1; i < chain.length; i++) best = chain[i].options.map((y) => best.flatMap((list) => { const way = list.length ? move(chain[i - 1], list[0].path.at(-1), chain[i], y) + y.cost : Infinity; return way < Infinity ? list.map((p) => ({ cost: p.cost + way, path: [...p.path, y] })) : []; }).sort((a, b) => a.cost - b.cost).slice(0, 5));
  const wins = best.flat().sort((a, b) => a.cost - b.cost).slice(0, o.span ? 8 : 16), found = [];
  for (const win of wins) { const x = found.length < 2 && notated(() => voiced(win)); if (x && (o.span || stretches({ ...ex, notes: { ...notes, ...x, S } }, from, close.to) <= stretches(ex, from, close.to))) found.push(x); } // one hand has to reach them
  return found;

  function voiced(win) {
  const out = {};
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
  return ids.every((v, k) => apart(S, all[v], lead, close.to, starts, o.span ? arrival.start : null) && apart(all[v], notes.B, lead, close.to, starts) && (!k || apart(all[ids[0]], all[v], lead, close.to, starts))) ? out : null;
  }
}
/** Over a dominant the seventh is at home in the melody even if the chord below is a plain triad, in romantic music the ninth as well. */
const rich = (h, p, wide) => h.bass === '5' && sharp(h, degreePc(h.key, h.key.mode === 'minor' ? '#7' : '7')) && ['4', ...(wide ? ['6', '3'] : [])].some((d) => { const pc = degreePc(h.key, d); return pc.step === p.step && pc.alter === p.alter; });
/** A dominant with the thirteenth has its fifth in the melody as well: the accompaniment leaves the thirteenth out then. */
const fifth = (h, p) => h.bass === '5' && h.tones.includes('4') && h.tones.includes('3') && isDegree(h.key, p, '2');
/** Number of a note over the bass of its chord, 1 to 7. */
const over = (h, p) => ((STEPS.indexOf(p.step) - STEPS.indexOf(degreePc(h.key, h.bass).step) + 7) % 7) + 1;
/** Must this note of the chord go down by step? Sevenths, fourths beside a fifth, ninths, fifths beside a sixth or over a leading note. */
function falls(h, p) {
  const N = new Set(h.tones.map((d) => over(h, degreePc(h.key, d)))), n = over(h, p);
  return (n === 7 && !(h.bass === '1' && sharp({ ...h, bass: '5' }, p))) || (n === 4 && N.has(5) && !N.has(6)) || (n === 2 && N.has(3)) || (n === 5 && (N.has(6) || ['7', '#7'].includes(h.bass) || h.bass[0] === '#'));
}

/** After painting: what the left hand does under and after the arrival where no accompaniment plays it, and how accompaniments end. */
export function finishCloses(out, ex, regions) {
  const { harmonies: H, metre } = ex, bar = toNumber(METRES[metre].bar), written = [];
  // A voice that the accompaniment took over everywhere is gone from the painted piece: here it is silent, not as composed.
  const silent = (v) => writeVoice(v, [...(H[0]?.start[0] ? [{ start: [0, 1], dur: H[0].start, pitch: null, harmony: null, role: 'rest', join: false }] : []), ...H.map((h) => ({ start: h.start, dur: h.dur, pitch: null, harmony: h.id, role: 'rest', join: false }))], metre), notes = Object.fromEntries(ex.voices.map(({ id }) => [id, out.notes[id] ?? silent(id)]));
  for (const x of regions) {
    const { arrival: from, to, data } = x, length = sub(to, from), ids = ['A', 'T'].filter((v) => ex.notes[v]), put = (v, list) => { notes[v] = splice(v, notes[v], [{ from, to, notes: writeVoice(v, list, metre) }], metre); };
    const h = H[x.arrive], part = (v) => (notes[v] ?? []).filter((n) => cmp(n.start, from) >= 0 && cmp(n.start, to) < 0), bass = part('B'), chord = (v) => at(ex.notes[v], sub(to, [1, 8]))?.pitch, seg = (start, end1, pitch) => ({ start, dur: sub(end1, start), pitch, harmony: h.id, role: pitch ? 'chord' : 'rest', join: false });
    if (out.figuration.spans.some((s) => FIGURATION_BY_ID[s.pattern].group === 'romantic' && cmp(s.from, from) <= 0 && cmp(s.to, from) > 0)) { // the whole left hand lies in B and closes in its own way; only the dance leaves its third beat to the upbeat
      const two = add(from, [2, 1]);
      if (data.hand === 'gap' && !x.final && x.kind === 'full' && eq(length, [3, 1])) put('B', [...bass.filter((n) => cmp(n.start, two) < 0).map((n) => ({ ...n, dur: cmp(end(n), two) > 0 ? sub(two, n.start) : n.dur, join: n.tieStop })), seg(two, to, null)]);
    } else if (bass.length > 3 && !x.plainBass(bass)) { // an accompaniment runs through: at the end of the piece the whole chord follows it
      const rest = bass.at(-1);
      if (x.final && cmp(rest.dur, [1, 1]) >= 0) for (const v of ids) put(v, [seg(from, rest.start, null), seg(rest.start, to, chord(v))].filter((y) => y.dur[0]));
    } else if (data.hand === 'gap' && ids.length > 1 && eq(length, [3, 1]) && x.kind === 'full') { // bass, chord, and the last beat is free for the upbeat
      const one = add(from, [1, 1]), two = add(from, [2, 1]);
      for (const v of ids) put(v, x.final ? [seg(from, one, null), seg(one, to, chord(v))] : [seg(from, one, null), seg(one, two, chord(v)), seg(two, to, null)]);
      if (!x.final) put('B', [seg(from, two, bass[0].pitch), seg(two, to, null)]);
    } else if (x.plainBass(bass) && toNumber(length) >= Math.min(3, bar)) {
      const list = x.kind === 'half' && !x.final ? data.run : data.foot, k = list ? x.own % list.length : 0;
      for (const text of list ? [...list.slice(k), ...list.slice(0, k), ...(list === data.run ? data.foot ?? [] : [])] : []) { const line = walk(text); if (line) { put('B', line); break; } }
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

/** The ornaments that a manner plays at the cadence of this phrase, in the order of the draw; empty where it stays plain: by weight, not at every close, and alike where a phrase returns. */
function crownOf(ex, c, root) {
  const left = (MANNER_BY_ID[c.manner]?.patterns ?? []).filter((p) => p.at.includes('cadence') && c.patterns.includes(p.id) && FIGURATION_BY_ID[p.id].group === 'ornament' && (FIGURATION_BY_ID[p.id].voice ?? 'S') === 'S'), r = rng(ex.settings?.seed ?? 0, 'crown', c.manner, c.turn, root), out = [];
  if (!left.length || r.next() > 0.18 * Math.max(...left.map((p) => p.weight))) return out;
  while (left.length) { const p = r.weighted(left); out.push(p); left.splice(left.indexOf(p), 1); }
  return out;
}
/** Paints them on the last long note over the dominant, the second degree or the leading note. */
export function crowned(out, ex, regions, c) {
  const spots = new Map();
  for (const x of regions) {
    const list = x.kind === 'full' ? crownOf(ex, c, x.root) : [], V = ex.harmonies[x.arrive - 1];
    const n = list.length && out.notes.S.findLast((y) => cmp(y.start, x.arrival) < 0 && cmp(y.start, later(x.from, V.start)) >= 0 && y.pitch && cmp(y.dur, [1, 1]) >= 0 && ['2', '7', '#7'].includes(pcDegree(V.key, y.pitch)));
    const plain = MANNER_BY_ID[c.manner].patterns.find((p) => p.id === 'trill' && c.patterns.includes('trill')); // where the note is too short for the longer kinds
    if (n) spots.set(key(n.start), [...list, ...(plain && !list.includes(plain) ? [plain] : [])].map((p) => ({ id: p.id, play: p.play })));
  }
  if (!spots.size) return out;
  const { notes: S, painted } = decorate(ex, out.notes, 'S', (n) => spots.get(key(n.start)) ?? [], quickOf(ex, c.pace));
  return { notes: { ...out.notes, S }, closes: out.closes, spans: painted.map(({ note, want }) => ({ from: note.start, to: end(note), pattern: want.id, voices: ['S'], place: 'cadence' })) };
}
