// How a composer might play a bass that moves by step: textures over the voices of an exercise. SPEC-PRACTICE.md, section 6. [D]
// A texture gets the chords with their three upper voices and writes new notes for S, A, T and B. The bass voice B always keeps
// the notes of the scale, so that "bass only" stays a partimento; a busy left hand is the voice T on the lower staff.
// All times are whole or half sixteenths.
import { cmp, frac } from '../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, samePitch } from '../shared/pitch.js';
import { scaleNote } from '../realise/diminish.js';
import { writeVoice } from '../realise/rhythm.js';

const time = (n) => frac(Math.round(n * 2), 8);
const shift = (p, octaves) => ({ ...p, octave: p.octave + octaves });
const perfect = (a, b) => { const s = (midi(a) - midi(b) + 1200) % 12, d = (dia(a) - dia(b) + 700) % 7; return s === 0 && d === 0 ? 8 : s === 7 && d === 4 ? 5 : 0; };
/** Two voices move and stand in the same perfect interval before and after. */
const parallel = (a, b, c, d) => Boolean(a && b && c && d && !samePitch(a, c) && !samePitch(b, d) && perfect(a, b) && perfect(a, b) === perfect(c, d));
const step = (a, b) => dia(b) - dia(a);

/** The tools of a texture. */
class Page {
  constructor(exercise, laid) {
    this.ex = exercise; this.lines = { S: [], A: [], T: [], B: [] }; this.kept = new Set();
    this.ev = exercise.harmonies.map((h, i) => ({ i, h, t: (h.start[0] * 4) / h.start[1], d: (h.dur[0] * 4) / h.dur[1], v: laid[i], b: null, part: h.block }));
    let n = -1; for (const e of this.ev) { if (!e.h.held) n++; e.n = n; }
    for (const e of this.ev) { e.b = exercise.notes.B.findLast((n) => cmp(n.start, e.h.start) <= 0).pitch; e.last = e === this.ev.at(-1); e.next = this.ev[e.i + 1] ?? null; e.prev = this.ev[e.i - 1] ?? null; }
  }
  /** Writes a note. `x.with`: more pitches struck with it; `x.join`: tied to the same pitch before. */
  put(v, t, d, pitch, x = {}) { if (d > 0) this.lines[v].push({ t, d, pitch, ...x }); }
  /** These voices stay as they are in the plain chords. */
  keep(...voices) { voices.forEach((v) => this.kept.add(v)); }
  /** Bass and chord notes between two limits, from low to high. A leading note in the bass is not doubled. */
  pool(e, from, to) {
    const bass = /^#/.test(e.h.bass) || (e.h.bass === '7' && e.h.key.mode === 'major') ? [] : [e.h.bass], seen = new Map();
    for (const d of [...e.h.tones, ...bass]) for (let o = 1; o < 8; o++) { const p = { ...degreePc(e.h.key, d), octave: o }, m = midi(p); if (m >= from && m <= to) seen.set(m, p); }
    return [...seen.values()].sort((a, b) => midi(a) - midi(b));
  }
  neighbour(e, p, by, rising = by < 0) { return scaleNote(p, by, e.h, rising); }
  /** The note that leans on p from above: the voice's own last note if it comes from there, or the upper neighbour. */
  lean(e, k) { const p = e.v[k], before = e.prev?.v[k]; return before && step(p, before) === 1 ? before : this.neighbour(e, p, 1); }
  /** A tone between bass and chord that makes it full without doubling the melody or a note that has to move. */
  filler(e) {
    const low = midi(e.b), high = midi(e.v[2]), middle = (low + high) / 2, held = (q) => !/^[#b]/.test(pcDegree(e.h.key, q) ?? '#') && pcDegree(e.h.key, q) !== (e.h.key.mode === 'major' ? '7' : '#7') && midi(q) % 12 !== midi(e.v[0]) % 12;
    return this.pool(e, low + 3, high - 1).filter(held).sort((a, b) => Math.abs(midi(a) - middle) - Math.abs(midi(b) - middle))[0] ?? null;
  }
  /** Is this voice a suspension that resolves over the held bass? Then it needs no ornament of its own. */
  waits(e, k) { return Boolean(e.next?.h.held) && !samePitch(e.v[k], e.next.v[k]); }
  /** The half step below. */
  under(p) { const d = dia(p) - 1, natural = { step: 'CDEFGAB'[d % 7], alter: 0, octave: Math.floor(d / 7) }; return { ...natural, alter: midi(p) - 1 - midi(natural) }; }
  /** Would x, last note of voice k in e, move in fifths or octaves with another voice into the next chord? */
  clash(e, k, x) { const n = e.next; return Boolean(n) && [...e.v, e.b].some((o, j) => j !== k && parallel(x, o, n.v[k], j === 3 ? n.b : n.v[j])); }
  /** Four even notes from p towards q. */
  run(e, k, q) {
    const p = e.v[k], table = { 0: ['0 1 0 -1', '0 -1 -2 -1', '0 -1 0 1', '0 1 2 1'], 1: ['0 -2 -1 0', '0 -1 0 1', '0 1 0 -1'], '-1': ['0 2 1 0', '0 1 0 1', '0 -1 0 1'], 2: ['0 -1 0 1', '0 1 0 1'], '-2': ['0 1 0 -1', '0 -1 0 -1'], 3: ['0 0 1 2', '0 1 0 2'], '-3': ['0 0 -1 -2', '0 -1 0 -2'] };
    const list = table[step(p, q)] ?? ['0 1 0 -1', '0 -1 0 1'], first = Math.floor(e.t / 4) % list.length;
    for (const text of [...list.slice(first), ...list.slice(0, first)]) {
      const offsets = text.split(' ').map(Number), up = dia(q) > dia(p), line = offsets.map((o) => this.neighbour(e, p, o, o < 0 || up)), all = [...line, q];
      const odd = all.some((x, i) => i && Math.abs(step(all[i - 1], x)) === 1 && Math.abs(midi(x) - midi(all[i - 1])) > 2);
      const low = k < 2 ? e.v[k + 1] : e.b, high = k ? e.v[k - 1] : null;
      if (!odd && !this.clash(e, k, line[3]) && line.every((x) => midi(x) > midi(low) - (samePitch(x, p) ? 1 : 0) && (!high || midi(x) < midi(high) + (samePitch(x, p) ? 1 : 0)))) return line;
    }
    return null;
  }
  /** The finished exercise. staves: voices on the lower staff besides the bass. */
  finish({ low = [], octaves = false, balance = {} } = {}) {
    const { ex } = this, end = (ex.length[0] * 4) / ex.length[1], notes = {};
    const harmonyAt = (t) => ex.harmonies.findLast((h) => cmp(h.start, t) <= 0).id;
    for (const v of ['S', 'A', 'T', 'B']) {
      if (this.kept.has(v)) { notes[v] = ex.notes[v]; continue; }
      const list = [], rest = (t, d) => ({ start: time(t), dur: time(d), pitch: null, harmony: harmonyAt(time(t)), role: 'rest' }); let at = 0;
      for (const n of this.lines[v].sort((a, b) => a.t - b.t)) {
        if (n.t < at - 1e-6) throw new Error(`${ex.id}: voice ${v} overlaps at ${n.t}`);
        if (n.t > at) list.push(rest(at, n.t - at));
        list.push(n.pitch ? { start: time(n.t), dur: time(n.d), pitch: n.pitch, harmony: harmonyAt(time(n.t)), role: n.role ?? 'chord', join: Boolean(n.join), ...(n.with ? { with: distinct(n.pitch, n.with) } : {}) } : rest(n.t, n.d));
        at = n.t + n.d;
      }
      if (at < end) list.push(rest(at, end - at));
      notes[v] = writeVoice(v, list, ex.metre);
    }
    if (octaves) notes.B = notes.B.map((n) => (n.pitch && midi(n.pitch) >= 40 ? { ...n, with: [shift(n.pitch, -1)] } : n));
    const staff = (v) => (v === 'B' || low.includes(v) ? 2 : 1);
    return { ...ex, plain: ex, notes, voices: ex.voices.filter((v) => v.id === 'B' || notes[v.id].some((n) => n.pitch)).map((v) => ({ ...v, staff: staff(v.id) })), balance };
  }
}
const distinct = (first, more) => [...new Map(more.filter((p) => p && midi(p) !== midi(first)).map((p) => [midi(p), p])).values()];
/** Up through the notes and back, for as long as needed, without striking one twice in a row. */
const wave = (list, i) => { const n = list.length; if (n < 2) return list[0]; const k = i % (2 * n - 2); return list[k < n ? k : 2 * n - 2 - k]; };
/** Splits a length into the parts of a rhythm given for 8 sixteenths. */
const scaled = (d, parts) => { const all = parts.reduce((a, b) => a + b, 0); return parts.map((x) => (x * d) / all); };
const beats = (d, size) => Array.from({ length: Math.round(d / size) }, (_, i) => i * size);

export const TEXTURES = {
  /** Voices that enter one after another and move by step in quarters, suspensions held over. */
  polyphony(p) {
    for (const [k, v] of ['S', 'A', 'T'].entries()) {
      const late = [8, 4, 0][k], line = []; // tenor, alto, soprano
      for (const e of p.ev) { const l = line.at(-1); if (l && samePitch(l.pitch, e.v[k])) { l.d += e.d; l.e = e; } else line.push({ t: e.t, d: e.d, pitch: e.v[k], e }); }
      line.forEach((n, i) => {
        const q = line[i + 1]?.pitch, d = q ? step(n.pitch, q) : 0, wait = i ? 0 : Math.min(late, n.d - 4);
        const passing = q && n.d - wait >= 8 && Math.abs(d) === 2 ? [d / 2] : null, x = passing && p.neighbour(n.e, n.pitch, passing[0], d > 0);
        if (x && !p.clash(n.e, k, x)) { p.put(v, n.t + wait, n.d - wait - 4, n.pitch); p.put(v, n.t + n.d - 4, 4, x, { role: 'passing' }); } else p.put(v, n.t + wait, n.d - wait, n.pitch);
      });
    }
    p.keep('B');
    return p.finish();
  },
  /** The style brisé of the lute: the voices of a chord speak one after another and stay. The top voice has its appoggiaturas and mordents. */
  brise(p) {
    for (const e of p.ev) {
      const [s, a, t] = e.v, long = e.d >= 8;
      if (e.last) { p.put('T', e.t + 1, e.d - 1, t); p.put('A', e.t + 2, e.d - 2, a); p.put('S', e.t + 3, e.d - 3, s); continue; }
      if (!long) { p.put('S', e.t, e.d, s); p.put('A', e.t, e.d, a); p.put('T', e.t + 2, e.d - 2, t); continue; }
      p.put('T', e.t + 2, e.d - 2, t); p.put('A', e.t + 4, e.d - 4, a);
      const low = p.neighbour(e, s, -1), free = midi(low) > midi(a);
      if (e.n % 2 && !(e.prev && samePitch(e.prev.v[0], s))) { p.put('S', e.t, 2, p.lean(e, 0), { role: 'appoggiatura' }); p.put('S', e.t + 2, e.d - 2, s); } // port de voix from above
      else if (free) { p.put('S', e.t, 0.5, s); p.put('S', e.t + 0.5, 0.5, low, { role: 'neighbour' }); p.put('S', e.t + 1, e.d - 1, s); } // pincé
      else p.put('S', e.t, e.d, s);
    }
    p.keep('B');
    return p.finish({ balance: { T: 0.8, A: 0.8 } });
  },
  /** Full-voiced accompaniment: both hands full of notes, struck and then broken upwards. */
  full(p) {
    for (const e of p.ev) {
      const left = p.pool(e, midi(e.b) + 3, Math.min(midi(e.b) + 12, midi(e.v[2]) - 1)).slice(-2), right = [e.v[2], e.v[1], e.v[0]];
      if (left.length) p.put('T', e.t, e.d, left.at(-1), { with: left.slice(0, -1) });
      if (e.last || e.d < 6) { p.put('S', e.t, e.d, e.v[0], { with: right }); continue; }
      const top = p.pool(e, midi(e.v[0]) + 1, midi(e.v[0]) + 9)[0], line = [...right, top ?? e.v[1]], up = e.n % 2 ? line : [...line].reverse();
      p.put('S', e.t, 4, e.v[0], { with: right }); beats(e.d - 4, 1).forEach((x) => p.put('S', e.t + 4 + x, 1, up[x % 4]));
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { T: 0.7, S: 0.9 } });
  },
  /** Organ chorale prelude: the melody in long notes, one short motif wandering between the inner voices, the bass walking. */
  motif(p) {
    for (const e of p.ev) {
      p.put('S', e.t, e.d, e.v[0], { join: e.prev && samePitch(e.prev.v[0], e.v[0]) && e.h.held });
      if (e.last) { p.put('A', e.t, e.d, e.v[1]); p.put('T', e.t, e.d, e.v[2]); continue; }
      for (const x of beats(e.d, 4)) {
        const turn = ((e.t + x) / 4) % 2, end = x + 4 >= e.d;
        [1, 2].forEach((k) => {
          const v = 'SAT'[k], q = end && e.next ? e.next.v[k] : e.v[k];
          const line = turn === k - 1 && p.run(e, k, q);
          if (line) line.forEach((n, i) => p.put(v, e.t + x + i, 1, n, { role: i && !samePitch(n, e.v[k]) ? 'passing' : 'chord', join: !i && e.h.held && !x && e.prev && samePitch(e.prev.v[k], n) }));
          else p.put(v, e.t + x, 4, e.v[k]);
        });
      }
    }
    p.keep('B');
    return p.finish({ low: ['T'], balance: { A: 0.75, T: 0.75, S: 1.1 } });
  },
  /** Solfeggio in running sixteenths; on the way down the left hand runs and the right hand sighs. */
  running(p) {
    for (const e of p.ev) {
      const [s, a, t] = e.v, down = e.part === 1;
      if (e.last) { p.put('S', e.t, e.d, s); p.put('A', e.t, e.d, a); p.put('T', e.t, e.d, t); continue; }
      if (!down) {
        const low = p.neighbour(e, s, -1), high = p.neighbour(e, s, 1), lead = e.next ? (step(s, e.next.v[0]) > 0 ? a : high) : a;
        const eight = e.n % 2 ? [s, t, a, t, s, high, s, lead] : [s, low, s, a, t, a, s, lead];
        const line = e.d >= 8 ? eight : e.d === 4 ? [s, a, t, a] : [s, a]; if (e.next && (p.clash(e, 0, line.at(-1)) || samePitch(line.at(-1), line.at(-2)))) line[line.length - 1] = samePitch(a, s) ? t : a;
        line.forEach((n, i) => p.put('S', e.t + i, e.d / line.length === 1 || i < line.length - 1 ? 1 : e.d - i, n, { role: [low, high].includes(n) ? 'neighbour' : 'chord' }));
      } else {
        p.put('S', e.t, e.d, s, { join: e.h.held && e.prev && samePitch(e.prev.v[0], s) }); p.put('A', e.t, e.d, a, { join: e.h.held && e.prev && samePitch(e.prev.v[1], a) });
        const pool = p.pool(e, midi(e.b) + 3, midi(a) - 1), [x, y] = [pool[0] ?? t, pool[1] ?? pool[0] ?? t], n = p.neighbour(e, y, -1), line = [e.b, x, y, x, y, n, y, x];
        line.slice(0, e.d).forEach((q, i) => p.put('T', e.t + i, 1, q, { role: q === n ? 'neighbour' : 'chord' }));
      }
    }
    p.keep('B');
    return p.finish({ low: ['T'], balance: { T: 0.85 } });
  },
  /** Mannheim: rockets that shoot up through the chord against a drumming bass, answered by sighs over a tremolo. */
  rocket(p) {
    for (const e of p.ev) {
      const mid = p.pool(e, Math.max(midi(e.b) + 3, 52), Math.max(midi(e.b) + 9, 64)).reduce((l, q) => (l.length < 2 && !(l.length && midi(q) - midi(l[0]) < 3) ? [...l, q] : l), []);
      if (e.last) { p.put('T', e.t, e.d, mid.at(-1), { with: mid }); p.put('S', e.t, e.d, e.v[0], { with: e.v }); continue; }
      for (const x of beats(e.d, 2)) p.put('T', e.t + x, 2, mid.at(-1) ?? e.b, { with: mid });
      if (e.n % 2 === 0 && e.d >= 8) {
        const all = p.pool(e, midi(e.v[2]), 86).slice(0, 6), n = all.length - 1;
        all.forEach((q, i) => p.put('S', e.t + i, i === n ? e.d - n : 1, q));
      } else {
        const [one, two] = scaled(e.d, [1, 1]);
        p.put('S', e.t, one, p.lean(e, 0), { role: 'appoggiatura' }); p.put('S', e.t + one, two, e.v[0], { with: [] }); p.put('A', e.t, e.d, e.v[1]);
      }
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { T: 0.45, B: 0.9 } });
  },
  /** Siciliana: dotted, in sixths and thirds, over a rocking bass. */
  siciliana(p) {
    for (const e of p.ev) {
      const [s, a, t] = e.v;
      if (e.last) { p.keep('B'); p.put('S', e.t, e.d, s); p.put('A', e.t, e.d, a); p.put('T', e.t, e.d, t); continue; }
      beats(e.d, 6).forEach((x, i) => {
        if (e.n % 3 === 2 && e.next && Math.abs(step(s, e.next.v[0])) <= 2) { // a turn of phrase: on to the next chord
          const d = step(s, e.next.v[0]), q = p.neighbour(e, s, d > 1 ? 1 : d < -1 ? -1 : d > 0 ? -1 : 1, d > 0), good = midi(q) > midi(a) && !p.clash(e, 0, q);
          p.put('S', e.t + x, 4, s); p.put('S', e.t + x + 4, 2, good ? q : s, { role: good ? 'passing' : 'chord' }); p.put('A', e.t + x, 6, a); p.put('T', e.t + x + 2, 2, t); p.put('T', e.t + x + 4, 2, t); return;
        }
        const near = e.n % 3 ? -1 : 1, up = p.neighbour(e, s, near, false), pair = [p.neighbour(e, a, near, false)], fits = midi(pair[0]) > midi(t) && midi(up) > midi(a) && midi(pair[0]) < midi(s);
        [[0, 3, s, a], [3, 1, fits ? up : s, fits ? pair[0] : a], [4, 2, s, a]].forEach(([o, d, q, r]) => { p.put('S', e.t + x + o, d, q, { role: q === up ? 'neighbour' : 'chord' }); p.put('A', e.t + x + o, d, r, { role: r === pair[0] ? 'neighbour' : 'chord' }); });
        p.put('T', e.t + x + 2, 2, t); p.put('T', e.t + x + 4, 2, t);
      });
    }
    p.keep('B');
    return p.finish({ low: ['T'], balance: { T: 0.6 } });
  },
  /** Singing allegro: an ornamented melody over an Alberti bass. */
  singing(p) {
    for (const e of p.ev) {
      const s = e.v[0], next = e.next?.v[0];
      const near = p.pool(e, midi(e.b) + 3, Math.min(midi(e.b) + 13, midi(s) - 1)), needed = near.filter((q) => ![midi(s) % 12, midi(e.b) % 12].includes(midi(q) % 12)); // what neither melody nor bass says
      const two = (needed.length > 1 ? needed.slice(0, 2) : [...needed, ...near.filter((q) => !needed.includes(q))].slice(0, 2)).sort((x, y) => midi(x) - midi(y)), lo = two[0] ?? e.v[2], hi = two.at(-1) ?? lo;
      if (e.last) { p.put('T', e.t, e.d, hi, { with: [lo] }); p.put('S', e.t, e.d, s, { with: [e.v[1], e.v[2]] }); continue; }
      beats(e.d, 1).forEach((x) => p.put('T', e.t + x, 1, [e.b, hi, lo, hi][x % 4]));
      const up = p.neighbour(e, s, 1), low = p.under(s), third = p.pool(e, midi(s) + 1, midi(s) + 9)[0], d = next ? step(s, next) : 0;
      const tail = (n) => (next && Math.abs(d) >= 1 ? [n] : [s]);
      const shapes = e.d < 8 ? [[[s, 2], [up, 1], [s, 1]], [[p.lean(e, 0), 2], [s, 2]]] : [
        [[s, 4], [s, 1], [up, 1], [s, 1], [low, 0.5], [s, 0.5]],
        [[p.lean(e, 0), 3], [s, 3], ...tail(third ?? up).map((n) => [n, 2])],
        [[third ?? s, 1], [up, 1], [s, 1], [low, 1], [s, 4]],
        [[s, 2], [s, 1], [s, 1], [third ?? up, 2], [up, 1], [s, 1]]];
      let t = e.t; const shape = shapes[(e.n + (e.h.held ? 1 : 0)) % shapes.length], all = shape.reduce((x, [, y]) => x + y, 0);
      for (const [q, x] of shape) { const w = (x * e.d) / all; p.put('S', t, w, q, { role: samePitch(q, s) ? 'chord' : 'neighbour' }); t += w; }
    }
    p.keep('B');
    return p.finish({ low: ['T'], balance: { T: 0.42, S: 1.15, B: 0.8 } });
  },
  /** Storm and stress: every downbeat is a sigh in both upper voices, over a left hand that never stops. */
  storm(p) {
    for (const e of p.ev) {
      const [s, a, t] = e.v, notes = p.pool(e, midi(e.b) + 1, Math.min(midi(e.b) + 16, 67)), at = (i) => wave(notes, i) ?? e.b;
      if (e.last) { p.put('T', e.t, 1, e.b); [0, 1, 2].forEach((i) => p.put('T', e.t + 1 + i, i === 2 ? e.d - 3 : 1, at(i))); p.put('S', e.t, 4, s, { with: e.v }); p.put('S', e.t + 4, 4, s, { with: e.v }); p.put('S', e.t + 8, e.d - 8, s, { with: e.v }); continue; }
      beats(e.d, 1).forEach((x) => p.put('T', e.t + x, 1, x % 8 ? at(x % 8 - 1) : e.b));
      if (p.waits(e, 0) || p.waits(e, 1) || p.waits(e, 2)) { p.put('S', e.t, e.d, s, { with: [a, t] }); continue; } // the chord is a sigh already
      const high = shift(t, 1), answer = e.d >= 16 && midi(high) > midi(s) && midi(high) <= 84;
      for (const x of beats(e.d, 8)) {
        const up = x && answer, [one, two] = up ? [high, s] : [s, a], lower = up ? a : t, far = up && !(e.prev && step(high, shift(e.prev.v[2], 1)) === 1);
        const over = up ? (far ? p.neighbour(e, high, 1) : shift(e.prev.v[2], 1)) : p.lean(e, 0), under = p.lean(e, up ? 0 : 1), pair = midi(under) < midi(one) && !parallel(over, under, one, two) && midi(over) - midi(under) > 2;
        p.put('S', e.t + x, 4, over, { role: 'appoggiatura', with: pair ? [under, lower] : [two, lower].filter((q) => midi(over) - midi(q) > 2) }); p.put('S', e.t + x + 4, 2, one, { with: [two, lower] });
      }
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { T: 0.5, S: 0.85 } });
  },
  /** A hymn low on the keyboard; when the scale turns back, the inner voices begin to throb. */
  hymn(p) {
    for (const e of p.ev) {
      const [s, a, t] = e.v, late = e.part === 1 && !e.last;
      p.put('S', e.t, e.d, s, { join: e.h.held && e.prev && samePitch(e.prev.v[0], s) });
      if (late) for (const x of beats(e.d, 2)) p.put('A', e.t + x, 2, a, { with: [t] }); else p.put('A', e.t, e.d, a, { with: [t] });
      const fill = p.filler(e); if (fill) p.put('T', e.t, e.d, fill);
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { S: 1.2, A: 0.6, T: 0.6 } });
  },
  /** Song without words: a long melody, a murmur of triplets inside, a still bass. */
  murmur(p) {
    for (const e of p.ev) {
      const [s, a, t] = e.v, next = e.next?.v[0];
      if (e.last) { p.put('A', e.t, 2, t); p.put('A', e.t + 2, 2, a); p.put('A', e.t + 4, e.d - 4, t, { with: [a] }); p.put('S', e.t, e.d, s); continue; }
      beats(e.d, 2).forEach((x) => { const i = (x / 2) % 6, q = [t, a, t, a, t, a][i]; p.put('A', e.t + x, 2, q); });
      const d = next ? step(s, next) : 0;
      if (e.d >= 12 && next && d) { const x = Math.abs(d) === 1 ? p.neighbour(e, s, d > 0 ? -1 : 1) : p.neighbour(e, s, Math.sign(d), d > 0); if (!p.clash(e, 0, x) && midi(x) > midi(a)) { p.put('S', e.t, e.d - 2, s); p.put('S', e.t + e.d - 2, 2, x, { role: 'passing' }); continue; } }
      p.put('S', e.t, e.d, s, { join: e.h.held && e.prev && samePitch(e.prev.v[0], s) });
    }
    p.keep('B');
    return p.finish({ octaves: true, balance: { A: 0.45, S: 1.25, B: 0.8 } });
  },
  /** Nocturne: a wide left hand and a melody that turns, sighs and runs. */
  nocturne(p) {
    for (const e of p.ev) {
      const s = e.v[0], wide = p.pool(e, midi(e.b) + 5, Math.min(midi(e.b) + 21, midi(s) - 3)), at = (i) => wave(wide, i) ?? e.v[2];
      if (e.last) { [0, 1, 2].forEach((i) => p.put('T', e.t + 2 + i * 2, i === 2 ? e.d - 6 : 2, at(i))); p.put('S', e.t, e.d, s, { with: [e.v[1]] }); continue; }
      beats(e.d, 2).forEach((x) => { const i = (x / 2) % 6; if (i) p.put('T', e.t + x, 2, at([0, 0, wide.length < 3 ? 1 : 2, 3, 4, 5][i]), i === 3 && wide.length > 3 ? { with: [at(1)] } : {}); else p.put('T', e.t + x, 2, null); });
      const up = p.neighbour(e, s, 1), low = p.under(s), upper = p.pool(e, midi(s) + 3, Math.min(midi(s) + 9, 84)), sixth = upper.at(-1) ?? up, fall = (by) => p.neighbour(e, sixth, -by, false);
      const shapes = e.d < 12 ? [[[p.lean(e, 0), 4], [s, 2]], [[s, 4], [up, 1], [s, 1]]] : [
        [[s, 8], [sixth, 4]],
        [[p.lean(e, 0), 4], [s, 4], [low, 1], [s, 1], [up, 1], [s, 1]],
        [[up, 1], [s, 1], [low, 1], [s, 1], [sixth, 6], [up, 2]],
        [[s, 6], [sixth, 1], [fall(1), 1], [fall(2), 1], [fall(3), 1], [up, 1], [s, 1]]];
      let t = e.t; const shape = shapes[(e.n + (e.h.held ? 1 : 0)) % shapes.length];
      for (const [q, x] of shape) { p.put('S', t, x, q, { role: samePitch(q, s) ? 'chord' : 'neighbour', with: x >= 6 && samePitch(q, s) ? [e.v[1]] : undefined }); t += x; }
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { T: 0.42, S: 1.25, B: 0.85 } });
  },
  /** Prelude: chords that beat in eighths and slide one voice at a time under a melody of two notes. */
  sliding(p) {
    for (const e of p.ev) {
      const [s, a, t] = e.v, centre = Math.max(56, midi(e.b) + 7), near = (q) => { let o = q; while (midi(o) > centre + 6) o = shift(o, -1); while (midi(o) <= midi(e.b) + 2 || midi(o) < centre - 6) o = shift(o, 1); return o; };
      const names = new Map([...[a, t].map((q) => [midi(q) % 12, near(q)]), ...p.pool(e, 60, 71).filter((q) => midi(q) % 12 !== midi(s) % 12 && midi(q) % 12 !== midi(e.b) % 12).map((q) => [midi(q) % 12, near(q)])]), chord = [...names.values()].filter((q) => midi(q) < midi(s) - 2).slice(0, 3).sort((x, y) => midi(y) - midi(x)), low = chord[0] ?? t;
      if (e.last) { p.put('T', e.t, e.d, low, { with: chord.slice(1) }); p.put('S', e.t, e.d, s); continue; }
      for (const x of beats(e.d, 2)) p.put('T', e.t + x, 2, low, { with: chord.slice(1) });
      const up = p.neighbour(e, s, 1), turn = e.d >= 8 && !(e.next && e.next.h.held);
      if (turn) { p.put('S', e.t, e.d - 4, s, { join: e.prev && samePitch(e.prev.v[0], s) }); p.put('S', e.t + e.d - 4, 4, up, { role: 'neighbour' }); } else p.put('S', e.t, e.d, s, { join: e.h.held && e.prev && samePitch(e.prev.v[0], s) });
    }
    p.keep('B');
    return p.finish({ low: ['T'], balance: { T: 0.4, S: 1.3, B: 0.7 } });
  },
  /** Longing: each chord comes before the melody has arrived; the top voice rises into it by a half step, late. */
  longing(p) {
    let last = null;
    for (const e of p.ev) {
      const [s, a, t] = e.v, next = e.next?.v[0];
      const fill = p.filler(e); if (fill) p.put('T', e.t, e.d, fill);
      p.put('A', e.t, e.d, a, { with: [t] });
      if (e.last) { const under = p.under(s); p.put('S', e.t, 4, under, { role: 'appoggiatura', join: last && samePitch(last, under) }); p.put('S', e.t + 4, e.d - 4, s, { with: [shift(s, 1)].filter((q) => midi(q) < 88) }); continue; }
      const below = p.under(s), above = p.lean(e, 0), lean = e.part === 1 ? above : below, wait = e.d >= 12 ? 6 : e.d >= 6 ? 3 : 2;
      p.put('S', e.t, wait, lean, { role: 'appoggiatura', join: last && samePitch(last, lean) }); last = s;
      const gap = next ? midi(next) - midi(s) : 0, d = next ? step(s, next) : 0;
      if (e.d - wait >= 4 && gap === 2 && d === 1) { const mid = { ...s, alter: s.alter + 1 }; p.put('S', e.t + wait, e.d - wait - 2, s); p.put('S', e.t + e.d - 2, 2, mid, { role: 'passing' }); last = mid; } else p.put('S', e.t + wait, e.d - wait, s);
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { S: 1.25, A: 0.7, T: 0.6 } });
  },
  /** Bells and water: the chord glides as one block, doubled in octaves, and answers itself from above over a low fifth. */
  bells(p) {
    for (const e of p.ev) {
      const chord = e.v.filter(Boolean), top = chord[0], thick = [...chord.slice(1), shift(top, -1)], high = chord.map((q) => shift(q, 1));
      const five = p.pool(e, midi(e.b) + 6, midi(e.b) + 8)[0]; p.put('T', e.t, e.d, five ?? shift(e.b, 1));
      if (e.last) { p.put('S', e.t, 4, top, { with: thick }); p.put('S', e.t + 4, e.d - 4, high[0], { with: [...high.slice(1), top] }); continue; }
      const [one, two] = e.d >= 16 ? [8, 4] : e.d >= 8 ? [4, 2] : [2, 1];
      p.put('S', e.t, one, top, { with: thick });
      if (e.d >= 8 && e.n % 2) { const rest = e.d - one, line = [...high].reverse().concat(shift(high.at(-1), 1), high[0], high[1] ?? high[0], high.at(-1)); line.slice(0, 5).forEach((q, i) => p.put('S', e.t + one + i, i === 4 ? rest - 4 : 1, midi(q) > 91 ? shift(q, -1) : q)); }
      else { p.put('S', e.t + one, two, high[0], { with: high.slice(1) }); p.put('S', e.t + one + two, e.d - one - two, top, { with: thick }); }
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { S: 0.75, T: 0.7, B: 0.8 } });
  },
  /** Sarabande of the French moderns: grave seventh chords in parallel motion, the second beat leaning. */
  grave(p) {
    for (const e of p.ev) {
      const chord = e.v.filter(Boolean), top = chord[0], thick = [...chord.slice(1), shift(top, -1)], low = p.pool(e, midi(e.b) + 6, midi(e.b) + 16).slice(-2);
      p.put('T', e.t, e.d, low.at(-1) ?? shift(e.b, 1), { with: low });
      if (e.last || e.d < 12) { p.put('S', e.t, e.d, top, { with: thick }); continue; }
      const near = (n) => chord.map((q) => p.neighbour(e, q, n, false)), other = near(e.n % 2 ? -1 : 1), hit = [other[0], { with: [...other.slice(1), shift(other[0], -1)], role: 'neighbour' }];
      p.put('S', e.t, 4, top, { with: thick }); p.put('S', e.t + 4, 5, top, { with: thick }); p.put('S', e.t + 9, 1, ...hit); p.put('S', e.t + 10, 2, top, { with: thick });
    }
    p.keep('B');
    return p.finish({ low: ['T'], octaves: true, balance: { S: 0.8, T: 0.7 } });
  },
};
/** @returns {object} the exercise in the given texture; the plain chords stay in `plain`. */
export const inTexture = (exercise, laid, id) => TEXTURES[id](new Page(exercise, laid));
