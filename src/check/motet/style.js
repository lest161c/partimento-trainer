// What a listener would notice, found from the notes alone: copies, silence, chords instead of voices, no imitation. SPEC-MOTET rules 1, 3, 4, 6, 7, 8, 14, 16.
import { num, phrasesOf } from './lines.js';

/** Bars that sound exactly like an earlier one in all voices. Bars in which nothing is struck do not count. */
export function copies(view) {
  const seen = new Map(), out = [];
  for (let b = 0; b * view.bar < view.length; b++) {
    const from = b * view.bar, to = from + view.bar, all = view.voices.map((v) => view.lines[v].filter((n) => n.end > from && n.start < to).map((n) => `${Math.max(n.start - from, -0.1)}:${n.midi}:${Math.min(n.end - from, view.bar + 0.1)}`).join(' '));
    if (view.attacks.filter((t) => t >= from && t < to).length < 2) continue;
    const id = all.join('|'); if (seen.has(id)) out.push([b, seen.get(id)]); else seen.set(id, b);
  }
  return out;
}
/** Phrases whose first four notes answer the beginning of an earlier phrase in another voice (one step may be altered; the first note may be shortened). */
export function answers(view) {
  const P = phrasesOf(view).filter((p) => p.notes.length >= 4), out = [];
  for (const p of P) {
    const a = p.notes, like = P.find((q) => {
      if (q.v === p.v || q.start >= p.start || p.start - q.start > 40) return false;
      const b = q.notes; let off = 0;
      for (let i = 1; i < 4; i++) { const d = Math.abs(a[i].dia - a[i - 1].dia - b[i].dia + b[i - 1].dia); off += d; if (i < 3 && a[i].dur !== b[i].dur) return false; }
      return off <= 1;
    });
    if (like) out.push({ phrase: p, model: like });
  }
  return out;
}
/** Two voices that meet on one note by step from both sides, or a leading note over a bass from the fifth. */
export function closes(view) {
  const out = [];
  for (const a of view.voices) for (const n of view.lines[a]) {
    const p = n.prev; if (!p || n.dia - p.dia !== 1 || n.start % 2 || n.dur < 1 || p.dur > 2) continue;
    let s = p.prev, k = 0; while (s && k++ < 4 && s.midi !== n.midi) s = s.prev;
    if (!s || s.midi !== n.midi || n.start - s.end > 1.5) continue;
    for (const b of view.voices) {
      const m = b !== a && view.at(b, n.start), q = m?.prev; if (!q || m.start !== n.start || (m.midi - n.midi) % 12) continue;
      if ((q.dia - m.dia === 1 && (n.midi - p.midi === 1 || q.midi - m.midi === 1)) || ([4, -3].includes(q.dia - m.dia) && n.midi - p.midi === 1)) { out.push({ t: n.start, pc: ((n.midi % 12) + 12) % 12 }); break; }
    }
  }
  return out;
}
/** Moments at which everyone who sings falls silent. */
export function stops(view) {
  const ends = new Set(view.voices.flatMap((v) => view.lines[v].filter((n) => !n.next && n.end < view.length).map((n) => n.end)));
  return [...ends].sort((a, b) => a - b).filter((t) => view.sounding(t - 0.25).every((n) => n.end === t && !n.next));
}
/** Share of the time in which all sounding voices (three or more) have struck together. */
export function together(view, skip = () => false) {
  let all = 0, one = 0;
  view.attacks.forEach((t, i) => { if (skip(t)) return; const s = view.sounding(t), d = (view.attacks[i + 1] ?? view.length) - t; all += d; if (s.length > 2 && s.every((n) => n.start === t)) one += d; });
  return all ? one / all : 0;
}
/** Runs of different sixth chords, beat by beat. */
export function sixths(view) {
  const runs = []; let n = 0, last = null, triads = 0, six = 0;
  for (let t = 0; t < view.length; t++) {
    const s = view.sounding(t), low = view.lowest(t), K = new Set(s.map((x) => (x.dia - (low?.dia ?? 0)) % 7)), id = s.map((x) => x.dia).join();
    if (id === last) continue; last = id;
    const is = s.length > 2 && K.has(5) && [...K].every((k) => [0, 2, 5].includes(k)), root = s.length > 2 && K.has(2) && [...K].every((k) => [0, 2, 4].includes(k));
    if (is) { six++; n++; } else { if (n) runs.push({ n, t }); n = 0; if (root) triads++; }
  }
  if (n) runs.push({ n, t: view.length });
  return { runs, triads, six };
}

export function style(cx, say) {
  const { view, ex } = cx, strict = view.manner === 'palestrina', speech = view.manner === 'schuetz', V = view.voices;
  const P = ex?.motet.points ?? [], B = P.filter((p) => p.kind === 'block'), inBlock = (t) => B.some((p) => num(p.start) <= t && num(p.end) > t), entry = (v, t) => P.some((p) => p.entries.some((e) => e.voice === v && num(e.start) === t));
  for (const [b, old] of copies(view)) say('copied_bar', 'error', `This bar repeats bar ${old + 1} in all voices`, b * view.bar);

  const phrases = phrasesOf(view), A = answers(view), answered = new Set(A.map((x) => x.phrase)), open = V.filter((v) => view.lines[v][0]?.start === 0);
  if (!A.length) say('no_imitation', 'error', 'No voice imitates another', 0);
  if (open.length > 2 && !inBlock(0)) say('voices_together', 'error', open.length === V.length ? 'All voices begin together' : 'Three voices begin together', 0);
  const starts = new Map(); for (const p of phrases) if (p.start > 0) starts.set(p.start, [...(starts.get(p.start) ?? []), p]);
  for (const [t, l] of starts) {
    if (l.length < 2 || inBlock(t) || (speech && l.length < V.length)) continue;
    const every = l.length === V.length || (l.length > 2 && view.sounding(t).length === l.length);
    if (every || l.length > 2) say('voices_together', every ? 'error' : 'warning', every ? 'All voices enter together after a rest' : 'Three voices enter at the same moment', t, l.map((p) => p.v).filter(() => !every), l.map((p) => p.notes[0]));
  }

  // silence and return
  let lost = 0, back = 0, first = null;
  for (const v of V) {
    const own = phrases.filter((p) => p.v === v), last = own.at(-1);
    if (last && view.length - last.end >= 1) say('silent_voice', 'error', 'The voice falls silent and does not come back', last.end, [v], [last.notes.at(-1)]);
    own.forEach((p, i) => {
      const next = own[i + 1], end = p.notes.at(-1);
      if (next && end.dur < (strict ? 1 : 0.5)) say('silent_voice', 'error', 'The voice breaks off on a short note', end.start, [v], [end]);
      if (next && strict && p.notes.length < 3 && !inBlock(p.start)) say('silent_voice', 'warning', 'The voice sings only one or two notes between rests', p.start, [v], p.notes);
      if (!i || inBlock(p.start)) return;
      back++;
      if (entry(v, p.start) || answered.has(p)) return;
      lost++; first ??= p;
      if (p.rest > 6) say('silent_voice', 'warning', 'The voice was silent for a long time and returns without a motif', p.start, [v], [p.notes[0]]);
    });
  }
  if (back > 2 && lost > back * 0.75 && ex) say('silent_voice', 'error', 'The voices mostly return from their rests without a motif', first.start);
  let planned = 0;
  for (const t of stops(view)) {
    const ok = B.some((p) => num(p.start) >= t - 0.01 && num(p.start) - t <= 4) || (speech && inBlock(t));
    if (ok && (speech || planned++ < 1)) continue;
    say('full_stop', speech && !inBlock(t) ? 'warning' : 'error', ok ? 'The piece comes to a full stop more than once' : 'All voices stop, and no passage in chords follows', t);
  }

  // texture
  const chords = together(view, inBlock), full = view.attacks.reduce((s, t, i) => s + (view.sounding(t).length === V.length ? (view.attacks[i + 1] ?? view.length) - t : 0), 0) / view.length;
  if (chords > (strict ? 0.5 : 0.6)) say('texture', 'warning', 'The voices move together most of the time', 0);
  if (V.length > 3 && full > 0.8) say('texture', 'warning', 'The voices hardly ever rest', 0);
  if (full < 0.15) say('texture', 'warning', 'The full number of voices is hardly ever heard', 0);
  const alive = Array.from({ length: Math.floor(view.length) }, (_, t) => t).filter((t) => view.attacks.includes(t)).length / view.length;
  if (alive < 0.65) say('texture', 'warning', 'On many beats no voice moves', 0);
  const S = sixths(view);
  for (const r of S.runs) if (r.n > (strict ? 4 : 5)) say('sixth_chords', 'warning', 'Long chain of sixth chords', Math.max(0, r.t - r.n));
  if (S.six > 5 && S.six > (S.six + S.triads) * 0.45) say('sixth_chords', 'warning', 'Too many sixth chords against triads', 0);
  const M = V.flatMap((v) => view.lines[v].filter((n) => n.prev).map((n) => Math.abs(n.dia - n.prev.dia))), part = (f) => M.filter(f).length / (M.length || 1), rep = part((d) => d === 0), steps = part((d) => d === 1);
  if (rep > { palestrina: 0.25, monteverdi: 0.35, schuetz: 0.55, praetorius: 0.4 }[view.manner]) say('line', 'warning', 'Too many repeated notes', 0);
  if (speech && rep < 0.1) say('line', 'warning', 'Hardly any repeated notes, which carry the speech in this manner', 0);
  if (strict && steps < 0.5) say('line', 'warning', 'The lines leap more than they step', 0);

  // cadences on one note only
  const own = closes(view), pcs = new Set(own.map((c) => c.pc)); if (ex) for (const c of ex.motet.cadences) if (c.kind !== 'evaded') pcs.add(`d${c.degree}`);
  const claimed = [...pcs].filter((x) => typeof x === 'string').length, count = Math.max(own.length, ex?.motet.cadences.length ?? 0);
  if (count >= 2 && pcs.size - claimed <= 1 && claimed <= 1) say('one_degree', 'warning', 'All cadences are on the same note', 0);

  // the last chord
  const end = view.sounding(view.length - 0.25), low = view.lowest(view.length - 0.25);
  if (ex && low) {
    const final = ex.key.tonic, third = end.find((n) => (n.dia - low.dia) % 7 === 2);
    if (low.pitch.step !== final.step || low.alter !== final.alter) say('last_chord', 'error', 'The last chord does not stand on the final', low.start, [low.v], [low]);
    else if (third && (third.midi - low.midi) % 12 === 3) say('last_chord', 'error', 'Minor third in the last chord', third.start, [third.v], [third]);
    else if (end.some((n) => ![0, 2, 4].includes((n.dia - low.dia) % 7))) say('last_chord', 'error', 'The last chord is not a triad or an open fifth', low.start, [], end);
  }
}
export const STYLE = [[['copied_bar', 'no_imitation', 'voices_together', 'silent_voice', 'full_stop', 'texture', 'sixth_chords', 'line', 'one_degree', 'last_chord'], style]];
