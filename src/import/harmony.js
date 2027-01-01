// Figures from the parts that sound over a bass, and what figures mean to the builder of the library. SPEC-IMPORT.md, section 1.
// Time is in ticks from the start of the source (TICKS in a quarter); figures stand on a grid of 1/16 of a quarter.
import { chordOf as chord, newReader, readBass, unitOf } from '../library/build.js';
import { SIGNS } from '../library/source.js';
import { METRES } from '../shared/constants.js';
import { toNumber } from '../shared/fraction.js';
import { STEPS, dia, midi, samePc, signatureAlter } from '../shared/pitch.js';

const QUARTER = 960;
export const GRID = QUARTER / 16;
export const barTicks = (metre) => toNumber(METRES[metre].bar) * QUARTER;
/** Smallest note that carries a chord of its own without a figure. */
export const unitTicks = (metre) => QUARTER * unitOf(metre);
/** What a figure means over a bass in an imported score. */
export const chordOf = (bass, text, sig) => chord(bass, text, sig, true);
const numberOver = (bass, pc) => ((STEPS.indexOf(pc.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1;
const stepOver = (bass, n) => STEPS[(STEPS.indexOf(bass.step) + n - 1) % 7];
const code = (pc) => STEPS.indexOf(pc.step) * 5 + pc.alter + 2;
const plainAlter = (bass, n, sig) => { const step = stepOver(bass, n); return step === bass.step ? bass.alter : signatureAlter(sig, step); };

// ---- what a player reads ----
const frame = (metre, sig, end) => ({ main: barTicks(metre), unit: unitTicks(metre), sig, own: true, end });
/**
 * The chords the library will read from a bass and its figures.
 * @param {{start, dur, pitch}[]} bass sounding notes, ties joined @param {Map<number, string>} figures time -> text @param {number} end length of the source, which tells how long the last rest is
 * @returns {{start, bass, tones: {n, pc}[], text: string|null}[]}
 */
export const readChords = (bass, figures, metre, sig, end) => readBass(bass, figures, frame(metre, sig, end));
/** Where the library takes a figure that stands over a rest; null: nowhere. */
export const placeIn = (bass, metre, sig, end) => newReader(bass, frame(metre, sig, end)).place;
/** The pitch classes of a chord with its bass, as one comparable text. */
export const meaning = (h) => [...new Set([h.bass, ...h.tones.map((t) => t.pc)].map(code))].sort((a, b) => a - b).join();

// ---- how a player writes ----
const FORMS = { 35: [[5], [3], [5, 3]], 36: [[6]], 46: [[6, 4]], 357: [[7]], 356: [[6, 5]], 346: [[4, 3], [6, 4, 3]], 246: [[4, 2], [6, 4, 2]], 45: [[4], [5, 4]], 359: [[9]], 379: [[9, 7]], 459: [[9, 4]], 369: [[9, 6]], 247: [[7, 4, 2]], 245: [[5, 2], [5, 4, 2]], 457: [[7, 4]], 3579: [[9, 7, 5]] };
/** The shortest figures that mean exactly these tones in chordOf, or null. `before`: the chord over the same bass just left; what moves is written. */
export function figureText(bass, tones, sig, before = null) {
  const own = new Map(tones.map((t) => [t.n, t.pc])), ns = [...own.keys()].sort((a, b) => a - b), forms = [...(FORMS[ns.join('')] ?? []), [...ns].reverse()];
  if (ns.join('') === '35') {
    const was = (n) => before?.tones.some((t) => t.n === n);
    if (was(4) && !was(6)) forms.unshift([3]); else if (was(4) || was(2)) forms.unshift([5, 3]); else if (was(9)) forms.unshift([8]);
  }
  const altered = ns.filter((n) => own.get(n).alter !== plainAlter(bass, n, sig));
  if (ns.join('') === '346' && altered.includes(3)) forms.shift(); // 6/4/b is clearer than 4/b
  const write = (form, signs = altered) => [...new Set([...form, ...signs])].sort((a, b) => b - a).map((n) => (signs.includes(n) ? SIGNS[own.get(n).alter] + (n === 3 ? '' : n) : n)).join('/');
  const right = (text) => { const c = chordOf(bass, text, sig).tones; return c.length === ns.length && c.every((t) => own.has(t.n) && samePc(t.pc, own.get(t.n))); };
  // over a new bass the accidental of the third is enough; after another chord it stands for the third as well
  if (altered.length && ns.join('') === '35') forms.splice(forms.length > 4 ? 1 : 0, 0, []);
  // the perfect fifth over a raised third goes without saying: "#", not "#5/#"
  const fewer = altered.includes(3) && altered.includes(5) ? altered.filter((n) => n !== 5) : null;
  return [...(fewer ? forms.map((f) => write(f.filter((n) => n !== 5), fewer)) : []), ...forms.map((f) => write(f))].find((t) => t && right(t)) ?? null;
}
/**
 * Desired chords -> figures, written only where the reader would not play them anyway.
 * @param {{start, bass, tones}[]} wanted in order of time; at every bass note and every change
 */
export function writeFigures(bass, wanted, metre, sig) {
  const reader = newReader(bass, frame(metre, sig)), out = new Map();
  for (const w of wanted) {
    const last = reader.out.at(-1), plain = reader.peek(w.start, null), now = plain ?? last;
    const same = last && samePc(last.bass, w.bass), meant = now && meaning(now) === w.meaning;
    // over a leading note the reader takes the sixth of itself; a player finds it written
    if (meant && !(plain && !same && plain.tones.some((t) => t.n === 6))) { if (plain) reader.take(w.start, null); continue; }
    const bare = !same && !plain && w.tones.map((t) => t.n).join('') === '35' && w.tones.every((t) => t.pc.alter === plainAlter(w.bass, t.n, sig)) && semis(w.bass, w.tones[1].pc) === 7;
    const text = bare ? '' : figureText(w.bass, w.tones, sig, same ? last : null) ?? ''; // a new plain triad carries no figure
    out.set(w.start, text);
    reader.take(w.start, text);
  }
  return out;
}

// ---- notes in their lines ----
/** Joins tied notes of one line. @param notes {start, dur, pitch, line, tieStart, tieStop}[] sorted by start */
export function joinTies(notes) {
  const open = new Map(), out = [];
  for (const n of notes) {
    const key = `${n.line} ${midi(n.pitch)}`, before = open.get(key);
    if (before && n.tieStop && Math.abs(before.start + before.dur - n.start) <= 1) { before.dur = n.start + n.dur - before.start; continue; }
    const copy = { start: n.start, dur: n.dur, pitch: n.pitch, line: n.line, ...(n.hand && { hand: n.hand }) };
    out.push(copy); open.set(key, copy);
  }
  return out;
}
/** How every note is reached and left inside its line, in steps of the scale: `from` and `to` (to > 0: goes up), null without a neighbour. Of a chord the nearest note counts. */
function neighbours(notes) {
  const lines = new Map();
  for (const n of notes) { const l = lines.get(n.line) ?? lines.set(n.line, []).get(n.line), g = l.at(-1); if (g && g[0].start === n.start) g.push(n); else l.push([n]); }
  const near = (n, group) => group.map((m) => dia(m.pitch) - dia(n.pitch)).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
  for (const groups of lines.values()) groups.forEach((g, i) => {
    const before = groups[i - 1], after = groups[i + 1];
    for (const n of g) {
      n.from = before && n.start - Math.max(...before.map((m) => m.start + m.dur)) <= QUARTER ? near(n, before) : null;
      n.to = after && after[0].start - n.start - n.dur <= QUARTER ? near(n, after) : null;
    }
  });
}

// ---- broken chords ----
const THIRDS = ['C', 'E', 'G', 'B', 'D', 'F', 'A'];
/** Do these notes make one triad or chord of the seventh? */
function oneChord(pitches) {
  const alters = new Map();
  for (const p of pitches) { if (alters.has(p.step) && alters.get(p.step) !== p.alter) return false; alters.set(p.step, p.alter); }
  const on = THIRDS.map((s) => alters.has(s));
  return alters.size > 1 && on.some((_, i) => [4, 5, 6].every((k) => !on[(i + k) % 7]));
}
/** Runs of short notes, mostly by leap, that make one chord, in spans of a bar of three, of two beats, of one: {from, to, notes}. `notes`: one line; `loose`: a keyboard's left hand, where D G F G is a chord of the seventh and no melody. */
export function brokenChords(notes, metre, loose = false) {
  const steps = (group) => group.filter((n, k) => k && Math.abs(dia(n.pitch) - dia(group[k - 1].pitch)) < 2).length;
  const main = barTicks(metre), unit = unitTicks(metre), out = [], spans = [...new Set([main / unit === 3 ? main : 0, main % (2 * unit) ? 0 : 2 * unit, unit])].filter(Boolean), done = new Set();
  for (const span of spans) for (let i = 0; i < notes.length;) {
    const from = Math.floor(notes[i].start / span) * span, group = []; while (i < notes.length && notes[i].start < from + span) group.push(notes[i++]);
    const single = group.every((n, k) => !k || n.start > group[k - 1].start), least = span > unit ? 4 : 3;
    if (group.length < least || !single || group.some((n) => done.has(n) || n.dur > unit / 2) || (loose ? steps(group) === group.length - 1 : steps(group) * 2 > (group.every((n) => n.dur <= unit / 4) ? group.length - 1 : 0)) || (span > unit && new Set(group.map((n) => code(n.pitch))).size === group.length) || !oneChord(group.map((n) => n.pitch))) continue;
    for (const n of group) done.add(n);
    out.push({ from, to: from + span, notes: group });
  }
  return out;
}
/** The notes of a broken chord sound together for the harmony, as the hand holds them and the ear hears them. A new long bass note ends it. */
function gathered(line, notes, metre) {
  const lines = new Map(), held = line.filter((n) => n.dur >= unitTicks(metre)).map((n) => n.start), out = [];
  for (const n of notes) if (n.hand) { n.start = Math.max(n.hand.from, 0); n.dur = n.hand.to - n.start; } else (lines.get(n.line) ?? lines.set(n.line, []).get(n.line)).push(n);
  for (const list of lines.values()) for (const c of brokenChords(list, metre)) for (const n of c.notes) { const to = held.find((t) => t > n.start && t < c.to) ?? c.to, from = Math.max(c.from, held.findLast((t) => t <= n.start) ?? 0); n.dur = to - from; n.start = from; }
  for (const c of brokenChords(line, metre)) for (const n of c.notes) out.push({ start: c.from, dur: c.to - c.from, pitch: n.pitch, line: 'bass', from: 9, to: 9 });
  return out;
}

// ---- the chords themselves ----
/** Weights, found by comparing with printed figures (tools/compare-figures.mjs). Costs per quarter of a note that is no chord note, by how it moves; costs of a new chord, by its place in the bar; of a kind of chord; of a tone that does not sound. */
export const WEIGHTS = {
  passing: 0.12, turning: 0.35, anticipation: 1.5, suspended: 5, leaning: 0.4, leaping: 3, accented: 10,
  bar: 0, beat: 0.3, half: 0.85, small: 1.1, overHeld: 0.5,
  bassPassing: 0.1, bassHeld: 2, bassChord: 0.05,
  together: 0.35, resolving: 0.3, again: 0.6, late: 2.5, gone: 0.6, nearby: 0.6, prepared: 0.4,
  clean: 2, noThird: 0.5, noFifth: 0, noSixth: 0.7, noOther: 1.5, diminished: 0.9,
  six: 0, sixFour: 0.05, seven: 0.1, sixFive: 0.1, fourThree: 0.6, fourTwo: 0.4, four: 0.3, nine: 0.7, double: 1.2, rare: 0.6,
};
const KINDS = [[3, 5, null], [3, 6, 'six'], [4, 6, 'sixFour'], [3, 5, 7, 'seven'], [3, 5, 6, 'sixFive'], [3, 4, 6, 'fourThree'], [2, 4, 6, 'fourTwo'], [4, 5, 'four'], [3, 5, 9, 'nine'], [3, 7, 9, 'double'], [4, 5, 9, 'double'], [3, 6, 9, 'double'], [4, 5, 7, 'double'], [2, 4, 7, 'rare'], [2, 4, 5, 'rare']].map((k) => ({ ns: k.slice(0, -1), prior: k.at(-1) }));
const MOST_SLICES = 48;

/**
 * Which chords sound over the bass. The cheapest way through the whole excerpt: a chord explains the notes it holds, the others must be light; a new chord must be worth its place in the bar.
 * @param {{bass: {start, dur, pitch}[], upper: {start, dur, pitch, line}[], metre: string, fifths: number}} x ties joined
 * @returns {{start, bass, tones: {n, pc}[], meaning: string}[]} at every change and at every bass note that the reader would give a chord
 */
export function chordsOf({ bass, upper, metre, fifths: sig }, w = WEIGHTS) {
  if (!bass.length) return [];
  const main = barTicks(metre), unit = unitTicks(metre), half = unit % 1440 ? unit / 2 : unit / 3, first = bass[0].start;
  const line = bass.map((n) => ({ ...n, line: 'bass' })), notes = upper.filter((n) => n.start + n.dur > first).map((n) => ({ ...n })).sort((a, b) => a.start - b.start);
  neighbours(line); neighbours(notes);
  notes.push(...gathered(line, notes, metre)); notes.sort((a, b) => a.start - b.start);
  const end = Math.max(...bass.map((n) => n.start + n.dur)), times = [...new Set([...line, ...notes].flatMap((n) => [n.start]))].filter((t) => t >= first && t < end).sort((a, b) => a - b), N = times.length;
  times.push(end);
  const level = (t) => { const p = t % main; return p === 0 ? w.bar : p % unit === 0 ? w.beat : p % half === 0 ? w.half : w.small; };
  // notes of the bass by slice
  const under = []; let b = 0;
  for (let i = 0; i < N; i++) { while (b + 1 < line.length && line[b + 1].start <= times[i]) b++; under.push({ n: line[b], rest: line[b].start + line[b].dur <= times[i], onset: line[b].start === times[i] }); }
  // cost of each pitch class in each slice if it is no chord note
  const rate = (n, t) => {
    const u = under[slotAt(t)].n, step = (d) => d !== null && Math.abs(d) === 1, over = n.start < u.start && u.start <= t; // it was there before the bass note
    if ((over || n.from === 0) && step(n.to)) return n.to < 0 || over ? w.suspended : w.leaning;
    if (over) return w.leaping;
    if (n.to === 0 && n.dur <= unit / 2 && n.start % unit !== 0) return w.anticipation;
    const strong = n.start % unit === 0 ? w.accented : 1;
    if (step(n.from) && step(n.to)) return (n.from === n.to ? w.turning : w.passing) * strong;
    if (step(n.to) || step(n.from)) return w.leaning * strong;
    return w.leaping;
  };
  const slotAt = (t) => { let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (times[m] <= t) lo = m; else hi = m - 1; } return lo; };
  const sound = Array.from({ length: N }, () => []), prepared = Array.from({ length: N }, () => new Set()); // prepared: suspensions that go down by step
  for (const n of notes) for (let i = slotAt(Math.max(n.start, first)); i < N && times[i] < n.start + n.dur; i++) {
    if (times[i + 1] <= n.start) continue;
    const c = code(n.pitch), time = (Math.min(times[i + 1], n.start + n.dur) - times[i]) / QUARTER * (under[i].rest && times[i] - under[i].n.start >= unit ? 0.2 : 1), cost = rate(n, times[i]) * time, same = sound[i].find((s) => s.c === c);
    if (n.to === -1 && times[i] - n.start < main && (n.from === 0 || n.start < under[i].n.start)) prepared[i].add(c);
    if (same) { same.cost = Math.max(same.cost, cost); same.time = Math.max(same.time, time); } else sound[i].push({ c, cost, time });
  }
  // the accidental a step has nearby, for tones that do not sound
  const signs = new Map();
  for (const n of [...notes, ...line]) { const l = signs.get(n.pitch.step) ?? signs.set(n.pitch.step, []).get(n.pitch.step); l.push(n); }
  const near = new Map();
  /** `root`: a fifth over it that does not sound is a perfect one, if the signature or the notes nearby have it. */
  const alterNear = (step, t, root) => {
    const id = `${step}${t}${root ? root.step : ''}`; if (near.has(id)) return near.get(id);
    let best = null, far = w.nearby * QUARTER;
    for (const n of signs.get(step) ?? []) { const d = n.start > t ? n.start - t : Math.max(0, t - n.start - n.dur); if (d < far) { far = d; best = n.pitch.alter; } }
    const plain = signatureAlter(sig, step);
    if (root && best !== null && best !== plain && semis(root, { step, alter: best }) !== 7) best = plain;
    near.set(id, best ?? plain); return near.get(id);
  };
  const said = new Map();
  const sayable = (root, rootCode, chord, m) => { const id = chord.reduce((a, c) => a * 36 + c + 1, rootCode * 36 + m.c); let is = said.get(id); if (is === undefined) said.set(id, is = over(root, chord, m.pc, sig) !== null); return is; };
  // how many of the voices strike at a time, and whether one of them resolves a suspension there
  const struck = new Map(), resolving = new Set();
  for (const n of notes) { struck.set(n.start, (struck.get(n.start) ?? new Set()).add(n.line)); if (n.from === 1) { const i = slotAt(n.start), before = i && notes.find((m) => m.line === n.line && m.start < n.start && m.start + m.dur >= n.start - 1 && dia(m.pitch) - dia(n.pitch) === 1); if (before && (before.from === 0 || before.start < under[i - 1].n.start)) resolving.add(n.start); } }
  const entry = (i) => { const t = times[i], voices = sound[i].length || 1; return (level(t) + (under[i].onset ? 0 : w.overHeld)) * (1 - w.together * Math.min(1, (struck.get(t)?.size ?? 0) / voices)) * (resolving.has(t) ? w.resolving : 1); };
  // off the beat: all voices together are suddenly another plain triad or sixth chord, for half a beat at least. Printed figures mostly say so, as in 5-6.
  const sonority = (i) => { const root = under[i].n.pitch; return [...new Set([...sound[i].map((s) => numberOver(root, fromCode(s.c)))])].filter((n) => n > 1).sort((a, b) => a - b).join(''); };
  const clean = times.map((t, i) => { if (!i || i >= N || t % unit === 0 || t % half) return ''; const now = sonority(i), last = Math.max(0, slotAt(t + half - 1)); return (now === '35' || now === '36') && now !== sonority(i - 1) && sonority(last) === now ? now : ''; });
  const best = new Array(N + 1).fill(null);
  best[0] = { cost: 0 };
  const cost = new Float64Array(35), time = new Float64Array(35), begins = new Float64Array(35), ends = new Float64Array(35);
  for (let i = 0; i < N; i++) {
    if (!best[i] || under[i].rest || times[i] % GRID) continue;
    const root = under[i].n.pitch, rootCode = code(root), start = best[i].cost + entry(i);
    const lying = (!under[i].onset || under[i].n.from === 0) && !prepared[i].size; // the bass itself is the suspension, or a pedal
    cost.fill(0); time.fill(0);
    let total = 0, again = 0;
    const moves = []; // other bass notes inside the chord
    const kinds = KINDS.map(({ ns, prior }) => ({ ns, prior: prior ? w[prior] : 0, tones: ns.map((n) => ({ n, base: STEPS.indexOf(stepOver(root, n)) * 5 })) }));
    for (let j = i; j < N && j < i + MOST_SLICES; j++) {
      for (const s of sound[j]) { if (!time[s.c]) begins[s.c] = times[j]; cost[s.c] += s.cost; time[s.c] += s.time; ends[s.c] = times[j + 1]; total += s.cost; }
      const u = under[j];
      if (j > i && u.onset && !samePc(u.n.pitch, root)) moves.push({ pc: u.n.pitch, c: code(u.n.pitch), dur: u.n.dur, insists: u.n.dur >= unit, beat: times[j] % unit === 0, alone: !sound[j].length, step: Math.abs(u.n.from) === 1 && Math.abs(u.n.to) === 1 });
      if (j > i && u.onset && times[j] % unit === 0) again++; // the hand strikes again
      let pick = null;
      for (const k of kinds) {
        let c = k.prior * (1 + w.again * again) + total - cost[rootCode];
        const chord = [];
        if (clean[i] && clean[i] === k.ns.join('')) c -= w.clean;
        if (k.ns[0] === 2 && lying) c -= w.prepared;
        for (const { n, base } of k.tones) {
          let a = -1;
          for (let q = base; q < base + 5; q++) if (time[q] > 0 && (a < 0 || cost[q] > cost[a])) a = q;
          if (a >= 0) {
            c -= a === rootCode ? 0 : cost[a];
            if ((n === 4 || n === 7 || n === 9) && prepared[i].has(a)) c -= w.prepared;
            if (n > 5 || n % 2 === 0 || (n === 5 && k.ns.includes(6))) c += w.late * (begins[a] - times[i]) / QUARTER + (n !== 6 ? w.gone * (times[j + 1] - ends[a]) / QUARTER : 0);
          } else {
            a = base + 2 + (stepOver(root, n) === root.step ? root.alter : alterNear(stepOver(root, n), times[i], n === 5 ? root : null));
            // over a major third a fifth that does not sound is perfect: in printed figures too, a sharp for the third means nothing else
            if (n === 5 && k.ns[0] === 3 && semis(root, fromCode(chord[0])) === 4 && semis(root, fromCode(a)) === 6) a++;
            c += n === 3 ? w.noThird : n === 5 ? (k.ns.length === 2 ? w.noFifth : k.ns.includes(6) ? w.noOther : w.noFifth) : n === 6 && !k.ns.includes(5) && k.ns.length === 3 ? w.noFifth : n === 6 && k.ns.length === 2 && k.ns[0] === 3 ? w.noSixth : n === 4 && k.ns.includes(2) ? w.noThird : w.noOther;
            if (n === 5 && !k.ns.includes(6) && diminished(root, a)) c += w.diminished;
          }
          chord.push(a);
        }
        if (pick && c >= pick.c) continue;
        for (const m of moves) {
          const inside = k.tones.some(({ n }, q) => n !== 7 && n !== 9 && n !== 2 && chord[q] === m.c); // a step down from the octave is no seventh
          if ((m.insists || (m.beat && !inside)) && !sayable(root, rootCode, chord, m)) { c = Infinity; break; }
          c += inside ? (m.insists && !m.alone ? w.bassHeld / 2 : w.bassChord) : (m.insists || m.beat ? w.bassHeld : 0) + (m.step ? w.bassPassing : 2 * w.bassPassing) * m.dur / QUARTER;
        }
        if (!pick || c < pick.c) pick = { c, k, chord };
      }
      if (pick && best[j + 1] && start + pick.c > best[j + 1].cost + 4) break; // longer will not get cheaper
      if (pick && pick.c < Infinity && (!best[j + 1] || start + pick.c < best[j + 1].cost)) best[j + 1] = { cost: start + pick.c, from: i, ns: pick.k.ns, chord: pick.chord };
    }
  }
  // the way back
  const path = []; let j = N;
  while (j > 0 && !best[j]) j--;
  for (; j > 0; j = best[j].from) path.unshift({ from: best[j].from, to: j, ns: best[j].ns, chord: best[j].chord });
  const out = [], resolutions = []; // resolutions: suspended fourths with their resolution
  for (const [i, p] of path.entries()) {
    const root = under[p.from].n.pitch, tones = p.chord.map((c, q) => ({ n: p.ns[q], pc: fromCode(c) })), pc = { step: root.step, alter: root.alter }, all = meaning({ bass: pc, tones });
    out.push({ start: times[p.from], bass: pc, tones, meaning: all });
    for (let q = p.from + 1; q < p.to; q++) if (under[q].onset) {
      const here = under[q].n.pitch, mine = { step: here.step, alter: here.alter };
      if (samePc(mine, pc)) { out.push({ start: times[q], bass: pc, tones, meaning: all }); continue; }
      const moved = over(root, p.chord, mine, sig), insists = under[q].n.dur >= unit || (times[q] % unit === 0 && !p.chord.includes(code(mine)));
      if (moved && insists) out.push({ start: times[q], bass: mine, tones: moved, meaning: meaning({ bass: mine, tones: moved }) });
    }
    // A fourth that goes down to the third while the bass stays is always resolved, however short the third is: at cadences it is the leading note. Prints set it on the last half beat.
    const four = p.ns.includes(4) && !p.ns.includes(6) && !p.ns.includes(2) ? p.chord[p.ns.indexOf(4)] : null;
    if (four === null) continue;
    let q = p.from; while (q < N && samePc(under[q].n.pitch, pc)) q++;
    const until = times[q], on = path[i + 1] && times[path[i + 1].from] < until ? path[i + 1] : null, third = notes.find((m) => m.from === 1 && m.start > times[p.from] && m.start < until && numberOver(pc, m.pitch) === 3 && notes.some((f) => f.line === m.line && code(f.pitch) === four && f.start < m.start && f.start + f.dur >= m.start - 1));
    if (!third || (on && (on.ns.includes(3) || times[on.from] <= third.start))) continue;
    const early = Math.floor(third.start / half) * half, at = early > times[p.from] ? early : third.start;
    if (at % GRID) continue;
    const resolved = tones.map((t) => (t.n === 4 ? { n: 3, pc: { step: third.pitch.step, alter: third.pitch.alter } } : t));
    resolutions.push({ start: at, until, bass: pc, tones: resolved, meaning: meaning({ bass: pc, tones: resolved }) });
  }
  for (const { until, ...e } of resolutions) {
    for (const h of out) if (h.start >= e.start && h.start < until) Object.assign(h, { tones: e.tones, meaning: e.meaning });
    if (!out.some((h) => h.start === e.start)) out.push(e);
  }
  return out.sort((a, b) => a.start - b.start);
}
const fromCode = (c) => ({ step: STEPS[Math.floor(c / 5)], alter: (c % 5) - 2 });
const semis = (a, b) => (((midi({ ...b, octave: 4 }) - midi({ ...a, octave: 4 })) % 12) + 12) % 12;
const diminished = (root, c) => semis(root, fromCode(c)) < 7;
/** The same chord over another bass note, if figures can say it; otherwise null. */
function over(root, chord, bass, sig) {
  const pcs = [code(root), ...chord].filter((c, i, l) => l.indexOf(c) === i && c !== code(bass)).map(fromCode), tones = pcs.map((pc) => ({ n: numberOver(bass, pc), pc })).sort((a, b) => a.n - b.n);
  if (tones.some((t, i) => t.n === 1 || tones[i + 1]?.n === t.n)) return null;
  if (tones.some((t) => t.n === 2) && tones.some((t) => t.n === 3)) tones.forEach((t) => { if (t.n === 2) t.n = 9; });
  return figureText(bass, tones, sig) === null ? null : tones.sort((a, b) => a.n - b.n);
}
