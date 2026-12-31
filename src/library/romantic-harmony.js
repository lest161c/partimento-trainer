// Chords, bass and inner voices under a melody of the 19th century. SPEC-LIBRARY.md, "Romantic melodies".
// Hymns change the chord on every beat and every struck note belongs to it (harmonise.js). Here a chord lasts as long as it likes, and the melody
// leans on appoggiaturas, passing and neighbour notes. Two dynamic programmes: chords with their bass, then alto and tenor. All prices are our own decisions [D].
import { degreePc, dia, midi, pcDegree, samePc } from '../shared/pitch.js';

const FAR = 9, BREAK = 60;
// name, tones from the root, bass notes with a price, rank (0 triads, 1 sevenths, 2 applied dominants, 3 borrowed and altered), group, more
// Groups: T rest, S away from it, D dominant, K six-four before the dominant, X dominant of another step (`of`: its root), A altered chord that needs the dominant
const row = (name, tones, basses, rank, group, more = {}) => ({ name, tones: tones.split(' '), basses, rank, group, ...more });
const CHORDS = {
  major: [
    row('I', '1 3 5', { 1: 0, 3: 0.4 }, 0, 'T'), row('vi', '6 1 3', { 6: 0.4 }, 0, 'T'), row('iii', '3 5 7', { 3: 1.8 }, 0, 'T'),
    row('IV', '4 6 1', { 4: 0.2, 6: 0.8 }, 0, 'S'), row('ii', '2 4 6', { 2: 0.4, 4: 0.3 }, 0, 'S'), row('ii7', '2 4 6 1', { 2: 0.6, 4: 0.5 }, 1, 'S', { seventh: '1' }),
    row('V', '5 7 2', { 5: 0.1, 7: 0.4 }, 0, 'D'), row('vii°', '7 2 4', { 2: 0.9 }, 0, 'D'), row('V7', '5 7 2 4', { 5: 0, 7: 0.3, 2: 0.6, 4: 0.6 }, 1, 'D', { seventh: '4' }),
    row('K', '1 3 5', { 5: 0.2 }, 0, 'K'),
    row('V/V', '2 #4 6 1', { 2: 0.4, '#4': 0.3, 6: 1 }, 2, 'X', { of: '5', seventh: '1' }), row('V/vi', '3 #5 7 2', { 3: 0.6, '#5': 0.4 }, 2, 'X', { of: '6', seventh: '2' }),
    row('V/IV', '1 3 5 b7', { 1: 0.5, 3: 0.5, b7: 0.8 }, 2, 'X', { of: '4', seventh: 'b7' }), row('V/ii', '6 #1 3 5', { 6: 0.5, '#1': 0.4 }, 2, 'X', { of: '2', seventh: '5' }),
    row('vii°7/V', '#4 6 1 b3', { '#4': 0.2 }, 3, 'X', { of: '5', seventh: 'b3' }), row('vii°7/vi', '#5 7 2 4', { '#5': 0.3 }, 3, 'X', { of: '6', seventh: '4' }),
    row('vii°7/ii', '#1 3 5 b7', { '#1': 0.3 }, 3, 'X', { of: '2', seventh: 'b7' }), row('vii°7', '7 2 4 b6', { 7: 0.4, 2: 0.8 }, 3, 'D', { seventh: 'b6' }),
    row('iv', '4 b6 1', { 4: 0.2, b6: 0.6 }, 3, 'S'), row('iiø7', '2 4 b6 1', { 4: 0.2, 2: 0.6 }, 3, 'S', { seventh: '1' }),
    row('bII', 'b2 4 b6', { 4: 0.5 }, 3, 'A'), row('Ger', 'b6 1 b3 #4', { b6: 0.3 }, 3, 'A', { seventh: 'b6' }),
  ],
  minor: [
    row('i', '1 3 5', { 1: 0, 3: 0.4 }, 0, 'T'), row('VI', '6 1 3', { 6: 0.3 }, 0, 'T'), row('III', '3 5 7', { 3: 0.6 }, 0, 'T'), row('VII', '7 2 4', { 7: 1.2 }, 0, 'X', { of: '3' }),
    row('iv', '4 6 1', { 4: 0.1, 6: 0.6 }, 0, 'S'), row('ii°', '2 4 6', { 4: 0.6 }, 0, 'S'), row('ii7', '2 4 6 1', { 4: 0.4, 2: 0.8 }, 1, 'S', { seventh: '1' }),
    row('V', '5 #7 2', { 5: 0.1, '#7': 0.4 }, 0, 'D'), row('vii°', '#7 2 4', { 2: 0.9 }, 0, 'D'), row('V7', '5 #7 2 4', { 5: 0, '#7': 0.3, 2: 0.6, 4: 0.6 }, 1, 'D', { seventh: '4' }),
    row('K', '1 3 5', { 5: 0.2 }, 0, 'K'),
    row('V/V', '2 #4 #6 1', { 2: 0.6, '#4': 0.4 }, 2, 'X', { of: '5', seventh: '1' }), row('V/iv', '1 #3 5 7', { 1: 0.5, '#3': 0.4 }, 2, 'X', { of: '4', seventh: '7' }),
    row('V/III', '7 2 4 6', { 7: 0.5, 2: 0.5 }, 2, 'X', { of: '3', seventh: '6' }), row('V/VI', '3 5 7 b2', { 3: 0.6, 5: 0.6 }, 2, 'X', { of: '6', seventh: 'b2' }),
    row('vii°7', '#7 2 4 6', { '#7': 0.3, 2: 0.7 }, 3, 'D', { seventh: '6' }), row('vii°7/V', '#4 #6 1 3', { '#4': 0.2 }, 3, 'X', { of: '5', seventh: '3' }),
    row('vii°7/iv', '#3 5 7 b2', { '#3': 0.3 }, 3, 'X', { of: '4', seventh: 'b2' }), row('bII', 'b2 4 6', { 4: 0.3 }, 3, 'A'), row('Ger', '6 1 3 #4', { 6: 0.2 }, 3, 'A', { seventh: '6' }),
  ],
};
const SPECIAL = { Ger: 'German sixth', bII: 'Neapolitan sixth' };
export const specialName = (name) => SPECIAL[name] ?? null;
const semis = (a, b) => (((midi(a) - midi(b)) % 12) + 12) % 12, perfect = (s, b) => { const x = semis(s, b); return x === 0 ? 8 : x === 7 ? 5 : 0; };
/** The leading note of the key or of another step: it rises, and it is never doubled. */
const leading = (ch) => (ch.group === 'D' ? ch.tones.find((t) => t === '7' || t === '#7') : ch.group === 'X' && ch.name !== 'VII' ? (ch.name.startsWith('vii') ? ch.tones[0] : ch.tones[1]) : ch.name === 'Ger' ? '#4' : null);

/** Melody notes with the way they come and go; repeated notes count as one. */
function sungNotes(line) {
  const out = [];
  for (const [i, n] of line.entries()) if (n.pitch) { if (i && line[i - 1].tie) { out.at(-1).end += n.dur; continue; } out.push({ start: n.start, end: n.start + n.dur, pitch: n.pitch, rest: i > 0 && !line[i - 1].pitch }); }
  out.forEach((n, i) => { const other = (d) => { let j = i + d; while (out[j] && midi(out[j].pitch) === midi(n.pitch)) j += d; return out[j]?.pitch ?? null; }; n.prev = other(-1); n.next = other(1); });
  return out;
}
/** Places where the chord may change. The upbeat stays bare; the last note always gets its own chord. */
export function grid(line, { bar, beat, up = 0, ends }, pace) { // open: a new phrase begins, its chord is struck again
  const notes = sungNotes(line), first = up ? bar : 0, last = notes.at(-1), at = [];
  for (let t = first; t < last.start; t += pace) at.push(t);
  at.push(last.start);
  return at.map((start, i) => {
    const end = at[i + 1] ?? last.end, inside = notes.filter((n) => n.start < end && n.end > start), before = notes.findLast((n) => n.start < start);
    return { start, end, open: ends.some((e) => e + up * 8 === start), notes: inside, from: before && before.pitch, top: inside[0]?.pitch ?? before.pitch, strong: start % bar === 0 ? 2 : start % (bar / 2) === 0 && bar / beat !== 3 ? 1 : 0, close: ends.some((e) => { const n = notes.findLast((x) => x.start < e); return n.start >= start && n.start < end; }) };
  });
}
/** What it costs to sing these notes over this chord. An appoggiatura is welcome if it resolves by step. */
function foreign(slot, pcs, key) {
  let v = 0, own = 0;
  for (const n of slot.notes) {
    const long = (Math.min(n.end, slot.end) - Math.max(n.start, slot.start)) / 8;
    if (pcs.some((p) => samePc(p, n.pitch))) { own += long; continue; }
    const near = (p) => p && Math.abs(dia(p) - dia(n.pitch)) <= 1, into = near(n.prev);
    const far = n.next && Math.abs(midi(n.next) - midi(n.pitch)), out = near(n.next) ? far <= 2 : [10, 11, 13, 14].includes(far); // a ninth may resolve an octave lower
    const leaning = n.start <= slot.start;
    // a chromatic note may rub against the note it resolves to, but not against another note of the chord
    if (leaning && /[#b]/.test(pcDegree(key, n.pitch) ?? '#') && pcs.some((p) => [1, 11].includes(semis({ ...p, octave: 4 }, n.pitch)) && !(n.next && samePc(p, n.next)))) v += 6;
    if (long >= 0.5 && !/[#b]/.test(pcDegree(key, n.pitch) ?? '#') && pcs.some((p) => p.step === n.pitch.step && /^b/.test(pcDegree(key, p) ?? ''))) v += 5; // a lowered note in the chord under the plain one in the tune
    v += out ? (leaning ? 0.6 : into ? 0.1 : 0.4) + 0.8 * long + (long >= 1.5 ? 1.5 : 0) : into ? 1.5 + 2 * long : 4 + 2 * long;
  }
  return v + (own || !slot.notes.length ? 0 : 1.2);
}
/** The way from one chord to the next. */
function way(a, b, open) {
  if (a.group === 'K') return /^V7?$/.test(b.name) ? -0.5 : Infinity;
  if (open && b.group !== 'A') return b.group === 'K' ? FAR : { T: 0, D: 0.6, S: 0.6, X: 1 }[b.group];
  const root = b.tones[0], toDominant = b.name === 'K' ? 0.3 : /^V7?$/.test(b.name) ? 0 : FAR;
  if (a.group === 'A') return a.name === 'bII' && b.name === 'vii°7/V' ? 0.2 : toDominant;
  if (a.group === 'X') return b.of === a.of ? 0.6 : root === a.of ? (b.group === 'X' ? 0.3 : 0) : a.of === '5' && b.name === 'K' ? 0.3 : FAR;
  if (a.group === 'D') return b.group === 'D' ? (a.rank > b.rank ? 1.5 : 0.2) : b.name === 'I' || b.name === 'i' ? 0 : b.group === 'T' ? 0.9 : b.group === 'X' && samePcName(a, b) ? 1 : FAR;
  if (a.group === 'S') return b.group === 'D' || b.group === 'K' ? 0 : b.group === 'S' ? (b.rank < a.rank ? 1.5 : 0.4) : b.group === 'T' ? (/^(IV|iv)$/.test(a.name) && /^i$/i.test(b.name) ? 0.9 : 3) : b.of === '5' || b.group === 'A' ? 0.4 : 1.5;
  return { T: /^i$/i.test(b.name) ? 1.4 : 0.3, S: 0, D: 0.2, K: 0.6, X: 0.5, A: 0.5 }[b.group];
}
const samePcName = (a, b) => b.of === '6' || a.tones[0] === b.tones[0]; // V may turn to the dominant of vi

/** Every chord with every bass note that may stand in each slot. */
export function choices(slots, key, rank) {
  const table = CHORDS[key.mode], tonic = key.mode === 'major' ? 'I' : 'i', n = slots.length;
  const height = Math.max(...slots.flatMap((s) => s.notes.map((x) => midi(x.pitch)))), summit = slots.findLastIndex((s) => s.notes.some((x) => midi(x.pitch) === height));
  return slots.map((s, i) => table.flatMap((ch) => {
    const pcs = ch.tones.map((t) => degreePc(key, t)), sung = (t) => s.notes.some((x) => pcDegree(key, x.pitch) === t), last = i === n - 1;
    const beyond = ch.rank > rank && !(rank < 3 && ch.rank === 3) ? ch.tones.slice(1).some((t) => sung(t) && (t === ch.seventh || /[#b]/.test(t) && t !== '#7')) : ch.rank > rank ? null : false;
    if (beyond === null || (ch.rank > rank && !beyond)) return []; // a richer chord than the grade has must be asked for by the melody
    if (last && ch.name !== tonic || i === 0 && !(ch.name === tonic || /^V7?$/.test(ch.name) || ch.group === 'X') || ch.group === 'K' && (!s.strong && slots[i].start % 8 || s.close)) return [];
    let own = foreign(s, pcs, key) + (beyond ? 1.5 : 0);
    if (i === summit && rank >= 2 && ch.group === 'X' && ch.rank === 2 && ch.tones.some((t) => sung(t))) own -= 1.5; // the highest note deserves a dominant of its own
    if (i === 0 && ch.name !== tonic) own += 1.2;
    if (s.close) own += /^(i|V|V7)$/i.test(ch.name) ? 0 : ch.group === 'T' ? 1 : ch.group === 'X' ? 4 : 2.5;
    return Object.entries(ch.basses).flatMap(([bass, price]) => {
      if ((last || i === 0) && bass !== ch.tones[0]) return [];
      const pc = degreePc(key, bass), clash = s.notes.some((x) => samePc(x.pitch, pc)) && (bass === leading(ch) || bass === ch.seventh);
      if (clash) return [];
      return [2, 3, 4].map((octave) => ({ ...pc, octave })).filter((p) => midi(p) >= 40 && midi(p) <= 58 && s.notes.every((x) => midi(x.pitch) - midi(p) >= 9))
        .map((pitch) => ({ ch, bass, pitch, m: midi(pitch), d: dia(pitch), cost: own + price + (s.close && bass !== ch.tones[0] ? 1.5 : 0) + Math.abs(midi(pitch) - 48) * 0.03 }));
    });
  }));
}
/** lure: how strongly the chords of the grade itself are wanted. tired: a price for chords that have been heard too often.
 *  @returns {{name:string, bass:string, pitch:object, tones:string[], from:number, to:number, chord:object}[]|null} chords from slot `from` to slot `to` */
export function plan(slots, key, { rank = 1, ban = new Map(), lure = 1, tired = {}, states = choices(slots, key, rank) } = {}) {
  const n = slots.length;
  const step = (a, b, i) => {
    const s0 = slots[i - 1], s1 = slots[i], same = a.ch === b.ch, last = s1.from;
    if (same && a.m === b.m) return a.ch.group === 'K' ? 3.5 : s1.strong === 2 ? 0.9 : 0.1; // a six-four does not stay
    let v = (same ? 0.6 : way(a.ch, b.ch, s0.close)) + [0.8, 0.3, 0][s1.strong] + (ban.get(i)?.get(`${a.ch.name}${a.bass}>${b.ch.name}${b.bass}`) ?? 0);
    if (!same && b.ch.rank === rank && rank) v -= [0, 0.5, 1.6, 1.1][rank] * lure;
    if (!same) v += tired[b.ch.name] ?? 0;
    if (a.ch.group === 'K' && b.m !== a.m && b.m !== a.m - 12) return Infinity;
    if (s1.notes[0]?.start < s1.start && !b.ch.tones.some((t) => samePc(degreePc(key, t), s1.top))) v += 8; // a held note stays inside the new chord
    if (s1.notes[0]?.start < s1.start && a.ch.group === 'D' && b.ch.group === 'S') v += 12; // no step back from the dominant under one held note
    const dd = b.d - a.d, size = Math.abs(dd), by = b.m - a.m;
    if (!same) {
      if (a.bass === leading(a.ch) && !(by === 1 || by === 0 || by === -1 && b.ch.seventh === b.bass)) return Infinity;
      if (a.bass === a.ch.seventh && !(by === -1 || by === -2 || by === 0)) return Infinity;
      if (a.ch.name === 'Ger' && by !== -1) return Infinity;
    } else if (a.bass === a.ch.seventh) return Infinity;
    if (size > 7 || size === 6 || size === 1 && Math.abs(by) === 3 || size === 2 && Math.abs(by) === 2 || size === 4 && Math.abs(by) === 8) return Infinity;
    v += [0.3, 0.1, 0.6, 0.4, 0.5, 2.5, 0, 1][size];
    const sang = s0.notes.at(-1);
    if (a.ch.seventh && !same && last && samePc(degreePc(key, a.ch.seventh), last) && ![0, -1].includes(dia(s1.top) - dia(last))) v += sang && sang.end - Math.max(sang.start, s0.start) >= 8 ? 5 : 2;
    if (last && by) for (const from of new Set([last, s0.top])) {
      const p = perfect(from, a.pitch), q = perfect(s1.top, b.pitch);
      if (q && midi(s1.top) !== midi(from) && (p === q || q === 5 && semis(from, a.pitch) === 6 && (midi(s1.top) > midi(from)) === (by > 0))) return Infinity;
    }
    if (last && by) { const ds = midi(s1.top) - midi(last); if (ds) v += Math.sign(ds) === Math.sign(by) ? (perfect(s1.top, b.pitch) && Math.abs(ds) > 2 ? 2.5 : 0.3) : -0.2; }
    if (i === n - 1) v += /^V7?$/.test(a.ch.name) && a.bass === '5' ? 0 : a.ch.group === 'D' ? 4 : 7;
    return v;
  };
  let layer = states[0].map((x) => ({ x, total: x.cost, prev: null }));
  for (let i = 1; i < n; i++) {
    layer = states[i].map((x) => { let best = null; for (const l of layer) { const t = l.total + step(l.x, x, i); if (t < Infinity && (!best || t < best.t)) best = { t, l }; } return best && { x, total: best.t + x.cost, prev: best.l }; }).filter(Boolean);
    if (!layer.length) return null;
  }
  const out = []; let path = [];
  for (let l = layer.sort((a, b) => a.total - b.total)[0]; l; l = l.prev) path.unshift(l.x);
  path.forEach((x, i) => { const p = out.at(-1); if (p && p.chord === x.ch && midi(p.pitch) === x.m && !slots[i].open) p.to = i; else out.push({ name: x.ch.name, bass: x.bass, pitch: x.pitch, tones: x.ch.tones, chord: x.ch, from: i, to: i }); });
  return out;
}

/** Alto and tenor between a given melody and a given bass.
 *  chords: {start, dur, pitch, pcs: pitch classes that must sound, spare: one that may be missing, once: those never doubled, up: rises, down: falls}
 *  @returns {{voices: [object, object][], broken: number[]}} broken: chords whose approach breaks a rule */
export function voice(chords, line) {
  const notes = sungNotes(line), all = [];
  for (let m = 48; m <= 76; m++) all.push(m);
  const near = (pc) => [2, 3, 4, 5].map((octave) => ({ ...pc, octave }));
  const seen = chords.map((c) => {
    const inside = notes.filter((n) => n.start < c.start + c.dur && n.end > c.start), low = Math.min(...inside.map((n) => midi(n.pitch)), 88), before = notes.findLast((n) => n.start < c.start);
    const own = inside.filter((n) => c.pcs.some((p) => samePc(p, n.pitch))), heard = own.filter((n) => !c.spare || n === own[0] || n.end - n.start >= 8); // a short note does not stand for a chord note, unless the score leaves it at that
    return { low, first: inside[0]?.pitch, last: before?.pitch, held: Boolean(inside[0] && inside[0].start < c.start), heard: heard.map((n) => n.pitch), sung: inside.map((n) => n.pitch) };
  });
  const states = chords.map((c, i) => {
    const s = seen[i], b = midi(c.pitch), pitches = c.pcs.flatMap(near).map((p) => ({ p, m: midi(p) })), out = [];
    for (const A of pitches) if (A.m >= 55 && A.m <= Math.min(76, s.low)) for (const T of pitches) if (T.m >= 48 && T.m <= Math.min(72, A.m) && T.m > b) {
      const sound = [A.p, T.p, c.pitch, ...s.heard], miss = c.pcs.filter((p) => !sound.some((x) => samePc(x, p)));
      let cost = miss.reduce((v, p) => v + (c.spare && samePc(p, c.spare) ? 0.6 : c.spare ? 14 : 100), 0);
      for (const p of c.once ?? []) { const inner = [A.p, T.p, c.pitch].filter((x) => samePc(x, p)).length; if (inner > 1 || inner && s.heard.some((x) => samePc(x, p))) cost += 12; else if (inner && s.sung.some((x) => samePc(x, p))) cost += 1.5; }
      if (A.m === T.m) cost += 1.5;
      const gap = midi(s.first ?? A.p) - A.m;
      cost += Math.max(0, gap - 12) * 0.25 + Math.max(0, A.m - T.m - 12) * 3 + Math.max(0, T.m - b - 19) * 0.2 + (T.m - b < 5 && b < 48 ? 1 : 0) + Math.abs(A.m - 64) * 0.04 + Math.abs(T.m - 57) * 0.04;
      out.push({ A, T, cost });
    }
    const least = Math.min(...out.map((x) => x.cost));
    return out.filter((x) => x.cost < least + 10);
  });
  const has = (list, p) => (list ?? []).some((x) => samePc(x, p));
  const step = (a, b, i) => {
    const s = seen[i], c0 = chords[i - 1], c1 = chords[i];
    const pairs = [[a.A.p, b.A.p], [a.T.p, b.T.p], [c0.pitch, c1.pitch]], lines = [...pairs, ...(s.held || !s.last || !s.first ? [] : [[s.last, s.first]]), ...(seen[i - 1].first && s.first ? [[seen[i - 1].first, s.first]] : [])];
    let v = 0;
    for (let x = 0; x < 2; x++) for (let y = x + 1; y < lines.length; y++) { const [[p, q], [r, t]] = y > 2 ? [lines[y], lines[x]] : [lines[x], lines[y]], k = perfect(q, t); if (k && midi(p) !== midi(q) && midi(r) !== midi(t) && (perfect(p, r) === k || y === 2 && k === 5 && semis(p, r) === 6 && (midi(q) > midi(p)) === (midi(t) > midi(r)))) v += BREAK; } // over the bass a diminished fifth may not grow into a perfect one
    if (b.T.m > a.A.m || b.A.m < a.T.m) v += 1.5;
    for (const [p, q] of pairs.slice(0, 2)) {
      const by = midi(q) - midi(p), size = Math.abs(by), dd = Math.abs(dia(q) - dia(p));
      v += size * 0.12 + (size > 7 ? 2 + (size - 7) * 0.5 : 0) + (dd === 1 && size === 3 ? 4 : 0) + (size === 6 ? 0.8 : 0);
      if (has(c0.up, p) && by && by !== 1) v += by === -1 || by === -4 || by === -3 ? 0.8 : 4;
      if (has(c0.down, p) && by && by !== -1 && by !== -2) v += 5;
    }
    return v;
  };
  let layer = states[0].map((x) => ({ x, total: x.cost, prev: null }));
  for (let i = 1; i < chords.length; i++) layer = states[i].map((x) => { let best = null; for (const l of layer) { const j = step(l.x, x, i), t = l.total + j; if (!best || t < best.t) best = { t, l, j }; } return best && { x, total: best.t + x.cost, prev: best.l, broken: best.j >= BREAK || x.cost >= 12 }; }).filter(Boolean);
  if (!layer.length) return null;
  const voices = [], broken = [];
  for (let l = layer.sort((a, b) => a.total - b.total)[0], i = chords.length - 1; l; l = l.prev, i--) { voices.unshift([l.x.A.p, l.x.T.p]); if (l.broken || !l.prev && l.x.cost >= 12) broken.unshift(i); }
  return { voices, broken };
}
/** What the inner voices must know about a chord of the table. */
export function demands(ch, key) {
  const pc = (t) => degreePc(key, t), lead = leading(ch);
  return { pcs: ch.tones.map(pc), spare: pc(ch.tones[2]), once: [lead, ch.seventh, ...ch.tones.filter((t) => /[#b]/.test(t) && ch.rank === 3)].filter(Boolean).map(pc), up: lead ? [pc(lead)] : [], down: ch.seventh ? [pc(ch.seventh)] : [] };
}
