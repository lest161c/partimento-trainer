// The blocks give the framework: harmony, steps of the bass, suspensions and how they resolve. The surface over it is written anew for every piece
// by the rules of diminution: what may stand between two notes depends on their distance, on the time there is, and on the chord.
import { STEPS, degreePc, dia, midi, withOctave } from '../shared/pitch.js';
import { hash32 } from '../shared/random.js';
import { mod } from './keys.js';
import { clean, hard, sounding } from './lines.js';
import { rests } from './splice.js';

const same = (a, b) => a.step === b.step && a.alter === b.alter, inside = (chord, p) => chord.some((q) => same(q, p));
/** A note of the key (or of the chord, where that differs) on a line of the staff. */
function spell(d, chord, key, goal) {
  const step = STEPS[mod(d, 7)], hit = chord.find((p) => p.step === step), n = mod(d - dia(withOctave(key.tonic, 0)), 7) + 1;
  if (!hit && key.mode === 'minor' && n === 7 && goal === d + 1 && !chord.some((p) => same(p, degreePc(key, '#7')))) return null; // the leading note is kept for the dominant
  const p = hit ?? degreePc(key, String(n)); return { step, alter: p.alter, octave: Math.floor(d / 7) };
}

/** Takes the small notes away: passing and neighbour notes, notes struck again, short leaps inside a chord. What is left carries the counterpoint. */
export function framework(line, chords) {
  const out = [];
  for (const n of line) {
    const last = out.at(-1), off = n.t % 1 > 1e-6;
    if (!n.p && n.len <= 0.25 && last?.p) { last.len += n.len; continue; } // a breath inside a dotted rhythm
    if (last?.p && n.p && !last.arrival && !n.arrival) {
      const next = line[line.indexOf(n) + 1], chord = chords[Math.floor(2 * n.t)], stays = rests(chord, last.p) || n.len <= 0.25;
      if (midi(last.p) === midi(n.p) && (n.tie || (stays && n.t % 2 !== 0))) { last.len += n.len; continue; }
      if (off && n.len <= 0.5 && next?.p && !next.tie && stays && !hard(last.p, next.p)) { last.len += n.len; continue; }
    }
    out.push({ ...n });
  }
  return out;
}

/** The ways from note p to note q that is `gap` steps away. len = time of p; each gives the small notes at its end: [steps from p, length]. need: 'chord' = the small note must belong to the chord. */
const WAYS = [
  { id: 'again', gaps: [-4, -3, -2, -1, 0, 1, 2, 3, 4], min: 1, notes: () => [[0, 0.5]], need: 'rest', w: 0.7 },
  { id: 'pass', gaps: [-2, 2], min: 1, notes: (g) => [[g / 2, 0.5]], w: 3 },
  { id: 'run', gaps: [-3, 3], min: 1, notes: (g) => [[g / 3, 0.25], [(2 * g) / 3, 0.25]], w: 2.2 },
  { id: 'run', gaps: [-4, 4], min: 1.5, notes: (g) => [1, 2, 3].map((k) => [(k * g) / 4, 0.25]), lead: 0.25, w: 1.6 },
  { id: 'neighbour', gaps: [0], min: 1, notes: () => [[1, 0.5]], w: 1.4 }, { id: 'neighbour', gaps: [0], min: 1, notes: () => [[-1, 0.5]], w: 1.6 },
  { id: 'turn', gaps: [1], min: 1, notes: () => [[-1, 0.25], [0, 0.25]], w: 1.2 }, { id: 'turn', gaps: [-1], min: 1, notes: () => [[1, 0.25], [0, 0.25]], w: 1.2 },
  { id: 'turn', gaps: [-1], min: 2, notes: () => [[-1, 0.25], [-2, 0.25]], w: 2.4 },
  { id: 'skip', gaps: [-1, 1, 0], min: 1, notes: (g) => [[g > 0 ? -1 : 2, 0.5]], need: 'chord', w: 1.3 }, { id: 'skip', gaps: [-1, 1, 0], min: 1, notes: (g) => [[g < 0 ? -3 : -2, 0.5]], need: 'chord', w: 1.1 },
  { id: 'skip', gaps: [-4, -5, 4, 5], min: 1, notes: (g) => [[2 * Math.sign(g), 0.5]], need: 'chord', w: 2 },
  { id: 'escape', gaps: [-1], min: 1, notes: () => [[1, 0.5]], w: 0.9 },
  { id: 'early', gaps: [-1, 1], min: 1, notes: (g) => [[g, 0.25]], w: 0.8 },
  { id: 'step', gaps: [-3, 3], min: 1, notes: (g) => [[g - Math.sign(g), 0.5]], need: 'chord', w: 1.4 },
  { id: 'arch', gaps: [-1, 0, 1, 2, -2], min: 2, notes: (g) => [[2, 0.5], [g > 0 ? 1 : 1, 0.5]], need: 'first', w: 1.1 },
];
const FOOT = [
  { id: 'octave', gaps: [-4, -3, -2, -1, 0, 1, 2, 3, 4], min: 1, notes: () => [[7, 0.5]], w: 0.25 }, { id: 'octave', gaps: [3, 4, 1, 2, 0], min: 1, notes: () => [[-7, 0.5]], w: 0.25 },
  { id: 'third', gaps: [-1, 1, 3, 4, 0], min: 1, notes: () => [[2, 0.5]], need: 'chord', w: 1.3 }, { id: 'third', gaps: [-1, 1, -3, -4], min: 1, notes: (g) => [[g < 0 ? -2 : -2, 0.5]], need: 'chord', w: 0.9 },
  { id: 'walk', gaps: [-3, 3, -4, 4, 0, 1, -1], min: 2, notes: (g) => (g === 1 ? [[-2, 0.5], [-1, 0.5]] : g === -1 ? [[2, 0.5], [1, 0.5]] : g === 0 ? [[-1, 0.5], [-2, 0.5]] : Math.abs(g) === 3 ? [[g / 3, 0.5], [(2 * g) / 3, 0.5]] : [[g / 2, 0.5], [(3 * g) / 4, 0.5]]), w: 2.2 },
  ...WAYS.filter((x) => ['pass', 'step'].includes(x.id)),
];

/** One hand for the whole piece: which figures it loves, and how much it writes. */
export function drawHand(rng) {
  const ids = [...new Set([...WAYS, ...FOOT].map((x) => x.id))], love = Object.fromEntries(ids.map((id) => [id, 0.15 + 0.25 * rng.next()]));
  const own = rng.pick([['pass', 'step', 'skip'], ['run'], ['neighbour', 'pass'], ['skip', 'step'], ['again', 'pass'], ['arch', 'pass'], ['turn']]); own.forEach((id, k) => { love[id] += k ? 1 : 2.4; }); // one figure is the idea of the piece
  for (const id of ['walk', 'third']) love[id] += rng.next();
  return { love, still: 1.5 + rng.next(), foot: { theme: rng.pick([0.2, 0.5, 1]), climax: rng.pick([0.9, 1.4]) }, salt: Math.floor(rng.next() * 1e9), keep: 0.45 };
}

/** The framework of every voice, where the voices stay clean without their small notes. */
export function bare(out, chords, story) {
  const runs = story.flatMap((x) => x.runs);
  for (const v of ['S', 'A', 'B']) { const line = framework(out[v], chords), old = out[v]; out[v] = line; if (!clean(out, 0, 1e9) || stiff(line)) { out[v] = old; restore(out, v, line, runs); } for (const x of story) for (const d of [2, 3, 1, 4]) { const was = out[v]; put(out, v, old, x.close - d, x.close); if (out[v] !== was) break; } } // the cadence keeps its notes, from where no note is held over
}
/** Writes the surface anew. Every place of a block gets the same figure wherever the block is heard in this piece: so the theme stays itself in the answer and at home. */
export function vary(out, chords, story, hand) {
  const own = { ...out }, runs = story.flatMap((x, k) => x.runs.map((r) => ({ ...r, job: x.job, key: r.key ?? x.key, phrase: k }))), where = (t) => runs.find((r) => t >= r.t - 1e-6 && t < r.t + r.len - 1e-6);
  const first = story[0].runs[0].id, dotted = (r) => r.dotted ??= ['S', 'A'].some((v) => own[v].some((n) => !n.p && n.len <= 0.25 && n.t >= r.t && n.t < r.t + r.len));
  const summit = story.find((x) => x.job === 'climax'), crown = Math.max(...out.S.filter((n) => n.p && n.t >= summit.at && n.t < summit.close).map((n) => midi(n.p))), reaches = (line, a, b) => line.some((n) => n.p && n.t >= a && n.t < b && midi(n.p) >= crown); // no small note takes the height away from the climax
  const phraseEnd = (t) => story.find((x) => x.close > t + 1e-6)?.close ?? Infinity, chance = (...sign) => hash32([hand.salt, ...sign].join('|')) / 4294967296;
  bare(out, chords, story);
  for (const v of ['S', 'A']) for (const r of runs) if (r.id === first ? chance('keep', r.id) < hand.keep : !dotted(r) && chance('keep', r.id, v) < 0.15) if (r.job === 'climax' || !reaches(own[v], r.t, r.t + r.len)) put(out, v, own[v], r.t, r.t + r.len); // here and there Corelli's own figure stays
  for (const v of ['B', 'S', 'A']) for (let i = 0; i < out[v].length - 1; i++) {
    const n = out[v][i], next = out[v][i + 1]; if (!n.p || !next.p || n.arrival || next.tie || n.len < 1) continue; if (v === 'S' && where(n.t)?.cell) continue; // see gesture
    const end = n.t + n.len, r = where(end - 0.5), left = phraseEnd(end - 0.5) - end; if (!r || left < (v === 'B' ? 2 : 1)) continue; // the cadence stays as it is
    const wake = { theme: 0.55, return: 0.55, answer: 0.7, chain: 1.1, climax: left > 6 ? 1.5 : 1 }[r.job];
    const gap = dia(next.p) - dia(n.p), chord = chords[Math.max(0, Math.ceil(2 * end) - 1)], spot = end - r.t + r.i, sign = [r.cell ? 'climb' : r.id, Math.round(2 * (r.cell ? spot % r.cell : spot)), v], rush = (w) => w !== v && out[w].some((x) => x.t > end - 0.99 && x.t < end - 1e-6 && x.t % 1);
    const list = (v === 'B' ? FOOT : WAYS).filter((x) => x.gaps.includes(gap) && n.len >= x.min).map((x) => {
      const small = x.notes(gap).map(([d, len], k, l) => { const to = l[k + 1] ? dia(n.p) + l[k + 1][0] : dia(next.p), p = d === 0 ? n.p :  Math.abs(d) === 7 ? { ...n.p, octave: n.p.octave + d / 7 } : dia(n.p) + d === dia(next.p) ? next.p : spell(dia(n.p) + d, chord, r.key, to); return { p: p && { step: p.step, alter: p.alter, octave: p.octave }, len }; });
      if (small.some((y) => !y.p)) return { w: 0 };
      const fits = x.need === 'rest' ? rests(chord, n.p) : x.need === 'chord' ? inside(chord, small[0].p) && rests(chord, n.p) : x.need === 'first' ? inside(chord, small[0].p) && rests(chord, n.p) : true;
      const w = fits ? x.w * hand.love[x.id] * (v === 'B' ? (['theme', 'answer', 'return'].includes(r.job) ? hand.foot.theme : hand.foot.climax) : (rush(v === 'S' ? 'A' : 'S') ? 0.1 : 1.1) * (x.id === 'early' ? (left < 4 ? 3 : 0) : 1)) * wake : 0;
      return { small, w };
    }).filter((x) => x.w > 0);
    let at = chance(...sign) * (list.reduce((a, x) => a + x.w, 0) + hand.still);
    const order = []; for (const x of list) { at -= x.w; if (at < 0) { order.push(x); break; } }
    for (const { small } of order) {
      const take = small.reduce((a, x) => a + x.len, 0), line = [n.p, ...small.map((x) => x.p), next.p];
      if (line.some((p, k) => k && hard(p, line[k - 1])) || line.some((p) => (v === 'B' ? midi(p) < 36 || midi(p) > 64 : midi(p) < 55 || midi(p) > 86))) break;
      if (v !== 'B' && r.job !== 'climax' && small.some((x) => midi(x.p) >= crown)) break;
      if (v === 'B' ? [0, 1].some((k) => { const o = sounding(out[k ? 'S' : 'A'], end - 0.25); return o && Math.max(...small.map((x) => midi(x.p))) > midi(o) - 3; }) : small.some((x) => { const b = sounding(out.B, end - 0.25); return b && midi(x.p) < midi(b) + 3; })) break;
      let t = end - take; const was = out[v], notes = small.map((x) => { const y = { t, len: x.len, p: x.p, tie: false }; t += x.len; return y; });
      out[v] = [...was.slice(0, i), { ...n, len: n.len - take }, ...notes, ...was.slice(i + 1)];
      if (clash(out, v, notes) || !clean(out, end - take, next.t)) out[v] = was; else i += small.length;
      break;
    }
  }
  for (const r of runs) if (r.cell) gesture(out, chords, own.S, story[0], r, chance);
  face(out, story);
}
/** Gestures for a theme that has none of its own: [time, length, steps from the main note]. */
const PLAIN = [[[0, 1.5, 0], [1.5, 0.5, 0]], [[0, 1.5, 0], [1.5, 0.5, -2]], [[0, 1, 0], [1, 0.5, null], [1.5, 0.5, 0]], [[0, 1, 0], [1, 1, -2]], [[0, 1.5, 0], [1.5, 0.5, 1]], [[0, 1, 0], [1, 0.5, 1], [1.5, 0.5, 0]], [[0, 1.5, 0], [1.5, 0.25, -1], [1.75, 0.25, 0]]].map((way) => way.map(([t, len, d]) => ({ t, len, d })));
const still = (way) => way.every((n) => !n.d); // only the note struck again
/** The climb takes a gesture of the theme: its rhythm and its turn of a half bar, on every step of the climb a step higher. Where the theme has none that fits, the hand's own figure stays. */
function gesture(out, chords, main, theme, r, chance) {
  const from = theme.at, was = out.S, ways = [];
  for (let a = from; a < from + 10 && a + 2 <= theme.close; a += 2) { const l = was.filter((n) => n.t >= a - 1e-6 && n.t < a + 2 - 1e-6); if (l.length > 1 && l.length < 5 && l[0].p && Math.abs(l[0].t - a) < 1e-6 && l.every((n, k) => !n.p || (Math.abs(dia(n.p) - dia(l[0].p)) <= (k === l.length - 1 ? 2 : 4) && n.t + n.len <= a + 2 + 1e-6))) ways.push(l.map((n) => ({ t: n.t - a, len: n.len, d: n.p ? dia(n.p) - dia(l[0].p) : null }))); }
  const first = Math.floor(chance('which') * ways.length), order = [...ways.slice(first), ...ways.slice(0, first)].sort((a, b) => Number(a.length > 3) - Number(b.length > 3)); if (chance('moving') < 0.65) order.sort((a, b) => Number(still(a)) - Number(still(b))); if (chance('plain') < 0.6) order.push(PLAIN[Math.floor(chance('kind') * PLAIN.length)]);
  const slots = []; for (let t = r.t; t < r.t + r.len - 2; t += 2) { const n = main.find((x) => x.t <= t + 1e-6 && x.t + x.len >= t + 2 - 1e-6); if (n?.p && (Math.abs(n.t - t) < 1e-6 || t - r.t < r.cell)) slots.push({ t, p: n.p }); }
  for (const way of order) {
    out.S = was; let done = 0;
    for (const [k, { t, p }] of slots.entries()) {
      const notes = way.map(({ t: u, len, d: e }, j) => { const d = k === slots.length - 1 && j === way.length - 1 && e < -1 ? 0 : e; /* the last step to the top is no leap */ return { u, len, d }; }).map(({ u, len, d }) => { const chord = chords[Math.floor(2 * (t + u))]; return { t: t + u, len, p: d === null ? null : d === 0 ? p : spell(dia(p) + d, chord, r.key, dia(p)), tie: false, chord }; }), next = main.find((x) => x.t >= t + 2 - 1e-6), line = [...notes, next].filter((n) => n?.p);
      const fits = line.length > 1 && notes.every((n) => n.p !== undefined) && notes.every((n, i) => !n.p || inside(n.chord, n.p) || (n.t % 1 > 1e-6 && [notes[i - 1], notes[i + 1] ?? next].every((q) => q?.p && Math.abs(dia(q.p) - dia(n.p)) <= 1))) && line.every((n, i) => !i || (!hard(n.p, line[i - 1].p) && Math.abs(midi(n.p) - midi(line[i - 1].p)) !== 6 && Math.abs(dia(n.p) - dia(line[i - 1].p)) <= 4)) && Math.max(...notes.map((n) => (n.p ? midi(n.p) : 0))) <= midi(p) + 2;
      if (!fits) continue; const old = out.S; put(out, 'S', notes.map(({ chord: _, ...n }) => n), t, t + 2); if (out.S !== old) done++;
    }
    if (done >= Math.max(3, slots.length - 1)) return;
  }
  out.S = was;
}
/** The theme that comes home has the face it had at first: where it goes the same way it takes the same small notes. */
function face(out, story) {
  const home = story.at(-1); for (const r of home.runs) for (const q of story[0].runs) {
    const i = Math.max(r.i, q.i), end = Math.min(r.i + r.len, q.i + q.len); if (q.id !== r.id || end - i < 2) continue; const from = q.t + i - q.i, to = r.t + i - r.i;
    for (const v of ['S', 'A', 'B']) for (let len = end - i; len >= 2; len--) {
      const own = out[v].filter((n) => n.t >= from - 1e-6 && n.t < from + len - 1e-6), a = sounding(out[v], from), b = sounding(out[v], to); if (!own.length || (a && b && mod(midi(a) - midi(b), 12)) || Boolean(a) !== Boolean(b)) continue;
      const o = a ? (midi(b) - midi(a)) / 12 : 0, was = out[v]; put(out, v, own.map((n) => ({ ...n, t: n.t - from + to, p: n.p && { ...n.p, octave: n.p.octave + o } })), to, to + len); if (out[v] !== was) break;
    }
  }
}
/** Two small notes that meet as a second, seventh or tritone without need. */
const clash = (out, v, notes) => notes.some((n) => ['S', 'A', 'B'].some((w) => { const o = w !== v && out[w].find((x) => x.p && Math.abs(x.t - n.t) < 1e-6 && x.t % 1); return o && [1, 2, 6, 10, 11].includes(mod(midi(n.p) - midi(o.p), 12)); }));
const stiff = (line, a = 0, b = Infinity) => line.some((n, k) => k && n.t >= a && n.t <= b && n.p && line[k - 1].p && hard(n.p, line[k - 1].p));
/** Takes a stretch of another version of the same voice, if the seams hold. */
function put(out, v, from, a, b) {
  const was = out[v], own = from.filter((n) => n.t >= a - 1e-6 && n.t < b - 1e-6), first = was.filter((n) => n.t < a - 1e-6), rest = was.filter((n) => n.t >= b - 1e-6);
  if (!own.length || Math.abs(own[0].t - a) > 1e-6 || Math.abs(own.at(-1).t + own.at(-1).len - b) > 1e-6 || (first.length && Math.abs(first.at(-1).t + first.at(-1).len - a) > 1e-6) || (rest.length && Math.abs(rest[0].t - b) > 1e-6)) return;
  const line = [...first, ...own.map((n) => ({ ...n })), ...rest]; out[v] = line; if (!clean(out, a, b + 0.01) || stiff(line, a - 1, b + 1)) out[v] = was;
}
/** The framework of a voice is not clean everywhere: it is taken stretch by stretch. */
function restore(out, v, line, runs) { for (const r of runs) put(out, v, line, r.t, r.t + r.len); }
