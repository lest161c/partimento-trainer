// Chords one by one and their dissonances: SPEC 2, 3.4, 7.
import { cmp, add } from '../../shared/fraction.js';
import { degreePc, dia, midi, pcDegree, signatureAlter, fifths } from '../../shared/pitch.js';
import { endOf, idiomOf, isPc, isPitch, isSequence, isPedal, isCadence, leadingOf, numberOver, semisOver } from '../context.js';

const name = (p) => p.step + (p.alter > 0 ? '#'.repeat(p.alter) : 'b'.repeat(-p.alter));

export function harmony_match(cx) {
  for (const c of cx.chords) {
    const { h, bass, upper } = c, end = endOf(h);
    if (!bass) { cx.report('harmony_match', 'error', 'The bass rests under a harmony', h.start, end, ['B'], []); continue; }
    const want = degreePc(h.key, h.bass);
    if (!isPc(want, bass)) cx.report('harmony_match', 'error', `The bass is ${name(bass)} but the harmony says ${name(want)}`, h.start, end, ['B'], [cx.at('B', h.start)]);
    const tones = h.tones.map((d) => degreePc(h.key, d));
    for (const u of upper) if (!tones.some((t) => isPc(t, u.p)) && !(upper.length < tones.length && isPc(u.p, bass))) cx.report('harmony_match', 'error', `${name(u.p)} does not belong to the harmony`, h.start, end, [u.v], [u.note]);
    // with fewer voices than tones the harmony may name more than sounds (figures of a two-part exercise)
    if (upper.length >= tones.length) for (const t of tones) if (!upper.some((u) => isPc(u.p, t))) cx.report('harmony_match', 'error', `${name(t)} is named but does not sound`, h.start, end, [], [], c.h.block);
  }
}

/** Usual abbreviation of a chord given by its intervals over a new bass note (SPEC 3.4, rule 2). */
function shortForm(numbers) {
  const has = (n) => numbers.includes(n), only = (...x) => numbers.every((n) => x.includes(n));
  if (only(3, 5)) return [];
  if (has(6) && only(3, 6)) return [6];
  if (has(6) && has(5) && only(3, 5, 6)) return [6, 5];
  if (has(4) && has(3) && only(3, 4, 6)) return [4, 3];
  if (has(2) && only(2, 4, 6)) return [4, 2];
  if (has(7) && only(3, 5, 7)) return [7];
  if (numbers.join() === '4,5') return [5, 4];
  if (has(2) && has(3) && !has(4) && !has(6)) return has(7) ? [2, 7] : [2];
  return [...numbers];
}
/** What a player adds to written figures without being told: the intervals he will strike over the bass. */
export function chordRead(written) {
  const has = (n) => written.includes(n), all = new Set(written.map((n) => (n === 9 ? 2 : n)).filter((n) => n !== 1 && n !== 8));
  const plus = (...x) => { for (const n of x) all.add(n); return all; };
  if (has(9)) return plus(3, 5);
  if (has(7)) return has(4) || has(2) || has(6) ? all : plus(3, 5); // 7/4/2 is written in full
  if (has(2)) return has(5) ? all : plus(4, 6);
  if (has(4)) return has(3) ? plus(6) : has(6) ? all : plus(5);
  if (has(6)) return plus(3);
  return plus(3, 5);
}
const covers = (written, numbers) => { const r = chordRead(written); return numbers.every((n) => r.has(n)); };

/** Figures from the sounding degrees, after the text of SPEC 3.4. */
export function expectedFigures(h, prev, next, homeKey) {
  const read = (x) => { const b = degreePc(x.key, x.bass), m = new Map(); for (const d of x.tones) { const pc = degreePc(x.key, d); m.set(numberOver(b, pc), pc); } m.delete(1); return m; };
  const now = read(h), sig = fifths(homeKey);
  const altered = (n) => now.has(n) && now.get(n).alter !== signatureAlter(sig, now.get(n).step);
  const nine = now.has(2) && now.has(3);
  const numbers = [...now.keys()].sort((a, b) => a - b), set = numbers.join(' ');
  let list = [], octave = false;
  if (h.held && prev) {
    const before = read(prev);
    list = numbers.filter((n) => !before.has(n) || before.get(n).alter !== now.get(n).alter);
    if (now.has(4) && now.has(5) && !now.has(6) && numbers.length <= 3 && !list.includes(4)) list.push(4);
    octave = before.has(2) && before.has(3) && !now.has(2);
    if (octave && now.has(7) && !list.includes(7)) list.push(7);
    if (list.length && !nine && !covers(list, numbers)) { list = shortForm(numbers); for (const n of numbers) if (altered(n) && !list.includes(n) && !(before.has(n) && before.get(n).alter === now.get(n).alter)) list.push(n); }
  } else {
    list = ['3 5', '3', '5', ''].includes(set) ? (next?.held ? [now.has(5) ? 5 : 3] : []) : shortForm(numbers);
    for (const n of numbers) if (altered(n) && !list.includes(n)) list.push(n);
  }
  const figs = list.map((n) => ({ number: n === 2 && nine ? 9 : n, accidental: altered(n) ? now.get(n).alter : null }));
  if (octave) figs.push({ number: 8, accidental: null });
  return figs.sort((a, b) => b.number - a.number).map((f) => (f.number === 3 && f.accidental !== null ? { number: null, accidental: f.accidental } : f));
}
const show = (figs) => figs.map((f) => (f.accidental === null ? '' : f.accidental > 0 ? '#'.repeat(f.accidental) : f.accidental < 0 ? 'b'.repeat(-f.accidental) : 'n') + (f.number ?? '')).join('/') || 'none';

export function figures(cx) {
  const H = cx.ex.harmonies;
  H.forEach((h, i) => {
    const want = show(expectedFigures(h, H[i - 1], H[i + 1], cx.ex.key)), got = show(h.figures);
    if (want !== got) cx.report('figures', 'error', `Figures are ${got}, the notes need ${want}`, h.start, endOf(h), ['B'], [cx.at('B', h.start)], h.block);
    // The chord a player reads from the written figure must contain every tone that sounds: tested on the notes, not on the rule above.
    const c = cx.chords[i], numbers = h.figures.map((f) => f.number ?? 3), blank = h.held && !numbers.length;
    const alien = blank ? [] : [...c.N].filter((n) => n !== 1 && !chordRead(numbers).has(n));
    if (alien.length && !c.appoggiatura.length) cx.report('figures', 'error', `The figure ${got} names another chord: ${alien.map((n) => (n === 2 ? 9 : n)).join(' and ')} over the bass is not in it`, h.start, endOf(h), ['B'], [cx.at('B', h.start)], h.block);
    const prev = H[i - 1];
    if (h.held && (!prev || !isPitch(cx.pitchAt('B', h.start), cx.pitchAt('B', prev.start)))) cx.report('harmony_match', 'error', 'The bass is called held but moves', h.start, endOf(h), ['B'], [cx.at('B', h.start)], h.block);
  });
}

export function chord_incomplete(cx) {
  const goals = new Set(cx.ex.blocks.filter(isCadence).map((b) => cx.harmoniesOf(b).pop()));
  for (const c of cx.chords) {
    const n = c.upper.length, end = endOf(c.h);
    if (n < 2) {
      if (n === 1 && c.N.has(5) && cx.strengthAt(c.h.start) >= 2 && !c.claimed.has(6) && c.i > 0 && c.i < cx.chords.length - 1 && !isCadence(c.block)) cx.report('chord_incomplete', 'warning', 'Bare fifth on a strong beat', c.h.start, end, ['S', 'B'], [c.upper[0].note]);
      continue;
    }
    const has = (...x) => x.some((k) => c.N.has(k));
    // in three voices the first, the last and a cadence's goal may be bare
    const goal = c.i === 0 || c.i === cx.chords.length - 1 || goals.has(c.h);
    if (/mediant_held$/.test(c.block?.variant ?? '') && c.N.size <= 1 && c.upper.every((u) => u.s % 12 === 0)) continue; // the common note of two tonics sounds alone between them
    if (!has(3, 6, 4, 2) && !(idiomOf(c.block) === 'colour' && c.h.held)) cx.report('chord_incomplete', n === 2 && (goal || has(7)) ? 'warning' : 'error', 'The chord has neither third nor sixth nor a dissonance', c.h.start, end, [], c.upper.map((u) => u.note), c.h.block);
    if (c.claimed.size > n && idiomOf(c.block) !== 'colour') for (const k of [7, 2, 4]) {
      if (c.claimed.has(k) && !c.N.has(k) && !(k === 4 && c.claimed.has(3)) && !(k === 2 && c.claimed.has(4))) cx.report('chord_incomplete', 'error', `The dissonance ${k === 2 ? 9 : k} is written but does not sound`, c.h.start, end, [], [], c.h.block);
    }
    if (!c.N.has(5) && !has(6, 4, 2) && n >= 2) cx.report('chord_incomplete', 'info', 'The fifth is missing', c.h.start, end, [], [], c.h.block);
  }
}

/** Which notes of a chord are dissonances: prepare = needs preparation, fall = must resolve down by step. */
export function dissonancesOf(cx, c) {
  const { N, upper, h } = c, out = [];
  if (idiomOf(c.block) === 'colour' || c.resting) return out; // chords as colours; the old tonic in the spelling of a new key
  const augmented = upper.some((u) => u.n === 6 && u.s === 10); // over an augmented sixth the fifth is no dissonance
  const L = leadingOf(h.key), tones = new Set(h.tones);
  const pc3 = h.tones.map((d) => degreePc(h.key, d)).find((pc) => numberOver(degreePc(h.key, h.bass), pc) === 3);
  const third = pc3 && { s: semisOver(degreePc(h.key, h.bass), pc3) };
  const pedal = isPedal(c.block);
  for (const u of upper) {
    const degree = pcDegree(h.key, u.p);
    let kind = null, prepare = false;
    if (u.n === 7 && !(degree === L && h.bass === '1') && !(N.has(2) && N.has(4) && !N.has(3))) {
      kind = 'seventh';
      const dominant = (third && third.s === 4 && u.s === 10) || (h.bass === '5' && (tones.has(L) || !third)) || [...tones, h.bass].some((d) => /^#[1345]$/.test(d));
      const slides = idiomOf(c.block) === 'chromatic' && third?.s === 3 && u.s === 9; // a diminished seventh enters by itself
      prepare = (!dominant && !slides) || cx.language.preparedOnly;
    } else if (u.n === 4 && N.has(5) && !N.has(6) && !(N.has(2) && !N.has(3)) && u.s === 5) { kind = 'fourth'; prepare = true; }
    else if (u.n === 2 && N.has(3)) { kind = 'ninth'; prepare = !(idiomOf(c.block) === 'chromatic' && h.bass === '5' && tones.has(L)); } // the ninth of a romantic dominant enters by itself
    else if (u.n === 5 && N.has(6) && !augmented) kind = u.s === 6 ? 'diminished fifth' : 'fifth beside the sixth';
    else if (u.n === 5 && u.s === 6 && (h.bass === L || h.bass[0] === '#') && !isSequence(c.block)) kind = 'diminished fifth';
    if (kind) out.push({ ...u, kind, prepare: prepare && !pedal, pedal });
  }
  return out;
}

export function dissonance_preparation(cx) {
  for (const c of cx.chords) for (const d of dissonancesOf(cx, c)) {
    if (!d.prepare) continue;
    const before = c.i || cmp(c.h.start, [0, 1]) > 0 ? cx.before(d.v, c.h.start) : null;
    if (before?.pitch && idiomOf(c.block) === 'chromatic' && d.kind === 'seventh' && dia(before.pitch) === dia(d.p) && midi(before.pitch) - midi(d.p) === 1) continue; // a line that sinks by semitones brings its own seventh
    if (!before?.pitch || !isPitch(before.pitch, d.p)) cx.report('dissonance_preparation', 'error', `The ${d.kind} ${name(d.p)} is not prepared`, c.h.start, endOf(c.h), [d.v], [before, d.note]);
  }
}

/** First harmony after c in which the voice has left the pitch p: {chord, note, ok} */
function leaves(cx, c, v, p, good) {
  for (let j = c.i + 1; j < cx.chords.length; j++) {
    const next = cx.chords[j], q = next.upper.find((u) => u.v === v);
    if (!q) return { chord: next, rest: true };
    if (isPitch(q.p, p)) {
      const still = dissonancesOf(cx, next).some((d) => d.v === v);
      if (!still) return { chord: next, ok: true, held: true };
      continue;
    }
    if (good(q.p)) return { chord: next, note: q.note, ok: true };
    const later = cx.ex.notes[v].find((n) => n.pitch && cmp(n.start, next.h.start) > 0 && cmp(n.start, endOf(next.h)) < 0 && good(n.pitch));
    return { chord: next, note: q.note, ok: Boolean(later) };
  }
  return { ok: true, end: true };
}

export function dissonance_resolution(cx) {
  for (const c of cx.chords) {
    const { h, N, bass } = c, end = endOf(h);
    for (const d of dissonancesOf(cx, c)) {
      if (d.pedal && !(d.kind === 'seventh' && h.bass === '5' && !cx.chords[c.i + 1]?.h.held)) continue;
      const r = leaves(cx, c, d.v, d.p, (q) => dia(q) === dia(d.p) - 1);
      if (r.rest) cx.report('dissonance_resolution', 'warning', `The voice stops before the ${d.kind} ${name(d.p)} resolves`, h.start, end, [d.v], [d.note]);
      else if (r.end) cx.report('dissonance_resolution', 'error', `The ${d.kind} ${name(d.p)} never resolves`, h.start, end, [d.v], [d.note]);
      else if (!r.ok) cx.report('dissonance_resolution', 'error', `The ${d.kind} ${name(d.p)} does not fall by step`, h.start, endOf(r.chord.h), [d.v], [d.note, r.note]);
    }
    if (bass && N.has(2) && N.has(4) && !N.has(3) && !isPedal(c.block) && !idiomOf(c.block)) { // 4/2: the bass is the dissonance
      let j = c.i + 1;
      while (j < cx.chords.length && cx.chords[j].h.held) j++;
      const next = cx.chords[j]?.bass;
      if (!next || dia(next) !== dia(bass) - 1) cx.report('dissonance_resolution', 'error', 'The bass of a 4/2 chord does not fall by step', h.start, end, ['B'], [cx.at('B', h.start), next && cx.at('B', cx.chords[j].h.start)]);
    }
    if (isCadence(c.block) && N.has(4) && N.has(6) && !N.has(2) && !N.has(3) && cx.chords[c.i + 1]?.h.held) for (const u of c.upper) {
      if (u.n !== 4) continue;
      const r = leaves(cx, c, u.v, u.p, (q) => dia(q) === dia(u.p) - 1);
      if (!r.ok && !r.end) cx.report('dissonance_resolution', 'warning', 'The fourth of a six-four chord does not fall by step', h.start, end, [u.v], [u.note]);
    }
  }
}

export function weak_dissonance(cx) {
  for (const c of cx.chords) {
    const next = cx.chords[c.i + 1];
    if (!next?.h.held) continue;
    const list = dissonancesOf(cx, c).filter((d) => d.prepare && !isPitch(next.upper.find((u) => u.v === d.v)?.p, d.p));
    if (!list.length) continue;
    const here = cx.strengthAt(c.h.start), there = cx.strengthAt(next.h.start);
    if (here < there) cx.report('weak_dissonance', 'error', 'The suspension is weaker than its resolution', c.h.start, endOf(next.h), [list[0].v], [list[0].note]);
    else if (here === there && cx.M.frame === 't') cx.report('weak_dissonance', 'warning', 'The suspension does not stand on the first beat', c.h.start, endOf(next.h), [list[0].v], [list[0].note]);
  }
}

/** Leading notes of a chord: the degree 7 in a dominant harmony and every raised local leading note. */
export function leadingTones(c) {
  if (c.resting) return [];
  const { h } = c, L = leadingOf(h.key), D = new Set([...h.tones, h.bass]);
  const dominant = D.has(L) && !D.has('3') && ['2', '4', '5'].some((d) => D.has(d));
  return [...D].filter((d) => (d === L ? dominant : /^#[1345]$/.test(d)));
}

export function leading_note_doubled(cx) {
  for (const c of cx.chords) if (idiomOf(c.block) !== 'colour') for (const d of leadingTones(c)) {
    const pc = degreePc(c.h.key, d);
    const who = [...c.upper.filter((u) => isPc(u.p, pc)).map((u) => ({ v: u.v, note: u.note })), ...(isPc(c.bass, pc) ? [{ v: 'B', note: cx.at('B', c.h.start) }] : [])];
    if (who.length < 2) continue;
    const soft = d === leadingOf(c.h.key) && (isSequence(c.block) || c.block.id === 'ro_down');
    cx.report('leading_note_doubled', soft ? 'warning' : 'error', `The leading note ${name(pc)} is doubled`, c.h.start, endOf(c.h), who.slice(0, 2).map((x) => x.v), who.map((x) => x.note));
  }
}

export function leading_note_resolution(cx) {
  for (const c of cx.chords) {
    const next = cx.chords[c.i + 1];
    if (!next || idiomOf(c.block) === 'colour' || (idiomOf(c.block) && idiomOf(next.block))) continue;
    for (const d of leadingTones(c)) {
      const pc = degreePc(c.h.key, d), goal = degreePc(c.h.key, String((+d.slice(-1) % 7) + 1));
      const after = [...next.h.tones, next.h.bass].map((x) => degreePc(next.h.key, x));
      if (!after.some((x) => isPc(x, goal)) || after.some((x) => isPc(x, pc))) continue;
      for (const u of c.upper) {
        if (!isPc(u.p, pc)) continue;
        const q = next.upper.find((x) => x.v === u.v);
        if (!q || (midi(q.p) - midi(u.p) === 1 && isPc(q.p, goal))) continue;
        const step = dia(q.p) - dia(u.p);
        const cadence = isCadence(next.block) || isCadence(c.block);
        const severity = u.v === 'S' ? (cadence && isPc(next.bass, goal) ? 'error' : 'warning') : step === -2 ? 'info' : 'warning';
        cx.report('leading_note_resolution', severity, `The leading note ${name(pc)} does not rise to ${name(goal)}`, c.h.start, endOf(next.h), [u.v], [u.note, q.note]);
      }
    }
  }
}

/** A chromatic note of a romantic melody (SPEC-ROMANTIC-MELODY.md): at most a slot long, and it moves on at once by a semitone to a note of the chord then sounding, as the pattern or the harmony names it. */
export function accidentals(cx) {
  const chromatic = (n) => {
    const list = cx.ex.notes.S, next = list[list.indexOf(n) + 1];
    if (!next?.pitch || n.tieStart || n.tieStop || cmp(n.dur, cx.M.slot) > 0 || Math.abs(midi(next.pitch) - midi(n.pitch)) !== 1 || Math.abs(dia(next.pitch) - dia(n.pitch)) !== 1) return false;
    const h = cx.ex.harmonies.findLast((q) => cmp(q.start, next.start) <= 0);
    if ([h.bass, ...h.tones].some((d) => isPc(degreePc(h.key, d), next.pitch))) return true; // named by the harmony, though the pattern may leave it open
    return cx.eventsOf(h).some(({ key, event }) => [event.bass, ...event.tones].some((d) => isPc(degreePc(key, d), next.pitch)));
  };
  const scale = (key) => (key.mode === 'major' ? ['1', '2', '3', '4', '5', '6', '7'] : ['1', '2', '3', '4', '5', '6', '#6', '7', '#7']);
  for (const v of cx.voices) for (const n of cx.ex.notes[v]) {
    if (!n.pitch) continue;
    const i = cx.ex.harmonies.findIndex((h) => cmp(h.start, n.start) <= 0 && cmp(endOf(h), n.start) > 0);
    const h = cx.ex.harmonies[i], key = h?.key ?? cx.ex.key;
    if (scale(key).some((d) => isPc(degreePc(key, d), n.pitch))) continue;
    const listed = h && cx.eventsOf(h).some(({ key: k, event }) => [event.bass, ...event.tones].some((d) => isPc(degreePc(k, d), n.pitch)));
    if (!listed && !(v === 'S' && cx.ex.settings.language === 'romantic' && chromatic(n))) cx.report('accidentals', 'error', `${name(n.pitch)} belongs neither to the key nor to the pattern`, n.start, add(n.start, n.dur), [v], [n]);
  }
}
